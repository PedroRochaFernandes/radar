/** Reservas: criação com vagas e cupom, pagamento, cancelamento, confirmação pela casa e entrada. */
import { OFFER_KINDS } from '../../shared/catalog.js';
import { isValidArrival } from '../../shared/events.js';
import { canCancel, canCheckIn, findCoupon, maxGuests, normalizeCode, quote, reservationCode, RES_STATUS, statusAfterPayment } from '../../shared/booking.js';
import { LOYALTY_GOAL, POINTS } from '../../shared/rules.js';
import { hm, whenLabel } from '../../shared/time.js';
import { brl, displayName } from '../../shared/format.js';
import { ACTIVE, int, need, text } from './context.js';

const PHRASE = { mesa: 'sua mesa', camarote: 'seu camarote', ingresso: 'seu ingresso', lista: 'seu nome na lista' };

export function bookings(ctx) {
  const { one, all, run, tx, now, payments } = ctx;

  const userCoupons = (userId) => all(`SELECT c.*, v.name AS venue_name FROM coupons c LEFT JOIN venues v ON v.id = c.venue_id
    WHERE c.user_id = ? AND c.used_at IS NULL ORDER BY c.created_at DESC`, userId)
    .map((c) => ({ id: c.id, code: c.code, pct: c.pct, about: c.about, venueId: c.venue_id, venueName: c.venue_name, usedAt: null }));

  function userReservations(userId) {
    return all(`SELECT r.*, e.title AS e_title, e.vibe AS e_vibe, e.venue_id AS e_venue, e.starts_at AS e_start, e.ends_at AS e_end, e.cancelled AS e_cancelled,
        p.id AS p_id, p.method AS p_method, p.status AS p_status, p.pix_code AS p_pix, p.expires_at AS p_expires, rv.stars AS rv_stars
      FROM reservations r JOIN events e ON e.id = r.event_id
      LEFT JOIN payments p ON p.id = (SELECT id FROM payments WHERE reservation_id = r.id ORDER BY id DESC LIMIT 1)
      LEFT JOIN reviews rv ON rv.reservation_id = r.id
      WHERE r.user_id = ? ORDER BY r.arrival_at DESC LIMIT 100`, userId)
      .map((r) => ({
        ...ctx.mapReservation(r),
        event: { id: r.event_id, title: r.e_title, vibe: r.e_vibe, venueId: r.e_venue, startsAt: r.e_start, endsAt: r.e_end, cancelled: Boolean(r.e_cancelled) },
        payment: r.p_id ? { id: r.p_id, method: r.p_method, status: r.p_status, pixCode: r.p_pix, expiresAt: r.p_expires } : null,
        reviewStars: r.rv_stars ?? null
      }));
  }
  const reservationFor = (userId, code) => userReservations(userId).find((r) => r.code === code) || null;

  function uniqueCode() {
    for (;;) { const c = reservationCode(); if (!one('SELECT 1 AS x FROM reservations WHERE code = ?', c)) return c; }
  }

  /** Sobra vaga para mais `guests` pessoas nesta forma de entrada? */
  function hasRoom(eventId, offerRow, guests) {
    if (offerRow.capacity == null) return true;
    const u = one(`SELECT COUNT(*) AS n, COALESCE(SUM(guests), 0) AS g FROM reservations WHERE event_id = ? AND offer_kind = ? AND status IN ${ACTIVE}`, eventId, offerRow.kind);
    return offerRow.is_group ? u.n + 1 <= offerRow.capacity : u.g + guests <= offerRow.capacity;
  }

  /** Pix vencido: a reserva expira, a vaga volta e o cupom também. */
  function expireStale() {
    const t = now();
    const stale = all(`SELECT p.id, p.reservation_id, r.coupon_id FROM payments p JOIN reservations r ON r.id = p.reservation_id
      WHERE p.status = 'pendente' AND p.expires_at IS NOT NULL AND p.expires_at <= ?`, t);
    if (stale.length) {
      tx(() => {
        for (const s of stale) {
          run("UPDATE payments SET status = 'expirado' WHERE id = ?", s.id);
          const changed = run("UPDATE reservations SET status = 'expirada', updated_at = ? WHERE id = ? AND status = 'aguardando_pagamento'", t, s.reservation_id).changes;
          if (changed && s.coupon_id) run('UPDATE coupons SET used_at = NULL WHERE id = ?', s.coupon_id);
        }
      });
    }
    run("UPDATE credit_orders SET status = 'expirado' WHERE status = 'pendente' AND expires_at <= ?", t);
    return stale.length;
  }

  const resContext = (id) => one(`SELECT r.*, e.title AS e_title, e.venue_id, e.starts_at, e.ends_at, v.owner_id, v.name AS venue_name, u.name AS user_name
    FROM reservations r JOIN events e ON e.id = r.event_id JOIN venues v ON v.id = e.venue_id JOIN users u ON u.id = r.user_id WHERE r.id = ?`, id);

  /** A reserva acabou de valer (paga ou grátis): avisa a casa e dá pontos se já está confirmada. */
  function afterActivated(resId) {
    const R = resContext(resId);
    if (R.owner_id) {
      ctx.notify(R.owner_id, {
        tag: 'Nova reserva', title: `${displayName(R.user_name)} · ${OFFER_KINDS[R.offer_kind].name} para ${R.guests}`,
        body: `${R.e_title} · chega ${whenLabel(R.arrival_at, now())}${R.total_cents ? ' · ' + brl(R.total_cents) + ' pago' : ''}${R.status === 'pendente' ? ' · confirme no painel' : ''}`,
        link: '#/painel/reservas'
      });
    }
    if (R.status === RES_STATUS.CONFIRMED) run('UPDATE users SET points = points + ? WHERE id = ?', POINTS.confirmed, R.user_id);
    ctx.refresh([R.user_id]);
    ctx.broadcast();
  }

  async function refundPaid(reservationId) {
    const paid = all("SELECT * FROM payments WHERE reservation_id = ? AND status = 'pago'", reservationId);
    for (const p of paid) {
      await payments.refund({ externalId: p.external_id, amountCents: p.amount_cents });
      run("UPDATE payments SET status = 'reembolsado' WHERE id = ?", p.id);
    }
    run("UPDATE payments SET status = 'cancelado' WHERE reservation_id = ? AND status = 'pendente'", reservationId);
    return paid.reduce((s, p) => s + p.amount_cents, 0);
  }

  async function createReservation(user, body) {
    need(user.role === 'user', 'Contas de estabelecimento não fazem reservas.', 403);
    expireStale();
    const t = now();
    const row = ctx.eventRow(body.eventId);
    need(!row.cancelled, 'Esse evento foi cancelado pela casa.');
    need(row.ends_at > t, 'Esse rolê já acabou.');
    const venue = ctx.venueRow(row.venue_id);
    need(venue.owner_id, 'Essa casa ainda não recebe reservas pelo RADAR.');
    const offerRow = ctx.offerRows(row.id).find((o) => o.kind === body.offer);
    need(offerRow, 'Escolha uma forma de entrar.');
    const offer = ctx.mapOffer(offerRow);
    const guests = int(body.guests);
    need(Number.isInteger(guests) && guests >= 1 && guests <= maxGuests(offer), `Escolha de 1 a ${maxGuests(offer)} pessoas.`);
    const arrivalAt = int(body.arrivalAt);
    need(isValidArrival({ startsAt: row.starts_at, endsAt: row.ends_at }, arrivalAt, t), 'Escolha um dos horários de chegada da lista.');
    need(!one(`SELECT 1 AS x FROM reservations WHERE user_id = ? AND event_id = ? AND status IN ${ACTIVE}`, user.id, row.id),
      'Você já tem uma reserva ativa neste rolê. Veja em Reservas.', 409);
    need(hasRoom(row.id, offerRow, guests), offer.group ? `${offer.name}: esgotou para este evento.` : 'Não há vagas para tanta gente nessa forma de entrar. Tente menos pessoas ou outra opção.', 409);
    const coupon = body.coupon ? findCoupon(userCoupons(user.id), body.coupon, venue.id) : null;
    need(!body.coupon || coupon, 'Esse cupom não existe, já foi usado ou não vale nesta casa.');
    const q = quote(offer, guests, coupon);
    const method = q.total ? (body.method === 'card' ? 'card' : 'pix') : null;
    const code = uniqueCode();
    const charge = q.total ? await payments.createCharge({ amountCents: q.total, method, reference: code }) : null;

    const created = now();
    let paymentId = null;
    const resId = tx(() => {
      need(hasRoom(row.id, offerRow, guests), 'As vagas acabaram enquanto você reservava.', 409);
      const status = q.total ? RES_STATUS.AWAITING_PAYMENT : statusAfterPayment(offer);
      const couponId = coupon && q.disc ? coupon.id : null;
      const id = Number(run(`INSERT INTO reservations (code, user_id, event_id, offer_kind, guests, arrival_at, note, subtotal_cents, discount_cents, fee_cents, total_cents, coupon_id, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, code, user.id, row.id, offer.kind, guests, arrivalAt, text(body.note, 120), q.sub, q.disc, q.fee, q.total, couponId, status, created, created).lastInsertRowid);
      if (couponId) run('UPDATE coupons SET used_at = ? WHERE id = ?', created, couponId);
      if (charge) {
        paymentId = Number(run(`INSERT INTO payments (reservation_id, provider, method, status, amount_cents, external_id, pix_code, expires_at, created_at)
          VALUES (?, ?, ?, 'pendente', ?, ?, ?, ?, ?)`, id, payments.name, method, q.total, charge.externalId, charge.pixCode || null, charge.expiresAt || null, created).lastInsertRowid);
      }
      run('INSERT OR IGNORE INTO going (user_id, event_id, created_at) VALUES (?, ?, ?)', user.id, row.id, created);
      return id;
    });
    if (charge && charge.status === 'pago') markPaid(paymentId);
    else if (!charge) afterActivated(resId);
    return { reservation: reservationFor(user.id, code) };
  }

  /** Confirmação do provedor (webhook) ou do modo simulado. */
  function markPaid(paymentId) {
    const p = one('SELECT * FROM payments WHERE id = ?', paymentId);
    need(p, 'Pagamento não encontrado.', 404);
    if (p.status === 'pago') return;
    need(p.status === 'pendente', 'Esse pagamento não pode mais ser confirmado.', 409);
    const R = one('SELECT * FROM reservations WHERE id = ?', p.reservation_id);
    const offer = ctx.mapOffer(ctx.offerRows(R.event_id).find((o) => o.kind === R.offer_kind));
    tx(() => {
      run("UPDATE payments SET status = 'pago', paid_at = ? WHERE id = ?", now(), p.id);
      run("UPDATE reservations SET status = ?, updated_at = ? WHERE id = ? AND status = 'aguardando_pagamento'", statusAfterPayment(offer), now(), R.id);
    });
    afterActivated(R.id);
  }

  function simulatePayment(user, paymentId) {
    need(payments.canSimulate, 'O modo de pagamento simulado está desligado.', 403);
    const p = one('SELECT p.*, r.user_id, r.code FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE p.id = ?', int(paymentId));
    need(p && p.user_id === user.id, 'Pagamento não encontrado.', 404);
    expireStale();
    const fresh = one('SELECT status FROM payments WHERE id = ?', p.id).status;
    need(fresh === 'pendente', fresh === 'expirado' ? 'O código Pix expirou. Faça a reserva de novo.' : 'Esse pagamento já foi processado.', 409);
    markPaid(p.id);
    return { reservation: reservationFor(user.id, p.code) };
  }

  async function cancelReservation(user, rawCode) {
    const R = one('SELECT r.*, e.venue_id, e.title AS e_title, v.owner_id FROM reservations r JOIN events e ON e.id = r.event_id JOIN venues v ON v.id = e.venue_id WHERE r.code = ? AND r.user_id = ?', normalizeCode(rawCode), user.id);
    need(R, 'Reserva não encontrada.', 404);
    need(canCancel({ status: R.status, checkedInAt: R.checked_in_at, arrivalAt: R.arrival_at }, now()),
      'Pelo app dá para cancelar até 2h antes da chegada. Fale com a casa pelo chat.', 409);
    const wasActive = R.status !== RES_STATUS.AWAITING_PAYMENT;
    const refunded = await refundPaid(R.id);
    tx(() => {
      run("UPDATE reservations SET status = 'cancelada', updated_at = ? WHERE id = ?", now(), R.id);
      if (R.coupon_id) run('UPDATE coupons SET used_at = NULL WHERE id = ?', R.coupon_id);
    });
    if (wasActive && R.owner_id) {
      ctx.notify(R.owner_id, { tag: 'Cancelamento', title: `${displayName(user.name)} cancelou a reserva`, body: `${OFFER_KINDS[R.offer_kind].name} · ${R.guests} pessoas · ${R.e_title}`, link: '#/painel/reservas' });
    }
    ctx.broadcast();
    return { reservation: reservationFor(user.id, R.code), refundedCents: refunded };
  }

  /* ---------- do lado da casa ---------- */
  function venueReservation(user, rawCode) {
    const v = ctx.ownedVenue(user);
    const code = normalizeCode(rawCode);
    need(code, 'Código inválido. Ele tem o formato R-XXXXXX.');
    const R = one('SELECT r.* FROM reservations r JOIN events e ON e.id = r.event_id WHERE r.code = ? AND e.venue_id = ?', code, v.id);
    need(R, 'Essa reserva não é da sua casa.', 404);
    return { v, R };
  }

  function confirmReservation(user, code) {
    const { v, R } = venueReservation(user, code);
    need(R.status === RES_STATUS.PENDING, 'Só reservas aguardando a casa podem ser confirmadas.', 409);
    run("UPDATE reservations SET status = 'confirmada', updated_at = ? WHERE id = ?", now(), R.id);
    run('UPDATE users SET points = points + ? WHERE id = ?', POINTS.confirmed, R.user_id);
    ctx.notify(R.user_id, { tag: 'Reserva confirmada', title: `${v.name} confirmou ${PHRASE[R.offer_kind]}`, body: `${whenLabel(R.arrival_at, now())} · ${R.guests} pessoas. Seu QR já está liberado.`, link: `#/reserva/${R.code}` });
    ctx.refresh([user.id]);
    return { ok: true };
  }

  async function declineReservation(user, code) {
    const { v, R } = venueReservation(user, code);
    need(R.status === RES_STATUS.PENDING, 'Só reservas aguardando a casa podem ser recusadas.', 409);
    const refunded = await refundPaid(R.id);
    tx(() => {
      run("UPDATE reservations SET status = 'recusada', updated_at = ? WHERE id = ?", now(), R.id);
      if (R.coupon_id) run('UPDATE coupons SET used_at = NULL WHERE id = ?', R.coupon_id);
    });
    ctx.notify(R.user_id, { tag: 'Reserva', title: `${v.name} não conseguiu confirmar`, body: refunded ? `Os ${brl(refunded)} voltam para você. Que tal a lista?` : 'Tente outro horário ou a lista.', link: `#/reserva/${R.code}` });
    ctx.refresh([user.id]);
    ctx.broadcast();
    return { ok: true };
  }

  function checkIn(user, code) {
    const { v, R } = venueReservation(user, code);
    const e = one('SELECT * FROM events WHERE id = ?', R.event_id);
    need(!R.checked_in_at, `Essa entrada já foi registrada às ${hm(R.checked_in_at || 0)}.`, 409);
    need(R.status === RES_STATUS.CONFIRMED, R.status === RES_STATUS.PENDING ? 'Confirme a reserva antes de registrar a entrada.' : 'Essa reserva não está ativa.', 409);
    need(canCheckIn({ status: R.status, checkedInAt: null }, { startsAt: e.starts_at, endsAt: e.ends_at }, now()), 'A entrada abre 2h antes do evento.', 409);
    const t = now();
    run('UPDATE reservations SET checked_in_at = ?, updated_at = ? WHERE id = ?', t, t, R.id);
    run('UPDATE users SET points = points + ? WHERE id = ?', POINTS.checkin, R.user_id);
    const visits = one('SELECT COUNT(*) AS n FROM reservations r JOIN events e ON e.id = r.event_id WHERE r.user_id = ? AND e.venue_id = ? AND r.checked_in_at IS NOT NULL', R.user_id, v.id).n;
    const left = LOYALTY_GOAL - (visits % LOYALTY_GOAL || LOYALTY_GOAL);
    ctx.notify(R.user_id, { tag: 'Entrada', title: `Entrada feita no ${v.name}. +${POINTS.checkin} pontos`, body: left ? `Faltam ${left} entradas para o drink por conta da casa.` : 'Seu drink por conta da casa está liberado! Mostre esta mensagem no bar.', link: `#/reserva/${R.code}` });
    ctx.refresh([user.id]);
    const customer = one('SELECT name FROM users WHERE id = ?', R.user_id).name;
    return { code: R.code, customer: displayName(customer), guests: R.guests, offer: OFFER_KINDS[R.offer_kind].name, checkedInAt: t };
  }

  return {
    userCoupons, userReservations, reservationFor, expireStale, refundPaid,
    createReservation, markPaid, simulatePayment, cancelReservation,
    confirmReservation, declineReservation, checkIn
  };
}
