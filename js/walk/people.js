// People: Microsoft Rocketbox avatars (MIT) on one small animation player, plus poses made in code.
import { gestured } from './moves.js';
import * as THREE from 'three'; import { twin } from './ownmat.js'; import { inLens } from './inlens.js';
import { stair, climb, settle } from './feet.js'; import { footing } from './footing.js'; import { track, untrack } from './footshade.js';
import { file, texture } from './load.js'; import { feed } from './warm.js'; import { study, dress, hold, carry, umbrella } from './outfit.js';

const J = {}, V = () => new THREE.Vector3(), QN = () => new THREE.Quaternion();
let meta, clips = {}, parents, NJ, assets = new Map(), base, mats = null, small = 0;

// small: pictures of people at half size, or a quarter after a crash, and only the graphics chip keeps them. For phones
const half = t => { const c = document.createElement('canvas'); c.width = t.image.width >> small; c.height = t.image.height >> small; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t.image, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; return t; };
export async function loadPeople(url, world, low, frail) { small = frail ? 2 : low ? 1 : 0;
  base = url; let buf; [meta, buf] = await Promise.all([file(url + 'people.json', 'json'), file(url + 'anim.bin', 'arrayBuffer')]);
  parents = meta.parents; NJ = meta.joints.length; meta.joints.forEach((n, i) => { J[n] = i; });
  for (const c of meta.clips) clips[c.name] = { ...c, P: new Float32Array(buf, c.at, c.frames * 3), Q: new Int16Array(buf, c.at + c.frames * 12, c.frames * NJ * 4) };
  mats = world; return roster();
}
export const roster = () => meta.people.filter(p => !p.extra).map(p => p.id), everyone = () => meta.people.map(p => p.id);      // the first ones, always there; and all a visitor can be
// people outdoors: the first ones and the others who look like students. A phone keeps to n looks, different ones on each visit, because every look takes memory
const STUDENTS = ['Female_Adult_02', 'Female_Adult_09', 'Female_Adult_10', 'Female_Adult_11', 'Female_Adult_15', 'Female_Party_01', 'Male_Adult_07', 'Male_Adult_11', 'Male_Adult_13', 'Male_Adult_15', 'Male_Adult_18', 'Male_Adult_20', 'Delivery_Male_01', 'Sports_Female_02', 'Sports_Male_02', 'Sports_Male_03', 'Sports_Male_04'];
export const outdoors = (n = 99) => { const L = [...roster(), ...STUDENTS.filter(i => meta.people.some(p => p.id === i))]; if (L.length > n) for (let i = L.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [L[i], L[k]] = [L[k], L[i]]; } return L.slice(0, n); };
export const ahead = id => asset(id).then(() => {}, () => {});
function asset(id) {
  if (!assets.has(id)) assets.set(id, (async () => {
    const m = meta.people.find(p => p.id === id), L = new THREE.TextureLoader(), tex = (k, srgb) => texture(L, `${base}${id}_${k}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return small ? half(t) : t; });
    const [b, body, head, op] = await Promise.all([file(`${base}${id}.bin`, 'arrayBuffer'), tex('body'), tex('head'), tex('opacity')]);
    const n = m.n, ps = new Int16Array(b, 0, 4 * n), P = new Float32Array(3 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[3 * i + k] = ps[4 * i + k] / 32767 * m.s + m.lo[k];
    let o = 8 * n; const g = new THREE.BufferGeometry(), at = (name, T, c, norm) => { const a = new T(b, o, c * n); o += a.byteLength; g.setAttribute(name, new THREE.BufferAttribute(a, c, norm)); };
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); at('normal4', Int8Array, 4, true); at('uv', Uint16Array, 2, true); at('skinIndex', Uint8Array, 4, false); at('skinWeight', Uint8Array, 4, true);
    const N4 = g.attributes.normal4, N = new Float32Array(3 * n); for (let i = 0; i < n; i++) { N[3 * i] = N4.getX(i); N[3 * i + 1] = N4.getY(i); N[3 * i + 2] = N4.getZ(i); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('normal4');
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, m.tri[0] + m.tri[1] + m.tri[2]), 1)); let s = 0; m.tri.forEach((c, i) => { if (c) g.addGroup(s, c, i); s += c; });
    const mk = (map, x) => new THREE.MeshStandardMaterial({ map, roughness: .82, ...x });
    // bind pose: world position and rotation of each joint, and the offsets between joints
    const bq = [], bp = [], off = [], inv = [];
    for (let i = 0; i < NJ; i++) { const a = m.bind.slice(7 * i, 7 * i + 7); bp.push(V().set(a[0], a[1], a[2])); bq.push(QN().set(a[3], a[4], a[5], a[6])); inv.push(new THREE.Matrix4().compose(bp[i], bq[i], V().set(1, 1, 1)).invert());
      const p = parents[i]; off.push(p < 0 ? bp[i].clone() : bp[i].clone().sub(bp[p]).applyQuaternion(bq[p].clone().invert())); }
    const a = { id, m, g, hip: bp[J.Pelvis].y, head: bp[J.Head], eye: null, mat: [mk(body), mk(head, { roughness: .68 }), mk(op, { alphaTest: .35, side: THREE.DoubleSide, transparent: false })], off, inv, sex: id.includes('Female') ? 'f' : 'm' };
    await feed([body, head, op]); study(a, body.image, meta.joints); if (small) for (const t of [body, head, op]) t.image.width = t.image.height = 1; const S = a.skull, h = S.max.y - S.min.y; a.eye = V().set((S.min.x + S.max.x) / 2, S.min.y + h * .455, S.max.z); { const q = g.groups.find(q => q.materialIndex === 1), I = g.index.array; let z = -9; for (let i = q.start; i < q.start + q.count; i++) { const x = P[3 * I[i]], y = P[3 * I[i] + 1]; if (Math.abs(Math.abs(x - a.eye.x) - .033) < .014 && Math.abs(y - a.eye.y) < .02) z = Math.max(z, P[3 * I[i] + 2]); } if (z > -9) a.eye.z = z + .012; } return a;
  })().catch(e => { assets.delete(id); throw e; }));      // may be asked for again later
  return assets.get(id);
}

const Qa = QN(), Qb = QN(), Qc = QN(), A = V(), B = V(), AX = V();
const HOLD = [.26, 1.05, .33];
const CLIP = { idle: 'idle_breathe_01', walk: 'walk_neutral', run: 'run_neutral', talk: 'gestic_talk_neutral_01', text: 'cell_phone_textmessage', look: 'idle_look_around_01', dance: 'dancing_cool', groove: 'dancing_neutral', music: 'headphones_idle', present: 'gestic_presentation_left_01', laugh: 'gestic_laugh_low', call: 'cell_phone_talk_01', drink: 'drink_idle', sip: 'drink_drinking', think: 'gestic_thoughtful_01', listen: 'gestic_listen_neutral_01', excited: 'gestic_talk_excited_01', relaxed: 'gestic_talk_relaxed_01', stretch: 'idle_stretch_arms_01' };
export const joints = () => J;
export class Person {
  static async make(id, scene) { return new Person(await asset(id), scene); }
  constructor(a, scene) {
    this.a = a; this.id = a.id; this.indoors = !!scene.userData.room; this.sex = a.sex; const bones = []; for (let i = 0; i < NJ; i++) bones.push(new THREE.Bone());
    this.skel = new THREE.Skeleton(bones, a.inv); this.mesh = new THREE.SkinnedMesh(a.g, this.indoors ? a.matIn ||= a.mat.map(twin) : a.mat); this.root = new THREE.Group(); this.root.add(this.mesh); this.mesh.bindMode = 'detached'; this.mesh.bind(this.skel, new THREE.Matrix4());
    for (const b of bones) { b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; } inLens(this.mesh, this); this.mesh.castShadow = true; this.mesh.receiveShadow = true; scene.add(this.root);
    this.q = Array.from({ length: NJ }, QN); this.w = Array.from({ length: NJ }, QN); this.p = Array.from({ length: NJ }, V); this.hip = V(); this.t = Math.random() * 9; this.layers = {}; this.phase = Math.random(); this.kh = a.off[0].y / clips[a.sex + '_idle_breathe_01'].hip;
    this.pos = this.root.position; this.yaw = 0; this.speed = 0; this.act = null; this.actT = 0; this.pose = null; this.poseK = 0; this.lift = 0; track(this);
  }
  dispose() { untrack(this); this.root.removeFromParent(); this.skel.dispose(); this.own?.dispose(); }
  // a look for this person. Out of sight until the last piece is on: 3 ms of it at a time, as cutting a cap at one go stopped a phone for .4 s
  async dress(seed, who) { const see = this.root.visible, it = dress(this, seed, mats, meta.joints, who); this.root.visible = false; try { while (!this.sew(it)) await new Promise(r => setTimeout(r, 12)); } finally { this.root.visible = see; } return this; }
  sew(it) { const t = performance.now(); do { if (it.next().done) return true; } while (performance.now() - t < 3); return false; }
  hold(k) { hold(this, k, mats); }
  do(act, dur) { this.act = act; this.actT = 0; this.actD = dur || { wave: 2.7, cheer: 3, clap: 3.2, point: 2.6, selfie: 4, throw: .9, nod: 1.4, reach: .9, catch: .7, dance: 12 }[act] || 2; }
  sample(name, phase, w) {
    const c = clips[name]; let f = ((phase % 1) + 1) % 1 * (c.frames - 1); const i = f | 0, k = (i + 1) % c.frames; f -= i; const Q = c.Q, a = i * NJ * 4, b = k * NJ * 4, first = this.acc === 0; this.acc += w; const m = w / this.acc;
    for (let j = 0; j < NJ; j++) {
      let bx = Q[b + 4 * j], by = Q[b + 4 * j + 1], bz = Q[b + 4 * j + 2], bw = Q[b + 4 * j + 3]; const ax = Q[a + 4 * j], ay = Q[a + 4 * j + 1], az = Q[a + 4 * j + 2], aw = Q[a + 4 * j + 3]; if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
      Qa.set(ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f, aw + (bw - aw) * f).normalize(); if (first) this.q[j].copy(Qa); else this.q[j].slerp(Qa, m);
    }
    const P = c.P, h = k => (P[3 * i + k] + (P[3 * ((i + 1) % c.frames) + k] - P[3 * i + k]) * f) * this.kh; if (first) this.hip.set(h(0), h(1), h(2)); else this.hip.lerp(A.set(h(0), h(1), h(2)), m);
  }
  fk(from = 0) { for (let i = from; i < NJ; i++) { const p = parents[i]; if (p < 0) { this.w[i].copy(this.q[i]); this.p[i].copy(this.hip); } else { this.w[i].multiplyQuaternions(this.w[p], this.q[i]); this.p[i].copy(this.a.off[i]).applyQuaternion(this.w[p]).add(this.p[p]); } } }
  // turn joint j so the bone toward child c points along (x, y, z) in the body frame; x = left, y = up, z = ahead
  aim(j, c, x, y, z, k = 1) { j = J[j]; c = J[c]; B.set(x, y, z).normalize(); A.copy(this.a.off[c]).applyQuaternion(this.w[j]).normalize(); Qb.setFromUnitVectors(A, B); if (k < 1) Qb.slerp(Qc.identity(), 1 - k); this.w[j].premultiply(Qb); this.q[j].copy(this.w[parents[j]]).invert().multiply(this.w[j]); this.fk(j + 1); }
  twist(j, x, y, z, a) { j = J[j]; Qb.setFromAxisAngle(AX.set(x, y, z), a); this.w[j].premultiply(Qb); this.q[j].copy(parents[j] < 0 ? Qc.identity() : Qc.copy(this.w[parents[j]]).invert()).multiply(this.w[j]); this.fk(j + 1); }
  keep(j, w) { j = J[j]; this.w[j].copy(w); this.q[j].copy(this.w[parents[j]]).invert().multiply(w); this.fk(j + 1); }      // give a joint back the direction it had
  update(dt) {
    this.t += dt; const s = this.sex + '_', v = this.speed, L = this.layers, W = clips[s + 'walk_neutral'], R = clips[s + 'run_neutral'], want = this.want ||= {}; for (const k in want) want[k] = 0;
    const step = stair(this, mats), bound = step && this.bound > 1; if (v > .15) { const r = bound ? 1 : Math.min(1, Math.max(0, (v - 2.3) / 1.1)); want.run = r; want.walk = 1 - r; const cyc = (W.speed * W.frames / W.fps) * (1 - r) * Math.min(1.25, .72 + .22 * v) + (R.speed * R.frames / R.fps) * r * Math.min(1.9, .55 + .16 * v); this.phase += this.hop?.air ? 0 : v / (step || cyc) * dt; this.cyc = step || cyc; } else want[this.idle || 'idle'] = 1;
    let sum = 0; for (const k in want) { L[k] = (L[k] || 0) + (want[k] - (L[k] || 0)) * Math.min(1, dt * 7); if (L[k] < .01) L[k] = 0; sum += L[k]; }
    this.acc = 0; const T = this.t, loop = n => T / (clips[n].frames / clips[n].fps), names = this.a.names ||= Object.fromEntries(Object.entries(CLIP).map(([k, n]) => [k, clips[s + n] ? s + n : clips['f_' + n] ? 'f_' + n : 'm_' + n]));
    for (const k in L) if (L[k] > 0) this.sample(names[k], k === 'walk' || k === 'run' ? this.phase : loop(names[k]), L[k] / (sum || 1));
    if (this.sitK !== undefined) this.poseK = this.sitK; else this.poseK += ((this.pose ? 1 : 0) - this.poseK) * Math.min(1, dt * 6); if (this.pose) this.last = this.pose; this.fk(); if (this.stair || this.ck > 0) climb(this, J, mats, dt, bound ? names.run : names.walk, this.cyc || 1.3); else if (this.lifting) settle(this, J, mats); else footing(this, J, mats); if (this.poseK > .01 && !(this.last === 'lawn' && this.mime?.sit(this.sitU))) this.body(this.last, this.poseK); if (this.hop && !this.mime?.hop(dt, v)) this.leap(dt, v);
    if (this.act && this.mime?.act(dt)); else if (this.act === 'dance') { this.actT += dt; this.idle = this.actT < this.actD ? 'dance' : 'idle'; this.jig = true; if (this.actT >= this.actD) this.act = null; } else if (this.act) { this.actT += dt; const u = this.actT, D = this.actD, k = Math.min(1, u * 4, (D - u) * 4); if (u >= D) this.act = null; else if (k > 0) this.gesture(this.act, u, k); }
    if (this.jig && this.act !== 'dance') { this.jig = false; this.idle = 'idle'; } this.mime?.smooth(dt); if (this.lookAt) this.gaze(dt); else this.gz = (this.gz || 0) * (1 - Math.min(1, dt * 4));
    if (Math.abs(this.gz || 0) > .02) this.twist('Neck', 0, 1, 0, this.gz * .5), this.twist('Head', 0, 1, 0, this.gz * .5);
    if (this.leash && this.act !== 'wave') { this.aim('R UpperArm', 'R Forearm', -.22, -1, .16, .85); this.aim('R Forearm', 'R Hand', .02, -.75, .75, .85); this.grip(1); }
    if (this.umb || this.umbK > .01) {      // an umbrella in the left hand: the arm goes up beside the head, over whatever else the body does
      const k = this.umbK = Math.max(0, Math.min(1, (this.umbK || 0) + (this.umb ? dt : -dt) * 1.7)), e = k * k * (3 - 2 * k), h = V().copy(this.p[J.Head]); this.ik('L UpperArm', 'L Forearm', 'L Hand', h.x + .17, h.y - .32, h.z + .20, .8, -.8, -.1, e);
      const f = V().copy(this.p[J['L Hand']]).sub(this.p[J['L Forearm']]).normalize(); this.aim('L Hand', 'L Finger2', f.x - .2, f.y - .1, f.z + .6, e); for (const i of ['1', '2', '3', '4']) { this.aim('L Finger' + i, 'L Finger' + i + '1', -.75, -.1, .5, e); this.aim('L Finger' + i + '1', 'L Finger' + i + '2', -.5, -.1, -.8, e); } umbrella(this, J, k, this.umbC, mats);
    }
    if (this.worn || this.thing) carry(this, J); const r = this.root; r.rotation.y = this.yaw; r.updateMatrixWorld(); const b = this.skel.bones; for (let i = 0; i < NJ; i++) { b[i].matrixWorld.compose(this.p[i], this.w[i], ONE); }
  }
  gaze(dt) { const a = Math.atan2(this.lookAt.x - this.pos.x, this.lookAt.z - this.pos.z) - this.yaw, d = Math.atan2(Math.sin(a), Math.cos(a)); this.gz = (this.gz || 0) + (Math.max(-1.1, Math.min(1.1, d)) * (Math.abs(d) < 2 ? 1 : 0) - (this.gz || 0)) * Math.min(1, dt * 5); }
  legs(f) { for (const [s, m] of [['L ', 1], ['R ', -1]]) f(s, m); }
  body(pose, k) {
    if (pose.call) { this.fk(); pose(this, k); return; } const T = this.t; if (pose === 'sitread') { this.body('sit', k); this.body('read', k); return; } if (pose === 'lawnread') { this.body('lawn', k); this.body('read', k); return; }
    if (pose === 'sit' && this.sitK !== undefined && k < .999) { this.settle(k); return; }
    if (pose === 'sit') { this.hip.y += (.47 + .09 - this.hip.y) * k; this.fk(); this.legs((s, m) => { this.aim(s + 'Thigh', s + 'Calf', .13 * m, -.10, 1, k); this.aim(s + 'Calf', s + 'Foot', .02 * m, -1, .06, k); this.aim(s + 'Foot', s + 'Toe0', .12 * m, -.35, 1, k); this.aim(s + 'UpperArm', s + 'Forearm', .22 * m, -1, .28, k); this.aim(s + 'Forearm', s + 'Hand', -.10 * m, -.42, 1, k); }); }
    if (pose === 'lawn') { this.hip.y += (.13 - this.hip.y) * k; this.fk(); this.twist('Spine', 1, 0, 0, -.12 * k + (this.sitK === undefined ? 0 : .55 * Math.sin(Math.PI * k))); this.legs((s, m) => { this.aim(s + 'Thigh', s + 'Calf', .75 * m, .28, .8, k); this.aim(s + 'Calf', s + 'Foot', -.95 * m, -.42, .22, k); this.aim(s + 'Foot', s + 'Toe0', -.4 * m, -.1, 1, k); this.aim(s + 'UpperArm', s + 'Forearm', .3 * m, -1, .35, k); this.aim(s + 'Forearm', s + 'Hand', -.05 * m, -.35, 1, k); }); }
    if (pose === 'bike') { const c = this.crank || 0, bar = this.bar || HOLD; this.hip.y += (.93 - this.hip.y) * k; this.hip.z -= .16 * k; this.fk(); this.twist('Spine', 1, 0, 0, .38 * k); this.twist('Neck', 1, 0, 0, -.26 * k);
      this.legs((s, m) => { const a = c + (m > 0 ? 0 : Math.PI), h = this.p[J[s + 'Thigh']], fx = .10 * m, fy = .36 + Math.sin(a) * .165, fz = .10 + Math.cos(a) * .165; this.ik(s + 'Thigh', s + 'Calf', s + 'Foot', fx, fy + .07, fz - .06, 0, .3, 1, k); this.aim(s + 'Foot', s + 'Toe0', .05 * m, -.35, 1, k); this.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', bar[0] * m, bar[1], bar[2], .8 * m, -.7, -.1, k); this.aim(s + 'Hand', s + 'Finger2', -.05 * m, -.12, 1, k); }); }
    if (pose === 'jump') return;
    if (pose === 'stand') { this.legs((s, m) => { if (m > 0) return; this.aim(s + 'UpperArm', s + 'Forearm', -.25, .9, .15, k); this.aim(s + 'Forearm', s + 'Hand', .1, 1, .1, k); }); }
    if (pose === 'disc') { this.aim('R UpperArm', 'R Forearm', -.24, -1, .10, k); this.aim('R Forearm', 'R Hand', .10, -.12, 1, k); this.grip(k); }
    if (pose === 'read') { const sit = this.hip.y < .7, y = sit ? .80 : 1.12, z = sit ? .40 : .36; this.ik('R UpperArm', 'R Forearm', 'R Hand', -.115, y, z, -1, -.8, -.1, k); this.ik('L UpperArm', 'L Forearm', 'L Hand', .115, y, z, 1, -.8, -.1, k); for (const [s, m] of [['L ', 1], ['R ', -1]]) this.aim(s + 'Hand', s + 'Finger2', -.35 * m, .55, .75, k); this.twist('Neck', 1, 0, 0, .16 * k); this.twist('Head', 1, 0, 0, .30 * k); }
    if (pose === 'phone' ) this.twist('Head', 1, 0, 0, .2 * k + 0 * T);
  }
  // a jump: hop = { air, vy, dip }. The knees bend, the legs push off, tuck at the top and reach for the ground, then give on landing.
  // With speed it becomes a stride through the air: the foot that was in front leads
  leap(dt, v) {
    const o = this.hop, st = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, near = (a, b, r) => a + (b - a) * Math.min(1, dt * r); if (o.air && !o.was) { o.lead = this.p[J['L Foot']].z > this.p[J['R Foot']].z ? 1 : -1; o.fast = st((v - 1.2) / 2.6); } if (!o.air && o.was) { o.land = Math.min(1, Math.abs(o.hit || 4) / 5.5); o.lt = 0; } o.was = o.air; if (o.air) o.hit = o.vy;
    o.a = near(o.a || 0, o.air ? 1 : 0, o.air ? 16 : 13); if (o.land) { o.lt += dt; if (o.lt > .42) o.land = 0; } const give = o.land ? o.land * Math.sin(Math.PI * Math.min(1, o.lt / .42) ** .55) : 0, c = o.c = near(o.c || 0, Math.max(o.dip ? 1 : 0, give * (1 - .55 * (o.fast || 0))), 22);
    if (c > .01) {      // knees bend over planted feet
      const on = {}; this.legs(s => { on[s] = [this.p[J[s + 'Foot']].clone(), this.w[J[s + 'Foot']].clone()]; }); this.hip.y -= .17 * c; this.hip.z -= .05 * c; this.fk(); this.twist('Spine', 1, 0, 0, .34 * c); this.twist('Neck', 1, 0, 0, -.2 * c);
      this.legs((s, m) => { const f = on[s][0]; this.ik(s + 'Thigh', s + 'Calf', s + 'Foot', f.x, f.y, f.z, .10 * m, 0, 1, 1); this.keep(s + 'Foot', on[s][1]); const w = c * .75; this.aim(s + 'UpperArm', s + 'Forearm', .22 * m, -1, o.dip ? -.55 : .15, w); this.aim(s + 'Forearm', s + 'Hand', .02 * m, -1, o.dip ? -.05 : .55, w); });
    }
    if (o.a > .01) {
      const k = o.a, u = Math.max(0, Math.min(1, (4.3 - o.vy) / 8.6)), up = st(u / .32), tuck = st(u / .42) * (1 - st((u - .55) / .42)), down = st((u - .55) / .4), F = o.fast || 0, mix = (a, b) => a + (b - a) * F; this.twist('Spine', 1, 0, 0, (.10 + .14 * tuck - .06 * down) * k);
      this.legs((s, m) => {
        const lead = m === o.lead, tz = mix(.06 + .62 * tuck + .22 * down, lead ? .35 + .75 * up - .55 * down : -.30 - .45 * up + .55 * down), cz = mix(-.10 - .62 * tuck + .16 * down, lead ? -.42 * up + .50 * down : -.45 - .75 * up + .35 * down), toe = mix(-1.5 * (1 - up) - .75 * tuck - .22 * down, lead ? -.45 + .35 * down : -1.6 + .9 * down);
        this.aim(s + 'Thigh', s + 'Calf', .09 * m, -1, tz, k); this.aim(s + 'Calf', s + 'Foot', .02 * m, -1, cz, k); this.aim(s + 'Foot', s + 'Toe0', .10 * m, toe, 1, k);
        const ax = mix(.30 + .25 * down, .30), ay = mix(-1 + .22 * up - .10 * down, -.95), az = mix(-.45 + .95 * up - .35 * down, lead ? -.65 : .60); this.aim(s + 'UpperArm', s + 'Forearm', ax * m, ay, az, k); this.aim(s + 'Forearm', s + 'Hand', mix(.12, -.12) * m, mix(-.45 + .85 * up - .75 * down, lead ? -.35 : .25), mix(.35 + .50 * up, 1), k);
      });
    }
    if (!o.air && !o.dip && o.a < .01 && o.c < .01 && !o.land) this.hop = null;
  }
  // on the way down to a seat or up from it: feet planted, knees ahead, the upper body leaning over them. sitOff = how far the body still is in front of the seat
  settle(k) {
    const on = {}, a = Math.sin(Math.PI * k); this.legs(s => { on[s] = this.p[J[s + 'Foot']].clone(); }); this.hip.y += (.56 - this.hip.y) * k; this.fk(); this.twist('Spine', 1, 0, 0, .55 * a); this.twist('Neck', 1, 0, 0, -.28 * a); const w = Math.min(1, k * 5), n = w * w * (3 - 2 * w);
    this.legs((s, m) => {
      const h = this.p[J[s + 'Thigh']], f = V().set(.13 * m, -.10, 1).normalize().multiplyScalar(this.a.off[J[s + 'Calf']].length()).add(V().set(.02 * m, -1, .06).normalize().multiplyScalar(this.a.off[J[s + 'Foot']].length())).add(h); f.y += .56 - this.hip.y; f.z -= this.sitOff || 0;
      f.lerpVectors(on[s], f, n); this.ik(s + 'Thigh', s + 'Calf', s + 'Foot', f.x, f.y, f.z, .13 * m, .1, 1, 1); this.aim(s + 'Foot', s + 'Toe0', .12 * m, -.35, 1, Math.max(n, .01)); this.aim(s + 'UpperArm', s + 'Forearm', .22 * m, -1, .28 + .3 * a, k); this.aim(s + 'Forearm', s + 'Hand', -.10 * m, -.42, 1, k);
    });
  }
  // two-bone reach: root joint a, middle b, end c to a point in the body frame, bending toward (px, py, pz)
  ik(a, b, c, x, y, z, px, py, pz, k) {
    const pa = this.p[J[a]], l1 = this.a.off[J[b]].length(), l2 = this.a.off[J[c]].length(), t = V().set(x, y, z).sub(pa), d = Math.min(t.length(), (l1 + l2) * .995); t.normalize();
    const u = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)), n = V().set(px, py, pz); n.addScaledVector(t, -n.dot(t)).normalize(); const m = V().copy(t).multiplyScalar(u).addScaledVector(n, h), e = V().copy(t).multiplyScalar(d).sub(m);
    this.aim(a, b, m.x, m.y, m.z, k); this.aim(b, c, e.x, e.y, e.z, k);
  }
  // the right hand closed on the rim of a disc: fingers under, thumb on top
  grip(k) { const h = this.p[J['R Hand']], d = V().copy(h).sub(this.p[J['R Forearm']]).normalize(); for (const f of ['1', '2', '3', '4']) { this.aim('R Finger' + f, 'R Finger' + f + '1', d.x, d.y - .35, d.z, k); this.aim('R Finger' + f + '1', 'R Finger' + f + '2', d.x * .5, d.y - .9, d.z * .5, k); } }
  // where a disc held in the right hand sits: its rim in the palm, flat, or on edge beside a hanging arm
  discAt(o) { const h = this.p[J['R Hand']], d = V().copy(h).sub(this.p[J['R Forearm']]).normalize(), up = V().set(0, 1, 0).addScaledVector(d, -d.y), flat = up.length(), n = up.lengthSq() > .02 ? up.normalize() : V().set(1, 0, 0); if (flat < .55) n.lerp(V().set(1, 0, 0), 1 - flat / .55).addScaledVector(d, -n.dot(d)).normalize(); const m = this.root.matrixWorld; o.position.copy(h).addScaledVector(d, .19).applyMatrix4(m); o.quaternion.setFromUnitVectors(A.set(0, 1, 0), n.transformDirection(m)); }
  gesture(g, u, k) {
    if ((g === 'clap' || g === 'cheer' || g === 'wave') && gestured(this, J, g, u, k)) return;      // from motion capture; until that is loaded, the simple ones below
    const R = 'R ', L = 'L ', arm = (s, x, y, z, x2, y2, z2) => { this.aim(s + 'UpperArm', s + 'Forearm', x, y, z, k); this.aim(s + 'Forearm', s + 'Hand', x2, y2, z2, k); };
    const open = s => { const h = s + 'Hand'; for (const f of ['1', '2', '3', '4']) { const d = V().copy(this.p[J[h]]).sub(this.p[J[s + 'Forearm']]).normalize(); this.aim(s + 'Finger' + f, s + 'Finger' + f + '1', d.x, d.y, d.z, k); this.aim(s + 'Finger' + f + '1', s + 'Finger' + f + '2', d.x, d.y, d.z, k); } };
    if (g === 'wave') { const w = Math.sin(u * 11) * .42; arm(R, -.85, .28, .35, -.12 + w, 1, .22); open(R); }
    if (g === 'cheer') { const w = Math.sin(u * 13) * .12; arm(R, -.45, .85 + w, .2, -.1, 1, .05); arm(L, .45, .85 + w, .2, .1, 1, .05); }
    if (g === 'clap') { const w = Math.abs(Math.sin(u * 10)) * .22; this.ik(R + 'UpperArm', R + 'Forearm', R + 'Hand', -.05 - w, 1.22, .36, -1, -.6, 0, k); this.ik(L + 'UpperArm', L + 'Forearm', L + 'Hand', .05 + w, 1.22, .36, 1, -.6, 0, k); open(R); open(L); }
    if (g === 'point') { arm(R, -.18, .02, 1, -.05, .05, 1); const d = [-.05, .05, 1]; this.aim(R + 'Finger1', R + 'Finger11', ...d, k); this.aim(R + 'Finger11', R + 'Finger12', ...d, k); }
    if (g === 'selfie') { arm(R, -.42, .28, .85, -.05, .5, .85); this.twist('Head', 0, 1, 0, -.25 * k); arm(L, .5, -.8, .2, .1, .9, .5); }
    if (g === 'throw') {      // backhand: wind up across the chest, then out in front; the disc leaves at .37 s
      const w = Math.min(1, u / .20), a = Math.min(1, Math.max(0, (u - .20) / .20)), e = a * a * (3 - 2 * a); this.twist('Spine1', 0, 1, 0, (.55 * w - 1.05 * e) * k); arm(R, .55 * w - 1.05 * e, -.35 + .25 * e, .8, 1.0 * w - 1.5 * e, .05, .35 + .75 * e); if (u < .37) this.grip(k); }
    if (g === 'catch' && this.reachFor) { const m = A.copy(this.reachFor).sub(this.pos), c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = m.x * c - m.z * s, z = m.x * s + m.z * c, y = Math.max(.5, Math.min(2, m.y)); this.ik(R + 'UpperArm', R + 'Forearm', R + 'Hand', x - .10, y - .02, z - .08, -1, -.6, -.2, k); this.ik(L + 'UpperArm', L + 'Forearm', L + 'Hand', x + .12, y + .03, z - .08, 1, -.6, -.2, k); }
    if (g === 'reach') arm(R, -.3, .1, 1, 0, .3, 1);
    if (g === 'nod') this.twist('Head', 1, 0, 0, Math.sin(u * 9) * .16 * k);
  }
  handAt(out, left) { return out.copy(this.p[J[(left ? 'L' : 'R') + ' Hand']]).applyMatrix4(this.root.matrixWorld); }
}
const ONE = V().set(1, 1, 1);
