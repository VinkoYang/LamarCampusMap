// The 3D campus: ground, buildings, trees. Data from tools/build_walk.py.
// World frame: X = east, Y = up (NAVD88 metres), Z = -north.
import * as THREE from 'three';
import { buildBuildings } from './buildings.js';
import { buildStreets, placeCars, parkCars, carAt } from './streets.js';
import { Solids } from './solid.js';
import { padAt, openPad, rampAt } from './covered.js';
import { SEASON_GLSL, LAWN_GLSL } from './nature.js';
import { Trees } from './trees.js';
import { Surface } from './surface.js';
import { PALE } from './tone.js';

const RAD = Math.PI / 180;
// ground the aerial photo cannot show, under a porch roof: centre x, y, direction, half length, half width. Front porch, terrace and court of Setzer; its west porch; plaza at the south gate of the Montagne Center (concrete; the photo has a red object and its shadow there)
const PAVED = [[-32.9, 356.5, .4067, .9135, 15.7, 10.5], [-134.6, 393.9, -.449, -.8935, 11.4, 6.9], [340.65, 329.5, 1, 0, 10.85, 20]];
export class World {
  constructor(data, tiers) {
    this.d = data; this.q = tiers; this.half = data.half;
    this.lng0 = data.origin[0]; this.lat0 = data.origin[1];
    const p = this.lat0 * RAD, s = 1 - 0.00669438 * Math.sin(p) ** 2;
    this.mx = 6378137 / Math.sqrt(s) * Math.cos(p) * RAD;
    this.my = 6378137 * (1 - 0.00669438) / s ** 1.5 * RAD;
    this.group = new THREE.Group(); this.solid = new Solids(); this.movers = [];
    this.u = { night: { value: 0 }, hour: { value: 12 }, wet: { value: 0 }, skyTop: { value: new THREE.Color() }, skyLow: { value: new THREE.Color() }, time: { value: 0 }, back: { value: new THREE.Color() }, snow: { value: 0 }, season: { value: 1 }, wind: { value: .3 }, windDir: { value: .4 }, rain: { value: 0 }, flap: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color(0) } };
  }
  // any lit material can take a snow cover on faces that look up
  snowy(m) {
    m.onBeforeCompile = s => { s.uniforms.uSnow = this.u.snow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .87, .92), uSnow * smoothstep(.45, .8, (vec4(normal, 0.) * viewMatrix).y));'); };
  }
  setStreets(head, buf) { this.slabs = new Surface(this); buildStreets(this, head, buf); }
  toXZ([lng, lat]) { return [(lng - this.lng0) * this.mx, -(lat - this.lat0) * this.my]; }
  toLngLat(x, z) { return [this.lng0 + x / this.mx, this.lat0 - z / this.my]; }

  // ── ground ──
  setTerrain(buf) {
    this.h = new Int16Array(buf); this.n = this.d.terrain.n; this.step = this.d.terrain.step; this.patches = []; lakePatch(this);
  }
  height(x, z) {
    for (const p of this.patches) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) { const u = (x - p.x0) / p.s, v = (z - p.z0) / p.s, i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * p.w + i, H = p.h; return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + p.w] - H[k]) * b : H[k + p.w + 1] + (H[k + p.w] - H[k + p.w + 1]) * (1 - a) + (H[k + 1] - H[k + p.w + 1]) * (1 - b); }
    const n = this.n, u = Math.min(n - 1.001, Math.max(0, (x + this.half) / this.step)), v = Math.min(n - 1.001, Math.max(0, (z + this.half) / this.step));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.h, k = j * n + i;
    const nw = H[k], ne = H[k + 1], sw = H[k + n], se = H[k + n + 1];            // the same two triangles the ground mesh draws
    return (a + b < 1 ? nw + (ne - nw) * a + (sw - nw) * b : se + (sw - se) * (1 - a) + (ne - se) * (1 - b)) / 100;
  }
  // finer ground where the 8 m grid is too coarse: leave a hole in the big mesh and lay the patch in
  cut(g) {
    const P = [...g.attributes.position.array], N = [...g.attributes.normal.array], U = [...g.attributes.uv.array], X = g.index.array, I = [], S = 2 * this.half;
    for (let k = 0; k < X.length; k += 3) { const cx = (P[3 * X[k]] + P[3 * X[k + 1]] + P[3 * X[k + 2]]) / 3, cz = (P[3 * X[k] + 2] + P[3 * X[k + 1] + 2] + P[3 * X[k + 2] + 2]) / 3; if (!this.patches.some(p => cx > p.x0 && cx < p.x1 && cz > p.z0 && cz < p.z1)) I.push(X[k], X[k + 1], X[k + 2]); }
    for (const p of this.patches) { const b = P.length / 3, hh = (p.x1 - p.x0) / p.s; for (let j = 0; j * p.s <= p.z1 - p.z0; j++) for (let i = 0; i <= hh; i++) { const x = p.x0 + i * p.s, z = p.z0 + j * p.s, H = (a, c) => p.h[Math.max(0, Math.min(p.h.length / p.w - 1, c)) * p.w + Math.max(0, Math.min(p.w - 1, a))], n = new THREE.Vector3(H(i - 1, j) - H(i + 1, j), 2 * p.s, H(i, j - 1) - H(i, j + 1)).normalize(); P.push(x, p.h[j * p.w + i], z); N.push(n.x, n.y, n.z); U.push((x + this.half) / S, 1 - (z + this.half) / S); if (i && j) { const q = b + j * p.w + i; I.push(q - p.w - 1, q - 1, q - p.w, q - p.w, q - 1, q); } } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  }
  buildGround(photo, surface) {
    const seg = 250, S = 2 * this.half; this.photo = photo;
    const g = new THREE.PlaneGeometry(S, S, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); this.cut(g);
    const m = new THREE.MeshStandardMaterial({ map: photo, roughness: 1 });
    m.onBeforeCompile = s => {
      if (this.turfTop) s.uniforms.uTurf = { value: this.turfTop }; s.uniforms.surf = { value: surface }; Object.assign(s.uniforms, { uWet: this.u.wet, uSnow: this.u.snow, uSeason: this.u.season, uRain: this.u.rain, uTime: this.u.time, uTop: this.u.skyTop, uLow: this.u.skyLow });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D surf; uniform float uWet, uSnow, uSeason, uRain, uTime; uniform vec3 uTop, uLow; float gAsph, gPud, gRip; ${this.turfTop ? 'uniform sampler2D uTurf;' : ''}
${LAWN_GLSL}${PALE}
        float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `
        vec3 far = texture2D(map, vMapUv).rgb; far = pow(far, vec3(1.25)) * .82;
        vec3 k = texture2D(surf, vMapUv).rgb; float rag = (vn(vW.xz * 3.1) - .5) * .30 + (vn(vW.xz * 17.) - .5) * .16; ${PAVED.map(([x, y, ux, uy, l, w]) => `{ vec2 pq = vec2(vW.x - (${x.toFixed(2)}), -vW.z - (${y.toFixed(2)})), pe = abs(vec2(dot(pq, vec2(${ux}, ${uy})), dot(pq, vec2(${uy}, ${-ux})))) - vec2(${l.toFixed(2)}, ${w.toFixed(2)}); float pv = smoothstep(.25, -.25, max(pe.x, pe.y)); k = mix(k, vec3(0., 0., 1.), pv); far = mix(far, vec3(.40, .385, .355), pv); }`).join('')} k = smoothstep(.36, .64, k + vec3(rag, -rag * .5, -rag * .5)); k /= max(k.r + k.g + k.b, .01);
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
        diffuseColor.rgb = paleGround(diffuseColor.rgb); diffuseColor.rgb *= 1. - .42 * uWet * (1. - .5 * k.r);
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
  // building at a point; pad = body radius. Asked a hundred thousand times while the campus loads, so it makes nothing that has to be thrown away again
  at(x, z, pad = 0) {
    const y = -z, k = Math.floor(x / 25) * 4096 + Math.floor(y / 25), b = among(this.cell.get(k), x, y, pad); if (b || !pad) return b;
    const e = Math.floor((x + pad) / 25) * 4096 + Math.floor(y / 25), w = Math.floor((x - pad) / 25) * 4096 + Math.floor(y / 25), n = Math.floor(x / 25) * 4096 + Math.floor((y + pad) / 25), s = Math.floor(x / 25) * 4096 + Math.floor((y - pad) / 25);
    return (e !== k && among(this.cell.get(e), x, y, pad)) || (w !== k && among(this.cell.get(w), x, y, pad)) || (n !== k && among(this.cell.get(n), x, y, pad)) || (s !== k && among(this.cell.get(s), x, y, pad)) || null;
  }
  ground(x, z) { const g = this.height(x, z); return this.slabs ? this.slabs.y(x, z, g) : g; }      // the terrain or the paving laid on it
  stand(x, z) { return Math.max(this.ground(x, z), padAt(this, x, -z), rampAt(this, x, z)); }      // the ground, a raised entrance or its ramp
  // underside of the lowest roof above height y: covered walks, porches and canopies; null under the open sky
  lid(x, z, y) {
    let h = null; for (const r of this.roofs || []) { const l = Math.hypot(r.dx, r.dz) || 1, a = x - r.x, b = z - r.z, u = (a * r.dx + b * r.dz) / l; if (u > -r.e && u < l + r.e && Math.abs(a * r.dz - b * r.dx) / l < r.h && r.top - .4 > y && (h === null || r.top - .4 < h)) h = r.top - .4; }
    for (const c of this.canopies || []) { if (c.y0 <= y || (h !== null && c.y0 >= h)) continue; const q = c.r, b = c.bb ||= [0, 1].flatMap(i => { const v = q.flat().filter((_, k) => k % 2 === i); return [Math.min(...v), Math.max(...v)]; }), Y = -z; if (x < b[0] || x > b[1] || Y < b[2] || Y > b[3]) continue; const f = c.f ||= q.flat(); let n = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > Y) !== (f[j + 1] > Y) && x < (f[j] - f[i]) * (Y - f[i + 1]) / (f[j + 1] - f[i + 1]) + f[i]) n = !n; if (n) h = c.y0; }
    return h;
  }
  under(x, z, y) { for (const r of this.roofs || []) { const l = Math.hypot(r.dx, r.dz) || 1, a = x - r.x, b = z - r.z, u = (a * r.dx + b * r.dz) / l; if (u > -r.e && u < l + r.e && Math.abs(a * r.dz - b * r.dx) / l < r.h && (y === undefined || y < r.top)) return r; } return null; }
  // the surface under your feet: the ground, or a footbridge if you are already up on it
  // walk: someone of the crowd, who keeps off the seats of the stadium
  floor(x, z, y, walk) {
    const g = this.stand(x, z); for (const d of this.decks || []) { if (walk && d.seats) continue; const vx = d.b[0] - d.a[0], vz = d.b[2] - d.a[2], l = vx * vx + vz * vz, t = ((x - d.a[0]) * vx + (z - d.a[2]) * vz) / l; if (t < -.01 || t > 1.01) continue; if (Math.abs((x - d.a[0]) * vz - (z - d.a[2]) * vx) / Math.sqrt(l) > d.w / 2) continue; const h = d.a[1] + (d.b[1] - d.a[1]) * t; if (h > g - .2 && y > h - .9) return h; }
    return g;
  }
  // coming down from above: a seat of the stadium, not the ground below it
  top(x, z) { const g = this.stand(x, z); let h = g; for (const d of this.decks || []) if (d.seats) { const f = this.floor(x, z, d.b[1] + 1); if (f > h) h = f; } return h; }
  setLawn(img) {                     // small copy of the surface map, to know where grass is
    const c = document.createElement('canvas'), n = this.lawnN = 2000; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, L = this.lawn = new Uint8Array(n * n), A = this.tar = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { L[i] = d[4 * i]; A[i] = d[4 * i + 1]; }
    for (const [x, y, ux, uy, l, w] of PAVED) for (let u = -l; u <= l; u += .5) for (let v = -w; v <= w; v += .5) { const i = (x + ux * u + uy * v + this.half) | 0, j = n - 1 - ((this.half - (y + uy * u - ux * v)) | 0); L[j * n + i] = 0; }
  }
  pave(f, len) { const n = this.lawnN; if (!this.lawn) return; for (let u = 0; u <= len; u += .5) { const [[x, y], h] = f(u); for (let a = -h; a <= h; a += .5) for (let b = -h; b <= h; b += .5) { const i = (x + a + this.half) | 0, j = n - 1 - ((-y + b + this.half) | 0); if (i >= 0 && j >= 0 && i < n && j < n) this.lawn[j * n + i] = 0; } } }      // no grass here
  roadAt(x, z) { const n = this.lawnN, i = (x + this.half) | 0, j = n - 1 - ((z + this.half) | 0); return !!this.tar && i >= 0 && j >= 0 && i < n && j < n && this.tar[j * n + i] > 110; }
  grassAt(x, z) { if (!this.lawn) return false; const n = this.lawnN, i = (x + this.half) | 0, j = n - 1 - ((z + this.half) | 0); return i >= 0 && j >= 0 && i < n && j < n && this.lawn[j * n + i] > 170; }     // the bitmap is stored bottom row first
  onField(x, z, r = 0) { return (this.grounds || []).some(([cx, cy, c, s, l, w]) => { const a = x - cx, b = -z - cy; return Math.abs(a * c + b * s) < l + r && Math.abs(b * c - a * s) < w + r; }); }
  lawnAt(x, z, r = .5) { return !this.onField(x, z, 1) && this.grassAt(x, z) && this.grassAt(x + r, z) && this.grassAt(x - r, z) && this.grassAt(x, z + r) && this.grassAt(x, z - r); }     // room for a post beside a path, not on it
  // ── footways: nothing may stand on them ──
  setWalks(L) { const C = this.walkCells = new Map(); for (const s of L) { const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 4)), seen = new Set(); for (let i = 0; i <= n; i++) { const a = Math.floor((s[0] + (s[2] - s[0]) * i / n) / 8), b = Math.floor((s[1] + (s[3] - s[1]) * i / n) / 8); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (a + u) * 4096 + b + v; if (!seen.has(k)) { seen.add(k); (C.get(k) || C.set(k, []).get(k)).push(s); } } } } }
  walkDist(x, z) { let m = 99; for (const [ax, az, bx, bz] of this.walkCells?.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return m; }
  onWalk(x, z, r = 0) { const d = this.walkDist(x, z); return d < 1.35 + r || (d < 3.4 && !this.grassAt(x, z)); }
  // the closest patch of lawn beside the paving, or null
  aside(x, z, r = .6, max = 5) { for (let d = .4; d <= max; d += .4) for (let k = 0; k < 16; k++) { const a = k * .3927 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.lawnAt(X, Z, r) && !this.onWalk(X, Z, r - .3) && !this.at(X, Z, r) && !this.roadAt(X, Z)) return [X, Z]; } return null; }
  edge(b, x, z) { return ringDist(b.ring, x, -z); }
  wet(x, z) { return x > -216 && x < -126 && z > 396 && z < 512 && lakeDist(x, -z) < 0; }      // in the pond: no place to stand or walk
  // y = height of the feet; me = the vehicle that is asking, if any
  blocked(x, z, y, pad = .26) { const b = this.at(x, z, .45); return this.wet(x, z) || Math.abs(x) > this.half - 60 || Math.abs(z) > this.half - 60 || (b && !b.open && !openPad(this, x, -z)) || !!carAt(this, x, z, .3) || !!this.solid.hit(x, z, pad, y) || this.mover(x, z, pad); }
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
  buildTrees(buf, kit) { this.tree = new Trees(this, buf, kit); }
  // 0 evergreen (live oak), 1 turns colour and thins out, 2 the few that stand nearly bare in winter, 3 pine. Species are not surveyed.
  kindOfTree(i) { const h = this.trees[5 * i + 3], r = this.trees[5 * i + 4], q = (i * .754877) % 1, own = this.treeKind?.[i]; if (own !== undefined) return own; return h / r > 4.2 && h > 11 ? 3 : q < .90 ? 0 : q < .985 ? 1 : 2; }
  placeTrees(x, z, force) { const cars = parkCars(this, x, z, force); if (!force && this.tp && Math.hypot(x - this.tp[0], z - this.tp[1]) < 8) { if (cars) placeCars(this, ...this.tp); return; } this.tp = [x, z]; placeCars(this, x, z); this.tree.place(x, z); }
}

// the first building of a list that holds this point, or comes within pad of it
function among(L, x, y, pad) {
  if (L) for (let i = 0; i < L.length; i++) {
    const b = L[i], q = b.box, H = b.holes; if (x < q[0] - pad || x > q[2] + pad || y < q[1] - pad || y > q[3] + pad) continue;
    let out = false; if (inRing(b.ring, x, y)) { for (let k = 0; k < H.length; k++) if (inRing(H[k], x, y)) out = true; if (!out) return b; }
    if (pad) { if (ringDist(b.ring, x, y) < pad) return b; for (let k = 0; k < H.length; k++) if (ringDist(H[k], x, y) < pad) return b; }
  }
  return null;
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

// The pond by the John Gray Center, traced from the 2024 aerial photo; [east, north]. The water stands at 4.95 m.
export const LAKE = { y: 4.95, ring: [[-195, -400.6], [-205, -403.6], [-211.6, -411], [-212, -419], [-206.5, -430], [-203, -437], [-194, -441.6], [-184, -445.6], [-178.6, -451], [-178, -460], [-179.4, -470], [-185, -480.6], [-196, -484], [-207, -486.6], [-212.6, -495], [-212.4, -505], [-207.6, -509.2], [-198, -506.4], [-185, -505.6], [-168, -501.8], [-155, -503.6], [-142, -507.4], [-134, -504], [-130.4, -501.8], [-133.6, -497], [-132.4, -491], [-143, -484.4], [-150, -481.2], [-160, -481.6], [-168, -479.6], [-171.4, -471], [-172.4, -460], [-170.6, -451], [-167.2, -447.4], [-168.8, -457], [-164, -462.6], [-158.4, -465], [-152.6, -459], [-147.6, -450], [-144.4, -437], [-143, -429.6], [-146.8, -422], [-149.8, -414.4], [-153, -411], [-160, -411.8], [-163, -419], [-172, -423.4], [-181, -420], [-187, -408], [-190, -401]] };
export function lakeDist(x, y) { const L = LAKE.ring; let d = 1e9, inn = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const [ax, ay] = L[j], [bx, by] = L[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inn = !inn; } return inn ? -d : d; }
function lakePatch(W) {
  const x0 = -232, x1 = -112, z0 = 384, z1 = 528, s = 1, w = (x1 - x0) / s + 1, n = (z1 - z0) / s + 1, h = new Float32Array(w * n), y = LAKE.y;
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const x = x0 + i * s, z = z0 + j * s, g = W.height(Math.min(x1 - 1e-3, x), Math.min(z1 - 1e-3, z)), d = lakeDist(x, -z), t = Math.max(0, Math.min(1, (d - .9) / 6)), k = t * t * (3 - 2 * t); h[j * w + i] = d < 0 ? y - .35 - Math.min(1.7, -d * .4) : i && j && i < w - 1 && j < n - 1 ? (y + .20) * (1 - k) + Math.max(g, y + .1 + .2 * (1 - k)) * k * (k < 1) + g * (k === 1) : g; }
  // meet the untouched ground again without a step
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < w - 1; i++) { const x = x0 + i, z = z0 + j, d = lakeDist(x, -z); if (d < 7) continue; const g = W.height(x, z), e = Math.min(1, (d - 7) / 8), b = Math.max(g, y + .1); h[j * w + i] = b + (g - b) * e; }
  W.patches.push({ x0, x1, z0, z1, s, w, h });
}
