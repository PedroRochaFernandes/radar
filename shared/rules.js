/** Números do produto num lugar só. */

/** Taxa do RADAR sobre o valor pago antecipado, em %. */
export const SERVICE_FEE_PCT = 8;

/** Pontos por ação. */
export const POINTS = Object.freeze({ confirmed: 30, checkin: 50, review: 20 });

/** Pontos mínimos de cada nível; o índice + 1 é o número do nível. */
export const LEVELS = Object.freeze([0, 150, 400, 800, 1400, 2200]);
export const LEVEL_PERK = 'entrada prioritária em casas parceiras';

export function levelFor(points) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1]) i++;
  const next = LEVELS[i + 1] ?? null;
  return { level: i + 1, current: LEVELS[i], next, missing: next == null ? 0 : next - points };
}

/** Entradas no cartão fidelidade até ganhar o drink. */
export const LOYALTY_GOAL = 5;

/** Avisos de marketing com som por pessoa por dia (confirmações e mensagens não contam). */
export const DAILY_PUSH_LIMIT = 3;
/** Avisos patrocinados por pessoa por dia. */
export const SPONSORED_DAILY_LIMIT = 1;

export const FLASH_PROMO_MINUTES = 120;
export const PIX_EXPIRY_MINUTES = 10;
/** Cancelamento com reembolso até esta antecedência da chegada. */
export const CANCEL_FREE_HOURS = 2;
/** Check-in liberado a partir desta antecedência do início do evento. */
export const CHECKIN_EARLY_HOURS = 2;

/** Créditos de boas-vindas para uma casa nova promover o primeiro evento, em centavos. */
export const NEW_VENUE_CREDITS_CENTS = 5000;

/** Desconto do cupom que a casa pode mandar no chat, em %. */
export const VENUE_COUPON_PCT = 15;

/** Pacotes de créditos que a casa pode comprar, em centavos. */
export const CREDIT_PACKS = Object.freeze([5000, 10000, 20000]);

/** Validade do link de nova senha, em minutos. */
export const PASSWORD_RESET_MINUTES = 30;

/** "Últimas vagas" aparece quando sobram até este número. */
export const LOW_SPOTS = 5;
