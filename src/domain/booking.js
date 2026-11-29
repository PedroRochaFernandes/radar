/**
 * Regras de reserva e pagamento.
 * Valores são calculados em centavos para não acumular erro de ponto flutuante.
 */

/** Taxa de serviço do RADAR sobre o valor pago antecipado, em %. */
export const SERVICE_FEE_PCT = 8;

export const RES_STATUS = Object.freeze({ PENDING: 'pendente', CONFIRMED: 'confirmada', CANCELLED: 'cancelada', DECLINED: 'recusada' });

/** Transições permitidas entre estados de uma reserva. */
const TRANSITIONS = {
  pendente: ['confirmada', 'recusada', 'cancelada'],
  confirmada: ['cancelada'],
  cancelada: [],
  recusada: []
};

export const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
export const isActiveReservation = (R) => R.status === RES_STATUS.PENDING || R.status === RES_STATUS.CONFIRMED;
/** Check-in só para reserva confirmada que ainda não entrou. */
export const canCheckIn = (R) => R.status === RES_STATUS.CONFIRMED && !R.checkin;
/** Cancelar só antes de entrar. */
export const canCancel = (R) => isActiveReservation(R) && !R.checkin;

/** Busca um cupom do usuário válido para o lugar. Cupom sem `v` vale em qualquer lugar. */
export function findCoupon(coupons, code, venueId) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return null;
  return coupons.find((x) => x.code === c && (!x.v || x.v === venueId)) || null;
}

/** Máximo de pessoas: o limite da mesa/camarote, ou 10 para lista e ingresso. */
export const maxGuests = (option) => (option.group ? option.max : 10);

/**
 * Orçamento de uma reserva.
 * sub: ingresso × pessoas, ou o sinal fixo do grupo; disc: cupom; fee: taxa sobre (sub − disc).
 */
export function quote(option, qty, coupon) {
  const subC = Math.round((option.group ? option.p : option.p * qty) * 100);
  const discC = coupon && subC ? Math.round((subC * coupon.pct) / 100) : 0;
  const feeC = subC ? Math.round(((subC - discC) * SERVICE_FEE_PCT) / 100) : 0;
  return { sub: subC / 100, disc: discC / 100, fee: feeC / 100, total: (subC - discC + feeC) / 100 };
}

/** Rascunho de reserva no passo 1. Um cupom inválido para o lugar fica só no campo, sem aplicar. */
export function draftBooking(e, { optionKey, couponCode = '', coupons = [], slots }) {
  const o = e.res.find((x) => x.k === optionKey) || e.res[0];
  const applied = findCoupon(coupons, couponCode, e.v);
  return {
    t: 'res', id: e.id, step: 1, opt: o.k,
    qty: o.group ? Math.min(4, o.max) : 2,
    slot: slots[0], note: '',
    coupon: applied ? applied.code : '', couponIn: couponCode || '',
    method: 'pix', err: '', processing: false
  };
}

const ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Código curto e legível de reserva, sem caracteres ambíguos (0/O, 1/I). */
export function reservationId(rand = Math.random) {
  let s = 'R-';
  for (let i = 0; i < 4; i++) s += ID_ALPHABET[Math.floor(rand() * ID_ALPHABET.length)];
  return s;
}

/** Reserva final a partir do rascunho. Mesa e camarote nascem pendentes até a casa confirmar. */
export function buildReservation({ id, customer, event, option, draft, quote: q, methodLabel, at }) {
  return {
    id, cust: customer, ev: event.id, opt: option.k,
    qty: draft.qty, slot: draft.slot, note: draft.note,
    total: q.total,
    method: q.total ? methodLabel : (option.door ? 'Na porta' : 'Grátis'),
    status: option.ok ? RES_STATUS.PENDING : RES_STATUS.CONFIRMED,
    at
  };
}

/** Código "copia e cola" de exemplo. Não é um Pix válido. */
export function pixPayload(draft, total) {
  return '00020126580014br.gov.bcb.pix0136radar-exemplo-' + (draft.id + draft.opt + draft.qty).toLowerCase() +
    '5204000053039865406' + total.toFixed(2) + '5802BR5913RADAR EXEMPLO6009SAO PAULO6304A1B2';
}
