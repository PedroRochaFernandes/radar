/**
 * Tempo do protótipo.
 *
 * A demo acontece numa sexta-feira que começa às 21h40 e anda em tempo real.
 * Horários de eventos são guardados em minutos desde a meia-noite de sexta:
 * 1320 = 22h; valores acima de 1440 caem na madrugada de sábado (1500 = 1h).
 */

/** Segundos desde a meia-noite de sexta em que a simulação começa (21h40). */
export const SIM_START = (21 * 60 + 40) * 60;

export const pad = (n) => String(n).padStart(2, '0');

/** 1320 → "22h", 1410 → "23h30", 1500 → "1h". */
export function hm(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mi = m % 60;
  return h + 'h' + (mi ? pad(mi) : '');
}

/** Duração curta em minutos: 20 → "20 min", 95 → "1h35". */
export function dur(minutes) {
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + 'h' + (minutes % 60 ? pad(minutes % 60) : '');
}

/** Contagem regressiva: 4799 → "1:19:59", 65 → "1:05". Nunca negativa. */
export function hms(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const x = s % 60;
  return (h ? h + ':' + pad(m) : String(m)) + ':' + pad(x);
}

/** Relógio da barra de status: segundos → "21:40". */
export function clockLabel(seconds) {
  const s = ((seconds % 86400) + 86400) % 86400;
  return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60);
}

/** Relógio que anda junto com o relógio real a partir de `start`. */
export function createClock({ start = SIM_START, now = () => Date.now() } = {}) {
  const t0 = now();
  const seconds = () => start + Math.floor((now() - t0) / 1000);
  return { seconds, minutes: () => Math.floor(seconds() / 60), label: () => clockLabel(seconds()) };
}

/** Relógio parado, para testes. */
export function fixedClock(seconds = SIM_START) {
  return { seconds: () => seconds, minutes: () => Math.floor(seconds / 60), label: () => clockLabel(seconds) };
}
