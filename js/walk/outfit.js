// Clothes and things people carry. One avatar serves many people: its shirt and trousers are dyed separately, and it gets a cap,
// a backpack, headphones, glasses, a book, a phone or a cup. Nobody here is a real person.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';
import { cap as fitCap, phones as fitPhones } from './headwear.js';
import { STYLES, specs, lensMat } from './specs.js'; import { flat, bothSides } from './ownmat.js'; import { inLens } from './inlens.js';

const TOPS = ['#a5131f', '#c8102e', '#e9e6df', '#20242a', '#1f355e', '#2e5a3c', '#c79a2e', '#7fa9c9', '#8d9297', '#6b1f33', '#2f7d7b', '#8a7bb0', '#c96a2b', '#d8a9b0', '#4d6b8a', '#59633a'], LEGS = ['#2b3d5c', '#3f5878', '#17191d', '#a58d68', '#5e6266', '#4a4a35', '#6d86a3', '#3a2c26'], PHONES = [['#1d2024', '#8b8f94'], ['#e9e7e1', '#b9b6ae'], ['#1d2024', '#c8102e'], ['#2c3e57', '#c9ccd0']], PACKS = ['#1d2126', '#7a1520', '#23395d', '#47553a', '#6a6d72', '#b0752c'];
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
let badge; const mark = () => badge ||= Object.assign(new THREE.TextureLoader().load('img/walk/lu.webp'), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
// polo: one plain cloth in place of the pattern, with the LU mark on the wearer's left
function dyed(a, top, legs, polo) {
  const m = a.mat[0].clone(), t = new THREE.Color(top || '#fff'), l = new THREE.Color(legs || '#fff'), u = { uT: { value: new THREE.Vector4(t.r, t.g, t.b, top ? 1 : 0) }, uL: { value: new THREE.Vector4(l.r, l.g, l.b, legs ? 1 : 0) }, uS: { value: new THREE.Vector3(...a.skin) }, uM: { value: new THREE.Vector2(...a.lum) } }; if (polo) { u.uLU = { value: mark() }; u.uAt = { value: new THREE.Vector3(polo.x, polo.y, polo.s) }; }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 dye; varying vec2 vDye; varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = dye; vB = vec3(position.xy, normal.z);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vDye; varying vec3 vB; uniform vec4 uT, uL; ${polo ? 'uniform sampler2D uLU; uniform vec3 uAt;' : ''} uniform vec3 uS; uniform vec2 uM;`).replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float s = c.r + c.g + c.b + 1e-4, k = uS.r + uS.g + uS.b, y = dot(c, vec3(.2126, .7152, .0722)); float far = distance(c.rg / s, uS.rg / k), skin = (1. - smoothstep(.035, .075, far)) * smoothstep(.25, .5, s / k);
        float a = step(.5, vDye.x) * uT.a, b = step(.5, vDye.y) * uL.a; ${polo ? 'vec3 t = uT.rgb * clamp(.72 + .28 * dot(texture2D(map, vMapUv, 4.).rgb, vec3(.2126, .7152, .0722)) / uM.x, .6, 1.25) * clamp(.96 + .04 * y / uM.x, .92, 1.03); { vec2 e = (vB.xy - uAt.xy) / uAt.z + .5; vec4 k = texture2D(uLU, e); if (vB.z > .2 && e.x > 0. && e.x < 1. && e.y > 0. && e.y < 1.) t = mix(t, k.rgb, k.a); }' : 'vec3 t = uT.rgb * clamp(y / uM.x, .12, 1.9);'} vec3 l = uL.rgb * clamp(y / uM.y, .12, 1.9); c = mix(c, t, a * (1. - skin)); c = mix(c, l, b * (1. - skin)); diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => polo ? 'polo' : 'dye'; return m;
}
// ── things ──
// one material for outdoors and one for the rooms, whose lamps are different
const mats = [], glass = [new Map(), new Map()], matOf = (p, W) => mats[+!!p.indoors] ||= kitMaterial(W); let lens; const G = {}, M4 = () => new THREE.Matrix4(), geo = (k, f) => G[k] ||= f().geometry();
const things = {
  book: c => geo('book' + c, () => new Kit().box(-.085, 0, 0, .17, .24, .012, c, 0).box(.085, 0, 0, .17, .24, .012, c, 0).box(-.08, 0, .010, .155, .225, .012, '#f3efe4', .05).box(.08, 0, .010, .155, .225, .012, '#f3efe4', .05)),
  phone: () => geo('phone', () => new Kit().box(0, 0, 0, .072, .148, .009, '#15181b', 0).box(0, 0, .006, .064, .136, .002, '#9fc4e8', .55)),
  cup: () => geo('cup', () => new Kit().cyl(0, -.06, 0, .030, .040, .12, '#f4f1ea', .05, 12).cyl(0, .055, 0, .043, .040, .016, '#3a2a22', 0, 12).cyl(0, -.025, 0, .036, .040, .05, '#a5131f', 0, 12)),
  // half a sub, 15 cm: two rounded pieces of bread, ham, cheese, tomato and lettuce that sticks out
  sandwich: () => geo('sandwich', () => { const q = new Kit(), loaf = (y, h, c) => q.add(new THREE.CapsuleGeometry(.033, .088, 6, 16), M4().makeRotationZ(Math.PI / 2).premultiply(M4().makeScale(1, h, 1.05)).setPosition(0, y, 0), c, .05); loaf(-.018, .55, '#e3bd84'); loaf(.021, .85, '#c98a45');
    for (let i = 0; i < 11; i++) for (const z of [-1, 1]) q.ball(-.062 + i * .0124, .001 + (i % 3) * .0022, z * (.031 + (i % 2) * .004), .010, i % 2 ? '#6fa23c' : '#8bbb52', .05, .45, .9); q.box(0, .0055, 0, .126, .004, .066, '#f0b93a', .05).box(0, -.002, 0, .130, .006, .064, '#d98b86', .05); for (const x of [-.042, 0, .042]) q.cyl(x, .0075, 0, .029, .029, .005, '#c8372d', .05, 14); return q; }),
  mic: () => geo('mic', () => new Kit().cyl(0, -.10, 0, .014, .018, .15, '#17191c', 0, 8).ball(0, .07, 0, .029, '#8b8f94', 0)),
};
// an open umbrella, 1 m across: eight panels between ribs, a shaft and a crook handle. The origin is where the hand holds it
const RAIN = ['#1c1f24', '#1c1f24', '#23395d', '#a5131f', '#a5131f', '#2e5a3c', '#6a6d72', '#c79a2e'];
const brolly = k => geo('brolly' + k, () => {
  const q = new Kit(), col = RAIN[k], two = k === 4 ? '#ece8de' : col, R = .52, Y = .80, D = .20;
  for (let s = 0; s < 8; s++) for (const side of [0, 1]) {
    const pos = [], idx = [], N = 6, H = 5; for (let i = 0; i <= N; i++) for (let j = 0; j <= H; j++) { const r = i / N, u = j / H, a = (s + u) * Math.PI / 4, sag = Math.sin(Math.PI * u), rr = R * r * (1 - .10 * sag * r), y = Y - D * r * r - .02 * sag * r * r - side * .004; pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); if (i < N && j < H) { const o = i * (H + 1) + j, p = o + H + 1; side ? idx.push(o, p, o + 1, o + 1, p, p + 1) : idx.push(o, o + 1, p, o + 1, p + 1, p); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); q.add(g, M4(), side ? '#24262a' : s % 2 ? two : col, 0);
  }
  for (let s = 0; s < 8; s++) { const a = s * Math.PI / 4, c = Math.cos(a), d = Math.sin(a); q.tube([c * .02, Y - .24, d * .02], [c * .27, Y - D * .27 - .012, d * .27], .0022, '#8b8f94', 4); }
  q.cyl(0, -.10, 0, .0055, .0055, Y + .15, '#8b8f94', 0, 6).cyl(0, -.09, 0, .013, .013, .16, '#2a1d16', 0, 8); q.add(new THREE.TorusGeometry(.032, .012, 6, 12, Math.PI), M4().makeRotationZ(Math.PI).setPosition(.032, -.09, 0), '#2a1d16', 0); return q;
});
// open = 0–1: the canopy spreads as the arm comes up
export function umbrella(p, J, open, kind, W) {
  if (open < .03) { if (p.roof) p.roof.visible = false; return; } if (!p.roof) { const o = p.roof = new THREE.Mesh(brolly(kind), matOf(p, W)); o.castShadow = true; o.customDepthMaterial = flat; inLens(o, p); o.matrixAutoUpdate = false; p.root.add(o); }
  p.roof.visible = true; O.copy(p.p[J['L Finger2']]).lerp(p.p[J['L Finger0']], .5); Y.copy(p.p[J.Head]); Y.y += .62; Y.sub(O).normalize(); Z.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); const s = .07 + .93 * open * open * (3 - 2 * open); X.multiplyScalar(s); Z.multiplyScalar(s); p.roof.matrix.makeBasis(X, Y, Z).setPosition(O); p.roof.matrixWorldNeedsUpdate = true;
}
const local = (a, j, m) => a.inv[j].clone().multiply(m);      // a place given in the standing body, carried by joint j
function wear(p, J, k, g, m, shadow = true) { const o = new THREE.Mesh(g, matOf(p)); o.matrixAutoUpdate = false; o.castShadow = shadow; o.customDepthMaterial = flat; inLens(o, p); p.root.add(o); (p.worn ||= []).push({ o, j: J, m, phones: k === 'phones' }); return o; }

// a shape that takes several steps; when two people wait for the same one, the first that is done counts
function* cut(k, f) { if (G[k]) return G[k]; const q = yield* f(); yield; return G[k] ||= q.geometry(); }

// two bands that lie on this body: up the chest, over the shoulder and down to the pack
function* straps(a, col) {
  const P = a.g.attributes.position, y0 = a.hip + .14, q = new Kit(), I = a.g.index.array, G0 = a.g.groups.find(g => g.materialIndex === 0), L = []; { const s = new Set(); for (let i = G0.start; i < G0.start + G0.count; i++) s.add(I[i]); for (const i of s) if (Math.abs(P.getX(i)) < .2 && P.getY(i) > a.hip) L.push([P.getX(i), P.getY(i), P.getZ(i)]); }
  for (const e of [-1, 1]) {
    yield; const near = (x, y) => L.filter(v => Math.abs(v[0] - x) < .03 && Math.abs(v[1] - y) < .035), top = Math.max(...L.filter(v => Math.abs(v[0] - e * .09) < .025 && v[2] < a.front && v[2] > a.back).map(v => v[1])), X = y => e * (.092 + .035 * Math.max(0, 1 - (y - y0) / .16)), pts = [];
    for (let k = 0; k <= 6; k++) { const y = y0 + (top - .05 - y0) * k / 6, n = near(X(y), y); pts.push([X(y), y, n.length ? Math.max(...n.map(v => v[2])) + .008 : null]); } for (const v of pts) v[2] ??= a.front * .8; const side = [e * .158, y0 - .03, a.back * .25]; pts.push([e * .09, top + .010, (pts[6][2] + a.back) / 2 + .02]); for (let k = 0; k < 2; k++) pts.push([e * .088, top - .05 - k * .1, a.back - .012]);
    for (let r = 0; r < 2; r++) for (let k = 1; k < 6; k++) pts[k][2] = Math.max(pts[k][2], (pts[k - 1][2] + pts[k + 1][2]) / 2);
    pts.unshift(side); const C = new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), n = 30, pos = [], idx = []; for (let k = 0; k <= n; k++) { const c = C.getPoint(k / n); pos.push(c.x - .018, c.y, c.z, c.x + .018, c.y, c.z); if (k < n) { const o = 2 * k; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx.filter((_, i) => i % 12 < 6)); g.computeVertexNormals(); q.add(g, M4(), col, 0); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx.filter((_, i) => i % 12 >= 6)); b.computeVertexNormals(); q.add(b, M4(), col, 0);
  } return q;
}
// give this person a look; the same number always gives the same look. who: extra wishes such as { pack: 0, cap: '#…', music: 1 }
// bare legs, socks and long robes keep their own colours
const BARE = /^(Female_Adult_02|Female_Party|Business_Female_03|Medical_Female_01|Sports_Male_0[23])/, ROBE = /^(Female_Adult_10|Male_Adult_(15|19|21)|Medical|Chef|Construction|Gardener)/;
// Written in steps, as a cap is cut to fit the head: Person.dress() takes them a few at a time, between pictures
export function* dress(p, seed, W, joints, who = {}) {
  matOf(p, W); const a = p.a, r = rng(seed + 11), any = L => L[r() * L.length | 0]; for (let i = 0; i < 4; i++) r(); let top = who.top || (r() < .16 ? null : any(TOPS)), legs = who.legs || (r() < .22 ? null : any(LEGS)); if (ROBE.test(a.id)) top = legs = null; if (BARE.test(a.id)) legs = null; if (top || legs) { const n = who.polo && new THREE.Vector3().setFromMatrixPosition(a.inv[joints.indexOf('Neck')].clone().invert()), d = dyed(a, top, legs, n && { x: .088, y: n.y - .145, s: .085 }); p.mesh.material = [d, p.mesh.material[1], p.mesh.material[2]]; p.own = d; }
  const k = .955 + r() * .085; p.root.scale.setScalar(k); p.size = k; const H = joints.indexOf('Head'), S = joints.indexOf('Spine2'), B = a.skull, c = B.getCenter(new THREE.Vector3()), s = B.getSize(new THREE.Vector3()), T = (x, y, z, sx = 1, sy = 1, sz = 1) => M4().makeScale(sx, sy, sz).setPosition(x, y, z);
  const u = r(), covered = /^(Female_Adult_10|Male_Adult_(15|18|19|21)|Delivery|Chef|Construction|Medical_Male_04)/.test(a.id), cap = covered ? null : who.cap ?? (a.bald && u < .34 ? any(['#a5131f', '#1f2328', '#e8e4da', '#23395d']) : null);
  if (cap) wear(p, H, 'cap', yield* cut('cap' + a.id + cap, () => fitCap(a, cap)), local(a, H, M4()));
  else if (!covered && a.id !== 'Female_Adult_06' && (who.music || r() < .16)) { const [c, t] = PHONES[p.id.length + seed & 3]; wear(p, H, 'phones', yield* cut('phones' + a.id + c, () => fitPhones(a, c, t)), local(a, H, M4())); }
  if (who.specs || (!who.nospecs && r() < .26)) {
    const L = STYLES.filter(q => !q.only || q.only === a.sex), sun = r() < .28, st = (typeof who.specs === 'string' && STYLES.find(q => q.n === who.specs)) || any(L.filter(q => !!q.sun === sun)), ink = any(st.inks), key = a.id + st.n + ink, g = G['sp' + key] || (({ frame, lens }) => G['sp' + key] ||= { frame: frame.geometry(), lens })(yield* specs(a, st, ink)), at = local(a, H, M4()); wear(p, H, 'specs', g.frame, at, false); const o = wear(p, H, 'lens', g.lens, at, false); o.material = lens ||= lensMat(); bothSides(o, glass[+!!p.indoors]); }
  if (who.pack ?? r() < .42) { const col = any(PACKS); wear(p, S, 'pack', geo('pack' + col, () => { const q = new Kit(); q.add(new THREE.CapsuleGeometry(.13, .16, 4, 12), M4().makeScale(1.12, 1.22, .62), col, 0).box(0, -.075, -.085, .20, .17, .05, col, 0).box(0, -.005, -.112, .14, .008, .006, '#c9c9c4', 0); return q; }), local(a, S, T(0, a.hip + .30, a.back - .062)));
    wear(p, S, 'straps', yield* cut('st' + a.id + col, () => straps(a, col)), local(a, S, M4())); }
  return p;
}
// something in the hands: 'book', 'phone', 'cup', 'mic' or null
export function hold(p, k, W) { if (p.has === k) return; p.has = k; if (p.thing) { p.thing.removeFromParent(); p.thing = null; } if (!k) return; const o = p.thing = new THREE.Mesh(things[k](['#7a1520', '#23395d', '#2e5a3c', '#b0752c'][p.id.charCodeAt(p.id.length - 1) % 4]), matOf(p, W)); o.castShadow = true; o.customDepthMaterial = flat; inLens(o, p); o.matrixAutoUpdate = false; p.root.add(o); }
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), M = M4();
export function carry(p, J) {      // after the pose of this frame is known
  for (const w of p.worn || []) { w.o.matrix.compose(p.p[w.j], p.w[w.j], ONE).multiply(w.m); w.o.matrixWorldNeedsUpdate = true; } const o = p.thing; if (!o) return; const R = p.p[J['R Hand']], F = p.p[J['R Finger2']], T = p.p[J['R Finger0']], L = p.p[J['L Hand']], H = p.p[J.Head];
  if (p.has === 'book') { const LF = p.p[J['L Finger2']]; O.copy(F).add(LF).multiplyScalar(.5); O.y += .03; Z.copy(H).sub(O); Z.x = 0; Z.normalize(); X.copy(LF).sub(F).normalize(); X.addScaledVector(Z, -X.dot(Z)).normalize(); Y.crossVectors(Z, X); }
  else if (p.has === 'phone' && p.call) { O.copy(F).lerp(T, .4); X.set(1, 0, 0); Y.copy(F).sub(R).normalize(); Z.set(-1, 0, 0); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); Z.negate(); X.negate(); }
  else if (p.has === 'phone') { O.copy(F).lerp(T, .5); Y.copy(F).sub(R).normalize(); Y.y += .5; Y.normalize(); Z.copy(H).sub(O).normalize(); O.addScaledVector(Z, .018); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); }
  else if (p.has === 'sandwich' && p.food) { O.copy(p.food); X.copy(L).sub(R).normalize(); Y.set(0, .93, -.36); Y.addScaledVector(X, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); }
  else { O.copy(F).lerp(T, .5); O.lerp(R, .1); Y.set(0, 1, 0); if (p.has === 'mic') { Y.copy(H).sub(O).normalize(); Y.y += .4; Y.normalize(); } Z.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); }
  o.matrix.makeBasis(X, Y, Z).setPosition(O); o.matrixWorldNeedsUpdate = true;
}
// a pair of lenses for the picture that is drawn while the page loads: the first person with glasses would stop the picture otherwise
export function lenses() { const g = new THREE.PlaneGeometry(.05, .03); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(16).fill(.5), 4)); const o = new THREE.Mesh(g, lens ||= lensMat()); o.receiveShadow = true; bothSides(o, glass[0]); return o; }
