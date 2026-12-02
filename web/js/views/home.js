/** Home: destaque do momento, recomendações, relâmpagos, coleções e a noite de hoje. */
import { S, kmOf, now, scoreOf, statusOf, venueById, isUser } from '../state.js';
import { COLLECTIONS, VIBES } from '../../../shared/catalog.js';
import { isHappening, promoActive } from '../../../shared/events.js';
import { esc } from '../../../shared/format.js';
import { hms, spParts } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, crowdChip, destChip, eventCard, eventRow, statusChip, venueAvatar } from '../ui/pieces.js';
import { userTabs } from './profile.js';

function greeting() {
  const h = spParts(now()).h;
  const part = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return part + (S.me ? ', ' + esc(S.me.name.split(' ')[0]) : '');
}

function heroCard(e) {
  const v = venueById(e.venueId);
  return `<a class="hero-card" href="#/role/${e.id}">` + cover(e.vibe, 'hero-cover', 'e' + e.id + 'H',
    `<span class="cv-chips">${statusChip(e)}${destChip(e)}</span>` +
    `<span class="hero-txt"><small>Perto de você · ${kmOf(e)}${S.me ? ' · ' + scoreOf(e) + '% com você' : ''}</small><b>${esc(e.title)}</b><span>${esc(v.name)} · ${esc(v.bairro)}</span></span>` +
    `<span class="hero-go">Ver ${IC.arrow}</span>`) + '</a>';
}

function flashCard(e) {
  const v = venueById(e.venueId);
  return `<a class="flash" href="#/role/${e.id}"><span class="fl-ic">${IC.bolt}</span>` +
    `<span class="fl-mid"><b>${esc(e.promo.text)}</b><span class="meta">${esc(v.name)} · ${kmOf(e)}</span></span>` +
    `<span class="fl-cd"><small>acaba em</small><b data-cd="${e.promo.until}" data-done="acabou">${hms((e.promo.until - now()) / 1000)}</b></span></a>`;
}

export function home() {
  const hv = S.ui.hv;
  const vibes = S.me ? S.me.vibes : [];
  const pass = (e) => hv === 'all' || e.vibe === hv;
  const open = (e) => statusOf(e).k !== 'fim';
  const byScore = (a, b) => scoreOf(b) - scoreOf(a) || a.startsAt - b.startsAt;

  const hero = S.events.filter((e) => isHappening(statusOf(e).k) && pass(e)).sort(byScore)[0];
  const forYou = S.events.filter((e) => open(e) && pass(e) && e !== hero).sort(byScore).slice(0, 8);
  const tonight = S.events.filter((e) => ['agora', 'breve', 'hoje'].includes(statusOf(e).k) && pass(e)).sort((a, b) => a.startsAt - b.startsAt);
  const flash = S.events.filter((e) => promoActive(e, now()) && open(e));
  const follows = [...S.follows].map(venueById).filter(Boolean);
  const chip = (k, l) => `<button type="button" class="chip-btn ${hv === k ? 'on' : ''}" data-a="hv" data-v="${k}" aria-pressed="${hv === k}">${l}</button>`;

  const html = '<div class="view"><div class="body" data-sk="home">' +
    `<header class="home-head"><div><p class="hello">${greeting()}</p><h1 class="h1">Pra onde hoje?</h1></div>` +
    (S.me ? `<a class="round" href="#/alertas" aria-label="Alertas${S.unread ? ', ' + S.unread + ' novos' : ''}">${IC.bell}${S.unread ? `<span class="badge">${S.unread}</span>` : ''}</a>` : `<a class="btn sm lime" href="#/entrar">Entrar</a>`) + '</header>' +
    `<div class="pad0"><a class="search fake" href="#/explorar" data-focus-search="1">${IC.search}<span>Buscar lugar, artista, festa</span></a></div>` +
    `<div class="chips home-chips">${chip('all', 'Tudo')}${(vibes.length ? vibes : Object.keys(VIBES)).map((k) => chip(k, VIBES[k].l)).join('')}` +
    (isUser() ? `<a class="chip-btn add" href="#/interesses">${IC.sliders}Interesses</a>` : '') + '</div>' +
    (!S.me ? '<div class="guest-banner"><b>Reserve sem fila e receba avisos na hora certa</b><span class="meta">Crie uma conta grátis para reservar, conversar com as casas e juntar pontos.</span><a class="btn lime" href="#/cadastro">Criar conta</a></div>' : '') +
    (hero ? heroCard(hero) : '') +
    `<section class="sec"><div class="sec-head"><h2>${S.me ? 'Pra você' : 'Em alta'}</h2><a class="link" href="#/explorar">Ver no mapa</a></div>` +
    (forYou.length ? `<div class="hscroll">${forYou.map((e) => eventCard(e, S.me ? scoreOf(e) : 0)).join('')}</div>` : '<p class="empty" style="margin:0 16px">Nada com essa vibe por enquanto.</p>') + '</section>' +
    (flash.length ? `<section class="sec pad0"><div class="sec-head"><h2>Relâmpago</h2><span class="meta">acaba logo</span></div>${flash.map(flashCard).join('')}</section>` : '') +
    '<section class="sec pad0"><div class="sec-head"><h2>Coleções</h2></div><div class="coltiles">' +
    Object.entries(COLLECTIONS).map(([k, c]) => `<a class="col-tile" href="#/colecao/${k}">` +
      cover(c.vibe, 'ct-cover', 'col' + k, `<span class="ct-txt"><b>${c.n}</b><small>${S.events.filter((e) => c.match(e) && open(e)).length} rolês</small></span>`) + '</a>').join('') + '</div></section>' +
    `<section class="sec pad0"><div class="sec-head"><h2>Hoje à noite</h2><span class="meta">${tonight.length} rolês</span></div>` +
    (tonight.length ? `<div class="list">${tonight.map(eventRow).join('')}</div>` : '<p class="empty">A noite de hoje já acabou por aqui. Veja os próximos dias no mapa.</p>') + '</section>' +
    (follows.length ? '<section class="sec pad0" style="padding-bottom:28px"><div class="sec-head"><h2>Seus lugares agora</h2></div><div class="places">' + follows.map((v) => {
      const next = S.events.find((e) => e.venueId === v.id && open(e));
      return `<a class="place" href="${next ? '#/role/' + next.id : '#/conversa/' + v.id}">${venueAvatar(v)}<b>${esc(v.name)}</b>${crowdChip(v)}</a>`;
    }).join('') + '</div></section>' : '<div style="height:28px"></div>') +
    '</div></div>';
  return { html, tabs: userTabs('') };
}
