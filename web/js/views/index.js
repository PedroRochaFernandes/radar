/** Mapa de rota → tela. Cada tela devolve { html, tabs?, title?, mount?(root, app) }. */
import { forgot, login, onboarding, reset, signup, welcome } from './auth.js';
import { home } from './home.js';
import { explore, filterSheet } from './explore.js';
import { collection, eventPage } from './event.js';
import { book } from './booking.js';
import { reservations, ticket } from './reservations.js';
import { chat, chats } from './chat.js';
import { account, alerts, interests, profile } from './profile.js';
import { panel, panelAgenda, panelChat, panelChats, panelNew, panelPromo, panelRes, panelVenue, panelEvent, panelCredits, scanSheet } from './panel.js';
import { IC } from '../ui/icons.js';
import { emptyState } from '../ui/pieces.js';

const notFound = () => ({
  title: 'Página não encontrada',
  html: '<div class="view"><div class="body pad">' + emptyState(IC.info, 'Página não encontrada', 'O endereço pode ter mudado.', '<a class="btn lime" href="#/">Ir para o início</a>') + '</div></div>'
});

export const VIEWS = {
  welcome, login, signup, signupBiz: signup, forgot, reset, onboarding, account,
  home, explore, event: eventPage, book, reservations, ticket, chats, chat, profile, alerts, interests, collection,
  panel, panelNew, panelRes, panelChats, panelChat, panelPromo, panelAgenda, panelVenue, panelEvent, panelCredits,
  notFound
};

export const SHEETS = { filter: filterSheet, scan: scanSheet };
