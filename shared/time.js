/**
 * Datas no fuso de São Paulo.
 *
 * Horários são guardados em milissegundos UTC. O Brasil não tem horário de verão
 * desde 2019, então São Paulo fica sempre em UTC−3. Uma "noite" vai até as 6h:
 * um evento à 1h de sábado ainda pertence à noite de sexta.
 */

export const TZ = 'America/Sao_Paulo';
export const SP_OFFSET_MIN = -180;
export const MINUTE = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;
const NIGHT_ENDS_AT = 6 * HOUR;

export const pad = (n) => String(n).padStart(2, '0');

const WEEKDAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAY_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Partes da data no relógio de São Paulo. */
export function spParts(ms) {
  const d = new Date(ms + SP_OFFSET_MIN * MINUTE);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() };
}

/** Instante de uma data e hora de São Paulo. Horas acima de 23 caem no dia seguinte. */
export const spTime = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - SP_OFFSET_MIN * MINUTE;

/** 22h, 23h30. */
export function hm(ms) {
  const p = spParts(ms);
  return p.h + 'h' + (p.mi ? pad(p.mi) : '');
}

/** "21:40". */
export function clockLabel(ms) {
  const p = spParts(ms);
  return pad(p.h) + ':' + pad(p.mi);
}

/** "2026-11-29", no calendário de São Paulo. */
export function dayKey(ms) {
  const p = spParts(ms);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}

/** "29/11". */
export function dateLabel(ms) {
  const p = spParts(ms);
  return `${pad(p.d)}/${pad(p.mo)}`;
}

const dayNumber = (ms) => { const p = spParts(ms); return Math.floor(Date.UTC(p.y, p.mo - 1, p.d) / DAY); };

/** Número da noite a que o instante pertence (a noite termina às 6h). */
export const nightIndex = (ms) => dayNumber(ms - NIGHT_ENDS_AT);

/** Início (18h) da noite de hoje, no relógio de São Paulo. */
export function tonightAt(now, hour = 18) {
  const p = spParts(now - NIGHT_ENDS_AT);
  return spTime(p.y, p.mo, p.d, hour);
}

/** "Hoje", "Amanhã" ou o dia da semana abreviado. */
export function nightLabel(ms, now) {
  const diff = nightIndex(ms) - nightIndex(now);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  return WEEKDAY[spParts(ms - NIGHT_ENDS_AT).wd];
}

/** "Hoje · domingo", "Amanhã · segunda", "Quarta, 02/12". */
export function nightLong(ms, now) {
  const diff = nightIndex(ms) - nightIndex(now);
  const p = spParts(ms - NIGHT_ENDS_AT);
  if (diff === 0) return 'Hoje · ' + WEEKDAY_LONG[p.wd];
  if (diff === 1) return 'Amanhã · ' + WEEKDAY_LONG[p.wd];
  const name = WEEKDAY_LONG[p.wd];
  return name[0].toUpperCase() + name.slice(1) + ', ' + pad(p.d) + '/' + pad(p.mo);
}

export const whenLabel = (ms, now) => nightLabel(ms, now) + ' ' + hm(ms);

/** 20 → "20 min", 95 → "1h35". */
export function dur(minutes) {
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + 'h' + (minutes % 60 ? pad(minutes % 60) : '');
}

/** Contagem regressiva em segundos: 4799 → "1:19:59". Nunca negativa. */
export function hms(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' + pad(m) : String(m)) + ':' + pad(x);
}

/** Entre 1h e 10h ninguém recebe aviso de marketing com som. */
export const isQuietHour = (ms) => { const h = spParts(ms).h; return h >= 1 && h < 10; };

/** Arredonda para cima no próximo múltiplo de 30 min. */
export const ceil30 = (ms) => Math.ceil(ms / (30 * MINUTE)) * 30 * MINUTE;
