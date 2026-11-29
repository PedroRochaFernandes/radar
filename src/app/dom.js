/** Tudo que toca o DOM: desenhar telas, painel de filtros, avisos, toasts, troca de celular e relógio. */
import { clockNow, ctx, nowSec, top } from '../state.js';
import { exploreParts, filterSheet, viewBiz, viewUser } from '../ui/views/index.js';
import { pushInner } from '../ui/pieces.js';
import { hms } from '../core/time.js';

export const phoneEl = (p) => document.querySelector(`.phone[data-p="${p.id}"]`);
/** Celular escondido (telas estreitas mostram um por vez) tem offsetParent nulo. */
export const isVisible = (p) => phoneEl(p).offsetParent !== null;

/**
 * Redesenha a tela de um celular preservando rolagem, foco e posição do cursor,
 * para que atualizações vindas do outro celular não atrapalhem quem está digitando.
 */
export function render(p) {
  const root = phoneEl(p);
  const screen = root.querySelector('.screen');
  screen.querySelectorAll('[data-sk]').forEach((n) => { p.scroll[n.dataset.sk] = n.scrollTop; });
  const row = screen.querySelector('.car-row');
  const rowX = row ? row.scrollLeft : 0;

  const active = document.activeElement;
  let focusId = null, selection = null;
  if (active && active.id && root.contains(active)) {
    focusId = active.id;
    try { selection = [active.selectionStart, active.selectionEnd]; } catch { selection = null; }
  }

  const out = p.id === 'u' ? viewUser(p) : viewBiz(p);
  screen.innerHTML = out.html;
  const tabbar = root.querySelector('.tabbar');
  tabbar.innerHTML = out.tabs || '';
  tabbar.hidden = !out.tabs;

  screen.querySelectorAll('[data-sk]').forEach((n) => { const y = p.scroll[n.dataset.sk]; if (y) n.scrollTop = y; });
  const newRow = screen.querySelector('.car-row');
  if (newRow) newRow.scrollLeft = rowX;
  screen.querySelectorAll('[data-autobottom]').forEach((n) => { n.scrollTop = n.scrollHeight; });

  if (focusId) {
    const f = document.getElementById(focusId);
    if (f && root.contains(f)) {
      f.focus({ preventScroll: true });
      if (selection && selection[0] != null && typeof f.setSelectionRange === 'function') {
        try { f.setSelectionRange(selection[0], selection[1]); } catch { /* campo sem seleção de texto */ }
      }
    }
  }
  p.anim = null;
  renderSheet(p);
  tick();
}

export function renderAll() {
  render(ctx.phones.u);
  render(ctx.phones.b);
}

export function renderSheet(p) {
  const root = phoneEl(p);
  const sheet = root.querySelector('.sheet'), backdrop = root.querySelector('.sheet-back');
  const open = p.sheet === 'filter' && p.route === 'app' && !top(p) && p.tab === 'mapa';
  if (open) {
    sheet.innerHTML = filterSheet(p);
    backdrop.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('open'));
  } else {
    sheet.classList.remove('open');
    backdrop.hidden = true;
  }
}

/** Atualiza só mapa, cards e lista do Explorar (usado enquanto a pessoa digita na busca). */
export function refreshMap(p) {
  const parts = exploreParts(p);
  const map = document.getElementById('u-mapwrap');
  if (map) map.innerHTML = parts.map;
  const car = document.getElementById('u-carousel');
  if (car) {
    const r0 = car.querySelector('.car-row'), x = r0 ? r0.scrollLeft : 0;
    car.innerHTML = parts.carousel;
    const r1 = car.querySelector('.car-row');
    if (r1) r1.scrollLeft = x;
  }
  const list = document.getElementById('u-listbody');
  if (list) list.innerHTML = parts.list;
}

export function toast(p, message) {
  if (!p) return;
  const t = phoneEl(p).querySelector('.toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(p.toastT);
  p.toastT = setTimeout(() => t.classList.remove('show'), 2800);
}

/** Aviso no topo do celular. Se o celular estiver escondido, guarda para quando ele aparecer. */
export function showPush(p, n) {
  if (p.route !== 'app') return;
  if (!isVisible(p)) { p.pending = n; return; }
  const box = phoneEl(p).querySelector('.push');
  p.pushGo = n.go || null;
  box.innerHTML = pushInner(n, p.id === 'b');
  box.classList.add('show');
  clearTimeout(p.pushT);
  p.pushT = setTimeout(() => box.classList.remove('show'), 5600);
}

/** Em telas estreitas, escolhe qual celular aparece. */
export function setShow(which) {
  document.getElementById('phones').dataset.show = which;
  document.querySelectorAll('[data-a="mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === which)));
  const p = ctx.phones[which];
  if (p.pending) {
    const n = p.pending;
    p.pending = null;
    setTimeout(() => showPush(p, n), 450);
  }
}

/** Atualiza relógios e contagens regressivas sem redesenhar telas. */
export function tick() {
  const s = nowSec(), label = clockNow();
  document.querySelectorAll('.clock').forEach((n) => { n.textContent = label; });
  document.querySelectorAll('[data-cd]').forEach((n) => {
    const left = Number(n.dataset.cd) - s;
    n.textContent = left > 0 ? hms(left) : (n.dataset.done || '0:00');
  });
}
