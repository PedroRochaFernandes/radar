/**
 * Dados de demonstração. Lugares, pessoas e avaliações são fictícios; as coordenadas
 * ficam nos bairros reais para o mapa fazer sentido. Os horários são relativos a "agora",
 * então sempre há rolê hoje e nos próximos dias.
 *
 * Contas de teste (senha "radar-demo"):
 *   ana@radar.demo            quem sai
 *   terraco@radar.demo        Terraço Alto (e <chave>@radar.demo para as outras casas)
 */
import { DISABLED_PASSWORD, hashPassword } from './auth.js';
import { OFFER_KINDS } from '../shared/catalog.js';
import { DAY, HOUR, MINUTE, dayKey, spParts, spTime } from '../shared/time.js';

export const DEMO_ACCOUNTS = Object.freeze({ password: 'radar-demo', user: 'ana@radar.demo', owner: 'terraco@radar.demo' });

const VENUES = [
  { key: 'quintal', name: 'Quintal do Seu Nonato', short: 'QN', bairro: 'Vila Madalena', lat: -23.5558, lng: -46.6896, vibe: 'samba', feats: ['pet', 'livre'], crowd: 'cheio', reply: '~10 min', transit: 'Metrô Vila Madalena · 8 min a pé', about: 'Quintal com roda de samba, feijoada e cerveja gelada.' },
  { key: 'terraco', name: 'Terraço Alto', short: 'TA', bairro: 'Baixo Augusta', lat: -23.5530, lng: -46.6545, vibe: 'eletronica', feats: ['acess', 'lgbtf'], crowd: 'bom', reply: '~5 min', transit: 'Metrô Paulista · 6 min a pé', about: 'Rooftop com house e disco e a cidade inteira de fundo.' },
  { key: 'arlindo', name: 'Boteco do Arlindo', short: 'BA', bairro: 'Pinheiros', lat: -23.5650, lng: -46.6870, vibe: 'boteco', feats: ['pet', 'livre', 'acess'], crowd: 'bom', reply: '~15 min', transit: 'Metrô Fradique Coutinho · 4 min a pé', about: 'Boteco de esquina, chopp bem tirado e mesa na calçada.' },
  { key: 'galpao', name: 'Galpão Vinte', short: 'G20', bairro: 'Barra Funda', lat: -23.5255, lng: -46.6670, vibe: 'funk', feats: ['acess', 'lgbtf'], crowd: 'tranquilo', reply: '~30 min', transit: 'Metrô Barra Funda · 10 min a pé', about: 'Galpão de festas grandes, do baile ao techno.' },
  { key: 'porao', name: 'Porão 7', short: 'P7', bairro: 'Centro', lat: -23.5440, lng: -46.6425, vibe: 'jazz', feats: [], crowd: 'bom', reply: '~20 min', transit: 'Metrô República · 5 min a pé', about: 'Porão com jazz ao vivo e drinks clássicos.' },
  { key: 'lilas', name: 'Bar Lilás', short: 'BL', bairro: 'Baixo Augusta', lat: -23.5512, lng: -46.6560, vibe: 'lgbt', feats: ['lgbtf', 'acess'], crowd: 'tranquilo', reply: '~10 min', transit: 'Metrô Consolação · 7 min a pé', about: 'Bar da comunidade, com karaokê e shows de drag.' },
  { key: 'xote', name: 'Casa Xote', short: 'CX', bairro: 'Pinheiros', lat: -23.5688, lng: -46.6935, vibe: 'forro', feats: ['acess'], crowd: 'tranquilo', reply: '~15 min', transit: 'Metrô Faria Lima · 9 min a pé', about: 'Forró pé de serra com aula para iniciantes.' },
  { key: 'largo', name: 'Largo Cultural', short: 'LC', bairro: 'Centro', lat: -23.5427, lng: -46.6385, vibe: 'cultura', feats: ['livre', 'acess', 'pet'], crowd: 'cheio', reply: '~1 h', transit: 'Metrô Anhangabaú · 3 min a pé', about: 'Feira, brechó e música ao ar livre.' },
  { key: 'sobrado', name: 'Sobrado Paulista', short: 'SP', bairro: 'Centro', lat: -23.5465, lng: -46.6340, vibe: 'samba', feats: ['livre'], crowd: 'tranquilo', reply: '~30 min', transit: 'Metrô São Bento · 6 min a pé', about: 'Casarão com choro e samba à tarde.' },
  { key: 'lume', name: 'Vinheria Lume', short: 'VL', bairro: 'Pinheiros', lat: -23.5635, lng: -46.6820, vibe: 'jazz', feats: ['acess'], crowd: 'bom', reply: '~10 min', transit: 'Metrô Faria Lima · 6 min a pé', about: 'Vinhos em taça e música ao vivo à luz de vela.' }
];

// night: 0 = hoje à noite; start: [hora, minuto] (horas ≥ 24 são madrugada)
// offers: [tipo, preço em centavos, máx. pessoas por reserva, descrição, vagas (mesas/camarotes, ou pessoas; vazio = sem limite)]
const EVENTS = [
  { venue: 'quintal', title: 'Samba da Laje', vibe: 'samba', night: 0, start: [19, 0], hours: 6, price: 0, tags: ['Feijoada'], about: 'Roda de samba no quintal, com feijoada até acabar. Chegue cedo, que lota.', offers: [['mesa', 0, 6, 'Mesa no quintal para até 6 · reserva grátis, segurada por 20 min', 10]] },
  { venue: 'terraco', title: 'Rooftop House Session', vibe: 'eletronica', night: 0, start: [22, 0], hours: 6, price: 4000, tags: ['Rooftop', 'Date'], featured: true, about: 'House e disco no terraço. Nome na lista dá desconto até 23h.', offers: [['lista', 0, 10, 'R$ 30 na porta até 23h, depois R$ 50'], ['ingresso', 4000, 10, 'Entrada garantida, sem fila', 200], ['camarote', 15000, 8, 'Até 8 pessoas · sinal abatido da consumação de R$ 600', 4]] },
  { venue: 'arlindo', title: 'Chopp em dobro', vibe: 'boteco', night: 0, start: [17, 0], hours: 8, price: 0, tags: ['Promoção'], promo: { text: 'Chopp em dobro no Arlindo', hoursFromStart: 6 }, about: 'Happy hour estendido e porção de bolinho de mandioca.', offers: [['mesa', 0, 8, 'Reserva grátis · mesa segurada por 20 min']] },
  { venue: 'galpao', title: 'Baile da Barra', vibe: 'funk', night: 0, start: [23, 30], hours: 5.5, price: 3000, tags: [], about: 'Baile com três DJs residentes e uma convidada surpresa.', offers: [['ingresso', 3000, 10, ''], ['camarote', 20000, 10, 'Até 10 pessoas · consumação de R$ 800', 3]] },
  { venue: 'porao', title: 'Jazz no Porão', vibe: 'jazz', night: 0, start: [21, 0], hours: 3.5, price: 2500, tags: ['Date', 'Música ao vivo'], about: 'Trio de jazz instrumental e luz baixa.', offers: [['ingresso', 2500, 10, ''], ['mesa', 5000, 4, 'Mesa perto do palco · sinal abatido do consumo', 6]] },
  { venue: 'lilas', title: 'Karaokê Lilás', vibe: 'lgbt', night: 0, start: [22, 30], hours: 4.5, price: 0, tags: ['Karaokê'], about: 'Karaokê aberto com host drag. Inscreva sua música no balcão.', offers: [['lista', 0, 10, 'Entrada grátis · a lista segura seu lugar até 23h30']] },
  { venue: 'xote', title: 'Forró pé de serra', vibe: 'forro', night: 0, start: [22, 0], hours: 5, price: 2000, tags: ['Aula grátis'], about: 'Trio pé de serra e aula para iniciantes às 22h.', offers: [['lista', 0, 10, 'R$ 15 na porta com nome na lista'], ['ingresso', 2000, 10, '']] },
  { venue: 'largo', title: 'Feira Noturna + DJ', vibe: 'cultura', night: 0, start: [18, 0], hours: 5, price: 0, tags: ['Ao ar livre'], about: 'Comida de rua, brechó e DJ set de MPB.', offers: [] },
  { venue: 'lume', title: 'Noite do Vinho e Jazz', vibe: 'jazz', night: 0, start: [20, 0], hours: 4, price: 0, tags: ['Date', 'Vinhos'], about: 'Taças a partir de R$ 22 e duo de voz e violão.', offers: [['mesa', 6000, 4, 'Mesa para até 4 · sinal abatido do consumo', 8]] },
  { venue: 'sobrado', title: 'Roda de Choro', vibe: 'samba', night: 1, start: [16, 0], hours: 4, price: 0, tags: ['À tarde'], about: 'Roda de choro com regional convidado.', offers: [] },
  { venue: 'arlindo', title: 'Quiz do Arlindo', vibe: 'boteco', night: 1, start: [19, 0], hours: 3, price: 0, tags: ['Jogos'], about: 'Quiz com rodada de chopp para o time campeão.', offers: [['mesa', 0, 6, 'Time de até 6 pessoas · inscrição grátis']] },
  { venue: 'terraco', title: 'Sunset Eletrônico', vibe: 'eletronica', night: 1, start: [17, 0], hours: 6, price: 3500, tags: ['Rooftop', 'Pôr do sol'], about: 'Pôr do sol no terraço com os DJs da casa.', offers: [['lista', 0, 10, 'R$ 25 na porta até 18h'], ['ingresso', 3500, 10, ''], ['camarote', 12000, 8, 'Até 8 pessoas · consumação de R$ 500']] },
  { venue: 'galpao', title: 'Warehouse 6h', vibe: 'eletronica', night: 1, start: [23, 30], hours: 6.5, price: 6000, tags: [], about: 'Techno a noite toda, seis horas de pista.', offers: [['ingresso', 6000, 10, '']] },
  { venue: 'quintal', title: 'Samba no fim de tarde', vibe: 'samba', night: 2, start: [17, 0], hours: 5, price: 0, tags: ['Ao ar livre'], about: 'O samba de fim de tarde do quintal.', offers: [['mesa', 0, 6, 'Reserva grátis no quintal']] },
  { venue: 'porao', title: 'Jam no Porão', vibe: 'jazz', night: 3, start: [21, 0], hours: 3, price: 2000, tags: ['Música ao vivo'], about: 'Jam aberta: traga seu instrumento.', offers: [['ingresso', 2000, 10, '']] },
  { venue: 'lilas', title: 'Drag Night', vibe: 'lgbt', night: 4, start: [23, 0], hours: 4, price: 2500, tags: ['Show'], about: 'Show de drags e pista até tarde.', offers: [['lista', 0, 10, 'R$ 20 na porta com nome na lista'], ['ingresso', 2500, 10, '']] }
];

const CUSTOMERS = ['Lucas Moreira', 'Camila Ribeiro', 'Rafael Souza', 'Júlia Santos', 'Marina Costa', 'Tiago Lima', 'Lia Prado'];

export const isEmpty = (db) => db.prepare('SELECT COUNT(*) AS n FROM venues').get().n === 0;

export async function seedDemo(db, now) {
  const password = await hashPassword(DEMO_ACCOUNTS.password);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const id = (res) => Number(res.lastInsertRowid);
  const base = spParts(now - 6 * HOUR);
  const at = (night, h, m = 0) => spTime(base.y, base.mo, base.d + night, h, m);

  db.exec('BEGIN');
  try {
    const venueId = {}, ownerId = {};
    for (const v of VENUES) {
      ownerId[v.key] = id(run("INSERT INTO users (email, name, password_hash, role, onboarded, created_at) VALUES (?, ?, ?, 'owner', 1, ?)", `${v.key}@radar.demo`, 'Equipe ' + v.name, password, now - 90 * DAY));
      venueId[v.key] = id(run(`INSERT INTO venues (owner_id, name, short, bairro, address, lat, lng, vibe, feats, crowd, about, transit, reply_time, credits_cents, demo, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`, ownerId[v.key], v.name, v.short, v.bairro, 'Endereço de demonstração · ' + v.bairro, v.lat, v.lng, v.vibe, JSON.stringify(v.feats), v.crowd, v.about, v.transit, v.reply,
        v.key === 'terraco' ? 12000 : 5000, now - 90 * DAY));
    }

    const eventId = {};
    for (const e of EVENTS) {
      const startsAt = at(e.night, e.start[0], e.start[1]);
      const endsAt = startsAt + e.hours * HOUR;
      const promoUntil = e.promo ? startsAt + e.promo.hoursFromStart * HOUR : null;
      const eid = id(run(`INSERT INTO events (venue_id, title, about, vibe, starts_at, ends_at, price_cents, tags, featured_until, promo_text, promo_until, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, venueId[e.venue], e.title, e.about, e.vibe, startsAt, endsAt, e.price, JSON.stringify(e.tags),
        e.featured ? endsAt : null, e.promo ? e.promo.text : null, promoUntil, now - 3 * DAY));
      eventId[e.venue + ':' + e.title] = eid;
      for (const [kind, price, max, about, capacity = null] of e.offers) {
        const meta = OFFER_KINDS[kind];
        run('INSERT INTO offers (event_id, kind, name, about, price_cents, is_group, max_guests, needs_confirmation, pay_at_door, capacity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          eid, kind, meta.name, about, price, meta.group ? 1 : 0, max, meta.needsConfirmation ? 1 : 0, meta.door ? 1 : 0, capacity);
      }
    }

    // Quem sai: a conta de teste e clientes fictícios sem login.
    const ana = id(run(`INSERT INTO users (email, name, password_hash, role, vibes, bairros, budget, points, onboarded, created_at)
      VALUES (?, 'Ana Lima', ?, 'user', ?, ?, '60', 420, 1, ?)`, DEMO_ACCOUNTS.user, password, JSON.stringify(['samba', 'eletronica', 'jazz']), JSON.stringify(['Pinheiros', 'Vila Madalena']), now - 120 * DAY));
    const customer = {};
    CUSTOMERS.forEach((name, i) => {
      customer[name] = id(run("INSERT INTO users (email, name, password_hash, role, onboarded, created_at) VALUES (?, ?, ?, 'user', 1, ?)", `cliente${i + 1}@radar.demo`, name, DISABLED_PASSWORD, now - 60 * DAY));
    });
    run("INSERT INTO coupons (code, user_id, venue_id, pct, about, created_at) VALUES ('RADAR10', ?, NULL, 10, '10% na sua primeira reserva paga', ?)", ana, now - 120 * DAY);
    for (const v of ['terraco', 'lilas']) run('INSERT INTO follows (user_id, venue_id, created_at) VALUES (?, ?, ?)', ana, venueId[v], now - 30 * DAY);

    // Visitas passadas da Ana: dão pontos de fidelidade e uma visita para avaliar.
    const past = [['quintal', 'Samba da Laje', -7, 'mesa', 4, true], ['terraco', 'Rooftop House Session', -14, 'lista', 2, false], ['terraco', 'Rooftop House Session', -21, 'ingresso', 2, false]];
    let n = 0;
    for (const [vk, title, night, kind, guests, reviewable] of past) {
      const s = at(night, 21), e = s + 5 * HOUR;
      const eid = id(run('INSERT INTO events (venue_id, title, about, vibe, starts_at, ends_at, price_cents, tags, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)', venueId[vk], title, '', VENUES.find((v) => v.key === vk).vibe, s, e, '[]', s - 7 * DAY));
      run('INSERT INTO offers (event_id, kind, name, price_cents, is_group, max_guests, needs_confirmation, pay_at_door) VALUES (?, ?, ?, 0, ?, 10, 0, ?)', eid, kind, OFFER_KINDS[kind].name, OFFER_KINDS[kind].group ? 1 : 0, OFFER_KINDS[kind].door ? 1 : 0);
      const rid = id(run(`INSERT INTO reservations (code, user_id, event_id, offer_kind, guests, arrival_at, subtotal_cents, discount_cents, fee_cents, total_cents, status, checked_in_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 'confirmada', ?, ?, ?)`, 'R-PAST' + (++n) + 'A', ana, eid, kind, guests, s + HOUR, s + HOUR + 5 * MINUTE, s - DAY, s));
      if (!reviewable) run('INSERT INTO reviews (venue_id, user_id, reservation_id, stars, body, created_at) VALUES (?, ?, ?, 5, ?, ?)', venueId[vk], ana, rid, 'Som bom e vista linda.', e);
    }

    // Reservas de hoje no Terraço Alto, para o painel não começar vazio.
    const tonight = eventId['terraco:Rooftop House Session'];
    const tonightStart = at(0, 22);
    const book = (who, kind, guests, offsetMin, total, status, method, note = '') => {
      const rid = id(run(`INSERT INTO reservations (code, user_id, event_id, offer_kind, guests, arrival_at, note, subtotal_cents, discount_cents, fee_cents, total_cents, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`, 'R-DEMO' + (++n) + 'B', customer[who], tonight, kind, guests, tonightStart + offsetMin * MINUTE, note,
        Math.round(total / 1.08), total - Math.round(total / 1.08), total, status, now - 2 * HOUR, now - 2 * HOUR));
      if (total) run("INSERT INTO payments (reservation_id, provider, method, status, amount_cents, external_id, created_at, paid_at) VALUES (?, 'simulado', ?, 'pago', ?, ?, ?, ?)", rid, method, total, 'sim_seed_' + n, now - 2 * HOUR, now - 2 * HOUR);
      run('INSERT OR IGNORE INTO going (user_id, event_id, created_at) VALUES (?, ?, ?)', customer[who], tonight, now - 2 * HOUR);
    };
    book('Lucas Moreira', 'camarote', 8, 60, 16200, 'pendente', 'pix', 'Aniversário! Dá pra levar bolo?');
    book('Camila Ribeiro', 'ingresso', 2, 30, 8640, 'confirmada', 'card');
    book('Rafael Souza', 'lista', 5, 0, 0, 'confirmada', null);

    // Conversas.
    const msg = (venue, user, sender, body, minutesAgo, read = true) => run('INSERT INTO messages (venue_id, user_id, sender, body, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?)', venueId[venue], user, sender, body, now - minutesAgo * MINUTE, read ? now : null);
    msg('lilas', ana, 'user', 'Oi! O karaokê de hoje tem limite de músicas por pessoa?', 160);
    msg('lilas', ana, 'venue', 'Oi! São duas músicas por pessoa na primeira rodada, depois liberamos. Te esperamos!', 150);
    msg('terraco', customer['Lucas Moreira'], 'user', 'Boa noite! Fiz reserva de camarote pra 8. Dá pra levar um bolo de aniversário?', 50, false);
    msg('terraco', customer['Camila Ribeiro'], 'user', 'A lista vale pra quem chegar 23h10?', 30);
    msg('terraco', customer['Camila Ribeiro'], 'venue', 'Vale até 23h em ponto, mas se o nome estiver na lista seguramos 15 minutos.', 28);

    // Avaliações antigas.
    const review = (venue, who, stars, body, daysAgo, reply = null) => run('INSERT INTO reviews (venue_id, user_id, stars, body, reply, created_at, replied_at) VALUES (?, ?, ?, ?, ?, ?, ?)', venueId[venue], customer[who], stars, body, reply, now - daysAgo * DAY, reply ? now - daysAgo * DAY + HOUR : null);
    review('terraco', 'Marina Costa', 5, 'Vista linda e som muito bom. Pegamos lista e entramos rápido.', 2, 'Obrigado, Marina! Volte no sunset.');
    review('terraco', 'Tiago Lima', 4, 'Drinks bons, mas o elevador demorou na chegada.', 4);
    review('terraco', 'Lia Prado', 5, 'Camarote valeu cada real, atendimento atencioso.', 7);
    review('quintal', 'Rafael Souza', 5, 'Melhor samba da Vila. Chegue antes das 21h.', 3, 'Valeu, Rafa!');
    review('quintal', 'Júlia Santos', 5, 'Feijoada boa e preço justo.', 8);
    review('lilas', 'Camila Ribeiro', 5, 'Karaokê divertido e equipe acolhedora.', 5);
    review('porao', 'Marina Costa', 5, 'Jazz de verdade, luz baixa, drinks ótimos.', 6);
    review('arlindo', 'Tiago Lima', 4, 'Chopp bem tirado. Fica cheio depois das 20h.', 9);
    review('galpao', 'Lucas Moreira', 4, 'Som absurdo. Fila um pouco grande.', 10);
    review('xote', 'Júlia Santos', 5, 'A aula para iniciantes salvou minha noite.', 11);
    review('lume', 'Lia Prado', 5, 'Ótimo para um date.', 12);

    // Visualizações dos últimos 7 dias do Terraço Alto.
    [452, 420, 380, 510, 690, 1240, 1120].forEach((count, i) => run('INSERT INTO views (venue_id, day, count) VALUES (?, ?, ?)', venueId.terraco, dayKey(now - (6 - i) * DAY), count));

    run('INSERT INTO notifications (user_id, tag, title, body, link, created_at, pushed) VALUES (?, ?, ?, ?, ?, ?, 1)', ana, 'Lugar que você segue', 'Bar Lilás confirmou o karaokê de hoje', 'Entrada grátis com nome na lista', '#/role/' + eventId['lilas:Karaokê Lilás'], now - 3 * HOUR);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
