/**
 * Liga o app à página: delega cliques (data-a), envios (data-f), mudanças (data-ch) e digitação,
 * carrega os dados e desenha a primeira tela.
 */
import { S } from '../state.js';
import { ApiError } from '../api.js';
import { parse } from '../router.js';
import { IC } from '../ui/icons.js';
import { esc } from '../../../shared/format.js';
import { $, closeSheet, connectStream, el, loadData, nav, onRouteChange, render, scheduleRefresh, tick, toast, updateExplore } from './runtime.js';
import { accountActions } from './actions/account.js';
import { exploreActions } from './actions/explore.js';
import { bookingActions } from './actions/booking.js';
import { ownerActions } from './actions/owner.js';
import { CHANGES, FORMS } from './forms.js';

/** Todas as ações, por nome. Nomes repetidos entre módulos são erro de programação. */
export const ACTIONS = { ...accountActions, ...exploreActions, ...bookingActions, ...ownerActions };

function handleError(err) {
  if (err instanceof ApiError && err.status === 401 && S.me) {
    toast('Sua sessão expirou. Entre de novo.', true);
    loadData().then(() => { location.hash = '#/entrar'; }).catch(() => {});
    return;
  }
  if (!(err instanceof ApiError)) console.error('[radar]', err);
  toast(err instanceof ApiError ? err.message : 'Algo deu errado nessa tela. Tente de novo.', true);
}

function bindEvents() {
  document.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-focus-search]')) S.ui.focusSearch = true;
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const fn = ACTIONS[t.dataset.a];
    if (!fn) return;
    if (t.getAttribute('aria-disabled') === 'true' && t.dataset.a !== 'onb-next') return;
    if (t.tagName === 'A' && t.dataset.a !== 'resume') ev.preventDefault();
    if (t.getAttribute('aria-busy') === 'true') return;
    const isButton = t.tagName === 'BUTTON';
    if (isButton) t.setAttribute('aria-busy', 'true');
    try { await fn(t.dataset, t, ev); } catch (err) { handleError(err); } finally { if (isButton && t.isConnected) t.removeAttribute('aria-busy'); }
  });
  document.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target, fn = FORMS[form.dataset.f];
    if (!fn) return;
    const btn = form.querySelector('[type="submit"]');
    if (btn) { if (btn.getAttribute('aria-busy') === 'true') return; btn.setAttribute('aria-busy', 'true'); }
    try { await fn(form); } catch (err) { handleError(err); } finally { if (btn && btn.isConnected) btn.removeAttribute('aria-busy'); }
  });
  document.addEventListener('change', async (ev) => {
    const t = ev.target, fn = t.dataset ? CHANGES[t.dataset.ch] : null;
    if (!fn) return;
    try { await fn(t); } catch (err) { handleError(err); }
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'q') { S.ui.F.q = t.value; S.ui.sel = null; updateExplore(); }
    else if (t.id === 'note' && S.ui.draft) S.ui.draft.note = t.value.slice(0, 120);
    else if (t.id === 'coupon' && S.ui.draft) S.ui.draft.couponIn = t.value;
    else if (t.id === 'msg') S.ui.chatDraft = t.value;
    else if (t.id === 'p-text') S.ui.promo.text = t.value;
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && nav.sheet) { closeSheet(); if (nav.route.name === 'explore') render(); }
  });
  window.addEventListener('hashchange', onRouteChange);
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); S.ui.install = ev; });
  window.addEventListener('online', scheduleRefresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleRefresh(); });
  window.addEventListener('unhandledrejection', (ev) => { handleError(ev.reason); ev.preventDefault(); });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (ev) => { if (ev.data && ev.data.link) location.hash = ev.data.link; });
}

export async function init() {
  Object.assign(el, {
    screen: $('#screen'), tabbar: $('#tabbar'), sheet: $('#sheet'), sheetBack: $('#sheet-back'), push: $('#push'), toast: $('#toast')
  });
  el.offline = document.createElement('div');
  el.offline.className = 'offline';
  el.offline.setAttribute('role', 'status');
  el.offline.textContent = 'Sem conexão. Tentando de novo…';
  el.offline.hidden = true;
  $('#app').appendChild(el.offline);

  bindEvents();

  try {
    await loadData();
  } catch (err) {
    el.screen.innerHTML = `<div class="view"><div class="body pad"><div class="empty-big boot-err">${IC.info}<b>Não deu para abrir o RADAR</b><p>${esc(err.message)}</p><a class="btn lime" href="/">Tentar de novo</a></div></div></div>`;
    return;
  }
  connectStream();
  nav.route = parse(location.hash);
  if ((nav.route.name === 'interests' || nav.route.name === 'onboarding') && S.me) {
    S.ui.onb = { vibes: new Set(S.me.vibes), bairros: new Set(S.me.bairros), budget: S.me.budget || '60' };
  }
  document.body.classList.add('ready');
  render({ nav: true });
  setInterval(tick, 1000);
  setInterval(scheduleRefresh, 120_000);
}
