/** Rotas por hash (#/role/12). Funciona em qualquer hospedagem, sem configurar o servidor. */

const ROUTES = [
  ['boas-vindas', 'welcome'],
  ['entrar', 'login'],
  ['cadastro', 'signup'],
  ['cadastro-casa', 'signupBiz'],
  ['esqueci', 'forgot'],
  ['nova-senha/:token', 'reset'],
  ['comecar/:step', 'onboarding'],
  ['', 'home'],
  ['explorar', 'explore'],
  ['role/:id', 'event'],
  ['reservar/:id', 'book'],
  ['reservas', 'reservations'],
  ['reserva/:code', 'ticket'],
  ['conversas', 'chats'],
  ['conversa/:venueId', 'chat'],
  ['perfil', 'profile'],
  ['conta', 'account'],
  ['alertas', 'alerts'],
  ['interesses', 'interests'],
  ['colecao/:k', 'collection'],
  ['painel', 'panel'],
  ['painel/nova-casa', 'panelNew'],
  ['painel/reservas', 'panelRes'],
  ['painel/conversas', 'panelChats'],
  ['painel/conversa/:userId', 'panelChat'],
  ['painel/promover', 'panelPromo'],
  ['painel/creditos', 'panelCredits'],
  ['painel/agenda', 'panelAgenda'],
  ['painel/evento/:id', 'panelEvent'],
  ['painel/casa', 'panelVenue']
];

/** Rotas que exigem conta de quem sai. */
export const USER_ONLY = new Set(['book', 'reservations', 'ticket', 'chats', 'chat', 'profile', 'alerts', 'interests', 'onboarding']);
/** Rotas do painel do estabelecimento. */
export const OWNER_ONLY = new Set(['panel', 'panelNew', 'panelRes', 'panelChats', 'panelChat', 'panelPromo', 'panelCredits', 'panelAgenda', 'panelEvent', 'panelVenue']);
/** Rotas que exigem qualquer conta. */
export const AUTH_ONLY = new Set(['account']);
/** Telas de entrada: quem já está logado é mandado para dentro. */
export const AUTH_ROUTES = new Set(['welcome', 'login', 'signup', 'signupBiz', 'forgot']);

export function parse(hash) {
  const path = decodeURIComponent(String(hash || '').replace(/^#\/?/, '')).replace(/\/+$/, '').split('?')[0];
  const parts = path ? path.split('/') : [];
  for (const [pattern, name] of ROUTES) {
    const keys = pattern ? pattern.split('/') : [];
    if (keys.length !== parts.length) continue;
    const params = {};
    let ok = true;
    keys.forEach((k, i) => {
      if (k.startsWith(':')) params[k.slice(1)] = parts[i];
      else if (k !== parts[i]) ok = false;
    });
    if (ok) return { name, params, path };
  }
  return { name: 'notFound', params: {}, path };
}
