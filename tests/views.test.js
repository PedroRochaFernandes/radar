/**
 * Renderiza todas as telas dos dois celulares com dados de exemplo.
 * Não testa o visual: garante que nenhuma tela quebra e que o conteúdo certo aparece.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ctx, newDraft, resetContext } from '../src/state.js';
import { applyDefaults, createDb } from '../src/data/seed.js';
import { COLLECTIONS } from '../src/data/catalog.js';
import { fixedClock, SIM_START } from '../src/core/time.js';
import { esc } from '../src/core/format.js';
import { filterSheet, viewBiz, viewUser } from '../src/ui/views/index.js';

let u, b;
beforeEach(() => {
  resetContext({ db: createDb(), clock: fixedClock(SIM_START) });
  ({ u, b } = ctx.phones);
});
const enterApp = () => { applyDefaults(ctx.db.user); u.route = 'app'; };
const html = (p) => (p.id === 'u' ? viewUser(p) : viewBiz(p)).html;

test('entrada: boas-vindas, login, código e os 4 passos do cadastro', () => {
  for (const route of ['welcome', 'login', 'otp']) { u.route = route; assert.match(html(u), /class="view/); }
  u.route = 'onb';
  for (const s of [1, 2, 3, 4]) { u.onb = s; assert.ok(html(u).includes(`Passo ${s} de 4`)); }
  u.onb = 2;
  assert.ok(html(u).includes('Escolha mais 3'), 'botão pede 3 vibes');
});

test('as 5 abas de quem sai renderizam com barra de navegação', () => {
  enterApp();
  for (const tab of ['home', 'mapa', 'reservas', 'chat', 'perfil']) {
    u.tab = tab;
    const out = viewUser(u);
    assert.ok(out.tabs.includes('aria-current="page"'), tab);
    assert.ok(out.html.length > 400, tab);
  }
  u.tab = 'mapa'; u.view = 'list';
  assert.ok(html(u).includes('u-listbody'));
  assert.ok(filterSheet(u).includes('Filtros'));
  u.myseg = 'past'; u.tab = 'reservas';
  assert.ok(html(u).includes('Como foi?'));
});

test('a Home mostra o "% com você" e respeita o filtro de vibe', () => {
  enterApp();
  assert.match(html(u), /\d+% com você/);
  u.hv = 'samba';
  const out = html(u);
  assert.ok(out.includes('Samba da Laje'));
  assert.ok(!out.includes('Baile da Barra'));
});

test('página de todo evento e reserva em todos os passos', () => {
  enterApp();
  for (const e of ctx.db.events) {
    u.stack = [{ t: 'ev', id: e.id }];
    assert.ok(html(u).includes(esc(e.t)), e.id);
    if (!e.res.length) continue;
    for (const o of e.res) {
      const draft = newDraft(e.id, o.k);
      u.stack = [draft];
      assert.ok(html(u).includes('passo 1 de 2'), `${e.id}/${o.k} passo 1`);
      draft.step = 2;
      assert.ok(html(u).includes('passo 2 de 2'), `${e.id}/${o.k} passo 2`);
      draft.step = 'pix'; draft.pixEnd = SIM_START + 600;
      assert.ok(html(u).includes('Pague com Pix'), `${e.id}/${o.k} pix`);
    }
  }
  const done = newDraft('e2', 'ingresso');
  done.step = 'ok'; done.rid = 'R-7QX4';
  u.stack = [done];
  assert.ok(html(u).includes('Reserva confirmada!'));
});

test('conversa com cada lugar, ingressos, alertas, interesses e coleções', () => {
  enterApp();
  for (const v of Object.keys(ctx.db.venues)) { u.stack = [{ t: 'chat', v }]; assert.ok(html(u).includes(esc(ctx.db.venues[v].n)), v); }
  for (const R of ctx.db.reservations) { u.stack = [{ t: 'ticket', rid: R.id }]; assert.ok(html(u).includes(R.id), R.id); }
  u.stack = [{ t: 'alertas' }];
  assert.ok(html(u).includes('O que pode me avisar'));
  u.stack = [{ t: 'interests' }];
  assert.ok(html(u).includes('Salvar interesses'));
  for (const k of Object.keys(COLLECTIONS)) { u.stack = [{ t: 'col', k }]; assert.ok(html(u).includes(COLLECTIONS[k].n), k); }
});

test('painel da casa: login, 5 abas, conversa e avaliação aberta', () => {
  assert.ok(html(b).includes('Entrar no painel'));
  b.route = 'app';
  for (const tab of ['painel', 'reservas', 'conversas', 'promover', 'agenda']) {
    b.tab = tab;
    const out = viewBiz(b);
    assert.ok(out.tabs.includes('aria-current="page"'), tab);
  }
  b.tab = 'reservas';
  for (const rf of ['pend', 'hoje', 'todas']) { b.rf = rf; assert.match(html(b), /class="view/); }
  b.tab = 'promover';
  for (const type of ['destaque', 'seguidores', 'relampago']) { b.promo.type = type; assert.ok(html(b).includes('Como aparece para quem sai'), type); }
  b.stack = [{ t: 'bchat', c: 'Lucas M.' }];
  assert.ok(html(b).includes('bolo'));
  b.stack = []; b.tab = 'painel'; b.revOpen = 1;
  assert.ok(html(b).includes('id="b-rev"'));
});

test('texto vindo de pessoas é escapado nas telas', () => {
  enterApp();
  ctx.db.user.name = '<img src=x onerror=alert(1)>';
  const home = html(u);
  assert.ok(!home.includes('<img src=x'));
  assert.ok(home.includes('&lt;img'));
});
