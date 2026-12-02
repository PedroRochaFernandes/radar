/** Sobe o servidor com banco em memória e relógio controlado, e dá um cliente HTTP com cookie. */
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createPayments } from '../server/payments.js';
import { createMailer } from '../server/mailer.js';
import { seedDemo, DEMO_ACCOUNTS } from '../server/seed.js';
import { spParts, spTime } from '../shared/time.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** Domingo, 29/11/2026, 17h em São Paulo. */
export const START = spTime(2026, 11, 29, 17, 0);

export async function startServer({ seed = true, at = START } = {}) {
  const clock = { t: at };
  const now = () => clock.t;
  const db = openDb(':memory:');
  if (seed) await seedDemo(db, now());
  const payments = createPayments({ now });
  const mailer = createMailer({ logger: {} });
  const config = { devLinks: true, publicUrl: 'http://radar.test' };
  const app = createApp({ db, payments, mailer, now, config, webRoot: join(root, 'web'), sharedRoot: join(root, 'shared') });
  const server = createServer(app.handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base, db, app, clock, mailer,
    advance: (ms) => { clock.t += ms; },
    client: () => client(base),
    async close() { app.hub.close(); await new Promise((r) => server.close(r)); db.close(); }
  };
}

export function client(base) {
  let cookie = '';
  async function call(method, path, body, { csrf = true } = {}) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (csrf) headers['x-requested-with'] = 'radar';
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  }
  return {
    get: (p) => call('GET', p),
    post: (p, b = {}, o) => call('POST', p, b, o),
    put: (p, b = {}) => call('PUT', p, b),
    del: (p) => call('DELETE', p),
    login: (email, password = DEMO_ACCOUNTS.password) => call('POST', '/api/auth/login', { email, password }),
    raw: call
  };
}

export const eventByTitle = (boot, title) => boot.events.find((e) => e.title === title);
export { DEMO_ACCOUNTS, spParts };
