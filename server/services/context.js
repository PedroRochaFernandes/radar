/**
 * Contexto compartilhado pelos módulos de serviço: acesso ao banco, formatos de saída e avisos.
 * Cada módulo recebe este objeto e pode chamar os outros por ele (ctx.bookings, ctx.feed…).
 */
import { DEFAULT_PREFS } from '../../shared/catalog.js';
import { DAILY_PUSH_LIMIT, SPONSORED_DAILY_LIMIT, levelFor } from '../../shared/rules.js';
import { DAY, isQuietHour } from '../../shared/time.js';
import { HttpError } from '../http.js';

export const fail = (status, message) => { throw new HttpError(status, message); };
export const need = (ok, message, status = 400) => { if (!ok) fail(status, message); };
export const text = (v, max) => String(v ?? '').trim().slice(0, max);
export const json = (s, fallback) => { try { return JSON.parse(s); } catch { return fallback; } };
export const int = (v) => (typeof v === 'number' ? v : Number(v));
export const ACTIVE = "('aguardando_pagamento', 'pendente', 'confirmada')";

export function createContext({ db, now = () => Date.now(), hub = null, payments, mailer, config = {} }) {
  const cache = new Map();
  const stmt = (sql) => { let s = cache.get(sql); if (!s) { s = db.prepare(sql); cache.set(sql, s); } return s; };
  let depth = 0;

  const ctx = {
    db, now, hub, payments, mailer, config,
    one: (sql, ...a) => stmt(sql).get(...a),
    all: (sql, ...a) => stmt(sql).all(...a),
    run: (sql, ...a) => stmt(sql).run(...a),
    inList: (n) => Array(n).fill('?').join(','),
    /** Transação; chamadas aninhadas reaproveitam a transação de fora. */
    tx(fn) {
      if (depth) return fn();
      depth++;
      db.exec('BEGIN');
      try { const out = fn(); db.exec('COMMIT'); return out; } catch (err) { db.exec('ROLLBACK'); throw err; } finally { depth--; }
    }
  };

  /* ---------- formatos de saída ---------- */
  ctx.mapUser = (r) => r && {
    id: r.id, email: r.email, name: r.name, role: r.role,
    vibes: json(r.vibes, []), bairros: json(r.bairros, []), budget: r.budget,
    prefs: { ...DEFAULT_PREFS, ...json(r.prefs, {}) }, points: r.points,
    level: levelFor(r.points), onboarded: Boolean(r.onboarded)
  };

  /** used: { n: reservas ativas, g: pessoas nessas reservas } para calcular as vagas. */
  ctx.mapOffer = (r, used = { n: 0, g: 0 }) => {
    const taken = r.is_group ? used.n : used.g;
    return {
      kind: r.kind, name: r.name, about: r.about, priceCents: r.price_cents, group: Boolean(r.is_group), maxGuests: r.max_guests,
      needsConfirmation: Boolean(r.needs_confirmation), door: Boolean(r.pay_at_door),
      capacity: r.capacity ?? null, spotsLeft: r.capacity == null ? null : Math.max(0, r.capacity - taken)
    };
  };

  ctx.mapVenue = (r, rating) => ({
    id: r.id, name: r.name, short: r.short, bairro: r.bairro, address: r.address, lat: r.lat, lng: r.lng,
    vibe: r.vibe, feats: json(r.feats, []), crowd: r.crowd, about: r.about, transit: r.transit, replyTime: r.reply_time,
    onRadar: r.owner_id != null, demo: Boolean(r.demo),
    rating: rating ? Math.round(rating.avg * 10) / 10 : null, reviewCount: rating ? rating.n : 0
  });

  ctx.mapReservation = (r) => ({
    code: r.code, eventId: r.event_id, offer: r.offer_kind, guests: r.guests, arrivalAt: r.arrival_at, note: r.note,
    subtotalCents: r.subtotal_cents, discountCents: r.discount_cents, feeCents: r.fee_cents, totalCents: r.total_cents,
    status: r.status, checkedInAt: r.checked_in_at, createdAt: r.created_at
  });

  /** Uso atual de cada forma de entrada: Map<"eventId:kind", { n, g }>. */
  ctx.usage = (eventIds) => {
    const out = new Map();
    if (!eventIds.length) return out;
    const rows = db.prepare(`SELECT event_id, offer_kind, COUNT(*) AS n, SUM(guests) AS g FROM reservations
      WHERE event_id IN (${ctx.inList(eventIds.length)}) AND status IN ${ACTIVE} GROUP BY event_id, offer_kind`).all(...eventIds);
    for (const r of rows) out.set(r.event_id + ':' + r.offer_kind, { n: r.n, g: r.g || 0 });
    return out;
  };

  ctx.loadEvents = (where, args) => {
    const t = now();
    const rows = db.prepare(`SELECT * FROM events WHERE ${where} ORDER BY starts_at`).all(...args);
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const used = ctx.usage(ids);
    const offers = new Map();
    for (const o of db.prepare(`SELECT * FROM offers WHERE event_id IN (${ctx.inList(ids.length)}) ORDER BY id`).all(...ids)) {
      if (!offers.has(o.event_id)) offers.set(o.event_id, []);
      offers.get(o.event_id).push(ctx.mapOffer(o, used.get(o.event_id + ':' + o.kind)));
    }
    const going = new Map(db.prepare(`SELECT event_id, COUNT(*) AS n FROM going WHERE event_id IN (${ctx.inList(ids.length)}) GROUP BY event_id`).all(...ids).map((g) => [g.event_id, g.n]));
    return rows.map((r) => ({
      id: r.id, venueId: r.venue_id, title: r.title, about: r.about, vibe: r.vibe,
      startsAt: r.starts_at, endsAt: r.ends_at, priceCents: r.price_cents, tags: json(r.tags, []),
      featured: (r.featured_until || 0) > t,
      promo: r.promo_until && r.promo_until > t ? { text: r.promo_text, until: r.promo_until } : null,
      cancelled: Boolean(r.cancelled), offers: offers.get(r.id) || [], goingCount: going.get(r.id) || 0
    }));
  };

  ctx.ratings = () => new Map(ctx.all('SELECT venue_id, AVG(stars) AS avg, COUNT(*) AS n FROM reviews GROUP BY venue_id').map((r) => [r.venue_id, r]));

  /* ---------- atalhos de leitura ---------- */
  ctx.me = (id) => ctx.mapUser(ctx.one('SELECT * FROM users WHERE id = ?', id));
  ctx.venueRow = (id) => { const v = ctx.one('SELECT * FROM venues WHERE id = ?', int(id)); need(v, 'Casa não encontrada.', 404); return v; };
  ctx.eventRow = (id) => { const e = ctx.one('SELECT * FROM events WHERE id = ?', int(id)); need(e, 'Esse rolê não existe mais.', 404); return e; };
  ctx.offerRows = (eventId) => ctx.all('SELECT * FROM offers WHERE event_id = ? ORDER BY id', eventId);
  ctx.ownedVenue = (user) => {
    need(user.role === 'owner', 'Só contas de estabelecimento acessam o painel.', 403);
    const v = ctx.one('SELECT * FROM venues WHERE owner_id = ?', user.id);
    need(v, 'Cadastre sua casa primeiro.', 409);
    return v;
  };

  /* ---------- avisos ---------- */
  ctx.refresh = (userIds) => { if (hub) hub.send(userIds.filter(Boolean), { type: 'refresh' }); };
  ctx.broadcast = () => { if (hub) hub.broadcast({ type: 'refresh' }); };

  /**
   * Guarda o aviso e manda em tempo real.
   * opts.pref: tipo que a pessoa pode desligar; opts.marketing: conta no limite diário e respeita o silêncio;
   * opts.sponsored: patrocinado (no máximo 1 por dia; acima disso nem é criado).
   */
  ctx.notify = (userId, n, opts = {}) => {
    const u = ctx.one('SELECT id, prefs FROM users WHERE id = ?', userId);
    if (!u) return false;
    const prefs = { ...DEFAULT_PREFS, ...json(u.prefs, {}) };
    if (opts.pref && !prefs[opts.pref]) return false;
    const t = now();
    if (opts.sponsored && ctx.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND sponsored = 1 AND created_at > ?', userId, t - DAY).n >= SPONSORED_DAILY_LIMIT) return false;
    let push = true;
    if (opts.marketing) {
      if (prefs.quiet && isQuietHour(t)) push = false;
      if (ctx.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND marketing = 1 AND pushed = 1 AND created_at > ?', userId, t - DAY).n >= DAILY_PUSH_LIMIT) push = false;
    }
    ctx.run('INSERT INTO notifications (user_id, tag, title, body, link, sponsored, marketing, pushed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      userId, n.tag, n.title, n.body, n.link || null, opts.sponsored ? 1 : 0, opts.marketing ? 1 : 0, push ? 1 : 0, t);
    if (hub) hub.send([userId], { type: 'refresh', notice: push ? { tag: n.tag, title: n.title, body: n.body, link: n.link || null } : null });
    return true;
  };

  return ctx;
}
