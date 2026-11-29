/**
 * O que cada clique, campo e formulário faz.
 * Botões declaram `data-a="nome"`; formulários, `data-f`; campos que reagem a mudança, `data-ch`.
 */
import { couponFor, ctx, findEvent, findReservation, newDraft, nowSec, optionOf, quoteOf, statusOf, top } from '../state.js';
import { BIZ_COUPON, BIZ_VENUE, DAY_SHORT } from '../data/catalog.js';
import { applyDefaults } from '../data/seed.js';
import { maxGuests, pixPayload } from '../domain/booking.js';
import { PIX_EXPIRY_SECONDS, POINTS } from '../domain/rules.js';
import { brl, sameSet } from '../core/format.js';
import { hm } from '../core/time.js';
import { phoneEl, refreshMap, render, renderAll, renderSheet, setShow, toast } from './dom.js';
import {
  afterAuth, buyPromo, cancelReservation, checkIn, confirmReservation, copyText, declineReservation, enterApp,
  finishBooking, jump, nav, openGo, publishEvent, rateVisit, sendBiz, sendUser, simulatePush
} from './flows.js';

const user = () => ctx.db.user;
const toggleIn = (set, value) => (set.has(value) ? set.delete(value) : set.add(value));
const fail = (p, message) => { p.err = message; render(p); };
const field = (id) => document.getElementById(id);

export const ACTIONS = {
  /* ---- entrada ---- */
  go(p, d) { if (d.signup != null) user().signup = d.signup === '1'; p.route = d.r; p.err = ''; p.anim = 'in'; render(p); },
  'to-welcome'(p) { p.route = 'welcome'; p.err = ''; p.anim = 'out'; render(p); },
  'to-login'(p) { p.route = 'login'; p.err = ''; p.anim = 'out'; render(p); },
  guest(p) { user().guest = true; applyDefaults(user()); enterApp(p, false); },
  'login-alt'(p, d) { toast(p, 'No app real, abre o login da conta ' + d.v); afterAuth(p); },
  'otp-fill'() { '4815'.split('').forEach((c, i) => { const f = field('u-otp' + i); if (f) f.value = c; }); },
  'otp-resend'(p) { toast(p, 'Código reenviado. No teste, use 4815.'); },
  'onb-next'(p) {
    const U = user();
    if (p.onb === 1) {
      const f = field('u-name');
      if (f) U.name = f.value.trim().slice(0, 24);
      if (!U.name) return fail(p, 'Diz pra gente como te chamar.');
    }
    if (p.onb === 2 && U.vibes.size < 3) return fail(p, 'Escolha pelo menos 3 vibes para montar sua Home.');
    p.err = ''; p.onb += 1; p.anim = 'in'; render(p);
  },
  'onb-back'(p) { p.err = ''; p.anim = 'out'; if (p.onb > 1) p.onb -= 1; else p.route = 'otp'; render(p); },
  'onb-skip'(p) { applyDefaults(user()); p.err = ''; p.onb = 4; p.anim = 'in'; render(p); },
  'vibe-t'(p, d) { toggleIn(user().vibes, d.v); if (user().vibes.size >= 3) p.err = ''; render(p); },
  'bairro-t'(p, d) { toggleIn(user().bairros, d.v); render(p); },
  budget(p, d) { user().budget = d.v; render(p); },
  'day-t'(p, d) { toggleIn(user().days, d.v); render(p); },
  'notif-allow'(p) { user().prefs.follow = true; enterApp(p, true); },
  'notif-skip'(p) { const prefs = user().prefs; Object.keys(prefs).forEach((k) => { if (k !== 'quiet') prefs[k] = false; }); enterApp(p, true); },

  /* ---- navegação ---- */
  tab(p, d) {
    p.tab = d.v; p.stack = []; p.sheet = null; render(p);
    if (d.focus) setTimeout(() => field('u-q')?.focus(), 40);
  },
  ev(p, d) { nav(p, { t: 'ev', id: d.id }); },
  open(p, d) { nav(p, { t: d.t, v: d.v, k: d.k, id: d.id }); },
  back(p) {
    const t = top(p);
    if (t && t.t === 'res' && (t.step === 2 || t.step === 'pix') && !t.processing) {
      t.step = t.step === 'pix' ? 2 : 1; p.anim = 'out'; render(p); return;
    }
    if (t && t.t === 'res' && t.step === 'ok') { p.stack = []; p.tab = 'reservas'; } else p.stack.pop();
    p.cancelAsk = false; p.draft = ''; p.anim = 'out'; render(p);
  },
  home(p) { p.stack = []; p.tab = 'home'; p.anim = 'out'; render(p); },
  hv(p, d) { p.hv = d.v; render(p); },
  nopen(p, d) { const n = ctx.db.notifs[Number(d.i)]; if (n) { n.fresh = false; openGo(p, n.go); } },
  'open-push'(p) { phoneEl(p).querySelector('.push').classList.remove('show'); openGo(p, p.pushGo); },

  /* ---- explorar e filtros ---- */
  time(p, d) { p.F.time = d.v; p.sel = null; render(p); },
  qv(p, d) {
    const F = p.F;
    if (d.v === 'all') F.vibes.clear();
    else if (d.v === 'mine') F.vibes = new Set(user().vibes);
    else if (user().vibes.size && sameSet(F.vibes, user().vibes)) F.vibes = new Set([d.v]);
    else toggleIn(F.vibes, d.v);
    p.sel = null; render(p);
  },
  mapview(p) { p.view = p.view === 'list' ? 'map' : 'list'; render(p); },
  pin(p, d) { p.sel = d.id; refreshMap(p); field('u-card-' + d.id)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); },
  filter(p) { p.sheet = 'filter'; renderSheet(p); },
  'close-sheet'(p) { p.sheet = null; render(p); },
  'f-vibe'(p, d) { toggleIn(p.F.vibes, d.v); renderSheet(p); refreshMap(p); },
  'f-price'(p, d) { p.F.price = d.v; renderSheet(p); refreshMap(p); },
  'f-dist'(p, d) { p.F.dist = d.v; renderSheet(p); refreshMap(p); },
  'f-feat'(p, d) { toggleIn(p.F.feats, d.v); renderSheet(p); refreshMap(p); },
  'f-clear'(p) { const F = p.F; F.vibes.clear(); F.price = 'any'; F.dist = 'any'; F.feats.clear(); renderSheet(p); refreshMap(p); },
  'f-apply'(p) { p.sheet = null; p.sel = null; render(p); },

  /* ---- página do rolê ---- */
  going(p, d) {
    const U = user(), e = findEvent(d.id);
    if (U.going.has(d.id)) { U.going.delete(d.id); toast(p, 'Tirado dos seus planos'); }
    else { U.going.add(d.id); toast(p, U.prefs.remind ? 'Combinado! Lembrete 2h antes de ' + hm(e.s) : 'Salvo em Reservas, em "Vou"'); }
    renderAll();
  },
  follow(p, d) {
    const U = user(), name = ctx.db.venues[d.v].n;
    if (U.follows.has(d.v)) { U.follows.delete(d.v); toast(p, 'Você deixou de seguir ' + name); }
    else { U.follows.add(d.v); toast(p, 'Você vai saber primeiro quando ' + name + ' anunciar algo'); }
    render(p);
  },
  route(p) { toast(p, 'No app real, abre Maps, Uber, 99 ou a rota de metrô'); },
  share(p, d) {
    const e = findEvent(d.id), v = ctx.db.venues[e.v];
    copyText(p, `Bora? ${e.t} · ${v.n}, ${v.b} · ${DAY_SHORT[e.day]} ${hm(e.s)} (via RADAR)`, 'Convite copiado. Cole no grupo.');
  },
  ask(p, d) { nav(p, { t: 'chat', v: d.v }); sendUser(p, d.q); },
  quick(p, d) { sendUser(p, d.v); },
  'use-coupon'(p, d) {
    if (user().guest) { toast(p, 'Crie sua conta para reservar'); return; }
    const target = ctx.db.events.find((x) => x.v === d.v && x.res.some((o) => o.p > 0) && statusOf(x).k !== 'fim');
    if (!target) { toast(p, 'Sem evento pago para usar o cupom agora'); return; }
    const o = target.res.find((x) => x.k === 'ingresso') || target.res.find((x) => x.p > 0);
    nav(p, newDraft(target.id, o.k, d.code));
  },
  'copy-code'(p, d) { copyText(p, d.v, 'Cupom ' + d.v + ' copiado'); },

  /* ---- reserva e pagamento ---- */
  reserve(p, d) {
    if (user().guest) {
      toast(p, 'Crie sua conta para reservar. Leva 1 minuto.');
      user().signup = true; p.route = 'login'; p.stack = []; p.anim = 'in'; render(p); return;
    }
    nav(p, newDraft(d.id));
  },
  qty(p, d) { const r = top(p), max = maxGuests(optionOf(findEvent(r.id), r.opt)); r.qty = Math.max(1, Math.min(max, r.qty + Number(d.d))); render(p); },
  slot(p, d) { top(p).slot = Number(d.v); render(p); },
  'res-next'(p) { const r = top(p); r.step = 2; r.err = ''; p.anim = 'in'; render(p); },
  coupon(p) {
    const r = top(p), code = String(r.couponIn || '').trim().toUpperCase();
    const c = couponFor(code, findEvent(r.id).v);
    if (!code) r.err = 'Digite o código do cupom.';
    else if (!c) r.err = 'Esse cupom não existe ou não vale para este lugar.';
    else { r.coupon = c.code; r.err = ''; toast(p, 'Cupom aplicado: ' + c.pct + '% de desconto'); }
    render(p);
  },
  'coupon-rm'(p) { top(p).coupon = ''; render(p); },
  pay(p) {
    const r = top(p), q = quoteOf(r);
    if (r.processing) return;
    if (!q.total) { finishBooking(p, r, '—'); return; }
    if (r.method === 'pix') { r.step = 'pix'; r.pixEnd = nowSec() + PIX_EXPIRY_SECONDS; p.anim = 'in'; render(p); return; }
    r.processing = true; render(p);
    setTimeout(() => finishBooking(p, r, 'Cartão •••• 4242'), 1400);
  },
  'pix-ok'(p) {
    const r = top(p);
    if (r.processing) return;
    if (r.pixEnd <= nowSec()) { r.pixEnd = nowSec() + PIX_EXPIRY_SECONDS; toast(p, 'O código tinha expirado. Geramos outro.'); render(p); return; }
    r.processing = true; render(p);
    setTimeout(() => finishBooking(p, r, 'Pix'), 1100);
  },
  'copy-pix'(p) { const r = top(p); copyText(p, pixPayload(r, quoteOf(r).total), 'Código Pix copiado'); },
  ticket(p, d) { const R = findReservation(d.id); if (R) R.fresh = false; p.tab = 'reservas'; p.stack = []; nav(p, { t: 'ticket', rid: d.id }); },
  invite(p, d) {
    const R = findReservation(d.id), e = findEvent(R.ev);
    copyText(p, `Bora? ${e.t} no ${ctx.db.venues[e.v].n}, ${DAY_SHORT[e.day].toLowerCase()} às ${hm(R.slot)}. Reservei pelo RADAR: radar.app/r/${R.id}`, 'Convite copiado. Cole no grupo.');
  },
  'cancel-ask'(p) { p.cancelAsk = true; render(p); },
  'cancel-no'(p) { p.cancelAsk = false; render(p); },
  'cancel-yes'(p, d) {
    const R = findReservation(d.id);
    p.cancelAsk = false;
    if (!cancelReservation(R)) { toast(p, 'Essa reserva não pode mais ser cancelada'); render(p); return; }
    toast(p, R.total ? 'Cancelada. Reembolso de ' + brl(R.total) + ' a caminho.' : 'Reserva cancelada');
    renderAll();
  },
  myseg(p, d) { p.myseg = d.v; render(p); },
  rate(p, d) { if (rateVisit(d.id, Number(d.s))) toast(p, `Valeu pela avaliação! +${POINTS.review} pontos`); render(p); },

  /* ---- perfil ---- */
  'save-interests'(p) { p.hv = 'all'; ACTIONS.back(p); toast(p, 'Interesses salvos. Sua Home foi atualizada.'); },
  'pay-methods'(p) { toast(p, 'Pix e cartão de exemplo. No app real, você gerencia cartões aqui.'); },
  privacy(p) { toast(p, 'Localização só com o app aberto. Você controla tudo aqui.'); },
  logout(p) { p.route = 'welcome'; p.stack = []; p.anim = 'out'; user().guest = false; render(p); },

  /* ---- comércio ---- */
  'biz-login'(p) { p.route = 'app'; p.tab = 'painel'; p.anim = 'in'; render(p); toast(p, 'Bem-vindo ao painel do Terraço Alto'); },
  'biz-signup'(p) { toast(p, 'No app real: CNPJ ou MEI, endereço e validação pelo Instagram'); },
  btab(p, d) { p.tab = d.v; p.stack = []; p.buyErr = ''; render(p); },
  lot(p, d) { ctx.db.venues[BIZ_VENUE].lot = d.v; toast(p, 'Atualizado no app de quem sai'); renderAll(); },
  rf(p, d) { p.rf = d.v; render(p); },
  'r-ok'(p, d) { const R = findReservation(d.id); if (confirmReservation(R)) toast(p, 'Confirmada. O cliente foi avisado.'); renderAll(); },
  'r-no'(p, d) { const R = findReservation(d.id); if (declineReservation(R)) toast(p, 'Recusada. O valor volta para o cliente.'); renderAll(); },
  'r-in'(p, d) { const R = findReservation(d.id); if (checkIn(R)) toast(p, 'QR lido. Entrada registrada às ' + R.checkin); renderAll(); },
  bchat(p, d) { nav(p, { t: 'bchat', c: d.c }); },
  tpl(p, d) { sendBiz(p, d.v); },
  bcoupon(p) { sendBiz(p, '', BIZ_COUPON); },
  'rev-open'(p, d) { p.revOpen = Number(d.i); render(p); setTimeout(() => field('b-rev')?.focus(), 40); },

  /* ---- painel lateral ---- */
  mode(_, d) { setShow(d.v); },
  jump(_, d) { jump(d.v); },
  'sim-push'() { simulatePush(); },
  restart() { location.reload(); }
};

export const FORMS = {
  'u-login'(p) {
    const v = field('u-phone')?.value || '', digits = v.replace(/\D/g, '');
    user().phone = v;
    if (digits.length < 10 || digits.length > 11 || Number(digits.slice(0, 2)) < 11) return fail(p, 'Confira o número: precisa ter DDD e 8 ou 9 dígitos.');
    p.err = ''; p.route = 'otp'; p.anim = 'in'; render(p);
    setTimeout(() => field('u-otp0')?.focus(), 60);
  },
  'u-otp'(p) {
    const code = [0, 1, 2, 3].map((i) => field('u-otp' + i)?.value || '').join('');
    if (!/^\d{4}$/.test(code)) return fail(p, 'Digite os 4 números do código.');
    afterAuth(p);
  },
  'u-send'(p) { sendUser(p, field('u-msg')?.value); },
  'b-send'(p) { sendBiz(p, field('b-msg')?.value); },
  'b-rev'(p, form) {
    const text = String(field('b-rev')?.value || '').trim().slice(0, 200);
    const review = ctx.db.reviews[BIZ_VENUE][Number(form.dataset.i)];
    if (!text || !review) return;
    review.rp = text; p.revOpen = null;
    toast(p, 'Resposta publicada no perfil da casa'); renderAll();
  },
  'b-promo'(p) { buyPromo(p); },
  'b-newev'(p) {
    publishEvent(p, {
      title: field('b-ne-title')?.value, day: field('b-ne-day')?.value, time: field('b-ne-time')?.value,
      price: field('b-ne-price')?.value, vibe: field('b-ne-vibe')?.value,
      recurring: field('b-ne-rec')?.checked, withRes: field('b-ne-res')?.checked
    });
  }
};

/** Máscara (11) 98765-4321. */
function maskPhone(el) {
  const d = el.value.replace(/\D/g, '').slice(0, 11);
  let f = d;
  if (d.length > 2) f = '(' + d.slice(0, 2) + ') ' + d.slice(2);
  if (d.length > 6) f = '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
  el.value = f;
  return f;
}

export function handleInput(p, el) {
  const id = el.id;
  if (id === 'u-q') { p.F.q = el.value; p.sel = null; refreshMap(p); }
  else if (id === 'u-phone') user().phone = maskPhone(el);
  else if (id === 'u-name') user().name = el.value.trim().slice(0, 24);
  else if (/^u-otp\d$/.test(id)) {
    el.value = el.value.replace(/\D/g, '').slice(-1);
    const i = Number(id.slice(-1));
    if (el.value && i < 3) field('u-otp' + (i + 1))?.focus();
  }
  else if (id === 'u-note') top(p).note = el.value.slice(0, 80);
  else if (id === 'u-coupon') top(p).couponIn = el.value;
  else if (id === 'u-msg' || id === 'b-msg') p.draft = el.value;
  else if (id === 'b-pr-text') p.promo.text = el.value;
}

export const CHANGES = {
  ropt(p, el) { const r = top(p); r.opt = el.value; const o = optionOf(findEvent(r.id), r.opt); r.qty = Math.min(r.qty, maxGuests(o)); render(p); },
  method(p, el) { top(p).method = el.value; render(p); },
  pref(p, el) { user().prefs[el.dataset.v] = el.checked; toast(p, el.checked ? 'Aviso ligado' : 'Aviso desligado'); },
  ptype(p, el) { p.promo.type = el.value; p.bought = null; p.buyErr = ''; render(p); },
  'pr-ev'(p, el) { p.promo.ev = el.value; render(p); },
  'pr-win'(p, el) { p.promo.win = el.value; }
};
