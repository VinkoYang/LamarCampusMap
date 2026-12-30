// Caps and headphones cut to fit: rays from inside the head find the real surface, so a cap follows the skull and a headband
// lies on the hair. Shapes are given in the standing body of each avatar and cached per avatar.
import * as THREE from 'three';
import { Kit } from './kit.js';

const M4 = () => new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
// the head as triangles (skin and hair apart), where the ears are, and how far the surface is in any direction
// Everything here is written in steps: at every yield the picture may go on. The work is a few hundred rays against a few thousand triangles.
function* head(a) {
  if (a.fit) return a.fit; const P = a.g.attributes.position, I = a.g.index.array, tris = [[], []], pts = [], y0 = a.eye.y - .10;
  for (const q of a.g.groups) { if (!q.materialIndex) continue; const L = tris[q.materialIndex - 1]; for (let i = q.start; i < q.start + q.count; i += 3) { const [A, B, C] = [I[i], I[i + 1], I[i + 2]]; if (P.getY(A) > y0 || P.getY(B) > y0 || P.getY(C) > y0) { const ax = P.getX(A), ay = P.getY(A), az = P.getZ(A); L.push(ax, ay, az, P.getX(B) - ax, P.getY(B) - ay, P.getZ(B) - az, P.getX(C) - ax, P.getY(C) - ay, P.getZ(C) - az); if (L === tris[0]) for (const k of [A, B, C]) pts.push([P.getX(k), P.getY(k), P.getZ(k)]); } } yield; }
  const cx = a.eye.x, near = pts.filter(v => Math.abs(v[1] - a.eye.y + .015) < .035 && v[2] < a.eye.z - .05 && v[2] > a.eye.z - .15), ears = [-1, 1].map(s => { let m = 0; for (const v of near) m = Math.max(m, s * (v[0] - cx)); const E = near.filter(v => s * (v[0] - cx) > m - .012), c = k => E.reduce((q, v) => q + v[k], 0) / (E.length || 1); return { s, x: Math.min(.095, m || .078), y: Math.max(a.eye.y - .035, Math.min(a.eye.y + .005, c(1))), z: Math.max(a.eye.z - .125, Math.min(a.eye.z - .085, c(2))) }; });
  // a corner and the two sides from there, nine numbers for each triangle
  const T = tris.map(L => new Float64Array(L)), cast = (L, [ox, oy, oz], [dx, dy, dz]) => {
    let far = 0; for (let i = 0; i < L.length; i += 9) {
      const e1x = L[i + 3], e1y = L[i + 4], e1z = L[i + 5], e2x = L[i + 6], e2y = L[i + 7], e2z = L[i + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
      const sx = ox - L[i], sy = oy - L[i + 1], sz = oz - L[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < -.001 || u > 1.001) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) / det; if (v < -.001 || u + v > 1.001) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > far && t < .3) far = t;
    } return far;
  };
  yield; return a.fit = { cx, ears, far: (o, d) => { const s = cast(T[0], o, d) || .1; return Math.max(s, Math.min(s + .03, cast(T[1], o, d))); } };
}
const sheet = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

// a baseball cap: six panels that follow the skull, a firm front, a curved peak
export function* cap(a, col) {
  const h = yield* head(a), dark = '#' + new THREE.Color(col).multiplyScalar(.55).getHexString(), q = new Kit(), N = 36, R = 9, zc = (h.ears[0].z + h.ears[1].z) / 2 + .004, O = [h.cx, a.eye.y + .030, zc], low = c => (1 + 15 * c) * D, r = [], dir = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI, e = low(Math.cos(t)) + (Math.PI / 2 - low(Math.cos(t))) * j / R, d = [Math.sin(t) * Math.cos(e), Math.sin(e), Math.cos(t) * Math.cos(e)]; dir.push(d); r.push(h.far(O, d) + .007); if (i % 12 === 11) yield; }
  for (let k = 0; k < 2; k++) { const p = r.slice(); for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) for (const [J, I] of [[j, i + 1], [j, i - 1], [j - 1, i], [j + 1, i]]) if (J >= 0 && J <= R) r[j * N + i] = Math.max(r[j * N + i], p[J * N + (I + N) % N] - .0025); }
  const raw = r.map(v => v - .004); for (let k = 0; k < 9; k++) { const p = r.slice(); for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const o = j * N + i, m = (p[j * N + (i + 1) % N] + p[j * N + (i + N - 1) % N] + p[Math.max(0, j - 1) * N + i] + p[Math.min(R, j + 1) * N + i]) / 4; r[o] = Math.max(raw[o] - .001, (p[o] + m) / 2); } const top = r.slice(R * N).reduce((x, y) => x + y) / N; for (let i = 0; i < N; i++) r[R * N + i] = top; }
  yield; const at = (j, i, off = 0) => { i = (i + N) % N; const o = j * N + i, u = j / R, f = Math.max(0, Math.cos(i / N * 2 * Math.PI)) ** 2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * .009, l = r[o] + f + off; return [0, 1, 2].map(k => O[k] + dir[o][k] * l); };
  const pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { pos.push(...at(j, i)); if (j < R) { const o = j * N + i, n = j * N + (i + 1) % N; idx.push(o, n, o + N, n, n + N, o + N); } } q.add(sheet(pos, idx), M4(), col, 0);
  const p2 = [], i2 = []; for (let i = 0; i < N; i++) { const A = at(0, i), B = at(1, i, -.004); p2.push(...A, ...B); const o = 2 * i, n = 2 * ((i + 1) % N); i2.push(o, o + 1, n, n, o + 1, n + 1); } q.add(sheet(p2, i2), M4(), dark, 0);      // the inside of the rim
  yield; for (let k = 0; k < 6; k++) for (let j = 0; j < R; j++) q.tube(at(j, k * 6, .0002), at(j + 1, k * 6, .0002), .0008, dark, 4); q.ball(O[0], at(R, 0)[1] + .001, O[2], .0065, col, 0);
  // the peak grows out of the rim in front and bends down at both sides
  yield; const S = 16, K = 5, W = 6.4, top = [], it = [], rim = s => { const f = N + s * W, i = Math.floor(f), u = f - i, A = at(0, i), B = at(0, i + 1); return A.map((v, k) => v + (B[k] - v) * u); };
  for (let s = 0; s <= S; s++) for (let k = 0; k <= K; k++) { const w = s / S * 2 - 1, A = rim(w), sh = Math.max(0, 1 - Math.abs(w) ** 2.4) ** .7, L = .074 * sh, u = k / K, x = A[0] + (A[0] - O[0]) * .10 * u * sh, e = (A[0] - O[0]) / .075; top.push(x, A[1] + .001 - u * L * .20 - .016 * e * e * u * sh, A[2] - .001 + u * L); if (s < S && k < K) { const o = s * (K + 1) + k, n = o + K + 1; it.push(o, o + 1, n, n, o + 1, n + 1); } }
  q.add(sheet(top, it), M4(), col, 0); q.add(sheet(top.map((v, i) => i % 3 === 1 ? v - .0032 : v), it.map((v, i) => it[i - i % 3 + 2 - i % 3])), M4(), dark, 0);
  const edge = [], ie = []; for (let s = 0; s <= S; s++) { const o = 3 * (s * (K + 1) + K); edge.push(top[o], top[o + 1], top[o + 2], top[o], top[o + 1] - .0032, top[o + 2]); if (s < S) { const e = 2 * s; ie.push(e, e + 1, e + 2, e + 2, e + 1, e + 3); } } q.add(sheet(edge, ie), M4(), dark, 0); return q;
}

// over-ear headphones: a padded band over the crown, sliders, and oval cups that close round the ears
export function* phones(a, col, trim) {
  const h = yield* head(a), q = new Kit(), z = (h.ears[0].z + h.ears[1].z) / 2, y = (h.ears[0].y + h.ears[1].y) / 2, O = [h.cx, y, z], N = 28, r = [];
  const side = h.ears.map(e => Math.max(e.x, Math.min(e.x + .014, h.far([h.cx, e.y, e.z], [e.s, 0, 0]))) - .004), xr = (side[0] + side[1]) / 2 + .010; let up = 0;
  for (let i = 0; i <= N; i++) { const t = i / N * Math.PI; r.push(Math.max(...[-.010, 0, .010].map(o => h.far([O[0], O[1], O[2] + o], [Math.cos(t), Math.sin(t), 0]))) + .0055); if (i % 4 === 3) yield; }
  // one smooth arch that clears the head everywhere: an ellipse as wide as the cups, raised until nothing pokes through
  for (let i = 5; i <= N - 5; i++) { const t = i / N * Math.PI, X = Math.cos(t) * r[i], Y = Math.sin(t) * r[i]; up = Math.max(up, Y / (1 - Math.min(.92, Math.abs(X / xr)) ** 2.5) ** (1 / 2.5)); }
  up = Math.min(up, r[N / 2] + .012); const arc = t => { const c = Math.cos(t), s = Math.sin(t), l = (Math.abs(c / xr) ** 2.5 + Math.abs(s / up) ** 2.5) ** (-1 / 2.5); return [O[0] + c * l, O[1] + s * l]; };
  const strip = (t0, t1, hw, in0, out, c) => { const n = 30, sec = []; for (let k = 0; k < 10; k++) { const e = k / 10 * 2 * Math.PI, s = v => Math.sign(v) * Math.abs(v) ** .55; sec.push([s(Math.cos(e)) * hw, (in0 + out) / 2 + s(Math.sin(e)) * (out - in0) / 2]); } const pos = [], idx = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = arc(t), A = arc(t - .02), B = arc(t + .02), l = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / l, ny = -(B[0] - A[0]) / l; for (let k = 0; k < 10; k++) { pos.push(p[0] + nx * sec[k][1], p[1] + ny * sec[k][1], z + sec[k][0]); if (i < n) { const o = i * 10 + k, m = i * 10 + (k + 1) % 10; idx.push(o, m, o + 10, m, m + 10, o + 10); } } } q.add(sheet(pos, idx), M4(), c, 0); };
  yield; strip(.62, Math.PI - .62, .0125, -.001, .0055, col); strip(.95, Math.PI - .95, .0105, -.0045, .0015, '#2b2d31'); strip(.40, .66, .0055, .0005, .0035, '#9a9da1'); strip(Math.PI - .66, Math.PI - .40, .0055, .0005, .0035, '#9a9da1');
  for (const [i, e] of h.ears.entries()) {
    yield; const s = e.s, x = h.cx + s * side[i], oval = (g, off, sy = 1, sz = 1) => M4().makeRotationZ(-s * Math.PI / 2).premultiply(M4().makeScale(1, 1.22 * sy, sz)).setPosition(x + s * off, e.y - .002, e.z);
    q.add(new THREE.TorusGeometry(.0235, .0085, 10, 26), M4().makeRotationY(Math.PI / 2).premultiply(M4().makeScale(1.05, 1.22, 1)).setPosition(x + s * .001, e.y - .002, e.z), '#26282c', 0);      // cushion
    q.add(new THREE.LatheGeometry([[.0295, 0], [.0305, .003], [.0300, .009], [.0265, .0135], [.0180, .0160], [0, .0168]].map(v => new THREE.Vector2(...v)), 28), oval(0, .007), col, 0);      // shell
    q.add(new THREE.TorusGeometry(.0165, .0011, 6, 26), M4().makeRotationY(Math.PI / 2).premultiply(M4().makeScale(1, 1.22, 1)).setPosition(x + s * .0232, e.y - .002, e.z), trim, 0);
    const p = arc(s > 0 ? .42 : Math.PI - .42); for (const d of [-1, 1]) q.tube([p[0], p[1], z + d * .004], [x + s * .0145, e.y + .006, e.z + d * .0310], .0026, col, 6);      // fork that carries the cup
  } return q;
}
