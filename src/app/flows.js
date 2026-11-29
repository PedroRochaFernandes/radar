/**
 * Fluxos que mexem em várias coisas de uma vez: dados, as duas telas e os avisos.
 * É aqui que o celular de quem sai e o do estabelecimento conversam.
 */
import { clockNow, ctx, findEvent, findReservation, kmOf, meName, newDraft, nowMin, optionOf, quoteOf, statusOf, thread, top } from '../state.js';
import { BIZ_VENUE, DAY_SHORT, PROMO_WINDOWS, PROMOS, VIBES, offer } from '../data/catalog.js';
import { applyDefaults } from '../data/seed.js';
import { buildReservation, canCancel, canCheckIn, canTransition, RES_STATUS, reservationId } from '../domain/booking.js';
import { autoReply, lastMessage } from '../domain/chat.js';
import { placeEvent } from '../domain/events.js';
import { AUTO_CONFIRM_MS, DAILY_PUSH_LIMIT, FLASH_PROMO_MINUTES, LOYALTY_GOAL, POINTS } from '../domain/rules.js';
import { brl, money } from '../core/format.js';
import { hm } from '../core/time.js';
import { isVisible, render, renderAll, setShow, showPush, toast } from './dom.js';

const OPTION_PHRASE = { mesa: 'sua mesa', camarote: 'seu camarote', ingresso: 'seu ingresso', lista: 'seu nome na lista' };
const phrase = (k) => OPTION_PHRASE[k] || 'sua reserva';

const isUserOnChat = (venueId) => {
  const u = ctx.phones.u, t = top(u);
  return u.route === 'app' && Boolean(t) && t.t === 'chat' && t.v === venueId;
};
/** A casa está com o painel aberto e visível? Se não, o app responde por ela. */
const bizIsLive = () => ctx.phones.b.route === 'app' && isVisible(ctx.phones.b);

/* ---------- Navegação ---------- */

export function scrollKey(it) {
  if (it.t === 'ev') return 'ev-' + it.id;
  if (it.t === 'col') return 'col-' + it.k;
  if (it.t === 'res') return 'res-' + it.id + '-' + it.step;
  if (it.t === 'ticket') return 'tk-' + it.rid;
  return it.t;
}

/** Abre uma tela por cima das abas. */
export function nav(p, item) {
  if (p.route !== 'app') return;
  if (item.t === 'chat') thread(item.v, 'me').unC = 0;
  if (item.t === 'bchat') thread(BIZ_VENUE, item.c).unV = 0;
  if (item.t === 'alertas') ctx.db.user.unread = 0;
  p.stack.push(item);
  p.draft = '';
  p.cancelAsk = false;
  p.sheet = null;
  p.anim = 'in';
  delete p.scroll[scrollKey(item)];
  render(p);
  if (item.t === 'alertas') ctx.db.notifs.forEach((x) => { x.fresh = false; });
  if (item.t === 'chat' || item.t === 'bchat') render(p.id === 'u' ? ctx.phones.b : ctx.phones.u);
}

/** Destino de um aviso: uma aba ({ tab }) ou uma tela ({ t, ... }). */
export function openGo(p, go) {
  if (!go || p.route !== 'app') return;
  if (go.tab) { p.tab = go.tab; p.stack = []; p.anim = 'in'; render(p); return; }
  if (go.t === 'ticket') {
    const R = findReservation(go.rid);
    if (R) R.fresh = false;
    p.tab = 'reservas';
    p.stack = [];
  }
  nav(p, { ...go });
}

export function enterApp(p, fresh) {
  p.route = 'app'; p.tab = 'home'; p.stack = []; p.anim = 'in'; p.err = '';
  render(p);
  toast(p, fresh ? 'Pronto! Sua Home já está com a sua cara.' : 'Boa noite! Bora achar um rolê?');
  if (p.welcomed) return;
  p.welcomed = true;
  setTimeout(() => {
    const e = findEvent('e2'), st = statusOf(e);
    if (st.k === 'fim') return;
    showPush(p, { tag: 'Destaque · perto de você', t: e.t + ' · ' + st.l.toLowerCase(), b: ctx.db.venues[e.v].n + ' · lista com desconto até 23h', go: { t: 'ev', id: e.id } });
  }, 3200);
}

export function afterAuth(p) {
  const U = ctx.db.user;
  U.guest = false;
  if (U.signup) { p.route = 'onb'; p.onb = 1; p.anim = 'in'; p.err = ''; render(p); return; }
  applyDefaults(U);
  enterApp(p, false);
}

/* ---------- Avisos ---------- */

export function notifyUser(n, addToFeed = true) {
  const U = ctx.db.user;
  if (addToFeed) {
    ctx.db.notifs.forEach((x) => { x.fresh = false; });
    ctx.db.notifs.unshift({ id: 'n' + Date.now(), when: clockNow(), fresh: true, tag: n.tag, t: n.t, b: n.b, go: n.go, lime: n.lime, sp: n.sp });
    U.unread += 1;
    U.sent = Math.min(DAILY_PUSH_LIMIT, U.sent + 1);
  }
  showPush(ctx.phones.u, n);
}

export const notifyBiz = (n) => showPush(ctx.phones.b, n);

/* ---------- Conversas ---------- */

export function sendUser(p, text) {
  const t = top(p);
  const msg = String(text || '').trim().slice(0, 300);
  if (!t || t.t !== 'chat' || !msg) return;
  const venueId = t.v, T = thread(venueId, 'me'), venue = ctx.db.venues[venueId];
  T.m.push({ f: 'c', x: msg, at: clockNow() });
  p.draft = '';
  if (venueId === BIZ_VENUE) {
    T.unV += 1;
    notifyBiz({ tag: 'Nova mensagem', t: meName(), b: msg, go: { t: 'bchat', c: 'me' } });
  }
  if (!(venueId === BIZ_VENUE && bizIsLive())) {
    setTimeout(() => { T.typing = true; render(ctx.phones.u); }, 500);
    setTimeout(() => {
      T.typing = false;
      T.m.push({ f: 'v', x: autoReply(msg), at: clockNow() });
      if (venueId === BIZ_VENUE) T.unV = 0;
      if (!isUserOnChat(venueId)) {
        T.unC += 1;
        notifyUser({ tag: venue.n, t: venue.n + ' respondeu', b: lastMessage(T).x, go: { t: 'chat', v: venueId } }, false);
      }
      renderAll();
    }, 2100);
  }
  renderAll();
}

export function sendBiz(p, text, coupon) {
  const t = top(p);
  const msg = String(text || '').trim().slice(0, 300);
  if (!t || t.t !== 'bchat' || (!msg && !coupon)) return;
  const T = thread(BIZ_VENUE, t.c), U = ctx.db.user, venue = ctx.db.venues[BIZ_VENUE];
  T.m.push({ f: 'v', x: msg, cp: coupon || null, at: clockNow() });
  p.draft = '';
  if (t.c === 'me') {
    if (coupon && !U.coupons.some((c) => c.code === coupon.code)) U.coupons.push({ ...coupon, v: BIZ_VENUE });
    const reading = isUserOnChat(BIZ_VENUE);
    if (!reading) T.unC += 1;
    if (!reading || !isVisible(ctx.phones.u)) {
      notifyUser({
        tag: venue.n,
        t: coupon ? 'Você ganhou um cupom de ' + coupon.pct + '%' : venue.n + ' respondeu',
        b: coupon ? 'Use ' + coupon.code + ' no ingresso de hoje' : msg,
        go: { t: 'chat', v: BIZ_VENUE }
      }, Boolean(coupon));
    }
  } else {
    setTimeout(() => {
      T.m.push({ f: 'c', x: coupon ? 'Opa, valeu pelo cupom!' : 'Perfeito, obrigado!', at: clockNow() });
      const bt = top(ctx.phones.b);
      if (!(bt && bt.t === 'bchat' && bt.c === t.c)) T.unV += 1;
      render(ctx.phones.b);
    }, 2600);
  }
  renderAll();
}

/* ---------- Reservas ---------- */

function uniqueReservationId() {
  let id;
  do { id = reservationId(); } while (findReservation(id));
  return id;
}

/** Fecha a reserva depois do pagamento (ou direto, quando é grátis). */
export function finishBooking(p, draft, methodLabel) {
  const e = findEvent(draft.id), o = optionOf(e, draft.opt), q = quoteOf(draft), U = ctx.db.user;
  const R = buildReservation({ id: uniqueReservationId(), customer: 'me', event: e, option: o, draft, quote: q, methodLabel, at: clockNow() });
  ctx.db.reservations.unshift(R);
  if (draft.coupon) U.coupons = U.coupons.filter((c) => c.code !== draft.coupon);
  U.points += POINTS.booking;
  U.going.add(e.id);
  draft.step = 'ok';
  draft.rid = R.id;
  draft.processing = false;
  p.anim = 'in';
  render(p);
  if (e.v === BIZ_VENUE) {
    notifyBiz({
      tag: 'Nova reserva', t: `${meName()} · ${o.n} para ${R.qty}`,
      b: `${DAY_SHORT[e.day]} às ${hm(R.slot)} · ${R.total ? brl(R.total) + ' via ' + R.method : 'sem pagamento antecipado'}`,
      go: { tab: 'reservas' }
    });
    if (R.status === RES_STATUS.PENDING && !bizIsLive()) autoConfirm(R);
  } else if (R.status === RES_STATUS.PENDING) {
    autoConfirm(R);
  }
  render(ctx.phones.b);
}

/** Casas fora do painel confirmam sozinhas depois de alguns segundos (simulação). */
function autoConfirm(R) {
  setTimeout(() => {
    if (confirmReservation(R)) renderAll();
  }, AUTO_CONFIRM_MS);
}

export function confirmReservation(R) {
  if (!canTransition(R.status, RES_STATUS.CONFIRMED)) return false;
  R.status = RES_STATUS.CONFIRMED;
  if (R.cust === 'me') {
    const e = findEvent(R.ev);
    R.fresh = true;
    notifyUser({ tag: 'Reserva confirmada', t: `${ctx.db.venues[e.v].n} confirmou ${phrase(R.opt)}`, b: `${DAY_SHORT[e.day]} às ${hm(R.slot)} · ${R.qty} pessoas. Seu QR já está liberado.`, go: { t: 'ticket', rid: R.id }, lime: true });
  }
  return true;
}

export function declineReservation(R) {
  if (!canTransition(R.status, RES_STATUS.DECLINED)) return false;
  R.status = RES_STATUS.DECLINED;
  if (R.cust === 'me') {
    const e = findEvent(R.ev);
    notifyUser({ tag: 'Reserva', t: ctx.db.venues[e.v].n + ' não conseguiu confirmar', b: R.total ? 'Os ' + brl(R.total) + ' voltam para você. Que tal a lista?' : 'Tente outro horário ou a lista.', go: { t: 'ev', id: e.id } });
  }
  return true;
}

export function checkIn(R) {
  if (!canCheckIn(R)) return false;
  R.checkin = clockNow();
  if (R.cust === 'me') {
    const U = ctx.db.user, v = findEvent(R.ev).v;
    U.points += POINTS.checkin;
    U.loyalty[v] = Math.min(LOYALTY_GOAL, (U.loyalty[v] || 0) + 1);
    const left = LOYALTY_GOAL - U.loyalty[v];
    notifyUser({ tag: 'Check-in', t: `Entrada feita no ${ctx.db.venues[v].n}. +${POINTS.checkin} pontos`, b: left ? `Faltam ${left} entradas para o drink por conta da casa.` : 'Seu drink por conta da casa está liberado!', go: { tab: 'perfil' }, lime: true });
  }
  return true;
}

export function cancelReservation(R) {
  if (!canCancel(R)) return false;
  R.status = RES_STATUS.CANCELLED;
  const e = findEvent(R.ev);
  if (e.v === BIZ_VENUE && R.cust === 'me') {
    notifyBiz({ tag: 'Cancelamento', t: meName() + ' cancelou a reserva', b: optionOf(e, R.opt).n + ' · ' + R.qty + ' pessoas', go: { tab: 'reservas' } });
  }
  return true;
}

export function rateVisit(pastId, stars) {
  const x = ctx.db.past.find((y) => y.id === pastId);
  if (!x || x.rated) return false;
  x.rated = Math.max(1, Math.min(5, stars));
  ctx.db.user.points += POINTS.review;
  return true;
}

/* ---------- Comércio ---------- */

export function buyPromo(p) {
  const pr = p.promo, conf = PROMOS[pr.type], biz = ctx.db.biz, U = ctx.db.user;
  const mine = ctx.db.events.filter((e) => e.v === BIZ_VENUE && statusOf(e).k !== 'fim');
  const e = mine.find((x) => x.id === pr.ev) || mine[0];
  if (!e) { p.buyErr = 'Publique um evento na Agenda antes de promover.'; render(p); return; }
  if (biz.credits < conf.p) { p.buyErr = 'Saldo insuficiente: faltam ' + money(conf.p - biz.credits) + '. Adicione créditos via Pix para continuar.'; render(p); return; }
  biz.credits -= conf.p;
  p.buyErr = '';
  const window = PROMO_WINDOWS[pr.win].toLowerCase();
  const text = String(pr.text || '').trim().slice(0, 60);
  if (pr.type === 'destaque') {
    e.dest = true;
    p.bought = `Destaque ativo para "${e.t}" em ${window}. O pino já aparece maior no mapa.`;
  } else if (pr.type === 'seguidores') {
    p.bought = `Aviso enviado para quem segue a casa, em ${window}.`;
    if (U.follows.has(BIZ_VENUE) && U.prefs.sponsored) notifyUser({ tag: ctx.db.venues[BIZ_VENUE].n, t: e.t, b: text || e.t, go: { t: 'ev', id: e.id }, sp: true });
  } else {
    e.promo = { txt: text || 'Oferta relâmpago', end: nowMin() + FLASH_PROMO_MINUTES };
    p.bought = 'Relâmpago no ar por 2 horas, com contagem regressiva na Home de quem sai.';
    if (U.prefs.sponsored) notifyUser({ tag: 'Relâmpago · ' + ctx.db.venues[BIZ_VENUE].n, t: e.promo.txt, b: e.t + ' · acaba em 2h', go: { t: 'ev', id: e.id }, sp: true });
  }
  toast(p, 'Pago com créditos');
  renderAll();
}

/** Publica um evento criado no painel. Devolve false se os dados não fazem sentido. */
export function publishEvent(p, data) {
  const [h, m] = String(data.time || '22:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) { toast(p, 'Confira o horário'); return false; }
  const day = ['sex', 'sab', 'dom'].includes(data.day) ? data.day : 'sab';
  let start = h * 60 + m;
  if (start < 360) start += 1440;
  if (day === 'sex' && start + 240 <= nowMin()) { toast(p, 'Esse horário já passou hoje'); return false; }
  const price = Math.max(0, Math.min(500, Math.round(Number(data.price) || 0)));
  const U = ctx.db.user;
  const e = {
    id: 'x' + Date.now().toString(36), t: String(data.title || '').trim().slice(0, 40) || 'Evento novo',
    v: BIZ_VENUE, vibe: VIBES[data.vibe] ? data.vibe : 'eletronica', day, s: start, e: start + 300, p: price, g: 0,
    d: 'Evento publicado agora pelo Terraço Alto no painel da casa.', tags: ['Novo'], recurring: Boolean(data.recurring),
    res: data.withRes ? [offer.lista('Entrada com desconto com nome na lista'), ...(price ? [offer.ingresso(price)] : [])] : []
  };
  placeEvent(e, ctx.db.venues, ctx.db.placed);
  ctx.db.events.push(e);
  if (U.follows.has(BIZ_VENUE) && U.prefs.follow) {
    notifyUser({ tag: 'Lugar que você segue', t: ctx.db.venues[BIZ_VENUE].n + ' anunciou ' + e.t, b: statusOf(e).l + ' · ' + money(e.p), go: { t: 'ev', id: e.id } });
  }
  p.promo.ev = e.id;
  toast(p, 'Publicado. Já está no mapa e na Home.');
  renderAll();
  return true;
}

/* ---------- Utilidades ---------- */

export function copyText(p, text, okMessage) {
  const fallback = () => toast(p, text);
  try {
    navigator.clipboard.writeText(text).then(() => toast(p, okMessage), fallback);
  } catch {
    fallback();
  }
}

/** Atalhos do painel lateral para cair direto numa tela da demo. */
export function jump(where) {
  const { u, b } = ctx.phones, U = ctx.db.user;
  const userApp = () => {
    if (u.route !== 'app') { applyDefaults(U); U.guest = false; u.route = 'app'; u.welcomed = true; }
    u.sheet = null;
    u.stack = [];
  };
  switch (where) {
    case 'welcome': u.route = 'welcome'; u.stack = []; setShow('u'); break;
    case 'interests': u.route = 'onb'; u.onb = 2; u.stack = []; setShow('u'); break;
    case 'home': userApp(); u.tab = 'home'; setShow('u'); break;
    case 'map': userApp(); u.tab = 'mapa'; u.view = 'map'; u.sheet = 'filter'; setShow('u'); break;
    case 'reserve': userApp(); u.tab = 'home'; u.stack = [{ t: 'ev', id: 'e2' }, newDraft('e2', 'camarote')]; setShow('u'); break;
    case 'chat': userApp(); u.tab = 'chat'; u.stack = [{ t: 'chat', v: BIZ_VENUE }]; thread(BIZ_VENUE, 'me').unC = 0; setShow('u'); break;
    case 'biz': b.route = 'app'; b.tab = 'painel'; b.stack = []; setShow('b'); break;
    default: return;
  }
  u.anim = 'in';
  b.anim = 'in';
  u.err = '';
  renderAll();
}

export function simulatePush() {
  if (ctx.phones.u.route !== 'app') jump('home');
  setShow('u');
  const e = findEvent('e7'), st = statusOf(e);
  if (st.k === 'fim') return;
  notifyUser({ tag: 'Perto de você agora', t: `Forró ${st.k === 'agora' ? 'rolando agora' : st.l.toLowerCase()} a ${kmOf(e)} km`, b: ctx.db.venues[e.v].n + ' · aula grátis para iniciantes às 22h', go: { t: 'ev', id: e.id }, lime: true });
  render(ctx.phones.u);
}
