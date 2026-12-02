/** Aba Reservas, ingresso com QR real, cancelamento e avaliação da visita. */
import { S, now, reservationByCode, venueById } from '../state.js';
import { OFFER_KINDS } from '../../../shared/catalog.js';
import { canCancel, isActiveReservation, ticketQrText } from '../../../shared/booking.js';
import { brl, esc, plural } from '../../../shared/format.js';
import { dateLabel, hm, nightLabel } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, emptyState, eventRow, fieldError, reservationChip } from '../ui/pieces.js';
import { directionsUrl } from './event.js';
import { userTabs } from './profile.js';

const isUpcoming = (R) => isActiveReservation(R) && !R.checkedInAt && R.event.endsAt > now();
const kindName = (k) => (OFFER_KINDS[k] ? OFFER_KINDS[k].name : k);

function stub(R) {
  const v = venueById(R.event.venueId);
  return `<a class="stub" href="#/reserva/${R.code}">${cover(R.event.vibe, '', 'r' + R.code)}` +
    `<span style="min-width:0"><b>${esc(R.event.title)}</b><span class="meta">${esc(v ? v.name : '')} · ${nightLabel(R.arrivalAt, now())} ${hm(R.arrivalAt)}</span>` +
    `<span class="meta2">${kindName(R.offer)} · ${plural(R.guests, 'pessoa', 'pessoas')}</span></span><span class="st-r">${reservationChip(R)}${IC.qr}</span></a>`;
}

export function reservations() {
  const upcoming = S.reservations.filter(isUpcoming).sort((a, b) => a.arrivalAt - b.arrivalAt);
  const past = S.reservations.filter((R) => !isUpcoming(R));
  const savedOnly = S.events.filter((e) => S.going.has(e.id) && !upcoming.some((R) => R.eventId === e.id));
  const toReview = past.filter((R) => R.checkedInAt && !R.reviewStars);
  const seg = S.ui.myseg;
  const body = seg === 'up'
    ? (upcoming.length ? `<div class="list">${upcoming.map(stub).join('')}</div>`
      : emptyState(IC.ticket, 'Nenhuma reserva por vir', 'Garanta lista, ingresso ou mesa sem fila e sem precisar ligar pra ninguém.', '<a class="btn lime" href="#/explorar">Achar um rolê</a>')) +
      (savedOnly.length ? `<h2 class="h-sec">Marcados com "Vou"</h2><div class="list">${savedOnly.map(eventRow).join('')}</div>` : '')
    : (past.length ? `<div class="list">${past.map(stub).join('')}</div>` : '<p class="empty">Suas visitas aparecem aqui depois do rolê.</p>');
  return {
    html: '<div class="view"><div class="body pad" data-sk="myres"><h1 class="h1 mt">Reservas</h1><p class="sub">Seus ingressos, listas e mesas, com QR pra entrar.</p>' +
      '<div class="seg" style="margin-bottom:16px">' + [['up', 'Próximas'], ['past', 'Passadas' + (toReview.length ? ` (${toReview.length} para avaliar)` : '')]].map(([k, l]) => `<button type="button" data-a="myseg" data-v="${k}" aria-pressed="${seg === k}">${l}</button>`).join('') + '</div>' +
      body + '</div></div>',
    tabs: userTabs('reservas')
  };
}

function reviewForm(R) {
  const s = S.ui.review.stars;
  return '<div class="boxcard"><b>Como foi?</b><p class="meta" style="margin:4px 0 10px">Sua avaliação aparece na página da casa e vale +20 pontos.</p>' +
    '<div class="stars-input" role="radiogroup" aria-label="Nota">' + [1, 2, 3, 4, 5].map((n) => `<button type="button" class="${n <= s ? 'on' : ''}" data-a="star" data-v="${n}" role="radio" aria-checked="${n === s}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}">${IC.star}</button>`).join('') + '</div>' +
    `<form data-f="review" data-code="${R.code}" style="margin-top:10px;display:grid;gap:8px"><textarea id="review-body" maxlength="400" placeholder="Conte em poucas palavras (opcional)"></textarea>${fieldError(S.ui.err)}<button type="submit" class="btn lime"${s ? '' : ' disabled'}>Publicar avaliação</button></form></div>`;
}

export function ticket(params) {
  const R = reservationByCode(params.code);
  if (!R) return { html: `<div class="view"><header class="topbar"><a class="round" href="#/reservas" aria-label="Voltar">${IC.back}</a></header><div class="body pad">` + emptyState(IC.ticket, 'Reserva não encontrada', 'Confira em Reservas.', '<a class="btn lime" href="#/reservas">Ver reservas</a>') + '</div></div>' };
  const v = venueById(R.event.venueId);
  let code;
  if (R.status === 'confirmada') {
    code = `<div class="tk-qr"><div class="qr" data-qr="${ticketQrText(R.code)}"></div></div><p class="tk-code">${R.code}</p>` +
      `<p class="meta center">${R.checkedInAt ? 'Entrada registrada às ' + hm(R.checkedInAt) + ' de ' + dateLabel(R.checkedInAt) : 'Mostre este código na entrada'}</p>`;
  } else if (R.status === 'pendente') {
    code = '<div class="tk-qr locked"><div class="qr" data-qr="RADAR"></div><span>Liberado quando a casa confirmar</span></div>';
  } else if (R.status === 'aguardando_pagamento') {
    code = `<p class="tk-cancel">Falta pagar o Pix. <a class="link" href="#/reservar/${R.eventId}" data-a="resume" data-v="${R.code}">Ver código Pix</a></p>`;
  } else {
    const msg = { cancelada: 'Reserva cancelada.', recusada: 'A casa não pôde confirmar desta vez.', expirada: 'O pagamento não foi feito a tempo. Nada foi cobrado.' }[R.status];
    code = `<p class="tk-cancel">${msg}${R.totalCents && R.status !== 'expirada' ? ' O valor pago (' + brl(R.totalCents) + ') é devolvido em até 2 dias úteis.' : ''}</p>`;
  }
  const cell = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`;
  const cancellable = canCancel(R, now());
  const cancel = cancellable
    ? (S.ui.cancelAsk
      ? `<div class="confirm-box" role="alertdialog" aria-label="Cancelar reserva"><b>Cancelar esta reserva?</b><p>${R.totalCents && R.status !== 'aguardando_pagamento' ? 'Você recebe ' + brl(R.totalCents) + ' de volta em até 2 dias úteis.' : 'Sua vaga é liberada para outra pessoa.'}</p>` +
        `<div class="two"><button type="button" class="btn" data-a="cancel-no">Manter</button><button type="button" class="btn danger" data-a="cancel-yes" data-v="${R.code}">Sim, cancelar</button></div></div>`
      : '<button type="button" class="link danger center" data-a="cancel-ask">Cancelar reserva</button>')
    : (R.status === 'confirmada' && !R.checkedInAt ? '<p class="fine center">Faltam menos de 2h para a chegada: para cancelar, fale com a casa.</p>' : '');
  const canReview = R.checkedInAt && !R.reviewStars;
  const html = `<div class="view in"><header class="topbar"><button type="button" class="round" data-a="back" data-to="#/reservas" aria-label="Voltar">${IC.back}</button><div class="tb-title"><small>Reserva ${R.code}</small><b>${esc(R.event.title)}</b></div></header>` +
    `<div class="body pad" data-sk="tk-${R.code}"><div class="ticket">` +
    cover(R.event.vibe, 'tk-cover', 'r' + R.code + 'T', `<span class="tk-head"><small>${nightLabel(R.arrivalAt, now())} · chegada ${hm(R.arrivalAt)}</small><b>${esc(R.event.title)}</b><span>${esc(v ? v.name : '')}${v ? ' · ' + esc(v.bairro) : ''}</span></span>`) +
    `<div class="tk-perf"></div><div class="tk-body">${reservationChip(R)}${code}` +
    '<dl class="tk-grid">' + cell('Tipo', kindName(R.offer)) + cell('Pessoas', R.guests) + cell('Chegada', hm(R.arrivalAt)) + cell('Total', R.totalCents ? brl(R.totalCents) : '—') +
    cell('Pagamento', R.payment ? (R.payment.method === 'pix' ? 'Pix' : 'Cartão') : (R.offer === 'lista' ? 'Na porta' : 'Grátis')) + cell('Código', R.code) + '</dl>' +
    (R.note ? `<p class="rc-note">Recado: “${esc(R.note)}”</p>` : '') + '</div></div>' +
    (canReview ? reviewForm(R) : R.reviewStars ? `<p class="meta center" style="margin-top:12px">Você deu ${R.reviewStars} ${R.reviewStars === 1 ? 'estrela' : 'estrelas'}. Valeu!</p>` : '') +
    '<div class="actions2">' +
    (v && v.onRadar ? `<a class="btn" href="#/conversa/${v.id}">${IC.chat}Falar com a casa</a>` : '') +
    `<button type="button" class="btn" data-a="invite" data-v="${R.code}">${IC.users}Chamar amigos</button>` +
    (isActiveReservation(R) && !R.checkedInAt && R.event.endsAt > now() ? `<button type="button" class="btn" data-a="calendar" data-v="${R.code}">${IC.cal}Salvar na agenda</button>` : '') +
    (v ? `<a class="btn" href="${directionsUrl(v)}" target="_blank" rel="noopener">${IC.route}Como chegar</a>` : '') +
    (S.events.some((e) => e.id === R.eventId) ? `<a class="btn" href="#/role/${R.eventId}">${IC.info}Ver rolê</a>` : '') + '</div>' +
    cancel + '</div></div>';
  return { html, title: 'Reserva ' + R.code };
}
