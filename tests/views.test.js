/**
 * Desenha todas as telas do app com dados reais da API (banco de demonstração).
 * Não testa o visual: garante que nenhuma tela quebra e que o conteúdo certo aparece.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, DEMO_ACCOUNTS, START } from './helpers.js';
import { S, applyBootstrap, newDraft } from '../web/js/state.js';
import { SHEETS, VIEWS } from '../web/js/views/index.js';
import { COLLECTIONS } from '../shared/catalog.js';
import { esc } from '../shared/format.js';
import { readFileSync, readdirSync } from 'node:fs';
import { reservationIcs } from '../web/js/ui/ics.js';

let srv, anaBoot, ownerBoot, anonBoot;
before(async () => {
  srv = await startServer();
  const ana = srv.client(), casa = srv.client();
  await ana.login(DEMO_ACCOUNTS.user);
  await casa.login(DEMO_ACCOUNTS.owner);
  anonBoot = (await srv.client().get('/api/bootstrap')).data;
  anaBoot = (await ana.get('/api/bootstrap')).data;
  ownerBoot = (await casa.get('/api/bootstrap')).data;
});
after(async () => { await srv.close(); });

/** Congela o relógio do app no horário do servidor de teste. */
const load = (boot) => { applyBootstrap(boot); S.offset = START - Date.now(); };
const view = (name, params = {}) => VIEWS[name](params, { name, params });

test('visitante: boas-vindas, login, cadastro, Home e Explorar', () => {
  load(anonBoot);
  assert.match(view('welcome').html, /Seu próximo rolê/);
  assert.match(view('login').html, /radar-demo/, 'mostra as contas de teste no ambiente de demonstração');
  assert.match(view('signup').html, /Crie sua conta/);
  assert.match(view('signupBiz').html, /Cadastre seu estabelecimento/);
  const home = view('home');
  assert.match(home.html, /Criar conta grátis|Crie uma conta grátis/);
  assert.match(home.tabs, /Entrar/);
  assert.match(view('explore').html, /id="map"/);
  S.ui.view = 'list';
  assert.match(view('explore').html, /explore-list/);
  S.ui.view = 'map';
  assert.match(SHEETS.filter(), /Filtros/);
  assert.match(view('login').html, /href="#\/esqueci"/, 'login leva para recuperar a senha');
  assert.match(view('forgot').html, /Enviar link/);
  S.ui.forgotSent = { email: 'a@b.com', devLink: 'http://radar.test/#/nova-senha/abc' };
  const sent = view('forgot').html;
  assert.match(sent, /Confira seu e-mail/);
  assert.match(sent, /href="\/#\/nova-senha\/abc"/, 'link de teste aponta para o próprio site');
  S.ui.forgotSent = null;
  assert.match(view('reset', { token: 'abc' }).html, /data-token="abc"/);
});

test('quem sai: todas as telas com dados da Ana', () => {
  load(anaBoot);
  for (const [name, re] of [['home', /Pra você/], ['reservations', /Reservas/], ['chats', /Bar Lilás/], ['profile', /Rolezeiro nível 3/], ['alerts', /O que pode me avisar/]]) {
    assert.match(view(name).html, re, name);
  }
  S.ui.myseg = 'past';
  assert.match(view('reservations').html, /para avaliar/, 'visita passada esperando avaliação');
  S.ui.myseg = 'up';
  S.ui.onb = { vibes: new Set(S.me.vibes), bairros: new Set(S.me.bairros), budget: S.me.budget };
  assert.match(view('interests').html, /Salvar interesses/);
  for (const step of ['1', '2', '3']) assert.match(view('onboarding', { step }).html, new RegExp(`Passo ${step} de 3`));
  for (const k of Object.keys(COLLECTIONS)) assert.match(view('collection', { k }).html, new RegExp(COLLECTIONS[k].n));
  for (const v of S.venueList) assert.match(view('chat', { venueId: String(v.id) }).html, new RegExp(esc(v.name)));
  assert.match(view('profile').html, /href="#\/conta"/);
  const acc = view('account').html;
  assert.match(acc, /Trocar senha/);
  assert.match(acc, /Apagar minha conta/);
  S.ui.confirmDelete = true;
  assert.match(view('account').html, /data-f="account-delete"/);
  S.ui.confirmDelete = false;
});

test('página de cada evento e a reserva em todos os passos', () => {
  load(anaBoot);
  for (const e of S.events) {
    assert.ok(view('event', { id: String(e.id) }).html.includes(esc(e.title)), e.title);
    for (const o of e.offers) {
      S.ui.draft = newDraft(e.id, o.kind);
      if (S.ui.draft.arrivalAt == null) continue;
      assert.match(view('book', { id: String(e.id) }).html, /passo 1 de 2/, `${e.title}/${o.kind}`);
      S.ui.draft.step = 2;
      assert.match(view('book', { id: String(e.id) }).html, /passo 2 de 2/, `${e.title}/${o.kind}`);
    }
  }
  assert.match(view('event', { id: '999999' }).html, /não está mais no radar/);
});

test('lotação: vagas acabando, esgotado e texto do botão de reserva', () => {
  load(anaBoot);
  const e = S.events.find((x) => x.offers.some((o) => o.kind === 'camarote' && o.capacity));
  assert.ok(e, 'seed tem camarote com lotação');
  const cam = e.offers.find((o) => o.kind === 'camarote');
  const free = e.offers.every((o) => o.priceCents === 0);
  assert.doesNotMatch(view('event', { id: String(e.id) }).html, free ? /a partir de/ : /<small>reserva<\/small><b>Grátis/, 'botão não diz "Grátis" quando há opção paga');
  const saved = cam.spotsLeft;
  cam.spotsLeft = 2;
  S.ui.draft = newDraft(e.id, 'camarote');
  assert.match(view('book', { id: String(e.id) }).html, /Últimas 2 vagas/);
  cam.spotsLeft = 0;
  S.ui.draft = newDraft(e.id, e.offers.find((o) => o.kind !== 'camarote').kind);
  const html = view('book', { id: String(e.id) }).html;
  assert.match(html, /Esgotado/);
  assert.match(html, /value="camarote" data-ch="offer" disabled/);
  for (const o of e.offers) o.spotsLeft = 0;
  assert.match(view('event', { id: String(e.id) }).html, /Esgotado/);
  for (const o of e.offers) o.spotsLeft = o.capacity == null ? null : o.capacity;
  cam.spotsLeft = saved;
});

test('arquivo da agenda (.ics) da reserva', () => {
  const ics = reservationIcs({ code: 'R-ABC123', title: 'Samba; de quinta', venue: 'Bar, Lilás', address: 'Rua X, 10', startsAt: Date.UTC(2026, 11, 3, 1), endsAt: Date.UTC(2026, 11, 3, 5), guests: 2, offer: 'Mesa', now: Date.UTC(2026, 10, 29) });
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261203T010000Z/);
  assert.match(ics, /SUMMARY:Samba\\; de quinta · Bar\\, Lilás/);
  assert.match(ics, /UID:R-ABC123@radar/);
});

test('ingressos: confirmado com QR e visita passada com avaliação', () => {
  load(anaBoot);
  for (const R of S.reservations) {
    const html = view('ticket', { code: R.code }).html;
    assert.ok(html.includes(R.code), R.code);
    if (R.checkedInAt && !R.reviewStars) assert.match(html, /Como foi\?/);
  }
  const past = S.reservations[0];
  assert.doesNotMatch(view('ticket', { code: past.code }).html, /data-a="calendar"/, 'visita passada não oferece agenda');
  const H = 3_600_000;
  S.reservations.push({ ...past, code: 'R-FUT001', status: 'confirmada', checkedInAt: null, reviewStars: null, arrivalAt: START + H, event: { ...past.event, startsAt: START + H, endsAt: START + 5 * H } });
  assert.match(view('ticket', { code: 'R-FUT001' }).html, /data-a="calendar"/, 'reserva futura tem "Salvar na agenda"');
  S.reservations.pop();
});

test('painel da casa: todas as abas, conversa e promoção', () => {
  load(ownerBoot);
  assert.equal(S.owner.venue.name, 'Terraço Alto');
  for (const [name, re] of [['panel', /Painel/], ['panelRes', /Registrar entrada/], ['panelChats', /Lucas M\./], ['panelPromo', /Pagar com créditos/], ['panelAgenda', /Novo evento/], ['panelVenue', /Sua casa/]]) {
    const out = view(name);
    assert.match(out.html, re, name);
  }
  S.ui.rf = 'pend';
  assert.match(view('panelRes').html, /Confirmar/, 'camarote do Lucas esperando');
  const lucas = S.owner.threads.find((t) => t.customer === 'Lucas M.');
  assert.match(view('panelChat', { userId: String(lucas.userId) }).html, /bolo/);
  for (const type of ['destaque', 'seguidores', 'relampago']) { S.ui.promo.type = type; assert.match(view('panelPromo').html, /Como aparece para quem sai/, type); }
  const ev = S.owner.events.find((x) => x.endsAt > START);
  const edit = view('panelEvent', { id: String(ev.id) }).html;
  assert.match(edit, /Editar evento/);
  assert.match(edit, new RegExp(`value="${esc(ev.title)}"`));
  assert.match(view('panelEvent', { id: '999999' }).html, /Evento indisponível/);
  assert.match(view('panelAgenda').html, new RegExp(`#/painel/evento/${ev.id}`), 'agenda leva para a edição');
  assert.match(view('panelAgenda').html, /class="ne-cap"/, 'novo evento tem campo de lotação');
  assert.match(view('panelCredits').html, /Escolha um pacote/);
  S.owner.creditOrder = { id: 1, amountCents: 10000, status: 'pendente', pixCode: '000201-teste', expiresAt: START + 600000, createdAt: START };
  const pix = view('panelCredits').html;
  assert.match(pix, /Pague com Pix/);
  assert.match(pix, /data-qr="000201-teste"/);
  assert.match(view('panel').html, /esperando pagamento/);
  S.owner.creditOrder = null;
  assert.match(view('account').html, /encerradas pelo suporte/, 'casa não apaga a conta sozinha');
  S.ui.venueDraft = null;
  assert.match(view('panelNew').html, /Cadastre sua casa/);
  assert.match(SHEETS.scan(), /Ler QR/);
});

test('texto de pessoas é escapado nas telas', () => {
  load(anaBoot);
  S.me = { ...S.me, name: '<img src=x onerror=alert(1)>' };
  const html = view('home').html + view('profile').html;
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img'));
});

test('todo botão (data-a) e formulário (data-f) das telas tem quem responda', async () => {
  const { ACTIONS } = await import('../web/js/app/index.js');
  const { FORMS, CHANGES } = await import('../web/js/app/forms.js');
  const dir = new URL('../web/js/views/', import.meta.url);
  const src = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n') + readFileSync(new URL('../web/js/ui/pieces.js', import.meta.url), 'utf8') + readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const names = (attr) => [...new Set([...src.matchAll(new RegExp(`data-${attr}="([a-z0-9-]+)"`, 'g'))].map((m) => m[1]))];
  const missingA = names('a').filter((n) => !ACTIONS[n]);
  const missingF = names('f').filter((n) => !FORMS[n] && n !== 'forgot-done');
  const missingCh = names('ch').filter((n) => !CHANGES[n]);
  assert.deepEqual({ missingA, missingF, missingCh }, { missingA: [], missingF: [], missingCh: [] });
});
