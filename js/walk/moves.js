// Movement captured from real people: CMU Graphics Lab Motion Capture Database, turned into our skeleton by tools/build_moves.py. Loaded when somebody nearby first needs it.
import * as THREE from 'three';
import { file } from './load.js';

const sets = {}; const Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), A = new THREE.Vector3();
export const captured = (set = 'moves') => sets[set] ||= Promise.all([file(`data/walk/people/${set}.json`, 'json'), file(`data/walk/people/${set}.bin`, 'arrayBuffer')]).then(([m, b]) => {
  const W = m.joints.length * 4, M = {}, R = new Float32Array(b, 0, m.clips[0].at / 4), rest = Array.from({ length: R.length / 4 }, (_, j) => new THREE.Quaternion().fromArray(R, 4 * j)), at = new Int16Array(rest.length).fill(-1); m.joints.forEach((j, i) => { at[j] = i * 4; });
  for (const c of m.clips) M[c.name] = { ...c, W, rest, at, T: (c.frames - 1) / c.fps, P: new Float32Array(b, c.at, c.frames * 3), Q: new Int16Array(b, c.at + c.frames * 12, c.frames * W) }; if (M.shake) M.shake.gap -= .06; return M;      // a little nearer than they were, so that short arms reach too
}).catch(e => { sets[set] = null; throw e; });

// A pose for Person: the clip at p.clock seconds. lag = seconds behind the others, rate = a touch slower or faster, arms = only the arms, over whatever the legs do, then(p, k) = a last touch such as closing the hands
export function play(c, { lag = 0, rate = 1, arms = null, then = null } = {}) {
  const n = c.frames, { P, Q, W, rest, at } = c;
  return (p, k) => {
    let f = (p.clock * rate - lag) * c.fps; f = c.once ? Math.max(0, Math.min(n - 1.001, f)) : ((f % (n - 1)) + n - 1) % (n - 1); const i = f | 0; f -= i; const a = i * W, b = a + W, h = p.a.hip, on = j => (P[3 * i + j] + (P[3 * i + 3 + j] - P[3 * i + j]) * f) * h;
    if (!arms) p.hip.lerp(A.set(on(0), on(1), on(2)), k);
    for (let j = 0; j < rest.length; j++) {
      if (arms && !arms.has(j)) continue; const o = at[j]; if (o < 0) { p.q[j].slerp(rest[j], k); continue; }
      Qa.fromArray(Q, a + o); Qb.fromArray(Q, b + o); if (Qa.dot(Qb) < 0) Qb.set(-Qb.x, -Qb.y, -Qb.z, -Qb.w); Qa.set(Qa.x + (Qb.x - Qa.x) * f, Qa.y + (Qb.y - Qa.y) * f, Qa.z + (Qb.z - Qa.z) * f, Qa.w + (Qb.w - Qa.w) * f).normalize(); p.q[j].slerp(Qa, k);
    }
    p.fk(); then?.(p, k);
  };
}
// all joints that hang from a shoulder
export const armsOf = J => new Set(Object.keys(J).filter(n => /^[LR] (Clavicle|UpperArm|Forearm|Hand|Finger)/.test(n)).map(n => J[n]));
// fingers closed round something: s = 'L ' or 'R '
export function fist(p, J, s, k) {
  const h = p.p[J[s + 'Hand']], x = h.x - p.p[J[s + 'Forearm']].x, y = h.y - p.p[J[s + 'Forearm']].y, z = h.z - p.p[J[s + 'Forearm']].z, l = Math.hypot(x, y, z) || 1, m = s === 'L ' ? -1 : 1;
  for (const f of ['1', '2', '3', '4']) { const a = s + 'Finger' + f; p.aim(a, a + '1', x / l + .45 * m, y / l - .25, z / l, k); p.aim(a + '1', a + '2', -x / l + .5 * m, -y / l - .2, -z / l + .15, k); }
}
// ── hands ──
const F = new THREE.Vector3(), U = new THREE.Vector3(), N = new THREE.Vector3(), Fl = new THREE.Vector3(), Ul = new THREE.Vector3(), Nl = new THREE.Vector3(), Ma = new THREE.Matrix4(), Mb = new THREE.Matrix4();
// a hand at a place in the body frame: wrist at (x, y, z), fingers along f, thumb side toward u, the fingers bent by c (0 straight, 1 closed)
export function hand(p, J, s, [x, y, z], f, u, k, c = 0) {
  const m = s === 'L ' ? 1 : -1, h = J[s + 'Hand'], o = p.a.off; p.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', x, y, z, .8 * m, -1, -.25, k);
  const basis = (M, F, U, N) => { F.normalize(); U.addScaledVector(F, -U.dot(F)).normalize(); N.crossVectors(U, F); return M.makeBasis(F, U, N); };
  basis(Ma, F.fromArray(f), U.fromArray(u), N); basis(Mb, Fl.copy(o[J[s + 'Finger2']]), Ul.copy(o[J[s + 'Finger1']]).sub(o[J[s + 'Finger4']]), Nl); Qa.setFromRotationMatrix(Ma.multiply(Mb.transpose())); p.keep(s + 'Hand', Qb.copy(p.w[h]).slerp(Qa, k).clone());
  const n = -m, a = 1 - .55 * c, b = .8 * c, d = 1 - 1.1 * c, e = 1.1 * c, X = N.x * n, Y = N.y * n, Z = N.z * n, fx = F.x, fy = F.y, fz = F.z; for (const i of ['1', '2', '3', '4']) { p.aim(s + 'Finger' + i, s + 'Finger' + i + '1', fx * a + X * b, fy * a + Y * b, fz * a + Z * b, k); p.aim(s + 'Finger' + i + '1', s + 'Finger' + i + '2', fx * d + X * e, fy * d + Y * e, fz * d + Z * e, k); }
}
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// A handshake. The captured people wore markers and their wrists stay 38 cm apart, so the last stretch is done here: both right hands to one point between the two, held for a moment and shaken.
// Returns the pose for each of the two; T = how long it takes
const HOLD = 1.25; export const shakeT = M => M.shake.T + HOLD;
export function shake(M, J, a, b) {
  return [[a, b, M.shake], [b, a, M.shake2]].map(([me, you, c]) => {
    const base = play(c); return (p, k) => {
      const t = p.clock, h = c.hit[0]; p.clock = t < h ? t : t < h + HOLD ? h + (t - h) / HOLD * .12 : Math.min(c.T, h + .12 + (t - h - HOLD) * (c.T - h - .12) / (c.T - h)); base(p, k); p.clock = t; const w = ease((t - .12) / .36) * (1 - ease((t - h - HOLD) / .4)) * k; if (w < .01) return;
      const q = 1 / (p.size || 1), X = (you.pos.x - me.pos.x) / 2, Z = (you.pos.z - me.pos.z) / 2, C = Math.cos(p.yaw), S = Math.sin(p.yaw), pump = ease((t - h) / .15) * (1 - ease((t - h - HOLD + .2) / .2)) * Math.sin((t - h) * 13) * .035, y = ((you.pos.y - me.pos.y) / 2 + 1.045 + pump) * q, z = (X * S + Z * C) * q, x = (X * C - Z * S) * q;      // people differ in size: metres to this body's own
      p.twist('Spine1', 1, 0, 0, .10 * w); hand(p, J, 'R ', [x - .017, y - .012, z - .078], [.10, .02, 1], [0, 1, 0], w, .5 + .22 * ease((t - h + .1) / .25) * (1 - ease((t - h - HOLD + .1) / .25)));
    };
  });
}
// Eating: the captured arms say when the bite comes; both hands then hold the sandwich from the sides
export function eating(M, J) {
  const base = play(M.eat); return (p, k) => {
    base(p, k); const h = p.p[J.Head], y = (p.p[J['L Hand']].y + p.p[J['R Hand']].y) / 2 - h.y, b = ease((y + .33) / .13), C = p.food ||= new THREE.Vector3(); C.set(h.x, h.y - .27 + .205 * b, h.z + .27 - .085 * b);
    for (const [s, m] of [['L ', 1], ['R ', -1]]) hand(p, J, s, [C.x + .078 * m, C.y - .075, C.z - .045], [-.22 * m, .72, .62], [0, .65, -.75], k, .42); if (b > .75) p.twist('Head', 1, 0, 0, .10 * k);
  };
}
// Clapping, cheering, waving: only the arms, so that it goes with standing and with walking. t = seconds since it began
let M0; const arms = J => arms.set ||= armsOf(J), clips = {};
export function gestured(p, J, g, t, k) {
  if (!M0) { captured().then(M => { M0 = M; }, () => {}); return false; } const c = M0[g]; if (!c) return false; const f = clips[g] ||= play(c, { arms: arms(J) }), was = p.clock; p.clock = t; f(p, k); p.clock = was; if (g !== 'clap') return true;
  const L = p.p[J['L Hand']], R = p.p[J['R Hand']], d = L.distanceTo(R), least = p.near = Math.min(p.near ?? .17, d), w = Math.max(.028, (.056 + (d - least) * 1.15) / 2), x = (L.x + R.x) / 2, y = (L.y + R.y) / 2 + .02, z = (L.z + R.z) / 2 + .04;
  for (const [s, m] of [['L ', 1], ['R ', -1]]) hand(p, J, s, [x + w * m, y, z], [-.10 * m, .62 + .10 * m, .75], [0, .75, -.6], k, .08); return true;
}
