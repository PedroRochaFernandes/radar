/** Conversas entre quem sai e a casa, avisos e avaliações. */
import { VENUE_COUPON_PCT, POINTS } from '../../shared/rules.js';
import { displayName } from '../../shared/format.js';
import { normalizeCode } from '../../shared/booking.js';
import { int, need, text } from './context.js';

export function messaging(ctx) {
  const { one, all, run, now } = ctx;

  const couponOf = (m) => (m.coupon_code ? { code: m.coupon_code, pct: m.coupon_pct, about: m.coupon_about, used: Boolean(m.coupon_used) } : null);
  const MSG_SQL = `SELECT m.*, c.code AS coupon_code, c.pct AS coupon_pct, c.about AS coupon_about, c.used_at AS coupon_used, u.name AS user_name
    FROM messages m JOIN users u ON u.id = m.user_id LEFT JOIN coupons c ON c.id = m.coupon_id`;

  function groupThreads(rows, keyOf, extra) {
    const map = new Map();
    for (const m of rows) {
      const k = keyOf(m);
      if (!map.has(k)) map.set(k, { ...extra(m), messages: [], unread: 0, lastAt: 0 });
      const t = map.get(k);
      t.messages.push({ id: m.id, from: m.sender, body: m.body, coupon: couponOf(m), at: m.created_at });
      t.lastAt = m.created_at;
    }
    return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
  }

  function userThreads(userId) {
    const threads = groupThreads(all(`${MSG_SQL} WHERE m.user_id = ? ORDER BY m.created_at, m.id`, userId), (m) => m.venue_id, (m) => ({ venueId: m.venue_id }));
    for (const t of threads) t.unread = one("SELECT COUNT(*) AS n FROM messages WHERE user_id = ? AND venue_id = ? AND sender = 'venue' AND read_at IS NULL", userId, t.venueId).n;
    return threads;
  }

  function venueThreads(venueId) {
    const threads = groupThreads(all(`${MSG_SQL} WHERE m.venue_id = ? ORDER BY m.created_at, m.id`, venueId), (m) => m.user_id, (m) => ({ userId: m.user_id, customer: displayName(m.user_name) }));
    for (const t of threads) t.unread = one("SELECT COUNT(*) AS n FROM messages WHERE user_id = ? AND venue_id = ? AND sender = 'user' AND read_at IS NULL", t.userId, venueId).n;
    return threads;
  }

  function sendUserMessage(user, body) {
    need(user.role === 'user', 'Use o painel para responder clientes.', 403);
    const v = ctx.venueRow(body.venueId);
    need(v.owner_id, 'Essa casa ainda não está no RADAR. Siga a casa para saber quando ela entrar.', 409);
    const msg = text(body.body, 500);
    need(msg, 'Escreva uma mensagem.');
    run("INSERT INTO messages (venue_id, user_id, sender, body, created_at) VALUES (?, ?, 'user', ?, ?)", v.id, user.id, msg, now());
    ctx.notify(v.owner_id, { tag: 'Nova mensagem', title: displayName(user.name), body: msg, link: `#/painel/conversa/${user.id}` });
    ctx.refresh([user.id]);
    return { ok: true };
  }

  function sendVenueMessage(user, body) {
    const v = ctx.ownedVenue(user);
    const customer = one('SELECT id, name FROM users WHERE id = ?', int(body.userId));
    need(customer, 'Cliente não encontrado.', 404);
    const related = one(`SELECT 1 AS x FROM messages WHERE venue_id = ? AND user_id = ?
      UNION SELECT 1 FROM reservations r JOIN events e ON e.id = r.event_id WHERE e.venue_id = ? AND r.user_id = ?`, v.id, customer.id, v.id, customer.id);
    need(related, 'Você só pode escrever para quem falou com a casa ou reservou.', 403);
    const msg = text(body.body, 500);
    const withCoupon = Boolean(body.coupon);
    need(msg || withCoupon, 'Escreva uma mensagem.');
    const t = now();
    let couponId = null, code = null;
    if (withCoupon) {
      const existing = one('SELECT id, code FROM coupons WHERE user_id = ? AND venue_id = ? AND used_at IS NULL', customer.id, v.id);
      if (existing) { couponId = existing.id; code = existing.code; }
      else {
        code = (v.short + VENUE_COUPON_PCT).toUpperCase().replace(/[^A-Z0-9]/g, '');
        couponId = Number(run('INSERT INTO coupons (code, user_id, venue_id, pct, about, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          code, customer.id, v.id, VENUE_COUPON_PCT, `${VENUE_COUPON_PCT}% numa reserva paga no ${v.name}`, t).lastInsertRowid);
      }
    }
    run("INSERT INTO messages (venue_id, user_id, sender, body, coupon_id, created_at) VALUES (?, ?, 'venue', ?, ?, ?)", v.id, customer.id, msg, couponId, t);
    ctx.notify(customer.id, {
      tag: v.name,
      title: withCoupon ? `Você ganhou ${VENUE_COUPON_PCT}% no ${v.name}` : `${v.name} respondeu`,
      body: withCoupon ? `Use ${code} numa reserva paga.` : msg,
      link: `#/conversa/${v.id}`
    });
    ctx.refresh([user.id]);
    return { ok: true };
  }

  function markRead(user, body) {
    const t = now();
    if (user.role === 'owner') {
      const v = ctx.ownedVenue(user);
      run("UPDATE messages SET read_at = ? WHERE venue_id = ? AND user_id = ? AND sender = 'user' AND read_at IS NULL", t, v.id, int(body.userId));
    } else {
      run("UPDATE messages SET read_at = ? WHERE venue_id = ? AND user_id = ? AND sender = 'venue' AND read_at IS NULL", t, int(body.venueId), user.id);
    }
    return { ok: true };
  }

  function notifications(userId) {
    return {
      list: all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 40', userId)
        .map((n) => ({ id: n.id, tag: n.tag, title: n.title, body: n.body, link: n.link, sponsored: Boolean(n.sponsored), createdAt: n.created_at, read: Boolean(n.read_at) })),
      unread: one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', userId).n
    };
  }

  function readNotifications(user) {
    run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', now(), user.id);
    return { ok: true };
  }

  /* ---------- avaliações ---------- */
  function createReview(user, body) {
    const R = one('SELECT r.*, e.venue_id, v.owner_id FROM reservations r JOIN events e ON e.id = r.event_id JOIN venues v ON v.id = e.venue_id WHERE r.code = ? AND r.user_id = ?', normalizeCode(body.code), user.id);
    need(R, 'Reserva não encontrada.', 404);
    need(R.checked_in_at, 'Dá para avaliar depois que a casa registrar sua entrada.', 409);
    need(!one('SELECT 1 AS x FROM reviews WHERE reservation_id = ?', R.id), 'Você já avaliou essa visita.', 409);
    const stars = int(body.stars);
    need(Number.isInteger(stars) && stars >= 1 && stars <= 5, 'Escolha de 1 a 5 estrelas.');
    const review = text(body.body, 400);
    run('INSERT INTO reviews (venue_id, user_id, reservation_id, stars, body, created_at) VALUES (?, ?, ?, ?, ?, ?)', R.venue_id, user.id, R.id, stars, review, now());
    run('UPDATE users SET points = points + ? WHERE id = ?', POINTS.review, user.id);
    if (R.owner_id) ctx.notify(R.owner_id, { tag: 'Avaliação', title: `${displayName(user.name)} deu ${stars} ${stars === 1 ? 'estrela' : 'estrelas'}`, body: review || 'Sem comentário.', link: '#/painel' });
    ctx.refresh([user.id]);
    ctx.broadcast();
    return { ok: true };
  }

  function replyReview(user, reviewId, body) {
    const v = ctx.ownedVenue(user);
    const rv = one('SELECT * FROM reviews WHERE id = ? AND venue_id = ?', int(reviewId), v.id);
    need(rv, 'Avaliação não encontrada.', 404);
    const reply = text(body.reply, 400);
    need(reply, 'Escreva a resposta.');
    run('UPDATE reviews SET reply = ?, replied_at = ? WHERE id = ?', reply, now(), rv.id);
    ctx.notify(rv.user_id, { tag: v.name, title: `${v.name} respondeu sua avaliação`, body: reply, link: '#/reservas' });
    ctx.broadcast();
    return { ok: true };
  }

  return { userThreads, venueThreads, sendUserMessage, sendVenueMessage, markRead, notifications, readNotifications, createReview, replyReview };
}
