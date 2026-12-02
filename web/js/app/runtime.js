/**
 * Motor do app: rota atual, desenho das telas, painel inferior, avisos, dados e tempo real.
 * As ações (actions/*) e os formulários usam estas funções.
 */
import { S, applyBootstrap, filteredEvents, isOwner, now } from '../state.js';
import { get, openStream, post } from '../api.js';
import { AUTH_ONLY, AUTH_ROUTES, OWNER_ONLY, USER_ONLY, parse } from '../router.js';
import { SHEETS, VIEWS } from '../views/index.js';
import { carousel, listByNight, pinsFor } from '../views/explore.js';
import { destroyMap, hasExploreMap, setPins } from '../map.js';
import { pushInner } from '../ui/pieces.js';
import { IC } from '../ui/icons.js';
import { activeFilterCount } from '../../../shared/events.js';
import { hms } from '../../../shared/time.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const field = (id) => document.getElementById(id);
export const el = {};
/** Navegação: rota atual, quantas trocas de rota já houve e o painel inferior aberto. */
export const nav = { route: { name: 'home', params: {} }, count: 0, sheet: null };

const scrollPos = {};
const viewed = new Set();
let stream = null, scanStream = null, refreshTimer = null, pushTimer = null, toastTimer = null, pushLink = null;
/** Formulários que não podem ser redesenhados enquanto a pessoa digita. */
const KEEP_FORMS = ['login', 'signup', 'forgot', 'reset', 'account-name', 'account-password', 'account-delete', 'venue-new', 'event-new', 'event-edit', 'venue-edit', 'promo', 'review', 'review-reply'];

export const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento: segue sem lembrar */ } }
};

/* ---------- regras de acesso ---------- */
function guard(r) {
  if (!S.me) {
    if (r.name === 'home' && !store.get('radar.welcome')) return '#/boas-vindas';
    if (USER_ONLY.has(r.name) || OWNER_ONLY.has(r.name) || AUTH_ONLY.has(r.name)) { S.ui.after = location.hash; return '#/entrar'; }
    return null;
  }
  if (isOwner()) {
    if (AUTH_ONLY.has(r.name)) return null;
    if (!S.owner || !S.owner.venue) return r.name === 'panelNew' ? null : '#/painel/nova-casa';
    if (r.name === 'panelNew' || USER_ONLY.has(r.name) || r.name === 'home' || AUTH_ROUTES.has(r.name)) return '#/painel';
    return null;
  }
  if (OWNER_ONLY.has(r.name) || AUTH_ROUTES.has(r.name)) return '#/';
  if (!S.me.onboarded && r.name !== 'onboarding' && r.name !== 'account') return '#/comecar/1';
  return null;
}

/* ---------- desenho ---------- */
export function render({ nav: navigating = false } = {}) {
  if (!S.loaded) return;
  const r = nav.route;
  const redirect = guard(r);
  if (redirect && redirect !== location.hash) { location.replace(redirect); return; }
  const screen = el.screen;
  screen.querySelectorAll('[data-sk]').forEach((n) => { scrollPos[n.dataset.sk] = n.scrollTop; });
  const row = screen.querySelector('.car-row');
  const rowX = row ? row.scrollLeft : 0;
  const active = document.activeElement;
  let focusId = null, selection = null;
  if (active && active.id && screen.contains(active)) {
    focusId = active.id;
    try { selection = [active.selectionStart, active.selectionEnd]; } catch { selection = null; }
  }

  destroyMap();
  const out = (VIEWS[r.name] || VIEWS.notFound)(r.params, r);
  screen.innerHTML = out.html;
  if (!navigating) screen.querySelectorAll('.view.in').forEach((v) => v.classList.remove('in'));
  el.tabbar.innerHTML = out.tabs || '';
  el.tabbar.hidden = !out.tabs;
  document.title = out.title ? `${out.title} · RADAR` : 'RADAR';

  screen.querySelectorAll('[data-sk]').forEach((n) => { const y = scrollPos[n.dataset.sk]; if (y && !navigating) n.scrollTop = y; });
  const newRow = screen.querySelector('.car-row');
  if (newRow && !navigating) newRow.scrollLeft = rowX;
  screen.querySelectorAll('[data-autobottom]').forEach((n) => { n.scrollTop = n.scrollHeight; });
  if (focusId && !navigating) {
    const f = document.getElementById(focusId);
    if (f && screen.contains(f)) {
      f.focus({ preventScroll: true });
      if (selection && selection[0] != null && typeof f.setSelectionRange === 'function') { try { f.setSelectionRange(selection[0], selection[1]); } catch { /* sem seleção */ } }
    }
  } else if (navigating) {
    const h = screen.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
  drawQrs(screen);
  if (out.mount) out.mount(screen, appApi);
  if (S.ui.focusSearch && r.name === 'explore') { S.ui.focusSearch = false; const q = field('q'); if (q) q.focus(); }
  renderSheet();
  tick();
}

function renderTabsOnly() {
  const r = nav.route;
  const out = (VIEWS[r.name] || VIEWS.notFound)(r.params, r);
  el.tabbar.innerHTML = out.tabs || '';
  el.tabbar.hidden = !out.tabs;
}

export function drawQrs(root) {
  root.querySelectorAll('[data-qr]').forEach((box) => {
    const text = box.dataset.qr;
    if (typeof window.qrcode !== 'function') { box.innerHTML = `<span class="tk-code" style="font-size:14px;color:#111">${text.replace(/[<>&]/g, '')}</span>`; return; }
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  });
}

export function renderSheet() {
  if (nav.sheet && SHEETS[nav.sheet]) {
    el.sheet.innerHTML = SHEETS[nav.sheet]();
    el.sheetBack.hidden = false;
    requestAnimationFrame(() => el.sheet.classList.add('open'));
  } else {
    el.sheet.classList.remove('open');
    el.sheetBack.hidden = true;
  }
}
export const openSheet = (name) => { nav.sheet = name; renderSheet(); };
export function closeSheet() {
  stopScan();
  if (!nav.sheet) return;
  nav.sheet = null;
  renderSheet();
}

/** Atualiza mapa, cards e lista do Explorar sem recriar o mapa. */
export function updateExplore() {
  const list = filteredEvents(S.ui.F);
  if (hasExploreMap()) setPins(pinsFor(list), S.ui.sel, selectPin);
  const car = $('#carousel');
  if (car) { const r0 = car.querySelector('.car-row'), x = r0 ? r0.scrollLeft : 0; car.innerHTML = carousel(list); const r1 = car.querySelector('.car-row'); if (r1) r1.scrollLeft = x; }
  const lst = $('#explore-list');
  if (lst) lst.innerHTML = listByNight(list);
  const fb = $('[data-a="filter"]');
  if (fb) { const n = activeFilterCount(S.ui.F); fb.innerHTML = IC.sliders + (n ? `<span class="badge">${n}</span>` : ''); }
}

export function selectPin(id) {
  S.ui.sel = id;
  updateExplore();
  const card = document.getElementById('card-' + id);
  if (card) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

export function tick() {
  const t = now();
  document.querySelectorAll('[data-cd]').forEach((n) => {
    const left = Number(n.dataset.cd) - t;
    n.textContent = left > 0 ? hms(left / 1000) : (n.dataset.done || '0:00');
  });
}

/* ---------- dados e tempo real ---------- */
export async function loadData() {
  applyBootstrap(await get('/bootstrap'));
  setOnline(true);
}

export async function reload() {
  await loadData();
  render();
}

async function refresh() {
  try { await loadData(); } catch { setOnline(false); return; }
  if (nav.route.name === 'explore' && hasExploreMap()) { updateExplore(); renderTabsOnly(); return; }
  const keep = KEEP_FORMS.some((f) => el.screen.querySelector(`form[data-f="${f}"]`)) || nav.sheet === 'scan';
  if (keep) renderTabsOnly(); else render();
}
export const scheduleRefresh = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 150); };

export function connectStream() {
  closeStream();
  if (!S.me) return;
  stream = openStream((msg) => {
    if (msg.notice) notice(msg.notice);
    scheduleRefresh();
  }, (ok) => { setOnline(ok); if (ok) scheduleRefresh(); });
}
export function closeStream() { if (stream) { stream.close(); stream = null; } }

function setOnline(ok) {
  S.online = ok;
  if (el.offline) el.offline.hidden = ok;
}

function notice(n) {
  showPush(n);
  if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    const opts = { body: n.body, icon: '/icons/app-icon.svg', badge: '/icons/logo.svg', tag: n.link || undefined, data: { link: n.link } };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((reg) => reg.showNotification(n.title, opts)).catch(() => {});
    else { try { const nn = new Notification(n.title, opts); nn.onclick = () => { window.focus(); if (n.link) location.hash = n.link; }; } catch { /* navegador recusou */ } }
  }
}

export function showPush(n) {
  el.push.innerHTML = pushInner(n);
  pushLink = n.link || null;
  el.push.classList.add('show');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => el.push.classList.remove('show'), 6000);
}
export function openPush() {
  el.push.classList.remove('show');
  if (pushLink) location.hash = pushLink;
}

export function toast(message, isError = false) {
  el.toast.textContent = message;
  el.toast.classList.toggle('err', isError);
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), isError ? 4200 : 2800);
}

export async function askNotifications() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  try { await Notification.requestPermission(); } catch { /* sem suporte */ }
}

export function copyText(text, ok) {
  const fallback = () => toast(text);
  try { navigator.clipboard.writeText(text).then(() => toast(ok), fallback); } catch { fallback(); }
}

export async function shareOrCopy(title, text, url) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
  }
  copyText(`${text} ${url}`, 'Link copiado. Cole no grupo.');
}

/** Baixa um arquivo gerado no navegador (ex.: evento para a agenda do celular). */
export function download(name, mime, content) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function needLogin(msg = 'Entre na sua conta para continuar.') {
  S.ui.after = location.hash;
  toast(msg);
  location.hash = '#/entrar';
}

export async function afterAuth() {
  store.set('radar.welcome', '1');
  await loadData();
  connectStream();
  const target = S.ui.after;
  S.ui.after = null;
  if (isOwner()) location.hash = S.owner && S.owner.venue ? '#/painel' : '#/painel/nova-casa';
  else if (!S.me.onboarded) location.hash = '#/comecar/1';
  else location.hash = target && !/entrar|cadastro|nova-senha|esqueci/.test(target) ? target : '#/';
  render({ nav: true });
}

/* ---------- leitor de QR ---------- */
export async function startScan(onCode) {
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('Este navegador não lê QR pela câmera. Digite o código que aparece embaixo do QR.', true);
    const input = field('checkin-code');
    if (input) input.focus();
    return;
  }
  openSheet('scan');
  const video = field('scan-video');
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    closeSheet();
    toast('Sem acesso à câmera. Digite o código.', true);
    return;
  }
  video.srcObject = scanStream;
  await video.play().catch(() => {});
  const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
  const loop = async () => {
    if (!scanStream) return;
    try {
      const found = await detector.detect(video);
      const raw = found.map((c) => c.rawValue).find(Boolean);
      if (raw) { closeSheet(); await onCode(raw); return; }
    } catch { /* quadro ainda sem imagem */ }
    setTimeout(loop, 250);
  };
  loop();
}
function stopScan() {
  if (scanStream) { scanStream.getTracks().forEach((t) => t.stop()); scanStream = null; }
}

/* ---------- o que as telas podem pedir na montagem ---------- */
export const appApi = {
  selectPin,
  recordView(id) {
    if (viewed.has(id)) return;
    viewed.add(id);
    post(`/events/${id}/view`).catch(() => {});
  },
  async loadReviews(venueId, box) {
    if (!box) return;
    try {
      const { reviews } = await get(`/venues/${venueId}/reviews`);
      const { reviewBlock } = await import('../views/event.js');
      box.innerHTML = reviews.length ? reviews.map(reviewBlock).join('') : '';
    } catch { box.innerHTML = '<p class="meta">Não deu para carregar as avaliações.</p>'; }
  },
  markRead(body) { post(isOwner() ? '/venue/messages/read' : '/messages/read', body).then(scheduleRefresh).catch(() => {}); },
  readNotifications() { post('/notifications/read').then(scheduleRefresh).catch(() => {}); }
};

/** Troca de rota: limpa o que é da tela anterior e desenha a nova. */
export function onRouteChange() {
  const prev = nav.route.name;
  nav.route = parse(location.hash);
  nav.count += 1;
  const name = nav.route.name;
  S.ui.err = '';
  S.ui.cancelAsk = false;
  closeSheet();
  if (name !== prev) {
    S.ui.chatDraft = '';
    S.ui.confirmDelete = false;
    if (name !== 'panelRes') S.ui.lastCheckin = null;
    if (name !== 'panelPromo') S.ui.promoDone = null;
    if (name !== 'forgot') S.ui.forgotSent = null;
    if (name !== 'panelAgenda') S.ui.cancelEvent = null;
    if ((name === 'interests' || (name === 'onboarding' && prev !== 'onboarding')) && S.me) {
      S.ui.onb = { vibes: new Set(S.me.vibes), bairros: new Set(S.me.bairros), budget: S.me.budget || '60' };
    }
  }
  el.push.classList.remove('show');
  render({ nav: true });
}
