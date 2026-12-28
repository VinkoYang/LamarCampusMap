// Butterflies over the flower beds, fireflies on warm nights, pigeons on the paving, a hawk circling on clear days, and dogs on a lead.
// All modelled here. That such animals live around Beaumont is usual; where these ones are is made up.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { sweep } from './squirrel.js';
import { mixSeason } from './nature.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ'), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.random() * L.length | 0], ang = a => Math.atan2(Math.sin(a), Math.cos(a)), wet = w => /rain|drizzle|snow/.test(w || '');

// ── a dog: body rings, legs that swing at the shoulder and hip, a wagging tail ──
const COATS = [['#b98a4e', '#e8d6b4'], ['#2a2522', '#4a3b30'], ['#efe6d6', '#ffffff'], ['#7a4a2a', '#c9a06a']];
function dogGeometry([top, belly]) {
  const o = { p: [], n: [], c: [], b: [], i: [] };
  sweep(o, [[0, .42, -.30, .03, .03], [0, .43, -.27, .085, .09], [0, .43, -.16, .095, .105], [0, .42, 0, .095, .115], [0, .42, .14, .105, .130], [0, .44, .25, .085, .110], [0, .50, .32, .062, .075], [0, .56, .37, .055, .062]], 0, top, belly, 12);
  sweep(o, [[0, .555, .36, .05, .05], [0, .61, .40, .070, .070], [0, .625, .45, .068, .064], [0, .60, .50, .044, .044], [0, .588, .56, .036, .034], [0, .585, .60, .028, .026], [0, .59, .615, .010, .010]], 1, top, belly, 12);
  sweep(o, [[0, .604, .612, .004, .004], [0, .604, .622, .014, .011], [0, .602, .630, .004, .004]], 1, '#17120f', '#17120f', 8);
  for (const s of [1, -1]) {
    sweep(o, [[s * .050, .665, .42, .014, .010], [s * .078, .650, .43, .030, .012], [s * .088, .600, .435, .028, .010], [s * .086, .560, .44, .010, .005]], 1, '#5d3a22', '#5d3a22', 8); sweep(o, [[s * .052, .640, .490, .002, .002], [s * .054, .640, .496, .010, .010], [s * .055, .640, .502, .002, .002]], 1, '#0a0807', '#0a0807', 6);
    sweep(o, [[s * .070, .44, .20, .034, .060], [s * .072, .33, .19, .032, .042], [s * .072, .22, .205, .022, .024], [s * .072, .10, .195, .018, .019], [s * .072, .035, .20, .021, .020], [s * .072, .022, .235, .022, .016], [s * .072, .015, .255, .010, .008]], s > 0 ? 2 : 3, top, belly, 9);
    sweep(o, [[s * .066, .45, -.20, .040, .075], [s * .070, .33, -.19, .036, .056], [s * .072, .22, -.235, .022, .028], [s * .072, .11, -.255, .017, .018], [s * .072, .035, -.24, .021, .020], [s * .072, .022, -.205, .022, .016], [s * .072, .015, -.185, .010, .008]], s > 0 ? 4 : 5, top, belly, 9);
  }
  const T = []; for (let i = 0; i <= 8; i++) { const u = i / 8; T.push([0, .47 + .20 * u - .05 * u * u, -.29 - .24 * u, .024 * (1 - .75 * u) + .003, .024 * (1 - .75 * u) + .003]); } sweep(o, T, 6, top, belly, 8);
  const K = o.p.length / 3, k = new Kit(); k.add(new THREE.TorusGeometry(.078, .009, 6, 18), new THREE.Matrix4().makeRotationX(-.75).setPosition(0, .515, .325), '#c8102e'); for (let i = 0; i < k.p.length; i++) { o.p.push(k.p[i]); o.n.push(k.n[i]); o.c.push(k.c[i]); } for (let i = 0; i < k.p.length / 3; i++) o.b.push(0, 0); for (const i of k.i) o.i.push(K + i);
  const g = new THREE.BufferGeometry(); for (const [n, a, d] of [['position', o.p, 3], ['normal', o.n, 3], ['color', o.c, 3], ['bone', o.b, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, d)); g.setIndex(o.i); return g;
}
function dogMaterial() {      // pose: gait phase in turns, stride 0–1, sit 0–1, wag
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), pose = m.pose = { value: new THREE.Vector4() }, head = m.head = { value: new THREE.Vector2() };
  m.onBeforeCompile = s => { s.uniforms.pose = pose; s.uniforms.head = head; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
    attribute vec2 bone; uniform vec4 pose; uniform vec2 head;
    void bend(inout vec3 p, inout vec3 n, vec2 c, float a){ float C = cos(a), S = sin(a); mat2 r = mat2(C, -S, S, C); p.yz = c + r * (p.yz - c); n.yz = r * n.yz; }
    void dog(inout vec3 p, inout vec3 n){ float b = bone.x, ph = pose.x * 6.2832, st = pose.y, sit = pose.z;
      if (b > 1.5 && b < 5.5) { float o = b < 2.5 ? 0. : b < 3.5 ? 3.1416 : b < 4.5 ? 3.1416 : 0.; float f = b < 3.5 ? 1. : -1., y0 = .42, z0 = f > 0. ? .20 : -.20; float sw = sin(ph + o), lift = max(0., cos(ph + o)); vec2 knee = vec2(.22, f > 0. ? .205 : -.235);
        if (p.y < .24) bend(p, n, knee, -st * lift * (f > 0. ? .85 : .7) * smoothstep(.24, .19, p.y)); bend(p, n, vec2(y0, z0), st * sw * .42 * smoothstep(.46, .36, p.y));
        if (f < 0.) { bend(p, n, vec2(y0, z0), sit * 1.05 * smoothstep(.46, .34, p.y)); if (p.y < .5) p.y = mix(p.y, max(p.y, .02), sit); } }
      if (b > .5 && b < 1.5) { float C = cos(head.x), S = sin(head.x); vec2 q = p.xz - vec2(0., .38); p.xz = vec2(0., .38) + vec2(C * q.x + S * q.y, -S * q.x + C * q.y); n.xz = vec2(C * n.x + S * n.z, -S * n.x + C * n.z); bend(p, n, vec2(.54, .36), head.y - sit * .5); }
      if (b > 5.5) { float u = clamp((-.29 - p.z) / .24, 0., 1.); p.x += sin(pose.w) * .11 * u; }
      if (b < 1.5 || b > 5.5) bend(p, n, vec2(.42, .20), -sit * -.62); if (b > 3.5 && b < 5.5) { p.y -= sit * .21; p.z += sit * .03; if (p.y < .02) p.y = .02; }
      if (b < 1.5 || b > 5.5) p.y += st * abs(sin(ph)) * .012; }`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 dogP = position; dog(dogP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = dogP;'); }; m.customProgramCacheKey = () => 'dog'; return m;
}
class Dog {
  constructor(coat, group, mat) { this.m = dogMaterial(); this.mesh = new THREE.Mesh(dogGeometry(coat), this.m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; this.size = rnd(.85, 1.1); this.mesh.scale.setScalar(this.size); group.add(this.mesh); this.lead = new THREE.InstancedMesh(new THREE.CylinderGeometry(.005, .005, 1, 5), mat, 7); this.lead.frustumCulled = false; this.lead.visible = false; group.add(this.lead); this.v = 0; this.ph = 0; this.sit = 0; this.still = 0; this.t = Math.random() * 9; }
  take(u) { this.u = u; this.side = Math.random() < .5 ? 1 : -1; this.x = undefined; u.dog = this; u.v = rnd(1.0, 1.25); u.base = rnd(.6, 1); }
  free() { this.u = null; this.mesh.visible = this.lead.visible = false; }
  update(dt, W, eye) {
    const u = this.u, c = u?.M[0]; if (!c || c.off || c.unit !== u) { if (u) { u.dog = null; if (c) c.p.leash = false; } this.free(); return; } const p = c.p, o = p.pos; p.leash = true; this.t += dt; const s = Math.sin(p.yaw), k = Math.cos(p.yaw), far = Math.hypot(o.x - eye.x, o.z - eye.z);
    // ahead and to the right, where the lead is; behind the owner when something is in the way
    const spots = [[.95, -.45], [.55, -.35], [-.8, -.2]], [f, r] = spots.find(([f, r]) => !W.blocked(o.x + s * f + k * r, o.z + k * f - s * r)) || spots[2], tx = o.x + s * f + k * r + Math.sin(this.t * .7) * .12 * k, tz = o.z + k * f - s * r - Math.sin(this.t * .7) * .12 * s; if (this.x === undefined || Math.hypot(tx - this.x, tz - this.z) > 4) { this.x = tx; this.z = tz; this.yaw = p.yaw; }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), want = d < .12 ? 0 : Math.min(3.2, p.speed * .9 + d * 1.5); this.v += (want - this.v) * Math.min(1, dt * 5); if (d > .02) { const m = Math.min(d, this.v * dt); const X = this.x + dx / d * m, Z = this.z + dz / d * m, no = (x, z) => W.blocked(x, z, undefined, .2);
      // round corners instead of through them; a dog that is stuck comes back along the way its owner went
      if (!no(X, Z) || no(this.x, this.z)) { this.x = X; this.z = Z; } else if (!no(X, this.z)) this.x = X; else if (!no(this.x, Z)) this.z = Z; } if (W.blocked(this.x, this.z, undefined, .12)) { let hit = null; for (const [f, r] of [[-.7, -.2], [-.7, .3], [.6, -.4], [-.45, 0], [0, -.5], [0, .5]]) { const x = o.x + s * f + k * r, z = o.z + k * f - s * r; if (!W.blocked(x, z, undefined, .15)) { hit = [x, z]; break; } } const [x, z] = hit || [o.x - s * .45, o.z - k * .45], e = Math.min(1, dt * 6); this.x += (x - this.x) * e; this.z += (z - this.z) * e; } if (this.v > .15) this.yaw += ang((p.speed > .3 && d < 1 ? p.yaw + ang(Math.atan2(dx, dz) - p.yaw) * .35 : Math.atan2(dx, dz)) - this.yaw) * Math.min(1, dt * 5);
    this.still = this.v < .1 ? this.still + dt : 0; this.sit += ((this.still > 2 ? 1 : 0) - this.sit) * Math.min(1, dt * 3); this.ph += this.v * dt / .72; const st = Math.min(1, this.v / .9) * (1 - this.sit), y = Math.abs(W.stand(this.x, this.z) - o.y) < .9 ? W.stand(this.x, this.z) : o.y, ah = W.stand(this.x + Math.sin(this.yaw) * .3, this.z + Math.cos(this.yaw) * .3), show = far > .3;
    this.m.pose.value.set(this.ph, st, this.sit, this.t * 11); this.m.head.value.set(Math.sin(this.t * .5) * .5 * (.35 + this.sit), .12 * Math.sin(this.t * .9) - .1); this.mesh.visible = this.lead.visible = show; if (!show) return; E.set(-Math.max(-.5, Math.min(.5, Math.atan2(ah - y, .3))) * (1 - this.sit), this.yaw, 0); this.mesh.position.set(this.x, y, this.z); this.mesh.quaternion.setFromEuler(E); this.mesh.castShadow = far < 35;
    const a = p.handAt(new THREE.Vector3()), b = new THREE.Vector3(0, .515 + .07 * this.sit, .30).multiplyScalar(this.size).applyQuaternion(this.mesh.quaternion).add(this.mesh.position), N = 7, sag = Math.max(.03, 1.5 - a.distanceTo(b)) * .28, at = t => new THREE.Vector3().lerpVectors(a, b, t).add(P.set(0, -sag * 4 * t * (1 - t), 0));
    for (let i = 0; i < N; i++) { const p0 = at(i / N), p1 = at((i + 1) / N), v = p1.clone().sub(p0), l = v.length() || .01; M.compose(p0.add(p1).multiplyScalar(.5), Q.setFromUnitVectors(UP, v.multiplyScalar(1 / l)), S.set(1, l, 1)); this.lead.setMatrixAt(i, M); } S.set(1, 1, 1); this.lead.instanceMatrix.needsUpdate = true;
  }
}

export class Life {
  constructor(world, beds) {
    this.w = world; this.group = new THREE.Group(); world.group.add(this.group); const low = world.q.low; this.beds = beds.map(b => ({ x: b.x, z: -b.y, r: b.r1 || Math.max(b.L || 2, b.D || 2) / 2 }));
    this.butterflies(low ? 8 : 26); this.fireflies(low ? 90 : 420); this.hawk(); const lead = new THREE.MeshStandardMaterial({ color: '#a5131f', roughness: .7 }); this.dogs = low ? [] : COATS.map(c => new Dog(c, this.group, lead));
  }
  // ── butterflies ──
  butterflies(n) {
    const p = [], cl = [], ix = []; const tri = (P3, c) => { const k = p.length / 3; for (const v of P3) p.push(...v); cl.push(...c[0], ...c[1], ...c[1]); ix.push(k, k + 1, k + 2); };
    for (const s of [1, -1]) { tri([[0, 0, .012], [s * .040, 0, .030], [s * .044, 0, .004]], [[1, 1, 1], [.16, .16, .16]]); tri([[0, 0, .012], [s * .044, 0, .004], [s * .012, 0, -.004]], [[1, 1, 1], [.9, .9, .9]]); tri([[0, 0, .002], [s * .034, 0, -.006], [s * .020, 0, -.030]], [[.95, .95, .95], [.35, .35, .35]]); } tri([[0, .002, .018], [.0022, .002, -.016], [-.0022, .002, -.016]], [[.03, .03, .03], [.03, .03, .03]]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals(); this.flap = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('flap', this.flap);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = this.w.u.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 flap; uniform float uT;').replace('#include <begin_vertex>', 'float fa = flap.y < .5 ? 1.25 + .18 * sin(uT * 2. + flap.x) : .35 + 1.0 * sin(uT * 23. + flap.x); vec3 transformed = vec3(position.x * cos(fa), position.y + abs(position.x) * sin(fa), position.z);'); };
    const o = this.bf = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, C.set('#fff')); this.group.add(o); this.B = Array.from({ length: n }, () => ({ on: false, ph: rnd(0, 9), c: any(['#f08a1c', '#f08a1c', '#f2d33a', '#f4efe2', '#4a7fd0', '#f2d33a']), s: rnd(1.0, 1.7) }));
  }
  flutter(t, dt, p) {
    const W = this.w, y = W.u.season.value, warm = mixSeason(y, [1, 1, .6, 0]), day = W.hour > 8 && W.hour < 18.5, k = day && !wet(W.weather) && W.weather !== 'fog' ? warm : 0; if ((this.bT = (this.bT || 0) - dt) < 0) { this.bT = 1; this.nearBeds = this.beds.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 45); } const N = Math.round(this.B.length * k); let n = 0;
    for (let i = 0; i < this.B.length; i++) {
      const b = this.B[i]; if (b.on && (i >= N || Math.hypot(b.x - p.x, b.z - p.z) > 55)) b.on = false;
      if (!b.on) { if (i >= N) continue; const bed = this.nearBeds.length && Math.random() < .8 ? any(this.nearBeds) : null, a = rnd(0, 6.28), d = bed ? rnd(0, bed.r) : rnd(6, 26); b.hx = (bed?.x ?? p.x) + Math.cos(a) * d; b.hz = (bed?.z ?? p.z) + Math.sin(a) * d; if (!bed && !W.grassAt(b.hx, b.hz)) continue; Object.assign(b, { on: true, bed, x: b.hx, z: b.hz, h: rnd(.5, 1.3), yaw: a, rest: 0, T: rnd(2, 8), gx: b.hx, gz: b.hz, gh: .8 }); }
      const close = Math.hypot(b.x - p.x, b.z - p.z) < 1.3; b.T -= dt; if (close && b.rest) { b.rest = 0; b.T = rnd(3, 6); }
      if (b.rest) { if (b.T < 0) { b.rest = 0; b.T = rnd(3, 9); } } else { if (b.T < 0 && b.bed && Math.random() < .5 && b.h < .7) { b.rest = 1; b.T = rnd(2, 6); } if ((b.g = (b.g || 0) - dt) < 0) { b.g = rnd(.4, 1.3); const a = rnd(0, 6.28), d = rnd(.2, b.bed ? b.bed.r + .6 : 2.5); b.gx = b.hx + Math.cos(a) * d; b.gz = b.hz + Math.sin(a) * d; b.gh = b.T < 1.5 && b.bed ? .42 : rnd(.45, 1.7); }
        const a = Math.atan2(b.gx - b.x, b.gz - b.z) + Math.sin(t * 5 + b.ph) * .9; b.yaw += ang(a - b.yaw) * Math.min(1, dt * 5); const v = close ? 1.8 : .75; b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt; b.h += ((b.gh - b.h) * .9 + Math.sin(t * 7.3 + b.ph) * .55) * dt; b.h = Math.max(.3, b.h); }
      M.compose(P.set(b.x, W.height(b.x, b.z) + b.h, b.z), Q.setFromEuler(E.set(b.rest ? -.2 : -.35, b.yaw, Math.sin(t * 3 + b.ph) * .2)), S.setScalar(b.s)); this.bf.setMatrixAt(n, M); this.bf.setColorAt(n, C.set(b.c)); this.flap.setXY(n++, b.ph, b.rest ? 0 : 1);
    } S.set(1, 1, 1); this.bf.count = n; if (n) { this.bf.instanceMatrix.needsUpdate = this.flap.needsUpdate = this.bf.instanceColor.needsUpdate = true; }
  }
  // ── fireflies: each blinks for itself, slowly drifting low over the grass ──
  fireflies(n) {
    const g = new THREE.BufferGeometry(); this.ffP = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = Math.random(); g.setAttribute('position', this.ffP); g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.ffM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.w.u.time, k: { value: 0 }, px: { value: 800 } }, vertexShader: 'attribute float r; uniform float t, k, px; varying float a; void main(){ vec3 q = position + vec3(sin(t * .5 + r * 40.) * .7, sin(t * .8 + r * 70.) * .35, cos(t * .45 + r * 55.) * .7); float c = fract(t * (.16 + .1 * r) + r * 17.); a = k * smoothstep(0., .06, c) * smoothstep(.30, .10, c); vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = a < .01 ? 0. : clamp(px * .16 / -v.z, 5., 34.); if (a < .01) gl_Position = vec4(0., 0., 2., 1.); }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float g = exp(-d * d * 14.) * 3.2 + exp(-d * d * 3.5) * .7; gl_FragColor = vec4(vec3(.78, 1., .22) * g * a * (1. - smoothstep(.8, 1., d)), 1.); }' });
    this.ff = new THREE.Points(g, this.ffM); this.ff.frustumCulled = false; this.ff.visible = false; this.group.add(this.ff);
  }
  glow(p, H) {
    const W = this.w, k = W.u.night.value > .5 && !wet(W.weather) ? mixSeason(W.u.season.value, [.8, 1, .15, 0]) * Math.min(1, (W.u.night.value - .5) * 3) : 0; this.ff.visible = k > .03; this.ffM.uniforms.k.value = k; if (!this.ff.visible) { this.ffAt = null; return; } this.ffM.uniforms.px.value = H;
    const A = this.ffP, first = !this.ffAt, moved = first || Math.hypot(p.x - this.ffAt[0], p.z - this.ffAt[1]) > 3; if (!moved) return; this.ffAt = [p.x, p.z];
    for (let i = 0; i < A.count; i++) { if (!first && Math.hypot(A.getX(i) - p.x, A.getZ(i) - p.z) < 42 && A.getY(i) > -90) continue; let ok = false; for (let q = 0; q < 6 && !ok; q++) { const a = rnd(0, 6.28), d = first ? rnd(3, 38) : rnd(26, 40), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (W.lawnAt(x, z, .3) && !W.at(x, z)) { A.setXYZ(i, x, W.height(x, z) + rnd(.35, 1.9), z); ok = true; } } if (!ok) A.setXYZ(i, p.x, -99, p.z); } A.needsUpdate = true;
  }
  // ── a red-tailed hawk riding the warm air: wide circles, a few wing beats now and then ──
  hawk() {
    const k = new Kit(), top = '#5a4030', pale = '#d9c7a8'; k.ball(0, 0, 0, .075, pale, 0, .95, 2.4).ball(0, .02, .20, .05, top, 0, 1, 1.2).add(new THREE.ConeGeometry(.012, .04, 5), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .015, .27), '#2a2320'); const fan = (s, L, c) => { const a = k.p.length / 3; for (const [x, z] of L) { k.p.push(s * x, 0, z); k.n.push(0, 1, 0); C.set(c(x, z)); k.c.push(C.r, C.g, C.b); k.g.push(0); } for (let i = 1; i < L.length - 1; i++) k.i.push(a, a + i, a + i + 1); };
    const w0 = k.p.length / 3; for (const s of [1, -1]) { const L = [[.05, .02], [.05, .11], [.30, .15], [.52, .10], [.70, .00], [.68, -.05], [.60, -.06], [.61, -.12], [.52, -.10], [.51, -.16], [.42, -.13], [.25, -.16], [.05, -.14]]; fan(s, L, (x, z) => x > .5 ? '#3a2b22' : z > .08 ? top : '#a88d6c'); } const w1 = k.p.length / 3; fan(1, [[0, -.12], [-.05, -.13], [-.13, -.33], [0, -.37], [.13, -.33], [.05, -.13]], () => '#a4522c');
    const g = k.geometry(), n = g.attributes.position.count, wing = new Float32Array(n); for (let i = w0; i < w1; i++) wing[i] = Math.abs(g.attributes.position.getX(i)); g.setAttribute('wing', new THREE.BufferAttribute(wing, 1)); const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), u = this.beat = { value: .14 }; m.onBeforeCompile = s => { s.uniforms.uB = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wing; uniform float uB;').replace('#include <begin_vertex>', 'vec3 transformed = position; if (wing > 0.) { float a = uB * (1. + .35 * wing); transformed.y += wing * sin(a); transformed.x *= cos(a); }'); };
    this.hk = new THREE.Mesh(g, m); this.hk.scale.setScalar(1.15); this.hk.frustumCulled = false; this.hk.visible = false; this.group.add(this.hk); this.h = { a: rnd(0, 6.28), cx: 0, cz: 0, k: 0, f: 8 };
  }
  soar(t, dt, p) {
    const W = this.w, h = this.h, on = W.hour > 9 && W.hour < 17.5 && /clear|partly|high/.test(W.weather || 'clear'); if (!h.k && !on) { this.hk.visible = false; return; } if (!h.k) { const a = rnd(0, 6.28); h.cx = p.x + Math.cos(a) * 50; h.cz = p.z + Math.sin(a) * 50; } h.k = Math.max(0, Math.min(1, h.k + (on ? dt : -dt) / 20));
    const R = 34 + 10 * Math.sin(t * .05), v = 9; h.a += v / R * dt; const e = Math.min(1, dt * .03); h.cx += (p.x + 25 - h.cx) * e; h.cz += (p.z - 25 - h.cz) * e; if (Math.hypot(h.cx - p.x, h.cz - p.z) > 400) { h.cx = p.x + 60; h.cz = p.z; } h.f -= dt; if (h.f < -1.6) h.f = rnd(7, 20); this.beat.value = h.f < 0 ? .12 + .55 * Math.sin(h.f * 13) : .16;
    this.hk.visible = true; this.hk.position.set(h.cx + Math.cos(h.a) * R, W.height(p.x, p.z) + 42 + 8 * Math.sin(t * .07) + (1 - h.k) * 150, h.cz + Math.sin(h.a) * R); this.hk.rotation.set(0, -h.a, -.42, 'YXZ');
  }
  // the crowd asks for a dog when somebody sets out alone in fair weather
  walkie(u) { const d = this.dogs.find(d => !d.u); if (d && !wet(this.w.weather)) d.take(u); }
  update(t, dt, p, H) { dt = Math.min(dt, .1); this.flutter(t, dt, p); this.glow(p, H); this.soar(t, dt, p); for (const d of this.dogs) d.update(dt, this.w, p); }
}
