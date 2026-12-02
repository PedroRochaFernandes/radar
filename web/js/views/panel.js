/** Painel do estabelecimento. */
import { S, now, ownerThreadFor, ownerUnreadChats, pendingCount, statusOf } from '../state.js';
import { BAIRROS, BIZ_TEMPLATES, CROWD_OPTIONS, FEATS, OFFER_KINDS, PROMOS, VIBES } from '../../../shared/catalog.js';
import { isLiveTicket, pixPayload } from '../../../shared/booking.js';
import { CREDIT_PACKS, LOW_SPOTS, VENUE_COUPON_PCT } from '../../../shared/rules.js';
import { brl, esc, money, plural } from '../../../shared/format.js';
import { clockLabel, dayKey, hm, nightIndex, nightLabel, nightLong, spParts } from '../../../shared/time.js';
import { IC, LOGO } from '../ui/icons.js';
import { back, cover, emptyState, eventCard, face, fieldError, pushInner, ratingLabel, reservationChip, stars, tabs, venueAvatar } from '../ui/pieces.js';
import { bubble, preview } from './chat.js';
import { mountPickMap } from '../map.js';

export function ownerTabs(current) {
  return tabs([
    ['painel', 'Painel', IC.chart], ['painel/reservas', 'Reservas', IC.ticket, pendingCount()],
    ['painel/conversas', 'Conversas', IC.chat, ownerUnreadChats()], ['painel/promover', 'Promover', IC.mega], ['painel/agenda', 'Agenda', IC.cal]
  ], current);
}

const O = () => S.owner;
const kind = (k) => (OFFER_KINDS[k] ? OFFER_KINDS[k].name : k);
const tonight = (R) => nightIndex(R.event.startsAt) === nightIndex(now());

/* ---------- cadastro da casa ---------- */
export function panelNew() {
  const d = S.ui.venueDraft || (S.ui.venueDraft = { bairro: 'Pinheiros', ...BAIRROS.Pinheiros, vibe: 'boteco', feats: new Set() });
  const html = '<div class="view in"><div class="body pad" data-sk="pnew">' +
    `<div class="auth-mark" style="margin-top:12px">${LOGO}</div><p class="step">Último passo</p><h1 class="h1">Cadastre sua casa</h1>` +
    '<p class="sub">É assim que ela aparece no mapa e na Home de quem está decidindo onde ir.</p>' +
    '<form class="form" data-f="venue-new" novalidate>' +
    '<label class="field"><span>Nome da casa</span><input id="v-name" maxlength="60" required></label>' +
    `<div class="two"><label class="field"><span>Bairro</span><select id="v-bairro" data-ch="v-bairro">${Object.keys(BAIRROS).map((b) => `<option${d.bairro === b ? ' selected' : ''}>${b}</option>`).join('')}</select></label>` +
    `<label class="field"><span>Vibe principal</span><select id="v-vibe">${Object.entries(VIBES).map(([k, v]) => `<option value="${k}"${d.vibe === k ? ' selected' : ''}>${v.l}</option>`).join('')}</select></label></div>` +
    '<label class="field"><span>Endereço</span><input id="v-address" maxlength="120" placeholder="Rua, número"></label>' +
    '<div class="field"><span>Onde fica no mapa (toque ou arraste o pino)</span><div class="pickmap" id="pickmap"></div></div>' +
    `<p class="fine" id="v-coords">${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}</p>` +
    '<label class="field"><span>Sobre a casa</span><textarea id="v-about" maxlength="400" placeholder="O que faz a sua casa ser a sua casa"></textarea></label>' +
    '<label class="field"><span>Como chegar</span><input id="v-transit" maxlength="80" placeholder="Ex.: Metrô Fradique Coutinho · 4 min a pé"></label>' +
    '<div class="field"><span>Comodidades</span><div class="wrapchips">' + Object.entries(FEATS).map(([k, l]) => `<label class="check"><input type="checkbox" class="v-feat" value="${k}">${l}</label>`).join('') + '</div></div>' +
    fieldError(S.ui.err) + '<button type="submit" class="btn pink xl">Publicar minha casa</button></form>' +
    '<p class="fine center">Você ganha R$ 50 em créditos para promover o primeiro evento.</p>' +
    '<button type="button" class="link" data-a="logout" style="display:block;margin:6px auto 20px">Sair</button></div></div>';
  return {
    html,
    mount: (root) => mountPickMap(root.querySelector('#pickmap'), {
      lat: d.lat, lng: d.lng,
      onPick: (lat, lng) => { d.lat = lat; d.lng = lng; const c = root.querySelector('#v-coords'); if (c) c.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`; }
    })
  };
}

/* ---------- visão geral ---------- */
function reviewCard(r) {
  let reply;
  if (r.reply) reply = `<div class="rev-reply"><b>Sua resposta</b>${esc(r.reply)}</div>`;
  else if (S.ui.revOpen === r.id) reply = `<form class="cprow" data-f="review-reply" data-id="${r.id}"><input id="rev-reply" placeholder="Resposta pública" maxlength="400" autocomplete="off" aria-label="Resposta"><button type="submit" class="btn pink">Publicar</button></form>`;
  else reply = `<button type="button" class="btn sm" style="justify-self:start" data-a="rev-open" data-v="${r.id}">Responder</button>`;
  return `<div class="revbiz"><div class="rev-top">${face(r.author)}<b>${esc(r.author)}</b>${stars(r.stars)}</div>${r.body ? `<p>${esc(r.body)}</p>` : ''}${reply}</div>`;
}

export function panel() {
  const o = O(), v = o.venue;
  const today = o.reservations.filter((R) => tonight(R) && isLiveTicket(R));
  const pend = pendingCount(), unread = ownerUnreadChats();
  const max = Math.max(1, ...o.views.map((x) => x.count));
  const viewsTotal = o.views.reduce((s, x) => s + x.count, 0);
  const kpi = (label, value, note) => `<div class="kpi"><span>${label}</span><b>${value}</b><em>${note}</em></div>`;
  const h = spParts(now()).h;
  const html = '<div class="view"><div class="body pad" data-sk="panel">' +
    `<header class="home-head" style="padding:8px 0 12px"><div><p class="hello">${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'} · ${clockLabel(now())}</p><h1 class="h1">Painel</h1></div>` +
    `<span class="head-actions"><a class="round" href="#/conta" aria-label="Sua conta">${IC.user}</a><a class="round" href="#/painel/casa" aria-label="Editar a casa">${IC.edit}</a></span></header>` +
    `<a class="bizcard" href="#/painel/casa" style="text-decoration:none">${venueAvatar(v, 'lg')}<span><b>${esc(v.name)}</b><span class="meta">${esc(v.bairro)} · ${ratingLabel(v)}</span>` +
    `<span class="line"><span class="chip ok">No RADAR</span><span class="chip plain">${plural(o.followers, 'seguidor', 'seguidores')}</span><span class="chip plain">Créditos ${brl(v.creditsCents)}</span></span></span></a>` +
    (o.creditOrder ? `<a class="alert-card v" href="#/painel/creditos">${IC.pix}<span>Pix de ${brl(o.creditOrder.amountCents)} em créditos esperando pagamento</span>${IC.chev}</a>` : '') +
    (pend ? `<a class="alert-card" href="#/painel/reservas">${IC.clock}<span>${pend} ${pend > 1 ? 'reservas esperando' : 'reserva esperando'} sua confirmação</span>${IC.chev}</a>` : '') +
    (unread ? `<a class="alert-card v" href="#/painel/conversas">${IC.chat}<span>${unread} ${unread > 1 ? 'mensagens sem resposta' : 'mensagem sem resposta'}</span>${IC.chev}</a>` : '') +
    '<h2 class="h-sec">Como está a casa agora?</h2><div class="seg">' +
    CROWD_OPTIONS.map(([k, l]) => `<button type="button" data-a="crowd" data-v="${k}" aria-pressed="${v.crowd === k}">${l}</button>`).join('') + '</div>' +
    '<p class="fine" style="margin-top:6px">Aparece na hora para quem está decidindo onde ir.</p>' +
    '<h2 class="h-sec">Hoje pelo RADAR</h2><div class="kpis">' +
    kpi('Reservas', today.length, pend + ' para confirmar') +
    kpi('Pessoas esperadas', today.reduce((s, R) => s + R.guests, 0), 'somando todas as reservas') +
    kpi('Recebido antecipado', brl(today.reduce((s, R) => s + R.totalCents, 0)), 'já pago pelo app') +
    kpi('Entradas pelo QR', today.filter((R) => R.checkedInAt).length, 'de ' + today.length + ' reservas') + '</div>' +
    `<h2 class="h-sec">Visualizações dos seus eventos · 7 dias</h2><div class="chart">` +
    (viewsTotal ? '<div class="bars">' + o.views.map((x) => `<div class="${x.count === max ? 'max' : ''}" style="height:${Math.max(2, (x.count / max) * 100).toFixed(1)}%"><span>${x.count.toLocaleString('pt-BR')}</span></div>`).join('') +
      '</div><div class="days">' + o.views.map((x) => `<span>${x.label}</span>`).join('') + '</div>' : '<p class="meta">As visualizações aparecem aqui quando as pessoas abrirem seus eventos.</p>') + '</div>' +
    (o.events.length ? '' : '<div class="insight"><b>Comece pela agenda:</b> publique seu primeiro evento para aparecer no mapa. <a class="link" href="#/painel/agenda">Criar evento</a></div>') +
    '<h2 class="h-sec">Avaliações recentes</h2>' + (o.reviews.length ? o.reviews.map(reviewCard).join('') : '<p class="empty">As avaliações chegam depois que as pessoas entram pelo QR.</p>') +
    `<button type="button" class="link" data-a="logout" style="display:block;margin:20px auto">Sair do painel</button></div></div>`;
  return { html, tabs: ownerTabs('painel'), title: 'Painel' };
}

/* ---------- reservas e entrada ---------- */
function reservationCard(R) {
  let actions = '';
  if (R.status === 'pendente') actions = `<div class="rc-actions"><button type="button" class="btn sm ghost" data-a="r-decline" data-v="${R.code}">Recusar</button><button type="button" class="btn sm lime" data-a="r-confirm" data-v="${R.code}">${IC.check}Confirmar</button></div>`;
  else if (R.status === 'confirmada' && !R.checkedInAt) actions = `<div class="rc-actions"><a class="btn sm ghost" href="#/painel/conversa/${R.customerId}">${IC.chat}Conversar</a><button type="button" class="btn sm pink" data-a="r-checkin" data-v="${R.code}">${IC.check}Registrar entrada</button></div>`;
  else if (R.checkedInAt) actions = `<span class="rc-done">${IC.check}Entrou às ${hm(R.checkedInAt)}</span>`;
  return `<div class="rcard ${R.status}"><div class="rc-top">${face(R.customer, 34)}<span style="min-width:0"><b>${esc(R.customer)}</b>` +
    `<span class="meta">${kind(R.offer)} · ${plural(R.guests, 'pessoa', 'pessoas')} · chega ${hm(R.arrivalAt)} · ${R.code}</span></span>${reservationChip(R)}</div>` +
    `<div class="rc-mid"><span>${esc(R.event.title)} · ${nightLabel(R.event.startsAt, now())}</span><span>${R.totalCents ? brl(R.totalCents) + ' pago' : 'Sem pagamento'}</span></div>` +
    (R.note ? `<p class="rc-note">“${esc(R.note)}”</p>` : '') + actions + '</div>';
}

export function panelRes() {
  const all = O().reservations;
  const sets = {
    pend: all.filter((R) => R.status === 'pendente'),
    hoje: all.filter((R) => tonight(R) && isLiveTicket(R)),
    todas: all
  };
  const f = S.ui.rf;
  const last = S.ui.lastCheckin;
  const scanBox = '<div class="boxcard"><b>Registrar entrada</b><p class="meta" style="margin:4px 0 10px">Leia o QR do ingresso ou digite o código que aparece embaixo dele.</p>' +
    '<form class="cprow" data-f="checkin"><input id="checkin-code" placeholder="R-XXXXXX" autocomplete="off" aria-label="Código da reserva" style="text-transform:uppercase"><button type="submit" class="btn pink">Registrar</button></form>' +
    `<button type="button" class="btn ghost" style="width:100%;margin-top:8px" data-a="scan">${IC.camera}Ler QR com a câmera</button>` +
    (last ? `<div class="scan-result ${last.ok ? 'ok' : 'bad'}" role="status"><b>${last.ok ? 'Pode entrar: ' + esc(last.customer) : 'Não liberado'}</b><span class="meta">${esc(last.message)}</span></div>` : '') + '</div>';
  const list = sets[f];
  const html = '<div class="view"><div class="body pad" data-sk="pres"><h1 class="h1 mt">Reservas</h1><p class="sub">Confirme mesas e camarotes e registre a entrada pelo QR.</p>' + scanBox +
    '<div class="seg" style="margin:14px 0">' + [['pend', `Pendentes (${sets.pend.length})`], ['hoje', `Hoje (${sets.hoje.length})`], ['todas', 'Todas']]
      .map(([k, l]) => `<button type="button" data-a="rf" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join('') + '</div>' +
    (list.length ? `<div class="list">${list.map(reservationCard).join('')}</div>` : emptyState(IC.check, 'Tudo em dia', 'Nenhuma reserva nesta lista agora.')) + '</div></div>';
  return { html, tabs: ownerTabs('painel/reservas'), title: 'Reservas da casa' };
}

export function scanSheet() {
  return '<div class="grab"></div><div class="sh-head"><h2>Ler QR</h2><button type="button" class="round" data-a="close-sheet" aria-label="Fechar">' + IC.close + '</button></div>' +
    '<div class="scan" style="margin:12px 0 18px"><video id="scan-video" playsinline muted></video><p class="meta center" id="scan-msg" style="margin-top:10px">Aponte a câmera para o QR do ingresso.</p></div>';
}

/* ---------- conversas ---------- */
export function panelChats() {
  const list = O().threads;
  const html = '<div class="view"><div class="body pad" data-sk="pchats"><h1 class="h1 mt">Conversas</h1><p class="sub">Responder rápido aumenta reserva.</p>' +
    (list.length ? '<div class="list">' + list.map((t) => {
      const l = t.messages[t.messages.length - 1];
      return `<a class="thread" href="#/painel/conversa/${t.userId}">${face(t.customer, 40)}<span style="min-width:0"><b>${esc(t.customer)}</b><span class="meta">${preview(l, 'venue')}</span></span>` +
        `<span class="th-r"><small>${dayKey(l.at) === dayKey(now()) ? clockLabel(l.at) : nightLabel(l.at, now())}</small>${t.unread ? `<span class="badge s">${t.unread}</span>` : ''}</span></a>`;
    }).join('') + '</div>' : emptyState(IC.chat, 'Nenhuma conversa ainda', 'Quando alguém mandar uma pergunta pelo app, ela aparece aqui.')) + '</div></div>';
  return { html, tabs: ownerTabs('painel/conversas') };
}

export function panelChat(params) {
  const t = ownerThreadFor(params.userId);
  if (!t) return { html: '<div class="view"><header class="topbar"><a class="round" href="#/painel/conversas" aria-label="Voltar">' + IC.back + '</a></header><div class="body pad"><p class="empty">Conversa não encontrada.</p></div></div>' };
  const R = O().reservations.find((x) => x.customerId === t.userId && isLiveTicket(x) && !x.checkedInAt);
  const pinned = R ? `<div class="pinned">${IC.ticket}<span><b>${kind(R.offer)} · ${R.guests} pessoas · ${hm(R.arrivalAt)}</b><span class="meta">${esc(R.event.title)} · ${R.status === 'pendente' ? 'aguardando sua confirmação' : 'confirmada'}</span></span>` +
    (R.status === 'pendente' ? `<button type="button" class="btn sm lime" data-a="r-confirm" data-v="${R.code}">Confirmar</button>` : '') + '</div>' : '';
  const html = `<div class="view in"><header class="topbar chat-top"><button type="button" class="round" data-a="back" data-to="#/painel/conversas" aria-label="Voltar">${IC.back}</button>${face(t.customer, 34)}` +
    `<div class="tb-title"><b>${esc(t.customer)}</b><small>${R ? 'Tem reserva' : 'Cliente do RADAR'}</small></div></header>` +
    `<div class="body chat-body" data-autobottom="1">${pinned}<span class="day-sep">Conversa</span>${t.messages.map((m) => bubble(m, m.from === 'venue')).join('')}</div>` +
    '<div class="quick">' + BIZ_TEMPLATES.map((q) => `<button type="button" class="chip-btn" data-a="tpl" data-v="${esc(q)}">${esc(q)}</button>`).join('') +
    `<button type="button" class="chip-btn add" data-a="send-coupon">${IC.gift}Enviar cupom ${VENUE_COUPON_PCT}%</button></div>` +
    `<form class="composer" data-f="venue-send" data-user="${t.userId}"><input id="msg" placeholder="Responder como ${esc(O().venue.name)}" autocomplete="off" maxlength="500" value="${esc(S.ui.chatDraft || '')}" aria-label="Mensagem">` +
    `<button type="submit" class="send" aria-label="Enviar">${IC.send}</button></form></div>`;
  return { html, mount: (root, app) => { if (t.unread) app.markRead({ userId: t.userId }); } };
}

/* ---------- promover ---------- */
export function panelPromo() {
  const o = O(), pr = S.ui.promo;
  const mine = o.events.filter((e) => e.endsAt > now());
  const e = mine.find((x) => x.id === pr.eventId) || mine[0];
  if (!e) {
    return { html: '<div class="view"><div class="body pad"><h1 class="h1 mt">Promover</h1>' + emptyState(IC.mega, 'Nenhum evento para promover', 'Publique um evento na Agenda primeiro.', '<a class="btn lime" href="#/painel/agenda">Criar evento</a>') + '</div></div>', tabs: ownerTabs('painel/promover') };
  }
  const conf = PROMOS[pr.type];
  const flash = pr.type === 'relampago';
  const previewHtml = pr.type === 'destaque'
    ? eventCard({ ...e, featured: true }, 0)
    : '<div class="push static">' + pushInner({ tag: (flash ? 'Relâmpago · ' : 'Destaque · ') + o.venue.name, title: flash ? (pr.text || 'Sua oferta aqui') : e.title, body: flash ? e.title + ' · vale por 2 horas' : (pr.text || nightLabel(e.startsAt, now()) + ' ' + hm(e.startsAt) + ' no ' + o.venue.name) }) + '</div>';
  const html = '<div class="view"><div class="body pad" data-sk="ppromo"><h1 class="h1 mt">Promover</h1>' +
    `<div class="balance">${IC.coins}<span><small>Saldo para promover</small><b>${brl(o.venue.creditsCents)}</b></span><a class="btn sm lime" href="#/painel/creditos">Comprar créditos</a></div>` +
    '<p class="sub">Todo conteúdo pago aparece marcado como Destaque para quem sai.</p>' +
    (S.ui.promoDone ? `<div class="okbox" role="status"><b>Pronto.</b> ${esc(S.ui.promoDone)}</div>` : '') +
    '<form class="form" data-f="promo"><div class="opts" role="radiogroup" aria-label="Tipo de promoção">' +
    Object.entries(PROMOS).map(([k, p]) => `<label class="opt"><input type="radio" name="ptype" value="${k}" data-ch="ptype"${pr.type === k ? ' checked' : ''}><span><b>${p.n}</b><span>${p.d}</span></span><span class="price">${money(p.cost)}</span></label>`).join('') + '</div>' +
    `<label class="field"><span>Evento</span><select id="p-event" data-ch="p-event">${mine.map((x) => `<option value="${x.id}"${x.id === e.id ? ' selected' : ''}>${esc(x.title)} · ${statusOf(x).l}</option>`).join('')}</select></label>` +
    (pr.type !== 'destaque' ? `<label class="field"><span>${flash ? 'Oferta (aparece com contagem regressiva)' : 'Texto do aviso (opcional)'}</span><input id="p-text" maxlength="60" value="${esc(pr.text)}" placeholder="${flash ? 'Ex.: Gin tônica em dobro até 23h' : 'Ex.: Lista com desconto até 23h'}" autocomplete="off"></label>` : '') +
    `<div class="preview"><div class="lbl">Como aparece para quem sai</div>${previewHtml}</div>` +
    (pr.type !== 'destaque' ? `<p class="fine">${pr.type === 'seguidores' ? `Vai para ${plural(o.followers, 'seguidor', 'seguidores')} que deixaram esse aviso ligado.` : 'Vai para quem curte ' + VIBES[e.vibe].l + ' e aceita destaques.'} Cada pessoa recebe no máximo 1 destaque por dia.</p>` : '') +
    `<div class="total"><span>Total</span><b>${money(conf.cost)}</b></div>${fieldError(S.ui.err)}` +
    `<button type="submit" class="btn pink xl"${o.venue.creditsCents < conf.cost ? ' disabled' : ''}>${o.venue.creditsCents < conf.cost ? 'Saldo insuficiente' : 'Pagar com créditos'}</button>` +
    (o.venue.creditsCents < conf.cost ? `<a class="btn ghost xl" href="#/painel/creditos">Comprar créditos</a>` : '') + '</form></div></div>';
  return { html, tabs: ownerTabs('painel/promover'), title: 'Promover' };
}

/* ---------- agenda ---------- */
function agendaCard(e) {
  const vb = VIBES[e.vibe];
  const count = O().reservations.filter((R) => R.event.id === e.id && isLiveTicket(R)).length;
  const caps = e.offers.filter((x) => x.capacity != null).map((x) => `${kind(x.kind)} ${x.capacity - x.spotsLeft}/${x.capacity}`);
  const sold = e.offers.some((x) => x.spotsLeft === 0);
  return `<div class="rcard"><div class="rc-top"><span class="er-cover cover" style="--c1:${vb.c[0]};--c2:${vb.c[1]};width:44px;height:44px;border-radius:12px"></span>` +
    `<span style="min-width:0"><b>${esc(e.title)}</b><span class="meta">${statusOf(e).l} · ${money(e.priceCents)} · ${e.offers.map((o) => kind(o.kind)).join(', ') || 'sem reserva'}</span></span>${e.featured ? '<span class="chip dest">Destaque</span>' : ''}</div>` +
    `<div class="rc-mid"><span>${plural(e.goingCount, 'pessoa vai', 'pessoas vão')} · ${plural(count, 'reserva', 'reservas')}</span>` +
    `<span class="rc-links"><a class="link" href="#/painel/evento/${e.id}">${IC.edit}Editar</a><button type="button" class="link danger" data-a="event-cancel" data-v="${e.id}">Cancelar</button></span></div>` +
    (caps.length ? `<div class="cap-line${sold ? ' sold' : ''}">${IC.users}<span>Lotação: ${caps.join(' · ')}</span>${sold ? '<span class="chip warn">Esgotou algo</span>' : ''}</div>` : '') + '</div>';
}

export function panelAgenda() {
  const o = O();
  const today = dayKey(now());
  const ask = S.ui.cancelEvent ? o.events.find((e) => e.id === S.ui.cancelEvent) : null;
  const offer = (k, extra) => `<div class="offer-cfg"><label class="check"><input type="checkbox" class="ne-offer" value="${k}"${k === 'lista' ? ' checked' : ''}>${OFFER_KINDS[k].name}</label>${extra}</div>`;
  const html = '<div class="view"><div class="body pad" data-sk="pagenda"><h1 class="h1 mt">Agenda da casa</h1>' +
    '<p class="sub">O que você publica aqui aparece no mapa, na Home e nos avisos de quem segue a casa.</p>' +
    (ask ? `<div class="confirm-box" role="alertdialog"><b>Cancelar ${esc(ask.title)}?</b><p>Todas as reservas desse evento são canceladas e quem pagou recebe o valor de volta.</p><div class="two"><button type="button" class="btn" data-a="event-cancel-no">Manter</button><button type="button" class="btn danger" data-a="event-cancel-yes" data-v="${ask.id}">Sim, cancelar</button></div></div>` : '') +
    (o.events.length ? `<div class="list">${o.events.map(agendaCard).join('')}</div>` : emptyState(IC.cal, 'Nenhum evento publicado', 'Crie o primeiro abaixo.')) +
    '<h2 class="h-sec">Novo evento</h2><form class="form" data-f="event-new" novalidate>' +
    '<label class="field"><span>Nome do evento</span><input id="ne-title" maxlength="60" required placeholder="Ex.: Samba de quinta"></label>' +
    `<div class="three"><label class="field"><span>Dia</span><input id="ne-date" type="date" value="${today}" min="${today}" required></label>` +
    '<label class="field"><span>Começa</span><input id="ne-start" type="time" value="22:00" required></label><label class="field"><span>Termina</span><input id="ne-end" type="time" value="03:00" required></label></div>' +
    `<div class="two"><label class="field"><span>Entrada na porta (R$)</span><input id="ne-price" type="number" min="0" max="1000" step="5" value="0"></label>` +
    `<label class="field"><span>Vibe</span><select id="ne-vibe">${Object.entries(VIBES).map(([k, v]) => `<option value="${k}"${k === o.venue.vibe ? ' selected' : ''}>${v.l}</option>`).join('')}</select></label></div>` +
    '<label class="field"><span>Descrição</span><textarea id="ne-about" maxlength="400" placeholder="Atrações, horário da aula, o que tem de especial"></textarea></label>' +
    '<label class="field"><span>Etiquetas (separadas por vírgula)</span><input id="ne-tags" maxlength="80" placeholder="Rooftop, Ao ar livre"></label>' +
    '<div class="field"><span>Como as pessoas podem reservar</span><div style="display:grid;gap:8px">' +
    offer('lista', '<div class="two"><input class="ne-about" data-k="lista" maxlength="120" placeholder="Ex.: R$ 15 na porta com nome na lista"><input class="ne-cap" data-k="lista" type="number" min="1" max="5000" placeholder="Limite de nomes"></div>') +
    offer('ingresso', '<div class="two"><input class="ne-price" data-k="ingresso" type="number" min="1" step="5" placeholder="Preço R$"><input class="ne-cap" data-k="ingresso" type="number" min="1" max="5000" placeholder="Ingressos à venda"></div>') +
    offer('mesa', '<div class="two"><input class="ne-price" data-k="mesa" type="number" min="0" step="10" placeholder="Sinal R$ (0 = grátis)"><input class="ne-max" data-k="mesa" type="number" min="2" max="30" value="6" placeholder="Máx. pessoas"></div><input class="ne-cap" data-k="mesa" type="number" min="1" max="5000" placeholder="Quantas mesas">') +
    offer('camarote', '<div class="two"><input class="ne-price" data-k="camarote" type="number" min="0" step="10" placeholder="Sinal R$"><input class="ne-max" data-k="camarote" type="number" min="2" max="30" value="8" placeholder="Máx. pessoas"></div><input class="ne-cap" data-k="camarote" type="number" min="1" max="5000" placeholder="Quantos camarotes">') +
    '</div><p class="fine">Mesa e camarote precisam da sua confirmação no painel. Deixe a lotação vazia para não ter limite.</p></div>' +
    fieldError(S.ui.err) + '<button type="submit" class="btn lime xl">Publicar no RADAR</button></form></div></div>';
  return { html, tabs: ownerTabs('painel/agenda'), title: 'Agenda' };
}

/* ---------- dados da casa ---------- */
export function panelVenue() {
  const v = O().venue;
  const html = '<div class="view in"><header class="topbar"><button type="button" class="round" data-a="back" data-to="#/painel" aria-label="Voltar">' + IC.back + '</button><div class="tb-title"><b>Sua casa</b></div></header>' +
    '<div class="body pad" data-sk="pvenue">' + cover(v.vibe, 'tk-cover', 'venue' + v.id, `<span class="tk-head"><small>${esc(v.bairro)}</small><b>${esc(v.name)}</b></span>`) +
    '<form class="form" data-f="venue-edit" style="margin-top:14px">' +
    `<label class="field"><span>Endereço</span><input id="ve-address" maxlength="120" value="${esc(v.address)}"></label>` +
    `<label class="field"><span>Sobre a casa</span><textarea id="ve-about" maxlength="400">${esc(v.about)}</textarea></label>` +
    `<label class="field"><span>Como chegar</span><input id="ve-transit" maxlength="80" value="${esc(v.transit)}"></label>` +
    '<div class="field"><span>Comodidades</span><div class="wrapchips">' + Object.entries(FEATS).map(([k, l]) => `<label class="check"><input type="checkbox" class="ve-feat" value="${k}"${v.feats.includes(k) ? ' checked' : ''}>${l}</label>`).join('') + '</div></div>' +
    fieldError(S.ui.err) + '<button type="submit" class="btn pink xl">Salvar</button></form>' +
    `<p class="fine center">Nome, bairro e pino no mapa só mudam pelo suporte, para evitar fraude. <a class="link" href="#/role/${O().events[0] ? O().events[0].id : ''}">Ver como cliente</a></p></div></div>`;
  return { html };
}


/* ---------- editar evento ---------- */
const hhmm = (ms) => { const p = spParts(ms); return String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0'); };

export function panelEvent(params) {
  const o = O(), e = o.events.find((x) => x.id === Number(params.id));
  if (!e || e.endsAt <= now()) {
    return { html: `<div class="view in"><header class="topbar">${back('#/painel/agenda')}</header><div class="body pad">` + emptyState(IC.cal, 'Evento indisponível', 'Ele já acabou, foi cancelado ou não é da sua casa.', '<a class="btn lime" href="#/painel/agenda">Voltar para a agenda</a>') + '</div></div>' };
  }
  const booked = o.reservations.filter((R) => R.event.id === e.id && isLiveTicket(R)).length;
  const times = booked
    ? `<div class="hint">${IC.clock}<span><b>${nightLong(e.startsAt)}, ${hm(e.startsAt)} às ${hm(e.endsAt)}.</b> O horário fica travado porque já tem ${plural(booked, 'reserva', 'reservas')}. Se precisar mudar, fale com quem reservou pelo chat ou cancele o evento.</span></div>`
    : `<div class="three"><label class="field"><span>Dia</span><input id="ee-date" type="date" value="${dayKey(e.startsAt)}" min="${dayKey(now())}" required></label>` +
      `<label class="field"><span>Começa</span><input id="ee-start" type="time" value="${hhmm(e.startsAt)}" required></label><label class="field"><span>Termina</span><input id="ee-end" type="time" value="${hhmm(e.endsAt)}" required></label></div>`;
  const caps = e.offers.map((x) => {
    const used = x.capacity == null ? null : x.capacity - x.spotsLeft;
    const unit = x.group ? 'reservas' : 'pessoas';
    return `<label class="field cap-field"><span>${kind(x.kind)}${used != null ? ` <em>${used} ${unit} já usadas</em>` : ''}</span>` +
      `<input class="ee-cap" data-k="${x.kind}" type="number" min="${Math.max(1, used || 0)}" max="5000" value="${x.capacity ?? ''}" placeholder="Sem limite"></label>`;
  }).join('');
  const html = `<div class="view in"><header class="topbar">${back('#/painel/agenda')}<div class="tb-title"><b>Editar evento</b><small>${esc(nightLabel(e.startsAt, now()))} · ${hm(e.startsAt)}</small></div></header>` +
    `<div class="body pad" data-sk="pevent">` + cover(e.vibe, 'tk-cover', 'e' + e.id + 'h', `<span class="tk-head"><small>${statusOf(e).l}</small><b>${esc(e.title)}</b></span>`) +
    `<form class="form" data-f="event-edit" data-id="${e.id}" novalidate style="margin-top:14px">` +
    `<label class="field"><span>Nome do evento</span><input id="ee-title" maxlength="60" required value="${esc(e.title)}"></label>` + times +
    `<div class="two"><label class="field"><span>Entrada na porta (R$)</span><input id="ee-price" type="number" min="0" max="1000" step="5" value="${e.priceCents / 100}"></label>` +
    `<label class="field"><span>Vibe</span><select id="ee-vibe">${Object.entries(VIBES).map(([k, v]) => `<option value="${k}"${k === e.vibe ? ' selected' : ''}>${v.l}</option>`).join('')}</select></label></div>` +
    `<label class="field"><span>Descrição</span><textarea id="ee-about" maxlength="400">${esc(e.about)}</textarea></label>` +
    `<label class="field"><span>Etiquetas (separadas por vírgula)</span><input id="ee-tags" maxlength="80" value="${esc(e.tags.join(', '))}"></label>` +
    (caps ? `<div class="field"><span>Lotação por forma de entrar</span><div class="cap-grid">${caps}</div><p class="fine">Mesas e camarotes contam reservas; lista e ingresso contam pessoas. Não dá para baixar do que já foi reservado.</p></div>` : '') +
    fieldError(S.ui.err) + '<button type="submit" class="btn lime xl">Salvar alterações</button></form>' +
    `<p class="fine center"><a class="link" href="#/role/${e.id}">Ver como cliente</a> · <button type="button" class="link danger" data-a="event-cancel" data-v="${e.id}">Cancelar evento</button></p></div></div>`;
  return { html, title: 'Editar evento' };
}

/* ---------- créditos ---------- */
export function panelCredits() {
  const o = O(), v = o.venue, ord = o.creditOrder;
  const packs = CREDIT_PACKS.map((c, i) => `<button type="button" class="pack${i === 1 ? ' best' : ''}" data-a="credits-buy" data-v="${c}"${ord ? ' disabled' : ''}>` +
    `<b>${brl(c)}</b><span>${i === 0 ? 'Um destaque ou alguns avisos' : i === 1 ? 'Mais usado: um fim de semana inteiro' : 'Para o mês todo'}</span>${i === 1 ? '<em>Popular</em>' : ''}</button>`).join('');
  const pix = ord ? '<div class="paybox"><div class="pay-top"><b>Pague com Pix</b>' +
      `<span class="cd-wrap">expira em <b data-cd="${ord.expiresAt}" data-done="expirado">--:--</b></span></div>` +
      `<div class="qrbox"><div class="tk-qr"><div class="qr" data-qr="${esc(ord.pixCode || pixPayload('C' + ord.id, ord.amountCents))}"></div></div></div>` +
      `<p class="meta center">${brl(ord.amountCents)} em créditos para ${esc(v.name)}. Assim que o banco confirmar, o saldo aparece aqui.</p>` +
      (ord.pixCode ? `<button type="button" class="btn ghost" style="width:100%" data-a="copy" data-v="${esc(ord.pixCode)}" data-ok="Código Pix copiado">${IC.copy}Copiar código Pix</button>` : '') +
      (S.payments && S.payments.canSimulate ? `<button type="button" class="btn lime" style="width:100%;margin-top:8px" data-a="credits-sim" data-v="${ord.id}">Simular pagamento (teste)</button>` : '') + '</div>'
    : '';
  const html = `<div class="view in"><header class="topbar">${back('#/painel/promover')}<div class="tb-title"><b>Créditos</b></div></header><div class="body pad" data-sk="pcredits">` +
    `<div class="balance big">${IC.coins}<span><small>Saldo atual</small><b>${brl(v.creditsCents)}</b></span></div>` +
    '<p class="sub">Créditos pagam destaques no mapa, avisos para seguidores e ofertas relâmpago. Não expiram.</p>' +
    pix + `<h2 class="h-sec">${ord ? 'Outros pacotes' : 'Escolha um pacote'}</h2><div class="packs">${packs}</div>` +
    (ord ? '<p class="fine">Pague ou deixe o Pix atual expirar para gerar outro.</p>' : '') +
    '<h2 class="h-sec">Quanto custa cada promoção</h2><div class="list">' +
    Object.values(PROMOS).map((p) => `<div class="cpl"><span><b>${p.n}</b><span class="meta">${p.d}</span></span><b>${money(p.cost)}</b></div>`).join('') + '</div></div></div>';
  return { html, title: 'Créditos' };
}
