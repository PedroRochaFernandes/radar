/**
 * Catálogo fixo do protótipo: vibes, lugares, eventos e textos.
 * Todos os lugares, pessoas e números são fictícios.
 *
 * Coordenadas (x, y) ficam num mapa ilustrativo de 400 × 600 unidades;
 * 1 unidade ≈ 25 m (ver domain/events.js).
 */

/** Estabelecimento logado no painel do comércio. */
export const BIZ_VENUE = 'v2';

export const VIBES = {
  samba: { l: 'Samba', h: 'Rodas, pagode, quintal', c: ['#ff7a3d', '#c81d6b'], m: 'waves' },
  eletronica: { l: 'Eletrônica', h: 'House, techno, rooftop', c: ['#6a2cf5', '#18a8f0'], m: 'eq' },
  boteco: { l: 'Boteco', h: 'Chopp, petisco, calçada', c: ['#f2a900', '#d9442b'], m: 'dots' },
  funk: { l: 'Funk', h: 'Baile e pista cheia', c: ['#ff2d8f', '#6a2cf5'], m: 'rings' },
  jazz: { l: 'Jazz', h: 'Ao vivo, luz baixa', c: ['#17318f', '#0aa39a'], m: 'circles' },
  forro: { l: 'Forró', h: 'Pé de serra, dançar junto', c: ['#ffc52e', '#f2542d'], m: 'tri' },
  lgbt: { l: 'LGBTQIA+', h: 'Festas e bares da comunidade', c: ['#ff5fa2', '#7d3cff'], m: 'stripes' },
  cultura: { l: 'Cultura', h: 'Feiras, shows grátis, arte', c: ['#8fcf12', '#0f8f86'], m: 'grid' }
};

export const FEATS = { pet: 'Pet friendly', acess: 'Acessível', livre: 'Ao ar livre', lgbtf: 'LGBTQIA+ friendly', reserva: 'Aceita reserva' };
export const BAIRROS = ['Vila Madalena', 'Pinheiros', 'Baixo Augusta', 'Centro', 'Barra Funda'];
export const BUDGETS = [['free', 'Grátis'], ['30', 'Até R$ 30'], ['60', 'Até R$ 60'], ['any', 'Tanto faz']];
export const WEEKDAYS = [['seg', 'Seg'], ['ter', 'Ter'], ['qua', 'Qua'], ['qui', 'Qui'], ['sex', 'Sex'], ['sab', 'Sáb'], ['dom', 'Dom']];
export const DAY_SHORT = { sex: 'Hoje', sab: 'Sáb', dom: 'Dom' };
export const DAY_LONG = { sex: 'Hoje · sexta', sab: 'Sábado', dom: 'Domingo' };

/** Lotação informada pela casa: rótulo no app e classe do chip. */
export const CROWD = { tranquilo: ['Tranquila agora', 'ok'], bom: ['Movimento bom', 'ok'], cheio: ['Casa cheia agora', 'warn'] };
export const CROWD_OPTIONS = [['tranquilo', 'Tranquila'], ['bom', 'Boa'], ['cheio', 'Cheia']];

export const VENUES = {
  v1: { n: 'Quintal do Seu Nonato', s: 'QN', b: 'Vila Madalena', x: 108, y: 282, r: 4.8, rc: 312, vibe: 'samba', metro: 'Metrô Vila Madalena · 8 min a pé', feats: ['pet', 'livre'], lot: 'cheio', reply: '~10 min' },
  v2: { n: 'Terraço Alto', s: 'TA', b: 'Baixo Augusta', x: 256, y: 244, r: 4.6, rc: 528, vibe: 'eletronica', metro: 'Metrô Paulista · 6 min a pé', feats: ['acess', 'lgbtf'], lot: 'bom', reply: '~5 min' },
  v3: { n: 'Boteco do Arlindo', s: 'BA', b: 'Pinheiros', x: 132, y: 366, r: 4.5, rc: 204, vibe: 'boteco', metro: 'Metrô Fradique Coutinho · 4 min a pé', feats: ['pet', 'livre', 'acess'], lot: 'bom', reply: '~15 min' },
  v4: { n: 'Galpão Vinte', s: 'G20', b: 'Barra Funda', x: 186, y: 116, r: 4.4, rc: 890, vibe: 'funk', metro: 'Metrô Barra Funda · 10 min a pé', feats: ['acess', 'lgbtf'], lot: 'tranquilo', reply: '~30 min' },
  v5: { n: 'Porão 7', s: 'P7', b: 'Centro', x: 302, y: 182, r: 4.9, rc: 141, vibe: 'jazz', metro: 'Metrô República · 5 min a pé', feats: [], lot: 'bom', reply: '~20 min' },
  v6: { n: 'Bar Lilás', s: 'BL', b: 'Baixo Augusta', x: 236, y: 270, r: 4.7, rc: 377, vibe: 'lgbt', metro: 'Metrô Consolação · 7 min a pé', feats: ['lgbtf', 'acess'], lot: 'tranquilo', reply: '~10 min' },
  v7: { n: 'Casa Xote', s: 'CX', b: 'Pinheiros', x: 96, y: 398, r: 4.6, rc: 233, vibe: 'forro', metro: 'Metrô Faria Lima · 9 min a pé', feats: ['acess'], lot: 'tranquilo', reply: '~15 min' },
  v8: { n: 'Praça das Artes', s: 'PA', b: 'Centro', x: 322, y: 150, r: 4.3, rc: 96, vibe: 'cultura', metro: 'Metrô Anhangabaú · 3 min a pé', feats: ['livre', 'acess', 'pet'], lot: 'cheio', reply: '~1 h' },
  v9: { n: 'Sobrado Paulista', s: 'SP', b: 'Centro', x: 286, y: 210, r: 4.7, rc: 88, vibe: 'samba', metro: 'Metrô São Bento · 6 min a pé', feats: ['livre'], lot: 'tranquilo', reply: '~30 min' },
  v10: { n: 'Vinheria Lume', s: 'VL', b: 'Pinheiros', x: 162, y: 392, r: 4.8, rc: 166, vibe: 'jazz', metro: 'Metrô Faria Lima · 6 min a pé', feats: ['acess'], lot: 'bom', reply: '~10 min' }
};

/**
 * Formas de entrar num evento. `p` é o preço (por pessoa, ou sinal do grupo quando `group`),
 * `door` indica pagamento na porta e `ok` indica que a casa precisa confirmar.
 */
export const offer = {
  lista: (d) => ({ k: 'lista', n: 'Nome na lista', d, p: 0, door: true }),
  ingresso: (p, d) => ({ k: 'ingresso', n: 'Ingresso antecipado', d: d || 'Entrada garantida, sem fila na bilheteria', p }),
  mesa: (p, max, d) => ({ k: 'mesa', n: 'Mesa', d, p, group: true, max, ok: true }),
  camarote: (p, max, d) => ({ k: 'camarote', n: 'Camarote', d, p, group: true, max, ok: true })
};
const { lista, ingresso, mesa, camarote } = offer;

/** Eventos de sexta (hoje) ao domingo. `s`/`e` em minutos desde a meia-noite de sexta. */
export const EVENTS = [
  { id: 'e1', t: 'Samba da Laje', v: 'v1', vibe: 'samba', day: 'sex', s: 1200, e: 1500, p: 0, g: 184, d: 'Roda de samba no quintal, com feijoada até acabar. Chegue cedo, que lota.', tags: ['Feijoada'], res: [mesa(0, 6, 'Mesa no quintal para até 6 · reserva grátis, segurada por 20 min')] },
  { id: 'e2', t: 'Rooftop House Session', v: 'v2', vibe: 'eletronica', day: 'sex', s: 1320, e: 1680, p: 40, g: 312, dest: true, cols: ['date'], d: 'House e disco no terraço, com a cidade inteira de fundo. Nome na lista dá desconto até 23h.', tags: ['Rooftop', 'Lista até 23h'], res: [lista('R$ 30 na porta até 23h, depois R$ 50'), ingresso(40), camarote(150, 8, 'Até 8 pessoas · sinal de R$ 150 abatido da consumação de R$ 600')] },
  { id: 'e3', t: 'Chopp em dobro', v: 'v3', vibe: 'boteco', day: 'sex', s: 1020, e: 1500, p: 0, g: 76, promo: { txt: 'Chopp em dobro no Arlindo', end: 1380 }, d: 'Happy hour estendido: chopp em dobro até 23h e porção de bolinho de mandioca.', tags: ['Promoção', 'Sem entrada'], res: [mesa(0, 8, 'Reserva grátis · mesa segurada por 20 min')] },
  { id: 'e4', t: 'Baile da Barra', v: 'v4', vibe: 'funk', day: 'sex', s: 1410, e: 1740, p: 30, g: 540, d: 'Baile com três DJs residentes e uma convidada surpresa.', tags: ['Até 5h'], res: [ingresso(30), camarote(200, 10, 'Até 10 pessoas · consumação de R$ 800')] },
  { id: 'e5', t: 'Jazz no Porão', v: 'v5', vibe: 'jazz', day: 'sex', s: 1260, e: 1470, p: 25, g: 98, cols: ['date'], d: 'Trio de jazz instrumental, drinks clássicos e luz baixa.', tags: ['Música ao vivo'], res: [ingresso(25), mesa(50, 4, 'Mesa perto do palco · sinal de R$ 50 abatido do consumo')] },
  { id: 'e6', t: 'Karaokê Lilás', v: 'v6', vibe: 'lgbt', day: 'sex', s: 1350, e: 1620, p: 0, g: 221, d: 'Karaokê aberto com host drag. Inscreva sua música no balcão.', tags: ['Karaokê'], res: [lista('Entrada grátis · a lista segura seu lugar até 23h30')] },
  { id: 'e7', t: 'Forró de Sexta', v: 'v7', vibe: 'forro', day: 'sex', s: 1320, e: 1620, p: 20, g: 143, d: 'Trio pé de serra e aula para iniciantes às 22h.', tags: ['Aula grátis 22h'], res: [lista('R$ 15 na porta com nome na lista'), ingresso(20)] },
  { id: 'e8', t: 'Feira Noturna + DJ', v: 'v8', vibe: 'cultura', day: 'sex', s: 1140, e: 1380, p: 0, g: 410, d: 'Comida de rua, brechó e DJ set de MPB. Programação cultural aberta.', tags: ['Brechó'], res: [] },
  { id: 'e13', t: 'Noite do Vinho e Jazz', v: 'v10', vibe: 'jazz', day: 'sex', s: 1200, e: 1440, p: 0, g: 64, cols: ['date'], d: 'Taças a partir de R$ 22, duo de voz e violão e mesas à luz de vela.', tags: ['Vinhos', 'Música ao vivo'], res: [mesa(60, 4, 'Mesa para até 4 · sinal de R$ 60 abatido do consumo')] },
  { id: 'e9', t: 'Roda de Choro', v: 'v9', vibe: 'samba', day: 'sab', s: 960, e: 1200, p: 0, g: 88, d: 'Roda de choro à tarde, com regional convidado.', tags: ['À tarde'], res: [] },
  { id: 'e14', t: 'Quiz do Arlindo', v: 'v3', vibe: 'boteco', day: 'sab', s: 1140, e: 1320, p: 0, g: 57, d: 'Quiz de conhecimentos gerais com rodada de chopp para o time campeão.', tags: ['Jogos'], res: [mesa(0, 6, 'Time de até 6 pessoas · inscrição grátis')] },
  { id: 'e11', t: 'Sunset Eletrônico', v: 'v2', vibe: 'eletronica', day: 'sab', s: 1020, e: 1380, p: 35, g: 205, cols: ['date'], d: 'Pôr do sol no terraço com os DJs da casa.', tags: ['Rooftop', 'Pôr do sol'], res: [lista('R$ 25 na porta até 18h'), ingresso(35), camarote(120, 8, 'Até 8 pessoas · consumação de R$ 500')] },
  { id: 'e10', t: 'Warehouse 6h', v: 'v4', vibe: 'eletronica', day: 'sab', s: 1439, e: 1800, p: 60, g: 760, d: 'Techno a noite toda, seis horas de pista.', tags: ['Até 6h'], res: [ingresso(60)] },
  { id: 'e12', t: 'Samba de Domingo', v: 'v1', vibe: 'samba', day: 'dom', s: 1020, e: 1320, p: 0, g: 132, d: 'O samba de fim de tarde que fecha a semana.', tags: [], res: [mesa(0, 6, 'Reserva grátis no quintal')] }
];

/** Coleções da Home: cada uma é um filtro sobre os eventos. */
export const COLLECTIONS = {
  gratis: { n: 'Rolê de graça', vibe: 'cultura', match: (e) => e.p === 0 },
  rooftop: { n: 'Rooftops', vibe: 'eletronica', match: (e) => e.tags.includes('Rooftop') },
  manha: { n: 'Até de manhã', vibe: 'funk', match: (e) => e.e >= 1740 },
  date: { n: 'Date night', vibe: 'jazz', match: (e) => (e.cols || []).includes('date') }
};

export const REVIEWS = {
  v2: [
    { n: 'Marina', s: 5, t: 'Vista linda e som muito bom. Pegamos lista e entramos rápido.', w: 'há 2 dias', rp: 'Obrigado, Marina! Volte no sunset de sábado.' },
    { n: 'Tiago', s: 4, t: 'Drinks bons, mas o elevador demorou na chegada.', w: 'há 4 dias', rp: '' },
    { n: 'Lia', s: 5, t: 'Camarote valeu cada real, atendimento atencioso.', w: 'há 1 semana', rp: '' }
  ],
  v1: [
    { n: 'Rafa', s: 5, t: 'Melhor samba da Vila. Chega antes das 21h.', w: 'há 3 dias', rp: 'Valeu, Rafa! Domingo tem mais.' },
    { n: 'Duda', s: 5, t: 'Feijoada boa e preço justo.', w: 'há 1 semana', rp: '' }
  ],
  _: [
    { n: 'Bruno', s: 5, t: 'Clima bom e atendimento rápido. Voltaria.', w: 'há 5 dias', rp: '' },
    { n: 'Carol', s: 4, t: 'Gostei muito. Fica bem cheio depois das 23h.', w: 'há 2 semanas', rp: '' }
  ]
};

export const FRIENDS = ['Bia', 'Caio', 'Duda', 'Leo', 'Mari', 'Nina', 'Teo'];
export const QUICK_QUESTIONS = ['Tem mesa para 4?', 'Até que horas vale a lista?', 'Aceita pet?', 'Tem opção vegana?', 'Posso levar bolo de aniversário?'];
export const BIZ_TEMPLATES = ['Temos sim! Quer que eu já reserve?', 'A lista vale até 23h.', 'Pode trazer o bolo, a gente guarda.', 'Obrigado! Te esperamos hoje.'];
export const BIZ_COUPON = Object.freeze({ code: 'TERRACO15', d: '15% no ingresso de hoje', pct: 15 });

/** Visualizações do perfil do Terraço Alto nos últimos 7 dias. */
export const PROFILE_VIEWS = [['Seg', 420], ['Ter', 380], ['Qua', 510], ['Qui', 690], ['Sex', 1240], ['Sáb', 1120], ['Dom', 452]];

export const PROMO_WINDOWS = { w1: 'Hoje, 20h–23h', w2: 'Hoje, 23h–2h', w3: 'Sábado, 17h–20h' };
export const PROMOS = {
  destaque: { n: 'Destaque no mapa', d: 'Pino maior e topo da lista no bairro', p: 20 },
  seguidores: { n: 'Aviso para seguidores', d: '1.284 pessoas seguem a casa', p: 35 },
  relampago: { n: 'Promoção relâmpago', d: 'Oferta com contagem regressiva na Home de quem curte a vibe', p: 25 }
};
