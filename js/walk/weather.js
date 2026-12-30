// Weather for the walk: the base in skybase.js plus snow, light rain, high cloud,
// a layered sunset, covered walks that keep the rain off, and one fog colour toward the sun and another away from it.
import * as THREE from 'three';
import { Weather, STATES, sunDir, centralOffset } from './skybase.js';
import { TONE, gain } from './tone.js';
export { STATES, centralOffset, sunDir };

// rows this page adds. high: thin broken cloud far up, the kind that catches a sunset
Object.assign(STATES, {
  high: { cover: .56, dark: 0, base: 2700, fog: .0009, rain: 0, wind: 3, gust: .3, from: 170, expo: 1 },
  drizzle: { cover: 1, dark: .4, base: 800, fog: .0019, rain: .2, wind: 3.5, gust: .4, from: 150, expo: .93 },
  snow: { cover: .95, dark: .06, base: 900, fog: .0046, rain: 0, wind: 2.2, gust: .3, from: 350, expo: 1, snow: 1 },
});
for (const s of Object.values(STATES)) s.snow ??= 0;
export const NAMES = ['clear', 'partly', 'high', 'overcast', 'fog', 'drizzle', 'rain', 'snow'];
export const known = w => NAMES.includes(w) ? w : { cloudy: 'overcast', storm: 'rain', thunderstorm: 'rain', severe: 'rain', tornado: 'rain', sunset: 'high' }[w] || null;

const R = Math.PI / 180, C = h => new THREE.Color(h), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const swap = (s, a, b) => { if (!s.includes(a)) { console.warn('weather: the sky shader changed, skipped', a.slice(0, 50)); return s; } return s.replace(a, b); };
// Sunset bands by height, toward the sun, to its side and away from it. Balance of colours read from two CC0 sky photographs.
const DUSK = `uniform vec3 moon, moonSun; uniform mat3 eq; uniform float dusk, dayl, moonUp;
// Stars sit on the turning sky: a few bright ones spread out, and the faint crowd only along the band of the Milky Way.
float stars(vec3 w, float S, float p, float r0){ vec3 q = w * S, c = floor(q); float k = h(c.xy + c.z * 17.31); if (k > p) return 0.; vec3 j = vec3(h(c.yz + c.x * 7.7), h(c.zx + c.y * 9.1), h(c.xy * 1.7 + c.z * 3.3)) * .5 + .25; float m = h(c.zy * 1.3 + c.x * 5.1), b = .10 + 1.3 * pow(m, 7.), d = length(normalize(c + j) - w); return b * smoothstep(r0 * (1. + 1.1 * m * m * m), r0 * .25, d) * (.82 + .18 * sin(time * (3. + 5. * m) + k * 900.)); }
vec3 heaven(vec3 v){
  vec3 w = eq * v, pole = vec3(-.8677, -.1981, .4560), cen = vec3(-.0549, -.8734, -.4839); float g = dot(w, pole), l = dot(w, cen), wd = .13 + .05 * l;      // galactic pole and centre, equatorial frame
  float band = exp(-g * g / (wd * wd)), cloudy = fbm(vec2(atan(dot(w, cross(pole, cen)), l) * 3., g * 9.) + 4.), rift = smoothstep(.035, .0, abs(g - .02 * sin(l * 7.))) * smoothstep(.25, .6, cloudy) * smoothstep(-.3, .5, l);
  float milk = band * (.35 + .65 * smoothstep(-.6, .9, l)) * (.35 + 1.1 * cloudy) * (1. - .65 * rift);
  vec3 k = vec3(.062, .068, .088) * milk + vec3(.05, .035, .02) * milk * smoothstep(.5, 1., l);
  k += vec3(.86, .92, 1.) * stars(w, 38., .055, .00125) * 1.15 + vec3(1., .88, .74) * stars(w + .013, 21., .035, .00145) * 1.0;      // about a thousand over the whole sky
  k += vec3(.85, .9, 1.) * stars(w, 150., .20 * band * (.3 + cloudy), .0008) * .42; return k; }
vec3 disc(vec3 v, inout vec3 k){      // the moon at about twice its true width, lit from where the sun is
  const float R = .0095; vec3 a = normalize(cross(moon, vec3(0., 1., .01))), b = cross(a, moon); vec2 p = vec2(dot(v, a), dot(v, b)) / R; float r = length(p); if (dot(v, moon) < 0. ) return k; k += vec3(.20, .24, .34) * exp(-r * .32) * .55 * moonUp; if (r > 1.06) return k;
  vec3 n = normalize(a * p.x + b * p.y - moon * sqrt(max(0., 1. - r * r))); float li = smoothstep(-.04, .16, dot(n, moonSun)), sea = smoothstep(.42, .66, fbm(p * 1.55 + 2.7)) * .42 + .12 * fbm(p * 7.);
  return mix(k, vec3(1.02, .99, .90) * (1. - sea) * (.03 + 1.05 * li), smoothstep(1.03, .97, r) * moonUp); }
vec3 band(float y, float az){
  float t = pow(az, 3.5), s = smoothstep(0., .55, az);
  vec3 a = mix(mix(vec3(.30,.27,.38), vec3(.80,.42,.32), s), vec3(2.2,.60,.10), t), b = mix(mix(vec3(.60,.42,.50), vec3(.86,.55,.46), s), vec3(1.45,.62,.20), t),
       c = mix(mix(vec3(.40,.39,.58), vec3(.56,.49,.62), s), vec3(.80,.50,.47), t), d = mix(vec3(.14,.21,.46), vec3(.21,.27,.52), t);
  vec3 k = mix(a, b, smoothstep(.0, .11, y)); k = mix(k, c, smoothstep(.08, .32, y)); return mix(k, d, smoothstep(.25, .85, y)) * dayl; }
void main(){`;

export class Sky extends Weather {
  constructor(scene, world, low, renderer) {
    // the base's wind and rain values live beside the walk's own, so neither changes the other's meaning
    const own = Object.create(world); own.u = { ...world.u, wind: { value: 0 }, gust: { value: 0 }, windDir: { value: new THREE.Vector2(1, 0) } };
    super(scene, own, low, renderer); this.real = world;
    const U = this.u, m = this.dome.material; Object.assign(U, { dusk: { value: 0 }, dayl: { value: 1 }, moon: { value: new THREE.Vector3(0, -1, 0) }, moonSun: { value: new THREE.Vector3(0, 1, 0) }, moonUp: { value: 0 }, eq: { value: new THREE.Matrix3() } });
    let f = m.fragmentShader; f = swap(f, 'void main(){', DUSK);
    f = swap(f, 'k += glow * (pow(c, 6.)', `float az = clamp(dot(normalize(v.xz + 1e-5), normalize(sun.xz + 1e-5)) * .5 + .5, 0., 1.); vec3 bd = band(y, az); k = mix(k, bd, dusk * .94);
  k += glow * pow(c, 700.) * 1.6 * dusk; { float dk = night * (1. - .9 * cover); if (dk > .01) { vec3 q = k; q = disc(v, q); k = mix(k, q, dk); } }
  k += glow * (pow(c, 6.)`);
    f = swap(f, 'vec2 sq = floor(v.xz / (v.y + .3) * 260.); k += step(.9972, h(sq)) * night * smoothstep(.05, .3, v.y) * (1. - cover) * .8;', 'if (night > .02 && v.y > 0.) k += heaven(v) * night * (1. - dusk) * smoothstep(.0, .28, v.y) * (1. - cover) * (1. - .45 * moonUp * max(0., dot(v, moon)));');
    f = swap(f, 'cl *= 1. - dark * .55', `if (dusk > .01) { float un = smoothstep(.30, .72, fbm(q * 1.9 + sun.xz * .5 + 7.)), nz = pow(az, 2.2);   // the low sun lights cloud from underneath
      vec3 lt = mix(vec3(.95,.44,.42), vec3(2.3,.74,.22), nz), sh = mix(vec3(.30,.28,.40), vec3(.42,.22,.27), nz); cl = mix(cl, mix(sh, lt, un * (.35 + .65 * az)) * dayl, dusk * .93); }
    cl *= 1. - dark * .55`);
    f = swap(f, 'mix(cl, low, far * .75)', 'mix(cl, mix(low, bd, dusk), far * .75)'); m.fragmentShader = f; m.needsUpdate = true;
    this.cover(world); this.makeSnow(low); this.fogA = new THREE.Color(); this.fogB = new THREE.Color(); this.phase = 0;
  }
  get weather() { return this.name; }
  set weather(w) { this.to(w, 0); }
  to(w, secs = 6) { w = known(w); if (!w) return; super.to(w, secs); if (!secs) this.real.u.snow.value = this.cur.snow; }
  get change() { return this.tt; }          // 0–1 while one weather turns into another

  cover(world) {                     // canopies and covered walks also stop the rain
    const t = this.roof, n = t.image.width, a = t.image.data, cell = 2 * world.half / n;
    for (const r of world.roofs || []) { const l = Math.hypot(r.dx, r.dz) || 1, ux = r.dx / l, uz = r.dz / l; for (let u = -r.e; u <= l + r.e; u += .8) for (let v = -r.h; v <= r.h; v += .8) { const i = ((r.x + ux * u - uz * v + world.half) / cell) | 0, j = ((r.z + uz * u + ux * v + world.half) / cell) | 0; if (i >= 0 && j >= 0 && i < n && j < n) a[j * n + i] = Math.max(a[j * n + i], r.top); } }
    for (const { r, y0, y1 } of world.canopies || []) {      // roofs on columns in front of doors
      const P = Array.isArray(r[0]) ? r.map(q => [q[0], -q[1]]) : r.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(-v) : o.push([v]), o), []), X = P.map(q => q[0]), Z = P.map(q => q[1]), at = v => (v + world.half) / cell; const cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2; if (y0 < world.height(cx, cz) + 2.2) continue;
      for (let j = Math.max(0, at(Math.min(...Z)) | 0); j <= Math.min(n - 1, at(Math.max(...Z))); j++) for (let i = Math.max(0, at(Math.min(...X)) | 0); i <= Math.min(n - 1, at(Math.max(...X))); i++) { const x = (i + .5) * cell - world.half, z = (j + .5) * cell - world.half; let inn = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) inn = !inn; if (inn) a[j * n + i] = Math.max(a[j * n + i], y1); }
    }
    t.needsUpdate = true; world.dry = (x, z, y) => { const i = ((x + world.half) / cell) | 0, j = ((z + world.half) / cell) | 0; return i >= 0 && j >= 0 && i < n && j < n && a[j * n + i] > y; };      // is there a roof over this spot
  }
  placeSplash(eye) { const k = this.sp.key; super.placeSplash(eye); if (k === this.sp.key) return; const a = this.sp.cells.array; for (let i = 0; i < a.length; i += 4) if (a[i + 3] && this.real.under(a[i], a[i + 2])) a[i + 3] = 0; }
  makeSnow(low) {
    const N = low ? 2500 : 8000, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([Math.random() * 44, Math.random() * 22, Math.random() * 44], 3 * i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.u.time, eye: { value: new THREE.Vector3() }, go: { value: new THREE.Vector2() }, b: { value: 1 }, px: { value: 1 }, amt: { value: 0 }, roof: { value: this.roof }, half_: { value: this.w.half } },
      vertexShader: `uniform float time, px, amt, half_; uniform vec3 eye; uniform vec2 go; uniform sampler2D roof; varying float a; void main(){ vec3 q = position; float s = fract(position.x * 7.31), k = fract(position.z * 5.77); q.y -= time * (.9 + .6 * s); q.x += sin(time * .7 + s * 40.) * .5 + go.x; q.z += cos(time * .6 + s * 30.) * .5 + go.y;
        q = mod(q - eye, vec3(44., 22., 44.)) + eye - vec3(22., 9., 22.); vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = px * (18. + 22. * s) / max(1., -v.z); a = smoothstep(22., 10., -v.z) * step(k, amt) * step(texture2D(roof, (q.xz + half_) / (2. * half_)).r, q.y); if (a < .01) gl_Position = vec4(0., 0., 2., 1.); }`,
      fragmentShader: 'uniform float b; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.95, .97, 1.) * b, smoothstep(.5, .15, d) * .85 * a); }' }));
    this.snow.frustumCulled = false; this.snow.visible = false; this.snow.renderOrder = 20; this.scene.add(this.snow);
  }

  apply() {
    super.apply(); if (!this.real) return;
    const S = this.cur, a = this.dir.y, W = this.real.u, day = ss(-.13, .13, a), grey = clamp(ss(.4, 1, S.cover) * .75 + S.dark * .3 + ss(.003, .01, S.fog) * .5) * (this.name === 'high' || S.base > 2000 ? 1 - ss(1500, 2600, S.base) * .75 : 1);
    this.grey = grey; const dusk = ss(-.17, -.02, a) * (1 - ss(.10, .34, a)) * (1 - grey) ** 1.5; this.dusk = dusk;
    const E = TONE.expo; this.expo = E.base * S.expo; this.more = E.night + (E.grey + (E.clear - E.grey) * (1 - grey) - E.night) * day; const air = 1 + (this.more ** -TONE.air - 1) * day; for (const n of ['top', 'low', 'cl1', 'cl2']) this.u[n].value.multiplyScalar(air); this.scene.fog.color.multiplyScalar(air);
    this.u.dusk.value = dusk; this.u.dayl.value = (.16 + .84 * ss(-.15, .05, a)) * air; this.heavens();
    if (this.moon) { const m = this.u.moon.value; if (m.y > .02) this.L.set(m.x, Math.max(m.y, .38), m.z).normalize(); }      // moonlight comes from the moon while it is up
    // the walk's materials were tuned to a brighter fill light and a stronger low sun
    this.sunI = this.moon ? 1.0 * (1 - grey * .8) : 4.1 * ss(-.035, .15, a) * (1 - grey) ** 1.6 * (1 - .4 * ss(.2, .7, S.cover) * (1 - grey)); this.sun.intensity = this.sunI;
    const fair = ss(0, .25, a) * (1 - grey); this.sunI *= 1 + (TONE.sun - 1) * fair; this.sun.intensity = this.sunI;      // a high clear sun: more of it, less of the sky, see tone.js
    this.hemiI = (1.9 + 1.4 * day + .6 * grey * day) * (1 - .38 * S.dark) * (1 + (TONE.sky - 1) * fair); this.hemiC.lerp(C('#b9a0b4'), dusk * .32); this.hemi.color.copy(this.hemiC);
    this.u.glow.value.copy(this.sun.color).multiplyScalar(ss(-.12, .02, a) * (1 - grey));
    const low = this.u.low.value; this.fogA.copy(low).lerp(C(0).setRGB(1.0, .52, .24).multiplyScalar(this.u.dayl.value), dusk * .75); this.fogB.copy(low).lerp(C(0).setRGB(.42, .34, .42).multiplyScalar(this.u.dayl.value), dusk * .85);
    W.skyTop.value.copy(this.u.top.value); W.skyLow.value.copy(low); W.back.value.copy(this.sun.color).multiplyScalar(this.sunI * .05);
    W.night.value = Math.max(1 - ss(-.08, .10, a), clamp(.46 * S.dark));
    W.sun.value.copy(this.dir); W.glow.value.copy(this.u.glow.value).multiplyScalar(1 + 1.4 * dusk); this.look(this.indoors);
  }
  // the eye outdoors and in a room: the rooms keep their exposure, and the campus through their windows gets more light instead
  look(indoors) { this.indoors = !!indoors; gain.value = indoors ? 1 : this.more; if (this.R) this.R.toneMappingExposure = this.expo * gain.value; }

  // where the stars and the moon stand: sidereal time for the hour on the slider, and the moon's real phase today
  heavens() {
    const d0 = this.date, off = centralOffset(d0), ut = Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) + (this.hour - off) * 36e5, D = ut / 864e5 - 10957.5, la = this.w.lat0 * R, th = (280.46062 + 360.98564737 * D + this.w.lng0) * R, cL = Math.cos(th), sL = Math.sin(th), cp = Math.cos(la), sp = Math.sin(la);
    // rows: equatorial axes written in world axes (x east, y up, z south)
    this.u.eq.value.set(-sL, cp * cL, sp * cL, cL, cp * sL, sp * sL, 0, sp, -cp);
    const sunL = d => { const g = (357.529 + .98560028 * d) * R; return 280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g); }, n = Date.now() / 864e5 - 10957.5, el = 218.316 + 13.176396 * n + 6.289 * Math.sin((134.963 + 13.064993 * n) * R) - sunL(n), F = (93.272 + 13.22935 * n) * R, lon = (sunL(D) + el) * R, b = 5.128 * R * Math.sin(F), e = 23.44 * R, x = Math.cos(b) * Math.cos(lon), y0 = Math.cos(b) * Math.sin(lon), z0 = Math.sin(b), y = y0 * Math.cos(e) - z0 * Math.sin(e), z = y0 * Math.sin(e) + z0 * Math.cos(e);
    const m = this.u.moon.value.set(-sL * x + cL * y, cp * cL * x + cp * sL * y + sp * z, sp * cL * x + sp * sL * y - cp * z); this.u.moonUp.value = ss(-.02, .05, m.y); this.u.moonSun.value.copy(this.dir); this.lit = (1 - Math.cos(el * R)) / 2;
  }

  update(t, eye, cam) {
    const dt = this.lastT ? clamp(t - this.lastT, 0, .1) : .016; super.update(t, eye, cam);
    const out = this.indoors ? this.more : 1; this.hemi.intensity = this.hemiI * out; this.sun.intensity = this.sunI * out;
    const S = this.cur, W = this.real.u, raining = S.rain > .04;
    if (!raining && this.wet > 0) this.wet = Math.max(0, this.wet - dt / 240);                     // dries in about four minutes here, not ten
    W.wet.value = this.wet; W.rain.value = S.rain;
    const sn = W.snow; sn.value += clamp(S.snow - sn.value, -dt / 9, dt / 14); if (sn.value < .004 && !S.snow) sn.value = 0;
    // wind: the shaders take a smooth strength and a running phase, so a gust speeds a flag up without making it jump
    const k = clamp(.12 + this.speed / 17, 0, 1.3); W.wind.value += (k - W.wind.value) * Math.min(1, dt * 1.6); this.phase += dt * (3.5 + 7 * W.wind.value); W.flap.value = this.phase; W.windDir.value = Math.atan2(this.windV.z, this.windV.x);
    const o = this.snow, u = o.material.uniforms; o.visible = S.snow > .02; if (o.visible) { u.amt.value = S.snow; u.eye.value.copy(eye); u.go.value.x = (u.go.value.x + this.windV.x * .28 * dt) % 44; u.go.value.y = (u.go.value.y + this.windV.z * .28 * dt) % 44; u.b.value = .16 + .84 * this.dayK; }
    if (cam && this.dusk > .01) { const e = cam.matrixWorld.elements, h = Math.hypot(this.dir.x, this.dir.z) || 1, l = Math.hypot(e[8], e[10]) || 1, az = -(e[8] * this.dir.x + e[10] * this.dir.z) / (h * l) * .5 + .5; this.scene.fog.color.lerpColors(this.fogB, this.fogA, az * az); }
  }
}

// sunrise and sunset on the campus, hours of local clock time
export function sunTimes(date, lat, lng) {
  const up = h => sunDir(date, h, lat, lng).y + .0145, find = (a, b) => { const s = up(a) > 0; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (up(m) > 0 === s) a = m; else b = m; } return (a + b) / 2; };
  return [find(3, 12.4), find(13, 23)];
}
