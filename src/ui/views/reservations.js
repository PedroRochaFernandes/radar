/** Aba Reservas e o ingresso com QR. */
import { ctx, findEvent, findReservation, optionOf, statusOf } from '../../state.js';
import { DAY_SHORT } from '../../data/catalog.js';
import { canCancel, isActiveReservation } from '../../domain/booking.js';
import { brl, esc, plural } from '../../core/format.js';
import { hm } from '../../core/time.js';
import { IC } from '../icons.js';
import { anim, backButton, cover, emptyState, eventRow, qrSvg, reservationChip } from '../pieces.js';

function stub(R) {
  const e = findEvent(R.ev), v = ctx.db.venues[e.v];
  return `<button type="button" class="stub" data-a="ticket" data-id="${R.id}">${cover(e.vibe, '', e.id + 's')}` +
    `<span style="min-width:0"><b>${esc(e.t)}</b><span class="meta">${esc(v.n)} · ${DAY_SHORT[e.day]} ${hm(R.slot)}</span>` +
    `<span class="meta2">${optionOf(e, R.opt).n} · ${plural(R.qty, 'pessoa', 'pessoas')}</span></span>` +
    `<span class="st-r">${reservationChip(R)}${IC.qr}</span></button>`;
}

function pastCard(x) {
  const v = ctx.db.venues[x.v];
  const rate = x.rated
    ? `<p class="meta" style="padding:0 4px 4px">Você deu ${x.rated} estrelas. Valeu!</p>`
    : '<div class="rate"><span>Como foi?</span><span class="rate-stars">' +
      [1, 2, 3, 4, 5].map((s) => `<button type="button" data-a="rate" data-id="${x.id}" data-s="${s}" aria-label="${s} estrelas">${IC.star}</button>`).join('') + '</span></div>';
  return `<div class="past"><div class="past-top">${cover(x.vibe, '', x.id)}<span><b>${esc(x.t)}</b><span class="meta">${esc(v.n)} · ${x.when}</span></span></div>${rate}</div>`;
}

export function vMyRes(p) {
  const { user: U, reservations, events, past } = ctx.db;
  const mine = reservations.filter((R) => R.cust === 'me');
  const upcoming = mine.filter(isActiveReservation);
  const gone = mine.filter((R) => !isActiveReservation(R));
  const savedOnly = events.filter((e) => U.going.has(e.id) && !upcoming.some((R) => R.ev === e.id) && statusOf(e).k !== 'fim');
  const body = p.myseg === 'up'
    ? (upcoming.length
      ? `<div class="list">${upcoming.map(stub).join('')}</div>`
      : emptyState(IC.ticket, 'Nenhuma reserva ainda', 'Garanta lista, ingresso ou mesa sem fila e sem precisar ligar pra ninguém.', '<button type="button" class="btn lime" data-a="tab" data-v="home">Achar um rolê</button>')) +
      (savedOnly.length ? `<h2 class="h-sec">Marcados com "Vou"</h2><div class="list">${savedOnly.map(eventRow).join('')}</div>` : '')
    : `<div class="list">${past.map(pastCard).join('')}${gone.map(stub).join('')}</div>`;
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="myres"><h1 class="h1 mt">Reservas</h1><p class="sub">Seus ingressos, listas e mesas, com QR pra entrar.</p>` +
    '<div class="seg" style="margin-bottom:16px">' + [['up', 'Próximas'], ['past', 'Passadas']].map(([k, l]) => `<button type="button" data-a="myseg" data-v="${k}" aria-pressed="${p.myseg === k}">${l}</button>`).join('') + '</div>' +
    body + '</div></div>';
}

export function vTicket(p, t) {
  const R = findReservation(t.rid), e = findEvent(R.ev), v = ctx.db.venues[e.v], o = optionOf(e, R.opt);
  let code;
  if (R.status === 'confirmada') code = `<div class="tk-qr">${qrSvg(R.id)}</div><p class="meta center">${R.checkin ? 'Entrada registrada às ' + R.checkin : 'Mostre este código na entrada'}</p>`;
  else if (R.status === 'pendente') code = `<div class="tk-qr locked">${qrSvg(R.id)}<span>Liberado quando a casa confirmar</span></div>`;
  else if (R.status === 'cancelada') code = `<p class="tk-cancel">Reserva cancelada.${R.total ? ' O reembolso de ' + brl(R.total) + ' cai em até 2 dias úteis.' : ''}</p>`;
  else code = `<p class="tk-cancel">A casa não pôde confirmar desta vez.${R.total ? ' Os ' + brl(R.total) + ' voltam para você.' : ''}</p>`;
  const cell = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`;
  const cancel = !canCancel(R) ? '' : p.cancelAsk
    ? `<div class="confirm-box" role="alertdialog" aria-label="Cancelar reserva"><b>Cancelar esta reserva?</b><p>${R.total ? 'Você recebe ' + brl(R.total) + ' de volta em até 2 dias úteis.' : 'Sua vaga é liberada para outra pessoa.'}</p>` +
      `<div class="two"><button type="button" class="btn" data-a="cancel-no">Manter</button><button type="button" class="btn danger" data-a="cancel-yes" data-id="${R.id}">Sim, cancelar</button></div></div>`
    : '<button type="button" class="link danger center" data-a="cancel-ask">Cancelar reserva</button>';
  return `<div class="view${anim(p)}"><header class="topbar">${backButton()}<div class="tb-title"><small>Reserva ${R.id}</small><b>${esc(e.t)}</b></div></header>` +
    `<div class="body pad" data-sk="tk-${R.id}"><div class="ticket">` +
    cover(e.vibe, 'tk-cover', e.id + 'T', `<span class="tk-head"><small>${DAY_SHORT[e.day]} · chegada ${hm(R.slot)}</small><b>${esc(e.t)}</b><span>${esc(v.n)} · ${v.b}</span></span>`) +
    `<div class="tk-perf"></div><div class="tk-body">${reservationChip(R)}${code}` +
    '<dl class="tk-grid">' + cell('Tipo', o.n) + cell('Pessoas', R.qty) + cell('Chegada', hm(R.slot)) + cell('Pago', R.total ? brl(R.total) : '—') + cell('Forma', esc(R.method)) + cell('Código', R.id) + '</dl>' +
    (R.note ? `<p class="rc-note">Recado: “${esc(R.note)}”</p>` : '') + '</div></div>' +
    '<div class="actions2">' +
    `<button type="button" class="btn" data-a="open" data-t="chat" data-v="${e.v}">${IC.chat}Falar com a casa</button>` +
    `<button type="button" class="btn" data-a="invite" data-id="${R.id}">${IC.users}Chamar amigos</button>` +
    `<button type="button" class="btn" data-a="route">${IC.route}Como chegar</button>` +
    `<button type="button" class="btn" data-a="ev" data-id="${e.id}">${IC.info}Ver rolê</button></div>` +
    cancel + '<p class="fine center">Cancelamento grátis até 2h antes da chegada.</p></div></div>';
}
