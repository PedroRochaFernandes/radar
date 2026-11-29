import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeFilterCount, arrivalSlots, distanceKm, emptyFilters, eventStatus, fitsBudget, matchesFilters, matchScore, promoActive } from '../src/domain/events.js';
import { createDb } from '../src/data/seed.js';

const ev = (over = {}) => ({ id: 't', v: 'v2', vibe: 'eletronica', day: 'sex', s: 1320, e: 1680, p: 40, res: [], x: 256, y: 244, ...over });

test('eventStatus cobre antes, em breve, agora, encerrado e fim de semana', () => {
  assert.deepEqual(eventStatus(ev(), 1100), { k: 'hoje', l: 'Hoje às 22h' });
  assert.deepEqual(eventStatus(ev(), 1300), { k: 'breve', l: 'Começa em 20 min' });
  assert.deepEqual(eventStatus(ev(), 1330), { k: 'agora', l: 'Rolando agora' });
  assert.equal(eventStatus(ev(), 1680).k, 'fim');
  assert.deepEqual(eventStatus(ev({ day: 'sab', s: 1020 }), 1300), { k: 'fds', l: 'Sáb 17h' });
});

test('distância usa a escala do mapa (1 unidade = 25 m)', () => {
  assert.equal(distanceKm({ x: 170, y: 322 }), 0);
  assert.equal(distanceKm({ x: 170, y: 362 }), 1);
});

test('fitsBudget', () => {
  assert.equal(fitsBudget(ev({ p: 0 }), 'free'), true);
  assert.equal(fitsBudget(ev({ p: 25 }), 'free'), false);
  assert.equal(fitsBudget(ev({ p: 30 }), '30'), true);
  assert.equal(fitsBudget(ev({ p: 35 }), '30'), false);
  assert.equal(fitsBudget(ev({ p: 999 }), 'any'), true);
});

test('matchScore sobe com a vibe e nunca passa de 98', () => {
  const { venues, user } = createDb();
  const base = matchScore(ev(), user, venues);
  user.vibes.add('eletronica');
  assert.equal(matchScore(ev(), user, venues) - base, 30);
  user.bairros.add('Baixo Augusta');
  user.follows.add('v2');
  user.budget = 'any';
  assert.equal(matchScore(ev({ x: 170, y: 322 }), user, venues), 98);
});

test('matchesFilters aplica horário, vibe, preço, distância, comodidade e busca sem acento', () => {
  const { venues } = createDb();
  const ctx = { now: 1300, venues };
  const F = emptyFilters();
  assert.equal(matchesFilters(ev(), F, ctx), true);
  assert.equal(matchesFilters(ev({ day: 'sab' }), F, ctx), false, 'hoje esconde sábado');
  F.time = 'agora';
  assert.equal(matchesFilters(ev({ s: 1500 }), F, ctx), false, 'agora exige começar em até 2h');
  F.time = 'fds';
  F.vibes.add('samba');
  assert.equal(matchesFilters(ev(), F, ctx), false);
  F.vibes.clear();
  F.price = '30';
  assert.equal(matchesFilters(ev({ p: 40 }), F, ctx), false);
  F.price = 'any';
  F.dist = '1';
  assert.equal(matchesFilters(ev(), F, ctx), false, 'Terraço Alto fica a ~2,9 km');
  F.dist = 'any';
  F.feats.add('pet');
  assert.equal(matchesFilters(ev(), F, ctx), false, 'Terraço Alto não é pet friendly');
  F.feats.clear();
  F.feats.add('reserva');
  assert.equal(matchesFilters(ev({ res: [] }), F, ctx), false);
  F.feats.clear();
  F.q = 'eletronica';
  assert.equal(matchesFilters(ev(), F, ctx), true, 'busca sem acento encontra Eletrônica');
  F.q = 'terraco';
  assert.equal(matchesFilters(ev(), F, ctx), true);
  F.q = 'pagode';
  assert.equal(matchesFilters(ev(), F, ctx), false);
  assert.equal(activeFilterCount(F), 0);
});

test('arrivalSlots: de 30 em 30 min, depois de agora + 20 e até 1h antes do fim', () => {
  assert.deepEqual(arrivalSlots(ev(), 1300), [1320, 1350, 1380, 1410]);
  assert.deepEqual(arrivalSlots(ev({ s: 1200, e: 1500 }), 1300), [1320, 1350, 1380, 1410]);
  assert.deepEqual(arrivalSlots(ev({ s: 1200, e: 1400 }), 1300), [1320]);
  assert.deepEqual(arrivalSlots(ev({ day: 'sab', s: 1020, e: 1380 }), 1300), [1020, 1050, 1080, 1110]);
});

test('promoActive compara o fim em minutos com o relógio em segundos', () => {
  assert.equal(promoActive(ev({ promo: { end: 1380 } }), 1379 * 60), true);
  assert.equal(promoActive(ev({ promo: { end: 1380 } }), 1380 * 60), false);
  assert.equal(promoActive(ev(), 0), false);
});
