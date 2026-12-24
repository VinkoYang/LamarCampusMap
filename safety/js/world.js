// The 3D campus: ground, buildings, trees. Data from tools/build_walk.py.
// World frame: X = east, Y = up (NAVD88 metres), Z = -north.
import * as THREE from 'three';

const RAD = Math.PI / 180;
export class World {
  constructor(data, tiers) {
    this.d = data; this.q = tiers; this.half = data.half;
    this.lng0 = data.origin[0]; this.lat0 = data.origin[1];
    const p = this.lat0 * RAD, s = 1 - 0.00669438 * Math.sin(p) ** 2;
    this.mx = 6378137 / Math.sqrt(s) * Math.cos(p) * RAD;
    this.my = 6378137 * (1 - 0.00669438) / s ** 1.5 * RAD;
    this.group = new THREE.Group();
    this.u = { night: { value: 0 }, wet: { value: 0 }, skyTop: { value: new THREE.Color() }, skyLow: { value: new THREE.Color() }, time: { value: 0 }, back: { value: new THREE.Color() },
      rain: { value: 0 }, wind: { value: 0 }, gust: { value: 0 }, windDir: { value: new THREE.Vector2(0, 1) } };
  }
  toXZ([lng, lat]) { return [(lng - this.lng0) * this.mx, -(lat - this.lat0) * this.my]; }
  toLngLat(x, z) { return [this.lng0 + x / this.mx, this.lat0 - z / this.my]; }

  // ── ground ──
  setTerrain(buf) {
    this.h = new Int16Array(buf); this.n = this.d.terrain.n; this.step = this.d.terrain.step;
  }
  height(x, z) {
    const n = this.n, u = Math.min(n - 1.001, Math.max(0, (x + this.half) / this.step)), v = Math.min(n - 1.001, Math.max(0, (z + this.half) / this.step));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.h, k = j * n + i;
    return ((H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b) / 100;
  }
  buildGround(photo, surface) {
    const seg = this.q.low ? 125 : 250, S = 2 * this.half;
    const g = new THREE.PlaneGeometry(S, S, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: photo, roughness: 1 });
    m.onBeforeCompile = s => {
      s.uniforms.surf = { value: surface }; Object.assign(s.uniforms, { uWet: this.u.wet, uRain: this.u.rain, uTime: this.u.time, uTop: this.u.skyTop, uLow: this.u.skyLow });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D surf; uniform float uWet, uRain, uTime; uniform vec3 uTop, uLow; float gAsph, gPud, gRip;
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
        vec3 grass = mix(vec3(.085, .125, .032), vec3(.20, .215, .075), patchy) * (.55 + .9 * blades);
        float grit = mix(.5, vn(q * 60.) * .5 + vn(q * 130.) * .5, fine);
        vec3 asph = vec3(.115, .113, .11) * (.7 + .6 * grit) * (.88 + .24 * vn(q * .4));
        vec2 jt = abs(fract(q / 1.6) - .5); float joint = smoothstep(.485, .497, max(jt.x, jt.y)) * fine * .35;
        vec3 conc = vec3(.46, .44, .40) * (.86 + .28 * grit) * (.9 + .2 * vn(q * .7)) * (1. - joint);
        vec3 nearC = grass * k.r + asph * k.g + conc * k.b;
        float sat = max(max(far.r, far.g), far.b) - min(min(far.r, far.g), far.b);
        float keep = mix(.42, .85, smoothstep(.10, .22, sat) * (1. - k.r));   // painted courts, track and turf keep the photo's colour
        diffuseColor.rgb = mix(far, mix(nearC, far * (.75 + .5 * mix(grit, blades, k.r)), keep), nearF);
        diffuseColor.rgb *= 1. - .42 * uWet * (1. - .5 * k.r);
        // standing water in low spots of the pavement; it spreads as the ground gets wetter
        float pn = vn(q * .085) * .55 + vn(q * .33) * .3 + vn(q * 1.7) * .15;
        gPud = smoothstep(.71 - .13 * uWet, .75 - .13 * uWet, pn) * smoothstep(.3, .7, uWet) * (gAsph + .8 * k.b) * (1. - k.r);
        diffuseColor.rgb *= 1. - .55 * gPud;
        // rings from drops on the water, two layers of cells, faded out before they alias
        gRip = 0.;
        if (gPud > .01 && uRain > .01) for (int l = 0; l < 2; l++) {
          float cs = .26 + .13 * float(l); vec2 c = q / cs + float(l) * 7.3, id = floor(c); float ph = uTime * (1.3 - .25 * float(l)) + h2(id + 3.1 * float(l)) * 11., t = fract(ph);
          float on = step(h2(id + floor(ph) * 1.7), uRain * 1.1); vec2 o = vec2(h2(id + floor(ph) * 2.3), h2(id - floor(ph) * 1.3)) * .5 + .25;
          float r = length(fract(c) - o) * cs, x = r - t * cs * .55; gRip += on * exp(-x * x * 9000.) * (1. - t) * (1. - t);
        }
        gRip *= fine;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(1., .28, uWet * gAsph), .04, gPud);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 vd = normalize(vViewPosition); float ct = clamp(dot(vd, normal), 0., 1.), fr = .03 + .97 * pow(1. - ct, 5.);   // the sky in the puddles, no environment map
          vec3 sk = mix(uLow, uTop, smoothstep(.15, .9, ct));
          totalEmissiveRadiance += sk * (gPud * (fr * .9 + .04) * (1. + gRip * 3.) + uWet * gAsph * fr * .2) * .24; }`);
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
    const W = { p: [], n: [], w: [], c: [], s: [], i: [] }, R = { p: [], n: [], c: [], i: [] };
    // Illustrative wall colours: nothing measures walls from the air.
    const BRICK = ['#b08a6a', '#a87b5c', '#b99a7c', '#9c6b50', '#c0a688'], PLAIN = ['#cfc6b6', '#d9d2c4', '#b9ab98', '#c7bba7', '#a9a294'];
    const col = new THREE.Color();
    this.b = this.d.buildings;
    const wall = (ring, y0, y1, base, seed, c, open) => {
      const n = ring.length / 2; let u = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ax = ring[2 * i], az = -ring[2 * i + 1], bx = ring[2 * j], bz = -ring[2 * j + 1], L = Math.hypot(bx - ax, bz - az);
        if (L < .05) continue;
        const k = W.p.length / 3, nx = -(bz - az) / L, nz = (bx - ax) / L;
        W.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
        for (let q = 0; q < 4; q++) { W.n.push(nx, 0, nz); W.c.push(c.r, c.g, c.b); W.s.push(seed, L, open ? 1 : 0); }
        W.w.push(0, y0 - base, y1 - base, L, y0 - base, y1 - base, L, y1 - base, y1 - base, 0, y1 - base, y1 - base);
        W.i.push(k, k + 1, k + 2, k, k + 2, k + 3); u += L;
      }
    };
    const pts = r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); return a; };
    const area = r => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return s / 2; };
    const orient = (r, ccw) => { if (area(r) > 0 === ccw) return r; const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
    const lid = (ring, holes, y, c) => {
      const a = pts(ring), hs = holes.map(pts), k = R.p.length / 3;
      for (const t of THREE.ShapeUtils.triangulateShape(a, hs)) R.i.push(k + t[0], k + t[1], k + t[2]);
      for (const v of a.concat(...hs)) { R.p.push(v.x, y, -v.y); R.n.push(0, 1, 0); R.c.push(c.r, c.g, c.b); }
    };
    this.b.forEach((b, i) => {
      b.i = i; const seed = (i * 0.61803) % 1;
      b.ring = orient(b.ring, true); b.holes = b.holes.map(h => orient(h, false));
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let k = 0; k < b.ring.length; k += 2) { x0 = Math.min(x0, b.ring[k]); x1 = Math.max(x1, b.ring[k]); y0 = Math.min(y0, b.ring[k + 1]); y1 = Math.max(y1, b.ring[k + 1]); }
      b.box = [x0, y0, x1, y1];
      b.top = Math.max(b.h, ...(b.up || []).map(u => u[0]), b.roof ? b.roof[1] : 0);
      const set = b.id ? BRICK : PLAIN;
      col.set(set[Math.floor(seed * set.length)]);
      const wc = col.clone();
      const f = v => Math.pow(v / 255, 2.2) * .8, rc = new THREE.Color(f(b.rc[0]), f(b.rc[1]), f(b.rc[2]));
      const g = b.g - .6, Y = b.g + b.h, para = b.roof || b.open ? 0 : .45;
      if (!b.open) { wall(b.ring, g, Y + para, b.g, seed, wc, false); for (const h of b.holes) wall(h, g, Y + para, b.g, seed, wc, false); }
      else { wall(b.ring, Y - .5, Y, b.g, seed, wc, true); }
      if (b.rm) {
        const k = R.p.length / 3, [P, T] = b.rm;
        const n = new Float32Array(P.length);
        for (let t = 0; t < T.length; t += 3) {
          const [a, q, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          for (const w of [a, q, c]) { n[w] += nx; n[w + 1] += ny; n[w + 2] += nz; }
        }
        for (let q = 0; q < P.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; R.p.push(P[q], b.g + P[q + 2], -P[q + 1]); R.n.push(n[q] / l, n[q + 2] / l, -n[q + 1] / l); R.c.push(rc.r, rc.g, rc.b); }
        for (const t of T) R.i.push(k + t);
      } else lid(b.ring, b.holes, Y, rc);
      for (const u of b.up || []) {
        const [h, low, ring, ...holes] = u, r = orient(ring, true);
        wall(r, b.g + low, b.g + h + .4, b.g, seed, wc, false);
        for (const q of holes) wall(orient(q, false), b.g + low, b.g + h + .4, b.g, seed, wc, false);
        lid(r, holes, b.g + h, rc);
      }
    });
    const geo = (o, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); for (const [k, a] of extra) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(o.i); return g; };
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
    wm.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNight: this.u.night, uTop: this.u.skyTop, uLow: this.u.skyLow, uWet: this.u.wet });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wl; attribute vec3 sd; varying vec3 vL; flat varying vec3 vS;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = wl; vS = sd;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vL; flat varying vec3 vS; uniform float uNight, uWet; uniform vec3 uTop, uLow; float gGlass; vec3 gGlow; vec3 gRefl;
        float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float d = length(vViewPosition), px = fwidth(vL.x) + fwidth(vL.y) + .001;
        // brick courses, fading before they shimmer
        float bf = 1. - smoothstep(.02, .06, px);
        vec2 br = vec2(vL.x / .215, vL.y / .075); br.x += .5 * mod(floor(br.y), 2.);
        vec2 bg = abs(fract(br) - .5); float mortar = max(smoothstep(.44, .49, bg.x), smoothstep(.38, .47, bg.y));
        diffuseColor.rgb *= mix(1., mix(.86 + .28 * hh(floor(br)), 1.22, mortar), bf);
        diffuseColor.rgb *= .93 + .12 * hh(floor(vL.xy * .7) + vS.x * 90.);
        // windows: storeys near 3.9 m, bays near 3.4 m, both fitted to this wall
        float st = max(1., floor((vL.z - .4) / 3.7)), sh = (vL.z - .5) / st, bays = floor((vS.y - 1.2) / 3.4);
        gGlass = 0.; gGlow = vec3(0); gRefl = vec3(0);
        if (bays >= 1. && vS.z < .5 && vL.z > 2.6) {
          float bw = (vS.y - 1.2) / bays; vec2 c = vec2((vL.x - .6) / bw, vL.y / sh), id = floor(c), f = fract(c);
          float strip = step(.62, fract(vS.x * 7.3)), wW = mix(.29, .47, strip), y0 = .27, y1 = .80;
          vec2 e = vec2(px / bw, px / sh) * .7 + .002;
          float inX = smoothstep(wW + e.x, wW - e.x, abs(f.x - .5)), inY = smoothstep(y0 - e.y, y0 + e.y, f.y) * smoothstep(y1 + e.y, y1 - e.y, f.y);
          float ok = step(0., c.x) * step(c.x, bays) * step(0., vL.y) * step(id.y, st - .5);
          float win = inX * inY * ok;
          float mull = max(smoothstep(.03, .015, abs(f.x - .5) * bw), smoothstep(.03, .015, abs(f.y - .62) * sh)) * (1. - smoothstep(.02, .08, px));
          float sill = smoothstep(y0 - .045, y0 - .035, f.y) * step(f.y, y0) * inX * ok;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .60, .55), sill * .7);
          gGlass = win * (1. - mull);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12), win * mull);
          float r = hh(id + vS.x * 311.);
          float blind = step(.55, r) * step(1. - fract(r * 9.) * .7, (f.y - y0) / (y1 - y0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.028, .035, .04), vec3(.33, .31, .27), blind), gGlass);
          gGlow = vec3(1., .72, .38) * gGlass * step(.58, hh(id * 1.7 + vS.x * 77.)) * uNight * (.28 + .55 * r) * (.55 + .6 * f.y);
        } else if (vL.y < 0.) diffuseColor.rgb *= .8;
        float cap = smoothstep(vL.z - .32, vL.z - .28, vL.y) * step(2.6, vL.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .57, .52), cap * .8);
        diffuseColor.rgb *= 1. - .2 * uWet * (1. - gGlass);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .12, gGlass);')
        .replace('#include <emissivemap_fragment>', `vec3 vd = normalize(vViewPosition), rf = reflect(-vd, normal); float up = (vec4(rf, 0.) * viewMatrix).y;
          float fr = .06 + .75 * pow(1. - clamp(dot(vd, normal), 0., 1.), 4.);
          totalEmissiveRadiance += gGlow + gGlass * fr * mix(uLow, uTop, smoothstep(0., .6, up)) * step(-.15, up);`);
    };
    const walls = new THREE.Mesh(geo(W, [['wl', W.w], ['sd', W.s]]), wm), roofs = new THREE.Mesh(geo(R, []), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }));
    for (const m of [walls, roofs]) { m.castShadow = m.receiveShadow = true; this.group.add(m); }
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
  edge(b, x, z) { return ringDist(b.ring, x, -z); }
  blocked(x, z) { const b = this.at(x, z, .45); return Math.abs(x) > this.half - 60 || Math.abs(z) > this.half - 60 || (b && !b.open); }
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
    this.nt = n;
    const tex = leafTexture();
    const leaf = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .34, side: THREE.DoubleSide });
    leaf.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: this.u.time, uBack: this.u.back, uWind: this.u.wind, uGust: this.u.gust, uWindDir: this.u.windDir });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind, uGust; uniform vec2 uWindDir; varying float vIn;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; vIn = length(position);
          float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5, hg = position.y + 1., f = 1.3 + 2.2 * uWind;
          transformed.xz += vec2(sin(uTime * f + ph + position.y * 3.), cos(uTime * f * .85 + ph + position.x * 3.)) * (.018 + .05 * uWind + .05 * uGust) * hg;
          // lean downwind: wind direction taken into the crown's own (randomly turned) frame
          vec3 wl = (vec4(uWindDir.x, 0., uWindDir.y, 0.) * instanceMatrix).xyz; vec2 wd = normalize(wl.xz + 1e-5);
          transformed.xz += wd * (.11 * uWind + .13 * uGust * (.7 + .3 * sin(uTime * 2.3 + ph))) * hg * hg * .5;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIn;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uBack;').replace('#include <common>', '#include <common>\nuniform vec3 uBack;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.5, 1.15, smoothstep(.35, 1.0, vIn));');
    };
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a4a3c });
    const near = this.q.low ? 260 : 900;
    const mk = (g, m, c, sh) => { const o = new THREE.InstancedMesh(g, m, c); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = !this.q.low && sh; o.count = 0; this.group.add(o); return o; };
    this.nearLeaf = mk(crown(this.q.low ? 110 : 260, .27), leaf, near, true);
    this.farLeaf = mk(crown(this.q.low ? 22 : 40, .52), leaf, n, false);
    this.trunk = mk(new THREE.CylinderGeometry(.55, 1, 1, 7, 1, true).translate(0, .5, 0), wood, near, true);
    for (const m of [this.nearLeaf, this.farLeaf]) m.setColorAt(0, new THREE.Color());
  }
  placeTrees(x, z, force) {
    if (!force && this.tp && Math.hypot(x - this.tp[0], z - this.tp[1]) < 12) return;
    this.tp = [x, z];
    const t = this.trees, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const R1 = this.q.low ? 65 : 130, R2 = this.q.low ? 480 : 1600, cap = this.nearLeaf.instanceMatrix.count; let a = 0, f = 0;
    for (let i = 0; i < this.nt; i++) {
      const o = 5 * i, tx = t[o], ty = t[o + 1], tz = t[o + 2], h = t[o + 3], r = t[o + 4], d = Math.hypot(tx - x, tz - z);
      if (d > R2) continue;
      const rnd = (i * .754877) % 1, tall = h / r > 4.2 && h > 11;     // tall and narrow: drawn like a pine
      const half = Math.min(h * (tall ? .32 : .37), r * 1.7), isNear = d < R1 && a < cap;
      Q.setFromAxisAngle(up, rnd * 6.28); P.set(tx, ty + h - half * .96, tz); S.set(r * 1.05, half, r * 1.05); M.compose(P, Q, S);
      if (tall) C.setRGB(.24 + rnd * .07, .30 + rnd * .06, .26); else C.setRGB(.36 + rnd * .2, .40 + rnd * .12, .33 + rnd * .1);
      if (isNear) {
        this.nearLeaf.setMatrixAt(a, M); this.nearLeaf.setColorAt(a, C);
        const w = .10 + h * .016; P.set(tx, ty - .1, tz); S.set(w, h - half * .8, w); M.compose(P, Q, S); this.trunk.setMatrixAt(a++, M);
      } else { this.farLeaf.setMatrixAt(f, M); this.farLeaf.setColorAt(f++, C); }
    }
    this.nearLeaf.count = this.trunk.count = a; this.farLeaf.count = f;
    for (const m of [this.nearLeaf, this.farLeaf]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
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
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function crown(n, size) {           // leaf cards on a cluster of lobes inside radius 1; light wraps the whole crown
  const p = [], nn = [], uv = [], ix = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), lobes = [[0, .28, 0, .62]];
  for (let i = 0; i < 9; i++) { const f = i * 2.39996 + rnd() * .5, y = -.38 + .95 * ((i * .618) % 1), q = .58 * Math.sqrt(Math.max(.1, 1 - y * y)); lobes.push([Math.cos(f) * q, y, Math.sin(f) * q, .30 + .14 * rnd()]); }
  for (let i = 0; i < n; i++) {
    const L = lobes[i % lobes.length], y = 1 - 2 * rnd(), f = rnd() * 6.283, q = Math.sqrt(1 - y * y);
    d.set(Math.cos(f) * q, y * .85 + .15, Math.sin(f) * q); c.set(L[0], L[1], L[2]).addScaledVector(d, L[3] * (.75 + .3 * rnd()));
    a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); b.crossVectors(a, d).normalize(); a.crossVectors(b, d).normalize().lerp(d, (rnd() - .5) * 1.1).normalize();
    const s = size * (.7 + .6 * rnd()), k = p.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const P = c.clone().addScaledVector(a, u * s).addScaledVector(b, v * s); p.push(P.x, P.y, P.z);
      P.normalize().multiplyScalar(.6).addScaledVector(d, .6); P.y += .3; P.normalize(); nn.push(P.x, P.y, P.z); uv.push(u * .5 + .5, v * .5 + .5);
    }
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(120,160,70,0.01)'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283, r = Math.pow(rnd(), .6) * 112, L = 88 + rnd() * 62;
    g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(rnd() * 6.283);
    g.fillStyle = `rgb(${L * 1.15 | 0},${L * 1.6 | 0},${L * .62 | 0})`; g.beginPath(); g.ellipse(0, 0, 9 + rnd() * 6, 3.8 + rnd() * 2.4, 0, 0, 6.283); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
