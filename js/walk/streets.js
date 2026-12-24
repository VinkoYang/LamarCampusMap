// Roads, parking lots, walks, kerbs, paint and parked cars. Data from tools/build_streets.py.
import * as THREE from 'three';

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
  flat('av', 'ai', .015, paving(world, true)); flat('cv', 'ci', .05, paving(world, false));

  // kerbs: a low light strip on the edge of the asphalt
  const kn = arr('kn', Uint16Array), kv = arr('kv', Int16Array), P = [], N = [], I = []; let o = 0;
  for (const n of kn) {
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), x = kv[o + 2 * k] / U, y = kv[o + 2 * k + 1] / U; let dx = (kv[o + 2 * b] - kv[o + 2 * a]), dy = kv[o + 2 * b + 1] - kv[o + 2 * a + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const q = P.length / 3, g = world.height(x, -y), w = .09;
      for (const [s, h, ny] of [[1, -.05, 0], [1, .13, 0], [1, .13, 1], [-1, .13, 1], [-1, .13, 0], [-1, -.05, 0]]) { P.push(x - dy * w * s, g + h, -(y + dx * w * s)); N.push(ny ? 0 : -dy * s, ny, ny ? 0 : -dx * s); }
      if (k) for (const j of [0, 2, 4]) I.push(q - 6 + j, q + j, q + j + 1, q - 6 + j, q + j + 1, q - 5 + j);
    }
    o += 2 * n;
  }
  const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); kg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); kg.setIndex(I);
  const km = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: .95, side: THREE.DoubleSide }); world.snowy(km); const kerb = new THREE.Mesh(kg, km); kerb.receiveShadow = true; world.group.add(kerb);

  // painted lines
  const mp = arr('mp', Int16Array), mw = arr('mw', Uint8Array), n = mp.length / 4, p = new Float32Array(12 * n), c = new Float32Array(12 * n), nn = new Float32Array(12 * n), ix = new Uint32Array(6 * n);
  for (let k = 0; k < n; k++) {
    const x0 = mp[4 * k] / U, y0 = mp[4 * k + 1] / U, x1 = mp[4 * k + 2] / U, y1 = mp[4 * k + 3] / U, l = Math.hypot(x1 - x0, y1 - y0) || 1, w = mw[2 * k] / 200, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w, yel = mw[2 * k + 1];
    [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]].forEach(([x, y], j) => { const q = 12 * k + 3 * j; p[q] = x; p[q + 1] = world.height(x, -y) + .035; p[q + 2] = -y; nn[q + 1] = 1; c[q] = yel ? .78 : .80; c[q + 1] = yel ? .50 : .80; c[q + 2] = yel ? .07 : .77; });
    ix.set([4 * k, 4 * k + 1, 4 * k + 2, 4 * k, 4 * k + 2, 4 * k + 3], 6 * k);
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(p, 3)); mg.setAttribute('color', new THREE.BufferAttribute(c, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); mg.setIndex(new THREE.BufferAttribute(ix, 1));
  const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 });
  mm.onBeforeCompile = s => { s.uniforms.uSnow = world.u.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uSnow;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = (.62 + .38 * smoothstep(.25, .6, vn(vW.xz * 2.3) * .6 + vn(vW.xz * 14.) * .4)) * (1. - .85 * uSnow);'); };
  const paint = new THREE.Mesh(mg, mm); paint.receiveShadow = true; paint.renderOrder = 1; world.group.add(paint);

  // parked cars
  const cp = arr('cp', Int16Array), cc = arr('cc', Uint8Array), m = cp.length / 3, cars = world.cars = []; const col = new THREE.Color();
  for (let k = 0; k < m; k++) {
    const x = cp[3 * k] / U, z = -cp[3 * k + 1] / U, r = (k * .618034) % 1, type = r < .40 ? 0 : r < .76 ? 1 : 2; if (world.at(x, z) || world.stand(x, z) > world.height(x, z)) continue;
    const f = v => Math.pow(v / 255, 2.2), a = f(cc[3 * k]), b = f(cc[3 * k + 1]), d = f(cc[3 * k + 2]), L = (a + b + d) / 3, g = L > .42 ? 1.5 : L < .1 ? .45 : 1, s = L > .1 && L < .4 ? 1.7 : 1.1;    // photo haze flattens car colours
    cars.push({ x, z, y: world.height(x, z), a: cp[3 * k + 2] / 1e4 + (r - .5) * .05, type, c: [Math.max(0, L + (a - L) * s) * g, Math.max(0, L + (b - L) * s) * g, Math.max(0, L + (d - L) * s) * g] });
  }
  const mat = carMaterial(world); world.carMeshes = [0, 1, 2].map(t => { const i = new THREE.InstancedMesh(carGeometry(t), mat, cars.filter(q => q.type === t).length || 1); i.castShadow = !world.q.low; i.receiveShadow = true; i.frustumCulled = false; i.count = 0; i.setColorAt(0, col); world.group.add(i); return i; });
  world.carHash = new Map(); for (const q of cars) { const k = Math.floor(q.x / 6) * 4096 + Math.floor(q.z / 6); (world.carHash.get(k) || world.carHash.set(k, []).get(k)).push(q); }
}

export function placeCars(world, x, z) {
  if (!world.cars) return; const R = world.q.low ? 170 : 620, n = [0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(), E = new THREE.Euler();
  for (const c of world.cars) {
    if (Math.hypot(c.x - x, c.z - z) > R || c.gone) continue; const m = world.carMeshes[c.type], d = 1.2, ca = Math.cos(c.a), sa = Math.sin(c.a);
    const pitch = Math.atan2(world.height(c.x + ca * d, c.z - sa * d) - world.height(c.x - ca * d, c.z + sa * d), 2 * d);
    E.set(0, c.a, pitch, 'YXZ'); m.setMatrixAt(n[c.type], M.compose(P.set(c.x, c.y + .02, c.z), Q.setFromEuler(E), S)); m.setColorAt(n[c.type]++, C.setRGB(...c.c));
  }
  world.carMeshes.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
}
export function carAt(world, x, z, pad) {
  if (!world.carHash) return null; const i = Math.floor(x / 6), j = Math.floor(z / 6);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const c of world.carHash.get(a * 4096 + b) || []) {
    const dx = x - c.x, dz = z - c.z, ca = Math.cos(c.a), sa = Math.sin(c.a); if (Math.abs(dx * ca - dz * sa) < 2.35 + pad && Math.abs(dx * sa + dz * ca) < .95 + pad) return c;
  }
  return null;
}

function paving(world, asphalt) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: asphalt ? -1 : -2, polygonOffsetUnits: asphalt ? -4 : -8 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: world.u.wet, uSnow: world.u.snow, uTop: world.u.skyTop, uLow: world.u.skyLow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uWet, uSnow; uniform vec3 uTop, uLow; float gPud;` + NOISE)
      .replace('#include <color_fragment>', `vec2 q = vW.xz; float dist = length(vViewPosition), fine = 1. - smoothstep(4., 26., dist), mid = 1. - smoothstep(30., 160., dist);
        float grit = mix(.5, vn(q * 58.) * .5 + vn(q * 131.) * .5, fine), wide = vn(q * .07) * .6 + vn(q * .31) * .4;
        ${asphalt ? `vec3 col = mix(vec3(.122, .121, .118), vec3(.205, .200, .190), wide) * (.76 + .48 * grit);
        float stone = smoothstep(.80, .92, vn(q * 74.)) * fine; col += stone * .07;
        float cr = abs(vn(q * .55 + 3.) - .5) + abs(vn(q * 2.7) - .5) * .22; col *= 1. - .55 * smoothstep(.016, .004, cr) * mid;
        col *= 1. - .10 * smoothstep(.62, .9, vn(q * .9 + 40.)) * mid;` : `vec3 col = mix(vec3(.46, .44, .40), vec3(.60, .575, .53), wide) * (.86 + .28 * grit);
        vec2 jt = abs(fract(q / 1.55) - .5) * 1.55; float w = fwidth(q.x) + fwidth(q.y); float jn = smoothstep(.775 - .018 - w, .775 - .006, max(jt.x, jt.y)); col *= 1. - .38 * jn * (1. - smoothstep(.02, .22, w));
        col *= .93 + .14 * h2(floor(q / 1.55 + .5)); col *= 1. - .18 * smoothstep(.6, .85, vn(q * 1.3));`}
        gPud = uWet * smoothstep(.50, .66, vn(q * .23 + 7.) * .7 + vn(q * .9) * .3); col *= 1. - .45 * uWet;
        float sn = uSnow * smoothstep(${asphalt ? '.40, .62' : '.18, .5'}, vn(q * .5) * .6 + vn(q * 3.) * .4 + .1); col = mix(col, vec3(.80, .83, .88), sn * ${asphalt ? '.75' : '.92'});
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.95, .42, uWet), .06, gPud);')
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize(vViewPosition), rw = (vec4(reflect(-vd, normal), 0.) * viewMatrix).xyz; float fre = pow(1. - clamp(dot(vd, normal), 0., 1.), 4.);
        totalEmissiveRadiance += mix(uLow, uTop, smoothstep(0., .6, rw.y)) * (gPud * (.05 + .75 * fre) + uWet * .22 * fre);`);
  };
  m.customProgramCacheKey = () => 'paving' + asphalt;      // the two shaders differ only inside the template
  return m;
}

// ── vehicles: parts are 0 paint, 1 glass, 2 black, 3 metal, 4 head lamp, 5 tail lamp ──
export function builder() {
  const p = [], n = [], t = [], ix = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const quad = (a, b, c, d, part) => { const k = p.length / 3; A.set(...b).sub(C.set(...a)); B.set(...d).sub(C.set(...a)); if (A.lengthSq() < 1e-8) A.set(...c).sub(C.set(...a)); A.cross(B).normalize(); for (const v of [a, b, c, d]) { p.push(...v); n.push(A.x, A.y, A.z); t.push(part); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  return { quad, box(x0, y0, z0, x1, y1, z1, part, top = part) {
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], part); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part);
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], part); },
    wheel(x, y, z, r, w, seg = 12) { for (const s of [1, -1]) for (let i = 0; i < seg; i++) { const a = i / seg * 6.28318, b = (i + 1) / seg * 6.28318, q = (h, k, zz) => [x + Math.cos(h) * r * k, y + Math.sin(h) * r * k, zz], zo = z + s * w / 2, F = (e, f, g, h, pt) => s > 0 ? quad(e, f, g, h, pt) : quad(h, g, f, e, pt);
        F(q(a, .62, zo), q(a, 1, zo), q(b, 1, zo), q(b, .62, zo), 2); F(q(a, 0, zo), q(a, .62, zo), q(b, .62, zo), q(b, 0, zo), 3); if (s > 0) quad(q(a, 1, z + w / 2), q(a, 1, z - w / 2), q(b, 1, z - w / 2), q(b, 1, z + w / 2), 2); } },
    // rows of outline points from back to front, joined; each outline runs left to right over the top
    loft(S, part) { for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < S[i].length; j++) quad(S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1], typeof part === 'function' ? part(i, j) : part); },
    geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('pt', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(ix); return g; } };
}
export function carGeometry(type) {
  const b = builder(), sec = (x, lo, mid, hi, w, k = .9) => [[x, lo, w * .94], [x, mid, w], [x, hi, w * k], [x, hi + .02, 0], [x, hi, -w * k], [x, mid, -w], [x, lo, -w * .94]];
  const cab = (x, y, w) => [[x, y[0], w], [x, y[1], w * .82], [x, y[1] + .03, 0], [x, y[1], -w * .82], [x, y[0], -w]];
  const nose = (S, i, f) => { const s = S[i]; for (const [a, c] of [[0, 6], [1, 5], [2, 4]]) { const d = [[0, 6], [1, 5], [2, 4]].findIndex(q => q[0] === a); if (d < 2) { const u = s[a + 1], v = s[c - 1]; f ? b.quad(s[a], s[c], v, u, 0) : b.quad(s[c], s[a], u, v, 0); } } };
  let S, wx, r, len;
  if (type === 0) {
    S = [sec(-2.3, .45, .72, .92, .78), sec(-2.15, .3, .68, 1.0, .86), sec(-1.2, .27, .68, .99, .9), sec(.75, .27, .68, .95, .9), sec(1.75, .28, .64, .84, .88), sec(2.2, .32, .58, .72, .82), sec(2.33, .4, .54, .64, .72)];
    const w = .78, c = [[[-1.75, .98, w], [-1.0, 1.4, w * .78], [-1.0, 1.4, -w * .78], [-1.75, .98, -w]], [[-1.0, 1.4, w * .78], [.15, 1.43, w * .78], [.15, 1.43, -w * .78], [-1.0, 1.4, -w * .78]], [[.15, 1.43, w * .78], [1.0, .93, w], [1.0, .93, -w], [.15, 1.43, -w * .78]]];
    c.forEach((q, i) => b.quad(q[0], q[1], q[2], q[3], i === 1 ? 0 : 1)); for (const s of [1, -1]) { const F = (...q) => s > 0 ? b.quad(...q) : b.quad(q[3], q[2], q[1], q[0], q[4]); F([-1.75, .98, w * s], [-.45, .97, w * s], [-.45, 1.42, w * .78 * s], [-1.0, 1.4, w * .78 * s], 1); F([-.45, .97, w * s], [1.0, .93, w * s], [.15, 1.43, w * .78 * s], [-.45, 1.42, w * .78 * s], 1); }
    wx = 1.36; r = .33; len = 2.33;
  } else if (type === 1) {
    S = [sec(-2.28, .5, .85, 1.1, .84), sec(-2.2, .36, .8, 1.12, .92), sec(-1.2, .33, .78, 1.12, .95), sec(.8, .33, .78, 1.08, .95), sec(1.7, .34, .76, 1.03, .93), sec(2.2, .38, .7, .92, .88), sec(2.33, .46, .66, .8, .8)];
    const w = .84, y = 1.72; for (const q of [[[-2.2, 1.12, w], [-1.95, y - .03, w * .84], [-1.95, y - .03, -w * .84], [-2.2, 1.12, -w], 1], [[-1.95, y - .03, w * .84], [.1, y, w * .84], [.1, y, -w * .84], [-1.95, y - .03, -w * .84], 0], [[.1, y, w * .84], [.95, 1.07, w], [.95, 1.07, -w], [.1, y, -w * .84], 1]]) b.quad(...q);
    for (const s of [1, -1]) { const F = (...q) => s > 0 ? b.quad(...q) : b.quad(q[3], q[2], q[1], q[0], q[4]); F([-2.2, 1.12, w * s], [-.55, 1.11, w * s], [-.55, y, w * .84 * s], [-1.95, y - .03, w * .84 * s], 1); F([-.55, 1.11, w * s], [.95, 1.07, w * s], [.1, y, w * .84 * s], [-.55, y, w * .84 * s], 1); }
    wx = 1.4; r = .37; len = 2.33;
  } else {
    S = [sec(-2.75, .55, .9, 1.2, .92, .97), sec(-2.7, .45, .85, 1.22, .97, .97), sec(-.75, .42, .85, 1.22, .97, .97), sec(.9, .42, .85, 1.2, .97, .95), sec(2.0, .43, .85, 1.16, .96, .93), sec(2.65, .45, .8, 1.08, .93), sec(2.75, .55, .78, .98, .88)];
    const w = .88, y = 1.86; for (const q of [[[-.75, 1.22, w], [-.62, y, w * .86], [-.62, y, -w * .86], [-.75, 1.22, -w], 1], [[-.62, y, w * .86], [.55, y + .02, w * .86], [.55, y + .02, -w * .86], [-.62, y, -w * .86], 0], [[.55, y + .02, w * .86], [1.25, 1.18, w], [1.25, 1.18, -w], [.55, y + .02, -w * .86], 1]]) b.quad(...q);
    for (const s of [1, -1]) { const F = (...q) => s > 0 ? b.quad(...q) : b.quad(q[3], q[2], q[1], q[0], q[4]); F([-.75, 1.22, w * s], [1.25, 1.18, w * s], [.55, y + .02, w * .86 * s], [-.62, y, w * .86 * s], 1); }
    b.quad([-2.6, 1.245, .78], [-.85, 1.245, .78], [-.85, 1.245, -.78], [-2.6, 1.245, -.78], 2); wx = 1.75; r = .42; len = 2.75;
  }
  b.loft(S, 0); nose(S, S.length - 1, false); nose(S, 0, true); const f = S[S.length - 1], y = (f[1][1] + f[2][1]) / 2, z = f[1][2];
  b.box(len - .08, y - .02, z * .5, len + .02, y + .12, z * .98, 4); b.box(len - .08, y - .02, -z * .98, len + .02, y + .12, -z * .5, 4); b.box(len - .04, y - .22, -z * .55, len + .025, y - .04, z * .55, 2);
  const yb = (S[0][1][1] + S[0][2][1]) / 2, zb = S[0][1][2]; b.box(-len - .02, yb, zb * .55, -len + .08, yb + .16, zb * .98, 5); b.box(-len - .02, yb, -zb * .98, -len + .08, yb + .16, -zb * .55, 5);
  b.box(-len + .2, .2, -.8, len - .2, .34, .8, 2); const zw = S[2][1][2] - .1; for (const x of [-wx, wx]) for (const q of [zw, -zw]) b.wheel(x, r, q, r, .22);
  return b.geometry();
}
export function carMaterial(world) {
  const m = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .15, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTop: world.u.skyTop, uLow: world.u.skyLow, uNight: world.u.night, uSnow: world.u.snow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pt; flat varying float vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = pt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vP; uniform vec3 uTop, uLow; uniform float uNight, uSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nint pa = int(vP + .5); if (pa == 1) diffuseColor.rgb = vec3(.018, .022, .026); else if (pa == 2) diffuseColor.rgb = vec3(.016); else if (pa == 3) diffuseColor.rgb = vec3(.42, .43, .44); else if (pa == 4) diffuseColor.rgb = vec3(.85); else if (pa == 5) diffuseColor.rgb = vec3(.42, .012, .012);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pa == 1 ? .08 : pa == 2 ? .85 : roughness;')
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize(vViewPosition), rw = (vec4(reflect(-vd, normal), 0.) * viewMatrix).xyz; float fre = pow(1. - abs(dot(vd, normal)), 3.);
        if (pa < 2) totalEmissiveRadiance += mix(uLow * .35, mix(uLow, uTop, smoothstep(0., .6, rw.y)), smoothstep(-.05, .1, rw.y)) * (pa == 1 ? .16 + .6 * fre : .05 + .38 * fre);
        float up = (vec4(normal, 0.) * viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .85, .9), uSnow * smoothstep(.55, .9, up));`);
  };
  return m;
}
export { NOISE };
