/** Ações do painel da casa. */
import { S } from '../../state.js';
import { del, post, put } from '../../api.js';
import { el, field, nav, reload, render, startScan, toast } from '../runtime.js';
import { normalizeCode } from '../../../../shared/booking.js';
import { brl } from '../../../../shared/format.js';

export async function sendVenueMessage(userId, body, coupon = false) {
  await post('/venue/messages', { userId, body, coupon });
  S.ui.chatDraft = '';
  if (coupon) toast('Cupom enviado');
  await reload();
}

export async function doCheckin(raw) {
  const code = normalizeCode(raw);
  if (!code) {
    S.ui.lastCheckin = { ok: false, customer: '', message: 'Código inválido. Ele tem o formato R-XXXXXX.' };
    render();
    return;
  }
  try {
    const r = await post('/venue/checkin', { code });
    S.ui.lastCheckin = { ok: true, customer: r.customer, message: `${r.offer} · ${r.guests} ${r.guests === 1 ? 'pessoa' : 'pessoas'} · ${r.code}` };
    if (navigator.vibrate) navigator.vibrate(80);
  } catch (err) {
    S.ui.lastCheckin = { ok: false, customer: '', message: err.message };
  }
  if (nav.route.name !== 'panelRes') location.hash = '#/painel/reservas';
  await reload();
}

const scrollTop = () => { const b = el.screen.querySelector('.body'); if (b) b.scrollTop = 0; };

export const ownerActions = {
  async crowd(d) { await put('/venue', { crowd: d.v }); toast('Atualizado no app de quem sai'); await reload(); },
  'rev-open'(d) { S.ui.revOpen = Number(d.v); render(); const f = field('rev-reply'); if (f) f.focus(); },
  rf(d) { S.ui.rf = d.v; render(); },
  async 'r-confirm'(d) { await post(`/venue/reservations/${d.v}/confirm`); toast('Confirmada. O cliente foi avisado.'); await reload(); },
  async 'r-decline'(d) { await post(`/venue/reservations/${d.v}/decline`); toast('Recusada. O valor volta para o cliente.'); await reload(); },
  async 'r-checkin'(d) { await doCheckin(d.v); },
  scan() { startScan(doCheckin); },
  async tpl(d) { await sendVenueMessage(Number(nav.route.params.userId), d.v); },
  async 'send-coupon'() { await sendVenueMessage(Number(nav.route.params.userId), '', true); },
  'event-cancel'(d) {
    if (nav.route.name !== 'panelAgenda') { location.hash = '#/painel/agenda'; setTimeout(() => { S.ui.cancelEvent = Number(d.v); render(); scrollTop(); }, 0); return; }
    S.ui.cancelEvent = Number(d.v); render(); scrollTop();
  },
  'event-cancel-no'() { S.ui.cancelEvent = null; render(); },
  async 'event-cancel-yes'(d) {
    const r = await del('/venue/events/' + d.v);
    S.ui.cancelEvent = null;
    toast(r.cancelledReservations ? `Evento cancelado. ${r.cancelledReservations} ${r.cancelledReservations === 1 ? 'reserva avisada' : 'reservas avisadas'} e reembolsadas.` : 'Evento cancelado.');
    if (nav.route.name !== 'panelAgenda') location.hash = '#/painel/agenda';
    await reload();
  },
  async 'credits-buy'(d) {
    await post('/venue/credits', { amountCents: Number(d.v) });
    await reload();
    scrollTop();
  },
  async 'credits-sim'(d) {
    const { order } = await post(`/venue/credits/${d.v}/simulate`);
    toast(`${brl(order.amountCents)} em créditos adicionados`);
    await reload();
  }
};
