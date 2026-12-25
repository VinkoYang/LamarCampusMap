// People keeping fit outdoors: a yoga class on the lawn and a few doing jumping jacks, squats, lunges and twists near the recreation center.
// The classes, their places and hours are made up; joggers on the paths and the track are in crowd.js.
import { person as fresh } from './warm.js'; import * as THREE from 'three';
import { Person } from './people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Movement captured from real people: CMU Graphics Lab Motion Capture Database, turned into our skeleton by tools/build_moves.py. Loaded when the first group comes near
let moves; const load = () => moves ||= Promise.all([fetch('data/walk/people/moves.json').then(r => r.json()), fetch('data/walk/people/moves.bin').then(r => r.arrayBuffer())]).then(([m, b]) => ({ b, ...Object.fromEntries(m.clips.map(c => [c.name, c])) })).catch(e => { moves = null; throw e; });
const Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion();
// plays a captured clip on a person, lag seconds behind the group and a touch slower or faster
export const play = (M, name, lag, rate = 1) => {
  const c = M[name], n = c.frames, P = c.P, Q = c.Q, W = c.W;
  return (p, k) => {
    let f = (((p.clock * rate - lag) * c.fps) % (n - 1) + n - 1) % (n - 1); const i = f | 0; f -= i; const a = i * W, b = a + W, h = p.a.hip, at = j => (P[3 * i + j] + (P[3 * i + 3 + j] - P[3 * i + j]) * f) * h;
    p.hip.lerp(V(at(0), at(1), at(2)), k); for (let j = 0, o = 0; o < W; j++, o += 4) { Qa.fromArray(Q, a + o); Qb.fromArray(Q, b + o); if (Qa.dot(Qb) < 0) Qb.set(-Qb.x, -Qb.y, -Qb.z, -Qb.w); Qa.set(Qa.x + (Qb.x - Qa.x) * f, Qa.y + (Qb.y - Qa.y) * f, Qa.z + (Qb.z - Qa.z) * f, Qa.w + (Qb.w - Qa.w) * f).normalize(); p.q[j].slerp(Qa, k); }
    p.fk();
  };
};
export const captured = async nj => { const M = await load(); for (const c of Object.values(M)) if (c.fps && !c.P) { c.W = nj * 4; c.P = new Float32Array(M.b, c.at, c.frames * 3); c.Q = new Int16Array(M.b, c.at + c.frames * 12, c.frames * c.W); } return M; };
const DRILL = [['squat', 0, 1], ['jacks', .3, 1], ['lunge', 2, 1], ['twist', 0, 1]];
const SPORT = ['Sports_Male_04', 'Sports_Female_02', 'Female_Adult_12', 'Male_Adult_01', 'Female_Adult_17', 'Male_Adult_10', 'Male_Adult_17', 'Male_Adult_16', 'Male_Adult_09'], WEAR = { pack: 0, nospecs: 1, legs: '#1b1e24' };
export class Active {
  constructor(W, scene, joints) {
    this.w = W; this.scene = scene; this.J = joints; this.S = []; this.peds = [];
    // the closest piece of open lawn to a wish, big enough for everybody
    const site = (kind, x, z, spots, hours, yaw) => { for (let d = 0; d < 60; d += 3) for (let i = 0; i < (d ? 14 : 1); i++) { const a = i * .449 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, c = Math.cos(yaw), s = Math.sin(yaw), at = ([u, v]) => [X + u * c + v * s, Z - u * s + v * c]; if (spots.every(q => { const [x, z] = at(q); return W.lawnAt(x, z, 1.1) && !W.onWalk(x, z, .8) && !W.blocked(x, z, undefined, .9) && !W.under(x, z); })) { this.S.push({ kind, x: X, z: Z, yaw, hours, L: [], spots: spots.map(at) }); return; } } };
    const rows = (n, lead) => [[0, lead], ...Array.from({ length: n - 1 }, (_, i) => [((i % 3) - 1) * 2.2, -Math.floor(i / 3) * 2.6])]; const few = W.q.low;
    site('yoga', 42, -336, rows(few ? 3 : 7, 2.9), [[6.5, 11.5], [14, 19.8]], 2.4); site('drill', -112, -196, rows(few ? 2 : 4, 2.6), [[6, 11.5], [14.5, 20.5]], .4); if (!few) site('yoga', -150, -150, rows(4, 2.9), [[6.5, 9.5], [16.5, 19.5]], 1.2);
    const mats = new THREE.InstancedMesh(new THREE.BoxGeometry(.66, .015, 1.85), new THREE.MeshStandardMaterial({ roughness: .9 }), 24), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(); mats.receiveShadow = true; mats.frustumCulled = false; mats.count = 0; this.mats = mats; W.group.add(mats);
    this.lay = () => { let n = 0; for (const s of this.S) if (s.on && s.kind === 'yoga') s.spots.forEach(([x, z], i) => { mats.setMatrixAt(n, M.compose(V(x, W.stand(x, z) + .035, z), Q.setFromAxisAngle(V(0, 1, 0), s.yaw), V(1, 1, 1))); mats.setColorAt(n++, C.set(['#5a3f8c', '#1f7a72', '#b23a5a', '#2d5fa8', '#d98a2b', '#6b7f3a', '#8a4fa0'][i % 7])); }); mats.count = n; mats.visible = n > 0; if (n) { mats.instanceMatrix.needsUpdate = true; mats.instanceColor.needsUpdate = true; } };
  }
  async fill(s) {
    if (this.busy) return; this.busy = true; let M; try { M = await captured(Object.keys(this.J()).length); } catch { this.busy = false; return; } const i = s.L.length, no = this.S.indexOf(s) * 3 + i, p = await Person.make(SPORT[no % SPORT.length], this.scene); p.dress(no * 71 + 5, WEAR); p.root.visible = false; await fresh(p, this.scene); p.root.visible = true; p.J = this.J(); p.clock = 0; const [x, z] = s.spots[i], lead = i === 0; p.pos.set(x, this.w.stand(x, z) + (s.kind === 'yoga' ? .04 : 0), z); p.yaw = lead ? s.yaw + Math.PI : s.yaw; p.pose = p.last = s.kind === 'yoga' ? play(M, 'yoga', lead ? 0 : .35 + (i * .37) % .8) : play(M, ...DRILL[i % 4]); p.poseK = 1; p.flat = true; s.L.push(p); this.busy = false;
  }
  update(time, dt, P, cam) {
    const W = this.w, h = W.hour ?? 14, fair = !/rain|snow|drizzle/.test(W.weather || ''); this.peds.length = 0; let ch = false;
    for (const s of this.S) {
      const d = Math.hypot(s.x - P.x, s.z - P.z), on = fair && d < 120 && s.hours.some(([a, b]) => h > a && h < b); if (on !== !!s.on) { s.on = on; ch = true; } if (on && s.L.length < s.spots.length) this.fill(s);
      for (const p of s.L) { p.root.visible = on; if (!on) continue; this.peds.push(p.pos); if (cam && (p.pos.x - cam.position.x) * cam.dx + (p.pos.z - cam.position.z) * cam.dz < -4 && d > 12) { p.root.visible = false; continue; } p.clock = time; p.mesh.castShadow = d < 45; p.update(dt); }
    } if (ch) this.lay();
  }
}
