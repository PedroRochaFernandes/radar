/**
 * Regras sobre eventos: situação no tempo, distância, filtros e "% com você".
 * Evento: { startsAt, endsAt (ms), priceCents, vibe, tags, offers, venueId, promo }.
 */
import { VIBES } from './catalog.js';
import { ceil30, dur, hm, HOUR, MINUTE, nightIndex, nightLabel } from './time.js';
import { fold } from './format.js';

/** Ponto padrão quando a pessoa não libera a localização: Av. Paulista. */
export const ORIGIN = Object.freeze({ lat: -23.5614, lng: -46.6559, label: 'Av. Paulista' });
export const SOON_MINUTES = 120;

const has = (c, x) => (c instanceof Set ? c.has(x) : Array.isArray(c) ? c.includes(x) : false);
const size = (c) => (c instanceof Set ? c.size : c.length);

/** Distância em linha reta (fórmula de haversine), em km. */
export function distanceKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** k: 'agora' | 'breve' | 'hoje' | 'depois' | 'fim'; l: rótulo para a tela. */
export function eventStatus(e, now) {
  if (now >= e.endsAt) return { k: 'fim', l: 'Encerrado' };
  if (now >= e.startsAt) return { k: 'agora', l: 'Rolando agora' };
  const minutes = Math.ceil((e.startsAt - now) / MINUTE);
  if (minutes <= SOON_MINUTES) return { k: 'breve', l: 'Começa em ' + dur(minutes) };
  if (nightIndex(e.startsAt) === nightIndex(now)) return { k: 'hoje', l: 'Hoje às ' + hm(e.startsAt) };
  return { k: 'depois', l: nightLabel(e.startsAt, now) + ' ' + hm(e.startsAt) };
}

export const isHappening = (k) => k === 'agora' || k === 'breve';

/** budget: 'free' | '30' | '60' | 'any' (reais). */
export function fitsBudget(e, budget) {
  if (!budget || budget === 'any') return true;
  if (budget === 'free') return e.priceCents === 0;
  return e.priceCents <= Number(budget) * 100;
}

/** "% com você", de 50 a 98: vibe, bairro, bolso, distância e lugares seguidos. */
export function matchScore(e, user, venue, origin = ORIGIN) {
  let s = 50;
  if (user && has(user.vibes, e.vibe)) s += 30;
  if (user && venue && has(user.bairros, venue.bairro)) s += 8;
  if (fitsBudget(e, user && user.budget)) s += 6;
  if (venue) s += Math.max(0, 6 - distanceKm(origin, venue));
  if (user && user.follows && venue && has(user.follows, venue.id)) s += 4;
  return Math.min(98, Math.round(s));
}

export const emptyFilters = () => ({ time: 'hoje', vibes: new Set(), price: 'any', dist: 'any', feats: new Set(), q: '' });
export const activeFilterCount = (F) => size(F.vibes) + (F.price !== 'any' ? 1 : 0) + (F.dist !== 'any' ? 1 : 0) + size(F.feats);

/** time: 'agora' (rolando ou em até 2h) | 'hoje' (esta noite) | 'semana' (próximos 7 dias). */
export function matchesFilters(e, F, { now, venue, origin = ORIGIN }) {
  const k = eventStatus(e, now).k;
  if (k === 'fim') return false;
  if (F.time === 'agora' && !isHappening(k)) return false;
  if (F.time === 'hoje' && k === 'depois') return false;
  if (F.time === 'semana' && e.startsAt - now > 7 * 24 * HOUR) return false;
  if (size(F.vibes) && !has(F.vibes, e.vibe)) return false;
  if (F.price === 'free' && e.priceCents > 0) return false;
  if ((F.price === '30' || F.price === '60') && e.priceCents > Number(F.price) * 100) return false;
  if (F.dist !== 'any' && venue && distanceKm(origin, venue) > Number(F.dist)) return false;
  for (const f of F.feats) {
    const ok = f === 'reserva' ? e.offers.length > 0 : Boolean(venue) && venue.feats.includes(f);
    if (!ok) return false;
  }
  if (F.q && F.q.trim()) {
    const hay = fold([e.title, venue ? venue.name : '', venue ? venue.bairro : '', VIBES[e.vibe] ? VIBES[e.vibe].l : '', ...(e.tags || [])].join(' '));
    if (!hay.includes(fold(F.q.trim()))) return false;
  }
  return true;
}

/**
 * Horários de chegada da reserva: de 30 em 30 min, até 4 opções, a partir do início
 * do evento ou de daqui a 20 min, e no máximo 1h antes do fim.
 */
export function arrivalSlots(e, now) {
  const first = Math.max(e.startsAt, ceil30(now + 20 * MINUTE));
  const out = [];
  for (let i = 0; i < 4; i++) {
    const t = first + i * 30 * MINUTE;
    if (t <= e.endsAt - HOUR) out.push(t);
  }
  return out;
}

/** O servidor aceita qualquer meia hora válida, com folga para o tempo entre a tela e o envio. */
export function isValidArrival(e, at, now) {
  if (!Number.isFinite(at) || at % (30 * MINUTE) !== 0) return false;
  return at >= e.startsAt && at >= now - 30 * MINUTE && at <= e.endsAt - HOUR;
}

export const promoActive = (e, now) => Boolean(e.promo) && e.promo.until > now;
