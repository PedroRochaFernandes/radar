/** Reserva em 2 passos, pagamento Pix e confirmação. */
import { ctx, findEvent, findReservation, nowMin, nowSec, optionOf, quoteOf } from '../../state.js';
import { DAY_SHORT } from '../../data/catalog.js';
import { maxGuests, pixPayload, SERVICE_FEE_PCT } from '../../domain/booking.js';
import { arrivalSlots } from '../../domain/events.js';
import { POINTS } from '../../domain/rules.js';
import { brl, esc, money, plural } from '../../core/format.js';
import { hm, hms } from '../../core/time.js';
import { IC, inlineIcon } from '../icons.js';
import { anim, backButton, cover, qrSvg } from '../pieces.js';

const head = (e, label) => `<header class="topbar">${backButton()}<div class="tb-title"><small>${label}</small><b>${esc(e.t)}</b></div></header>`;
const processing = (r) => (r.processing ? '<div class="proc" role="status"><span class="spinner"></span><b>Processando pagamento…</b></div>' : '');

function stepChoose(p, r, e) {
  const v = ctx.db.venues[e.v], o = optionOf(e, r.opt), q = quoteOf(r), max = maxGuests(o);
  const options = e.res.map((x) => {
    const price = x.p ? money(x.p) + `<small>${x.group ? 'sinal' : 'por pessoa'}</small>` : (x.door ? 'Na porta' : 'Grátis');
    return `<label class="opt"><input type="radio" name="u-ropt" value="${x.k}" data-ch="ropt"${r.opt === x.k ? ' checked' : ''}>` +
      `<span><b>${x.n}</b><span>${esc(x.d)}</span>${x.ok ? '<span class="note-ok">A casa confirma em minutos</span>' : ''}</span><span class="price">${price}</span></label>`;
  }).join('');
  return `<div class="view${anim(p)}">${head(e, 'Reservar · passo 1 de 2')}<div class="body pad" data-sk="res-${e.id}-1">` +
    `<div class="res-ev">${cover(e.vibe, '', e.id + 'm')}<span><b>${esc(v.n)}</b><span class="meta">${DAY_SHORT[e.day]} · ${hm(e.s)} às ${hm(e.e)} · ${v.b}</span></span></div>` +
    `<h3 class="h-sec">Como você quer entrar?</h3><div class="opts">${options}</div>` +
    `<h3 class="h-sec">${o.group ? 'Quantas pessoas na mesa' : 'Quantas pessoas'}</h3>` +
    `<div class="stepper"><button type="button" data-a="qty" data-d="-1" aria-label="Menos uma pessoa"${r.qty <= 1 ? ' disabled' : ''}>−</button><b aria-live="polite">${r.qty}</b>` +
    `<button type="button" data-a="qty" data-d="1" aria-label="Mais uma pessoa"${r.qty >= max ? ' disabled' : ''}>+</button><span class="meta">máximo ${max}</span></div>` +
    '<h3 class="h-sec">Que horas você chega?</h3><div class="wrapchips">' +
    arrivalSlots(e, nowMin()).map((s) => `<button type="button" class="chip-btn ${r.slot === s ? 'on' : ''}" data-a="slot" data-v="${s}" aria-pressed="${r.slot === s}">${hm(s)}</button>`).join('') + '</div>' +
    `<h3 class="h-sec">Recado para a casa</h3><label class="field"><input id="u-note" placeholder="Aniversário, cadeira alta, alergia…" maxlength="80" value="${esc(r.note)}" aria-label="Recado para a casa"></label>` +
    `</div><div class="cta-bar"><span><small>${plural(r.qty, 'pessoa', 'pessoas')}${o.group ? ' · sinal' : ''}</small><b>${money(q.sub)}</b></span>` +
    `<button type="button" class="btn lime" data-a="res-next">Continuar ${IC.arrow}</button></div></div>`;
}

function stepPay(p, r, e) {
  const v = ctx.db.venues[e.v], o = optionOf(e, r.opt), q = quoteOf(r), pays = q.total > 0;
  const row = (k, val) => `<div class="row2"><span>${k}</span><span>${val}</span></div>`;
  const coupon = !q.sub ? '' : '<h3 class="h-sec">Cupom</h3>' + (r.coupon
    ? `<div class="cp-on"><span>${inlineIcon(IC.gift, 'width:16px;height:16px;vertical-align:-3px;margin-right:6px;color:var(--violet-lt)')}${r.coupon} aplicado</span><button type="button" class="link" data-a="coupon-rm">Remover</button></div>`
    : `<div class="cprow"><input id="u-coupon" placeholder="Ex.: RADAR10" value="${esc(r.couponIn)}" aria-label="Código do cupom" autocomplete="off"><button type="button" class="btn" data-a="coupon">Aplicar</button></div>`) +
    (r.err ? `<p class="err" role="alert">${esc(r.err)}</p>` : '');
  const method = (val, icon, title, sub) => `<label class="opt pm"><input type="radio" name="u-pm" value="${val}" data-ch="method"${r.method === val ? ' checked' : ''}><span class="pm-ic">${icon}</span><span><b>${title}</b><span>${sub}</span></span></label>`;
  const lines = `<div class="lines"><div><span>${o.group ? 'Sinal (' + o.n.toLowerCase() + ')' : o.n + ' × ' + r.qty}</span><span>${q.sub ? brl(q.sub) : 'Grátis'}</span></div>` +
    (q.disc ? `<div class="disc"><span>Cupom ${r.coupon}</span><span>− ${brl(q.disc)}</span></div>` : '') +
    (q.fee ? `<div><span>Taxa de serviço (${SERVICE_FEE_PCT}%)</span><span>${brl(q.fee)}</span></div>` : '') +
    `<div class="tot"><span>Total</span><span>${q.total ? brl(q.total) : 'Grátis'}</span></div></div>`;
  const policy = (o.ok ? 'Mesa e camarote dependem da confirmação da casa. Se ela recusar, o valor volta inteiro. ' : '') +
    'Cancelamento grátis até 2h antes da chegada.' + (o.door && !q.sub ? ' A entrada é paga na porta.' : '');
  const payLabel = pays ? (r.method === 'pix' ? 'Pagar com Pix' : 'Pagar ' + brl(q.total)) : 'Confirmar reserva';
  return `<div class="view${anim(p)}">${head(e, 'Reservar · passo 2 de 2')}<div class="body pad" data-sk="res-${e.id}-2">` +
    '<div class="summary">' + row('Rolê', esc(e.t)) + row('Onde', esc(v.n)) + row('Tipo', o.n) + row('Pessoas', r.qty) + row('Chegada', DAY_SHORT[e.day] + ', ' + hm(r.slot)) + (r.note ? row('Recado', esc(r.note)) : '') + '</div>' +
    coupon +
    (pays ? '<h3 class="h-sec">Como pagar</h3><div class="opts">' + method('pix', IC.pix, 'Pix', 'Aprovação na hora') + method('card', IC.card, 'Cartão de exemplo •••• 4242', 'Crédito, salvo na conta') + '</div>' : '') +
    `<h3 class="h-sec">Resumo</h3>${lines}<p class="fine">${policy}</p>` +
    `</div><div class="cta-bar"><span><small>total</small><b>${q.total ? brl(q.total) : 'Grátis'}</b></span><button type="button" class="btn lime" data-a="pay">${payLabel}</button></div>${processing(r)}</div>`;
}

function stepPix(p, r, e) {
  const q = quoteOf(r), code = pixPayload(r, q.total);
  return `<div class="view${anim(p)}">${head(e, 'Pagamento')}<div class="body pad" data-sk="res-${e.id}-pix"><h1 class="h1">Pague com Pix</h1>` +
    '<p class="sub">Abra o app do seu banco e escaneie o código. A reserva confirma assim que o pagamento cai.</p>' +
    `<div class="qrbox">${qrSvg(code)}<span class="qr-note">QR de exemplo · ${brl(q.total)}</span></div>` +
    `<div class="pixcode"><code>${esc(code)}</code><button type="button" class="btn sm" data-a="copy-pix">${IC.copy}Copiar</button></div>` +
    `<p class="timer">O código expira em <b data-cd="${r.pixEnd}" data-done="expirado">${hms(r.pixEnd - nowSec())}</b></p>` +
    `<ol class="howto"><li>Abra o app do banco e escolha Pix</li><li>Leia o QR code ou cole o código</li><li>Confira ${brl(q.total)} para RADAR e confirme</li></ol>` +
    `</div><div class="cta-bar single"><button type="button" class="btn lime xl" data-a="pix-ok">Simular pagamento aprovado</button></div>${processing(r)}</div>`;
}

function stepDone(p, r, e) {
  const v = ctx.db.venues[e.v], R = findReservation(r.rid), pending = R && R.status === 'pendente';
  return `<div class="view${anim(p)}"><header class="topbar"><button type="button" class="round" data-a="home" aria-label="Fechar">${IC.back}</button></header>` +
    `<div class="body pad" data-sk="res-${e.id}-ok"><div class="success" role="status">` +
    `<div class="burst ${pending ? 'wait' : ''}">${pending ? IC.clock : IC.check}</div><h1 class="h1">${pending ? 'Pedido enviado!' : 'Reserva confirmada!'}</h1>` +
    `<p>${pending ? esc(v.n) + ' confirma em alguns minutos. A gente te avisa aqui e o QR é liberado na hora.' : 'Mostre o QR na entrada. Ele fica guardado na aba Reservas.'}</p>` +
    `<span class="points">${IC.star}+${POINTS.booking} pontos RADAR</span>` +
    `<div class="stack-btns"><button type="button" class="btn lime xl" data-a="ticket" data-id="${r.rid}">${IC.ticket}Ver reserva</button>` +
    `<button type="button" class="btn ghost xl" data-a="invite" data-id="${r.rid}">${IC.users}Chamar amigos</button>` +
    '<button type="button" class="link" data-a="home">Voltar ao início</button></div></div></div></div>';
}

export function vRes(p, r) {
  const e = findEvent(r.id);
  if (r.step === 1) return stepChoose(p, r, e);
  if (r.step === 2) return stepPay(p, r, e);
  if (r.step === 'pix') return stepPix(p, r, e);
  return stepDone(p, r, e);
}
