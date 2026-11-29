/** Formatação e utilitários sem dependência de DOM. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Valor com centavos: 86.4 → "R$ 86,40". */
export const brl = (value) => BRL.format(value);

/** Preço de vitrine: 0 → "Grátis", 40 → "R$ 40", 86.4 → "R$ 86,40". */
export function money(value) {
  if (!value) return 'Grátis';
  return Number.isInteger(value) ? 'R$ ' + value : BRL.format(value);
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para ser colocado em HTML (conteúdo e atributos). */
export const esc = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Hash inteiro estável e não negativo de uma string. */
export function hash(str) {
  let h = 7;
  for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Gerador pseudoaleatório determinístico (mesma semente, mesma sequência). */
export function seededRandom(seed) {
  let x = (hash(seed) % 2147483646) + 1;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

export const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

/** Remove acentos e caixa: "Eletrônica" → "eletronica". Usado na busca. */
export const fold = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** 2.94 → "2,9". */
export const kmLabel = (km) => km.toFixed(1).replace('.', ',');

/** plural(1, 'pessoa', 'pessoas') → "1 pessoa". */
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
