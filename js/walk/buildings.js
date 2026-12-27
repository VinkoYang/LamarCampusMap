// Walls, roofs and the landmark parts, merged into two meshes. One shader draws every kind of facade.
import * as THREE from 'three';
import { lookOf, landmarks } from './looks.js';
import { buildCovered, entrances, openPad } from './covered.js';
import { RINGS } from './halls.js'; import { SETZER, SZ } from './covered.js'; import { WEST, setzerRing, westWalls } from './west.js'; import { SOUTH, southWalls } from './south.js';
import { peek, PEEK_GLSL } from './inside.js'; import { gladys, inTown } from './gladys.js'; import { inPlant } from './plant.js';
import { once } from './once.js';

const area = r => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return s / 2; };
const orient = (r, ccw) => { if (area(r) > 0 === ccw) return r; const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
const pts = r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); return a; };

export function buildBuildings(world) {
  const W = { p: [], n: [], w: [], c: [], t: [], s: [], k: [], i: [] }, R = { p: [], n: [], c: [], i: [] }, signs = [];
  const col = new THREE.Color(), lin = h => (col.set(h), [col.r, col.g, col.b]), memo = new Map(), rgb = h => memo.get(h) || (memo.set(h, lin(h)), memo.get(h));
  const wall = (ring, y0, y1, base, L, seed, o = {}) => {        // L = look; o.close: false leaves the last edge out
    const n = ring.length / 2; let run = 0;
    for (let i = 0; i < n; i++) {
      const E = L.edges?.[i] ? { ...L, ...L.edges[i] } : L; if (E.skip) continue;
      const j = (i + 1) % n, ax = ring[2 * i], az = -ring[2 * i + 1], bx = ring[2 * j], bz = -ring[2 * j + 1], l = Math.hypot(bx - ax, bz - az); if (l < .02) continue;
      const k = W.p.length / 3, nx = -(bz - az) / l, nz = (bx - ax) / l, c = rgb(E.wall), t = rgb(E.trim || E.wall), len = L.run ? 1e3 : l, u = L.run ? run : 0;
      W.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
      for (let q = 0; q < 4; q++) { W.n.push(nx, 0, nz); W.c.push(...c); W.t.push(...t); W.s.push(seed, len, o.open ? 1 : E.smooth ? 2 : 0); W.k.push(E.type, E.bay || 3.6, E.win || .3, E.storey || 3.7); }
      W.w.push(u, y0 - base, y1 - base, u + l, y0 - base, y1 - base, u + l, y1 - base, y1 - base, u, y1 - base, y1 - base); W.i.push(k, k + 1, k + 2, k, k + 2, k + 3); run += l;
    }
  };
  const lid = (ring, holes, y, c, down) => {
    const a = pts(ring), hs = holes.map(pts), k = R.p.length / 3;
    for (const t of THREE.ShapeUtils.triangulateShape(a, hs)) R.i.push(k + t[0], k + t[down ? 2 : 1], k + t[down ? 1 : 2]);
    for (const v of a.concat(...hs)) { R.p.push(v.x, y, -v.y); R.n.push(0, down ? -1 : 1, 0); R.c.push(...c); }
  };
  const tri = (P, c) => { const k = R.p.length / 3, a = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])), b = new THREE.Vector3(...P[2]).sub(new THREE.Vector3(...P[0])), n = a.cross(b).normalize(); for (const p of P) { R.p.push(...p); R.n.push(n.x, n.y, n.z); R.c.push(...c); } for (let i = 1; i + 1 < P.length; i++) R.i.push(k, k + i, k + i + 1); };
  const parts = [], prism = (ring, y0, y1, L, under) => { const r = orient(ring, true); parts.push([r, y0, y1]); wall(r, y0, y1, y0, L, .37 + (L.use || 0)); lid(r, [], y1, rgb(L.cap || L.wall)); if (under) { lid(r, [], y0, rgb(L.wall), true); (world.canopies ||= []).push({ r, y0, y1 }); } };
  const face = (A, B) => {                                          // frame on a wall: u along it, n outward (counter-clockwise outline)
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / len, uy = (B[1] - A[1]) / len, at = (u, n) => [A[0] + ux * u + uy * n, A[1] + uy * u - ux * n];
    return { len, at, box: (u0, u1, n0, n1) => [...at(u0, n1), ...at(u1, n1), ...at(u1, n0), ...at(u0, n0)] };
  };
  const K = { world, rgb, posts: world.posts = [], poly3: (P, c) => tri(P.map(([x, y, z]) => [x, z, -y]), rgb(c)), prism, wall, lid, face, tri, ground: (x, y) => world.height(x, -y),
    box: (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1],
    poly: (x, y, r, n) => { const o = []; for (let i = 0; i < n; i++) o.push(x + r * Math.cos(i / n * 6.28318), y + r * Math.sin(i / n * 6.28318)); return o; },
    cone: (x, y, r, z, h, c) => { const P = K.poly(x, y, r, 8); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; tri([[P[2 * i], z, -P[2 * i + 1]], [P[2 * j], z, -P[2 * j + 1]], [x, z + h, -y]], rgb(c)); } },
    gable: (F, u0, u1, n0, n1, z, h, c, rc) => { const m = (u0 + u1) / 2, q = (u, n, y) => { const p = F.at(u, n); return [p[0], y, -p[1]]; }; tri([q(u0, n1 - .6, z), q(u1, n1 - .6, z), q(m, n1 - .6, z + h)], rgb(c)); tri([q(u0 - .5, n1, z - .15), q(m, n1, z + h + .25), q(m, n0, z + h + .25), q(u0 - .5, n0, z - .15)].reverse(), rgb(rc)); tri([q(u1 + .5, n1, z - .15), q(u1 + .5, n0, z - .15), q(m, n0, z + h + .25), q(m, n1, z + h + .25)].reverse(), rgb(rc)); },
    sign: (text, a, b, y, h, color) => signs.push([text, a, b, y, h, color]) };

  world.b = world.d.buildings; const by = {};
  world.b.forEach((b, i) => {
    // whole part of the seed: when the lights go out. 0 classes and offices, 1 residence halls, 2 open late, 3 houses
    const use = !b.id ? 3 : /hall-cardinal|president/.test(b.id) ? 1 : /library|recreational|police|setzer|dining/.test(b.id) ? 2 : 0;
    b.i = i; const seed = (i * .61803) % 1 * .999 + use, L = b.look = inTown(b) ? { custom: 1, wall: '#8d7a62', cap: '#6a5a4b' } : inPlant(b) ? { custom: 1, wall: '#c9cbc8', cap: '#d9dad6' } : lookOf(b, seed); if (b.id) by[b.id] = b;
    if (b.id === 'lucas-engineering') for (let k = 0; k < b.ring.length; k += 2) { if (b.ring[k] < 43) b.ring[k] = 45.3; else if (Math.abs(b.ring[k] - 101.6) < 1) b.ring[k] = 103.4; else if (Math.abs(b.ring[k] - 74) < .8) b.ring[k] = 74.4; }   // the outline includes the open walkways on the west side of the wings
    if (RINGS[b.id]) b.ring = [...RINGS[b.id]]; const over = WEST[b.id] || SOUTH[b.id]; if (over) { b.ring = [...over]; delete b.roof; delete b.rm; }
    if (b.id === 'barnes-noble-at-lamar-university') b.ring = SETZER.shop.flatMap(p => SZ(...p));      // the bookstore as on the plan; the survey has the name on Setzer's front
    if (b.id === 'setzer-student-center') b.ring.splice(0, 16, ...SETZER.court.flatMap(p => SZ(...p)), ...SZ(10.2, -8.3), ...SZ(-6.6, -8.3), ...SETZER.bow.slice().reverse().flatMap(([x, z]) => SZ(x, z - .7))), setzerRing(b);      // the bookstore, the court beside it, the doors at the back of the porch, and the curve south of them
    if (b.id === 'wayne-a-reaud-building') for (let k = 0; k < b.ring.length; k += 2) if (b.ring[k + 1] < -490) b.ring[k + 1] = -487;      // the outline includes the open terrace under the portico
    b.ring = orient(b.ring, true);
    if (L.hole) b.holes = [K.poly(...L.hole, 28)];
    b.holes = b.holes.map(h => orient(h, false));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let k = 0; k < b.ring.length; k += 2) { x0 = Math.min(x0, b.ring[k]); x1 = Math.max(x1, b.ring[k]); y0 = Math.min(y0, b.ring[k + 1]); y1 = Math.max(y1, b.ring[k + 1]); }
    b.box = [x0, y0, x1, y1]; b.top = Math.max(b.h, ...(b.up || []).map(u => u[0]), b.roof ? b.roof[1] : 0);
    if (L.custom) return;
    const f = v => Math.pow(v / 255, 2.2) * .5, rc = [f(b.rc[0]), f(b.rc[1]), f(b.rc[2])], g = b.g - .6, Y = b.g + b.h, para = b.roof || b.open ? 0 : .5;
    if (b.open) wall(b.ring, Y - .5, Y, b.g, { ...L, wall: '#dedbd2', type: 3, smooth: 1, edges: null }, seed, { open: 1 }); else { wall(b.low || b.ring, g, Y + para, b.g, L, seed); for (const h of b.holes) wall(h, g, Y + para, b.g, { ...L, edges: null }, seed); }
    if (b.rm) {
      const k = R.p.length / 3, [P, T] = b.rm, n = new Float32Array(P.length);
      for (let t = 0; t < T.length; t += 3) { const [a, q, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } for (const w of [a, q, c]) { n[w] += nx; n[w + 1] += ny; n[w + 2] += nz; } }
      for (let q = 0; q < P.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; R.p.push(P[q], b.g + P[q + 2], -P[q + 1]); R.n.push(n[q] / l, n[q + 2] / l, -n[q + 1] / l); R.c.push(...rc); }
      for (const t of T) R.i.push(k + t);
    } else lid(b.low || b.ring, b.holes, Y, rc);
    if (b.id && !b.open) {                                         // roof edge: a slab that throws a line of shade
      const e = L.eave || (b.rm ? .55 : .32), h = b.rm ? .22 : .42, o = grow(b.low || b.ring, e), y = b.rm ? Y - .18 : Y + .12, c = { wall: L.cap, type: 3, smooth: 1 };
      if (o) { wall(o, y, y + h, y, c, seed); ringLid(o, b.low || b.ring, y + h, 1); ringLid(o, b.low || b.ring, y, 0); }
      function ringLid(A, B, z, up) { const cc = rgb(L.cap); for (let i = 0; i < A.length; i += 2) { const j = (i + 2) % A.length, q = [[A[i], z, -A[i + 1]], [A[j], z, -A[j + 1]], [B[j], z, -B[j + 1]], [B[i], z, -B[i + 1]]]; tri(up ? q : q.reverse(), cc); } }
    }
    for (const u of b.up || []) {
      const [h, low, ring, ...holes] = u, r = orient(ring, true), S = { ...L, edges: null, type: L.type === 1 || L.type === 10 ? 3 : L.type };
      wall(r, b.g + low, b.g + h + .4, b.g, S, seed); for (const q of holes) wall(orient(q, false), b.g + low, b.g + h + .4, b.g, S, seed); lid(r, holes, b.g + h, rc);
    }
  });
  landmarks(K, by); westWalls(K, by); southWalls(K, by); gladys(K, world.b); world.town = K.town; entrances(K, world, by); K.later = () => { if (world.covered) buildCovered(K, world, world.covered); };
  world.hash(); K.later();
  // columns, porches and side walls stop you as the buildings do. Left out: what hangs overhead, steps and slabs, and what lies inside a building
  for (const [r, y0, y1] of parts) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, a = r[i], b = -r[i + 1], c = r[j], d = -r[j + 1], l = Math.hypot(c - a, d - b); if (l < .02) continue; const nx = -(d - b) / l * .35, nz = (c - a) / l * .35;
    let low = Infinity, out = false; for (const t of [.02, .5, .98]) { const x = a + (c - a) * t, z = b + (d - b) * t; for (const s of [1, -1]) { const X = x + nx * s, Z = z + nz * s, w = world.at(X, Z); low = Math.min(low, Math.max(world.stand(X, Z), world.height(X, Z))); if (!w || w.open || openPad(world, X, -Z)) out = true; } }
    if (out && y0 < low + 1.9 && y1 > low + .62) world.solid.line(a, b, c, d, .05, y0 - 1, y1 - .3);
  }
  for (const [x, y, z] of K.lights3 || []) world.lights?.push([x, z, -y]);

  const geo = (o, extra) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of extra) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(o.i); return g; };
  const walls = new THREE.Mesh(geo(W, [['position', W.p, 3], ['normal', W.n, 3], ['color', W.c, 3], ['trim', W.t, 3], ['wl', W.w, 3], ['sd', W.s, 3], ['st', W.k, 4]]), wallMaterial(world));
  const rm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }); world.snowy(rm);
  const roofs = new THREE.Mesh(geo(R, [['position', R.p, 3], ['normal', R.n, 3], ['color', R.c, 3]]), rm);
  for (const o of [W, R]) for (const k in o) o[k] = null;      // 30 MB of plain numbers; the shapes have their own copy
  for (const m of [walls, roofs]) { m.castShadow = m.receiveShadow = true; world.group.add(m); }
  for (const s of signs) world.group.add(signMesh(...s));
}

function grow(r, d) {                                               // outline moved outward by d, mitred
  const n = r.length / 2, o = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n, ax = r[2 * i] - r[2 * p], ay = r[2 * i + 1] - r[2 * p + 1], bx = r[2 * q] - r[2 * i], by = r[2 * q + 1] - r[2 * i + 1], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
    const nx = ay / la + by / lb, ny = -ax / la - bx / lb, k = Math.max(.35, (nx * nx + ny * ny) / 2); o.push(r[2 * i] + nx / k * d, r[2 * i + 1] + ny / k * d);
  }
  return o;
}
function signMesh(text, a, b, y, h, color) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = document.createElement('canvas'), g = c.getContext('2d'); c.height = 128; c.width = Math.min(2048, Math.round(128 * L / h));
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 104px "Segoe UI", Arial, sans-serif'; const w = g.measureText(text).width; g.save(); g.translate(c.width / 2, 68); g.scale(Math.min(1.25, c.width * .98 / w), 1); g.fillText(text, 0, 0); g.restore();
  const t = once(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, roughness: .6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; m.position.set((a[0] + b[0]) / 2 + nx * .05, y + h / 2, -((a[1] + b[1]) / 2 + ny * .05)); m.rotation.y = Math.atan2(nx, -ny); return m;
}

function wallMaterial(world) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNight: world.u.night, uHour: world.u.hour, uTop: world.u.skyTop, uLow: world.u.skyLow, uWet: world.u.wet, uSun: world.u.sun, uGlow: world.u.glow }, peek);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wl, sd, trim; attribute vec4 st; varying vec3 vL; varying vec3 vWp; flat varying vec3 vS, vT; flat varying vec4 vK;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = wl; vS = sd; vK = st; vT = trim; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL, vWp; flat varying vec3 vS, vT; flat varying vec4 vK; uniform float uNight, uWet, uHour; uniform vec3 uTop, uLow, uSun, uGlow; float gGlass; vec3 gGlow; float gBump;
      ${PEEK_GLSL}
      float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      float bandx(float v, float a, float b, float e){ return smoothstep(a - e, a + e, v) * smoothstep(b + e, b - e, v); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float px = fwidth(vL.x) + fwidth(vL.y) + .001, H = vL.z, y = vL.y, x = vL.x, len = vS.y; int ty = int(vK.x + .5);
      vec3 base = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .86), trim = vT; gGlass = 0.; gGlow = vec3(0); gBump = 0.;
      bool isBrick = vS.z < .5 && ty != 4 && ty != 6;
      if (isBrick) {
        float bf = 1. - smoothstep(.02, .07, px); vec2 br = vec2(x / .205, y / .0725); br.x += .5 * mod(floor(br.y), 2.); vec2 bg = abs(fract(br) - .5);
        float mortar = max(smoothstep(.45, .485, bg.x), smoothstep(.39, .46, bg.y)); float r = hh(floor(br) + vS.x * 31.);
        vec3 one = base * (.72 + .5 * r) * mix(vec3(1.), vec3(1.10, .92, .82), hh(floor(br) * 1.7)); one = mix(one, vec3(.42, .36, .31), mortar * .72);
        base = mix(base * .97, one, bf); gBump = mortar * bf; base *= .90 + .18 * hn(vec2(x * .35, y * .5) + vS.x * 90.);
      } else base *= .94 + .10 * hn(vec2(x * .8, y * .7) + vS.x * 40.);
      base *= 1. - .22 * smoothstep(1.2, 0., y) * hn(vec2(x * 1.4, y * 2.));          // splash and damp at the foot
      float bay = vK.y, st = vK.w; vec2 id = vec2(0); float cell = 0.; vec3 frame = trim; float fr = 0.; float e = px * .7;
      float n = max(1., floor((len - .8) / bay)), bw = max(len - .8, .1) / n, u = (x - .4) / bw, f = fract(u); id.x = floor(u); float on = step(.4, x) * step(x, len - .4);
      if (len > 900.) { bw = bay; u = x / bw; f = fract(u); id.x = floor(u); on = 1.; }
      float fl = max(1., floor((H + .4) / st)), sh = H / fl, v = y / sh, g = fract(v); id.y = floor(v); float cx = abs(f - .5) * bw;
      if (ty == 0) { float w = vK.z * bw, a = sh * .26, b = sh * .78, yy = g * sh; if (len < 2.5) on = 0.; cell = smoothstep(w + e, w - e, cx) * bandx(yy, a, b, e) * on; fr = max(smoothstep(w - .09 - e, w - .09 + e, cx), 1. - bandx(yy, a + .07, b - .07, e)); fr = max(fr, max(smoothstep(.045 + e, .045 - e, cx), smoothstep(.04 + e, .04 - e, abs(yy - (a + b) * .5))));
        float head = smoothstep(w + .14 + e, w + .14 - e, cx) * on * (bandx(yy, a - .16, a, e) + bandx(yy, b, b + .24, e)); base = mix(base, trim * .92, head); }
      else if (ty == 1) { float w = vK.z * .5; cell = smoothstep(w + e, w - e, cx) * bandx(y, .35, H - .75, e) * on; fr = max(smoothstep(w - .07 - e, w - .07 + e, cx), smoothstep(.05 + e, .05 - e, abs(mod(y, 1.9) - .95)));
        float sp = bandx(y, sh - .55, sh + .35, e); if (cell > 0. && fl > 1.) { base = mix(base, trim * .75, cell * sp); cell *= 1. - sp; } base = mix(base, trim, smoothstep(w + .1 + e, w + .1 - e, cx) * bandx(y, .3, H - .7, e) * on * (1. - cell)); }
      else if (ty == 2) { cell = 1.; float my = abs(fract(y / st) - .5) * st; fr = max(smoothstep(bw * .5 - .06 - e, bw * .5 - .06 + e, cx), smoothstep(st * .5 - .06 - e, st * .5 - .06 + e, my)); id.y = floor(y / st); }
      else if (ty == 4) { vec2 q = abs(fract(vec2(x / bay, y / st)) - .5) * vec2(bay, st); float j = max(smoothstep(bay * .5 - .03 - e, bay * .5 - .03 + e, q.x), smoothstep(st * .5 - .03 - e, st * .5 - .03 + e, q.y)); base *= 1. - .34 * j * (1. - smoothstep(.05, .5, px)); base *= .96 + .06 * hh(floor(vec2(x / bay, y / st))); }
      else if (ty == 5) { float yy = g * sh, a = sh * .34, b = sh * .76; cell = bandx(yy, a, b, e) * bandx(x, .7, len - .7, e) * step(3., len); fr = max(smoothstep(bw * .5 - .07 - e, bw * .5 - .07 + e, cx), 1. - bandx(yy, a + .06, b - .06, e)); base = mix(base, trim, bandx(yy, a - .12, a, e) * .5 * step(3., len)); }
      else if (ty == 6) { float q = fract(y / st); float near = 1. - smoothstep(.1, .5, px); base *= mix(.72, mix(.28, 1.15, smoothstep(.35, .55, q)), near); base *= .9 + .2 * hh(vec2(floor(y / st), floor(x / 2.6))); }
      else if (ty == 7) { float yy = y - 5.4, k = floor(yy / st), gy = fract(yy / st) * st, top = step(H - 5.2, y); cell = step(0., yy); id.y = k; float brk = bandx(f, .29, .71, e / bw) * (1. - top); 
        float mu = min(abs(f - .04), min(abs(f - .165), min(abs(f - .835), abs(f - .96)))) * bw; fr = max(smoothstep(.09 + e, .09 - e, mu), smoothstep(st * .5 - .1 - e, st * .5 - .1 + e, abs(gy - st * .5))); if (top > .5) fr = max(smoothstep(.07 + e, .07 - e, abs(fract(f * 5.) - .5) * bw / 5. ), smoothstep(.1 + e, .1 - e, abs(y - H + 5.2)));
        float band = bandx(mod(k, 2.) * st + gy, 0., .5, e); base = mix(base, trim * .8, band * .9); cell *= 1. - brk; }
      else if (ty == 8) { float yy = g * sh, t = yy / sh, w = mix(.40, .20, t) * bw; if (mod(id.y, 2.) > .5) w = mix(.20, .40, t) * bw; cell = smoothstep(w + e, w - e, cx) * bandx(yy, .22, sh - .22, e); fr = 0.; base *= mix(1., .82, smoothstep(w + .16, w, cx) * (1. - cell)); }
      else if (ty == 9) { float t = y / H, w = mix(.18, .40, t) * bw; float inn = smoothstep(w + e, w - e, cx) * step(y, H - .7), o = smoothstep(w + .55 + e, w + .55 - e, cx); base = mix(base, trim, max(o, step(H - .7, y))); cell = inn; fr = max(smoothstep(.05 + e, .05 - e, abs(mod(cx, 1.1) - .55)), smoothstep(.05 + e, .05 - e, abs(y - 2.6))); frame = vec3(.12); }
      else if (ty == 10) { float w = vK.z * bw * .5, a = .55, b = H * .86; if (len < 3.) on = 0.; cell = smoothstep(w + e, w - e, cx) * bandx(y, a, b, e) * on; float o = smoothstep(w + .42 + e, w + .42 - e, cx) * bandx(y, 0., b + .45, e) * on; base = mix(base, trim, o * (1. - cell)); fr = max(smoothstep(.035 + e, .035 - e, abs(fract(cx / 1.05) - .5) * 1.05), smoothstep(.04 + e, .04 - e, abs(mod(y, 1.55) - .4))); fr = max(fr, smoothstep(.35 + e, .35 - e, abs(y - H * .46)) * step(6., H)); frame = vec3(.06, .062, .065); }
      if (y < 0. || vS.z == 1.) cell = 0.;
      fr *= 1. - smoothstep(.12, .9, px); gGlass = cell * (1. - fr);  gBump *= 1. - cell;      // glass and frames are flat
      float r = hh(id + vS.x * 311.), blind = (ty == 0 || ty == 5) ? step(.62, r) * step(1. - fract(r * 9.) * .7, g) : 0.;
      vec3 room = mix(vec3(.022, .030, .034), vec3(.07, .075, .07), hn(vWp.xz * .7 + y * .4)); room = mix(room, vec3(.36, .34, .30), blind); vec4 pk = gGlass > .01 ? peekIn(vWp, vViewPosition.z) : vec4(0.); room *= 1. - pk.a;
      diffuseColor.rgb = mix(mix(base, frame * .85, cell), room, gGlass);
      // hours after five in the afternoon; each window has its own evening, and a few stay lit all night
      float hr = mod(uHour - 17. + 24., 24.), us = floor(vS.x), q1 = hh(id * 3.1 + vS.x * 19.), q2 = hh(id.yx * 2.3 + vS.x * 7.), offAt = us < .5 ? .8 + 6.4 * q1 * q1 : us < 1.5 ? 5. + 4.6 * q1 : us < 2.5 ? 6.6 + .7 * q2 : 3.4 + 3.6 * q1, stay = us < .5 ? .045 : us < 1.5 ? .05 : us < 2.5 ? .16 : .03;
      float lit = max(max(1. - smoothstep(offAt, offAt + .06, hr), step(1. - stay, q2)), smoothstep(.0, .06, hr - 12.8 - 1.4 * q1));
      gGlow = vec3(1., .74, .42) * lit * gGlass * step(ty == 2 || ty == 7 || ty == 10 ? .12 : .55, hh(id * 1.7 + vS.x * 77.)) * uNight * (.30 + .5 * r) * (1. - pk.a);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.92, .55, uWet), .08, gGlass);')
      .replace('#include <normal_fragment_maps>', `vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float bx = dFdx(gBump), by = dFdy(gBump); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1); normal = normalize(abs(dt) * normal + sign(dt) * .004 * (bx * r1 + by * r2));`)
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize(vViewPosition), gn = normalize(normal + (hh(floor(vL.xy / vec2(1.6, 2.))) - .5) * .018), rf = reflect(-vd, gn); vec3 rw = (vec4(rf, 0.) * viewMatrix).xyz;
        float fre = .10 + .80 * pow(1. - clamp(dot(vd, normal), 0., 1.), 3.2); float cl = hn(rw.xz / (abs(rw.y) + .18) * 1.6);
        vec3 env = mix(uLow, uTop, smoothstep(0., .55, rw.y)) * (1. + .55 * smoothstep(.5, .8, cl) * smoothstep(.02, .2, rw.y)); float tree = smoothstep(.10, .0, rw.y - .10 * hn(vec2(atan(rw.x, rw.z) * 9., 3.)) - .02); float sg = max(dot(rw, uSun), 0.); env += uGlow * (pow(sg, 5.) * .30 + pow(sg, 90.) * 2.5); env = mix(env, uLow * vec3(.16, .20, .11), tree); env += uGlow * pow(sg, 900.) * 9.;
        totalEmissiveRadiance += gGlow + gGlass * (fre * env * (.8 - .3 * pk.a) + pk.rgb * pk.a * (1. - fre));`);
  };
  return m;
}
