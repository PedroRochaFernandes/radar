/** Explorar: mapa real com pinos, lista por noite e painel de filtros. */
import { S, filteredEvents, kmOf, now, statusOf, venueOf } from '../state.js';
import { FILTER_FEATS, VIBES } from '../../../shared/catalog.js';
import { activeFilterCount, distanceKm, isHappening } from '../../../shared/events.js';
import { esc, money, sameSet } from '../../../shared/format.js';
import { nightIndex, nightLong } from '../../../shared/time.js';
import { IC } from '../ui/icons.js';
import { cover, eventRow, statusChip } from '../ui/pieces.js';
import { mountExploreMap, spread } from '../map.js';
import { userTabs } from './profile.js';

const TIME_LABEL = { agora: 'agora', hoje: 'hoje', semana: 'nos próximos dias' };

export function pinsFor(list) {
  const seen = {};
  return list.map((e) => {
    const v = venueOf(e);
    const i = (seen[v.id] = (seen[v.id] || 0) + 1) - 1;
    const [lat, lng] = spread(v.lat, v.lng, i);
    const k = statusOf(e).k;
    return { id: e.id, lat, lng, cls: isHappening(k) ? 'agora' : k === 'hoje' ? 'hoje' : 'depois', live: k === 'agora', dest: e.featured, label: `${e.title}, ${v.name}, ${statusOf(e).l}` };
  });
}

const byDistance = (a, b) => distanceKm(S.origin, venueOf(a)) - distanceKm(S.origin, venueOf(b));

export function carousel(list) {
  const sorted = list.slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || byDistance(a, b));
  const when = TIME_LABEL[S.ui.F.time];
  const head = `<div class="car-head"><strong>${sorted.length}${sorted.length === 1 ? ' rolê ' : ' rolês '}${when}</strong><span>${S.located ? 'perto de você' : 'a partir da ' + esc(S.origin.label)}</span></div>`;
  if (!sorted.length) return head + `<p class="empty">Nada com esses filtros ${when}. Tente "Próximos dias" ou limpe os filtros.</p>`;
  return head + '<div class="car-row">' + sorted.map((e) => {
    const v = venueOf(e);
    return `<a class="ccard ${S.ui.sel === e.id ? 'sel' : ''}" id="card-${e.id}" href="#/role/${e.id}">` + cover(e.vibe, 'cc-cover', 'e' + e.id + 'c') +
      `<span class="cc-mid">${statusChip(e)}<b>${esc(e.title)}</b><span class="meta">${esc(v.name)}</span>` +
      `<span class="meta2">${kmOf(e)} · ${money(e.priceCents)}${e.featured ? ' · <em>Destaque</em>' : ''}</span></span></a>`;
  }).join('') + '</div>';
}

export function listByNight(list) {
  if (!list.length) return '<div class="daysec"><p class="empty">Nada com esses filtros. Tente outro horário ou limpe os filtros.</p></div>';
  const groups = new Map();
  for (const e of list.slice().sort((a, b) => a.startsAt - b.startsAt)) {
    const k = nightIndex(e.startsAt);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  return '<div class="daysec">' + [...groups.values()].map((items) => `<h2 class="h-sec">${nightLong(items[0].startsAt, now())}</h2><div class="list">${items.map(eventRow).join('')}</div>`).join('') + '</div>';
}

export function explore() {
  const F = S.ui.F, list = filteredEvents(F), nf = activeFilterCount(F), isList = S.ui.view === 'list';
  const myVibes = S.me ? new Set(S.me.vibes) : new Set();
  const mine = myVibes.size > 0 && sameSet(F.vibes, myVibes);
  const qc = (k, l, on) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-a="qv" data-v="${k}" aria-pressed="${on}">${l}</button>`;
  const top = `<div class="map-top ${isList ? '' : 'float'}"><div class="srow">` +
    `<label class="search">${IC.search}<input id="q" type="search" placeholder="Buscar lugar, artista, festa" value="${esc(F.q)}" autocomplete="off" aria-label="Buscar"></label>` +
    `<button type="button" class="round" data-a="filter" aria-label="Filtros${nf ? ', ' + nf + ' ativos' : ''}">${IC.sliders}${nf ? `<span class="badge">${nf}</span>` : ''}</button>` +
    `<button type="button" class="round${S.located ? ' on' : ''}" data-a="locate" aria-label="Usar minha localização">${IC.locate}</button>` +
    `<button type="button" class="round" data-a="mapview" aria-label="${isList ? 'Ver mapa' : 'Ver lista'}">${isList ? IC.map : IC.list}</button></div>` +
    '<div class="seg">' + [['agora', 'Agora'], ['hoje', 'Hoje'], ['semana', 'Próximos dias']].map(([k, l]) => `<button type="button" data-a="time" data-v="${k}" aria-pressed="${F.time === k}">${l}</button>`).join('') + '</div>' +
    '<div class="chips">' + qc('all', 'Tudo', !F.vibes.size) + (myVibes.size ? qc('mine', 'Suas vibes', mine) : '') +
    Object.keys(VIBES).map((k) => qc(k, VIBES[k].l, !mine && F.vibes.has(k))).join('') + '</div></div>';
  const html = '<div class="view mapview">' + (isList
    ? top + `<div class="body" data-sk="maplist" id="explore-list">${listByNight(list)}</div>`
    : `<div class="mapwrap" id="map"></div>${top}<div class="carousel" id="carousel">${carousel(list)}</div>`) + '</div>';
  return {
    html,
    tabs: userTabs('explorar'),
    mount: (root, app) => {
      if (isList) return;
      mountExploreMap(root.querySelector('#map'), {
        pins: pinsFor(list), origin: S.origin, selected: S.ui.sel, view: S.ui.mapView,
        onSelect: (id) => app.selectPin(id), onMove: (v) => { S.ui.mapView = v; }
      });
    }
  };
}

export function filterSheet() {
  const F = S.ui.F, n = filteredEvents(F).length;
  const myVibes = S.me ? new Set(S.me.vibes) : new Set();
  const seg = (action, cur, opts) => '<div class="seg">' + opts.map(([k, l]) => `<button type="button" data-a="${action}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('') + '</div>';
  const chip = (action, k, label, on, extra = '') => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-a="${action}" data-v="${k}" aria-pressed="${on}">${extra}${label}</button>`;
  return '<div class="grab"></div><div class="sh-head"><h2>Filtros</h2><button type="button" class="link" data-a="f-clear">Limpar tudo</button></div>' +
    '<h3 class="h-sec">Vibes</h3><div class="wrapchips">' +
    Object.entries(VIBES).map(([k, v]) => chip('f-vibe', k, v.l, F.vibes.has(k), myVibes.has(k) ? '<i class="heart-dot" title="Seu interesse"></i>' : '')).join('') + '</div>' +
    '<h3 class="h-sec">Entrada</h3>' + seg('f-price', F.price, [['any', 'Qualquer'], ['free', 'Grátis'], ['30', 'Até R$ 30'], ['60', 'Até R$ 60']]) +
    `<h3 class="h-sec">Distância de ${S.located ? 'você' : esc(S.origin.label)}</h3>` + seg('f-dist', F.dist, [['any', 'Qualquer'], ['1', '1 km'], ['3', '3 km'], ['5', '5 km']]) +
    '<h3 class="h-sec">Comodidades</h3><div class="wrapchips">' + Object.entries(FILTER_FEATS).map(([k, l]) => chip('f-feat', k, l, F.feats.has(k))).join('') + '</div>' +
    `<div class="sh-foot"><button type="button" class="btn lime xl" data-a="close-sheet">${n ? 'Mostrar ' + n + (n === 1 ? ' rolê' : ' rolês') : 'Nenhum rolê com esses filtros'}</button></div>`;
}
