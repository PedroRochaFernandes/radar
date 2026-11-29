import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoReply, byRecent, DEFAULT_REPLY, getThread, unreadForCustomer, unreadForVenue } from '../src/domain/chat.js';
import { applyDefaults, createDb } from '../src/data/seed.js';
import { EVENTS, VENUES } from '../src/data/catalog.js';

test('autoReply reconhece os assuntos mais comuns', () => {
  assert.match(autoReply('Tem mesa para 4?'), /reservar/);
  assert.match(autoReply('Até que horas vale a lista?'), /23h/);
  assert.match(autoReply('Aceita pet?'), /Pet/);
  assert.match(autoReply('Tem opção vegana?'), /veganas/);
  assert.match(autoReply('Posso levar bolo de aniversário?'), /trazer/);
  assert.equal(autoReply('Qual o wifi?'), DEFAULT_REPLY);
});

test('getThread cria conversa vazia e reaproveita a existente', () => {
  const threads = {};
  const a = getThread(threads, 'v3', 'me');
  a.m.push({ f: 'c', x: 'oi', at: '21:00' });
  assert.equal(getThread(threads, 'v3', 'me').m.length, 1);
  assert.equal(Object.keys(threads).length, 1);
});

test('contagem de não lidas por lado e ordenação por recência', () => {
  const { threads } = createDb();
  assert.equal(unreadForCustomer(threads), 1);
  assert.equal(unreadForVenue(threads, 'v2'), 1);
  const sorted = Object.values(threads).filter((t) => t.v === 'v2').sort(byRecent);
  assert.equal(sorted[0].c, 'Camila R.');
});

test('createDb devolve bancos independentes e não altera o catálogo', () => {
  const a = createDb(), b = createDb();
  a.events[0].dest = true;
  a.venues.v2.lot = 'cheio';
  a.user.vibes.add('samba');
  a.reservations.pop();
  assert.equal(b.events[0].dest, undefined);
  assert.equal(b.venues.v2.lot, 'bom');
  assert.equal(b.user.vibes.size, 0);
  assert.equal(b.reservations.length, 4);
  assert.equal(EVENTS[0].x, undefined, 'catálogo não recebe coordenadas');
  assert.equal(VENUES.v2.lot, 'bom');
});

test('eventos do mesmo lugar ficam em posições diferentes no mapa', () => {
  const { events } = createDb();
  const spots = new Set(events.map((e) => e.x + ',' + e.y));
  assert.equal(spots.size, events.length);
});

test('integridade do catálogo: referências e horários válidos', () => {
  const { events, venues, reservations } = createDb();
  const ids = new Set();
  for (const e of events) {
    assert.ok(!ids.has(e.id), 'id repetido: ' + e.id);
    ids.add(e.id);
    assert.ok(venues[e.v], `${e.id} aponta para lugar inexistente`);
    assert.ok(e.e > e.s, `${e.id} termina antes de começar`);
    for (const o of e.res) if (o.group) assert.ok(o.max > 0, `${e.id}/${o.k} sem limite`);
  }
  for (const R of reservations) {
    const e = events.find((x) => x.id === R.ev);
    assert.ok(e, `${R.id} aponta para evento inexistente`);
    assert.ok(e.res.some((o) => o.k === R.opt), `${R.id} usa opção que o evento não tem`);
  }
});

test('applyDefaults só preenche o que está vazio', () => {
  const { user } = createDb();
  user.vibes.add('forro');
  applyDefaults(user);
  assert.deepEqual([...user.vibes], ['forro']);
  assert.ok(user.bairros.size > 0);
});
