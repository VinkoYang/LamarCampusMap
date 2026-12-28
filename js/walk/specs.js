// Glasses in six shapes. They sit where the eyeballs of the avatar are, clear the brow and the nose, and the arms follow the
// side of this head to the ear. Frames are one mesh with the other things people wear; lenses are a second, see-through mesh.
import * as THREE from 'three';
import { Kit } from './kit.js';

export const STYLES = [
  { n: 'square', w: .0515, h: .0400, p: 4.2, top: 1.07, t: .0028, brow: .0014, d: .0026, arm: .0040, inks: ['#17181b', '#17181b', '#4a2d1c', '#5b1a22', '#2a3442'], lens: [[.86, .92, .95, .10], [.80, .88, .93, .07]] },
  { n: 'slim', w: .0525, h: .0325, p: 5, top: 1.03, t: .0019, brow: .0006, d: .0020, arm: .0030, inks: ['#17181b', '#3b3f45', '#1f3350', '#6a4a30'], lens: [[.86, .92, .95, .12], [.80, .88, .93, .06]] },
  { n: 'round', w: .0460, h: .0440, p: 2.1, top: 1, t: .0011, brow: 0, d: .0011, arm: .0016, metal: 1, inks: ['#b08d4a', '#8f9499', '#2a2b2e'], lens: [[.88, .93, .95, .12], [.84, .90, .94, .06]] },
  { n: 'browline', w: .0505, h: .0385, p: 3.2, top: 1.06, t: .0011, brow: .0034, d: .0018, arm: .0036, inks: ['#201a17', '#4a2d1c'], lens: [[.86, .92, .95, .12], [.80, .88, .93, .06]] },
  { n: 'cat', w: .0510, h: .0370, p: 3, top: 1.08, lift: .0042, t: .0024, brow: .0012, d: .0024, arm: .0034, only: 'f', inks: ['#17181b', '#6b1f33', '#7a4a2c'], lens: [[.86, .92, .95, .10], [.80, .88, .93, .07]] },
  { n: 'aviator', w: .0555, h: .0480, p: 2.5, top: 1.05, drop: .16, t: .0010, brow: .0002, d: .0010, arm: .0014, metal: 1, sun: 1, inks: ['#b08d4a', '#777c81'], lens: [[.030, .036, .040, .93], [.13, .12, .10, .74]] },
  { n: 'shades', w: .0535, h: .0410, p: 4, top: 1.08, t: .0030, brow: .0016, d: .0030, arm: .0052, sun: 1, inks: ['#141518', '#141518', '#3d2517'], lens: [[.020, .022, .026, .95], [.05, .05, .055, .88]] },
];
const N = 44, V = (x, y, z) => new THREE.Vector3(x, y, z);

// where the eyes, brow, sides and ears of this head are, in the standing pose
export function measure(a) {
  const f = a.sex === 'f', ex = f ? .030 : .0327, ey = f ? 1.613 : 1.686, P = a.g.attributes.position, I = a.g.index.array, q = a.g.groups.find(q => q.materialIndex === 1), H = []; { const s = new Set(); for (let i = q.start; i < q.start + q.count; i++) s.add(I[i]); for (const i of s) if (P.getY(i) > ey - .07) H.push([P.getX(i), P.getY(i), P.getZ(i)]); }
  const deep = (x, y, rx, ry) => H.reduce((m, v) => Math.abs(v[0] - x) < rx && Math.abs(v[1] - y) < ry ? Math.max(m, v[2]) : m, -9), side = (e, z, dz, y, dy) => H.reduce((m, v) => Math.abs(v[2] - z) < dz && Math.abs(v[1] - y) < dy ? Math.max(m, v[0] * e) : m, 0);
  const face = Math.max(deep(-ex, ey, .022, .017), deep(ex, ey, .022, .017)), nose = deep(0, ey + .001, .009, .007); let ear = null; for (const e of [-1, 1]) { let b = [0, 0]; for (const v of H) if (Math.abs(v[1] - ey) < .02 && v[2] < face - .06 && v[0] * e > b[0]) b = [v[0] * e, v[2]]; ear ||= {}; ear[e] = b; }
  return { ex, ey, face, nose, ear, side };
}
// outline of the right lens around its own middle; x grows toward the ear
function outline(s) {
  const o = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), k = Math.sin(a), f = v => Math.sign(v) * Math.abs(v) ** (2 / s.p); let x = f(c) * s.w / 2, y = f(k) * s.h / 2; x *= 1 + (s.top - 1) * (y / s.h * 2); if (s.lift && y > 0) y += s.lift * Math.max(0, x / s.w * 2) ** 2 * (y / s.h * 2); if (s.drop && y < 0) { x += s.w * s.drop * .35 * (-y / s.h * 2); x *= 1 - s.drop * (-y / s.h * 2); } o.push([x, y]); }
  return o;
}
// in steps, like the caps: at every yield the picture may go on
export function* specs(a, s, ink) {
  if (a.sex === 'f') s = { ...s, w: s.w * .94, h: s.h * .94 };
  const m = a.face_ ||= measure(a), o = outline(s), gap = Math.max(m.ex, s.w / 2 + .0085), z0 = Math.max(m.face + .0075, m.nose + .0015), oy = s.drop ? -.003 : -.0005, q = new Kit();
  yield; const bend = (x, y, z = 0) => V(x, m.ey + y, z0 + z - 2.6 * x * x + y * .10);      // the front follows the face a little and leans in at the cheeks
  const ring = e => {      // a rounded bar swept around the lens, thicker along the brow
    const p = [], idx = [], K = 8; for (let i = 0; i < N; i++) { const A = o[(i + N - 1) % N], B = o[(i + 1) % N], c = o[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = (B[1] - A[1]) / l, ny = -(B[0] - A[0]) / l, up = Math.max(0, ny) ** 1.5, r = s.t / 2 + s.brow * up / 2, dp = (s.d + s.brow * up * .4) / 2 * 1.2; for (let k = 0; k < K; k++) { const t = k / K * 6.2832, g = Math.cos(t) * r + r * .8, v = bend(e * (gap + c[0] + nx * g), oy + c[1] + ny * g, Math.sin(t) * dp); p.push(v.x, v.y, v.z); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const A = i * K + k, B = i * K + (k + 1) % K, C = ((i + 1) % N) * K + k, D = ((i + 1) % N) * K + (k + 1) % K; e > 0 ? idx.push(A, B, C, B, D, C) : idx.push(A, C, B, B, C, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const bar = (L, w, h) => {      // a flat bar along points: w across, h up
    const C = new THREE.CatmullRomCurve3(L, false, 'centripetal'), n = 26, p = [], idx = [], K = 8, up = V(0, 1, 0), sd = V(), y = V(); for (let i = 0; i <= n; i++) { const c = C.getPoint(i / n), t = C.getTangent(i / n); sd.crossVectors(t, up); if (sd.lengthSq() < .02) sd.set(1, 0, 0); sd.normalize(); y.crossVectors(sd, t); for (let k = 0; k < K; k++) { const b = k / K * 6.2832; p.push(c.x + sd.x * Math.cos(b) * w / 2 + y.x * Math.sin(b) * h / 2, c.y + sd.y * Math.cos(b) * w / 2 + y.y * Math.sin(b) * h / 2, c.z + sd.z * Math.cos(b) * w / 2 + y.z * Math.sin(b) * h / 2); } if (i) for (let k = 0; k < K; k++) { const A = (i - 1) * K + k, B = (i - 1) * K + (k + 1) % K; idx.push(A, B, A + K, B, B + K, A + K); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const M = () => new THREE.Matrix4(), steel = s.metal ? ink : s.n === 'browline' ? '#b9b4a6' : '#c9cbcc', ix = Math.min(...o.map(p => p[0])), ox = Math.max(...o.map(p => p[0])), yt = s.h * (s.metal ? .20 : .26);
  for (const e of [-1, 1]) {
    yield; q.add(ring(e), M(), ink, 0); const hx = gap + ox + s.t * .9, h = bend(e * (hx + .0012), oy + yt, -.001), E = m.ear[e], y = h.y, away = z => Math.max(m.side(e, z, .012, y, .010) + .0022, 0), z1 = h.z - .012, zm = (z1 + E[1]) / 2, X = Math.max(E[0] - .012, away(E[1] + .012));
    q.box(e * hx, y, h.z, .005, Math.max(.0028, s.arm * .95), .0036, ink, 0); q.ball(e * (hx - .0012), y, h.z + .0022, .0007, '#d5d6d3', 0);
    q.add(bar([h, V(e * Math.max(hx + .0018, away(z1)), y, z1), V(e * Math.max((hx + X) / 2, away(zm)), y + .001, zm), V(e * X, y + .001, E[1] + .010), V(e * (X - .001), y - .006, E[1] - .006), V(e * (X - .004), y - .030, E[1] - .018)], s.metal ? .0014 : .0024, s.arm), M(), ink, 0);
    if (s.t < .0026) { const c = bend(e * (gap + ix + .001), oy - .004, -.003), k = V(e * .0085, c.y - .0035, Math.max(c.z - .006, m.nose - .008)); q.add(bar([c, V((c.x + k.x) / 2, c.y - .001, c.z - .004), k], .0007, .0007), M(), steel, 0); q.add(new THREE.SphereGeometry(1, 8, 6), M().makeScale(.0014, .0042, .0026).setPosition(k.x, k.y, k.z), '#dfe3e2', 0); }
  }
  yield; const b = (y, r, w) => { const x = gap + ix - s.t * .4; q.add(bar([bend(-x, oy + y, 0), bend(-x * .45, oy + y + r, .0012), bend(x * .45, oy + y + r, .0012), bend(x, oy + y, 0)], w, w * (s.metal ? 1 : 1.35)), M(), s.n === 'browline' ? steel : ink, 0); }; b(s.h * .10, .0022, Math.max(.0013, s.t * .9)); if (s.drop) b(s.h * .40, .0004, .0012);
  // the lenses: a fan in the same bent surface, tinted from the top down
  yield; const p = [], c = [], n = [], idx = []; for (const e of [-1, 1]) { const at = p.length / 3, put = (x, y) => { const v = bend(e * (gap + x), oy + y, .0002), k = Math.max(0, Math.min(1, .5 + y / s.h)); p.push(v.x, v.y, v.z); const w = V(5.2 * v.x + e * x * 9, y * 9 - .1, 1).normalize(); n.push(w.x, w.y, w.z); for (let i = 0; i < 4; i++) c.push(s.lens[1][i] + (s.lens[0][i] - s.lens[1][i]) * k); }; put(0, 0); for (const [x, y] of o) put(x, y); for (let i = 0; i < N; i++) { const A = at + 1 + i, B = at + 1 + (i + 1) % N; e > 0 ? idx.push(at, A, B) : idx.push(at, B, A); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(idx); return { frame: q, lens: g };
}
export const lensMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: .12, metalness: 0, side: THREE.DoubleSide });
