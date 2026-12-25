// Players on the court of the Montagne Center: one group and one ball at each basket. They dribble to a spot, pass or shoot, and go after the rebound.
// Illustrative, nobody here is a real person. The arms are posed here, on top of the walking and running of people.js.
import * as THREE from 'three';
import { Person } from '../people.js';

const V = () => new THREE.Vector3(), G = 9.8, BALL = .12, rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.random() * L.length | 0], cl = (x, a, b) => Math.max(a, Math.min(b, x)), ez = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const near = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k), base = Person.prototype.body;

// ── arms: b is the ball in the frame of the body (x left, y up, z ahead) ──
function pose(name, k) {
  if (name !== 'ball') return base.call(this, name, k); const m = this.play; if (this.hop) return;      // in a jump the arms come after the legs, see spring()
  arms.call(this, k);
}
// the arms as they are now, coming out of what they did before
function arms(k) { const m = this.play; if (m.old && m.mix < 1) reach.call(this, m.old, k); if (m.now) reach.call(this, m.now, k * (m.old ? ez(m.mix) : 1)); }
function reach(arm, k) {
  const m = this.play, b = m.b, hand = (s, x, y, z, w = k) => { const q = s === 'R ' ? -1 : 1; this.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', x, y, z, .7 * q, -.75, -.15, w); this.aim(s + 'Hand', s + 'Finger2', b.x - x, (b.y - y) * .6 + (arm === 'dribble' ? -.02 : .06), Math.max(.05, b.z - z + .1), w); };
  if (arm === 'dribble') { this.twist('Spine', 1, 0, 0, .12 * k); hand('R ', b.x, cl(b.y + .13, .84, 1.2), b.z - .07); this.aim('L UpperArm', 'L Forearm', .35, -1, .15, k * .8); this.aim('L Forearm', 'L Hand', -.1, .05, 1, k * .8); }
  else if (arm === 'two') { hand('R ', b.x - .11, b.y - .02, b.z - .05); hand('L ', b.x + .12, b.y - .02, b.z - .03); }
  // the shot: the right hand under and behind the ball with the elbow below it, the left one at its side
  else if (arm === 'shoot') { const u = ez((b.y - 1.15) / .45), x = b.x - .10 * (1 - u), y = b.y - .02 - .10 * u, z = b.z - .06 - .03 * u; this.ik('R UpperArm', 'R Forearm', 'R Hand', x, y, z, -.5 + .3 * u, -.75, -.15 + .95 * u, k); this.aim('R Hand', 'R Finger2', b.x - x, .02 + .55 * u, .16 - .12 * u, k); this.ik('L UpperArm', 'L Forearm', 'L Hand', b.x + .135, b.y - .05, b.z - .05, .8, -.6, .1 + .4 * u, k); this.aim('L Hand', 'L Finger2', -.03, .1 + .5 * u, .16 - .08 * u, k); }
  // after it: the right arm stays up, the hand bent over toward the ring; the left one stays beside it, lower
  else if (arm === 'follow') { this.ik('R UpperArm', 'R Forearm', 'R Hand', -.13, 2.05, .40, -.3, -.6, .7, k); this.aim('R Hand', 'R Finger2', .02, -.55, 1, k); this.ik('L UpperArm', 'L Forearm', 'L Hand', .19, 1.62, .38, .8, -.6, .3, k); this.aim('L Hand', 'L Finger2', 0, 1, .25, k); }
  else if (arm === 'ready') { for (const s of ['R ', 'L ']) { const q = s === 'R ' ? -1 : 1; this.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', .17 * q, 1.12, .36, .7 * q, -.7, -.1, k); this.aim(s + 'Hand', s + 'Finger2', 0, .5, .8, k); } }
}
// a jump shot from the knees. The jump of people.js swings the arms, and here they hold the ball
function spring(dt) {
  const o = this.hop, m = this.play, to = (a, b, r) => a + (b - a) * Math.min(1, dt * r); if (o.was && !o.air) m.land = .14; o.was = o.air; m.land -= dt; m.c = to(m.c, o.air ? 0 : o.dip ? 1 : m.land > 0 ? .7 : 0, 13); m.a = to(m.a, o.air ? 1 : 0, 14); const c = m.c, a = m.a;
  if (c > .01) { const on = {}; this.legs(s => { on[s] = [this.p[J[s + 'Foot']].clone(), this.w[J[s + 'Foot']].clone()]; }); this.hip.y -= .16 * c; this.hip.z -= .05 * c; this.fk(); this.twist('Spine', 1, 0, 0, .20 * c); this.twist('Neck', 1, 0, 0, -.14 * c); this.legs((s, q) => { const f = on[s][0]; this.ik(s + 'Thigh', s + 'Calf', s + 'Foot', f.x, f.y, f.z, .12 * q, 0, 1, 1); this.keep(s + 'Foot', on[s][1]); }); }
  if (a > .01) this.legs((s, q) => { this.aim(s + 'Thigh', s + 'Calf', .07 * q, -1, .10, a); this.aim(s + 'Calf', s + 'Foot', .01 * q, -1, -.22, a); this.aim(s + 'Foot', s + 'Toe0', .08 * q, -1.1, 1, a); });
  arms.call(this, 1); if (!o.air && !o.dip && c < .01 && a < .01 && m.land <= 0) this.hop = null;
}
const shirts = new Map(), shirt = (t, ink) => { const key = t + ink; if (shirts.has(key)) return shirts.get(key); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `800 ${t.length > 2 ? 46 : 118}px "Big Shoulders Display", Impact, sans-serif`; g.fillText(t, 64, 70, 124); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: x, alphaTest: .4, roughness: .9 }); shirts.set(key, m); return m; };
// a jersey without sleeves, shorts, socks and trainers, painted by the place on the standing body, so that nothing of the clothes in the picture of the avatar shows.
// limb: how much a point follows the arm, the hand and the foot. The numbers are the joints of the avatars
const J = { 'L Foot': 46, 'R Foot': 50 }, limbOf = j => (j === 7 || j === 8 || j === 26 || j === 27 ? 0 : (j >= 9 && j <= 24) || (j >= 28 && j <= 43) ? 1 : j === 46 || j === 47 || j === 50 || j === 51 ? 2 : -1);
function jersey(p, cloth, trim, sock) {
  const a = p.a, g = a.g, at = j => V().setFromMatrixPosition(a.inv[j].clone().invert());
  if (!g.attributes.limb) { const S = g.attributes.skinIndex, Q = g.attributes.skinWeight, n = S.count, b = new Float32Array(3 * n); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const l = limbOf(S.getComponent(i, c)); if (l >= 0) b[3 * i + l] += Q.getComponent(i, c); } g.setAttribute('limb', new THREE.BufferAttribute(b, 3)); }
  const m = a.mat[0].clone(), col = c => ({ value: new THREE.Color(c) }), u = { uSkin: { value: V().set(...a.skin) }, uCloth: col(cloth), uTrim: col(trim), uSock: col(sock), uAt: { value: new THREE.Vector4(at(4).y, at(45).y, a.hip, at(46).y) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 limb; varying vec3 vLimb, vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLimb = limb; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLimb, vAt; uniform vec3 uSkin, uCloth, uTrim, uSock; uniform vec4 uAt;').replace('#include <map_fragment>', `#include <map_fragment>
      { float y = vAt.y, l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), arm = vLimb.x + vLimb.y, hem = uAt.y + .07, neck = length(vec2(vAt.x, (y - uAt.x - .01) * .85)); vec3 c = uCloth * (.94 + .12 * smoothstep(.0, .5, l));
        if (abs(y - uAt.z - .035) < .011 || (arm > .30 && y > uAt.x - .32) || y < hem + .028 || neck < .115) c = uTrim;
        if (arm > (y > uAt.x - .32 ? .42 : .7) || y < hem || neck < .098) c = uSkin;
        if (y < uAt.w + .10) c = uSock;
        if (vLimb.z > .5 || y < uAt.w) c = vec3(.72) * (.75 + .35 * smoothstep(.0, .5, l));
        if (vLimb.y < .6) diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => 'jersey'; p.own?.dispose(); p.own = m; p.mesh.material = [m, a.mat[1], a.mat[2]];
}
function kit(p, n, white) {
  p.dress(n * 37 + 5, { top: white ? '#f1efe9' : '#b5162a', legs: white ? '#f1efe9' : '#b5162a', cap: '', pack: 1, nospecs: 1 }); const j = p.worn.find(w => w.o.geometry && !w.phones && w.j !== undefined && p.worn.indexOf(w) === p.worn.length - 1).j; for (const w of p.worn) w.o.removeFromParent(); p.worn = []; const a = p.a, inv = a.inv[j];
  for (const [t, y, z, r, s] of [[String(n), a.hip + .33, a.back - .012, Math.PI, .25], ['LAMAR', a.hip + .40, a.front + .012, 0, .2], [String(n), a.hip + .27, a.front + .012, 0, .16]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), shirt(t, white ? '#b5162a' : '#f4f2ee')); o.matrixAutoUpdate = false; o.frustumCulled = false; p.root.add(o); p.worn.push({ o, j, m: inv.clone().multiply(new THREE.Matrix4().makeRotationY(r).setPosition(0, y, z)) }); }
  white ? jersey(p, '#efede7', '#b5162a', '#efede7') : jersey(p, '#b5162a', '#f1efe9', '#efede7');
  p.body = pose; p.leap = spring; p.pose = p.last = 'ball'; p.poseK = 0; p.play = { arm: '', now: '', old: '', mix: 1, c: 0, a: 0, land: 0, b: V().set(-.3, .9, .4) };
}
// a basketball, 24 cm: two rings and two loops make its eight panels, black seams set into pebbled leather. One geometry and one material serve all of them
let leather, sphere; export function ballLook() {
  if (leather) return [sphere, leather]; const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), D = g.createImageData(W, H), st = (a, b, x) => ez((x - a) / (b - a));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = (j + .5) / H * Math.PI, u = (i + .5) / W * 2 * Math.PI, x = -Math.cos(u) * Math.sin(v), y = Math.cos(v), z = Math.sin(u) * Math.sin(v), d = Math.min(Math.abs(z), Math.abs(x), Math.abs(Math.abs(x) - .70 + .22 * z * z) * 1.25);
    const seam = 1 - st(.018, .027, d), edge = 1 - .30 * (1 - st(.025, .075, d)), blot = 1 + .05 * Math.sin(x * 7 + y * 5) * Math.sin(z * 6 - y * 4) + (Math.random() - .5) * .07, k = 4 * (j * W + i); for (const [q, a, b] of [[0, 178, 26], [1, 84, 20], [2, 36, 18]]) D.data[k + q] = a * edge * blot * (1 - seam) + b * seam; D.data[k + 3] = 255;
  }
  g.putImageData(D, 0, 0); g.fillStyle = 'rgba(30,20,16,.9)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 46px "Big Shoulders Display", Impact, sans-serif'; for (const x of [.062, .562]) { g.save(); g.translate(x * W, H / 2); g.rotate(-Math.PI / 2); g.fillText('LAMAR', 0, 0); g.restore(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // pebbles, a small tile that repeats
  const e = document.createElement('canvas'); e.width = e.height = 128; const p = e.getContext('2d'); p.fillStyle = '#000'; p.fillRect(0, 0, 128, 128); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const X = (a + .5 + (b % 2) * .5 + rnd(-.12, .12)) * 16, Y = (b + .5 + rnd(-.12, .12)) * 16; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { const f = p.createRadialGradient(X + ox, Y + oy, 1, X + ox, Y + oy, 8.5); f.addColorStop(0, '#fff'); f.addColorStop(.55, '#bbb'); f.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = f; p.fillRect(X + ox - 9, Y + oy - 9, 18, 18); } }
  const bump = new THREE.CanvasTexture(e); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(28, 14); bump.anisotropy = 8;
  sphere = new THREE.SphereGeometry(BALL, 40, 28); leather = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: .62 }); return [sphere, leather];
}
function ballMesh() { const o = new THREE.Mesh(...ballLook()); o.castShadow = true; return o; }

class Group {
  constructor(players, scene, side, hoop, y, bounds) { Object.assign(this, { L: players, side, hoop, y, bounds, state: 'bring', t: 0, T: 1, passes: 0 }); this.ball = ballMesh(); scene.add(this.ball); this.v = V(); this.a = V(); this.w = V(); this.h = players[0]; this.spread(); for (const p of players) { p.pos.set(p.to.x, y, p.to.z); p.yaw = this.aim(p, hoop); p.root.visible = true; } }
  aim(p, q) { return Math.atan2(q.x - p.pos.x, q.z - p.pos.z); }
  // everybody gets a new place round the basket, not too close to the next one
  spread() { const got = []; for (const p of this.L) { let b = null, B = -1; for (let i = 0; i < 14; i++) { const a = rnd(-1.35, 1.35), r = rnd(3.6, 7.3), q = { x: this.hoop.x - this.side * Math.cos(a) * r, z: Math.sin(a) * r }; const l = Math.min(9, ...got.map(o => Math.hypot(o.x - q.x, o.z - q.z))) - .12 * Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (l > B) { B = l; b = q; } } got.push(b); p.to = b; } }
  // one step of running towards a place; true when there
  go(p, q, v, dt, P, face) {
    let dx = q.x - p.pos.x, dz = q.z - p.pos.z; const d = Math.hypot(dx, dz); p.pace = (p.pace || 0) + (Math.min(v, d * 2.4) * (d < .15 ? 0 : 1) - (p.pace || 0)) * Math.min(1, dt * 5);
    if (d >= .15) { dx /= d; dz /= d; for (const o of [...this.L.map(o => o.pos), P]) { if (o === p.pos || Math.abs(o.y - p.pos.y) > 1.2) continue; const a = p.pos.x - o.x, b = p.pos.z - o.z, l = Math.hypot(a, b); if (l < 1.1 && l > .01) { const k = (1.1 - l) * 2.2 / l; dx += a * k - b * k * .5; dz += b * k + a * k * .5; } } const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    if (p.pace > .12 && d >= .15) { p.pos.x += dx * p.pace * dt; p.pos.z += dz * p.pace * dt; p.yaw = near(p.yaw, Math.atan2(dx, dz), dt * 7); } else if (face) p.yaw = near(p.yaw, this.aim(p, face), dt * 6); p.speed = p.pace < .12 ? 0 : p.pace; return d < .3;
  }
  out(p, b, o) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = p.size || 1; return o.set(p.pos.x + (b.x * c + b.z * s) * k, p.pos.y + b.y * k, p.pos.z + (b.z * c - b.x * s) * k); }
  into(p, w, o) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = p.size || 1, x = w.x - p.pos.x, z = w.z - p.pos.z; return o.set((x * c - z * s) / k, (w.y - p.pos.y) / k, (x * s + z * c) / k); }
  set(s) { this.state = s; this.t = 0; }
  // the ball leaves from where it is and comes to q after rising to the height `top`
  toss(q, top) { const b = this.ball.position, u = Math.sqrt(2 * G * Math.max(.05, top - b.y)); this.T = u / G + Math.sqrt(2 * Math.max(.02, top - q.y) / G); this.a.copy(b); this.v.set((q.x - b.x) / this.T, u, (q.z - b.z) / this.T); }
  fly(dt) { const b = this.ball.position; this.v.y -= G * dt; b.addScaledVector(this.v, dt); this.roll(dt); }
  roll(dt) { const l = Math.hypot(this.v.x, this.v.z); if (l > .05) this.ball.rotateOnWorldAxis(this.w.set(this.v.z / l, 0, -this.v.x / l), (this.y + .4 > this.ball.position.y ? 1 : -.6) * l / BALL * dt * .6); }
  update(dt, P) {
    const h = this.h, B = this.ball.position, s = this.state, H = this.hoop; this.t += dt; for (const p of this.L) { p.play.arm = ''; p.lookAt = p === h ? H : B; }
    if (s === 'bring' || s === 'set') {      // dribbling to a place, then a moment on the spot
      const there = this.go(h, h.to, 2.7, dt, P, H); if (s === 'bring') { if (there || this.t > 6) { this.set('set'); this.wait = rnd(.5, 1.5); } } else if (this.t > this.wait) { const L = this.L.filter(p => p !== h && p.speed < .5 && Math.hypot(p.pos.x - h.pos.x, p.pos.z - h.pos.z) > 2); if (L.length && this.passes < 2 && Math.random() < .55) { this.mate = any(L); this.passes++; this.set('pass'); } else this.set('gather'); }
      this.beat = (this.beat || 0) + dt / .58; const u = Math.abs(2 * (this.beat % 1) - 1), b = h.play.b; b.x += (-.31 - b.x) * Math.min(1, dt * 9); b.z += ((h.speed > 1 ? .46 : .38) - b.z) * Math.min(1, dt * 9); b.y = (BALL + .02) + (.80) * u * (2 - u); h.play.arm = 'dribble'; this.out(h, b, B); this.ball.rotateX(dt * 5);
    } else if (s === 'gather' || s === 'pass') {      // the ball comes up into both hands
      const q = s === 'pass' ? this.mate.pos : H, b = h.play.b, u = this.t, S = s === 'gather'; h.pace = 0; h.speed = 0; h.yaw = near(h.yaw, this.aim(h, q), dt * 9); h.play.arm = S ? 'shoot' : 'two'; if (S && u > .1 && !h.hop) h.hop = { dip: 1, air: false, vy: 0 }; const push = s === 'pass' ? ez((u - .38) / .16) : 0, k = Math.min(1, dt * 11); b.x += ((S ? -.05 : 0) - b.x) * k; b.y += ((S ? .98 : 1.12) + .12 * push - b.y) * k; b.z += (.34 + .26 * push - b.z) * (push ? 1 : k); this.out(h, b, B);
      if (s === 'pass') { this.mate.lookAt = B; this.mate.play.arm = 'ready'; if (u > .54) { const m = this.mate, q = this.out(m, this.w.set(0, 1.15, .40), V()); this.toss(q, Math.max(B.y, q.y) + .35); this.set('ball'); } } else if (u > .42) this.set('jump');
    } else if (s === 'jump') {      // knees, take-off, and the ball goes near the top
      const b = h.play.b, u = ez(this.t / .27), v = ez((this.t - .25) / .15), o = h.hop ||= { dip: 1, air: false, vy: 0 }; h.play.arm = 'shoot'; h.yaw = near(h.yaw, this.aim(h, H), dt * 9); b.set(-.05 - .07 * u, .98 + .76 * u + .36 * v, .34 - .06 * u + .12 * v - .06 * Math.sin(Math.PI * u)); if (this.t > .05) o.dip = 0; if (this.t > .17 && !o.air && !o.up) { o.air = o.up = true; o.vy = 2.4; } this.out(h, b, B);
      if (this.t > .39) { this.made = Math.random() < .58; const a = rnd(0, 6.28), q = V().copy(H); if (!this.made) { q.x += Math.cos(a) * .24; q.z += Math.sin(a) * .24; } q.y += this.made ? .02 : BALL; this.toss(q, H.y + rnd(1.0, 1.5)); this.set('shot'); h.follow = .7; }
    } else if (s === 'ball') { const m = this.mate; this.fly(dt); m.yaw = near(m.yaw, this.aim(m, h.pos), dt * 8); m.pace = m.speed = 0; if (this.t < this.T) { m.play.arm = this.T - this.t < .16 ? 'two' : 'ready'; if (m.play.arm === 'two') this.into(m, B, m.play.b); } else { this.into(m, B, m.play.b); m.play.arm = 'two'; m.to = { x: m.pos.x, z: m.pos.z }; this.h = m; this.set(Math.random() < .5 ? 'gather' : 'set'); this.wait = rnd(.6, 1.2); }
    } else if (s === 'shot') { this.fly(dt); if (this.t >= this.T) { if (this.made) { B.x = H.x; B.z = H.z; this.v.set(rnd(-.25, .25), -1.4, rnd(-.25, .25)); } else { const a = Math.atan2(B.z - H.z, B.x - H.x) + rnd(-.5, .5), l = rnd(.8, 2.4); this.v.set(Math.cos(a) * l, rnd(1.4, 2.8), Math.sin(a) * l); if (this.v.x * this.side > .3) this.v.x *= -1; } this.set('loose'); this.spread(); }
    } else {      // a loose ball: it bounces, and the nearest one fetches it
      this.fly(dt); const lo = this.y + BALL, [bx, bz] = this.bounds; if (B.y < lo) { B.y = lo; this.v.y = Math.abs(this.v.y) > .7 ? Math.abs(this.v.y) * .74 : 0; const f = this.v.y ? .9 : Math.exp(-dt * .9); this.v.x *= f; this.v.z *= f; } if (B.x * this.side > bx) { B.x = bx * this.side; this.v.x = -this.side * Math.abs(this.v.x) * .5; } if (B.x * this.side < 1.2) { B.x = 1.2 * this.side; this.v.x = this.side * Math.abs(this.v.x) * .5; } if (Math.abs(B.z) > bz) { B.z = bz * Math.sign(B.z); this.v.z *= -.5; }
      const d = p => Math.hypot(p.pos.x - B.x, p.pos.z - B.z), r = this.run ||= this.L.filter(p => !p.hop?.air).sort((a, b) => d(a) - d(b))[0]; if (r) { this.go(r, { x: B.x + this.v.x * .35, z: B.z + this.v.z * .35 }, 3.7, dt, P, B); if (d(r) < .95) r.play.arm = 'ready'; if (this.t > .35 && d(r) < (this.t > 6 ? 1.6 : .7) && B.y < this.y + 1.75) { this.into(r, B, r.play.b); this.h = r; this.run = null; this.passes = 0; this.beat = .5 * Math.sqrt(cl((B.y - lo) / .8, 0, 1)); r.play.arm = 'two'; this.set('bring'); } }
    }
    for (const p of this.L) {
      if (p !== this.h && p !== this.run && !(p === this.mate && (s === 'pass' || s === 'ball')) && !p.hop?.air) this.go(p, p.to, 2.3, dt, P, B); if (p === this.h && (s === 'shot' || s === 'loose') && p !== this.run && !p.hop?.air && !(p.follow > 0)) this.go(p, p.to, 2.3, dt, P, B); if (p.follow > 0) { p.follow -= dt; p.pace = p.speed = 0; if (s === 'shot' || s === 'loose') p.play.arm = 'follow'; }
      const o = p.hop; if (o?.air) { o.vy -= G * dt; p.pos.y += o.vy * dt; if (p.pos.y <= this.y) { p.pos.y = this.y; o.air = false; } } const m = p.play; if (m.arm && m.arm !== m.now) { m.old = m.now; m.now = m.arm; m.mix = 0; } m.mix = Math.min(1, m.mix + dt / .16); p.pose = m.arm ? 'ball' : null; if (p.play.arm) p.last = 'ball'; p.update(dt);
    }
  }
}
// D: { y: level of the floor, x: distance of the two rings from the middle, ring: their height over the floor, bounds }
export async function hoops(R, ids, me, low, D) {
  const pick = (k, L) => L.split(' ').map(n => `${k}ale_Adult_${n}`).filter(i => ids.includes(i) && i !== me), M = pick('M', '02 16 12 01 04'), F = pick('Fem', '12 03 14 17'), out = [];      // the ones in flat shoes
  for (const [side, L, n, white] of [[1, M, low ? 2 : 4, true], [-1, F, low ? 2 : 3, false]]) { const g = []; for (let i = 0; i < n; i++) { const p = await Person.make(L[i % L.length], R.scene); p.root.visible = false; kit(p, [3, 11, 24, 5, 12, 21, 33][i + (side < 0 ? 4 : 0)], white); p.mesh.castShadow = !low; g.push(p); } out.push(new Group(g, R.scene, side, V().set(side * D.x, D.y + D.ring, 0), D.y, D.bounds)); }
  return { groups: out, update(dt, P) { dt = Math.min(dt, .05); for (const g of out) g.update(dt, P); }, hit: (x, z, y, from) => out.some(g => g.L.some(p => { const d = Math.hypot(p.pos.x - x, p.pos.z - z); return d < .5 && Math.abs(p.pos.y - y) < 1.5 && !(from && Math.hypot(p.pos.x - from.x, p.pos.z - from.z) < d + .001); })) };
}
