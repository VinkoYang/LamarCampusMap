// Feet on level ground and on slopes, off the stairs. Everybody: the body goes up or down until the shoe that stands (by the beat of
// the walk or run clip) is on the ground: a man looking at his phone no longer floats 3 cm, a woman walking no longer sinks 1-2 cm. People close by also
// meet the slope: a standing shoe turns to lie on it, the hips go down with the foot whose ground is lowest, the other knee bends,
// and a swinging foot is lifted where the ground comes up to meet it. As foot IK does in most games: pelvis down, legs up.
import * as THREE from 'three';
import { solePoints } from './soles.js';
import { inRoom } from './treads.js'; import { stance } from './feet.js';

const QI = new THREE.Quaternion(), QN = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), NB = new THREE.Vector3(), PTS = [], STAND = .045;
// On a phone the slope is met by those within 15 m of the camera, eight at most in a frame
const near = { tick: -1, n: 0 };
export function close(p, cam, tick) { if (tick !== near.tick) { near.tick = tick; near.n = 0; } const c = cam?.position || p.pos; if (near.n >= 8 || Math.hypot(p.pos.x - c.x, p.pos.z - c.z) > 15) return false; near.n++; return true; }
export function footing(p, J, W) {
  if (p.flat || p.poseK > .02 || p.hop || p.act === 'dance' || p.jig || p.sitK !== undefined) return;
  const S = p.size || 1, P = p.pos, c = Math.cos(p.yaw), n = Math.sin(p.yaw), slope = (p.careful || p.near) && !inRoom(p), T = [];
  // the lowest point of a shoe turned to wf, above the plane through (g at the ankle, gradient gx, gz); a = ankle in the body frame
  const low = (f, a, wf, g, gx, gz) => { const pts = solePoints(p, J, f, wf, p.q[J[f + ' Toe0']] || QI, PTS); if (!pts) return 0; let m = 9; for (const v of pts) { const dx = (v.x * c + v.z * n) * S, dz = (-v.x * n + v.z * c) * S; m = Math.min(m, P.y + (a.y + v.y) * S - (g + gx * dx + gz * dz)); } return m; };
  const on = stance(p, J);
  for (const [f, m] of [['L', 1], ['R', -1]]) {
    const j = J[f + ' Foot'], a = p.p[j], wf = p.w[j].clone(), flat = low(f, a, wf, P.y, 0, 0), stand = on[f] && flat < STAND; let g = P.y, gx = 0, gz = 0;
    if (slope) { const x = P.x + (a.x * c + a.z * n) * S, z = P.z + (-a.x * n + a.z * c) * S; g = W.stand(x, z); gx = (W.stand(x + .15, z) - W.stand(x - .15, z)) / .3; gz = (W.stand(x, z + .15) - W.stand(x, z - .15)) / .3;
      if (stand && (gx || gz)) { const k = 1 - Math.max(0, flat) / STAND, X = -gx, Z = -gz; NB.set(X * c - Z * n, 1, X * n + Z * c).normalize(); wf.premultiply(QN.setFromUnitVectors(UP, NB).slerp(QI, 1 - k)); } }      // the shoe lies on the slope
    T.push({ f, m, j, wf, stand, lo: low(f, a, wf, g, gx, gz) });
  }
  const down = T.filter(o => o.stand); let s = down.length ? -(slope ? Math.max : Math.min)(...down.map(o => o.lo)) : Math.max(0, -Math.min(...T.map(o => o.lo)));      // standing: down to the lowest ground, the other leg bends (far off, with no legs to bend, the lowest shoe decides); in the air only out of it
  s = Math.max(-.15, Math.min(.1, s)); if (Math.abs(s) > .0005) { p.hip.y += s / S; p.fk(); }
  if (!slope) return;
  for (const o of T) { const dy = o.stand ? -(o.lo + s) : Math.max(0, -(o.lo + s)), t = p.p[o.j]; p.ik(o.f + ' Thigh', o.f + ' Calf', o.f + ' Foot', t.x, t.y + dy / S, t.z, .06 * o.m, 0, 1, 1); p.keep(o.f + ' Foot', o.wf); }
}
