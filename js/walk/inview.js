// Cars and trees stand in long lists, one drawing group per kind and level of detail. Only those in front of the lens are handed to the
// graphics chip, and those whose shadow falls into the picture. A group holds first what is seen, then what only throws a shadow; the
// two passes draw a different number of it.
import * as THREE from 'three';

const sets = [], F = new THREE.Frustum(), VP = new THREE.Matrix4(), was = new Float64Array(24), now = new Float64Array(24), L = new THREE.Vector3();
export const cut = { all: false };      // all: draw at least one of everything, while the page gets ready

// meshes that share their places, like the wood and the leaves of a tree. extra: name of a per-instance attribute to carry along
export function watch(meshes, extra) {
  const K = { m: meshes, n: 0, all: 0, seen: 0, dirty: true, mat: new Float32Array(0), ball: new Float32Array(0), low: new Float32Array(0), idx: new Uint32Array(0), old: new Uint32Array(0), more: [], extra };
  for (const o of meshes) {
    const before = o.onBeforeRender;      // the shadow pass comes first and takes them all
    o.onBeforeShadow = () => { if (K.n) o.count = K.n; }; o.onBeforeRender = (...a) => { before.apply(o, a); if (K.n) o.count = K.seen || +cut.all; };
  }
  sets.push(K); return K;
}
const grow = (a, n) => a.length >= n ? a : new a.constructor(Math.ceil(n * 1.3));
// the list has just been written into the meshes, n long: keep it, with a ball round each
export function take(K, n) {
  const src = K.m[0].instanceMatrix.array; K.all = n; K.dirty = true; K.mat = grow(K.mat, n * 16); K.mat.set(src.subarray(0, n * 16)); K.ball = grow(K.ball, n * 4); K.low = grow(K.low, n); K.idx = grow(K.idx, n); K.old = grow(K.old, n);
  K.more.length = 0; for (const o of K.m) for (const a of [o.instanceColor, K.extra && o.geometry.attributes[K.extra]]) if (a) { const s = a.itemSize; K.more.push({ a, s, d: a.array.slice(0, n * s) }); }
  if (!K.r) { K.c = new THREE.Vector3(); K.r = 0; for (const o of K.m) { const g = o.geometry; g.boundingSphere || g.computeBoundingSphere(); const b = g.boundingSphere; if (b.radius > K.r) { K.r = b.radius; K.c.copy(b.center); } } for (const o of K.m) { const b = o.geometry.boundingSphere; K.r = Math.max(K.r, b.radius + b.center.distanceTo(K.c)); } K.cast = K.m.some(o => o.castShadow); }
  for (let i = 0, M = K.mat, B = K.ball, c = K.c; i < n; i++) {
    const o = i * 16, q = i * 4; B[q] = M[o] * c.x + M[o + 4] * c.y + M[o + 8] * c.z + M[o + 12]; B[q + 1] = M[o + 1] * c.x + M[o + 5] * c.y + M[o + 9] * c.z + M[o + 13]; B[q + 2] = M[o + 2] * c.x + M[o + 6] * c.y + M[o + 10] * c.z + M[o + 14]; K.low[i] = M[o + 13];
    B[q + 3] = K.r * Math.sqrt(Math.max(M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2, M[o + 4] ** 2 + M[o + 5] ** 2 + M[o + 6] ** 2, M[o + 8] ** 2 + M[o + 9] ** 2 + M[o + 10] ** 2)) * 1.03 + .4;      // a little more, for the wind
  }
}
// once a frame, when the camera and the sun are where they will be. wide: keep every shadow round the visitor, for a shadow map that is not drawn afresh each frame
export function update(cam, sun, ext, wide) {
  VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(VP); const T = sun.target.position; L.copy(sun.position).sub(T).normalize(); now.set(VP.elements); now.set([T.x, T.y, T.z, L.x, L.y, L.z, +wide], 16);
  let still = true; for (let i = 0; i < 24; i++) if (now[i] !== was[i]) { still = false; was[i] = now[i]; } const P = F.planes, R = ext * 1.415, lx = L.x, ly = L.y, lz = L.z, down = Math.max(ly, .02), pl = new Float64Array(24); for (let k = 0; k < 6; k++) pl.set([P[k].normal.x, P[k].normal.y, P[k].normal.z, P[k].constant], k * 4);
  for (const K of sets) {
    if (still && !K.dirty) continue; const { ball: B, idx: I, all: n } = K; let v = 0, s = n;      // seen ones from the front, shadows from the back
    for (let i = 0; i < n; i++) {
      const q = i * 4, x = B[q], y = B[q + 1], z = B[q + 2], r = B[q + 3]; let inn = true; for (let k = 0; k < 24; k += 4) if (pl[k] * x + pl[k + 1] * y + pl[k + 2] * z + pl[k + 3] < -r) { inn = false; break; } if (inn) { I[v++] = i; continue; }
      if (!K.cast) continue; const dx = x - T.x, dy = y - T.y, dz = z - T.z, a = dx * lx + dy * ly + dz * lz; if (dx * dx + dy * dy + dz * dz - a * a > (R + r) ** 2) continue;      // outside what the shadow map covers
      // from the thing down to the ground on the far side of the light: does that reach into the picture?
      if (!wide) { const t = Math.min(ext * 3, (y + r - K.low[i] + 6) / down), ex = x - lx * t, ey = y - ly * t, ez = z - lz * t; for (let k = 0; k < 24; k += 4) if (Math.max(pl[k] * x + pl[k + 1] * y + pl[k + 2] * z, pl[k] * ex + pl[k + 1] * ey + pl[k + 2] * ez) + pl[k + 3] < -r) { inn = true; break; } if (inn) continue; }
      I[--s] = i;
    }
    const N = v + n - s; I.copyWithin(v, s, n); let same = !K.dirty && N === K.n && v === K.seen; if (same) for (let j = 0; j < N; j++) if (I[j] !== K.old[j]) { same = false; break; } if (same) continue;
    K.dirty = false; K.n = N; K.seen = v; [K.idx, K.old] = [K.old, I]; const M = K.mat;
    for (const [j, o] of K.m.entries()) { o.count = N; o.visible = N > 0; if (!N) continue; const A = o.instanceMatrix, D = A.array; if (j) D.set(K.m[0].instanceMatrix.array.subarray(0, N * 16)); else for (let q = 0; q < N; q++) { const f = I[q] * 16, g = q * 16; for (let k = 0; k < 16; k++) D[g + k] = M[f + k]; } fresh(A, N * 16); }
    if (N) for (const { a, s: w, d } of K.more) { const D = a.array; for (let q = 0; q < N; q++) { const f = I[q] * w, g = q * w; for (let k = 0; k < w; k++) D[g + k] = d[f + k]; } fresh(a, N * w); }
  }
}
function fresh(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
