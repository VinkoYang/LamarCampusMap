// Walking network + routing + turn instructions.
// graph.json is produced by tools/build_data.py.
import { dist, bearing, angleDiff, projectOnSegment, cumulative } from './geo.js';

export const KIND = { FOOT: 0, CROSSING: 1, ROAD: 2, STEPS: 3, ADDED: 4, OPEN: 5 };

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = v[0], lastK = k.pop(), lastV = v.pop();
    if (k.length) {
      let i = 0;
      const n = k.length;
      while (true) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lastK) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lastK; v[i] = lastV;
    }
    return top;
  }
}

export class WalkGraph {
  constructor(data) {
    this.n = data.nodes.length / 2;
    this.coord = [];
    for (let i = 0; i < this.n; i++) this.coord.push([data.nodes[2 * i], data.nodes[2 * i + 1]]);
    this.edges = [];        // {a, b, d, kind, cost}
    this.adj = Array.from({ length: this.n }, () => []);
    const E = data.edges;
    for (let i = 0; i < E.length; i += 5) {
      const e = { a: E[i], b: E[i + 1], d: E[i + 2], kind: E[i + 3], cost: E[i + 4] };
      const id = this.edges.length;
      this.edges.push(e);
      this.adj[e.a].push(id);
      this.adj[e.b].push(id);
    }
    this.access = data.access || {};
    this.osmTimestamp = data.osm_timestamp;
  }

  // nearest point on the network to p → {edge, t, point, d}
  snap(p, opts = {}) {
    let best = null;
    for (let i = 0; i < this.edges.length; i++) {
      const e = this.edges[i];
      if (!isFinite(e.cost)) continue;      // closed: something stands across it
      if (opts.stepFree && (e.kind === KIND.STEPS || (e.kind === KIND.OPEN && !opts.paved?.(e)))) continue;
      const A = this.coord[e.a], B = this.coord[e.b];
      // cheap bbox reject (~150 m)
      if (best && (Math.min(A[0], B[0]) - p[0] > 0.0016 || p[0] - Math.max(A[0], B[0]) > 0.0016 ||
                   Math.min(A[1], B[1]) - p[1] > 0.0014 || p[1] - Math.max(A[1], B[1]) > 0.0014)) continue;
      const r = projectOnSegment(p, A, B);
      if (!best || r.d < best.d) best = { edge: i, t: r.t, point: r.point, d: r.d };
    }
    return best;
  }

  edgeWeight(e, opts) {
    // step-free: no stairs, and no unmapped shortcuts across lawns (surface unknown,
    // unless the caller can tell that a shortcut is paved and level: opts.paved(edge))
    if (opts.stepFree && (e.kind === KIND.STEPS || (e.kind === KIND.OPEN && !opts.paved?.(e)))) return Infinity;
    return e.d * e.cost;
  }

  /**
   * Route to a place (any of its access points).
   * from:    [lng, lat] (a free point, snapped onto the network)
   *          or an access list (start from whichever side of a building is best)
   * targets: access list [[nodeIndex, doorLng, doorLat, extra?], ...]; `extra` (metres) is
   *          added on top, e.g. the walk inside from that door to a room
   * Returns {coords, kinds, cum, length, snapDist} or null.
   */
  route(from, targets, opts = {}) {
    if (!targets || !targets.length) return null;
    const fromAccess = !(typeof from[0] === 'number');
    const s = fromAccess ? null : this.snap(from, opts);
    if (!fromAccess && !s) return null;
    const n = this.n, S = n, T = n + 1;
    const distArr = new Float64Array(n + 2).fill(Infinity);
    const prev = new Int32Array(n + 2).fill(-1);
    const prevEdge = new Int32Array(n + 2).fill(-1);   // edge id, -2 = virtual
    const done = new Uint8Array(n + 2);
    const se = s && this.edges[s.edge];
    const targetCost = new Map();
    for (const [node, lng, lat, extra = 0] of targets) {
      const c = dist(this.coord[node], [lng, lat]) + extra;
      if (!targetCost.has(node) || c < targetCost.get(node)) targetCost.set(node, c);
    }
    const heap = new MinHeap();
    distArr[S] = 0;
    const seed = (node, c) => {
      if (c < distArr[node]) { distArr[node] = c; prev[node] = S; prevEdge[node] = -2; heap.push(c, node); }
    };
    if (fromAccess) {
      for (const [node, lng, lat, extra = 0] of from) seed(node, dist(this.coord[node], [lng, lat]) + extra);
    } else {
      // leave the start point along its snapped edge, both directions
      const w = this.edgeWeight(se, opts);
      seed(se.a, s.d + w * s.t);
      seed(se.b, s.d + w * (1 - s.t));
    }
    while (heap.size) {
      const u = heap.pop();
      if (done[u]) continue;
      done[u] = 1;
      if (u === T) break;
      if (targetCost.has(u)) {
        const c = distArr[u] + targetCost.get(u);
        if (c < distArr[T]) { distArr[T] = c; prev[T] = u; prevEdge[T] = -2; heap.push(c, T); }
      }
      for (const id of this.adj[u]) {
        const e = this.edges[id];
        const v = e.a === u ? e.b : e.a;
        if (done[v]) continue;
        const c = distArr[u] + this.edgeWeight(e, opts);
        if (c < distArr[v]) { distArr[v] = c; prev[v] = u; prevEdge[v] = id; heap.push(c, v); }
      }
    }
    if (prev[T] < 0) return null;
    // walk back
    const chain = [];
    for (let v = prev[T]; v !== S; v = prev[v]) chain.push(v);
    chain.reverse();
    const last = chain[chain.length - 1];
    const viaCost = (n, a) => dist(this.coord[n], [a[1], a[2]]) + (a[3] || 0);
    const door = targets.filter(t => t[0] === last).sort((x, y) => viaCost(last, x) - viaCost(last, y))[0];
    let coords, kinds, ids;
    if (fromAccess) {
      const first = chain[0];
      const start = from.filter(a => a[0] === first).sort((x, y) => viaCost(first, x) - viaCost(first, y))[0];
      coords = [[start[1], start[2]]];
      kinds = [KIND.FOOT];
      ids = [-1];
    } else {
      coords = [from, s.point];
      kinds = [KIND.FOOT, se.kind];
      ids = [-1, -1];
    }
    for (let i = 0; i < chain.length; i++) {
      coords.push(this.coord[chain[i]]);
      ids.push(chain[i]);
      if (i + 1 < chain.length) kinds.push(this.edges[prevEdge[chain[i + 1]]].kind);
    }
    kinds.push(KIND.FOOT);
    coords.push([door[1], door[2]]);
    ids.push(-1);
    // drop zero-length steps (start exactly on the network, door on a node)
    let C = [coords[0]], K = [], N = [ids[0]];
    for (let i = 1; i < coords.length; i++) {
      if (dist(C[C.length - 1], coords[i]) < 0.5) { if (ids[i] >= 0) N[N.length - 1] = ids[i]; continue; }
      C.push(coords[i]); K.push(kinds[i - 1]); N.push(ids[i]);
    }
    if (C.length < 2) { C.push(coords[coords.length - 1]); K.push(KIND.FOOT); N.push(-1); }
    [C, K, N] = this.pull(C, K, N);
    const cum = cumulative(C);
    const junction = N.map(id => id >= 0 && this.mappedDegree(id) >= 3);
    return { coords: C, kinds: K, cum, junction, length: cum[cum.length - 1], snapDist: s ? s.d : 0, door, start: fromAccess ? coords[0] : null };
  }

  mappedDegree(id) {
    let d = 0;
    for (const e of this.adj[id]) if (this.edges[e].kind !== KIND.OPEN) d++;
    return d;
  }

  // Obstacles for straightening open-ground stretches: building footprints
  // (rings of [lng,lat]) plus the busy roads already in the network.
  setObstacles(rings) {
    const box = pts => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return { x0, y0, x1, y1 };
    };
    this.obstacles = rings.map(r => ({ r, ...box(r) }));
    for (const e of this.edges) {
      if (e.kind === KIND.ROAD && e.cost >= 1.4) {
        const seg = [this.coord[e.a], this.coord[e.b]];
        this.obstacles.push({ r: seg, open: true, ...box(seg) });
      }
    }
  }

  clearLine(P, Q) {
    if (!this.obstacles) return false;
    const pad = 3e-5;   // ~3 m
    const x0 = Math.min(P[0], Q[0]) - pad, x1 = Math.max(P[0], Q[0]) + pad;
    const y0 = Math.min(P[1], Q[1]) - pad, y1 = Math.max(P[1], Q[1]) + pad;
    for (const o of this.obstacles) {
      if (o.x1 < x0 || o.x0 > x1 || o.y1 < y0 || o.y0 > y1) continue;
      const r = o.r;
      for (let i = 0; i < r.length - 1; i++) if (segCross(P, Q, r[i], r[i + 1])) return false;
      if (!o.open) {
        // stay a couple of metres off walls
        for (let i = 0; i < r.length - 1; i++) if (projectOnSegment(r[i], P, Q).d < 2) return false;
      }
    }
    return true;
  }

  // "string pulling": straighten runs of open-ground links
  pull(C, K, N) {
    if (!this.obstacles || C.length < 3) return [C, K, N];
    const oc = [C[0]], ok = [], on = [N[0]];
    let i = 0;
    while (i < C.length - 1) {
      let j = i + 1;
      if (K[i] === KIND.OPEN) {
        for (let k = i + 2; k < C.length && k <= i + 14; k++) {
          if (K[k - 1] !== KIND.OPEN) break;
          if (dist(C[i], C[k]) > 120) break;
          if (this.clearLine(C[i], C[k])) j = k;
        }
      }
      oc.push(C[j]); ok.push(K[i] === KIND.OPEN ? KIND.OPEN : K[i]); on.push(N[j]);
      i = j;
    }
    return [oc, ok, on];
  }
}

function segCross(p1, p2, p3, p4) {
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = o(p3, p4, p1), d2 = o(p3, p4, p2), d3 = o(p1, p2, p3), d4 = o(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

// ── turn-by-turn ────────────────────────────────────────────────────────────
// Bearings are measured over ~8 m before/after each vertex so that the many
// tiny kinks in OSM ways do not become instructions.
function bearingAround(coords, cum, i, dir, span = 8) {
  const here = coords[i];
  let j = i;
  while (j + dir >= 0 && j + dir < coords.length && Math.abs(cum[j + dir] - cum[i]) < span) j += dir;
  if (j + dir >= 0 && j + dir < coords.length && j === i) j += dir;
  const there = coords[j];
  return dir > 0 ? bearing(here, there) : bearing(there, here);
}

export function turnType(delta) {
  const a = Math.abs(delta);
  if (a < 28) return 'straight';
  const side = delta > 0 ? 'right' : 'left';
  if (a < 55) return 'slight-' + side;
  if (a < 140) return side;
  return 'uturn';
}

const TURN_TEXT = {
  'slight-left': 'Bear left', 'slight-right': 'Bear right',
  left: 'Turn left', right: 'Turn right', uturn: 'Turn around', straight: 'Continue',
};

export function buildManeuvers(route, destName) {
  const { coords, cum, kinds } = route;
  const out = [{ type: 'depart', at: 0, text: 'Head ' + compassWord(bearingAround(coords, cum, 0, 1)), idx: 0 }];
  let lastAt = 0;
  for (let i = 1; i < coords.length - 1; i++) {
    const before = bearingAround(coords, cum, i, -1);
    const after = bearingAround(coords, cum, i, 1);
    const delta = angleDiff(before, after);
    const type = turnType(delta);
    const kindChange = kinds[i] !== kinds[i - 1] && (kinds[i] === KIND.CROSSING || kinds[i] === KIND.STEPS);
    if (type === 'straight' && !kindChange) continue;
    // a gentle bend is only worth saying where paths actually branch
    if (type.startsWith('slight') && !kindChange && route.junction && !route.junction[i]) continue;
    let text = TURN_TEXT[type];
    if (kinds[i] === KIND.CROSSING) text = type === 'straight' ? 'Cross the street' : `${text} and cross the street`;
    if (kinds[i] === KIND.STEPS) text = type === 'straight' ? 'Take the stairs' : `${text} to the stairs`;
    const m = { type, at: cum[i], text, idx: i };
    // merge with a maneuver a few metres earlier (zig-zags at crossings, corner cut-throughs)
    if (cum[i] - lastAt < 10 && out.length > 1) {
      const prev = out[out.length - 1];
      const merged = angleDiff(bearingAround(coords, cum, prev.idx, -1), after);
      const mt = turnType(merged);
      if (mt === 'straight' && !kindChange) { out.pop(); lastAt = out[out.length - 1].at; continue; }
      prev.type = mt; prev.text = kindChange ? text : TURN_TEXT[mt];
      lastAt = cum[i];
      continue;
    }
    out.push(m);
    lastAt = cum[i];
  }
  out.push({ type: 'arrive', at: route.length, text: `Arrive at ${destName}`, idx: coords.length - 1 });
  // distance to walk before each maneuver
  for (let i = 1; i < out.length; i++) out[i].leg = out[i].at - out[i - 1].at;
  return out;
}

export function compassWord(b) {
  return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(b / 45) % 8];
}

/**
 * Join legs routed one after another (origin → stop 1 → … → destination)
 * into one route plus one maneuver list.
 * legs:  [{route, name}] in walking order; the last one is the destination.
 * first: index of the first stop in the user's full stop list (after a
 *        reroute, the stops already visited are no longer in `legs`).
 * The route gets `stops`: [{at, idx, name, door, then}] for every leg but
 * the last; `then` is the heading to take when leaving the stop.
 */
export function joinLegs(legs, first = 0) {
  if (legs.length === 1) {
    const r = legs[0].route;
    return { route: { ...r, stops: [] }, maneuvers: buildManeuvers(r, legs[0].name) };
  }
  let coords = [], kinds = [], junction = [];
  const starts = [];
  for (const { route: r } of legs) {
    const joined = coords.length && dist(coords[coords.length - 1], r.coords[0]) < 0.5;
    if (coords.length && !joined) kinds.push(KIND.FOOT);
    starts.push(joined ? coords.length - 1 : coords.length);
    coords = coords.concat(joined ? r.coords.slice(1) : r.coords);
    junction = junction.concat(joined ? r.junction.slice(1) : r.junction);
    kinds = kinds.concat(r.kinds);
  }
  const cum = cumulative(coords);
  const route = { coords, kinds, cum, junction, length: cum[cum.length - 1], snapDist: legs[0].route.snapDist, stops: [] };
  const maneuvers = [];
  legs.forEach(({ route: r, name }, i) => {
    const off = cum[starts[i]], idxOff = starts[i];
    const ms = buildManeuvers(r, name).map(m => ({ ...m, at: m.at + off, idx: m.idx + idxOff }));
    if (i > 0) {
      // the stop announcement carries the "head …" that would start this leg
      const dep = ms.shift();
      route.stops[i - 1].then = dep.text;
    }
    if (i < legs.length - 1) {
      const end = ms[ms.length - 1];
      const n = first + i + 1;
      end.type = 'stop';
      end.text = `Stop ${n}: ${name}`;
      end.name = name;
      route.stops.push({ at: end.at, idx: first + i, name, door: coords[starts[i + 1]] });
    }
    maneuvers.push(...ms);
  });
  for (let i = 1; i < maneuvers.length; i++) maneuvers[i].leg = maneuvers[i].at - maneuvers[i - 1].at;
  return { route, maneuvers };
}
