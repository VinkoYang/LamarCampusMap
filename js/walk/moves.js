// Movement captured from real people: CMU Graphics Lab Motion Capture Database, turned into our skeleton by tools/build_moves.py. Loaded when somebody nearby first needs it.
import * as THREE from 'three';

let moves; const Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), A = new THREE.Vector3();
export const captured = () => moves ||= Promise.all([fetch('data/walk/people/moves.json').then(r => r.json()), fetch('data/walk/people/moves.bin').then(r => r.arrayBuffer())]).then(([m, b]) => {
  const W = m.joints.length * 4, M = {}, R = new Float32Array(b, 0, m.clips[0].at / 4), rest = Array.from({ length: R.length / 4 }, (_, j) => new THREE.Quaternion().fromArray(R, 4 * j)), at = new Int16Array(rest.length).fill(-1); m.joints.forEach((j, i) => { at[j] = i * 4; });
  for (const c of m.clips) M[c.name] = { ...c, W, rest, at, T: (c.frames - 1) / c.fps, P: new Float32Array(b, c.at, c.frames * 3), Q: new Int16Array(b, c.at + c.frames * 12, c.frames * W) }; return M;
}).catch(e => { moves = null; throw e; });

// A pose for Person: the clip at p.clock seconds. lag = seconds behind the others, rate = a touch slower or faster, arms = only the arms, over whatever the legs do, then(p, k) = a last touch such as closing the hands
export function play(c, { lag = 0, rate = 1, arms = null, then = null } = {}) {
  const n = c.frames, { P, Q, W, rest, at } = c;
  return (p, k) => {
    let f = (p.clock * rate - lag) * c.fps; f = c.once ? Math.max(0, Math.min(n - 1.001, f)) : ((f % (n - 1)) + n - 1) % (n - 1); const i = f | 0; f -= i; const a = i * W, b = a + W, h = p.a.hip, on = j => (P[3 * i + j] + (P[3 * i + 3 + j] - P[3 * i + j]) * f) * h;
    if (!arms) p.hip.lerp(A.set(on(0), on(1), on(2)), k);
    for (let j = 0; j < rest.length; j++) {
      if (arms && !arms.has(j)) continue; const o = at[j]; if (o < 0) { p.q[j].slerp(rest[j], k); continue; }
      Qa.fromArray(Q, a + o); Qb.fromArray(Q, b + o); if (Qa.dot(Qb) < 0) Qb.set(-Qb.x, -Qb.y, -Qb.z, -Qb.w); Qa.set(Qa.x + (Qb.x - Qa.x) * f, Qa.y + (Qb.y - Qa.y) * f, Qa.z + (Qb.z - Qa.z) * f, Qa.w + (Qb.w - Qa.w) * f).normalize(); p.q[j].slerp(Qa, k);
    }
    p.fk(); then?.(p, k);
  };
}
// all joints that hang from a shoulder
export const armsOf = J => new Set(Object.keys(J).filter(n => /^[LR] (Clavicle|UpperArm|Forearm|Hand|Finger)/.test(n)).map(n => J[n]));
// fingers closed round something: s = 'L ' or 'R '
export function fist(p, J, s, k) {
  const h = p.p[J[s + 'Hand']], x = h.x - p.p[J[s + 'Forearm']].x, y = h.y - p.p[J[s + 'Forearm']].y, z = h.z - p.p[J[s + 'Forearm']].z, l = Math.hypot(x, y, z) || 1, m = s === 'L ' ? -1 : 1;
  for (const f of ['1', '2', '3', '4']) { const a = s + 'Finger' + f; p.aim(a, a + '1', x / l + .45 * m, y / l - .25, z / l, k); p.aim(a + '1', a + '2', -x / l + .5 * m, -y / l - .2, -z / l + .15, k); }
}
