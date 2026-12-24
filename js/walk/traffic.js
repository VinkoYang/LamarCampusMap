// Moving cars and the campus shuttle, on the road lines from OpenStreetMap. The shuttle's loop is made up for this page.
import * as THREE from 'three';
import { carGeometry, carMaterial } from './streets.js';
import { Kit, kitMaterial } from './kit.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), C = new THREE.Color();
const PAINT = ['#d9dadb', '#15171a', '#8d9296', '#eceae4', '#7a1720', '#1d3557', '#5b6068', '#b9b3a6'];
export class Traffic {
  constructor(world, drive, stops) {
    this.w = world; this.node = new Map(); this.xy = []; this.adj = [];
    const id = (x, y) => { const k = x + ',' + y; if (!this.node.has(k)) { this.node.set(k, this.xy.length); this.xy.push([x / 10, -y / 10]); this.adj.push([]); } return this.node.get(k); };
    for (const [cls, one, n, c] of drive) for (let i = 0; i + 3 < c.length; i += 2) { const a = id(c[i], c[i + 1]), b = id(c[i + 2], c[i + 3]), d = Math.hypot(this.xy[a][0] - this.xy[b][0], this.xy[a][1] - this.xy[b][1]); if (!d) continue; const lane = one ? (n > 1 ? 1.7 : 0) : cls ? 1.85 : 1.25; this.adj[a].push({ b, d, cls, lane }); if (!one) this.adj[b].push({ b: a, d, cls, lane }); }
    this.main = this.xy.map((_, i) => i).filter(i => this.adj[i].some(e => e.cls === 2));
    const mat = carMaterial(world); this.meshes = [0, 1, 2].map(t => { const m = new THREE.InstancedMesh(carGeometry(t), mat, 12); m.setColorAt(0, C); m.count = 0; m.castShadow = true; m.frustumCulled = false; world.group.add(m); return m; }); this.cars = []; this.max = world.q.low ? 6 : 16;
    this.shuttle(stops);
  }
  path(a, b, back) {                   // shortest drive, avoiding service roads where a street will do
    const n = this.xy.length, D = new Float64Array(n).fill(Infinity), pr = new Int32Array(n).fill(-1), done = new Uint8Array(n), H = [[0, a]]; D[a] = 0;
    while (H.length) { let k = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[k][0]) k = i; const [d, u] = H[k]; H[k] = H[H.length - 1]; H.pop(); if (done[u]) continue; done[u] = 1; if (u === b) break; for (const e of this.adj[u]) { if (u === a && e.b === back) continue; const c = d + e.d * (e.cls ? 1 : 1.8); if (c < D[e.b]) { D[e.b] = c; pr[e.b] = u; H.push([c, e.b]); } } }
    if (D[b] === Infinity) return null; const o = [b]; while (o[0] !== a) o.unshift(pr[o[0]]); return o;
  }
  shuttle(stops) {
    const major = this.xy.map((_, i) => i).filter(i => this.adj[i].some(e => e.cls)), N = stops.map(s => major.reduce((m, i) => { const d = Math.hypot(this.xy[i][0] - s.x, this.xy[i][1] - s.z); return d < m[0] ? [d, i] : m; }, [1e9, -1])[1]);
    let seq = [], at = []; for (let k = 0; k < N.length; k++) { const p = this.path(N[k], N[(k + 1) % N.length], seq[seq.length - 1]) || this.path(N[k], N[(k + 1) % N.length]); if (!p) return; at.push(seq.length); seq = seq.concat(p.slice(0, -1)); }
    // right-hand lane, rounded corners
    const pts = seq.map(i => this.xy[i]), n = pts.length, L = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, m = Math.max(1, Math.round(l / 4)); for (let j = 0; j < m; j++) L.push([a[0] + ux * l * j / m - uz * 1.9, a[1] + uz * l * j / m + ux * 1.9, j === 0 ? i : -1]); }
    let R = L.map(p => [...p]); for (let k = 0; k < 5; k++) R = R.map((p, i) => { const a = R[(i + R.length - 1) % R.length], b = R[(i + 1) % R.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4, p[2]]; });
    const cum = [0]; for (let i = 0; i < R.length; i++) { const b = R[(i + 1) % R.length]; cum.push(cum[i] + Math.hypot(b[0] - R[i][0], b[1] - R[i][1])); }
    this.loop = { R, cum, len: cum[R.length] }; this.stops = stops.map((s, k) => { const i = R.findIndex(p => p[2] === at[k]), q = R[i], nx = R[(i + 1) % R.length]; const l = Math.hypot(nx[0] - q[0], nx[1] - q[1]) || 1, ux = (nx[0] - q[0]) / l, uz = (nx[1] - q[1]) / l; let o = 3.2; while (o < 11 && this.w.roadAt(q[0] - uz * o, q[1] + ux * o)) o += .4; o += .5; return { ...s, s: cum[i], px: q[0] - uz * o, pz: q[1] + ux * o, yaw: Math.atan2(ux, uz) }; }).sort((a, b) => a.s - b.s);
    const k = new Kit(), w = '#eeeeea', r = '#b3142b', g = '#12181c', d = '#1a1b1d'; k.box(0, .75, 0, 2.3, .75, 8.4, w).box(0, .62, 0, 2.32, .22, 8.42, r).box(0, 1.72, -.1, 2.24, 1.2, 8.1, g).box(0, 2.52, 0, 2.3, .42, 8.4, w).box(0, 2.42, 0, 2.33, .1, 8.42, r).box(0, 2.84, -.8, 1.5, .24, 2.6, '#d5d5d0');
    for (const x of [1.13, -1.13]) for (let i = 0; i < 6; i++) k.box(x, 1.72, -3.9 + i * 1.5, .05, 1.2, .12, w); k.box(0, 1.7, 4.12, 2.2, 1.3, .1, g).box(.8, .95, 4.21, .34, .2, .06, '#fff3d6', .8).box(-.8, .95, 4.21, .34, .2, .06, '#fff3d6', .8).box(.95, 1.0, -4.21, .2, .32, .05, '#c01818', .5).box(-.95, 1.0, -4.21, .2, .32, .05, '#c01818', .5).box(-1.16, 1.5, 3.55, .04, 1.95, .95, '#20262a');
    for (const z of [2.55, -2.45]) for (const x of [1.02, -1.02]) k.add(new THREE.CylinderGeometry(.46, .46, .28, 16), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, .46, z), d); this.bus = new THREE.Mesh(k.geometry(), kitMaterial(this.w, { roughness: .35 })); this.bus.castShadow = true; this.w.group.add(this.bus);
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#17181a'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#ffb648'; x.font = '700 42px "Segoe UI", Arial'; x.textAlign = 'center'; x.fillText('CAMPUS SHUTTLE', 256, 47); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .26), new THREE.MeshBasicMaterial({ map: tx })); sg.position.set(0, 2.52, 4.22); this.bus.add(sg);
    const st = new Kit().cyl(0, 0, 0, .04, .04, 2.5, '#17181a').box(0, 2.25, 0, .06, .5, .5, r).box(0, 2.25, 0, .07, .16, .34, '#ffffff'), sm = new THREE.InstancedMesh(st.geometry(), kitMaterial(this.w), this.stops.length); this.stops.forEach((s, i) => sm.setMatrixAt(i, M.compose(P.set(s.px, this.w.height(s.px, s.pz), s.pz), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw), S))); this.stops.forEach(s => this.w.solid.round(s.px, s.pz, .1)); sm.castShadow = true; sm.frustumCulled = false; this.w.group.add(sm);
    this.s = this.stops[0].s - 60; this.v = 0; this.hold = 0; this.next = 0;
  }
  onLoop(s) { const { R, cum, len } = this.loop; s = ((s % len) + len) % len; let a = 0, b = R.length; while (b - a > 1) { const m = (a + b) >> 1; cum[m] <= s ? a = m : b = m; } const q = R[(a + 1) % R.length], t = (s - cum[a]) / (cum[a + 1] - cum[a] || 1); return [R[a][0] + (q[0] - R[a][0]) * t, R[a][1] + (q[1] - R[a][1]) * t]; }
  update(dt, player, foot) {
    const W = this.w;
    if (this.loop) {
      const len = this.loop.len, st = this.stops[this.next]; let left = ((st.s - this.s) % len + len) % len; if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) this.next = (this.next + 1) % this.stops.length; }
      const [fx, fz] = this.onLoop(this.s + 7), clear = !foot || Math.hypot(player.x - fx, player.z - fz) > 3.4, want = this.hold > 0 || !clear ? 0 : Math.min(8.5, Math.sqrt(2 * 1.3 * left) + .15); this.v += Math.max(-4.5 * dt, Math.min(1.5 * dt, want - this.v)); this.s = (this.s + this.v * dt) % len; left = ((st.s - this.s) % len + len) % len; if (this.hold <= 0 && (left < .35 || left > len - 2)) { this.hold = 11; this.v = 0; }
      const a = this.onLoop(this.s + 2.5), b = this.onLoop(this.s - 2.5), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, ya = W.height(...a), yb = W.height(...b); this.bus.position.set(x, (ya + yb) / 2 + .02, z); this.bus.rotation.set(-Math.atan2(ya - yb, 5), Math.atan2(a[0] - b[0], a[1] - b[1]), 0, 'YXZ');
    }
    if (this.cars.length < this.max && Math.random() < .2) this.spawn(player); const n = [0, 0, 0];
    this.cars = this.cars.filter(c => {
      const [ax, az] = this.xy[c.a], [bx, bz] = this.xy[c.e.b], ux = (bx - ax) / c.e.d, uz = (bz - az) / c.e.d, dx = player.x - c.x, dz = player.z - c.z, ah = dx * c.ux + dz * c.uz, si = Math.abs(dx * c.uz - dz * c.ux); let v = c.e.cls === 2 ? 13 : 8; if (foot && ah > 0 && ah < 16 && si < 2.4) v = 0; for (const o of this.cars) if (o !== c) { const ox = o.x - c.x, oz = o.z - c.z, q = ox * c.ux + oz * c.uz; if (q > 0 && q < 13 && Math.abs(ox * c.uz - oz * c.ux) < 2 && o.ux * c.ux + o.uz * c.uz > .3) v = Math.min(v, o.v * .8, (q - 6) * 1.2); }
      if (this.bus) { const ox = this.bus.position.x - c.x, oz = this.bus.position.z - c.z, q = ox * c.ux + oz * c.uz; if (q > 0 && q < 17 && Math.abs(ox * c.uz - oz * c.ux) < 2.4) v = Math.min(v, Math.max(0, this.v * .8), (q - 8)); }
      v = Math.max(0, v); c.v += Math.max(-7 * dt, Math.min(2.4 * dt, v - c.v)); c.s += c.v * dt; c.idle = c.v < .3 ? (c.idle || 0) + dt : 0;
      while (c.s > c.e.d) { c.s -= c.e.d; const f = this.adj[c.e.b].filter(e => e.b !== c.a && e.cls), m = f.filter(e => e.cls === 2), o = m.length && Math.random() < .9 ? m : f; if (!o.length) return false; c.a = c.e.b; c.e = o[Math.random() * o.length | 0]; }
      const far = Math.hypot(dx, dz); if (far > 420 || c.idle > 25) return false; const tx = ax + ux * c.s - uz * c.e.lane, tz = az + uz * c.s + ux * c.e.lane, k = Math.min(1, dt * (2 + c.v * .35)); c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; const h = Math.min(1, dt * (.4 + c.v * .4)); c.ux += (ux - c.ux) * h; c.uz += (uz - c.uz) * h; const l = Math.hypot(c.ux, c.uz) || 1; c.ux /= l; c.uz /= l;
      const y = W.height(c.x, c.z), p = Math.atan2(W.height(c.x + c.ux * 1.4, c.z + c.uz * 1.4) - W.height(c.x - c.ux * 1.4, c.z - c.uz * 1.4), 2.8), m = this.meshes[c.type]; if (n[c.type] < 12) { m.setMatrixAt(n[c.type], M.compose(P.set(c.x, y + .02, c.z), Q.setFromEuler(E.set(0, Math.atan2(-c.uz, c.ux), p, 'YXZ')), S)); m.setColorAt(n[c.type]++, C.set(c.c)); } return true;
    });
    const mv = W.movers; mv.length = 0; for (const c of this.cars) mv.push({ x: c.x, z: c.z, ux: c.ux, uz: c.uz, l: 2.4, w: .95 }); if (this.loop && foot) { const r = this.bus.rotation.y; mv.push({ x: this.bus.position.x, z: this.bus.position.z, ux: Math.sin(r), uz: Math.cos(r), l: 4.2, w: 1.15 }); }
    this.meshes.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }
  spawn(p) { const i = this.main[Math.random() * this.main.length | 0], [x, z] = this.xy[i], d = Math.hypot(x - p.x, z - p.z); if (d < 110 || d > 380) return; const o = this.adj[i].filter(e => e.cls === 2); if (!o.length) return; const e = o[Math.random() * o.length | 0], [bx, bz] = this.xy[e.b], ux = (bx - x) / e.d, uz = (bz - z) / e.d; if (this.cars.some(c => Math.hypot(c.x - x, c.z - z) < 14)) return; this.cars.push({ a: i, e, s: 0, x: x - uz * e.lane, z: z + ux * e.lane, ux, uz, v: 9, type: Math.random() * 3 | 0, c: PAINT[Math.random() * PAINT.length | 0] }); }
}
