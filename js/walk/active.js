// People keeping fit outdoors: a yoga class on the lawn and a few doing jumping jacks, squats and lunges near the recreation center.
// The classes, their places and hours are made up; joggers on the paths and the track are in crowd.js.
import { person as fresh } from './warm.js'; import * as THREE from 'three';
import { Person } from './people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, HALVES = [['L ', 1], ['R ', -1]];
const arms = (p, x, y, z, a, b, c, k) => { for (const [s, m] of HALVES) { p.aim(s + 'UpperArm', s + 'Forearm', x * m, y, z, k); p.aim(s + 'Forearm', s + 'Hand', a * m, b, c, k); } };
const hip = (p, x, y, z, k) => { p.hip.x += (x - p.hip.x) * k; p.hip.y += (y - p.hip.y) * k; p.hip.z += (z - p.hip.z) * k; p.fk(); };
const leg = (p, s, m, x, y, z, px, pz, k, toe = [.15, -.15, 1]) => { p.ik(s + 'Thigh', s + 'Calf', s + 'Foot', x, y, z, px, 0, pz, k); p.aim(s + 'Foot', s + 'Toe0', toe[0] * m, toe[1], toe[2], k); };
const flat = (p, h, k, f) => { hip(p, 0, h, f || 0, k); };
// The thighs hang from the spine in this skeleton: bend the back first, then put the legs back on the ground.
// yoga: each pose bends the body part of the way, so one flows into the next
const POSES = {
  tall: (p, k) => { arms(p, .18, 1, 0, -.12, 1, .03, k); },
  prayer: (p, k) => { for (const [s, m] of HALVES) p.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', .035 * m, p.hip.y + .33, .22, m, -.5, -.2, k); },
  warrior: (p, k) => { const H = p.H; hip(p, .12, H * .76, 0, k); leg(p, 'L ', 1, .62, .10, 0, 1, .15, k, [1, -.15, .1]); leg(p, 'R ', -1, -.62, .10, 0, -.4, 1, k, [.25, -.15, 1]); arms(p, 1, .02, 0, 1, .02, 0, k); p.gz = 1.15 * k; },
  tree: (p, k) => { leg(p, 'R ', -1, .05, p.hip.y - .40, .07, -1, .35, k, [-.2, -1, .1]); arms(p, .32, 1, .02, -.42, 1, 0, k); },
  fold: (p, k) => { hip(p, 0, p.H * .97, -.14, k); p.twist('Spine', 1, 0, 0, 1.75 * k); for (const [s, m] of HALVES) leg(p, s, m, .11 * m, .09, .0, .1 * m, 1, k); arms(p, .1, -1, .12, 0, -1, .1, k); p.twist('Neck', 1, 0, 0, .3 * k); },
  dog: (p, k) => { hip(p, 0, p.H * .86, -.12, k); p.twist('Pelvis', 1, 0, 0, 2.12 * k); for (const [s, m] of HALVES) { leg(p, s, m, .13 * m, .11, -.62, .05 * m, 1, k, [.05, -.6, 1]); p.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', .2 * m, .07, .80, m, .2, 0, k); p.aim(s + 'Hand', s + 'Finger2', .05 * m, -.1, 1, k); } },
  sit: (p, k) => { p.body('lawn', k); },
};
const FLOW = ['prayer', 'tall', 'fold', 'dog', 'fold', 'tall', 'warrior', 'prayer', 'tree', 'prayer', 'sit', 'sit'];
// where the feet stand in each pose: [half width, height, ahead for the left foot, for the right]
const FEET = { prayer: [.10, .085, 0, 0], tall: [.10, .085, 0, 0], fold: [.11, .09, 0, 0], dog: [.13, .11, -.62, -.62], warrior: [.62, .10, 0, 0] };
const yoga = lag => (p, k) => { const t = p.clock * .13 + 40 + lag, i = Math.floor(t), e = sm((t - i) * 3.2), a = FLOW[i % FLOW.length], b = FLOW[(i + 1) % FLOW.length]; if (a === b) { POSES[a](p, k); return; } if (e < 1) POSES[a](p, k * (1 - e)); if (e > 0) POSES[b](p, k * e); const A = FEET[a], B = FEET[b]; if (A && B && e > 0 && e < 1 && k > .9) { const q = A.map((v, i) => v + (B[i] - v) * e), up = a === 'dog' || b === 'dog' ? .10 * Math.sin(Math.PI * e) : 0; for (const [s, m] of HALVES) { leg(p, s, m, q[0] * m, q[1] + up, q[2], .15 * m, 1, 1, [.15, -.3, 1]); } } };
const feet = p => HALVES.map(([s]) => p.p[p.J[s + 'Foot']].clone());
const DRILL = {
  jacks: (p, k) => { const u = (1 - Math.cos(p.clock * 6)) / 2, F = feet(p), up = .07 * Math.abs(Math.sin(p.clock * 6)); hip(p, 0, p.H * (1 - .035 * u) + up, 0, k); HALVES.forEach(([s, m], i) => leg(p, s, m, (.10 + .30 * u) * m, F[i].y + up, 0, .3 * m, 1, k)); const a = .25 + 2.7 * u; arms(p, Math.sin(a), -Math.cos(a), .08, Math.sin(a + .12), -Math.cos(a + .12), .12, k); },
  squat: (p, k) => { const u = sm((1 - Math.cos(p.clock * 2.5)) / 2), F = feet(p); hip(p, 0, p.H * (1 - .42 * u), -.24 * u, k); p.twist('Spine', 1, 0, 0, .62 * u * k); HALVES.forEach(([s, m], i) => leg(p, s, m, .17 * m, F[i].y, .02, .35 * m, 1, k)); p.twist('Neck', 1, 0, 0, -.35 * u * k); arms(p, .12, -.85 + .85 * u, .25 + .75 * u, -.05, -.3 + .3 * u, 1, k); },
  lunge: (p, k) => { const t = p.clock * 1.7, l = Math.floor(t / Math.PI) % 2 ? 1 : -1, u = sm(Math.abs(Math.sin(t))); hip(p, 0, p.H * (1 - .30 * u), .10 * u, k); for (const [s, m] of HALVES) { const f = m === l; leg(p, s, m, .11 * m, f ? .09 : .09 + .10 * u, f ? .52 * u : -.55 * u, .1 * m, 1, k, f ? [.1, -.15, 1] : [.05, -.15 - .9 * u, 1]); } arms(p, .5, -.9, -.1, -.5, -.05, .35, k); },
};
const SPORT = ['Female_Adult_12', 'Male_Adult_01', 'Female_Adult_17', 'Male_Adult_10', 'Male_Adult_17', 'Male_Adult_16', 'Male_Adult_09'], WEAR = { pack: 0, nospecs: 1, legs: '#1b1e24' };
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
    if (this.busy) return; this.busy = true; const i = s.L.length, no = this.S.indexOf(s) * 3 + i, p = await Person.make(SPORT[no % SPORT.length], this.scene); p.dress(no * 71 + 5, WEAR); p.root.visible = false; await fresh(p, this.scene); p.root.visible = true; p.J = this.J(); p.H = p.a.hip * .985; p.clock = 0; const [x, z] = s.spots[i], lead = i === 0; p.pos.set(x, this.w.stand(x, z) + (s.kind === 'yoga' ? .04 : 0), z); p.yaw = lead ? s.yaw + Math.PI : s.yaw; p.pose = p.last = s.kind === 'yoga' ? yoga(lead ? .05 : -.02 * i) : DRILL[['squat', 'jacks', 'lunge', 'squat'][i % 4]]; p.poseK = 1; p.flat = true; s.L.push(p); this.busy = false;
  }
  update(time, dt, P, cam) {
    const W = this.w, h = W.hour ?? 14, fair = !/rain|snow|drizzle/.test(W.weather || ''); this.peds.length = 0; let ch = false;
    for (const s of this.S) {
      const d = Math.hypot(s.x - P.x, s.z - P.z), on = fair && d < 120 && s.hours.some(([a, b]) => h > a && h < b); if (on !== !!s.on) { s.on = on; ch = true; } if (on && s.L.length < s.spots.length) this.fill(s);
      for (const p of s.L) { p.root.visible = on; if (!on) continue; this.peds.push(p.pos); if (cam && (p.pos.x - cam.position.x) * cam.dx + (p.pos.z - cam.position.z) * cam.dz < -4 && d > 12) { p.root.visible = false; continue; } p.clock = time; p.mesh.castShadow = d < 45; p.update(dt); }
    } if (ch) this.lay();
  }
}
