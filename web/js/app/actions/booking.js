/** Ações de reserva, pagamento, ingresso, avaliação e conversa com a casa. */
import { S, couponFor, eventById, guestLimit, isUser, newDraft, now, offerOf, quoteOf, reservationByCode, statusOf, venueById } from '../../state.js';
import { post } from '../../api.js';
import { copyText, download, loadData, nav, needLogin, reload, render, shareOrCopy, toast } from '../runtime.js';
import { OFFER_KINDS } from '../../../../shared/catalog.js';
import { brl } from '../../../../shared/format.js';
import { HOUR, hm, nightLabel } from '../../../../shared/time.js';
import { reservationIcs } from '../../ui/ics.js';

export async function sendMessage(venueId, body) {
  if (!isUser()) return needLogin();
  await post('/messages', { venueId, body });
  S.ui.chatDraft = '';
  await reload();
}

export const bookingActions = {
  reserve(d) {
    if (!isUser()) return needLogin('Crie uma conta ou entre para reservar.');
    const e = eventById(d.id);
    if (!e) return;
    const firstOpen = e.offers.find((o) => o.spotsLeft !== 0) || e.offers[0];
    S.ui.draft = newDraft(e.id, d.offer || firstOpen.kind, d.coupon || '');
    if (location.hash === '#/reservar/' + e.id) render(); else location.hash = '#/reservar/' + e.id;
  },
  resume(d) {
    const R = reservationByCode(d.v);
    if (R) S.ui.draft = { ...newDraft(R.eventId, R.offer), code: R.code };
  },
  guests(d) {
    const dr = S.ui.draft, max = guestLimit(offerOf(eventById(dr.eventId), dr.offer));
    dr.guests = Math.max(1, Math.min(max, dr.guests + Number(d.d)));
    render();
  },
  slot(d) { S.ui.draft.arrivalAt = Number(d.v); render(); },
  'draft-next'() {
    const dr = S.ui.draft, o = offerOf(eventById(dr.eventId), dr.offer);
    if (!dr.arrivalAt) return;
    if (o.spotsLeft === 0) { toast('Essa forma de entrar esgotou. Escolha outra.', true); return; }
    dr.step = 2; dr.err = '';
    render({ nav: true });
  },
  'draft-back'() { const dr = S.ui.draft; if (dr && dr.step === 2) { dr.step = 1; dr.err = ''; render(); } else if (nav.count > 0) history.back(); else location.hash = '#/'; },
  coupon() {
    const dr = S.ui.draft, code = String(dr.couponIn || '').trim().toUpperCase();
    const c = couponFor(code, eventById(dr.eventId).venueId);
    if (!code) dr.err = 'Digite o código do cupom.';
    else if (!c) dr.err = 'Esse cupom não existe, já foi usado ou não vale nesta casa.';
    else { dr.coupon = c.code; dr.err = ''; toast(`Cupom aplicado: ${c.pct}% de desconto`); }
    render();
  },
  'coupon-pick'(d) { S.ui.draft.couponIn = d.v; bookingActions.coupon(); },
  'coupon-rm'() { S.ui.draft.coupon = ''; render(); },
  async pay() {
    const dr = S.ui.draft;
    if (dr.busy) return;
    dr.busy = true; dr.err = ''; render();
    try {
      const q = quoteOf(dr);
      const { reservation } = await post('/reservations', { eventId: dr.eventId, offer: dr.offer, guests: dr.guests, arrivalAt: dr.arrivalAt, note: dr.note, coupon: dr.coupon || undefined, method: q.total ? dr.method : undefined });
      dr.code = reservation.code;
      await loadData();
    } catch (err) {
      dr.err = err.message;
      await loadData().catch(() => {});
    } finally {
      dr.busy = false;
      render({ nav: Boolean(dr.code) });
    }
  },
  async 'pix-sim'(d) { await post(`/payments/${d.id}/simulate`); await reload(); },
  copy(d) { copyText(d.v, d.ok || 'Copiado'); },
  async invite(d) {
    const R = reservationByCode(d.v), v = venueById(R.event.venueId);
    await shareOrCopy('RADAR', `Bora? ${R.event.title} no ${v ? v.name : ''}, ${nightLabel(R.arrivalAt, now()).toLowerCase()} às ${hm(R.arrivalAt)}. Reservei pelo RADAR.`, `${location.origin}/#/role/${R.eventId}`);
  },
  calendar(d) {
    const R = reservationByCode(d.v), v = venueById(R.event.venueId);
    download(`radar-${R.code}.ics`, 'text/calendar', reservationIcs({
      code: R.code, title: R.event.title, venue: v ? v.name : 'RADAR', address: v ? v.address : '',
      startsAt: R.arrivalAt, endsAt: Math.min(R.event.endsAt, R.arrivalAt + 4 * HOUR), guests: R.guests, offer: OFFER_KINDS[R.offer]?.name || R.offer
    }));
    toast('Arquivo da agenda baixado. Abra para salvar no calendário.');
  },
  myseg(d) { S.ui.myseg = d.v; render(); },
  'cancel-ask'() { S.ui.cancelAsk = true; render(); },
  'cancel-no'() { S.ui.cancelAsk = false; render(); },
  async 'cancel-yes'(d) {
    const r = await post(`/reservations/${d.v}/cancel`);
    S.ui.cancelAsk = false;
    toast(r.refundedCents ? `Cancelada. ${brl(r.refundedCents)} voltam para você.` : 'Reserva cancelada');
    await reload();
  },
  star(d) { S.ui.review.stars = Number(d.v); render(); },

  async ask(d) {
    if (!isUser()) return needLogin();
    location.hash = '#/conversa/' + d.v;
    await sendMessage(Number(d.v), d.q);
  },
  async quick(d) { await sendMessage(Number(nav.route.params.venueId), d.v); },
  'use-coupon'(d) {
    const e = S.events.find((x) => x.venueId === Number(d.v) && x.offers.some((o) => o.priceCents > 0 && o.spotsLeft !== 0) && statusOf(x).k !== 'fim');
    if (!e) { toast('Essa casa não tem evento pago com reserva agora. O cupom fica guardado no seu perfil.', true); return; }
    const o = e.offers.find((x) => x.kind === 'ingresso' && x.spotsLeft !== 0) || e.offers.find((x) => x.priceCents > 0 && x.spotsLeft !== 0);
    bookingActions.reserve({ id: e.id, offer: o.kind, coupon: d.code });
  }
};
