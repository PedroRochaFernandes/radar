/** Listas fixas do produto: vibes, bairros, comodidades, tipos de entrada e promoções. */

export const VIBES = {
  samba: { l: 'Samba', h: 'Rodas, pagode, quintal', c: ['#ff007f', '#2b0016'], m: 'waves' },
  eletronica: { l: 'Eletrônica', h: 'House, techno, rooftop', c: ['#39ff14', '#082b05'], m: 'eq' },
  boteco: { l: 'Boteco', h: 'Chopp, petisco, calçada', c: ['#ffb000', '#2e1600'], m: 'dots' },
  funk: { l: 'Funk', h: 'Baile e pista cheia', c: ['#ff2d95', '#39ff14'], m: 'rings' },
  jazz: { l: 'Jazz', h: 'Ao vivo, luz baixa', c: ['#3d6bff', '#0b0f24'], m: 'circles' },
  forro: { l: 'Forró', h: 'Pé de serra, dançar junto', c: ['#ff6a1a', '#2b0d00'], m: 'tri' },
  lgbt: { l: 'LGBTQIA+', h: 'Festas e bares da comunidade', c: ['#ff4fd8', '#ff007f'], m: 'stripes' },
  cultura: { l: 'Cultura', h: 'Feiras, shows grátis, arte', c: ['#b6ff3a', '#0f2a16'], m: 'grid' }
};

export const FEATS = { pet: 'Pet friendly', acess: 'Acessível', livre: 'Ao ar livre', lgbtf: 'LGBTQIA+ friendly' };
/** Filtro extra do Explorar, que não é comodidade da casa. */
export const FILTER_FEATS = { ...FEATS, reserva: 'Aceita reserva' };

/** Bairros atendidos no lançamento, com o centro aproximado para o mapa. */
export const BAIRROS = {
  'Vila Madalena': { lat: -23.5553, lng: -46.6895 },
  Pinheiros: { lat: -23.5664, lng: -46.6880 },
  'Baixo Augusta': { lat: -23.5525, lng: -46.6550 },
  Centro: { lat: -23.5440, lng: -46.6400 },
  'Barra Funda': { lat: -23.5260, lng: -46.6670 }
};

export const BUDGETS = [['free', 'Grátis'], ['30', 'Até R$ 30'], ['60', 'Até R$ 60'], ['any', 'Tanto faz']];

/** Lotação informada pela casa: rótulo no app e classe do chip. */
export const CROWD = { tranquilo: ['Tranquila agora', 'ok'], bom: ['Movimento bom', 'ok'], cheio: ['Casa cheia agora', 'warn'] };
export const CROWD_OPTIONS = [['tranquilo', 'Tranquila'], ['bom', 'Boa'], ['cheio', 'Cheia']];

/** Tipos de entrada que uma casa pode oferecer num evento. */
export const OFFER_KINDS = {
  lista: { name: 'Nome na lista', group: false, needsConfirmation: false, door: true },
  ingresso: { name: 'Ingresso antecipado', group: false, needsConfirmation: false, door: false },
  mesa: { name: 'Mesa', group: true, needsConfirmation: true, door: false },
  camarote: { name: 'Camarote', group: true, needsConfirmation: true, door: false }
};

/** Promoções que a casa compra com créditos (valores em centavos). */
export const PROMOS = {
  destaque: { n: 'Destaque no mapa', d: 'Pino maior e topo da lista até o fim do evento', cost: 2000 },
  seguidores: { n: 'Aviso para seguidores', d: 'Push agora para quem segue a casa', cost: 3500 },
  relampago: { n: 'Promoção relâmpago', d: 'Oferta de 2 horas na Home de quem curte a vibe', cost: 2500 }
};

/** Coleções da Home. Cada uma é um filtro sobre eventos do catálogo. */
export const COLLECTIONS = {
  gratis: { n: 'Rolê de graça', vibe: 'cultura', match: (e) => e.priceCents === 0 },
  rooftop: { n: 'Rooftops', vibe: 'eletronica', match: (e) => e.tags.includes('Rooftop') },
  manha: { n: 'Até de manhã', vibe: 'funk', match: (e) => e.endsAt - e.startsAt >= 6 * 3_600_000 },
  date: { n: 'Date night', vibe: 'jazz', match: (e) => e.vibe === 'jazz' || e.tags.includes('Date') }
};

export const QUICK_QUESTIONS = ['Tem mesa para 4?', 'Até que horas vale a lista?', 'Aceita pet?', 'Tem opção vegana?', 'Posso levar bolo de aniversário?'];
export const BIZ_TEMPLATES = ['Temos sim! Quer que eu já reserve?', 'A lista vale até 23h.', 'Pode trazer o bolo, a gente guarda.', 'Obrigado! Te esperamos.'];

/** Avisos que cada pessoa pode ligar ou desligar. */
export const PREFS = {
  follow: ['Lugares que sigo', 'Quando anunciam evento ou mandam cupom'],
  remind: ['Lembrete do que marquei', '2 horas antes de começar'],
  area: ['Minhas vibes nos meus bairros', 'Um resumo às 18h'],
  sponsored: ['Destaques e relâmpagos', 'No máximo 1 por dia, sempre marcado'],
  quiet: ['Horário de silêncio', 'Nada com som entre 1h e 10h']
};
export const DEFAULT_PREFS = Object.freeze({ follow: true, remind: true, area: true, sponsored: true, quiet: true });
