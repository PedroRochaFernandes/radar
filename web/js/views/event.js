/** Página do rolê e página de coleção. */
import { S, canBook, eventById, isOwner, isUser, kmOf, now, statusOf, venueOf } from '../state.js';
import { COLLECTIONS, FEATS, QUICK_QUESTIONS, VIBES } from '../../../shared/catalog.js';
import { isActiveReservation } from '../../../shared/booking.js';
import { promoActive } from '../../../shared/events.js';
import { LOW_SPOTS, LOYALTY_GOAL } from '../../../shared/rules.js';
import { esc, money, plural } from '../../../shared/format.js';
import { hm, hms, nightLabel } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, crowdChip, destChip, emptyState, eventRow, face, ratingLabel, statusChip, stars, venueAvatar } from '../ui/pieces.js';
import { userTabs } from './profile.js';

export const directionsUrl = (v) => `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`;

export function reviewBlock(r) {
  return `<div class="rev"><div class="rev-top">${face(r.author)}<b>${esc(r.author)}</b>${stars(r.stars)}</div>${r.body ? `<p>${esc(r.body)}</p>` : ''}` +
    (r.reply ? `<div class="rev-reply"><b>Resposta da casa</b>${esc(r.reply)}</div>` : '') + '</div>';
}

export function loyaltyDots(n) {
  return '<span class="dots5">' + Array.from({ length: LOYALTY_GOAL }, (_, i) => `<i class="${i < n % LOYALTY_GOAL || (n && n % LOYALTY_GOAL === 0) ? 'on' : ''}"></i>`).join('') + '</span>';
}

/** Formas de entrar com preço e lotação, para decidir antes de abrir a reserva. */
function offersBlock(e) {
  if (!e.offers.length || !canBook(e) || isOwner()) return '';
  return '<div class="offers-mini">' + e.offers.map((o) => {
    const sold = o.spotsLeft === 0, low = !sold && o.spotsLeft != null && o.spotsLeft <= LOW_SPOTS;
    const price = o.priceCents ? money(o.priceCents) + (o.group ? ' de sinal' : '') : (o.door ? 'paga na porta' : 'grátis');
    return `<button type="button" class="om${sold ? ' sold' : ''}" data-a="reserve" data-id="${e.id}" data-offer="${o.kind}"${sold ? ' disabled' : ''}>` +
      `<b>${esc(o.name)}</b><span>${sold ? 'Esgotado' : price}</span>${low ? `<em>${o.spotsLeft === 1 ? 'última vaga' : `restam ${o.spotsLeft}`}</em>` : ''}</button>`;
  }).join('') + '</div>';
}

export function eventPage(params) {
  const e = eventById(params.id);
  if (!e) {
    return { html: `<div class="view"><header class="topbar"><button type="button" class="round" data-a="back" data-to="#/" aria-label="Voltar">${IC.back}</button></header><div class="body pad">` +
      emptyState(IC.info, 'Esse rolê não está mais no radar', 'Ele pode ter acabado ou sido cancelado pela casa.', '<a class="btn lime" href="#/explorar">Ver o que está rolando</a>') + '</div></div>' };
  }
  const v = venueOf(e);
  const going = S.going.has(e.id), fol = S.follows.has(v.id);
  const myR = S.reservations.find((R) => R.eventId === e.id && isActiveReservation(R));
  const coupon = S.coupons.find((c) => c.venueId === v.id);
  const open = e.offers.filter((o) => o.spotsLeft !== 0);
  const paid = open.filter((o) => o.priceCents > 0).map((o) => o.priceCents);
  const allSold = e.offers.length > 0 && !open.length;
  const visits = S.loyalty[v.id] || 0;
  const goingTotal = e.goingCount;

  const hero = cover(e.vibe, 'ev-hero', 'e' + e.id + 'X',
    `<span class="hero-top"><button type="button" class="round glass" data-a="back" data-to="#/explorar" aria-label="Voltar">${IC.back}</button>` +
    `<span class="ht-r"><button type="button" class="round glass" data-a="share" data-id="${e.id}" aria-label="Compartilhar">${IC.share}</button>` +
    (isUser() ? `<button type="button" class="round glass ${fol ? 'on' : ''}" data-a="follow" data-v="${v.id}" aria-pressed="${fol}" aria-label="${fol ? 'Deixar de seguir' : 'Seguir'} ${esc(v.name)}">${IC.heart}</button>` : '') + '</span></span>' +
    `<span class="cv-chips">${statusChip(e)}${destChip(e)}<span class="chip glass">${VIBES[e.vibe].l}</span></span>`);

  const facts = '<div class="facts">' +
    `<div><span>Quando</span><b>${nightLabel(e.startsAt, now())} ${hm(e.startsAt)}–${hm(e.endsAt)}</b></div>` +
    `<div><span>Entrada</span><b>${money(e.priceCents)}</b></div>` +
    `<div><span>Distância</span><b>${kmOf(e)}</b></div></div>`;

  const mine = myR
    ? `<a class="mine" href="#/reserva/${myR.code}">${IC.ticket}<span><b>Você tem reserva aqui</b><span class="meta">${esc(e.offers.find((o) => o.kind === myR.offer)?.name || '')} · ${plural(myR.guests, 'pessoa', 'pessoas')} · ${myR.status === 'confirmada' ? 'confirmada' : myR.status === 'pendente' ? 'aguardando a casa' : 'aguardando pagamento'}</span></span>${IC.chev}</a>`
    : '';

  const promo = promoActive(e, now())
    ? `<div class="flashbox"><span>${esc(e.promo.text)}</span><span>acaba em <b data-cd="${e.promo.until}" data-done="acabou">${hms((e.promo.until - now()) / 1000)}</b></span></div>`
    : '';

  const ask = v.onRadar && !isOwner()
    ? `<div class="boxcard"><div class="ask-head">${venueAvatar(v, 'sm')}<span style="min-width:0"><b>Fale com a casa</b><span class="meta"><i class="online"></i>Costuma responder em ${esc(v.replyTime)}</span></span>` +
      `<a class="btn sm" href="#/conversa/${v.id}">Abrir</a></div><div class="askchips">` +
      QUICK_QUESTIONS.slice(0, 3).map((q) => `<button type="button" class="chip-btn" data-a="ask" data-v="${v.id}" data-q="${esc(q)}">${esc(q)}</button>`).join('') + '</div></div>'
    : '';

  let cta;
  const goingBtn = isUser() ? `<button type="button" class="btn sq ${going ? 'on' : ''}" data-a="going" data-id="${e.id}" aria-pressed="${going}">${going ? IC.check : ''}Vou</button>` : '';
  if (canBook(e) && !isOwner()) {
    const freeOnly = open.length && !paid.length;
    const label = allSold ? ['reservas', 'Esgotado'] : freeOnly ? [open.some((o) => o.kind === 'lista') ? 'nome na lista' : 'reserva', 'Grátis'] : ['a partir de', money(Math.min(...paid))];
    cta = `<span><small>${label[0]}</small><b>${label[1]}</b></span>${goingBtn}` +
      (myR ? `<a class="btn lime" href="#/reserva/${myR.code}">${IC.ticket}Ver reserva</a>`
        : allSold ? `<a class="btn ghost" href="${directionsUrl(v)}" target="_blank" rel="noopener">${IC.route}Ir mesmo assim</a>`
        : `<button type="button" class="btn lime" data-a="reserve" data-id="${e.id}">${freeOnly ? 'Pôr meu nome' : 'Reservar'}</button>`);
  } else {
    cta = `<span><small>entrada</small><b>${money(e.priceCents)}</b></span>${goingBtn}<a class="btn lime" href="${directionsUrl(v)}" target="_blank" rel="noopener">${IC.route}Como chegar</a>`;
  }

  const html = `<div class="view in"><div class="body" data-sk="ev-${e.id}">${hero}<div class="pad ev-main">` +
    `<h1 class="ev-title">${esc(e.title)}</h1>` +
    `<div class="venue-line">${venueAvatar(v)}<span style="min-width:0"><b>${esc(v.name)}</b><span class="meta">${esc(v.bairro)} · ${ratingLabel(v)}</span></span>${crowdChip(v)}</div>` +
    facts + mine + offersBlock(e) +
    `<p class="meta" style="margin-bottom:14px">${goingTotal ? `${IC.users.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px;margin-right:4px"')}${plural(goingTotal, 'pessoa marcou', 'pessoas marcaram')} "Vou"` : 'Seja a primeira pessoa a marcar "Vou".'}</p>` +
    promo + (e.about ? `<p class="desc">${esc(e.about)}</p>` : '') +
    '<div class="tags">' + e.tags.map((x) => `<span class="chip plain">${esc(x)}</span>`).join('') + v.feats.map((f) => `<span class="chip plain">${FEATS[f]}</span>`).join('') + '</div>' +
    ask +
    (coupon && isUser() ? `<div class="coupon"><span><small>Cupom pra você</small><b>${esc(coupon.code)}</b><span>${esc(coupon.about)}</span></span>${canBook(e) && !myR ? `<button type="button" class="btn sm lime" data-a="reserve" data-id="${e.id}" data-coupon="${esc(coupon.code)}">Usar</button>` : ''}</div>` : '') +
    (visits && isUser() ? `<div class="loyal"><span><b>Cartão fidelidade</b><span class="meta">${visits % LOYALTY_GOAL || LOYALTY_GOAL} de ${LOYALTY_GOAL} entradas · na ${LOYALTY_GOAL}ª, um drink por conta da casa</span></span>${loyaltyDots(visits)}</div>` : '') +
    `<h2 class="h-sec">Avaliações</h2><div class="revsum">${v.rating ? `<b>${v.rating.toFixed(1).replace('.', ',')}</b>${stars(v.rating)}<span class="meta">${plural(v.reviewCount, 'avaliação', 'avaliações')}</span>` : '<span class="meta">Ainda sem avaliações. Elas aparecem depois que as pessoas vão.</span>'}</div>` +
    '<div id="reviews"><p class="meta">Carregando…</p></div>' +
    (v.transit ? `<div class="metro">${IC.train}${esc(v.transit)}</div>` : '') +
    `<div class="metro">${IC.route}<a class="link" href="${directionsUrl(v)}" target="_blank" rel="noopener">Abrir rota no mapa</a></div>` +
    '</div></div>' + `<div class="cta-bar">${cta}</div></div>`;

  return {
    html, title: e.title,
    mount: (root, app) => { app.recordView(e.id); app.loadReviews(v.id, root.querySelector('#reviews')); }
  };
}

export function collection(params) {
  const c = COLLECTIONS[params.k];
  if (!c) return { html: '<div class="view"><div class="body pad"><p class="empty">Coleção não encontrada.</p></div></div>', tabs: userTabs('') };
  const list = S.events.filter((e) => c.match(e) && statusOf(e).k !== 'fim').sort((a, b) => a.startsAt - b.startsAt);
  return {
    html: `<div class="view in"><div class="body" data-sk="col-${params.k}">` +
      cover(c.vibe, 'ev-hero', 'colh' + params.k,
        `<span class="hero-top"><button type="button" class="round glass" data-a="back" data-to="#/" aria-label="Voltar">${IC.back}</button></span>` +
        `<span class="hero-txt"><small>Coleção</small><b>${c.n}</b><span>${plural(list.length, 'rolê', 'rolês')} nos próximos dias</span></span>`) +
      `<div class="pad" style="padding-top:16px">${list.length ? `<div class="list">${list.map(eventRow).join('')}</div>` : '<p class="empty">Nada nessa coleção agora.</p>'}</div></div></div>`
  };
}
