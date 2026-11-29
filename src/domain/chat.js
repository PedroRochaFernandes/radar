/**
 * Conversas entre cliente e casa.
 * Uma conversa é identificada por lugar + cliente. `unC` são mensagens não lidas
 * pelo cliente; `unV`, não lidas pela casa. Mensagens: { f: 'c' | 'v', x, at, cp? }.
 */

export const threadKey = (venueId, customer) => venueId + '|' + customer;

/** Devolve a conversa, criando-a vazia se ainda não existir. */
export function getThread(threads, venueId, customer) {
  const k = threadKey(venueId, customer);
  if (!threads[k]) threads[k] = { v: venueId, c: customer, m: [], unC: 0, unV: 0, typing: false };
  return threads[k];
}

export const lastMessage = (t) => t.m[t.m.length - 1];

/** Mais recente primeiro (horários "HH:MM" do mesmo dia comparam como texto). */
export const byRecent = (a, b) => (lastMessage(b).at > lastMessage(a).at ? 1 : lastMessage(b).at < lastMessage(a).at ? -1 : 0);

export const unreadForCustomer = (threads, customer = 'me') =>
  Object.values(threads).filter((t) => t.c === customer).reduce((s, t) => s + t.unC, 0);

export const unreadForVenue = (threads, venueId) =>
  Object.values(threads).filter((t) => t.v === venueId).reduce((s, t) => s + t.unV, 0);

const REPLIES = [
  [/mesa|reserv|camarote/, 'Temos sim! Dá pra reservar direto pelo RADAR, no botão Reservar do evento.'],
  [/lista|hor[aá]rio|que horas/, 'A lista vale até 23h. Depois disso, entrada no valor normal.'],
  [/pet|cachorro|gato/, 'Pet é bem-vindo na área externa. Só pedimos coleira.'],
  [/vegan|vegetarian/, 'Temos três opções veganas no cardápio, é só pedir ao garçom.'],
  [/bolo|anivers/, 'Pode trazer! A gente guarda na geladeira e leva na mesa com vela.'],
  [/estacion|carro/, 'Não temos estacionamento próprio, mas há um a 100 m.']
];
export const DEFAULT_REPLY = 'Oi! Recebemos sua mensagem. Já já alguém da equipe responde por aqui.';

/** Resposta automática da casa quando ninguém está no painel. */
export function autoReply(text) {
  const x = String(text).toLowerCase();
  const hit = REPLIES.find(([re]) => re.test(x));
  return hit ? hit[1] : DEFAULT_REPLY;
}
