/** Peças visuais reaproveitadas pelas telas. Todas devolvem HTML em texto. */
import { ctx, kmOf, statusOf } from '../state.js';
import { CROWD, FRIENDS, VIBES } from '../data/catalog.js';
import { esc, hash, money, seededRandom } from '../core/format.js';
import { hm } from '../core/time.js';
import { IC, LOGO } from './icons.js';

/** Desenho de fundo das capas, um padrão por vibe, variando pela semente. */
export function motif(kind, seed) {
  const r = seededRandom(seed);
  let s = '';
  if (kind === 'waves') {
    for (let i = 0; i < 6; i++) {
      const y = 18 + i * 18, a = 6 + r() * 10;
      s += `<path d="M-10 ${y} Q 15 ${y - a} 40 ${y} T 90 ${y} T 140 ${y} T 190 ${y} T 240 ${y}"/>`;
    }
  } else if (kind === 'eq') {
    for (let i = 0; i < 20; i++) { const h = 15 + r() * 80; s += `<rect class="f" x="${i * 10 + 2}" y="${120 - h}" width="6" height="${h}" rx="3"/>`; }
  } else if (kind === 'dots') {
    for (let yy = 10; yy < 125; yy += 16) for (let xx = ((yy / 16) % 2) * 8 + 6; xx < 205; xx += 16) s += `<circle class="f" cx="${xx}" cy="${yy}" r="${(1.5 + r() * 3).toFixed(1)}"/>`;
  } else if (kind === 'rings') {
    const cx = 130 + r() * 50, cy = 25 + r() * 35;
    for (let i = 1; i < 10; i++) s += `<circle cx="${cx}" cy="${cy}" r="${i * 14}"/>`;
  } else if (kind === 'circles') {
    for (let i = 0; i < 6; i++) s += `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 120).toFixed(0)}" r="${(20 + r() * 40).toFixed(0)}"/>`;
  } else if (kind === 'tri') {
    for (let i = 0; i < 4; i++) {
      const y0 = 30 + i * 26;
      let d = 'M-10 ' + y0;
      for (let xx = 0; xx <= 220; xx += 20) d += ` L${xx} ${y0 + ((xx / 20) % 2 ? -14 : 0)}`;
      s += `<path d="${d}"/>`;
    }
  } else if (kind === 'stripes') {
    for (let i = -6; i < 14; i++) s += `<path d="M${i * 18} 130 L${i * 18 + 90} -10"/>`;
  } else if (kind === 'grid') {
    for (let i = 0; i < 13; i++) s += `<path d="M100 40 L${i * 20 - 20} 130"/>`;
    for (let j = 0; j < 6; j++) { const y = 48 + j * j * 3 + j * 8; s += `<path d="M0 ${y} H200"/>`; }
  }
  return `<svg class="motif" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}

/** Capa gerada: degradê da vibe + desenho. `inner` vai por cima. */
export function cover(vibeKey, cls, seed, inner = '') {
  const vb = VIBES[vibeKey];
  return `<span class="cover ${cls}" style="--c1:${vb.c[0]};--c2:${vb.c[1]}">${motif(vb.m, seed)}${inner}</span>`;
}

export function venueAvatar(venueId, cls = '') {
  const v = ctx.db.venues[venueId], vb = VIBES[v.vibe];
  return `<span class="av ${cls}" style="--c1:${vb.c[0]};--c2:${vb.c[1]}" aria-hidden="true">${v.s}</span>`;
}

/** Bolinha com a inicial da pessoa. */
export const face = (name, size) =>
  `<span class="face" style="--h:${hash(name) % 360}${size ? `;width:${size}px;height:${size}px` : ''}" aria-hidden="true">${esc(String(name)[0])}</span>`;

export function stars(rating) {
  let s = `<span class="stars" role="img" aria-label="${rating} de 5 estrelas">`;
  for (let i = 1; i <= 5; i++) s += `<span class="${i <= Math.round(rating) ? '' : 'off'}">${IC.star}</span>`;
  return s + '</span>';
}

export function crowdChip(venueId) {
  const [label, cls] = CROWD[ctx.db.venues[venueId].lot];
  return `<span class="chip ${cls}">${label}</span>`;
}

/** Três amigos fictícios por evento, sempre os mesmos para o mesmo evento. */
export function friendsOf(e) {
  const i = hash(e.id) % FRIENDS.length;
  return [0, 1, 2].map((k) => FRIENDS[(i + k) % FRIENDS.length]);
}

/** QR de aparência real, mas sem conteúdo válido. */
export function qrSvg(seed) {
  const r = seededRandom(seed);
  const inFinder = (a, b) => (a < 8 && b < 8) || (a > 16 && b < 8) || (a < 8 && b > 16);
  let m = '';
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) if (!inFinder(x, y) && r() > 0.5) m += `M${x} ${y}h1v1h-1z`;
  const finder = (a, b) => `<rect x="${a}" y="${b}" width="7" height="7" fill="#000"/><rect x="${a + 1}" y="${b + 1}" width="5" height="5" fill="#fff"/><rect x="${a + 2}" y="${b + 2}" width="3" height="3" fill="#000"/>`;
  return `<svg class="qr" viewBox="-2 -2 29 29" shape-rendering="crispEdges" role="img" aria-label="QR code de exemplo"><rect x="-2" y="-2" width="29" height="29" fill="#fff"/><path d="${m}" fill="#000"/>${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}</svg>`;
}

/** Conteúdo do aviso que desce no topo do celular. */
export const pushInner = (n, biz) =>
  `<span class="app">${LOGO}</span><span style="min-width:0"><span class="pu-top"><span>${biz ? 'RADAR Casas' : 'RADAR'}${n.tag ? ' · ' + esc(n.tag) : ''}</span><span>agora</span></span><b>${esc(n.t)}</b><p>${esc(n.b)}</p></span>`;

export const anim = (p) => (p.anim ? ' ' + p.anim : '');
export const backButton = (action = 'back') => `<button type="button" class="round" data-a="${action}" aria-label="Voltar">${IC.back}</button>`;

export function statusChip(e) {
  const s = statusOf(e);
  return `<span class="chip st-${s.k}">${s.l}</span>`;
}

export function reservationChip(R) {
  if (R.status === 'pendente') return '<span class="chip warn">Aguardando a casa</span>';
  if (R.status === 'cancelada') return '<span class="chip bad">Cancelada</span>';
  if (R.status === 'recusada') return '<span class="chip bad">Recusada</span>';
  return R.checkin ? '<span class="chip ok">Entrada feita</span>' : '<span class="chip ok">Confirmada</span>';
}

export const destChip = (e) => (e.dest ? '<span class="chip dest">Destaque</span>' : '');

/** Card horizontal com capa, usado em "Pra você" e nas prévias. */
export function eventCard(e, match) {
  const v = ctx.db.venues[e.v];
  return `<button type="button" class="hcard" data-a="ev" data-id="${e.id}">` +
    cover(e.vibe, 'hc-cover', e.id + 'h', `<span class="cv-chips">${statusChip(e)}${destChip(e)}</span>${match ? `<span class="match">${match}% com você</span>` : ''}`) +
    `<span class="hc-body"><b>${esc(e.t)}</b><span class="meta">${esc(v.n)} · ${v.b}</span><span class="meta2">${kmOf(e)} km · ${money(e.p)}</span></span></button>`;
}

/** Linha de lista com capa pequena e horário. */
export function eventRow(e) {
  const v = ctx.db.venues[e.v], k = statusOf(e).k;
  return `<button type="button" class="erow" data-a="ev" data-id="${e.id}">` +
    cover(e.vibe, 'er-cover', e.id + 'r', `<span class="er-time">${k === 'agora' ? 'AGORA' : hm(e.s)}</span>`) +
    `<span style="min-width:0"><b>${esc(e.t)}</b><span class="meta">${esc(v.n)} · ${v.b}</span></span>` +
    `<span class="er-right"><b>${money(e.p)}</b><span>${kmOf(e)} km</span>${destChip(e)}</span></button>`;
}

export function emptyState(icon, title, text, action = '') {
  return `<div class="empty-big">${icon}<b>${title}</b><p>${text}</p>${action}</div>`;
}

/** Interruptor acessível (checkbox estilizado). */
export function toggle(id, checked, title, sub, data) {
  return `<div class="pref"><label for="${id}"><b>${title}</b><span>${sub}</span></label><span class="switch"><input type="checkbox" id="${id}" ${data}${checked ? ' checked' : ''}><i></i></span></div>`;
}
