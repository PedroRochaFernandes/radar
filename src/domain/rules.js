/** Números do produto num lugar só, para ajustar sem caçar pelo código. */

/** Pontos RADAR ganhos por ação. */
export const POINTS = Object.freeze({ booking: 30, checkin: 50, review: 20 });

/** Nível atual da conta demo e quanto falta para o próximo. */
export const LEVEL = Object.freeze({ current: 3, nextAt: 600, perk: 'entrada prioritária em casas parceiras' });

/** Entradas no cartão fidelidade até ganhar o drink. */
export const LOYALTY_GOAL = 5;

/** Avisos por pessoa por dia. */
export const DAILY_PUSH_LIMIT = 3;

/** Duração de uma promoção relâmpago, em minutos. */
export const FLASH_PROMO_MINUTES = 120;

/** Validade do QR do Pix, em segundos. */
export const PIX_EXPIRY_SECONDS = 600;

/** Tempo até uma casa que não está no painel confirmar mesa ou camarote, em ms (simulação). */
export const AUTO_CONFIRM_MS = 6500;
