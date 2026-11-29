/**
 * "Banco" em memória do protótipo.
 * createDb() devolve uma cópia nova e independente a cada chamada: o catálogo fixo nunca é alterado.
 */
import { EVENTS, REVIEWS, VENUES } from './catalog.js';
import { placeEvent } from '../domain/events.js';

export const DEFAULT_VIBES = ['samba', 'eletronica', 'boteco', 'jazz'];
export const DEFAULT_BAIRROS = ['Pinheiros', 'Vila Madalena'];

/** Preenche interesses padrão para quem entra sem fazer o cadastro completo. */
export function applyDefaults(user) {
  if (!user.vibes.size) DEFAULT_VIBES.forEach((v) => user.vibes.add(v));
  if (!user.bairros.size) DEFAULT_BAIRROS.forEach((b) => user.bairros.add(b));
  return user;
}

export function createDb() {
  const venues = structuredClone(VENUES);
  const placed = {};
  const events = structuredClone(EVENTS).map((e) => placeEvent(e, venues, placed));

  const threads = {};
  const thread = (v, c, m, unread = {}) => {
    threads[v + '|' + c] = { v, c, m, unC: unread.c || 0, unV: unread.v || 0, typing: false };
  };
  thread('v6', 'me', [
    { f: 'c', x: 'Oi! O karaokê de hoje tem limite de músicas por pessoa?', at: '19:02' },
    { f: 'v', x: 'Oi! São duas músicas por pessoa na primeira rodada, depois liberamos. Te esperamos!', at: '19:10' }
  ]);
  thread('v2', 'me', [
    { f: 'v', x: 'Oi! Vimos que você segue a casa. Hoje tem lista com desconto até 23h, é só reservar pelo app.', at: '20:15' }
  ], { c: 1 });
  thread('v2', 'Lucas M.', [
    { f: 'c', x: 'Boa noite! Fiz reserva de camarote pra 8. Dá pra levar um bolo de aniversário?', at: '20:48' }
  ], { v: 1 });
  thread('v2', 'Camila R.', [
    { f: 'c', x: 'A lista vale pra quem chegar 23h10?', at: '21:20' },
    { f: 'v', x: 'Vale até 23h em ponto, mas se o nome estiver na lista seguramos 15 minutos.', at: '21:22' }
  ]);

  return {
    venues,
    events,
    placed,
    reviews: structuredClone(REVIEWS),
    user: {
      name: '', phone: '', signup: true, guest: false,
      vibes: new Set(), bairros: new Set(), budget: '60', days: new Set(['sex', 'sab']),
      points: 420, going: new Set(), follows: new Set(['v6', 'v2']),
      coupons: [{ code: 'RADAR10', d: '10% na sua primeira reserva paga', pct: 10, v: null }],
      loyalty: { v2: 2, v1: 4 },
      unread: 1, sent: 2,
      prefs: { follow: true, remind: true, area: true, near: false, sponsored: true, quiet: true }
    },
    notifs: [
      { id: 'n1', when: '21:32', tag: 'Lugar que você segue', t: 'Bar Lilás confirmou o karaokê de hoje', b: 'Começa às 22h30 · Baixo Augusta · entrada grátis', go: { t: 'ev', id: 'e6' }, fresh: true },
      { id: 'n2', when: '18:00', tag: 'Seu alerta de samba', t: 'Samba de graça hoje na Vila Madalena', b: 'Samba da Laje rola das 20h à 1h', go: { t: 'ev', id: 'e1' }, lime: true },
      { id: 'n3', when: 'Ontem', tag: 'Resumo da semana', t: 'Seu fim de semana no RADAR', b: '12 rolês que combinam com as suas vibes', go: { tab: 'home' } }
    ],
    reservations: [
      { id: 'R-2K9P', cust: 'Lucas M.', ev: 'e2', opt: 'camarote', qty: 8, slot: 1380, note: 'Aniversário! Dá pra levar bolo?', total: 162, method: 'Pix', status: 'pendente', at: '20:46' },
      { id: 'R-7QX4', cust: 'Camila R.', ev: 'e2', opt: 'ingresso', qty: 2, slot: 1350, note: '', total: 86.4, method: 'Cartão', status: 'confirmada', at: '19:12' },
      { id: 'R-3MZ8', cust: 'Grupo do Rafa', ev: 'e2', opt: 'lista', qty: 5, slot: 1320, note: '', total: 0, method: 'Na porta', status: 'confirmada', checkin: '21:58', at: '18:30' },
      { id: 'R-9TT2', cust: 'Júlia S.', ev: 'e11', opt: 'ingresso', qty: 2, slot: 1020, note: '', total: 75.6, method: 'Pix', status: 'confirmada', at: '16:05' }
    ],
    past: [
      { id: 'p1', t: 'Samba da Laje', v: 'v1', vibe: 'samba', when: 'Sexta passada', rated: 0 },
      { id: 'p2', t: 'Jazz no Porão', v: 'v5', vibe: 'jazz', when: 'Há 2 semanas', rated: 5 }
    ],
    threads,
    biz: { credits: 120 }
  };
}
