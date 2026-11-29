/**
 * Regras sobre eventos: situação no tempo, distância, filtros e "% com você".
 * Funções puras: recebem o que precisam por parâmetro e não leem estado global.
 */
import { DAY_SHORT, VIBES } from '../data/catalog.js';
import { dur, hm } from '../core/time.js';
import { fold } from '../core/format.js';

/** Posição simulada de quem usa o app (perto da Av. Paulista). */
export const ORIGIN = Object.freeze({ x: 170, y: 322 });
/** Quilômetros por unidade do mapa ilustrativo. */
export const KM_PER_UNIT = 0.025;
/** Antecedência máxima, em minutos, para um evento contar como "começa em breve". */
export const SOON_MINUTES = 120;

/** Posiciona o evento no mapa, afastando eventos do mesmo lugar para os pinos não se sobreporem. */
export function placeEvent(e, venues, counts) {
  const i = (counts[e.v] = (counts[e.v] || 0) + 1);
  e.x = venues[e.v].x + (i - 1) * 12;
  e.y = venues[e.v].y - (i - 1) * 10;
  return e;
}

export const distanceKm = (e, origin = ORIGIN) => Math.hypot(e.x - origin.x, e.y - origin.y) * KM_PER_UNIT;

/**
 * Situação do evento no minuto `nowMin`.
 * k: 'agora' | 'breve' | 'hoje' | 'fds' | 'fim'; l: rótulo para a tela.
 */
export function eventStatus(e, nowMin) {
  if (e.day !== 'sex') return { k: 'fds', l: DAY_SHORT[e.day] + ' ' + hm(e.s) };
  if (e.e <= nowMin) return { k: 'fim', l: 'Encerrado' };
  if (e.s <= nowMin) return { k: 'agora', l: 'Rolando agora' };
  const d = e.s - nowMin;
  if (d <= SOON_MINUTES) return { k: 'breve', l: 'Começa em ' + dur(d) };
  return { k: 'hoje', l: 'Hoje às ' + hm(e.s) };
}

export const isHappening = (k) => k === 'agora' || k === 'breve';

/** budget: 'free' | '30' | '60' | 'any'. */
export function fitsBudget(e, budget) {
  if (budget === 'any') return true;
  if (budget === 'free') return e.p === 0;
  return e.p <= Number(budget);
}

/** "% com você": combina vibe, bairro, bolso, distância e lugares seguidos. Vai de 50 a 98. */
export function matchScore(e, user, venues, origin = ORIGIN) {
  let s = 50;
  if (user.vibes.has(e.vibe)) s += 30;
  if (user.bairros.has(venues[e.v].b)) s += 8;
  if (fitsBudget(e, user.budget)) s += 6;
  s += Math.max(0, 6 - distanceKm(e, origin));
  if (user.follows.has(e.v)) s += 4;
  return Math.min(98, Math.round(s));
}

export const emptyFilters = () => ({ time: 'hoje', vibes: new Set(), price: 'any', dist: 'any', feats: new Set(), q: '' });

export const activeFilterCount = (F) => F.vibes.size + (F.price !== 'any' ? 1 : 0) + (F.dist !== 'any' ? 1 : 0) + F.feats.size;

/**
 * Filtros do Explorar.
 * time: 'agora' (rolando ou começando em até 2h) | 'hoje' | 'fds' (até domingo).
 */
export function matchesFilters(e, F, { now, venues, origin = ORIGIN }) {
  const k = eventStatus(e, now).k;
  if (k === 'fim') return false;
  if (F.time === 'agora' && !isHappening(k)) return false;
  if (F.time === 'hoje' && e.day !== 'sex') return false;
  if (F.vibes.size && !F.vibes.has(e.vibe)) return false;
  if (F.price === 'free' && e.p > 0) return false;
  if ((F.price === '30' || F.price === '60') && e.p > Number(F.price)) return false;
  if (F.dist !== 'any' && distanceKm(e, origin) > Number(F.dist)) return false;
  for (const f of F.feats) {
    const ok = f === 'reserva' ? e.res.length > 0 : venues[e.v].feats.includes(f);
    if (!ok) return false;
  }
  if (F.q) {
    const v = venues[e.v];
    if (!fold([e.t, v.n, v.b, VIBES[e.vibe].l].join(' ')).includes(fold(F.q.trim()))) return false;
  }
  return true;
}

/**
 * Horários de chegada oferecidos na reserva: de 30 em 30 min, até 4 opções,
 * começando no início do evento ou, se já começou, daqui a pelo menos 20 min.
 * A última opção é no máximo 1h antes do fim.
 */
export function arrivalSlots(e, nowMin) {
  let first = e.s;
  if (e.day === 'sex') {
    const earliest = nowMin + 20;
    if (earliest > first) first = Math.ceil(earliest / 30) * 30;
  }
  const out = [];
  for (let i = 0; i < 4; i++) {
    const x = first + i * 30;
    if (x <= e.e - 60) out.push(x);
  }
  return out.length ? out : [first];
}

/** Promoção relâmpago ainda valendo? `promo.end` em minutos, `nowSec` em segundos. */
export const promoActive = (e, nowSec) => Boolean(e.promo) && e.promo.end * 60 > nowSec;
