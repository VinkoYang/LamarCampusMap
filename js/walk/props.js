// Benches, lamps, banners, emergency phones, bicycles, footbridges.
// Places are chosen by rule along the mapped walks, not surveyed. The two footbridges follow OpenStreetMap.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';
import { inRing } from './world.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
const RED = '#b3142b', INK = '#17181a';
function banner() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#C8102E'; g.fillRect(0, 0, 128, 320); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 92px "Big Shoulders Display", Arial'; g.fillText('LU', 64, 120); g.fillRect(24, 146, 80, 5);
  g.save(); g.translate(64, 236); g.rotate(-Math.PI / 2); g.font = '700 30px "Big Shoulders Display", Arial'; g.fillText('LAMAR', 0, -6); g.fillText('UNIVERSITY', 0, 28); g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function bikeGeometry() {        // front toward +Z; wheels .34 m
  const k = new Kit(), f = RED, m = '#8c9094'; for (const z of [-.46, .60]) { k.ring(0, .34, z, .32, .022, INK); k.ring(0, .34, z, .29, .008, m); k.cyl(0, .315, z, .025, .025, .05, m); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 8; k.tube([0, .34 - Math.sin(a) * .29, z - Math.cos(a) * .29], [0, .34 + Math.sin(a) * .29, z + Math.cos(a) * .29], .0025, m, 3); } }
  const bb = [0, .34, .06], seat = [0, .80, -.18], head = [0, .84, .42], low = [0, .70, .46]; k.tube(bb, seat, .017, f); k.tube(seat, head, .016, f); k.tube(bb, low, .019, f); k.tube(low, head, .02, f); for (const x of [.045, -.045]) { k.tube(bb, [x, .34, -.46], .010, f); k.tube(seat, [x, .34, -.46], .009, f); k.tube(low, [x, .34, .60], .012, m); }
  k.tube(seat, [0, .90, -.21], .013, m); k.box(0, .92, -.20, .14, .05, .25, INK); k.tube(head, [0, 1.0, .40], .014, m); k.tube([-.27, 1.0, .40], [.27, 1.0, .40], .013, m); for (const x of [.27, -.27]) k.tube([x, 1.0, .41], [x * .95, 1.0, .27], .017, INK); k.cyl(0, .33, .06, .09, .09, .02, m); return k.geometry();
}
export class Props {
  constructor(world, nodes, edges, lots, drive, racks) {
    this.w = world; const G = this.group = new THREE.Group(); world.group.add(G); const mat = this.mat = kitMaterial(world);
    // ── along the walks ──
    const near = new Map(), key = (x, z) => Math.floor(x / 16) * 999 + Math.floor(z / 16), taken = (x, z, d) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of near.get(key(x + 16 * i, z + 16 * j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < d) return true; return false; };
    const segs = []; for (const [, , , c] of drive) for (let i = 0; i + 3 < c.length; i += 2) segs.push([c[i] / 10, -c[i + 1] / 10, c[i + 2] / 10, -c[i + 3] / 10]);
    const seg = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - s[0] - t * dx, z - s[1] - t * dz); };
    const foot = edges.filter(e => e.kind === 0 || e.kind === 4).map(e => [...nodes[e.a], ...nodes[e.b]]), onRoad = (x, z) => segs.some(s => Math.abs(s[0] - x) < 90 && seg(s, x, z) < 5.6), onWalk = (x, z) => foot.some(s => Math.abs(s[0] - x) < 90 && seg(s, x, z) < 1.55), inLot = (x, z) => lots.some(l => inRing(l, x, -z));
    const spots = []; let n = 0;
    for (const s of foot) { const l = Math.hypot(s[2] - s[0], s[3] - s[1]); if (l < 5) continue; const ux = (s[2] - s[0]) / l, uz = (s[3] - s[1]) / l; for (let d = 3; d < l; d += 9) for (const side of [1, -1]) { const x = s[0] + ux * d - uz * 2.05 * side, z = s[1] + uz * d + ux * 2.05 * side; if (x < -440 || x > 320 || z > 640 || z < -640 || taken(x, z, 21) || world.at(x, z, 1.4) || onRoad(x, z) || onWalk(x, z) || inLot(x, z) || !world.grassAt(x, z) || world.under(x, z) || world.solid.hit(x, z, 1) || world.stand(x, z) > world.height(x, z)) continue; near.has(key(x, z)) || near.set(key(x, z), []); near.get(key(x, z)).push([x, z]); spots.push({ x, z, yaw: Math.atan2(uz * side, -ux * side), n: n++ }); } }
    this.lamps = spots.filter(s => s.n % 2 === 0); this.benches = spots.filter(s => s.n % 2 === 1 && s.n % 14 !== 7); this.phones = spots.filter(s => s.n % 14 === 7);
    const inst = (geo, L, m = mat, y = 0, sh = true) => { const o = new THREE.InstancedMesh(geo, m, Math.max(1, L.length)); o.count = L.length; L.forEach((s, i) => o.setMatrixAt(i, M.compose(P.set(s.x, world.height(s.x, s.z) + y, s.z), Q.setFromAxisAngle(UP, s.yaw), S))); o.castShadow = sh; o.receiveShadow = true; o.frustumCulled = false; G.add(o); return o; };
    const lamp = new Kit().cyl(0, 0, 0, .15, .11, .5, INK).cyl(0, .5, 0, .055, .045, 3.5, INK).cyl(0, 4, 0, .10, .13, .10, INK).cyl(0, 4.1, 0, .12, .17, .42, '#ffe2b0', 1).cyl(0, 4.52, 0, .22, .04, .2, INK).tube([0, 3.55, 0], [.62, 3.55, 0], .014, INK).tube([0, 2.1, 0], [.62, 2.1, 0], .014, INK); inst(lamp.geometry(), this.lamps);
    const bg = new THREE.PlaneGeometry(.56, 1.42).translate(.33, 2.83, 0); inst(bg, this.lamps, new THREE.MeshStandardMaterial({ map: banner(), side: THREE.DoubleSide, roughness: .8 }));
    const pool = new THREE.InstancedMesh(new THREE.CircleGeometry(6.5, 24).rotateX(-Math.PI / 2), this.poolM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { n: world.u.night }, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30, vertexShader: 'varying vec2 u; void main(){ u = position.xz / 6.5; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float n; void main(){ float d = 1. - length(u); gl_FragColor = vec4(vec3(1., .72, .40) * d * d * .34 * n, 1.); }' }), Math.max(1, this.lamps.length)); this.lamps.forEach((s, i) => pool.setMatrixAt(i, M.makeTranslation(s.x, world.height(s.x, s.z) + .12, s.z))); pool.frustumCulled = false; pool.renderOrder = 3; G.add(pool); this.pool = pool;
    const bench = new Kit(); for (let i = 0; i < 4; i++) bench.box(0, .45, -.02 + i * .115, 1.75, .035, .095, '#7d4e2f'); for (let i = 0; i < 3; i++) bench.box(0, .60 + i * .13, -.10 - i * .035, 1.75, .10, .03, '#7d4e2f'); for (const x of [-.78, .78]) { bench.box(x, .22, .30, .05, .44, .06, INK); bench.box(x, .45, -.08, .05, .9, .06, INK); bench.box(x, .63, .14, .06, .04, .48, INK); } inst(bench.geometry(), this.benches);
    const ph = new Kit().box(0, .06, 0, .7, .12, .7, '#b7b3a9').cyl(0, .1, 0, .16, .16, 2.5, '#1d57b5', 0, 14).box(0, 1.25, .15, .22, .34, .06, '#e8e8e4').ball(0, 2.72, 0, .15, '#5aa2ff', .8); inst(ph.geometry(), this.phones);
    // ── bicycles in racks ──
    const rk = new Kit(); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .9; rk.tube([x, 0, .15], [x, .75, .15], .022, '#6d7175').tube([x, .75, .15], [x, .75, -.35], .022, '#6d7175').tube([x, .75, -.35], [x, 0, -.35], .022, '#6d7175'); } this.racks = racks; inst(rk.geometry(), racks);
    this.bikes = []; racks.forEach((r, a) => { for (let i = 0; i < 3; i++) { const o = (i - 1.2) * .9 + .16, c = Math.cos(r.yaw), s = Math.sin(r.yaw), b = new THREE.Mesh(a + i ? this.bikes[0]?.geometry || bikeGeometry() : bikeGeometry(), mat); b.position.set(r.x + o * c, 0, r.z - o * s); b.position.y = world.height(b.position.x, b.position.z); b.rotation.y = r.yaw + (i === 1 ? 0 : .05); b.castShadow = true; G.add(b); this.bikes.push(b); } });
    const sol = world.solid; for (const s of this.lamps) sol.round(s.x, s.z, .13); for (const s of this.phones) sol.round(s.x, s.z, .36); for (const s of this.benches) { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), x = s.x + q * .1, z = s.z + c * .1; sol.line(x - c * .7, z + q * .7, x + c * .7, z - q * .7, .24).h = .9; } for (const s of racks) { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); sol.line(s.x - c * 1.4 - q * .1, s.z + q * 1.4 - c * .1, s.x + c * 1.4 - q * .1, s.z - q * 1.4 - c * .1, .26).h = .8; } for (const b of this.bikes) this.park(b);
    { const k = new Kit(); for (const [a, b] of world.rails || []) k.tube(a, b, .024, '#70757a', 6); for (const [x, y, z] of world.lights || []) k.box(x, y, z, .5, .05, .22, '#ffe6bd', .8); const m = new THREE.Mesh(k.geometry(), mat); m.castShadow = true; G.add(m); }
    this.bridges();
  }
  park(b) { const s = Math.sin(b.rotation.y), c = Math.cos(b.rotation.y); b.solid = this.w.solid.line(b.position.x - s * .5, b.position.z - c * .5, b.position.x + s * .6, b.position.z + c * .6, .1); b.solid.h = 1; }
  bridges() {
    const W = this.w, k = new Kit(), C = '#c9c4b8', R = '#8d9194', H = (x, y) => W.height(x, -y); W.decks ||= [];
    const line = (pts, w, steps) => { const top = Math.max(...pts.slice(1, 3).map(p => H(...p)), H((pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2)) + 5.4, y = [H(...pts[0]), top, top, H(...pts[3])];
      for (let i = 0; i < 3; i++) { const a = [pts[i][0], y[i], -pts[i][1]], b = [pts[i + 1][0], y[i + 1], -pts[i + 1][1]]; W.decks.push({ a, b, w: w + (i === 1 ? .1 : 0) }); const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), nx = -dz / l, nz = dx / l, n = steps && i !== 1 ? 34 : Math.ceil(l / 4), dy01 = t => (b[1] - a[1]) * t;
        for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = a[0] + dx * t, z = a[2] + dz * t, h = a[1] + (b[1] - a[1]) * t; if (steps && i !== 1) k.box(x, h - .1, z, l / n + .02, .2, w, C, 0, ry); else { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, Math.atan2(b[1] - a[1], l), 'YXZ')).setPosition(x, h - .18, z); k.add(new THREE.BoxGeometry(Math.hypot(l, b[1] - a[1]) / n + .05, .36, w), m, C); }
          for (const s of [1, -1]) { const px = x + nx * s * (w / 2 - .06), pz = z + nz * s * (w / 2 - .06); if (!(steps && i !== 1) || j % 4 === 0) k.tube([px, h, pz], [px, h + 1.1, pz], .025, R, 5); } }
        for (const s of [1, -1]) { const e = w / 2 - .02, lo = Math.min(a[1], b[1]), up = 8; for (let j = 0; j < up; j++) { const q = j / up, r = (j + 1) / up, y0 = a[1] + dy01(q), y1 = a[1] + dy01(r); if (i !== 1 && Math.min(y0, y1) < lo + .15 && Math.max(y0, y1) < lo + .15) continue; W.solid.line(a[0] + dx * q + nx * s * e, a[2] + dz * q + nz * s * e, a[0] + dx * r + nx * s * e, a[2] + dz * r + nz * s * e, .05, Math.min(y0, y1) - 1.3, Math.max(y0, y1) + 2).h = 1; } }
        for (const s of [1, -1]) for (const q of [.55, 1.1]) k.tube([a[0] + nx * s * (w / 2 - .06), a[1] + q, a[2] + nz * s * (w / 2 - .06)], [b[0] + nx * s * (w / 2 - .06), b[1] + q, b[2] + nz * s * (w / 2 - .06)], .025, R, 5); }
      for (const p of [pts[1], pts[2]]) { const g = H(...p); k.cyl(p[0], g - .5, -p[1], .45, .45, top - g + .3, C, 0, 14); W.solid.round(p[0], -p[1], .45, -50, top - 1.2); } };
    line([[112, 456.6], [90.1, 486], [140.3, 526.7], [118.6, 553.8]], 2.6); line([[226, 316], [236.7, 303.9], [287.9, 345], [277.5, 356.9]], 2.8, true);
    const m = new THREE.Mesh(k.geometry(), this.mat); m.castShadow = m.receiveShadow = true; this.group.add(m);
  }
  update(t, dt, p, wet) {
    if (!this.glow) { this.glow = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffd29a, 0, 26, 1.7); this.w.group.add(l); return l; }); this.glowT = 0; }
    if ((this.glowT -= dt) < 0) { this.glowT = .4; const L = [...this.lamps, ...(this.more || [])].map(q => [(q.x - p.x) ** 2 + (q.z - p.z) ** 2, q]).sort((a, b) => a[0] - b[0]); this.glow.forEach((l, i) => { const q = L[i]; if (q) l.position.set(q[1].x, this.w.height(q[1].x, q[1].z) + (q[1].h || 4.3), q[1].z); l.want = q && q[0] < 3600 ? 60 * this.w.u.night.value : 0; }); }
    for (const l of this.glow) l.intensity = l.want;
  }
}
