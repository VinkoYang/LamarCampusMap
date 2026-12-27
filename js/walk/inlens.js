// People outside the lens are left out, with all they wear and carry, and so are those whose shadow cannot reach the shadow map. One
// ball stands for the whole person. The body and the head lie side by side in the list of triangles and both are solid, so their
// shadow is drawn in one go; hair has holes in it and stays on its own.
import * as THREE from 'three';

const B = new THREE.Sphere(), solid = m => m && m.visible && !m.transparent && !m.alphaTest && !m.alphaMap;
const fromSun = f => f.planes[0].normal.dot(f.planes[1].normal) < -.9999;      // left and right side by side: the straight view of a sun, not of an eye
function forSun(g, mats) {
  const L = []; for (const q of g.groups) { const p = L[L.length - 1], m = mats[q.materialIndex]; if (p && solid(m) && solid(mats[p.materialIndex]) && m.side === mats[p.materialIndex].side && p.start + p.count === q.start) p.count += q.count; else L.push({ ...q }); } return L;
}
// o: the body, or something that p has on or in the hand
export function inLens(o, p) {
  const e = p.root.matrixWorld.elements, body = o === p.mesh; o.frustumCulled = true;
  o.intersectsFrustum = f => {
    B.center.set(e[12], e[13] + 1, e[14]); B.radius = 2.6; if (!f.intersectsSphere(B)) return false;      // room for an umbrella, a leap, somebody lying down
    if (body && fromSun(f)) { const g = o.geometry, k = g.userData; k.eye = g.groups; g.groups = k.sun ||= forSun(g, o.material); } return true;
  };
  // three.js has the list in hand by now: put the old one back, as others read it
  if (body) o.onBeforeShadow = () => { const g = o.geometry; if (g.userData.eye) { g.groups = g.userData.eye; g.userData.eye = null; } };
}
