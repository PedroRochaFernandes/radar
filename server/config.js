/**
 * Configuração a partir de variáveis de ambiente, com padrões para rodar no computador.
 * Em produção (NODE_ENV=production), avisa o que falta para rodar com segurança.
 */
import { join } from 'node:path';

export function loadConfig(env = process.env, root = process.cwd()) {
  const port = Number(env.PORT) || 5173;
  const production = env.NODE_ENV === 'production';
  const mailer = env.MAILER || 'console';
  const config = {
    production,
    port,
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || join(root, 'data', 'radar.db'),
    seed: env.RADAR_SEED !== '0',
    paymentProvider: env.PAYMENT_PROVIDER || 'simulado',
    mailer,
    publicUrl: (env.PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
    secureCookies: env.COOKIE_SECURE === '1',
    trustProxy: env.TRUST_PROXY === '1',
    /** Link de nova senha na resposta: só com e-mail de desenvolvimento e fora de produção. */
    devLinks: mailer === 'console' && !production,
    logRequests: env.LOG_REQUESTS !== '0'
  };
  const warnings = [];
  if (production) {
    if (!config.secureCookies) warnings.push('COOKIE_SECURE=1 não definido: o cookie de sessão vai sem a marca Secure.');
    if (config.seed) warnings.push('RADAR_SEED não está em 0: um banco vazio recebe dados de demonstração.');
    if (config.paymentProvider === 'simulado') warnings.push('PAYMENT_PROVIDER=simulado: nenhum pagamento real é cobrado.');
    if (config.mailer === 'console') warnings.push('MAILER=console: e-mails de nova senha só aparecem no log.');
    if (!env.PUBLIC_URL) warnings.push('PUBLIC_URL não definido: links em e-mails apontam para localhost.');
  }
  return { config, warnings };
}
