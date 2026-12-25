// The visitor's own moves: whole bodies from motion capture (data/walk/people/mine.*, made by tools/build_moves.py ... mine), each one eased into and out of.
// person.mime = new Mime(person, joints). Until the clips are here every method says false and the simple poses in people.js do the job.
import * as THREE from 'three';
import { captured, play, hand, fist } from './moves.js';
let M = null; const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, DANCES = ['twist', 'charleston', 'macarena'];
export class Mime {
  constructor(p, J) { this.p = p; this.J = J; this.key = this.was = ''; this.n = 0; this.dance = -1; this.b = 1; this.q = p.q.map(() => new THREE.Quaternion()); this.hip = new THREE.Vector3(); this.f = {}; captured('mine').then(m => { M = m; }, () => {}); }
  get ready() { return !!M; }
  pose(name, t) { const p = this.p, was = p.clock; p.clock = t; (this.f[name] ||= play(M[name]))(p, 1); p.clock = was; }
  // forward once through the clip's held part, then to and fro in it
  held(c, t) { const [a, b] = c.hold; if (t < b) return t; const u = (t - b) / (b - a) * .45; return a + (b - a) * (.5 + .5 * Math.cos(Math.PI * u)); }
  // a move from the wheel: p.act, p.actT, p.actD (900 and more = held for a photo)
  act(dt) {
    const p = this.p, J = this.J, g = p.act, dance = g === 'dance'; if (!M || !(dance || M[g]) || p.pose && p.poseK > .3) return false;      // seated or on a bicycle: only the arms, in people.js
    if (p.actT === 0) { this.n++; if (dance) this.dance = (this.dance + 1) % DANCES.length; const c = M[g]; if (p.actD < 900) p.actD = dance ? 12 : g === 'point' ? 2.8 : c.once ? c.T : g === 'cheer' ? 2.7 : p.actD; }
    const t = p.actT += dt; if (t >= p.actD) { p.act = null; if (g === 'selfie') p.hold(null); return true; } const name = dance ? DANCES[this.dance] : g, c = M[name]; this.key = name + this.n;
    this.pose(name, c.hold && (p.actD >= 900 || g === 'point') ? this.held(c, t) : t);
    if (g === 'clap') this.palms(); if (g === 'point') this.finger(); if (g === 'selfie') this.phone(t); return true;
  }
  // both palms to one another: the captured hands wore markers and never quite met
  palms() { const p = this.p, J = this.J, L = p.p[J['L Hand']], R = p.p[J['R Hand']], d = L.distanceTo(R), least = this.near = Math.min(this.near ?? .17, d), w = Math.max(.028, (.056 + (d - least) * 1.15) / 2), x = (L.x + R.x) / 2, y = (L.y + R.y) / 2 + .02, z = (L.z + R.z) / 2 + .04; for (const [s, m] of [['L ', 1], ['R ', -1]]) hand(p, J, s, [x + w * m, y, z], [-.10 * m, .62 + .10 * m, .75], [0, .75, -.6], 1, .08); }
  // the face toward (x, y, z) of the body frame
  face(x, y, z) { const p = this.p, J = this.J, i = J.Head, b = p.a.m.bind, f = B.set(0, 0, 1).applyQuaternion(A.set(b[7 * i + 3], b[7 * i + 4], b[7 * i + 5], b[7 * i + 6]).invert()).applyQuaternion(p.w[i]), a = Math.atan2(x, z) - Math.atan2(f.x, f.z), t = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(a), Math.cos(a)))), n = Math.atan2(-y, Math.hypot(x, z)) - Math.asin(Math.max(-1, Math.min(1, -f.y))), l = Math.hypot(x, z) || 1; p.twist('Neck', 0, 1, 0, t * .45); p.twist('Head', 0, 1, 0, t * .55); p.twist('Head', z / l, 0, -x / l, n); }
  finger() { this.face(0, .02, 1); const p = this.p, J = this.J, d = p.p[J['R Hand']].clone().sub(p.p[J['R Forearm']]).normalize(); fist(p, J, 'R ', .9); p.aim('R Finger1', 'R Finger11', d.x, d.y, d.z); p.aim('R Finger11', 'R Finger12', d.x, d.y, d.z); }
  // no selfie among the captured: the body of somebody filming, the arm held out, the face toward the phone
  phone(t) {
    const p = this.p, J = this.J, h = p.p[J.Head], s = Math.sin(t * 1.3) * .012; if (p.has !== 'phone') p.hold('phone'); 
    hand(p, J, 'R ', [h.x - .30, h.y + .02 + s, h.z + .50], [.55, .75, .35], [.6, .2, -.75], 1, .7); p.aim('L UpperArm', 'L Forearm', .28, -1, .02); p.aim('L Forearm', 'L Hand', .10, -1, .22); this.face(-.16, .06, 1);
  }
  // down to the grass and up again: way = 0 standing to 1 seated (time, not height). The captured one crouches, puts a hand down and lowers himself; then he would lie back,
  // so the last part melts into sitting with crossed legs
  sit(way) {
    const p = this.p; if (!M) return false; if (way === undefined) return true; const k = p.sitK, S = this.s ||= p.q.map(() => new THREE.Quaternion()); p.sitK = undefined; p.body('lawn', 1); p.sitK = k; this.key = 'lawn'; if (way >= 1) return true;
    const t = way * M.lawn.T, w = ease((t - 2.3) / (M.lawn.T - 2.3)); p.q.forEach((q, i) => S[i].copy(q)); B.copy(p.hip); this.pose('lawn', t); p.q.forEach((q, i) => q.slerp(S[i], w)); p.hip.lerp(B, w); p.fk(); return true;
  }
  // a jump on the spot, and a stride through the air when there is speed. o = person.hop
  hop(dt, v) {
    const p = this.p, J = this.J, o = p.hop; if (!M || o.own) return false;
    if (!o.ph) { o.ph = 1; o.fast = v > 2.6; o.lead = p.p[J['L Foot']].z > p.p[J['R Foot']].z; o.t = 0; this.n++; }
    const c = M[o.fast ? o.lead ? 'leap' : 'leap2' : 'jump'], [a, b] = c.air; this.key = (o.fast ? 'leap' : 'jump') + this.n;
    if (o.air) { const u = Math.max(0, Math.min(1, (4.3 - o.vy) / 8.6)); o.ph = 2; o.t = a + (b - a) * u; }
    else if (o.ph === 2) { o.ph = 3; o.t = b; }
    else if (o.ph === 3) { o.t += dt * (v > 1 ? 1.5 : 1.15); if (v > .5 && o.t > b + (o.fast ? .06 : .16) || o.t > c.T - .05) { p.hop = null; this.key = ''; return true; } }
    else { o.t = Math.min(a, o.t + dt * a / .10); if (!o.dip && o.t >= a) { p.hop = null; this.key = ''; return true; } }
    this.pose(o.fast ? o.lead ? 'leap' : 'leap2' : 'jump', o.t); return true;
  }
  // from one move to the next, and back to standing or walking: the last pose melts into the new one
  smooth(dt) {
    const p = this.p; if (this.key !== this.was) { if (this.real) { this.b = 0; this.len = /^(jump|leap)/.test(this.key) ? .10 : /^(jump|leap)/.test(this.was) ? .22 : .32; p.q.forEach((q, i) => this.q[i].copy(this.last[i])); this.hip.copy(this.lastHip); } this.was = this.key; } this.key = '';
    if (this.b < 1) { this.b = Math.min(1, this.b + dt / this.len); const k = ease(this.b); p.q.forEach((q, i) => { A.copy(this.q[i]).slerp(q, k); q.copy(A); }); p.hip.lerpVectors(this.hip, p.hip, k); p.fk(); }
    this.last ||= p.q.map(() => new THREE.Quaternion()); this.lastHip ||= new THREE.Vector3(); p.q.forEach((q, i) => this.last[i].copy(q)); this.lastHip.copy(p.hip); this.real = true;
  }
}
const A = new THREE.Quaternion(), B = new THREE.Vector3();
