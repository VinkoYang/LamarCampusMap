// Still things that belong together go into one mesh, so that they cost one draw instead of one each. Only what is marked for it with
// userData.join, a name shared by those that go together, as most small things on the campus may be taken, opened or hidden one day.
import * as THREE from 'three'; import { tiled } from './tiled.js';

const P = new THREE.Vector3(), N = new THREE.Matrix3();
// lighter: for the campus, where small things far away are left out
export function joinStill(root, lighter) {
  root.updateMatrixWorld(true); const by = {}; root.traverse(o => { if (o.userData.join) (by[o.userData.join] ||= []).push(o); });
  for (const L of Object.values(by)) {
    if (L.length < 2) continue; let nv = 0; for (const o of L) nv += o.geometry.attributes.position.count; const p = new Float32Array(3 * nv), n = new Float32Array(3 * nv), u = new Float32Array(2 * nv), rows = new Map(), tiles = []; let v = 0;
    for (const o of L) {
      const { attributes: A, index: X, groups } = o.geometry, c = A.position.count; N.getNormalMatrix(o.matrixWorld);
      const M = [o.material].flat(), G = M.length > 1 ? groups : [{ start: 0, count: X.count, materialIndex: 0 }], all = []; for (const g of G) { const m = M[g.materialIndex], T = rows.get(m) || rows.set(m, []).get(m); for (let i = 0; i < g.count; i++) { const k = v + X.getX(g.start + i); T.push(k); all.push(k); } }
      const box = new THREE.Box3(); for (let i = 0; i < c; i++, v++) { box.expandByPoint(P.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld)); P.toArray(p, 3 * v); P.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize().toArray(n, 3 * v); u[2 * v] = A.uv.getX(i); u[2 * v + 1] = A.uv.getY(i); } tiles.push({ all, far: [], box });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); let k = 0; const I = []; for (const T of rows.values()) { g.addGroup(k, T.length, g.groups.length); k += T.length; for (const i of T) I.push(i); } g.setIndex(I);
    const mats = [...rows.keys()], big = new THREE.Mesh(g, mats.length > 1 ? mats : mats[0]); big.castShadow = L[0].castShadow; big.receiveShadow = L[0].receiveShadow; let put = big;
    if (mats.length === 1) { const { mesh, Q } = tiled(big, tiles); put = mesh; if (lighter) for (const q of Q) lighter.T.push({ q, m: mesh, box: q.box, R: 25 + q.s.radius * 150 }); }      // each is left out on its own when out of sight or too small to see
    for (const o of L) o.removeFromParent(); root.add(put);
  }
}
