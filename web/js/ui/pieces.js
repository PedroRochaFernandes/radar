/** Peças visuais reaproveitadas pelas telas. Todas devolvem HTML em texto. */
import { S, kmOf, statusOf, venueOf } from '../state.js';
import { CROWD, VIBES } from '../../../shared/catalog.js';
import { STATUS_LABEL } from '../../../shared/booking.js';
import { esc, hash, money, seededRandom } from '../../../shared/format.js';
import { hm } from '../../../shared/time.js';
import { IC, LOGO } from './icons.js';

/** Desenho de fundo das capas, um padrão por vibe. */
export function motif(kind, seed) {
  const r = seededRandom(seed);
  let s = '';
  if (kind === 'waves') {
    for (let i = 0; i < 6; i++) { const y = 18 + i * 18, a = 6 + r() * 10; s += `<path d="M-10 ${y} Q 15 ${y - a} 40 ${y} T 90 ${y} T 140 ${y} T 190 ${y} T 240 ${y}"/>`; }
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
    for (let i = 0; i < 4; i++) { const y0 = 30 + i * 26; let d = 'M-10 ' + y0; for (let xx = 0; xx <= 220; xx += 20) d += ` L${xx} ${y0 + ((xx / 20) % 2 ? -14 : 0)}`; s += `<path d="${d}"/>`; }
  } else if (kind === 'stripes') {
    for (let i = -6; i < 14; i++) s += `<path d="M${i * 18} 130 L${i * 18 + 90} -10"/>`;
  } else if (kind === 'grid') {
    for (let i = 0; i < 13; i++) s += `<path d="M100 40 L${i * 20 - 20} 130"/>`;
    for (let j = 0; j < 6; j++) { const y = 48 + j * j * 3 + j * 8; s += `<path d="M0 ${y} H200"/>`; }
  }
  return `<svg class="motif" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}

export function cover(vibeKey, cls, seed, inner = '') {
  const vb = VIBES[vibeKey] || VIBES.cultura;
  return `<span class="cover ${cls}" style="--c1:${vb.c[0]};--c2:${vb.c[1]}">${motif(vb.m, seed)}${inner}</span>`;
}

export function venueAvatar(v, cls = '') {
  if (!v) return '';
  const vb = VIBES[v.vibe] || VIBES.cultura;
  return `<span class="av ${cls}" style="--c1:${vb.c[0]};--c2:${vb.c[1]}" aria-hidden="true">${esc(v.short)}</span>`;
}

export const face = (name, size) =>
  `<span class="face" style="--h:${hash(name) % 360}${size ? `;width:${size}px;height:${size}px` : ''}" aria-hidden="true">${esc(String(name || '?')[0])}</span>`;

export function stars(rating) {
  let s = `<span class="stars" role="img" aria-label="${rating} de 5 estrelas">`;
  for (let i = 1; i <= 5; i++) s += `<span class="${i <= Math.round(rating) ? '' : 'off'}">${IC.star}</span>`;
  return s + '</span>';
}

export const ratingLabel = (v) => (v && v.rating ? `${stars(v.rating)} ${v.rating.toFixed(1).replace('.', ',')} (${v.reviewCount})` : 'Sem avaliações ainda');

export function crowdChip(v) {
  if (!v || !CROWD[v.crowd]) return '';
  const [label, cls] = CROWD[v.crowd];
  return `<span class="chip ${cls}">${label}</span>`;
}

export const pushInner = (n) =>
  `<span class="app-ic">${LOGO}</span><span style="min-width:0"><span class="pu-top"><span>RADAR${n.tag ? ' · ' + esc(n.tag) : ''}</span><span>agora</span></span><b>${esc(n.title)}</b><p>${esc(n.body)}</p></span>`;

export const back = (to = '#/') => `<button type="button" class="round" data-a="back" data-to="${to}" aria-label="Voltar">${IC.back}</button>`;

export function statusChip(e) {
  const s = statusOf(e);
  return `<span class="chip st-${s.k}">${s.l}</span>`;
}

export function reservationChip(R) {
  if (R.checkedInAt) return '<span class="chip ok">Entrada feita</span>';
  const [label, cls] = STATUS_LABEL[R.status] || [R.status, 'plain'];
  return `<span class="chip ${cls}">${label}</span>`;
}

export const destChip = (e) => (e.featured ? '<span class="chip dest">Destaque</span>' : '');

export function eventCard(e, match) {
  const v = venueOf(e);
  return `<a class="hcard" href="#/role/${e.id}">` +
    cover(e.vibe, 'hc-cover', 'e' + e.id + 'h', `<span class="cv-chips">${statusChip(e)}${destChip(e)}</span>${match ? `<span class="match">${match}% com você</span>` : ''}`) +
    `<span class="hc-body"><b>${esc(e.title)}</b><span class="meta">${esc(v ? v.name : '')} · ${esc(v ? v.bairro : '')}</span><span class="meta2">${kmOf(e)} · ${money(e.priceCents)}</span></span></a>`;
}

export function eventRow(e) {
  const v = venueOf(e), k = statusOf(e).k;
  return `<a class="erow" href="#/role/${e.id}">` +
    cover(e.vibe, 'er-cover', 'e' + e.id + 'r', `<span class="er-time">${k === 'agora' ? 'AGORA' : hm(e.startsAt)}</span>`) +
    `<span style="min-width:0"><b>${esc(e.title)}</b><span class="meta">${esc(v ? v.name : '')} · ${esc(v ? v.bairro : '')}</span></span>` +
    `<span class="er-right"><b>${money(e.priceCents)}</b><span>${kmOf(e)}</span>${destChip(e)}</span></a>`;
}

export const emptyState = (icon, title, text, action = '') => `<div class="empty-big">${icon}<b>${title}</b><p>${text}</p>${action}</div>`;

export function toggle(id, checked, title, sub, data) {
  return `<div class="pref"><label for="${id}"><b>${title}</b><span>${sub}</span></label><span class="switch"><input type="checkbox" id="${id}" ${data}${checked ? ' checked' : ''}><i></i></span></div>`;
}

export const fieldError = (msg) => (msg ? `<p class="err" role="alert">${esc(msg)}</p>` : '');

/** Abas de quem sai e do painel. */
export function tabs(items, current) {
  return items.map(([path, label, icon, badge]) => `<a href="#/${path}"${current === path ? ' aria-current="page"' : ''}>${icon}${label}${badge ? `<span class="badge">${badge}</span>` : ''}</a>`).join('');
}

export const isDemo = () => S.venueList.some((v) => v.demo);
