/** Home de quem sai: destaque do momento, recomendações, relâmpagos, coleções e a noite de hoje. */
import { ctx, kmOf, nowSec, scoreOf, statusOf } from '../../state.js';
import { COLLECTIONS, VIBES } from '../../data/catalog.js';
import { isHappening, promoActive } from '../../domain/events.js';
import { esc } from '../../core/format.js';
import { hms } from '../../core/time.js';
import { IC } from '../icons.js';
import { anim, cover, crowdChip, destChip, eventCard, eventRow, statusChip, venueAvatar } from '../pieces.js';

function heroCard(e) {
  const v = ctx.db.venues[e.v];
  return `<button type="button" class="hero-card" data-a="ev" data-id="${e.id}">` +
    cover(e.vibe, 'hero-cover', e.id + 'H',
      `<span class="cv-chips">${statusChip(e)}${destChip(e)}</span>` +
      `<span class="hero-txt"><small>Perto de você · ${kmOf(e)} km · ${scoreOf(e)}% com você</small><b>${esc(e.t)}</b><span>${esc(v.n)} · ${v.b}</span></span>` +
      `<span class="hero-go">Ver ${IC.arrow}</span>`) + '</button>';
}

function flashCard(e) {
  const v = ctx.db.venues[e.v], end = e.promo.end * 60;
  return `<button type="button" class="flash" data-a="ev" data-id="${e.id}"><span class="fl-ic">${IC.bolt}</span>` +
    `<span class="fl-mid"><b>${esc(e.promo.txt)}</b><span class="meta">${esc(v.n)} · ${kmOf(e)} km</span></span>` +
    `<span class="fl-cd"><small>acaba em</small><b data-cd="${end}" data-done="acabou">${hms(end - nowSec())}</b></span></button>`;
}

export function vHome(p) {
  const { user: U, events, venues: V } = ctx.db;
  const hv = p.hv;
  const pass = (e) => hv === 'all' || e.vibe === hv;
  const open = (e) => statusOf(e).k !== 'fim';
  const byScore = (a, b) => scoreOf(b) - scoreOf(a);

  const hero = events.filter((e) => isHappening(statusOf(e).k) && pass(e)).sort(byScore)[0];
  const forYou = events.filter((e) => open(e) && pass(e) && e !== hero).sort(byScore).slice(0, 6);
  const tonight = events.filter((e) => e.day === 'sex' && open(e) && pass(e)).sort((a, b) => a.s - b.s);
  const flash = events.filter((e) => promoActive(e, nowSec()) && open(e));
  const follows = [...U.follows];

  const chip = (k, l) => `<button type="button" class="chip-btn ${hv === k ? 'on' : ''}" data-a="hv" data-v="${k}" aria-pressed="${hv === k}">${l}</button>`;

  return `<div class="view${anim(p)}"><div class="body" data-sk="home">` +
    `<header class="home-head"><div><p class="hello">Boa noite${U.name ? ', ' + esc(U.name) : ''}${U.guest ? ' · visitante' : ''}</p><h1 class="h1">Pra onde hoje?</h1></div>` +
    `<button type="button" class="round" data-a="open" data-t="alertas" aria-label="Alertas${U.unread ? ', ' + U.unread + ' novos' : ''}">${IC.bell}${U.unread ? `<span class="badge">${U.unread}</span>` : ''}</button></header>` +
    `<div class="pad0"><button type="button" class="search fake" data-a="tab" data-v="mapa" data-focus="1">${IC.search}<span>Buscar lugar, artista, festa</span></button></div>` +
    `<div class="chips home-chips">${chip('all', 'Tudo')}${[...U.vibes].map((k) => chip(k, VIBES[k].l)).join('')}<button type="button" class="chip-btn add" data-a="open" data-t="interests">${IC.sliders}Interesses</button></div>` +
    (hero ? heroCard(hero) : '') +
    '<section class="sec"><div class="sec-head"><h2>Pra você</h2><button type="button" class="link" data-a="tab" data-v="mapa">Ver no mapa</button></div>' +
    (forYou.length ? `<div class="hscroll">${forYou.map((e) => eventCard(e, scoreOf(e))).join('')}</div>` : '<p class="empty" style="margin:0 16px">Nada com essa vibe por enquanto.</p>') + '</section>' +
    (flash.length ? `<section class="sec pad0"><div class="sec-head"><h2>Relâmpago</h2><span class="meta">acaba logo</span></div>${flash.map(flashCard).join('')}</section>` : '') +
    '<section class="sec pad0"><div class="sec-head"><h2>Coleções</h2></div><div class="coltiles">' +
    Object.entries(COLLECTIONS).map(([k, c]) => `<button type="button" class="col-tile" data-a="open" data-t="col" data-k="${k}">` +
      cover(c.vibe, 'ct-cover', 'col' + k, `<span class="ct-txt"><b>${c.n}</b><small>${events.filter((e) => c.match(e) && open(e)).length} rolês</small></span>`) + '</button>').join('') + '</div></section>' +
    `<section class="sec pad0"><div class="sec-head"><h2>Hoje à noite</h2><span class="meta">${tonight.length} rolês</span></div><div class="list">${tonight.map(eventRow).join('')}</div></section>` +
    (follows.length
      ? '<section class="sec pad0" style="padding-bottom:28px"><div class="sec-head"><h2>Seus lugares agora</h2></div><div class="places">' + follows.map((v) => {
        const next = events.find((e) => e.v === v && open(e));
        const target = next ? `data-a="ev" data-id="${next.id}"` : `data-a="open" data-t="chat" data-v="${v}"`;
        return `<button type="button" class="place" ${target}>${venueAvatar(v)}<b>${esc(V[v].n)}</b>${crowdChip(v)}</button>`;
      }).join('') + '</div></section>'
      : '<div style="height:28px"></div>') +
    '</div></div>';
}
