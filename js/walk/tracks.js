// Marks in the snow: two dark ruts in every lane that carries cars, lines of old footprints along the walks, and fresh prints behind
// people near you, which the falling snow fills again. The lanes and walks are the map's; where a wheel or a shoe went is illustrative.
import * as THREE from 'three';
const LIFE = 110, UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const NOISE = 'float th2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float tvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(th2(i), th2(i+vec2(1,0)), f.x), mix(th2(i+vec2(0,1)), th2(i+vec2(1,1)), f.x), f.y); }';
export class Tracks {
  // walks: [x0, z0, x1, z1] per piece of walk
  constructor(world, traffic, walks, low) { Object.assign(this, { w: world, T: traffic, walks, low }); this.group = new THREE.Group(); world.group.add(this.group); this.last = new Map(); this.n = 0; }
  build() {
    const W = this.w, p = [], q = [], I = [], xy = this.T.xy, adj = this.T.adj;
    const strip = (x0, z0, x1, z1, a, b, w, kind, lift) => {      // a, b: sideways directions at both ends, so that neighbours meet
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 4)), s0 = Math.random() * 400 | 0; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, sx = a[0] + (b[0] - a[0]) * t, sz = a[1] + (b[1] - a[1]) * t; for (const s of [-1, 1]) { const X = x + sx * w * s, Z = z + sz * w * s; p.push(X, W.ground(X, Z) + lift, Z); q.push(s * w, s0 + t * l, kind); } if (i) { const k = p.length / 3 - 4; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } };
    const dir = (a, b) => { const d = Math.hypot(xy[b][0] - xy[a][0], xy[b][1] - xy[a][1]) || 1; return [(xy[b][0] - xy[a][0]) / d, (xy[b][1] - xy[a][1]) / d]; }, into = xy.map(() => []); adj.forEach((L, a) => L.forEach(e => into[e.b].push(a)));
    adj.forEach((L, a) => L.forEach(e => { const u = dir(a, e.b), side = (o) => { const m = o ? [(u[0] + o[0]) / 2, (u[1] + o[1]) / 2] : u, k = m[0] * u[0] + m[1] * u[1] || 1; return [-m[1] / k, m[0] / k]; }, best = (list, f) => { let b = null, B = .55; for (const v of list) { const o = f(v), c = o[0] * u[0] + o[1] * u[1]; if (c > B) { B = c; b = o; } } return b; };
      const s0 = side(best(into[a].filter(v => v !== e.b), v => dir(v, a))), s1 = side(best(adj[e.b].filter(v => v.b !== a).map(v => v.b), v => dir(e.b, v))), l = e.lane; strip(xy[a][0] + s0[0] * l, xy[a][1] + s0[1] * l, xy[e.b][0] + s1[0] * l, xy[e.b][1] + s1[1] * l, s0, s1, 1.25, e.cls ? 1 : .6, .035); }));
    for (const [x0, z0, x1, z1] of this.walks) { const l = Math.hypot(x1 - x0, z1 - z0); if (l < 1.5) continue; const s = [-(z1 - z0) / l, (x1 - x0) / l]; strip(x0, z0, x1, z1, s, s, .75, 2, .02); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('trk', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const mat = (vertex, body) => { const m = new THREE.MeshStandardMaterial({ roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uSnow = W.u.snow; s.uniforms.uTime = W.u.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK; varying vec3 vP;' + vertex[0]).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;' + vertex[1]); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK; varying vec3 vP; uniform float uSnow, uTime;' + NOISE).replace('#include <color_fragment>', body); }; m.customProgramCacheKey = () => 'track' + body.length; return m; };
    this.road = new THREE.Mesh(g, mat(['attribute vec3 trk;', 'vK = trk;'], `float far = length(vViewPosition), a = 0.; vec3 col = vec3(.17, .17, .175);
      if (vK.z < 1.5) { float sway = (tvn(vec2(vK.y * .035, 3.)) - .5) * .5, s2 = (tvn(vec2(vK.y * .05, 9.)) - .5) * .8, e = (tvn(vP.xz * 9.) - .5) * .05 + (tvn(vP.xz * .7) - .5) * .07, soft = .08 + far * .0012;
        float r1 = 1. - smoothstep(.13, .13 + soft, abs(abs(vK.x - sway * .5) - .76) + e), r2 = 1. - smoothstep(.09, .09 + soft, abs(abs(vK.x - s2 * .5) - .76) + e);
        float slush = (1. - smoothstep(.75, 1.2, abs(vK.x) + e * 2.)) * .30, tread = mix(1., .90 + .10 * smoothstep(.3, .7, abs(fract(vK.y * 7. + abs(vK.x) * 5.) - .5) * 2.), 1. - smoothstep(4., 11., far));
        float r = max(r1, r2 * .6) * (.62 + .38 * smoothstep(.25, .6, tvn(vP.xz * .6))) * tread; a = max(r * .86, slush) * min(1., vK.z); col = mix(vec3(.50, .51, .53), col, smoothstep(.25, .7, r)); }
      else { float near = 1. - smoothstep(18., 55., far), k = 0.; for (int i = 0; i < 3; i++) { float f = float(i), lane = (f - 1.) * .36 + (tvn(vec2(vK.y * .12, f * 7.)) - .5) * .34, c = floor(vK.y / .7 + f * .37), sd = mod(c, 2.) * 2. - 1.; vec2 o = vec2(vK.x - lane - sd * .10, (fract(vK.y / .7 + f * .37) - .5) * .7 + (th2(vec2(c, f)) - .5) * .12); float d = length(o / vec2(.062, .155)); k = max(k, (1. - smoothstep(.75, 1.1, d)) * step(.28, th2(vec2(c * .5, f + 4.)))); }
        a = mix(.10 * (1. - smoothstep(.4, .75, abs(vK.x))), k * .55, near); col = vec3(.46, .48, .53); }
      diffuseColor.rgb = col; diffuseColor.a = a * smoothstep(.25, .8, uSnow); if (diffuseColor.a < .01) discard;`)); this.road.receiveShadow = true; this.road.frustumCulled = false; this.road.renderOrder = 1; this.group.add(this.road);
    const N = this.N = this.low ? 260 : 700, f = new THREE.PlaneGeometry(.125, .31).rotateX(-Math.PI / 2); f.setAttribute('born', this.born = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(-1e4), 1));
    this.prints = new THREE.InstancedMesh(f, mat(['attribute float born; uniform float uTime;', `vK = vec3(uv * 2. - 1., 1. - clamp((uTime - born) / ${LIFE}., 0., 1.));`], `float w = mix(.78, .98, smoothstep(-.2, .5, vK.y)) - .22 * smoothstep(.25, 0., abs(vK.y + .12)); float d = max(length(vec2(vK.x / w, vK.y > 0. ? vK.y : vK.y * .98)), abs(vK.x) / w); diffuseColor.rgb = vec3(.44, .47, .53); diffuseColor.a = (1. - smoothstep(.72, .98, d)) * .62 * smoothstep(0., .35, vK.z) * smoothstep(.25, .8, uSnow); if (diffuseColor.a < .01) discard;`), N); this.prints.receiveShadow = true; this.prints.frustumCulled = false; this.prints.renderOrder = 2; M.makeScale(0, 0, 0); for (let i = 0; i < N; i++) this.prints.setMatrixAt(i, M); this.group.add(this.prints);
  }
  // walkers: { pos, yaw, speed } and so on
  update(time, P, walkers) {
    const s = this.w.u.snow.value; this.group.visible = s > .2; if (s <= .2) return; if (!this.road) this.build(); const W = this.w; let put = false;
    for (const c of walkers) {
      const x = c.pos.x, z = c.pos.z; if (Math.abs(x - P.x) > 32 || Math.abs(z - P.z) > 32) continue; let q = this.last.get(c); if (!q) this.last.set(c, q = { x, z, s: 1 }); const d = Math.hypot(x - q.x, z - q.z); if (d < (c.speed > 3 ? 1.15 : .66)) continue; q.x = x; q.z = z; q.s = -q.s; if (d > 2.5 || !(c.speed > .2) || W.dry?.(x, z, c.pos.y + 2)) continue;
      const g = W.stand(x, z); if (Math.abs(c.pos.y - g) > .12) continue; const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); P0.set(x + cs * .10 * q.s, g + .012, z - sn * .10 * q.s); this.prints.setMatrixAt(this.n, M.compose(P0, Q.setFromAxisAngle(UP, c.yaw + Math.PI + q.s * -.09), ONE)); this.born.setX(this.n, time); this.n = (this.n + 1) % this.N; put = true;
    }
    if (put) { this.prints.instanceMatrix.needsUpdate = true; this.born.needsUpdate = true; } if (this.last.size > 400) this.last.clear();
  }
}
const P0 = new THREE.Vector3();
