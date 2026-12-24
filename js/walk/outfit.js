// Clothes and things people carry. One avatar serves many people: its shirt and trousers are dyed separately, and it gets a cap,
// a backpack, headphones, glasses, a book, a phone or a cup. Nobody here is a real person.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';
import { STYLES, specs, lensMat } from './specs.js';

const TOPS = ['#a5131f', '#c8102e', '#e9e6df', '#20242a', '#1f355e', '#2e5a3c', '#c79a2e', '#7fa9c9', '#8d9297', '#6b1f33', '#2f7d7b', '#8a7bb0', '#c96a2b', '#d8a9b0', '#4d6b8a', '#59633a'], LEGS = ['#2b3d5c', '#3f5878', '#17191d', '#a58d68', '#5e6266', '#4a4a35', '#6d86a3', '#3a2c26'], PACKS = ['#1d2126', '#7a1520', '#23395d', '#47553a', '#6a6d72', '#b0752c'];
const rng = s => { let a = s * 2654435761 >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };

// what the texture shows: which parts of the mesh are top and which are trousers, how bright each is, and the colour of the skin
export function study(a, img, joints) {
  const g = a.g, P = g.attributes.position, U = g.attributes.uv, S = g.attributes.skinIndex, n = P.count, hip = a.hip, own = new Int32Array(n).map((_, i) => i), find = i => { while (own[i] !== i) i = own[i] = own[own[i]]; return i; }, seen = new Map();
  for (let i = 0; i < n; i++) { const k = (U.getX(i) * 4096 | 0) * 8192 + (U.getY(i) * 4096 | 0); if (seen.has(k)) own[find(i)] = find(seen.get(k)); else seen.set(k, i); }
  const q = g.groups.find(q => q.materialIndex === 0), I = g.index.array; for (let i = q.start; i < q.start + q.count; i += 3) { own[find(I[i])] = find(I[i + 1]); own[find(I[i + 2])] = find(I[i + 1]); }
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 256, 256); const D = x.getImageData(0, 0, 256, 256).data, at = i => { const u = Math.min(255, U.getX(i) * 256 | 0), v = Math.min(255, (1 - U.getY(i)) * 256 | 0), k = (v * 256 + u) * 4; return [D[k] / 255, D[k + 1] / 255, D[k + 2] / 255].map(v => v ** 2.2); };
  const isle = new Map(), body = new Uint8Array(n); for (let i = q.start; i < q.start + q.count; i++) body[I[i]] = 1;
  const hand = joints.map(j => /Hand|Finger/.test(j)), foot = joints.map(j => /Foot|Toe/.test(j)), leg = joints.map(j => /Thigh|Calf/.test(j)), skin = [];
  for (let i = 0; i < n; i++) { if (!body[i]) continue; const r = find(i), e = isle.get(r) || isle.set(r, { n: 0, leg: 0, foot: 0, y: 0, hi: -9 }).get(r), j = S.getX(i), y = P.getY(i); e.n++; e.y += y; e.hi = Math.max(e.hi, y); if (leg[j]) e.leg++; if (foot[j]) e.foot++; if (hand[j]) skin.push(at(i)); }
  const med = k => { const L = skin.map(s => s[k]).sort((a, b) => a - b); return L[L.length >> 1] ?? .4; }, sk = [med(0), med(1), med(2)], z = new Uint8Array(2 * n), lum = [[0, 0], [0, 0]], ss = sk[0] + sk[1] + sk[2];
  for (let i = 0; i < n; i++) { if (!body[i]) continue; const e = isle.get(find(i)), j = S.getX(i); if (hand[j] || foot[j]) continue; const shoe = e.foot > e.n * .4; if (shoe) continue; const mean = e.y / e.n, k = mean < hip - .05 && e.leg > e.n * .3 ? 1 : 0; z[2 * i + k] = 255; const t = at(i), s = t[0] + t[1] + t[2] || .001, far = Math.hypot(t[0] / s - sk[0] / ss, t[1] / s - sk[1] / ss); if (far > .06 || s < ss * .3) { lum[k][0] += t[0] * .2126 + t[1] * .7152 + t[2] * .0722; lum[k][1]++; } }
  g.setAttribute('dye', new THREE.BufferAttribute(z, 2, true)); a.skin = sk; a.lum = lum.map(l => l[1] ? Math.max(.012, l[0] / l[1]) : .1);
  // head, chest and back sizes for things that are worn
  const h = joints.indexOf('Head'), b = new THREE.Box3(), v = new THREE.Vector3(), hg = g.groups.find(q => q.materialIndex === 1); for (let i = hg.start; i < hg.start + hg.count; i++) { v.fromBufferAttribute(P, I[i]); if (v.y > a.head.y + .02) b.expandByPoint(v); } a.skull = b; let back = 0, front = 0; for (let i = 0; i < n; i++) if (body[i] && Math.abs(P.getX(i)) < .13 && Math.abs(P.getY(i) - (hip + .36)) < .12) { back = Math.min(back, P.getZ(i)); front = Math.max(front, P.getZ(i)); } a.back = back; a.front = front; a.bald = !(g.groups.find(q => q.materialIndex === 2)?.count > 900);
}
function dyed(a, top, legs) {
  const m = a.mat[0].clone(), t = new THREE.Color(top || '#fff'), l = new THREE.Color(legs || '#fff'), u = { uT: { value: new THREE.Vector4(t.r, t.g, t.b, top ? 1 : 0) }, uL: { value: new THREE.Vector4(l.r, l.g, l.b, legs ? 1 : 0) }, uS: { value: new THREE.Vector3(...a.skin) }, uM: { value: new THREE.Vector2(...a.lum) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 dye; varying vec2 vDye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = dye;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDye; uniform vec4 uT, uL; uniform vec3 uS; uniform vec2 uM;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float s = c.r + c.g + c.b + 1e-4, k = uS.r + uS.g + uS.b, y = dot(c, vec3(.2126, .7152, .0722)); float far = distance(c.rg / s, uS.rg / k), skin = (1. - smoothstep(.035, .075, far)) * smoothstep(.25, .5, s / k);
        float a = step(.5, vDye.x) * uT.a, b = step(.5, vDye.y) * uL.a; vec3 t = uT.rgb * clamp(y / uM.x, .12, 1.9), l = uL.rgb * clamp(y / uM.y, .12, 1.9); c = mix(c, t, a * (1. - skin)); c = mix(c, l, b * (1. - skin)); diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => 'dye'; return m;
}
// ── things ──
let mat, glass; const G = {}, M4 = () => new THREE.Matrix4(), geo = (k, f) => G[k] ||= f().geometry();
const things = {
  book: c => geo('book' + c, () => new Kit().box(-.085, 0, 0, .17, .24, .012, c, 0).box(.085, 0, 0, .17, .24, .012, c, 0).box(-.08, 0, .010, .155, .225, .012, '#f3efe4', .05).box(.08, 0, .010, .155, .225, .012, '#f3efe4', .05)),
  phone: () => geo('phone', () => new Kit().box(0, 0, 0, .072, .148, .009, '#15181b', 0).box(0, 0, .006, .064, .136, .002, '#9fc4e8', .55)),
  cup: () => geo('cup', () => new Kit().cyl(0, -.06, 0, .030, .040, .12, '#f4f1ea', .05, 12).cyl(0, .055, 0, .043, .040, .016, '#3a2a22', 0, 12).cyl(0, -.025, 0, .036, .040, .05, '#a5131f', 0, 12)),
  mic: () => geo('mic', () => new Kit().cyl(0, -.10, 0, .014, .018, .15, '#17191c', 0, 8).ball(0, .07, 0, .029, '#8b8f94', 0)),
};
const crown = () => { const g = new THREE.SphereGeometry(1, 24, 10, 0, 6.2832, 0, 1.56), p = g.attributes.position, f = v => Math.sign(v) * Math.abs(v) ** .72; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), k = r > .001 ? f(r) / r : 0; p.setXYZ(i, x * k, f(Math.max(0, y)), z * k); } g.computeVertexNormals(); return g; };
const local = (a, j, m) => a.inv[j].clone().multiply(m);      // a place given in the standing body, carried by joint j
function wear(p, J, k, g, m, shadow = true) { const o = new THREE.Mesh(g, mat); o.matrixAutoUpdate = false; o.castShadow = shadow; o.frustumCulled = false; p.root.add(o); (p.worn ||= []).push({ o, j: J, m, phones: k === 'phones' }); return o; }

// two bands that lie on this body: up the chest, over the shoulder and down to the pack
function straps(a, col) {
  const P = a.g.attributes.position, y0 = a.hip + .14, q = new Kit(), I = a.g.index.array, G0 = a.g.groups.find(g => g.materialIndex === 0), L = []; { const s = new Set(); for (let i = G0.start; i < G0.start + G0.count; i++) s.add(I[i]); for (const i of s) if (Math.abs(P.getX(i)) < .2 && P.getY(i) > a.hip) L.push([P.getX(i), P.getY(i), P.getZ(i)]); }
  for (const e of [-1, 1]) {
    const near = (x, y) => L.filter(v => Math.abs(v[0] - x) < .03 && Math.abs(v[1] - y) < .035), top = Math.max(...L.filter(v => Math.abs(v[0] - e * .09) < .025 && v[2] < a.front && v[2] > a.back).map(v => v[1])), X = y => e * (.092 + .035 * Math.max(0, 1 - (y - y0) / .16)), pts = [];
    for (let k = 0; k <= 6; k++) { const y = y0 + (top - .05 - y0) * k / 6, n = near(X(y), y); pts.push([X(y), y, n.length ? Math.max(...n.map(v => v[2])) + .008 : null]); } for (const v of pts) v[2] ??= a.front * .8; const side = [e * .158, y0 - .03, a.back * .25]; pts.push([e * .09, top + .010, (pts[6][2] + a.back) / 2 + .02]); for (let k = 0; k < 2; k++) pts.push([e * .088, top - .05 - k * .1, a.back - .012]);
    for (let r = 0; r < 2; r++) for (let k = 1; k < 6; k++) pts[k][2] = Math.max(pts[k][2], (pts[k - 1][2] + pts[k + 1][2]) / 2);
    pts.unshift(side); const C = new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), n = 30, pos = [], idx = []; for (let k = 0; k <= n; k++) { const c = C.getPoint(k / n); pos.push(c.x - .018, c.y, c.z, c.x + .018, c.y, c.z); if (k < n) { const o = 2 * k; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx.filter((_, i) => i % 12 < 6)); g.computeVertexNormals(); q.add(g, M4(), col, 0); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx.filter((_, i) => i % 12 >= 6)); b.computeVertexNormals(); q.add(b, M4(), col, 0);
  } return q;
}
// give this person a look; the same number always gives the same look. who: extra wishes such as { pack: 0, cap: '#…', music: 1 }
export function dress(p, seed, W, joints, who = {}) {
  mat ||= kitMaterial(W); const a = p.a, r = rng(seed + 11), any = L => L[r() * L.length | 0]; for (let i = 0; i < 4; i++) r(); const top = who.top || (r() < .16 ? null : any(TOPS)), legs = who.legs || (r() < .22 ? null : any(LEGS)); if (top || legs) { const d = dyed(a, top, legs); p.mesh.material = [d, a.mat[1], a.mat[2]]; p.own = d; }
  const k = .955 + r() * .085; p.root.scale.setScalar(k); p.size = k; const H = joints.indexOf('Head'), S = joints.indexOf('Spine2'), B = a.skull, c = B.getCenter(new THREE.Vector3()), s = B.getSize(new THREE.Vector3()), T = (x, y, z, sx = 1, sy = 1, sz = 1) => M4().makeScale(sx, sy, sz).setPosition(x, y, z);
  const u = r(), cap = who.cap ?? (a.bald && u < .34 ? any(['#a5131f', '#1f2328', '#e8e4da', '#23395d']) : null);
  if (cap) wear(p, H, 'cap', geo('cap' + cap, () => new Kit().add(crown(), M4(), cap, 0).add(new THREE.CylinderGeometry(.86, .92, .07, 20, 1, false, -1.05, 2.1), M4().makeRotationX(.14).setPosition(0, .02, .62), cap, 0).ball(0, 1, 0, .06, cap, 0)), local(a, H, T(c.x, B.max.y - s.y * .43, c.z - .002, s.x * .54, s.y * .47, s.z * .54)));
  else if (who.music || r() < .16) wear(p, H, 'phones', geo('phones', () => { const q = new Kit(), col = '#1d2024'; q.add(new THREE.TorusGeometry(1, .075, 6, 22, Math.PI), M4(), col, 0); for (const e of [-1, 1]) q.add(new THREE.CylinderGeometry(.34, .34, .24, 14), M4().makeRotationZ(Math.PI / 2).setPosition(e, -.05, 0), col, 0).add(new THREE.CylinderGeometry(.25, .25, .02, 14), M4().makeRotationZ(Math.PI / 2).setPosition(e * 1.13, -.05, 0), '#c8102e', 0); return q; }), local(a, H, T(c.x, B.min.y + s.y * .52, c.z - .005, s.x * .54, s.y * .54, .10)));
  if (who.specs || (!who.nospecs && r() < .26)) {
    const L = STYLES.filter(q => !q.only || q.only === a.sex), sun = r() < .28, st = (typeof who.specs === 'string' && STYLES.find(q => q.n === who.specs)) || any(L.filter(q => !!q.sun === sun)), ink = any(st.inks), key = a.id + st.n + ink, g = G['sp' + key] ||= (({ frame, lens }) => ({ frame: frame.geometry(), lens }))(specs(a, st, ink)), at = local(a, H, M4()); wear(p, H, 'specs', g.frame, at, false); wear(p, H, 'lens', g.lens, at, false).material = glass ||= lensMat(); }
  if (who.pack ?? r() < .42) { const col = any(PACKS); wear(p, S, 'pack', geo('pack' + col, () => { const q = new Kit(); q.add(new THREE.CapsuleGeometry(.13, .16, 4, 12), M4().makeScale(1.12, 1.22, .62), col, 0).box(0, -.075, -.085, .20, .17, .05, col, 0).box(0, -.005, -.112, .14, .008, .006, '#c9c9c4', 0); return q; }), local(a, S, T(0, a.hip + .30, a.back - .062)));
    wear(p, S, 'straps', geo('st' + a.id + col, () => straps(a, col)), local(a, S, M4())); }
  return p;
}
// something in the hands: 'book', 'phone', 'cup', 'mic' or null
export function hold(p, k, W) { if (p.has === k) return; p.has = k; if (p.thing) { p.thing.removeFromParent(); p.thing = null; } if (!k) return; mat ||= kitMaterial(W); const o = p.thing = new THREE.Mesh(things[k](['#7a1520', '#23395d', '#2e5a3c', '#b0752c'][p.id.charCodeAt(p.id.length - 1) % 4]), mat); o.castShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; p.root.add(o); }
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), M = M4();
export function carry(p, J) {      // after the pose of this frame is known
  for (const w of p.worn || []) { w.o.matrix.compose(p.p[w.j], p.w[w.j], ONE).multiply(w.m); w.o.matrixWorldNeedsUpdate = true; } const o = p.thing; if (!o) return; const R = p.p[J['R Hand']], F = p.p[J['R Finger2']], T = p.p[J['R Finger0']], L = p.p[J['L Hand']], H = p.p[J.Head];
  if (p.has === 'book') { const LF = p.p[J['L Finger2']]; O.copy(F).add(LF).multiplyScalar(.5); O.y += .03; Z.copy(H).sub(O); Z.x = 0; Z.normalize(); X.copy(LF).sub(F).normalize(); X.addScaledVector(Z, -X.dot(Z)).normalize(); Y.crossVectors(Z, X); }
  else if (p.has === 'phone' && p.call) { O.copy(F).lerp(T, .4); X.set(1, 0, 0); Y.copy(F).sub(R).normalize(); Z.set(-1, 0, 0); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); Z.negate(); X.negate(); }
  else if (p.has === 'phone') { O.copy(F).lerp(T, .5); Y.copy(F).sub(R).normalize(); Y.y += .5; Y.normalize(); Z.copy(H).sub(O).normalize(); O.addScaledVector(Z, .018); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); }
  else { O.copy(F).lerp(T, .5); O.lerp(R, .1); Y.set(0, 1, 0); if (p.has === 'mic') { Y.copy(H).sub(O).normalize(); Y.y += .4; Y.normalize(); } Z.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); }
  o.matrix.makeBasis(X, Y, Z).setPosition(O); o.matrixWorldNeedsUpdate = true;
}
