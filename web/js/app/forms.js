/** O que cada formulário (data-f) envia e o que cada campo com data-ch faz ao mudar. */
import { S, eventById, guestLimit, offerOf } from '../state.js';
import { del, post, put } from '../api.js';
import { afterAuth, closeStream, el, field, loadData, reload, render, toast } from './runtime.js';
import { sendMessage } from './actions/booking.js';
import { doCheckin, sendVenueMessage } from './actions/owner.js';
import { movePick } from '../map.js';
import { BAIRROS } from '../../../shared/catalog.js';
import { DAY, spTime } from '../../../shared/time.js';

const scrollTop = () => { const b = el.screen.querySelector('.body'); if (b) b.scrollTop = 0; };
const cents = (v) => Math.round(Number(String(v || '0').replace(',', '.')) * 100);
const checked = (cls) => [...document.querySelectorAll(`.${cls}:checked`)].map((i) => i.value);
const tags = (v) => String(v || '').split(',').map((t) => t.trim()).filter(Boolean);

/** Lê data + início + fim dos campos de um formulário de evento. Fim antes do início = vira a noite. */
function readTimes(prefix) {
  const [y, mo, dd] = field(prefix + '-date').value.split('-').map(Number);
  const [sh, sm] = field(prefix + '-start').value.split(':').map(Number);
  const [eh, em] = field(prefix + '-end').value.split(':').map(Number);
  if (![y, mo, dd, sh, sm, eh, em].every(Number.isFinite)) return null;
  const startsAt = spTime(y, mo, dd, sh, sm);
  let endsAt = spTime(y, mo, dd, eh, em);
  if (endsAt <= startsAt) endsAt += DAY;
  return { startsAt, endsAt };
}
const capOf = (v) => { const n = Math.floor(Number(v)); return v === '' || !Number.isFinite(n) || n <= 0 ? null : n; };

export const FORMS = {
  async login() {
    await post('/auth/login', { email: field('l-email').value, password: field('l-pass').value });
    await afterAuth();
  },
  async signup(form) {
    await post('/auth/signup', { name: field('s-name').value, email: field('s-email').value, password: field('s-pass').value, role: form.dataset.role });
    S.ui.onb = { vibes: new Set(), bairros: new Set(), budget: '60' };
    await afterAuth();
  },
  async forgot() {
    const r = await post('/auth/forgot', { email: field('f-email').value });
    S.ui.forgotSent = { email: field('f-email').value.trim(), devLink: r.devLink || null };
    render();
  },
  async reset(form) {
    const pass = field('r-pass').value, again = field('r-pass2').value;
    if (pass !== again) { toast('As duas senhas não são iguais.', true); return; }
    await post('/auth/reset', { token: form.dataset.token, password: pass });
    toast('Senha nova salva. Você já está dentro.');
    await afterAuth();
  },
  async 'account-name'() {
    await put('/me', { name: field('a-name').value });
    await loadData();
    toast('Nome atualizado');
    render();
  },
  async 'account-password'(form) {
    await put('/me/password', { current: field('a-cur').value, next: field('a-new').value });
    form.reset();
    toast('Senha trocada. Saímos dos outros aparelhos.');
  },
  async 'account-delete'() {
    await del('/me', { password: field('a-del').value });
    closeStream();
    S.ui.confirmDelete = false;
    S.ui.draft = null;
    await loadData();
    toast('Sua conta foi apagada. Até a próxima.');
    location.hash = '#/boas-vindas';
  },
  async review(form) {
    if (!S.ui.review.stars) { toast('Escolha de 1 a 5 estrelas.', true); return; }
    await post('/reviews', { code: form.dataset.code, stars: S.ui.review.stars, body: field('review-body').value });
    S.ui.review.stars = 0;
    toast('Valeu pela avaliação! +20 pontos');
    await reload();
  },
  async send(form) { const body = field('msg').value.trim(); if (body) await sendMessage(Number(form.dataset.venue), body); },
  async 'venue-send'(form) { const body = field('msg').value.trim(); if (body) await sendVenueMessage(Number(form.dataset.user), body); },
  async checkin() { await doCheckin(field('checkin-code').value); },
  async 'venue-new'() {
    const d = S.ui.venueDraft;
    await post('/venue', {
      name: field('v-name').value, bairro: field('v-bairro').value, vibe: field('v-vibe').value, address: field('v-address').value,
      lat: d.lat, lng: d.lng, about: field('v-about').value, transit: field('v-transit').value, feats: checked('v-feat')
    });
    S.ui.venueDraft = null;
    await loadData();
    toast('Sua casa está no RADAR! Agora publique o primeiro evento.');
    location.hash = '#/painel/agenda';
  },
  async 'venue-edit'() {
    await put('/venue', { address: field('ve-address').value, about: field('ve-about').value, transit: field('ve-transit').value, feats: checked('ve-feat') });
    await loadData();
    toast('Dados da casa salvos');
    location.hash = '#/painel';
  },
  async promo() {
    const pr = S.ui.promo;
    const r = await post('/venue/promos', { type: pr.type, eventId: Number(field('p-event').value), text: pr.text });
    S.ui.promoDone = pr.type === 'destaque' ? 'Destaque ativo até o fim do evento. O pino já aparece maior no mapa.'
      : `Aviso entregue para ${r.reached} ${r.reached === 1 ? 'pessoa' : 'pessoas'}.${pr.type === 'relampago' ? ' A oferta aparece na Home por 2 horas.' : ''}`;
    pr.text = '';
    await reload();
  },
  async 'event-new'(form) {
    const t = readTimes('ne');
    if (!t) { toast('Confira a data e os horários.', true); return; }
    const val = (cls, k) => { const i = document.querySelector(`.${cls}[data-k="${k}"]`); return i ? i.value : ''; };
    const offers = checked('ne-offer').map((kind) => ({
      kind, about: val('ne-about', kind), priceCents: cents(val('ne-price', kind)), maxGuests: Number(val('ne-max', kind) || 0), capacity: capOf(val('ne-cap', kind))
    }));
    await post('/venue/events', {
      title: field('ne-title').value, vibe: field('ne-vibe').value, ...t,
      priceCents: cents(field('ne-price').value), about: field('ne-about').value, tags: tags(field('ne-tags').value), offers
    });
    form.reset();
    toast('Publicado. Já está no mapa e avisamos quem segue a casa.');
    await reload();
    scrollTop();
  },
  async 'event-edit'(form) {
    const id = Number(form.dataset.id);
    const body = { title: field('ee-title').value, vibe: field('ee-vibe').value, about: field('ee-about').value, tags: tags(field('ee-tags').value), priceCents: cents(field('ee-price').value) };
    if (field('ee-date')) {
      const t = readTimes('ee');
      if (!t) { toast('Confira a data e os horários.', true); return; }
      Object.assign(body, t);
    }
    const caps = {};
    document.querySelectorAll('.ee-cap').forEach((i) => { caps[i.dataset.k] = capOf(i.value); });
    if (Object.keys(caps).length) body.capacities = caps;
    await put('/venue/events/' + id, body);
    toast('Evento atualizado. Já aparece assim no mapa e na Home.');
    await loadData();
    location.hash = '#/painel/agenda';
  },
  async 'review-reply'(form) {
    await post(`/venue/reviews/${form.dataset.id}/reply`, { reply: field('rev-reply').value });
    S.ui.revOpen = null;
    toast('Resposta publicada');
    await reload();
  }
};

export const CHANGES = {
  offer(t) {
    const dr = S.ui.draft;
    dr.offer = t.value;
    dr.guests = Math.min(dr.guests, guestLimit(offerOf(eventById(dr.eventId), dr.offer)));
    render();
  },
  method(t) { S.ui.draft.method = t.value; render(); },
  async pref(t) { await put('/me', { prefs: { [t.dataset.v]: t.checked } }); await loadData(); toast(t.checked ? 'Aviso ligado' : 'Aviso desligado'); },
  ptype(t) { S.ui.promo.type = t.value; S.ui.promoDone = null; render(); },
  'p-event'(t) { S.ui.promo.eventId = Number(t.value); render(); },
  'v-bairro'(t) { const c = BAIRROS[t.value]; S.ui.venueDraft.bairro = t.value; if (c) movePick(c.lat, c.lng); }
};
