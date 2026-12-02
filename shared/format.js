/** Formatação e utilitários sem DOM, usados no servidor e no app. Dinheiro sempre em centavos. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 8640 → "R$ 86,40". */
export const brl = (cents) => BRL.format(cents / 100);

/** Preço de vitrine: 0 → "Grátis", 4000 → "R$ 40", 8640 → "R$ 86,40". */
export function money(cents) {
  if (!cents) return 'Grátis';
  return cents % 100 === 0 ? 'R$ ' + cents / 100 : brl(cents);
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto para HTML (conteúdo e atributos). */
export const esc = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (c) => ESCAPES[c]);

export function hash(str) {
  let h = 7;
  for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Pseudoaleatório determinístico: mesma semente, mesma sequência. */
export function seededRandom(seed) {
  let x = (hash(seed) % 2147483646) + 1;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

export const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

/** "Eletrônica" → "eletronica". */
export const fold = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const kmLabel = (km) => (km < 1 ? Math.round(km * 1000 / 50) * 50 + ' m' : km.toFixed(1).replace('.', ',') + ' km');

export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/** "Lucas Moreira" → "Lucas M.". É o que a casa vê de quem reserva. */
export function displayName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Cliente';
  return parts.length === 1 ? parts[0] : parts[0] + ' ' + parts[parts.length - 1][0].toUpperCase() + '.';
}

export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase() || '?';
