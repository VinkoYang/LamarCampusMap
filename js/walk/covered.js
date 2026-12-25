// Covered walks and shelters measured from the lidar (tools/build_covered.py), and raised entrances with steps.
// Step heights at the library, Reaud and Science & Technology come from the lidar ground points. At Setzer the survey is
// older than the renovation, so the four steps there are counted from photographs. Rails and low walls are by eye.
import { inRing } from './world.js'; import { plummerOutside } from './interiors/plummer-outside.js';

const TINT = { 'Lucas to Plummer and Communication': ['#f0eee8', '#f0eee8'], 'East of Setzer': ['#c4c8bd', '#d3d5cd'], 'Arts': ['#bcbab0', '#a8a89f'], 'Library to Wimberly': ['#cfc8b8', '#a5a7a5'], 'Lucas wings': ['#ddd6c6', '#cfc8b8'], 0: ['#b3b1a7', '#8f9290'] };
export function buildCovered(K, world, data) {
  const { prism, face } = K, sol = world.solid, L = world.lights = [], G = (x, y) => K.ground(x, y); world.roofs = [];
  data.walks.forEach((q, i) => {
    const F = face(q.a, q.b), h = q.w / 2, [c, post] = TINT[q.n] || TINT[0], wing = q.n === 'Lucas wings', z = q.z - (i % 4) * .006, meet = p => data.walks.some(o => o !== q && [o.a, o.b].some(e => Math.hypot(e[0] - p[0], e[1] - p[1]) < 1.2)), e0 = meet(q.a) ? h : .4, e1 = meet(q.b) ? h : .4;
    prism(F.box(-e0, F.len + e1, -h, h), z - .3, z, { wall: c, type: 3, smooth: 1, cap: c }, 1);
    prism(F.box(-e0, F.len + e1, -h - .05, -h + .08), z - .42, z + .06, { wall: post, type: 3, smooth: 1, cap: post }, 1); prism(F.box(-e0, F.len + e1, h - .08, h + .05), z - .42, z + .06, { wall: post, type: 3, smooth: 1, cap: post }, 1);
    world.roofs.push({ x: q.a[0], z: -q.a[1], dx: q.b[0] - q.a[0], dz: q.a[1] - q.b[1], h, e: Math.max(e0, e1), top: z });
    { const m = Math.ceil(F.len / 3), P = (u, o) => { const p = F.at(u, o); return [p[0], G(...p) + .07, -p[1]]; }; for (let k = 0; k < m; k++) { const a = -e0 * .9 + (F.len + (e0 + e1) * .9) * k / m, b = -e0 * .9 + (F.len + (e0 + e1) * .9) * (k + 1) / m; K.tri([P(a, h - .1), P(b, h - .1), P(b, -h + .1), P(a, -h + .1)], k % 2 ? [.40, .385, .35] : [.42, .405, .37]); } world.pave(x => [F.at(x, 0), h], F.len); }
    const n = Math.max(1, Math.round(F.len / 4.4)), sides = wing ? [face([43, 0], [43, 1]).at(0, 1)[0] > 43 === F.at(0, 1)[0] > F.at(0, 0)[0] ? -1 : 1] : [1, -1];
    for (let k = 0; k <= n; k++) { const u = Math.min(F.len - .15, Math.max(.15, F.len * k / n)); for (const s of sides) { const p = F.at(u, s * (h - .2)); if (world.at(p[0], -p[1], .1) || data.walks.some(o => o !== q && within(o, p, -.55))) continue; prism(F.box(u - .09, u + .09, s * (h - .2) - .09, s * (h - .2) + .09), G(...p) - .3, z - .3, { wall: post, type: 3, smooth: 1, cap: post }); sol.round(p[0], -p[1], .13); }
      if (k % 2 === 0 && k < n) { const p = F.at(u + F.len / n / 2, 0); L.push([p[0], z - .36, -p[1]]); } }
  });
  function within(o, p, pad) { const dx = o.b[0] - o.a[0], dy = o.b[1] - o.a[1], l = Math.hypot(dx, dy) || 1, u = ((p[0] - o.a[0]) * dx + (p[1] - o.a[1]) * dy) / l, n = ((p[0] - o.a[0]) * dy - (p[1] - o.a[1]) * dx) / l; return u > 0 && u < l && Math.abs(n) < o.w / 2 + pad; }
  for (const s of data.shelters) {
    const v = s.v, c = { wall: '#b9b5a8', type: 3, smooth: 1, cap: '#a5a297' }; if (s.k === 'round') { prism(K.poly(...v, 16), s.z - .22, s.z, c, 1); K.cone(v[0], v[1], v[2] + .1, s.z, .9, '#8d8a7e'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = v[0] + Math.cos(a) * (v[2] - .5), y = v[1] + Math.sin(a) * (v[2] - .5); prism(K.poly(x, y, .11, 8), G(x, y) - .3, s.z - .2, c); sol.round(x, -y, .16); } world.roofs.push({ x: v[0] - v[2] * .8, z: -v[1], dx: v[2] * 1.6, dz: 0, h: v[2] * .8, e: 0, top: s.z }); continue; }
    prism(K.box(...v), s.z - .3, s.z, c, 1); for (const x of [v[0] + .5, (v[0] + v[2]) / 2, v[2] - .5]) for (const y of [v[1] + .5, v[3] - .5]) { prism(K.box(x - .1, y - .1, x + .1, y + .1), G(x, y) - .3, s.z - .3, c); sol.round(x, -y, .15); } world.roofs.push({ x: v[0], z: -(v[1] + v[3]) / 2, dx: v[2] - v[0], dz: 0, h: (v[3] - v[1]) / 2, e: 0, top: s.z });
  }
  // the curved canopy between the two halls east of Dishman: open underneath, a post every few metres, rain kept off
  const arc = [[-61, 594], [-60, 582.5], [-57.7, 575.5], [-52, 569.7], [-45, 568.7], [-37.5, 568.6], [-31, 572], [-20.5, 559.5]], top = (world.b.find(b => b.id === 'bldg-259805087') || {}); if (top.open) for (let i = 0; i + 1 < arc.length; i++) {
    const [a, b] = [arc[i], arc[i + 1]], F = face(a, b), Z = top.g + top.h; world.roofs.push({ x: a[0], z: -a[1], dx: b[0] - a[0], dz: a[1] - b[1], h: 2.4, e: .8, top: Z }); L.push([(a[0] + b[0]) / 2, Z - .56, -(a[1] + b[1]) / 2]);
    for (const s of [2, -2]) { const p = F.at(F.len / 2, s); prism(K.poly(...p, .16, 10), G(...p) - .3, Z - .4, { wall: '#d9d6cc', type: 3, smooth: 1, cap: '#d9d6cc' }); sol.round(p[0], -p[1], .2); }
  }
}

// one raised landing: frame A→B with the outside on the right, floor from n0 to n1, then k steps between u0 and u1
export function entrance(K, world, o) {
  const { prism, face } = K, F = face(o.A, o.B), z = o.z, run = o.run || .34, c = o.color || '#cfcbc0', stone = { wall: c, type: 3, smooth: 1, cap: c }, U0 = o.U0 ?? 0, U1 = o.U1 ?? F.len, foot = Math.min(...[o.u0, o.u1].map(u => K.ground(...F.at(u, o.n1 + o.k * run)))) + .02, rise = o.rise || (z - foot) / o.k;
  if (!o.bare) { prism(F.box(U0, U1, o.n0, o.n1), z - 1.2, z, stone); for (let i = 0; i < o.k; i++) { const h = z - rise * (i + 1); if (i < o.k - 1) prism(F.box(o.u0, o.u1, o.n1 + run * i, o.n1 + run * (i + 1)), z - 1.4, h, { ...stone, wall: '#b9b5aa', cap: i % 2 ? c : '#d8d4c9' }); }
    prism(F.box(o.u0, o.u1, o.n1 - .06, o.n1 + .004), z - .02, z + .006, { ...stone, cap: '#8f8b81' }); }
  const w = o.walls === undefined ? .42 : o.walls, W = (u0, u1, n0, n1) => { if (u1 - u0 < .1 && n1 - n0 < .1) return; prism(F.box(u0, u1, n0, n1), z - 1.4, z + w, { ...stone, cap: '#e2dfd6' }); const m = u1 - u0 > n1 - n0 ? [F.at(u0, (n0 + n1) / 2), F.at(u1, (n0 + n1) / 2)] : [F.at((u0 + u1) / 2, n0), F.at((u0 + u1) / 2, n1)]; world.solid.line(m[0][0], -m[0][1], m[1][0], -m[1][1], Math.min(u1 - u0, n1 - n0) / 2); };
  if (w) { if (o.u0 - U0 > .5) W(U0, o.u0, o.n1 - .4, o.n1); if (U1 - o.u1 > .5) W(o.u1, U1, o.n1 - .4, o.n1); if (o.side !== false) { if (o.ramp !== 0) W(U0, U0 + .4, o.n0 + (o.in || 0), o.n1); if (o.ramp !== 1) W(U1 - .4, U1, o.n0 + (o.in || 0), o.n1); } }
  if (o.ramp !== undefined) ramp(K, world, F, o.ramp ? U1 : U0, o.ramp ? 1 : -1, o.n1 - 2, z);
  const R = world.rails ||= [], B = o.n1 + run * o.k; for (const u of o.rails || []) { const p = (n, y) => { const q = F.at(u, n); return [q[0], y, -q[1]]; }, zb = z - rise * o.k; R.push([p(o.n1 - .35, z), p(o.n1 - .35, z + .92)], [p(B + .1, zb), p(B + .1, zb + .92)], [p(o.n1 - .35, z + .92), p(o.n1, z + .92)], [p(o.n1, z + .92), p(B + .1, zb + .92)], [p(B + .1, zb + .92), p(B + .4, zb + .92)]); if (o.k > 8) for (let i = 4; i < o.k; i += 5) R.push([p(o.n1 + run * i, z - rise * i), p(o.n1 + run * i, z - rise * i + .92)]); const a = p(o.n1 - .3, 0), b = p(B + .3, 0); world.solid.line(a[0], a[2], b[0], b[2], .04); }
  const ps = [F.at(U0, o.n0), F.at(U1, o.n0), F.at(U1, B), F.at(U0, B)], X = ps.map(p => p[0]), Y = ps.map(p => p[1]);
  (world.pads ||= []).push({ ax: o.A[0], ay: o.A[1], ux: (o.B[0] - o.A[0]) / F.len, uy: (o.B[1] - o.A[1]) / F.len, ...o, U0, U1, run, rise, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] });
}
// a 1:12 ramp that leaves the landing sideways, with rails; by eye, like the low walls
function ramp(K, world, F, u, s, n, z) {
  let l = 3; for (let i = 0; i < 6; i++) l = Math.max(2, (z - K.ground(...F.at(u + s * l, n))) * 12); const p = (U, N, y) => { const q = F.at(U, N); return [q[0], y, -q[1]]; }, zb = K.ground(...F.at(u + s * l, n)) + .02, w = .8, c = [.50, .48, .43], d = [.36, .345, .31], q = (...a) => { K.tri(a, c); }, R = world.rails ||= [];
  s > 0 ? q(p(u, n + w, z), p(u + l, n + w, zb), p(u + l, n - w, zb), p(u, n - w, z)) : q(p(u - l, n + w, zb), p(u, n + w, z), p(u, n - w, z), p(u - l, n - w, zb));
  for (const e of [w, -w]) { K.tri([p(u, n + e, z), p(u + s * l, n + e, zb), p(u + s * l, n + e, zb - .6), p(u, n + e, z - 1.2)], d); const N = n + e * .94, a = F.at(u + s * .1, N), b = F.at(u + s * l, N); world.solid.line(a[0], -a[1], b[0], -b[1], .04).h = 1; for (const h of [.5, .92]) R.push([p(u, N, z + h), p(u + s * l, N, zb + h)]); for (let i = 0; i <= 4; i++) R.push([p(u + s * l * i / 4, N, z + (zb - z) * i / 4), p(u + s * l * i / 4, N, z + (zb - z) * i / 4 + .92)]); }
  (world.decks ||= []).push({ a: p(u, n, z), b: p(u + s * (l + .3), n, zb - .02), w: 2 * w });
}
export function padAt(world, x, y) {      // height of a landing or its steps, or -Infinity
  let h = -Infinity; for (const p of world.pads || []) {
    if (x < p.box[0] || x > p.box[2] || y < p.box[1] || y > p.box[3]) continue; const dx = x - p.ax, dy = y - p.ay, u = dx * p.ux + dy * p.uy, n = dx * p.uy - dy * p.ux; if (n < p.n0 || u < p.U0 || u > p.U1) continue;
    if (n <= p.n1) { if (!p.poly || inRing(p.poly, x, y)) h = Math.max(h, p.z); } else if (u >= p.u0 + (p.tap || 0) * (n - p.n1) && u <= p.u1 + (p.flare || 0) * (n - p.n1) && n < p.n1 + p.run * p.k) h = Math.max(h, p.z - (n - p.n1) / p.run * p.rise);
  } return h;
}
// the stair within m metres of a spot: { p: the landing, n: metres past its edge }, and the true height of the tread there (padAt gives the slope)
export function stairAt(world, x, y, m = 0) {
  for (const p of world.pads || []) { if (x < p.box[0] - m || x > p.box[2] + m || y < p.box[1] - m || y > p.box[3] + m) continue; const dx = x - p.ax, dy = y - p.ay, u = dx * p.ux + dy * p.uy, n = dx * p.uy - dy * p.ux - p.n1; if (n > -m && n < p.run * p.k + m && u >= p.u0 + (p.tap || 0) * Math.max(0, n) && u <= p.u1 + (p.flare || 0) * Math.max(0, n)) return { p, n }; } return null;
}
export function treadAt(world, x, y) { const s = stairAt(world, x, y); let h = Math.max(world.height(x, -y), padAt(world, x, y)); if (s && s.n > 0 && s.n < s.p.run * s.p.k) h = Math.max(world.height(x, -y), s.p.z - s.p.rise * (Math.floor(s.n / s.p.run) + (s.p.bare ? 0 : 1))); return h; }
export const openPad = (world, x, y) => (world.pads || []).some(p => (p.poly && inRing(p.poly, x, y)) || (p.open && inRing(p.open, x, y)));

export function entrances(K, world, by) {
  const E = o => entrance(K, world, o); if (by.plummer) plummerOutside(K, world, by.plummer, E);
  E({ A: [-81, 179.3], B: [-50, 179.3], n0: 0, n1: 7.9, u0: 7.2, u1: 23.8, z: 6.20, k: 3, rails: [7.6, 15.5, 23.4], side: false, ramp: 1 });                          // Gray Library, south
  E({ A: [-50, 224], B: [-82, 224], n0: 0, n1: 8.9, u0: 7.5, u1: 24.5, z: 6.44, k: 2, rails: [7.9, 24.1], side: false, ramp: 1 });                                    // Gray Library, north
  { const A = [-30.2, 339.5], B = [-19.1, 361.2], l = Math.hypot(B[0] - A[0], B[1] - A[1]); E({ A, B, n0: 0, n1: 3.1, U0: .4, U1: l - .4, u0: l / 2 - 5.6, u1: l / 2 + 5.6, z: K.ground(-22, 349) + .62, k: 4, rails: [l / 2 - 5.3, l / 2, l / 2 + 5.3], walls: .4, in: .5, ramp: 0 }); }     // Setzer
  E({ A: [-41, -214.4], B: [-12, -214.4], n0: 0, n1: 10.8, u0: 0, u1: 29, z: 5.72, k: 2, rails: [6, 14, 22], walls: 0 }); E({ A: [-41, -205], B: [-41, -225.2], n0: -1.4, n1: .3, u0: 0, u1: 20.2, z: 5.72, k: 2, rails: [12], walls: 0 });      // Science & Technology
  { const g = by['wayne-a-reaud-building'].g; E({ A: [87.3, -487], B: [105.5, -487], n0: -.4, n1: 9.6, u0: 5.6, u1: 12.6, z: g + .08, k: 2, walls: .5, side: false, color: '#c9bfae' }); }
  { const b = by['montagne-center'], P4 = [0, 1, 2, 3].map(i => [b.ring[2 * i], b.ring[2 * i + 1]]), far = f => P4.reduce((a, c) => f(c) > f(a) ? c : a), So = far(c => -c[1]), We = far(c => -c[0]), F = K.face(We, So), u0 = F.len - 16.3, u1 = F.len - .7;      // Montagne Center, same numbers as in looks.js
    // the slope reaches into the side walls; where it stopped short of the treads, their risers counted as walls
    E({ A: We, B: So, n0: -8, n1: 0, u0: u0 - .4, u1: u1 + .6, flare: .16, U0: u0, U1: F.len + 1.3, z: b.g + 4.1, k: 24, run: .32, rise: .17, tap: .98, bare: 1, walls: 0, rails: [u0 + 9.2, u0 + 12.6], poly: F.box(u0, u1 + .5, -7.6, 0), open: F.box(u0 + .3, u1 - .1, -1, .7) });
    for (const [a, c] of [[u0 - .1, u0 + 7.9], [F.len - .25, F.len + 1.05]]) { const q = F.at(a, 0), w = F.at(c, 8.1); world.solid.line(q[0], -q[1], w[0], -w[1], .3); } for (const u of [u0 + 3.2, (u0 + u1) / 2, u1 - 3.2]) { const q = F.at(u, -1.3); world.solid.round(q[0], -q[1], .55); } }
}
