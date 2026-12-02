/**
 * Monta os serviços. As rotas usam o objeto achatado que sai daqui (service.signup, service.checkIn…).
 */
import { HOUR, hm } from '../../shared/time.js';
import { createContext } from './context.js';
import { accounts } from './accounts.js';
import { catalog } from './catalog.js';
import { bookings } from './bookings.js';
import { messaging } from './messaging.js';
import { venues } from './venues.js';

export function createService(deps) {
  const ctx = createContext(deps);
  ctx.accounts = accounts(ctx);
  ctx.catalog = catalog(ctx);
  ctx.bookings = bookings(ctx);
  ctx.messaging = messaging(ctx);
  ctx.venues = venues(ctx);
  const { now, all, run } = ctx;

  /** Tudo o que o app precisa numa chamada só. */
  function bootstrap(user) {
    ctx.bookings.expireStale();
    const base = { serverTime: now(), payments: { provider: ctx.payments.name, canSimulate: Boolean(ctx.payments.canSimulate) }, ...ctx.catalog.catalog() };
    if (!user) return { ...base, me: null };
    const fresh = ctx.me(user.id);
    const n = ctx.messaging.notifications(user.id);
    const common = { ...base, me: fresh, notifications: n.list, unread: n.unread };
    if (fresh.role === 'owner') return { ...common, owner: ctx.venues.ownerData(fresh) };
    const loyalty = {};
    for (const l of all('SELECT e.venue_id, COUNT(*) AS n FROM reservations r JOIN events e ON e.id = r.event_id WHERE r.user_id = ? AND r.checked_in_at IS NOT NULL GROUP BY e.venue_id', user.id)) loyalty[l.venue_id] = l.n;
    return {
      ...common,
      follows: all('SELECT venue_id FROM follows WHERE user_id = ?', user.id).map((r) => r.venue_id),
      going: all('SELECT event_id FROM going WHERE user_id = ?', user.id).map((r) => r.event_id),
      reservations: ctx.bookings.userReservations(user.id),
      threads: ctx.messaging.userThreads(user.id),
      coupons: ctx.bookings.userCoupons(user.id),
      loyalty
    };
  }

  /** A cada minuto: expira Pix vencidos, manda lembretes 2h antes e limpa sessões velhas. */
  function runJobs() {
    ctx.bookings.expireStale();
    const t = now();
    const due = all(`SELECT r.code, r.user_id, r.arrival_at, e.title, v.name AS venue_name FROM reservations r JOIN events e ON e.id = r.event_id JOIN venues v ON v.id = e.venue_id
      WHERE r.status IN ('pendente', 'confirmada') AND r.arrival_at BETWEEN ? AND ?
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = r.user_id AND n.tag = 'Lembrete' AND n.link = '#/reserva/' || r.code)`, t, t + 2 * HOUR);
    for (const r of due) {
      ctx.notify(r.user_id, { tag: 'Lembrete', title: `${r.title} às ${hm(r.arrival_at)}`, body: `${r.venue_name} · seu QR está em Reservas.`, link: `#/reserva/${r.code}` }, { pref: 'remind' });
    }
    const sessions = run('DELETE FROM sessions WHERE expires_at < ?', t).changes;
    run('DELETE FROM password_resets WHERE expires_at < ?', t - 24 * HOUR);
    return { reminders: due.length, sessionsRemoved: sessions };
  }

  return {
    ...ctx.accounts, ...ctx.catalog, ...ctx.bookings, ...ctx.messaging, ...ctx.venues,
    bootstrap, runJobs, notify: ctx.notify, health: () => ({ ok: Boolean(ctx.one('SELECT 1 AS ok').ok), time: now() })
  };
}
