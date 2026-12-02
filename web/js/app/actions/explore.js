/** Ações da Home, do Explorar e da página do rolê (seguir, "vou", compartilhar). */
import { S, eventById, isUser, now, venueById } from '../../state.js';
import { del, post } from '../../api.js';
import { closeSheet, nav, needLogin, openSheet, reload, render, renderSheet, shareOrCopy, toast, updateExplore } from '../runtime.js';
import { hm, nightLabel } from '../../../../shared/time.js';

const toggleIn = (set, v) => (set.has(v) ? set.delete(v) : set.add(v));

export const exploreActions = {
  hv(d) { S.ui.hv = d.v; render(); },
  filter() { openSheet('filter'); },
  'close-sheet'() { const wasFilter = nav.sheet === 'filter'; closeSheet(); if (wasFilter && nav.route.name === 'explore') render(); },
  locate() {
    if (!navigator.geolocation) { toast('Este aparelho não informa a localização.', true); return; }
    toast('Buscando sua localização…');
    navigator.geolocation.getCurrentPosition((pos) => {
      S.origin = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'você' };
      S.located = true;
      S.ui.mapView = { center: [pos.coords.latitude, pos.coords.longitude], zoom: 14 };
      render();
      toast('Mostrando o que está perto de você');
    }, () => toast('Não deu para pegar sua localização. Usando a Av. Paulista.', true), { timeout: 8000, maximumAge: 300000 });
  },
  mapview() { S.ui.view = S.ui.view === 'list' ? 'map' : 'list'; render(); },
  time(d) { S.ui.F.time = d.v; S.ui.sel = null; render(); },
  qv(d) {
    const F = S.ui.F, mine = new Set(S.me ? S.me.vibes : []);
    if (d.v === 'all') F.vibes.clear();
    else if (d.v === 'mine') F.vibes = new Set(mine);
    else if (mine.size && F.vibes.size === mine.size && [...F.vibes].every((x) => mine.has(x))) F.vibes = new Set([d.v]);
    else toggleIn(F.vibes, d.v);
    S.ui.sel = null;
    render();
  },
  'f-vibe'(d) { toggleIn(S.ui.F.vibes, d.v); renderSheet(); updateExplore(); },
  'f-price'(d) { S.ui.F.price = d.v; renderSheet(); updateExplore(); },
  'f-dist'(d) { S.ui.F.dist = d.v; renderSheet(); updateExplore(); },
  'f-feat'(d) { toggleIn(S.ui.F.feats, d.v); renderSheet(); updateExplore(); },
  'f-clear'() { const F = S.ui.F; F.vibes.clear(); F.price = 'any'; F.dist = 'any'; F.feats.clear(); F.q = ''; renderSheet(); updateExplore(); },

  async share(d) {
    const e = eventById(d.id), v = venueById(e.venueId);
    await shareOrCopy('RADAR', `Bora? ${e.title} no ${v.name}, ${nightLabel(e.startsAt, now()).toLowerCase()} às ${hm(e.startsAt)}.`, `${location.origin}/#/role/${e.id}`);
  },
  async follow(d) {
    if (!isUser()) return needLogin();
    const id = Number(d.v), on = !S.follows.has(id), v = venueById(id);
    if (on) { await post('/follows/' + id); S.follows.add(id); toast(`Você vai saber primeiro quando ${v.name} anunciar algo`); }
    else { await del('/follows/' + id); S.follows.delete(id); toast(`Você deixou de seguir ${v.name}`); }
    render();
  },
  async going(d) {
    if (!isUser()) return needLogin();
    const id = Number(d.id), on = !S.going.has(id), e = eventById(id);
    if (on) { await post('/going/' + id); toast(S.me.prefs.remind ? `Combinado! A gente te lembra antes das ${hm(e.startsAt)}` : 'Salvo em Reservas'); }
    else { await del('/going/' + id); toast('Tirado dos seus planos'); }
    await reload();
  }
};
