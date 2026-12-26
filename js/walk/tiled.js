// A big mesh that is cut into tiles, drawn in one go. The tiles share their corners and their material, so the graphics chip can be
// handed a list of pieces instead of one order for each. Every tile is still looked at on its own: those outside the lens are left
// out, and the rest come nearest first, just as three.js would have drawn them one by one.
import * as THREE from 'three';

const V = new THREE.Vector4(), VP = new THREE.Matrix4();
// the pieces after the first, which three.js has drawn itself and left everything set up for
export function runs(R, at, cnt, n) {
  if (n < 2) return; const gl = R.getContext(), X = R.extensions.get('WEBGL_multi_draw'); let all = 0; for (let i = 1; i < n; i++) all += cnt[i];
  if (X) { X.multiDrawElementsWEBGL(gl.TRIANGLES, cnt, 1, gl.UNSIGNED_INT, at, 1, n - 1); R.info.update(all, gl.TRIANGLES, 1); } else for (let i = 1; i < n; i++) { gl.drawElements(gl.TRIANGLES, cnt[i], gl.UNSIGNED_INT, at[i]); R.info.update(cnt[i], gl.TRIANGLES, 1); }
}
// only what is solid and throws its shadow the usual way: glass has to be sorted among other glass
export const joins = o => { const m = o.material; return !m.transparent && !m.wireframe && (!o.castShadow || !o.customDepthMaterial && !m.alphaTest && !m.alphaMap); };

// o: the big mesh, L: its tiles { all, far, box }, both lists being corners. Gives the mesh that takes their place, and a handle for each tile
export function tiled(o, L) {
  let k = 0; const Q = L.map(t => { const q = { box: t.box, s: t.box.getBoundingSphere(new THREE.Sphere()).applyMatrix4(o.matrixWorld), a: k, n: t.all.length, b: 0, f: t.far.length, on: true, far: false, z: 0 }; k += q.n; return q; }), whole = k;
  L.forEach((t, i) => { Q[i].b = k; k += t.far.length; }); const I = new Uint32Array(k); L.forEach((t, i) => { I.set(t.all, Q[i].a); I.set(t.far, Q[i].b); });
  const g = new THREE.BufferGeometry(); for (const n in o.geometry.attributes) g.setAttribute(n, o.geometry.attributes[n]); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData.whole = whole;      // what follows are the thinned lists, not for shadows
  g.boundingBox = L.reduce((b, t) => b.union(t.box), new THREE.Box3()); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, o.material), P = Q.slice(), at = new Int32Array(L.length), cnt = new Int32Array(L.length); let n = P.length;
  m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false;
  m.intersectsFrustum = f => { n = 0; for (const q of Q) if (q.on && f.intersectsSphere(q.s)) P[n++] = q; return n > 0; };
  m.onBeforeRender = (R, scene, cam) => {
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (let i = 0; i < n; i++) { const q = P[i]; q.z = V.set(q.s.center.x, q.s.center.y, q.s.center.z, 1).applyMatrix4(VP).z; let j = i; for (; j && P[j - 1].z > q.z; j--) P[j] = P[j - 1]; P[j] = q; }
    for (let i = 0; i < n; i++) { const q = P[i]; at[i] = 4 * (q.far ? q.b : q.a); cnt[i] = q.far ? q.f : q.n; } g.setDrawRange(at[0] / 4, cnt[0]);
  };
  m.onAfterRender = R => runs(R, at, cnt, n);
  return { mesh: m, Q };
}
