/** Lado da casa: cadastro, agenda, promoções, créditos e os dados do painel. */
import { BAIRROS, CROWD, FEATS, OFFER_KINDS, PROMOS, VIBES } from '../../shared/catalog.js';
import { CREDIT_PACKS, FLASH_PROMO_MINUTES, NEW_VENUE_CREDITS_CENTS } from '../../shared/rules.js';
import { DAY, HOUR, MINUTE, dayKey, spParts, whenLabel } from '../../shared/time.js';
import { brl, displayName, initials, money } from '../../shared/format.js';
import { ACTIVE, int, json, need, text } from './context.js';

/** Limites aproximados da cidade de São Paulo, para validar o pino da casa. */
const SP_BOUNDS = { lat: [-24.05, -23.35], lng: [-46.83, -46.36] };
const WEEKDAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function venueFields(body, partial) {
  const out = {};
  if (!partial || 'name' in body) { out.name = text(body.name, 60); need(out.name.length >= 2, 'Diga o nome da casa.'); }
  if (!partial || 'bairro' in body) { out.bairro = body.bairro; need(BAIRROS[out.bairro], 'Escolha um dos bairros atendidos.'); }
  if (!partial || 'vibe' in body) { out.vibe = body.vibe; need(VIBES[out.vibe], 'Escolha a vibe principal da casa.'); }
  if (!partial || 'lat' in body || 'lng' in body) {
    out.lat = Number(body.lat); out.lng = Number(body.lng);
    need(out.lat >= SP_BOUNDS.lat[0] && out.lat <= SP_BOUNDS.lat[1] && out.lng >= SP_BOUNDS.lng[0] && out.lng <= SP_BOUNDS.lng[1], 'Marque no mapa onde fica a casa, dentro de São Paulo.');
  }
  if ('address' in body) out.address = text(body.address, 120);
  if ('about' in body) out.about = text(body.about, 400);
  if ('transit' in body) out.transit = text(body.transit, 80);
  if ('feats' in body) { need(Array.isArray(body.feats), 'Comodidades inválidas.'); out.feats = JSON.stringify([...new Set(body.feats)].filter((f) => FEATS[f])); }
  if ('crowd' in body) { need(CROWD[body.crowd], 'Lotação inválida.'); out.crowd = body.crowd; }
  return out;
}

const capacityOf = (v) => {
  if (v === null || v === undefined || v === '' || v === 0) return null;
  const n = int(v);
  need(Number.isInteger(n) && n > 0 && n <= 10_000, 'Vagas: um número de 1 a 10.000, ou deixe em branco para sem limite.');
  return n;
};

function eventTimes(body, t) {
  const startsAt = int(body.startsAt), endsAt = int(body.endsAt);
  need(Number.isFinite(startsAt) && Number.isFinite(endsAt), 'Confira o horário.');
  need(startsAt > t - HOUR, 'Esse horário já passou.');
  need(startsAt < t + 60 * DAY, 'Publique eventos até 60 dias à frente.');
  need(endsAt > startsAt && endsAt - startsAt <= 14 * HOUR, 'O evento precisa durar no máximo 14 horas.');
  return { startsAt, endsAt };
}

function offersInput(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map((o) => {
    const meta = OFFER_KINDS[o.kind];
    need(meta && !seen.has(o.kind), 'Formas de entrar inválidas.');
    seen.add(o.kind);
    const p = int(o.priceCents || 0);
    const max = meta.group ? int(o.maxGuests) : 10;
    need(Number.isInteger(p) && p >= 0 && p <= 500_000, 'Preço inválido.');
    if (o.kind === 'ingresso') need(p >= 100, 'O ingresso antecipado precisa ter preço.');
    if (o.kind === 'lista') need(p === 0, 'Nome na lista não é cobrado no app; diga o valor da porta na descrição.');
    if (meta.group) need(Number.isInteger(max) && max >= 2 && max <= 30, 'Mesa e camarote aceitam de 2 a 30 pessoas.');
    return { kind: o.kind, name: meta.name, about: text(o.about, 120), priceCents: p, group: meta.group, max, needsConfirmation: meta.needsConfirmation, door: meta.door, capacity: capacityOf(o.capacity) };
  });
}

export function venues(ctx) {
  const { one, all, run, tx, now, payments } = ctx;

  function createVenue(user, body) {
    need(user.role === 'owner', 'Crie uma conta de estabelecimento para cadastrar a casa.', 403);
    need(!one('SELECT id FROM venues WHERE owner_id = ?', user.id), 'Sua conta já tem uma casa cadastrada.', 409);
    const f = venueFields(body, false);
    run(`INSERT INTO venues (owner_id, name, short, bairro, address, lat, lng, vibe, feats, about, transit, credits_cents, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, user.id, f.name, initials(f.name).slice(0, 3) || 'RD', f.bairro, f.address || '', f.lat, f.lng, f.vibe, f.feats || '[]', f.about || '', f.transit || '', NEW_VENUE_CREDITS_CENTS, now());
    ctx.broadcast();
    return { ok: true };
  }

  function updateVenue(user, body) {
    const v = ctx.ownedVenue(user);
    const f = venueFields(body, true);
    const keys = Object.keys(f);
    if (keys.length) ctx.db.prepare(`UPDATE venues SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => f[k]), v.id);
    ctx.broadcast();
    return { ok: true };
  }

  function createEvent(user, body) {
    const v = ctx.ownedVenue(user);
    const t = now();
    const title = text(body.title, 60);
    need(title.length >= 2, 'Dê um nome para o evento.');
    need(VIBES[body.vibe], 'Escolha a vibe do evento.');
    const { startsAt, endsAt } = eventTimes(body, t);
    const price = int(body.priceCents || 0);
    need(Number.isInteger(price) && price >= 0 && price <= 100_000, 'Entrada entre R$ 0 e R$ 1.000.');
    const tags = Array.isArray(body.tags) ? body.tags.map((x) => text(x, 20)).filter(Boolean).slice(0, 4) : [];
    const offers = offersInput(body.offers);
    const id = tx(() => {
      const eid = Number(run('INSERT INTO events (venue_id, title, about, vibe, starts_at, ends_at, price_cents, tags, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        v.id, title, text(body.about, 400), body.vibe, startsAt, endsAt, price, JSON.stringify(tags), t).lastInsertRowid);
      for (const o of offers) {
        run('INSERT INTO offers (event_id, kind, name, about, price_cents, is_group, max_guests, needs_confirmation, pay_at_door, capacity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          eid, o.kind, o.name, o.about, o.priceCents, o.group ? 1 : 0, o.max, o.needsConfirmation ? 1 : 0, o.door ? 1 : 0, o.capacity);
      }
      return eid;
    });
    for (const f of all('SELECT user_id FROM follows WHERE venue_id = ?', v.id)) {
      ctx.notify(f.user_id, { tag: 'Lugar que você segue', title: `${v.name} anunciou ${title}`, body: `${whenLabel(startsAt, t)} · ${money(price)}`, link: `#/role/${id}` }, { pref: 'follow', marketing: true });
    }
    ctx.broadcast();
    return { id };
  }

  /** Edita texto, preço e vagas. O horário só muda se ninguém reservou ainda. */
  function updateEvent(user, eventId, body) {
    const v = ctx.ownedVenue(user);
    const e = one('SELECT * FROM events WHERE id = ? AND venue_id = ?', int(eventId), v.id);
    need(e, 'Evento não encontrado.', 404);
    need(!e.cancelled && e.ends_at > now(), 'Esse evento não pode mais ser editado.', 409);
    const set = {};
    if ('title' in body) { set.title = text(body.title, 60); need(set.title.length >= 2, 'Dê um nome para o evento.'); }
    if ('about' in body) set.about = text(body.about, 400);
    if ('vibe' in body) { need(VIBES[body.vibe], 'Escolha a vibe do evento.'); set.vibe = body.vibe; }
    if ('tags' in body) set.tags = JSON.stringify((Array.isArray(body.tags) ? body.tags : []).map((x) => text(x, 20)).filter(Boolean).slice(0, 4));
    if ('priceCents' in body) { const p = int(body.priceCents); need(Number.isInteger(p) && p >= 0 && p <= 100_000, 'Entrada entre R$ 0 e R$ 1.000.'); set.price_cents = p; }
    if ('startsAt' in body || 'endsAt' in body) {
      const times = eventTimes({ startsAt: body.startsAt ?? e.starts_at, endsAt: body.endsAt ?? e.ends_at }, now());
      if (times.startsAt !== e.starts_at || times.endsAt !== e.ends_at) {
        need(!one(`SELECT 1 AS x FROM reservations WHERE event_id = ? AND status IN ${ACTIVE}`, e.id), 'Já há reservas para este horário. Para mudar, cancele o evento e crie outro.', 409);
        set.starts_at = times.startsAt; set.ends_at = times.endsAt;
      }
    }
    const caps = body.capacities && typeof body.capacities === 'object' ? body.capacities : {};
    const used = ctx.usage([e.id]);
    tx(() => {
      const keys = Object.keys(set);
      if (keys.length) ctx.db.prepare(`UPDATE events SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => set[k]), e.id);
      for (const row of ctx.offerRows(e.id)) {
        if (!(row.kind in caps)) continue;
        const cap = capacityOf(caps[row.kind]);
        const u = used.get(e.id + ':' + row.kind) || { n: 0, g: 0 };
        const taken = row.is_group ? u.n : u.g;
        need(cap == null || cap >= taken, `${row.name}: já há ${taken} ${row.is_group ? 'reservas' : 'pessoas'}; as vagas não podem ficar abaixo disso.`, 409);
        run('UPDATE offers SET capacity = ? WHERE id = ?', cap, row.id);
      }
    });
    ctx.broadcast();
    return { ok: true };
  }

  async function cancelEvent(user, eventId) {
    const v = ctx.ownedVenue(user);
    const e = one('SELECT * FROM events WHERE id = ? AND venue_id = ?', int(eventId), v.id);
    need(e, 'Evento não encontrado.', 404);
    need(!e.cancelled, 'Esse evento já foi cancelado.', 409);
    run('UPDATE events SET cancelled = 1 WHERE id = ?', e.id);
    const active = all(`SELECT * FROM reservations WHERE event_id = ? AND status IN ${ACTIVE}`, e.id);
    for (const R of active) {
      const refunded = await ctx.bookings.refundPaid(R.id);
      run("UPDATE reservations SET status = 'cancelada', updated_at = ? WHERE id = ?", now(), R.id);
      if (R.coupon_id) run('UPDATE coupons SET used_at = NULL WHERE id = ?', R.coupon_id);
      ctx.notify(R.user_id, { tag: 'Evento cancelado', title: `${v.name} cancelou ${e.title}`, body: refunded ? `Os ${brl(refunded)} voltam para você.` : 'Sua reserva foi cancelada.', link: `#/reserva/${R.code}` });
    }
    ctx.broadcast();
    return { cancelledReservations: active.length };
  }

  function buyPromo(user, body) {
    const v = ctx.ownedVenue(user);
    const promo = PROMOS[body.type];
    need(promo, 'Escolha um tipo de promoção.');
    const e = one('SELECT * FROM events WHERE id = ? AND venue_id = ? AND cancelled = 0', int(body.eventId), v.id);
    need(e, 'Escolha um evento da sua agenda.');
    const t = now();
    need(e.ends_at > t, 'Esse evento já acabou.');
    need(v.credits_cents >= promo.cost, `Saldo insuficiente: faltam ${brl(promo.cost - v.credits_cents)}.`, 402);
    const msg = text(body.text, 60);
    if (body.type === 'relampago') need(msg.length >= 3, 'Escreva a oferta relâmpago.');
    tx(() => {
      run('UPDATE venues SET credits_cents = credits_cents - ? WHERE id = ?', promo.cost, v.id);
      if (body.type === 'destaque') run('UPDATE events SET featured_until = ? WHERE id = ?', e.ends_at, e.id);
      if (body.type === 'relampago') run('UPDATE events SET promo_text = ?, promo_until = ? WHERE id = ?', msg, t + FLASH_PROMO_MINUTES * MINUTE, e.id);
    });
    let reached = 0;
    if (body.type === 'seguidores') {
      for (const f of all('SELECT user_id FROM follows WHERE venue_id = ?', v.id)) {
        if (ctx.notify(f.user_id, { tag: `Destaque · ${v.name}`, title: e.title, body: msg || `${whenLabel(e.starts_at, t)} no ${v.name}`, link: `#/role/${e.id}` }, { pref: 'follow', marketing: true, sponsored: true })) reached++;
      }
    }
    if (body.type === 'relampago') {
      for (const u of all("SELECT id, vibes FROM users WHERE role = 'user'")) {
        if (!json(u.vibes, []).includes(e.vibe)) continue;
        if (ctx.notify(u.id, { tag: `Relâmpago · ${v.name}`, title: msg, body: `${e.title} · vale por 2 horas`, link: `#/role/${e.id}` }, { pref: 'sponsored', marketing: true, sponsored: true })) reached++;
      }
    }
    ctx.broadcast();
    return { reached, creditsCents: v.credits_cents - promo.cost };
  }

  /* ---------- créditos ---------- */
  async function buyCredits(user, body) {
    const v = ctx.ownedVenue(user);
    const amount = int(body.amountCents);
    need(CREDIT_PACKS.includes(amount), 'Escolha um dos pacotes de créditos.');
    ctx.bookings.expireStale();
    const charge = await payments.createCharge({ amountCents: amount, method: 'pix', reference: `C${v.id}-${now()}` });
    const id = Number(run(`INSERT INTO credit_orders (venue_id, amount_cents, status, provider, external_id, pix_code, expires_at, created_at)
      VALUES (?, ?, 'pendente', ?, ?, ?, ?, ?)`, v.id, amount, payments.name, charge.externalId, charge.pixCode || null, charge.expiresAt || null, now()).lastInsertRowid);
    return { order: creditOrder(id) };
  }

  function markCreditsPaid(orderId) {
    const o = one('SELECT * FROM credit_orders WHERE id = ?', orderId);
    need(o, 'Pedido não encontrado.', 404);
    if (o.status === 'pago') return;
    need(o.status === 'pendente', 'O código Pix expirou. Gere outro.', 409);
    tx(() => {
      run("UPDATE credit_orders SET status = 'pago', paid_at = ? WHERE id = ?", now(), o.id);
      run('UPDATE venues SET credits_cents = credits_cents + ? WHERE id = ?', o.amount_cents, o.venue_id);
    });
    const owner = one('SELECT owner_id FROM venues WHERE id = ?', o.venue_id).owner_id;
    if (owner) ctx.notify(owner, { tag: 'Créditos', title: `${brl(o.amount_cents)} em créditos adicionados`, body: 'Já dá para promover seus eventos.', link: '#/painel/promover' });
  }

  function simulateCredits(user, orderId) {
    need(payments.canSimulate, 'O modo de pagamento simulado está desligado.', 403);
    const v = ctx.ownedVenue(user);
    ctx.bookings.expireStale();
    const o = one('SELECT * FROM credit_orders WHERE id = ? AND venue_id = ?', int(orderId), v.id);
    need(o, 'Pedido não encontrado.', 404);
    markCreditsPaid(o.id);
    return { order: creditOrder(o.id) };
  }

  const creditOrder = (id) => {
    const o = one('SELECT * FROM credit_orders WHERE id = ?', id);
    return o && { id: o.id, amountCents: o.amount_cents, status: o.status, pixCode: o.pix_code, expiresAt: o.expires_at, createdAt: o.created_at };
  };

  /* ---------- dados do painel ---------- */
  function ownerData(user) {
    const v = one('SELECT * FROM venues WHERE owner_id = ?', user.id);
    if (!v) return { venue: null };
    const t = now();
    const reservations = all(`SELECT r.*, e.title AS e_title, e.starts_at, e.ends_at, u.name AS user_name FROM reservations r
      JOIN events e ON e.id = r.event_id JOIN users u ON u.id = r.user_id
      WHERE e.venue_id = ? AND e.ends_at > ? AND r.status != 'aguardando_pagamento' ORDER BY r.arrival_at`, v.id, t - DAY)
      .map((r) => ({ ...ctx.mapReservation(r), customer: displayName(r.user_name), customerId: r.user_id, event: { id: r.event_id, title: r.e_title, startsAt: r.starts_at, endsAt: r.ends_at } }));
    const views = [];
    for (let i = 6; i >= 0; i--) {
      const ms = t - i * DAY;
      const row = one('SELECT count FROM views WHERE venue_id = ? AND day = ?', v.id, dayKey(ms));
      views.push({ day: dayKey(ms), label: WEEKDAY[spParts(ms).wd], count: row ? row.count : 0 });
    }
    const pendingOrder = one("SELECT id FROM credit_orders WHERE venue_id = ? AND status = 'pendente' ORDER BY id DESC LIMIT 1", v.id);
    return {
      venue: { ...ctx.mapVenue(v, ctx.ratings().get(v.id)), creditsCents: v.credits_cents },
      events: ctx.loadEvents('venue_id = ? AND cancelled = 0 AND ends_at > ?', [v.id, t - 6 * HOUR]),
      reservations,
      threads: ctx.messaging.venueThreads(v.id),
      reviews: all('SELECT rv.*, u.name AS user_name FROM reviews rv JOIN users u ON u.id = rv.user_id WHERE rv.venue_id = ? ORDER BY rv.created_at DESC LIMIT 20', v.id)
        .map((r) => ({ id: r.id, author: displayName(r.user_name), stars: r.stars, body: r.body, reply: r.reply, createdAt: r.created_at })),
      views,
      followers: one('SELECT COUNT(*) AS n FROM follows WHERE venue_id = ?', v.id).n,
      creditOrder: pendingOrder ? creditOrder(pendingOrder.id) : null
    };
  }

  return { createVenue, updateVenue, createEvent, updateEvent, cancelEvent, buyPromo, buyCredits, simulateCredits, markCreditsPaid, ownerData };
}
