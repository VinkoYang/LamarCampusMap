// Feet on stairs: the body goes up a smooth slope, each foot picks a tread where the whole shoe fits, is lifted over the edges
// on the way there and stays where it was put, also when the walker stops. Works on any raised entrance of covered.js.
import * as THREE from 'three';
import { stairAt, treadAt } from './covered.js';

const G = {}, V = () => new THREE.Vector3(), fr = v => ((v % 1) + 1) % 1, sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
// when does each foot land and lift in this walking clip, and how high is the ankle of a flat foot
function gait(p, J, name) {
  if (G[name]) return G[name]; const g = { L: [-9, 0, 9, 0], R: [-9, 0, 9, 0], ank: 9 };
  for (let i = 0; i < 60; i++) { p.acc = 0; p.sample(name, i / 60, 1); p.fk(); for (const s of ['L', 'R']) { const q = p.p[J[s + ' Foot']], e = g[s], z = q.z - p.hip.z; if (z > e[0]) { e[0] = z; e[1] = i / 60; } if (z < e[2]) { e[2] = z; e[3] = i / 60; } g.ank = Math.min(g.ank, q.y); } }
  for (const s of ['L', 'R']) g[s] = { td: g[s][1], lo: g[s][3], sw: fr(g[s][1] - g[s][3]) }; return G[name] = g;
}
// the stair under or just ahead of this person, and how long one full stride (two steps) is on it
export function stair(p, W) {
  const s = p.careful && !p.flat && !p.pose && p.poseK < .02 ? stairAt(W, p.pos.x, -p.pos.z, .7) : null; p.stair = s; if (!s) return 0;
  if (s.n < -.35 || s.n > s.p.run * s.p.k + .35) return 0; const c = Math.max(.55, Math.abs(Math.sin(p.yaw) * s.p.uy + Math.cos(p.yaw) * s.p.ux)); return 2 * s.p.run * (p.speed < 1.2 ? 1 : 2) / c;
}
// move the middle of the shoe to where it does not hang over an edge
function fit(s, x, z) {
  const P = s.p, dx = x - P.ax, dy = -z - P.ay, n = dx * P.uy - dy * P.ux - P.n1, L = P.run * P.k; let t = n; if (n > 0 && n < L) t = (Math.floor(n / P.run) + .5) * P.run; else if (n <= 0) t = Math.min(n, -.15); else t = Math.max(n, L + .15); return [x + P.uy * (t - n), z + P.ux * (t - n)];
}
export function climb(p, J, W, dt, name, stride) {
  const s = p.stair || p.stair0, k = p.ck = Math.max(0, Math.min(1, (p.ck || 0) + (p.stair ? dt : -dt) * 6)); if (p.stair) p.stair0 = p.stair; if (!k || !s) { p.ft = null; p.sink = 0; return; }
  const g = G[name] || (() => { const q = p.q.map(a => a.clone()), h = p.hip.clone(), a = p.acc, r = gait(p, J, name); q.forEach((a, i) => p.q[i].copy(a)); p.hip.copy(h); p.acc = a; p.fk(); return r; })();
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw), S = p.size || 1, go = p.speed > .15, ph = fr(p.phase), T = [], shoe = .06, H = (x, z) => treadAt(W, x, -z), P = p.pos;
  for (const [f, m] of [['L', 1], ['R', -1]]) {
    const a = p.p[J[f + ' Foot']], F = (p.ft ||= {})[f] ||= { x: P.x + (a.x * c + a.z * n) * S + n * shoe, z: P.z + (-a.x * n + a.z * c) * S + c * shoe }; F.y ??= H(F.x, F.z); let up = 0;
    if (go) {
      const e = g[f], q = fr(ph - e.lo); if (q < e.sw) {
        const u = q / e.sw; if (!F.sw) { F.sw = true; F.a = [F.x, F.y, F.z]; } const d = (e.sw - q) * stride + (1 - e.sw) * stride * .5 + shoe * .5, [bx, bz] = fit(s, P.x + n * d + c * .085 * m, P.z + c * d - n * .085 * m), by = H(bx, bz), w = sm(u);
        F.x = F.a[0] + (bx - F.a[0]) * w; F.z = F.a[2] + (bz - F.a[2]) * w; F.y = F.a[1] + (by - F.a[1]) * (by > F.a[1] ? sm(u * 1.7) : sm((u - .35) / .65)) + .06 * Math.sin(Math.PI * u); if (u < .92) F.y = Math.max(F.y, H(F.x + n * .10, F.z + c * .10) + .02 * Math.sin(Math.PI * u), H(F.x, F.z)); F.b = [bx, by, bz];
      } else { if (F.sw) { F.sw = false; if (F.b) [F.x, F.y, F.z] = F.b; } up = Math.min(.09, Math.max(0, a.y - g.ank)); if (Math.hypot(F.x - P.x, F.z - P.z) > .75) { [F.x, F.z] = fit(s, P.x + c * .085 * m, P.z - n * .085 * m); F.y = H(F.x, F.z); } }
    } else { F.sw = false; const far = Math.hypot(F.x - P.x, F.z - P.z) > .34, [bx, bz] = far ? fit(s, P.x + c * .09 * m, P.z - n * .09 * m) : fit(s, F.x, F.z), e = Math.min(1, dt * 9); F.x += (bx - F.x) * e; F.z += (bz - F.z) * e; F.y += (H(F.x, F.z) - F.y) * Math.min(1, dt * 14); }
    const wx = (F.x - n * shoe - P.x) / S, wz = (F.z - c * shoe - P.z) / S, t = V().set(wx * c - wz * n, (F.y - P.y) / S + g.ank + up, wx * n + wz * c); T.push([f, m, t.lerpVectors(a, t, k), p.w[J[f + ' Foot']].clone()]);
  }
  let low = -9; for (const [f, , t] of T) { const h = p.p[J[f + ' Thigh']], L = (p.a.off[J[f + ' Calf']].length() + p.a.off[J[f + ' Foot']].length()) * .985, r = Math.hypot(t.x - h.x, t.z - h.z); low = Math.max(low, h.y - t.y - Math.sqrt(Math.max(.01, L * L - r * r))); }
  p.sink = (p.sink || 0) + (Math.max(-.15, Math.min(.3, low + .015)) * k - (p.sink || 0)) * Math.min(1, dt * 9); p.hip.y -= p.sink; p.fk(); for (const [f, m, t, w] of T) { p.ik(f + ' Thigh', f + ' Calf', f + ' Foot', t.x, t.y, t.z, .06 * m, 0, 1, 1); p.keep(f + ' Foot', w); }
}
