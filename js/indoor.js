// Floor plans and indoor routes for the buildings that have them
// (data/indoor/, made by tools/build_indoor.py from the floor-plan signs).
// Indoors there is no GPS: routes are step lists the user moves through by hand.
import { dist, bearing, angleDiff, formatDist } from './geo.js';
import { turnType } from './graph.js';

const STAIRS = 1, ELEV = 2;                 // edge types between floors
const NODE = { HALL: 0, DOOR: 1, STAIRS: 2, ELEV: 3 };
const FLOOR_WORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
const TURN = { 'slight-left': 'Bear left', 'slight-right': 'Bear right', left: 'Turn left', right: 'Turn right', uturn: 'Turn around', straight: 'Continue' };
const DOOR_MATCH_M = 15;                    // outdoor access point ↔ door on the plan (build_data snaps doors to the OSM wall)

const floorName = l => `${FLOOR_WORD[l] || `floor ${l}`} floor`;
const the = n => n ? (/^(the |[A-Z][a-z]+'s )/.test(n) ? n : `the ${n}`) : '';
const along = n => /corridor|hall/i.test(n) ? `follow ${the(n)}` : `go through ${the(n)}`;   // corridors vs open spaces (Atrium, a suite)

class Plan {
  constructor(d) {
    Object.assign(this, d);
    this.adj = this.nodes.map(() => []);
    this.edges.forEach((e, i) => { this.adj[e[0]].push(i); this.adj[e[1]].push(i); });
    this.levels = this.floors.map(f => f.level);
  }
  floor(level) { return this.floors.find(f => f.level === level); }
  // a room label hangs on a corridor edge: {e, t} plus the point on the corridor and the label
  room(num) {
    const r = this.rooms[String(num).toUpperCase()];
    if (!r) return null;
    const [lng, lat, level, e, t] = r[0];
    const E = this.edges[e], A = this.nodes[E[0]], B = this.nodes[E[1]];
    return { room: String(num).toUpperCase(), level, e, t, label: [lng, lat], c: [A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])] };
  }
  weight(e, stepFree) { return e[4] === STAIRS && stepFree ? Infinity : e[2]; }
  // Dijkstra from an end point ({node} or a room); returns dist + prev over nodes
  from(sp, stepFree) {
    const n = this.nodes.length, D = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
    const q = [];
    const seed = (i, c) => { if (c < D[i]) { D[i] = c; prev[i] = -2; q.push([c, i]); } };
    if (sp.node != null) seed(sp.node, 0);
    else { const E = this.edges[sp.e]; seed(E[0], sp.t * E[2]); seed(E[1], (1 - sp.t) * E[2]); }
    const done = new Uint8Array(n);
    while (q.length) {                       // ~100 nodes: a sorted array is plenty
      q.sort((a, b) => b[0] - a[0]);
      const [c, u] = q.pop();
      if (done[u]) continue;
      done[u] = 1;
      for (const id of this.adj[u]) {
        const E = this.edges[id], v = E[0] === u ? E[1] : E[0], w = this.weight(E, stepFree);
        if (c + w < D[v]) { D[v] = c + w; prev[v] = u; q.push([c + w, v]); }
      }
    }
    return { D, prev };
  }
  // cost to reach end point `sp` given a search result, and the node it is entered from
  reach(res, sp) {
    if (sp.node != null) return { cost: res.D[sp.node], last: sp.node };
    const E = this.edges[sp.e], a = res.D[E[0]] + sp.t * E[2], b = res.D[E[1]] + (1 - sp.t) * E[2];
    return a <= b ? { cost: a, last: E[0] } : { cost: b, last: E[1] };
  }
  // outside doors with the walk from each to `sp`
  doorCosts(sp, stepFree) {
    const res = this.from(sp, stepFree);
    return this.doors.map(d => ({ ...d, c: this.nodes[d.n].slice(0, 2), cost: res.D[d.n] }));
  }

  route(a, b, stepFree) {
    const res = this.from(a, stepFree);
    let { cost, last } = this.reach(res, b);
    let chain = [];
    if (a.e != null && a.e === b.e) {        // both on one corridor stretch
      const direct = Math.abs(a.t - b.t) * this.edges[a.e][2];
      if (direct <= cost) { cost = direct; last = -1; }
    }
    if (!Number.isFinite(cost)) return null;
    for (let v = last; v >= 0; v = res.prev[v]) chain.push(v);
    chain.reverse();
    const pts = [];
    if (a.node == null) pts.push({ c: a.c, level: a.level, n: -1 });
    for (const i of chain) pts.push({ c: this.nodes[i].slice(0, 2), level: this.nodes[i][2], n: i });
    if (b.node == null) pts.push({ c: b.c, level: b.level, n: -1 });
    return { plan: this, a, b, pts, length: cost, steps: this.steps(pts, a, b) };
  }

  edgeName(i, j) {
    if (i < 0 || j < 0) return null;
    const id = this.adj[i].find(k => { const E = this.edges[k]; return (E[0] === i && E[1] === j) || (E[0] === j && E[1] === i); });
    return id == null ? null : this.names[this.edges[id][3]] ?? null;
  }

  steps(pts, a, b) {
    // stretches on one floor, joined by stairs or a lift
    const runs = [[pts[0]]];
    const moves = [];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].level !== pts[i - 1].level) {
        moves.push(this.kinds[pts[i - 1].n] === NODE.ELEV ? 'elevator' : 'stairs');
        runs.push([pts[i]]);
      } else runs[runs.length - 1].push(pts[i]);
    }
    const steps = [];
    const door = a.node != null && this.doors.find(d => d.n === a.node);
    const here = a.room ? `room ${a.room}` : door ? door.name : 'here';
    runs.forEach((run, k) => {
      const level = run[0].level;
      // segments with the corridor they run along
      let seg = [];
      for (let i = 1; i < run.length; i++) {
        const p = run[i - 1], q = run[i], d = dist(p.c, q.c);
        if (d < 0.5) continue;
        const name = this.edgeName(p.n, q.n) ?? (p.n < 0 ? this.names[this.edges[a.e]?.[3]] : q.n < 0 ? this.names[this.edges[b.e]?.[3]] : null) ?? null;
        seg.push({ p, q, d, b: bearing(p.c, q.c), name });
      }
      // fold short stubs (door and stair landings) into their neighbours
      seg = seg.reduce((out, s) => {
        const prev = out[out.length - 1];
        if (prev && (s.d < 4 || prev.d < 4) && Math.abs(angleDiff(prev.b, s.b)) < 100) {
          const long = s.d >= prev.d ? s : prev;
          out[out.length - 1] = { p: prev.p, q: s.q, d: prev.d + s.d, b: bearing(prev.p.c, s.q.c), name: long.name };
        } else out.push(s);
        return out;
      }, []);
      const first = k === 0
        ? (door ? `Enter through the ${door.name}` : `Leave ${here}`)
        : `Leave the ${moves[k - 1]} on the ${floorName(level)}`;
      let cur = { type: 'depart', text: first, c: run[0].c, level, d: 0 };
      if (seg.length && seg[0].name) cur.text += ` and ${along(seg[0].name)}`;
      steps.push(cur);
      seg.forEach((s, i) => {
        if (i > 0) {
          const prev = seg[i - 1];
          let type = turnType(angleDiff(prev.b, s.b));
          const named = s.name && s.name !== prev.name;
          // a gentle bend is only worth saying where hallways branch
          if (type.startsWith('slight') && !named && (s.p.n < 0 || this.adj[s.p.n].length < 3)) type = 'straight';
          if (type !== 'straight' || named) {
            const into = named ? ` into ${the(s.name)}` : '';
            cur = { type, text: type === 'straight' ? `Continue${into}` : `${TURN[type]}${into}`, c: s.p.c, level, d: 0 };
            steps.push(cur);
          }
        }
        cur.d += s.d;
      });
      if (k < runs.length - 1) {
        const up = runs[k + 1][0].level > level;
        const m = moves[k];
        steps.push({ type: m, text: m === 'elevator' ? `Take the elevator to the ${floorName(runs[k + 1][0].level)}`
          : `Take the stairs ${up ? 'up' : 'down'} to the ${floorName(runs[k + 1][0].level)}`, c: run[run.length - 1].c, level, d: 0 });
      }
    });
    // last: which side the room is on
    const end = pts[pts.length - 1];
    let text = 'You have arrived';
    if (b.room) {
      const last = pts.length > 1 ? bearing(pts[pts.length - 2].c, end.c) : null;
      const toRoom = bearing(end.c, b.label);
      const side = last == null || dist(end.c, b.label) < 1.5 ? null : angleDiff(last, toRoom);
      text = side == null ? `You are at room ${b.room}` : `Room ${b.room} is ${Math.abs(side) < 30 ? 'ahead' : Math.abs(side) > 150 ? 'behind you' : side > 0 ? 'on your right' : 'on your left'}`;
    }
    steps.push({ type: 'arrive', text, c: b.room ? b.label : end.c, level: end.level, d: 0 });
    return steps;
  }
}

export class Indoor {
  constructor(map) {
    this.map = map;
    this.plans = new Map();
    this.shown = null;                       // {bid, level}
    this.ui = null;
  }
  async load() {
    try {
      const idx = await fetch('data/indoor/index.json').then(r => r.ok ? r.json() : { buildings: {} });
      await Promise.all(Object.entries(idx.buildings || {}).map(async ([bid, x]) => {
        const r = await fetch(x.file);
        if (r.ok) this.plans.set(bid, new Plan(await r.json()));
      }));
    } catch (err) { console.warn('indoor data', err); }
  }
  plan(bid) { return this.plans.get(bid) || null; }
  // where a room is: {room, level, c (on the corridor), label (room centre)}
  locate(bid, room) { return room ? this.plan(bid)?.room(room) || null : null; }

  // the building's outdoor access points, each with the walk inside to `place` added
  targets(place, access, stepFree) {
    const plan = this.plan(place.building?.id), loc = place.indoor;
    if (!plan || !loc || !access?.length) return null;
    const doors = plan.doorCosts(loc, stepFree);
    const out = [];
    for (const a of access) {
      const d = doors.reduce((best, x) => (dist(x.c, [a[1], a[2]]) < dist(best.c, [a[1], a[2]]) ? x : best), doors[0]);
      if (d && dist(d.c, [a[1], a[2]]) < DOOR_MATCH_M && Number.isFinite(d.cost)) out.push([a[0], a[1], a[2], d.cost, d.n]);
    }
    return out.length ? out : null;
  }
  // indoor part after arriving at an outside door (`target` is the access entry the outdoor route ended at)
  fromDoor(place, target, stepFree) {
    const plan = this.plan(place.building?.id);
    if (!plan || !place.indoor || target?.[4] == null) return null;
    const r = plan.route({ node: target[4] }, place.indoor, stepFree);
    if (r) { r.bid = place.building.id; r.entry = plan.doors.find(d => d.n === target[4])?.name || 'door'; }
    return r;
  }
  // both ends inside the same building
  between(from, to, stepFree) {
    const plan = this.plan(to.building?.id);
    if (!plan || !from.indoor || !to.indoor || from.building !== to.building) return null;
    const r = plan.route(from.indoor, to.indoor, stepFree);
    if (r) r.bid = to.building.id;
    return r;
  }

  // ── on the map ───────────────────────────────────────────────────────
  // opts.pin {c, level, label} and opts.route replace what is shown; left out, they stay (same building)
  show(bid, level, opts = {}) {
    const plan = this.plan(bid), map = this.map;
    if (!plan || !map.getLayer('bldg-3d')) return;
    const fl = plan.floor(level) || plan.floors[0];
    if (!map.getSource('indoor-img')) {
      map.addSource('indoor-img', { type: 'image', url: fl.image, coordinates: fl.corners });
      map.addLayer({ id: 'indoor-img', type: 'raster', source: 'indoor-img', paint: { 'raster-opacity': 0.95, 'raster-fade-duration': 0 } }, 'acc');
      map.addSource('indoor-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'indoor-route-other', type: 'line', source: 'indoor-route', layout: { 'line-cap': 'round' },
        paint: { 'line-color': '#C8102E', 'line-opacity': 0.35, 'line-width': 3, 'line-dasharray': [1, 2] } }, 'bldg-3d');
      map.addLayer({ id: 'indoor-route', type: 'line', source: 'indoor-route', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#C8102E', 'line-width': ['interpolate', ['linear'], ['zoom'], 17, 3, 20, 7] } }, 'bldg-3d');
      map.addSource('indoor-pin', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'indoor-pin', type: 'circle', source: 'indoor-pin',
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 16, 5, 20, 11], 'circle-color': ['get', 'color'],
          'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } }, 'bldg-3d');
      map.addLayer({ id: 'indoor-pin-txt', type: 'symbol', source: 'indoor-pin', minzoom: 17,
        layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': true },
        paint: { 'text-color': '#1B1716', 'text-halo-color': '#fff', 'text-halo-width': 2 } }, 'bldg-3d');
    } else {
      map.getSource('indoor-img').updateImage({ url: fl.image, coordinates: fl.corners });
    }
    const same = this.shown?.bid === bid;
    if (!same) {
      this.pin = this.route = this.step = null;
      map.setFilter('bldg-3d', ['!=', ['get', 'id'], bid]);     // the building's own block would hide its plan
    }
    if ('pin' in opts) this.pin = opts.pin;
    if ('route' in opts) this.route = opts.route;
    this.shown = { bid, level: fl.level };
    this.draw();
    this.floorButtons(plan);
  }
  setLevel(level) { if (this.shown) this.show(this.shown.bid, level); }
  draw() {
    const { level } = this.shown, map = this.map;
    const lines = [];
    if (this.route) {
      let cur = null;
      for (const p of this.route.pts) {
        if (!cur || cur.level !== p.level) { cur = { level: p.level, coords: [] }; lines.push(cur); }
        cur.coords.push(p.c);
      }
      if (this.route.b.room) lines[lines.length - 1].coords.push(this.route.b.label);
    }
    map.getSource('indoor-route').setData({ type: 'FeatureCollection', features: lines.filter(l => l.coords.length > 1).map(l => ({
      type: 'Feature', properties: { level: l.level }, geometry: { type: 'LineString', coordinates: l.coords } })) });
    map.setFilter('indoor-route', ['==', ['get', 'level'], level]);
    map.setFilter('indoor-route-other', ['!=', ['get', 'level'], level]);
    const pins = [];
    if (this.pin) pins.push({ c: this.pin.c, level: this.pin.level, label: this.pin.label || '', color: '#C8102E' });
    if (this.route?.a && this.route.a.node == null) pins.push({ c: this.route.a.label, level: this.route.a.level, label: `From ${this.route.a.room}`, color: '#1B1716' });
    if (this.step) pins.push({ c: this.step.c, level: this.step.level, label: '', color: '#1E6FD9' });
    map.getSource('indoor-pin').setData({ type: 'FeatureCollection', features: pins.filter(p => p.level === level).map(p => ({
      type: 'Feature', properties: { label: p.label, color: p.color }, geometry: { type: 'Point', coordinates: p.c } })) });
  }
  highlightStep(step) {
    this.step = step || null;
    if (!this.shown) return;
    if (step && step.level !== this.shown.level) this.setLevel(step.level); else this.draw();
  }
  floorButtons(plan) {
    if (!this.ui) {
      this.ui = document.createElement('div');
      this.ui.className = 'floors';
      this.ui.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setLevel(+b.dataset.level); });
      document.body.appendChild(this.ui);
    }
    const levels = [...plan.levels].sort((a, b) => b - a);
    const onRoute = new Set(this.route ? this.route.pts.map(p => p.level) : []);
    this.ui.innerHTML = `<span>Floor</span>${levels.map(l => `<button data-level="${l}" class="${l === this.shown.level ? 'on' : ''}${onRoute.has(l) ? ' route' : ''}" aria-label="Floor ${l}">${l}</button>`).join('')}`;
    this.ui.hidden = false;
  }
  hide() {
    const map = this.map;
    if (!this.shown) return;
    for (const id of ['indoor-pin-txt', 'indoor-pin', 'indoor-route', 'indoor-route-other', 'indoor-img']) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of ['indoor-pin', 'indoor-route', 'indoor-img']) if (map.getSource(id)) map.removeSource(id);
    if (map.getLayer('bldg-3d')) map.setFilter('bldg-3d', null);
    this.shown = null; this.route = null; this.pin = null; this.step = null;
    if (this.ui) this.ui.hidden = true;
  }
}

// step list markup, shared by the route preview and the step-by-step sheet
export function stepRows(ir, turnSVG, esc, cur = -1) {
  let level = null;
  return ir.steps.map((x, i) => {
    const head = x.level !== level ? `<div class="floor-head">${esc(floorName(x.level).replace(/^./, c => c.toUpperCase()))}</div>` : '';
    level = x.level;
    const icon = x.type === 'stairs' || x.type === 'elevator' ? `<svg viewBox="0 0 24 24"><path d="M4 20h5v-5h5v-5h5V5"/></svg>` : turnSVG(x.type);
    return `${head}<div class="step${i === cur ? ' cur' : ''}" data-act="in-step" data-i="${i}"><span class="turn">${icon}</span><span>${esc(x.text)}</span><span class="d">${x.d >= 1 ? formatDist(x.d) : ''}</span></div>`;
  }).join('');
}
export { floorName };
