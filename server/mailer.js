/**
 * E-mail.
 *
 * Interface: send({ to, subject, text }) → Promise.
 * O provedor "console" escreve o e-mail no log do servidor (e guarda os últimos 50 em memória).
 * Para enviar de verdade, implemente um provedor com Resend, SES ou Postmark e suba com MAILER=<nome>.
 */
export function createMailer({ provider = 'console', logger = console } = {}) {
  if (provider !== 'console') {
    throw new Error(`Provedor de e-mail "${provider}" ainda não foi implementado. Use MAILER=console.`);
  }
  const outbox = [];
  return {
    name: 'console',
    outbox,
    async send({ to, subject, text }) {
      outbox.push({ to, subject, text, at: Date.now() });
      if (outbox.length > 50) outbox.shift();
      if (logger.log) logger.log(`\n[e-mail para ${to}] ${subject}\n${text}\n`);
    }
  };
}
