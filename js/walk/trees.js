// Trees: six grown models in three levels of detail. Where they stand, how tall and how wide comes from lidar; species are not surveyed.
// Twigs: pictures of Poly Haven models (CC0). Models: tools/build_trees.py.
import * as THREE from 'three';
import { lakeDist } from './world.js'; import { file, texture } from './load.js';
import { SEASON_GLSL } from './nature.js';

export async function loadTrees(base) {
  const [m, b, map] = await Promise.all([file(base + 'trees_mesh.json', 'json'), file(base + 'trees_mesh.bin', 'arrayBuffer'), texture(new THREE.TextureLoader(), base + 'sprays.webp')]);
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const out = { map, kinds: [] };
  const at = (g, k, T, off, n, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(new T(b, off, n * s), s, norm)), pos = (g, off, n) => { const I = new Int16Array(b, off, n * 3), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = I[i] / 8000; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); };
  for (const name in m) {
    const q = m[name], K = { name, fork: q.fork, r: q.r, wood: [], leaf: [] };
    for (let l = 0; l < 3; l++) {
      const [n, i, p, no, ix] = q['w' + l], w = new THREE.BufferGeometry(); pos(w, p, n); at(w, 'normal', Int8Array, no, n, 3, true); w.setIndex(new THREE.BufferAttribute(new Uint16Array(b, ix, i), 1)); K.wood.push(w);
      const [c, lp, ln, lu, la] = q['l' + l], g = new THREE.BufferGeometry(), A = new Uint8Array(b, la, c * 2), dep = new Uint8Array(c), card = new Uint8Array(c), I = new Uint16Array(c / 4 * 6); for (let j = 0; j < c; j++) { dep[j] = A[2 * j]; card[j] = Math.min(254, A[2 * j + 1]); } for (let j = 0, o = 0; j < c; j += 4) { I[o++] = j; I[o++] = j + 1; I[o++] = j + 2; I[o++] = j; I[o++] = j + 2; I[o++] = j + 3; }
      pos(g, lp, c); at(g, 'normal', Int8Array, ln, c, 3, true); at(g, 'uv', Uint16Array, lu, c, 2, true); g.setAttribute('dep', new THREE.BufferAttribute(dep, 1, true)); g.setAttribute('card', new THREE.BufferAttribute(card, 1, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); K.leaf.push(g);
    }
    out.kinds.push(K);
  }
  return out;
}
// how full the crowns are and what colour, by season and kind of tree; the few bare ones keep a wisp so near and far agree
const LEAF_GLSL = `attribute float card, dep; attribute vec2 kind; uniform float uSeason;\n${SEASON_GLSL}
  float leafOn(){ vec4 w = seasonW(uSeason + (kind.y - .5) * .25); float d = kind.x < .5 ? dot(w, vec4(.95, 1., .95, .90)) : kind.x < 1.5 ? dot(w, vec4(.80, 1., .70, .09)) : kind.x < 2.5 ? dot(w, vec4(.66, 1., .52, .05)) : dot(w, vec4(1., 1., .97, .93)); return card < d ? 1. : 0.; }
  vec3 leafTint(){ vec4 w = seasonW(uSeason + (kind.y - .5) * .25); if (kind.x < .5) return vec3(1.10, 1.14, .98) * w.x + vec3(1.) * w.y + vec3(1.02, .96, .92) * w.z + vec3(.92, .87, .88) * w.w; if (kind.x > 2.5) return mix(vec3(1.), vec3(.88, .88, .92), w.w);
    vec3 fall = kind.x < 1.5 ? mix(vec3(2.05, 1.42, .50), vec3(1.62, 1.36, .56), kind.y) : mix(vec3(1.75, .95, .60), vec3(1.6, .76, .56), kind.y); return vec3(1.22, 1.26, .85) * w.x + vec3(1.02, 1.04, .95) * w.y + fall * w.z + vec3(1.80, .92, .58) * w.w; }`;

// The lidar step took floodlight masts for thin trees. Nothing grows on courts, tracks, pitches, decks or in the pond.
const BARE = [[-417, 166, -337, 205], [-335, 191, -270, 300], [-434, 214, -345, 396], [-82, -712, 39, -584], [62, -816, 128, -732], [190, -824, 299, -686], [-4, -412, 112, -345], [-97, 176, -37, 226], [-72, 150, -58, 178], [200, -552, 209, -544]], FB = [[375.6, 326.5], [427.4, 367.7], [501.9, 278.1], [450.2, 237]];
const inP = (L, x, y) => { let k = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if (L[i][1] > y !== L[j][1] > y && x < (L[j][0] - L[i][0]) * (y - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) k = !k; return k; };
// Trees that the photos put elsewhere than the lidar did: [x, y] to take out, [x, y, height, crown radius, kind, model] to put in (kind 0 evergreen, 1 yellow, 2 red-brown in autumn)
// KIND: [x, y, kind] where a photo shows the colour of a tree that the lidar found
const OUT = [[-152.5, 376.5], [-158.5, 385.5], [-6.5, 370.5], [-2.5, 360.5], [-.5, 342.5], [2.5, 317.5], [7.5, 346.5], [-4.5, 194.5], [36.5, 396.5], [31.5, 391.5], [-31.5, 412.5], [-27.5, 409.5], [-63.5, 460.5], [105.5, 148.5], [111.5, 148.5], [108.5, 145.5], [97.5, 144.5], [204.5, 211.5], [192.5, 207.5], [90.5, 290.5], [144.5, 270.5], [-45.5, 175.5], [-121.5, 101.5], [-120.5, 111.5], [-139.5, 515.5], [7.5, -22.5], [6.5, -.5], [2.5, 10.5], [17.5, 15.5], [23.5, -26.5]], IN = [[91, 289.6, 14.6, 8.9], [-156.2, 376.2, 15.5, 11.5], [-161.5, 388.5, 14.5, 8.5], [-3.2, 367.7, 16.5, 11.5], [9.2, 342.3, 14.5, 8.8], [6.5, 324, 16.5, 9], [-1.8, 197.7, 12, 8.6], [-26.2, 230.6, 4.6, 1.3], [-15.5, 230, 4.8, 1.4], [-21.3, 220.7, 4.6, 1.3], [-27.4, 194.8, 4.2, 1.1], [-27, 208.4, 4.2, 1.1], [105.2, 153.2, 8.6, 2, 2, 3], [109, 149.1, 9.6, 2.1, 2, 4], [113.5, 153.8, 9.4, 2, 2, 3], [123, 139.2, 5.6, 2.2, 2, 3], [130.9, 138.4, 11.5, 5.6, 2, 4], [97.9, 144.1, 6.4, 2, 2, 3], [40.3, 367.6, 8.6, 4.4, 0],
  // round Cherry, Maes and Education (photos 042, 043, 044, 056), by the student health center and at the way to the library (027, 038); heights from the photos, crowns by eye
  [19.1, 14.4, 17, 3.7, 3], [23.4, -24.6, 16, 3.8, 3], [6.8, -1.5, 18, 3.8, 3], [5.2, -20.9, 18, 3.8, 3], [5.9, -32.4, 8.6, 1.8, 1, 4], [2.9, -29.6, 9, 1.8, 1, 3], [4.3, -25.1, 8.6, 1.7, 1, 4], [92.7, 28.7, 8.5, 2.4, 0, 4], [64.6, 154.3, 5, 1.8, 1, 3], [-112.5, 116.5, 15, 8.5, 0], [-137, 507.4, 16, 9, 0]];
const KIND = [[79.5, 152.5, 1], [83.5, 153.5, 1], [67.5, 152.5, 1], [69.5, 145.5, 1], [97.5, 144.5, 1], [19.5, 359.5, 1], [-119.5, 423.5, 0], [-42.5, 140.5, 1], [52.5, 279.1, 0], [37.9, 274, 0]];
const placed = (x, z) => IN.some(q => Math.hypot(q[0] - x, q[1] + z) < .2);
function sift(T, W) { const o = []; for (let i = 0; i < T.length; i += 4) { const x = T[i] / 20 - W.half, z = T[i + 1] / 20 - W.half, y = -z, h = T[i + 2] / 100, r = T[i + 3] / 100, mast = h / r > 5.2 && h > 15 && [[-60, -650, 105], [-355, 290, 105], [440, 302, 125], [244, -755, 75], [112, -778, 65]].some(q => Math.hypot(x - q[0], y - q[1]) < q[2]);
  if (mast || BARE.some(b => x > b[0] && y > b[1] && x < b[2] && y < b[3]) || inP(FB, x, y) || lakeDist(x, y) < .8 || W.bridges?.over(x, z) || OUT.some(q => Math.hypot(q[0] - x, q[1] - y) < .6)) continue; o.push(T[i], T[i + 1], T[i + 2], T[i + 3]); } for (const [x, y, h, r] of IN) o.push((x + W.half) * 20, (W.half - y) * 20, h * 100, r * 100); return new Uint16Array(o); }
export class Trees {
  constructor(W, buf, kit) {
    this.w = W; this.kit = kit; const T = sift(new Uint16Array(buf), W), n = W.nt = T.length / 4, t = W.trees = new Float32Array(n * 5), u = W.u, kinds = W.treeKind = {}; IN.forEach((q, j) => { if (q[4] !== undefined) kinds[n - IN.length + j] = q[4]; }); for (let i = 0; i < n - IN.length; i++) { const x = T[4 * i] / 20 - W.half, y = W.half - T[4 * i + 1] / 20, q = KIND.find(q => Math.hypot(q[0] - x, q[1] - y) < 1); if (q) kinds[i] = q[2]; }
    for (let i = 0; i < n; i++) { let x = T[4 * i] / 20 - W.half, z = T[4 * i + 1] / 20 - W.half; if (!placed(x, z) && (W.onWalk(x, z, .25) || (!W.lawnAt(x, z, .6) && !W.onField(x, z, 1)))) { const q = W.aside(x, z, .7); if (q) { [x, z] = q; W.moved = (W.moved || 0) + 1; } else if (W.onWalk(x, z, .1)) { W.felled = (W.felled || 0) + 1; T[4 * i + 2] = 0; } } for (const [a, b] of W.keep || []) { const d = Math.hypot(x - a, z - b); if (d < 2.6) { const k = 2.6 / Math.max(d, .1); x = a + (x - a || .1) * k; z = b + (z - b) * k; W.shifted = (W.shifted || 0) + 1; } }      // no trunk in a photo orb
      t.set([x, W.height(x, z), z, T[4 * i + 2] / 100, T[4 * i + 3] / 100], 5 * i); }
    this.v = new Uint8Array(n); this.sx = new Float32Array(n); for (let i = 0; i < n; i++) { const h = t[5 * i + 3], r = t[5 * i + 4], k = W.kindOfTree(i), q = (i * .3819) % 1; this.v[i] = k === 3 ? 5 : k ? 3 + (q > .5) : h / r > 2.3 ? 2 : q < .42 ? 0 : q < .8 ? 1 : 2; const j = i - n + IN.length; if (j >= 0 && IN[j][5] !== undefined) this.v[i] = IN[j][5]; this.sx[i] = Math.max(r * 1.05, h / (k === 3 ? 9 : j >= 0 && IN[j][4] ? 4.6 : 2.9)); }
    for (let i = 0; i < n; i++) { const x = t[5 * i], z = t[5 * i + 2]; if (Math.abs(x) < 960 && Math.abs(z) < 990) W.solid.round(x, z, this.trunkR(i, .7) * 1.04); }
    const leaf = this.leafM = new THREE.MeshLambertMaterial({ map: kit.map, alphaTest: .5, side: THREE.DoubleSide, alphaToCoverage: true });
    leaf.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: u.time, uBack: u.back, uSnow: u.snow, uSeason: u.season, uWind: u.wind });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind; varying vec3 vIn; varying vec3 vTint;\n' + LEAF_GLSL)
        .replace('#include <begin_vertex>', `float lf = leafOn(); vec3 transformed = position * lf; vIn = vec3(dep, position.y, normal.y); vTint = leafTint();
          float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5; transformed.xz += lf * (vec2(sin(uTime * 1.3 + ph + position.y * 3.), cos(uTime * 1.1 + ph + position.x * 3.)) * .010 * position.y * (.6 + 1.6 * uWind) + vec2(sin(uTime * 3.7 + position.x * 21. + card * 40.), cos(uTime * 4.1 + position.z * 19.)) * (.0016 + .008 * uWind));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn, vTint; uniform vec3 uBack; uniform float uSnow;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1.15, .55) * uBack * smoothstep(.55, 1., vIn.x);')
        .replace('#include <alphatest_fragment>', `vec2 tx = vMapUv * vec2(textureSize(map, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
          diffuseColor.a = clamp((diffuseColor.a * (1. + lod * .22) - .42) / max(fwidth(diffuseColor.a), .0001) + .5, 0., 1.); vec3 gn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.10, .30, abs(dot(gn, normalize(vViewPosition)))); if (diffuseColor.a < .5) discard;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint * mix(.52, 1.28, smoothstep(.35, .98, vIn.x)) * mix(.82, 1.10, smoothstep(-.5, .7, vIn.z)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .83, .88), uSnow * smoothstep(.15, .8, vIn.z) * .75);');
    };
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: kit.map, alphaTest: .42, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.uniforms.uSeason = u.season; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LEAF_GLSL).replace('#include <begin_vertex>', 'vec3 transformed = position * leafOn();'); };
    const wood = new THREE.MeshLambertMaterial({ color: 0xffffff }), bark = W.bark;
    wood.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB, vBn; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = (instanceMatrix * vec4(position, 1.)).xyz; vBn = abs(normalize(mat3(instanceMatrix) * normal)); vH = position.y;');
      if (bark) s.uniforms.uBark = { value: bark };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vB, vBn; varying float vH; ${bark ? 'uniform sampler2D uBark;' : ''} float wh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float wn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(wh(i), wh(i+vec3(1,0,0)), f.x), mix(wh(i+vec3(0,1,0)), wh(i+vec3(1,1,0)), f.x), f.y), mix(mix(wh(i+vec3(0,0,1)), wh(i+vec3(1,0,1)), f.x), mix(wh(i+vec3(0,1,1)), wh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', (bark ? '#include <color_fragment>\nvec3 bw = pow(vBn, vec3(3.)); bw /= bw.x + bw.y + bw.z; diffuseColor.rgb = (texture2D(uBark, vB.zy * vec2(1.5, .8)).rgb * bw.x + texture2D(uBark, vB.xy * vec2(1.5, .8)).rgb * bw.z + texture2D(uBark, vB.xz * 1.3).rgb * bw.y) * vec3(2.7, 2.85, 3.0) * (.7 + .6 * wn(vB * 1.7));' : '#include <color_fragment>\ndiffuseColor.rgb *= vec3(.205, .165, .133) * (.45 + .75 * smoothstep(.25, .7, wn(vB * vec3(26., 5., 26.))) * (.6 + .6 * wn(vB * 3.)));') + ' diffuseColor.rgb *= mix(1., .62, smoothstep(.35, .8, vH));');
    };
    const low = W.q.low, cap = low ? [14, 90] : [80, 320], cnt = [0, 0, 0, 0, 0, 0]; for (const k of this.v) cnt[k]++;
    const mk = (g, m, c, sh) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, c)); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = !low && sh; o.count = 0; W.group.add(o); return o; };
    this.sets = kit.kinds.map((K, k) => [0, 1, 2].map(l => { const c = Math.min(cnt[k], cap[l] ?? 1e9), g = K.leaf[l], w = mk(K.wood[l], wood, c, l < 2), f = mk(g, leaf, c, l < 2); f.customDepthMaterial = dm; g.setAttribute('kind', f.kind = new THREE.InstancedBufferAttribute(new Float32Array(f.instanceMatrix.count * 2), 2)); f.setColorAt(0, new THREE.Color()); return { w, f, c }; }));
    this.R = low ? [13, 62, 480] : [42, 150, 1600];
  }
  forkY(i) { return this.kit.kinds[this.v[i]].fork * this.w.trees[5 * i + 3]; }
  // Where the thick wood of a model is, in cells of about 20 cm: the forks of an oak begin at head height and reach out over the lawn. Twigs are left out
  thick(v) {
    const K = this.kit.kinds[v]; if (K.cells) return K.cells; const S = K.cells = new Set(), P = K.wood[0].attributes.position, I = K.wood[0].index.array, a = [0, 0, 0], q = j => [P.getX(j) * 8, P.getY(j) * 14, P.getZ(j) * 8], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let i = 0; i < I.length; i += 3) { const A = q(I[i]), B = q(I[i + 1]), C = q(I[i + 2]), l = [far(A, B), far(B, C), far(C, A)]; if (Math.min(...l) < .075) continue; const n = Math.ceil(Math.max(...l) / .12); for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) { for (let k = 0; k < 3; k++) a[k] = Math.floor((A[k] + (B[k] - A[k]) * s / n + (C[k] - A[k]) * t / n) / .2) + 128; S.add(a[0] << 16 | a[1] << 8 | a[2]); } }
    return S;
  }
  // the trees whose limbs may reach a place, and whether a point lies in one of them
  about(x, z, r) { const t = this.w.trees, L = []; for (let i = 0; i < this.w.nt; i++) if (t[5 * i + 3] && Math.abs(t[5 * i] - x) < r && Math.abs(t[5 * i + 2] - z) < r) { const a = (i * .754877) % 1 * 6.283; L.push([t[5 * i], t[5 * i + 1] - .06, t[5 * i + 2], 40 / this.sx[i], 70 / t[5 * i + 3], Math.cos(a), Math.sin(a), this.thick(this.v[i])]); } return L; }
  inWood(L, x, y, z) { for (const [a, b, c, sx, sy, C, S, K] of L) { const X = x - a, Z = z - c, i = Math.floor((X * C - Z * S) * sx) + 128, j = Math.floor((y - b) * sy) + 128, k = Math.floor((X * S + Z * C) * sx) + 128; if (i >= 0 && i < 256 && j >= 0 && j < 256 && k >= 0 && k < 256 && K.has(i << 16 | j << 8 | k)) return true; } return false; }
  // a limb hangs low enough here to be in the way of a ball
  low(x, z) { const L = this.about(x, z, 10), g = this.w.stand(x, z); for (let y = .4; L.length && y < 3.2; y += .2) if (this.inWood(L, x, g + y, z)) return true; return false; }
  // how thick trunk i is at this height above the ground
  trunkR(i, up) { const q = Math.min(1, up / Math.max(.5, this.forkY(i))); return this.kit.kinds[this.v[i]].r * this.sx[i] * (1 - .16 * q + .62 * Math.exp(-q * 7.5)); }
  place(x, z) {
    const W = this.w, t = W.trees, [R0, R1, R2] = this.R, N = this.sets.map(() => [0, 0, 0]);
    for (let i = 0; i < W.nt; i++) {
      const o = 5 * i, dx = t[o] - x, dz = t[o + 2] - z, d = Math.hypot(dx, dz); if (d > R2) continue; const v = this.v[i], S3 = this.sets[v]; let l = d < R0 ? 0 : d < R1 ? 1 : 2; while (l < 2 && N[v][l] >= S3[l].c) l++;
      const s = S3[l], j = N[v][l]++, q = (i * .754877) % 1, k = W.kindOfTree(i); if (j >= s.c) { N[v][l]--; continue; }
      P.set(t[o], t[o + 1] - .06, t[o + 2]); Q.setFromAxisAngle(UP, q * 6.283); S.set(this.sx[i], t[o + 3], this.sx[i]); M.compose(P, Q, S); s.w.setMatrixAt(j, M); s.f.setMatrixAt(j, M); s.f.kind.setXY(j, k, (q * 7) % 1);
      if (k === 3) C.setRGB(.80 + q * .2, .98 + q * .15, .72); else if (k) C.setRGB(1.02 + q * .2, 1.0 + q * .14, .78); else C.setRGB(.78 + q * .20, .92 + q * .14, .52 + q * .10); s.f.setColorAt(j, C);
    }
    this.sets.forEach((S3, v) => S3.forEach((s, l) => { s.w.count = s.f.count = N[v][l]; s.w.visible = s.f.visible = N[v][l] > 0; s.w.instanceMatrix.needsUpdate = s.f.instanceMatrix.needsUpdate = s.f.instanceColor.needsUpdate = s.f.kind.needsUpdate = true; }));
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
