/** Escolhe a tela de cada celular a partir do estado de navegação. */
import { top } from '../../state.js';
import { vLogin, vOnb, vOtp, vWelcome } from './auth.js';
import { vHome } from './home.js';
import { exploreParts, filterSheet, vMapa } from './explore.js';
import { vCol, vEvent } from './event.js';
import { vRes } from './booking.js';
import { vMyRes, vTicket } from './reservations.js';
import { vChat, vChats } from './chat.js';
import { userTabs, vAlertas, vInterests, vPerfil } from './profile.js';
import { bizTabs, vBAgenda, vBChat, vBConv, vBizLogin, vBPainel, vBPromo, vBRes } from './biz.js';

const USER_ROUTES = { welcome: vWelcome, login: vLogin, otp: vOtp, onb: vOnb };
const USER_STACK = { ev: vEvent, res: vRes, chat: vChat, ticket: vTicket, alertas: vAlertas, interests: vInterests, col: vCol };
const USER_TABS = { home: vHome, mapa: vMapa, reservas: vMyRes, chat: vChats, perfil: vPerfil };
const BIZ_TABS = { painel: vBPainel, reservas: vBRes, conversas: vBConv, promover: vBPromo, agenda: vBAgenda };

/** @returns {{ html: string, tabs?: string }} */
export function viewUser(p) {
  if (USER_ROUTES[p.route]) return { html: USER_ROUTES[p.route](p) };
  const t = top(p);
  if (t) return { html: USER_STACK[t.t](p, t) };
  return { html: USER_TABS[p.tab](p), tabs: userTabs(p) };
}

export function viewBiz(p) {
  if (p.route === 'login') return { html: vBizLogin(p) };
  const t = top(p);
  if (t && t.t === 'bchat') return { html: vBChat(p, t) };
  return { html: BIZ_TABS[p.tab](p), tabs: bizTabs(p) };
}

export { exploreParts, filterSheet };
