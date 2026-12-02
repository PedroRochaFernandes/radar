/**
 * Reservas e pagamento. Valores em centavos.
 * Oferta: { kind, name, priceCents, group, maxGuests, needsConfirmation, door }.
 */
import { SERVICE_FEE_PCT, CANCEL_FREE_HOURS, CHECKIN_EARLY_HOURS } from './rules.js';
import { HOUR } from './time.js';

export const RES_STATUS = Object.freeze({
  AWAITING_PAYMENT: 'aguardando_pagamento',
  PENDING: 'pendente',
  CONFIRMED: 'confirmada',
  CANCELLED: 'cancelada',
  DECLINED: 'recusada',
  EXPIRED: 'expirada'
});

const TRANSITIONS = {
  aguardando_pagamento: ['pendente', 'confirmada', 'cancelada', 'expirada'],
  pendente: ['confirmada', 'recusada', 'cancelada'],
  confirmada: ['cancelada'],
  cancelada: [],
  recusada: [],
  expirada: []
};

export const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
export const isActiveReservation = (R) => R.status === 'aguardando_pagamento' || R.status === 'pendente' || R.status === 'confirmada';
export const isLiveTicket = (R) => R.status === 'pendente' || R.status === 'confirmada';

/** Check-in: reserva confirmada, sem entrada, perto do horário do evento. */
export function canCheckIn(R, e, now) {
  if (R.status !== RES_STATUS.CONFIRMED || R.checkedInAt) return false;
  return now >= e.startsAt - CHECKIN_EARLY_HOURS * HOUR && now <= e.endsAt + HOUR;
}

/** Cancelar com reembolso até 2h antes da chegada; pagamento em aberto pode ser abandonado sempre. */
export function canCancel(R, now) {
  if (R.checkedInAt || !isActiveReservation(R)) return false;
  if (R.status === RES_STATUS.AWAITING_PAYMENT) return true;
  return R.arrivalAt - now >= CANCEL_FREE_HOURS * HOUR;
}

/** Cupom do usuário válido para o lugar. Cupom sem `venueId` vale em qualquer casa. */
export function findCoupon(coupons, code, venueId) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return null;
  return coupons.find((x) => x.code === c && !x.usedAt && (!x.venueId || x.venueId === venueId)) || null;
}

export const maxGuests = (offer) => (offer.group ? offer.maxGuests : 10);

/** sub: preço × pessoas (ou o sinal do grupo); disc: cupom; fee: taxa sobre (sub − disc). */
export function quote(offer, guests, coupon) {
  const sub = offer.group ? offer.priceCents : offer.priceCents * guests;
  const disc = coupon && sub ? Math.round((sub * coupon.pct) / 100) : 0;
  const fee = sub ? Math.round(((sub - disc) * SERVICE_FEE_PCT) / 100) : 0;
  return { sub, disc, fee, total: sub - disc + fee };
}

/** Estado inicial depois de pago (ou na criação, se for grátis). */
export const statusAfterPayment = (offer) => (offer.needsConfirmation ? RES_STATUS.PENDING : RES_STATUS.CONFIRMED);

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Código legível sem caracteres ambíguos (0/O, 1/I). */
export function reservationCode(rand = Math.random) {
  let s = 'R-';
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return s;
}

/** Normaliza o que a casa digita ou lê no QR: "r-ab12cd", "RADAR:R-AB12CD" → "R-AB12CD". */
export function normalizeCode(input) {
  const m = String(input || '').toUpperCase().match(/R-[A-Z0-9]{4,8}/);
  return m ? m[0] : '';
}

/** Conteúdo do QR do ingresso. */
export const ticketQrText = (code) => 'RADAR:' + code;

/** "Copia e cola" de exemplo do provedor simulado. Não é um Pix válido. */
export function pixPayload(reference, cents) {
  return '00020126580014br.gov.bcb.pix0136radar-simulado-' + String(reference).toLowerCase() +
    '5204000053039865406' + (cents / 100).toFixed(2) + '5802BR5913RADAR SIMULADO6009SAO PAULO6304A1B2';
}

/** Rótulo e cor do estado, para as telas. */
export const STATUS_LABEL = {
  aguardando_pagamento: ['Aguardando pagamento', 'warn'],
  pendente: ['Aguardando a casa', 'warn'],
  confirmada: ['Confirmada', 'ok'],
  cancelada: ['Cancelada', 'bad'],
  recusada: ['Recusada', 'bad'],
  expirada: ['Pagamento expirou', 'bad']
};
