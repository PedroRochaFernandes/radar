/** Ações de entrada, primeiros passos, perfil e conta. */
import { S } from '../../state.js';
import { post, put } from '../../api.js';
import { $, askNotifications, closeStream, field, loadData, nav, openPush, render, store, toast } from '../runtime.js';

const toggleIn = (set, v) => (set.has(v) ? set.delete(v) : set.add(v));

export const accountActions = {
  back(d) { if (nav.count > 0) history.back(); else location.hash = d.to || '#/'; },
  guest() { store.set('radar.welcome', '1'); location.hash = '#/'; },
  'demo-login'(d) { field('l-email').value = d.v; field('l-pass').value = 'radar-demo'; $('form[data-f="login"]').requestSubmit(); },
  'toggle-pass'(d) { const i = field(d.v); if (!i) return; i.type = i.type === 'password' ? 'text' : 'password'; },

  'vibe-t'(d) { toggleIn(S.ui.onb.vibes, d.v); S.ui.err = ''; render(); },
  'bairro-t'(d) { toggleIn(S.ui.onb.bairros, d.v); render(); },
  budget(d) { S.ui.onb.budget = d.v; render(); },
  'onb-next'(d) {
    if (d.step === '1' && S.ui.onb.vibes.size < 3) { S.ui.err = 'Escolha pelo menos 3 vibes para montar sua Home.'; render(); return; }
    S.ui.err = '';
    location.hash = '#/comecar/' + (Number(d.step) + 1);
  },
  async 'onb-finish'(d) {
    if (d.v === '1') await askNotifications();
    const o = S.ui.onb;
    await put('/me', { vibes: [...o.vibes], bairros: [...o.bairros], budget: o.budget, onboarded: true, prefs: d.v === '1' ? {} : { follow: false, area: false, sponsored: false } });
    await loadData();
    toast('Pronto! Sua Home já está com a sua cara.');
    location.hash = S.ui.after && !S.ui.after.includes('comecar') ? S.ui.after : '#/';
    S.ui.after = null;
  },
  async 'save-interests'() {
    const o = S.ui.onb;
    await put('/me', { vibes: [...o.vibes], bairros: [...o.bairros], budget: o.budget });
    S.ui.hv = 'all';
    await loadData();
    toast('Interesses salvos. Sua Home foi atualizada.');
    location.hash = '#/perfil';
  },

  async 'notif-permission'() { await askNotifications(); render(); },
  async install() { const p = S.ui.install; if (!p) return; p.prompt(); await p.userChoice.catch(() => {}); S.ui.install = null; render(); },
  async logout() {
    await post('/auth/logout');
    closeStream();
    S.ui.draft = null;
    await loadData();
    location.hash = '#/boas-vindas';
  },
  'open-push'() { openPush(); },
  'delete-ask'() { S.ui.confirmDelete = true; render(); },
  'delete-cancel'() { S.ui.confirmDelete = false; render(); }
};
