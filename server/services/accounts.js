/** Contas: cadastro, entrada, sessão, preferências, senha e exclusão. */
import { BAIRROS, BUDGETS, PREFS, VIBES } from '../../shared/catalog.js';
import { PASSWORD_RESET_MINUTES } from '../../shared/rules.js';
import { DAY, MINUTE } from '../../shared/time.js';
import { DISABLED_PASSWORD, PASSWORD_MIN, SESSION_DAYS, hashPassword, newToken, tokenHash, verifyPassword } from '../auth.js';
import { ACTIVE, fail, need, text } from './context.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validPassword(password) {
  const p = String(password || '');
  need(p.length >= PASSWORD_MIN, `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`);
  need(p.length <= 200, 'Senha longa demais.');
  return p;
}

export function accounts(ctx) {
  const { one, run, tx, now } = ctx;
  const dummyHash = hashPassword('radar-senha-que-nao-existe');

  function createSession(userId) {
    const token = newToken();
    run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', tokenHash(token), userId, now() + SESSION_DAYS * DAY);
    return token;
  }

  function userFromToken(token) {
    if (!token) return null;
    return ctx.mapUser(one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', tokenHash(token), now()));
  }

  async function signup(body) {
    const name = text(body.name, 40), email = text(body.email, 120).toLowerCase();
    need(name.length >= 2, 'Diga como podemos te chamar.');
    need(EMAIL.test(email), 'Confira o e-mail.');
    const password = validPassword(body.password);
    need(!one('SELECT id FROM users WHERE email = ?', email), 'Já existe uma conta com esse e-mail. Tente entrar.', 409);
    const role = body.role === 'owner' ? 'owner' : 'user';
    const hash = await hashPassword(password);
    let id;
    try {
      id = tx(() => {
        const t = now();
        const newId = Number(run('INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)', email, name, hash, role, t).lastInsertRowid);
        if (role === 'user') run("INSERT INTO coupons (code, user_id, venue_id, pct, about, created_at) VALUES ('RADAR10', ?, NULL, 10, '10% na sua primeira reserva paga', ?)", newId, t);
        return newId;
      });
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) fail(409, 'Já existe uma conta com esse e-mail. Tente entrar.');
      throw err;
    }
    return { user: ctx.me(id), token: createSession(id) };
  }

  async function login(body) {
    const r = one('SELECT * FROM users WHERE email = ?', text(body.email, 120).toLowerCase());
    const ok = r ? await verifyPassword(body.password, r.password_hash) : (await verifyPassword(body.password, await dummyHash), false);
    need(r && ok, 'E-mail ou senha não conferem.', 401);
    return { user: ctx.mapUser(r), token: createSession(r.id) };
  }

  const logout = (token) => { if (token) run('DELETE FROM sessions WHERE token_hash = ?', tokenHash(token)); };

  function updateMe(user, body) {
    const set = [], args = [];
    const col = (c, v) => { set.push(`${c} = ?`); args.push(v); };
    if ('name' in body) { const n = text(body.name, 40); need(n.length >= 2, 'Diga como podemos te chamar.'); col('name', n); }
    if ('vibes' in body) { need(Array.isArray(body.vibes), 'Vibes inválidas.'); col('vibes', JSON.stringify([...new Set(body.vibes)].filter((k) => VIBES[k]))); }
    if ('bairros' in body) { need(Array.isArray(body.bairros), 'Bairros inválidos.'); col('bairros', JSON.stringify([...new Set(body.bairros)].filter((b) => BAIRROS[b]))); }
    if ('budget' in body) { need(BUDGETS.some(([k]) => k === body.budget), 'Orçamento inválido.'); col('budget', body.budget); }
    if ('prefs' in body && body.prefs && typeof body.prefs === 'object') {
      const p = { ...user.prefs };
      for (const k of Object.keys(PREFS)) if (typeof body.prefs[k] === 'boolean') p[k] = body.prefs[k];
      col('prefs', JSON.stringify(p));
    }
    if ('onboarded' in body) col('onboarded', body.onboarded ? 1 : 0);
    if (set.length) run(`UPDATE users SET ${set.join(', ')} WHERE id = ?`, ...args, user.id);
    return ctx.me(user.id);
  }

  /** Troca a senha e encerra as outras sessões. */
  async function changePassword(user, body, currentToken) {
    const r = one('SELECT password_hash FROM users WHERE id = ?', user.id);
    need(await verifyPassword(body.current, r.password_hash), 'A senha atual não confere.', 403);
    const hash = await hashPassword(validPassword(body.next));
    tx(() => {
      run('UPDATE users SET password_hash = ? WHERE id = ?', hash, user.id);
      run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', user.id, tokenHash(currentToken || ''));
    });
    return { ok: true };
  }

  /**
   * Pede o link de nova senha. Responde igual exista ou não a conta (não revela quem está cadastrado).
   * Com o e-mail de desenvolvimento (console), devolve o link para testar sem caixa de entrada.
   */
  async function requestPasswordReset(body) {
    const email = text(body.email, 120).toLowerCase();
    need(EMAIL.test(email), 'Confira o e-mail.');
    const r = one('SELECT id, name, password_hash FROM users WHERE email = ?', email);
    if (!r || r.password_hash === DISABLED_PASSWORD) return { ok: true };
    const token = newToken();
    run('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)', tokenHash(token), r.id, now() + PASSWORD_RESET_MINUTES * MINUTE);
    const link = `${ctx.config.publicUrl || ''}/#/nova-senha/${token}`;
    await ctx.mailer.send({
      to: email,
      subject: 'Sua nova senha do RADAR',
      text: `Oi, ${r.name.split(' ')[0]}!\n\nPara criar uma nova senha, abra o link abaixo. Ele vale por ${PASSWORD_RESET_MINUTES} minutos.\n\n${link}\n\nSe não foi você, ignore este e-mail.`
    });
    return ctx.config.devLinks ? { ok: true, devLink: link } : { ok: true };
  }

  async function resetPassword(body) {
    const row = one('SELECT * FROM password_resets WHERE token_hash = ?', tokenHash(body.token || ''));
    need(row && !row.used_at && row.expires_at > now(), 'Esse link de nova senha não vale mais. Peça outro.', 410);
    const hash = await hashPassword(validPassword(body.password));
    tx(() => {
      run('UPDATE users SET password_hash = ? WHERE id = ?', hash, row.user_id);
      run('UPDATE password_resets SET used_at = ? WHERE token_hash = ?', now(), row.token_hash);
      run('DELETE FROM sessions WHERE user_id = ?', row.user_id);
    });
    return { user: ctx.me(row.user_id), token: createSession(row.user_id) };
  }

  /**
   * Exclui a conta de quem sai: apaga dados pessoais e mantém só o histórico de reservas,
   * que a casa precisa para conferência, sem nome nem e-mail.
   */
  async function deleteAccount(user, body) {
    need(user.role === 'user', 'Para encerrar a conta de uma casa, fale com o suporte do RADAR.', 409);
    const r = one('SELECT password_hash FROM users WHERE id = ?', user.id);
    need(await verifyPassword(body.password, r.password_hash), 'A senha não confere.', 403);
    // Reservas que ainda vão acontecer: cancela, devolve o dinheiro e avisa a casa.
    const upcoming = ctx.all(`SELECT r.id, r.offer_kind, r.guests, r.status, e.title AS e_title, v.owner_id FROM reservations r
      JOIN events e ON e.id = r.event_id JOIN venues v ON v.id = e.venue_id
      WHERE r.user_id = ? AND r.status IN ${ACTIVE} AND r.checked_in_at IS NULL AND e.ends_at > ?`, user.id, now());
    for (const R of upcoming) {
      await ctx.bookings.refundPaid(R.id);
      run("UPDATE reservations SET status = 'cancelada', updated_at = ? WHERE id = ?", now(), R.id);
      if (R.status !== 'aguardando_pagamento' && R.owner_id) {
        ctx.notify(R.owner_id, { tag: 'Cancelamento', title: 'Uma reserva foi cancelada', body: `${R.guests} pessoas · ${R.e_title} · a conta do cliente foi encerrada`, link: '#/painel/reservas' });
      }
    }
    tx(() => {
      run(`UPDATE users SET email = ?, name = 'Conta excluída', password_hash = ?, vibes = '[]', bairros = '[]', prefs = '{}', points = 0 WHERE id = ?`,
        `excluida-${user.id}@radar.invalid`, DISABLED_PASSWORD, user.id);
      for (const t of ['sessions', 'follows', 'going', 'notifications', 'password_resets']) run(`DELETE FROM ${t} WHERE user_id = ?`, user.id);
      run('DELETE FROM coupons WHERE user_id = ? AND used_at IS NULL', user.id);
    });
    if (upcoming.length) ctx.broadcast();
    return { ok: true, cancelledReservations: upcoming.length };
  }

  return { createSession, userFromToken, signup, login, logout, updateMe, changePassword, requestPasswordReset, resetPassword, deleteAccount };
}
