/** Boas-vindas, entrar, criar conta e primeiros passos (interesses e avisos). */
import { S } from '../state.js';
import { BAIRROS, BUDGETS, VIBES } from '../../../shared/catalog.js';
import { esc } from '../../../shared/format.js';
import { IC, LOGO } from '../ui/icons.js';
import { back, cover, fieldError, isDemo, pushInner } from '../ui/pieces.js';

function radarArt() {
  const pins = [[96, 120, '', ''], [262, 98, 'v', 'd2'], [292, 232, '', 'd3'], [118, 262, 'v', ''], [214, 300, '', 'd2'], [70, 196, '', 'd3']];
  return '<svg class="wl-svg" viewBox="0 0 360 360" aria-hidden="true"><defs>' +
    '<radialGradient id="wlg"><stop offset="0" stop-color="#ff007f" stop-opacity=".26"/><stop offset="1" stop-color="#ff007f" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="wls" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#39ff14" stop-opacity="0"/><stop offset="1" stop-color="#39ff14" stop-opacity=".28"/></linearGradient></defs>' +
    '<circle cx="180" cy="180" r="180" fill="url(#wlg)"/>' + [40, 80, 120, 160].map((r) => `<circle class="wl-ring" cx="180" cy="180" r="${r}"/>`).join('') +
    '<g transform="translate(180 180)"><g class="wl-sweep"><path d="M0 0 L0 -160 A160 160 0 0 1 113 -113 Z" fill="url(#wls)"/></g></g>' +
    pins.map(([x, y, cls, delay]) => `<g transform="translate(${x} ${y})">${cls ? '' : `<circle class="wl-pulse ${delay}" cy="-13" r="7"/>`}<path class="wl-pin ${cls}" d="M0 8C-2 4-7 0-7-5a7 7 0 1 1 14 0c0 5-5 9-7 13z" transform="translate(0 -8)"/></g>`).join('') +
    '<circle cx="180" cy="180" r="7" fill="#fff" stroke="#ff007f" stroke-width="3"/></svg>';
}

export function welcome() {
  const live = S.events.filter((e) => e.startsAt <= Date.now() + S.offset).length;
  return {
    html: '<div class="view welcome"><div class="wl-art">' + radarArt() +
      `<span class="float f1"><i></i>${S.events.length} rolês até a semana que vem</span><span class="float f2"><i class="v"></i>${S.venueList.length} casas no radar</span>` +
      `<span class="float f3"><i></i>${live ? live + ' rolando agora' : 'Rolês começando hoje'}</span></div>` +
      `<div class="wl-body"><div class="wl-brand">${LOGO}<span>RADAR<small>Encontre seus rolês</small></span></div><h1 class="wl-tag">Seu próximo rolê está no radar.</h1>` +
      '<p class="wl-sub">Bares, festas e a programação de São Paulo em tempo real, do jeito que você curte.</p>' +
      '<div class="wl-actions"><a class="btn lime xl" href="#/cadastro">Criar conta</a><a class="btn ghost xl" href="#/entrar">Já tenho conta</a>' +
      '<button type="button" class="link" data-a="guest">Só quero dar uma olhada</button>' +
      `<a class="link" href="#/cadastro-casa" style="text-align:center">${IC.store.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px;margin-right:4px"')}Tenho um estabelecimento</a></div></div></div>`
  };
}

const demoHint = () => (isDemo()
  ? '<div class="hint"><b>Ambiente de demonstração.</b> Contas de teste com a senha <b>radar-demo</b>: ana@radar.demo (quem sai) e terraco@radar.demo (Terraço Alto).' +
    '<div class="two" style="margin-top:10px"><button type="button" class="btn sm" data-a="demo-login" data-v="ana@radar.demo">Entrar como Ana</button><button type="button" class="btn sm" data-a="demo-login" data-v="terraco@radar.demo">Entrar como casa</button></div></div>'
  : '');

/** Campo de senha com botão de mostrar/esconder. */
export const passField = (id, label, autocomplete) =>
  `<label class="field" for="${id}"><span>${label}</span><span class="pass-wrap"><input id="${id}" type="password" autocomplete="${autocomplete}" required minlength="8">` +
  `<button type="button" class="pass-eye" data-a="toggle-pass" data-v="${id}" aria-label="Mostrar ou esconder a senha">${IC.eye}</button></span></label>`;

export function login() {
  return {
    html: `<div class="view in"><header class="topbar">${back('#/boas-vindas')}</header><form class="body pad auth" data-f="login" novalidate>` +
      `<div class="auth-mark">${LOGO}</div><h1 class="h1">Que bom te ver de novo</h1><p class="sub">Entre com o e-mail e a senha da sua conta.</p>` +
      '<label class="field" for="l-email"><span>E-mail</span><input id="l-email" type="email" autocomplete="email" required></label>' +
      passField('l-pass', 'Senha', 'current-password') +
      '<a class="link forgot" href="#/esqueci">Esqueci a senha</a>' +
      fieldError(S.ui.err) +
      '<button type="submit" class="btn lime xl">Entrar</button>' +
      '<p class="fine center">Ainda não tem conta? <a class="link" href="#/cadastro">Criar conta</a></p>' + demoHint() + '</form></div>'
  };
}

export function signup(params, route) {
  const biz = route.name === 'signupBiz';
  return {
    html: `<div class="view in"><header class="topbar">${back('#/boas-vindas')}</header><form class="body pad auth" data-f="signup" data-role="${biz ? 'owner' : 'user'}" novalidate>` +
      `<div class="auth-mark">${LOGO}</div>${biz ? '<p class="step">RADAR para estabelecimentos</p>' : ''}` +
      `<h1 class="h1">${biz ? 'Cadastre seu estabelecimento' : 'Crie sua conta'}</h1>` +
      `<p class="sub">${biz ? 'Primeiro, a conta de quem vai cuidar do painel. Depois você cadastra a casa.' : 'Leva menos de um minuto. Depois a gente pergunta o que você curte.'}</p>` +
      `<label class="field" for="s-name"><span>${biz ? 'Seu nome' : 'Como podemos te chamar'}</span><input id="s-name" autocomplete="name" maxlength="40" required></label>` +
      '<label class="field" for="s-email"><span>E-mail</span><input id="s-email" type="email" autocomplete="email" required></label>' +
      passField('s-pass', 'Senha (mínimo 8 caracteres)', 'new-password') +
      fieldError(S.ui.err) +
      `<button type="submit" class="btn ${biz ? 'pink' : 'lime'} xl">Criar conta</button>` +
      '<p class="fine center">Ao continuar, você aceita os Termos de Uso e a Política de Privacidade do RADAR.</p>' +
      `<p class="fine center">${biz ? 'Quer sair, e não cadastrar uma casa? <a class="link" href="#/cadastro">Conta pessoal</a>' : 'Já tem conta? <a class="link" href="#/entrar">Entrar</a>'}</p></form></div>`
  };
}

/** Grade de vibes; `set` é o conjunto sendo editado. */
export function vibeGrid(set) {
  return '<div class="vgrid">' + Object.entries(VIBES).map(([k, v]) => {
    const on = set.has(k);
    return `<button type="button" class="vtile ${on ? 'on' : ''}" data-a="vibe-t" data-v="${k}" aria-pressed="${on}">` +
      cover(k, 'vt-cover', 'vt' + k, `<span class="vt-check">${IC.check}</span>`) + `<span class="vt-l">${v.l}</span><span class="vt-d">${v.h}</span></button>`;
  }).join('') + '</div>';
}

export function placeBlocks(bairros, budget) {
  return '<h3 class="h-sec">Bairros que você mais frequenta</h3><div class="wrapchips">' +
    Object.keys(BAIRROS).map((b) => `<button type="button" class="chip-btn ${bairros.has(b) ? 'on' : ''}" data-a="bairro-t" data-v="${b}" aria-pressed="${bairros.has(b)}">${b}</button>`).join('') + '</div>' +
    '<h3 class="h-sec">Quanto costuma gastar de entrada</h3><div class="seg">' +
    BUDGETS.map(([k, l]) => `<button type="button" data-a="budget" data-v="${k}" aria-pressed="${budget === k}">${l}</button>`).join('') + '</div>';
}

export function onboarding(params) {
  const step = Math.min(3, Math.max(1, Number(params.step) || 1));
  const o = S.ui.onb;
  const progress = '<div class="progress" role="img" aria-label="Passo ' + step + ' de 3">' + [1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('') + '</div>';
  let body = '', cta = '';
  if (step === 1) {
    body = `<p class="step">Passo 1 de 3</p><h1 class="h1">${S.me ? esc(S.me.name.split(' ')[0]) + ', quais' : 'Quais'} são suas vibes?</h1><p class="sub">Escolha pelo menos 3. Elas montam sua Home, os filtros e os avisos.</p>` + vibeGrid(o.vibes);
    cta = `<button type="button" class="btn lime xl" data-a="onb-next" data-step="1"${o.vibes.size < 3 ? ' aria-disabled="true"' : ''}>${o.vibes.size < 3 ? 'Escolha mais ' + (3 - o.vibes.size) : 'Continuar com ' + o.vibes.size + ' vibes'}</button>`;
  } else if (step === 2) {
    body = '<p class="step">Passo 2 de 3</p><h1 class="h1">Onde e quanto?</h1><p class="sub">A gente prioriza esses bairros e respeita seu bolso.</p>' + placeBlocks(o.bairros, o.budget);
    cta = '<button type="button" class="btn lime xl" data-a="onb-next" data-step="2">Continuar</button>';
  } else {
    body = '<p class="step">Passo 3 de 3</p><h1 class="h1">Não perca o rolê</h1><p class="sub">Avisos só quando importa: no máximo 3 por dia e nada de madrugada. Você muda isso quando quiser.</p>' +
      '<div class="notif-demo"><div class="push static">' + pushInner({ tag: 'Lembrete', title: 'Samba da Laje começa em 2h', body: 'Seu QR está em Reservas.' }) + '</div>' +
      '<div class="push static">' + pushInner({ tag: 'Lugar que você segue', title: 'Bar Lilás anunciou Drag Night', body: 'Quinta 23h · entrada grátis com nome na lista' }) + '</div></div>' +
      '<div class="stack-btns"><button type="button" class="btn lime xl" data-a="onb-finish" data-v="1">Ativar avisos</button><button type="button" class="btn ghost xl" data-a="onb-finish" data-v="0">Agora não</button></div>';
  }
  return {
    html: `<div class="view in"><header class="topbar">${step > 1 ? back('#/comecar/' + (step - 1)) : ''}${progress}</header>` +
      `<div class="body pad" data-sk="onb${step}">${body}${fieldError(S.ui.err)}</div>` +
      (cta ? `<div class="cta-bar single">${cta}</div>` : '') + '</div>'
  };
}

export function forgot() {
  const sent = S.ui.forgotSent;
  const body = sent
    ? `<div class="auth-mark">${LOGO}</div><h1 class="h1">Confira seu e-mail</h1>` +
      `<p class="sub">Se existir uma conta com <b>${esc(sent.email)}</b>, mandamos um link para criar uma senha nova. Ele vale por 30 minutos.</p>` +
      (sent.devLink ? `<div class="hint"><b>Ambiente de teste:</b> o e-mail não sai de verdade. Use o link direto:<a class="btn lime" style="margin-top:10px;width:100%" href="${esc(sent.devLink.replace(/^https?:\/\/[^/]+\/?/, '/'))}">Criar senha nova</a></div>` : '') +
      '<a class="btn ghost xl" href="#/entrar">Voltar para entrar</a>'
    : `<div class="auth-mark">${LOGO}</div><h1 class="h1">Esqueceu a senha?</h1><p class="sub">Digite o e-mail da conta. A gente manda um link para você criar uma senha nova.</p>` +
      '<label class="field" for="f-email"><span>E-mail</span><input id="f-email" type="email" autocomplete="email" required></label>' +
      fieldError(S.ui.err) + '<button type="submit" class="btn lime xl">Enviar link</button>';
  return {
    title: 'Recuperar senha',
    html: `<div class="view in"><header class="topbar">${back('#/entrar')}</header><form class="body pad auth" data-f="${sent ? 'forgot-done' : 'forgot'}" novalidate>${body}</form></div>`
  };
}

export function reset(params) {
  return {
    title: 'Senha nova',
    html: `<div class="view in"><header class="topbar">${back('#/entrar')}</header><form class="body pad auth" data-f="reset" data-token="${esc(params.token || '')}" novalidate>` +
      `<div class="auth-mark">${LOGO}</div><h1 class="h1">Crie uma senha nova</h1><p class="sub">Depois disso você entra direto e sai dos outros aparelhos.</p>` +
      passField('r-pass', 'Senha nova (mínimo 8 caracteres)', 'new-password') +
      '<label class="field" for="r-pass2"><span>Repita a senha</span><input id="r-pass2" type="password" autocomplete="new-password" required minlength="8"></label>' +
      fieldError(S.ui.err) + '<button type="submit" class="btn lime xl">Salvar e entrar</button></form></div>'
  };
}
