// Ways round what the 2D map does not know.
// tools/build_data.py leaves out any short cut the network already covers. When closeWays() then shuts links that run
// into something of the 3D scene, the way that is left can be a long detour. Here the ends of the shut links, and points
// just off the corners of the buildings in their way, get new links wherever the ground between them is free.
// straighten() then walks the open-ground parts of a finished route again on a half-metre grid, past posts, rails and planters.

const REACH = 45, COST = 1.35, WORTH = 1.2, MOST = 8, OPEN = 5, ROAD = 2;

// The Quad was laid out anew after the map was drawn: one wide walk runs from Wimberly to the statue (photos 016, 017, 018, 054; tools/photo_walks.py).
// MOVE: [east, north] of a mapped node, then where it belongs. LINK: a walk the map does not have. GONE: ends of a mapped walk that is lawn now.
const MOVE = [[129, 277.8, 129, 278.7], [110.6, 284.2, 110.6, 287.6], [92.3, 290.7, 92.3, 296.8], [88.8, 295.1, 80.6, 302.8], [70.4, 295.1, 70.4, 298]], LINK = [[[80.6, 302.8], [22.5, 328.6]]], GONE = [[92.3, 296.8], [77.3, 285.4], [62.3, 280], [47.3, 274.7], [32.4, 269.5]];
export function newWalks(graph, W) {
  const at = (x, y) => { let b = -1, m = 2; graph.coord.forEach((q, i) => { const [a, c] = W.toXZ(q), d = Math.hypot(a - x, c + y); if (d < m) { m = d; b = i; } }); return b; }, gap = e => { const [a, b] = W.toXZ(graph.coord[e.a]), [c, d] = W.toXZ(graph.coord[e.b]); return Math.hypot(a - c, b - d); };
  const T = MOVE.map(([x, y, u, v]) => [at(x, y), W.toLngLat(u, -v)]), M = new Set(T.map(q => q[0])); for (const [i, q] of T) if (i >= 0) graph.coord[i] = q; for (const e of graph.edges) if (M.has(e.a) || M.has(e.b)) e.d = gap(e);
  for (const L of LINK) { const [a, b] = L.map(q => at(...q)); if (a < 0 || b < 0) continue; const id = graph.edges.length, e = { a, b, kind: 0, cost: 1 }; e.d = gap(e); graph.edges.push(e); graph.adj[a].push(id); graph.adj[b].push(id); }
  const G = new Set(GONE.map(q => at(...q))); for (const e of graph.edges) if (e.kind === 0 && G.has(e.a) && G.has(e.b)) { e.kind = OPEN; e.cost = COST; }
}

// shut(x, z): something stands here. xz: node positions in scene metres, extended along with graph.coord.
// A generator: it yields after every node, so the work can be spread over many frames.
export function* mendWays(graph, W, xz, shut) {
  const ends = new Set(), halls = new Set(), CELL = REACH, cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  const put = i => { const k = key(...xz[i]); (cells.get(k) || cells.set(k, []).get(k)).push(i); };
  const busy = busyRoads(graph, xz);
  for (const e of graph.edges) {
    if (isFinite(e.cost)) continue; const [a, b] = xz[e.a], [c, d] = xz[e.b], n = Math.ceil(Math.hypot(c - a, d - b)); ends.add(e.a).add(e.b);
    for (let i = 0; i <= n; i++) { const h = W.at(a + (c - a) * i / n, b + (d - b) * i / n, .45); if (h && !h.open) halls.add(h); }
  }
  for (let i = 0; i < xz.length; i++) if (graph.adj[i].some(id => isFinite(graph.edges[id].cost)) || ends.has(i)) put(i);
  for (const h of halls) for (const [x, z] of corners(h.ring)) {
    if (shut(x, z) || W.roadAt(x, z)) continue; const i = xz.length; xz.push([x, z]); graph.coord.push(W.toLngLat(x, z)); graph.adj.push([]); graph.n++; ends.add(i); put(i);
  }
  for (const i of ends) {
    if (shut(...xz[i])) continue; const [x, z] = xz[i], near = [];
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of cells.get(key(x + u * CELL, z + v * CELL)) || []) { const d = Math.hypot(xz[j][0] - x, xz[j][1] - z); if (j !== i && d > 1 && d <= REACH) near.push([d, j]); }
    near.sort((a, b) => a[0] - b[0]); let net = reach(graph, i, REACH * COST * WORTH), links = 0;
    for (const [d, j] of near) {
      if (links >= MOST) break; if ((net.get(j) ?? Infinity) <= d * COST * WORTH || crosses(busy, xz[i], xz[j]) || !freeLine(W, shut, xz[i], xz[j])) continue;
      const id = graph.edges.length; graph.edges.push({ a: i, b: j, d, kind: OPEN, cost: COST }); graph.adj[i].push(id); graph.adj[j].push(id); links++; net = reach(graph, i, REACH * COST * WORTH);
    }
    yield;
  }
}

export const busyRoads = (graph, xz) => graph.edges.filter(e => e.kind === ROAD && e.cost >= 1.4).map(e => [xz[e.a], xz[e.b]]);
const crosses = (busy, p, q) => busy.some(([a, b]) => Math.max(a[0], b[0]) >= Math.min(p[0], q[0]) && Math.min(a[0], b[0]) <= Math.max(p[0], q[0]) && Math.max(a[1], b[1]) >= Math.min(p[1], q[1]) && Math.min(a[1], b[1]) <= Math.max(p[1], q[1]) && side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0);

const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

const SLIM = .25;      // free room asked for on either side, on top of the width of a body that shut() counts in
// room for a person all along, and no step higher than one can climb
export function freeLine(W, shut, [a, b], [c, d]) {
  const l = Math.hypot(c - a, d - b), n = Math.max(1, Math.ceil(l / .4)), u = (d - b) / (l || 1) * SLIM, v = (a - c) / (l || 1) * SLIM; let y;
  for (let i = 0; i <= n; i++) { const x = a + (c - a) * i / n, z = b + (d - b) * i / n, h = W.stand(x, z); if (shut(x, z) || shut(x + u, z + v) || shut(x - u, z - v) || (i && Math.abs(h - y) > .62)) return false; y = h; }
  return true;
}

// points 2 m off the outward corners of a building outline [x, y, x, y, ...] (y = north, z = -y)
function corners(r) {
  const p = []; for (let i = 0; i < r.length; i += 2) if (!p.length || Math.hypot(r[i] - p[p.length - 1][0], r[i + 1] - p[p.length - 1][1]) > .8) p.push([r[i], r[i + 1]]);
  if (p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .8) p.pop();
  const n = p.length, out = []; let area = 0; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; area += p[i][0] * q[1] - q[0] * p[i][1]; }
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.hypot(c[0] - b[0], c[1] - b[1]), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = [(c[0] - b[0]) / m, (c[1] - b[1]) / m];
    if ((e[0] * f[1] - e[1] * f[0]) * area <= Math.abs(area) * .26) continue;      // straight on, or a corner that points in
    const x = e[0] - f[0], y = e[1] - f[1], k = 2 / Math.hypot(x, y); out.push([b[0] + x * k, -(b[1] + y * k)]);
  }
  return out;
}

// walking cost from one node to all others within a limit
function reach(graph, s, limit) {
  const dist = new Map([[s, 0]]), done = new Set(), open = new Map([[s, 0]]);
  while (open.size) {
    let u, d = Infinity; for (const [k, v] of open) if (v < d) { d = v; u = k; } open.delete(u); done.add(u);
    for (const id of graph.adj[u]) { const e = graph.edges[id], v = e.a === u ? e.b : e.a, c = d + e.d * e.cost; if (c <= limit && !done.has(v) && c < (dist.get(v) ?? Infinity)) { dist.set(v, c); open.set(v, c); } }
  }
  return dist;
}

// The open-ground parts of a route, walked again. pts: [x, z] of every point, kinds: of every stretch between them.
// Returns { pts, kinds, from } (from: index of the old point, or -1 for a new one).
export function straighten(W, shut, busy, pts, kinds) {
  const out = [pts[0]], ks = [], from = [0];
  for (let i = 0; i < kinds.length;) {
    let j = i + 1; if (kinds[i] === OPEN) while (j < kinds.length && kinds[j] === OPEN) j++;
    const way = kinds[i] === OPEN && !(j === i + 1 && freeLine(W, shut, pts[i], pts[j])) ? around(W, shut, busy, pts.slice(i, j + 1)) : null;
    if (way) for (let k = 1; k < way.length; k++) { out.push(way[k]); ks.push(OPEN); from.push(k === way.length - 1 ? j : -1); }
    else for (let k = i + 1; k <= j; k++) { out.push(pts[k]); ks.push(kinds[k - 1]); from.push(k); }
    i = j;
  }
  return { pts: out, kinds: ks, from };
}

// shortest free way from the first to the last point, no more than SIDE metres from the line given; null if there is none
const SIDE = 25, G = .5;
function around(W, shut, busy, line) {
  const xs = line.map(p => p[0]), zs = line.map(p => p[1]), x0 = Math.floor(Math.min(...xs) - SIDE), z0 = Math.floor(Math.min(...zs) - SIDE), w = Math.ceil((Math.max(...xs) + SIDE - x0) / G) + 1, h = Math.ceil((Math.max(...zs) + SIDE - z0) / G) + 1;
  const A = line[0], B = line[line.length - 1], roads = busy.filter(([a, b]) => Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x0 + w * G && Math.max(a[1], b[1]) > z0 && Math.min(a[1], b[1]) < z0 + h * G);
  const off = (x, z, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };
  const state = new Uint8Array(w * h), cost = new Float32Array(w * h).fill(Infinity), prev = new Int32Array(w * h).fill(-1), done = new Uint8Array(w * h);
  const free = c => {
    if (state[c]) return state[c] === 1; const x = x0 + c % w * G, z = z0 + (c / w | 0) * G; let ok = false;
    for (let i = 0; i < line.length - 1 && !ok; i++) ok = off(x, z, line[i], line[i + 1]) <= SIDE;
    ok &&= !roads.some(([a, b]) => off(x, z, a, b) < .5) && (Math.hypot(x - A[0], z - A[1]) < 1.5 || Math.hypot(x - B[0], z - B[1]) < 1.5 || !(shut(x, z) || shut(x + SLIM, z) || shut(x - SLIM, z) || shut(x, z + SLIM) || shut(x, z - SLIM)));
    state[c] = ok ? 1 : 2; return ok;
  };
  const cell = p => Math.round((p[0] - x0) / G) + w * Math.round((p[1] - z0) / G), s = cell(A), g = cell(B), gx = g % w, gz = g / w | 0, rows = [], est = c => Math.hypot(c % w - gx, (c / w | 0) - gz);
  let at = 0; const push = (c, f) => { const k = f | 0; (rows[k] ||= []).push(c); if (k < at) at = k; }; cost[s] = 0; push(s, est(s));
  for (; at < rows.length && !done[g];) {
    const L = rows[at]; if (!L?.length) { at++; continue; } const c = L.pop(); if (done[c]) continue; done[c] = 1; const i = c % w, j = c / w | 0, y = W.stand(x0 + i * G, z0 + j * G);
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const a = i + u, b = j + v, n = b * w + a; if ((!u && !v) || a < 0 || b < 0 || a >= w || b >= h || done[n] || !free(n) || (u && v && (!free(j * w + a) || !free(b * w + i)))) continue;
      const d = cost[c] + (u && v ? 1.41421 : 1); if (d < cost[n] - 1e-4 && Math.abs(W.stand(x0 + a * G, z0 + b * G) - y) <= .62) { cost[n] = d; prev[n] = c; push(n, d + est(n)); }
    }
  }
  if (!done[g]) return null;
  const p = []; for (let c = g; c >= 0; c = prev[c]) p.push([x0 + c % w * G, z0 + (c / w | 0) * G]); p.reverse(); p[0] = A; p[p.length - 1] = B; if (p.length < 2) return null;
  // pull the string tight: from each point to the farthest one in plain sight
  const out = [A]; for (let i = 0; i < p.length - 1;) { let k = i + 1; for (let j = i + 2, miss = 0; j < p.length && miss < 12; j++) if (!crosses(roads, p[i], p[j]) && freeLine(W, shut, p[i], p[j])) { k = j; miss = 0; } else miss++; out.push(p[k]); i = k; }
  return out;
}
