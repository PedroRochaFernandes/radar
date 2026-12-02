/**
 * Mapas com Leaflet + OpenStreetMap (carregados por CDN no index.html).
 * Para produção com muito acesso, troque o servidor de tiles por um provedor pago
 * (a política do tile.openstreetmap.org é para uso leve).
 */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const M = { map: null, layer: null, pick: null };

export const mapAvailable = () => typeof window !== 'undefined' && Boolean(window.L);

const PIN_SVG = '<svg viewBox="-10 -27 20 28" aria-hidden="true"><path class="head" d="M0 0C-3-5-9-10-9-17a9 9 0 1 1 18 0c0 7-6 12-9 17z"/><circle class="eye" cx="0" cy="-17" r="3.4"/></svg>';

function baseMap(el, center, zoom) {
  const L = window.L;
  const map = L.map(el, { zoomControl: false, attributionControl: false }).setView(center, zoom);
  L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);
  L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
  return map;
}

/**
 * pins: [{ id, lat, lng, cls, label, dest, live }]; onSelect(id) ao tocar num pino.
 * view: { center, zoom } salvo da última vez, para o mapa voltar onde estava.
 */
export function mountExploreMap(el, { pins, origin, selected, onSelect, view, onMove }) {
  destroyMap();
  if (!mapAvailable()) {
    el.innerHTML = '<div class="map-off"><b>Mapa indisponível</b><span>Sem conexão com o servidor de mapas. Use a lista.</span></div>';
    return false;
  }
  const L = window.L;
  M.map = baseMap(el, view ? view.center : [origin.lat, origin.lng], view ? view.zoom : 13);
  L.marker([origin.lat, origin.lng], { icon: L.divIcon({ className: '', html: '<div class="me-dot" title="Você"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false, keyboard: false }).addTo(M.map);
  M.layer = L.layerGroup().addTo(M.map);
  setPins(pins, selected, onSelect);
  M.map.on('moveend', () => onMove && onMove({ center: M.map.getCenter(), zoom: M.map.getZoom() }));
  return true;
}

export function setPins(pins, selected, onSelect) {
  if (!M.map || !M.layer) return;
  const L = window.L;
  M.layer.clearLayers();
  for (const p of pins) {
    const cls = `rpin ${p.cls}${p.dest ? ' dest' : ''}${p.id === selected ? ' sel' : ''}`;
    const icon = L.divIcon({ className: '', html: `<div class="${cls}">${p.live ? '<span class="pulse"></span>' : ''}${PIN_SVG}</div>`, iconSize: [30, 38], iconAnchor: [15, 38] });
    const m = L.marker([p.lat, p.lng], { icon, title: p.label, alt: p.label, riseOnHover: true, zIndexOffset: p.id === selected ? 1000 : p.dest ? 500 : 0 });
    m.on('click', () => onSelect(p.id));
    m.on('keypress', (ev) => { if (ev.originalEvent.key === 'Enter') onSelect(p.id); });
    m.addTo(M.layer);
  }
}

export function panTo(lat, lng, zoom) {
  if (M.map) M.map.setView([lat, lng], zoom || M.map.getZoom(), { animate: true });
}

export function destroyMap() {
  if (M.map) { M.map.remove(); M.map = null; M.layer = null; }
  if (M.pick) { M.pick.remove(); M.pick = null; }
}

export const hasExploreMap = () => Boolean(M.map);

/** Mapa para a casa marcar onde fica: toque ou arraste o pino. */
export function mountPickMap(el, { lat, lng, onPick }) {
  if (M.pick) { M.pick.remove(); M.pick = null; }
  if (!mapAvailable()) {
    el.innerHTML = '<div class="map-off"><span>Mapa indisponível agora. Tente de novo em instantes.</span></div>';
    return;
  }
  const L = window.L;
  M.pick = baseMap(el, [lat, lng], 15);
  const marker = L.marker([lat, lng], {
    draggable: true,
    icon: L.divIcon({ className: '', html: `<div class="rpin agora sel">${PIN_SVG}</div>`, iconSize: [30, 38], iconAnchor: [15, 38] })
  }).addTo(M.pick);
  const set = (ll) => { marker.setLatLng(ll); onPick(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6))); };
  M.pick.on('click', (ev) => set(ev.latlng));
  marker.on('dragend', () => set(marker.getLatLng()));
  M.pickMove = (la, ln) => { M.pick.setView([la, ln], 15); set({ lat: la, lng: ln }); };
}

/** Move o pino do mapa de cadastro (ao trocar o bairro). */
export function movePick(lat, lng) {
  if (M.pick && M.pickMove) M.pickMove(lat, lng);
}

/** Ponto em volta da casa para eventos do mesmo lugar não ficarem um em cima do outro. */
export function spread(lat, lng, index) {
  if (!index) return [lat, lng];
  const angle = index * 2.1, r = 0.00035;
  return [lat + Math.sin(angle) * r, lng + Math.cos(angle) * r];
}
