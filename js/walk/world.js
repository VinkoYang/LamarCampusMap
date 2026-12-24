// The 3D campus: ground, buildings, trees. Data from tools/build_walk.py.
// World frame: X = east, Y = up (NAVD88 metres), Z = -north.
import * as THREE from 'three';
import { buildBuildings } from './buildings.js';
import { buildStreets, placeCars, carAt } from './streets.js';
import { Solids } from './solid.js';
import { padAt, openPad } from './covered.js';
import { SEASON_GLSL, LAWN_GLSL } from './nature.js';

const RAD = Math.PI / 180;
export class World {
  constructor(data, tiers) {
    this.d = data; this.q = tiers; this.half = data.half;
    this.lng0 = data.origin[0]; this.lat0 = data.origin[1];
    const p = this.lat0 * RAD, s = 1 - 0.00669438 * Math.sin(p) ** 2;
    this.mx = 6378137 / Math.sqrt(s) * Math.cos(p) * RAD;
    this.my = 6378137 * (1 - 0.00669438) / s ** 1.5 * RAD;
    this.group = new THREE.Group(); this.solid = new Solids(); this.movers = [];
    this.u = { night: { value: 0 }, wet: { value: 0 }, skyTop: { value: new THREE.Color() }, skyLow: { value: new THREE.Color() }, time: { value: 0 }, back: { value: new THREE.Color() }, snow: { value: 0 }, season: { value: 1 }, wind: { value: .3 }, windDir: { value: .4 }, rain: { value: 0 }, flap: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color(0) } };
  }
  // any lit material can take a snow cover on faces that look up
  snowy(m) {
    m.onBeforeCompile = s => { s.uniforms.uSnow = this.u.snow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .87, .92), uSnow * smoothstep(.45, .8, (vec4(normal, 0.) * viewMatrix).y));'); };
  }
  setStreets(head, buf) { buildStreets(this, head, buf); }
  toXZ([lng, lat]) { return [(lng - this.lng0) * this.mx, -(lat - this.lat0) * this.my]; }
  toLngLat(x, z) { return [this.lng0 + x / this.mx, this.lat0 - z / this.my]; }

  // ── ground ──
  setTerrain(buf) {
    this.h = new Int16Array(buf); this.n = this.d.terrain.n; this.step = this.d.terrain.step;
  }
  height(x, z) {
    const n = this.n, u = Math.min(n - 1.001, Math.max(0, (x + this.half) / this.step)), v = Math.min(n - 1.001, Math.max(0, (z + this.half) / this.step));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.h, k = j * n + i;
    const nw = H[k], ne = H[k + 1], sw = H[k + n], se = H[k + n + 1];            // the same two triangles the ground mesh draws
    return (a + b < 1 ? nw + (ne - nw) * a + (sw - nw) * b : se + (sw - se) * (1 - a) + (ne - se) * (1 - b)) / 100;
  }
  buildGround(photo, surface) {
    const seg = 250, S = 2 * this.half; this.photo = photo;
    const g = new THREE.PlaneGeometry(S, S, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: photo, roughness: 1 });
    m.onBeforeCompile = s => {
      if (this.turfTop) s.uniforms.uTurf = { value: this.turfTop }; s.uniforms.surf = { value: surface }; Object.assign(s.uniforms, { uWet: this.u.wet, uSnow: this.u.snow, uSeason: this.u.season, uRain: this.u.rain, uTime: this.u.time, uTop: this.u.skyTop, uLow: this.u.skyLow });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D surf; uniform float uWet, uSnow, uSeason, uRain, uTime; uniform vec3 uTop, uLow; float gAsph, gPud, gRip; ${this.turfTop ? 'uniform sampler2D uTurf;' : ''}
${LAWN_GLSL}
        float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `
        vec3 far = texture2D(map, vMapUv).rgb; far = pow(far, vec3(1.25)) * .82;
        vec3 k = texture2D(surf, vMapUv).rgb; float rag = (vn(vW.xz * 3.1) - .5) * .30 + (vn(vW.xz * 17.) - .5) * .16; k = smoothstep(.36, .64, k + vec3(rag, -rag * .5, -rag * .5)); k /= max(k.r + k.g + k.b, .01);
        gAsph = k.g;
        float dist = length(vViewPosition), nearF = 1. - smoothstep(25., 130., dist), fine = 1. - smoothstep(5., 28., dist);
        vec2 q = vW.xz;
        float blades = mix(.5, vn(q * vec2(34., 27.)) * .6 + vn(q * 71.) * .4, fine);
        float patchy = vn(q * .55) * .5 + vn(q * 2.1) * .5;
        ${this.turfTop ? `float tl = dot(texture2D(uTurf, q * .9).rgb + texture2D(uTurf, vec2(q.y, -q.x) * .37 + .3).rgb, vec3(.35, .55, .10)) / .235; tl = mix(1., .16 + .78 * tl, 1. - smoothstep(18., 70., dist));` : 'float tl = .55 + .9 * blades;'}
        vec3 grass = lawnCol(far, patchy, tl, uSeason);
        float grit = mix(.5, vn(q * 60.) * .5 + vn(q * 130.) * .5, fine);
        vec3 asph = vec3(.115, .113, .11) * (.7 + .6 * grit) * (.88 + .24 * vn(q * .4));
        vec2 jt = abs(fract(q / 1.6) - .5); float joint = smoothstep(.485, .497, max(jt.x, jt.y)) * fine * .35;
        vec3 conc = vec3(.46, .44, .40) * (.86 + .28 * grit) * (.9 + .2 * vn(q * .7)) * (1. - joint);
        vec3 nearC = grass * k.r + asph * k.g + conc * k.b;
        float sat = max(max(far.r, far.g), far.b) - min(min(far.r, far.g), far.b);
        float keep = mix(.42, .85, smoothstep(.10, .22, sat) * (1. - k.r)) * (1. - k.r);   // painted courts, track and turf keep the photo's colour
        diffuseColor.rgb = mix(far, mix(nearC, far * (.75 + .5 * mix(grit, blades, k.r)), keep), nearF);
        diffuseColor.rgb *= 1. - .42 * uWet * (1. - .5 * k.r);
        // standing water in low spots of the pavement, with rings from the drops
        float pn = vn(q * .085) * .55 + vn(q * .33) * .3 + vn(q * 1.7) * .15;
        gPud = uWet < .02 ? 0. : smoothstep(.71 - .13 * uWet, .75 - .13 * uWet, pn) * smoothstep(.3, .7, uWet) * (gAsph + .8 * k.b) * (1. - k.r) * (1. - uSnow);
        diffuseColor.rgb *= 1. - .55 * gPud; gRip = 0.;
        if (gPud > .01 && uRain > .01) for (int l = 0; l < 2; l++) {
          float cs = .26 + .13 * float(l); vec2 c = q / cs + float(l) * 7.3, id = floor(c); float ph = uTime * (1.3 - .25 * float(l)) + h2(id + 3.1 * float(l)) * 11., t = fract(ph);
          float on = step(h2(id + floor(ph) * 1.7), uRain * 1.1); vec2 o = vec2(h2(id + floor(ph) * 2.3), h2(id - floor(ph) * 1.3)) * .5 + .25;
          float r = length(fract(c) - o) * cs, x = r - t * cs * .55; gRip += on * exp(-x * x * 9000.) * (1. - t) * (1. - t);
        }
        gRip *= fine;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .85, .90) * (.92 + .12 * vn(q * .8)), uSnow * smoothstep(.12, .42, vn(q * .6) * .5 + vn(q * 4.) * .3 + .2));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(1., .28, uWet * gAsph), .04, gPud);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uWet > .02 && gPud < .99) { float ct = clamp(dot(normalize(vViewPosition), normal), 0., 1.); totalEmissiveRadiance += uLow * uWet * gAsph * pow(1. - ct, 5.) * .06; }`)
        // standing water shows the sky itself, by the angle you look at it, and is never brighter than the sky
        .replace('#include <opaque_fragment>', `if (gPud > .01) { float ct = clamp(dot(normalize(vViewPosition), normal), 0., 1.), fr = .04 + .96 * pow(1. - ct, 5.); vec3 sk = mix(uLow, uTop, smoothstep(.1, .8, ct)) * (.8 - .55 * min(1., uRain * 2.));   // rain cloud is darker than the haze colour
          vec3 wt = reflectedLight.indirectDiffuse * .35 + reflectedLight.directDiffuse * .4 + sk * min(1., fr * .85 + gRip * .35) + min(reflectedLight.directSpecular, vec3(1.2)); outgoingLight = mix(outgoingLight, wt, gPud); }
        #include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.group.add(mesh);
    // land beyond the surveyed square, seen through haze
    const o = new THREE.Mesh(new THREE.RingGeometry(this.half * 1.0, 6000, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8d9070 }));
    const ring = new THREE.Shape([[-6000, -6000], [6000, -6000], [6000, 6000], [-6000, 6000]].map(a => new THREE.Vector2(...a)));
    const c = this.half - 1; ring.holes.push(new THREE.Path([[-c, -c], [-c, c], [c, c], [c, -c]].map(a => new THREE.Vector2(...a))));
    o.geometry.dispose(); o.geometry = new THREE.ShapeGeometry(ring).rotateX(-Math.PI / 2); o.position.y = this.height(0, 0) - 1.5;
    this.group.add(o);
  }

  // ── buildings ──
  buildBuildings() {
    buildBuildings(this);
  }
  hash() {
    // 25 m hash for walking into walls and for "what am I looking at"
    this.cell = new Map();
    for (const b of this.b) for (let i = Math.floor(b.box[0] / 25); i <= Math.floor(b.box[2] / 25); i++) for (let j = Math.floor(b.box[1] / 25); j <= Math.floor(b.box[3] / 25); j++) {
      const k = i * 4096 + j; (this.cell.get(k) || this.cell.set(k, []).get(k)).push(b);
    }
  }
  at(x, z, pad = 0) {               // building at a point; pad = body radius
    const y = -z, L = this.cell.get(Math.floor(x / 25) * 4096 + Math.floor(y / 25));
    const near = pad ? new Set([...(L || []), ...[[pad, 0], [-pad, 0], [0, pad], [0, -pad]].flatMap(([a, c]) => this.cell.get(Math.floor((x + a) / 25) * 4096 + Math.floor((y + c) / 25)) || [])]) : L || [];
    for (const b of near) {
      if (x < b.box[0] - pad || x > b.box[2] + pad || y < b.box[1] - pad || y > b.box[3] + pad) continue;
      if (inRing(b.ring, x, y) && !b.holes.some(h => inRing(h, x, y))) return b;
      if (pad && [b.ring, ...b.holes].some(r => ringDist(r, x, y) < pad)) return b;
    }
    return null;
  }
  stand(x, z) { return Math.max(this.height(x, z), padAt(this, x, -z)); }      // the ground or a raised entrance
  under(x, z, y) { for (const r of this.roofs || []) { const l = Math.hypot(r.dx, r.dz) || 1, a = x - r.x, b = z - r.z, u = (a * r.dx + b * r.dz) / l; if (u > -r.e && u < l + r.e && Math.abs(a * r.dz - b * r.dx) / l < r.h && (y === undefined || y < r.top)) return r; } return null; }
  // the surface under your feet: the ground, or a footbridge if you are already up on it
  floor(x, z, y) {
    const g = this.stand(x, z); for (const d of this.decks || []) { const vx = d.b[0] - d.a[0], vz = d.b[2] - d.a[2], l = vx * vx + vz * vz, t = ((x - d.a[0]) * vx + (z - d.a[2]) * vz) / l; if (t < -.01 || t > 1.01) continue; if (Math.abs((x - d.a[0]) * vz - (z - d.a[2]) * vx) / Math.sqrt(l) > d.w / 2) continue; const h = d.a[1] + (d.b[1] - d.a[1]) * t; if (h > g - .2 && y > h - .9) return h; }
    return g;
  }
  setLawn(img) {                     // small copy of the surface map, to know where grass is
    const c = document.createElement('canvas'), n = this.lawnN = 2000; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, L = this.lawn = new Uint8Array(n * n), A = this.tar = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { L[i] = d[4 * i]; A[i] = d[4 * i + 1]; }
  }
  pave(f, len) { const n = this.lawnN; if (!this.lawn) return; for (let u = 0; u <= len; u += .5) { const [[x, y], h] = f(u); for (let a = -h; a <= h; a += .5) for (let b = -h; b <= h; b += .5) { const i = (x + a + this.half) | 0, j = n - 1 - ((-y + b + this.half) | 0); if (i >= 0 && j >= 0 && i < n && j < n) this.lawn[j * n + i] = 0; } } }      // no grass here
  roadAt(x, z) { const n = this.lawnN, i = (x + this.half) | 0, j = n - 1 - ((z + this.half) | 0); return !!this.tar && i >= 0 && j >= 0 && i < n && j < n && this.tar[j * n + i] > 110; }
  grassAt(x, z) { if (!this.lawn) return false; const n = this.lawnN, i = (x + this.half) | 0, j = n - 1 - ((z + this.half) | 0); return i >= 0 && j >= 0 && i < n && j < n && this.lawn[j * n + i] > 170; }     // the bitmap is stored bottom row first
  edge(b, x, z) { return ringDist(b.ring, x, -z); }
  // y = height of the feet; me = the vehicle that is asking, if any
  blocked(x, z, y, pad = .26) { const b = this.at(x, z, .45); return Math.abs(x) > this.half - 60 || Math.abs(z) > this.half - 60 || (b && !b.open && !openPad(this, x, -z)) || !!carAt(this, x, z, .3) || !!this.solid.hit(x, z, pad, y) || this.mover(x, z, pad); }
  mover(x, z, pad) { for (const m of this.movers) { const a = x - m.x, b = z - m.z; if (Math.abs(a * m.ux + b * m.uz) < m.l + pad && Math.abs(a * m.uz - b * m.ux) < m.w + pad) return true; } return false; }
  // sideways shift nearest to `want` along (nx, nz) that is clear of posts and trunks; null if there is none
  shift(x, z, nx, nz, want, pad = .3, max = 2.4) { for (let k = 0; k <= max; k += .3) for (const s of k ? [1, -1] : [1]) { const o = want + k * s, X = x + nx * o, Z = z + nz * o; const b = this.at(X, Z); if (!this.solid.hit(X, Z, pad) && (!b || b.open || openPad(this, X, -Z))) return o; } return 0; }
  // lateral offset for someone following a line: looks a little ahead so the step aside comes before the post
  dodge(x, z, ux, uz, want, ahead, pad = .3) { let best = want; for (const d of [ahead, ahead * .5, 0]) { const o = this.shift(x + ux * d, z + uz * d, -uz, ux, want, pad); if (Math.abs(o - want) > Math.abs(best - want)) best = o; } return best; }
  lookAt(o, dir, max) {             // first building along a view ray
    for (let t = 2; t < max; t += t < 40 ? 1 : 2.5) {
      const x = o.x + dir.x * t, z = o.z + dir.z * t, y = o.y + dir.y * t;
      if (y < this.height(x, z) - .5) return null;
      const b = this.at(x, z); if (b && y < b.g + b.top + 1) return b;
    }
    return null;
  }

  // ── trees ──
  buildTrees(buf) {
    const T = new Uint16Array(buf), n = T.length / 4, t = this.trees = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) {
      const x = T[4 * i] / 20 - this.half, z = T[4 * i + 1] / 20 - this.half;
      t.set([x, this.height(x, z), z, T[4 * i + 2] / 100, T[4 * i + 3] / 100], 5 * i);
    }
    this.nt = n; for (let i = 0; i < n; i++) { const x = t[5 * i], z = t[5 * i + 2]; if (Math.abs(x) < 520 && Math.abs(z) < 760) this.solid.round(x, z, (.1 + t[5 * i + 3] * .0125) * 1.25); }
    const tex = leafTexture(this.q.low ? 256 : 512);
    const leaf = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, alphaToCoverage: true });
    leaf.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: this.u.time, uBack: this.u.back, uSnow: this.u.snow, uSeason: this.u.season, uWind: this.u.wind });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind; varying vec3 vIn; varying vec3 vTint;\n' + LEAF_GLSL)
        .replace('#include <begin_vertex>', `vec3 transformed = position * leafOn(); vIn = position; vTint = leafTint();
          float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5; transformed.xz += vec2(sin(uTime * 1.3 + ph + position.y * 3.), cos(uTime * 1.1 + ph + position.x * 3.)) * .014 * (position.y + 1.) * (.6 + 1.6 * uWind) + vec2(sin(uTime * 3.7 + position.x * 21.), cos(uTime * 4.1 + position.z * 19.)) * (.002 + .010 * uWind); if (transformed.x * transformed.x + transformed.z * transformed.z < 1e-9) transformed = vec3(0.);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn, vTint; uniform vec3 uBack; uniform float uSnow;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1.15, .55) * uBack * smoothstep(.45, 1., length(vIn));')
        .replace('#include <alphatest_fragment>', `vec2 tx = vMapUv * vec2(textureSize(map, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
          diffuseColor.a = clamp((diffuseColor.a * (1. + lod * .20) - .45) / max(fwidth(diffuseColor.a), .0001) + .5, 0., 1.); if (diffuseColor.a < .5) discard;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint * mix(.34, 1.12, smoothstep(.30, 1.0, length(vIn))) * mix(.72, 1.08, smoothstep(-.6, .7, vIn.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .83, .88), uSnow * smoothstep(.15, .8, vIn.y) * .75);');
    };
    const wood = new THREE.MeshLambertMaterial({ color: 0xffffff }), bark = this.bark;
    wood.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB, vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = (instanceMatrix * vec4(position, 1.)).xyz; vBn = abs(normalize(mat3(instanceMatrix) * normal));');
      if (bark) s.uniforms.uBark = { value: bark };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vB, vBn; ${bark ? 'uniform sampler2D uBark;' : ''} float wh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float wn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(wh(i), wh(i+vec3(1,0,0)), f.x), mix(wh(i+vec3(0,1,0)), wh(i+vec3(1,1,0)), f.x), f.y), mix(mix(wh(i+vec3(0,0,1)), wh(i+vec3(1,0,1)), f.x), mix(wh(i+vec3(0,1,1)), wh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', bark ? '#include <color_fragment>\nvec3 bw = pow(vBn, vec3(3.)); bw /= bw.x + bw.y + bw.z; diffuseColor.rgb = (texture2D(uBark, vB.zy * vec2(1.5, .8)).rgb * bw.x + texture2D(uBark, vB.xy * vec2(1.5, .8)).rgb * bw.z + texture2D(uBark, vB.xz * 1.3).rgb * bw.y) * vec3(3.1, 3.2, 3.3) * (.7 + .6 * wn(vB * 1.7));' : '#include <color_fragment>\ndiffuseColor.rgb *= vec3(.205, .165, .133) * (.45 + .75 * smoothstep(.25, .7, wn(vB * vec3(26., 5., 26.))) * (.6 + .6 * wn(vB * 3.)));');
    };
    const near = this.q.low ? 260 : 900;
    const mk = (g, m, c, sh) => { const o = new THREE.InstancedMesh(g, m, c); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = !this.q.low && sh; o.count = 0; this.group.add(o); return o; };
    this.nearLeaf = mk(crown(this.q.low ? 130 : 330, .235), leaf, near, true); { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5, side: THREE.DoubleSide }); d.onBeforeCompile = s => { s.uniforms.uSeason = this.u.season; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LEAF_GLSL).replace('#include <begin_vertex>', 'vec3 transformed = position * leafOn();'); }; this.nearLeaf.customDepthMaterial = d; }
    this.farLeaf = mk(crown(this.q.low ? 24 : 48, .46), leaf, n, false);
    this.trunk = mk(new THREE.CylinderGeometry(.62, 1, 1, 9, 3, true).translate(0, .5, 0), wood, near, true);
    { const q = this.trunk.geometry.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < .1) { q.setX(i, q.getX(i) * 1.45); q.setZ(i, q.getZ(i) * 1.45); } }
    this.limbs = mk(limbs(), wood, near, true);
    for (const m of [this.nearLeaf, this.farLeaf]) { m.setColorAt(0, new THREE.Color()); m.geometry.setAttribute('kind', m.kind = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 2), 2)); }
  }
  // how thick trunk i is at this height above the ground
  trunkR(i, up) { const h = this.trees[5 * i + 3], w = .1 + h * .0125, L = h * .7, u = Math.min(1, up / L); return w * (u < 1 / 3 ? 1.45 - 1.73 * u : 1 - .38 * u); }
  // 0 evergreen (live oak), 1 turns colour and thins out, 2 the few that stand nearly bare in winter, 3 pine. Species are not surveyed.
  kindOfTree(i) { const h = this.trees[5 * i + 3], r = this.trees[5 * i + 4], q = (i * .754877) % 1; return h / r > 4.2 && h > 11 ? 3 : q < .74 ? 0 : q < .96 ? 1 : 2; }
  placeTrees(x, z, force) {
    if (!force && this.tp && Math.hypot(x - this.tp[0], z - this.tp[1]) < 12) return;
    this.tp = [x, z]; placeCars(this, x, z);
    const t = this.trees, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const R1 = this.q.low ? 65 : 130, R2 = this.q.low ? 480 : 1600, cap = this.nearLeaf.instanceMatrix.count; let a = 0, f = 0, l = 0;
    for (let i = 0; i < this.nt; i++) {
      const o = 5 * i, tx = t[o], ty = t[o + 1], tz = t[o + 2], h = t[o + 3], r = t[o + 4], d = Math.hypot(tx - x, tz - z);
      if (d > R2) continue;
      const rnd = (i * .754877) % 1, tall = h / r > 4.2 && h > 11;     // tall and narrow: drawn like a pine
      const half = Math.min(h * (tall ? .32 : .37), r * 1.7), isNear = d < R1 && a < cap;
      Q.setFromAxisAngle(up, rnd * 6.28); P.set(tx, ty + h - half * .96, tz); S.set(r * 1.05, half, r * 1.05); M.compose(P, Q, S);
      if (tall) C.setRGB(.40 + rnd * .1, .52 + rnd * .1, .50); else C.setRGB(.58 + rnd * .24, .60 + rnd * .16, .56 + rnd * .16);
      const kind = this.kindOfTree(i);
      if (isNear) {
        this.limbs.setMatrixAt(a, M); this.nearLeaf.setMatrixAt(l, M); this.nearLeaf.kind.setXY(l, kind, (rnd * 7) % 1); this.nearLeaf.setColorAt(l++, C);
        const w = .1 + h * .0125; P.set(tx, ty - .1, tz); S.set(w, h - half * .8, w); M.compose(P, Q, S); this.trunk.setMatrixAt(a++, M);
      } else { this.farLeaf.setMatrixAt(f, M); this.farLeaf.kind.setXY(f, kind, (rnd * 7) % 1); this.farLeaf.setColorAt(f++, C); }
    }
    this.nearLeaf.count = l; this.limbs.count = this.trunk.count = a; this.limbs.instanceMatrix.needsUpdate = true; this.farLeaf.count = f;
    for (const m of [this.nearLeaf, this.farLeaf]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.kind.needsUpdate = true; }
    this.trunk.instanceMatrix.needsUpdate = true;
  }
}

export function inRing(r, x, y) {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
}
function ringDist(r, x, y) {
  let m = 1e9;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], t = Math.max(0, Math.min(1, ((x - r[i]) * dx + (y - r[i + 1]) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - r[i] - t * dx, y - r[i + 1] - t * dy));
  }
  return m;
}
// how full the crowns are and what colour, by season and kind of tree; the few bare ones keep a wisp so near and far agree
const LEAF_GLSL = `attribute float card; attribute vec2 kind; uniform float uSeason;\n${SEASON_GLSL}
  float leafOn(){ vec4 w = seasonW(uSeason + (kind.y - .5) * .25); float d = kind.x < .5 ? dot(w, vec4(.95, 1., .93, .84)) : kind.x < 1.5 ? dot(w, vec4(.80, 1., .74, .36)) : kind.x < 2.5 ? dot(w, vec4(.66, 1., .52, .05)) : dot(w, vec4(1., 1., .97, .93)); return card < d ? 1. : 0.; }
  vec3 leafTint(){ vec4 w = seasonW(uSeason + (kind.y - .5) * .25); if (kind.x < .5) return vec3(1.10, 1.14, .98) * w.x + vec3(1.) * w.y + vec3(1.02, .96, .92) * w.z + vec3(.90, .84, .86) * w.w; if (kind.x > 2.5) return mix(vec3(1.), vec3(.88, .88, .92), w.w);
    vec3 fall = mix(vec3(2.5, 1.30, .50), vec3(2.3, .86, .52), kind.y); return vec3(1.22, 1.30, .85) * w.x + vec3(1.02, 1.04, .95) * w.y + fall * w.z + vec3(1.75, .98, .58) * w.w; }`;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function crown(n, size) {           // leaf cards on a cluster of lobes inside radius 1; light wraps the whole crown
  const p = [], nn = [], uv = [], ix = [], cd = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), lobes = [[0, .28, 0, .62]];
  for (let i = 0; i < 9; i++) { const f = i * 2.39996 + rnd() * .5, y = -.38 + .95 * ((i * .618) % 1), q = .58 * Math.sqrt(Math.max(.1, 1 - y * y)); lobes.push([Math.cos(f) * q, y, Math.sin(f) * q, .30 + .14 * rnd()]); }
  for (let i = 0; i < n; i++) {
    const L = lobes[i % lobes.length], y = 1 - 2 * rnd(), f = rnd() * 6.283, q = Math.sqrt(1 - y * y);
    d.set(Math.cos(f) * q, y * .85 + .15, Math.sin(f) * q); c.set(L[0], L[1], L[2]).addScaledVector(d, L[3] * (.75 + .3 * rnd()));
    a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); b.crossVectors(a, d).normalize(); a.crossVectors(b, d).normalize().lerp(d, (rnd() - .5) * 1.1).normalize();
    const s = size * (.7 + .6 * rnd()), k = p.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const P = c.clone().addScaledVector(a, u * s).addScaledVector(b, v * s); p.push(P.x, P.y, P.z);
      P.normalize().multiplyScalar(.6).addScaledVector(d, .6); P.y += .3; P.normalize(); nn.push(P.x, P.y, P.z); uv.push(u * .5 + .5, v * .5 + .5); cd.push(((i * .618034) % 1) * .999);
    }
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('card', new THREE.Float32BufferAttribute(cd, 1)); g.setIndex(ix); return g;
}
function limbs() {                    // bent branches from the top of the trunk into the crown, in crown units
  const p = [], ix = [], P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  const limb = (a, b, c, r0, r1) => { const n = 5, m = 5, k = p.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t, r = r0 + (r1 - r0) * t; P.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(b, 2 * s * t).addScaledVector(c, t * t); T.copy(b).sub(a).multiplyScalar(s).addScaledVector(c, t).addScaledVector(b, -t).normalize(); U.set(T.y, -T.x, .13).cross(T).normalize(); V.crossVectors(T, U);
      for (let j = 0; j < m; j++) { const f = j / m * 6.283; p.push(P.x + (U.x * Math.cos(f) + V.x * Math.sin(f)) * r, P.y + (U.y * Math.cos(f) + V.y * Math.sin(f)) * r * 1.4, P.z + (U.z * Math.cos(f) + V.z * Math.sin(f)) * r); if (i < n) { const g = (j + 1) % m, q = k + i * m; ix.push(q + j, q + m + g, q + g, q + j, q + m + j, q + m + g); } } } };
  const A = new THREE.Vector3(0, -1.0, 0);
  for (let i = 0; i < 7; i++) { const f = i * 2.39996, y = -.1 + .55 * ((i * .618) % 1), q = .62; const B = new THREE.Vector3(Math.cos(f) * q * .45, -.62 + y * .3, Math.sin(f) * q * .45), C = new THREE.Vector3(Math.cos(f) * q, y, Math.sin(f) * q); limb(A, B, C, .042, .012);
    const D = B.clone().lerp(C, .4), E = new THREE.Vector3(Math.cos(f + .8) * .75, y + .1, Math.sin(f + .8) * .75); limb(D, D.clone().lerp(E, .5).add(new THREE.Vector3(0, .06, 0)), E, .018, .007); }
  limb(A, new THREE.Vector3(.05, -.3, .04), new THREE.Vector3(-.03, .55, .02), .045, .01);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function leafTexture(S) {            // sprays of small leaves on twigs
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 512;
  g.fillStyle = 'rgba(70,86,40,0.004)'; g.fillRect(0, 0, S, S); g.scale(k, k);
  for (let i = 0; i < 190; i++) {
    const a = rnd() * 6.283, r = Math.pow(rnd(), .62) * 205, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, f = a + (rnd() - .5) * 2.2, len = 24 + rnd() * 22, L = 62 + rnd() * 52;
    g.strokeStyle = 'rgba(70,58,40,.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(f) * len, y + Math.sin(f) * len); g.stroke();
    for (let j = 0; j < 11; j++) { const t = (j + .6) / 11, side = j % 2 ? 1 : -1, l = L * (.82 + rnd() * .4); g.save(); g.translate(x + Math.cos(f) * len * t, y + Math.sin(f) * len * t); g.rotate(f + side * (.75 + rnd() * .5)); g.fillStyle = `rgb(${l * 1.12 | 0},${l * 1.42 | 0},${l * .62 | 0})`; g.beginPath(); g.ellipse(5, 0, 6 + rnd() * 2.2, 2.4 + rnd(), 0, 0, 6.283); g.fill(); g.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
