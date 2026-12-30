// Photo orbs: glass balls that hang where a 360 photo was taken. Walk into one and the picture changes to the photo, looking the
// same way; walk out and you stand on the 3D campus again. Points and headings: data/walk/panos.json (tools/build_panos.py).
// The photo is drawn by the page's own renderer, straight to the screen, so its colours are those of the file.
import { gain } from './tone.js';
import * as THREE from 'three';
import { deviceMatrix } from '../pano.js';
import { small } from './warm.js';

const RAD = .8, HIGH = 1.5, EYE = 1.2, IN = .8, NEAR = 3, BIG = 6, LOAD = 60, DROP = 90, SEEN = 260, D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// A compass bearing az sits at u = fract((az - heading) / 360 + .5), as in js/pano.js. three: x east, y up, -z north.
// The step from u = 1 to u = 0 is taken out of the derivatives, otherwise a line shows there.
const PHOTO = `uniform sampler2D tex; uniform float h0;
  vec3 photo(vec3 d){ vec2 p = vec2((atan(d.x, -d.z) - h0) / 6.28318531 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5), a = dFdx(p), b = dFdy(p); a.x -= floor(a.x + .5); b.x -= floor(b.x + .5); return textureGrad(tex, p, a, b).rgb; }`;

// what the ball shows: the photo in the direction you look, bent more towards the rim, like a view through a glass ball
const ball = () => new THREE.ShaderMaterial({
  transparent: true, side: THREE.DoubleSide, uniforms: { tex: { value: null }, h0: { value: 0 }, gain, has: { value: 0 }, a: { value: 1 }, bend: { value: 1 }, night: { value: 0 } },
  vertexShader: 'varying vec3 w, n; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `${PHOTO} uniform float has, a, bend, night, gain; varying vec3 w, n;
    void main(){ vec3 V = normalize(w - cameraPosition), N = normalize(n), s = N - dot(N, V) * V; float r = length(s), f = r * 1.25 * bend; vec3 d = normalize(V * cos(f) + s / max(r, 1e-4) * sin(f));
      vec3 c = mix(mix(vec3(.55, .56, .52), vec3(.60, .76, .90), smoothstep(-.12, .12, d.y)), photo(d), has); c = pow(c, vec3(2.2)) * mix(1.45, 1.1, night);
      float rim = pow(r, 10.) * bend; gl_FragColor = vec4(mix(c, vec3(1.25, 1.32, 1.4), rim * .8) / gain, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });

export class Orbs {
  // api: W R scene cam st root t zh toast sound low touch calm(), hud(on), stop(), place(P, y) after somebody was moved
  constructor(list, api) {
    Object.assign(this, api); this.on = null; this.k = 0; this.dir = 0; this.fov = 60; this.base = 'data/panos/'; this.full = []; this.cur = undefined; this.beat = 0; this.sig = ''; this.gyro = null; this.side = false;
    this.geo = new THREE.SphereGeometry(1, 48, 32); this.group = new THREE.Group(); this.scene.add(this.group); this.indoor = new THREE.Group(); this.halo = new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .3 });
    this.all = list.map((p, i) => ({ ...p, i, X: p.x, Z: -p.y, at: new THREE.Vector3(p.x, 0, -p.y), h: p.heading * D2R, armed: true, ghost: 1 }));
    for (const o of this.all) { if (!o.indoor) { o.at.y = this.W.stand(o.X, o.Z); if (!o.of) this.hang(o, this.group); } o.kin = this.all.filter(q => q !== o && (q.of === o.id || o.of === q.id)); }
    this.stage = new THREE.Scene(); this.dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tex: { value: null }, h0: { value: 0 }, op: { value: 1 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }', fragmentShader: `${PHOTO} uniform float op; varying vec3 d; void main(){ gl_FragColor = vec4(photo(normalize(d)), op); }` })); this.dome.frustumCulled = false; this.stage.add(this.dome);
    // one ball that stands nowhere: in the light of every room it takes other programs, and they are built with those of the room
    this.sample = new THREE.Group(); const one = { h: 0 }; this.hang(one, this.sample); one.m.visible = one.g.visible = true;
    this.hands();
  }
  hang(o, group) { o.m = new THREE.Mesh(this.geo, ball()); o.m.material.uniforms.h0.value = o.h; o.m.scale.setScalar(RAD); o.m.castShadow = true; o.m.renderOrder = 3; o.g = new THREE.Sprite(this.halo); o.g.scale.setScalar(RAD * 4.2); o.m.visible = o.g.visible = false; group.add(o.g, o.m); }
  get(id) { return this.all.find(o => o.id === id); }
  // the points of the space you are in: the campus, or one building
  here(now) { return this.all.filter(o => now ? o.indoor?.building === now.id : !o.indoor); }
  count(id) { return this.all.filter(o => o.indoor?.building === id).length; }
  room(now) {
    if (now === this.cur) return; this.cur = now; this.list = this.here(now); this.indoor.removeFromParent(); if (!now) return;
    // a room is turned against the campus; bearings in the photo are true ones
    const e = now.m?.elements, turn = e ? Math.atan2(e[0], -e[2]) - Math.PI / 2 : 0;
    for (const o of this.list) { o.h = o.heading * D2R - turn; o.X = o.indoor.x; o.Z = o.indoor.z; o.at.set(o.X, now.floor(o.X, o.Z, (o.indoor.floor - 1) * (now.lit?.up || 0)), o.Z); if (!o.of && !o.m) this.hang(o, this.indoor); if (o.m) o.m.material.uniforms.h0.value = o.h; }
    now.marks = (now.marks || []).filter(q => !q.orb).concat(this.list.filter(o => !o.of).map(o => ({ x: o.X, z: o.Z, lv: o.indoor.floor - 1, icon: '', color: '#0E6E78', orb: true }))); now.scene.add(this.indoor);
  }
  gap(o, P) { return Math.abs(P.y - o.at.y) > 1.6 ? 1e9 : Math.hypot(P.x - o.X, P.z - o.Z); }
  near(P) { let b = null, D = NEAR; for (const o of this.list || []) { if (!o.m) continue; const d = this.gap(o, P); if (d < D) { D = d; b = o; } } return b && { o: b, d: D }; }
  name(o) { return this.zh() ? o.name_zh : o.caption; }

  // ── pictures ──
  async fetch(o, small, signal) {       // small: the ball; signal: the 8000 x 4000 picture, which can be called off
    const r = await fetch(this.base + (signal ? `hd/${o.file.replace(/jpg$/, 'webp')}` : (small ? 'ball/' : '') + o.file), { signal }); if (!r.ok) throw new Error(`${o.file}: ${r.status}`);
    const q = { imageOrientation: 'flipY', colorSpaceConversion: 'none' }, max = Math.min(this.R.capabilities.maxTextureSize, this.low ? 2048 : 4096); if (!small && !signal && max < 4096) Object.assign(q, { resizeWidth: max, resizeHeight: max / 2, resizeQuality: 'high' });
    const b = await createImageBitmap(await r.blob(), q); if (signal?.aborted) { b.close(); throw new Error('left'); } const t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; if (signal) return this.strips(t, b, signal); t.onUpdate = () => { t.onUpdate = null; b.close(); }; this.R.initTexture(t); return t;
  }
  // the big picture goes to the graphics card a strip per frame: in one go the view would stand still for a fifth of a second
  async strips(from, b, signal) {
    const w = b.width, h = b.height, n = 16, H = h / n, t = new THREE.DataTexture(null, w, h); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    try {
      this.R.initTexture(t); for (let i = 0; i < n; i++) { await new Promise(requestAnimationFrame); if (signal.aborted) throw new Error('left'); t.generateMipmaps = i === n - 1; this.R.copyTextureToTexture(from, t, new THREE.Box2(new THREE.Vector2(0, i * H), new THREE.Vector2(w, (i + 1) * H)), new THREE.Vector2(0, i * H)); }
    } catch (e) { t.dispose(); throw e; } finally { b.close(); }
    return t;
  }
  little(o) {
    return o.wait ||= o.small ? Promise.resolve(o.small) : this.fetch(o, true).then(t => { o.small = t; if (o.m) o.m.material.uniforms.tex.value = t; return t; }).finally(() => { o.wait = null; });
  }
  // the full photo; two at most stay on the graphics card
  large(o) {
    if (o.big) { this.full = [...this.full.filter(q => q !== o), o]; return Promise.resolve(o.big); }
    return o.wants ||= this.fetch(o, false).then(t => { o.big = t; this.full.push(o); while (this.full.length > 2) { const q = this.full.find(q => q !== this.on && q !== o); if (!q) break; this.full.splice(this.full.indexOf(q), 1); q.big.dispose(); q.big = null; } return t; }).finally(() => { o.wants = null; });
  }
  // on a computer the 8000 x 4000 picture takes its place while you look; only the photo you are in has one (170 MB on the graphics card)
  sharp(o) {
    this.blunt(); if (this.low || this.touch || this.R.capabilities.maxTextureSize < 8000 || navigator.deviceMemory < 8 || navigator.connection?.saveData) return;
    const c = this.calling = new AbortController();
    this.fetch(o, false, c.signal).then(t => { if (this.calling !== c) { t.dispose(); return; } this.hd = t; this.show(o, t); }).catch(() => { /* the 4096 photo stays */ });
  }
  // back to the 4096 photo; the big one goes
  blunt() { this.calling?.abort(); this.calling = null; const t = this.hd; if (!t) return; this.hd = null; const U = this.dome.material.uniforms; if (U.tex.value === t && this.on) this.show(this.on, this.on.big || this.on.small); t.dispose(); }
  free(o) { if (!o.small || o === this.on) return; if (o.m) { o.m.material.uniforms.tex.value = null; o.m.material.uniforms.has.value = 0; } o.small.dispose(); o.small = null; }
  stock(P) {                            // small pictures by distance, the full one of the nearest ball
    let near = null, D = BIG; for (const o of this.all) {
      const mine = o.m && this.list.includes(o), d = mine ? this.gap(o, P) : 1e9; if (d > DROP) this.free(o); else if (d < LOAD && !o.small && !o.wait && !(this.now < o.again)) this.little(o).catch(() => { o.again = this.now + 8; });
      if (d < D) { D = d; near = o; } } if (near) this.prepared ||= small(this.stage, this.cam).catch(() => {});      // its program, before you step in
    if (near && !near.big && !near.wants && !(this.now < near.later)) this.large(near).catch(() => { near.later = this.now + 8; });
  }

  // ── every frame on the campus or in a room ──
  update(time, dt, P, now, ready) {
    this.now = time; this.room(now); this.beat -= dt; if (this.beat < 0) { this.beat = .4; this.stock(P); } const night = this.W.u.night.value, eye = this.cam.position, calm = this.calm(); this.halo.opacity = .10 + .5 * night;
    for (const o of this.list) {
      if (!o.m) continue; const d = this.gap(o, P), far = Math.hypot(eye.x - o.X, eye.z - o.Z), e = this.on === o ? smooth(0, .9, this.k) : 0, U = o.m.material.uniforms; if (d > NEAR && !this.on) o.armed = true;
      o.m.visible = o.g.visible = far < SEEN && !(this.on === o && (this.dir < 0 || this.side)); if (!o.m.visible) continue;
      const y = o.at.y + HIGH + (calm ? 0 : Math.sin(time * 1.1 + o.i * 1.7) * .07); o.m.position.set(o.X, y, o.Z); o.g.position.copy(o.m.position); if (o.small && !U.tex.value) U.tex.value = o.small; if (U.tex.value) U.has.value = Math.min(1, U.has.value + dt * 2);
      // a ball you have just left, or one in front of the lens, turns to thin glass
      const want = this.on === o ? 1 : !o.armed || far < 1.4 ? .06 : 1; o.ghost += (want - o.ghost) * Math.min(1, dt * 6); U.a.value = o.ghost; U.night.value = night; U.bend.value = 1; o.m.castShadow = o.ghost > .6; o.g.visible = o.ghost > .6;
      if (e && !calm) { o.m.position.lerp(eye, e); o.m.scale.setScalar(RAD + 1.3 * e); U.bend.value = 1 - e; o.g.visible = false; } else o.m.scale.setScalar(RAD);
    }
    if (ready && !this.on && !this.asked) for (const o of this.list) if (o.m && o.armed && this.gap(o, P) < IN) { this.enter(o); break; }
  }

  // ── in and out ──
  async enter(o, more = {}) {
    if (this.on && !more.jump) return; if (this.asked) return; this.asked = o; const from = { x: this.st.p.x, z: this.st.p.z }; let t;
    try { t = o.big || o.small || await this.little(o); } catch { this.asked = null; o.armed = false; this.toast(this.t(this.zh() ? '照片没有下载下来，请检查网络' : 'The photo did not load. Check the connection')); return; }
    this.asked = null; if (!more.now && !more.jump && Math.hypot(this.st.p.x - from.x, this.st.p.z - from.z) > 4) return;      // walked on while it was loading
    const first = !this.on; this.blunt(); if (this.on) this.on.armed = false; this.on = o; this.show(o, t); this.msg(''); if (!o.big) this.msg(this.zh() ? '正在载入清晰的照片…' : 'Loading the full photo…');
    this.large(o).then(b => { if (this.on === o && this.dir >= 0) { this.show(o, b); this.msg(''); this.sharp(o); } }).catch(() => { if (this.on === o) this.msg(this.zh() ? '清晰的照片没有下载下来，先看小图' : 'The full photo did not load. This is the small one'); });
    if (first) { this.stop(); this.hash = location.hash; this.fov = this.cam.fov; this.k = more.now ? 1 : 0; this.dir = 1; this.hud(true); this.sound.play.catch?.(); if (document.pointerLockElement) document.exitPointerLock(); this.root.hidden = false; this.pts.clear(); this.root.focus({ preventScroll: true }); }
    history.replaceState(null, '', `#pano=${o.id}`); this.sig = '';
    const d = new Date(`${o.taken}T12:00:00`), q = s => this.root.querySelector(s); q('b').textContent = this.name(o); q('span').textContent = this.zh() ? `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日拍摄` : `Photo taken ${d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`;
    q('.ways').innerHTML = ''; this.links = o.kin.map(n => { const b = document.createElement('button'); b.innerHTML = '<i></i><em></em>'; b.lastChild.textContent = this.name(n); b.onclick = () => this.enter(n, { jump: true }); q('.ways').append(b); return { b, az: Math.atan2(n.X - o.X, -(n.Z - o.Z)), n }; });
  }
  show(o, t) { const U = this.dome.material.uniforms; U.tex.value = t; U.h0.value = o.h; this.sig = ''; }
  // out in the direction you look; if something stands there, to the side of it
  exit() {
    const o = this.on; if (!o || this.dir < 0) return; this.calling?.abort(); this.still(); this.compare(false); const y = o.at.y, W = this.W, st = this.st; let to = [o.X, o.Z]; o.armed = false; o.ghost = .06; for (const q of o.kin) q.armed = false;
    find: for (const r of [1.5, 1.2, 2, 2.6]) for (const a of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI]) { const A = st.yaw + a, x = o.X - Math.sin(A) * r, z = o.Z - Math.cos(A) * r; if ([.35, .7, 1].every(k => { const X = o.X + (x - o.X) * k, Z = o.Z + (z - o.Z) * k; return !W.blocked(X, Z, y) && Math.abs(W.floor(X, Z, y) - y) < .7; })) { to = [x, z]; break find; } }
    st.p.set(to[0], W.floor(to[0], to[1], y), to[1]); this.place(st.p); this.dir = -1; this.k = Math.min(1, this.k); this.root.hidden = true; this.hud(false); this.sound.play.door?.(); history.replaceState(null, '', this.hash && !/pano=/.test(this.hash) ? this.hash : location.pathname + location.search);
  }
  // Returns true while only the photo is on the screen: the campus rests.
  frame(dt) {
    if (!this.on) return false; const T = this.calm() ? .25 : .6; this.k = clamp(this.k + this.dir * dt / T, 0, 1); if (this.dir < 0 && this.k === 0) { this.blunt(); this.on = null; this.dir = 0; return false; }
    if (this.k < 1 || this.side || this.dir < 0) return false; this.aim(); const s = [innerWidth, innerHeight, this.R.domElement.width, this.fov, ...this.cam.quaternion.toArray()].join(); if (s === this.sig) return true; this.sig = s; this.dome.material.uniforms.op.value = 1; this.R.render(this.stage, this.cam); this.point(); return true;
  }
  aim() { const c = this.cam, st = this.st; if (this.gyro?.q) { c.quaternion.copy(this.gyro.q); st.yaw = c.rotation.y; st.pitch = clamp(c.rotation.x, -1.45, 1.35); } else c.rotation.set(st.pitch, st.yaw, 0); if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
  // before the campus is drawn: the lens goes from one picture to the other, or to where the photo was taken to compare the two
  lens() {
    if (!this.on) return; const c = this.cam; if (this.side) { c.position.set(this.on.X, this.on.at.y + EYE, this.on.Z); this.aim(); return; }
    const f = c.fov + (this.fov - c.fov) * smooth(0, 1, this.k); this.was = c.fov; c.fov = f; c.updateProjectionMatrix();
  }
  // after it: the photo over it
  over() {
    if (!this.on) return; const R = this.R, a = R.autoClear; this.dome.material.uniforms.op.value = this.side ? .5 : this.calm() || this.dir < 0 ? smooth(0, 1, this.k) : smooth(.3, 1, this.k); R.autoClear = false; R.render(this.stage, this.cam); R.autoClear = a; this.sig = ''; if (this.side) this.point();
  }
  compare(on) { if (!!on === this.side || !this.on || (on && this.k < 1)) return; this.side = !!on; this.sig = ''; this.root.querySelector('.both').setAttribute('aria-pressed', !!on); }
  msg(s) { const m = this.root.querySelector('p'); m.textContent = s; m.hidden = !s; }
  // arrows to the photos next to this one: over the place itself, or at the edge of the screen on its side
  point() { const w = innerWidth, h = Math.tan(this.cam.fov * D2R / 2) * this.cam.aspect; for (const l of this.links) { const a = wrap(l.az + this.cam.rotation.y), x = Math.abs(a) < 1.4 ? Math.tan(a) / h : Math.sign(a) * 9, up = l.n.at.y - this.on.at.y; l.b.style.left = `${clamp((x + 1) / 2 * w, 110, w - 110)}px`; l.b.firstChild.textContent = up > 1 ? '↑' : up < -1 ? '↓' : x < -.9 ? '←' : x > .9 ? '→' : '↑'; } }

  // ── looking around ──
  hands() {
    const el = this.root, pts = this.pts = new Map(), $ = s => el.querySelector(s); let apart = 0; const pad = $('.pad');
    pad.addEventListener('pointerdown', e => { try { pad.setPointerCapture(e.pointerId); } catch { /* gone already */ } pts.set(e.pointerId, [e.clientX, e.clientY]); apart = 0; });
    pad.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart && d) this.zoom(apart / d); apart = d; return; }
      // the photo sticks to the finger
      const k = this.fov * D2R / innerHeight, dx = (e.clientX - p[0]) * k, dy = (e.clientY - p[1]) * k; if (this.gyro) this.gyro.off += dx; else { this.st.yaw += dx; this.st.pitch = clamp(this.st.pitch + dy, -1.45, 1.35); }
    });
    const up = e => { pts.delete(e.pointerId); apart = 0; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
    $('.back').onclick = () => this.exit(); const b = $('.both'); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); this.compare(true); }; b.onpointerup = b.onpointercancel = () => this.compare(false); b.oncontextmenu = e => e.preventDefault();
    const g = $('.gyro'); g.hidden = !this.touch || !('DeviceOrientationEvent' in window); g.onclick = () => this.gyro ? this.still() : this.follow().catch(e => this.toast(e.message)); this.turned = this.turned.bind(this);
    addEventListener('keyup', e => { if (e.code === 'KeyC') this.compare(false); }); addEventListener('blur', () => this.compare(false)); document.addEventListener('visibilitychange', () => { this.sig = ''; });
  }
  zoom(f) { this.fov = clamp(this.fov * f, 30, 100); }
  key(e) {
    const step = 6 * D2R; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) { e.preventDefault(); const a = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code]; this.st.yaw += a[0] * step; this.st.pitch = clamp(this.st.pitch + a[1] * step, -1.45, 1.35); return; }
    if (e.repeat || this.dir < 0) return; if (e.code === 'KeyC') this.compare(true); else if (['Escape', 'KeyE', 'KeyW', 'KeyS'].includes(e.code)) { e.preventDefault(); if (this.k === 1) this.exit(); }
  }
  // the phone as a window; iPhones ask first, so this starts from a tap
  async follow() {
    if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission().catch(() => 'denied') !== 'granted') throw new Error(this.zh() ? '没有得到动作传感器的许可' : 'Motion access was not allowed');
    this.gyro = { off: null, q: null }; addEventListener('deviceorientation', this.turned, true); this.root.querySelector('.gyro').setAttribute('aria-pressed', true);
    setTimeout(() => { if (this.gyro && !this.gyro.q) { this.still(); this.toast(this.zh() ? '这台设备没有动作传感器，拖动来看' : 'No motion sensor here: drag to look around'); } }, 1500);
  }
  still() { if (!this.gyro) return; this.gyro = null; removeEventListener('deviceorientation', this.turned, true); this.root.querySelector('.gyro').setAttribute('aria-pressed', false); }
  turned(e) {
    const g = this.gyro; if (!g || e.alpha === null) return; const M = deviceMatrix(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0);
    // rows east, north, up to three's x, y up, z south
    const m = new THREE.Matrix4().set(...M[0], 0, ...M[2], 0, ...M[1].map(v => -v), 0, 0, 0, 0, 1), q = new THREE.Quaternion().setFromRotationMatrix(m); if (g.off === null) g.off = this.st.yaw - new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    g.q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.off).multiply(q);
  }
}
function glow() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 22, 64, 64, 64); q.addColorStop(0, 'rgba(200,225,255,.75)'); q.addColorStop(.35, 'rgba(170,205,255,.28)'); q.addColorStop(1, 'rgba(150,190,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
