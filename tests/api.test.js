import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, eventByTitle, DEMO_ACCOUNTS, START } from './helpers.js';
import { HOUR, MINUTE, ceil30 } from '../shared/time.js';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

test('catálogo público tem casas e eventos de hoje, sem login', async () => {
  const anon = srv.client();
  const { status, data } = await anon.get('/api/bootstrap');
  assert.equal(status, 200);
  assert.equal(data.me, null);
  assert.ok(data.venues.length >= 10);
  assert.ok(eventByTitle(data, 'Rooftop House Session'));
  assert.ok(data.events.every((e) => e.endsAt > START), 'só eventos que não acabaram');
  assert.equal(data.payments.provider, 'simulado');
});

test('cadastro, sessão por cookie, cupom de boas-vindas e preferências', async () => {
  const c = srv.client();
  const bad = await c.post('/api/auth/signup', { name: 'Bia', email: 'bia@teste.dev', password: '123' });
  assert.equal(bad.status, 400);
  const ok = await c.post('/api/auth/signup', { name: 'Bia Teste', email: 'bia@teste.dev', password: 'senha-forte-1' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.me.role, 'user');
  const dup = await srv.client().post('/api/auth/signup', { name: 'Outra', email: 'BIA@teste.dev', password: 'senha-forte-1' });
  assert.equal(dup.status, 409, 'e-mail repetido, sem diferenciar maiúsculas');
  const upd = await c.put('/api/me', { vibes: ['samba', 'jazz', 'inexistente'], bairros: ['Pinheiros'], budget: '30', prefs: { sponsored: false }, onboarded: true });
  assert.deepEqual(upd.data.me.vibes, ['samba', 'jazz']);
  assert.equal(upd.data.me.prefs.sponsored, false);
  const boot = (await c.get('/api/bootstrap')).data;
  assert.equal(boot.me.email, 'bia@teste.dev');
  assert.deepEqual(boot.coupons.map((x) => x.code), ['RADAR10']);
  await c.post('/api/auth/logout');
  assert.equal((await c.get('/api/bootstrap')).data.me, null);
  assert.equal((await c.login('bia@teste.dev', 'errada-123')).status, 401);
  assert.equal((await c.login('bia@teste.dev', 'senha-forte-1')).status, 200);
});

test('proteções: sem o cabeçalho do app a escrita é recusada; sem login, 401', async () => {
  const c = srv.client();
  await c.login(DEMO_ACCOUNTS.user);
  const noCsrf = await c.raw('PUT', '/api/me', { name: 'Hacker' }, { csrf: false });
  assert.equal(noCsrf.status, 403);
  const anon = await srv.client().post('/api/reservations', {});
  assert.equal(anon.status, 401);
});

test('reserva de camarote com cupom e Pix → casa confirma → entrada → avaliação', async () => {
  const ana = srv.client(), casa = srv.client();
  await ana.login(DEMO_ACCOUNTS.user);
  await casa.login(DEMO_ACCOUNTS.owner);
  let boot = (await ana.get('/api/bootstrap')).data;
  const ev = eventByTitle(boot, 'Rooftop House Session');
  const arrivalAt = ev.startsAt + 30 * MINUTE;

  const wrongCoupon = await ana.post('/api/reservations', { eventId: ev.id, offer: 'camarote', guests: 6, arrivalAt, coupon: 'NAOEXISTE', method: 'pix' });
  assert.equal(wrongCoupon.status, 400);
  const tooMany = await ana.post('/api/reservations', { eventId: ev.id, offer: 'camarote', guests: 9, arrivalAt, method: 'pix' });
  assert.equal(tooMany.status, 400, 'camarote é até 8');
  const badTime = await ana.post('/api/reservations', { eventId: ev.id, offer: 'camarote', guests: 6, arrivalAt: arrivalAt + 7 * MINUTE, method: 'pix' });
  assert.equal(badTime.status, 400, 'chegada fora da grade de 30 min');

  const created = await ana.post('/api/reservations', { eventId: ev.id, offer: 'camarote', guests: 6, arrivalAt, coupon: 'radar10', method: 'pix', note: 'Aniversário' });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const R = created.data.reservation;
  assert.equal(R.status, 'aguardando_pagamento');
  assert.equal(R.totalCents, 14580, 'R$ 150 − 10% + 8% de taxa');
  assert.ok(R.payment.pixCode.includes('145.80'));

  const again = await ana.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 1, arrivalAt, method: 'pix' });
  assert.equal(again.status, 409, 'uma reserva ativa por rolê');

  const paid = await ana.post(`/api/payments/${R.payment.id}/simulate`);
  assert.equal(paid.data.reservation.status, 'pendente', 'camarote espera a casa');

  const casaBoot = (await casa.get('/api/bootstrap')).data;
  assert.ok(casaBoot.owner.reservations.some((x) => x.code === R.code && x.customer === 'Ana L.'), 'a casa vê só o primeiro nome e a inicial');
  assert.ok(casaBoot.unread > 0, 'aviso de nova reserva para a casa');

  const outsider = srv.client();
  await outsider.login('lilas@radar.demo');
  assert.equal((await outsider.post(`/api/venue/reservations/${R.code}/confirm`)).status, 404, 'outra casa não mexe');
  assert.equal((await ana.post(`/api/venue/reservations/${R.code}/confirm`)).status, 403, 'cliente não confirma');

  assert.equal((await casa.post(`/api/venue/reservations/${R.code}/confirm`)).status, 200);
  boot = (await ana.get('/api/bootstrap')).data;
  assert.equal(boot.reservations.find((x) => x.code === R.code).status, 'confirmada');
  assert.ok(boot.notifications.some((n) => n.tag === 'Reserva confirmada'));
  assert.equal(boot.coupons.length, 0, 'RADAR10 foi usado');

  const early = await casa.post('/api/venue/checkin', { code: 'RADAR:' + R.code });
  assert.equal(early.status, 409, 'entrada só abre 2h antes');
  srv.advance(4.5 * HOUR); // 21h30
  const checked = await casa.post('/api/venue/checkin', { code: 'RADAR:' + R.code.toLowerCase() });
  assert.equal(checked.status, 200, JSON.stringify(checked.data));
  assert.equal(checked.data.customer, 'Ana L.');
  assert.equal((await casa.post('/api/venue/checkin', { code: R.code })).status, 409, 'não entra duas vezes');

  boot = (await ana.get('/api/bootstrap')).data;
  assert.ok(boot.me.points >= 420 + 30 + 50);
  const review = await ana.post('/api/reviews', { code: R.code, stars: 5, body: 'Perfeito' });
  assert.equal(review.status, 200);
  assert.equal((await ana.post('/api/reviews', { code: R.code, stars: 4 })).status, 409);
});

test('conversa: cliente pergunta, casa responde com cupom, cupom vale só na casa', async () => {
  const bia = srv.client(), casa = srv.client();
  await bia.login('bia@teste.dev', 'senha-forte-1');
  await casa.login(DEMO_ACCOUNTS.owner);
  let boot = (await bia.get('/api/bootstrap')).data;
  const terraco = boot.venues.find((v) => v.name === 'Terraço Alto');
  assert.equal((await bia.post('/api/messages', { venueId: terraco.id, body: 'Tem mesa para 4?' })).status, 200);
  const owner = (await casa.get('/api/bootstrap')).data.owner;
  const thread = owner.threads.find((t) => t.customer === 'Bia T.');
  assert.equal(thread.unread, 1);
  assert.equal((await casa.post('/api/venue/messages', { userId: thread.userId, body: 'Temos!', coupon: true })).status, 200);
  boot = (await bia.get('/api/bootstrap')).data;
  const t = boot.threads.find((x) => x.venueId === terraco.id);
  assert.equal(t.messages.at(-1).coupon.code, 'TA15');
  assert.equal(t.unread, 1);
  assert.ok(boot.coupons.some((c) => c.code === 'TA15' && c.venueId === terraco.id));
  await bia.post('/api/messages/read', { venueId: terraco.id });
  assert.equal((await bia.get('/api/bootstrap')).data.threads.find((x) => x.venueId === terraco.id).unread, 0);

  const stranger = srv.client();
  await stranger.post('/api/auth/signup', { name: 'Zé Ninguém', email: 'ze@teste.dev', password: 'senha-forte-1' });
  const zeId = (await stranger.get('/api/bootstrap')).data.me.id;
  assert.equal((await casa.post('/api/venue/messages', { userId: zeId, body: 'Promo!' })).status, 403, 'casa não manda spam para quem não falou com ela');
});

test('Pix vencido expira a reserva e devolve o cupom', async () => {
  const c = srv.client();
  await c.post('/api/auth/signup', { name: 'Caio Teste', email: 'caio@teste.dev', password: 'senha-forte-1' });
  const boot = (await c.get('/api/bootstrap')).data;
  const ev = eventByTitle(boot, 'Baile da Barra');
  const arrivalAt = Math.max(ev.startsAt, ceil30(srv.clock.t + 20 * MINUTE));
  const { data } = await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 2, arrivalAt, coupon: 'RADAR10', method: 'pix' });
  assert.equal(data.reservation.status, 'aguardando_pagamento');
  srv.advance(11 * MINUTE);
  const late = await c.post(`/api/payments/${data.reservation.payment.id}/simulate`);
  assert.equal(late.status, 409);
  const after = (await c.get('/api/bootstrap')).data;
  assert.equal(after.reservations[0].status, 'expirada');
  assert.ok(after.coupons.some((x) => x.code === 'RADAR10'), 'cupom de volta');
});

test('casa nova: cadastro, evento com formas de entrar, aviso para seguidores, promoção e cancelamento', async () => {
  const dono = srv.client();
  await dono.post('/api/auth/signup', { name: 'Dona do Bar', email: 'dona@teste.dev', password: 'senha-forte-1', role: 'owner' });
  assert.equal((await dono.post('/api/venue', { name: 'Bar Novo', bairro: 'Pinheiros', vibe: 'boteco', lat: -10, lng: -46 })).status, 400, 'pino fora de SP');
  assert.equal((await dono.post('/api/venue', { name: 'Bar Novo', bairro: 'Pinheiros', vibe: 'boteco', lat: -23.566, lng: -46.689, feats: ['pet', 'x'] })).status, 200);
  let owner = (await dono.get('/api/bootstrap')).data.owner;
  assert.equal(owner.venue.name, 'Bar Novo');
  assert.deepEqual(owner.venue.feats, ['pet']);
  assert.equal(owner.venue.creditsCents, 5000);

  const fan = srv.client();
  await fan.post('/api/auth/signup', { name: 'Fã do Bar', email: 'fa@teste.dev', password: 'senha-forte-1' });
  await fan.post('/api/follows/' + owner.venue.id);

  const startsAt = ceil30(srv.clock.t + 3 * HOUR);
  const bad = await dono.post('/api/venue/events', { title: 'X', vibe: 'boteco', startsAt, endsAt: startsAt - HOUR });
  assert.equal(bad.status, 400);
  const ev = await dono.post('/api/venue/events', {
    title: 'Samba de Teste', vibe: 'samba', startsAt, endsAt: startsAt + 4 * HOUR, priceCents: 2000,
    offers: [{ kind: 'lista', about: 'R$ 15 na porta' }, { kind: 'ingresso', priceCents: 2000 }, { kind: 'mesa', priceCents: 5000, maxGuests: 6 }]
  });
  assert.equal(ev.status, 200, JSON.stringify(ev.data));
  const fanBoot = (await fan.get('/api/bootstrap')).data;
  assert.ok(fanBoot.notifications.some((n) => n.title.includes('Samba de Teste')), 'seguidor recebe o anúncio');
  const pub = eventByTitle(fanBoot, 'Samba de Teste');
  assert.deepEqual(pub.offers.map((o) => o.kind), ['lista', 'ingresso', 'mesa']);

  const promo = await dono.post('/api/venue/promos', { type: 'destaque', eventId: pub.id });
  assert.equal(promo.data.creditsCents, 3000);
  assert.equal((await dono.post('/api/venue/promos', { type: 'seguidores', eventId: pub.id })).status, 402, 'sem saldo');
  assert.ok(eventByTitle((await fan.get('/api/bootstrap')).data, 'Samba de Teste').featured);

  await fan.post('/api/reservations', { eventId: pub.id, offer: 'lista', guests: 3, arrivalAt: startsAt });
  const cancel = await dono.del('/api/venue/events/' + pub.id);
  assert.equal(cancel.data.cancelledReservations, 1);
  const after = (await fan.get('/api/bootstrap')).data;
  assert.equal(after.reservations[0].status, 'cancelada');
  assert.ok(after.notifications.some((n) => n.tag === 'Evento cancelado'));
  assert.equal(eventByTitle(after, 'Samba de Teste'), undefined, 'some do catálogo');
});

test('cancelamento pelo cliente só até 2h antes da chegada, com reembolso', async () => {
  const c = srv.client();
  await c.post('/api/auth/signup', { name: 'Duda Teste', email: 'duda@teste.dev', password: 'senha-forte-1' });
  const boot = (await c.get('/api/bootstrap')).data;
  const ev = boot.events.find((e) => e.title === 'Sunset Eletrônico');
  const { data } = await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 1, arrivalAt: ev.startsAt, method: 'card' });
  assert.equal(data.reservation.status, 'confirmada', 'cartão aprova na hora');
  const res = await c.post(`/api/reservations/${data.reservation.code}/cancel`);
  assert.equal(res.status, 200);
  assert.equal(res.data.refundedCents, 3780);
});

test('lembrete 2h antes é enviado uma vez só', async () => {
  const c = srv.client();
  await c.post('/api/auth/signup', { name: 'Leo Teste', email: 'leo@teste.dev', password: 'senha-forte-1' });
  const boot = (await c.get('/api/bootstrap')).data;
  const ev = boot.events.find((e) => e.title === 'Warehouse 6h');
  await c.post('/api/reservations', { eventId: ev.id, offer: 'ingresso', guests: 1, arrivalAt: ev.startsAt, method: 'card' });
  const saved = srv.clock.t;
  srv.clock.t = ev.startsAt - 90 * MINUTE;
  assert.ok(srv.app.service.runJobs().reminders >= 1);
  srv.app.service.runJobs();
  const notes = (await c.get('/api/bootstrap')).data.notifications.filter((n) => n.tag === 'Lembrete');
  assert.equal(notes.length, 1);
  srv.clock.t = saved;
});
