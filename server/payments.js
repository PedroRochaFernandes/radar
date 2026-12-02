/**
 * Pagamentos.
 *
 * O resto do sistema só conhece esta interface:
 *   createCharge({ amountCents, method: 'pix' | 'card', reference }) →
 *     { externalId, status: 'pendente' | 'pago', pixCode?, expiresAt? }
 *   refund({ externalId, amountCents }) → { status: 'reembolsado' }
 *
 * Hoje existe o provedor "simulado", que gera um Pix de exemplo e aprova cartão na hora.
 * Para cobrar de verdade, implemente um provedor com a API de um PSP (Mercado Pago,
 * Pagar.me, Stripe…) e confirme pagamentos pelo webhook POST /api/payments/webhook/:provider.
 */
import { randomBytes } from 'node:crypto';
import { pixPayload } from '../shared/booking.js';
import { MINUTE } from '../shared/time.js';
import { PIX_EXPIRY_MINUTES } from '../shared/rules.js';

export function createPayments({ provider = 'simulado', now = () => Date.now() } = {}) {
  if (provider !== 'simulado') {
    throw new Error(`Provedor de pagamento "${provider}" ainda não foi implementado. Use PAYMENT_PROVIDER=simulado.`);
  }
  return {
    name: 'simulado',
    /** Só o provedor simulado deixa aprovar um Pix pelo próprio app. */
    canSimulate: true,
    async createCharge({ amountCents, method, reference }) {
      const externalId = 'sim_' + randomBytes(8).toString('hex');
      if (method === 'card') return { externalId, status: 'pago' };
      return { externalId, status: 'pendente', pixCode: pixPayload(reference, amountCents), expiresAt: now() + PIX_EXPIRY_MINUTES * MINUTE };
    },
    async refund() {
      return { status: 'reembolsado' };
    }
  };
}
