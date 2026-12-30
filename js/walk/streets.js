// Roads, parking lots, walks, kerbs, paint and parked cars. Data from tools/build_streets.py.
import { PALE, pale } from './tone.js';
import * as THREE from 'three';
import { kindOf, paintOf, zero, done, TONES } from './vehicles.js';
import { curve } from './traffic.js';

const NOISE = `float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;

export function buildStreets(world, head, buf) {
  const U = head.unit, H = head.head, arr = (k, T) => new T(buf, H[k][0], H[k][1]);
  const flat = (v, i, up, mat) => {
    const V = arr(v, Int16Array), n = V.length / 2, p = new Float32Array(3 * n), N = new Float32Array(3 * n);
    for (let k = 0; k < n; k++) { const x = V[2 * k] / U, z = -V[2 * k + 1] / U; p[3 * k] = x; p[3 * k + 1] = world.height(x, z) + up; p[3 * k + 2] = z; N[3 * k + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(arr(i, Uint32Array), 1));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.group.add(m); return m;
  };
  for (const m of [flat('av', 'ai', .015, paving(world, true)), flat('cv', 'ci', .05, paving(world, false))]) world.slabs.add(m);

  // kerbs: a low light strip on the edge of the asphalt
  // painted red along the drive between the gate and the shelter (photo 015, IMG_5147-5150); how far it runs is by eye
  const RC = [], reds = world.redKerbs = [], red = (x, y) => { const u = (x - 172) * .819 + (y - 284) * .574, n = (x - 172) * -.574 + (y - 284) * .819; return u > 0 && u < 68 && Math.abs(n) < 15; };
  const kn = arr('kn', Uint16Array), kv = arr('kv', Int16Array), P = [], N = [], I = []; let o = 0;
  for (const n of kn) {
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), x = kv[o + 2 * k] / U, y = kv[o + 2 * k + 1] / U; let dx = (kv[o + 2 * b] - kv[o + 2 * a]), dy = kv[o + 2 * b + 1] - kv[o + 2 * a + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const q = P.length / 3, g = world.height(x, -y), w = .09;
      for (const [s, h, ny] of [[1, -.05, 0], [1, .13, 0], [1, .13, 1], [-1, .13, 1], [-1, .13, 0], [-1, -.05, 0]]) { P.push(x - dy * w * s, g + h, -(y + dx * w * s)); N.push(ny ? 0 : -dy * s, ny, ny ? 0 : -dx * s); RC.push(...(red(x, y) ? [.52, .045, .05] : KERB)); }
      if (red(x, y)) reds.push([x, y, dx, dy, g]);
      if (k) for (const j of [0, 2, 4]) I.push(q - 6 + j, q + j, q + j + 1, q - 6 + j, q + j + 1, q - 5 + j);
    }
    o += 2 * n;
  }
  const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); kg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); kg.setAttribute('color', new THREE.Float32BufferAttribute(RC, 3)); kg.setIndex(I);
  const km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }); world.snowy(km); const kerb = new THREE.Mesh(kg, km); kerb.receiveShadow = true; world.group.add(kerb);

  // painted lines
  // each line is cut every 1.5 m and laid 6 mm over the paving under it, so that a shoe crossing a stripe is not hidden by it
  const mp = arr('mp', Int16Array), mw = arr('mw', Uint8Array), n = mp.length / 4, P0 = [], C0 = [], I0 = [], on = (x, y) => world.ground(x, -y) + .006;
  for (let k = 0; k < n; k++) {
    const x0 = mp[4 * k] / U, y0 = mp[4 * k + 1] / U, x1 = mp[4 * k + 2] / U, y1 = mp[4 * k + 3] / U, l = Math.hypot(x1 - x0, y1 - y0) || 1, w = mw[2 * k] / 200, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w, yel = mw[2 * k + 1], m = Math.max(1, Math.ceil(l / 1.5)), b = P0.length / 3;
    for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m, y = y0 + (y1 - y0) * i / m; for (const s of [-1, 1]) { P0.push(x + s * nx, on(x + s * nx, y + s * ny), -(y + s * ny)); C0.push(yel ? .78 : .80, yel ? .50 : .80, yel ? .07 : .77); } if (i) { const a = b + 2 * (i - 1); I0.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
  }
  const p = new Float32Array(P0), c = new Float32Array(C0), nn = new Float32Array(P0.length).map((_, i) => +(i % 3 === 1)), ix = new Uint32Array(I0), nv = P0.length / 3;
  // turn arrows: [along, left] outlines in metres, 3 m long
  const ar = H.ar ? arr('ar', Int16Array) : [], AP = [], AI = [], shape = m => { const S = [], w = .085, tri = (a, b, c) => S.push([a, b, c]), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, straight = !!(m & 2);
      quad([-1.5, -w], [straight ? .55 : -.1, -w], [straight ? .55 : -.1, w], [-1.5, w]); if (straight) tri([.5, -.34], [1.5, 0], [.5, .34]);
      for (const [bit, q] of [[1, 1], [4, -1], [16, -1], [32, 1]]) if (m & bit) { const P = [[-.15, 0], [.32, .1 * q], [.62, .32 * q], [.72, .52 * q]]; for (let i = 0; i < 3; i++) { const [a, b] = [P[i], P[i + 1]]; quad([a[0] - w * 1.4 * (i > 0), a[1] - w * q], [b[0] - w * 1.6, b[1] - w * q * (i < 1)], [b[0] + w * 1.6, b[1] + w * q * (i < 1)], [a[0] + w * 1.4 * (i > 0), a[1] + w * q]); } tri([.72 - .5, .5 * q], [.72, 1.02 * q], [.72 + .5, .5 * q]); }
      if (m & 8) { const P = [[-.15, 0], [.75, .06], [1.05, .3], [.95, .6], [.5, .68]]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w * 1.4, ny = (b[0] - a[0]) / l * w * 1.4; quad([a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]); } tri([.55, .36], [-.3, .7], [.55, 1.02]); } return S; };
  for (let k = 0; k < ar.length; k += 4) { const x = ar[k] / U, y = ar[k + 1] / U, a = ar[k + 2] / 1e4, c = Math.cos(a), s = Math.sin(a); for (const T of shape(ar[k + 3])) { const V = T.map(([f, l]) => [x + (c * f - s * l) * 1.15, y + (s * f + c * l) * 1.15]); if ((V[1][0] - V[0][0]) * (V[2][1] - V[0][1]) - (V[1][1] - V[0][1]) * (V[2][0] - V[0][0]) < 0) V.reverse(); for (const [X, Y] of V) { AI.push(nv + AP.length / 3); AP.push(X, world.ground(X, -Y) + .007, -Y); } } }
  const cat = (T, a, b) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; }; const pp = cat(Float32Array, p, AP), pc = cat(Float32Array, c, AP.map((_, i) => i % 3 === 2 ? .77 : .8)), pn = cat(Float32Array, nn, AP.map((_, i) => +(i % 3 === 1))), pi = cat(Uint32Array, ix, AI);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); mg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(pn, 3)); mg.setIndex(new THREE.BufferAttribute(pi, 1));
  const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 });
  mm.onBeforeCompile = s => { s.uniforms.uSnow = world.u.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uSnow;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = (.62 + .38 * smoothstep(.25, .6, vn(vW.xz * 2.3) * .6 + vn(vW.xz * 14.) * .4)) * (1. - .85 * uSnow);'); };
  world.paint = mm; world.zebra = []; for (let k = 0; k < n; k++) if (mw[2 * k] === 50) world.zebra.push([(mp[4 * k] + mp[4 * k + 2]) / 2 / U, -(mp[4 * k + 1] + mp[4 * k + 3]) / 2 / U]);
  const paint = new THREE.Mesh(mg, mm); paint.receiveShadow = true; paint.renderOrder = 1; world.group.add(paint);

  // parked cars: where they stand is from the aerial photo, which counts as a full weekday morning
  const homes = head.lots.filter((_, i) => HOME.includes(head.names[i])), inLot = (r, x, y) => { let q = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; return q; };
  const cp = arr('cp', Int16Array), cc = arr('cc', Uint8Array), m = cp.length / 3, cars = world.cars = []; const lum = Array.from({ length: m }, (_, k) => cc[3 * k] + cc[3 * k + 1] + cc[3 * k + 2]).sort((a, b) => a - b), cut = [lum[m * .36 | 0] / 3, lum[m * .66 | 0] / 3];
  for (let k = 0; k < m; k++) {
    const x = cp[3 * k] / U, z = -cp[3 * k + 1] / U, r = (k * .618034) % 1, type = kindOf((k * .7548777) % 1); if (world.at(x, z) || world.stand(x, z) > world.ground(x, z)) continue;
    const v = [cc[3 * k], cc[3 * k + 1], cc[3 * k + 2]], L = (v[0] + v[1] + v[2]) / 3, G = TONES[L > cut[1] ? 'light' : L > cut[0] ? 'mid' : 'dark'], fixed = type === 'police' || type === 'taxi';
    cars.push({ u: (k * .5698403) % 1, home: homes.some(l => inLot(l, x, -z)), x, z, y: world.height(x, z), a: cp[3 * k + 2] / 1e4 + (fixed ? 0 : (r - .5) * .05), type, c: new THREE.Color(fixed ? paintOf(type) : type === 'workvan' ? '#f2f2ee' : G[(k * .3819 % 1) * G.length | 0]).toArray() });
  }
  world.carMeshes = world.fleet.set(world.q.low ? 420 : 1200, false, !world.q.low);
  for (const L of Object.values(world.carMeshes)) for (const m of L) m.onBeforeRender = (r, s, cam) => { world.eye = cam; };      // where you look, for parkCars
  world.carHash = new Map(); for (const q of cars) { const k = Math.floor(q.x / 6) * 4096 + Math.floor(q.z / 6); (world.carHash.get(k) || world.carHash.set(k, []).get(k)).push(q); }
}

// How full the lots are by hour, as a share of the cars in the photo. Made up: people arrive from 8 to 10, leave from 5, and few cars stay the night.
// Beside the residence halls most cars stay; which lots those are is judged by where they lie, not by their permits.
const HOME = ['F-1', 'F-2', 'D-1'], WORK = [[0, .05], [6.5, .06], [7.5, .18], [8, .32], [9, .74], [10, 1], [13, 1], [15.5, .94], [17, .86], [18, .42], [19.5, .24], [21.5, .12], [23, .06], [24, .05]], STAY = [[0, .92], [7, .9], [10, .76], [15, .74], [18, .82], [21, .92], [24, .92]];
const lapse = (a, b) => Math.abs(((a - b + 36) % 24) - 12), F = new THREE.Vector3();
// Brings the parked cars up to the hour; true if any came or went. A car close by and in sight waits until you look away, for half an hour of the clock at most. `now`: you have just got here
const level = w => { const h = w.hour ?? 14, work = curve(WORK, h) * (w.weekend ? .4 : 1), stay = curve(STAY, h); return c => c.u <= (c.home ? stay : work); };
// the share of these stalls that ought to be taken at this hour
export const wanted = (w, L) => L.filter(level(w)).length / L.length;
export function parkCars(world, x, z, now) {
  if (!world.cars) return false; const h = world.hour ?? 14, d = world.parkedAt === undefined ? 24 : lapse(h, world.parkedAt); world.parkWait = (world.parkWait || 0) + 1; if (!now && d < .008 && !(world.parkDue && world.parkWait > 20)) return false;
  if (d > .3) now = true; world.parkedAt = h; world.parkWait = 0; world.parkDue = 0; const here = level(world), e = world.eye; if (e) e.getWorldDirection(F); let any = false;
  for (const c of world.cars) {
    if (c.busy) continue; const gone = !here(c); if (gone === !!c.gone) { c.due = undefined; continue; } const a = c.x - x, b = c.z - z, r = Math.hypot(a, b);
    if ((!gone && r < 3.5) || (!now && r < 140 && (r < 8 || !e || (a * F.x + b * F.z) / r > .35 * Math.hypot(F.x, F.z)) && lapse(h, c.due ??= h) < .5)) { world.parkDue++; continue; }
    c.gone = gone; c.due = undefined; any = true;
  }
  return any;
}

// far off on a phone, cars of much the same build share one shape, stretched to their own length: fewer things to hand to the graphics chip
const ALIKE = { threerow: 'crossover', bigsuv: 'crossover', evcross: 'crossover', fourbyfour: 'crossover', minivan: 'crossover', midpickup: 'fullpickup', compact: 'midsedan', evsedan: 'midsedan', muscle: 'midsedan' };
export function placeCars(world, x, z) {
  if (!world.cars) return; const low = world.q.low, R = low ? 170 : 620, R0 = low ? 14 : 34, R1 = low ? 34 : 120, n = zero(), cap = low ? 420 : 1200, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(), E = new THREE.Euler();
  for (const c of world.cars) {
    const far = Math.hypot(c.x - x, c.z - z); if (far > R || c.gone) continue; const l = far < R0 ? 0 : far < R1 ? 1 : 2, kind = low && l === 2 && ALIKE[c.type] || c.type, m = world.carMeshes[kind][l], d = 1.2, ca = Math.cos(c.a), sa = Math.sin(c.a); if (n[kind][l] >= cap) continue;
    const pitch = Math.atan2(world.height(c.x + ca * d, c.z - sa * d) - world.height(c.x - ca * d, c.z + sa * d), 2 * d);
    E.set(0, c.a, pitch, 'YXZ'); if (kind === c.type) S.set(1, 1, 1); else { const a = world.fleet.half(c.type), b = world.fleet.half(kind); S.set(a[0] / b[0], 1, a[1] / b[1]); } m.setMatrixAt(n[kind][l], M.compose(P.set(c.x, c.y + .02, c.z), Q.setFromEuler(E), S)); m.setColorAt(n[kind][l]++, C.setRGB(...c.c));
  }
  done(world.carMeshes, n);
}
export function carAt(world, x, z, pad) {
  if (!world.carHash) return null; const i = Math.floor(x / 6), j = Math.floor(z / 6);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const c of world.carHash.get(a * 4096 + b) || []) {
    if (c.gone) continue; const dx = x - c.x, dz = z - c.z, ca = Math.cos(c.a), sa = Math.sin(c.a); const h = world.fleet.half(c.type); if (Math.abs(dx * ca - dz * sa) < h[0] + pad && Math.abs(dx * sa + dz * ca) < h[1] + pad) return c;
  }
  return null;
}

const KERB = pale([.485, .462, .402]);
function paving(world, asphalt) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: asphalt ? -1 : -2, polygonOffsetUnits: asphalt ? -4 : -8 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: world.u.wet, uSnow: world.u.snow, uTop: world.u.skyTop, uLow: world.u.skyLow, uRain: world.u.rain, uTime: world.u.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uWet, uSnow, uRain, uTime; uniform vec3 uTop, uLow; float gPud, gRip;` + NOISE + PALE)
      .replace('#include <color_fragment>', `vec2 q = vW.xz; float dist = length(vViewPosition), fine = 1. - smoothstep(4., 26., dist), mid = 1. - smoothstep(30., 160., dist);
        float grit = mix(.5, vn(q * 58.) * .5 + vn(q * 131.) * .5, fine), wide = vn(q * .07) * .6 + vn(q * .31) * .4;
        ${asphalt ? `vec3 col = mix(vec3(.122, .121, .118), vec3(.205, .200, .190), wide) * (.76 + .48 * grit);
        float stone = smoothstep(.80, .92, vn(q * 74.)) * fine; col += stone * .07;
        float cr = abs(vn(q * .55 + 3.) - .5) + abs(vn(q * 2.7) - .5) * .22; col *= 1. - .55 * smoothstep(.016, .004, cr) * mid;
        col *= 1. - .10 * smoothstep(.62, .9, vn(q * .9 + 40.)) * mid;` : `vec3 col = mix(vec3(.46, .44, .40), vec3(.60, .575, .53), wide) * (.86 + .28 * grit);
        vec2 jt = abs(fract(q / 1.55) - .5) * 1.55; float w = fwidth(q.x) + fwidth(q.y); float jn = smoothstep(.775 - .018 - w, .775 - .006, max(jt.x, jt.y)); col *= 1. - .38 * jn * (1. - smoothstep(.02, .22, w));
        col *= .93 + .14 * h2(floor(q / 1.55 + .5)); col *= 1. - .18 * smoothstep(.6, .85, vn(q * 1.3));`}
        col = paleGround(col); gPud = uWet * smoothstep(.53, .66, vn(q * .23 + 7.) * .7 + vn(q * .9) * .3) * (1. - uSnow); col *= 1. - .45 * uWet; gRip = 0.;
        if (gPud > .05 && uRain > .01) for (int l = 0; l < 2; l++) {   // rings where drops land in the water
          float cs = .26 + .13 * float(l); vec2 c = q / cs + float(l) * 7.3, id = floor(c); float ph = uTime * (1.3 - .25 * float(l)) + h2(id + 3.1 * float(l)) * 11., tt = fract(ph);
          float on = step(h2(id + floor(ph) * 1.7), uRain * 1.1); vec2 o = vec2(h2(id + floor(ph) * 2.3), h2(id - floor(ph) * 1.3)) * .5 + .25;
          float r = length(fract(c) - o) * cs, x = r - tt * cs * .55; gRip += on * exp(-x * x * 9000.) * (1. - tt) * (1. - tt) * fine; }
        float sn = uSnow * smoothstep(${asphalt ? '.22, .52' : '.18, .5'}, ${asphalt ? 'vn(q * .16) * .35 + vn(q * 1.7) * .4 + vn(q * 6.) * .25 + .1' : 'vn(q * .5) * .6 + vn(q * 3.) * .4 + .1'}); col = mix(col, vec3(.80, .83, .88), sn * ${asphalt ? '.86' : '.92'});
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.95, .42, uWet), .06, gPud);')
      // wet tar has a weak sheen; standing water shows the sky by the angle you look at it, never brighter than the sky
      .replace('#include <opaque_fragment>', `{ float fre = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 5.); vec3 sk = mix(uTop, uLow, smoothstep(0., .8, fre)) * (.8 - .52 * min(1., uRain * 2.));
          outgoingLight += sk * uWet * fre * .16 * (1. - gPud); vec3 wt = (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse) * .45 + sk * min(1., .05 + .85 * fre + gRip * .4) + min(reflectedLight.directSpecular, vec3(1.2)); outgoingLight = mix(outgoingLight, wt, gPud); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paving' + asphalt;      // the two shaders differ only inside the template
  return m;
}

export { NOISE };
