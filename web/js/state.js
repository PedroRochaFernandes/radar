/**
 * Estado do app no navegador: o que veio do servidor (/api/bootstrap) e o estado das telas.
 * Não toca no DOM, para as telas poderem ser testadas no Node.
 */
import { arrivalSlots, distanceKm, emptyFilters, eventStatus, matchesFilters, matchScore, ORIGIN } from '../../shared/events.js';
import { findCoupon, isLiveTicket, quote, maxGuests } from '../../shared/booking.js';
import { kmLabel } from '../../shared/format.js';

export const S = {
  loaded: false,
  offset: 0,
  me: null,
  venues: {},
  venueList: [],
  events: [],
  payments: { provider: 'simulado', canSimulate: false },
  follows: new Set(),
  going: new Set(),
  reservations: [],
  threads: [],
  notifications: [],
  unread: 0,
  coupons: [],
  loyalty: {},
  owner: null,
  origin: { ...ORIGIN },
  located: false,
  online: true,
  ui: {
    F: emptyFilters(), view: 'map', sel: null, hv: 'all', myseg: 'up',
    draft: null, err: '', cancelAsk: false, rf: 'pend',
    onb: { vibes: new Set(), bairros: new Set(), budget: '60' },
    promo: { type: 'destaque', eventId: null, text: '' },
    revOpen: null, review: { stars: 0 }, lastCheckin: null, install: null, chatDraft: '',
    forgotSent: null, confirmDelete: false, cancelEvent: null, promoDone: null, focusSearch: false
  }
};

/** Relógio do servidor (corrige o relógio do aparelho). */
export const now = () => Date.now() + S.offset;

export function applyBootstrap(d) {
  S.offset = d.serverTime - Date.now();
  S.me = d.me;
  S.venueList = d.venues;
  S.venues = Object.fromEntries(d.venues.map((v) => [v.id, v]));
  S.events = d.events;
  S.payments = d.payments || S.payments;
  S.follows = new Set(d.follows || []);
  S.going = new Set(d.going || []);
  S.reservations = d.reservations || [];
  S.threads = d.threads || [];
  S.notifications = d.notifications || [];
  S.unread = d.unread || 0;
  S.coupons = d.coupons || [];
  S.loyalty = d.loyalty || {};
  S.owner = d.owner || null;
  S.loaded = true;
}

export const isUser = () => Boolean(S.me && S.me.role === 'user');
export const isOwner = () => Boolean(S.me && S.me.role === 'owner');

export function eventById(id) {
  const n = Number(id);
  return S.events.find((e) => e.id === n) || (S.owner && S.owner.events && S.owner.events.find((e) => e.id === n)) || null;
}
export const venueById = (id) => S.venues[Number(id)] || null;
export const venueOf = (e) => S.venues[e.venueId] || null;
export const statusOf = (e) => eventStatus(e, now());
export const kmTo = (venue) => (venue ? kmLabel(distanceKm(S.origin, venue)) : '');
export const kmOf = (e) => kmTo(venueOf(e));

const userCtx = () => (S.me ? { vibes: S.me.vibes, bairros: S.me.bairros, budget: S.me.budget, follows: S.follows } : null);
export const scoreOf = (e) => matchScore(e, userCtx(), venueOf(e), S.origin);
export const filteredEvents = (F) => S.events.filter((e) => matchesFilters(e, F, { now: now(), venue: venueOf(e), origin: S.origin }));

export const offerOf = (e, kind) => e.offers.find((o) => o.kind === kind) || null;
export const couponFor = (code, venueId) => findCoupon(S.coupons, code, venueId);
export const canBook = (e) => Boolean(e && e.offers.length && venueOf(e) && venueOf(e).onRadar);

export function quoteOf(d) {
  const e = eventById(d.eventId);
  return quote(offerOf(e, d.offer), d.guests, d.coupon ? couponFor(d.coupon, e.venueId) : null);
}

/** Quantas pessoas cabem nessa forma de entrar agora (limite da oferta e vagas restantes). */
export function guestLimit(o) {
  const max = maxGuests(o);
  return !o.group && o.spotsLeft != null ? Math.max(1, Math.min(max, o.spotsLeft)) : max;
}

export function newDraft(eventId, kind, couponCode = '') {
  const e = eventById(eventId);
  const o = offerOf(e, kind) || e.offers[0];
  const slots = arrivalSlots(e, now());
  const applied = couponCode ? couponFor(couponCode, e.venueId) : null;
  return {
    eventId: e.id, step: 1, offer: o.kind, guests: Math.min(o.group ? 4 : 2, guestLimit(o)),
    arrivalAt: slots[0] ?? null, note: '', coupon: applied ? applied.code : '', couponIn: couponCode,
    method: 'pix', err: '', code: null, busy: false
  };
}

export const reservationByCode = (code) => S.reservations.find((r) => r.code === code) || null;
/** Reserva ativa da pessoa nesta casa, para fixar no topo da conversa. */
export const activeTicketAt = (venueId) =>
  S.reservations.find((R) => R.event.venueId === Number(venueId) && isLiveTicket(R) && !R.checkedInAt && R.event.endsAt > now()) || null;
export const threadFor = (venueId) => S.threads.find((t) => t.venueId === Number(venueId)) || { venueId: Number(venueId), messages: [], unread: 0 };
export const ownerThreadFor = (userId) => (S.owner ? S.owner.threads.find((t) => t.userId === Number(userId)) : null) || null;
export const unreadChats = () => S.threads.reduce((s, t) => s + t.unread, 0);
export const ownerUnreadChats = () => (S.owner ? S.owner.threads.reduce((s, t) => s + t.unread, 0) : 0);
export const pendingCount = () => (S.owner ? S.owner.reservations.filter((r) => r.status === 'pendente').length : 0);
