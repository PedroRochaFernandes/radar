/**
 * Estado do protótipo: o banco em memória, o relógio simulado e a navegação dos dois celulares.
 * As telas leem daqui. As regras de negócio (src/domain) não dependem deste módulo.
 */
import { createDb } from './data/seed.js';
import { createClock } from './core/time.js';
import { kmLabel } from './core/format.js';
import { arrivalSlots, distanceKm, emptyFilters, eventStatus, matchScore, matchesFilters } from './domain/events.js';
import { draftBooking, findCoupon, quote } from './domain/booking.js';
import { getThread } from './domain/chat.js';

export const ctx = { db: null, clock: null, phones: null };

/**
 * u: celular de quem sai. b: celular do estabelecimento.
 * route: tela fora das abas; tab: aba atual; stack: telas abertas por cima das abas.
 */
export function createPhones() {
  return {
    u: {
      id: 'u', route: 'welcome', tab: 'home', stack: [], scroll: {},
      F: emptyFilters(), view: 'map', sel: null, hv: 'all', myseg: 'up',
      onb: 1, err: '', draft: '', sheet: null, cancelAsk: false
    },
    b: {
      id: 'b', route: 'login', tab: 'painel', stack: [], scroll: {},
      rf: 'pend', promo: { type: 'destaque', ev: 'e2', win: 'w1', text: 'Gin tônica em dobro até 23h' },
      bought: null, buyErr: '', revOpen: null, draft: '', sheet: null
    }
  };
}

/** Recria tudo. Testes passam um relógio parado e um banco novo. */
export function resetContext({ db, clock } = {}) {
  ctx.db = db || createDb();
  ctx.clock = clock || createClock();
  ctx.phones = createPhones();
  return ctx;
}
resetContext();

export const nowMin = () => ctx.clock.minutes();
export const nowSec = () => ctx.clock.seconds();
export const clockNow = () => ctx.clock.label();

export const top = (p) => p.stack[p.stack.length - 1];
export const findEvent = (id) => ctx.db.events.find((e) => e.id === id);
export const findReservation = (id) => ctx.db.reservations.find((r) => r.id === id);
export const optionOf = (e, k) => e.res.find((o) => o.k === k) || { k, n: k, p: 0 };

export const statusOf = (e) => eventStatus(e, nowMin());
export const kmOf = (e) => kmLabel(distanceKm(e));
export const scoreOf = (e) => matchScore(e, ctx.db.user, ctx.db.venues);
export const filteredEvents = (F) => ctx.db.events.filter((e) => matchesFilters(e, F, { now: nowMin(), venues: ctx.db.venues }));

export const thread = (venueId, customer) => getThread(ctx.db.threads, venueId, customer);
export const meName = () => ctx.db.user.name || 'Cliente demo';
export const custName = (c) => (c === 'me' ? meName() : c);

export const couponFor = (code, venueId) => findCoupon(ctx.db.user.coupons, code, venueId);

export function quoteOf(draft) {
  const e = findEvent(draft.id);
  return quote(optionOf(e, draft.opt), draft.qty, draft.coupon ? couponFor(draft.coupon, e.v) : null);
}

export function newDraft(eventId, optionKey, couponCode) {
  const e = findEvent(eventId);
  return draftBooking(e, { optionKey, couponCode, coupons: ctx.db.user.coupons, slots: arrivalSlots(e, nowMin()) });
}
