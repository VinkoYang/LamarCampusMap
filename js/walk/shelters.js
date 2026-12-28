// Bus shelters after a photograph of the one on Rolfe Christopher Drive (Wikimedia Commons, LUBusStopRolfeChristopher.jpg):
// black square posts, a flat black roof, a screen of upright slats, black benches with arched arms, and a red LAMAR pillar.
// Sizes are read off the photograph. Which stops have one, and what the posters say, is for show.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { once, marks } from './once.js';

const INK = '#121315', M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c), g = c.getContext('2d'); f(g, w, h); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.again = () => { f(g, w, h); t.needsUpdate = true; }; return t; };
// the Cardinals mark the project owner supplied (img/walk/cardinal.webp); nothing is drawn in its place until it is there
let MARK = null; const loadMark = done => { const i = new Image(); i.onload = () => { MARK = i; done(); }; i.src = 'img/walk/cardinal.webp'; };
// x, y: middle; w: width. white: as painted on the pillar, beak and eye white and no TM (photo 007)
function bird(g, x, y, w, white) {
  if (!MARK) return; const W = MARK.width, H = MARK.height, c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = '#fff'; q.fillRect(628, 122, 112, 84); q.drawImage(MARK, 0, 0);      // the white of the eye is a hole in the file
  if (white) { q.clearRect(226, 508, 44, 26); const D = q.getImageData(0, 0, W, H), P = D.data; for (let i = 0; i < P.length; i += 4) if (P[i + 1] > 95) { P[i] = P[i + 1] = P[i + 2] = 242; } q.putImageData(D, 0, 0); }
  g.imageSmoothingQuality = 'high'; g.drawImage(c, x - w / 2, y - w * H / W / 2, w, w * H / W);
}
// the pillar, 1.15 x 3.75 m, read off photo 007: seven stripes that run on round its sides, the mark over them, silver letters near the left edge, a small sign
const PW = 1.15, PH = 3.75, STRIPE = [[-.165, '#e9e8e6'], [-.11, '#c5202f'], [-.055, '#e9e8e6'], [.005, '#17191f'], [.065, '#e9e8e6'], [.12, '#c5202f'], [.175, '#e9e8e6']], SY = 1.11;
const totem = (g, w, h) => {
  const u = w / PW; g.fillStyle = '#d3202c'; g.fillRect(0, 0, w, h); STRIPE.forEach(([d, c], i) => { const t = i === 3 ? .075 : .05; g.fillStyle = c; g.fillRect(0, (SY + d - t / 2) * u, w, t * u); }); bird(g, w * .46, (SY + .03) * u, .78 * u, 1);
  g.save(); g.translate(w * .18, 2.25 * u); g.rotate(-Math.PI / 2); g.fillStyle = '#c9ced3'; g.font = `800 ${.27 * u}px "Archivo", "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LAMAR', 0, 0); g.restore();
  g.fillStyle = '#e6e8ea'; g.fillRect(.7 * u, 1.8 * u, .24 * u, .18 * u); g.fillStyle = '#8f2431'; g.textAlign = 'center'; g.font = `700 ${.055 * u}px Arial`; g.fillText('NO', .82 * u, 1.875 * u); g.fillText('SMOKING', .82 * u, 1.945 * u, .21 * u); g.textAlign = 'left';
};
const POSTER = [
  (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#f3a43b'); a.addColorStop(.55, '#d8432b'); a.addColorStop(1, '#5e0f1b'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = '#3a0a12'; g.fillRect(0, h * .66, w, h * .34); g.beginPath(); g.moveTo(w * .62, h * .66); g.lineTo(w * .7, h * .2); g.lineTo(w * .78, h * .66); g.fill(); g.strokeStyle = '#3a0a12'; g.lineWidth = 5; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(w * .7, h * .22); g.quadraticCurveTo(w * (.7 + (i - 3) * .03), h * .02, w * (.7 + (i - 3) * .09), h * (.02 + Math.abs(i - 3) * .03)); g.stroke(); } bird(g, w * .33, h * .54, w * .54); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '800 66px "Big Shoulders Display", Arial'; g.fillText('HOMECOMING', w * .07, h * .78); g.font = '600 25px "Atkinson Hyperlegible", Arial'; g.fillText('Bonfire at Boomtown', w * .07, h * .85); g.fillText('Tailgate on Plummer Lawn', w * .07, h * .90); },
  (g, w, h) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3142b'; g.fillRect(0, 0, w, h * .2); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '800 62px "Big Shoulders Display", Arial'; g.fillText('CAMPUS SHUTTLE', w * .06, h * .13); g.fillStyle = '#1b1c1e'; g.font = '700 30px "Atkinson Hyperlegible", Arial'; g.fillText('Free for students', w * .07, h * .29); g.font = '400 25px "Atkinson Hyperlegible", Arial'; ['Mon to Fri, 7 AM to 5 PM', 'Evenings Mon to Thu', 'Bring your Lamar ID'].forEach((s, i) => g.fillText(s, w * .07, h * (.355 + i * .055))); g.strokeStyle = '#b3142b'; g.lineWidth = 9; g.beginPath(); g.moveTo(w * .14, h * .56); g.lineTo(w * .14, h * .93); g.stroke(); ['Cardinal Oaks', 'Georgia / Cunningham', 'Reaud Building', 'Plummer Circle', 'Setzer / Rec Sports', 'Montagne Center'].forEach((s, i) => { const y = h * (.57 + i * .07); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .14, y, 11, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1b1c1e'; g.fillText(s, w * .22, y + 8); }); },      // hours and stops: lamar.edu shuttle schedule 2026
];
export class Shelters {
  // x along the kerb, z toward the road, y up; the middle of the floor is the origin
  constructor(W, stops, mat, benches) {
    this.w = W; this.L = []; const L2 = 2.6, D = 1.0, fits = (x, z, c, s) => { let lo = 99, hi = -99; for (let u = -L2 - .3; u <= L2 + .31; u += .58) for (let v = -D - .3; v <= D + .95; v += .55) { const X = x + u * c + v * s, Z = z - u * s + v * c; if (W.roadAt(X, Z) || W.blocked(X, Z, undefined, .25) || W.walkDist(X, Z) < 1.3 || W.under(X, Z)) return false; const y = W.height(X, Z); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo < .5; };
    // one that stands where photo 007 shows it: beside the street east of Cherry
    { const x = 121.3, z = -114.1, yaw = Math.PI / 2; this.L.push({ x, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), name: 'Cherry Engineering' }); }
    for (const q of stops) {      // q.yaw is the way the bus drives; the road is on its left
      const yaw = Math.atan2(Math.cos(q.yaw), -Math.sin(q.yaw)), c = Math.cos(yaw), s = Math.sin(yaw); let hit = null; for (let back = 1.7; back < 9 && !hit; back += .5) for (const along of [0, 2, -2, 4, -4, 6, -6, 9, -9, 12, -12]) { const x = q.px + along * c - back * s, z = q.pz - along * s - back * c; if (!this.L.some(o => Math.hypot(o.x - x, o.z - z) < 30) && fits(x, z, c, s)) { hit = { x, z, yaw, c, s, name: q.name }; break; } } if (hit) this.L.push(hit);
    }
    const k = new Kit(); k.box(0, -.16, .3, 5.5, .4, 2.8, '#b7b2a6');
    for (const x of [-2.45, 0, 2.45]) for (const z of [-.82, .82]) { k.box(x, 1.34, z, .13, 2.6, .13, INK).box(x, .07, z, .24, .03, .24, INK); }
    k.box(0, 2.67, .1, 5.7, .17, 2.5, INK).box(0, 2.575, .1, 5.5, .03, 2.3, '#24262a'); for (let x = -2.2; x < 2.3; x += .44) k.box(x, 2.54, .1, .06, .09, 2.2, INK);
    for (let x = -2.24; x < 2.3; x += .28) if (Math.abs(x) > .1) k.box(x, 1.4, -.82, .075, 2.36, .05, INK); for (const y of [.62, 1.05, 1.48, 1.91, 2.34]) k.box(0, y, -.85, 4.9, .035, .03, INK);
    // benches: along the screen and at one end
    const bench = (x, z, l, r) => { const A = (u, v) => r ? [x + v, z + u] : [x + u, z + v]; k.box(x, .50, z, r ? .42 : l, .06, r ? l : .42, '#1a1c1f'); for (let u = -l / 2 + .12; u <= l / 2 - .1; u += (l - .24) / 3) { const [a, b] = A(u, 0); k.box(a, .30, b, r ? .3 : .05, .36, r ? .05 : .3, INK); let p = null; for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI, [X, Z] = A(u, Math.cos(t) * .19), n = [X, .53 + Math.sin(t) * .23, Z]; if (p) k.tube(p, n, .014, INK, 5); p = n; } } }; bench(-1.22, -.52, 2.1); bench(1.22, -.52, 2.1);
    STRIPE.forEach(([d, c], i) => k.box(-2.45, 1.92 + PH / 2 - SY - d, 1.52, PW + .006, i === 3 ? .075 : .05, .256, c)); k.box(-2.45, 1.92, 1.52, PW, PH, .26, '#cf1f2b').box(-2.45, 1.45, 0, .06, 1.75, 1.22, INK).box(2.45, 1.45, 0, .06, 1.75, 1.22, INK); k.box(0, 2.49, -.1, 3.6, .035, .09, '#ffe3b0', .55);
    const n = Math.max(1, this.L.length), put = (g, m) => { const o = new THREE.InstancedMesh(g, m, n); o.count = this.L.length; this.L.forEach((q, i) => o.setMatrixAt(i, M.compose(new THREE.Vector3(q.x, q.y ??= Math.max(...[[0, 0], [2.6, 1], [-2.6, 1], [2.6, -1], [-2.6, -1]].map(([u, v]) => W.ground(q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c))) + .02, q.z), Q.setFromAxisAngle(UP, q.yaw), ONE))); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.userData.still = true; W.group.add(o); return o; };
    put(k.geometry(), mat); MARK ||= marks.cardinal; const T = tex(640, Math.round(640 * PH / PW), totem), A = POSTER.map(f => tex(512, 760, f)), lit = map => new THREE.MeshStandardMaterial({ map, roughness: .35, emissive: '#fff', emissiveMap: map, emissiveIntensity: .05 }), P = this.lit = [T, ...A].map(lit); const redraw = () => [T, ...A].forEach(t => t.again()); if (MARK) [T, ...A].forEach(once); else { document.fonts?.ready.then(redraw); loadMark(redraw); }
    for (const [z, r] of [[1.653, 0], [1.387, Math.PI]]) put(new THREE.PlaneGeometry(PW, PH).rotateY(r).translate(-2.45, 1.92, z), P[0]); for (const [x, i] of [[-2.45, 1], [2.45, 2]]) for (const s of [1, -1]) put(new THREE.PlaneGeometry(1.10, 1.63).rotateY(s * Math.PI / 2).translate(x + s * .034, 1.45, 0), P[i]);
    const at = (q, u, v) => [q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c]; for (const q of this.L) { const S = W.solid, ln = (a, b, c, d, r, h) => { S.line(...at(q, a, b), ...at(q, c, d), r).h = h; }; ln(-2.45, -.84, 2.45, -.84, .08, 2.6); ln(-2.45, -.6, -2.45, .82, .08, 2.6); ln(2.45, -.6, 2.45, .82, .08, 2.6); ln(-2.9, 1.52, -2, 1.52, .16, 3.7); ln(-2.2, -.5, -.2, -.5, .2, .5); ln(.2, -.5, 2.2, -.5, .2, .5); const [x0, z0] = at(q, -2.8, .1), [x1, z1] = at(q, 2.8, .1); W.roofs.push({ x: x0, z: z0, dx: x1 - x0, dz: z1 - z0, h: 1.25, e: 0, top: q.y + 2.75 }); for (const u of [-1.2, 1.2]) { const [x, z] = at(q, u, -.52); benches.push({ x, z, yaw: q.yaw, n: -1, shelter: true }); } }
  }
  update() { const n = this.w.u.night.value; this.lit.forEach((m, i) => { m.emissiveIntensity = .05 + (i ? .75 : .28) * n; }); }
}
