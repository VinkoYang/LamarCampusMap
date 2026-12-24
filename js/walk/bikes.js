// Bicycles: four kinds in several colours. Modelled here; which stand in which rack is made up.
// Front toward +Z, wheels .34 m, saddle and grips always at the same place so that every rider fits.
import * as THREE from 'three';
import { Kit } from './kit.js';

const INK = '#1c1c1f', STEEL = '#a9adb1', TAN = '#8a5a34', WZ = [-.47, .61], BB = [0, .30, .06];
const KINDS = { road: { tyre: .013, bar: 'drop' }, city: { tyre: .019, bar: 'swept', fender: 1, basket: 1, low: 1, seat: TAN }, mountain: { tyre: .028, bar: 'flat', knob: 1, fork: .021 }, cruiser: { tyre: .025, bar: 'swept', fender: 1, curved: 1, seat: TAN, white: 1 } };
const LOOKS = [['city', '#b8c9c0'], ['mountain', '#262a30'], ['road', '#c02430'], ['cruiser', '#2f6f86'], ['mountain', '#c5631c'], ['city', '#7a1f2b'], ['road', '#e9e7e0'], ['cruiser', '#d9a531'], ['mountain', '#2c5fa8'], ['city', '#3b5a41']];
const curve = (k, P, r, c, n = 8, seg = 7) => { const q = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p))); k.add(new THREE.TubeGeometry(q, n, r, seg), new THREE.Matrix4(), c); return k; };

function wheel(k, z, o, y = .34) {
  const T = (R, r, c, s = 36, t = 7) => k.add(new THREE.TorusGeometry(R, r, t, s), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, y, z), c);
  T(.34 - o.tyre, o.tyre, o.white ? '#d8d2c2' : INK); T(.34 - o.tyre * 2 - .006, .009, STEEL, 32, 5); const R = .34 - o.tyre * 2 - .008; k.add(new THREE.CylinderGeometry(.018, .018, .075, 10), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, y, z), STEEL);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, b = a + (i % 4 < 2 ? .5 : -.5), x = i % 2 ? .026 : -.026; k.tube([x, y + Math.sin(b) * .017, z + Math.cos(b) * .017], [0, y + Math.sin(a) * R, z + Math.cos(a) * R], .0011, '#c4c7ca', 3); }
  if (o.knob) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; k.box(i % 2 ? .012 : -.012, y + Math.sin(a) * .339, z + Math.cos(a) * .339, .018, .008, .008, INK); }
}
function cranks(k, y = BB[1], z = BB[2]) {
  const at = new THREE.Matrix4().makeRotationZ(Math.PI / 2); k.add(new THREE.TorusGeometry(.085, .006, 5, 28), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(.052, y, z), STEEL); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.tube([.052, y, z], [.052, y + Math.sin(a) * .083, z + Math.cos(a) * .083], .006, STEEL, 4); }
  for (const s of [1, -1]) { k.tube([s * .055, y, z], [s * .075, y - s * .165, z], .010, STEEL); k.box(s * .125, y - s * .165, z, .09, .018, .07, INK); } k.add(new THREE.CylinderGeometry(.02, .02, .13, 10), at.clone().setPosition(0, y, z), STEEL);
}
function frame(k, o, c, moving) {
  const seat = [0, .74, -.115], head = [0, .84, .40], low = [0, .70, .445], w = o.knob ? .017 : .014, r0 = [0, .34, WZ[0]];
  if (o.low) { curve(k, [[0, .72, .43], [0, .50, .24], [0, .38, .09], BB], .018, c); curve(k, [head, [0, .60, .24], [0, .47, .04], [0, .50, -.03]], .015, c); } else if (o.curved) { curve(k, [seat, [0, .80, .06], [0, .87, .25], head], .017, c); curve(k, [low, [0, .60, .32], [0, .42, .18], BB], .018, c); } else { k.tube([0, .735, -.10], [0, .815, .40], w, c, 9); k.tube(BB, low, w * 1.25, c, 9); }
  k.tube(BB, seat, w * 1.05, c, 9); k.tube(low, [0, .86, .392], .021, c, 10); k.cyl(0, .855, .392, .024, .024, .02, INK, 0, 10);
  for (const s of [1, -1]) { k.tube([s * .02, BB[1], BB[2] - .02], [s * .052, .34, WZ[0]], .009, c); k.tube([s * .016, .72, -.115], [s * .05, .34, WZ[0]], .0075, c); k.box(s * .054, .34, WZ[0], .008, .05, .05, INK); }
  for (const s of [1, -1]) { const f = o.fork || .012; curve(k, [[0, .705, .443], [s * .045, .66, .455], [s * .050, .48, .505], [s * .050, .34, WZ[1]]], f, o.knob ? INK : c, 8, 7); } k.box(0, .69, .447, .12, .028, .035, o.knob ? INK : c);
  // drive
  for (const [y0, y1] of [[.383, .372], [.217, .308]]) k.tube([.052, y0, BB[2]], [.052, y1, WZ[0]], .004, INK, 4); k.add(new THREE.CylinderGeometry(.045, .045, .02, 16), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(.05, .34, WZ[0]), '#74787c');
  // saddle and post
  k.tube(seat, [0, .885, -.155], .0125, STEEL); const S = o.seat || INK; k.add(new THREE.SphereGeometry(1, 14, 8), new THREE.Matrix4().makeScale(.078, .026, .085).setPosition(0, .905, -.225), S); k.add(new THREE.SphereGeometry(1, 12, 8), new THREE.Matrix4().makeScale(.028, .020, .125).setPosition(0, .910, -.115), S); for (const s of [1, -1]) k.tube([s * .02, .885, -.25], [s * .012, .885, -.06], .0035, STEEL, 4);
  // bars, grips at x = .27, z .27 to .41
  k.tube([0, .86, .39], [0, 1.0, .40], .013, STEEL); const G = o.seat || INK;
  if (o.bar === 'drop') { for (const s of [1, -1]) { curve(k, [[0, 1.0, .41], [s * .16, 1.0, .41], [s * .225, 1.0, .43], [s * .235, .985, .50], [s * .235, .93, .525], [s * .235, .885, .47], [s * .235, .88, .40]], .0125, INK, 18); k.box(s * .235, .99, .525, .022, .075, .03, INK); } }
  else if (o.bar === 'flat') { k.tube([-.31, 1.0, .40], [.31, 1.0, .40], .0125, INK); for (const s of [1, -1]) { k.tube([s * .20, 1.0, .40], [s * .315, 1.0, .40], .017, '#3a3a3d'); k.tube([s * .19, .99, .42], [s * .28, .985, .455], .004, STEEL, 4); } }
  else for (const s of [1, -1]) { curve(k, [[0, 1.0, .40], [s * .12, 1.015, .43], [s * .24, 1.02, .39], [s * .275, 1.0, .27]], .0115, STEEL, 12); k.tube([s * .265, 1.005, .33], [s * .278, .997, .24], .0165, G); }
  k.add(new THREE.SphereGeometry(.018, 8, 6), new THREE.Matrix4().makeTranslation(.09, 1.025, .41), STEEL);
  for (const [y, z] of [[.80, .455]]) k.box(0, y, z, .05, .03, .012, '#f3f1ea'); k.box(0, .66, -.17, .045, .03, .012, '#b3121f', .5);
  if (o.fender) for (const [z, a0, a1] of [[WZ[0], .2, 3.3], [WZ[1], .15, 2.2]]) { const P = []; for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12; P.push([0, .34 + Math.sin(a) * .365, z + Math.cos(a) * .365]); } for (const x of [-.018, 0, .018]) curve(k, P.map(p => [x, p[1] - Math.abs(x) * .3, p[2]]), .0085, c, 16, 4); for (const s of [1, -1]) k.tube([s * .05, .34, z], [s * .02, .34 + Math.sin(a1) * .36, z + Math.cos(a1) * .36], .003, STEEL, 4); }
  if (o.basket) { const B = (y, a, b) => { const P = [[-a, y, .49], [a, y, .49], [a, y, .49 + b], [-a, y, .49 + b]]; for (let i = 0; i < 4; i++) k.tube(P[i], P[(i + 1) % 4], .005, TAN, 4); }; B(.80, .13, .20); B(.88, .145, .22); B(.97, .165, .25); for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1; for (const [z0, z1] of [[.49, .49], [.69, .74]]) k.tube([u * .13, .80, z0], [u * .165, .97, z1], .0035, TAN, 3); if (i % 2 === 0) k.tube([u * .13, .80, .49], [u * .13, .80, .69], .0035, TAN, 3); const v = i / 8; for (const s of [1, -1]) k.tube([s * .13, .80, .49 + v * .20], [s * .165, .97, .49 + v * .25], .0035, TAN, 3); } }
  if (o.low) { k.box(0, .725, -.44, .11, .012, .30, STEEL); for (const s of [1, -1]) k.tube([s * .05, .72, -.52], [s * .052, .36, WZ[0]], .005, STEEL, 4); }
  if (o.bar === 'drop') { k.cyl(0, .47, .165, .034, .034, .16, '#e8e8e4', 0, 12); }
  if (moving) k.tube([-.04, .30, -.06], [-.07, .30, -.32], .007, STEEL, 5); else k.tube([-.03, .30, -.06], [-.13, .02, -.13], .007, STEEL, 5);
}
const made = {};
export const bikeLook = i => LOOKS[(i * 7 + (i / 10 | 0) * 3) % LOOKS.length];
export function bikeGeometry(i) { const L = bikeLook(i), id = L.join(); return made[id] ||= (() => { const o = KINDS[L[0]], k = new Kit(); for (const z of WZ) wheel(k, z, o); cranks(k); frame(k, o, L[1]); return k.geometry(); })(); }
// parts for the bicycle being ridden, so that the wheels and the cranks turn
export function ridden(b, i, mat) {
  const L = bikeLook(i), o = KINDS[L[0]], F = new Kit(), g = b.geometry; frame(F, o, L[1], true); b.geometry = F.geometry(); const parts = WZ.map(z => { const k = new Kit(); wheel(k, 0, o, 0); const m = new THREE.Mesh(k.geometry(), mat); m.position.set(0, .34, z); m.castShadow = true; b.add(m); return m; }), k = new Kit(); cranks(k, 0, 0); const c = new THREE.Mesh(k.geometry(), mat); c.position.set(0, BB[1], BB[2]); b.add(c);
  return { hold: { drop: [.235, 1.06, .42], flat: [.26, 1.05, .30], swept: [.27, 1.05, .20] }[o.bar], roll(d, crank) { for (const p of parts) p.rotation.x += d / .34; c.rotation.x = crank; }, end() { b.geometry.dispose(); b.geometry = g; for (const m of [...parts, c]) { m.geometry.dispose(); m.removeFromParent(); } } };
}
