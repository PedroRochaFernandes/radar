/** Explorar: mapa ilustrativo com pinos, lista por dia e o painel de filtros. */
import { ctx, filteredEvents, kmOf, statusOf } from '../../state.js';
import { DAY_LONG, FEATS, VIBES } from '../../data/catalog.js';
import { activeFilterCount, distanceKm, isHappening } from '../../domain/events.js';
import { esc, money, sameSet } from '../../core/format.js';
import { IC } from '../icons.js';
import { anim, cover, eventRow, statusChip } from '../pieces.js';

const TIME_LABEL = { agora: 'agora', hoje: 'hoje', fds: 'até domingo' };

function pin(p, e) {
  const k = statusOf(e).k;
  const cls = isHappening(k) ? 'agora' : k === 'fds' ? 'fds' : 'hoje';
  const sel = p.sel === e.id;
  const scale = sel ? 1.45 : e.dest ? 1.25 : 1;
  const label = esc(`${e.t}, ${ctx.db.venues[e.v].n}, ${statusOf(e).l}`);
  return `<g class="pin ${cls}${e.dest ? ' dest' : ''}${sel ? ' sel' : ''}" data-a="pin" data-id="${e.id}" role="button" tabindex="0" aria-label="${label}" transform="translate(${e.x} ${e.y}) scale(${scale})">` +
    (k === 'agora' ? '<circle class="pulse" cx="0" cy="-17" r="8"/>' : '') +
    '<circle class="hit" cx="0" cy="-15" r="15"/><path class="head" d="M0 0C-3-5-9-10-9-17a9 9 0 1 1 18 0c0 7-6 12-9 17z"/><circle class="eye" cx="0" cy="-17" r="3.4"/>' +
    (e.dest ? '<path d="M8 -29l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="#fff"/>' : '') + '</g>';
}

export function mapSvg(p, list) {
  const rank = (e) => (e.dest ? 1 : 0) + (p.sel === e.id ? 2 : 0);
  const sorted = list.slice().sort((a, b) => rank(a) - rank(b));
  return `<svg viewBox="0 -120 400 760" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa ilustrativo de São Paulo com ${list.length} rolês">` +
    '<defs><pattern id="u-grid" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path class="m-street" d="M22 0H0V22" fill="none" stroke-width="1"/></pattern></defs>' +
    '<rect class="m-bg" x="-40" y="-140" width="480" height="800"/><rect class="m-grid" x="-40" y="-140" width="480" height="800"/>' +
    '<ellipse class="m-park" cx="262" cy="456" rx="44" ry="30"/>' +
    '<path class="m-river" d="M-10 70 C 80 48 170 86 250 62 S 380 46 420 66"/><path class="m-river" d="M40 -40 C 52 160 40 260 66 360 S 92 520 130 660"/>' +
    '<path class="m-road" d="M182 342 L338 252"/><path class="m-road" d="M196 334 L120 470"/><path class="m-road" d="M232 312 L300 196"/><path class="m-road" d="M300 196 L186 120"/><path class="m-road" d="M182 342 L104 300 L60 250"/>' +
    '<text class="m-hood" x="104" y="248" text-anchor="middle">VILA MADALENA</text><text class="m-hood" x="150" y="440" text-anchor="middle">PINHEIROS</text>' +
    '<text class="m-hood" x="196" y="152" text-anchor="middle">BARRA FUNDA</text><text class="m-hood" x="342" y="214" text-anchor="middle">CENTRO</text>' +
    '<text class="m-hood" x="276" y="294">BAIXO AUGUSTA</text><text class="m-hood" x="262" y="459" text-anchor="middle">IBIRAPUERA</text>' +
    '<text class="m-av" x="300" y="52" text-anchor="middle">rio Tietê</text><text class="m-av" transform="translate(262 312) rotate(-30)" text-anchor="middle">Av. Paulista</text>' +
    '<g transform="translate(170 322)"><circle class="m-ring" r="70"/><circle class="m-ring" r="140"/><circle class="m-ring" r="210"/>' +
    '<g class="sweep"><path class="m-sweep" d="M0 0 L0 -210 A210 210 0 0 1 148 -149 Z"/></g><circle class="m-me-halo" r="16"/><circle class="m-me" r="6"/></g>' +
    sorted.map((e) => pin(p, e)).join('') + '</svg>';
}

export function carousel(p, list) {
  const sorted = list.slice().sort((a, b) => (b.dest ? 1 : 0) - (a.dest ? 1 : 0) || distanceKm(a) - distanceKm(b));
  const when = TIME_LABEL[p.F.time];
  const head = `<div class="car-head"><strong>${sorted.length}${sorted.length === 1 ? ' rolê ' : ' rolês '}${when}</strong><span>toque num pino</span></div>`;
  if (!sorted.length) return head + `<p class="empty">Nada com esses filtros ${when}. Tente "Fim de semana" ou limpe os filtros.</p>`;
  return head + '<div class="car-row">' + sorted.map((e) =>
    `<button type="button" class="ccard ${p.sel === e.id ? 'sel' : ''}" id="u-card-${e.id}" data-a="ev" data-id="${e.id}">` +
    cover(e.vibe, 'cc-cover', e.id + 'c') +
    `<span class="cc-mid">${statusChip(e)}<b>${esc(e.t)}</b><span class="meta">${esc(ctx.db.venues[e.v].n)}</span>` +
    `<span class="meta2">${kmOf(e)} km · ${money(e.p)}${e.dest ? ' · <em>Destaque</em>' : ''}</span></span></button>`).join('') + '</div>';
}

export function mapList(list) {
  if (!list.length) return '<div class="daysec"><p class="empty">Nada com esses filtros. Tente outro horário ou limpe os filtros.</p></div>';
  return '<div class="daysec">' + ['sex', 'sab', 'dom'].map((d) => {
    const items = list.filter((e) => e.day === d).sort((a, b) => a.s - b.s);
    return items.length ? `<h2 class="h-sec">${DAY_LONG[d]}</h2><div class="list">${items.map(eventRow).join('')}</div>` : '';
  }).join('') + '</div>';
}

/** Partes do Explorar que mudam ao digitar na busca, sem redesenhar a tela inteira. */
export function exploreParts(p) {
  const list = filteredEvents(p.F);
  return { map: mapSvg(p, list), carousel: carousel(p, list), list: mapList(list) };
}

export function vMapa(p) {
  const U = ctx.db.user, F = p.F, list = filteredEvents(F), nf = activeFilterCount(F), isList = p.view === 'list';
  const mine = U.vibes.size > 0 && sameSet(F.vibes, U.vibes);
  const qc = (k, l, on) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-a="qv" data-v="${k}" aria-pressed="${on}">${l}</button>`;
  const topbar = `<div class="map-top ${isList ? '' : 'float'}"><div class="srow">` +
    `<label class="search">${IC.search}<input id="u-q" type="search" placeholder="Buscar lugar, artista, festa" value="${esc(F.q)}" autocomplete="off" aria-label="Buscar"></label>` +
    `<button type="button" class="round" data-a="filter" aria-label="Filtros${nf ? ', ' + nf + ' ativos' : ''}">${IC.sliders}${nf ? `<span class="badge">${nf}</span>` : ''}</button>` +
    `<button type="button" class="round" data-a="mapview" aria-label="${isList ? 'Ver mapa' : 'Ver lista'}">${isList ? IC.map : IC.list}</button></div>` +
    '<div class="seg">' + [['agora', 'Agora'], ['hoje', 'Hoje'], ['fds', 'Fim de semana']].map(([k, l]) => `<button type="button" data-a="time" data-v="${k}" aria-pressed="${F.time === k}">${l}</button>`).join('') + '</div>' +
    '<div class="chips">' + qc('all', 'Tudo', !F.vibes.size) + (U.vibes.size ? qc('mine', 'Suas vibes', mine) : '') +
    Object.keys(VIBES).map((k) => qc(k, VIBES[k].l, !mine && F.vibes.has(k))).join('') + '</div></div>';
  return `<div class="view mapview${anim(p)}">` + (isList
    ? topbar + `<div class="body" data-sk="maplist" id="u-listbody">${mapList(list)}</div>`
    : `<div class="mapwrap" id="u-mapwrap">${mapSvg(p, list)}</div>${topbar}<div class="carousel" id="u-carousel">${carousel(p, list)}</div>`) + '</div>';
}

export function filterSheet(p) {
  const U = ctx.db.user, F = p.F, n = filteredEvents(F).length;
  const seg = (action, cur, opts) => '<div class="seg">' + opts.map(([k, l]) => `<button type="button" data-a="${action}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('') + '</div>';
  const chip = (action, k, label, on, extra = '') => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-a="${action}" data-v="${k}" aria-pressed="${on}">${extra}${label}</button>`;
  return '<div class="grab"></div><div class="sh-head"><h2>Filtros</h2><button type="button" class="link" data-a="f-clear">Limpar tudo</button></div>' +
    '<h3 class="h-sec">Vibes</h3><div class="wrapchips">' +
    Object.entries(VIBES).map(([k, v]) => chip('f-vibe', k, v.l, F.vibes.has(k), U.vibes.has(k) ? '<i class="heart-dot" title="Seu interesse"></i>' : '')).join('') + '</div>' +
    '<h3 class="h-sec">Entrada</h3>' + seg('f-price', F.price, [['any', 'Qualquer'], ['free', 'Grátis'], ['30', 'Até R$ 30'], ['60', 'Até R$ 60']]) +
    '<h3 class="h-sec">Distância de você</h3>' + seg('f-dist', F.dist, [['any', 'Qualquer'], ['1', '1 km'], ['3', '3 km'], ['5', '5 km']]) +
    '<h3 class="h-sec">Comodidades</h3><div class="wrapchips">' + Object.entries(FEATS).map(([k, l]) => chip('f-feat', k, l, F.feats.has(k))).join('') + '</div>' +
    `<div class="sh-foot"><button type="button" class="btn lime xl" data-a="f-apply">${n ? 'Mostrar ' + n + (n === 1 ? ' rolê' : ' rolês') : 'Nenhum rolê com esses filtros'}</button></div>`;
}
