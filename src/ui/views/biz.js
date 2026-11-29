/** Painel do estabelecimento (Terraço Alto): reservas, conversas, promoções, agenda e avaliações. */
import { clockNow, ctx, custName, findEvent, optionOf, statusOf, thread } from '../../state.js';
import { BIZ_TEMPLATES, BIZ_VENUE, CROWD_OPTIONS, DAY_SHORT, PROFILE_VIEWS, PROMO_WINDOWS, PROMOS, VIBES } from '../../data/catalog.js';
import { canCheckIn, isActiveReservation } from '../../domain/booking.js';
import { byRecent, lastMessage, unreadForVenue } from '../../domain/chat.js';
import { brl, esc, money, plural } from '../../core/format.js';
import { hm } from '../../core/time.js';
import { IC, LOGO } from '../icons.js';
import { anim, backButton, cover, emptyState, eventCard, face, motif, pushInner, reservationChip, stars, venueAvatar } from '../pieces.js';
import { bubble, preview } from './chat.js';

const venueReservations = () => ctx.db.reservations.filter((R) => findEvent(R.ev).v === BIZ_VENUE);
const pendingCount = () => venueReservations().filter((R) => R.status === 'pendente').length;

export function vBizLogin(p) {
  return `<div class="view welcome${anim(p)}"><div class="body pad auth"><div class="auth-mark" style="margin-top:20px">${LOGO}</div>` +
    '<p class="step">RADAR para estabelecimentos</p><h1 class="h1">Encha a casa nas noites certas</h1>' +
    '<p class="sub">Agenda, reservas, conversas com clientes e destaque no mapa, num painel só.</p>' +
    `<ul class="perks"><li>${IC.check}Reservas com sinal pago via Pix</li><li>${IC.check}Clientes falam direto com a casa</li><li>${IC.check}Destaque a partir de R$ 20</li><li>${IC.check}Entrada pelo QR, sem planilha</li></ul>` +
    '<label class="field" for="b-email"><span>E-mail da casa</span><input id="b-email" type="email" value="contato@terracoalto.example" autocomplete="off"></label>' +
    '<button type="button" class="btn violet xl" data-a="biz-login">Entrar no painel</button>' +
    '<button type="button" class="link" data-a="biz-signup" style="text-align:center">Cadastrar meu estabelecimento</button>' +
    '<p class="fine center">Protótipo: o login é simulado e nada é enviado.</p></div></div>';
}

function reviewCard(p, r, i) {
  let reply;
  if (r.rp) reply = `<div class="rev-reply"><b>Sua resposta</b>${esc(r.rp)}</div>`;
  else if (p.revOpen === i) reply = `<form class="cprow" data-f="b-rev" data-i="${i}"><input id="b-rev" placeholder="Escreva uma resposta pública" autocomplete="off" maxlength="200" aria-label="Resposta"><button type="submit" class="btn violet">Publicar</button></form>`;
  else reply = `<button type="button" class="btn sm" style="justify-self:start" data-a="rev-open" data-i="${i}">Responder</button>`;
  return `<div class="revbiz"><div class="rev-top">${face(r.n)}<b>${esc(r.n)}</b>${stars(r.s)}<span class="meta" style="margin-left:auto">${r.w}</span></div><p>${esc(r.t)}</p>${reply}</div>`;
}

export function vBPainel(p) {
  const { venues, threads, reviews, biz } = ctx.db;
  const v = venues[BIZ_VENUE];
  const today = venueReservations().filter((R) => findEvent(R.ev).day === 'sex' && isActiveReservation(R));
  const pend = pendingCount(), unread = unreadForVenue(threads, BIZ_VENUE);
  const max = Math.max(...PROFILE_VIEWS.map(([, n]) => n));
  const kpi = (label, value, note) => `<div class="kpi"><span>${label}</span><b>${value}</b><em>${note}</em></div>`;
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="bp">` +
    `<header class="home-head" style="padding:6px 0 12px"><div><p class="hello">Sexta · ${clockNow()}</p><h1 class="h1">Painel</h1></div>${venueAvatar(BIZ_VENUE, 'lg')}</header>` +
    `<div class="bizcard">${cover(v.vibe, 'av lg', 'bizc')}<span><b>${esc(v.n)}</b><span class="meta">Rooftop · ${v.b} · ${stars(v.r)} ${v.r.toFixed(1).replace('.', ',')}</span>` +
    `<span class="line"><span class="chip ok">Verificado</span><span class="chip plain">Radar Pro</span><span class="chip plain">Créditos ${money(biz.credits)}</span></span></span></div>` +
    (pend ? `<button type="button" class="alert-card" data-a="btab" data-v="reservas">${IC.clock}<span>${pend} ${pend > 1 ? 'reservas esperando' : 'reserva esperando'} sua confirmação</span>${IC.chev}</button>` : '') +
    (unread ? `<button type="button" class="alert-card v" data-a="btab" data-v="conversas">${IC.chat}<span>${unread} ${unread > 1 ? 'mensagens sem resposta' : 'mensagem sem resposta'}</span>${IC.chev}</button>` : '') +
    '<h2 class="h-sec">Como está a casa agora?</h2><div class="seg">' +
    CROWD_OPTIONS.map(([k, l]) => `<button type="button" data-a="lot" data-v="${k}" aria-pressed="${v.lot === k}">${l}</button>`).join('') + '</div>' +
    '<p class="fine" style="margin-top:6px">Aparece no app para quem está decidindo onde ir.</p>' +
    '<h2 class="h-sec">Hoje pelo RADAR</h2><div class="kpis">' +
    kpi('Reservas', today.length, pend + ' para confirmar') +
    kpi('Pessoas esperadas', today.reduce((s, R) => s + R.qty, 0), '+40% vs. sexta passada') +
    kpi('Recebido antecipado', brl(today.reduce((s, R) => s + R.total, 0)).replace(',00', ''), 'cai na conta amanhã') +
    kpi('Entradas pelo QR', today.filter((R) => R.checkin).length, 'de ' + today.length + ' reservas') + '</div>' +
    '<h2 class="h-sec">Visualizações do perfil · 7 dias</h2><div class="chart"><div class="bars">' +
    PROFILE_VIEWS.map(([, n]) => `<div class="${n === max ? 'max' : ''}" style="height:${((n / max) * 100).toFixed(1)}%"><span>${n.toLocaleString('pt-BR')}</span></div>`).join('') +
    '</div><div class="days">' + PROFILE_VIEWS.map(([d]) => `<span>${d}</span>`).join('') + '</div></div>' +
    '<div class="insight"><b>Dica do RADAR:</b> sexta e sábado somam metade das suas visualizações. Um destaque das 20h às 23h pega quem ainda está decidindo para onde ir.</div>' +
    '<h2 class="h-sec">Avaliações recentes</h2>' + (reviews[BIZ_VENUE] || []).map((r, i) => reviewCard(p, r, i)).join('') +
    '</div></div>';
}

function reservationCard(R) {
  const e = findEvent(R.ev), o = optionOf(e, R.opt), me = R.cust === 'me', name = custName(R.cust);
  let actions = '';
  if (R.status === 'pendente') {
    actions = `<div class="rc-actions"><button type="button" class="btn sm ghost" data-a="r-no" data-id="${R.id}">Recusar</button><button type="button" class="btn sm lime" data-a="r-ok" data-id="${R.id}">${IC.check}Confirmar</button></div>`;
  } else if (canCheckIn(R)) {
    actions = `<div class="rc-actions"><button type="button" class="btn sm ghost" data-a="bchat" data-c="${esc(R.cust)}">${IC.chat}Conversar</button><button type="button" class="btn sm violet" data-a="r-in" data-id="${R.id}">${IC.qr}Ler QR na porta</button></div>`;
  } else if (R.checkin) {
    actions = `<span class="rc-done">${IC.check}Entrou às ${R.checkin}</span>`;
  }
  return `<div class="rcard ${R.status}"><div class="rc-top">${face(name, 34)}<span style="min-width:0"><b>${esc(name)}</b>${me ? '<span class="chip you">você, no outro celular</span>' : ''}` +
    `<span class="meta">${o.n} · ${plural(R.qty, 'pessoa', 'pessoas')} · chega ${hm(R.slot)}</span></span>${reservationChip(R)}</div>` +
    `<div class="rc-mid"><span>${esc(e.t)} · ${DAY_SHORT[e.day]}</span><span>${R.total ? brl(R.total) + ' · ' + esc(R.method) : 'Sem pagamento'}</span></div>` +
    (R.note ? `<p class="rc-note">“${esc(R.note)}”</p>` : '') + actions + '</div>';
}

export function vBRes(p) {
  const all = venueReservations();
  const sets = {
    pend: all.filter((R) => R.status === 'pendente'),
    hoje: all.filter((R) => findEvent(R.ev).day === 'sex' && isActiveReservation(R)),
    todas: all
  };
  const list = sets[p.rf];
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="bres"><h1 class="h1 mt">Reservas</h1><p class="sub">Confirme mesas e camarotes e registre a entrada pelo QR.</p>` +
    '<div class="seg" style="margin-bottom:14px">' + [['pend', `Pendentes (${sets.pend.length})`], ['hoje', `Hoje (${sets.hoje.length})`], ['todas', 'Todas']]
      .map(([k, l]) => `<button type="button" data-a="rf" data-v="${k}" aria-pressed="${p.rf === k}">${l}</button>`).join('') + '</div>' +
    (list.length ? `<div class="list">${list.map(reservationCard).join('')}</div>` : emptyState(IC.check, 'Tudo em dia', 'Nenhuma reserva esperando você agora.')) + '</div></div>';
}

export function vBConv(p) {
  const list = Object.values(ctx.db.threads).filter((t) => t.v === BIZ_VENUE && t.m.length).sort(byRecent);
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="bconv"><h1 class="h1 mt">Conversas</h1><p class="sub">Responder rápido aumenta reserva. Sua média hoje: 4 min.</p><div class="list">` +
    list.map((t) => {
      const l = lastMessage(t), name = custName(t.c);
      return `<button type="button" class="thread" data-a="bchat" data-c="${esc(t.c)}">${face(name, 40)}` +
        `<span style="min-width:0"><b>${esc(name)}${t.c === 'me' ? ' <span class="chip you">outro celular</span>' : ''}</b><span class="meta">${preview(l, 'v')}</span></span>` +
        `<span class="th-r"><small>${l.at}</small>${t.unV ? `<span class="badge s">${t.unV}</span>` : ''}</span></button>`;
    }).join('') + '</div></div></div>';
}

export function vBChat(p, t) {
  const T = thread(BIZ_VENUE, t.c), name = custName(t.c);
  const R = ctx.db.reservations.find((x) => x.cust === t.c && findEvent(x.ev).v === BIZ_VENUE && isActiveReservation(x));
  const pinned = R
    ? `<div class="pinned">${IC.ticket}<span><b>${optionOf(findEvent(R.ev), R.opt).n} · ${R.qty} pessoas · ${hm(R.slot)}</b><span class="meta">${R.status === 'pendente' ? 'Aguardando sua confirmação' : 'Confirmada'}</span></span>` +
      (R.status === 'pendente' ? `<button type="button" class="btn sm lime" data-a="r-ok" data-id="${R.id}">Confirmar</button>` : '') + '</div>'
    : '';
  return `<div class="view${anim(p)}"><header class="topbar chat-top">${backButton()}${face(name, 34)}<div class="tb-title"><b>${esc(name)}</b><small>${R ? 'Tem reserva hoje' : 'Cliente do RADAR'}</small></div></header>` +
    `<div class="body chat-body" data-autobottom="1" aria-live="polite">${pinned}<span class="day-sep">Hoje</span>${T.m.map((m) => bubble(m, m.f === 'v', false)).join('')}</div>` +
    '<div class="quick">' + BIZ_TEMPLATES.map((q) => `<button type="button" class="chip-btn" data-a="tpl" data-v="${esc(q)}">${esc(q)}</button>`).join('') +
    `<button type="button" class="chip-btn add" data-a="bcoupon">${IC.gift}Enviar cupom 15%</button></div>` +
    `<form class="composer" data-f="b-send"><input id="b-msg" placeholder="Responder como ${esc(ctx.db.venues[BIZ_VENUE].n)}" autocomplete="off" maxlength="300" value="${esc(p.draft)}" aria-label="Mensagem">` +
    `<button type="submit" class="send" aria-label="Enviar">${IC.send}</button></form></div>`;
}

export function vBPromo(p) {
  const pr = p.promo, conf = PROMOS[pr.type];
  const mine = ctx.db.events.filter((e) => e.v === BIZ_VENUE && statusOf(e).k !== 'fim');
  const e = mine.find((x) => x.id === pr.ev) || mine[0];
  const flash = pr.type === 'relampago';
  const preview = pr.type === 'destaque'
    ? eventCard({ ...e, dest: true }, 0)
    : '<div class="push static">' + pushInner({ tag: flash ? 'Relâmpago' : ctx.db.venues[BIZ_VENUE].n, t: flash ? pr.text : e.t, b: flash ? e.t + ' · acaba em 2h' : pr.text }) + '</div>';
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="bpromo"><h1 class="h1 mt">Promover</h1>` +
    `<p class="sub">Saldo: ${money(ctx.db.biz.credits)} em créditos. Todo conteúdo pago aparece marcado para quem vê.</p>` +
    (p.bought ? `<div class="okbox" role="status"><b>Pronto.</b> ${esc(p.bought)}</div>` : '') +
    '<form class="form" data-f="b-promo"><div class="opts" role="radiogroup" aria-label="Tipo de promoção">' +
    Object.entries(PROMOS).map(([k, o]) => `<label class="opt"><input type="radio" name="b-ptype" value="${k}" data-ch="ptype"${pr.type === k ? ' checked' : ''}><span><b>${o.n}</b><span>${o.d}</span></span><span class="price">${money(o.p)}</span></label>`).join('') + '</div>' +
    `<label class="field"><span>Evento</span><select id="b-pr-ev" data-ch="pr-ev">${mine.map((x) => `<option value="${x.id}"${x.id === e.id ? ' selected' : ''}>${esc(x.t)} · ${statusOf(x).l}</option>`).join('')}</select></label>` +
    `<label class="field"><span>Janela</span><select id="b-pr-win" data-ch="pr-win">${Object.entries(PROMO_WINDOWS).map(([k, l]) => `<option value="${k}"${pr.win === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` +
    (pr.type !== 'destaque' ? `<label class="field"><span>${flash ? 'Oferta' : 'Texto do aviso'}</span><input id="b-pr-text" maxlength="60" value="${esc(pr.text)}" autocomplete="off"></label>` : '') +
    `<div class="preview"><div class="lbl">Como aparece para quem sai</div>${preview}</div>` +
    `<div class="total"><span>Total</span><b>${money(conf.p)}</b></div>` + (p.buyErr ? `<p class="err" role="alert">${esc(p.buyErr)}</p>` : '') +
    '<button type="submit" class="btn violet xl">Pagar com créditos</button></form></div></div>';
}

export function vBAgenda(p) {
  const { events, reservations, user: U } = ctx.db;
  const mine = events.filter((e) => e.v === BIZ_VENUE);
  const card = (e) => {
    const vb = VIBES[e.vibe];
    return `<div class="rcard"><div class="rc-top"><span class="er-cover cover" style="--c1:${vb.c[0]};--c2:${vb.c[1]};width:44px;height:44px;border-radius:12px">${motif(vb.m, e.id)}</span>` +
      `<span style="min-width:0"><b>${esc(e.t)}</b><span class="meta">${statusOf(e).l} · ${money(e.p)}${e.recurring ? ' · toda semana' : ''}</span></span>${e.dest ? '<span class="chip dest">Destaque</span>' : ''}</div>` +
      `<div class="rc-mid"><span>${e.g + (U.going.has(e.id) ? 1 : 0)} pessoas vão</span><span>${plural(reservations.filter((R) => R.ev === e.id && isActiveReservation(R)).length, 'reserva', 'reservas')}</span></div></div>`;
  };
  return `<div class="view${anim(p)}"><div class="body pad" data-sk="bag"><h1 class="h1 mt">Agenda da casa</h1>` +
    `<p class="sub">O que você publica aqui aparece no mapa, na Home e nos avisos de quem segue a casa.</p><div class="list">${mine.map(card).join('')}</div>` +
    '<h2 class="h-sec">Novo evento</h2><form class="form" data-f="b-newev">' +
    '<label class="field"><span>Nome do evento</span><input id="b-ne-title" required maxlength="40" value="Sábado de Vinil"></label>' +
    '<div class="two"><label class="field"><span>Dia</span><select id="b-ne-day"><option value="sex">Hoje (sexta)</option><option value="sab" selected>Sábado</option><option value="dom">Domingo</option></select></label>' +
    '<label class="field"><span>Começa às</span><input id="b-ne-time" type="time" value="22:30" required></label></div>' +
    '<div class="two"><label class="field"><span>Entrada (R$)</span><input id="b-ne-price" type="number" min="0" max="500" step="5" value="30"></label>' +
    `<label class="field"><span>Vibe</span><select id="b-ne-vibe">${Object.entries(VIBES).map(([k, v]) => `<option value="${k}"${k === 'eletronica' ? ' selected' : ''}>${v.l}</option>`).join('')}</select></label></div>` +
    '<label class="check"><input type="checkbox" id="b-ne-rec" checked>Repetir toda semana</label>' +
    '<label class="check"><input type="checkbox" id="b-ne-res" checked>Aceitar lista e ingresso pelo RADAR</label>' +
    '<button type="submit" class="btn lime xl">Publicar no RADAR</button></form></div></div>';
}

export function bizTabs(p) {
  const pend = pendingCount(), unread = unreadForVenue(ctx.db.threads, BIZ_VENUE);
  const tabs = [['painel', 'Painel', IC.chart], ['reservas', 'Reservas', IC.ticket], ['conversas', 'Conversas', IC.chat], ['promover', 'Promover', IC.mega], ['agenda', 'Agenda', IC.cal]];
  return tabs.map(([k, l, icon]) => `<button type="button" data-a="btab" data-v="${k}"${p.tab === k ? ' aria-current="page"' : ''}>${icon}${l}` +
    (k === 'reservas' && pend ? `<span class="badge">${pend}</span>` : '') + (k === 'conversas' && unread ? `<span class="badge">${unread}</span>` : '') + '</button>').join('');
}

