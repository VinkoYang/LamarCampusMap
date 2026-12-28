// Lamar University campus map — main controller.
import { dist, bearing, formatDist, walkMinutes, pointAlong } from './geo.js';
import { WalkGraph, joinLegs, KIND, compassWord } from './graph.js';
import { Locator, NavSession, voice } from './nav.js';
import { ARView } from './ar.js';
import { PanoViewer } from './pano.js';
import { Indoor, stepRows, floorName } from './indoor.js';

const CAMPUS_CENTER = [-94.0745, 30.0405];
const ON_CAMPUS_M = 2500;          // farther than this from campus = treat as remote visitor
const DEFAULT_ORIGIN_ID = 'nancy-and-ken-evans-welcome-center';   // Admissions, campus tours
const EDIT = new URLSearchParams(location.search).has('edit');
const COMPASS_TEST = new URLSearchParams(location.search).has('compass');

const CAT = {
  academic:    { label: 'Academic',      color: '#C8102E', short: 'A' },
  engineering: { label: 'Engineering',   color: '#8E0B20', short: 'E' },
  library:     { label: 'Library',       color: '#2E4A7D', short: 'L' },
  student:     { label: 'Student life',  color: '#D9640B', short: 'S' },
  housing:     { label: 'Housing',       color: '#6E4A8E', short: 'H' },
  recreation:  { label: 'Athletics & recreation', color: '#2F6B45', short: 'R' },
  arts:        { label: 'Arts',          color: '#A3326B', short: 'Ar' },
  health:      { label: 'Health',        color: '#0F7680', short: '+' },
  admin:       { label: 'Administration & services', color: '#4A4340', short: 'Ad' },
  other:       { label: 'Building',      color: '#A79C93', short: '·' },
  parking:     { label: 'Parking',       color: '#1E5AA8', short: 'P' },
  food:        { label: 'Food',          color: '#D9640B', short: 'F' },
  bus:         { label: 'Bus stop',      color: '#1F7A4D', short: 'B' },
  police:      { label: 'Police',        color: '#1B1716', short: '!' },
  post:        { label: 'Post office',   color: '#4A4340', short: 'M' },
  bike:        { label: 'Bike parking',  color: '#1F7A4D', short: 'b' },
  ev:          { label: 'EV charging',   color: '#1F7A4D', short: 'ev' },
};

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── state ───────────────────────────────────────────────────────────────
const S = {
  places: new Map(),       // id → place {id, kind:'building'|'poi', name, cat, center, ...}
  graph: null,
  content: {},
  selected: null,
  dest: null,
  origin: null,            // {kind:'me'|'place', place?, lngLat, label}
  route: null,
  maneuvers: null,
  stepFree: localStorage.getItem('stepFree') === '1',
  session: null,
  pickingOrigin: false,
  stops: [],               // places to pass through on the way, in order
  pickingStop: false,
  is3D: true,
};
const locator = new Locator();
const ar = new ARView($('ar'));
const pano = new PanoViewer($('pano'));
let wakeLock = null;

// ── map ─────────────────────────────────────────────────────────────────
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
  center: CAMPUS_CENTER, zoom: 15.7, pitch: 45, bearing: -12,
  minZoom: 13.5, maxZoom: 20.5,
  maxBounds: [[-94.105, 30.015], [-94.045, 30.070]],
  attributionControl: { compact: true },
  dragRotate: true, pitchWithRotate: true,
});
map.touchZoomRotate.enableRotation();
const indoor = new Indoor(map);      // floor plans + indoor routes (data/indoor/)

const meEl = document.createElement('div');
meEl.className = 'me';
meEl.innerHTML = '<div class="cone"></div><div class="dot"></div>';
const meMarker = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map', pitchAlignment: 'map' });
const destEl = document.createElement('div'); destEl.className = 'dest-pin';
const destMarker = new maplibregl.Marker({ element: destEl });
const startEl = document.createElement('div'); startEl.className = 'start-pin';
const startMarker = new maplibregl.Marker({ element: startEl });
let stopMarkers = [];
function setStopMarkers(stops = []) {
  stopMarkers.forEach(m => m.remove());
  stopMarkers = stops.map(st => {
    const el = document.createElement('div');
    el.className = 'stop-pin';
    el.textContent = st.idx + 1;
    return new maplibregl.Marker({ element: el }).setLngLat(st.door).addTo(map);
  });
}
const MAX_STOPS = 5;

async function loadJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

const dataReady = Promise.all([
  loadJSON('data/buildings.geojson'), loadJSON('data/pois.geojson'), loadJSON('data/graph.json'),
  loadJSON('data/campus.geojson'), loadJSON('data/paths.geojson'),
  loadJSON('data/content.json').catch(() => ({ buildings: {} })),
  loadJSON('data/directory.json').catch(() => ({ units: [], people: [] })),
  loadJSON('data/parking.json').catch(() => null),
  loadJSON('data/panos.json').catch(() => ({ panos: [] })),
  indoor.load(),
]).then(([buildings, pois, graph, campus, paths, content, directory, parking, panos]) => {
  S.panos = new Map((panos.panos || []).filter(x => x.id && x.file && Number.isFinite(x.lng) && Number.isFinite(x.lat)).map(x => [x.id, x]));
  // lots from the campus parking map replace OSM's unnamed parking points
  if (parking) pois.features = pois.features.filter(f => f.properties.cat !== 'parking');
  S.graph = new WalkGraph(graph);
  S.graph.setObstacles(buildings.features.map(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]));
  S.content = content.buildings || {};
  for (const f of buildings.features) {
    const p = f.properties;
    const c = S.content[p.id] || {};
    S.places.set(p.id, {
      id: p.id, kind: 'building', name: c.display_name || p.name || 'Campus building', named: !!(c.display_name || p.name),
      short: shortName(p.name || c.display_name || ''),     // map-label name, used in compact rows ("Cherry Engineering 2628")
      cat: c.cat || p.cat, center: [p.cx, p.cy], ref: c.ref || p.ref, levels: p.levels, addr: p.addr,
      alt: [p.alt, ...(c.aliases || [])].filter(Boolean).join('; '), osm: p.osm,
      access: S.graph.access[p.id] || [], content: c,
    });
  }
  let k = 0;
  for (const f of pois.features) {
    const p = f.properties;
    const id = `poi-${p.cat}-${k++}`;
    p.id = id;
    const access = poiAccess(f.geometry.coordinates);
    let name = p.name;
    if (!name) {
      let best = null, bd = 250;
      for (const b of S.places.values()) {
        if (b.kind !== 'building' || !b.named) continue;
        const d = dist(b.center, f.geometry.coordinates);
        if (d < bd) { bd = d; best = b; }
      }
      name = `${CAT[p.cat]?.label || 'Place'}${best ? ` near ${shortName(best.name)}` : ''}`;
    }
    S.places.set(id, {
      id, kind: 'poi', name, named: !!p.name, cat: p.cat,
      center: f.geometry.coordinates, access, restricted: p.access === 'private', content: {},
    });
  }
  addDirectory(directory);
  addParking(parking);
  return { buildings, pois, campus, paths, parking };
});

// ── departments, offices, faculty rooms, room numbers ─────────────────────
// All of them live inside a building: they share its position and doors.
function roomFloor(room) {           // "2628" -> 2, "101" -> 1 (read from the number)
  const m = /^([1-9])\d{2,3}[A-Z]?$/i.exec(room || '');
  return m ? +m[1] : null;
}
function insidePlace(b, extra) {
  const loc = indoor.locate(b.id, extra.room);     // {room, level, c, label} when the building has floor plans
  return { cat: b.cat, center: loc ? loc.label : b.center, access: b.access, building: b, named: true, content: {}, ...extra,
    ...(loc ? { indoor: loc } : {}) };
}
function addDirectory(dir) {
  S.directory = { checked: dir.checked, depts: dir.depts || {} };
  for (const u of dir.units || []) {
    const b = S.places.get(u.building);
    if (b) S.places.set(u.id, insidePlace(b, { id: u.id, kind: u.kind, name: u.name, room: u.room, note: u.note,
      source: u.source, alt: (u.aliases || []).join('; ') }));
  }
  for (const p of dir.people || []) {
    const b = S.places.get(p.building);
    if (b) S.places.set(p.id, insidePlace(b, { id: p.id, kind: 'person', name: p.name, room: p.room,
      dept: S.directory.depts[p.dept] || '', source: p.source }));
  }
}
function addParking(pk) {
  S.parking = pk;
  if (!pk) return;
  for (const l of pk.lots) {
    const center = l.rings.length ? ringCenter(l.rings[0]) : l.points[0];
    S.places.set(l.id, { id: l.id, kind: 'lot', name: `Lot ${l.lot}`, named: true, cat: 'parking', center,
      access: poiAccess(center), lot: l, content: {}, alt: `${l.lot.replace('-', '')}; ${l.permits.join('; ')}` });
  }
}
function ringCenter(r) {
  let x = 0, y = 0;
  for (const p of r.slice(0, -1)) { x += p[0]; y += p[1]; }
  return [x / (r.length - 1), y / (r.length - 1)];
}
function visitorLotsNear(p, n = 2) {
  return [...S.places.values()].filter(l => l.kind === 'lot' && l.lot.permits.some(s => s.startsWith('Visitor')))
    .map(l => [dist(l.center, p.center), l]).sort((a, b) => a[0] - b[0]).slice(0, n);
}
function insideOf(b, kinds) { return [...S.places.values()].filter(p => p.building === b && kinds.includes(p.kind)); }
// a typed room number ("Cherry 2628", "2628 cherry", "lucas rm 101") becomes a place on demand
function roomPlace(b, room) {
  room = room.toUpperCase();
  const id = `room-${b.id}-${room.toLowerCase()}`;
  if (!S.places.has(id)) S.places.set(id, insidePlace(b, { id, kind: 'room', name: `${b.short} ${room}`, room, named: false }));
  return S.places.get(id);
}
function parseRoom(t) {
  const m = /(?:^|\s)(?:room |rm |#)?(\d{3,4}[a-z]?)(?:\s|$)/.exec(t);
  if (!m) return [];
  const words = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).split(/\s+/)
    .filter(w => w && !['room', 'rm', 'bldg', 'building', 'hall'].includes(w));
  if (!words.length) return [];
  const hits = [];
  for (const b of S.places.values()) {
    if (b.kind !== 'building' || !b.named) continue;
    const bw = norm(`${b.name} ${b.alt}`).split(/\s+/);
    if (words.every(w => w.length >= 3 && bw.some(x => x.startsWith(w)))) hits.push(b);
  }
  return hits.slice(0, 3).map(b => roomPlace(b, m[1]));
}
function placeIdFromHash(id) {        // rooms are not stored, so rebuild them from their id
  if (S.places.has(id)) return id;
  const m = /^room-(.+)-(\d{3,4}[a-z]?)$/.exec(id || '');
  const b = m && S.places.get(m[1]);
  return b ? roomPlace(b, m[2]).id : null;
}

// a POI has no footprint: connect it to the nearest network node(s)
function poiAccess(pt) {
  const g = S.graph;
  if (!g.mapped) {
    g.mapped = new Uint8Array(g.n);
    for (const e of g.edges) if (e.kind !== KIND.OPEN) { g.mapped[e.a] = 1; g.mapped[e.b] = 1; }
  }
  let best = -1, bd = Infinity, bestM = -1, bdM = Infinity;
  for (let i = 0; i < g.n; i++) {
    const d = dist(pt, g.coord[i]);
    if (d < bd) { bd = d; best = i; }
    if (g.mapped[i] && d < bdM) { bdM = d; bestM = i; }
  }
  const out = [];
  if (best >= 0) out.push([best, pt[0], pt[1]]);
  if (bestM >= 0 && bestM !== best) out.push([bestM, pt[0], pt[1]]);
  return out;
}

map.on('load', async () => {
  const { buildings, pois, campus, paths, parking } = await dataReady;
  // the base style's flat building layer would show under ours
  if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none');

  for (const f of buildings.features) {
    const p = f.properties;
    p.h = p.height || (p.levels ? p.levels * 4 : (p.name ? 11 : 5));
  }
  const labelPts = { type: 'FeatureCollection', features: buildings.features.filter(f => f.properties.name).map(f => ({
    type: 'Feature', properties: { id: f.properties.id, name: shortName(f.properties.name) },
    geometry: { type: 'Point', coordinates: [f.properties.cx, f.properties.cy] } })) };

  map.addSource('campus', { type: 'geojson', data: campus });
  map.addSource('paths', { type: 'geojson', data: paths });
  map.addSource('bldg', { type: 'geojson', data: buildings, promoteId: 'id' });
  map.addSource('labels', { type: 'geojson', data: labelPts });
  map.addSource('pois', { type: 'geojson', data: pois });
  // doors (from OSM or marked in the editor): small markers on the walls
  map.addSource('doors', { type: 'geojson', data: { type: 'FeatureCollection', features: buildings.features.flatMap(f =>
    (f.properties.doors || []).map(d => ({ type: 'Feature', properties: { sf: d.step_free ? 1 : 0 }, geometry: { type: 'Point', coordinates: d.c } }))) } });
  if (parking) {
    map.addSource('lots', { type: 'geojson', data: { type: 'FeatureCollection', features: [
      ...parking.lots.flatMap(l => l.rings.map(r => ({ type: 'Feature', properties: { lot: l.lot }, geometry: { type: 'Polygon', coordinates: [r] } }))),
      ...parking.other_parking.map(o => ({ type: 'Feature', properties: { lot: '' }, geometry: { type: 'Polygon', coordinates: [o.ring] } })),
    ] } });
    map.addSource('lot-pts', { type: 'geojson', data: { type: 'FeatureCollection', features: parking.lots.flatMap(l =>
      l.points.map(p => ({ type: 'Feature', properties: { id: l.id, lot: l.lot, v: l.permits.some(s => s.startsWith('Visitor')) ? 1 : 0 },
        geometry: { type: 'Point', coordinates: p } }))) } });
  }
  map.addSource('panos', { type: 'geojson', data: { type: 'FeatureCollection', features: [...S.panos.values()].map(x => ({
    type: 'Feature', properties: { id: x.id }, geometry: { type: 'Point', coordinates: [x.lng, x.lat] } })) } });
  map.addSource('route', { type: 'geojson', data: emptyFC() });
  map.addSource('route-done', { type: 'geojson', data: emptyFC() });
  map.addSource('acc', { type: 'geojson', data: emptyFC() });

  map.addLayer({ id: 'campus-fill', type: 'fill', source: 'campus', paint: { 'fill-color': '#C8102E', 'fill-opacity': 0.035 } });
  map.addLayer({ id: 'campus-line', type: 'line', source: 'campus',
    paint: { 'line-color': '#C8102E', 'line-width': 1.5, 'line-opacity': 0.45, 'line-dasharray': [3, 2] } });
  const walkWidth = ['interpolate', ['linear'], ['zoom'], 15, 0.8, 18, 2.2, 20, 4];
  map.addLayer({ id: 'walk', type: 'line', source: 'paths', minzoom: 15,
    filter: ['all', ['!=', ['get', 'kind'], 'road'], ['!=', ['get', 'kind'], 'steps']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#8A7E75', 'line-opacity': 0.75, 'line-width': walkWidth } });
  map.addLayer({ id: 'walk-steps', type: 'line', source: 'paths', minzoom: 15, filter: ['==', ['get', 'kind'], 'steps'],
    paint: { 'line-color': '#8A7E75', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 2, 18, 5, 20, 9], 'line-dasharray': [0.4, 0.4] } });
  map.addLayer({ id: 'acc', type: 'fill', source: 'acc', paint: { 'fill-color': '#1E6FD9', 'fill-opacity': 0.12 } });
  map.addLayer({ id: 'route-done', type: 'line', source: 'route-done', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#9C918A', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 3, 19, 8], 'line-opacity': 0.8 } });
  map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 6, 19, 14] } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#C8102E', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 3.5, 19, 9] } });
  map.addLayer({ id: 'bldg-3d', type: 'fill-extrusion', source: 'bldg', paint: {
    'fill-extrusion-color': ['case',
      ['boolean', ['feature-state', 'sel'], false], '#1B1716',
      ['match', ['get', 'cat'], ...Object.entries(CAT).filter(([k]) => !['parking','food','bus','police','post','bike','ev'].includes(k)).flatMap(([k, v]) => [k, v.color]), '#A79C93']],
    'fill-extrusion-height': ['get', 'h'],
    'fill-extrusion-opacity': 0.88,
    'fill-extrusion-vertical-gradient': true,
  } });
  if (parking) {
    map.addLayer({ id: 'lots-fill', type: 'fill', source: 'lots', minzoom: 14,
      paint: { 'fill-color': CAT.parking.color, 'fill-opacity': 0.12 } }, 'bldg-3d');
    map.addLayer({ id: 'lots-line', type: 'line', source: 'lots', minzoom: 14,
      paint: { 'line-color': CAT.parking.color, 'line-width': 1.2, 'line-opacity': 0.5 } }, 'bldg-3d');
    map.addLayer({ id: 'lot-pts', type: 'circle', source: 'lot-pts', minzoom: 14.5,
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.5, 7, 18, 13], 'circle-color': CAT.parking.color,
        'circle-stroke-color': ['case', ['==', ['get', 'v'], 1], '#FFD54A', '#fff'], 'circle-stroke-width': ['case', ['==', ['get', 'v'], 1], 3, 2] } });
    map.addLayer({ id: 'lot-txt', type: 'symbol', source: 'lot-pts', minzoom: 14.5,
      layout: { 'text-field': ['get', 'lot'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14.5, 7, 18, 11],
        'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
  }
  map.addLayer({ id: 'doors', type: 'circle', source: 'doors', minzoom: 17,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 17, 3, 19, 6], 'circle-color': ['case', ['==', ['get', 'sf'], 1], '#1F7A4D', '#1B1716'],
      'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  map.addLayer({ id: 'pois', type: 'circle', source: 'pois', minzoom: 15,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 6, 18, 11],
      'circle-color': ['match', ['get', 'cat'], 'parking', CAT.parking.color, 'food', CAT.food.color, 'bus', CAT.bus.color, '#4A4340'],
      'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'pois-txt', type: 'symbol', source: 'pois', minzoom: 15.5,
    layout: { 'text-field': ['match', ['get', 'cat'], 'parking', 'P', 'food', 'F', 'bus', 'B', 'police', '!', 'bike', 'b', 'ev', 'EV', '•'],
      'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15.5, 9, 18, 13], 'text-allow-overlap': true },
    paint: { 'text-color': '#fff' } });
  map.addLayer({ id: 'pano-pts', type: 'circle', source: 'panos', minzoom: 15.5,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15.5, 7, 18, 12], 'circle-color': '#0E6E78',
      'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'pano-txt', type: 'symbol', source: 'panos', minzoom: 15.5,
    layout: { 'text-field': '360', 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15.5, 6.5, 18, 9.5],
      'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
  map.addLayer({ id: 'labels', type: 'symbol', source: 'labels', minzoom: 15.3,
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 15.3, 10.5, 18, 14], 'text-max-width': 7,
      'text-padding': 3, 'symbol-sort-key': ['length', ['get', 'name']] },
    paint: { 'text-color': '#1B1716', 'text-halo-color': 'rgba(251,248,243,.95)', 'text-halo-width': 1.8 } });

  map.on('click', 'bldg-3d', e => {
    if (S.session || EDIT) return;
    const id = e.features[0]?.properties?.id;
    if (id) onPlaceTap(id);
  });
  map.on('click', 'pois', e => {
    if (S.session || EDIT) return;
    const p = e.features[0]?.properties;
    if (p?.id) onPlaceTap(p.id);
  });
  map.on('click', 'lot-pts', e => {
    if (S.session || EDIT) return;
    const p = e.features[0]?.properties;
    if (p?.id) onPlaceTap(p.id);
  });
  map.on('click', 'pano-pts', e => {
    if (S.session || EDIT) return;
    const id = e.features[0]?.properties?.id;
    if (id) openPano(id);
  });
  for (const l of ['bldg-3d', 'pois', 'lot-pts', 'pano-pts']) {
    map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer');
    map.on('mouseleave', l, () => map.getCanvas().style.cursor = '');
  }
  map.on('rotate', () => $('btn-north').style.setProperty('--b', `${-map.getBearing()}deg`));
  map.on('dragstart', () => { if (S.session) S.follow = false; });

  if (EDIT) {
    map.doubleClickZoom.disable();
    const { startEditor } = await import('./edit.js');
    startEditor({ map, toast });
    return;
  }
  if (COMPASS_TEST) { compassTestSheet(); return; }
  readHash();
});

function emptyFC() { return { type: 'FeatureCollection', features: [] }; }
function shortName(n) {
  return n.replace(/\s*\(Cardinal Village (\w+)\)/, ' (CV $1)').replace(/^James M\. "Jimmy" Simmons Music Building$/, 'Simmons Music Building')
    .replace(/^Health & Human Performance Complex, Building (\w)$/, 'HHP Complex $1');
}

let selectedFeatureId = null;
function highlight(id) {
  if (selectedFeatureId) map.setFeatureState({ source: 'bldg', id: selectedFeatureId }, { sel: false });
  const hp = id && S.places.get(id);
  const bp = hp?.building || hp;
  selectedFeatureId = bp?.kind === 'building' ? bp.id : null;
  if (selectedFeatureId) map.setFeatureState({ source: 'bldg', id: selectedFeatureId }, { sel: true });
}

// ── sheet ───────────────────────────────────────────────────────────────
const sheet = $('sheet');
let sheetDrag = null, sheetDragged = false;   // see the drag handlers below
function setSheet(html, { expanded = false, hidden = false } = {}) {
  if (sheetDrag) { sheetDrag = null; sheet.style.transition = ''; sheet.style.transform = ''; }
  $('sheet-content').innerHTML = html;
  sheet.classList.toggle('hide', hidden);
  sheet.classList.toggle('peek', !expanded);
  $('sheet-content').scrollTop = 0;
  requestAnimationFrame(syncSheetHeight);
}
function syncSheetHeight() {
  const h = sheet.classList.contains('hide') || innerWidth >= 760 ? 0 : sheet.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--sheet-h', `${h}px`);
}
$('sheet-grab').onclick = () => {
  if (sheetDragged) return;
  sheet.classList.toggle('peek'); requestAnimationFrame(syncSheetHeight);
};

// drag the sheet up / down with a finger. In peek state the whole sheet is a
// handle; when expanded, the content scrolls and a downward pull from its top
// collapses the sheet. A flick decides by speed, a slow drag by position.
const sheetBody = $('sheet-content');
function sheetStart(y, fromContent) {
  if (innerWidth >= 760 || sheet.classList.contains('hide') || document.body.dataset.mode === 'edit') return;
  const peek = sheet.classList.contains('peek');
  sheetDrag = { y0: y, trail: [[performance.now(), y]], peek, fromContent, active: false };
  sheetDragged = false;
}
function sheetMove(y, ev) {
  const d = sheetDrag;
  if (!d) return;
  const dy = y - d.y0;
  const pullAtTop = d.fromContent && !d.peek && sheetBody.scrollTop <= 0 && dy > 0;
  // claim the gesture early so the browser does not start scrolling instead
  if (ev?.cancelable && (d.peek || !d.fromContent || pullAtTop || d.active)) ev.preventDefault();
  if (!d.active) {
    if (Math.abs(dy) < 6) return;
    if (d.fromContent && !d.peek && !pullAtTop) { sheetDrag = null; return; }   // normal scroll
    d.active = true; sheetDragged = true;
    const hPeek = sheet.getBoundingClientRect().height;
    if (d.peek) sheet.classList.remove('peek');
    d.range = Math.max(0, sheet.getBoundingClientRect().height - (d.peek ? hPeek : peekHeight()));
    d.base = d.peek ? d.range : 0;
    sheet.style.transition = 'none';
  }
  const now = performance.now();
  d.trail.push([now, y]);
  while (d.trail.length > 2 && now - d.trail[0][0] > 120) d.trail.shift();
  let off = d.base + dy;
  if (off < 0) off /= 4;                                   // rubber band above full
  if (off > d.range) off = d.range + (off - d.range) / 4;  // and below peek
  d.off = off;
  sheet.style.transform = `translateY(${off}px)`;
}
function peekHeight() {               // height the sheet would have in peek state
  sheet.classList.add('peek');
  const h = sheet.getBoundingClientRect().height;
  sheet.classList.remove('peek');
  return h;
}
function sheetEnd() {
  const d = sheetDrag; sheetDrag = null;
  if (!d?.active) return;
  // finger speed over the last ~120 ms (px/ms, negative = upward)
  const [t0, y0] = d.trail[0], [t1, y1] = d.trail[d.trail.length - 1];
  const v = (y1 - y0) / Math.max(16, t1 - t0);
  const expand = v < -0.2 ? true : v > 0.2 ? false : d.off < d.range / 2;
  sheet.style.transition = '';
  sheet.style.transform = `translateY(${expand ? 0 : d.range}px)`;
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    sheet.removeEventListener('transitionend', finish);
    sheet.style.transition = 'none';
    sheet.style.transform = '';
    sheet.classList.toggle('peek', !expand);
    if (!expand) sheetBody.scrollTop = 0;
    void sheet.offsetHeight;          // apply before turning transitions back on
    sheet.style.transition = '';
    syncSheetHeight();
  };
  sheet.addEventListener('transitionend', finish);
  setTimeout(finish, 420);
  setTimeout(() => { sheetDragged = false; }, 50);
}
sheet.addEventListener('touchstart', e => {
  if (e.touches.length === 1) sheetStart(e.touches[0].clientY, !e.target.closest('.grab')); else sheetDrag = null;
}, { passive: true });
sheet.addEventListener('touchmove', e => sheetMove(e.touches[0].clientY, e), { passive: false });
sheet.addEventListener('touchend', sheetEnd);
sheet.addEventListener('touchcancel', sheetEnd);
// mouse, for desktop browsers in a narrow window
sheet.addEventListener('mousedown', e => { if (e.button === 0) sheetStart(e.clientY, !e.target.closest('.grab')); });
addEventListener('mousemove', e => { if (sheetDrag) sheetMove(e.clientY, null); });
addEventListener('mouseup', sheetEnd);
// a drag must not also count as a tap on whatever was under the finger
sheet.addEventListener('click', e => { if (sheetDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
new ResizeObserver(syncSheetHeight).observe(sheet);

function setMode(m) {
  document.body.dataset.mode = m;
  // see the route through the buildings while walking it
  if (map.getLayer('bldg-3d')) map.setPaintProperty('bldg-3d', 'fill-extrusion-opacity', m === 'nav' || m === 'preview' ? 0.45 : 0.88);
}

function homeSheet() {
  setMode('browse');
  indoor.hide();
  highlight(null);
  destMarker.remove(); startMarker.remove(); setStopMarkers();
  setSheet(`
    <div class="kicker">Beaumont, Texas</div>
    <div class="title">Lamar University<br>Campus Map</div>
    <div class="meta"><span>Tap a building, or search for one, to get walking directions.</span></div>
    <div class="actions">
      <button class="btn pri" data-act="search"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>Where to?</button>
      <button class="btn" data-act="locate">Near me</button>
      <a class="btn" href="walk.html">Campus in 3D</a>
    </div>
    <p class="fine more">Developed by <a href="https://wenhaoyang.com" target="_blank" rel="noopener">Wenhao Yang</a>. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>.
      Walking paths last updated ${esc((S.graph?.osmTimestamp || '').slice(0, 10))}.</p>`);
}

// ── place detail ────────────────────────────────────────────────────────
function onPlaceTap(id) {
  if (S.pickingOrigin) { chooseOrigin(id); return; }
  if (S.pickingStop) { chooseStop(id); return; }
  showPlace(id);
}

function showPlace(id, { fly = true } = {}) {
  const p = S.places.get(id);
  if (!p) return;
  S.selected = p;
  setMode('detail');
  highlight(id);
  closeResults();
  setChip(null);
  if (p.building) { insideSheet(p, fly); return; }
  indoor.hide();
  if (p.kind === 'lot') { lotSheet(p, fly); return; }
  const cat = CAT[p.cat] || CAT.other;
  const c = p.content || {};
  const meta = [p.ref && `Bldg ${esc(p.ref)}`, p.levels && `${p.levels} floor${p.levels > 1 ? 's' : ''}`, p.addr && esc(p.addr),
    p.restricted && 'Permit / restricted'].filter(Boolean);
  const here = S.lastFix ? dist(S.lastFix.lngLat, p.center) : null;
  if (here != null && here < ON_CAMPUS_M) meta.unshift(`${formatDist(here)} away`);
  const hasDirections = p.access?.length > 0;
  setSheet(`
    <div class="kicker"><span class="dot" style="background:${cat.color}"></span>${esc(cat.label)}</div>
    <div class="title">${esc(p.name)}</div>
    ${meta.length ? `<div class="meta">${meta.map(m => `<span>${m}</span>`).join('')}</div>` : ''}
    <div class="actions">
      ${hasDirections ? `<button class="btn pri" data-act="directions"><svg viewBox="0 0 24 24"><path d="M5 19 19 5M19 5h-8M19 5v8"/></svg>Directions</button>` : ''}
      ${p.kind === 'building' && p.named ? `<a class="btn" href="walk.html#at=${encodeURIComponent(id)}">3D walk</a>` : ''}
      <button class="btn" data-act="share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>Share</button>
    </div>
    <div class="more">
      ${c.desc ? `<div class="card">${esc(c.desc)}</div>` : ''}
      ${c.departments?.length ? `<div class="card"><h4>Inside</h4><ul>${c.departments.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}
      ${insideCard(p)}
      ${floorPlanCard(p)}
      ${p.kind === 'building' && S.parking ? (lots => lots.length ? `<div class="card"><h4>Visitor parking nearby</h4><div class="list">${lots.map(([d, l]) => resultRow(l, '').replace('</span></span></button>', ` · ${formatDist(d)}</span></span></button>`)).join('')}</div></div>` : '')(visitorLotsNear(p)) : ''}
      ${panoCard(p)}
      ${c.hours ? `<div class="card"><h4>Hours</h4>${esc(c.hours)}</div>` : ''}
      ${p.alt ? `<p class="fine">Also known as: ${esc(p.alt)}</p>` : ''}
    </div>`, { expanded: false });
  if (fly) {
    const pad = sheetPadding();
    map.flyTo({ center: p.center, zoom: Math.max(map.getZoom(), 17.2), pitch: S.is3D ? 50 : 0, padding: pad, duration: 900, essential: true });
  }
  history.replaceState(null, '', `#b=${encodeURIComponent(id)}`);
}

// ── 360° photos ─────────────────────────────────────────────────────────
function panoCard(b) {
  const list = [...(S.panos?.values() || [])].filter(x => x.building === b.id);
  if (!list.length) return '';
  return `<div class="card"><h4>360° photos</h4><div class="list">${list.map(x => `
    <button class="r" data-act="pano" data-pano="${esc(x.id)}"><span class="sw p360" style="background:#0E6E78">360</span>
      <span><span class="n">${esc(x.caption || 'Panorama')}</span><span class="m">${x.taken ? `Taken ${esc(x.taken)}` : 'Look around this spot'}</span></span></button>`).join('')}</div></div>`;
}
let panoBackHash = '';
async function openPano(id) {
  const x = S.panos.get(id);
  if (!x) return;
  if (!pano.open) panoBackHash = location.hash;
  $('pano-title').textContent = x.caption || 'Panorama';
  const b = x.building && S.places.get(x.building);
  $('pano-meta').textContent = [b?.name, x.taken && `Taken ${x.taken}`].filter(Boolean).join(' · ');
  $('pano-gyro').classList.remove('on');
  $('pano-gyro').hidden = !('DeviceOrientationEvent' in window);
  history.replaceState(null, '', `#pano=${encodeURIComponent(id)}`);
  try { await pano.show(x); } catch (err) { console.warn(err); }
}
function closePano() {
  pano.close();
  history.replaceState(null, '', panoBackHash || location.pathname);
}
$('pano-x').onclick = closePano;
$('pano-gyro').onclick = async () => {
  const btn = $('pano-gyro');
  if (pano.gyro) { pano.stopGyro(); btn.classList.remove('on'); return; }
  try { await pano.startGyro(); btn.classList.add('on'); } catch (err) { toast(err.message); }
};
$('pano').addEventListener('gyro-missing', () => { $('pano-gyro').classList.remove('on'); toast('This device has no motion sensor: drag to look around'); });
$('pano').addEventListener('view', e => {
  const h = e.detail.heading;
  $('pano-needle').style.transform = `rotate(${-h}deg)`;
  $('pano-facing').textContent = `Facing ${compassWord(h)}`;
});
addEventListener('keydown', e => { if (e.key === 'Escape' && pano.open) closePano(); });

function insideCard(b) {
  const units = insideOf(b, ['dept', 'office']).sort((x, y) => x.name.localeCompare(y.name));
  const people = insideOf(b, ['person']);
  if (!units.length && !people.length) return '';
  return `<div class="card inside"><h4>Departments &amp; offices</h4>
    <div class="list">${units.map(u => resultRow(u, '')).join('')}
    ${people.length ? `<button class="r" data-act="people"><span class="sw" style="background:#4A4340">${people.length}</span>
      <span><span class="n">Faculty offices</span><span class="m">College of Engineering, from lamar.edu</span></span></button>` : ''}</div></div>`;
}

function insideSheet(p, fly) {
  const b = p.building;
  const floor = p.indoor ? p.indoor.level : roomFloor(p.room);
  const kicker = { dept: 'Department', office: 'College office', person: 'Faculty office', room: 'Room' }[p.kind];
  const meta = [esc(b.name), p.room && `Room ${esc(p.room)}`, floor && `Floor ${floor}`].filter(Boolean);
  const here = S.lastFix ? dist(S.lastFix.lngLat, p.center) : null;
  if (here != null && here < ON_CAMPUS_M) meta.unshift(`${formatDist(here)} away`);
  const where = p.indoor
    ? `Room ${esc(p.room)} is on the ${floorName(floor)}, marked on the floor plan. Directions lead to the best door and then inside.`
    : p.room
    ? `Directions lead to ${esc(b.name)}.${floor ? ` Room ${esc(p.room)} should be on floor ${floor}; the floor is read from the room number.` : ''}`
    : `Directions lead to ${esc(b.name)}.`;
  const src = p.source ? `<p class="fine">Room as listed on <a href="${esc(p.source)}" target="_blank" rel="noopener">lamar.edu</a>, checked ${esc(S.directory?.checked || '')}. Offices change; check the page if in doubt.</p>`
    : p.indoor ? `<p class="fine">Room position from the floor-plan signs in ${esc(b.name)}, photographed ${esc(indoor.plan(b.id).checked)}.</p>`
    : `<p class="fine">Typed room number; this map does not hold a list of rooms.</p>`;
  setSheet(`
    <div class="kicker"><span class="dot" style="background:${(CAT[b.cat] || CAT.other).color}"></span>${kicker}${p.dept ? ` · ${esc(p.dept)}` : ''}</div>
    <div class="title">${esc(p.name)}</div>
    <div class="meta">${meta.map(m => `<span>${m}</span>`).join('')}</div>
    <div class="actions">
      ${b.access?.length ? `<button class="btn pri" data-act="directions"><svg viewBox="0 0 24 24"><path d="M5 19 19 5M19 5h-8M19 5v8"/></svg>Directions</button>` : ''}
      <button class="btn" data-act="building">Building</button>
      <button class="btn" data-act="share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>Share</button>
    </div>
    <div class="more">
      <div class="card">${where}</div>
      ${p.note ? `<div class="card">${esc(p.note)}</div>` : ''}
      ${src}
    </div>`, { expanded: false });
  if (p.indoor) indoor.show(b.id, floor, { pin: { c: p.indoor.label, level: floor, label: p.room }, route: null });
  else indoor.hide();
  if (fly) map.flyTo({ center: p.center, zoom: Math.max(map.getZoom(), p.indoor ? 18.6 : 17.2), pitch: S.is3D ? (p.indoor ? 35 : 50) : 0, padding: sheetPadding(), duration: 900, essential: true });
  history.replaceState(null, '', `#b=${encodeURIComponent(p.id)}`);
}

// buildings with floor plans: show a floor on the map
function floorPlanCard(b) {
  const plan = b.kind === 'building' && indoor.plan(b.id);
  if (!plan) return '';
  return `<div class="card"><h4>Floor plans</h4><div class="actions">${[...plan.levels].map(l =>
    `<button class="btn sm" data-act="floorplan" data-level="${l}">Floor ${l}</button>`).join('')}</div>
    <p class="fine">From the floor-plan signs in the building, photographed ${esc(plan.checked)}. Search a room number, such as "${esc(b.short)} ${esc(Object.keys(plan.rooms).find(r => /^2\d{3}$/.test(r)) || '')}", for directions to the room.</p></div>`;
}

function lotSheet(p, fly) {
  const l = p.lot, pk = S.parking;
  const here = S.lastFix ? dist(S.lastFix.lngLat, p.center) : null;
  const meta = [here != null && here < ON_CAMPUS_M && `${formatDist(here)} away`, l.approx && 'Approximate position'].filter(Boolean);
  setSheet(`
    <div class="kicker"><span class="dot" style="background:${CAT.parking.color}"></span>Parking</div>
    <div class="title">Lot ${esc(l.lot)}</div>
    ${meta.length ? `<div class="meta">${meta.map(m => `<span>${m}</span>`).join('')}</div>` : ''}
    <div class="actions">
      <button class="btn pri" data-act="directions"><svg viewBox="0 0 24 24"><path d="M5 19 19 5M19 5h-8M19 5v8"/></svg>Directions</button>
      <button class="btn" data-act="parked">I parked here</button>
      <button class="btn" data-act="share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>Share</button>
    </div>
    <div class="more">
      <div class="card"><h4>Who can park</h4>${l.permits.length ? `<ul>${l.permits.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`
        : 'This lot has no type in the map legend; check the permit rules.'}${l.note ? `<p>${esc(l.note)}</p>` : ''}</div>
      <p class="fine">From the <a href="${esc(pk.source_url)}" target="_blank" rel="noopener">${esc(pk.source)}</a>${l.approx
        ? `; the lot is placed from that map's drawing (typically within ${pk.placement_error_m.p80} m)` : ''}.
        Rules change each year: see <a href="${esc(pk.rules_url)}" target="_blank" rel="noopener">lamar.edu/parking</a>.</p>
    </div>`, { expanded: false });
  if (fly) map.flyTo({ center: p.center, zoom: Math.max(map.getZoom(), 17), pitch: 0, padding: sheetPadding(), duration: 900, essential: true });
  history.replaceState(null, '', `#b=${encodeURIComponent(p.id)}`);
}

function peopleSheet(b) {
  const people = insideOf(b, ['person']).sort((x, y) => x.name.localeCompare(y.name));
  setMode('browse');
  setSheet(`<div class="kicker">${esc(b.name)}</div><div class="title">Faculty offices</div>
    <p class="fine">College of Engineering faculty whose lamar.edu profile lists a room in this building (checked ${esc(S.directory?.checked || '')}).</p>
    <div class="list">${people.map(p => resultRow(p, '')).join('')}</div>`, { expanded: true });
}

function sheetPadding() {
  const wide = innerWidth >= 760;
  return wide ? { left: 420, top: 60, right: 60, bottom: 40 } : { top: 120, bottom: Math.min(360, sheet.getBoundingClientRect().height + 30), left: 30, right: 60 };
}

async function share(p) {
  const url = `${location.origin}${location.pathname}#b=${encodeURIComponent(p.id)}`;
  try {
    if (navigator.share) await navigator.share({ title: p.name, text: `${p.name} — Lamar University campus map`, url });
    else { await navigator.clipboard.writeText(url); toast('Link copied'); }
  } catch { /* cancelled */ }
}

// ── directions ──────────────────────────────────────────────────────────
async function directionsTo(p) {
  S.dest = p;
  if (!S.origin || S.origin.kind !== 'place') {
    const fix = await getFix(6000);
    if (fix && dist(fix.lngLat, CAMPUS_CENTER) < ON_CAMPUS_M) {
      S.origin = { kind: 'me', lngLat: fix.lngLat, label: 'Your location' };
    } else {
      const vc = S.places.get(DEFAULT_ORIGIN_ID);
      S.origin = { kind: 'place', place: vc, lngLat: doorOf(vc), label: vc?.name || 'Welcome Center', auto: true,
        remote: !!fix };
    }
  }
  planRoute();
}

function doorOf(p) {
  if (p?.access?.length) return [p.access[0][1], p.access[0][2]];
  return p.center;
}

// Walk from `from` through `stops` to `dest`, one leg per stop. Each leg
// after the first leaves from the door the previous leg arrived at.
// `first` = index of stops[0] in S.stops (for numbering after a reroute).
function routeVia(from, stops, dest, first = 0) {
  const legs = [];
  let start = from;
  for (const t of [...stops, dest]) {
    const inside = t === dest ? indoor.targets(t, t.access, S.stepFree) : null;   // doors + walk inside to the room
    const r = S.graph.route(start, inside || t.access, { stepFree: S.stepFree });
    if (!r) return null;
    if (inside) r.indoor = indoor.fromDoor(t, r.door, S.stepFree);
    legs.push({ route: r, name: r.indoor ? `${t.building.short}, ${r.indoor.entry}` : t.name });
    const end = r.coords[r.coords.length - 1];
    const door = t.access.reduce((b, a) => dist([a[1], a[2]], end) < dist([b[1], b[2]], end) ? a : b);
    start = dist([door[1], door[2]], end) < 2 ? [door] : t.access;
  }
  const out = joinLegs(legs, first);
  out.route.indoor = legs[legs.length - 1].route.indoor || null;
  return out;
}

function planRoute() {
  const p = S.dest;
  S.indoorRoute = null;
  if (S.origin.kind === 'place' && S.origin.place.indoor && p.indoor && S.origin.place.building === p.building) {
    const ir = indoor.between(S.origin.place, p, S.stepFree);
    if (ir) {
      S.stops = []; S.route = null;
      map.getSource('route')?.setData(emptyFC()); destMarker.remove(); startMarker.remove(); setStopMarkers();
      indoorSheet(ir, -1);
      history.replaceState(null, '', `#to=${encodeURIComponent(p.id)}&from=${encodeURIComponent(S.origin.place.id)}`);
      return;
    }
  }
  const from = S.origin.kind === 'place' && S.origin.place.access?.length ? S.origin.place.access : S.origin.lngLat;
  const res = routeVia(from, S.stops, p);
  if (!res) {
    toast(S.stops.length ? 'No walking route through these stops' : 'No walking route found');
    if (S.stops.length && S.route) { S.stops.pop(); planRoute(); }
    return;
  }
  const route = S.route = res.route;
  S.maneuvers = res.maneuvers;
  previewSheet();
  drawRoute(route);
  const b = route.coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(route.coords[0], route.coords[0]));
  map.fitBounds(b, { padding: sheetPadding(), maxZoom: 18, pitch: S.is3D ? 40 : 0, duration: 900 });
  history.replaceState(null, '', `#to=${encodeURIComponent(p.id)}${S.origin.kind === 'place' && !S.origin.auto ? `&from=${encodeURIComponent(S.origin.place.id)}` : ''}${S.stops.length ? `&via=${S.stops.map(x => encodeURIComponent(x.id)).join(',')}` : ''}`);
}

function drawRoute(route, along = 0) {
  const ahead = along > 0 ? sliceFrom(route, along) : route.coords;
  map.getSource('route')?.setData(line(ahead));
  map.getSource('route-done')?.setData(along > 0 ? line(sliceTo(route, along)) : emptyFC());
  destMarker.setLngLat(route.coords[route.coords.length - 1]).addTo(map);
  if (S.origin?.kind === 'place' && !S.session) startMarker.setLngLat(route.coords[0]).addTo(map); else startMarker.remove();
  setStopMarkers((route.stops || []).filter(st => !st.reached));
}
function line(coords) { return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }; }
function sliceFrom(route, s) {
  const out = [pointAlong(route.coords, route.cum, s)];
  for (let i = 0; i < route.coords.length; i++) if (route.cum[i] > s) out.push(route.coords[i]);
  return out.length > 1 ? out : [out[0], out[0]];
}
function sliceTo(route, s) {
  const out = [];
  for (let i = 0; i < route.coords.length; i++) if (route.cum[i] < s) out.push(route.coords[i]);
  out.push(pointAlong(route.coords, route.cum, s));
  return out.length > 1 ? out : [out[0], out[0]];
}

function previewSheet() {
  setMode('preview');
  highlight(S.dest.kind === 'building' ? S.dest.id : null);
  const r = S.route, m = S.maneuvers;
  const o = S.origin;
  const stairs = r.kinds.includes(KIND.STEPS);
  const openM = r.kinds.reduce((s, k, i) => s + (k === KIND.OPEN ? r.cum[i + 1] - r.cum[i] : 0), 0);
  const notes = [];
  if (o.auto && o.remote) notes.push(`You are not on campus right now, so this route starts at the ${esc(o.label)}. <b>Preview walk</b> plays the route on the map.`);
  else if (o.auto) notes.push(`Location is off or unavailable, so this route starts at the ${esc(o.label)}.`);
  if (openM > 40 && !S.stepFree) notes.push(`About ${formatDist(openM)} of this route crosses open ground (lawns, plazas, parking lots) where no walkway is mapped. To stay on mapped paths, turn on <b>Avoid stairs and unpaved shortcuts</b> below.`);
  if (o.kind === 'me' && r.snapDist > 60) notes.push(`You are ${formatDist(r.snapDist)} from the nearest mapped walkway; the first part of the route is a straight line.`);
  const nStops = S.stops.length;
  const legDist = (i) => (i < nStops ? r.stops[i].at : r.length) - (i > 0 ? r.stops[i - 1].at : 0);
  const stopRows = S.stops.map((st, i) => `
      <div class="leg stop"><span class="pt num">${i + 1}</span><span><span class="lbl">Stop ${i + 1} · ${walkMinutes(legDist(i))} min</span><br><span class="val">${esc(st.name)}</span></span>
        ${i > 0 ? `<button class="mini" data-act="stop-up" data-i="${i}" aria-label="Move stop ${i + 1} earlier"><svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>` : ''}
        <button class="mini" data-act="stop-rm" data-i="${i}" aria-label="Remove stop ${i + 1}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`).join('');
  setSheet(`
    <div class="big"><b>${walkMinutes(r.length + (r.indoor?.length || 0))} min</b><span>${formatDist(r.length)} walk${r.indoor ? ` + ${formatDist(r.indoor.length)} inside` : ''}${nStops ? ` · ${nStops} stop${nStops > 1 ? 's' : ''}` : ''}${stairs ? ' · includes stairs' : ''}</span></div>
    <div class="legs">
      <button class="leg" data-act="pick-origin"><span class="pt"></span><span><span class="lbl">From</span><br><span class="val">${esc(o.label)}</span></span><span class="chg">Change</span></button>${stopRows}
      <div class="leg"><span class="pt end"></span><span><span class="lbl">To${nStops ? ` · ${walkMinutes(legDist(nStops))} min` : ''}</span><br><span class="val">${esc(S.dest.name)}</span></span></div>
    </div>
    ${nStops < MAX_STOPS ? `<button class="addstop" data-act="add-stop"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add a stop</button>` : ''}
    <div class="actions">
      ${o.kind === 'me' ? `<button class="btn pri" data-act="start"><svg viewBox="0 0 24 24"><path d="M12 2 20 21 12 17 4 21Z"/></svg>Start</button>`
                        : `<button class="btn go" data-act="simulate"><svg viewBox="0 0 24 24"><path d="M7 4v16l13-8Z"/></svg>Preview walk</button>`}
      ${walk3d()}
      <button class="btn sm" data-act="close-route">Close</button>
    </div>
    ${notes.map(n => `<div class="note">${n}</div>`).join('')}
    <div class="more">
      <label class="switch"><span>Avoid stairs and unpaved shortcuts</span><input type="checkbox" id="stepfree" ${S.stepFree ? 'checked' : ''}></label>
      <div class="steps">${m.map(x => `
        <div class="step"><span class="turn">${turnSVG(x.type)}</span><span>${esc(x.text)}</span><span class="d">${x.leg ? formatDist(x.leg) : ''}</span></div>`).join('')}
      </div>
      ${r.indoor ? `<h4 class="inside-h">Inside ${esc(S.dest.building.name)}</h4><div class="steps">${stepRows(r.indoor, turnSVG, esc)}</div>` : ''}
      <p class="fine">Routes follow mapped walkways and campus drives. Some shortcuts across lawns and between buildings are not mapped yet.</p>
    </div>`, { expanded: false });
  if (r.indoor) indoor.show(r.indoor.bid, r.indoor.pts[0].level, { route: r.indoor, pin: null }); else indoor.hide();
  $('stepfree').onchange = e => { S.stepFree = e.target.checked; localStorage.setItem('stepFree', S.stepFree ? '1' : '0'); planRoute(); };
}

// the same route in the 3D campus; it knows buildings, so rooms and people use theirs
function walk3d() {
  const b = p => p && (p.building || p), to = b(S.dest), from = b(S.origin?.place);
  if (to?.kind !== 'building' || !to.named) return '';
  const h = new URLSearchParams({ to: to.id });
  if (from?.kind === 'building') h.set('from', from.id);
  const via = S.stops.map(b).filter(p => p.kind === 'building').map(p => p.id);
  if (via.length) h.set('via', via.join(','));
  return `<a class="btn" href="walk.html#${h}">3D walk</a>`;
}

function closeRoute() {
  stopNav(false);
  S.route = null; S.origin = null; S.stops = []; S.indoorRoute = null; indoor.hide();
  map.getSource('route')?.setData(emptyFC());
  map.getSource('route-done')?.setData(emptyFC());
  destMarker.remove(); startMarker.remove(); setStopMarkers();
  if (S.dest) showPlace(S.dest.id, { fly: false }); else homeSheet();
}

// choose a different starting point
function startPickOrigin() {
  S.pickingOrigin = true;
  $('picking-text').textContent = 'Choose a starting point';
  $('picking').hidden = false;
  setMode('browse');
  sheet.classList.add('hide'); syncSheetHeight();
  openResults('');
  $('q').focus();
}
function chooseOrigin(id) {
  S.pickingOrigin = false;
  $('picking').hidden = true;
  closeResults();
  if (id === 'me') {
    if (!S.lastFix) { toast('Location not available'); previewSheet(); return; }
    S.origin = { kind: 'me', lngLat: S.lastFix.lngLat, label: 'Your location' };
  } else {
    const p = S.places.get(id);
    S.origin = { kind: 'place', place: p, lngLat: doorOf(p), label: p.name };
  }
  planRoute();
}

// add a stop on the way
function startPickStop() {
  S.pickingStop = true;
  $('picking-text').textContent = `Choose stop ${S.stops.length + 1}`;
  $('picking').hidden = false;
  setMode('browse');
  sheet.classList.add('hide'); syncSheetHeight();
  openResults('');
  $('q').focus();
}
function chooseStop(id) {
  S.pickingStop = false;
  $('picking').hidden = true;
  closeResults();
  const p = S.places.get(id);
  if (!p?.access?.length) toast(p ? `No walking route to ${p.name}` : 'Not found');
  else if (p === S.dest || S.stops.includes(p)) toast(`${p.name} is already on this route`);
  else { S.stops.push(p); planRoute(); return; }
  setMode('preview'); previewSheet();
}

// ── inside a building: step list, moved through by hand (no GPS indoors) ─────
// cur = -1: preview of a route that stays inside (both ends in one building)
function indoorSheet(ir, cur) {
  S.indoorRoute = ir; S.indoorStep = cur;
  const b = S.dest.building, n = ir.steps.length, st = ir.steps[Math.max(cur, 0)];
  setMode(cur < 0 ? 'preview' : 'detail');
  highlight(null);
  const fine = `<p class="fine">Phones cannot follow you indoors, so move through the steps yourself. The route follows the floor-plan signs in ${esc(b.name)} (photographed ${esc(ir.plan.checked)}); some doors may be locked.</p>`;
  setSheet(cur < 0 ? `
    <div class="big"><b>${walkMinutes(ir.length)} min</b><span>${formatDist(ir.length)} inside ${esc(b.short)}${ir.steps.some(x => x.type === 'stairs') ? ' · includes stairs' : ''}</span></div>
    <div class="legs">
      <button class="leg" data-act="pick-origin"><span class="pt"></span><span><span class="lbl">From</span><br><span class="val">${esc(S.origin.label)}</span></span><span class="chg">Change</span></button>
      <div class="leg"><span class="pt end"></span><span><span class="lbl">To</span><br><span class="val">${esc(S.dest.name)}</span></span></div>
    </div>
    <div class="actions"><button class="btn pri" data-act="in-start">Steps</button><button class="btn sm" data-act="close-route">Close</button></div>
    <div class="more">
      <label class="switch"><span>Avoid stairs</span><input type="checkbox" id="stepfree" ${S.stepFree ? 'checked' : ''}></label>
      <div class="steps">${stepRows(ir, turnSVG, esc)}</div>${fine}</div>` : `
    <div class="kicker">Inside ${esc(b.short)} · step ${cur + 1} of ${n} · ${esc(floorName(st.level))}</div>
    <div class="title in-step">${esc(st.text)}</div>
    <div class="actions">
      <button class="btn" data-act="in-prev" ${cur === 0 ? 'disabled' : ''}>Back</button>
      <button class="btn pri" data-act="in-next">${cur === n - 1 ? 'Done' : 'Next'}</button>
    </div>
    <div class="more"><div class="steps">${stepRows(ir, turnSVG, esc, cur)}</div>${fine}</div>`, { expanded: false });
  if (cur < 0) $('stepfree').onchange = e => { S.stepFree = e.target.checked; localStorage.setItem('stepFree', S.stepFree ? '1' : '0'); planRoute(); };
  indoor.show(ir.bid, st.level, { route: ir, pin: null });
  indoor.highlightStep(cur < 0 ? null : st);
  if (cur < 0) {
    const bb = ir.pts.reduce((x, p) => x.extend(p.c), new maplibregl.LngLatBounds(ir.pts[0].c, ir.pts[0].c));
    map.fitBounds(bb, { padding: sheetPadding(), maxZoom: 19.3, pitch: S.is3D ? 35 : 0, duration: 800 });
  } else map.easeTo({ center: st.c, zoom: Math.max(map.getZoom(), 19), padding: sheetPadding(), duration: 600 });
  if (cur >= 0 && voice.on) voice.say(st.text);
}
function indoorDone() {
  const p = S.dest;
  S.route = null; S.origin = null; S.stops = []; S.indoorRoute = null; S.indoorStep = -1;
  map.getSource('route')?.setData(emptyFC()); destMarker.remove(); startMarker.remove();
  S.dest = null;
  showPlace(p.id, { fly: false });
}

// ── live navigation ─────────────────────────────────────────────────────
function startNav({ simulate = false } = {}) {
  const dest = S.dest;
  const stops = S.stops.slice();
  const reroute = (from, next) => routeVia(from, stops.slice(next), dest, next);
  S.session = new NavSession({ route: S.route, maneuvers: S.maneuvers, dest, reroute });
  S.session.simulated = simulate;
  S.follow = true;
  S.session.addEventListener('reroute', () => { S.route = S.session.route; drawRoute(S.route); toast('Rerouting'); });
  S.session.addEventListener('arrive', arrived);
  S.session.addEventListener('stop', e => { toast(`Stop ${e.detail.idx + 1}: ${e.detail.name}`); setStopMarkers(S.session.pendingStops); });
  setMode('nav');
  startMarker.remove();
  navSheet();
  if (simulate) {
    locator.simulate(S.route, Math.max(2.75, S.route.length / 90));   // whole route in ~90 s
  } else {
    locator.start();
    if (S.lastFix) onFix(S.lastFix);
  }
  requestWakeLock();
  voice.say(`${S.maneuvers[0].text}. ${S.dest.name} is ${walkMinutes(S.route.length)} minutes away${stops.length ? `, with ${stops.length} stop${stops.length > 1 ? 's' : ''} on the way` : ''}.`);
  renderNav(S.session.state);
  map.easeTo({ center: S.route.coords[0], zoom: 18.3, pitch: S.is3D ? 55 : 0, bearing: bearing(S.route.coords[0], pointAlong(S.route.coords, S.route.cum, 20)), duration: 900,
    padding: navPadding() });
}

function navPadding() { return innerWidth >= 760 ? { left: 420, top: 160, bottom: 40, right: 40 } : { top: 170, bottom: 190, left: 20, right: 20 }; }

function navSheet() {
  setSheet(`
    <div class="navbar">
      <div class="eta"><b id="nv-min">—</b><span id="nv-sub">—</span></div>
      <div class="sp"></div>
      <button class="round ar" data-act="ar" aria-label="Camera guidance">AR</button>
      <button class="round ${voice.on ? '' : 'muted'}" data-act="voice" aria-label="Voice guidance">
        <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9Z"/><path class="wave" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg></button>
      <button class="round end" data-act="end" aria-label="End navigation"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <div class="progress"><i id="nv-prog"></i></div>`, { expanded: true });
}

function renderNav(st) {
  if (!st) return;
  const n = st.next;
  $('sign-icon').innerHTML = turnSVG(n.type);
  $('sign-dist').textContent = (n.type === 'arrive' || n.type === 'stop') && st.toNext < 15 ? 'Here' : formatDist(st.toNext);
  $('sign-text').textContent = n.text;
  const then = st.after && st.toNext < 60 && st.after.at - n.at < 40 ? st.after : null;
  $('sign-then').hidden = !then;
  if (then) $('sign-then').innerHTML = `Then <span class="turn">${turnSVG(then.type)}</span> ${esc(then.text)}`;
  $('sign').classList.toggle('off', st.offRoute);
  const min = $('nv-min');
  if (min) {
    min.textContent = `${walkMinutes(st.remaining)} min`;
    const eta = new Date(Date.now() + st.remaining / 1.25 * 1000);
    $('nv-sub').innerHTML = `${formatDist(st.remaining)} · arrive ${eta.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${S.session?.simulated ? '<span class="sim-tag">Preview</span>' : ''}`;
    $('nv-prog').style.width = `${(st.progress * 100).toFixed(1)}%`;
  }
  // AR overlay mirrors the sign
  $('ar-icon').innerHTML = turnSVG(n.type);
  $('ar-dist').textContent = $('sign-dist').textContent;
  $('ar-text').textContent = n.text;
  $('ar-remaining').textContent = `${formatDist(st.remaining)} · ${walkMinutes(st.remaining)} min`;
  ar.update(st);
}

function arrived() {
  const p = S.dest;
  S.stops = []; setStopMarkers();
  renderNav(S.session.state);
  stopNav(true);
  if (S.route?.indoor) { indoorSheet(S.route.indoor, 0); return; }
  setMode('detail');
  setSheet(`
    <div class="arrive-badge"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17 19 7"/></svg></div>
    <div class="kicker">You have arrived</div>
    <div class="title">${esc(p.name)}</div>
    <div class="actions"><button class="btn pri" data-act="done">Done</button><button class="btn" data-act="share">Share</button></div>`, { expanded: true });
}

function stopNav(clearRoute) {
  if (ar.open) ar.stop();
  if (S.session?.simulated) {
    locator.stopSim();
    // put the marker back where the phone really is (or hide it)
    if (S.lastFix) { meMarker.setLngLat(S.lastFix.lngLat); meEl.classList.remove('sim'); }
    else { meMarker.remove(); map.getSource('acc')?.setData(emptyFC()); }
  }
  S.session = null;
  releaseWakeLock();
  map.getSource('route-done')?.setData(emptyFC());
  if (clearRoute) map.getSource('route')?.setData(emptyFC());
}

function endNav() {
  stopNav(false);
  setMode('preview');
  drawRoute(S.route);
  previewSheet();
}

async function openAR() {
  try {
    await ar.start({ name: S.dest.name, door: S.route.coords[S.route.coords.length - 1] });
    $('ar-dest').textContent = S.dest.name;
    ar.update(S.session?.state);
  } catch (e) {
    toast(e.message || 'Camera not available');
  }
}
$('ar-close').onclick = () => ar.stop();

// ── compass test (?compass=1): checks the AR heading anywhere, no campus needed ──
function compassTestSheet() {
  setMode('detail');
  setSheet(`
    <div class="kicker">AR compass test</div>
    <div class="title">Does the arrow point north?</div>
    <div class="meta"><span>Works anywhere; you do not need to be on campus.</span></div>
    <div class="actions"><button class="btn pri" data-act="compass-start">Open camera</button></div>
    <div class="card"><ol style="padding-left:18px">
      <li>Stand away from large metal objects and speakers.</li>
      <li>Hold the phone upright, camera facing ahead, as if taking a photo.</li>
      <li>Turn slowly until the red arrow points straight ahead and the “North” tag is centred. You should now be facing north.</li>
      <li>Check with the phone's own Compass app: it should read about 0° (N). Then face east, south and west and compare the number at the top of the camera view with the Compass app.</li>
    </ol></div>
    <p class="fine">A difference under about 10° is fine. Write down the phone model, browser and any direction that is off.</p>`, { expanded: true });
}

async function startCompassTest() {
  const here = S.lastFix?.lngLat || CAMPUS_CENTER;     // position does not matter for this test
  const north = [here[0], here[1] + 0.0027];           // ~300 m due north
  $('ar').classList.add('debug');
  try {
    await ar.start({ name: 'North', door: north });
  } catch (e) { toast(e.message || 'Camera not available'); return; }
  $('ar-dest').textContent = 'North';
  $('ar-icon').innerHTML = '';
  $('ar-dist').textContent = 'N';
  $('ar-text').textContent = 'The arrow points to north';
  $('ar-remaining').textContent = '';
  ar.update({ fix: { lngLat: here, heading: null }, lookAhead: north });
}

async function requestWakeLock() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
function releaseWakeLock() { wakeLock?.release?.(); wakeLock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.session) requestWakeLock(); });

// ── location ────────────────────────────────────────────────────────────
locator.addEventListener('fix', e => onFix(e.detail));
locator.addEventListener('error', e => {
  const code = e.detail?.code;
  if (code === 1) toast('Location permission is off. Turn it on in browser settings for live directions.');
});

function onFix(fix) {
  if (!fix.simulated) {
    S.lastFix = fix;
    if (S.session?.simulated) return;             // a preview walk owns the marker
  } else if (!S.session?.simulated) return;       // stray tick after a preview ended
  meMarker.setLngLat(fix.lngLat).addTo(map);
  meEl.classList.toggle('sim', !!fix.simulated);
  const h = fix.heading ?? (ar.heading != null ? ar.heading : null);
  meEl.classList.toggle('has-h', h != null);
  if (h != null) meEl.style.setProperty('--h', `${h}deg`);
  map.getSource('acc')?.setData(fix.accuracy > 8 ? circle(fix.lngLat, fix.accuracy) : emptyFC());
  $('btn-locate').classList.add('on');
  const ses = S.session;
  if (ses && (ses.simulated === !!fix.simulated)) {
    const st = ses.update(fix);
    if (!S.session) return;     // arrived
    drawRoute(ses.route, st.along);
    renderNav(st);
    if (S.follow) {
      const ahead = pointAlong(ses.route.coords, ses.route.cum, st.along + 25);
      map.easeTo({ center: fix.lngLat, bearing: bearing(fix.lngLat, ahead), duration: 600, padding: navPadding(), essential: true });
    }
  }
}

function getFix(timeout) {
  if (S.lastFix && Date.now() - S.lastFix.t < 30000 && !S.lastFix.simulated) return Promise.resolve(S.lastFix);
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; locator.removeEventListener('fix', h); resolve(v); } };
    const h = e => { if (!e.detail.simulated) finish(e.detail); };
    locator.addEventListener('fix', h);
    locator.addEventListener('error', () => finish(null), { once: true });
    locator.start();
    setTimeout(() => finish(null), timeout);
    toast('Finding your location…');
  });
}

function circle(c, r) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * 2 * Math.PI;
    pts.push([c[0] + r * Math.cos(a) / (111320 * Math.cos(c[1] * Math.PI / 180)), c[1] + r * Math.sin(a) / 110540]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } };
}

async function locateMe() {
  const fix = await getFix(10000);
  if (!fix) { toast('Location unavailable'); return; }
  if (dist(fix.lngLat, CAMPUS_CENTER) > ON_CAMPUS_M) {
    toast(`You are ${formatDist(dist(fix.lngLat, CAMPUS_CENTER))} from campus`);
    return;
  }
  map.flyTo({ center: fix.lngLat, zoom: 17.5, duration: 800 });
  if (S.session) S.follow = true;
}

// ── search ──────────────────────────────────────────────────────────────
const q = $('q'), results = $('results');
function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9& ]+/g, ' ').trim(); }

function search(text) {
  const t = norm(text);
  const all = [...S.places.values()].filter(p => p.named || p.kind === 'poi');
  if (!t) return all.filter(p => p.kind === 'building').sort((a, b) => a.name.localeCompare(b.name));
  const words = t.split(/\s+/);
  const rooms = parseRoom(t);
  const scored = [];
  for (const p of all) {
    const extra = p.kind === 'person' ? `${norm(p.dept)} faculty office` : p.kind === 'dept' ? 'department' : p.kind === 'office' ? 'office' : '';
    const name = norm(p.name), hay = `${name} ${norm(p.alt)} ${norm(p.ref)} ${p.building ? '' : norm(CAT[p.cat]?.label)} ${norm((p.content.departments || []).join(' '))} ${extra}`;
    if (!words.every(w => hay.includes(w))) continue;
    let s = 0;
    if (name === t) s += 100;
    if (p.alt && p.alt.split(/;\s*/).some(a => norm(a) === t)) s += 80;   // "ECE", "ISE", "dean"
    if (name.startsWith(t)) s += 40;
    if (name.split(' ').some(w => w.startsWith(words[0]))) s += 20;
    if (name.includes(t)) s += 10;
    if (p.kind === 'poi') s -= 5;
    if (p.kind === 'person' && !name.includes(words[0])) s -= 3;   // matched on department only
    scored.push([s, p]);
  }
  return [...rooms, ...scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).map(x => x[1])];
}

function resultRow(p, text) {
  const cat = CAT[p.cat] || CAT.other;
  let name = esc(p.name);
  const t = text.trim();
  if (t) {
    const i = p.name.toLowerCase().indexOf(t.toLowerCase());
    if (i >= 0) name = `${esc(p.name.slice(0, i))}<mark>${esc(p.name.slice(i, i + t.length))}</mark>${esc(p.name.slice(i + t.length))}`;
  }
  const d = S.lastFix && dist(S.lastFix.lngLat, p.center) < ON_CAMPUS_M ? ` · ${formatDist(dist(S.lastFix.lngLat, p.center))}` : '';
  let sw = cat.short, sub = cat.label;
  if (p.kind === 'lot') {
    sw = 'P';
    sub = p.lot.permits.length ? p.lot.permits.map(s => s.split(/[:(]/)[0].trim()).join(' · ') : 'Parking';
  }
  if (p.building) {
    sw = { dept: 'D', office: 'O', room: '#', person: p.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('') }[p.kind];
    const at = `${p.building.short}${p.room ? ` ${p.room}` : ''}`;
    sub = p.kind === 'person' ? `${p.dept} · ${at}` : p.kind === 'room' ? `Room in ${p.building.name}` : at;
  }
  return `<button class="r" role="option" data-id="${esc(p.id)}"><span class="sw" style="background:${cat.color}">${esc(sw)}</span>
    <span><span class="n">${name}</span><span class="m">${esc(sub)}${d}</span></span></button>`;
}

function openResults(text) {
  let list = search(text);
  const extra = S.pickingOrigin && S.lastFix ? `<button class="r" data-id="me"><span class="sw" style="background:#1E6FD9">●</span><span><span class="n">Your location</span></span></button>` : '';
  results.innerHTML = extra + (list.length ? list.slice(0, 40).map(p => resultRow(p, text)).join('') : `<div class="empty">No match for “${esc(text)}”.</div>`);
  results.hidden = false;
  $('q-clear').hidden = !text;
}
function closeResults() { results.hidden = true; q.blur(); }

q.addEventListener('focus', () => openResults(q.value));
q.addEventListener('input', () => openResults(q.value));
q.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const first = results.querySelector('.r'); if (first) first.click(); }
  if (e.key === 'Escape') closeResults();
});
$('q-clear').onclick = () => { q.value = ''; openResults(''); q.focus(); };
results.addEventListener('click', e => {
  const r = e.target.closest('.r');
  if (!r) return;
  q.value = ''; $('q-clear').hidden = true;
  if (S.pickingOrigin) { chooseOrigin(r.dataset.id); return; }
  if (S.pickingStop) { chooseStop(r.dataset.id); return; }
  closeResults();
  showPlace(r.dataset.id);
});
map.on('click', () => { if (!results.hidden) closeResults(); });
$('pick-cancel').onclick = () => { S.pickingOrigin = S.pickingStop = false; $('picking').hidden = true; closeResults(); setMode('preview'); previewSheet(); };

// category chips → list in the sheet
let activeChip = null;
function setChip(cat) {
  activeChip = cat;
  document.querySelectorAll('#chips button').forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
}
$('chips').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const cat = b.dataset.cat;
  if (activeChip === cat) { setChip(null); homeSheet(); return; }
  setChip(cat);
  const cats = cat === 'academic' ? ['academic', 'library', 'arts', 'health'] : cat === 'student' ? ['student', 'admin'] : [cat];
  const list = [...S.places.values()].filter(p => !p.building && cats.includes(p.cat) && (p.named || p.kind === 'poi'))
    .sort((a, b) => (S.lastFix ? dist(S.lastFix.lngLat, a.center) - dist(S.lastFix.lngLat, b.center) : 0) || a.name.localeCompare(b.name));
  setMode('browse');
  highlight(null);
  setSheet(`<div class="kicker">${list.length} places</div><div class="title">${esc(b.textContent)}</div>
    <div class="list">${list.map(p => resultRow(p, '')).join('')}</div>`, { expanded: true });
  if (list.length) {
    const bb = list.reduce((x, p) => x.extend(p.center), new maplibregl.LngLatBounds(list[0].center, list[0].center));
    map.fitBounds(bb, { padding: { top: 140, bottom: innerWidth >= 760 ? 40 : 380, left: innerWidth >= 760 ? 420 : 40, right: 60 }, maxZoom: 17.5, duration: 800 });
  }
});

// ── sheet actions ───────────────────────────────────────────────────────
$('sheet-content').addEventListener('click', e => {
  const r = e.target.closest('.r');
  if (r && r.dataset.id) { showPlace(r.dataset.id); return; }
  const a = e.target.closest('[data-act]')?.dataset.act;
  if (!a) return;
  switch (a) {
    case 'search': q.focus(); break;
    case 'building': showPlace(S.selected.building.id, { fly: false }); break;
    case 'people': peopleSheet(S.selected); break;
    case 'locate': locateMe(); break;
    case 'directions':
      S.stops = [];
      S.origin = S.parkedAt && S.parkedAt !== S.selected
        ? { kind: 'place', place: S.parkedAt, lngLat: S.parkedAt.center, label: S.parkedAt.name } : null;
      S.parkedAt = null;
      directionsTo(S.selected); break;
    case 'parked':
      S.parkedAt = S.selected;
      toast(`Walking from ${S.selected.name}: now pick where you are going`);
      q.focus(); break;
    case 'share': share(S.dest && document.body.dataset.mode !== 'detail' ? S.dest : (S.selected || S.dest)); break;
    case 'start': startNav(); break;
    case 'simulate': startNav({ simulate: true }); break;
    case 'close-route': S.dest = null; closeRoute(); if (S.selected) showPlace(S.selected.id, { fly: false }); break;
    case 'pick-origin': startPickOrigin(); break;
    case 'floorplan': {
      const lv = +e.target.closest('[data-act]').dataset.level;
      indoor.show(S.selected.id, lv, { pin: null, route: null });
      map.easeTo({ center: S.selected.center, zoom: Math.max(map.getZoom(), 18.3), padding: sheetPadding(), duration: 600 });
      break;
    }
    case 'in-start': indoorSheet(S.indoorRoute, 0); break;
    case 'in-next': if (S.indoorStep < S.indoorRoute.steps.length - 1) indoorSheet(S.indoorRoute, S.indoorStep + 1); else indoorDone(); break;
    case 'in-prev': if (S.indoorStep > 0) indoorSheet(S.indoorRoute, S.indoorStep - 1); break;
    case 'in-step': if (S.indoorRoute && S.indoorStep >= 0) indoorSheet(S.indoorRoute, +e.target.closest('[data-act]').dataset.i); break;
    case 'pano': openPano(e.target.closest('[data-act]').dataset.pano); break;
    case 'add-stop': startPickStop(); break;
    case 'stop-rm': S.stops.splice(+e.target.closest('[data-act]').dataset.i, 1); planRoute(); break;
    case 'stop-up': { const i = +e.target.closest('[data-act]').dataset.i; [S.stops[i - 1], S.stops[i]] = [S.stops[i], S.stops[i - 1]]; planRoute(); break; }
    case 'end': endNav(); break;
    case 'voice': voice.set(!voice.on); e.target.closest('.round').classList.toggle('muted', !voice.on); if (voice.on) voice.say('Voice guidance on.'); break;
    case 'ar': openAR(); break;
    case 'compass-start': startCompassTest(); break;
    case 'done': S.route = null; S.origin = null; S.stops = []; S.indoorRoute = null; map.getSource('route')?.setData(emptyFC()); destMarker.remove(); showPlace(S.dest.id, { fly: false }); S.dest = null; break;
  }
});

// ── map buttons ─────────────────────────────────────────────────────────
$('btn-locate').onclick = locateMe;
$('btn-3d').onclick = () => {
  S.is3D = !S.is3D;
  map.easeTo({ pitch: S.is3D ? 50 : 0, duration: 500 });
  $('btn-3d').textContent = S.is3D ? '3D' : '2D';
};
$('btn-north').onclick = () => map.easeTo({ bearing: 0, duration: 500 });

// ── deep links: #b=<id>, #to=<id>[&from=<id>][&via=<id>,<id>] ───────────────────────────
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const b = h.get('b'), to = placeIdFromHash(h.get('to')), from = placeIdFromHash(h.get('from')), pn = h.get('pano');
  if (pn && S.panos.has(pn)) {
    const x = S.panos.get(pn);
    if (x.building && S.places.has(x.building)) showPlace(x.building, { fly: false });   // sets #b=…, the hash to return to
    else { homeSheet(); history.replaceState(null, '', location.pathname); }
    map.jumpTo({ center: [x.lng, x.lat], zoom: 17.5 });
    openPano(pn);
    return;
  }
  if (to && S.places.has(to)) {
    const p = S.places.get(to);
    S.stops = (h.get('via') || '').split(',').filter(Boolean).map(id => S.places.get(id))
      .filter(x => x?.access?.length && x !== p).slice(0, MAX_STOPS);
    S.selected = p;
    if (from && S.places.has(from)) {
      const f = S.places.get(from);
      S.origin = { kind: 'place', place: f, lngLat: doorOf(f), label: f.name };
      S.dest = p;
      planRoute();
    } else directionsTo(p);
  } else if (b && placeIdFromHash(b)) showPlace(placeIdFromHash(b));
  else homeSheet();
}

// ── misc ────────────────────────────────────────────────────────────────
let toastT;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

// arrow glyphs for maneuvers
function turnSVG(type) {
  if (type === 'stop') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle class="head" cx="12" cy="12" r="3.2"/></svg>';
  if (type === 'arrive') return '<svg viewBox="0 0 24 24"><path d="M6 21V4"/><path class="head" d="M6 4h12l-3 4 3 4H6Z"/></svg>';
  if (type === 'depart') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="18" r="2.5"/><path d="M12 15.5V5"/><path class="head" d="M12 2 17 8H7Z"/></svg>';
  if (type === 'uturn') return '<svg viewBox="0 0 24 24"><path d="M16 21V10a5 5 0 0 0-10 0v4"/><path class="head" d="M6 19 2 13h8Z"/></svg>';
  const ang = { straight: 0, 'slight-left': -45, 'slight-right': 45, left: -90, right: 90 }[type] ?? 0;
  const r = ang * Math.PI / 180, L = 7;
  const ex = 12 + L * Math.sin(r), ey = 11 - L * Math.cos(r);
  const hx = 12 + (L + 4.5) * Math.sin(r), hy = 11 - (L + 4.5) * Math.cos(r);
  const px = Math.cos(r) * 4, py = Math.sin(r) * 4;
  return `<svg viewBox="0 0 24 24"><path d="M12 22V11L${ex.toFixed(2)} ${ey.toFixed(2)}"/>` +
    `<path class="head" d="M${hx.toFixed(2)} ${hy.toFixed(2)} L${(ex + px).toFixed(2)} ${(ey + py).toFixed(2)} L${(ex - px).toFixed(2)} ${(ey - py).toFixed(2)}Z"/></svg>`;
}

// offline shell
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// expose for testing in the console
window.__campus = { S, map, locator, startNav, directionsTo, planRoute, pano, openPano };
