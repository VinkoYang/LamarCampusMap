// The Gladys City Boomtown Museum: replica wooden buildings around a square, a derrick with a working water gusher, and the
// granite Lucas Gusher Monument. Footprints and heights are surveyed; fronts, porches and which name stands where are by eye.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';

export const inTown = b => b.c[0] > -505 && b.c[0] < -437 && b.c[1] > -957 && b.c[1] < -865 && b.id !== 'spindletop-gladys-city-boomtown-museum-visitor-center';
const MID = [-474, -908], NAMES = [[-492, -915, 'SALOON', 'saloon'], [-497, -905, 'POST OFFICE', 'post'], [-458, -901, 'GENERAL STORE', 'store'], [-440, -913, 'PRINT SHOP', 'press'], [-487, -926, 'LIVERY'], [-465, -887, 'BEAUMONT OIL EXCHANGE']], PAINT = ['#8d7a62', '#a2947e', '#7b6c5a', '#c9c2b0', '#94806a', '#87917f', '#b3a58c', '#8a5a42'];
export function gladys(K, list) {
  const { prism, face, poly3 } = K, plain = c => ({ wall: c, type: 3, smooth: 1, cap: c }), shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), town = K.town = [];
  list.filter(inTown).forEach((b, i) => {
    const r = b.ring, n = r.length / 2, g = b.g, H = Math.max(3.1, b.h - 1.5), c = PAINT[i % PAINT.length], T = '#e6dfcd', nm = NAMES.find(q => Math.hypot(q[0] - b.c[0], q[1] - b.c[1]) < 3.5); let best = null;
    for (let k = 0; k < n; k++) { const A = [r[2 * k], r[2 * k + 1]], B = [r[2 * ((k + 1) % n)], r[2 * ((k + 1) % n) + 1]], F = face(A, B); if (F.len < 3.6) continue; const m = F.at(F.len / 2, 0), o = F.at(F.len / 2, 1), dx = MID[0] - m[0], dy = MID[1] - m[1], s = ((o[0] - m[0]) * dx + (o[1] - m[1]) * dy) / Math.hypot(dx, dy); if (!best || s > best.s) best = { s, F }; }
    const F = best.F, L = F.len, m = L / 2, top = b.h + .7;
    // boards: every course a shade off the next, and a hair proud of it
    for (let y = -.5, k = 0; y < H - .01; y += .27, k++) prism(r, g + y, g + Math.min(H, y + .27), plain(shade(c, .9 + .13 * ((k * 7) % 5) / 4)));
    prism(r, g - .55, g + .22, plain(shade(c, .55)));
    // roof: a gable running back from the front, on four-cornered plans
    if (n === 4) { const D = Math.abs((r[0] - r[4]) * (F.at(0, 1)[0] - F.at(0, 0)[0]) + (r[1] - r[5]) * (F.at(0, 1)[1] - F.at(0, 0)[1])), q = (u, v, z) => [...F.at(u, v), z], h = 1.35, z = g + H, rc = i % 3 ? '#7d7f80' : '#6a5a4b'; poly3([q(-.35, .1, z - .1), q(m, .1, z + h), q(m, -D - .4, z + h), q(-.35, -D - .4, z - .1)], rc); poly3([q(L + .35, .1, z - .1), q(m, .1, z + h), q(m, -D - .4, z + h), q(L + .35, -D - .4, z - .1)], rc); for (const v of [0, -D]) poly3([q(0, v, z), q(L, v, z), q(m, v, z + h - .1)], shade(c, .92)); }
    // false front with a cornice
    for (let y = H - .3, k = 0; y < top; y += .27, k++) prism(F.box(-.1, L + .1, -.12, .1), g + y, g + Math.min(top, y + .27), plain(shade(c, .92 + .1 * (k % 2)))); prism(F.box(-.3, L + .3, -.2, .34), g + top, g + top + .16, plain(T)); prism(F.box(-.2, L + .2, -.16, .22), g + top - .2, g + top, plain(shade(T, .9)));
    // door, windows, porch
    const door = nm?.[2] === 'LIVERY' ? 3 : 1.15; prism(F.box(m - door / 2 - .12, m + door / 2 + .12, 0, .09), g, g + 2.4, plain(T)); prism(F.box(m - door / 2, m + door / 2, 0, .13), g + .1, g + 2.28, plain(door > 2 ? '#5b3a26' : '#4e3a2b')); if (door < 2) prism(F.box(m - .34, m + .34, 0, .15), g + 1.15, g + 2.08, { wall: '#8fa3a8', smooth: 1, type: 2, bay: .6, storey: 1, win: .5, cap: '#33414a' });
    for (const s of [-1, 1]) { const u = m + s * (door / 2 + (L / 2 - door / 2) * .52), w = Math.min(.75, L / 2 - door / 2 - 1); if (w < .3) continue; prism(F.box(u - w - .1, u + w + .1, 0, .08), g + .75, g + 2.35, plain(T)); prism(F.box(u - w, u + w, 0, .12), g + .86, g + 2.25, { wall: '#9db0b6', smooth: 1, trim: T, type: 2, bay: w, storey: .75, win: .5, cap: '#33414a' }); }
    prism(F.box(-.1, L + .1, .1, 1.9), g - .3, g + .12, { ...plain('#7a6248'), cap: '#94795a' }); const P = (u, v, z) => [...F.at(u, v), z]; poly3([P(-.25, .1, g + 2.95), P(L + .25, .1, g + 2.95), P(L + .25, 2.1, g + 2.6), P(-.25, 2.1, g + 2.6)], '#77716a'); poly3([P(-.25, .1, g + 2.89), P(L + .25, .1, g + 2.89), P(L + .25, 2.1, g + 2.52), P(-.25, 2.1, g + 2.52)], '#6b5a49'); prism(F.box(-.25, L + .25, 2.03, 2.12), g + 2.42, g + 2.62, plain(T));
    const np = Math.max(2, Math.round(L / 2.8)); for (let k = 0; k <= np; k++) { const u = .1 + (L - .2) * k / np; if (Math.abs(u - m) < .7) continue; prism(F.box(u - .06, u + .06, 1.72, 1.84), g, g + 2.55, plain(T)); K.posts.push([...F.at(u, 1.78), .09]); }
    if (nm) { const a = F.at(.3, .13), e = F.at(L - .3, .13), hS = Math.min(.62, (L - .8) / nm[2].length * 1.75); prism(F.box(.35, L - .35, .08, .12), g + top - .3 - hS * 1.5, g + top - .28, plain('#efe6cf')); K.sign(nm[2], a, e, g + top - .3 - hS * 1.22, hS, '#5a2416'); if (nm[3]) { const [x, y] = F.at(m, 1.2); town.push({ id: nm[3], x, z: -y }); } }
  });
}

export class Gladys {
  constructor(W) {
    this.w = W; const k = new Kit(), S = W.solid, [X, Y] = [-477, -900], g = W.height(X, -Y), WD = '#7a5f42', H = 19.5; this.at = [X, -Y];
    // derrick: four leaning legs, girts and crosses, a crown platform, the pipe down the middle
    const leg = (h, a, b) => { const r = 3.1 - 2.35 * h / H; return [X + a * r, g + h, -Y + b * r]; }, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const c of C) { k.tube(leg(0, ...c), leg(H, ...c), .14, WD, 4); S.round(X + c[0] * 3.1, -Y + c[1] * 3.1, .2); }
    for (let i = 0; i < 9; i++) { const h0 = i * H / 9, h1 = (i + 1) * H / 9; for (let q = 0; q < 4; q++) { const a = C[q], b = C[(q + 1) % 4]; if (i) k.tube(leg(h0, ...a), leg(h0, ...b), .08, WD, 4); if (i || q !== 2) { k.tube(leg(h0 + (i ? 0 : .4), ...a), leg(h1, ...b), .055, '#8a6d4c', 4).tube(leg(h0 + (i ? 0 : .4), ...b), leg(h1, ...a), .055, '#8a6d4c', 4); } } } k.box(X, g + H + .06, -Y, 2.2, .14, 2.2, WD).tube([X, g, -Y], [X, g + H + .4, -Y], .11, '#4a4a48', 8).box(X, g + .2, -Y, 5.2, .24, 5.2, '#8f7656'); S.round(X, -Y, .4);
    for (const s of [-1, 1]) k.tube([X - 1, g + H + .7, -Y + s * .4], [X + 1, g + H + .7, -Y + s * .4], .07, WD, 4); k.cyl(X + 2, g + .32, -Y - 1.6, .5, .5, .7, '#54483a', 0, 14);
    // rail fence round the rig, open to the south
    // granite monument: a stepped base and a tall obelisk
    { const x = -447, z = 771, y = W.height(x, z), G = '#b9a79f'; k.box(x, y + .15, z, 9, .5, 9, '#c9c2b8').box(x, y + .55, z, 6.6, .5, 6.6, '#c2b7ae').box(x, y + 1.7, z, 3.4, 2, 3.4, G); const o = new THREE.CylinderGeometry(.62 * 1.414, 1.15 * 1.414, 13.4, 4, 1).rotateY(Math.PI / 4); k.add(o, new THREE.Matrix4().makeTranslation(x, y + 9.4, z), G); k.add(new THREE.ConeGeometry(.62 * 1.414, 1.5, 4).rotateY(Math.PI / 4), new THREE.Matrix4().makeTranslation(x, y + 16.85, z), G); for (const [a, b, r] of [[0, 1.72, 0], [1.72, 0, Math.PI / 2], [0, -1.72, 0], [-1.72, 0, Math.PI / 2]]) k.box(x + a, y + 1.8, z + b, 1.7, 1, .06, '#6d5f58', 0, r); S.line(x - 2.2, z, x + 2.2, z, 2.6); }
    // wagon, barrels, hitching rails
    const w = (x, y) => [x, W.height(x, -y), -y]; { const [x, y, z] = w(-468, -918); k.box(x, y + 1.05, z, 3.2, .1, 1.4, '#7f5b3a').box(x, y + 1.35, z - .7, 3.2, .5, .06, '#8d6640').box(x, y + 1.35, z + .7, 3.2, .5, .06, '#8d6640'); for (const a of [-1.1, 1.1]) for (const b of [-.86, .86]) { const r = a < 0 ? .5 : .62; k.add(new THREE.TorusGeometry(r, .05, 6, 20), new THREE.Matrix4().makeTranslation(x + a, y + r + .04, z + b), '#5a3d25'); for (let i = 0; i < 4; i++) { const q = i * .785; k.tube([x + a - Math.cos(q) * r, y + r + .04 - Math.sin(q) * r, z + b], [x + a + Math.cos(q) * r, y + r + .04 + Math.sin(q) * r, z + b], .025, '#6a4a2c', 4); } } S.line(x - 1.2, z, x + 1.2, z, .85); }
    for (const [x0, y0, n] of [[-487, -903, 3], [-463, -911, 2], [-452, -924, 3]]) for (let i = 0; i < n; i++) { const [x, y, z] = w(x0 + (i % 2) * .7, y0 - i * .55); k.cyl(x, y, z, .28, .33, .45, '#7d5a38', 0, 14).cyl(x, y + .45, z, .33, .28, .45, '#7d5a38', 0, 14); for (const h of [.12, .45, .75]) k.cyl(x, y + h, z, .34, .34, .035, '#3d3d3d', 0, 14); S.round(x, z, .33); }
    const m = new THREE.Mesh(k.geometry(), kitMaterial(W)); m.castShadow = m.receiveShadow = true; W.group.add(m);
    // the gusher: water thrown up through the crown and falling back
    const n = W.q.low ? 700 : 2600, p = new Float32Array(3 * n), s = new Float32Array(3 * n); for (let i = 0; i < 3 * n; i++) s[i] = Math.random(); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('s', new THREE.BufferAttribute(s, 3));
    this.jet = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, amt: { value: 0 }, lit: { value: 1 }, wind: { value: 0 } }, vertexShader: `attribute vec3 s; uniform float t, amt, wind; varying float a; void main(){ float T = 3.4, u = fract(t / T + s.x) * T, v = (15. + 5. * s.y) * amt, h = v * u - 4.9 * u * u; float r = (.25 + 1.5 * s.z) * u * .55, q = s.z * 40. + s.y * 9.; vec3 p = vec3(cos(q) * r + wind * u * u * .25, h, sin(q) * r); a = amt * smoothstep(-19., -15., h) * (1. - .25 * u / T); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = (9. + 26. * s.y) * (22. / max(4., -m.z)) * (.6 + .3 * u); }`, fragmentShader: `uniform float lit; varying float a; void main(){ float d = length(gl_PointCoord - .5); if (d > .5 || a < .01) discard; gl_FragColor = vec4(vec3(.72, .77, .80) * lit, a * .42 * smoothstep(.5, .1, d)); }` })); this.jet.position.set(X, g + H + .5, -Y); this.jet.frustumCulled = false; this.jet.visible = false; W.group.add(this.jet); this.left = 0;
  }
  blow() { this.left = 24; }
  update(dt, night) { const u = this.jet.material.uniforms; if (this.left > 0) this.left -= dt; const w = this.left > 0 ? 1 : 0; u.amt.value += (w - u.amt.value) * Math.min(1, dt * (w ? .9 : .5)); this.jet.visible = u.amt.value > .02; if (this.jet.visible) { u.t.value += dt; u.lit.value = 1.05 - .75 * night; u.wind.value = .4; } }
}
