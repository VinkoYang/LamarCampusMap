// Covered walks and shelters measured from the lidar (tools/build_covered.py), and raised entrances with steps.
// Step heights at the library, Reaud and Science & Technology come from the lidar ground points. At Setzer the survey is
// older than the renovation, so the four steps there are counted from photographs. Rails and low walls are by eye.
import { inRing } from './world.js'; import { plummerOutside } from './interiors/plummer-outside.js'; import { montagneStairs } from './interiors/montagne-outside.js';

// Setzer in the frame of its floor plan: x to the north, z out of the front door, z = 0 at the edge of the landing (js/walk/setzer.js has the same frame).
// The plan gives the landing, the brick front (z -3.3), the doors (z -7.5), the court, the curve and the corner of the bookstore. Photo 022, taken from 1.2 m
// above the ground 4.9 m before the landing, gives the same distances within .3 m, and the width of the brick (12.8 m) and the heights
export const SZ = (x, z) => [-24.78 + .4067 * x + .9135 * z, 351.45 + .9135 * x - .4067 * z];
export const SETZER = { A: SZ(-6.4, -3.3), C: SZ(6.4, -3.3), body: [[-7.6, -10.6], [-7.1, -7.6], [10.78, -7.6], [10.78, -20.47], [-12, -20.47]], court: [[33, 1.05], [17.06, -4.35], [17.06, -20.47], [10.2, -20.47]], shop: [[17.06, -4.35], [33, 1.05], [42, -20.4], [17.06, -20.4]],
  bow: [[-37.1, -24.7], [-34.1, -21.9], [-30.6, -19.3], [-26.5, -16.9], [-22, -14.8], [-17.1, -13], [-12.2, -11.5], [-7.6, -10.6]], floor: K => K.ground(...SZ(0, 1.6)) + .3 };

const DOOR = [25.1, 383.1];      // on the walk in front of Archer's door: where photo 021 was taken
const TINT = { 'Cherry west, Maes, Geology': ['#e9e4da', '#efebe2'],  'Lucas to Plummer and Communication': ['#f0eee8', '#f0eee8'], 'East of Setzer': ['#dedcd5', '#2b2d2f', '#d9d5cd'], 'Arts': ['#dedcd5', '#2b2d2f', '#d9d5cd'], 'Lucas wings': ['#ddd0bb', '#8b8f91', '#434a50'], 0: ['#b3b1a7', '#8f9290'] };
// the junction north of Education, read off photos 042 and 043: four posts, and the walk south of it runs up to them and on past the lidar strip
const CROSS = [[8, 5.55], [13.55, 5.35], [13.05, 2.4], [8.27, 2.5]], JOIN = [10.6, 4.6];
export function buildCovered(K, world, data) {
  const { prism, face } = K, sol = world.solid, L = world.lights = [], G = (x, y) => K.ground(x, y); world.roofs = [];
  for (const q of data.walks) { if (q.a[0] === 10.74 && q.a[1] === -8) { q.a = [10.74, 2.4]; q.b = [10.74, -21.2]; q.us = [2.9, 7.8, 12.7, 17.6, 22.5]; } if (q.n === 'Lucas wings' && q.a[1] === 264) q.a = [43.91, 265.4]; }
  data.walks.forEach((q, i) => {
    const F = face(q.a, q.b), h = q.w / 2, [c, post, edge = post] = TINT[q.n] || TINT[0], wing = q.n === 'Lucas wings', steel = post === '#2b2d2f', fat = q.n === 'Cherry west, Maes, Geology', round = q.n === 'Lucas to Plummer and Communication', deep = fat ? .56 : round ? .72 : steel ? .32 : .42, z = q.z - (i % 4) * .006, meet = p => data.walks.some(o => o !== q && [o.a, o.b].some(e => Math.hypot(e[0] - p[0], e[1] - p[1]) < 1.2)), e0 = meet(q.a) ? h : .4, e1 = meet(q.b) ? h : .4;
    prism(F.box(-e0, F.len + e1, -h, h), z - .3, z, { wall: fat ? '#dcddf6' : c, type: 3, smooth: 1, cap: c }, 1);      // the soffit gets light from the ground only: a cooler paint makes it read as off-white
    prism(F.box(-e0, F.len + e1, -h - .05, -h + (fat || round ? .16 : .08)), z - deep, z + .06, { wall: edge, type: 3, smooth: 1, cap: edge }, 1); prism(F.box(-e0, F.len + e1, h - (fat || round ? .16 : .08), h + .05), z - deep, z + .06, { wall: edge, type: 3, smooth: 1, cap: edge }, 1); if (wing) prism(F.box(F.len + e1 - .08, F.len + e1, -h - .05, h + .05), z - deep, z + .06, { wall: edge, type: 3, smooth: 1, cap: edge }, 1);
    world.roofs.push({ x: q.a[0], z: -q.a[1], dx: q.b[0] - q.a[0], dz: q.a[1] - q.b[1], h, e: Math.max(e0, e1), top: z });
    { const m = Math.ceil(F.len / 3), P = (u, o) => { const p = F.at(u, o); return [p[0], G(...p) + .07, -p[1]]; }; for (let k = 0; k < m; k++) { const a = -e0 * .9 + (F.len + (e0 + e1) * .9) * k / m, b = -e0 * .9 + (F.len + (e0 + e1) * .9) * (k + 1) / m; K.tri([P(a, h - .1), P(b, h - .1), P(b, -h + .1), P(a, -h + .1)], k % 2 ? [.40, .385, .35] : [.42, .405, .37]); } world.pave(x => [F.at(x, 0), h], F.len); }
    const n = Math.max(1, Math.round(F.len / 4.4)), sides = wing ? [face([43, 0], [43, 1]).at(0, 1)[0] > 43 === F.at(0, 1)[0] > F.at(0, 0)[0] ? -1 : 1] : [1, -1];
    // at Archer's door the frames stand wider; read off photo 021 (taken at DOOR, 1.2 m up)
    const du = (F.at(1, 0)[0] - F.at(0, 0)[0]) * (DOOR[0] - F.at(0, 0)[0]) + (F.at(1, 0)[1] - F.at(0, 0)[1]) * (DOOR[1] - F.at(0, 0)[1]), dn = Math.hypot(DOOR[0] - F.at(du, 0)[0], DOOR[1] - F.at(du, 0)[1]), us = [...(q.us || [])]; if (!q.us) if (steel && du > 4 && du < F.len - 4 && dn < 1.5) { const s = F.at(1, 0)[0] > F.at(0, 0)[0] ? 1 : -1; for (let v = 3; du + s * v > .1 && du + s * v < F.len - .1; v += 3.4) us.push(du + s * v); for (let v = -2.1; du + s * v > .1 && du + s * v < F.len - .1; v -= 3.3) us.push(du + s * v); } else for (let k = 0; k <= n; k++) us.push(Math.min(F.len - .15, Math.max(.15, F.len * k / n)));
    for (const [k, u0] of us.entries()) { if (world.porches?.some(f => f(...F.at(u0, 0)))) continue; const up = []; for (const s of sides) { let u = u0, p = F.at(u, s * (h - .2)); if (fat && (!q.us && Math.hypot(p[0] - JOIN[0], p[1] - JOIN[1]) < 5 || Math.hypot(p[0] - 32.4, p[1] - 62.5) < 2.7) ||      // none beside the camera in photo 045
  wing && p[0] < 45 && p[1] > 252.7) continue; if (world.keep?.some(q => Math.hypot(q[0] - p[0], q[1] + p[1]) < 1.15)) { u += u > F.len - 1.6 ? -1.4 : 1.4; p = F.at(u, s * (h - .2)); }      /* a post beside a photo orb stands a step further on */ if (world.at(p[0], -p[1], .1) || steel && Math.hypot(p[0] - 6.5, p[1] - 368.7) < 5.9 || data.walks.some(o => o !== q && within(o, p, -.55))) continue; up.push(u); const m = { wall: post, type: 3, smooth: 1, cap: post }, y = G(...p); if (round) { const o = K.poly(...F.at(u, s * (h - .1)), .22, 14), o2 = K.poly(...F.at(u, s * (h - .1)), .33, 14); prism(o, y - .3, z - .3, m); prism(o2, y - .3, y + .24, m); prism(K.poly(...F.at(u, s * (h - .1)), .25, 14), z - deep - .06, z, m); } else { const e = fat ? .17 : .09; prism(F.box(u - e, u + e, s * (h - .2) - e, s * (h - .2) + e), y - .3, z - .3, m); if (fat && s > 0) prism(F.box(u - .13, u + .13, -h + .1, h - .1), z - .54, z - .28, m, 1); } sol.round(p[0], -p[1], fat ? .22 : round ? .3 : .13); } if (steel && up.length && (up.length > 1 || !sides.some(s => data.walks.some(o => o !== q && within(o, F.at(u0, s * (h - .2)), -.55))))) {      /* no beam running out into another walk */ const v = up[0]; prism(F.box(v - .075, v + .075, -h + .1, h - .1), z - .47, z - .3, { wall: post, type: 3, smooth: 1, cap: post }, 1); }
      if (k % 2 === 0 && k < n) { const p = F.at(u0 + F.len / n / 2, 0); L.push([p[0], z - .36, -p[1]]); } }
  });
  { const m = { wall: '#efebe2', type: 3, smooth: 1, cap: '#efebe2' }; for (const [x, y] of CROSS) { prism(K.box(x - .17, y - .17, x + .17, y + .17), G(x, y) - .3, 8.95, m); sol.round(x, -y, .22); } for (const x of [9.2, 12.3]) { prism(K.poly(x, -21.45, .05, 10), G(x, -21.45) - .2, 8.95, m); sol.round(x, 21.45, .1); } }
  physics(K, world);
  function within(o, p, pad) { const dx = o.b[0] - o.a[0], dy = o.b[1] - o.a[1], l = Math.hypot(dx, dy) || 1, u = ((p[0] - o.a[0]) * dx + (p[1] - o.a[1]) * dy) / l, n = ((p[0] - o.a[0]) * dy - (p[1] - o.a[1]) * dx) / l; return u > 0 && u < l && Math.abs(n) < o.w / 2 + pad; }
  for (const s of data.shelters) {
    const v = s.v, c = { wall: '#b9b5a8', type: 3, smooth: 1, cap: '#a5a297' }; if (s.k === 'round') continue;      // art.js builds the round pavilion
    prism(K.box(...v), s.z - .3, s.z, c, 1); for (const x of [v[0] + .5, (v[0] + v[2]) / 2, v[2] - .5]) for (const y of [v[1] + .5, v[3] - .5]) { prism(K.box(x - .1, y - .1, x + .1, y + .1), G(x, y) - .3, s.z - .3, c); sol.round(x, -y, .15); } world.roofs.push({ x: v[0], z: -(v[1] + v[3]) / 2, dx: v[2] - v[0], dz: 0, h: (v[3] - v[1]) / 2, e: 0, top: s.z });
  }
  // the curved canopy between the two halls east of Dishman: open underneath, a post every few metres, rain kept off
  const arc = [[-61, 594], [-60, 582.5], [-57.7, 575.5], [-52, 569.7], [-45, 568.7], [-37.5, 568.6], [-31, 572], [-20.5, 559.5]], top = (world.b.find(b => b.id === 'bldg-259805087') || {}); if (top.open) for (let i = 0; i + 1 < arc.length; i++) {
    const [a, b] = [arc[i], arc[i + 1]], F = face(a, b), Z = top.g + top.h; world.roofs.push({ x: a[0], z: -a[1], dx: b[0] - a[0], dz: a[1] - b[1], h: 2.4, e: .8, top: Z }); L.push([(a[0] + b[0]) / 2, Z - .56, -(a[1] + b[1]) / 2]);
    for (const s of [2, -2]) { const p = F.at(F.len / 2, s); prism(K.poly(...p, .16, 10), G(...p) - .3, Z - .4, { wall: '#d9d6cc', type: 3, smooth: 1, cap: '#d9d6cc' }); sol.round(p[0], -p[1], .2); }
  }
}

// The walks at Archer and Geology: brick walls between the steel frames, walls with square holes, a long bench, the transformer.
// Read from photos 020, 021, 023 and 024: distances along the walk to about half a metre, heights by eye
function physics(K, world) {
  const { prism, face } = K, sol = world.solid, BR = { wall: '#c27a55', type: 3, cap: '#b06a48' }, J = [6.5, 368.7], Z = 9.86, C = { wall: '#dcd9d0', type: 3, smooth: 1, cap: '#e4e1d8' }, G = (F, u, n) => K.ground(...F.at(u, n)), block = (F, u0, u1, n, w) => { const a = F.at(u0, n), b = F.at(u1, n); sol.line(a[0], -a[1], b[0], -b[1], w); };
  for (const to of [[-27.01, 408.99], [52.26, 405.21]]) { const F = face(J, to); for (const s of [1, -1]) { prism(F.box(1.55, 6.2, s * 1.7 - .22, s * 1.7 + .22), G(F, 4, s * 1.7) - .3, Z, BR); block(F, 1.7, 6, s * 1.7, .24); } }
  { const F = face(J, [52.26, 405.21]), p = F.at(-1.44, 1.44); prism(F.box(-1.52, -1.36, 1.36, 1.52), K.ground(...p) - .3, Z, { wall: '#2b2d2f', type: 3, smooth: 1, cap: '#2b2d2f' }); sol.round(p[0], -p[1], .13); }      // the one post on the open corner
  // Archer's entrance: glass doors between two short brick walls under a cream canopy, joined to the walk by its own roof
  { const F = face([57.8, 418], [4.1, 375.9]), P = [(DOOR[0] - 57.8) * -.787 + (DOOR[1] - 418) * -.617, 0], u = P[0], g = K.ground(...F.at(u, 2)), DK = '#26282a', BG = { wall: '#d8cda4', type: 3, smooth: 1, cap: '#b9b08e' }; prism(F.box(u - 2.6, u + 2.6, -.2, .12), g, g + 2.75, { use: 2, wall: '#1f2325', trim: DK, type: 2, bay: 1.04, storey: 2.75, win: .5, cap: DK }); for (const s of [-1, 1]) { prism(F.box(u + s * 2.95 - .35, u + s * 2.95 + .35, -.1, 1.7), g - .3, g + 3.1, BR); block(F, u + s * 2.95 - .1, u + s * 2.95 + .1, .9, .7); } prism(F.box(u - 4.1, u + 4.1, -.1, 2.3), g + 3, g + 3.75, BG, 1);
    prism(F.box(u - 3.9, u + 3.9, 2.2, 5.9), Z, Z + .28, { ...C, wall: '#dedcd5', cap: '#b9b6ad' }, 1); for (const s of [-2.95, 2.4]) { const p = F.at(u + s, 3.9); prism(F.box(u + s - .08, u + s + .08, 3.82, 3.98), g - .3, Z, { wall: '#2b2d2f', type: 3, smooth: 1, cap: '#2b2d2f' }); sol.round(p[0], -p[1], .13); } prism(F.box(u - 3.4, u + 3.4, 0, 6), g - .5, g + .05, { wall: '#b9b3a6', type: 3, smooth: 1, cap: '#b7b1a5' }); }
  // rows of square holes: solid courses, and short piers between the holes
  const holes = (F, u0, u1, n, z1, rows, step, h) => { const g = G(F, (u0 + u1) / 2, n), H = z1 - g, w = .1, m = Math.round((u1 - u0) / step), d = (u1 - u0) / m, r0 = (H - (rows - 1) * step * .92) / 2, box = (a, b, y0, y1) => prism(F.box(a, b, n - w, n + w), y0, y1, BR, 1); let y = g - .3; for (let r = 0; r < rows; r++) { const c = g + r0 + r * step * .92; box(u0, u1, y, c - h / 2); for (let i = 0; i <= m; i++) box(Math.max(u0, u0 + (i - .5) * d + h / 2), Math.min(u1, u0 + (i + .5) * d - h / 2), c - h / 2, c + h / 2); y = c + h / 2; } box(u0, u1, y, z1); block(F, u0, u1, n, .2); };
  { const F = face(J, [52.26, 405.21]); holes(F, 31, 38, -3.75, Z, 4, .69, .2); prism(F.box(30.4, 38.6, -4.2, -1.45), Z, Z + .28, { ...C, cap: '#b9b6ad' }, 1);
    const g = G(F, 34.4, -3.2); prism(F.box(31.8, 37.4, -3.45, -2.95), g + .34, g + .46, C, 1); for (const u of [32.2, 34.6, 37]) prism(F.box(u - .15, u + .15, -3.4, -3), g - .2, g + .36, C); block(F, 31.9, 37.3, -3.2, .26);
    // the green transformer cabinet on its slab
    const T = [29.2, 31.4, 2.7, 4.9], q = G(F, 30.3, 3.8), gr = { wall: '#7fc08f', type: 3, smooth: 1, cap: '#6fae7f' }; prism(F.box(T[0] - .3, T[1] + .3, T[2] - .3, T[3] + .3), q - .3, q + .12, C); prism(F.box(...T), q + .12, q + 2, gr); prism(F.box(T[0] - .04, T[1] + .04, T[2] - .04, T[3] + .04), q + 1.92, q + 2.06, gr); for (const u of [30.1, 30.5]) prism(F.box(u, u + .04, T[2] - .05, T[2] + .02), q + .2, q + 1.9, { wall: '#4f8a62', type: 3, smooth: 1, cap: '#4f8a62' }); block(F, T[0] + .6, T[1] - .6, 3.8, .95); }
  holes(face([-33.5, 415.5], [-51, 437.6]), -5.4, 6, -2.35, Z, 5, .8, .29); holes(face([-64.8, 455.4], [-51, 437.5]), -6, 5, 2.2, Z, 5, .8, .29);
}

// one raised landing: frame A→B with the outside on the right, floor from n0 to n1, then k steps between u0 and u1
export function entrance(K, world, o) {
  const { prism, face } = K, F = face(o.A, o.B), z = o.z, run = o.run || .34, c = o.color || '#cfcbc0', stone = { wall: c, type: 3, smooth: 1, cap: c }, U0 = o.U0 ?? 0, U1 = o.U1 ?? F.len, foot = Math.min(...[o.u0, o.u1].map(u => K.ground(...F.at(u, o.n1 + o.k * run)))) + .02, rise = o.rise || (z - foot) / o.k;
  if (!o.bare) { prism(F.box(U0, U1, o.n0, o.n1), z - 1.2, z, stone); for (let i = 0; i < o.k; i++) { const h = z - rise * (i + 1); if (i < o.k - 1) prism(F.box(o.u0 + (o.wide || 0) * (i + 1), o.u1 - (o.wide || 0) * (i + 1), o.n1 + run * i, o.n1 + run * (i + 1)), z - 1.4, h, { ...stone, wall: '#b9b5aa', cap: i % 2 ? c : '#d8d4c9' }); }
    prism(F.box(o.u0, o.u1, o.n1 - .06, o.n1 + .004), z - .02, z + .006, { ...stone, cap: '#8f8b81' }); }
  const w = o.walls === undefined ? .42 : o.walls, W = (u0, u1, n0, n1) => { if (u1 - u0 < .1 && n1 - n0 < .1) return; prism(F.box(u0, u1, n0, n1), z - 1.4, z + w, { ...stone, cap: '#e2dfd6' }); const m = u1 - u0 > n1 - n0 ? [F.at(u0, (n0 + n1) / 2), F.at(u1, (n0 + n1) / 2)] : [F.at((u0 + u1) / 2, n0), F.at((u0 + u1) / 2, n1)]; world.solid.line(m[0][0], -m[0][1], m[1][0], -m[1][1], Math.min(u1 - u0, n1 - n0) / 2); };
  if (w) { if (o.u0 - U0 > .5) W(U0, o.u0, o.n1 - .4, o.n1); if (U1 - o.u1 > .5) W(o.u1, U1, o.n1 - .4, o.n1); if (o.side !== false) { if (o.ramp !== 0) W(U0, U0 + .4, o.n0 + (o.in || 0), o.n1); if (o.ramp !== 1) W(U1 - .4, U1, o.n0 + (o.in || 0), o.n1); } }
  if (o.ramp !== undefined) ramp(K, world, F, o.ramp ? U1 : U0, o.ramp ? 1 : -1, o.rn ?? o.n1 - 2, z);
  const R = world.rails ||= [], B = o.n1 + run * o.k; for (const u of o.rails || []) { const p = (n, y) => { const q = F.at(u, n); return [q[0], y, -q[1]]; }, zb = z - rise * o.k; R.push([p(o.n1 - .35, z), p(o.n1 - .35, z + .92)], [p(B + .1, zb), p(B + .1, zb + .92)], [p(o.n1 - .35, z + .92), p(o.n1, z + .92)], [p(o.n1, z + .92), p(B + .1, zb + .92)], [p(B + .1, zb + .92), p(B + .4, zb + .92)]); if (o.k > 8) for (let i = 4; i < o.k; i += 5) R.push([p(o.n1 + run * i, z - rise * i), p(o.n1 + run * i, z - rise * i + .92)]); const a = p(o.n1 - .3, 0), b = p(B + .3, 0); world.solid.line(a[0], a[2], b[0], b[2], .04); }
  const ps = [F.at(U0, o.n0), F.at(U1, o.n0), F.at(U1, B), F.at(U0, B)], X = ps.map(p => p[0]), Y = ps.map(p => p[1]);
  (world.pads ||= []).push({ ax: o.A[0], ay: o.A[1], ux: (o.B[0] - o.A[0]) / F.len, uy: (o.B[1] - o.A[1]) / F.len, ...o, U0, U1, run, rise, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] });
}
// a 1:12 ramp that leaves the landing sideways, with rails; by eye, like the low walls
function ramp(K, world, F, u, s, n, z) {
  let l = 3; for (let i = 0; i < 6; i++) l = Math.max(2, (z - K.ground(...F.at(u + s * l, n))) * 12); const p = (U, N, y) => { const q = F.at(U, N); return [q[0], y, -q[1]]; }, zb = K.ground(...F.at(u + s * l, n)) + .02, w = .8, c = [.50, .48, .43], d = [.36, .345, .31], q = (...a) => { K.tri(a, c); }, R = world.rails ||= [];
  s > 0 ? q(p(u, n + w, z), p(u + l, n + w, zb), p(u + l, n - w, zb), p(u, n - w, z)) : q(p(u - l, n + w, zb), p(u, n + w, z), p(u, n - w, z), p(u - l, n - w, zb));
  for (const e of [w, -w]) { K.tri([p(u, n + e, z), p(u + s * l, n + e, zb), p(u + s * l, n + e, zb - .6), p(u, n + e, z - 1.2)], d); const N = n + e * .94, a = F.at(u + s * .1, N), b = F.at(u + s * l, N); world.solid.line(a[0], -a[1], b[0], -b[1], .04).h = 1; for (const h of [.5, .92]) R.push([p(u, N, z + h), p(u + s * l, N, zb + h)]); for (let i = 0; i <= 4; i++) R.push([p(u + s * l * i / 4, N, z + (zb - z) * i / 4), p(u + s * l * i / 4, N, z + (zb - z) * i / 4 + .92)]); }
  (world.decks ||= []).push({ a: p(u, n, z), b: p(u + s * (l + .3), n, zb - .02), w: 2 * w, ramp: 1 });
}
// height of a ramp at a spot of the walk (x east, z south), or -Infinity: the walkers of the crowd stand on it too, not only the player
export function rampAt(world, x, z) {
  const D = world.decks || []; if (world.rampsOf !== D.length) { world.rampsOf = D.length; world.ramps = D.filter(d => d.ramp); }      // the ramps alone, found again only when decks are added
  let h = -Infinity; for (const d of world.ramps) { const vx = d.b[0] - d.a[0], vz = d.b[2] - d.a[2], l = vx * vx + vz * vz, t = ((x - d.a[0]) * vx + (z - d.a[2]) * vz) / l; if (t < 0 || t > 1) continue; if (Math.abs((x - d.a[0]) * vz - (z - d.a[2]) * vx) / Math.sqrt(l) > d.w / 2) continue; h = Math.max(h, d.a[1] + (d.b[1] - d.a[1]) * t); }
  return h;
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
export function treadAt(world, x, y) { const s = stairAt(world, x, y); const g = world.ground(x, -y); let h = Math.max(g, padAt(world, x, y)); if (s && s.n > 0 && s.n < s.p.run * s.p.k) h = Math.max(g, s.p.z - s.p.rise * (Math.floor(s.n / s.p.run) + (s.p.bare ? 0 : 1))); return h; }
export const openPad = (world, x, y) => (world.pads || []).some(p => (p.poly && inRing(p.poly, x, y)) || (p.open && inRing(p.open, x, y)));

export function entrances(K, world, by) {
  const E = o => entrance(K, world, o); if (by.plummer) plummerOutside(K, world, by.plummer, E);
  E({ A: [-81, 179.3], B: [-50, 179.3], n0: 0, n1: 7.9, u0: 7.2, u1: 23.8, z: 6.20, k: 3, rails: [7.6, 15.5, 23.4], side: false, ramp: 1 });                          // Gray Library, south
  E({ A: [-50, 224], B: [-82, 224], n0: 0, n1: 8.9, u0: 7.5, u1: 24.5, z: 6.44, k: 2, rails: [7.9, 24.1], side: false, ramp: 1 });                                    // Gray Library, north
  { // Setzer: landing with three steps of 10 cm; the terrace on its left with a ramp along the curve; the court between the building and the bookstore, with steps of its own beside the ramp
    const { A, C: B } = SETZER, z = SETZER.floor(K), u = x => x + 6.4, n = z => z + 3.3, o = { A, B, z, run: .41, walls: .52, side: false };
    E({ ...o, n0: n(-7.6), n1: n(0), U0: u(-11), U1: u(12.66), u0: u(-2.7), u1: u(2.7), k: 3, wide: -.37, tap: -.9, flare: .9, rails: [u(-2.6), u(0), u(2.6)], ramp: 1, rn: n(-1.4) });
    E({ ...o, n0: n(-13.6), n1: n(-3.8), U0: u(-14.4), U1: u(-6.4), u0: u(-11), u1: u(-6.4), k: 0, rise: .2, ramp: 0, rn: n(-7.2) });
    E({ ...o, n0: n(-20.5), n1: n(-4.35), U0: u(10.78), U1: u(17.06), u0: u(12.7), u1: u(16.9), k: 3, walls: 0, rails: [u(12.85), u(16.75)], court: 1 }); }
  E({ A: [-41, -214.4], B: [-12, -214.4], n0: 0, n1: 10.8, u0: 0, u1: 29, z: 5.72, k: 2, rails: [6, 14, 22], walls: 0 }); E({ A: [-41, -205], B: [-41, -225.2], n0: -1.4, n1: .3, u0: 0, u1: 20.2, z: 5.72, k: 2, rails: [12], walls: 0 });      // Science & Technology
  { const g = by['wayne-a-reaud-building'].g; E({ A: [87.3, -487], B: [105.5, -487], n0: -.4, n1: 9.6, u0: 5.6, u1: 12.6, z: g + .08, k: 2, walls: .5, side: false, color: '#c9bfae' }); }
  montagneStairs(K, world, by['montagne-center'], E);
}
