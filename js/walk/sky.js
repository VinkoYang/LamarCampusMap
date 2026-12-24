// Sun, sky dome, clouds, rain, haze. Sun position is astronomical for the campus.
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
const mix = (a, b, t) => a.clone().lerp(b, t), C = h => new THREE.Color(h), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class Sky {
  constructor(scene, world, low) {
    this.w = world; this.scene = scene; this.low = low; this.weather = 'clear'; this.hour = 14; this.date = new Date();
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); this.ext = low ? 55 : 95;
    Object.assign(s.camera, { left: -this.ext, right: this.ext, top: this.ext, bottom: -this.ext, near: 1, far: 700 }); s.bias = -.0004; s.normalBias = .12;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777755, 1);
    scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, .0006);
    this.u = { top: { value: C(0) }, low: { value: C(0) }, sun: { value: new THREE.Vector3() }, glow: { value: C(0) }, cover: { value: .3 }, time: { value: 0 }, night: { value: 0 }, lit: { value: 1 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, glow; uniform float cover, time, night, lit;
        float h(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.), c = max(dot(v, sun), 0.);
          vec3 k = mix(low, top, pow(smoothstep(0., .75, y), .62));
          k += glow * (pow(c, 6.) * .18 + pow(c, 60.) * .35) + glow * smoothstep(.99993, .99997, c) * 14. * (1. - cover * .9);
          if (v.y > .0) { vec2 q = v.xz / (v.y + .12) * 1.35 + time * .004; float f = fbm(q), m = smoothstep(1. - cover, 1.28 - cover * .85, f + .32);
            float shade = smoothstep(.35, .95, fbm(q + sun.xz * .22)); vec3 cl = mix(vec3(1.02), vec3(.52, .56, .62), shade * (.45 + .5 * cover)) * lit + glow * .10;
            k = mix(k, cl, m * smoothstep(.0, .09, v.y) * .93); }
          vec2 sq = floor(v.xz / (v.y + .3) * 260.); k += step(.9972, h(sq)) * night * smoothstep(.05, .3, v.y) * (1. - cover) * .8;
          gl_FragColor = vec4(k, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    const N = low ? 1800 : 5000, p = new Float32Array(N * 6), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = Math.random() * 50, y = Math.random() * 24, z = Math.random() * 50; p.set([x, y, z, x, y, z], 6 * i); e[2 * i + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.u.time, eye: { value: new THREE.Vector3() }, b: { value: 1 } },
      vertexShader: `attribute float e; uniform float time; uniform vec3 eye; void main(){ vec3 q = position; q.y -= time * 9.; q.x += time * .9;
        q = mod(q - eye, vec3(50., 24., 50.)) + eye - vec3(25., 10., 25.); q.y += e * .55; q.x -= e * .05; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: 'uniform float b; void main(){ gl_FragColor = vec4(vec3(.75, .8, .85) * b, .28); }' }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    const f = new THREE.BufferGeometry(), F = low ? 2500 : 7000, fp = new Float32Array(F * 3); for (let i = 0; i < F; i++) fp.set([Math.random() * 44, Math.random() * 22, Math.random() * 44], 3 * i); f.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.snow = new THREE.Points(f, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.u.time, eye: this.rain.material.uniforms.eye, b: this.rain.material.uniforms.b, px: { value: 1 } },
      vertexShader: `uniform float time, px; uniform vec3 eye; varying float a; void main(){ vec3 q = position; float s = fract(position.x * 7.31); q.y -= time * (.9 + .6 * s); q.x += sin(time * .7 + s * 40.) * .5 + time * .3; q.z += cos(time * .6 + s * 30.) * .5;
        q = mod(q - eye, vec3(44., 22., 44.)) + eye - vec3(22., 9., 22.); vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = px * (18. + 22. * s) / max(1., -v.z); a = smoothstep(22., 10., -v.z); }`,
      fragmentShader: 'uniform float b; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.95, .97, 1.) * b, smoothstep(.5, .15, d) * .85 * a); }' }));
    this.snow.frustumCulled = false; this.snow.visible = false; scene.add(this.snow); this.flash = 0; this.nextBolt = 4; this.season = 1; this.cover = 0;
  }
  set(hour, weather = this.weather) {
    this.hour = hour; this.weather = weather;
    const s = sunDir(this.date, hour, this.w.lat0, this.w.lng0), a = s.y, day = ss(-.13, .13, a), gold = ss(-.12, .04, a) * (1 - ss(.08, .42, a));
    const cover = { clear: .17, cloudy: .74, rain: .97, storm: 1, fog: .9, snow: .95 }[weather], grey = { clear: 0, cloudy: .5, rain: .9, storm: .97, fog: .95, snow: .88 }[weather], wet = weather === 'rain' || weather === 'storm';
    let top = mix(C('#0a1226'), C('#2a63b0'), day), low = mix(C('#252b38'), C('#c6d3db'), day);
    low = mix(low, C('#f0a468'), gold * .75 * (1 - grey)); top = mix(top, C('#43548a'), gold * .5);
    const dull = mix(C('#20242b'), C(weather === 'storm' ? '#5c656d' : weather === 'rain' ? '#8b9399' : '#c3c8ca'), day);
    low = mix(low, dull, grey); top = mix(top, dull.clone().multiplyScalar(.85), grey);
    const sunC = mix(mix(C('#ff9348'), C('#fff1dc'), ss(.02, .4, a)), C('#cfd6dc'), grey * .6);
    this.dir = s; this.moon = a < -.05; const L = this.moon ? new THREE.Vector3(.4, .8, .3).normalize() : s; this.L = L;
    this.sun.color.copy(this.moon ? C('#9db4e0') : sunC); this.sun.intensity = this.moon ? 1.0 * (1 - grey * .7) : 4.1 * ss(-.04, .22, a) * (1 - .93 * grey);
    this.hemi.color.copy(mix(low, top, .22)); this.hemi.groundColor.copy(mix(C('#10110f'), C('#99907a'), day)); this.hemi.color.lerp(C('#8d93b0'), 1 - day); this.hemi.groundColor.lerp(C('#4a443c'), 1 - day); this.hemi.intensity = 1.9 + 1.4 * day + .5 * grey * day;
    this.scene.fog.color.copy(low); this.scene.fog.density = { clear: .0008, cloudy: .0011, rain: .0022, storm: .0030, fog: .0105, snow: .0048 }[weather];
    this.u.top.value.copy(top); this.u.low.value.copy(low); this.u.sun.value.copy(s); this.u.glow.value.copy(sunC).multiplyScalar(ss(-.12, .02, a) * (1 - grey)); this.u.cover.value = cover;
    this.u.night.value = 1 - ss(-.14, .02, a); this.u.lit.value = this.lit0 = (.07 + .97 * day) * (weather === 'storm' ? .42 : 1);
    this.rain.visible = wet; this.snow.visible = weather === 'snow'; this.hemiBase = this.hemi.intensity; this.rain.material.uniforms.b.value = .4 + .6 * day;
    const W = this.w.u; W.night.value = Math.max(1 - ss(-.08, .10, a), weather === 'storm' ? .6 : wet ? .25 : 0); W.wet.value = wet ? 1 : 0; this.lying = weather === 'snow' ? 1 : 0; W.skyTop.value.copy(top); W.skyLow.value.copy(low); W.back.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * .05);   // light through leaves
  }
  update(t, eye, dt = .016, bolt) {
    const W = this.w.u; W.snow.value += (this.lying - W.snow.value) * Math.min(1, dt * .5); if (W.snow.value < .004) W.snow.value = 0;
    if (this.weather === 'storm' && (this.nextBolt -= dt) < 0) { this.nextBolt = 5 + Math.random() * 11; this.flash = 1; bolt?.(Math.random()); }
    this.flash = Math.max(0, this.flash - dt * 2.6); this.hemi.intensity = this.hemiBase + (this.flash > .72 || (this.flash > .2 && this.flash < .5) ? 7 * this.flash : 0); this.u.lit.value = this.lit0 + this.flash * 1.4;
    this.u.time.value = t; this.w.u.time.value = t; this.rain.material.uniforms.eye.value.copy(eye);
    // move the shadow window in whole texels so edges do not crawl
    const tx = 2 * this.ext / this.sun.shadow.mapSize.x * 8, gx = Math.round(eye.x / tx) * tx, gz = Math.round(eye.z / tx) * tx, gy = this.w.height(gx, gz);
    this.sun.target.position.set(gx, gy, gz); this.sun.position.set(gx, gy, gz).addScaledVector(this.L, 320);
  }
}
