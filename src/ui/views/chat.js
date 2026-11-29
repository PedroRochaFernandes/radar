/** Conversas de quem sai com as casas. */
import { ctx, findEvent, optionOf, thread } from '../../state.js';
import { BIZ_VENUE, DAY_SHORT, QUICK_QUESTIONS } from '../../data/catalog.js';
import { isActiveReservation } from '../../domain/booking.js';
import { byRecent, lastMessage } from '../../domain/chat.js';
import { esc } from '../../core/format.js';
import { hm } from '../../core/time.js';
import { IC } from '../icons.js';
import { anim, backButton, venueAvatar } from '../pieces.js';

/** Balão de mensagem. `mine` alinha à direita; `forUser` mostra o botão de usar cupom. */
export function bubble(m, mine, forUser) {
  const inner = m.cp
    ? `<span class="cp-msg"><small>Cupom do ${esc(ctx.db.venues[BIZ_VENUE].n)}</small><b>${m.cp.code}</b><span>${esc(m.cp.d)}</span>` +
      (forUser ? `<button type="button" class="btn sm lime" data-a="use-coupon" data-v="${BIZ_VENUE}" data-code="${m.cp.code}">Usar agora</button>` : '') + '</span>'
    : esc(m.x);
  return `<div class="bubble ${mine ? 'me' : 'them'}">${inner}<small>${m.at}</small></div>`;
}

export const preview = (m, mineFrom) => (m.f === mineFrom ? 'Você: ' : '') + (m.cp ? 'Cupom ' + m.cp.code : esc(m.x));

export function vChats(p) {
  const { threads, user: U, venues } = ctx.db;
  const list = Object.values(threads).filter((t) => t.c === 'me' && t.m.length).sort(byRecent);
  const others = [...U.follows].filter((v) => !list.some((t) => t.v === v));
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="chats"><h1 class="h1 mt">Conversas</h1>` +
    '<p class="sub">Pergunte direto para a casa: mesa, lista, aniversário, cardápio.</p><div class="list">' +
    list.map((t) => {
      const l = lastMessage(t);
      return `<button type="button" class="thread" data-a="open" data-t="chat" data-v="${t.v}">${venueAvatar(t.v)}` +
        `<span style="min-width:0"><b>${esc(venues[t.v].n)}</b><span class="meta">${preview(l, 'c')}</span></span>` +
        `<span class="th-r"><small>${l.at}</small>${t.unC ? `<span class="badge s">${t.unC}</span>` : ''}</span></button>`;
    }).join('') + '</div>' +
    (others.length
      ? '<h2 class="h-sec">Lugares que você segue</h2><div class="places">' + others.map((v) =>
        `<button type="button" class="place" data-a="open" data-t="chat" data-v="${v}">${venueAvatar(v)}<b>${esc(venues[v].n)}</b><span class="chip plain">Mandar mensagem</span></button>`).join('') + '</div>'
      : '') + '</div></div>';
}

export function vChat(p, t) {
  const v = ctx.db.venues[t.v], T = thread(t.v, 'me');
  const myR = ctx.db.reservations.find((R) => R.cust === 'me' && findEvent(R.ev).v === t.v && isActiveReservation(R));
  const pinned = myR
    ? (() => { const e = findEvent(myR.ev); return `<button type="button" class="pinned" data-a="ticket" data-id="${myR.id}">${IC.ticket}<span><b>Sua reserva: ${optionOf(e, myR.opt).n} · ${myR.qty} pessoas</b><span class="meta">${DAY_SHORT[e.day]} às ${hm(myR.slot)} · ${myR.status === 'pendente' ? 'aguardando a casa' : 'confirmada'}</span></span>${IC.chev}</button>`; })()
    : '';
  return `<div class="view${anim(p)}"><header class="topbar chat-top">${backButton()}${venueAvatar(t.v, 'sm')}` +
    `<div class="tb-title"><b>${esc(v.n)}</b><small><i class="online"></i>Responde em ${v.reply}</small></div></header>` +
    `<div class="body chat-body" data-autobottom="1" aria-live="polite">${pinned}<span class="day-sep">Hoje</span>` +
    T.m.map((m) => bubble(m, m.f === 'c', true)).join('') +
    (T.typing ? '<div class="bubble them typing" role="status" aria-label="Digitando"><i></i><i></i><i></i></div>' : '') + '</div>' +
    '<div class="quick">' + QUICK_QUESTIONS.map((q) => `<button type="button" class="chip-btn" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('') + '</div>' +
    `<form class="composer" data-f="u-send"><input id="u-msg" placeholder="Escreva para ${esc(v.n)}" autocomplete="off" maxlength="300" value="${esc(p.draft)}" aria-label="Mensagem">` +
    `<button type="submit" class="send" aria-label="Enviar">${IC.send}</button></form></div>`;
}
