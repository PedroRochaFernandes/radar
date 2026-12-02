/** Conversas de quem sai com as casas. */
import { S, activeTicketAt, now, threadFor, venueById } from '../state.js';
import { QUICK_QUESTIONS } from '../../../shared/catalog.js';
import { esc } from '../../../shared/format.js';
import { clockLabel, hm, nightLabel } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { emptyState, venueAvatar } from '../ui/pieces.js';
import { userTabs } from './profile.js';

/** Balão. `mine` alinha à direita. Cupom recebido vira um cartão com "Usar". */
export function bubble(m, mine, { forUser = false, venueId = null } = {}) {
  const inner = m.coupon
    ? `<span class="cp-msg"><small>Cupom de ${m.coupon.pct}%</small><b>${esc(m.coupon.code)}</b><span>${esc(m.coupon.about)}</span>` +
      (forUser && !m.coupon.used ? `<button type="button" class="btn sm lime" data-a="use-coupon" data-v="${venueId}" data-code="${esc(m.coupon.code)}">Usar agora</button>` : '') +
      (m.coupon.used ? '<small>Já usado</small>' : '') + (m.body ? `<span>${esc(m.body)}</span>` : '') + '</span>'
    : esc(m.body);
  return `<div class="bubble ${mine ? 'me' : 'them'}">${inner}<small>${clockLabel(m.at)}</small></div>`;
}

export const preview = (m, mineFrom) => (m.from === mineFrom ? 'Você: ' : '') + (m.coupon ? 'Cupom ' + esc(m.coupon.code) : esc(m.body));

export function chats() {
  const list = S.threads.filter((t) => t.messages.length);
  const others = [...S.follows].map(venueById).filter((v) => v && v.onRadar && !list.some((t) => t.venueId === v.id));
  const html = '<div class="view"><div class="body pad" data-sk="chats"><h1 class="h1 mt">Conversas</h1>' +
    '<p class="sub">Pergunte direto para a casa: mesa, lista, aniversário, cardápio.</p>' +
    (list.length ? '<div class="list">' + list.map((t) => {
      const v = venueById(t.venueId), l = t.messages[t.messages.length - 1];
      return `<a class="thread" href="#/conversa/${t.venueId}">${venueAvatar(v)}<span style="min-width:0"><b>${esc(v ? v.name : 'Casa')}</b><span class="meta">${preview(l, 'user')}</span></span>` +
        `<span class="th-r"><small>${clockLabel(l.at)}</small>${t.unread ? `<span class="badge s">${t.unread}</span>` : ''}</span></a>`;
    }).join('') + '</div>' : emptyState(IC.chat, 'Nenhuma conversa ainda', 'Abra um rolê e toque em "Fale com a casa".'))
    + (others.length ? '<h2 class="h-sec">Lugares que você segue</h2><div class="places">' + others.map((v) =>
      `<a class="place" href="#/conversa/${v.id}">${venueAvatar(v)}<b>${esc(v.name)}</b><span class="chip plain">Mandar mensagem</span></a>`).join('') + '</div>' : '') +
    '</div></div>';
  return { html, tabs: userTabs('conversas') };
}

export function chat(params) {
  const v = venueById(params.venueId);
  if (!v) return { html: '<div class="view"><div class="body pad"><p class="empty">Casa não encontrada.</p></div></div>' };
  const T = threadFor(v.id);
  const myR = activeTicketAt(v.id);
  const pinned = myR
    ? `<a class="pinned" href="#/reserva/${myR.code}">${IC.ticket}<span><b>Sua reserva: ${esc(myR.event.title)}</b><span class="meta">${nightLabel(myR.arrivalAt, now())} às ${hm(myR.arrivalAt)} · ${myR.guests} pessoas</span></span>${IC.chev}</a>`
    : '';
  const closed = !v.onRadar;
  const html = `<div class="view in"><header class="topbar chat-top"><button type="button" class="round" data-a="back" data-to="#/conversas" aria-label="Voltar">${IC.back}</button>${venueAvatar(v, 'sm')}` +
    `<div class="tb-title"><b>${esc(v.name)}</b><small>${closed ? 'Ainda não está no RADAR' : '<i class="online"></i>Responde em ' + esc(v.replyTime)}</small></div></header>` +
    `<div class="body chat-body" data-autobottom="1">${pinned}` +
    (T.messages.length ? '<span class="day-sep">Conversa</span>' + T.messages.map((m) => bubble(m, m.from === 'user', { forUser: true, venueId: v.id })).join('')
      : `<p class="meta center" style="margin:24px 0">Mande uma pergunta. A equipe do ${esc(v.name)} responde por aqui e você recebe um aviso.</p>`) + '</div>' +
    (closed ? '<p class="fine center" style="padding:0 16px 14px">Siga a casa para saber quando ela entrar no RADAR.</p>' :
      '<div class="quick">' + QUICK_QUESTIONS.map((q) => `<button type="button" class="chip-btn" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('') + '</div>' +
      `<form class="composer" data-f="send" data-venue="${v.id}"><input id="msg" placeholder="Escreva para ${esc(v.name)}" autocomplete="off" maxlength="500" value="${esc(S.ui.chatDraft || '')}" aria-label="Mensagem">` +
      `<button type="submit" class="send" aria-label="Enviar">${IC.send}</button></form>`) + '</div>';
  return { html, mount: (root, app) => { if (T.unread) app.markRead({ venueId: v.id }); } };
}
