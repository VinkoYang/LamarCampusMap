// Weather for the safety demo: sun and sky, clouds, rain and splashes, hail, wind, lightning and thunder, fog, wet ground,
// a severe-storm (tornado warning) setting, and synthesized ambient sound. Replaces js/walk/sky.js.
//
// Every weather is one row of plain numbers (STATES). The live state is a blend of two rows, so a scenario script can call
// weather.to('storm', 90) and the sky closes, the wind rises and the rain starts on its own schedule.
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
// rain, hail 0–1 · wind m/s, gust 0–1 · from: compass bearing the wind blows from · strokes: lightning per minute
// green: severe-storm tint · funnel, debris 0–1 (illustrative) · expo: exposure, so dark weather reads dark
export const STATES = {
  clear:    { cover: .12, dark: 0,   base: 1600, fog: .0007, rain: 0,   hail: 0,  wind: 2.5, gust: .25, from: 160, strokes: 0,  green: 0, funnel: 0, debris: 0, expo: 1 },
  partly:   { cover: .46, dark: .05, base: 1300, fog: .0008, rain: 0,   hail: 0,  wind: 4,   gust: .4,  from: 160, strokes: 0,  green: 0, funnel: 0, debris: 0, expo: 1 },
  overcast: { cover: .97, dark: .3,  base: 900,  fog: .0012, rain: 0,   hail: 0,  wind: 4.5, gust: .45, from: 150, strokes: 0,  green: 0, funnel: 0, debris: 0, expo: .95 },
  rain:     { cover: 1,   dark: .55, base: 650,  fog: .0021, rain: .55, hail: 0,  wind: 5.5, gust: .55, from: 150, strokes: 0,  green: 0, funnel: 0, debris: 0, expo: .9 },
  storm:    { cover: 1,   dark: .75, base: 520,  fog: .0030, rain: 1,   hail: 0,  wind: 12,  gust: 1,   from: 200, strokes: 9,  green: 0, funnel: 0, debris: 0, expo: .92 },
  severe:   { cover: 1,   dark: .85, base: 380,  fog: .0026, rain: .7,  hail: .7, wind: 21,  gust: 1,   from: 225, strokes: 14, green: 1, funnel: 1, debris: 1, expo: 1 },
  fog:      { cover: .9,  dark: .15, base: 250,  fog: .0105, rain: 0,   hail: 0,  wind: .8,  gust: .1,  from: 140, strokes: 0,  green: 0, funnel: 0, debris: 0, expo: 1.02 },
};
export const LABELS = { clear: 'Clear', partly: 'Partly cloudy', overcast: 'Overcast', rain: 'Rain', storm: 'Thunderstorm', severe: 'Tornado warning', fog: 'Fog' };
const ALIAS = { cloudy: 'overcast', thunderstorm: 'storm', tornado: 'severe' };
export const weatherName = w => STATES[w] ? w : ALIAS[w] || null;

// Blend two rows. Fog blends in log space so visibility changes evenly to the eye; rain, hail and lightning start only once
// the clouds have closed (second half of the change) and stop before they open (first half).
const WET = ['rain', 'hail', 'strokes', 'funnel', 'debris'];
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
// kind 0 = rain streaks, 1 = hail, 2 = wind-blown debris (leaves, twigs, paper)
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

// Sky dome: colour by sun height, sun disc, stars; one cloud deck seen from below; a distant funnel cloud in the severe setting.
const DOME_FRAG = `varying vec3 d;
uniform vec3 top, low, sun, glow, cl1, cl2, flashC, flashDir; uniform vec2 drift; uniform float cover, dark, base, time, night, flash, funnel, funAz, debris;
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
    cl += flashC * flash * (.35 + 1.6 * pow(max(dot(v, flashDir), 0.), 4.)) * m;
    float far = exp(-v.y * 9.);
    k = mix(k, mix(cl, low, far * .75), m * smoothstep(0., .04, v.y));
  }
  k += flashC * flash * .25;
  if (funnel > .001) {   // illustrative: a rope-to-cone funnel under a lowered wall cloud, about 5 km away
    float az = atan(v.x, -v.z), da = mod(az - funAz + 3.14159, 6.28318) - 3.14159, e = asin(clamp(v.y, -1., 1.)), eb = .13;
    float wob = .006 * sin(e * 90. + time * 1.3) + .003 * sin(e * 230. - time * 2.1);
    float w = mix(.011, .085, pow(clamp(e / eb, 0., 1.), 2.2));
    float body = smoothstep(w, w * .55, abs(da + wob)) * step(-.005, e) * step(e, eb);
    float wall = smoothstep(.45, .08, abs(da)) * smoothstep(eb * 2.2, eb * .95, e) * step(eb * .85, e);
    float dust = smoothstep(.09, .03, abs(da) - .015 * n(vec2(az * 60., time))) * smoothstep(.035, .0, e) * step(-.01, e) * debris;
    vec3 fc = mix(low, vec3(.05, .065, .055), .75);
    k = mix(k, fc * 1.1, wall * .85 * funnel); k = mix(k, fc, body * .92 * funnel); k = mix(k, vec3(.17, .15, .12), dust * .8 * funnel);
  }
  gl_FragColor = vec4(k, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const BOLT_FRAG = `uniform float uGain; uniform vec3 uTint; varying vec2 vUv;
void main(){ float x = abs(vUv.x); gl_FragColor = vec4(uTint * uGain * vUv.y * (smoothstep(.5, .05, x) + .06 * smoothstep(1., 0., x)), 1.); }`;

export class Weather {
  constructor(scene, world, low, renderer) {
    this.w = world; this.scene = scene; this.low = low; this.R = renderer; this.hour = 14; this.date = new Date();
    this.name = 'clear'; this.cur = { ...STATES.clear }; this.from = { ...STATES.clear }; this.goal = STATES.clear; this.tt = 1; this.dur = 0;
    this.wet = 0; this.gNow = 0; this.gGoal = 0; this.gWait = 0; this.windV = new THREE.Vector3(); this.flash = 0; this.lastT = 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); this.ext = low ? 55 : 95;
    Object.assign(s.camera, { left: -this.ext, right: this.ext, top: this.ext, bottom: -this.ext, near: 1, far: 700 }); s.bias = -.0004; s.normalBias = .12;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777755, 1);
    scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, .0007);
    const V = x => ({ value: x });
    this.u = { top: V(C(0)), low: V(C(0)), sun: V(new THREE.Vector3()), glow: V(C(0)), cl1: V(C(0)), cl2: V(C(0)), flashC: V(C('#c9d6ff')), flashDir: V(new THREE.Vector3(0, 1, 0)),
      drift: V(new THREE.Vector2()), cover: V(0), dark: V(0), base: V(1500), time: V(0), night: V(0), flash: V(0), funnel: V(0), funAz: V(225 * R), debris: V(0) };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: DOME_FRAG }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.roof = roofMap(world);
    this.makePrecip(); this.makeSplash(); this.makeBolt();
    this.sound = new Sound();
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
  strike(km) { this.bolt.next = 0; this.bolt.force = true; this.bolt.forceKm = km; }    // for scenario scripts: a stroke now, optionally at a set distance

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
    this.hail = make(1, Math.round(2500 * k), [14, 12, 14], [42, 24, 42], .5, '#eef2f5');
    this.debris = make(2, Math.round(700 * k), [24, 10, 24], [60, 20, 60], .6, '#4a4032');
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

  // ── lightning ──
  makeBolt() {
    const MAX = 260, g = new THREE.BufferGeometry();
    this.bolt = { MAX, pos: new THREE.BufferAttribute(new Float32Array(MAX * 18), 3), uv: new THREE.BufferAttribute(new Float32Array(MAX * 12), 2), next: 4, age: 99, pulses: [], km: 5 };
    this.bolt.pos.setUsage(THREE.DynamicDrawUsage); this.bolt.uv.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.bolt.pos); g.setAttribute('uv', this.bolt.uv);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.bolt.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uGain: { value: 0 }, uTint: { value: C('#cdd9ff') } }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: BOLT_FRAG }));
    this.bolt.mesh.frustumCulled = false; this.bolt.mesh.visible = false; this.bolt.mesh.renderOrder = 30; this.scene.add(this.bolt.mesh);
  }
  lightning(dt, eye, look) {
    const B = this.bolt, rate = this.cur.strokes; B.age += dt;
    if (rate > .05 || B.force) {
      B.next -= dt;
      if (B.next <= 0) {               // Poisson process, with a short dead time after each flash
        B.next = 1 + -Math.log(1 - Math.random() * .999) * 60 / Math.max(rate, .05);
        const km = B.forceKm ?? .7 + 8.3 * Math.random() ** 1.4; B.forceKm = undefined; B.force = false; B.km = km; B.age = 0;
        const near = 1 / (1 + (km / 2.6) ** 2), az = Math.random() < .5 ? Math.atan2(look.x, -look.z) + (Math.random() - .5) * 1.2 : Math.random() * 6.283;
        B.pulses = []; let t = 0; const n = 1 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) { B.pulses.push([t, (i ? .3 + .6 * Math.random() : 1) * (.2 + 1.1 * near)]); t += .04 + Math.random() * .12; }
        B.dir = new THREE.Vector3(Math.sin(az), Math.max(.1, this.cur.base / (km * 1000)), -Math.cos(az)).normalize(); this.u.flashDir.value.copy(B.dir);
        B.drawn = Math.random() < .6 || km < 2; if (B.drawn) this.boltShape(eye, az, km * 1000);
        this.sound.thunder(km * 1000);
      }
    } else B.next = 2 + Math.random() * 4;
    let f = 0; for (const [t, a] of B.pulses) { const s = B.age - t; if (s >= 0) f += a * Math.exp(-s / .05); }
    if (B.age < 1) f += .08 * Math.exp(-B.age / .15) * (B.pulses[0]?.[1] || 0);
    this.flash = f < .004 ? 0 : f;
    B.mesh.visible = B.drawn && this.flash > .02; B.mesh.material.uniforms.uGain.value = Math.min(1.6, this.flash * 5) * 6;
  }
  boltShape(eye, az, dist) {          // a jagged, forked channel of thin ribbons facing the viewer; beyond 2.5 km it is drawn nearer, scaled to the same angle
    const B = this.bolt, s = Math.min(1, 2500 / dist), D = dist * s, H = this.cur.base * s, fx = Math.sin(az), fz = -Math.cos(az), rx = -fz, rz = fx, P = B.pos.array, U = B.uv.array, gy = this.w.height(eye.x, eye.z);
    let n = 0; const w0 = Math.max(D * .0022, .9);
    const path = (x0, y0, x1, y1, lv, jag) => { let L = [[x0, y0], [x1, y1]]; for (let i = 0; i < lv; i++) { const M = [L[0]]; for (let j = 1; j < L.length; j++) { const a = L[j - 1], b = L[j], dx = b[0] - a[0], dy = b[1] - a[1], r = (Math.random() - .5) * jag; M.push([(a[0] + b[0]) / 2 - dy * r, (a[1] + b[1]) / 2 + dx * r], b); } L = M; } return L; };
    const ribbon = (L, wd, light) => {
      for (let i = 1; i < L.length && n < B.MAX; i++, n++) {
        const a = L[i - 1], b = L[i], dx = b[0] - a[0], dy = b[1] - a[1], k = wd / (Math.hypot(dx, dy) || 1), ox = -dy * k, oy = dx * k, f0 = light * (1 - .5 * (i - 1) / L.length), f1 = light * (1 - .5 * i / L.length);
        const put = (c, x, y, u, f) => { const o = n * 18 + c * 3; P[o] = eye.x + fx * D + rx * x; P[o + 1] = gy + y; P[o + 2] = eye.z + fz * D + rz * x; U[n * 12 + c * 2] = u; U[n * 12 + c * 2 + 1] = f; };
        put(0, a[0] - ox, a[1] - oy, -1, f0); put(1, a[0] + ox, a[1] + oy, 1, f0); put(2, b[0] + ox, b[1] + oy, 1, f1);
        put(3, a[0] - ox, a[1] - oy, -1, f0); put(4, b[0] + ox, b[1] + oy, 1, f1); put(5, b[0] - ox, b[1] - oy, -1, f1);
      }
    };
    const main = path((Math.random() - .5) * H * .6, H * 1.05, 0, -10 * s, 6, .45); ribbon(main, w0, 1);
    for (let i = 0; i < 5; i++) { const p = main[8 + Math.floor(Math.random() * 36)], side = Math.random() < .5 ? -1 : 1, len = H * (.15 + .3 * Math.random()); ribbon(path(p[0], p[1], p[0] + side * len * (.4 + .6 * Math.random()), p[1] - len * (.5 + .5 * Math.random()), 4, .5), w0 * .5, .3); }
    P.fill(0, n * 18); B.pos.needsUpdate = true; B.uv.needsUpdate = true; B.mesh.geometry.setDrawRange(0, n * 6);
  }

  // ── colours and lights from the hour and the blended state ──
  apply() {
    const S = this.cur, s = sunDir(this.date, this.hour, this.w.lat0, this.w.lng0), a = s.y, day = ss(-.13, .13, a), gold = ss(-.12, .04, a) * (1 - ss(.08, .42, a));
    const grey = clamp(ss(.4, 1, S.cover) * .75 + S.dark * .3 + ss(.003, .01, S.fog) * .5);
    let top = mix(C('#0a1226'), C('#2a63b0'), day), low = mix(C('#252b38'), C('#c6d3db'), day);
    low = mix(low, C('#f0a468'), gold * .75 * (1 - grey)); top = mix(top, C('#43548a'), gold * .5);
    let dull = mix(C('#1c2026'), mix(C('#c3c8ca'), C('#59626a'), S.dark), day);
    dull.lerp(mix(C('#141a14'), C('#5b6b4f'), day), S.green * .85);         // the green-grey cast of a hail-bearing supercell
    low = mix(low, dull, grey); top = mix(top, dull.clone().multiplyScalar(.82 - .25 * S.dark), grey);
    const sunC = mix(mix(C('#ff9348'), C('#fff1dc'), ss(.02, .4, a)), C('#cfd6dc'), grey * .6).lerp(C('#a8c290'), S.green * .4);
    this.dir = s; this.moon = a < -.05; const L = this.moon ? new THREE.Vector3(.4, .8, .3).normalize() : s; this.L = L;
    this.sun.color.copy(this.moon ? C('#9db4e0') : sunC);
    this.sunI = this.moon ? .6 * (1 - grey * .9) : 4.1 * ss(-.04, .22, a) * (1 - grey) ** 1.6 * (1 - .5 * ss(.2, .7, S.cover) * (1 - grey));
    this.sun.intensity = this.sunI;
    this.hemiC = mix(low, top, .22).lerp(C('#8d93b0'), 1 - day); this.hemi.color.copy(this.hemiC);
    this.hemi.groundColor.copy(mix(C('#10110f'), C('#99907a'), day)).lerp(C('#4a443c'), 1 - day);
    this.hemiI = (1.0 + 1.5 * day + .9 * grey * day) * (1 - .45 * S.dark);
    this.scene.fog.color.copy(low); this.scene.fog.density = S.fog;
    const u = this.u; u.top.value.copy(top); u.low.value.copy(low); u.sun.value.copy(s); u.glow.value.copy(sunC).multiplyScalar(ss(-.12, .02, a) * (1 - grey));
    u.cover.value = S.cover; u.dark.value = S.dark; u.base.value = S.base; u.night.value = 1 - ss(-.14, .02, a); u.funnel.value = S.funnel; u.debris.value = S.debris;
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
    const sky = this.u.low.value.clone().lerp(this.u.top.value, .4).multiplyScalar(1.15 * this.dayK + .1).add(C('#cdd9ff').multiplyScalar(this.flash * .6));
    const fall = (o, amt, vy, drag, alpha) => {
      const n = Math.round(o.max * clamp(amt)); o.geometry.instanceCount = n; o.visible = n > 0; if (!n) return;
      const U = o.material.uniforms; U.uVel.value.set(this.windV.x * drag, vy, this.windV.z * drag); U.uFall.value.addScaledVector(U.uVel.value, dt);
      const F = U.uFall.value; F.x %= 840; F.y %= 840; F.z %= 840; U.uAlpha.value = alpha;
    };
    fall(this.rain, S.rain, -8.5, .9, 2.2); this.rain.material.uniforms.uTint.value.copy(sky);
    fall(this.hail, S.hail, -17, .6, .95); this.hail.material.uniforms.uTint.value.copy(sky).multiplyScalar(1.3);
    fall(this.debris, S.debris * clamp((speed - 9) / 8), -.6, 1.05, 1);
    this.splash.visible = S.rain > .03; this.splash.material.uniforms.uRain.value = S.rain; if (this.splash.visible) { this.placeSplash(eye); this.splash.material.uniforms.uTint.value.copy(sky); }
    // lightning lights the sky, the clouds, the drops and the ground
    const look = cam ? cam.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 0, -1);
    this.lightning(dt, eye, look);
    u.flash.value = Math.min(2.5, this.flash);
    this.hemi.intensity = this.hemiI + this.flash * 9; this.hemi.color.copy(this.hemiC).lerp(C('#cdd9ff'), clamp(this.flash * 2));
    // sound
    this.sound.set(S.rain, S.hail, speed, S.gust, dt);
    // move the shadow window in whole texels so edges do not crawl
    const tx = 2 * this.ext / this.sun.shadow.mapSize.x * 8, gx = Math.round(eye.x / tx) * tx, gz = Math.round(eye.z / tx) * tx, gy = this.w.height(gx, gz);
    this.sun.target.position.set(gx, gy, gz); this.sun.position.set(gx, gy, gz).addScaledVector(this.L, 320);
  }
}
export { Weather as Sky };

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

// ── synthesized sound: no recorded samples ──
class Sound {
  constructor() {
    this.on = localStorage.getItem('safety.sound') !== 'off'; this.ctx = null;
    const start = () => { if (this.on) this.start(); };
    addEventListener('pointerdown', start, { once: true, capture: true }); addEventListener('keydown', start, { once: true, capture: true });
  }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), sr = A.sampleRate;
    const noise = (sec, fn) => { const b = A.createBuffer(2, sr * sec, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); fn(d); } return b; };
    const white = noise(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    const clicks = noise(3, d => { for (let i = 0; i < 900; i++) { const at = Math.random() * d.length | 0, amp = .3 + Math.random() * .7; for (let k = 0; k < 160 && at + k < d.length; k++) d[at + k] += (Math.random() * 2 - 1) * amp * Math.exp(-k / 25); } });
    const loop = buf => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s; };
    const chain = (src, ...nodes) => { let a = src; for (const n of nodes) { a.connect(n); a = n; } return a; };
    const filt = (type, f, q = .7) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    this.master = A.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(A.destination);
    this.g = {};
    const bus = (name, ...nodes) => { const g = A.createGain(); g.gain.value = 0; chain(...nodes, g).connect(this.master); this.g[name] = g; return g; };
    bus('rain', loop(white), filt('highpass', 900), filt('lowpass', 9000));                         // hiss of drops
    bus('rainLow', loop(white), filt('lowpass', 380));                                              // heavier body of a downpour
    this.windF = filt('bandpass', 300, .8); bus('wind', loop(white), filt('lowpass', 1200), this.windF);
    bus('hail', loop(clicks), filt('highpass', 1500));
  }
  toggle() { this.on = !this.on; localStorage.setItem('safety.sound', this.on ? 'on' : 'off'); if (this.on) this.start(); if (this.master) this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .1); return this.on; }
  set(rain, hail, wind, gust, dt) {
    if (!this.ctx) return; const t = this.ctx.currentTime, g = this.g, k = .25;
    g.rain.gain.setTargetAtTime(.22 * rain ** .7, t, k); g.rainLow.gain.setTargetAtTime(.35 * rain ** 1.5, t, k);
    g.wind.gain.setTargetAtTime(.5 * clamp(wind / 22) ** 1.4 + .015 * clamp(wind / 3), t, .4); this.windF.frequency.setTargetAtTime(180 + wind * 28, t, .5);
    g.hail.gain.setTargetAtTime(.45 * hail, t, k);
  }
  thunder(m) {                        // arrives after distance / 343 m/s; nearer is louder, sharper and shorter
    if (!this.ctx || !this.on) return; const A = this.ctx, sr = A.sampleRate, km = m / 1000, len = 4 + Math.min(6, km * .9), b = A.createBuffer(2, sr * len | 0, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let br = 0, env = 0, goal = 1, next = 0;
      for (let i = 0; i < d.length; i++) {
        const s = i / sr; if (s > next) { goal = .25 + Math.random() * .9; next = s + .08 + Math.random() * .4; }
        env += (goal - env) * .0006; br = (br + .02 * (Math.random() * 2 - 1)) / 1.02;
        const att = 1 - Math.exp(-s / (.02 + km * .06)), fall = Math.exp(-s / (1.2 + km * .35));
        d[i] = br * 6 * env * att * fall + (km < 1.6 ? (Math.random() * 2 - 1) * Math.exp(-s / .07) * (1.6 - km) * .5 : 0);
      }
    }
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 220 + 2400 / (1 + km * 1.5); g.gain.value = 1.4 / (1 + km * .6);
    s.connect(f).connect(g).connect(this.master); s.start(A.currentTime + m / 343);
  }
}
