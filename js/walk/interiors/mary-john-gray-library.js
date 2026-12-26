// Inside the Mary and John Gray Library, levels 1 to 8.
// From the design drawings of May 16 2024 (tools/build_library.py and library_upper.py): walls, columns, glass, doors, elevators, the lobby stair, the open stair
// from level 2 to 3, stairs A and B, the book stacks, tables, desks, chairs and sofas, the names of the rooms, and the height of each level. From the renderings in the
// same document: red and grey sofas, limestone round the elevators, oak behind the stair, steel-grey columns, pale terrazzo, white cloths on the tables of level 8.
// These are design drawings; the finished building may differ in places.
// Illustrative: ceiling heights, lamps, carpets and colours on levels 2 to 7, the height and the books of the stacks, sills of the windows, the height of the raised floor in
// the computer lab, everything inside the café, signs, handrails, and how the stairs are closed underneath. Offices and staff rooms stay shut, and so do the two west stairs.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../kit.js';
import { Solids } from '../solid.js';
import { Plan } from '../plan.js';
import { place } from '../window.js';
import { light } from '../inside.js';

const ID = 'mary-john-gray-library', Y = [0, 4.877, 9.28, 13.208, 17.135, 21.063, 24.99, 28.92], UP = Y[7], L2 = Y[1], WHITE = '#eeece6', FRAME = '#3a3e41', OAK = '#a9794a', STONE = '#cfbfa6', STEEL = '#8d9296', RED = '#c3202b', GREY = '#8a9095', TERR = '#c9c6bd', DOOR = 2.35, LAB = .15;
// height of the ceiling in each kind of space. c open floor, l computer lab, a tall lobby, w vestibule in it, o u offices, s café, v south vestibule, i classroom, e event room, p pre-function, b elevator lobby, k service hall
const HIGHS = { c: 3.75, l: 3.75, a: 7.7, w: 7.7, g: 7.7, d: 7.7, o: 2.9, u: 2.9, s: 3.75, v: 3.75, i: 3.3, e: 3.55, p: 3.55, b: 3.2, k: 2.9, t: 4.877 };
// levels 2 to 7: c open floor, u rooms you can enter, o shut offices, A open to the level above, t stairs, V nothing under your feet
const UPPER = n => ({ c: n === 1 ? 2.82 : 2.9, u: 2.7, o: 2.7, A: Y[2] - Y[1] + 2.9, t: Y[n + 1] - Y[n] }), TOPS = { ...HIGHS, t: 3.75, T: 3.75 };
const of = y => { let n = 0; while (n < 7 && y >= Y[n + 1] - .6) n++; return n; };
const load = async () => (await fetch(`data/walk/${ID}.json`)).json();
const pose = (W, D) => { const e = D.levels[1].exits.find(e => e[0] === 'south1'); return place(0, 0, D.at[0], W.stand(D.at[0] + e[1], D.at[1] + e[2] + 1.4), D.at[1], 0); };
const list = D => D.levels[1].exits.map(([n, x, z, i, j]) => ({ n, x: x + i * .3, z: z + j * .3, face: Math.atan2(i, j) }));

// one storey: a grid of cells between the lines of the plan. '#' wall, '.' nothing, G glass, X a way out, D a doorway, g d the low glass box in the lobby
class Level {
  constructor(d, n) {
    const HIGH = this.HIGH = n === 0 ? HIGHS : n === 7 ? TOPS : UPPER(n); Object.assign(this, d); this.n = n; this.y = Y[n]; this.W = d.x.length - 1; this.H = d.z.length - 1; const table = v => { const a = v[0], n = Math.ceil((v[v.length - 1] - a) / .05), t = new Int16Array(n + 1); for (let i = 0, k = 0; i <= n; i++) { while (k < v.length - 2 && v[k + 1] <= a + i * .05) k++; t[i] = k; } return t; }; this.tx = table(d.x); this.tz = table(d.z);
    // glass and doorways take the ceiling of the lower room beside them
    this.h = new Float32Array(this.W * this.H); for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) this.h[j * this.W + i] = HIGH[d.rows[j][i]] || 0;
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { if (!'GXD'.includes(d.rows[j][i])) continue; let m = 99; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k < 12; k++) { const c = this.at(i + a * k, j + b * k); if ('GXD'.includes(c)) continue; if (HIGH[c]) m = Math.min(m, HIGH[c]); break; } this.h[j * this.W + i] = m < 99 ? m : 0; }
  }
  at(i, j) { return i < 0 || j < 0 || i >= this.W || j >= this.H ? '.' : this.rows[j][i]; }
  ix(x) { let k = (x - this.x[0]) / .05 | 0; if (x < this.x[0] || k >= this.tx.length) return -1; k = this.tx[k]; while (k < this.W - 1 && this.x[k + 1] <= x) k++; return x >= this.x[this.W] ? -1 : k; }
  iz(z) { let k = (z - this.z[0]) / .05 | 0; if (z < this.z[0] || k >= this.tz.length) return -1; k = this.tz[k]; while (k < this.H - 1 && this.z[k + 1] <= z) k++; return z >= this.z[this.H] ? -1 : k; }
  cell(x, z) { const i = this.ix(x), j = this.iz(z); return i < 0 || j < 0 ? '.' : this.rows[j][i]; }
  high(x, z) { const i = this.ix(x), j = this.iz(z); return i < 0 || j < 0 ? 0 : this.h[j * this.W + i]; }
  // does a circle touch something shut? glass counts unless it is let through
  shuts(x, z, r, glass) {
    let i0 = this.ix(x - r), i1 = this.ix(x + r), j0 = this.iz(z - r), j1 = this.iz(z + r); if (i0 < 0 || j0 < 0 || i1 < 0 || j1 < 0) return true;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = this.rows[j][i]; if (c !== '#' && c !== '.' && !(glass && (c === 'G' || c === 'g'))) continue; const a = Math.max(this.x[i] - x, 0, x - this.x[i + 1]), b = Math.max(this.z[j] - z, 0, z - this.z[j + 1]); if (a * a + b * b < r * r || (!a && !b)) return true; } return false;
  }
}

function* make(Room, D, low) {
  const R = new Room(low), lev = Y.map((_, n) => new Level(D.levels[n + 1], n)), A = lev[0], B = lev[7], lib = lev.slice(1, 7);
  // each level has its own parts. S: walls, ceilings, fixed parts, no shadow. O: frames in the outer glass, left out when seen from the street. k: furniture. X: the stairwells
  yield; const kits = Y.map(() => ({ S: new Kit(), O: new Kit(), k: new Kit(), X: new Kit() })), root = Y.map((y, n) => { const g = new THREE.Group(); g.position.y = y; g.main = new THREE.Group(); g.well = new THREE.Group(); g.add(g.main, g.well); return g; });
  let S, O, X, k, cur; const use = n => { cur = n; ({ S, O, X } = kits[n]); k = R.k = kits[n].k; }; use(0);
  R.title = ['Mary and John Gray Library', 'Mary and John Gray Library']; R.lit = { power: .42 }; R.acts = []; R.exits = []; R.exit = [1e4, 1e4, 0]; R.lv = 0;
  { const plate = R.sign; R.sign = (...a) => { const o = plate.apply(R, a); o.removeFromParent(); o.position.y -= Y[cur]; root[cur].main.add(o); return o; }; }
  R.box = [A.x[0], A.z[0], A.x[A.W], A.z[A.H]];

  // ── what stops you: the cells of the plan, and furniture as in every room ──
  const px = v => (v - 284.5) * .1224, pz = v => (v - 366.85) * .112;
  // the level whose plan counts at a spot: over an opening in the floor it is the one below; high in the last flight of stairs A and B it is level 8
  const at = (x, z, y) => { let n = y === undefined ? R.lv : of(y); if (n === 6 && y > 26.4 && 'tT'.includes(B.cell(x, z))) n = 7; while (n && lev[n].cell(x, z) === 'V') n--; return n; };
  // whose walls stop you: high on the open stair it is level 3, because level 2 has a wall right under the top step
  const walls = (x, z, y) => of(y) === 2 && x > sv.x0 && x < sv.x1 && z > sv.zm && z < sv.z1 + .3 ? 2 : at(x, z, y);
  let clear = false; const WALL = { r: 1, y0: -1, y1: 99 };      // what the camera behind you asks for: thick, at any height
  // things are kept by level; what spans two levels is kept on both
  class Walls extends Solids {
    constructor() { super(); this.on = Y.map(() => new Solids()); }
    put(x0, z0, x1, z1, o) { if (o.y0 === undefined) return this.on[cur].put(x0, z0, x1, z1, o); let q = null; for (let n = 0; n < 8; n++) if (o.y1 >= Y[n] - .6 && o.y0 < (Y[n + 1] ?? 99) - .6) q = this.on[n].put(x0, z0, x1, z1, { ...o }); this.n++; return q; }
    hit(x, z, pad, y) { const n = walls(x, z, y); return lev[n].shuts(x, z, Math.max(pad, .001), !clear) ? WALL : this.on[n].hit(x, z, pad, y); }
  } R.solid = new Walls();
  R.wallAt = (x, z) => { const c = lev[at(x, z)].cell(x, z); return c === '#' || c === '.'; };
  // Getting up leaves you between a chair and its table. What you already touch lets you out: your own chair in any direction, anything else as long as you do not go further into it
  let me = null; const gap = (o, x, z) => { let a = x - o.x, b = z - o.z; if (o.l) { const t = Math.max(0, Math.min(1, (a * o.dx + b * o.dz) / o.l)); a -= o.dx * t; b -= o.dz * t; } return Math.hypot(a, b) - o.r; };
  R.blocked = (x, z, y = me ? me.y : 0, pad = .26) => {
    if (!R.solid.hit(x, z, pad, y)) return false; if (!me || Math.abs(me.y - y) > .7 || Math.hypot(me.x - x, me.z - z) > .5) return true;
    const n = walls(x, z, y); if (lev[n].shuts(x, z, Math.max(pad, .001), !clear)) return true;
    for (const o of R.solid.on[n].cell.get(Math.floor(x / 4) * 8192 + Math.floor(z / 4)) || []) { if (o.off || (o.y0 !== undefined && (y < o.y0 || y > o.y1))) continue; const g = gap(o, x, z); if (g >= pad) continue; const h = gap(o, me.x, me.z); if (h >= pad || (!o.seat && g < h - 1e-4)) return true; }
    return false;
  };

  // ── stairs. The lobby stair: six steps up from the lobby, a landing, a long flight west along the oak wall to level 2 ──
  const st = { xa: px(490), xb: px(508.6), z0: pz(296), z1: pz(281.5), zn: pz(267), low: .95, end: px(441), wall: px(431.7) }, EDGE = px(437.5);
  // the open stair from level 2 to 3: a few steps west, a landing, a long flight south
  const sv = { x0: px(289.4), x1: px(302.6), xe: px(315.5), z0: pz(266), zm: pz(280), z1: pz(331.2), low: .88, h: Y[2] - Y[1] };
  // stairs B (north) and A (south) mirror one another: up along the outer lane to a landing half way, back along the inner lane. The last flight goes round through the tower
  const mir = z => -.0224 - z, MID = pz(247), half = n => (Y[n] + Y[n + 1]) / 2, run = n => [px(n ? 433 : 431), px(n ? 461 : 466)], wells = [{ name: 'B', f: z => z }, { name: 'A', f: mir }], TW = [px(474.3), px(498)], WZ = [pz(231), pz(262)];
  const ramps = [[px(193.7), px(205.6)], [px(397.2), px(409)]], rz = [pz(245.4), pz(261.2)], labz = pz(266.3), front = pz(262.4);
  const slope = (v, a, b, y0, y1) => y0 + (y1 - y0) * Math.max(0, Math.min(1, (v - a) / (b - a)));
  R.floor = (x, z, y = 0) => {
    let h = -1; const can = q => { if (q <= y + .7 && q > h) h = q; };
    const c = lev[at(x, z, y)].cell(x, z); if (c === 't' || c === 'T') {
      const w = z < 0 ? z : mir(z), up = w < MID; can(0);
      for (let n = 0; n < 7; n++) { const [a, b] = run(n), M = half(n); if (x < px(433) || x < a) can(Y[n]); if (up) can(x < a ? Y[n] : slope(x, a, b, Y[n], M)); else if (n < 6) can(x < px(433) ? Y[n + 1] : slope(x, px(433), b, Y[n + 1], M)); }
      if (!up && x > px(453)) can(slope(x, TW[0], TW[1], UP, half(6))); return h;
    }
    const t = st, v = sv; if (x > t.xa - .05 && x < t.xb + .05 && z > t.z1 && z < t.z0) can(slope(z, t.z0, t.z1, 0, t.low)); else if (z <= t.z1 && z > t.zn - .1 && x > t.wall - .1 && x < t.xb + .05) can(x > t.xa ? t.low : x < t.end ? L2 : slope(x, t.xa, t.end, t.low, L2));
    if (x > v.x0 - .1 && x < v.x1 && z > v.z0 && z < v.z1) can(L2 + (z < v.zm ? v.low : slope(z, v.zm, v.z1, v.low, v.h))); else if (x >= v.x1 && x < v.xe && z > v.z0 && z < v.zm) can(L2 + slope(x, v.xe, v.x1, 0, v.low));
    for (let n = 7; n > 0; n--) if (Y[n] <= y + .7 && lev[n].cell(x, z) !== 'V') { can(Y[n]); break; }
    if (h < 0) { h = 0; if (A.cell(x, z) === 'l') { const r = ramps.find(r => x > r[0] && x < r[1]); h = r && z > rz[0] ? slope(z, rz[1], rz[0], 0, LAB) : z > front ? 0 : LAB; } } return h;
  };
  R.lid = (x, z, y) => { const L = lev[at(x, z, y)], h = L.high(x, z); return h ? L.y + h : null; };

  // ── faces: only where an open cell meets a shut one, or two ceilings of different height meet, so that nothing overlaps and nothing gapes ──
  const col = new THREE.Color(), quad = (K, P, n, c, g = 0) => { const q = K.p.length / 3; col.set(c); for (const p of P) { K.p.push(...p); K.n.push(...n); K.c.push(col.r, col.g, col.b); K.g.push(g); } const [a, b, d] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], f = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0; K.i.push(...(f ? [q, q + 1, q + 2, q, q + 2, q + 3] : [q, q + 2, q + 1, q, q + 3, q + 2])); };
  const core = [px(388.5), px(442.6), pz(323.5), pz(411)];      // the block with the elevators
  const paint = (L, c, x, z, n, y0) => {      // colour of a wall: which room looks at it, where, which way it faces
    const q = core; if (c === 't' || c === 'T') return '#e3e1db'; if (x > q[0] && x < q[1] && z > q[2] && z < q[3]) return STONE; if (c === 'a' && n[1] > 0 && z < pz(268) && x < px(514)) return OAK; if (c === 'a' && n[0] > 0 && x < px(440) && y0 > 3) return '#f3f2ee';
    if (c === 'e' && n[0] > 0 && x < px(262)) return OAK; if (c === 's') return n[1] < 0 ? '#d9d2c4' : '#3f5a4e'; if (c === 'c' && n[0] > 0 && x < px(275) && x > px(268)) return OAK; return WHITE;
  };
  yield; for (const L of lev) for (const v of [0, 1]) {
    yield; use(L.n); const next = lev[L.n + 1], n = v ? L.H : L.W, m = v ? L.W : L.H, E = v ? L.z : L.x, F = v ? L.x : L.z, get = (i, j) => v ? L.at(j, i) : L.at(i, j), hi = (i, j) => i < 0 || i >= n ? 0 : v ? L.h[i * L.W + j] : L.h[j * L.W + i];
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {      // s: the way the face looks; its open cell lies on that side
      const me = s > 0 ? i : i - 1, it = s > 0 ? i - 1 : i; let run = null; const flush = j => { if (!run) return; const a = F[run.j], b = F[j], e = E[i], N = v ? [0, 0, s] : [s, 0, 0], P = (t, y) => v ? [t, y, e] : [e, y, t]; let { y0, y1, c } = run; const put = (p, q, c) => { if (q - p > .004) quad(run.w ? X : S, [P(a, L.y + p), P(b, L.y + p), P(b, L.y + q), P(a, L.y + q)], N, c); };
        if (c === '#f3f2ee' && y1 > 6.2) { put(y0, 5.95, c); put(5.95, y1, '#66757c'); } else put(y0, y1, c); if (y0 < .01 && c !== STONE && !run.w) { const o = .008 * s, Q = (t, y) => v ? [t, y, e + o] : [e + o, y, t]; quad(S, [Q(a, L.y), Q(b, L.y), Q(b, L.y + .1), Q(a, L.y + .1)], N, c === OAK ? '#5e4428' : '#6a6e71'); } run = null; };
      for (let j = 0; j < m; j++) {
        const c = get(me, j), h = hi(me, j), o = get(it, j), q = hi(it, j); let f = null; if (h && q < h - .01 && o !== 'V' && !('GXD'.includes(c) && o === '.')) { const mid = (F[j] + F[j + 1]) / 2, X_ = v ? mid : E[i] - s * .06, Z_ = v ? E[i] - s * .06 : mid; let w = h, b = q;
          if ((c === 'a' || c === 'A') && !'#.VG'.includes(next.cell(X_, Z_))) w = Math.min(h, next.y - L.y);      // the level above looks in here
          if (c === 'T' && !q) b = half(6) - UP; else if (c === 't' && !q && L.n) b = -.3;      // laps over the wall of the level below
          if (L.n === 6 && c === 't' && !v && s < 0 && E[i] > px(470) && (mid < 0 ? mid : mir(mid)) < MID) w = half(6) - Y[6];      // into the tower
          f = { y0: b, y1: w, w: 'tT'.includes(c), c: paint(L, c, v ? mid : E[i], v ? E[i] : mid, v ? [0, s] : [s, 0], q) }; }
        if (run && (!f || f.y0 !== run.y0 || f.y1 !== run.y1 || f.c !== run.c || f.w !== run.w)) flush(j); if (f && !run) run = { ...f, j };
      } flush(m);
    }
  }

  // ── floors and ceilings ──
  const tex = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }, rnd = (a, b) => a + Math.random() * (b - a);
  const terrazzo = tex(512, (g, n) => { g.fillStyle = TERR; g.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { g.fillStyle = ['#a7a49b', '#e6e4dd', '#8f8d86', '#d9d2c2', '#b9b3a4'][i % 5]; g.globalAlpha = rnd(.25, .75); g.fillRect(Math.random() * n, Math.random() * n, rnd(1, 3), rnd(1, 3)); } g.globalAlpha = 1; g.strokeStyle = 'rgba(120,116,106,.5)'; g.lineWidth = 1.5; g.strokeRect(0, 0, n, n); });
  const carpet = (base, a, b) => tex(512, (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const t = n / 8, flip = (x + y) % 2; for (let i = 0; i < 15; i++) { g.fillStyle = Math.random() < .5 ? a : b; g.globalAlpha = rnd(.12, .5); if (flip) g.fillRect(x * t + i * t / 15, y * t + rnd(0, 12), 3, t - rnd(0, 24)); else g.fillRect(x * t + rnd(0, 12), y * t + i * t / 15, t - rnd(0, 24), 3); } } g.globalAlpha = 1; });
  const tile = tex(256, (g, n) => { g.fillStyle = '#f5f4f0'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1300; i++) { g.fillStyle = 'rgba(120,116,108,.2)'; g.fillRect(Math.random() * n, Math.random() * n, 1.4, 1.4); } g.fillStyle = '#c6c6c2'; g.fillRect(0, 0, 3, n); g.fillRect(0, 0, n, 3); }), plain = tex(8, (g, n) => { g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, n, n); });
  const mat = (map, x = {}) => new THREE.MeshStandardMaterial({ map, roughness: .9, ...x }), glow = (map, i) => mat(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: i }), FL = { t: [mat(terrazzo, { roughness: .34 }), 1.8], c: [mat(carpet('#7d7a68', '#a5a18a', '#55523f')), 3], d: [mat(carpet('#6d6f72', '#8f9194', '#4b4d50')), 3], m: [mat(null, { color: '#55585a' }), 1], s: [mat(null, { color: '#8c8378', roughness: .55 }), 1], f: [mat(carpet('#77797a', '#95989a', '#5c5e60')), 3], g: [mat(null, { color: '#a3a19b', roughness: .8 }), 1] }, CL = { t: [glow(tile, .28), 1.2], p: [glow(plain, .28), 2] };
  const kind = { c: 't', a: 't', d: 't', g: 't', l: 'c', i: 'c', o: 'd', u: 'd', s: 's', v: 'm', w: 'm', e: 'c', p: 't', b: 't', k: 'd', G: 't', X: 'm', D: 't', t: 'g' }, kind2 = { ...kind, c: 'f', A: 'f', G: 'f', D: 'f', t: '', T: '' }, over = { a: 'p', w: 'p', g: 'p', d: 'p', e: 'p', p: 'p', s: 'p', t: 'p', T: 'p' };
  const sheets = Y.map(() => new Map()), sheet = ([m, per], x0, z0, x1, z1, y, down) => { const T = sheets[cur], e = T.get(m) || T.set(m, { P: [], N: [], U: [], I: [] }).get(m), q = e.P.length / 3; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { e.P.push(x, y, z); e.N.push(0, down ? -1 : 1, 0); e.U.push(x / per, z / per); } e.I.push(...(down ? [q, q + 1, q + 2, q, q + 2, q + 3] : [q, q + 2, q + 1, q, q + 3, q + 2])); };
  // cells of one sort go together: strips along x, then strips of equal width on top of one another
  const tiles = (L, key, put) => { let open = new Map(); for (let j = 0; j <= L.H; j++) { const now = new Map(); if (j < L.H) for (let i = 0; i < L.W;) { const c = key(i, j); let e = i + 1; while (e < L.W && key(e, j) === c) e++; if (c) now.set(i + ',' + e + ',' + c, j); i = e; } const next = new Map(); for (const [q, j0] of open) if (now.has(q)) next.set(q, j0); else { const [a, b, c] = q.split(','); put(L.x[a], L.z[j0], L.x[b], L.z[j], c); } for (const q of now.keys()) if (!next.has(q)) next.set(q, j); open = next; } };
  yield; for (const L of lev) {
    yield; use(L.n); const kind_ = L.n && L.n < 7 ? kind2 : L.n ? { ...kind, t: '', T: '' } : kind, ci = (i, j) => { const c = L.rows[j][i]; return L.h[j * L.W + i] ? c : ''; };
    tiles(L, (i, j) => { const c = ci(i, j); return c === 'l' ? L.z[j + 1] < front + .3 && !ramps.some(r => (L.x[i] + L.x[i + 1]) / 2 > r[0] && (L.x[i] + L.x[i + 1]) / 2 < r[1]) ? 'L' : 'r' : c && kind_[c]; }, (a, b, c, d, q) => { if (q === 'L') { const e = Math.min(d, front); sheet(FL.c, a, b, c, e, LAB); if (d > e) sheet(FL.t, a, e, c, d, 0); } else if (q === 'r') { if (b < rz[0]) sheet(FL.c, a, b, c, Math.min(d, rz[0]), LAB); if (d > rz[0]) sheet(FL.t, a, Math.max(b, rz[1]), c, Math.max(d, rz[1]), 0); } else sheet(FL[q], a, b, c, d, L.y); });
    tiles(L, (i, j) => { const c = ci(i, j), h = L.h[j * L.W + i]; return c && !(L.n < 7 && c === 't') && (over[c] || 't') + h.toFixed(2); }, (a, b, c, d, q) => sheet(CL[q[0]], a, b, c, d, L.y + +q.slice(1), 1));
  }
  use(0);
  // the raised floor of the computer lab: two ramps, and a glass rail along its front
  const seeRail = Y.map(() => []), bar = (a, b, r, c, K = k) => K.tube(a, b, r, c, 6), rail = (a, b, y0, y1, h = 1) => { seeRail[cur].push([a[0], y0 + .06, a[1], b[0], y1 + .06, b[1], h - .1]); bar([a[0], y0 + h, a[1]], [b[0], y1 + h, b[1]], .03, STEEL); bar([a[0], y0 + .05, a[1]], [b[0], y1 + .05, b[1]], .025, STEEL); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5)); for (let i = 0; i <= n; i++) { const t = i / n; k.box(a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t + h / 2, a[1] + (b[1] - a[1]) * t, .035, h, .035, STEEL); } };
  { for (const [a, b] of ramps) { quad(S, [[a, 0, rz[1]], [b, 0, rz[1]], [b, LAB, rz[0]], [a, LAB, rz[0]]], [0, 1, 0], '#8f8c7e'); const e = a < 0 && b < px(300) ? b : a; quad(S, [[e, 0, front], [e, 0, rz[0]], [e, LAB, rz[0]], [e, LAB, front]], [e === b ? -1 : 1, 0, 0], '#77746a'); rail([e, rz[0]], [e, front], LAB, LAB); R.solid.line(e, rz[0], e, front, .05, -1, 1.4); }
    const a = ramps[0][1], b = ramps[1][0]; quad(S, [[a, 0, front], [b, 0, front], [b, LAB, front], [a, LAB, front]], [0, 0, 1], '#77746a'); const stops = [a, px(221.6), px(226.4), px(284.2), px(289.4), px(347), px(352.2), b]; for (let i = 0; i < 8; i += 2) rail([stops[i], front - .05], [stops[i + 1], front - .05], LAB, LAB); R.solid.line(a, front, b, front, .06, -1, 1.4); }

  // ── the stair ──
  { const t = st, step = (x, y, z, w, d) => k.box(x, y - .06, z, w, .12, d, '#d8d5cd').box(x + (w < d ? w / 2 - .02 : 0), y + .002, z + (w < d ? 0 : d / 2 - .02), w < d ? .04 : w, .006, w < d ? d : .04, '#6c6f71');
    const w = t.xb - t.xa, d = t.z1 - t.zn, n1 = 6, n2 = 24, mz = (t.z1 + t.zn) / 2; for (let i = 0; i < n1; i++) { const e = (t.z0 - t.z1) / n1; step((t.xa + t.xb) / 2, t.low * (i + 1) / n1, t.z0 - e * (i + .5), w - .06, e + .02); } k.box((t.xa + t.xb) / 2, t.low / 2 - .06, mz, w, t.low - .02, d, '#e6e4dd'); for (let i = 0; i < n1; i++) { const e = (t.z0 - t.z1) / n1, y = t.low * (i + 1) / n1; k.box((t.xa + t.xb) / 2, y / 2 - .06, t.z0 - e * (i + .5), w - .08, y - .01, e, '#e6e4dd'); }
    sheet(FL.t, t.xa, t.zn, t.xb, t.z1, t.low); for (let i = 0; i < n2; i++) { const e = (t.xa - t.end) / n2; step(t.xa - e * (i + .5), t.low + (L2 - t.low) * (i + 1) / n2, mz, e + .02, d - .04); } k.box((t.wall + t.end) / 2, L2 - .12, mz, t.end - t.wall, .24, d, '#d8d5cd');
    // closed underneath: a white side wall that follows the flight
    const lowY = x => x > t.xa ? 0 : Math.min(L2, t.low + (L2 - t.low) * (t.xa - x) / (t.xa - t.end)); quad(S, [[t.xa, 0, t.z1], [t.end, 0, t.z1], [t.end, L2, t.z1], [t.xa, t.low, t.z1]], [0, 0, 1], '#f1efe9'); quad(S, [[t.end, 0, t.z1], [t.wall - .06, 0, t.z1], [t.wall - .06, L2, t.z1], [t.end, L2, t.z1]], [0, 0, 1], '#f1efe9'); quad(S, [[t.wall - .06, 0, t.zn], [t.wall - .06, 0, t.z1], [t.wall - .06, 3.75, t.z1], [t.wall - .06, 3.75, t.zn]], [-1, 0, 0], WHITE);
    R.solid.line(t.wall, t.zn, t.wall, t.z1, .1, -1, 3.6); R.solid.line(t.wall, t.z1, EDGE, t.z1, .07, -1, 3.6); R.solid.line(EDGE, t.z1, t.xa, t.z1, .07, -1, 6.4); R.solid.line(t.xa, t.z1, t.xa, t.z0, .07, -1, 2.4); R.solid.line(t.xb, t.zn, t.xb, t.z0, .07, -1, 2.4); for (const [a, b, y0, y1] of [[[t.end, t.z1], [t.xa, t.z1], L2, t.low], [[EDGE, t.z1], [t.end, t.z1], L2, L2], [[t.xa, t.z1], [t.xa, t.z0], t.low, 0], [[t.xb, t.z1], [t.xb, t.z0], t.low, 0], [[t.xb, t.zn], [t.xb, t.z1], t.low, t.low]]) rail(a, b, y0, y1); bar([t.xa, t.low + .92, t.zn + .06], [t.end, L2 + .92, t.zn + .06], .022, STEEL);
  }

  // ── the open stair from level 2 to level 3 ──
  const tread = (K, x, y, z, w, d, h = .16, edge) => { K.box(x, y - h / 2, z, w, h, d, '#d3d0c8'); if (edge) K.box(x + (edge[0] || 0) * (w / 2 - .02), y + .003, z + (edge[1] || 0) * (d / 2 - .02), edge[0] ? .04 : w - .04, .006, edge[0] ? d - .04 : .04, '#6c6f71'); };
  { use(1); const t = sv, y = L2, m = (t.z0 + t.zm) / 2, w = t.x1 - t.x0, cx = (t.x0 + t.x1) / 2, top = y + t.h; for (let i = 0; i < 5; i++) { const e = (t.xe - t.x1) / 5, h = t.low * (i + 1) / 5; tread(k, t.xe - e * (i + .5), y + h, m, e, t.zm - t.z0 - .06, h, [1, 0]); } k.box(cx, y + t.low / 2, m, w, t.low, t.zm - t.z0 - .02, '#d8d5cd');
    for (let i = 0; i < 20; i++) { const e = (t.z1 - t.zm) / 20; tread(k, cx, y + t.low + (t.h - t.low) * (i + 1) / 20, t.zm + e * (i + .5), w - .04, e + .02, .2, [0, -1]); }
    quad(S, [[t.x1, y, t.zm], [t.x1, y, t.z1], [t.x1, top, t.z1], [t.x1, y + t.low, t.zm]], [1, 0, 0], '#f1efe9'); quad(S, [[t.x1, y, t.zm], [t.x1, y, t.zm + .01], [t.x1, y + t.low, t.zm + .01], [t.x1, y + t.low, t.zm]], [1, 0, 0], '#f1efe9');
    for (const [a, b, h0, h1] of [[[t.xe, t.zm], [t.x1, t.zm], 0, t.low], [[t.xe, t.z0], [t.x1, t.z0], 0, t.low], [[t.x1, t.z0], [t.x0 + .1, t.z0], t.low, t.low], [[t.x1, t.zm], [t.x1, t.z1], t.low, t.h]]) { rail(a, b, y + h0, y + h1); R.solid.line(...a, ...b, .06, y - .5, h1 === t.h ? top + 1.2 : y + 2.2); }
    // guard rails: at the edge of level 2 over the lobby, and round the opening in the floor of level 3
    const guard = (a, b) => { rail(a, b, Y[cur], Y[cur], 1.07); R.solid.line(...a, ...b, .06, Y[cur] - .5, Y[cur] + 1.3); }; for (const [a, b] of [[262.6, 267], [281.5, 324], [350.3, 384], [410, 464]]) guard([EDGE - .04, pz(a)], [EDGE - .04, pz(b)]);
    use(2); const x2 = px(348.4) + .04; guard([t.x0, t.z0 - .04], [x2, t.z0 - .04]); guard([x2, t.z0 - .04], [x2, t.z1 + .04]); guard([x2, t.z1 + .04], [t.x1 + .05, t.z1 + .04]); }

  // ── stairs A and B, all the way up ──
  yield; for (const w of wells) {
    const box = (x0, x1, a, b, y, h, c, g) => X.box((x0 + x1) / 2, y - h / 2, w.f((a + b) / 2), x1 - x0, h, b - a, c, g), SL = '#c6c3bb', o0 = pz(230.7), o1 = pz(246.2), i0 = pz(247.8), i1 = pz(262.5), oz = w.f((o0 + o1) / 2), iz = w.f((i0 + i1) / 2), pole = (x0, y0, x1, y1, z) => X.tube([x0, y0 + .92, w.f(z)], [x1, y1 + .92, w.f(z)], .022, STEEL);
    for (let n = 0; n < 7; n++) {
      use(n); const [a, b] = run(n), a1 = px(433), M = half(n), N = n ? 11 : 14, h = M - Y[n], under = (x0, y0, x1, y1, p, q) => quad(X, [[x0, y0 - .2, w.f(p)], [x1, y1 - .2, w.f(p)], [x1, y1 - .2, w.f(q)], [x0, y0 - .2, w.f(q)]], [0, -1, 0], '#e6e4de');
      for (let i = 0; i < N; i++) { const e = (b - a) / N, f = (b - a1) / N, q = (i + 1) / N; tread(X, a + e * (i + .5), Y[n] + h * q, oz, e + .02, o1 - o0, .17, [-1, 0]); if (n < 6) tread(X, b - f * (i + .5), M + h * q, iz, f + .02, i1 - i0, .17, [1, 0]); }
      under(a, Y[n], b, M, o0, o1); pole(a, Y[n], b, M, pz(245)); if (n < 6) { under(a1, Y[n + 1], b, M, i0, i1); pole(b, M, a1, Y[n + 1], pz(249)); }
      box(b, n < 6 ? TW[0] + .02 : px(477), pz(230.4), pz(262.6), M, .22, SL); if (n) box(px(411), a1, pz(230.4), pz(262.6), Y[n], .22, SL);
      box(px(417), px(427), pz(245), pz(248), n < 6 ? Y[n + 1] - .22 : UP - .26, .05, '#fffdf6', 1.3); X.box(TW[0] - .05, M + (n < 6 ? 2 : 1.5), iz, .07, .12, 1.2, '#fffdf6', 1.3);
    }
    // level 1: the space under the lower flight is closed off
    use(0); X.box(px(458), 1.5, iz, .12, 3, i1 - i0, '#e3e1db'); R.solid.line(px(458), w.f(i0), px(458), w.f(i1), .08, -1, 1.9);
    // from level 7 to 8: through the tower, ten steps back west, and the landing at the door of level 8
    use(6); box(px(411), px(437), pz(230.4), pz(247), UP - .04, .2, '#eceae4'); box(px(411), px(454), pz(246.9), pz(262.6), UP - .04, .2, '#eceae4');
    use(7); const M = half(6), zr = pz(247.2); box(px(476.8), px(517), pz(217), pz(261), M, .22, SL); box(px(466), px(476.8), pz(217), pz(230.5), M, .22, SL); box(px(453.4), TW[0], zr, pz(262.6), UP, .2, SL); for (let i = 0; i < 10; i++) { const e = (TW[1] - TW[0]) / 10, q = (UP - M) * (i + 1) / 10; tread(X, TW[1] - e * (i + .5), M + q, w.f(pz(253.4)), e + .01, pz(259.4) - zr, q, [1, 0]); }
    box(22.1, 22.18, -15.62, -15.25, UP, UP - M + .22, '#e3e1db');      // the corner where the shaft of level 7 meets the wider tower
    X.box((px(453.4) + TW[0]) / 2, (M + UP) / 2, w.f(zr), TW[0] - px(453.4), UP - M, .1, '#e3e1db'); const z = w.f(zr); rail([px(453.8), z], [TW[0], z], UP, UP); rail([TW[0], z], [TW[1], z], UP, M); R.solid.line(px(453), z, TW[1], z, .06, M - .3, UP + 1.3);
  }
  yield; use(0);

  // ── glass: panes on the middle line of the wall, with frames ──
  const inside = Y.map(() => []), outside = [], pane = (r, L, base, top, K, L_, solid) => {      // r: x0, z0, x1, z1
    const long = r[2] - r[0] > r[3] - r[1], c = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], l = long ? r[2] - r[0] : r[3] - r[1], a = long ? [r[0], c[1]] : [c[0], r[1]], b = long ? [r[2], c[1]] : [c[0], r[3]], N = Math.max(1, Math.round(l / 1.45)), y0 = L.y + base, y1 = L.y + top, put = (t, y, W, H, d = .09) => K.box(a[0] + (long ? t : 0), y, a[1] + (long ? 0 : t), long ? W : d, H, long ? d : W, FRAME); for (let i = 0; i <= N; i++) put(Math.max(.03, Math.min(l - .03, l * i / N)), (y0 + y1) / 2, i % N ? .05 : .07, y1 - y0); put(l / 2, y0 + .04, l, .08); put(l / 2, y1 - .04, l, .08); for (const y of base ? [] : [2.42, 4.9]) if (y < top - .5) put(l / 2, L.y + y, l, .06);
    const o = { a, b, y0, y1, x: c[0], z: c[1], l, long }; L_.push(o); return o; };
  for (const L of lev) {
    yield; use(L.n); for (const r of L.glass) { const long = r[2] - r[0] > r[3] - r[1], x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2, d = .35, p = long ? [L.cell(x, r[1] - d), L.cell(x, r[3] + d)] : [L.cell(r[0] - d, z), L.cell(r[2] + d, z)], out = p.findIndex(c => c === '.'), h = r[4] ? 2.9 : L.high(x, z) || 2.9, g = pane(r, L, 0, h, out < 0 ? S : O, out < 0 ? inside[L.n] : outside); if (out >= 0) { g.n = long ? [0, out ? 1 : -1] : [out ? 1 : -1, 0]; g.L = L; } }
    for (const r of L.open) { const long = r[2] - r[0] > r[3] - r[1], x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2, top = r[4] ? 2.9 : L.high(x, z), w = long ? r[2] - r[0] : r[3] - r[1]; if (L === A && !/t/.test(L.cell(x, z - .5) + L.cell(x, z + .5))) pane(r, L, DOOR, top, S, inside[0]); else S.box(x, L.y + (DOOR + top) / 2, z, long ? w : .22, top - DOOR, long ? .22 : w, WHITE); for (const s of [-1, 1]) { const t = s * (w / 2 - .04); S.box(x + (long ? t : 0), L.y + DOOR / 2, z + (long ? 0 : t), long ? .08 : .24, DOOR, long ? .24 : .08, L === A ? FRAME : OAK); } S.box(x, L.y + DOOR, z, long ? w : .24, .08, long ? .24 : w, L === A ? FRAME : OAK);
      if (L === B && x < px(440)) for (const s of [-1, 1]) { const t = z + s * (w / 2 - .02), X = r[2] + .5; k.box(X, L.y + 1.12, t, .96, 2.2, .05, OAK).box(X + .36, L.y + 1.05, t - s * .05, .04, .5, .05, '#d5d8db'); R.solid.line(r[2] + .05, t, r[2] + .98, t, .04, L.y - 1, L.y + 2); } }
  }
  use(0);
  // the lid of the vestibule in the lobby
  { const a = px(511.7), b = px(535), z0 = pz(339.2), z1 = pz(395.2); S.box((a + b) / 2, 2.95, (z0 + z1) / 2, b - a, .1, z1 - z0, '#e9e7e1'); }
  // over a way out
  for (const [n, x, z, i, j] of A.exits) { const glassy = !/west/.test(n), top = A.high(x, z) || 3.75, w = 1.84, q = i ? [x - .1, z - w / 2, x + .1, z + w / 2] : [x - w / 2, z - .1, x + w / 2, z + .1]; if (glassy) { const g = pane(q, A, 2.42, top, O, outside); g.n = [-i, -j]; g.L = A; g.way = 1; } else S.box(x, (2.42 + top) / 2, z, i ? .2 : w + .3, top - 2.42, i ? w + .3 : .2, WHITE); }
  const see = (c, a) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide }), panes = (L, m) => { const P = [], I = []; for (const g of L) { const q = P.length / 3; P.push(g.a[0], g.y0, g.a[1], g.b[0], g.y0, g.b[1], g.b[0], g.y1, g.b[1], g.a[0], g.y1, g.a[1]); I.push(q, q + 1, q + 2, q, q + 2, q + 3); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setIndex(I); const o = new THREE.Mesh(e, m); o.position.y = -Y[cur]; root[cur].main.add(o); return o; };
  R.hide = []; for (const L of lev) { use(L.n); const q = outside.filter(g => g.L === L); if (inside[L.n].length) panes(inside[L.n], see('#b9d3da', .11)); if (q.length) R.hide.push(panes(q, see('#a9c6d4', .07)));
    if (!seeRail[cur].length) continue; const P = [], I = []; for (const [x0, y0, z0, x1, y1, z1, h] of seeRail[cur]) { const q = P.length / 3; P.push(x0, y0, z0, x1, y1, z1, x1, y1 + h, z1, x0, y0 + h, z0); I.push(q, q + 1, q + 2, q, q + 2, q + 3); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setIndex(I); const o = new THREE.Mesh(e, see('#cfe2e8', .2)); o.position.y = -Y[cur]; root[cur].main.add(o); }
  use(0);
  // seen from the street, the glass on the far side is a bright band of sky and trees. These faces look inwards and show only in that picture
  const far = (() => { const P = [], U = [], I = [], H = 7.8; for (const g of outside) { const q = P.length / 3, r = (g.b[1] - g.a[1]) * g.n[0] - (g.b[0] - g.a[0]) * g.n[1] < 0, up = g.L.y ? .45 : 0; for (const [e, y] of r ? [[g.b, g.y0], [g.a, g.y0], [g.a, g.y1], [g.b, g.y1]] : [[g.a, g.y0], [g.b, g.y0], [g.b, g.y1], [g.a, g.y1]]) { P.push(e[0], y, e[1]); U.push(.5, up + (y - g.L.y) / H); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), q = x.createLinearGradient(0, 256, 0, 0); for (const [t, v] of [[0, '#b9b7ab'], [.17, '#a5a894'], [.22, '#5f6f4c'], [.33, '#7f8f72'], [.42, '#c3d3df'], [1, '#a9c4dc']]) q.addColorStop(t, v); x.fillStyle = q; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); e.setIndex(I); const o = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: t })); o.visible = false; R.scene.add(o); return o; })(); R.hide.push({ set visible(v) { far.visible = !v; } });

  // the stair towers stand out beside the east glass, and their walls above face inwards only. From the windows of levels 3 to 8 you see this brick side of them, and the roof of the lobby below (heights as in looks.js)
  const shell = (() => {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 128; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#a07a68'; q.fillRect(0, 0, 128, 128); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = ((i + 4) % 4 * 37 + j * 23) % 11, o = j % 2 * 16; q.fillStyle = `hsl(15, ${42 + v % 4}%, ${40 + v * .55}%)`; for (const w of i < 0 ? [] : [0, -128]) q.fillRect(i * 32 + o + w + 1, j * 16 + 1, 30, 14); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const brick = new THREE.MeshBasicMaterial({ map: t }), metal = new THREE.MeshBasicMaterial({ color: '#a5aaac' }); g.mats = [[brick, new THREE.Color('#ffffff')], [metal, new THREE.Color('#a5aaac')]];
    const x0 = 23.4, x1 = 28.2, y0 = 9.05, y1 = 35.1; for (const s of [-1, 1]) { const e = new THREE.PlaneGeometry(x1 - x0, y1 - y0), u = e.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (x1 - x0) / .9, u.getY(i) * (y1 - y0) / .64); const m = new THREE.Mesh(e, brick); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, s * 11.12); m.rotation.y = s < 0 ? 0 : Math.PI; g.add(m); }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(34.6 - x0, 26).rotateX(-Math.PI / 2), metal); roof.position.set((x0 + 34.6) / 2, 9.1, 0); g.add(roof); g.visible = false; R.scene.add(g); return g;
  })();
  let all = [];
  // the small map: a sheet for each level that is built, drawn from its elevators when you first look at it
  class Sheets extends Plan { level(y) { return of(y); } }
  // lamps shine through glass while the light is worked out, right after R.locate; the people come next, and by then the glass is shut again
  R.cast = (...a) => { clear = false; R.glass = all; for (let n = 1; n < 8; n++) R.scene.add(root[n]); show(R.lv); return Room.prototype.cast.apply(R, a); };
  R.locate = W => {
    const m = R.m = pose(W, D), v = new THREE.Vector3(), apron = new THREE.MeshStandardMaterial({ color: '#b4b0a4', roughness: 1 }), past = (x, z, n) => { for (let s = .3; s < 12; s += .2) { v.set(x + n[0] * s, 0, z + n[1] * s).applyMatrix4(m); if (!W.at(v.x, v.z, .2)) return s + .45; } return 1; };
    clear = true; all = []; for (const g of outside) { if (g.way) continue; const N = Math.max(1, Math.round(g.l / 9)); for (let i = 0; i < N; i++) { const t = (i + .5) / N, x = g.a[0] + (g.b[0] - g.a[0]) * t, z = g.a[1] + (g.b[1] - g.a[1]) * t; all.push({ n: g.L.n, x, z, y: (g.y0 + g.y1) / 2, w: g.l / N, h: (g.y1 - g.y0) / 2 + .1, nx: g.n[0], nz: g.n[1], m, cut: past(x, z, g.n) }); } }
    R.glass = all.filter(g => !g.n); for (const g of R.glass) R.add(new THREE.Mesh(new THREE.PlaneGeometry(g.w, g.cut + .1).rotateX(-Math.PI / 2), apron), g.x + g.nx * g.cut / 2, -.03, g.z + g.nz * g.cut / 2, Math.atan2(g.nx, g.nz)).userData.join = 'aprons';
    const ring = W.b.find(b => b.id === ID).ring; let map = null;
    Object.defineProperty(R, 'sheet', { configurable: true, get() { if (map) return map; const lv = R.lv, was = clear; clear = true; const one = o => Object.create(R, Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, writable: true }]))); map = new Sheets(one({ lit: {}, lv: 0, floor: (x, z) => R.floor(x, z, 0), wallAt: (x, z) => '#.'.includes(A.cell(x, z)) }), ring);
      for (let n = 1; n < 8; n++) { let c = null; Object.defineProperty(map.sheet, n, { configurable: true, enumerable: true, get() { if (c) return c; const was = clear; clear = true; c = new Sheets(one({ lit: {}, lv: n, wallAt: (x, z) => '#.V'.includes(lev[n].cell(x, z)), floor: () => 0, solid: { hit: (x, z, p, y) => R.solid.hit(x, z, p, y + Y[n]) }, exits: [{ start: [px(413), pz(367)] }] }), ring).sheet[0]; clear = was; return c; } }); }
      map.R = R; R.lv = lv; clear = was; return map; }, set() {} });
  };

  // ── the ways out ──
  for (const [n, x, z, i, j] of A.exits) R.exits.push({ n, x: x + i * .8, z: z + j * .8, start: [x + i * 1.6, z + j * 1.6], face: Math.atan2(i, j) }); R.start = R.exits[0].start;
  for (const [n, x, z, i, j] of A.exits) { const ry = Math.atan2(i, j), put = (y, d, w, h, t, c, g) => S.box(x + i * d, y, z + j * d, w, h, t, c, g, ry); put(2.62, .16, .5, .2, .05, '#1c5c33'); put(2.62, .19, .36, .09, .01, '#7dffa0', 1); }

  // ── shut doors, elevators and their plates ──
  const name = (x, y, z, ry, text, w = 2.2, h = .34, bg = FRAME, fg = '#fff', lit = .35) => { const o = R.sign(x, y, z, ry, w, h, (g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.font = `700 ${H * .62}px "Big Shoulders Display",sans-serif`; g.fillText(text, W / 2, H * .54, W * .92); }, lit); o.material.side = THREE.FrontSide; if (!bg) Object.assign(o.material, { transparent: true, alphaTest: .3 }); };
  const face = (L, x, z, i, j) => { for (let s = -1.1; s < 1.1; s += .02) { const a = L.cell(x + i * s, z + j * s), b = L.cell(x + i * (s + .04), z + j * (s + .04)); if (a === '#' && b !== '#' && b !== '.') return [x + i * (s + .03), z + j * (s + .03)]; } return null; };      // the face of the wall on that side
  yield; for (const L of lev) {
    yield; use(L.n); for (const [x, z, i, j, n, text] of L.shut) { const p = face(L, x, z, i, j); if (!p) { (R.lost ||= []).push([x, z, text]); continue; } const ry = Math.atan2(i, j), c = Math.cos(ry), s = Math.sin(ry), at = (u, d) => [p[0] + c * u + s * d, p[1] - s * u + c * d], put = (u, h, d, w, H, t, q, g) => { const o = at(u, d); S.box(o[0], L.y + h, o[1], w, H, t, q, g, ry); }, w = n === 2 ? 1.74 : .94, office = /Office|Workroom|Studio/.test(text), leaf = /Mech|Stair/.test(text) || !text && !(L.n % 7) ? '#8a8f92' : OAK; put(0, 1.12, .01, w + .14, 2.24, .05, FRAME); for (const e of n === 2 ? [-1, 1] : [0]) { const u = e * w / 4, W = n === 2 ? w / 2 - .02 : w; put(u, 1.07, .03, W, 2.12, .05, leaf); if (/Stair/.test(text)) put(u + W * .28, 1.5, .058, .14, .8, .01, '#cfe0e6', .1); if (office) put(u + W * .1, 1.2, .058, W * .5, 1.5, .01, '#9fb3bb', .05); put(n === 2 ? u - e * W * .38 : -W * .4, 1.02, .08, .05, .14, .05, '#c9ccd0'); }
      if (text && !office) { const o = at(w / 2 + .42, .03); if (L.cell(...at(w / 2 + .42, .12)) !== '#') name(o[0], L.y + 1.55, o[1], ry, text, Math.max(.5, text.length * .075), .2, '#4a4e51'); } }
    for (const [x, z, i, j] of L.lifts) { const p = face(L, x, z, i, j); if (!p) { (R.lost ||= []).push([x, z, 'lift']); continue; } const ry = Math.atan2(i, j), c = Math.cos(ry), s = Math.sin(ry), put = (u, h, d, w, H, t, q, g) => S.box(p[0] + c * u + s * d, L.y + h, p[1] - s * u + c * d, w, H, t, q, g, ry); put(0, 1.12, .01, 1.3, 2.24, .06, '#6d7276'); for (const u of [-.29, .29]) put(u, 1.06, .035, .56, 2.1, .05, '#c3c7ca'); put(.86, 1.15, .01, .12, .3, .03, '#dfe2e4'); put(.86, 1.15, .03, .05, .05, .01, '#ffb84a', 1); put(0, 2.42, .02, .34, .14, .03, '#1c1e20'); put(0, 2.42, .04, .1, .08, .01, '#ffb84a', 1); }
  }
  // The elevators stop at every level. In front of one, a row of buttons (or the keys 1 to 8) picks the level; E goes to the one that is lit
  let want = null, deck = null, by = null, seen = 0; const gone = () => { if (performance.now() - seen > 500) { deck.hidden = true; by = null; } else setTimeout(gone, 300); };      // gone: you left the building some other way
  for (const L of lev) L.lifts.slice(0, 4).forEach(([x, z, i, j], n) => R.acts.push({ x, z: z + j, y: L.y, r: 1.05, n: L.n, face: Math.atan2(i, j), get t() { return want !== null && want !== L.n ? want : L.n === 7 ? 0 : L.n + 1; }, get to() { const t = lev[this.t], q = t.lifts[n]; want = null; return [q[0], t.y, q[1] + j * 1.2]; }, get say() { return `Elevator to level ${this.t + 1}`; } }));
  const choose = n => { if (!by || n === by.n) return; want = n; const from = by.n, say = `Elevator to level ${n + 1}`, until = performance.now() + 8000; let was = null;
    const go = () => { const e = document.getElementById('act'); if (want !== n || !by || by.n !== from || performance.now() > until) return; if (was && !e.hidden && e.textContent.includes(say)) e.click(); else { was = by; requestAnimationFrame(() => requestAnimationFrame(go)); } }; go(); };      // leaves once the button below shows the level you picked
  const panel = (P, street) => {
    by = street ? null : R.acts.find(q => Math.abs(P.y - q.y) < 1 && Math.hypot(P.x - q.x, P.z - q.z) < q.r) || null; if (!by) { want = null; if (deck) deck.hidden = true; return; }
    if (!deck) { deck = document.createElement('div'); deck.id = 'lift-deck'; deck.setAttribute('role', 'group'); deck.setAttribute('aria-label', 'Elevator: choose a level'); const c = document.createElement('style'); c.textContent = '#lift-deck{position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:6px;padding:8px;border-radius:12px;background:rgba(27,23,22,.82);z-index:6}#lift-deck[hidden]{display:none}#lift-deck button{width:40px;height:44px;border:0;border-radius:8px;background:#f4f1ea;color:#1B1716;font:700 20px/1 "Big Shoulders Display",sans-serif;cursor:pointer}#lift-deck button.on{background:#c3202b;color:#fff}#lift-deck button:disabled{background:#6d6a66;color:#d5d1c9;cursor:default}@media(max-width:420px){#lift-deck{gap:4px;padding:6px;bottom:calc(172px + env(safe-area-inset-bottom))}#lift-deck button{width:36px}}'; document.head.append(c);
      for (let n = 0; n < 8; n++) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n + 1; b.setAttribute('aria-label', `Level ${n + 1}`); b.onclick = () => { choose(n); b.blur(); }; deck.append(b); } document.body.append(deck);
      addEventListener('keydown', e => { const m = /^Digit([1-8])$/.exec(e.code); if (!m || deck.hidden || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; e.stopImmediatePropagation(); e.preventDefault(); choose(m[1] - 1); }, true); }
    seen = performance.now(); if (deck.hidden) { deck.hidden = false; setTimeout(gone, 600); } const t = by.t; [...deck.children].forEach((b, n) => { b.disabled = n === by.n; b.classList.toggle('on', n === t); });
  };
  // plates: the level opposite the elevators, the name of each stair at its door and the level inside it
  for (const L of lev) {
    yield; use(L.n); const put = (x, z, i, j, text, h, w, H) => { const p = face(L, x, z, i, j); if (p) name(p[0] + i * .03, L.y + h, p[1] + j * .03, Math.atan2(i, j), text, w, H, '#4a4e51'); else (R.lost ||= []).push([L.n + 1, text]); };
    put(px(412.5), pz(350.1), 0, 1, `LEVEL ${L.n + 1}`, 1.75, .8, .24); put(px(412.5), pz(383.9), 0, -1, `LEVEL ${L.n + 1}`, 1.75, .8, .24);
    if (L.n && L.n < 7) for (const w of wells) { put(px(410.6), w.f(pz(249)), -1, 0, `STAIR ${w.name}`, 1.6, .7, .2); put(px(411), w.f(pz(246.6)), 1, 0, `LEVEL ${L.n + 1}`, 1.9, .9, .28); }
    for (const [x, z, v, w, sw] of L.swing || []) { const c = v ? [x + .03, z + sw * w / 2] : [x + sw * w / 2, z + .03], well = 't' === L.cell(c[0], c[1]), q = [v ? .045 : w - .06, v ? w - .06 : .045]; S.box(c[0], L.y + 1.1, c[1], q[0], 2.18, q[1], well ? '#8a8f92' : OAK).box(c[0], L.y + 1.35, c[1], v ? .05 : w * .4, 1.2, v ? w * .4 : .05, '#b9cbd1', .06); R.solid.line(...(v ? [c[0], z, c[0], z + sw * w] : [x, c[1], x + sw * w, c[1]]), .03, L.y - .5, L.y + 1.9); }
  }
  use(0); for (const w of wells) { const p = face(A, px(428), w.f(pz(262)), 0, w.name === 'B' ? 1 : -1); if (p) name(p[0], 1.6, p[1] + (w.name === 'B' ? .03 : -.03), w.name === 'B' ? 0 : Math.PI, `STAIR ${w.name}`, .7, .2, '#4a4e51'); }

  // ── columns ──
  for (const L of lev) for (const [x, z, r] of L.round) { use(L.n); const h = L.high(x, z) || 3.7; k.cyl(x, L.y, z, r, r, h, '#9a9fa3', 0, 28).cyl(x, L.y, z, r + .012, r + .012, .12, '#6f7478', 0, 28); R.solid.round(x, z, r, L.y - 1, L.y + 9); }

  // ── lamps ──
  const step = { c: [3.1, 2.7], l: [3.1, 2.7], i: [2.6, 3], o: [2.6, 2.6], u: [2.6, 2.6], s: [3, 3], v: [3, 3], a: [3.4, 3.4], e: [3, 3], p: [2.6, 3], b: [2.6, 2.4], k: [4, 3], A: [3.1, 2.9], t: [2.6, 2.4], T: [2.8, 2.4] }, lampOf = {};
  yield; for (const L of lev) for (const c of Object.keys(step)) { if (c === 't' && L.n < 7) continue; yield; use(L.n);      // each room of a kind on its own, so that lamps sit in the middle
    const seen = new Uint8Array(L.W * L.H); for (let j0 = 0; j0 < L.H; j0++) for (let i0 = 0; i0 < L.W; i0++) { if (L.rows[j0][i0] !== c || seen[j0 * L.W + i0]) continue; let q = [[i0, j0]], b = [i0, j0, i0, j0]; seen[j0 * L.W + i0] = 1; while (q.length) { const [i, j] = q.pop(); b = [Math.min(b[0], i), Math.min(b[1], j), Math.max(b[2], i), Math.max(b[3], j)]; for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.at(i + a, j + d) === c && !seen[(j + d) * L.W + i + a]) { seen[(j + d) * L.W + i + a] = 1; q.push([i + a, j + d]); } }
      const x0 = L.x[b[0]], x1 = L.x[b[2] + 1], z0 = L.z[b[1]], z1 = L.z[b[3] + 1]; if (x1 - x0 < .8 || z1 - z0 < .8) continue; const nx = Math.max(1, Math.round((x1 - x0) / step[c][0])), nz = Math.max(1, Math.round((z1 - z0) / step[c][1])), y = L.y + L.HIGH[c];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (x1 - x0) * (i + .5) / nx, z = z0 + (z1 - z0) * (j + .5) / nz, ok = r => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, d]) => L.cell(x + a, z + d) === c); if (!ok(.35) || L.round.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + .4)) continue; lampOf[c] = (lampOf[c] || 0) + 1;
        if (c === 'a' || c === 'A') { S.cyl(x, y - .1, z, .15, .15, .1, '#2e3133', 0, 14).box(x, y - .11, z, .34, .02, .34, '#fffaf0', 1.4); } else if ('epbstT'.includes(c)) S.box(x, y - .012, z, .3, .024, .3, '#fff8ea', 1.6); else if (c === 'c') { if (ok(.9)) S.box(x, y - .02, z, (i + j) % 2 ? 1.7 : .1, .04, (i + j) % 2 ? .1 : 1.7, '#fffdf6', 1.4); else S.box(x, y - .015, z, .5, .03, .5, '#fffdf6', 1.2); } else if (ok(.9)) S.box(x, y - .02, z, c === 'l' ? 1.9 : 1.2, .04, c === 'l' ? .1 : .3, '#fffdf6', 1.3); else S.box(x, y - .015, z, .5, .03, .5, '#fffdf6', 1.2); }
    } }

  // ── furniture, where the plan has it ──
  yield; use(0);
  const sofa = (x, z, ry, w, c, y = 0) => { const C = Math.cos(ry), s = Math.sin(ry), p = (a, h, b, W, H, d, q) => k.box(x + C * a + s * b, y + h, z - s * a + C * b, W, H, d, q, 0, ry); p(0, .28, .04, w, .24, .72, c); p(0, .56, -.3, w, .42, .16, c); for (const e of [-1, 1]) { p(e * (w / 2 - .07), .42, .04, .14, .36, .76, c); for (const b of [-.28, .32]) p(e * (w / 2 - .1), .08, b, .04, .16, .04, '#2b2d2f'); } R.block(x, z, w, .8, y - .4, y + .7, ry); const n = Math.max(1, Math.round((w - .3) / .75)); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .75; R.seats.push({ x: x + C * a + s * .12, z: z - s * a + C * .12, y: y - .03, ry }); } };
  const F = A.put, monitor = (x, z, ry, y) => { const C = Math.cos(ry), s = Math.sin(ry), p = (a, h, b, W, H, d, q, g) => k.box(x + C * a + s * b, y + h, z - s * a + C * b, W, H, d, q, g, ry); p(0, .98, 0, .52, .31, .025, '#1c1e20'); p(0, .98, .014, .49, .28, .004, '#2f78b8', .5); p(0, .8, -.02, .05, .12, .04, '#2b2d2f'); p(0, .755, 0, .2, .015, .16, '#2b2d2f'); };
  for (const [x, z] of F.pods) { const y = LAB; k.cyl(x, y + .72, z, .62, .62, .035, '#f2f1ed', 0, 24).box(x, y + .36, z, .12, .72, .12, '#8b8e92'); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4, s = Math.sin(a), c = Math.cos(a), X = x + s * .86, Z = z + c * .86; k.box(x + Math.sin(a + Math.PI / 4) * .82, y + .735, z + Math.cos(a + Math.PI / 4) * .82, .56, .03, .8, '#f2f1ed', 0, a + Math.PI / 4); monitor(x + s * .38, z + c * .38, a, y); if (!low || q % 2) R.chair(X + s * .28, Z + c * .28, a + Math.PI, q % 2 ? '#7a2329' : '#3c4043', y); } R.solid.round(x, z, .78, y - .6, y + .7); }
  yield; for (const [x, z] of F.desks) { k.box(x, .74, z, .56, .03, 1.02, '#f2f1ed').box(x + .2, .37, z, .04, .7, .94, '#8b8e92'); monitor(x + .1, z, -Math.PI / 2, 0); R.block(x, z, .5, 1, -.4, .6); R.chair(x - .56, z, Math.PI / 2, '#3c4043'); }
  k.box(px(398.4), .5, pz(582), .62, 1, .7, OAK); R.block(px(398.4), pz(582), .6, .7, -.4, .8); S.box(px(380), 1.7, pz(602.9) - .06, 3, 1.4, .05, '#fbfbf8', .05);
  yield; F.lounge.forEach(([x, z], n) => { const c = n < 2 ? RED : GREY; sofa(x, z, Math.PI / 2, 2.3, c); sofa(x + 3.95, z, -Math.PI / 2, 2.3, c); for (const s of [-1, 1]) { k.box(x + 1.97, .21, z + s * 1.4, 1.55, .36, .78, n < 2 ? GREY : RED); R.block(x + 1.97, z + s * 1.4, 1.5, .74, -.4, .2); R.seats.push({ x: x + 1.6, z: z + s * 1.4, y: -.06, ry: s > 0 ? Math.PI : 0 }); } for (const a of [1.15, 2.8]) { k.box(x + a, .34, z, .78, .04, .78, '#2a2c2e').box(x + a, .16, z, .6, .3, .6, '#35383a'); R.block(x + a, z, .74, .74, -.4, .2); } });
  for (const [x, z, s] of F.chairs) sofa(x, z, s * Math.PI / 2, .78, GREY); for (const [x, z] of F.small) { k.cyl(x, .42, z, .24, .24, .03, OAK, 0, 20).cyl(x, 0, z, .025, .025, .42, FRAME).cyl(x, 0, z, .17, .16, .02, FRAME, 0, 16); R.solid.round(x, z, .22, -.4, .3); }
  for (const [x, z] of F.dining) { k.box(x, .73, z, 2.05, .045, .92, OAK).box(x - .7, .36, z, .08, .72, .7, FRAME).box(x + .7, .36, z, .08, .72, .7, FRAME); R.block(x, z, 1.9, .8, -.4, .6); for (const a of [-.68, 0, .68]) for (const s of [-1, 1]) R.chair(x + a, z + s * .72, s > 0 ? Math.PI : 0, '#b9bcbf'); }
  for (const [x, z] of F.window) { k.box(x, .21, z, .78, .36, 1.5, GREY); R.block(x, z, .74, 1.46, -.4, .2); for (const s of [-1, 1]) R.seats.push({ x: x + .12, z: z + s * .4, y: -.06, ry: -Math.PI / 2 }); }
  yield; { // the service desk: a long front with two wings, a unit with shelves behind it
    const x0 = px(286.6), x1 = px(311), xi = px(303.8), z0 = pz(308), z1 = pz(425.4), d = pz(316) - pz(308), box = (a, b, c, e, h, q, y = 0) => k.box((a + b) / 2, y + h / 2, (c + e) / 2, b - a, h, e - c, q); box(xi, x1, z0, z1, 1.02, '#f1efe9'); box(xi - .04, x1 + .05, z0 - .05, z1 + .05, .05, '#fbfaf6', 1.02); box(x1 - .02, x1 + .015, z0 + .3, z1 - .3, .5, OAK, .28); for (const [a, b] of [[z0, z0 + d], [z1 - d, z1]]) { box(x0, xi, a, b, 1.02, '#f1efe9'); box(x0, xi, a, b, .05, '#fbfaf6', 1.02); R.block((x0 + xi) / 2, (a + b) / 2, xi - x0, b - a, -.4, .9); } R.block((xi + x1) / 2, (z0 + z1) / 2, x1 - xi, z1 - z0, -.4, .9);
    for (const z of [317, 341.5, 351.5, 381.5, 393.5, 416.5]) { monitor(px(302.6), pz(z), -Math.PI / 2, .1); R.chair(px(298), pz(z) + .1, Math.PI / 2, '#3c4043'); }
    const a = px(282.4), b = px(289.6), u0 = pz(343), u1 = pz(391.4); box(a, b, u0, u1, 2.4, OAK); for (let i = 0; i < 7; i++) for (const y of [.5, 1, 1.5]) box(b, b + .012, u0 + .2 + i * .72, u0 + .82 + i * .72, .4, i % 2 ? '#d8d3c6' : '#8c5f38', y); R.block((a + b) / 2, (u0 + u1) / 2, b - a, u1 - u0, -1, 3); name(b + .03, 2.12, pz(355), Math.PI / 2, 'IT SERVICE DESK', 2.4, .3, null, '#fff'); name(b + .03, 2.12, pz(379), Math.PI / 2, 'CIRCULATION', 2.2, .3, null, '#fff');
    const cx = px(208.6), ca = pz(232.6), cb = pz(261.6); box(cx - .33, cx + .33, ca, cb, 1.05, OAK, 0); box(cx - .36, cx + .36, ca - .03, cb + .03, .05, '#f2f1ed', 1.05); R.block(cx, (ca + cb) / 2, .7, cb - ca, -.4, .9); }
  // glass cases in the stone of the elevator block, front and back
  for (const [z, s, x] of [[pz(323.6), -1, px(415.7)], [pz(410.4), 1, px(415.7)]]) { const y = 1.55; for (const [w, h, t, c, g] of [[3.6, 1.5, .02, '#6e5a42', 0], [3.44, 1.34, .03, '#3e4346', 0]]) S.box(x, y, z + s * t, w, h, .03, c, g); for (let i = 0; i < 10; i++) S.box(x - 1.45 + (i % 5) * .72, y + (i < 5 ? .3 : -.34), z + s * .06, .4 + (i * 7 % 3) * .06, .34, .02, ['#d9cfb6', '#a9432f', '#4f6d7a', '#c7a24a', '#e8e4da'][i % 5], .12); }
  // offices and the staff rooms behind glass
  yield; for (const [x, z, s] of [[205, 297, 1], [205, 330, 1], [205, 385, 1], [205, 411, 1], [205, 437, 1], [259, 297, -1], [259, 330, -1], [259, 411, -1], [259, 437, -1], [234, 484.5, 1], [274, 484.5, -1], [176, 207, 1]]) { const X = px(x), Z = pz(z); k.box(X, .73, Z, .74, .04, 1.5, '#f0eee8').box(X, .36, Z, .6, .7, .05, STEEL).box(X - s * 1.5, .37, Z + (z % 2 ? -1 : 1) * 0, .01, .01, .01, STEEL); monitor(X - s * .1, Z + .2, -s * Math.PI / 2, 0); R.chair(X - s * .8, Z, s * Math.PI / 2, '#3c4043'); for (const e of [-.4, .4]) R.chair(X + s * .9, Z + e, -s * Math.PI / 2, '#9a2a30'); }
  { const X = px(255), Z = pz(362); k.box(X, .8, Z, 1.2, .05, 2.6, '#e9e6de').box(X, .4, Z, 1, .76, 2.3, STEEL); for (let i = 0; i < 5; i++) k.box(px(268.6), 1.05, pz(345 + i * 11), .5, 2.1, 1.1, i % 2 ? '#c9c5ba' : '#bcb8ad'); k.box(px(200), .45, pz(343.6), 5.4, .9, .55, '#d8d3c6').box(px(200), .92, pz(343.6), 5.5, .04, .6, '#8b8e92'); S.box(px(176), 1.7, pz(217.2), 2.6, 1.5, .03, '#2f8f4e', .1); k.cyl(px(180), 0, pz(250), .02, .02, 1.4, '#2a2c2e').box(px(180), 1.45, pz(250), .16, .14, .26, '#1c1e20'); for (const a of [-1, 1]) k.box(px(162.5) + .4 + (a > 0 ? 3 : 0), .73, pz(151), .6, .04, 3, '#f0eee8'); }
  yield; { // café: a counter along the inner wall and small tables at the glass; the plan leaves this room empty
    const X = px(232), Z = pz(508); k.box(X + 1.6, .53, Z, 7.4, 1.06, .75, '#4d3a2a').box(X + 1.6, 1.08, Z, 7.5, .05, .85, '#d9d4c9').box(X + 3.6, 1.32, Z, 1.6, .44, .6, '#c7d6da', .12).box(X, 1.35, Z - .05, .7, .5, .5, '#b9bdc0').box(X + 1.6, .48, pz(499) + .2, 7.4, .96, .6, '#4d3a2a'); R.block(X + 1.6, Z, 7.4, .8, -.4, .9); R.block(X + 1.6, pz(499) + .2, 7.4, .6, -.4, .9); for (let i = 0; i < 3; i++) S.box(X - .6 + i * 2.2, 2.65, pz(497) + .12, 2, .9, .05, '#22282a').box(X - .6 + i * 2.2, 2.65, pz(497) + .15, 1.7, .6, .01, '#dcd8cc', .3); name(X + 1.6, 3.35, pz(497) + .08, 0, 'STARBUCKS', 3, .4, null, '#fff', .8);
    for (const [x, z] of [[232, 545], [246, 556], [232, 570], [246, 584], [232, 594], [272, 545], [272, 566], [272, 588]]) { const a = px(x), b = pz(z); k.cyl(a, .72, b, .38, .38, .035, OAK, 0, 22).cyl(a, 0, b, .03, .03, .72, FRAME).cyl(a, 0, b, .24, .22, .02, FRAME, 0, 16); R.solid.round(a, b, .32, -.4, .6); for (const s of [-1, 1]) R.chair(a + s * .68, b, -s * Math.PI / 2, '#3b3f3a'); } }
  // ── levels 2 to 7: everything stands where the plan has it ──
  const more = [], spine = tex(512, (g, n) => { g.fillStyle = '#3b3732'; g.fillRect(0, 0, n, n); const h = n / 6; for (let r = 0; r < 6; r++) { for (let x = 2; x < n - 4;) { const w = rnd(5, 14), t = h * rnd(.58, .86); if (Math.random() < .06) { x += rnd(10, 40); continue; } g.fillStyle = ['#6b2a2a', '#2f4a63', '#7a6a48', '#33523f', '#8c8577', '#4a3a55', '#a08a5a', '#23292e', '#9a4a2a', '#c9c1ac'][Math.random() * 10 | 0]; g.fillRect(x, (r + 1) * h - 7 - t, w - 1, t); g.fillStyle = 'rgba(255,255,255,.55)'; if (Math.random() < .5) g.fillRect(x + 1, (r + 1) * h - 20, w - 3, 7); x += w; } g.fillStyle = '#b5b2aa'; g.fillRect(0, (r + 1) * h - 7, n, 7); } }), BOOK = mat(spine, { roughness: .85 });
  const shelf = ([x0, z0, x1, z1, long], y) => {
    const w = x1 - x0, d = z1 - z0, H = 2.1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; k.box(cx, y + H / 2, cz, w - .02, H, d - .02, '#57585a').box(cx, y + H + .012, cz, w + .02, .024, d + .02, '#c9c6bd'); for (const s of [-1, 1]) if (long) k.box(cx + s * (w / 2), y + H / 2, cz, .03, H, d + .02, OAK); else k.box(cx, y + H / 2, cz + s * (d / 2), w + .02, H, .03, OAK);
    const T = sheets[cur], e = T.get(BOOK) || T.set(BOOK, { P: [], N: [], U: [], I: [] }).get(BOOK), l = (long ? w : d) - .06, u = Math.random(); for (const s of [-1, 1]) { const q = e.P.length / 3, f = long ? cz + s * d / 2 : cx + s * w / 2, a = (long ? cx : cz) - l / 2, b = a + l; for (const [t, h, i] of [[a, .06, 0], [b, .06, 1], [b, H - .03, 1], [a, H - .03, 0]]) { e.P.push(long ? t : f, y + h, long ? f : t); e.N.push(long ? 0 : s, 0, long ? s : 0); e.U.push(u + i * l / 1.86, h > 1 ? 1 : 0); } e.I.push(...((s > 0) === !!long ? [q, q + 1, q + 2, q, q + 2, q + 3] : [q, q + 2, q + 1, q, q + 3, q + 2])); }
    R.block(cx, cz, w, d, y - .4, y + 1.9); };
  const top = ([x0, z0, x1, z1], y, c, h = .74) => { const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; k.box(x, y + h, z, w - .02, .04, d - .02, c); if (h < .6) k.box(x, y + h / 2, z, w * .7, h, d * .7, '#4a4d50'); else for (const s of [-1, 1]) if (w > d) k.box(x + s * (w / 2 - .12), y + h / 2, z, .05, h, d * .7, '#7d8184'); else k.box(x, y + h / 2, z + s * (d / 2 - .12), w * .7, h, .05, '#7d8184'); R.block(x, z, w, d, y - .4, y + .6); };
  const bar_ = (x0, x1, z0, z1, y) => { k.box((x0 + x1) / 2, y + .51, (z0 + z1) / 2, x1 - x0, 1.02, z1 - z0, '#f1efe9').box((x0 + x1) / 2, y + 1.045, (z0 + z1) / 2, x1 - x0 + .04, .05, z1 - z0 + .04, OAK); R.block((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y - .4, y + .9); };
  // what the drawing has a few centimetres inside a wall or a column is pulled out of it
  const pull = (L, q) => { const r = q.slice(), hit = (x, z) => '#.VG'.includes(L.cell(x, z)); for (let n = 0; n < 24; n++) { const [a, b, c, d] = r, e = .03, on = (f, t) => { let k = 0; for (let i = 0; i <= 8; i++) if (hit(...f(i / 8))) k++; return k; };
    const S4 = [on(t => [a + e, b + e + (d - b - 2 * e) * t]), on(t => [a + e + (c - a - 2 * e) * t, b + e]), on(t => [c - e, b + e + (d - b - 2 * e) * t]), on(t => [a + e + (c - a - 2 * e) * t, d - e])], m = Math.max(...S4); if (!m) break; const i = S4.indexOf(m); r[i] += i < 2 ? .025 : -.025; } return r; };
  for (const L of lib) { L.stacks = L.stacks.map(q => pull(L, q)); for (const n of ['table', 'desk', 'ret', 'case']) L.put[n] = L.put[n].map(q => pull(L, q)); }
  yield; for (const L of lib) {
    yield; use(L.n); const F = L.put, y = L.y, n = L.n, seatc = ['#7a2329', '#3c4043', '#4f6470', '#7a2329', '#3c4043', '#4a4036'][n - 1]; for (const q of L.stacks) shelf(q, y);
    for (const q of F.table) top(q, y, n === 6 && q[2] - q[0] < 1.2 && q[3] - q[1] < .7 ? OAK : '#f0eee8', n === 6 && q[2] - q[0] < 1.1 && q[3] - q[1] < .7 ? .42 : .74); for (const q of [...F.desk, ...F.ret]) top(q, y, '#d9cdb6'); for (const [x, z] of F.square) { R.table(x, z, .8, .8, OAK, y, Math.PI / 4); }
    for (const [a, b, c, d] of F.desk) { const x = (a + c) / 2, z = (b + d) / 2, N = [0, 0]; for (const q of F.chair) if (Math.abs(q[0] - x) < 1.1 && Math.abs(q[1] - z) < 1.6) N[q[1] > z ? 1 : 0]++; if (N[0] + N[1]) monitor(x, z, N[1] && (N[1] < N[0] || !N[0]) ? 0 : Math.PI, y); }
    for (const [x, z, a] of F.chair) R.chair(x, z, a, seatc, y); for (const [x, z, a] of F.arm) sofa(x, z, a, .8, (n + F.arm.length) % 2 ? RED : GREY, y); for (const [x, z, a] of F.sofa) sofa(x, z, a, 2.1, RED, y); for (const [x, z] of F.round) { k.cyl(x, y + .42, z, .4, .4, .03, OAK, 0, 22).cyl(x, y, z, .03, .03, .42, FRAME).cyl(x, y, z, .24, .22, .02, FRAME, 0, 16); R.solid.round(x, z, .36, y - .4, y + .3); }
    for (const [a, b, c, d] of F.case) { const x = (a + c) / 2, z = (b + d) / 2; k.box(x, y + .45, z, c - a - .02, .9, d - b - .02, OAK).box(x, y + .92, z, c - a, .04, d - b, '#e9e6de'); if (n === 6) k.box(x, y + 1.14, z, c - a - .06, .4, d - b - .06, '#c7d6da', .1); R.block(x, z, c - a, d - b, y - .4, y + 1); }
    for (const [a, b, c, d] of F.counter) { if (n === 1) { bar_(a, a + .85, b, d, y); bar_(a + .85, c, d - .8, d, y); } else { const g = (a + c) / 2; bar_(a, c, b, b + .8, y); bar_(a, a + .85, b + .8, d, y); bar_(c - .85, c, b + .8, d, y); bar_(a + .85, g - .5, d - .7, d, y); bar_(g + .5, c - .85, d - .7, d, y); } }
    for (const [c, t, a, b, e, d] of L.rooms) if (c === 'u' && t) { more.push([t, (a + e) / 2, (b + d) / 2, n]); }
    // the name of a room over its door, read from outside
    for (const q of L.open) { const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, long = q[2] - q[0] > q[3] - q[1]; for (const s of [-1, 1]) { const X = long ? x : x + s * .5, Z = long ? z + s * .5 : z; if (L.cell(X, Z) !== 'u') continue; const m = L.rooms.find(r => r[1] && X > r[2] && X < r[4] && Z > r[3] && Z < r[5]); if (m) name(long ? x : x - s * .13, y + 2.53, long ? z - s * .13 : z, long ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2), m[1], .9, .17, '#4a4e51'); } }
  }
  more.push(['Check-in', px(395), pz(238), 1], ['Open Seating', px(376), pz(300), 1], ['Reception', px(316), pz(372), 2], ['Registration Lab', px(251), pz(367), 2], ['Open Seating', px(462), pz(345), 2], ...[3, 4, 5].flatMap(n => [['Book Stacks', px(302), pz(367), n], ['Reading', px(462), pz(367), n]]), ['Open Seating', px(462), pz(367), 6], ['Elevators', px(412), pz(367), 1]);
  { use(7); // level 8: round tables with cloths, a low stage, the oak wall, drapes of light over the middle
    const T = B.put, y = UP; T.rounds.forEach(([x, z], n) => { k.cyl(x, y + .02, z, .88, .8, .7, '#ece9e2', 0, 26).cyl(x, y + .72, z, .84, .84, .025, '#fbfaf6', 0, 28).cyl(x, y + .745, z, .07, .09, .16, '#c9d4d2', 0, 10).ball(x, y + .98, z, .13, n % 2 ? '#a32030' : '#4e7a3a'); R.solid.round(x, z, .8, y - .4, y + .6); const N = low ? 5 : 10; for (let i = 0; i < N; i++) { const a = (i + .5) / N * 6.2832, X = x + Math.sin(a) * 1.2, Z = z + Math.cos(a) * 1.2, r = a; k.box(X, y + .24, Z, .44, .46, .44, '#dedbd4', 0, r).box(X + Math.sin(a) * .2, y + .72, Z + Math.cos(a) * .2, .42, .52, .06, '#e6e3dc', 0, r); R.solid.round(X, Z, .2, y - .4, y + .6).seat = 1; R.seats.push({ x: X, z: Z, y, ry: a + Math.PI }); } });
    const a = px(365.1), b = px(388), z0 = pz(337.7), z1 = pz(396); k.box((a + b) / 2, y + .15, (z0 + z1) / 2, b - a, .3, z1 - z0, '#6b5038').box((a + b) / 2, y + .305, (z0 + z1) / 2, b - a - .06, .012, z1 - z0 - .06, '#8d8a7c'); const fl = R.floor; R.floor = (x, z, h = 0) => h > UP - .7 && x > a && x < b && z > z0 && z < z1 ? UP + .31 : fl(x, z, h); k.box(a + .9, y + .86, pz(367), .5, 1.1, .7, OAK); R.block(a + .9, pz(367), .5, .7, y - .4, y + 1.2); for (const s of [-1, 1]) S.box(b - .02, y + 2.05, pz(367) + s * 2.3, .05, 1.2, 2, '#8f1f2a', .18);
    for (const [x, z] of T.cafe) { k.cyl(x, y + .5, z, .36, .36, .03, OAK, 0, 22).cyl(x, y, z, .03, .03, .5, FRAME); R.solid.round(x, z, .34, y - .4, y + .4); for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) sofa(x + e * .72, z + f * .98, Math.atan2(-e, -f), .72, f > 0 ? RED : GREY, y); }
    for (const zc of [pz(300), pz(367), pz(434)]) { for (let i = 0; i < 12; i++) S.box(px(309) - 2.6 + i * .47, y + 3.48 - .05 * Math.sin(i * .9), zc, .05, .16, 5.4, '#d6d3ca'); }
    name(px(424.4) + .22, y + 2.75, pz(303) - 2.5, Math.PI / 2, 'EVENT ROOM', 1.5, .24, '#4a4e51'); name(px(424.4) + .22, y + 2.75, pz(445.2) - 2.5, Math.PI / 2, 'EVENT ROOM', 1.5, .24, '#4a4e51'); }
  yield; use(0); name(px(470), 5.9, pz(266.8) + .14, 0, 'Mary and John Gray Library', 5.6, .5, null, '#f4f2ec', .3); name(px(303), 3.05, labz + .1, 0, 'COMPUTER LAB', 2.6, .36); name(px(376.6), 3.05, pz(467.2) - .1, Math.PI, 'INSTRUCTIONAL COMPUTER LAB', 3.8, .3);
  R.names = [['Lobby', px(462), pz(367), 0], ['Computer Lab', px(303), pz(200), 0], ['Service Desk', px(308), pz(366), 0], ['Computer Classroom', px(376), pz(535), 0], ['Starbucks', px(250), pz(545), 0], ['Event Room', px(330), pz(367), 7], ['Pre-function', px(452), pz(330), 7], ...more];
  R.marks = [{ x: (st.xa + st.xb) / 2, z: st.z0 + .4, icon: 'S', color: '#3a78d8', lv: 0 }, { x: sv.xe + .4, z: (sv.z0 + sv.zm) / 2, icon: 'S', color: '#3a78d8', lv: 1 }, ...lev.flatMap((L, lv) => wells.map(w => ({ x: px(422), z: w.f(pz(246)), icon: 'S', color: '#3a78d8', lv }))).filter(m => m.lv < 7), ...wells.map(w => ({ x: px(464), z: w.f(pz(255)), icon: 'S', color: '#3a78d8', lv: 7 })), ...lev.map((L, lv) => ({ x: (L.lifts[0][0] + L.lifts[1][0]) / 2, z: pz(367), icon: 'L', color: '#7a4fb0', lv }))];

  // ── put together ──
  const kit = (K, to, night, shade) => { if (!K.i.length) return null; const o = new THREE.Mesh(K.geometry().translate(0, -Y[cur], 0), kitMaterial({ u: { night: { value: night }, snow: { value: 0 } } }, shade ? {} : { roughness: .82 })); o.receiveShadow = true; o.castShadow = !!shade; to.add(o); return o; };
  yield; for (const L of lev) {
    yield; use(L.n); const G = root[cur]; for (const [m, e] of sheets[cur]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(e.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(e.U, 2)); g.setIndex(e.I); g.translate(0, -Y[cur], 0); const o = new THREE.Mesh(g, m.clone()); o.receiveShadow = true; G.main.add(o); }      // every level has its own materials: each carries the light of its level
    kit(S, G.main, .3); kit(X, G.well, .3); const o = kit(O, G.main, .3); if (o) R.hide.push(o); kit(k, G.main, .8, 1);
  }
  R.k = null; R.scene.add(root[0]);
  // Only the level you are on is drawn, and those you can see into: 1, 2 and 3 are open to one another, and so are neighbours from inside a stairwell. A level gets its light when it is first drawn
  const days = [], bright = n => { if (!n || days[n]) return; const y = Y[n], was = clear, V = Object.create(R, { scene: { value: root[n] }, glass: { value: all.filter(g => g.n === n).map(g => ({ ...g, y: g.y - y })) }, solid: { value: { hit: (x, z, p, h) => R.solid.hit(x, z, p, h + y) } }, lid: { value: (x, z) => lev[n].high(x, z) || null }, day: { value: null, writable: true }, lamps: { value: 0, writable: true } }); clear = true; light(V, { power: n === 7 ? .42 : .5 }); clear = was; days[n] = V.day; };
  const show = (n, well, street) => { shell.visible = !street && n > 1; for (let l = 0; l < 8; l++) { const on = street ? l < 3 : l === n || Math.abs(l - n) === 1 && (well || Math.min(l, n) < 2), near = !street && Math.abs(l - n) < 2; if (on || near) bright(l); root[l].main.visible = on; root[l].well.visible = near; } };
  R.scene.background = new THREE.Color('#1b1c1e'); R.scene.add(R.hemi = new THREE.HemisphereLight('#fffdf8', '#cbc8c0', 2.3)); const sun = new THREE.DirectionalLight('#fff8ec', .9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 30 }); sun.shadow.normalBias = .03; R.scene.add(sun, sun.target);

  // ── people ──
  const walk = (L, y = 0) => R.spots.push({ x: L[0][0], z: L[0][1], y, path: [...L.map((p, i) => [p[0], p[1], i % 2 ? 0 : 1.5]), ...L.slice(1, -1).reverse().map(p => [p[0], p[1], 0])] }), at_ = (x, z) => [px(x), pz(z)]; walk([at_(445, 360), at_(445, 374), at_(385, 372), at_(318, 368)]); walk([at_(110, 275), at_(300, 275), at_(420, 272)]); walk([at_(110, 458), at_(290, 458)]); walk([at_(335, 565), at_(335, 470), at_(330, 420)]); walk([at_(449, 300), at_(449, 430)], UP);
  const sit = (f, o) => { const q = R.seats.find(q => !q.t && f(q)); if (q) { q.t = 1; R.spots.push({ x: q.x, z: q.z, y: q.y, yaw: q.ry, pose: 'sit', ...o }); } }, near = (x, z, r, y = 0) => { const X = px(x), Z = pz(z); return s => Math.abs(s.y - y) < 1 && Math.hypot(s.x - X, s.z - Z) < r; };
  sit(near(242, 182, 2), { idle: 'text' }); sit(near(303.8, 213, 2), {}); sit(near(365, 151, 2), {}); sit(near(298, 341, 1), {}); sit(near(298, 393, 1), {}); for (const i of [0, 1]) sit(near(318, 510, 1.6), { pal: 1, idle: i ? 'idle' : 'talk' }); for (const i of [0, 1]) sit(near(340, 304, 1.6), { pal: 1, idle: i ? 'idle' : 'talk' }); sit(near(523, 420, 1.6), {}); sit(near(379, 506, 2), {}); for (const i of [0, 1]) sit(near(312.6, 391, 1.5, UP), { pal: 1, idle: i ? 'idle' : 'talk' });
  for (const L of lib) { const Q = R.seats.filter(s => !s.t && Math.abs(s.y - L.y) < .3 && 'cuA'.includes(L.cell(s.x, s.z))); for (const f of [.2, .5, .8]) { const q = Q[Q.length * f | 0]; if (q && !q.t) { q.t = 1; R.spots.push({ x: q.x, z: q.z, y: q.y, yaw: q.ry, pose: 'sit', idle: f === .5 ? 'text' : 'idle' }); } } }
  walk([at_(140, 251), at_(280, 251), at_(396, 251)], Y[1]); walk([at_(140, 252), at_(280, 252), at_(396, 252)], Y[3]); walk([at_(140, 252), at_(280, 252), at_(396, 252)], Y[5]);
  const base = R.update; R.update = (t, dt, P, n) => { const street = P.y < -3; me = street ? null : P; R.lv = street ? 0 : at(P.x, P.z, P.y); show(R.lv, 'tTD'.includes(lev[R.lv].cell(P.x, P.z)), street); panel(P, street); for (const c of R.people) { const n = of(c.p.pos.y); c.p.root.visible = root[n].main.visible; } sun.position.set(P.x + 2, P.y + 14, P.z + 3); sun.target.position.set(P.x, P.y, P.z); const every = R.people; R.people = every.filter(c => c.p.root.visible); base.call(R, t, dt, P, n); R.people = every; }; R.tick = n => { for (const d of days) if (d) d.value = R.day.value; R.hemi.intensity = 2.05 + .3 * (1 - n); const day = .06 + .94 * (1 - n) * (1 - .3 * (R.dull || 0)); far.material.color.setScalar(day); for (const [m, c] of shell.mats) m.color.copy(c).multiplyScalar(day); };
  yield; R.levels = lev; R.lampOf = lampOf; return R;
}
export default { id: ID, name: 'Gray Library', load, pose, list, make, color: '#d9d6ce' };
