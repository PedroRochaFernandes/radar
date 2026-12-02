/**
 * Sobe o RADAR: `npm start` e abra http://localhost:5173.
 * Variáveis de ambiente em server/config.js e no README.
 */
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { createPayments } from './payments.js';
import { createMailer } from './mailer.js';
import { loadConfig } from './config.js';
import { isEmpty, seedDemo, DEMO_ACCOUNTS } from './seed.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const { config, warnings } = loadConfig(process.env, root);
const logger = { log: config.logRequests ? console.log : () => {}, error: console.error };
for (const w of warnings) console.warn('Atenção:', w);

const db = openDb(config.dbPath);
const seeded = config.seed && isEmpty(db);
if (seeded) await seedDemo(db, Date.now());

const app = createApp({
  db,
  payments: createPayments({ provider: config.paymentProvider }),
  mailer: createMailer({ provider: config.mailer, logger: console }),
  webRoot: join(root, 'web'),
  sharedRoot: join(root, 'shared'),
  secureCookies: config.secureCookies,
  config,
  logger
});

const server = createServer(app.handler);
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`A porta ${config.port} já está em uso. Feche o outro processo ou rode com PORT=outra.`);
  else console.error(err);
  process.exit(1);
});
server.listen(config.port, config.host, () => {
  console.log(`RADAR rodando em http://localhost:${config.port}`);
  if (seeded) console.log('Banco vazio: dados de demonstração criados.');
  if (config.seed) console.log(`Contas de teste (senha ${DEMO_ACCOUNTS.password}): ${DEMO_ACCOUNTS.user} (quem sai) · ${DEMO_ACCOUNTS.owner} (casa)`);
});

const jobs = setInterval(() => {
  try { app.service.runJobs(); } catch (err) { console.error('[radar] tarefa periódica', err); }
}, 60_000);
jobs.unref();

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  clearInterval(jobs);
  app.hub.close();
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (err) => console.error('[radar] promessa sem tratamento', err));
