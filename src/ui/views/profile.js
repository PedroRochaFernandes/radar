/** Perfil, alertas, edição de interesses e a barra de abas de quem sai. */
import { ctx } from '../../state.js';
import { VIBES } from '../../data/catalog.js';
import { unreadForCustomer } from '../../domain/chat.js';
import { DAILY_PUSH_LIMIT, LEVEL, LOYALTY_GOAL } from '../../domain/rules.js';
import { esc } from '../../core/format.js';
import { IC } from '../icons.js';
import { anim, backButton, cover, toggle } from '../pieces.js';
import { prefBlocks, vibeGrid } from './auth.js';

export function vPerfil(p) {
  const { user: U, reservations, venues } = ctx.db;
  const pct = Math.min(100, Math.round((U.points / LEVEL.nextAt) * 100));
  const initials = (U.name || 'Você').slice(0, 2).toUpperCase();
  const mine = reservations.filter((R) => R.cust === 'me');
  const loyalty = Object.entries(U.loyalty);
  const dots = (n) => '<span class="dots5" style="margin-top:6px">' + Array.from({ length: LOYALTY_GOAL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + '</span>';
  const item = (action, icon, label) => `<button type="button" data-a="${action}"${action === 'open' ? ' data-t="alertas"' : ''}>${icon}<span>${label}</span>${IC.chev}</button>`;
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="perfil">` +
    `<div class="prof"><span class="av" style="--c1:#8f45ff;--c2:#c8f53a">${esc(initials)}</span><span><b>${esc(U.name || (U.guest ? 'Visitante' : 'Você'))}</b>` +
    `<span class="meta">${U.guest ? 'Crie uma conta para reservar e juntar pontos' : 'No RADAR desde novembro de 2026'}</span></span></div>` +
    `<div class="level"><div class="level-top"><b>Rolezeiro nível ${LEVEL.current}</b><span>${U.points} pts</span></div><div class="bar"><i style="width:${pct}%"></i></div>` +
    `<p class="meta" style="margin-top:8px">${U.points >= LEVEL.nextAt ? `Nível ${LEVEL.current + 1} liberado: ${LEVEL.perk}.` : `Faltam ${LEVEL.nextAt - U.points} pontos para o nível ${LEVEL.current + 1}: ${LEVEL.perk}.`}</p></div>` +
    `<div class="stats"><div><b>${14 + mine.filter((R) => R.checkin).length}</b><span>rolês</span></div><div><b>${U.follows.size}</b><span>seguindo</span></div><div><b>${mine.length}</b><span>reservas</span></div></div>` +
    '<h2 class="h-sec">Suas vibes</h2><div class="wrapchips">' + [...U.vibes].map((k) => `<span class="chip-btn on">${VIBES[k].l}</span>`).join('') +
    `<button type="button" class="chip-btn add" data-a="open" data-t="interests">${IC.sliders}Editar</button></div>` +
    (U.bairros.size ? '<h2 class="h-sec">Bairros favoritos</h2><div class="wrapchips">' + [...U.bairros].map((b) => `<span class="chip plain">${b}</span>`).join('') + '</div>' : '') +
    (loyalty.length ? '<h2 class="h-sec">Cartões fidelidade</h2><div class="loyal-row">' + loyalty.map(([v, n]) =>
      '<div class="loyal-card">' + cover(venues[v].vibe, '', 'loy' + v, `<b>${esc(venues[v].n)}</b><span><span class="meta" style="color:#fff;opacity:.85">${n} de ${LOYALTY_GOAL} · drink grátis na ${LOYALTY_GOAL}ª</span>${dots(n)}</span>`) + '</div>').join('') + '</div>' : '') +
    '<h2 class="h-sec">Cupons</h2>' + (U.coupons.length
      ? '<div class="list">' + U.coupons.map((c) => `<div class="cpl"><span><b>${c.code}</b><span class="meta">${esc(c.d)}${c.v ? ' · ' + esc(venues[c.v].n) : ''}</span></span><button type="button" class="btn sm" data-a="copy-code" data-v="${c.code}">${IC.copy}Copiar</button></div>`).join('') + '</div>'
      : '<p class="empty">Sem cupons agora. Siga lugares para ganhar.</p>') +
    '<h2 class="h-sec">Conta</h2><div class="menu">' +
    item('open', IC.bell, 'Avisos e notificações') + item('pay-methods', IC.card, 'Formas de pagamento') +
    item('privacy', IC.shield, 'Privacidade e localização') + item('logout', IC.logout, 'Sair') +
    '</div><div style="height:8px"></div></div></div>';
}

export function vAlertas(p) {
  const { user: U, notifs } = ctx.db;
  const firstVibe = [...U.vibes][0], firstB = [...U.bairros][0];
  const sw = (k, title, sub) => toggle('u-p-' + k, U.prefs[k], title, sub, `data-ch="pref" data-v="${k}"`);
  return `<div class="view${anim(p)}"><header class="topbar">${backButton()}<div class="tb-title"><b>Alertas</b></div></header><div class="body pad" data-sk="alertas">` +
    '<div class="quota"><span class="bars3">' + Array.from({ length: DAILY_PUSH_LIMIT }, (_, i) => `<i class="${i < U.sent ? 'on' : ''}"></i>`).join('') + `</span><span>${Math.min(U.sent, DAILY_PUSH_LIMIT)} de ${DAILY_PUSH_LIMIT} avisos usados hoje</span></div>` +
    '<h2 class="h-sec">Recentes</h2><div class="list">' + notifs.map((x, i) =>
      `<button type="button" class="notif ${x.fresh ? 'new' : ''}" data-a="nopen" data-i="${i}"><span class="ic ${x.lime ? 'lime' : ''}">${x.sp ? IC.star : IC.bell}</span>` +
      `<span style="min-width:0"><span class="ntop"><span>${esc(x.tag)}</span><span>${esc(x.when)}</span></span><b>${esc(x.t)}</b><p>${esc(x.b)}</p></span></button>`).join('') + '</div>' +
    '<h2 class="h-sec">O que pode me avisar</h2><div class="panel">' +
    sw('follow', 'Lugares e artistas que sigo', 'Quando anunciam evento ou mandam cupom') +
    sw('remind', 'Lembrete do que marquei', '2 horas antes de começar') +
    sw('area', firstVibe ? VIBES[firstVibe].l + (firstB ? ' em ' + firstB : ' perto de você') : 'Suas vibes', 'Seu alerta por vibe e bairro, às 18h') +
    sw('near', 'Perto de mim agora', 'Sexta e sábado à noite, usa sua localização') +
    sw('sponsored', 'Destaques e relâmpagos', 'No máximo 1 por dia, sempre marcado') +
    sw('quiet', 'Horário de silêncio', 'Nada entre 1h e 10h') + '</div></div></div>';
}

export function vInterests(p) {
  const U = ctx.db.user;
  return `<div class="view${anim(p)}"><header class="topbar">${backButton()}<div class="tb-title"><b>Seus interesses</b></div></header>` +
    '<div class="body pad" data-sk="interests"><p class="sub" style="margin-top:0">A Home, o "% com você" e os avisos seguem o que você marcar aqui.</p>' + vibeGrid() + prefBlocks() + '</div>' +
    `<div class="cta-bar single"><button type="button" class="btn lime xl" data-a="save-interests"${U.vibes.size < 1 ? ' disabled' : ''}>Salvar interesses</button></div></div>`;
}

export function userTabs(p) {
  const unread = unreadForCustomer(ctx.db.threads);
  const freshTicket = ctx.db.reservations.some((R) => R.cust === 'me' && R.fresh);
  const tabs = [['home', 'Início', IC.home], ['mapa', 'Explorar', IC.map], ['reservas', 'Reservas', IC.ticket], ['chat', 'Conversas', IC.chat], ['perfil', 'Perfil', IC.user]];
  return tabs.map(([k, l, icon]) => `<button type="button" data-a="tab" data-v="${k}"${p.tab === k ? ' aria-current="page"' : ''}>${icon}${l}` +
    (k === 'chat' && unread ? `<span class="badge">${unread}</span>` : '') + (k === 'reservas' && freshTicket ? '<span class="badge">1</span>' : '') + '</button>').join('');
}
