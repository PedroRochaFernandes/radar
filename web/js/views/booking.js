/** Reserva em 2 passos, pagamento Pix e confirmação. O rascunho fica em S.ui.draft. */
import { S, eventById, guestLimit, now, offerOf, quoteOf, reservationByCode, venueOf } from '../state.js';
import { arrivalSlots } from '../../../shared/events.js';
import { LOW_SPOTS, POINTS, SERVICE_FEE_PCT } from '../../../shared/rules.js';
import { brl, esc, money, plural } from '../../../shared/format.js';
import { hm, hms, nightLabel } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, emptyState, fieldError } from '../ui/pieces.js';

const head = (e, label, to) => `<header class="topbar"><button type="button" class="round" data-a="${to ? 'back' : 'draft-back'}" data-to="${to || ''}" aria-label="Voltar">${IC.back}</button><div class="tb-title"><small>${label}</small><b>${esc(e.title)}</b></div></header>`;

function stepChoose(d, e) {
  const v = venueOf(e), o = offerOf(e, d.offer), q = quoteOf(d), max = guestLimit(o);
  const slots = arrivalSlots(e, now());
  const options = e.offers.map((x) => {
    const price = x.priceCents ? money(x.priceCents) + `<small>${x.group ? 'sinal' : 'por pessoa'}</small>` : (x.door ? 'Na porta' : 'Grátis');
    const sold = x.spotsLeft === 0;
    const spots = sold ? '<span class="note-warn">Esgotado</span>'
      : x.spotsLeft != null && x.spotsLeft <= LOW_SPOTS ? `<span class="note-warn">${x.spotsLeft === 1 ? 'Última vaga' : `Últimas ${x.spotsLeft} vagas`}</span>` : '';
    return `<label class="opt${sold ? ' sold' : ''}"><input type="radio" name="offer" value="${x.kind}" data-ch="offer"${d.offer === x.kind ? ' checked' : ''}${sold ? ' disabled' : ''}>` +
      `<span><b>${esc(x.name)}</b>${x.about ? `<span>${esc(x.about)}</span>` : ''}${x.needsConfirmation && !sold ? '<span class="note-ok">A casa confirma em minutos</span>' : ''}${spots}</span><span class="price">${price}</span></label>`;
  }).join('');
  const soldOut = o.spotsLeft === 0;
  const noSlots = !slots.length;
  return `<div class="view in">${head(e, 'Reservar · passo 1 de 2', '#/role/' + e.id)}<div class="body pad" data-sk="res-1">` +
    `<div class="res-ev">${cover(e.vibe, '', 'e' + e.id + 'm')}<span><b>${esc(v.name)}</b><span class="meta">${nightLabel(e.startsAt, now())} · ${hm(e.startsAt)} às ${hm(e.endsAt)} · ${esc(v.bairro)}</span></span></div>` +
    `<h3 class="h-sec">Como você quer entrar?</h3><div class="opts">${options}</div>` +
    `<h3 class="h-sec">${o.group ? 'Quantas pessoas na mesa' : 'Quantas pessoas'}</h3>` +
    `<div class="stepper"><button type="button" data-a="guests" data-d="-1" aria-label="Menos uma pessoa"${d.guests <= 1 ? ' disabled' : ''}>−</button><b aria-live="polite">${d.guests}</b>` +
    `<button type="button" data-a="guests" data-d="1" aria-label="Mais uma pessoa"${d.guests >= max ? ' disabled' : ''}>+</button><span class="meta">máximo ${max}</span></div>` +
    '<h3 class="h-sec">Que horas você chega?</h3>' +
    (noSlots ? '<p class="empty">Não dá mais para reservar: o evento termina em menos de 1 hora.</p>' :
      '<div class="wrapchips">' + slots.map((s) => `<button type="button" class="chip-btn ${d.arrivalAt === s ? 'on' : ''}" data-a="slot" data-v="${s}" aria-pressed="${d.arrivalAt === s}">${hm(s)}</button>`).join('') + '</div>') +
    `<h3 class="h-sec">Recado para a casa</h3><label class="field"><input id="note" placeholder="Aniversário, cadeira alta, alergia…" maxlength="120" value="${esc(d.note)}" aria-label="Recado para a casa"></label>` +
    `</div><div class="cta-bar"><span><small>${plural(d.guests, 'pessoa', 'pessoas')}${o.group ? ' · sinal' : ''}</small><b>${money(q.sub)}</b></span>` +
    `<button type="button" class="btn lime" data-a="draft-next"${noSlots || soldOut || !d.arrivalAt ? ' disabled' : ''}>Continuar ${IC.arrow}</button></div></div>`;
}

function stepPay(d, e) {
  const v = venueOf(e), o = offerOf(e, d.offer), q = quoteOf(d), pays = q.total > 0;
  const row = (k, val) => `<div class="row2"><span>${k}</span><span>${val}</span></div>`;
  const coupon = !q.sub ? '' : '<h3 class="h-sec">Cupom</h3>' + (d.coupon
    ? `<div class="cp-on"><span>${d.coupon} aplicado</span><button type="button" class="link" data-a="coupon-rm">Remover</button></div>`
    : `<div class="cprow"><input id="coupon" placeholder="Ex.: RADAR10" value="${esc(d.couponIn)}" aria-label="Código do cupom" autocomplete="off"><button type="button" class="btn" data-a="coupon">Aplicar</button></div>` +
      (S.coupons.some((c) => !c.venueId || c.venueId === v.id) ? `<p class="fine">Seus cupons: ${S.coupons.filter((c) => !c.venueId || c.venueId === v.id).map((c) => `<button type="button" class="link" data-a="coupon-pick" data-v="${esc(c.code)}">${esc(c.code)}</button>`).join(' · ')}</p>` : ''));
  const method = (val, icon, title, sub) => `<label class="opt pm"><input type="radio" name="method" value="${val}" data-ch="method"${d.method === val ? ' checked' : ''}><span class="pm-ic">${icon}</span><span><b>${title}</b><span>${sub}</span></span></label>`;
  const lines = `<div class="lines"><div><span>${o.group ? 'Sinal (' + o.name.toLowerCase() + ')' : esc(o.name) + ' × ' + d.guests}</span><span>${q.sub ? brl(q.sub) : 'Grátis'}</span></div>` +
    (q.disc ? `<div class="disc"><span>Cupom ${esc(d.coupon)}</span><span>− ${brl(q.disc)}</span></div>` : '') +
    (q.fee ? `<div><span>Taxa de serviço (${SERVICE_FEE_PCT}%)</span><span>${brl(q.fee)}</span></div>` : '') +
    `<div class="tot"><span>Total</span><span>${q.total ? brl(q.total) : 'Grátis'}</span></div></div>`;
  const policy = (o.needsConfirmation ? 'Mesa e camarote dependem da confirmação da casa. Se ela recusar, o valor volta inteiro. ' : '') +
    'Cancelamento grátis pelo app até 2h antes da chegada.' + (o.door && !q.sub ? ' A entrada é paga na porta.' : '');
  const label = pays ? (d.method === 'pix' ? 'Gerar Pix' : 'Pagar ' + brl(q.total)) : 'Confirmar reserva';
  return `<div class="view in">${head(e, 'Reservar · passo 2 de 2')}<div class="body pad" data-sk="res-2">` +
    '<div class="summary">' + row('Onde', esc(v.name)) + row('Tipo', esc(o.name)) + row('Pessoas', d.guests) + row('Chegada', nightLabel(d.arrivalAt, now()) + ', ' + hm(d.arrivalAt)) + (d.note ? row('Recado', esc(d.note)) : '') + '</div>' +
    coupon + fieldError(d.err) +
    (pays ? '<h3 class="h-sec">Como pagar</h3><div class="opts">' + method('pix', IC.pix, 'Pix', 'Aprovação na hora') + method('card', IC.card, 'Cartão de crédito', S.payments.canSimulate ? 'Modo de teste: aprovado na hora' : 'Pelo provedor de pagamento') + '</div>' : '') +
    `<h3 class="h-sec">Resumo</h3>${lines}<p class="fine">${policy}</p>` +
    `</div><div class="cta-bar"><span><small>total</small><b>${q.total ? brl(q.total) : 'Grátis'}</b></span><button type="button" class="btn lime" data-a="pay"${d.busy ? ' aria-busy="true"' : ''}>${d.busy ? '<span class="spinner sm"></span>' : label}</button></div></div>`;
}

function stepPix(d, e, R) {
  const p = R.payment;
  return `<div class="view in">${head(e, 'Pagamento', '#/reservas')}<div class="body pad" data-sk="res-pix"><h1 class="h1">Pague com Pix</h1>` +
    '<p class="sub">Abra o app do seu banco e escaneie o código, ou copie e cole. A reserva confirma sozinha quando o pagamento cai.</p>' +
    `<div class="qrbox"><div class="tk-qr"><div class="qr" data-qr="${esc(p.pixCode)}"></div></div><span class="qr-note">${brl(R.totalCents)} para RADAR</span></div>` +
    `<div class="pixcode"><code>${esc(p.pixCode)}</code><button type="button" class="btn sm" data-a="copy" data-v="${esc(p.pixCode)}" data-ok="Código Pix copiado">${IC.copy}Copiar</button></div>` +
    `<p class="timer">O código expira em <b data-cd="${p.expiresAt}" data-done="expirado">${hms((p.expiresAt - now()) / 1000)}</b></p>` +
    `<ol class="howto"><li>Abra o app do banco e escolha Pix</li><li>Leia o QR code ou cole o código</li><li>Confira ${brl(R.totalCents)} e confirme</li></ol>` +
    (S.payments.canSimulate ? '<div class="hint"><b>Modo de teste.</b> Nenhum Pix real é gerado aqui. Use o botão abaixo para simular que o pagamento caiu.</div>' : '') +
    '</div><div class="cta-bar single">' +
    (S.payments.canSimulate ? `<button type="button" class="btn lime xl" data-a="pix-sim" data-id="${p.id}">Simular pagamento aprovado</button>` : '<p class="meta center" style="width:100%">Aguardando o pagamento…</p>') + '</div></div>';
}

function stepDone(d, e, R) {
  const v = venueOf(e);
  const pending = R.status === 'pendente';
  return `<div class="view in"><header class="topbar"><a class="round" href="#/" aria-label="Fechar">${IC.close}</a></header><div class="body pad" data-sk="res-ok"><div class="success" role="status">` +
    `<div class="burst ${pending ? 'wait' : ''}">${pending ? IC.clock : IC.check}</div><h1 class="h1">${pending ? 'Pedido enviado!' : 'Reserva confirmada!'}</h1>` +
    `<p>${pending ? esc(v.name) + ' confirma em alguns minutos. A gente te avisa e o QR é liberado na hora.' : 'Mostre o QR na entrada. Ele fica guardado em Reservas.'}</p>` +
    (R.status === 'confirmada' ? `<span class="points">${IC.star}+${POINTS.confirmed} pontos RADAR</span>` : '') +
    `<div class="stack-btns"><a class="btn lime xl" href="#/reserva/${R.code}">${IC.ticket}Ver reserva</a>` +
    `<button type="button" class="btn ghost xl" data-a="invite" data-v="${R.code}">${IC.users}Chamar amigos</button>` +
    '<a class="link" href="#/" style="text-align:center">Voltar ao início</a></div></div></div></div>';
}

export function book(params) {
  const e = eventById(params.id);
  const d = S.ui.draft;
  if (!e || !d || d.eventId !== e.id) {
    return { html: `<div class="view"><header class="topbar"><a class="round" href="#/" aria-label="Voltar">${IC.back}</a></header><div class="body pad">` + emptyState(IC.ticket, 'Comece pela página do rolê', 'Escolha um rolê e toque em Reservar.', '<a class="btn lime" href="#/explorar">Explorar</a>') + '</div></div>' };
  }
  const R = d.code ? reservationByCode(d.code) : null;
  if (R) {
    if (R.status === 'aguardando_pagamento' && R.payment && R.payment.status === 'pendente') return { html: stepPix(d, e, R) };
    if (R.status === 'expirada') return { html: `<div class="view">${head(e, 'Pagamento', '#/reservas')}<div class="body pad">` + emptyState(IC.clock, 'O código Pix expirou', 'Nada foi cobrado. Faça a reserva de novo quando quiser.', `<button type="button" class="btn lime" data-a="reserve" data-id="${e.id}">Reservar de novo</button>`) + '</div></div>' };
    return { html: stepDone(d, e, R) };
  }
  return { html: d.step === 1 ? stepChoose(d, e) : stepPay(d, e), title: 'Reservar' };
}
