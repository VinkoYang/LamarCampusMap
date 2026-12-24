// Zebra crossings: who is on them, the yellow signs beside them, and the lights round the signs that flash while somebody crosses.
// The crossings are the painted ones (OpenStreetMap); the signs are drawn as asked for, not surveyed.
import * as THREE from 'three';
import { Kit } from './kit.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
export class Crossings {
  constructor(W, traffic, mat) {
    this.w = W; this.L = []; const Z = W.zebra || [], used = new Uint8Array(Z.length);
    // bars 1.1 m apart belong together
    for (let i = 0; i < Z.length; i++) {
      if (used[i]) continue; const G = [i]; used[i] = 1; for (const a of G) for (let j = 0; j < Z.length; j++) if (!used[j] && Math.hypot(Z[a][0] - Z[j][0], Z[a][1] - Z[j][1]) < 1.35) { used[j] = 1; G.push(j); } if (G.length < 3) continue;
      let A = null, B = null, D = 0; for (const a of G) for (const b of G) { const d = Math.hypot(Z[a][0] - Z[b][0], Z[a][1] - Z[b][1]); if (d > D) { D = d; A = Z[a]; B = Z[b]; } } this.L.push({ x: (A[0] + B[0]) / 2, z: (A[1] + B[1]) / 2, ux: (B[0] - A[0]) / D, uz: (B[1] - A[1]) / D, l: D / 2 + .5, on: 0 });
    }
    const signs = []; for (const c of this.L) for (const s of [1, -1]) {
      // o: away from the road; h: the way the cars on this side drive
      const ox = c.ux * s, oz = c.uz * s, hx = oz, hz = -ox; let hit = null; for (const back of [2.1, 2.7, 3.4, 4.4]) { for (let e = .5; e < 5 && !hit; e += .3) { const x = c.x + ox * (c.l + e) - hx * back, z = c.z + oz * (c.l + e) - hz * back; if (!W.roadAt(x, z) && !W.roadAt(x - ox * .5, z - oz * .5) && !W.blocked(x, z, undefined, .3) && !W.onWalk(x, z, -.2) && !W.bridges?.over(x, z)) hit = { x, z, yaw: Math.atan2(-hx, -hz), c }; } if (hit) break; }
      if (hit && !signs.some(q => Math.hypot(q.x - hit.x, q.z - hit.z) < 2.5)) { signs.push(hit); W.solid.round(hit.x, hit.z, .05); }
    }
    this.signs = signs; const n = Math.max(1, signs.length), group = this.group = new THREE.Group(); W.group.add(group); const put = (g, m) => { const o = new THREE.InstancedMesh(g, m, n); o.count = signs.length; signs.forEach((q, i) => o.setMatrixAt(i, M.compose(P.set(q.x, W.stand(q.x, q.z), q.z), Q.setFromAxisAngle(UP, q.yaw), S))); o.frustumCulled = false; group.add(o); return o; };
    const tri = r => { const s = new THREE.Shape(); for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944, b = a + 2.0944, k = .16; const x = Math.cos(a) * r, y = Math.sin(a) * r, X = Math.cos(b) * r, Y = Math.sin(b) * r; s[i ? 'lineTo' : 'moveTo'](x + (X - x) * k, y + (Y - y) * k); s.lineTo(X + (x - X) * k, Y + (y - Y) * k); s.quadraticCurveTo(X, Y, X + (Math.cos(b + 2.0944) * r - X) * k, Y + (Math.sin(b + 2.0944) * r - Y) * k); } return s; }, y0 = 2.42;
    put(new Kit().cyl(0, 0, 0, .032, .032, 2.95, '#8b8f92', 0, 8).geometry(), mat).castShadow = true;
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.translate(256, 256); const poly = (r, f) => { g.fillStyle = g.strokeStyle = f; g.lineJoin = 'round'; g.lineWidth = r * .16; g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }; g.fillStyle = '#ffc400'; g.fillRect(-256, -256, 512, 512); poly(196, '#141414'); poly(168, '#ffc400');
    // the walker
    g.strokeStyle = g.fillStyle = '#141414'; g.lineCap = 'round'; g.translate(0, 12); g.beginPath(); g.arc(4, -84, 17, 0, 7); g.fill(); const limb = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); }; limb(30, [2, -46], [-2, 2]); limb(16, [-2, 4], [-24, 36], [-42, 72]); limb(16, [0, 4], [24, 32], [32, 72]); limb(11, [2, -52], [-28, -24], [-34, 0]); limb(11, [4, -52], [30, -28], [46, -12]);
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const face = new THREE.ShapeGeometry(tri(.46), 5), uv = face.attributes.uv, q = face.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + q.getX(i) / 1.02, .5 + q.getY(i) / 1.02); put(face.translate(0, y0, .042), new THREE.MeshStandardMaterial({ map, roughness: .45, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .12 }));
    put(new THREE.ShapeGeometry(tri(.50), 5).rotateY(Math.PI).translate(0, y0, .030), new THREE.MeshStandardMaterial({ color: '#8f9498', roughness: .6 })); put(new THREE.ShapeGeometry(tri(.50), 5).translate(0, y0, .036), new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .6 }));
    // a row of lamps along the edge
    const dots = new Kit(); for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944, b = a + 2.0944; for (let k = 0; k < 6; k++) { const t = .09 + .82 * k / 5, r = .475; dots.add(new THREE.SphereGeometry(.026, 8, 6), new THREE.Matrix4().makeTranslation((Math.cos(a) * (1 - t) + Math.cos(b) * t) * r, y0 + (Math.sin(a) * (1 - t) + Math.sin(b) * t) * r, .052), '#ffffff'); } }
    this.lamps = put(dots.geometry(), new THREE.MeshBasicMaterial({ toneMapped: false })); signs.forEach((_, i) => this.lamps.setColorAt(i, C.set('#5a3d06'))); this.lit = signs.map(() => 0); traffic.cross = this;
    const glow = this.glow = put(new THREE.PlaneGeometry(1.9, 1.9).translate(0, y0, .07), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying vec3 c; void main(){ u = uv * 2. - 1.; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; varying vec3 c; void main(){ float d = max(0., 1. - length(u)); gl_FragColor = vec4(c * d * d, 1.); }' })); signs.forEach((_, i) => glow.setColorAt(i, C.setRGB(0, 0, 0))); glow.visible = signs.length > 0;
  }
  // where a route meets the crossings: [crossing, distance along the route]
  along(r) { const o = []; for (const c of this.L) { let on = false; for (let k = 0; k <= r.K; k++) { const dx = r.X[k] - c.x, dz = r.Z[k] - c.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) { on = false; continue; } const a = Math.abs(dx * c.ux + dz * c.uz) < c.l + .4 && Math.abs(dx * c.uz - dz * c.ux) < 1.5; if (a && !on) o.push([c, k * r.st]); on = a; } } return o; }
  update(t, dt, peds) {
    for (const c of this.L) c.on = Math.max(0, c.on - dt);
    for (const o of peds) for (const c of this.L) { const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > (c.l + 3) ** 2) continue; const a = dx * c.ux + dz * c.uz, b = Math.abs(dx * c.uz - dz * c.ux); if (b > 2.2 || Math.abs(a) > c.l + 1.7) continue; const to = -Math.sign(a) * ((o.vx || 0) * c.ux + (o.vz || 0) * c.uz); if (Math.abs(a) < c.l || o.cross || to > .35) c.on = .9; }
    let ch = false; this.signs.forEach((q, i) => { const v = q.c.on ? (t * 1.7 % 1 < .5 ? 2 : 1) : 0; if (v === this.lit[i]) return; this.lit[i] = v; ch = true; this.lamps.setColorAt(i, v === 2 ? C.setRGB(3.2, 1.75, .12) : C.set('#5a3d06')); this.glow.setColorAt(i, v === 2 ? C.setRGB(1, .56, .05) : C.setRGB(0, 0, 0)); }); if (ch) this.lamps.instanceColor.needsUpdate = this.glow.instanceColor.needsUpdate = true;
  }
}
