/** Página do rolê e página de coleção. */
import { ctx, kmOf, nowSec, optionOf, statusOf } from '../../state.js';
import { COLLECTIONS, DAY_SHORT, FEATS, QUICK_QUESTIONS, VIBES } from '../../data/catalog.js';
import { isActiveReservation } from '../../domain/booking.js';
import { promoActive } from '../../domain/events.js';
import { LOYALTY_GOAL } from '../../domain/rules.js';
import { esc, money, plural } from '../../core/format.js';
import { hm, hms } from '../../core/time.js';
import { IC, inlineIcon } from '../icons.js';
import { anim, cover, crowdChip, destChip, eventRow, face, friendsOf, statusChip, stars, venueAvatar } from '../pieces.js';

const rating = (r) => r.toFixed(1).replace('.', ',');

function reviewBlock(r) {
  return `<div class="rev"><div class="rev-top">${face(r.n)}<b>${esc(r.n)}</b>${stars(r.s)}<span class="meta">${r.w}</span></div><p>${esc(r.t)}</p>` +
    (r.rp ? `<div class="rev-reply"><b>Resposta da casa</b>${esc(r.rp)}</div>` : '') + '</div>';
}

export function loyaltyDots(n) {
  return '<span class="dots5">' + Array.from({ length: LOYALTY_GOAL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + '</span>';
}

export function vEvent(p, t) {
  const { user: U, venues, reviews, reservations } = ctx.db;
  const e = ctx.db.events.find((x) => x.id === t.id);
  const v = venues[e.v];
  const going = U.going.has(e.id), fol = U.follows.has(e.v);
  const myR = reservations.find((R) => R.cust === 'me' && R.ev === e.id && isActiveReservation(R));
  const fr = friendsOf(e);
  const revs = reviews[e.v] || reviews._;
  const coupon = U.coupons.find((c) => c.v === e.v);
  const from = e.res.length ? Math.min(...e.res.map((o) => o.p)) : null;
  const loyalty = U.loyalty[e.v];

  const hero = cover(e.vibe, 'ev-hero', e.id + 'X',
    `<span class="hero-top"><button type="button" class="round glass" data-a="back" aria-label="Voltar">${IC.back}</button>` +
    `<span class="ht-r"><button type="button" class="round glass" data-a="share" data-id="${e.id}" aria-label="Compartilhar">${IC.share}</button>` +
    `<button type="button" class="round glass ${fol ? 'on' : ''}" data-a="follow" data-v="${e.v}" aria-pressed="${fol}" aria-label="Seguir ${esc(v.n)}">${IC.heart}</button></span></span>` +
    `<span class="cv-chips">${statusChip(e)}${destChip(e)}<span class="chip glass">${VIBES[e.vibe].l}</span></span>`);

  const facts = '<div class="facts">' +
    `<div><span>Quando</span><b>${DAY_SHORT[e.day]} ${hm(e.s)}–${hm(e.e)}</b></div>` +
    `<div><span>Entrada</span><b>${money(e.p)}</b></div>` +
    `<div><span>Distância</span><b>${kmOf(e)} km</b></div></div>`;

  const mine = myR
    ? `<button type="button" class="mine" data-a="ticket" data-id="${myR.id}">${IC.ticket}<span><b>Você tem reserva aqui</b>` +
      `<span class="meta">${optionOf(e, myR.opt).n} · ${plural(myR.qty, 'pessoa', 'pessoas')} · ${myR.status === 'pendente' ? 'aguardando a casa' : 'confirmada'}</span></span>${IC.chev}</button>`
    : '';

  const promo = promoActive(e, nowSec())
    ? `<div class="flashbox"><span>${inlineIcon(IC.bolt, 'width:16px;height:16px;vertical-align:-3px;color:var(--lime)')} ${esc(e.promo.txt)}</span>` +
      `<span>acaba em <b data-cd="${e.promo.end * 60}" data-done="acabou">${hms(e.promo.end * 60 - nowSec())}</b></span></div>`
    : '';

  const ask = `<div class="boxcard"><div class="ask-head">${venueAvatar(e.v, 'sm')}<span style="min-width:0"><b>Fale com a casa</b>` +
    `<span class="meta"><i class="online"></i>Costuma responder em ${v.reply}</span></span>` +
    `<button type="button" class="btn sm" data-a="open" data-t="chat" data-v="${e.v}">Abrir</button></div>` +
    '<div class="askchips">' + QUICK_QUESTIONS.slice(0, 3).map((q) => `<button type="button" class="chip-btn" data-a="ask" data-v="${e.v}" data-q="${esc(q)}">${esc(q)}</button>`).join('') + '</div></div>';

  const cta = e.res.length
    ? `<span><small>${from === 0 ? 'reserva' : 'a partir de'}</small><b>${from === 0 ? 'Grátis' : money(from)}</b></span>` +
      `<button type="button" class="btn sq ${going ? 'on' : ''}" data-a="going" data-id="${e.id}" aria-pressed="${going}">${going ? IC.check : ''}Vou</button>` +
      `<button type="button" class="btn lime" data-a="reserve" data-id="${e.id}">${myR ? 'Reservar de novo' : 'Reservar'}</button>`
    : `<span><small>entrada</small><b>${money(e.p)}</b></span>` +
      `<button type="button" class="btn sq ${going ? 'on' : ''}" data-a="going" data-id="${e.id}" aria-pressed="${going}">${going ? IC.check : ''}Vou</button>` +
      `<button type="button" class="btn lime" data-a="route">${IC.route}Como chegar</button>`;

  return `<div class="view${anim(p)}"><div class="body" data-sk="ev-${e.id}">${hero}<div class="pad ev-main">` +
    `<h1 class="ev-title">${esc(e.t)}</h1>` +
    `<div class="venue-line">${venueAvatar(e.v)}<span style="min-width:0"><b>${esc(v.n)}</b><span class="meta">${v.b} · ${stars(v.r)} ${rating(v.r)} (${v.rc})</span></span>${crowdChip(e.v)}</div>` +
    facts + mine +
    `<div class="friends"><span class="faces">${fr.map((n) => face(n)).join('')}</span><span><b>${fr[0]}, ${fr[1]}</b> e mais ${e.g + (going ? 1 : 0) - 2} vão</span></div>` +
    promo + `<p class="desc">${esc(e.d)}</p>` +
    '<div class="tags">' + e.tags.map((x) => `<span class="chip plain">${esc(x)}</span>`).join('') + v.feats.map((f) => `<span class="chip plain">${FEATS[f]}</span>`).join('') + '</div>' +
    ask +
    (coupon ? `<div class="coupon"><span><small>Cupom pra você</small><b>${coupon.code}</b><span>${esc(coupon.d)}</span></span><button type="button" class="btn sm lime" data-a="use-coupon" data-v="${e.v}" data-code="${coupon.code}">Usar</button></div>` : '') +
    (loyalty ? `<div class="loyal"><span><b>Cartão fidelidade</b><span class="meta">${loyalty} de ${LOYALTY_GOAL} entradas · na ${LOYALTY_GOAL}ª, um drink por conta da casa</span></span>${loyaltyDots(loyalty)}</div>` : '') +
    `<h2 class="h-sec">Avaliações</h2><div class="revsum"><b>${rating(v.r)}</b>${stars(v.r)}<span class="meta">${v.rc} avaliações</span></div>` +
    revs.slice(0, 2).map(reviewBlock).join('') +
    `<div class="metro">${IC.train}${esc(v.metro)}</div></div></div>` +
    `<div class="cta-bar">${cta}</div></div>`;
}

export function vCol(p, t) {
  const c = COLLECTIONS[t.k];
  const list = ctx.db.events.filter((e) => c.match(e) && statusOf(e).k !== 'fim');
  return `<div class="view${anim(p)}"><div class="body" data-sk="col-${t.k}">` +
    cover(c.vibe, 'ev-hero', 'colh' + t.k,
      `<span class="hero-top"><button type="button" class="round glass" data-a="back" aria-label="Voltar">${IC.back}</button></span>` +
      `<span class="hero-txt"><small>Coleção</small><b>${c.n}</b><span>${list.length} rolês até domingo</span></span>`) +
    `<div class="pad" style="padding-top:16px"><div class="list">${list.map(eventRow).join('')}</div></div></div></div>`;
}
