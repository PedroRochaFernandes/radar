/** Perfil, alertas, interesses e as abas de quem sai. */
import { S, isOwner, isUser, unreadChats, venueById } from '../state.js';
import { PREFS, VIBES } from '../../../shared/catalog.js';
import { LEVEL_PERK, LOYALTY_GOAL } from '../../../shared/rules.js';
import { esc, initials } from '../../../shared/format.js';
import { clockLabel, dateLabel, dayKey } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, emptyState, tabs, toggle } from '../ui/pieces.js';
import { passField, placeBlocks, vibeGrid } from './auth.js';

export function userTabs(current) {
  if (!isUser()) {
    return tabs([['', 'Início', IC.home], ['explorar', 'Explorar', IC.map], ['entrar', 'Entrar', IC.user]], current);
  }
  const upcoming = S.reservations.filter((R) => R.status === 'confirmada' && !R.checkedInAt && R.event.endsAt > Date.now() + S.offset).length;
  return tabs([['', 'Início', IC.home], ['explorar', 'Explorar', IC.map], ['reservas', 'Reservas', IC.ticket, upcoming], ['conversas', 'Conversas', IC.chat, unreadChats()], ['perfil', 'Perfil', IC.user]], current);
}

export function profile() {
  const me = S.me, L = me.level;
  const pct = L.next ? Math.round(((me.points - L.current) / (L.next - L.current)) * 100) : 100;
  const visits = Object.values(S.loyalty).reduce((s, n) => s + n, 0);
  const loyalty = Object.entries(S.loyalty).map(([id, n]) => [venueById(id), n]).filter(([v]) => v);
  const item = (href, icon, label, attrs = '') => `<a href="${href}" ${attrs}>${icon}<span>${label}</span>${IC.chev}</a>`;
  const html = '<div class="view"><div class="body pad" data-sk="perfil">' +
    `<div class="prof"><span class="av" style="--c1:#ff007f;--c2:#39ff14">${esc(initials(me.name))}</span><span><b>${esc(me.name)}</b><span class="meta">${esc(me.email)}</span></span></div>` +
    `<div class="level"><div class="level-top"><b>Rolezeiro nível ${L.level}</b><span>${me.points} pts</span></div><div class="bar"><i style="width:${pct}%"></i></div>` +
    `<p class="meta" style="margin-top:8px">${L.next ? `Faltam ${L.missing} pontos para o nível ${L.level + 1}: ${LEVEL_PERK}.` : 'Você chegou ao nível máximo.'} Ganhe pontos reservando, entrando pelo QR e avaliando.</p></div>` +
    `<div class="stats"><div><b>${visits}</b><span>rolês</span></div><div><b>${S.follows.size}</b><span>seguindo</span></div><div><b>${S.reservations.length}</b><span>reservas</span></div></div>` +
    '<h2 class="h-sec">Suas vibes</h2><div class="wrapchips">' + me.vibes.map((k) => `<span class="chip-btn on">${VIBES[k].l}</span>`).join('') +
    `<a class="chip-btn add" href="#/interesses">${IC.sliders}Editar</a></div>` +
    (me.bairros.length ? '<h2 class="h-sec">Bairros favoritos</h2><div class="wrapchips">' + me.bairros.map((b) => `<span class="chip plain">${esc(b)}</span>`).join('') + '</div>' : '') +
    (loyalty.length ? '<h2 class="h-sec">Cartões fidelidade</h2><div class="loyal-row">' + loyalty.map(([v, n]) =>
      '<div class="loyal-card">' + cover(v.vibe, '', 'loy' + v.id, `<b>${esc(v.name)}</b><span><span class="meta" style="color:#fff;opacity:.85">${n % LOYALTY_GOAL || (n ? LOYALTY_GOAL : 0)} de ${LOYALTY_GOAL} · drink grátis na ${LOYALTY_GOAL}ª</span>` +
        '<span class="dots5" style="margin-top:6px">' + Array.from({ length: LOYALTY_GOAL }, (_, i) => `<i class="${i < (n % LOYALTY_GOAL || (n ? LOYALTY_GOAL : 0)) ? 'on' : ''}"></i>`).join('') + '</span></span>') + '</div>').join('') + '</div>' : '') +
    '<h2 class="h-sec">Cupons</h2>' + (S.coupons.length
      ? '<div class="list">' + S.coupons.map((c) => `<div class="cpl"><span><b>${esc(c.code)}</b><span class="meta">${esc(c.about)}${c.venueName ? ' · ' + esc(c.venueName) : ''}</span></span><button type="button" class="btn sm" data-a="copy" data-v="${esc(c.code)}" data-ok="Cupom copiado">${IC.copy}Copiar</button></div>`).join('') + '</div>'
      : '<p class="empty">Sem cupons agora. Siga lugares e converse com as casas para ganhar.</p>') +
    '<h2 class="h-sec">Conta</h2><div class="menu">' +
    item('#/alertas', IC.bell, 'Avisos e notificações') + item('#/interesses', IC.sliders, 'Interesses') + item('#/conta', IC.key, 'Dados da conta e senha') +
    (S.ui.install ? `<button type="button" data-a="install">${IC.download}<span>Instalar o RADAR no celular</span>${IC.chev}</button>` : '') +
    `<button type="button" data-a="logout">${IC.logout}<span>Sair</span>${IC.chev}</button></div><div style="height:8px"></div></div></div>`;
  return { html, tabs: userTabs('perfil'), title: 'Perfil' };
}

const notifPermission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

export function alerts() {
  const me = S.me;
  const perm = notifPermission();
  const today = dayKey(Date.now() + S.offset);
  const permRow = perm === 'granted' ? '<p class="fine">Avisos do navegador ligados neste aparelho.</p>'
    : perm === 'denied' ? '<p class="fine">Os avisos do navegador estão bloqueados. Libere nas configurações do site para receber com o app fechado.</p>'
    : perm === 'unsupported' ? '' : '<button type="button" class="btn sm lime" data-a="notif-permission">Ativar avisos neste aparelho</button>';
  const html = '<div class="view in"><header class="topbar"><button type="button" class="round" data-a="back" data-to="#/perfil" aria-label="Voltar">' + IC.back + '</button><div class="tb-title"><b>Alertas</b></div></header><div class="body pad" data-sk="alertas">' +
    (S.notifications.length ? '<div class="list">' + S.notifications.map((n) =>
      `<a class="notif ${n.read ? '' : 'new'}" href="${n.link || '#/'}"><span class="ic ${n.sponsored ? '' : 'lime'}">${n.sponsored ? IC.star : IC.bell}</span>` +
      `<span style="min-width:0"><span class="ntop"><span>${esc(n.tag)}${n.sponsored ? ' · patrocinado' : ''}</span><span>${dayKey(n.createdAt) === today ? clockLabel(n.createdAt) : dateLabel(n.createdAt)}</span></span><b>${esc(n.title)}</b><p>${esc(n.body)}</p></span></a>`).join('') + '</div>'
      : emptyState(IC.bell, 'Nada por aqui ainda', 'Siga lugares e marque "Vou" para receber avisos na hora certa.')) +
    '<h2 class="h-sec">O que pode me avisar</h2><div class="panel">' +
    Object.entries(PREFS).map(([k, [title, sub]]) => toggle('pref-' + k, me.prefs[k], title, sub, `data-ch="pref" data-v="${k}"`)).join('') + '</div>' +
    `<div style="margin-top:12px">${permRow}</div></div></div>`;
  return { html, mount: (root, app) => { if (S.unread) app.readNotifications(); } };
}

export function interests() {
  const o = S.ui.onb;
  return {
    html: '<div class="view in"><header class="topbar"><button type="button" class="round" data-a="back" data-to="#/perfil" aria-label="Voltar">' + IC.back + '</button><div class="tb-title"><b>Seus interesses</b></div></header>' +
      '<div class="body pad" data-sk="interests"><p class="sub" style="margin-top:0">A Home, o "% com você" e os avisos seguem o que você marcar aqui.</p>' + vibeGrid(o.vibes) + placeBlocks(o.bairros, o.budget) + '</div>' +
      `<div class="cta-bar single"><button type="button" class="btn lime xl" data-a="save-interests"${o.vibes.size < 1 ? ' disabled' : ''}>Salvar interesses</button></div></div>`
  };
}


/** Nome, senha e exclusão da conta. Serve para quem sai e para quem cuida de uma casa. */
export function account() {
  const me = S.me, owner = isOwner();
  const del = owner
    ? '<p class="fine">Contas de estabelecimento são encerradas pelo suporte, para não deixar reservas sem dono.</p>'
    : S.ui.confirmDelete
      ? '<form class="confirm-box" data-f="account-delete" role="alertdialog" novalidate><b>Apagar sua conta?</b>' +
        '<p>Suas reservas futuras são canceladas (com reembolso quando houver), seus dados pessoais são apagados e não dá para desfazer.</p>' +
        '<label class="field" for="a-del"><span>Confirme com sua senha</span><input id="a-del" type="password" autocomplete="current-password" required></label>' +
        '<div class="two"><button type="button" class="btn" data-a="delete-cancel">Manter conta</button><button type="submit" class="btn danger">Apagar de vez</button></div></form>'
      : `<button type="button" class="btn ghost danger-t" data-a="delete-ask">${IC.trash}Apagar minha conta</button>`;
  const html = `<div class="view in"><header class="topbar"><button type="button" class="round" data-a="back" data-to="${owner ? '#/painel' : '#/perfil'}" aria-label="Voltar">${IC.back}</button><div class="tb-title"><b>Sua conta</b></div></header>` +
    '<div class="body pad" data-sk="account">' +
    `<div class="prof"><span class="av" style="--c1:#ff007f;--c2:#39ff14">${esc(initials(me.name))}</span><span><b>${esc(me.name)}</b><span class="meta">${esc(me.email)}</span></span></div>` +
    '<h2 class="h-sec">Nome</h2><form class="form" data-f="account-name" novalidate>' +
    `<label class="field" for="a-name"><span>Como aparece para as casas</span><input id="a-name" maxlength="40" autocomplete="name" required value="${esc(me.name)}"></label>` +
    '<button type="submit" class="btn">Salvar nome</button></form>' +
    '<h2 class="h-sec">Trocar senha</h2><form class="form" data-f="account-password" novalidate>' +
    '<label class="field" for="a-cur"><span>Senha atual</span><input id="a-cur" type="password" autocomplete="current-password" required></label>' +
    passField('a-new', 'Senha nova (mínimo 8 caracteres)', 'new-password') +
    '<button type="submit" class="btn">Trocar senha</button><p class="fine">Ao trocar, você continua aqui e sai dos outros aparelhos.</p></form>' +
    '<h2 class="h-sec">Privacidade</h2>' + del + '<div style="height:12px"></div></div></div>';
  return { html, title: 'Conta' };
}
