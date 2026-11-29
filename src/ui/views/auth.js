/** Boas-vindas, login por celular, código SMS e cadastro de interesses. */
import { ctx } from '../../state.js';
import { BAIRROS, BUDGETS, VIBES, WEEKDAYS } from '../../data/catalog.js';
import { esc } from '../../core/format.js';
import { IC, LOGO } from '../icons.js';
import { anim, backButton, cover, pushInner } from '../pieces.js';

function radarArt() {
  const pins = [[96, 120, '', ''], [262, 98, 'v', 'd2'], [292, 232, '', 'd3'], [118, 262, 'v', ''], [214, 300, '', 'd2'], [70, 196, '', 'd3']];
  return '<svg class="wl-svg" viewBox="0 0 360 360" aria-hidden="true"><defs>' +
    '<radialGradient id="wlg"><stop offset="0" stop-color="#8f45ff" stop-opacity=".32"/><stop offset="1" stop-color="#8f45ff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="wls" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#c8f53a" stop-opacity="0"/><stop offset="1" stop-color="#c8f53a" stop-opacity=".32"/></linearGradient></defs>' +
    '<circle cx="180" cy="180" r="180" fill="url(#wlg)"/>' +
    [40, 80, 120, 160].map((r) => `<circle class="wl-ring" cx="180" cy="180" r="${r}"/>`).join('') +
    '<g transform="translate(180 180)"><g class="wl-sweep"><path d="M0 0 L0 -160 A160 160 0 0 1 113 -113 Z" fill="url(#wls)"/></g></g>' +
    pins.map(([x, y, cls, delay]) => `<g transform="translate(${x} ${y})">${cls ? '' : `<circle class="wl-pulse ${delay}" r="6"/>`}<path class="wl-pin ${cls}" d="M0 8C-2 4-7 0-7-5a7 7 0 1 1 14 0c0 5-5 9-7 13z" transform="translate(0 -8)"/></g>`).join('') +
    '<circle cx="180" cy="180" r="7" fill="#fff" stroke="#c8f53a" stroke-width="3"/></svg>';
}

export function vWelcome(p) {
  return `<div class="view welcome${anim(p)}"><div class="wl-art">${radarArt()}` +
    '<span class="float f1"><i></i>Samba · 0,8 km</span><span class="float f2"><i class="v"></i>Rooftop · começa 22h</span><span class="float f3"><i></i>Forró · rolando agora</span></div>' +
    `<div class="wl-body"><div class="wl-brand">${LOGO}RADAR</div><h1 class="wl-tag">Seu próximo rolê está no radar.</h1>` +
    '<p class="wl-sub">Bares, festas e a programação de São Paulo em tempo real, do jeito que você curte.</p>' +
    '<div class="wl-actions"><button type="button" class="btn lime xl" data-a="go" data-r="login" data-signup="1">Criar conta</button>' +
    '<button type="button" class="btn ghost xl" data-a="go" data-r="login" data-signup="0">Já tenho conta</button>' +
    '<button type="button" class="link" data-a="guest">Só quero dar uma olhada</button></div></div></div>';
}

export function vLogin(p) {
  const U = ctx.db.user, su = U.signup;
  return `<div class="view${anim(p)}"><header class="topbar">${backButton('to-welcome')}</header><form class="body pad auth" data-f="u-login" novalidate>` +
    `<div class="auth-mark">${LOGO}</div><h1 class="h1">${su ? 'Crie sua conta' : 'Que bom te ver de novo'}</h1>` +
    `<p class="sub">${su ? 'Leva menos de um minuto. A gente manda um código por SMS para confirmar.' : 'Entre com o celular da sua conta.'}</p>` +
    `<label class="field" for="u-phone"><span>Celular</span><span class="phone-in"><span class="ddi">+55</span><input id="u-phone" inputmode="tel" autocomplete="off" placeholder="(11) 90000-0000" value="${esc(U.phone)}"></span></label>` +
    (p.err ? `<p class="err" role="alert">${esc(p.err)}</p>` : '') +
    '<button type="submit" class="btn lime xl">Receber código</button><div class="or">ou</div>' +
    '<button type="button" class="btn ghost xl" data-a="login-alt" data-v="Google">Continuar com Google</button>' +
    '<button type="button" class="btn ghost xl" data-a="login-alt" data-v="Apple">Continuar com Apple</button>' +
    '<p class="fine center">Ao continuar, você aceita os Termos de Uso e a Política de Privacidade. Protótipo: nada do que você digita sai desta página.</p></form></div>';
}

export function vOtp(p) {
  const U = ctx.db.user;
  return `<div class="view${anim(p)}"><header class="topbar">${backButton('to-login')}</header><form class="body pad auth" data-f="u-otp" novalidate>` +
    `<h1 class="h1">Digite o código</h1><p class="sub">Mandamos 4 números por SMS para +55 ${esc(U.phone || '(11) 90000-0000')}.</p>` +
    '<div class="otp">' + [0, 1, 2, 3].map((i) => `<input id="u-otp${i}" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Dígito ${i + 1}">`).join('') + '</div>' +
    (p.err ? `<p class="err" role="alert">${esc(p.err)}</p>` : '') +
    '<button type="submit" class="btn lime xl">Confirmar</button>' +
    '<button type="button" class="btn ghost xl" data-a="otp-fill">Usar código de teste 4815</button>' +
    '<button type="button" class="link" data-a="otp-resend">Não chegou? Reenviar código</button></form></div>';
}

/** Grade de vibes; usada no cadastro e em "Seus interesses". */
export function vibeGrid() {
  const U = ctx.db.user;
  return '<div class="vgrid">' + Object.entries(VIBES).map(([k, v]) => {
    const on = U.vibes.has(k);
    return `<button type="button" class="vtile ${on ? 'on' : ''}" data-a="vibe-t" data-v="${k}" aria-pressed="${on}">` +
      cover(k, 'vt-cover', 'vt' + k, `<span class="vt-check">${IC.check}</span>`) +
      `<span class="vt-l">${v.l}</span><span class="vt-d">${v.h}</span></button>`;
  }).join('') + '</div>';
}

/** Bairros, orçamento e dias; usados no cadastro e em "Seus interesses". */
export function prefBlocks() {
  const U = ctx.db.user;
  const chip = (action, value, label, on) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-a="${action}" data-v="${value}" aria-pressed="${on}">${label}</button>`;
  return '<h3 class="h-sec">Bairros que você mais frequenta</h3><div class="wrapchips">' +
    BAIRROS.map((b) => chip('bairro-t', b, b, U.bairros.has(b))).join('') + '</div>' +
    '<h3 class="h-sec">Quanto costuma gastar de entrada</h3><div class="seg">' +
    BUDGETS.map(([k, l]) => `<button type="button" data-a="budget" data-v="${k}" aria-pressed="${U.budget === k}">${l}</button>`).join('') + '</div>' +
    '<h3 class="h-sec">Dias em que você sai</h3><div class="wrapchips">' +
    WEEKDAYS.map(([k, l]) => chip('day-t', k, l, U.days.has(k))).join('') + '</div>';
}

export function vOnb(p) {
  const U = ctx.db.user, s = p.onb;
  const progress = `<div class="progress" role="img" aria-label="Passo ${s} de 4">` + [1, 2, 3, 4].map((i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('') + '</div>';
  let body = '', cta = 'Continuar';
  if (s === 1) {
    body = '<p class="step">Passo 1 de 4</p><h1 class="h1">Como podemos te chamar?</h1><p class="sub">É assim que a gente te cumprimenta e que as casas veem suas reservas.</p>' +
      `<label class="field" for="u-name"><span>Seu nome</span><input id="u-name" maxlength="24" placeholder="Ex.: Ana" autocomplete="off" value="${esc(U.name)}"></label>`;
  } else if (s === 2) {
    body = '<p class="step">Passo 2 de 4</p><h1 class="h1">Quais são suas vibes?</h1><p class="sub">Escolha pelo menos 3. Elas montam sua Home, seus filtros e os avisos que você recebe.</p>' + vibeGrid();
    cta = U.vibes.size < 3 ? 'Escolha mais ' + (3 - U.vibes.size) : 'Continuar com ' + U.vibes.size + ' vibes';
  } else if (s === 3) {
    body = '<p class="step">Passo 3 de 4</p><h1 class="h1">Onde e quanto?</h1><p class="sub">A gente prioriza esses bairros e respeita seu bolso.</p>' + prefBlocks();
  } else {
    body = '<p class="step">Passo 4 de 4</p><h1 class="h1">Não perca o rolê</h1><p class="sub">Avisos só quando importa: no máximo 3 por dia e nada de madrugada.</p>' +
      '<div class="notif-demo"><div class="push static">' + pushInner({ tag: 'Seu alerta de samba', t: 'Samba de graça começa em 1h', b: 'Quintal do Seu Nonato · 900 m de você' }) + '</div>' +
      '<div class="push static">' + pushInner({ tag: 'Lugar que você segue', t: 'Bar Lilás anunciou karaokê no sábado', b: 'Entrada grátis com nome na lista' }) + '</div></div>' +
      '<div class="stack-btns"><button type="button" class="btn lime xl" data-a="notif-allow">Ativar avisos</button><button type="button" class="btn ghost xl" data-a="notif-skip">Agora não</button></div>';
  }
  return `<div class="view${anim(p)}"><header class="topbar">${backButton('onb-back')}${progress}${s < 4 ? '<button type="button" class="link" data-a="onb-skip">Pular</button>' : ''}</header>` +
    `<div class="body pad" data-sk="onb${s}">${body}${p.err ? `<p class="err" role="alert">${esc(p.err)}</p>` : ''}</div>` +
    (s < 4 ? `<div class="cta-bar single"><button type="button" class="btn lime xl" data-a="onb-next"${s === 2 && U.vibes.size < 3 ? ' aria-disabled="true"' : ''}>${cta}</button></div>` : '') + '</div>';
}
