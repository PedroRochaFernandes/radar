import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ceil30, clockLabel, dayKey, dur, hm, hms, HOUR, isQuietHour, MINUTE, nightIndex, nightLabel, nightLong, spParts, spTime } from '../shared/time.js';
import { brl, displayName, esc, fold, initials, kmLabel, money } from '../shared/format.js';
import { activeFilterCount, arrivalSlots, distanceKm, emptyFilters, eventStatus, fitsBudget, isValidArrival, matchesFilters, matchScore, ORIGIN, promoActive } from '../shared/events.js';
import { canCancel, canCheckIn, canTransition, findCoupon, maxGuests, normalizeCode, quote, reservationCode, statusAfterPayment, ticketQrText } from '../shared/booking.js';
import { levelFor } from '../shared/rules.js';

const SUN_17H = spTime(2026, 11, 29, 17, 0);

test('fuso de São Paulo: horas, dia e a "noite" que vai até as 6h', () => {
  assert.equal(clockLabel(SUN_17H), '17:00');
  assert.equal(hm(spTime(2026, 11, 29, 22, 30)), '22h30');
  assert.equal(dayKey(SUN_17H), '2026-11-29');
  assert.equal(spParts(SUN_17H).wd, 0, 'domingo');
  const madrugada = spTime(2026, 11, 30, 2, 0);
  assert.equal(nightIndex(madrugada), nightIndex(SUN_17H), '2h de segunda ainda é domingo à noite');
  assert.equal(nightLabel(madrugada, SUN_17H), 'Hoje');
  assert.equal(nightLabel(spTime(2026, 11, 30, 21), SUN_17H), 'Amanhã');
  assert.equal(nightLabel(spTime(2026, 12, 2, 21), SUN_17H), 'Qua');
  assert.equal(nightLong(spTime(2026, 12, 2, 21), SUN_17H), 'Quarta, 02/12');
  assert.equal(spTime(2026, 11, 29, 25, 0), spTime(2026, 11, 30, 1, 0), 'hora 25 vira 1h do dia seguinte');
  assert.equal(isQuietHour(spTime(2026, 11, 30, 3)), true);
  assert.equal(isQuietHour(SUN_17H), false);
  assert.equal(ceil30(SUN_17H + MINUTE), SUN_17H + 30 * MINUTE);
});

test('durações e contagem regressiva', () => {
  assert.equal(dur(20), '20 min');
  assert.equal(dur(95), '1h35');
  assert.equal(hms(4799), '1:19:59');
  assert.equal(hms(-5), '0:00');
});

test('formatação', () => {
  assert.equal(money(0), 'Grátis');
  assert.equal(money(4000), 'R$ 40');
  assert.match(money(8640), /R\$\s86,40/);
  assert.match(brl(14580), /145,80/);
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
  assert.equal(fold('Eletrônica'), 'eletronica');
  assert.equal(kmLabel(0.42), '400 m');
  assert.equal(kmLabel(2.94), '2,9 km');
  assert.equal(displayName('Lucas Moreira da Silva'), 'Lucas S.');
  assert.equal(displayName('Bia'), 'Bia');
  assert.equal(initials('Terraço Alto'), 'TA');
});

const ev = (over = {}) => ({ id: 1, venueId: 2, vibe: 'eletronica', startsAt: spTime(2026, 11, 29, 22), endsAt: spTime(2026, 11, 30, 4), priceCents: 4000, tags: [], offers: [{ kind: 'lista' }], ...over });
const venue = { id: 2, name: 'Terraço Alto', bairro: 'Baixo Augusta', lat: -23.553, lng: -46.6545, feats: ['acess'] };

test('situação do evento ao longo da noite', () => {
  assert.deepEqual(eventStatus(ev(), SUN_17H), { k: 'hoje', l: 'Hoje às 22h' });
  assert.deepEqual(eventStatus(ev(), spTime(2026, 11, 29, 21, 40)), { k: 'breve', l: 'Começa em 20 min' });
  assert.equal(eventStatus(ev(), spTime(2026, 11, 30, 1)).k, 'agora');
  assert.equal(eventStatus(ev(), spTime(2026, 11, 30, 4)).k, 'fim');
  assert.deepEqual(eventStatus(ev({ startsAt: spTime(2026, 11, 30, 17), endsAt: spTime(2026, 11, 30, 23) }), SUN_17H), { k: 'depois', l: 'Amanhã 17h' });
});

test('distância, orçamento e "% com você"', () => {
  assert.ok(Math.abs(distanceKm(ORIGIN, venue) - 0.94) < 0.05, 'Terraço Alto fica a ~940 m do ponto da Paulista');
  assert.equal(fitsBudget(ev({ priceCents: 3000 }), '30'), true);
  assert.equal(fitsBudget(ev({ priceCents: 3500 }), '30'), false);
  assert.equal(fitsBudget(ev({ priceCents: 0 }), 'free'), true);
  const user = { vibes: ['eletronica'], bairros: ['Baixo Augusta'], budget: 'any', follows: new Set([2]) };
  assert.ok(matchScore(ev(), user, venue) >= 95);
  assert.ok(matchScore(ev(), { vibes: [], bairros: [], budget: 'free' }, venue) < 60);
  assert.ok(matchScore(ev(), user, venue) <= 98);
});

test('filtros do Explorar', () => {
  const ctx = { now: SUN_17H, venue };
  const F = emptyFilters();
  assert.equal(matchesFilters(ev(), F, ctx), true);
  F.time = 'agora';
  assert.equal(matchesFilters(ev(), F, ctx), false, 'começa em 5h');
  F.time = 'hoje';
  F.price = '30';
  assert.equal(matchesFilters(ev(), F, ctx), false);
  F.price = 'any';
  F.dist = '1';
  assert.equal(matchesFilters(ev(), F, { ...ctx, origin: { lat: -23.5866, lng: -46.6826 } }), false, 'longe');
  F.dist = 'any';
  F.feats.add('pet');
  assert.equal(matchesFilters(ev(), F, ctx), false);
  F.feats.clear();
  F.feats.add('reserva');
  assert.equal(matchesFilters(ev({ offers: [] }), F, ctx), false);
  F.feats.clear();
  F.q = 'terraco';
  assert.equal(matchesFilters(ev(), F, ctx), true, 'busca sem acento');
  F.q = 'samba';
  assert.equal(matchesFilters(ev(), F, ctx), false);
  assert.equal(activeFilterCount(emptyFilters()), 0);
  assert.equal(matchesFilters(ev({ startsAt: spTime(2026, 11, 30, 21), endsAt: spTime(2026, 11, 30, 23) }), emptyFilters(), ctx), false, '"Hoje" esconde amanhã');
});

test('horários de chegada e validação no servidor', () => {
  const e = ev();
  const slots = arrivalSlots(e, SUN_17H);
  assert.deepEqual(slots.map(hm), ['22h', '22h30', '23h', '23h30']);
  assert.deepEqual(arrivalSlots(e, spTime(2026, 11, 30, 2, 20)).map(hm), ['3h'], 'última chegada 1h antes do fim (4h)');
  assert.deepEqual(arrivalSlots(e, spTime(2026, 11, 30, 2, 50)), [], 'perto do fim não dá mais para reservar');
  assert.equal(isValidArrival(e, slots[1], SUN_17H), true);
  assert.equal(isValidArrival(e, slots[1] + 7 * MINUTE, SUN_17H), false);
  assert.equal(isValidArrival(e, e.endsAt - 30 * MINUTE, SUN_17H), false, 'menos de 1h antes do fim');
  assert.equal(promoActive(ev({ promo: { until: SUN_17H + 1 } }), SUN_17H), true);
});

test('orçamento da reserva em centavos', () => {
  const ingresso = { kind: 'ingresso', priceCents: 4000, group: false };
  const camarote = { kind: 'camarote', priceCents: 15000, group: true, maxGuests: 8, needsConfirmation: true };
  assert.deepEqual(quote(ingresso, 2, null), { sub: 8000, disc: 0, fee: 640, total: 8640 });
  assert.deepEqual(quote(camarote, 6, { pct: 10 }), { sub: 15000, disc: 1500, fee: 1080, total: 14580 });
  assert.deepEqual(quote({ kind: 'lista', priceCents: 0 }, 4, { pct: 10 }), { sub: 0, disc: 0, fee: 0, total: 0 });
  assert.equal(maxGuests(camarote), 8);
  assert.equal(maxGuests(ingresso), 10);
  assert.equal(statusAfterPayment(camarote), 'pendente');
  assert.equal(statusAfterPayment(ingresso), 'confirmada');
});

test('cupons, códigos e estados da reserva', () => {
  const coupons = [{ code: 'RADAR10', venueId: null }, { code: 'TA15', venueId: 2 }, { code: 'OLD', venueId: null, usedAt: 1 }];
  assert.equal(findCoupon(coupons, ' radar10', 9).code, 'RADAR10');
  assert.equal(findCoupon(coupons, 'TA15', 9), null);
  assert.equal(findCoupon(coupons, 'OLD', 9), null, 'cupom usado não vale');
  for (let i = 0; i < 100; i++) assert.match(reservationCode(), /^R-[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(normalizeCode('radar:r-ab12cd'), 'R-AB12CD');
  assert.equal(normalizeCode(ticketQrText('R-ZZ99XX')), 'R-ZZ99XX');
  assert.equal(normalizeCode('qualquer coisa'), '');
  assert.equal(canTransition('aguardando_pagamento', 'confirmada'), true);
  assert.equal(canTransition('cancelada', 'confirmada'), false);
  const e = ev();
  assert.equal(canCheckIn({ status: 'confirmada' }, e, e.startsAt - 3 * HOUR), false, 'cedo demais');
  assert.equal(canCheckIn({ status: 'confirmada' }, e, e.startsAt - HOUR), true);
  assert.equal(canCheckIn({ status: 'pendente' }, e, e.startsAt), false);
  assert.equal(canCancel({ status: 'confirmada', arrivalAt: e.startsAt }, e.startsAt - 3 * HOUR), true);
  assert.equal(canCancel({ status: 'confirmada', arrivalAt: e.startsAt }, e.startsAt - HOUR), false);
  assert.equal(canCancel({ status: 'aguardando_pagamento', arrivalAt: e.startsAt }, e.startsAt), true);
});

test('níveis por pontos', () => {
  assert.deepEqual(levelFor(0), { level: 1, current: 0, next: 150, missing: 150 });
  assert.equal(levelFor(420).level, 3);
  assert.equal(levelFor(10_000).next, null);
});
