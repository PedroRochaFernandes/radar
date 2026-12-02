/**
 * Tabela de rotas da API. Cada rota recebe `c` (contexto da requisição) e devolve o JSON da resposta.
 * c: { user, token, body, params, ip, setSession(token), clearSession(), limit(chave) }
 */
import { createRouter, HttpError } from './http.js';

const auth = (c) => { if (!c.user) throw new HttpError(401, 'Entre na sua conta para continuar.'); return c.user; };

export function buildRoutes(service) {
  const r = createRouter();

  /* ---------- público ---------- */
  r.get('/api/health', () => service.health());
  r.get('/api/bootstrap', (c) => service.bootstrap(c.user));
  r.get('/api/venues/:id/reviews', (c) => service.venueReviews(c.params.id));
  r.post('/api/events/:id/view', (c) => { service.recordView(c.params.id); return { ok: true }; });

  /* ---------- conta ---------- */
  r.post('/api/auth/signup', async (c) => {
    c.limit('signup:' + c.ip);
    const { user, token } = await service.signup(c.body);
    c.setSession(token);
    return { me: user };
  });
  r.post('/api/auth/login', async (c) => {
    c.limit('login:' + c.ip);
    const { user, token } = await service.login(c.body);
    c.setSession(token);
    return { me: user };
  });
  r.post('/api/auth/logout', (c) => { service.logout(c.token); c.clearSession(); return { ok: true }; });
  r.post('/api/auth/forgot', (c) => { c.limit('forgot:' + c.ip); return service.requestPasswordReset(c.body); });
  r.post('/api/auth/reset', async (c) => {
    c.limit('reset:' + c.ip);
    const { user, token } = await service.resetPassword(c.body);
    c.setSession(token);
    return { me: user };
  });
  r.put('/api/me', (c) => ({ me: service.updateMe(auth(c), c.body) }));
  r.put('/api/me/password', (c) => service.changePassword(auth(c), c.body, c.token));
  r.delete('/api/me', async (c) => { const out = await service.deleteAccount(auth(c), c.body); c.clearSession(); return out; });

  /* ---------- quem sai ---------- */
  r.post('/api/follows/:venueId', (c) => service.follow(auth(c), c.params.venueId, true));
  r.delete('/api/follows/:venueId', (c) => service.follow(auth(c), c.params.venueId, false));
  r.post('/api/going/:eventId', (c) => service.going(auth(c), c.params.eventId, true));
  r.delete('/api/going/:eventId', (c) => service.going(auth(c), c.params.eventId, false));
  r.post('/api/reservations', (c) => service.createReservation(auth(c), c.body));
  r.post('/api/reservations/:code/cancel', (c) => service.cancelReservation(auth(c), c.params.code));
  r.post('/api/payments/:id/simulate', (c) => service.simulatePayment(auth(c), c.params.id));
  r.post('/api/payments/webhook/:provider', () => { throw new HttpError(501, 'Nenhum provedor de pagamento real configurado.'); }, { noCsrf: true });
  r.post('/api/messages', (c) => service.sendUserMessage(auth(c), c.body));
  r.post('/api/messages/read', (c) => service.markRead(auth(c), c.body));
  r.post('/api/notifications/read', (c) => service.readNotifications(auth(c)));
  r.post('/api/reviews', (c) => service.createReview(auth(c), c.body));

  /* ---------- painel da casa ---------- */
  r.post('/api/venue', (c) => service.createVenue(auth(c), c.body));
  r.put('/api/venue', (c) => service.updateVenue(auth(c), c.body));
  r.post('/api/venue/events', (c) => service.createEvent(auth(c), c.body));
  r.put('/api/venue/events/:id', (c) => service.updateEvent(auth(c), c.params.id, c.body));
  r.delete('/api/venue/events/:id', (c) => service.cancelEvent(auth(c), c.params.id));
  r.post('/api/venue/reservations/:code/confirm', (c) => service.confirmReservation(auth(c), c.params.code));
  r.post('/api/venue/reservations/:code/decline', (c) => service.declineReservation(auth(c), c.params.code));
  r.post('/api/venue/checkin', (c) => service.checkIn(auth(c), c.body.code));
  r.post('/api/venue/messages', (c) => service.sendVenueMessage(auth(c), c.body));
  r.post('/api/venue/messages/read', (c) => service.markRead(auth(c), c.body));
  r.post('/api/venue/reviews/:id/reply', (c) => service.replyReview(auth(c), c.params.id, c.body));
  r.post('/api/venue/promos', (c) => service.buyPromo(auth(c), c.body));
  r.post('/api/venue/credits', (c) => service.buyCredits(auth(c), c.body));
  r.post('/api/venue/credits/:id/simulate', (c) => service.simulateCredits(auth(c), c.params.id));

  return r;
}
