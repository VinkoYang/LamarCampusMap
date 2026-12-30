// The bottom of each shoe: up to 16 of its lowest points, spread from heel to toe tip and across, and the very front and back, taken once per look from the
// avatar's own model. Each keeps how much it follows the foot and the toes, so for any pose we know where the sole is, not only where
// the ankle is.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3();
export function soles(a, J) {
  if (a.soles !== undefined) return a.soles; const g = a.g, P = g.attributes.position?.array, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, out = {};
  if (!P?.length) return a.soles = null;
  for (const s of ['L', 'R']) {
    const f = J[s + ' Foot'], t = J[s + ' Toe0'], C = []; let lo = 9, z0 = 9, z1 = -9, xm = 0;
    for (let i = 0; i < si.count; i++) {
      let wf = 0, wt = 0; for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (j === f) wf += w; else if (t !== undefined && j === t) wt += w; }
      if (wf + wt < .6) continue; C.push([i, wf / (wf + wt), wt / (wf + wt)]); lo = Math.min(lo, P[3 * i + 1]);
    }
    const low = C.filter(c => P[3 * c[0] + 1] < lo + .03); for (const c of low) { const z = P[3 * c[0] + 2]; z0 = Math.min(z0, z); z1 = Math.max(z1, z); xm += P[3 * c[0]] / low.length; }
    const cell = new Map(); for (const c of low) { const i = c[0], k = Math.min(7, Math.floor((P[3 * i + 2] - z0) / (z1 - z0 + 1e-6) * 8)) * 2 + (P[3 * i] < xm ? 0 : 1), o = cell.get(k); if (!o || P[3 * i + 1] < P[3 * o[0] + 1]) cell.set(k, c); }
    for (const [k, better] of [[16, (a, b) => P[3 * a + 2] > P[3 * b + 2]], [17, (a, b) => P[3 * a + 2] < P[3 * b + 2]]]) cell.set(k, C.reduce((b, c) => !b || better(c[0], b[0]) ? c : b, null));      // the front of the toe cap and the back of the heel, for a foot on tiptoe or on its heel
    const at = (i, j) => V().set(P[3 * i], P[3 * i + 1], P[3 * i + 2]).applyMatrix4(a.inv[j]);
    const ank = V().setFromMatrixPosition(a.inv[f].clone().invert()); out.toe = Math.max(out.toe || 0, P[3 * cell.get(16)[0] + 2] - ank.z); out.heel = Math.max(out.heel || 0, ank.z - P[3 * cell.get(17)[0] + 2]);      // how far the shoe reaches ahead of the ankle and behind it
    out[s] = [...cell.values()].map(([i, wf, wt]) => ({ wf, wt, f: at(i, f), t: wt ? at(i, t) : null }));
  }
  return a.soles = out;
}
// the sole points of foot s, relative to the ankle, in the body frame, for a foot turned to wf and toes bent by qt (their own rotation).
// The vectors of out are used again: read them before the next call
export function solePoints(p, J, s, wf, qt, out = []) {
  const L = soles(p.a, J); if (!L) return null; const t = J[s + ' Toe0']; if (t !== undefined) { Q.copy(wf).multiply(qt); B.copy(p.a.off[t]).applyQuaternion(wf); }
  let i = 0; for (const o of L[s]) { const v = (out[i] ||= V()).copy(o.f).applyQuaternion(wf).multiplyScalar(o.wf); i++; if (o.t) v.add(A.copy(o.t).applyQuaternion(Q).add(B).multiplyScalar(o.wt)); }
  out.length = i;
  return out;
}
