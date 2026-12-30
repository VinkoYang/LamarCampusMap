// Feet on stairs: the body goes up a smooth slope, each foot picks a tread where the whole shoe fits, is lifted over the edges
// on the way there and stays where it was put, also when the walker stops. Works on any stair that treads.js knows: the raised
// entrances of covered.js outdoors, and the stairs inside a building that answers for its steps.
// Walking takes one tread a step, running two. The hips follow the feet up, as on level ground, and go no more than 5 cm lower to
// reach; a back leg that is still too short lifts its heel instead of dragging the body down into a lunge.
import * as THREE from 'three';
import { stepAt, inRoom } from './treads.js';
import { soles, solePoints } from './soles.js';

const G = {}, V = () => new THREE.Vector3(), fr = v => ((v % 1) + 1) % 1, sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
const QF = new THREE.Quaternion(), QI = new THREE.Quaternion(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), PTS = [], TOE = .24, HEEL = .06, CLEAR = .015, SINK = .05;
// when does each foot land and lift in this clip, and how does the foot lie when it is flat on the ground in the middle of its step
function gait(p, J, name) {
  if (G[name]) return G[name]; const g = { L: [-9, 0, 9, 0], R: [-9, 0, 9, 0], ank: 9 };
  for (let i = 0; i < 60; i++) { p.acc = 0; p.sample(name, i / 60, 1); p.fk(); for (const s of ['L', 'R']) { const q = p.p[J[s + ' Foot']], e = g[s], z = q.z - p.hip.z; if (z > e[0]) { e[0] = z; e[1] = i / 60; } if (z < e[2]) { e[2] = z; e[3] = i / 60; } g.ank = Math.min(g.ank, q.y); } }
  for (const s of ['L', 'R']) { const td = g[s][1], lo = g[s][3], sw = fr(td - lo); p.acc = 0; p.sample(name, td + (1 - sw) / 2, 1); p.fk(); g[s] = { td, lo, sw, flat: p.w[J[s + ' Foot']].clone() }; } return G[name] = g;
}
// the same, worked out once without disturbing the pose this person is in
const gaitOf = (p, J, name) => G[name] || (() => { const q = p.q.map(a => a.clone()), h = p.hip.clone(), a = p.acc, r = gait(p, J, name); q.forEach((a, i) => p.q[i].copy(a)); p.hip.copy(h); p.acc = a; p.fk(); return r; })();
// which feet are on the ground in the walk or run this person is in now: both when standing
export function stance(p, J) {
  if (p.speed <= .15 || !p.a.names) return { L: true, R: true }; const run = (p.layers.run || 0) > (p.layers.walk || 0), g = gaitOf(p, J, p.a.names[run ? 'run' : 'walk']), ph = fr(p.phase);
  return { L: fr(ph - g.L.lo) >= g.L.sw, R: fr(ph - g.R.lo) >= g.R.sw };
}
// the stair under or just ahead of this person, and how long one full stride (two steps) is on it. One who does not place the feet is lifted
export function stair(p, W) {
  const ok = !p.flat && !p.pose && p.poseK < .02, s = p.careful && ok ? stepAt(W, p.pos.x, p.pos.z, p.pos.y, .7, inRoom(p)) : null; p.stair = s; if (!s) { p.lifting = ok && !p.careful && !p.hop && !!stepAt(W, p.pos.x, p.pos.z, p.pos.y, .5, inRoom(p)); return 0; }
  if (s.n < -.35 || s.n > s.p.run * s.p.k + .35) return 0; const c = Math.max(.55, Math.abs(Math.sin(p.yaw) * s.p.uy + Math.cos(p.yaw) * s.p.ux));
  p.bound = p.speed > 1.45 ? 2 : 1; return 2 * s.p.run * p.bound / c;
}
// where the ankle goes so the shoe stands on one tread: clear of the riser on the high side, toe or heel may hang over the nosing.
// a = cosine between the way the foot points and the way down the flight (negative going up)
function fit(s, x, z, a, S, L0) {
  const P = s.p, dx = x - P.ax, dy = -z - P.ay, n = dx * P.uy - dy * P.ux - P.n1, L = P.run * P.k; let t = n;
  if (n > 0 && n < L) { const i = Math.floor(n / P.run), back = i * P.run + CLEAR + (a < 0 ? L0?.toe || TOE : L0?.heel || HEEL) * Math.abs(a) * S; t = Math.min(back + .02, (i + 1) * P.run - .03); }
  else if (n <= 0) t = Math.min(n, -.15); else t = Math.max(n, L + .15); return [x + P.uy * (t - n), z + P.ux * (t - n)];
}
export function climb(p, J, W, dt, name, stride) {
  const s = p.stair || p.stair0, k = p.ck = Math.max(0, Math.min(1, (p.ck || 0) + (p.stair ? dt : -dt) * 6)); if (p.stair) p.stair0 = p.stair; if (!k || !s) { p.ft = null; p.base = 0; return; }
  const g = gaitOf(p, J, name);
  const L0 = soles(p.a, J), c = Math.cos(p.yaw), n = Math.sin(p.yaw), S = p.size || 1, go = p.speed > .15, ph = fr(p.phase), H = s.H, P = p.pos, Q = s.p, down = n * Q.uy + c * Q.ux, T = [];
  const world = (b, o) => [P.x + ((b.x + o.x) * c + (b.z + o.z) * n) * S, P.z + (-(b.x + o.x) * n + (b.z + o.z) * c) * S];      // a point of the body frame, on the walk
  for (const [f, m] of [['L', 1], ['R', -1]]) {
    const j = J[f + ' Foot'], a = p.p[j], F = (p.ft ||= {})[f] ||= { x: P.x + (a.x * c + a.z * n) * S, z: P.z + (-a.x * n + a.z * c) * S, lift: 0 }; F.y ??= H(F.x, F.z);
    if (go) {
      const e = g[f], q = fr(ph - e.lo); if (q < e.sw) {
        const u = q / e.sw; if (!F.sw) { F.sw = true; F.a = [F.x, F.y, F.z]; } const d = (e.sw - q) * stride + (1 - e.sw) * stride * .5, [bx, bz] = fit(s, P.x + n * d + c * .085 * m * S, P.z + c * d - n * .085 * m * S, down, S, L0), by = H(bx, bz), w = sm(u);
        F.x = F.a[0] + (bx - F.a[0]) * w; F.z = F.a[2] + (bz - F.a[2]) * w; F.y = F.a[1] + (by - F.a[1]) * (by > F.a[1] ? sm(u * 1.6) : sm((u - .3) / .7)); F.lift = Math.sin(Math.PI * u); F.b = [bx, by, bz];
      } else { if (F.sw) { F.sw = false; if (F.b) [F.x, F.y, F.z] = F.b; } F.lift = 0; if (Math.hypot(F.x - P.x, F.z - P.z) > .75) { [F.x, F.z] = fit(s, P.x + c * .085 * m * S, P.z - n * .085 * m * S, down, S, L0); F.y = H(F.x, F.z); } }
    } else { F.sw = false; F.lift = 0; const far = Math.hypot(F.x - P.x, F.z - P.z) > .34, [bx, bz] = far ? fit(s, P.x + c * .09 * m * S, P.z - n * .09 * m * S, down, S, L0) : fit(s, F.x, F.z, down, S, L0), e = Math.min(1, dt * 9); F.x += (bx - F.x) * e; F.z += (bz - F.z) * e; F.y += (H(F.x, F.z) - F.y) * Math.min(1, dt * 14); }
    // the foot: as the clip has it while it stands, nearly flat while it swings, so the toe does not scrape the nosing
    const wf = p.w[j].clone(); if (F.sw) wf.slerp(g[f].flat, .7);
    const wx = (F.x - P.x) / S, wz = (F.z - P.z) / S; T.push({ f, m, j, F, wf, t: V().set(wx * c - wz * n, 0, wx * n + wz * c), clip: p.w[j].clone() });
  }
  // the hips ride on the two feet as on level ground (walking down, more on the lower one. Going down ahead of the landing foot was tried: it looks like a crouch, so a front foot may hang a few cm for a few frames), then go down no more than 5 cm if a leg cannot reach
  const ya = T[0].F.y, yb = T[1].F.y, lo = Math.min(ya, yb), base = (down > 0 && p.bound < 2 ? (lo * 3 + ya + yb) / 5 : (ya + yb) / 2) - P.y; p.base = (p.base ?? base) + (base - (p.base ?? base)) * Math.min(1, dt * 10); p.hip.y += p.base / S * k; p.fk();
  // lean a little into the climb, less on the way down. Before the legs: the thighs hang from the spine
  const lean = (down < 0 ? .13 : .05) * k * Math.min(1, p.speed / .5); if (lean > .005) { p.twist('Spine', 1, 0, 0, lean); p.twist('Neck', 1, 0, 0, -lean * .6); }
  const reach = o => { const h = p.p[J[o.f + ' Thigh']], L = (p.a.off[J[o.f + ' Calf']].length() + p.a.off[o.j].length()) * .985; return o.t.distanceTo(h) - L; };
  // the ankle as high as it must be for no point of the sole to go into the step, and lifted while the foot swings
  const place = o => { const pts = solePoints(p, J, o.f, o.wf, p.q[J[o.f + ' Toe0']] || QI, PTS); let y = -9; if (pts) for (const v of pts) { const [x, z] = world(o.t, v), h = o.F.sw ? Math.max(H(x, z), H(x + n * .05, z + c * .05), H(x - n * .05, z - c * .05)) : H(x, z); y = Math.max(y, (h - P.y) / S - v.y); } else y = (o.F.y - P.y) / S + g.ank; o.t.y = y + (o.F.sw ? .012 + (.04 + (o.F.b && o.F.b[1] > o.F.a[1] + .02 ? .05 : 0)) * o.F.lift : 0); };
  for (const o of T) place(o);
  const extra = Math.max(0, Math.min(SINK, ...T.map(reach))) * k; if (extra > .001) { p.hip.y -= extra; p.fk(); }
  for (const o of T) { const d = reach(o); if (d > .004 && !o.F.sw) { AX.copy(p.a.off[J[o.f + ' Toe0']] || UP).applyQuaternion(o.wf).setY(0); AX.crossVectors(UP, AX.normalize()).normalize(); o.wf.premultiply(QF.setFromAxisAngle(AX, Math.asin(Math.min(.5, d / (TOE * S))))); place(o); } }      // heel up, toe stays
  // still too far: the foot comes off the step toward the body, never through it
  for (const o of T) { const d = reach(o); if (d > .002) { const h = p.p[J[o.f + ' Thigh']], y = o.t.y; o.t.sub(h).multiplyScalar(1 - d / o.t.length()).add(h); const c = o.t.y; place(o); o.t.y = Math.max(o.t.y, c); } }
  for (const o of T) { o.t.lerpVectors(p.p[o.j], o.t, k); o.wf.slerp(o.clip, 1 - k).normalize(); p.ik(o.f + ' Thigh', o.f + ' Calf', o.f + ' Foot', o.t.x, o.t.y, o.t.z, .06 * o.m, 0, 1, 1); p.keep(o.f + ' Foot', o.wf); }
}
// One who walks a stair without placing the feet: the whole body goes up until no point of either shoe, as the clip has it, is in a step
export function settle(p, J, W) {
  const P = p.pos, s = stepAt(W, P.x, P.z, P.y, .5, inRoom(p)); if (!s) return; const c = Math.cos(p.yaw), n = Math.sin(p.yaw), S = p.size || 1; let up = 0;
  for (const f of ['L', 'R']) { const j = J[f + ' Foot'], a = p.p[j], pts = solePoints(p, J, f, p.w[j], p.q[J[f + ' Toe0']] || QI, PTS); if (!pts) continue;
    for (const v of pts) { const x = a.x + v.x, z = a.z + v.z; up = Math.max(up, s.H(P.x + (x * c + z * n) * S, P.z + (-x * n + z * c) * S) - (P.y + (a.y + v.y) * S)); } }
  P.y += up;
}
