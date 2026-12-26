// The shadows of what never moves: walls, roofs, lamps, benches, fences. For the sun only the place of a corner counts, not its colour, so
// all of them go into one list of triangles, and each frame the graphics chip gets the pieces inside the shadow map in one go instead
// of a few hundred. A thing that is moved after all, like a bicycle somebody takes, leaves the list and throws its own shadow again.
import * as THREE from 'three';

const CELL = 32, SLACK = 1, V = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Sphere(), FLIP = [1, 0, 2];
const plain = o => { const m = o.material, g = o.geometry; return o.isMesh && o.castShadow && !o.isSkinnedMesh && !o.isBatchedMesh && !Array.isArray(m) && !o.customDepthMaterial && m.visible && !m.transparent && !m.alphaTest && !m.alphaMap && !m.alphaToCoverage && !m.displacementMap && !m.wireframe && !m.clippingPlanes && g.attributes.position?.count && !g.morphAttributes.position && g.drawRange.count === Infinity; };

export class StillShade {
  constructor(root, sun, lighter, not = []) {
    this.sun = sun; this.li = lighter; this.D = []; this.sets = []; root.updateMatrixWorld(true); const by = {}, rows = new Map(lighter.I.map(q => [q.o, q])), skip = new Set(not);
    const go = o => { if (skip.has(o)) return; if (plain(o) && (!o.isInstancedMesh || rows.has(o))) { const m = o.material; (by[m.shadowSide ?? FLIP[m.side]] ||= []).push(o); } for (const c of o.children) go(c); }; go(root);
    for (const side in by) this.sets.push(this.join(by[side], +side, rows)); root.add(...this.sets.map(s => s.mesh));
  }
  join(L, side, rows) {
    let nv = 0, ni = 0; const len = g => g.index ? g.index.count : g.attributes.position.count; for (const o of L) { const k = rows.get(o)?.n ?? 1, g = o.geometry; nv += k * g.attributes.position.count; ni += k * len(g); }
    const p = new Float32Array(3 * nv), I = new Uint32Array(ni), parts = []; let v = 0;
    const put = (src, g, m, x, z, R) => {      // one thing, or one of a row: large ones fall into squares, so that only what is near is drawn
      const A = g.attributes.position, X = g.index, n = len(g), back = m.determinant() < 0, T = new Map(), v0 = v; for (let i = 0; i < A.count; i++, v++) V.fromBufferAttribute(A, i).applyMatrix4(m).toArray(p, 3 * v);
      for (let k = 0; k < n; k += 3) { const t = [0, 1, 2].map(j => v0 + (X ? X.getX(k + j) : k + j)); if (back) t.reverse(); const id = n < 3000 ? 0 : Math.floor((p[3 * t[0]] + p[3 * t[1]] + p[3 * t[2]]) / 3 / CELL) * 4096 + Math.floor((p[3 * t[0] + 2] + p[3 * t[1] + 2] + p[3 * t[2] + 2]) / 3 / CELL); (T.get(id) || T.set(id, []).get(id)).push(...t); }
      for (const tri of T.values()) { const box = new THREE.Box3(); for (const i of tri) box.expandByPoint(V.fromArray(p, 3 * i)); box.getBoundingSphere(S); parts.push({ src, tri, x: S.center.x, y: S.center.y, z: S.center.z, r: S.radius + SLACK, ox: x, oz: z, R }); }
    };
    for (const o of L) {
      const q = rows.get(o), src = { o, m: o.matrixWorld.clone(), ver: o.geometry.attributes.position.version, geo: this.li.T.some(t => t.m === o) ? null : o.geometry, on: true, gone: false }; this.D.push(src); o.castShadow = false;
      if (!q) put(src, o.geometry, o.matrixWorld, 0, 0, Infinity); else for (let i = 0; i < q.n; i++) { M.fromArray(q.m, 16 * i); const x = M.elements[12], z = M.elements[14]; put(src, o.geometry, M.premultiply(o.matrixWorld), x, z, q.R); }
    }
    // neighbours lie side by side in the list, so that many pieces make one run
    const key = q => (Math.floor(q.x / CELL) + 512) * 4096 + Math.floor(q.z / CELL) + 512; for (const q of parts) q.k = key(q); parts.sort((a, b) => a.k - b.k); let k = 0; for (const q of parts) { q.a = k; I.set(q.tri, k); k += q.n = q.tri.length; q.tri = null; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(); const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false })); mesh.material.shadowSide = side; mesh.castShadow = true; mesh.matrixAutoUpdate = false;
    const set = { mesh, parts, at: new Int32Array(parts.length), cnt: new Int32Array(parts.length), n: 0 };
    mesh.intersectsFrustum = f => f === this.sun.shadow.getFrustum() && this.pick(set, f);      // for the sun only, never for the picture itself
    mesh.onAfterShadow = R => this.rest(set, R); return set;
  }
  // has something been moved, hidden or taken away?
  watch() { for (const s of this.D) { if (s.gone) continue; const { o } = s, e = o.matrixWorld.elements, w = s.m.elements; let p = o, on = o.isInstancedMesh || !!(o.layers.mask & 1); while (p.parent) { on &&= p.visible; p = p.parent; } if (!p.isScene || !e.every((x, i) => x === w[i]) || (s.geo && s.geo !== o.geometry) || o.geometry.attributes.position.version !== s.ver && s.geo) { s.gone = true; o.castShadow = true; } s.on = on; } }
  // the choice holds until the shadow map has moved nearly as far as the slack; a quarter of a second at most, for things that are moved
  held(set, P, at) { const w = set.was ||= { p: new Float64Array(24), at: null, n: 99 }; let same = w.at === at && ++w.n < 15; for (let k = 0; k < 6; k++) { const { normal: u, constant: c } = P[k], q = 4 * k; if (Math.abs(w.p[q] - u.x) + Math.abs(w.p[q + 1] - u.y) + Math.abs(w.p[q + 2] - u.z) > .0005 || Math.abs(w.p[q + 3] - c) > .5) same = false; } if (same) return true; w.at = at; w.n = 0; P.forEach(({ normal: u, constant: c }, k) => w.p.set([u.x, u.y, u.z, c], 4 * k)); return false; }
  pick(set, f) {
    const P = f.planes, at = this.li.at; if (this.held(set, P, at)) return set.n > 0; if (set === this.sets[0]) this.watch(); const more = at ? Math.max(0, at.y - 12) * 2.5 : 0, { at: A, cnt: C } = set; let n = 0, end = -1;
    for (const q of set.parts) {
      if (q.src.gone || !q.src.on) continue; if (at && q.R !== Infinity) { const x = q.ox - at.x, z = q.oz - at.z; if (x * x + z * z > (q.R + more) ** 2) continue; }
      let inn = true; for (let k = 0; k < 6; k++) { const { normal: u, constant: c } = P[k]; if (u.x * q.x + u.y * q.y + u.z * q.z + c < -q.r) { inn = false; break; } } if (!inn) continue;
      if (q.a === end) C[n - 1] += q.n; else { A[n] = q.a * 4; C[n++] = q.n; } end = q.a + q.n;
    }
    set.n = n; if (n) set.mesh.geometry.setDrawRange(A[0] / 4, C[0]); return n > 0;
  }
  // the first run went the usual way and left everything set up; the others follow
  rest({ at, cnt, n }, R) {
    if (n < 2) return; const gl = R.getContext(), X = R.extensions.get('WEBGL_multi_draw'); let all = 0; for (let i = 1; i < n; i++) all += cnt[i];
    if (X) { X.multiDrawElementsWEBGL(gl.TRIANGLES, cnt, 1, gl.UNSIGNED_INT, at, 1, n - 1); R.info.update(all, gl.TRIANGLES, 1); } else for (let i = 1; i < n; i++) { gl.drawElements(gl.TRIANGLES, cnt[i], gl.UNSIGNED_INT, at[i]); R.info.update(cnt[i], gl.TRIANGLES, 1); }
  }
}
