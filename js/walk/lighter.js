// Less work for the same picture. Big one-piece meshes are cut into tiles, so what lies behind you or far away is not drawn;
// small things that stand in rows are drawn only as far as they can be seen; and on phones the noise in the shaders comes from
// a small picture instead of being worked out for every pixel.
import * as THREE from 'three'; import { tiled, joins } from './tiled.js';

const NEAR = 130, SMALL = .9, P = new THREE.Vector3();
// triangles of a tile, all of them and the ones still seen from afar, over the same vertices
function tiles(g, SIDE, FEW) {
  const p = g.attributes.position, X = g.index?.array, n = X ? X.length : p.count, T = new Map(), at = k => (X ? X[k] : k), a = p.array, st = p.itemSize;
  for (let k = 0; k < n; k += 3) {
    const [i, j, l] = [at(k), at(k + 1), at(k + 2)], x = (a[st * i] + a[st * j] + a[st * l]) / 3, z = (a[st * i + 2] + a[st * j + 2] + a[st * l + 2]) / 3, id = Math.floor(x / SIDE) * 64 + Math.floor(z / SIDE), t = T.get(id) || T.set(id, { all: [], far: [], box: new THREE.Box3() }).get(id);
    let e = 0; for (const [u, v] of [[i, j], [j, l], [l, i]]) e = Math.max(e, Math.hypot(a[st * u] - a[st * v], a[st * u + 1] - a[st * v + 1], a[st * u + 2] - a[st * v + 2]));
    t.all.push(i, j, l); if (e > SMALL) t.far.push(i, j, l); for (const u of [i, j, l]) t.box.expandByPoint(P.set(a[st * u], a[st * u + 1], a[st * u + 2]));
  }
  // a tile with next to nothing in it joins its nearest neighbour: one thing less to draw
  const L = [...T.values()].sort((a, b) => a.all.length - b.all.length), mid = b => b.getCenter(new THREE.Vector3());
  while (L.length > 1 && L[0].all.length < 3 * FEW) { const s = L.shift(), c = mid(s.box), o = L.reduce((m, t) => mid(t.box).distanceTo(c) < mid(m.box).distanceTo(c) ? t : m); for (const i of s.all) o.all.push(i); for (const i of s.far) o.far.push(i); o.box.union(s.box); L.sort((a, b) => a.all.length - b.all.length); }
  return L;
}
const share = (g, idx, box) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(idx); o.boundingBox = box; o.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return o; };

// Lamps, benches, bins, racks, posts: many kinds, one material, none of them ever moves. All of them go into one mesh, and an index
// list says which are near enough to draw. A dozen kinds then cost one draw instead of a dozen, and the same again for their shadows.
class Pack {
  constructor(rows, root) {
    let nv = 0, ni = 0; for (const q of rows) { const g = q.o.geometry; nv += q.n * g.attributes.position.count; ni += q.n * (g.index ? g.index.count : g.attributes.position.count); }
    const p = new Float32Array(3 * nv), N = new Int8Array(4 * nv), c = new Float32Array(3 * nv), w = new Float32Array(nv), all = this.all = new Uint32Array(ni), M = new THREE.Matrix4(), R = new THREE.Matrix3(); this.L = []; let v = 0, k = 0;
    for (const { o, n, R: reach, m } of rows) {
      const g = o.geometry, A = g.attributes, X = g.index?.array, cnt = A.position.count, len = X ? X.length : cnt; o.updateWorldMatrix(true, false);
      for (let i = 0; i < n; i++) {
        M.fromArray(m, 16 * i).premultiply(o.matrixWorld); R.getNormalMatrix(M); this.L.push([M.elements[12], M.elements[14], reach, k, k + len]); for (let j = 0; j < len; j++) all[k++] = v + (X ? X[j] : j);
        for (let j = 0; j < cnt; j++, v++) { P.fromBufferAttribute(A.position, j).applyMatrix4(M).toArray(p, 3 * v); P.fromBufferAttribute(A.normal, j).applyMatrix3(R).normalize(); N[4 * v] = P.x * 127; N[4 * v + 1] = P.y * 127; N[4 * v + 2] = P.z * 127; c[3 * v] = A.color.getX(j); c[3 * v + 1] = A.color.getY(j); c[3 * v + 2] = A.color.getZ(j); w[v] = A.glow.getX(j); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(w, 1)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true));
    g.setIndex(this.ix = new THREE.BufferAttribute(new Uint32Array(ni), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0); g.computeBoundingSphere(); const o = this.o = new THREE.Mesh(g, rows[0].o.material); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; root.add(o); for (const q of rows) q.o.layers.disableAll();
  }
  update(eye, more) { let k = 0; const A = this.ix.array; for (const [x, z, R, a, b] of this.L) { const X = x - eye.x, Z = z - eye.z; if (X * X + Z * Z > (R + more) ** 2) continue; A.set(this.all.subarray(a, b), k); k += b - a; } this.ix.clearUpdateRanges(); this.ix.addUpdateRange(0, k); this.ix.needsUpdate = true; this.o.geometry.setDrawRange(0, k); this.o.visible = k > 0; }
}

export class Lighter {
  constructor(root, low) {
    this.low = low; this.T = []; this.I = []; this.S = []; this.G = []; this.at = null; const big = []; root.updateMatrixWorld(true);
    root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.frustumCulled && !Array.isArray(o.material) && !o.geometry.morphAttributes.position && Object.values(o.geometry.attributes).every(a => a.isBufferAttribute)) big.push(o); });
    for (const o of big) {
      const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3; if (n < 12000) continue; if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(P); if (Math.max(s.x, s.z) < 200) continue;
      const cut = tiles(g, low ? 660 : 340, low ? 5000 : 700), one = !low && cut.length > 1 && joins(o) && tiled(o, cut);
      if (one) { one.Q.forEach((q, i) => { if (cut[i].far.length < cut[i].all.length * .8) this.T.push({ q, m: one.mesh, box: q.box }); }); o.add(one.mesh); }
      else for (const t of cut) { const m = new THREE.Mesh(share(g, t.all, t.box), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.customDepthMaterial = o.customDepthMaterial; m.matrixAutoUpdate = false; o.add(m); if (t.far.length < t.all.length * .8 || (low && o.material.transparent)) this.T.push({ m, box: t.box, all: m.geometry, gone: low && o.material.transparent ? 230 : 1e9, far: t.far.length ? share(g, t.far, t.box) : null }); }
      if (g.attributes.wl) { root.userData.walls = new THREE.Mesh(g, o.material); root.userData.walls.updateMatrixWorld(); }      // whole, for finding where the doors go
      o.geometry = new THREE.BufferGeometry(); o.layers.disableAll();      // the mesh itself only holds the tiles now
    }
  }
  // a row of things that never move: only those within reach of the eye are drawn
  row(o) {
    const n = o.count, g = o.geometry; if (!n || !o.isInstancedMesh) return; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, r = s.radius + s.center.length();
    this.I.push({ o, n, R: Math.min(480, 60 + r * 70) * (this.low ? 1 : 3), m: o.instanceMatrix.array.slice(0, 16 * n), c: o.instanceColor?.array.slice(0, 3 * n) });
  }
  // after the last row: join what can be joined, and note what may stand empty
  pack(scene, root) {
    if (this.low) { const S = this.I.filter(({ o }) => o.material.userData.kit === '{}' && !o.instanceColor && ['position', 'normal', 'color', 'glow'].every(k => o.geometry.attributes[k])); if (S.length > 1) { this.P = new Pack(S, root); this.I = this.I.filter(q => !S.includes(q)); } }
    this.E = []; scene.traverse(o => { if (this.low && o.isMesh && o.castShadow && (o.geometry.index || o.geometry.attributes.position)?.count <= 24) o.castShadow = false;      // posters and panels: what they hang on throws the shadow
      if (o.isInstancedMesh && o.layers.mask) this.E.push(o); for (const m of [o.material].flat()) if (m?.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; });
  }
  // single boards, doors and signs in these groups, some of them added later: left out once they are a few dots on the screen
  small(...groups) { this.G = groups.filter(Boolean).map(g => ({ g, n: -1 })); }
  gather() {
    this.S = []; for (const q of this.G) { q.n = q.g.children.length; q.g.updateMatrixWorld(true); q.g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position || !o.frustumCulled) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r > 9) return; const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); this.S.push({ o, x: c.x, z: c.z, R: 25 + r * (this.low ? 60 : 150) }); }); }
  }
  update(eye, up) {
    for (const o of this.E || []) if (o.count) o.layers.enable(0); else o.layers.disable(0);      // an empty set still costs a draw
    if (this.G.some(q => q.n !== q.g.children.length)) { this.gather(); this.at = null; }
    const a = this.at; if (a && Math.hypot(a.x - eye.x, a.z - eye.z) < 9 && Math.abs(a.y - up) < 9) return; this.at = { x: eye.x, z: eye.z, y: up }; const more = Math.max(0, up - 12) * 2.5, near = (this.low ? NEAR : NEAR * 2.6) + more;
    for (const t of this.T) { const d = t.box.distanceToPoint(P.set(eye.x, (t.box.min.y + t.box.max.y) / 2, eye.z)), far = d > near; if (t.R) { t.q.on = Math.hypot(t.q.s.center.x - eye.x, t.q.s.center.z - eye.z) < t.R + more; continue; } if (t.q) { t.q.on = !far || t.q.f > 0; t.q.far = far; continue; } t.m.visible = (!far || !!t.far) && d < t.gone + more * 3; t.m.geometry = far && t.far ? t.far : t.all; }
    for (const s of this.S) if (Math.hypot(s.x - eye.x, s.z - eye.z) < s.R + more) s.o.layers.enable(0); else s.o.layers.disable(0);
    this.P?.update(eye, more);
    for (const { o, n, R, m, c } of this.I) {
      const M = o.instanceMatrix.array, C = o.instanceColor?.array, q = (R + more) ** 2; let k = 0;
      for (let i = 0; i < n; i++) { const x = m[16 * i + 12] - eye.x, z = m[16 * i + 14] - eye.z; if (x * x + z * z > q) continue; for (let j = 0; j < 16; j++) M[16 * k + j] = m[16 * i + j]; if (c) for (let j = 0; j < 3; j++) C[3 * k + j] = c[3 * i + j]; k++; }
      o.count = k; o.instanceMatrix.needsUpdate = true; if (c) o.instanceColor.needsUpdate = true;
    }
  }
}

// value noise read from a 256 x 256 picture: one look-up in place of four hashes. Call before the first frame.
const NOISE = /float (\w+)\(vec2 p\)\s*\{ vec2 i = floor\(p\), f = fract\(p\); f = f\*f\*\(3\.-2\.\*f\); return mix\(mix\([^;]*;\s*\}/g;
export function quickNoise(scene) {
  const N = 256, d = new Uint8Array(N * N); let s = 7; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const u = { value: t }, seen = new Set();
  const cut = f => { let k = 0; return f.replace(NOISE, (_, n) => `${k++ ? '' : 'uniform sampler2D uNz; '}float ${n}(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(uNz, (i + f*f*(3.-2.*f) + .5) / 256.).r; }`); };
  scene.traverse(o => { for (const m of [o.material].flat()) {
    if (!m || seen.has(m)) continue; seen.add(m);
    if (m.isShaderMaterial) { const f = cut(m.fragmentShader); if (f !== m.fragmentShader) { m.fragmentShader = f; m.uniforms.uNz = u; m.needsUpdate = true; } continue; }
    if (!Object.hasOwn(m, 'onBeforeCompile')) continue; const go = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { go.call(this, s, r); const f = cut(s.fragmentShader); if (f !== s.fragmentShader) { s.fragmentShader = f; s.uniforms.uNz = u; } }; m.customProgramCacheKey = () => key + 'nz';
  } });
  return seen.size;
}
