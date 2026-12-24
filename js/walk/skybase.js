// Sun and sky, clouds, rain and splashes, wind, fog and wet ground. Every weather is one row of plain numbers (STATES); the live
// state is a blend of two rows. Severe weather lives in the separate safety app (safety/), which keeps its own weather file.
import * as THREE from 'three';

const R = Math.PI / 180;
export const centralOffset = d => {             // hours from UTC in Beaumont on that date
  const s = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'shortOffset' }).formatToParts(d).find(p => p.type === 'timeZoneName')?.value || 'GMT-6';
  return +s.replace('GMT', '') || -6;
};
export function sunDir(date, hour, lat, lng) {
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g);
  const H = ((hour * 60 + eq + 4 * lng - 60 * centralOffset(date)) / 4 - 180) * R, p = lat * R;
  return new THREE.Vector3(-Math.cos(dec) * Math.sin(H), Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H),
    -(Math.cos(p) * Math.sin(dec) - Math.sin(p) * Math.cos(dec) * Math.cos(H)));
}

// cover 0–1 · dark: how heavy the cloud underside looks · base: cloud base above ground (m) · fog: FogExp2 density (1/m)
// rain 0–1 · wind m/s, gust 0–1 · from: compass bearing the wind blows from · expo: exposure, so dark weather reads dark
export const STATES = {
  clear:    { cover: .12, dark: 0,   base: 1600, fog: .0007, rain: 0,   wind: 2.5, gust: .25, from: 160, expo: 1 },
  partly:   { cover: .46, dark: .05, base: 1300, fog: .0008, rain: 0,   wind: 4,   gust: .4,  from: 160, expo: 1 },
  overcast: { cover: .97, dark: .3,  base: 900,  fog: .0012, rain: 0,   wind: 4.5, gust: .45, from: 150, expo: .95 },
  rain:     { cover: 1,   dark: .55, base: 650,  fog: .0021, rain: .55, wind: 5.5, gust: .55, from: 150, expo: .9 },
  fog:      { cover: .9,  dark: .15, base: 250,  fog: .0105, rain: 0,   wind: .8,  gust: .1,  from: 140, expo: 1.02 },
};
export const LABELS = { clear: 'Clear', partly: 'Partly cloudy', overcast: 'Overcast', rain: 'Rain', fog: 'Fog' };
const ALIAS = { cloudy: 'overcast', thunderstorm: 'rain', storm: 'rain', tornado: 'rain', severe: 'rain' };
export const weatherName = w => STATES[w] ? w : ALIAS[w] || null;

// Blend two rows. Fog blends in log space so visibility changes evenly to the eye; rain starts only once
// the clouds have closed (second half of the change) and stop before they open (first half).
const WET = ['rain'];
function blend(o, a, b, t) {
  for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t;
  for (const k of WET) { const late = b[k] > a[k] ? clamp(t * 2 - 1) : clamp(t * 2); o[k] = a[k] + (b[k] - a[k]) * late; }
  o.fog = Math.exp(Math.log(a.fog) + (Math.log(b.fog) - Math.log(a.fog)) * t);
  let d = ((b.from - a.from + 540) % 360) - 180; o.from = a.from + d * t;
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a.clone().lerp(b, t), C = h => new THREE.Color(h), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// ── GLSL shared by the particle shaders ──
const HASH = `
uvec4 mur(uvec4 v){ v ^= v >> 16u; v *= 0x7feb352du; v ^= v >> 15u; v *= 0x846ca68bu; v ^= v >> 16u; return v; }
vec4 rnd(uint id, uint s){ return vec4(mur(uvec4(id, id + 0x9e3779b9u, id * 3u + 0x632be5abu, id * 7u + 0x85ebca6bu) + s * 0x27d4eb2fu)) * (1. / 4294967296.); }`;

// Falling things live in boxes that repeat around the camera, so they stay put in the world while you walk through them.
// kind 0 = rain streaks, the only kind used here
const PRECIP_VERT = `${HASH}
uniform vec3 uFall, uVel, uCamV, uTint; uniform float uPix, uAlpha, uHalf, uTime; uniform sampler2D uRoof;
varying vec2 vQ; varying float vA; varying vec3 vC;
void main(){
  uint id = uint(gl_InstanceID); vec4 h = rnd(id, KIND * 3u + 1u), g = rnd(id, KIND * 3u + 2u);
  bool near = h.w < NEAR;
  vec3 box = near ? BOX0 : BOX1, sp = vec3(1., .82 + .36 * g.z, 1.);
  vec3 p0 = h.xyz * box + uFall * sp;
#if KINDI == 2
  p0 += vec3(sin(uTime * (2. + 3. * g.x) + g.y * 40.), cos(uTime * (1.3 + 2. * g.y) + g.x * 30.) * .6, cos(uTime * (2.4 + 2. * g.z) + g.w * 20.)) * .8;
#endif
  vec3 c = cameraPosition + vec3(0., box.y * .3, 0.);
  vec3 wp = c + mod(p0 - c + box * .5, box) - box * .5, to = wp - cameraPosition; float d = length(to);
  vec3 v = uVel * sp - uCamV;
  // roofs: a 2 m map of the highest roof over each spot
  float roof = texture(uRoof, (wp.xz + uHalf) / (2. * uHalf)).r;
  float a = uAlpha * step(roof, wp.y) * smoothstep(.9, 3., d) * smoothstep(box.x * .5, box.x * .36, max(abs(to.x), abs(to.z)));
  vec3 along, side, p;
#if KINDI == 0
  along = v * .028 * (.75 + .5 * g.x);
  float real = (near ? .0016 : .0045) * (.7 + .6 * g.y), wide = max(real, uPix * d * 1.6);
  a *= max(real / wide, .07) * (near ? 1. : .75);
  side = normalize(cross(along, to)); p = wp + along * (position.y - .5) + side * wide * .5 * position.x;
#elif KINDI == 1
  float real = .006 + .008 * g.y, wide = max(real, uPix * d * 1.8); a *= min(1., real / wide * 1.4);
  along = v * .0022; side = normalize(cross(to, vec3(0., 1., 0.)) + 1e-4); vec3 up = normalize(cross(side, to));
  p = wp + side * wide * .5 * position.x + up * (wide * .5 + length(along)) * (position.y * 2. - 1.);
#else
  float real = .03 + .06 * g.y * g.y, wide = max(real, uPix * d * 1.5); a *= min(1., real / wide);
  float sp2 = uTime * (4. + 8. * g.x) + g.z * 6.3; vec3 ax = normalize(vec3(cos(sp2), sin(sp2 * .7), sin(sp2))), ay = normalize(cross(ax, vec3(.3, .9, .1)));
  p = wp + ax * wide * .5 * position.x + ay * wide * .35 * (position.y * 2. - 1.);
#endif
  vQ = position.xy; vA = a; vC = uTint * (.8 + .4 * g.w);
  gl_Position = a > .002 ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(0., 0., 2., 1.);
}`;
const PRECIP_FRAG = `varying vec2 vQ; varying float vA; varying vec3 vC;
void main(){
  float a = vA;
#if KINDI == 0
  a *= (1. - vQ.x * vQ.x) * smoothstep(0., .18, vQ.y) * smoothstep(1., .7, vQ.y);
#elif KINDI == 1
  vec2 q = vec2(vQ.x, vQ.y * 2. - 1.); a *= smoothstep(1., .55, length(q));
#else
  a *= step(abs(vQ.x), .95) * step(abs(vQ.y - .5), .45);
#endif
  if (a < .003) discard;
  gl_FragColor = vec4(vC, a);
  #include <colorspace_fragment>
}`;

// Splashes: one instance per cell of a grid that follows the camera. Each cell repeats a drop at its own rate; a drop lands at a
// random spot in the cell and throws a few droplets on short arcs.
const SPLASH_VERT = `${HASH}
attribute vec4 aCell; uniform float uTime, uRain, uPix; uniform vec3 uTint;
varying vec2 vQ; varying float vA, vT, vW; varying vec4 vR;
void main(){
  uint id = uint(gl_InstanceID); vec4 h = rnd(id, 41u); float rate = 1.6 + 1.8 * h.x, k = uTime * rate + h.y * 9., n = floor(k), t = fract(k) / rate;
  vec4 g = rnd(id, 100u + uint(n)); vec3 wp = vec3(aCell.x + (g.x - .5) * CELL, aCell.y + .01, aCell.z + (g.y - .5) * CELL), to = wp - cameraPosition;
  float d = length(to), a = aCell.w * step(g.z, uRain * 1.05) * step(t, .2) * smoothstep(HALFW, HALFW - 2.5, max(abs(to.x), abs(to.z)));
  vec3 right = normalize(vec3(-to.z, 0., to.x)); vQ = vec2(position.x * .09, position.y * .1 - .01);
  vec3 p = wp + right * vQ.x + vec3(0., vQ.y, 0.);
  vA = a; vT = t; vW = uPix * d; vR = rnd(id, 900u + uint(n));
  gl_Position = a > .01 ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(0., 0., 2., 1.);
}`;
const SPLASH_FRAG = `uniform vec3 uTint; varying vec2 vQ; varying float vA, vT, vW; varying vec4 vR;
void main(){
  float a = 0.;
  for (int i = 0; i < 5; i++) {
    vec2 r = fract(vR.xy * (2.3 + float(i) * 1.7) + vR.zw * float(i));
    vec2 v = vec2((r.x - .5) * .8, .4 + .55 * r.y), p = v * vT - vec2(0., 4.9 * vT * vT);
    float s = .003 + .003 * r.y, w = max(s, vW * 1.2); a += step(-.003, p.y) * smoothstep(w, w * .3, length(vQ - p)) * s * s / (w * w);
  }
  float rim = .006 + vT * .16, w = max(.003, vW); a += .5 * .003 / w * smoothstep(w, w * .3, abs(abs(vQ.x) - rim)) * step(0., vQ.y) * step(vQ.y, .012 * (1. - vT / .2));
  a = min(a, 1.) * vA * smoothstep(.2, .12, vT); if (a < .01) discard;
  gl_FragColor = vec4(uTint, a * .85);
  #include <colorspace_fragment>
}`;

// Sky dome: colour by sun height, sun disc, stars; one cloud deck seen from below.
const DOME_FRAG = `varying vec3 d;
uniform vec3 top, low, sun, glow, cl1, cl2; uniform vec2 drift; uniform float cover, dark, base, time, night;
float h(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.7; a *= .5; } return s; }
void main(){
  vec3 v = normalize(d); float y = max(v.y, 0.), c = max(dot(v, sun), 0.);
  vec3 k = mix(low, top, pow(smoothstep(0., .75, y), .62));
  k += glow * (pow(c, 6.) * .18 + pow(c, 60.) * .35) + glow * smoothstep(.99993, .99997, c) * 14. * (1. - smoothstep(.5, .9, cover));
  vec2 sq = floor(v.xz / (v.y + .3) * 260.); k += step(.9972, h(sq)) * night * smoothstep(.05, .3, v.y) * (1. - cover) * .8;
  if (v.y > 0.) {
    // the cloud base is a plane 'base' metres up; features are about 1.5 km across, so a low base looks close and heavy
    vec2 q = (v.xz / (v.y + .035) * base + drift) / 1500.;
    float f = fbm(q) + .35 * (fbm(q * 3.1 + time * .01) - .5), th = mix(1.05, -.15, cover);
    float m = smoothstep(th, th + .22, f);
    float lit = smoothstep(.25, .9, fbm(q * 1.4 + sun.xz * .3 + 3.1));
    vec3 cl = mix(cl2, cl1, lit * (1. - .7 * dark) * (1. - .4 * cover) + (1. - cover) * .3);
    cl *= 1. - dark * .55 * smoothstep(th, th + .9, f);
    float far = exp(-v.y * 9.);
    k = mix(k, mix(cl, low, far * .75), m * smoothstep(0., .04, v.y));
  }
  gl_FragColor = vec4(k, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Weather {
  constructor(scene, world, low, renderer) {
    this.w = world; this.scene = scene; this.low = low; this.R = renderer; this.hour = 14; this.date = new Date();
    this.name = 'clear'; this.cur = { ...STATES.clear }; this.from = { ...STATES.clear }; this.goal = STATES.clear; this.tt = 1; this.dur = 0;
    this.wet = 0; this.gNow = 0; this.gGoal = 0; this.gWait = 0; this.windV = new THREE.Vector3(); this.lastT = 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); this.ext = low ? 55 : 95;
    Object.assign(s.camera, { left: -this.ext, right: this.ext, top: this.ext, bottom: -this.ext, near: 1, far: 700 }); s.bias = -.0004; s.normalBias = .12;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777755, 1);
    scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, .0007);
    const V = x => ({ value: x });
    this.u = { top: V(C(0)), low: V(C(0)), sun: V(new THREE.Vector3()), glow: V(C(0)), cl1: V(C(0)), cl2: V(C(0)),
      drift: V(new THREE.Vector2()), cover: V(0), dark: V(0), base: V(1500), time: V(0), night: V(0) };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: DOME_FRAG }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.roof = roofMap(world);
    this.makePrecip(); this.makeSplash();
  }

  // ── public ──
  get weather() { return this.name; }
  set weather(w) { this.to(w, 0); }
  to(w, secs = 6) {                    // change weather over secs seconds (0 = at once)
    w = weatherName(w); if (!w) return;
    this.name = w; this.from = { ...this.cur }; this.goal = STATES[w]; this.tt = 0; this.dur = secs;
    if (!secs) { this.tt = 1; Object.assign(this.cur, this.goal); this.wet = this.goal.rain > 0 ? 1 : this.wet * (this.goal.cover > .9 ? 1 : 0); this.apply(); }
  }
  set(hour, weather) { this.hour = hour; if (weather && weatherName(weather) !== this.name) this.to(weather, 0); else this.apply(); }

  // ── particles ──
  makePrecip() {
    const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const shared = { uCamV: { value: new THREE.Vector3() }, uPix: { value: .002 }, uHalf: { value: this.w.half }, uRoof: { value: this.roof }, uTime: this.u.time };
    const make = (kind, max, box0, box1, nearShare, tint) => {
      const u = { ...shared, uFall: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uTint: { value: C(tint) }, uAlpha: { value: 1 } };
      const v3 = b => `vec3(${b.map(x => x.toFixed(1)).join(',')})`;
      const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
        defines: { KIND: `${kind}u`, KINDI: kind, NEAR: nearShare.toFixed(2), BOX0: v3(box0), BOX1: v3(box1) }, vertexShader: PRECIP_VERT, fragmentShader: PRECIP_FRAG });
      const g = quad.clone(); g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; o.max = max; this.scene.add(o); return o;
    };
    const k = this.low ? .45 : 1;
    // boxes are sized so that 840 m (the wrap period of the fall offset) is a whole number of boxes
    this.rain = make(0, Math.round(20000 * k), [14, 12, 14], [42, 24, 42], .42, '#b8c2cc');
    this.camV = new THREE.Vector3(); this.lastEye = null;
  }
  makeSplash() {
    const N = this.low ? 18 : 26, cell = .8; this.sp = { N, cell, key: null };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.sp.cells = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 4), 4); this.sp.cells.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCell', this.sp.cells);
    g.instanceCount = N * N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const u = { uTime: this.u.time, uRain: { value: 0 }, uPix: this.rain.material.uniforms.uPix, uTint: { value: C('#c7cfd6') } };
    this.splash = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      defines: { CELL: cell.toFixed(2), HALFW: (N * cell / 2).toFixed(2) }, vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG }));
    this.splash.frustumCulled = false; this.splash.visible = false; this.splash.renderOrder = 21; this.scene.add(this.splash);
  }
  placeSplash(eye) {                  // recompute the cells when the camera enters a new cell
    const { N, cell } = this.sp, ox = Math.floor(eye.x / cell), oz = Math.floor(eye.z / cell), key = ox * 100003 + oz; if (key === this.sp.key) return; this.sp.key = key;
    const a = this.sp.cells.array; let i = 0;
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++, i++) {
      const x = (ox - N / 2 + k + .5) * cell, z = (oz - N / 2 + j + .5) * cell, b = this.w.at(x, z);
      a[4 * i] = x; a[4 * i + 1] = this.w.height(x, z); a[4 * i + 2] = z; a[4 * i + 3] = b && !b.open ? 0 : 1;
    }
    this.sp.cells.needsUpdate = true;
  }

  // ── colours and lights from the hour and the blended state ──
  apply() {
    const S = this.cur, s = sunDir(this.date, this.hour, this.w.lat0, this.w.lng0), a = s.y, day = ss(-.13, .13, a), gold = ss(-.12, .04, a) * (1 - ss(.08, .42, a));
    const grey = clamp(ss(.4, 1, S.cover) * .75 + S.dark * .3 + ss(.003, .01, S.fog) * .5);
    let top = mix(C('#0a1226'), C('#2a63b0'), day), low = mix(C('#252b38'), C('#c6d3db'), day);
    low = mix(low, C('#f0a468'), gold * .75 * (1 - grey)); top = mix(top, C('#43548a'), gold * .5);
    let dull = mix(C('#1c2026'), mix(C('#c3c8ca'), C('#59626a'), S.dark), day);
    low = mix(low, dull, grey); top = mix(top, dull.clone().multiplyScalar(.82 - .25 * S.dark), grey);
    const sunC = mix(mix(C('#ff9348'), C('#fff1dc'), ss(.02, .4, a)), C('#cfd6dc'), grey * .6);
    this.dir = s; this.moon = a < -.05; const L = this.moon ? new THREE.Vector3(.4, .8, .3).normalize() : s; this.L = L;
    this.sun.color.copy(this.moon ? C('#9db4e0') : sunC);
    this.sunI = this.moon ? .6 * (1 - grey * .9) : 4.1 * ss(-.04, .22, a) * (1 - grey) ** 1.6 * (1 - .5 * ss(.2, .7, S.cover) * (1 - grey));
    this.sun.intensity = this.sunI;
    this.hemiC = mix(low, top, .22).lerp(C('#8d93b0'), 1 - day); this.hemi.color.copy(this.hemiC);
    this.hemi.groundColor.copy(mix(C('#10110f'), C('#99907a'), day)).lerp(C('#4a443c'), 1 - day);
    this.hemiI = (1.0 + 1.5 * day + .9 * grey * day) * (1 - .45 * S.dark);
    this.scene.fog.color.copy(low); this.scene.fog.density = S.fog;
    const u = this.u; u.top.value.copy(top); u.low.value.copy(low); u.sun.value.copy(s); u.glow.value.copy(sunC).multiplyScalar(ss(-.12, .02, a) * (1 - grey));
    u.cover.value = S.cover; u.dark.value = S.dark; u.base.value = S.base; u.night.value = 1 - ss(-.14, .02, a);
    const lit = .07 + .97 * day;   // cloud tops lit by the sun, undersides by the sky
    u.cl1.value.copy(C('#f4f2ee').multiplyScalar(lit)).lerp(sunC.clone().multiplyScalar(lit), .25 * (1 - grey)).lerp(dull, grey * .6);
    u.cl2.value.copy(mix(C('#8c949e'), dull, .5 + .5 * grey).multiplyScalar(lit * (1 - .45 * S.dark)));
    this.dayK = .4 + .6 * day;
    const W = this.w.u; W.night.value = Math.max(1 - ss(-.08, .10, a), .3 * S.dark); W.skyTop.value.copy(top); W.skyLow.value.copy(low);
    W.back.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * .035);   // light through leaves
    if (this.R) this.R.toneMappingExposure = .82 * S.expo;
  }

  update(t, eye, cam) {
    const dt = this.lastT ? clamp(t - this.lastT, 0, .1) : .016; this.lastT = t;
    if (this.tt < 1) { this.tt = Math.min(1, this.tt + dt / this.dur); const e = this.tt * this.tt * (3 - 2 * this.tt); blend(this.cur, this.from, this.goal, e); this.apply(); }
    else if (this._h !== this.hour) this.apply();
    this._h = this.hour;
    const S = this.cur, u = this.u; u.time.value = t; this.w.u.time.value = t;
    // wind: a slow gust process on top of the mean speed
    this.gWait -= dt; if (this.gWait <= 0) { this.gGoal = Math.random() ** 1.6; this.gWait = 1 + Math.random() * 4; }
    this.gNow += (this.gGoal - this.gNow) * Math.min(1, dt * (this.gGoal > this.gNow ? 1.6 : .5));
    const speed = S.wind * (1 + S.gust * .8 * (this.gNow - .3)), b = S.from * R; this.speed = speed;
    this.windV.set(-Math.sin(b) * speed, 0, Math.cos(b) * speed);   // blowing from bearing b: toward b + 180°
    u.drift.value.x += this.windV.x * 2.2 * dt; u.drift.value.y += this.windV.z * 2.2 * dt;
    const Wu = this.w.u; Wu.wind.value = clamp(S.wind / 20, 0, 1.3); Wu.gust.value = S.gust * this.gNow * clamp(S.wind / 12, .2, 1.4); Wu.windDir.value.set(this.windV.x, this.windV.z).normalize();
    // ground gets wet in a few minutes of rain and dries over about ten
    this.wet = clamp(this.wet + (S.rain > .05 ? dt / 50 * (.5 + S.rain) : -dt / 600));
    Wu.wet.value = this.wet; Wu.rain.value = S.rain;
    // particles
    if (this.lastEye && dt > 0) { const v = eye.clone().sub(this.lastEye).divideScalar(dt); if (v.lengthSq() < 900) this.camV.lerp(v, 1 - Math.exp(-dt / .06)); else this.camV.set(0, 0, 0); }
    this.lastEye = (this.lastEye || new THREE.Vector3()).copy(eye);
    const hpx = this.R ? this.R.domElement.height : innerHeight, fov = cam ? cam.fov : 66;
    this.rain.material.uniforms.uPix.value = 2 * Math.tan(fov * R / 2) / Math.max(1, hpx);
    this.rain.material.uniforms.uCamV.value.copy(this.camV);
    const sky = this.u.low.value.clone().lerp(this.u.top.value, .4).multiplyScalar(1.15 * this.dayK + .1);
    const fall = (o, amt, vy, drag, alpha) => {
      const n = Math.round(o.max * clamp(amt)); o.geometry.instanceCount = n; o.visible = n > 0; if (!n) return;
      const U = o.material.uniforms; U.uVel.value.set(this.windV.x * drag, vy, this.windV.z * drag); U.uFall.value.addScaledVector(U.uVel.value, dt);
      const F = U.uFall.value; F.x %= 840; F.y %= 840; F.z %= 840; U.uAlpha.value = alpha;
    };
    fall(this.rain, S.rain, -8.5, .9, 2.2); this.rain.material.uniforms.uTint.value.copy(sky);
    this.splash.visible = S.rain > .03; this.splash.material.uniforms.uRain.value = S.rain; if (this.splash.visible) { this.placeSplash(eye); this.splash.material.uniforms.uTint.value.copy(sky); }
    // move the shadow window in whole texels so edges do not crawl
    const tx = 2 * this.ext / this.sun.shadow.mapSize.x * 8, gx = Math.round(eye.x / tx) * tx, gz = Math.round(eye.z / tx) * tx, gy = this.w.height(gx, gz);
    this.sun.target.position.set(gx, gy, gz); this.sun.position.set(gx, gy, gz).addScaledVector(this.L, 320);
  }
}

// The highest roof over each 2 m cell, as a float texture: drops below it are hidden.
function roofMap(W) {
  const cell = 2, n = Math.ceil(2 * W.half / cell), a = new Float32Array(n * n).fill(-1000);
  for (const b of W.b) {
    if (b.open) continue; const top = b.g + b.top;
    const i0 = Math.max(0, Math.floor((b.box[0] + W.half) / cell)), i1 = Math.min(n - 1, Math.ceil((b.box[2] + W.half) / cell));
    const j0 = Math.max(0, Math.floor((-b.box[3] + W.half) / cell)), j1 = Math.min(n - 1, Math.ceil((-b.box[1] + W.half) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -W.half + (i + .5) * cell, z = -W.half + (j + .5) * cell;
      if (a[j * n + i] < top && W.at(x, z) === b) a[j * n + i] = top;
    }
  }
  const t = new THREE.DataTexture(a, n, n, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
