import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReservation, canCancel, canCheckIn, canTransition, draftBooking, findCoupon, maxGuests, pixPayload, quote, reservationId } from '../src/domain/booking.js';
import { offer } from '../src/data/catalog.js';

const ingresso = offer.ingresso(40);
const camarote = offer.camarote(150, 8, '');
const lista = offer.lista('');

test('quote: ingresso por pessoa com taxa de 8%', () => {
  assert.deepEqual(quote(ingresso, 2, null), { sub: 80, disc: 0, fee: 6.4, total: 86.4 });
});

test('quote: camarote cobra o sinal do grupo, não por pessoa', () => {
  assert.equal(quote(camarote, 8, null).total, 162);
  assert.equal(quote(camarote, 2, null).total, 162);
});

test('quote: cupom desconta antes da taxa', () => {
  assert.deepEqual(quote(camarote, 3, { pct: 15 }), { sub: 150, disc: 22.5, fee: 10.2, total: 137.7 });
  assert.deepEqual(quote(ingresso, 2, { pct: 10 }), { sub: 80, disc: 8, fee: 5.76, total: 77.76 });
});

test('quote: lista é grátis e não gera taxa nem desconto', () => {
  assert.deepEqual(quote(lista, 5, { pct: 10 }), { sub: 0, disc: 0, fee: 0, total: 0 });
});

test('findCoupon respeita o lugar e ignora caixa e espaços', () => {
  const coupons = [{ code: 'RADAR10', pct: 10, v: null }, { code: 'TERRACO15', pct: 15, v: 'v2' }];
  assert.equal(findCoupon(coupons, ' radar10 ', 'v5').code, 'RADAR10');
  assert.equal(findCoupon(coupons, 'TERRACO15', 'v2').pct, 15);
  assert.equal(findCoupon(coupons, 'TERRACO15', 'v5'), null);
  assert.equal(findCoupon(coupons, '', 'v2'), null);
});

test('maxGuests: limite do grupo ou 10', () => {
  assert.equal(maxGuests(camarote), 8);
  assert.equal(maxGuests(ingresso), 10);
});

test('draftBooking escolhe a opção, ajusta pessoas e só aplica cupom válido', () => {
  const e = { id: 'e2', v: 'v2', res: [lista, ingresso, camarote] };
  const coupons = [{ code: 'TERRACO15', pct: 15, v: 'v2' }];
  const d = draftBooking(e, { optionKey: 'camarote', couponCode: 'TERRACO15', coupons, slots: [1320, 1350] });
  assert.equal(d.opt, 'camarote');
  assert.equal(d.qty, 4);
  assert.equal(d.slot, 1320);
  assert.equal(d.coupon, 'TERRACO15');
  const other = draftBooking({ ...e, v: 'v5' }, { optionKey: 'nada', couponCode: 'TERRACO15', coupons, slots: [1200] });
  assert.equal(other.opt, 'lista', 'opção desconhecida cai na primeira');
  assert.equal(other.coupon, '');
  assert.equal(other.couponIn, 'TERRACO15');
});

test('buildReservation: mesa/camarote nascem pendentes; grátis vira "Na porta"', () => {
  const event = { id: 'e2' };
  const draft = { qty: 3, slot: 1380, note: 'oi' };
  const pend = buildReservation({ id: 'R-AAAA', customer: 'me', event, option: camarote, draft, quote: quote(camarote, 3, null), methodLabel: 'Pix', at: '21:50' });
  assert.equal(pend.status, 'pendente');
  assert.equal(pend.method, 'Pix');
  const free = buildReservation({ id: 'R-BBBB', customer: 'me', event, option: lista, draft, quote: quote(lista, 3, null), methodLabel: '—', at: '21:50' });
  assert.equal(free.status, 'confirmada');
  assert.equal(free.method, 'Na porta');
});

test('transições de estado da reserva', () => {
  assert.equal(canTransition('pendente', 'confirmada'), true);
  assert.equal(canTransition('confirmada', 'recusada'), false);
  assert.equal(canTransition('cancelada', 'confirmada'), false);
  assert.equal(canCheckIn({ status: 'confirmada' }), true);
  assert.equal(canCheckIn({ status: 'confirmada', checkin: '22:00' }), false);
  assert.equal(canCheckIn({ status: 'pendente' }), false);
  assert.equal(canCancel({ status: 'pendente' }), true);
  assert.equal(canCancel({ status: 'confirmada', checkin: '22:00' }), false);
});

test('reservationId tem formato R-XXXX sem caracteres ambíguos', () => {
  for (let i = 0; i < 200; i++) assert.match(reservationId(), /^R-[A-HJ-NP-Z2-9]{4}$/);
  let n = 0;
  assert.equal(reservationId(() => (n++ % 2 ? 0 : 0.999)), 'R-9A9A');
});

test('pixPayload é de exemplo e carrega o total', () => {
  const code = pixPayload({ id: 'e2', opt: 'camarote', qty: 3 }, 137.7);
  assert.ok(code.includes('137.70'));
  assert.ok(code.includes('radar-exemplo'));
});
