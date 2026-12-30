// What people do on a campus between classes: tai chi, salsa, the macarena, breakdancing, passing a ball, batting practice, a violin, sweeping, washing windows.
// The movement is captured (moves.js); the groups, their places and hours are made up.
import * as THREE from 'three'; import { lenses } from './outfit.js'; import { person as fresh } from './warm.js';
import { Person } from './people.js'; import { captured, play, armsOf, fist } from './moves.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Q1 = new THREE.Quaternion(), ang = a => Math.atan2(Math.sin(a), Math.cos(a)), PI = Math.PI;
const GYM = { pack: 0, nospecs: 1 }, PLAIN = { pack: 0 }, TEAM = { pack: 0, nospecs: 1, legs: '#1b1e24' };
const FIT = ['Sports_Male_02', 'Sports_Male_03', 'Sports_Male_04', 'Sports_Female_02', 'Male_Adult_10', 'Female_Adult_12', 'Male_Adult_17', 'Female_Adult_17'], YOUNG = ['Male_Adult_18', 'Female_Adult_02', 'Male_Adult_20', 'Female_Adult_15', 'Male_Adult_11', 'Female_Party_01', 'Female_Adult_11', 'Male_Adult_08', 'Female_Adult_08'];
// at = wished place (x, z) or a building and an offset from its middle; spots = [across, ahead, turn, clip, seconds behind] for each person; few = how many of them on phones
const ring = (n, r) => Array.from({ length: n }, (_, i) => { const a = -1.25 + 2.5 * i / (n - 1); return [Math.sin(a) * r, Math.cos(a) * r, a + PI, null]; });
const LIST = [
  { k: 'sweep', at: ['setzer-student-center', 52, 12], paved: 1, yaw: .8, hours: [[6, 11], [13, 17]], spots: [[0, 0, 0, 'sweep', 0]], room: .9, who: ['Gardener_Male_01'], wear: { pack: 0, nospecs: 1, music: 0 } },
  { k: 'taichi', core: 2, at: [0, -296], yaw: .6, hours: [[6.5, 10], [16.5, 19.5]], spots: [[0, 1.8, 0, 'taichi', 0], [-1.7, 0, 0, 'taichi', .25], [1.7, 0, 0, 'taichi', .4], [0, -1.7, 0, 'taichi', .55]], few: 2, who: YOUNG, wear: PLAIN },
  { k: 'toss', at: [70, -290], yaw: 1, hours: [[10, 19.5]], pass: 'toss', gap: 13, F: 1, who: FIT, wear: TEAM },
  { k: 'break', core: 3, at: ['setzer-student-center', 40, 55], yaw: 0, hours: [[11, 14], [16, 22]], spots: [[0, 0, 0, 'breakdance', 0], ...ring(5, 2.7)], few: 3, who: YOUNG, wear: PLAIN },
  { k: 'macarena', core: 3, at: ['mary-john-gray-library', 60, 40], yaw: 2, hours: [[11.5, 14], [17, 21.5]], spots: [[-1.95, 0, 0, 'macarena', 0], [-.65, 0, 0, 'macarena', .06], [.65, 0, 0, 'macarena', .12], [1.95, 0, 0, 'macarena', .03], [-1.3, -1.5, 0, 'macarena', .1], [0, -1.5, 0, 'macarena', .04], [1.3, -1.5, 0, 'macarena', .15]], few: 4, who: YOUNG.slice().reverse(), wear: PLAIN },
  { k: 'violin', at: ['james-m-jimmy-simmons-music-building', 0, -45], yaw: 0, hours: [[10, 20.5]], spots: [[0, 0, 0, 'violin', 0], [-.7, 2.6, PI - .3, null], [.6, 2.9, PI + .2, null]], few: 2, who: ['Female_Adult_09', 'Male_Adult_13', 'Female_Adult_15'], wear: PLAIN },
  { k: 'salsa', at: ['brooks-shivers-dining-hall', 45, 0], yaw: 0, hours: [[16.5, 22.5]], spots: [[-1.7, 0, 0, 'salsa', 0], [-1.7, 0, 0, 'salsa2', 0], [1.9, .6, 1.2, 'salsa', 8], [1.9, .6, 1.2, 'salsa2', 8]], few: 2, room: 1.3, who: ['Male_Adult_11', 'Female_Party_02', 'Male_Adult_18', 'Female_Party_01'], wear: PLAIN },
  { k: 'chicken', at: ['campbell-hall-cardinal-village-iv', 50, 0], yaw: 0, hours: [[12, 21]], spots: [[0, 0, 0, 'chicken', 0], [0, 0, 0, 'chicken2', 0]], room: 1.1, who: ['Male_Adult_20', 'Female_Adult_02'], wear: PLAIN },
  { k: 'kick', at: ['gentry-hall-cardinal-village-i', 45, 0], yaw: .4, hours: [[9, 12], [14, 19.8]], pass: 'kick', gap: 11, F: 2.7, who: ['Sports_Male_02', 'Sports_Male_03'], wear: GYM },
  // on the fields: the practice field, the stadium, the grass inside the track
  { k: 'toss', fix: [34, 366], yaw: 1.5, hours: [[9, 21.5]], pass: 'toss', gap: 14, F: 1.05, who: ['Male_Adult_17', 'Sports_Male_04'], wear: TEAM },
  { k: 'toss', fix: [36, 392], yaw: 1.7, hours: [[15, 21.5]], pass: 'toss', gap: 13, F: 1, who: ['Sports_Male_02', 'Male_Adult_10'], wear: TEAM, pc: 1 },
  { k: 'toss', fix: [430, -298], yaw: 2.4, hours: [[9, 21.5]], pass: 'toss', gap: 15, F: 1.1, who: ['Sports_Male_03', 'Male_Adult_17'], wear: TEAM },
  { k: 'toss', fix: [452, -322], yaw: 2.2, hours: [[14, 21.5]], pass: 'toss', gap: 13, F: 1, who: ['Male_Adult_10', 'Sports_Female_02'], wear: TEAM, pc: 1 },
  { k: 'kick', fix: [84, 372], yaw: .2, hours: [[9, 21.5]], pass: 'kick', gap: 12, F: 2.7, who: ['Sports_Male_02', 'Sports_Male_03'], wear: GYM },
  { k: 'kick', fix: [-389, -330], yaw: 1.2, hours: [[8, 21.5]], pass: 'kick', gap: 12, F: 2.7, who: ['Sports_Male_03', 'Sports_Male_02'], wear: GYM },
  { k: 'kick', fix: [-396, -272], yaw: .5, hours: [[14, 21.5]], pass: 'kick', gap: 10, F: 2.6, who: ['Sports_Female_02', 'Sports_Male_04'], wear: TEAM, pc: 1 },
  { k: 'dribble', at: ['sheila-umphrey-recreational-sports-center', 0, 62], paved: 1, edge: 1.3, yaw: 0, hours: [[9, 21]], spots: [[0, 0, 0, null], [1.1, 1.9, PI + .5, null]], few: 1, who: ['Sports_Male_04', 'Male_Adult_17'], wear: TEAM },
  { k: 'warmup', core: 2, fix: [-361.5, -292], yaw: -PI / 2, hours: [[6, 11], [16, 20.5]], spots: [[0, 0, 0, 'warmup', 0], [1.9, .3, 0, 'warmup', 1.2], [-1.8, .2, 0, 'warmup', 2.6]], few: 1, who: ['Sports_Female_02', 'Sports_Male_04', 'Female_Adult_12'], wear: TEAM },
  { k: 'bat', fix: [-57, 599.4], yaw: 0, hours: [[10, 12.5], [14.5, 19.5]], who: ['Male_Adult_10', 'Male_Adult_17'], wear: { pack: 0, nospecs: 1, cap: '#a5131f', legs: '#c9c6bd' } },
  { k: 'wipe', wall: 'mary-john-gray-library', yaw: 0, hours: [[7, 12]], spots: [[0, 0, 0, 'wipe', 0]], who: ['Gardener_Male_01'], wear: { pack: 0, nospecs: 1, music: 0 } },
];

// ── things ──
const mat = (color, x) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...x });
function sphere(r, paint, c = '#ffffff') { const g = new THREE.IcosahedronGeometry(r, 12), P = g.attributes.position, C = new Float32Array(P.count * 3), k = new THREE.Color(); for (let i = 0; i < P.count; i++) { k.set(paint(P.getX(i) / r, P.getY(i) / r, P.getZ(i) / r) || c); k.toArray(C, 3 * i); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return new THREE.Mesh(g, mat('#ffffff', { vertexColors: true, roughness: .55 })); }
const ICO = (() => { const t = 1.618, l = Math.hypot(1, t), o = []; for (const a of [-1, 1]) for (const b of [-t, t]) o.push([0, a, b], [a, b, 0], [b, 0, a]); return o.map(v => v.map(q => q / l)); })();
const rod = (r, c, r2 = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, 1, 10).translate(0, .5, 0), mat(c)); return m; };      // stands on its origin, one metre long
// one of each kind of thing people play with, for the picture that is drawn while the page loads
export const samples = () => [sphere(.1, () => null), rod(.01, '#ffffff')].map(o => { o.castShadow = o.receiveShadow = true; return o; }).concat(lenses());
const span = (m, a, b, l) => { const d = V().copy(b).sub(a), n = d.length() || 1; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.divideScalar(n)); m.scale.set(1, l || n, 1); };
const THINGS = {
  kick: () => sphere(.11, (x, y, z) => ICO.some(v => v[0] * x + v[1] * y + v[2] * z > .945) && '#1c1f22', '#f3f3ef'),
  dribble: () => sphere(.12, (x, y, z) => (Math.abs(x) < .035 || Math.abs(y) < .035 || Math.abs(Math.abs(z) - .62 + .25 * x * x) < .03) && '#2a1a12', '#c8672a'),
  toss: () => { const m = sphere(.088, (x, y, z) => (Math.abs(Math.abs(z) - .62) < .06 && '#eeeae0') || (y > .9 && Math.abs(z) < .4 && '#eeeae0'), '#7a3f22'); m.geometry.scale(1, 1, 1.65); return m; },
  bat: () => sphere(.04, () => null, '#f4f2ec'),
};

export class Scenes {
  constructor(W, scene, joints, pool) {
    this.w = W; this.scene = scene; this.J = joints; this.S = []; this.peds = []; this.few = W.q.low; this.pool = pool; this.R = this.few ? 62 : 95;
  }
  // finds the places once the lawns, walks and posts are known; keep = places already taken [x, z]
  place(keep = []) {
    const W = this.w, few = this.few, far = few ? 58 : 34;
    for (const d of LIST) {
      if (few && d.pc) continue;
      const s = { ...d, L: [], who: d.who }; if (d.pass) s.spots = [[0, -d.gap / 2, 0, null], [0, d.gap / 2, PI, null]]; if (d.k === 'bat') s.spots = [[0, 0, 0, null], [0, 0, 0, null]]; else if (few && d.few) s.spots = s.spots.slice(0, d.few); const free = (x, z) => keep.every(q => Math.hypot(q[0] - x, q[1] - z) > far);
      if (d.fix) [s.x, s.z] = d.fix; else if (d.wall) { if (!this.wall(s, d.wall)) continue; } else {
        let [x, z] = d.at; if (typeof x === 'string') { const b = W.d.buildings.find(b => b.id === x); if (!b) continue; x = b.c[0] + d.at[1]; z = -b.c[1] + d.at[2]; }
        const ok = (x, z) => (d.paved ? !W.grassAt(x, z) && !W.roadAt(x, z) && !W.onField(x, z, 1) : W.lawnAt(x, z, .9) && !W.onWalk(x, z, .5)) && !W.blocked(x, z, undefined, d.room || .8) && !W.under(x, z) && !(d.pass && W.tree?.low(x, z));
        // as far from the trees as the lawn allows: metres to the next trunk from everybody, and from the ground behind the second player, where the visitor's picture is taken
        const T = W.trees, trunk = (x, z, m) => { for (let i = 0; i < W.nt; i++) if (T[5 * i + 3] && Math.hypot(T[5 * i] - x, T[5 * i + 2] - z) < m) return true; return false; };
        find: for (const m of d.paved ? [0] : d.pass ? [8, 7, 6, 5, 4, 0] : [5, 4, 3, 0]) for (let r = 0; r < (m ? 50 : 85); r += 3) for (let i = 0; i < (r ? 16 : 1); i++) for (const turn of [0, 1.1, 2.2]) { const a = i * .3927 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!free(X, Z)) continue; s.x = X; s.z = Z; s.yaw = d.yaw + turn; const P = s.spots.map(q => this.at(s, q)); if (d.edge) for (let t = 0; t < 8; t++) P.push(this.at(s, [Math.sin(t * PI / 4) * d.edge, Math.cos(t * PI / 4) * d.edge])); if (d.pass) for (let t = -1; t <= 1; t += .2) P.push(this.at(s, [0, t * d.gap / 2 * 1.15])); if (P.every(([x, z]) => ok(x, z)) && (!m || !(d.pass ? [...P, ...[2, 4, 6].map(q => this.at(s, [0, d.gap / 2 + q]))] : P).some(([x, z]) => trunk(x, z, m))) && (!d.pass || !m || this.third(s))) { s.gapT = m; s.ok = true; break find; } } if (!s.ok) continue;
      }
      keep.push([s.x, s.z]); this.S.push(s);
    } return this;
  }
  at(s, [u, v]) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + u * c + v * n, s.z - u * n + v * c]; }
  // a stretch of outer wall with level ground in front
  wall(s, id) {
    const W = this.w, b = W.d.buildings.find(b => b.id === id); if (!b) return false; const R = b.ring, n = R.length / 2; let best = 0;
    for (let i = 0; i < n; i++) { const ax = R[2 * i], az = -R[2 * i + 1], j = (i + 1) % n, bx = R[2 * j], bz = -R[2 * j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 5 || l < best) continue; const mx = (ax + bx) / 2, mz = (az + bz) / 2; for (const q of [1, -1]) { const nx = -(bz - az) / l * q, nz = (bx - ax) / l * q, x = mx + nx * .72, z = mz + nz * .72; if (W.at(mx - nx * .5, mz - nz * .5) !== b || W.blocked(x, z, undefined, .3) || W.at(x + nx * 2, z + nz * 2) || W.under(x, z)) continue; best = l; s.x = x; s.z = z; s.yaw = Math.atan2(-nx, -nz); } } return best > 0;
  }
  async fill(s) {
    if (this.busy) return; this.busy = true;
    try {
      const M = await captured(), i = s.L.length, q = s.spots[i], J = this.J(), arms = this.arms ||= armsOf(J); let id = s.who[i % s.who.length]; if (this.few && !this.pool.includes(id) && s.who[0] !== 'Gardener_Male_01') { const free = this.pool.filter(k => !s.who.includes(k) && !s.L.some(q => q.p.id === k)); id = free[(i * 3 + this.S.indexOf(s) * 5) % free.length]; }
      const p = await Person.make(id, this.scene); await p.dress(i * 71 + this.S.indexOf(s) * 13 + 5, s.wear); p.root.visible = false; await fresh(p, this.scene); const [x, z] = this.at(s, q), a = { p, x, z, yaw: s.yaw + q[2], lag: q[4] || 0 }; p.pos.set(x, this.w.stand(x, z), z); p.yaw = a.yaw; p.clock = 0;
      const pose = (c, x = {}) => play(M[c], x), grip = (...L) => (p, k) => { for (const s of L) fist(p, J, s, k); };
      if (s.k === 'dribble' && !i) this.dribble(s, a, M, arms); else if (s.pass) { a.c = M[s.pass]; a.pose = pose(s.pass); } else if (s.k === 'bat') { a.c = M[i ? 'bat' : 'pitch']; a.pose = pose(i ? 'bat' : 'pitch', { then: i ? grip('L ', 'R ') : null }); }
      else if (q[3]) { p.pose = p.last = pose(q[3], { lag: a.lag, then: { sweep: grip('L ', 'R '), violin: grip('R '), wipe: null }[q[3]] }); p.poseK = 1; } else a.idle = true;
      s.L.push(a); if (s.L.length === this.need(s)) this.ready(s, J); else if (s.on) p.root.visible = !s.away;
    } catch (e) { console.warn(s.k, e); s.bad = true; } finally { this.busy = false; }
  }
  need(s) { return Math.min(s.core || 99, s.spots.length); }      // core = with this many it begins, the rest join in
  // enough of them are here: the things they use, and who begins
  ready(s, J) {
    const G = s.G = new THREE.Group(), add = (...L) => { for (const m of L) { m.castShadow = true; m.frustumCulled = false; G.add(m); } }; this.scene.add(G); if (THINGS[s.k]) add(s.ball = THINGS[s.k]());
    if (s.k === 'sweep') { add(s.rod = rod(.013, '#b08a55'), s.end = new THREE.Mesh(new THREE.BoxGeometry(.40, .09, .07), mat('#3b3f42'))); }
    if (s.k === 'wipe') add(s.cloth = new THREE.Mesh(new THREE.BoxGeometry(.17, .13, .02), mat('#e9d24a')));
    if (s.k === 'violin') { const b = new THREE.Group(), w = (g, c, y, z = 0) => { const m = new THREE.Mesh(g, mat(c, { roughness: .35 })); m.position.set(0, y, z); m.castShadow = true; b.add(m); }; for (const [r, y] of [[.082, .09], [.056, .18], [.070, .26]]) w(new THREE.CylinderGeometry(r, r, .038, 20).rotateX(PI / 2), '#8a431c', y); w(new THREE.BoxGeometry(.024, .30, .018), '#17120f', .37, .024); w(new THREE.BoxGeometry(.045, .012, .035), '#d8b98a', .16, .03); w(new THREE.BoxGeometry(.020, .10, .028), '#6d3415', .54); s.fiddle = b; G.add(b); add(s.bow = rod(.005, '#3a2015')); }
    if (s.k === 'bat') { add(s.rod = rod(.013, '#c79a5e', .033)); this.diamond(s); }
    if (s.pass) { const [a, b] = s.L, face = (q, o) => { q.yaw = Math.atan2(o.x - q.x, o.z - q.z) - q.c.aim; q.look = q.yaw + q.c.aim; }; face(a, b); face(b, a); for (const q of s.L) { q.in = this.touch(s, q, q.c.hit[0], J); q.base = { x: q.in.x - q.x, y: q.in.y - this.w.stand(q.x, q.z), z: q.in.z - q.z, yaw: q.yaw }; q.start = 1e9; } }
    s.t = 0; s.fresh = true;
  }
  diamond(s) {      // pitcher on the mound, batter beside the plate
    const [p, b] = s.L, a = -1.0139, dx = Math.cos(a), dz = -Math.sin(a), hx = s.x, hz = s.z; p.x = hx + dx * 18.2; p.z = hz + dz * 18.2; p.yaw = Math.atan2(-dx, -dz) - p.c.aim; b.yaw = Math.atan2(-dz, dx); b.x = hx - Math.sin(b.yaw) * .82; b.z = hz - Math.cos(b.yaw) * .82; s.out = [dx, dz]; s.plate = V(hx + dx * .25, this.w.stand(hx, hz) + .95, hz + dz * .25);
    for (const q of s.L) { q.look = q.yaw; q.p.pos.set(q.x, this.w.stand(q.x, q.z), q.z); q.p.yaw = q.yaw; q.start = 1e9; }
  }
  // where the ball meets this person: the pose is set for that moment, read, and taken off again
  touch(s, q, u, J) { const p = q.p; p.pos.set(q.x, this.w.stand(q.x, q.z), q.z); p.yaw = q.yaw; p.pose = p.last = q.pose; p.poseK = 1; p.clock = u; p.update(0); const o = s.pass === 'kick' ? this.toe(q, J) : this.palms(q); p.pose = null; p.poseK = 0; return o; }
  toe(q, J) { const o = V().copy(q.p.p[J['R Toe0']]).applyMatrix4(q.p.root.matrixWorld); o.x += Math.sin(q.look) * .19; o.z += Math.cos(q.look) * .19; o.y = this.w.stand(o.x, o.z) + .11; return o; }
  palms(q) { const a = q.p.handAt(V()), b = q.p.handAt(V(), true); return a.add(b).multiplyScalar(.5).add(V(Math.sin(q.look) * .09, .01, Math.cos(q.look) * .09)); }
  palm(q, left, d = .1) { const J = this.J(), s = left ? 'L ' : 'R ', h = V().copy(q.p.p[J[s + 'Hand']]), e = V().copy(q.p.p[J[s + 'Forearm']]); return h.add(V().copy(h).sub(e).normalize().multiplyScalar(d)).applyMatrix4(q.p.root.matrixWorld); }
  // the height of the hand over one round of the clip says when the ball is in it: from its lowest point the ball is on its way to the ground and back
  dribble(s, a, M, arms) {
    const p = a.p, c = M.dribble, pose = play(c, { arms }), n = 60, y = []; p.pose = p.last = pose; p.poseK = 1; for (let i = 0; i < n; i++) { p.clock = c.T * i / n; p.update(0); y.push(p.handAt(V()).y); }
    const low = [], w = Math.round(.26 / c.T * n); for (let i = 0; i < n; i++) if (Array.from({ length: 2 * w + 1 }, (_, k) => y[(i + k - w + n) % n]).every(v => v >= y[i])) if (!low.length || i - low[low.length - 1] > w) low.push(i); a.low = low.map(i => i / n * c.T); a.T = c.T;
  }
  update(time, dt, P, cam) {
    const h = this.w.hour ?? 14, fair = !/rain|snow|drizzle/.test(this.w.weather || ''); this.peds.length = 0;
    for (const s of this.S) {
      const d = Math.hypot(s.x - P.x, s.z - P.z), on = !s.bad && fair && d < this.R + (s.on ? 8 : 0) && this.open(s, h); if (on && s.L.length < s.spots.length) this.fill(s); const go = on && s.L.length >= this.need(s) && s.G; if (s.on !== !!go) { s.on = !!go; s.fresh = true; for (const q of s.L) q.p.root.visible = !!go; if (s.G) s.G.visible = !!go; } if (!go) continue;
      const away = cam && (s.x - cam.position.x) * cam.dx + (s.z - cam.position.z) * cam.dz < -14, D = Math.min(dt, .1); s.t += D; for (const q of s.L) this.peds.push(q.p.pos); if (s.away !== away) { s.away = away; for (const q of s.L) q.p.root.visible = !away; s.G.visible = !away; } if (away) continue;
      if (s.bench) this.stroll(s.L[1], s.bench, s.L[0].p.pos, D); if (s.paused) this.turn(s.L[0], s.t, D); else if (s.pass) this.passing(s, D); else if (s.k === 'bat') this.batting(s, D);
      for (const q of s.L) { const p = q.p; if (!s.pass && s.k !== 'bat') p.clock = s.t; if (q.idle) this.watch(s, q, D); p.mesh.castShadow = d < 45; p.update(D); } this.things(s, D);
    }
  }
  open(s, h) { return s.hours.some(([a, b]) => h > a && h < b); }
  // the two at the ball; a visitor can stand in for the second (joinin.js)
  two(s) { return [s.L[0], s.guest || s.L[1]]; }
  // somebody whose place is taken walks to a spot beside it and watches
  stroll(q, [x, z], look, D) { const p = q.p, dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz), go = d > .15; p.pose = null; p.lookAt = look; p.speed += ((go ? Math.min(1.5, d * 2 + .3) : 0) - p.speed) * Math.min(1, D * 8); p.yaw += ang((go ? Math.atan2(dx, dz) : Math.atan2(look.x - p.pos.x, look.z - p.pos.z)) - p.yaw) * Math.min(1, D * 6); if (go) { const m = Math.min(d, p.speed * D); p.pos.x += dx / d * m; p.pos.z += dz / d * m; } else if (p.speed < .1) p.speed = 0; p.pos.y = this.w.stand(p.pos.x, p.pos.z); }
  watch(s, q, D) { const p = q.p, m = s.L[0].p; p.lookAt = m.pos; p.idle = s.k === 'violin' ? 'listen' : 'idle'; if ((s.k === 'break' || s.k === 'violin') && !p.act && Math.random() < D * (s.k === 'break' ? .22 : .04)) p.do(s.k === 'break' && Math.random() < .25 ? 'cheer' : 'clap'); }
  // one person's turn with a clip that is played once: play it, step out of it where it ended, walk back
  turn(q, t, D) {
    const p = q.p, u = t - q.start, T = q.c.T; if (u >= 0 && u < T) { p.pose = p.last = q.pose; p.clock = u; p.speed = 0; p.pos.x = q.x; p.pos.z = q.z; p.yaw += ang(q.yaw - p.yaw) * Math.min(1, D * 9); q.end = null; return; }
    if (u >= T && u < 1e8 && !q.end) { const c = q.c, i = (c.frames - 1) * 3, h = p.a.hip * (p.size || 1), a = c.P[i] * h, b = c.P[i + 2] * h; p.pose = null; p.clock = T; q.end = [Math.cos(q.yaw) * a + Math.sin(q.yaw) * b, -Math.sin(q.yaw) * a + Math.cos(q.yaw) * b]; q.back = false; }
    if (q.end && !q.back) { const k = 1 - p.poseK; p.pos.x = q.x + q.end[0] * k; p.pos.z = q.z + q.end[1] * k; if (p.poseK < .02) q.back = true; return; }
    const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); if (d > .12 && q.end) { p.speed += (Math.min(1.7, d * 3 + .3) - p.speed) * Math.min(1, D * 8); p.yaw += ang(Math.atan2(dx, dz) - p.yaw) * Math.min(1, D * 8); const m = Math.min(d, p.speed * D); p.pos.x += dx / d * m; p.pos.z += dz / d * m; } else { p.speed *= Math.max(0, 1 - D * 9); if (p.speed < .1) p.speed = 0; p.yaw += ang(q.yaw - p.yaw) * Math.min(1, D * 5); } p.pos.y = this.w.stand(p.pos.x, p.pos.z);
  }
  // the ones at the ball: two, or three when a visitor stands with them
  round(s) { const g = s.guest; return g?.third ? [s.L[0], s.L[1], g] : this.two(s); }
  // a third place, about as far from both as they are from each other, with a free line to each; null if there is none
  third(s) {
    const W = this.w, T = W.trees, g = s.gap; for (const m of [5, 3.5, 2]) for (const h of [.95, .85, .72, .6]) for (const u of [1, -1]) {
      const [x, z] = this.at(s, [u * h * g, 0]); if (W.blocked(x, z, undefined, .8) || W.at(x, z) || W.roadAt(x, z) || W.under(x, z)) continue; let bad = false; for (let i = 0; i < W.nt && !bad; i++) bad = T[5 * i + 3] && Math.hypot(T[5 * i] - x, T[5 * i + 2] - z) < m;
      for (const q of s.spots) { const [a, b] = this.at(s, q); for (let k = 0; k < 1 && !bad; k += .1) { const X = x + (a - x) * k, Z = z + (b - z) * k; bad = W.blocked(X, Z, undefined, .3) || W.tree?.low(X, Z); } } if (!bad) return [x, z];
    } return null;
  }
  // turns a player towards another one; the place where the ball meets them turns along
  aim(q, o) { const b = q.base, e = q.yaw = Math.atan2(o.x - q.x, o.z - q.z) - q.c.aim, d = e - b.yaw, c = Math.cos(d), n = Math.sin(d); q.look = e + q.c.aim; q.in = V(q.x + b.x * c + b.z * n, this.w.stand(q.x, q.z) + b.y, q.z - b.x * n + b.z * c); }
  // who gets the ball next: the visitor's own choice; the others mostly pass it on round
  next(s, q, from) { const L = this.round(s).filter(o => o !== q), g = s.guest; if (q.guest && L.includes(q.choice)) return q.choice; if (L.length < 2) return L[0]; if (g?.third && !g.got && q !== g) return g; const on = L.find(o => o !== from) || L[0]; return q.guest || Math.random() < .65 ? on : from || on; }
  // the visitor is gone: the two go on, with the ball back in the first one's hands if it was on its way to the visitor or held there
  leave(s) { const g = s.guest; s.guest = null; s.onpass = null; if (s.has === g || s.fly?.o === g) s.soft = true; }
  passing(s, D) {
    const P = this.round(s), [a] = P, kick = s.pass === 'kick', B = s.ball, t = s.t, go = () => { a.start = kick ? t + .1 : t - a.c.hit[0] - .15; for (const q of P) { q.done = false; q.end = null; } };
    if (s.soft || s.fresh) { for (const q of P) { q.start = 1e9; if (s.soft) { q.p.pose = null; q.end = [0, 0]; q.back = true; } else { q.p.pos.x = q.x; q.p.pos.z = q.z; } q.to = null; } a.to = this.next(s, a); this.aim(a, a.to); for (const q of P) if (q !== a) { q.to = this.next(s, q, a); this.aim(q, kick ? q.to : a); } s.fly = null; s.has = kick ? null : a; if (kick) B.position.copy(a.in); s.wait = s.soft ? 1.6 : kick ? .7 : 0; s.soft = s.fresh = false; if (!s.wait) go(); }
    if (s.wait > 0) { s.wait -= D; for (const q of P) { q.p.lookAt = B.position; this.turn(q, t, D); } if (s.wait <= 0) go(); return; }
    for (const q of P) {
      const h = q.c.hit, u = t - q.start, mine = s.has === q || q.start < 1e8 && !q.done; q.p.lookAt = B.position;
      if (!P.includes(q.to) || q.to === q) { q.to = this.next(s, q); if (mine) this.aim(q, q.to); }
      if (q.guest && P.includes(q.choice) && q.choice !== q.to && !(mine && u > (h[1] ?? h[0]) - .3)) { q.to = q.choice; if (kick ? mine : s.has === q) this.aim(q, q.to); }
      this.turn(q, t, D);
      if (u >= (h[1] ?? h[0]) && !q.done && u < q.c.T) { const o = q.to; q.done = true; s.has = null; o.to = this.next(s, o, q); this.aim(o, kick ? o.to : q); s.fly = { a: B.position.clone(), b: o.in.clone(), o, t: 0 }; o.start = t + s.F - o.c.hit[0]; o.done = false; if (o.guest) o.got = true; if (q.guest) s.onpass?.(); }
    }
    if (s.fly) {
      const f = s.fly; f.t += D; f.b.lerp(f.o.in, Math.min(1, D * 8)); const u = Math.min(1, f.t / s.F), l = Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z), e = kick ? u * (1.45 - .45 * u) : u; B.position.lerpVectors(f.a, f.b, e); const dir = V((f.b.x - f.a.x) / l, 0, (f.b.z - f.a.z) / l);
      if (kick) { B.position.y = this.w.stand(B.position.x, B.position.z) + .11; B.quaternion.premultiply(Q1.setFromAxisAngle(V(dir.z, 0, -dir.x), l / s.F * (1.45 - .9 * u) * D / .11)); } else { B.position.y += Math.sin(u * PI) * l * .085; dir.y = Math.cos(u * PI) * .27; B.quaternion.setFromUnitVectors(V(0, 0, 1), dir.normalize()).multiply(Q1.setFromAxisAngle(V(0, 0, 1), f.t * 40)); }
      if (u >= 1) { s.has = kick ? null : f.o; if (!kick) this.aim(f.o, f.o.to); s.fly = null; s.got = 0; }
    }
  }
  batting(s, D) {
    const [p, b] = this.two(s), G = b.guest, B = s.ball, t = s.t, F = G ? .95 : .56, r = p.c.hit[0]; if (s.fresh || s.soft || t > p.start + (G ? 7.5 : 10.5)) { s.fresh = s.soft = false; s.swung = s.told = false; s.good = !G; p.start = t + 1.2; b.start = G ? 1e9 : p.start + r + F - b.c.hit[0]; s.fly = null; s.hit = Math.random() * .7 - .35; s.up = .12 + Math.random() * .4; }
    for (const q of [p, b]) { if (G && q === b && !s.swung) this.stance(q, D); else this.turn(q, t, D); q.p.lookAt = q === p ? b.p.pos : p.p.pos; } const u = t - p.start; if (u < r) return; if (!s.fly) s.fly = B.position.clone(); const w = u - r;
    if (G && !s.told && w > F + .16) { s.told = true; s.good = s.swung && Math.abs(b.start + b.c.hit[0] - p.start - r - F) < .16; s.onhit?.(s.good); }
    if (w < F) { B.position.lerpVectors(s.fly, s.plate, w / F); B.position.y += Math.sin(w / F * PI) * .25; } else if (G && !s.good && (s.told || !s.swung || Math.abs(b.start + b.c.hit[0] - p.start - r - F) >= .16)) { const v = w - F, [x, z] = s.out; B.position.set(s.plate.x - x * 17 * v, Math.max(this.w.stand(s.plate.x, s.plate.z) + .04, s.plate.y - 1.2 * v - 4.9 * v * v), s.plate.z - z * 17 * v); if (v > .22) B.position.x = s.plate.x - x * 3.7, B.position.z = s.plate.z - z * 3.7; } else { const v = w - F, c = Math.cos(s.hit), n = Math.sin(s.hit), [x, z] = s.out, g = 25 * (1 - .10 * Math.min(v, 3)); B.position.set(s.plate.x + (x * c - z * n) * g * v, 0, s.plate.z + (x * n + z * c) * g * v); B.position.y = Math.max(this.w.stand(B.position.x, B.position.z) + .04, s.plate.y + s.up * 26 * v - 4.9 * v * v); } B.visible = w < F + 3.4;
  }
  // waiting for the pitch with the bat up
  stance(q, D) { const p = q.p; p.pose = p.last = q.pose; p.clock = q.c.hit[0] - .62; p.speed = 0; p.pos.x = q.x; p.pos.z = q.z; p.yaw += ang(q.yaw - p.yaw) * Math.min(1, D * 9); p.pos.y = this.w.stand(q.x, q.z); q.end = null; }
  things(s, D) {
    const [q] = s.L, B = s.ball;
    if (s.has) { const o = this.palms(s.has), u = s.t - s.has.start, h = s.has.c.hit; if (u > h[1] - .55) o.lerp(this.palm(s.has, true, .11), Math.min(1, (u - h[1] + .55) * 4)); s.got = Math.min(1, (s.got ?? 1) + D * 9); B.position.lerp(o, s.got); B.quaternion.slerp(Q1.setFromAxisAngle(UP, s.has.look + .9), .2); }
    if (s.k === 'bat' && !s.paused) { const b = this.two(s)[1], u = s.t - s.L[0].start; if (u < s.L[0].c.hit[0]) { B.visible = true; B.position.copy(this.palm(s.L[0], false, .1)); } const l = this.palm(b, true, .07), r = this.palm(b, false, .07), d = V().copy(r).sub(l); if (d.length() > .28 || d.length() < .02) d.set(0, 1, 0); const f = V().copy(b.p.p[this.J()['R Hand']]).sub(b.p.p[this.J()['R Forearm']]).normalize().transformDirection(b.p.root.matrixWorld); d.normalize().addScaledVector(f, .55).addScaledVector(UP, b.p.poseK > .5 ? .25 : 1).normalize(); s.dir = s.dir ? s.dir.lerp(d, Math.min(1, D * 22)).normalize() : d; const e = V().copy(l).addScaledVector(s.dir, .84); l.addScaledVector(s.dir, -.06); span(s.rod, l, e); }
    if (s.k === 'dribble') { const h = q.p.handAt(V()), y = Math.sin(q.p.yaw), c = Math.cos(q.p.yaw), top = V(h.x + y * .06, h.y - .13, h.z + c * .06), T = .44, u = s.t % q.T, g = q.low.map(l => ((u - l) % q.T + q.T) % q.T).sort((a, b) => a - b)[0] ?? 9, f = this.w.stand(h.x, h.z) + .12; if (g < T) { const k = g / T, e = Math.abs(2 * k - 1); top.y = f + (top.y - f) * (1 - (1 - e) * (1 + .35 * e)); } B.position.copy(top); B.quaternion.multiply(Q1.setFromAxisAngle(V(1, 0, 0), D * 3)); }
    if (s.k === 'sweep') { let a = this.palm(q, true, .06), b = this.palm(q, false, .06); if (a.y < b.y) [a, b] = [b, a]; const d = V().copy(b).sub(a).normalize(); d.y = Math.min(d.y, -.62); d.normalize(); s.dir = s.dir ? s.dir.lerp(d, Math.min(1, D * 9)).normalize() : d; const f = this.w.stand(b.x, b.z) + .06, g = V().copy(b).addScaledVector(s.dir, (b.y - f) / Math.max(.4, -s.dir.y)), t = V().copy(b).addScaledVector(s.dir, -.62); span(s.rod, g, t); s.end.position.copy(g); s.end.position.y -= .015; s.end.rotation.y = Math.atan2(s.dir.x, s.dir.z); }
    if (s.k === 'wipe') { s.cloth.position.copy(this.palm(q, false, .11)); s.cloth.rotation.y = q.p.yaw; }
    if (s.k === 'violin') { const J = this.J(), m = q.p.root.matrixWorld, n = V().copy(q.p.p[J.Head]), l = this.palm(q, true, .05), chin = V().copy(q.p.p[J.Neck]).lerp(q.p.p[J['L UpperArm']], .42); chin.y = n.y - .035; chin.z += .07; chin.applyMatrix4(m); const y = V().copy(l).sub(chin).normalize(), x = V().crossVectors(y, UP).normalize(), z = V().crossVectors(x, y); s.fiddle.matrixAutoUpdate = false; s.fiddle.matrix.makeBasis(x, y, z).setPosition(chin); const br = V().copy(chin).addScaledVector(y, .20).addScaledVector(z, .055), r = this.palm(q, false, .07), d = V().copy(br).sub(r).normalize(); span(s.bow, r, V().copy(r).addScaledVector(d, .72)); }
  }
}
