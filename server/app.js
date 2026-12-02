/**
 * Aplicação HTTP: liga as rotas da API, o tempo real e os arquivos do app.
 * Não abre porta nem banco: recebe tudo pronto, o que deixa os testes simples.
 */
import { createRateLimiter, cookie, HttpError, parseCookies, readJson, sendJson, serveFile } from './http.js';
import { createHub } from './realtime.js';
import { createService } from './services/index.js';
import { buildRoutes } from './routes.js';
import { SESSION_COOKIE, SESSION_DAYS } from './auth.js';

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://unpkg.com https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://unpkg.com",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "worker-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Content-Security-Policy', CSP);
}

const silent = { log() {}, error() {} };

export function createApp({ db, payments, mailer, now = () => Date.now(), webRoot, sharedRoot, secureCookies = false, config = {}, logger = silent }) {
  const hub = createHub();
  const service = createService({ db, now, hub, payments, mailer, config });
  const router = buildRoutes(service);
  const limiter = createRateLimiter({ max: 10, windowMs: 10 * 60_000, now });

  function stream(req, res, user) {
    if (!user) return sendJson(res, 401, { error: 'Entre na sua conta.' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    const remove = hub.add(user.id, res);
    req.on('close', remove);
  }

  async function api(req, res, path) {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE] || null;
    const user = service.userFromToken(token);
    if (path === '/api/stream' && req.method === 'GET') return stream(req, res, user);
    const m = router.match(req.method, path);
    if (!m) throw new HttpError(404, 'Endereço da API não encontrado.');
    if (m.notAllowed) throw new HttpError(405, 'Método não permitido.');
    if (req.method !== 'GET' && !m.route.opts.noCsrf && req.headers['x-requested-with'] !== 'radar') throw new HttpError(403, 'Requisição recusada.');
    const body = req.method === 'GET' ? {} : await readJson(req);
    const headers = {};
    const c = {
      req, user, token, body, params: m.params,
      ip: (config.trustProxy && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress || '?',
      setSession: (t) => { headers['Set-Cookie'] = cookie(SESSION_COOKIE, t, { maxAge: SESSION_DAYS * 86400, secure: secureCookies }); },
      clearSession: () => { headers['Set-Cookie'] = cookie(SESSION_COOKIE, '', { maxAge: 0, secure: secureCookies }); },
      limit: (key) => { if (!limiter(key)) throw new HttpError(429, 'Muitas tentativas. Espere alguns minutos.'); }
    };
    const out = await m.route.handler(c);
    sendJson(res, 200, out ?? { ok: true }, headers);
  }

  async function handler(req, res) {
    const started = Date.now();
    securityHeaders(res);
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      if (path.startsWith('/api/')) {
        await api(req, res, path);
      } else if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Método não permitido.' });
      } else if (path.startsWith('/shared/')) {
        if (!(await serveFile(res, sharedRoot, path.slice('/shared'.length)))) notFound(res);
      } else if (!(await serveFile(res, webRoot, path === '/' ? '/index.html' : path, path === '/sw.js' ? { 'Service-Worker-Allowed': '/' } : {}))) {
        notFound(res);
      }
    } catch (err) {
      if (res.headersSent) res.end();
      else if (err instanceof HttpError) sendJson(res, err.status, { error: err.message });
      else { logger.error('[radar] erro', req.method, path, err); sendJson(res, 500, { error: 'Algo deu errado do nosso lado. Tente de novo.' }); }
    } finally {
      if (path.startsWith('/api/') && path !== '/api/stream') logger.log(`${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`);
    }
  }

  return { handler, service, hub };
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Não encontrado');
}
