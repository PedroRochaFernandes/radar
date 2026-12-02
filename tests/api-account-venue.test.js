import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, eventByTitle, DEMO_ACCOUNTS } from './helpers.js';
import { HOUR, MINUTE, ceil30 } from '../shared/time.js';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

const signup = async (name, email) => {
  const c = srv.client();
  await c.post('/api/auth/signup', { name, email, password: 'senha-forte-1' });
  return c;
};

test('nova senha por e-mail: link vale uma vez, troca a senha e encerra sessões', async () => {
  const c = await signup('Rita Teste', 'rita@teste.dev');
  const other = srv.client();
  await other.login('rita@teste.dev', 'senha-forte-1');
  const unknown = await srv.client().post('/api/auth/forgot', { email: 'ninguem@teste.dev' });
  assert.equal(unknown.status, 200, 'não revela se a conta existe');
  assert.equal(unknown.data.devLink, undefined);
  const { data } = await srv.client().post('/api/auth/forgot', { email: 'RITA@teste.dev' });
  assert.match(data.devLink, /^http:\/\/radar\.test\/#\/nova-senha\//);
  assert.match(srv.mailer.outbox.at(-1).text, /nova-senha/);
  const token = data.devLink.split('/').pop();
  assert.equal((await srv.client().post('/api/auth/reset', { token, password: '123' })).status, 400);
  const reset = srv.client();
  assert.equal((await reset.post('/api/auth/reset', { token, password: 'outra-senha-2' })).status, 200);
  assert.equal((await reset.get('/api/bootstrap')).data.me.email, 'rita@teste.dev', 'já entra logado');
  assert.equal((await srv.client().post('/api/auth/reset', { token, password: 'outra-senha-3' })).status, 410, 'link usado não vale de novo');
  assert.equal((await other.get('/api/bootstrap')).data.me, null, 'outras sessões caem');
  assert.equal((await c.get('/api/bootstrap')).data.me, null);
  assert.equal((await srv.client().login('rita@teste.dev', 'outra-senha-2')).status, 200);
});

test('link de nova senha expira em 30 minutos', async () => {
  await signup('Tom Teste', 'tom@teste.dev');
  const { data } = await srv.client().post('/api/auth/forgot', { email: 'tom@teste.dev' });
  srv.advance(31 * MINUTE);
  assert.equal((await srv.client().post('/api/auth/reset', { token: data.devLink.split('/').pop(), password: 'outra-senha-2' })).status, 410);
});

test('trocar senha pede a atual e mantém só a sessão de quem trocou', async () => {
  const c = await signup('Gabi Teste', 'gabi@teste.dev');
  const other = srv.client();
  await other.login('gabi@teste.dev', 'senha-forte-1');
  assert.equal((await c.put('/api/me/password', { current: 'errada-000', next: 'nova-senha-1' })).status, 403);
  assert.equal((await c.put('/api/me/password', { current: 'senha-forte-1', next: 'nova-senha-1' })).status, 200);
  assert.ok((await c.get('/api/bootstrap')).data.me);
  assert.equal((await other.get('/api/bootstrap')).data.me, null);
});

test('excluir conta apaga dados pessoais e não deixa entrar de novo', async () => {
  const c = await signup('Igor Teste', 'igor@teste.dev');
  const terraco = (await c.get('/api/bootstrap')).data.venues.find((v) => v.name === 'Terraço Alto');
  await c.post('/api/follows/' + terraco.id);
  const ev = eventByTitle((await c.get('/api/bootstrap')).data, 'Sunset Eletrônico');
  const res = await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 2, arrivalAt: ev.startsAt, method: 'card' });
  assert.equal(res.status, 200);
  assert.equal((await c.raw('DELETE', '/api/me', { password: 'errada-000' })).status, 403);
  const gone = await c.raw('DELETE', '/api/me', { password: 'senha-forte-1' });
  assert.equal(gone.status, 200);
  assert.equal(gone.data.cancelledReservations, 1);
  const r = srv.db.prepare('SELECT status FROM reservations WHERE code = ?').get(res.data.reservation.code);
  assert.equal(r.status, 'cancelada', 'reserva futura é cancelada');
  const pay = srv.db.prepare('SELECT p.status FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE r.code = ?').get(res.data.reservation.code);
  assert.equal(pay.status, 'reembolsado', 'e o valor volta');
  assert.equal((await c.get('/api/bootstrap')).data.me, null);
  assert.equal((await srv.client().login('igor@teste.dev', 'senha-forte-1')).status, 401);
  const row = srv.db.prepare("SELECT name, email FROM users WHERE email LIKE 'excluida-%'").get();
  assert.equal(row.name, 'Conta excluída');
  const casa = srv.client();
  await casa.login(DEMO_ACCOUNTS.owner);
  assert.equal((await casa.raw('DELETE', '/api/me', { password: DEMO_ACCOUNTS.password })).status, 409, 'casa não se exclui pelo app');
});

test('vagas: camarote esgota, a vaga volta quando o Pix expira', async () => {
  const casa = srv.client();
  await casa.login(DEMO_ACCOUNTS.owner);
  const boot = (await casa.get('/api/bootstrap')).data;
  const ev = boot.owner.events.find((e) => e.title === 'Sunset Eletrônico');
  assert.equal((await casa.put('/api/venue/events/' + ev.id, { capacities: { camarote: 1 } })).status, 200);
  const a = await signup('Ana Vaga', 'vaga1@teste.dev'), b = await signup('Beto Vaga', 'vaga2@teste.dev');
  const pub = eventByTitle((await a.get('/api/bootstrap')).data, 'Sunset Eletrônico');
  assert.deepEqual(pub.offers.find((o) => o.kind === 'camarote').spotsLeft, 1);
  const first = await a.post('/api/reservations', { eventId: pub.id, offer: 'camarote', guests: 4, arrivalAt: pub.startsAt, method: 'pix' });
  assert.equal(first.status, 200);
  const second = await b.post('/api/reservations', { eventId: pub.id, offer: 'camarote', guests: 4, arrivalAt: pub.startsAt, method: 'pix' });
  assert.equal(second.status, 409);
  assert.match(second.data.error, /esgotou/);
  assert.equal(eventByTitle((await b.get('/api/bootstrap')).data, 'Sunset Eletrônico').offers.find((o) => o.kind === 'camarote').spotsLeft, 0);
  srv.advance(11 * MINUTE);
  assert.equal((await b.post('/api/reservations', { eventId: pub.id, offer: 'camarote', guests: 4, arrivalAt: pub.startsAt, method: 'pix' })).status, 200, 'Pix vencido libera a vaga');
  assert.equal((await casa.put('/api/venue/events/' + ev.id, { capacities: { camarote: null } })).status, 200, 'pode voltar a sem limite');
});

test('vagas por pessoa no ingresso e limite mínimo ao editar', async () => {
  const casa = srv.client();
  await casa.login(DEMO_ACCOUNTS.owner);
  const ev = (await casa.get('/api/bootstrap')).data.owner.events.find((e) => e.title === 'Sunset Eletrônico');
  await casa.put('/api/venue/events/' + ev.id, { capacities: { ingresso: 3 } });
  const c = await signup('Caio Vaga', 'vaga3@teste.dev');
  assert.equal((await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 4, arrivalAt: ev.startsAt, method: 'card' })).status, 409);
  assert.equal((await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 3, arrivalAt: ev.startsAt, method: 'card' })).status, 200);
  assert.equal((await casa.put('/api/venue/events/' + ev.id, { capacities: { ingresso: 2 } })).status, 409, 'não fica abaixo de quem já reservou');
});

test('editar evento: texto livre, horário só sem reservas', async () => {
  const casa = srv.client();
  await casa.login(DEMO_ACCOUNTS.owner);
  const startsAt = ceil30(srv.clock.t + 30 * HOUR);
  const { data } = await casa.post('/api/venue/events', { title: 'Festa Teste', vibe: 'eletronica', startsAt, endsAt: startsAt + 4 * HOUR, offers: [{ kind: 'lista' }] });
  assert.equal((await casa.put('/api/venue/events/' + data.id, { title: 'Festa Teste 2', tags: ['Novo'], startsAt: startsAt + HOUR, endsAt: startsAt + 5 * HOUR })).status, 200);
  const c = await signup('Duda Edita', 'edita@teste.dev');
  const pub = eventByTitle((await c.get('/api/bootstrap')).data, 'Festa Teste 2');
  assert.equal(pub.startsAt, startsAt + HOUR);
  await c.post('/api/reservations', { eventId: pub.id, offer: 'lista', guests: 2, arrivalAt: pub.startsAt });
  assert.equal((await casa.put('/api/venue/events/' + data.id, { startsAt: startsAt + 2 * HOUR, endsAt: startsAt + 6 * HOUR })).status, 409);
  const lilas = srv.client();
  await lilas.login('lilas@radar.demo');
  assert.equal((await lilas.put('/api/venue/events/' + data.id, { title: 'Hack' })).status, 404, 'outra casa não edita');
});

test('créditos: pacote via Pix soma ao saldo; valor fora dos pacotes é recusado', async () => {
  const casa = srv.client();
  await casa.login('quintal@radar.demo');
  const before = (await casa.get('/api/bootstrap')).data.owner.venue.creditsCents;
  assert.equal((await casa.post('/api/venue/credits', { amountCents: 1234 })).status, 400);
  const { data } = await casa.post('/api/venue/credits', { amountCents: 10000 });
  assert.equal(data.order.status, 'pendente');
  assert.ok(data.order.pixCode);
  assert.equal((await casa.get('/api/bootstrap')).data.owner.creditOrder.id, data.order.id);
  const other = srv.client();
  await other.login(DEMO_ACCOUNTS.owner);
  assert.equal((await other.post(`/api/venue/credits/${data.order.id}/simulate`)).status, 404, 'pedido de outra casa');
  assert.equal((await casa.post(`/api/venue/credits/${data.order.id}/simulate`)).status, 200);
  const after = (await casa.get('/api/bootstrap')).data;
  assert.equal(after.owner.venue.creditsCents, before + 10000);
  assert.equal(after.owner.creditOrder, null);
  assert.ok(after.notifications.some((n) => n.tag === 'Créditos'));
});

test('saúde do servidor', async () => {
  const { data } = await srv.client().get('/api/health');
  assert.equal(data.ok, true);
});
