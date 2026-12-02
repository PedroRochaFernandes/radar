/** Catálogo público, avaliações de uma casa, seguir, "vou" e visualizações. */
import { DAY, dayKey } from '../../shared/time.js';
import { displayName } from '../../shared/format.js';

export function catalog(ctx) {
  const { all, run, one, now } = ctx;

  function getCatalog() {
    const t = now(), rt = ctx.ratings();
    return {
      venues: all('SELECT * FROM venues ORDER BY id').map((v) => ctx.mapVenue(v, rt.get(v.id))),
      events: ctx.loadEvents('cancelled = 0 AND ends_at > ? AND starts_at < ?', [t, t + 8 * DAY])
    };
  }

  function venueReviews(venueId) {
    const v = ctx.venueRow(venueId);
    return {
      reviews: all('SELECT rv.*, u.name AS user_name FROM reviews rv JOIN users u ON u.id = rv.user_id WHERE rv.venue_id = ? ORDER BY rv.created_at DESC LIMIT 5', v.id)
        .map((r) => ({ id: r.id, author: displayName(r.user_name), stars: r.stars, body: r.body, reply: r.reply, createdAt: r.created_at }))
    };
  }

  function follow(user, venueId, on) {
    const v = ctx.venueRow(venueId);
    if (on) run('INSERT OR IGNORE INTO follows (user_id, venue_id, created_at) VALUES (?, ?, ?)', user.id, v.id, now());
    else run('DELETE FROM follows WHERE user_id = ? AND venue_id = ?', user.id, v.id);
    return { ok: true };
  }

  function going(user, eventId, on) {
    const e = ctx.eventRow(eventId);
    if (on) run('INSERT OR IGNORE INTO going (user_id, event_id, created_at) VALUES (?, ?, ?)', user.id, e.id, now());
    else run('DELETE FROM going WHERE user_id = ? AND event_id = ?', user.id, e.id);
    return { ok: true };
  }

  function recordView(eventId) {
    const e = one('SELECT venue_id FROM events WHERE id = ?', Number(eventId));
    if (!e) return;
    run('INSERT INTO views (venue_id, day, count) VALUES (?, ?, 1) ON CONFLICT (venue_id, day) DO UPDATE SET count = count + 1', e.venue_id, dayKey(now()));
  }

  return { catalog: getCatalog, venueReviews, follow, going, recordView };
}
