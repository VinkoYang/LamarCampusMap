// Fox squirrels: one skinned-by-formula body. The gait, the sitting up and the tail are worked out in the vertex shader. Modelled here; where they are is made up.
import * as THREE from 'three';

const C = new THREE.Color();
// a smooth skin over rings: [x, y, z, half width, half height] along the body
export function sweep(out, rings, part, top, belly, seg = 10, cap = 1) {
  const k0 = out.p.length / 3, n = rings.length, a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), l = new THREE.Vector3(1, 0, 0), ct = C.set(top).clone(), cb = new THREE.Color(belly);
  for (let i = 0; i < n; i++) { const r = rings[i]; a.fromArray(rings[Math.max(0, i - 1)]); b.fromArray(rings[Math.min(n - 1, i + 1)]); t.subVectors(b, a).normalize(); u.crossVectors(t, l).normalize(); if (Math.abs(t.x) > .8) u.set(0, 1, 0); const L = new THREE.Vector3().crossVectors(u, t).normalize();
    for (let j = 0; j < seg; j++) { const q = j / seg * 6.2832, c = Math.cos(q), s = Math.sin(q); out.p.push(r[0] + L.x * c * r[3] + u.x * s * r[4], r[1] + L.y * c * r[3] + u.y * s * r[4], r[2] + L.z * c * r[3] + u.z * s * r[4]); const N = new THREE.Vector3().addScaledVector(L, c / r[3]).addScaledVector(u, s / r[4]).normalize(); out.n.push(N.x, N.y, N.z); const w = Math.max(0, Math.min(1, .5 - N.y * 1.1)), m = .9 + .2 * ((Math.sin(i * 7.3 + j * 3.1) * 43.7) % 1); out.c.push((ct.r + (cb.r - ct.r) * w) * m, (ct.g + (cb.g - ct.g) * w) * m, (ct.b + (cb.b - ct.b) * w) * m); out.b.push(part, i / (n - 1)); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const A = k0 + i * seg + j, B = k0 + i * seg + (j + 1) % seg; out.i.push(A, A + seg, B, B, A + seg, B + seg); }
  if (cap) for (const [i, f] of [[0, 1], [n - 1, 0]]) for (let j = 1; j < seg - 1; j++) { const k = k0 + i * seg; f ? out.i.push(k, k + j, k + j + 1) : out.i.push(k, k + j + 1, k + j); }
}
export function squirrelGeometry() {     // nose toward +Z, about 28 cm long without the tail
  const o = { p: [], n: [], c: [], b: [], i: [] }, back = '#6b5136', belly = '#a8713c', dark = '#4c3a29';
  sweep(o, [[0, .088, -.135, .016, .016], [0, .090, -.115, .042, .044], [0, .092, -.080, .052, .056], [0, .094, -.035, .049, .053], [0, .096, .010, .041, .045], [0, .100, .050, .036, .040], [0, .112, .080, .029, .033], [0, .126, .100, .024, .027]], 0, back, belly, 12);      // body
  sweep(o, [[0, .122, .092, .020, .022], [0, .138, .108, .027, .029], [0, .143, .128, .028, .028], [0, .138, .148, .021, .021], [0, .131, .165, .013, .013], [0, .128, .175, .005, .006]], 1, back, belly, 10);      // head
  for (const s of [1, -1]) {
    sweep(o, [[s * .015, .160, .112, .007, .004], [s * .019, .176, .110, .009, .004], [s * .021, .192, .107, .002, .002]], 1, dark, belly, 6); sweep(o, [[s * .0235, .146, .136, .001, .001], [s * .0265, .146, .138, .0048, .0055], [s * .028, .146, .140, .001, .001]], 1, '#050505', '#050505', 6);
    sweep(o, [[s * .030, .092, .058, .014, .020], [s * .031, .060, .062, .010, .013], [s * .029, .030, .058, .0075, .009], [s * .028, .010, .064, .008, .008], [s * .028, .006, .084, .006, .004]], s > 0 ? 2 : 3, back, belly, 7);      // front legs
    sweep(o, [[s * .034, .092, -.075, .022, .036], [s * .042, .066, -.062, .020, .030], [s * .041, .040, -.080, .012, .015], [s * .038, .014, -.096, .009, .011], [s * .037, .007, -.070, .009, .007], [s * .036, .006, -.036, .006, .004]], s > 0 ? 4 : 5, back, belly, 7);      // hind legs
  }
  const T = []; for (let i = 0; i <= 14; i++) { const u = i / 14; T.push([0, .092 + u * .02, -.125 - u * .26, .010 + .034 * Math.sin(Math.min(1, u * 1.5) * 1.5708) * (1 - Math.max(0, u - .8) * 4), .010 + .026 * Math.sin(Math.min(1, u * 1.5) * 1.5708) * (1 - Math.max(0, u - .8) * 4)]); } sweep(o, T, 6, '#7a5c3b', '#b98548', 9);
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', o.p, 3], ['normal', o.n, 3], ['color', o.c, 3], ['bone', o.b, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(o.i); return g;
}
// pose: gait phase (turns), run 0–1, sit 0–1, tail phase; act: hands to mouth 0–1, head turn, climb 0–1, tail flick 0–1
export function squirrelMaterial(world) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide });
  const GL = `attribute vec2 bone; attribute vec4 pose, act;
    mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }          // turns (y, z)
    void bend(inout vec3 p, inout vec3 n, vec2 c, float a){ p.yz = c + rot(a) * (p.yz - c); n.yz = rot(a) * n.yz; }
    void squirrel(inout vec3 p, inout vec3 n){
      float ph = pose.x * 6.2832, run = pose.y, sit = pose.z, b = bone.x;
      float arch = run * sin(ph) * .55;                                      // the back folds and stretches with every bound
      if (b > 1.5 && b < 3.5) { float a = run * (sin(ph + (b > 2.5 ? .35 : 0.)) * 1.05 + .1) ; bend(p, n, vec2(.088, .058), a * (1. - sit)); float lift = sit; bend(p, n, vec2(.085, .058), lift * (.55 + .75 * act.x)); if (p.y < .06) bend(p, n, vec2(.055, .062), lift * .9 * act.x); }
      if (b > 3.5 && b < 5.5) { bend(p, n, vec2(.085, -.075), -run * (sin(ph + (b > 4.5 ? .3 : 0.)) * .95 + .15)); }
      if (b > .5 && b < 1.5) { float c = cos(act.y), s = sin(act.y); vec2 q = p.xz - vec2(0., .10); p.xz = vec2(0., .10) + vec2(c * q.x + s * q.y, -s * q.x + c * q.y); n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z); bend(p, n, vec2(.125, .10), -sit * .95 + run * sin(ph + .6) * .18); }
      if (b < 3.5) { float k = smoothstep(-.09, .07, b > .5 ? .07 : p.z); bend(p, n, vec2(.075, -.075), (sit * 1.02 - arch * .30) * k); }
      if (b > 5.5) { float u = bone.y, w = pose.w * 6.2832, up = mix(.30 + .95 * sit + act.w * .9 * sin(w * 3.), .12 + .22 * sin(ph - 1.), run); vec2 c = vec2(.092, -.125);
        // the tail is a chain: angle grows along it, curling over the back when sitting
        vec2 d = p.yz - vec2(.092 + u * .02, -.125 - u * .26); float A = 0.; vec2 at = c; float curl = mix(1.55 + sit * .75, .35, run), step1 = .26 / 10.; for (int i = 0; i < 10; i++) { float v = (float(i) + .5) / 10.; if (v > u) break; float a = up + v * curl * (1. - .9 * step(.72, v) * (1. + sit * .6)) + sin(w - v * 3.4 + ph * run) * (.07 + .22 * run) * v; A = a; at += step1 * vec2(sin(a), -cos(a)); }
        float r = u * 10.; at += step1 * fract(r) * .0; p.yz = at + rot(-A) * d; n.yz = rot(-A) * n.yz; p.x += sin(w * .7 - u * 2.6) * .022 * u * (1. + act.w); }
      p.y += run * max(0., sin(ph + .9)) * .045; bend(p, n, vec2(.09, .0), run * cos(ph + .9) * -.16);
    }`;
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GL).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 sqP = position; squirrel(sqP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = sqP;'); };
  m.customProgramCacheKey = () => 'squirrel'; return m;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1.12, 1.12, 1.12), E = new THREE.Euler(0, 0, 0, 'YXZ');
const rnd = (a, b) => a + Math.random() * (b - a), ang = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Squirrels {
  constructor(world, group, max) {
    this.w = world; const g = squirrelGeometry(); this.pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.act = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('pose', this.pose); g.setAttribute('act', this.act);
    this.mesh = new THREE.InstancedMesh(g, squirrelMaterial(world), max); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; group.add(this.mesh); this.L = Array.from({ length: max }, (_, i) => ({ i, on: false, wait: rnd(0, 6) }));
  }
  tree(k) { const T = this.w.trees; return { x: T[5 * k], y: T[5 * k + 1], z: T[5 * k + 2], k, r: this.w.tree.trunkR(k, 0) + .02, top: Math.min(5, this.w.tree.forkY(k) * .92) }; }
  busy(x, z, r, p) { return Math.hypot(x - p.x, z - p.z) < r + 1.6 || (this.w.peds || []).some(q => Math.hypot(q.x - x, q.z - z) < r - 1.6); }
  wake(s, p, idx) {
    const W = this.w, k = idx[Math.random() * idx.length | 0], T = this.tree(k), a = rnd(0, 6.28), d = Math.hypot(T.x - p.x, T.z - p.z); if (!(d > 9 && d < 45)) return;
    if (Math.random() < .6) { Object.assign(s, { on: true, T, st: 'down', up: T.top, spin: a, yaw: a, run: 0, sit: 0, ph: Math.random(), v: 0, cl: 1, act: 0, head: 0, flick: 0, tl: Math.random(), t: 0, face: -1, k: 0 }); s.x = T.x + Math.sin(a) * T.r; s.z = T.z + Math.cos(a) * T.r; return; }
    const x = T.x + Math.sin(a) * rnd(2, 5), z = T.z + Math.cos(a) * rnd(2, 5); if (!W.grassAt(x, z) || W.blocked(x, z) || this.busy(x, z, 5, p) || d < 16) return; Object.assign(s, { on: true, T, st: 'sit', x, z, yaw: a, run: 0, sit: 1, ph: 0, v: 0, cl: 0, act: 1, head: 0, flick: 0, tl: Math.random(), t: rnd(1, 4), up: 0, k: 0 });
  }
  goal(s) { const T = s.T, W = this.w; for (let i = 0; i < 12; i++) { const a = rnd(0, 6.28), r = rnd(1.2, 8), x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r; if (Math.hypot(x - s.x, z - s.z) > 1 && W.grassAt(x, z) && !W.blocked(x, z) && !W.blocked((x + s.x) / 2, (z + s.z) / 2)) { s.gx = x; s.gz = z; return true; } } return false; }
  cling(s) { const T = s.T, r = this.w.tree.trunkR(T.k, s.up) + .012; s.x = T.x + Math.sin(s.spin) * r; s.z = T.z + Math.cos(s.spin) * r; }
  next(s) { const r = Math.random(); if (r < .42 && this.goal(s)) { s.st = 'go'; s.hops = 2 + Math.random() * 4 | 0; } else if (r < .70) { s.st = 'sit'; s.t = rnd(2.2, 7); s.eat = Math.random() < .65; } else if (r < .90) { s.st = 'dig'; s.t = rnd(1, 2.6); } else { s.st = 'home'; } }
  update(t, dt, p, act, idx) {
    const W = this.w, want = Math.round(this.L.length * act); let n = 0;
    for (const s of this.L) {
      if (!s.on) { if (s.i < want && (s.wait -= dt) < 0) { s.wait = rnd(.6, 4); this.wake(s, p, idx()); } if (!s.on) continue; } const T = s.T; if (Math.hypot(s.x - p.x, s.z - p.z) > 62) { s.on = false; continue; }
      const scared = s.st !== 'up' && s.st !== 'down' && s.st !== 'peek' && (s.i >= want || this.busy(s.x, s.z, 5.2, p)); if (scared && s.st !== 'home') { s.st = 'home'; s.flee = true; }
      let run = 0, sit = 0, hands = 0, climb = 0, turn = 0, tail = 0, v = 0; s.t -= dt;
      const steer = (gx, gz, top, stop) => { const dx = gx - s.x, dz = gz - s.z, d = Math.hypot(dx, dz), a = ang(Math.atan2(dx, dz) - s.yaw); s.yaw += Math.max(-7 * dt, Math.min(7 * dt, a)); v = Math.abs(a) > 1.4 ? .4 : Math.min(top, (d - stop) * 5 + .25); return d; };
      if (s.st === 'go') {                                       // a few bounds, a stop to look round, a few more
        if (s.rest > 0) { s.rest -= dt; turn = Math.sin(t * 1.7 + s.i) * .7; sit = s.rest > .35 && s.look ? .55 : 0; } else { const d = steer(s.gx, s.gz, 2.5, 0); if (d < .16) this.next(s); }
      } else if (s.st === 'home') { const d = steer(T.x, T.z, s.flee ? 5.2 : 2.6, T.r); if (d < T.r + .16) { s.st = 'up'; s.spin = Math.atan2(s.x - T.x, s.z - T.z); s.up = .02; s.goalUp = s.flee ? T.top + .4 : rnd(1.6, T.top + .4); s.flee = false; } }
      else if (s.st === 'sit') { sit = 1; hands = s.eat ? 1 : .25; turn = s.eat ? 0 : Math.sin(t * .9 + s.i * 2) * .9; if (s.t < 0) this.next(s); }
      else if (s.st === 'dig') { hands = 0; turn = Math.sin(t * 13 + s.i) * .14; sit = -.10; run = .12; s.ph += dt * 3.2; if (s.t < 0) this.next(s); }
      else if (s.st === 'peek') { climb = 1; turn = Math.sin(t * 1.1 + s.i) * .9; if (s.t < 0) { if (this.busy(T.x, T.z, 6.5, p) || s.i >= want) { s.st = 'up'; s.goalUp = T.top + .4; } else s.st = 'down'; } }
      else {                                                    // on the trunk: short dashes, circling as they go
        climb = 1; const up = s.st === 'up' ? 1 : -1; s.face = up; if ((s.dash = (s.dash || 0) - dt) < -rnd(.15, .7)) s.dash = rnd(.25, .8); if (s.dash > 0) { v = up > 0 ? 2.3 : 1.35; s.up += up * v * dt; s.spin += Math.sin(t * .6 + s.i * 3) * dt * .9; } this.cling(s);
        if (up > 0 && s.up > s.goalUp) { if (s.up > T.top) { s.on = false; s.wait = rnd(3, 14); continue; } s.st = 'peek'; s.t = rnd(1.5, 5); } if (up < 0 && s.up < .12) { s.st = 'go'; s.yaw = s.spin; s.up = 0; if (!this.goal(s)) s.st = 'sit', s.t = 2; s.hops = 2; } }
      if (s.st === 'go' || s.st === 'home') { s.v += (Math.max(0, s.rest > 0 ? 0 : v) - s.v) * Math.min(1, dt * 12); const nx = s.x + Math.sin(s.yaw) * s.v * dt, nz = s.z + Math.cos(s.yaw) * s.v * dt; if (s.st === 'home' || (W.grassAt(nx, nz) && !W.blocked(nx, nz))) { s.x = nx; s.z = nz; } else this.next(s); run = Math.min(1, s.v / 1.2); const p0 = s.ph; s.ph += s.v / (.24 + .10 * s.v) * dt; if (s.st === 'go' && (p0 | 0) !== (s.ph | 0) && --s.hops <= 0 && !s.flee) { s.rest = rnd(.25, 1.5); s.look = Math.random() < .5; s.hops = 2 + Math.random() * 5 | 0; } }
      else if (climb) { run = s.dash > 0 && s.st !== 'peek' ? .75 : 0; if (run) s.ph += v / .3 * dt; } else s.v = 0;
      if (Math.random() < dt * (sit > .5 || s.st === 'peek' ? .5 : .15)) s.fl = 1; s.fl = Math.max(0, (s.fl || 0) - dt * 1.6); const e = r => Math.min(1, dt * r); s.run += (run - s.run) * e(12); s.sit += (sit - s.sit) * e(7); s.act += (hands - s.act) * e(6); s.head += (turn - s.head) * e(9); s.cl += (climb - s.cl) * e(9); s.fc = (s.fc ?? 1) + ((s.st === 'down' ? -1 : 1) - (s.fc ?? 1)) * e(7); s.tl += dt * (.35 + s.fl * 1.4);
      const nib = s.act > .5 ? Math.sin(t * 17 + s.i) * .05 : 0, g = W.height(s.x, s.z) + (s.cl > .5 ? 0 : .012); E.set(0, s.yaw, 0, 'YXZ'); Q.setFromEuler(E); P.set(s.x, g, s.z);
      if (s.cl > .01) { const o = .5 + .5 * s.fc; E.set(-Math.PI / 2 * (s.fc >= 0 ? 1 : 1), s.spin + Math.PI, 0, 'YXZ'); Q2.setFromEuler(E); if (o < .999) { E.set(0, 0, 0); Q2.multiply(new THREE.Quaternion().setFromAxisAngle(UP, (1 - o) * Math.PI)); } Q.slerp(Q2, s.cl); P.y = g + (T.y + s.up - g) * Math.min(1, s.cl * 1.2); }
      M.compose(P, Q, S); this.mesh.setMatrixAt(n, M); this.pose.setXYZW(n, s.ph % 1, s.run, Math.max(-.2, s.sit), s.tl % 100); this.act.setXYZW(n, s.act + nib, s.head, s.cl, s.fl); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.pose.needsUpdate = true; this.act.needsUpdate = true; this.n = n;
  }
}
const UP = new THREE.Vector3(0, 1, 0);
