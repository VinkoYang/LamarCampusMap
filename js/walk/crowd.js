// People on campus: they walk the mapped paths, chat, text and sit. Simulated, not real people.
import * as THREE from 'three';
import { Person } from './people.js';

const R = 105, rnd = (a, b) => a + Math.random() * (b - a);
export class Crowd {
  constructor(world, scene, ids, nodes, edges, benches, n) {
    Object.assign(this, { w: world, scene, ids, nodes, benches, L: [], want: n, busy: 0 });
    this.adj = nodes.map(() => []); for (const e of edges) if (e.kind === 0 || e.kind === 1 || e.kind === 4) { this.adj[e.a].push(e.b); this.adj[e.b].push(e.a); }
    this.ok = nodes.map((q, i) => i).filter(i => this.adj[i].length && !world.at(...nodes[i], .5));
  }
  set count(n) { this.want = n; while (this.L.length > n) this.L.pop().p.dispose(); }
  spot(P, near) {                      // a path node in range; close ones only while the first people appear
    for (let k = 0; k < 60; k++) { const i = this.ok[Math.random() * this.ok.length | 0], [x, z] = this.nodes[i], d = Math.hypot(x - P.x, z - P.z); if (d < R * .9 && d > (near ? 9 : 48)) return i; }
    for (let k = 0; k < 400; k++) { const i = this.ok[Math.random() * this.ok.length | 0], [x, z] = this.nodes[i], d = Math.hypot(x - P.x, z - P.z); if (d < R * .95 && d > (near ? 7 : 38)) return i; } return -1;
  }
  place(c, P, near) {
    const p = c.p; Object.assign(c, { role: 'walk', wait: 0, talk: false, mate: null }); p.pose = null; p.poseK = 0; p.speed = 0; p.idle = 'idle'; p.lookAt = null; p.act = null; const r = Math.random();
    if (r < .13) { const B = this.benches.filter(b => !b.used && Math.hypot(b.x - P.x, b.z - P.z) < R * .8 && Math.hypot(b.x - P.x, b.z - P.z) > (near ? 6 : 30)); if (B.length) { const b = B[Math.random() * B.length | 0]; this.free(c); b.used = c; c.bench = b; c.role = 'sit'; const o = rnd(-.45, .45); p.yaw = b.yaw; p.pos.set(b.x + Math.cos(b.yaw) * o, 0, b.z - Math.sin(b.yaw) * o); p.pos.y = this.w.stand(p.pos.x, p.pos.z); p.pose = p.last = 'sit'; p.poseK = 1; p.idle = Math.random() < .4 ? 'text' : 'idle'; return true; } }
    this.free(c); const i = this.spot(P, near); if (i < 0) { p.root.visible = false; c.off = true; return false; } c.off = false; p.root.visible = true; const [x, z] = this.nodes[i];
    if (r < .42) { const a = rnd(0, 6.28); for (const d of [2.6, 3.4, 2, 4.4]) for (let k = 0; k < 6; k++) { const X = x + Math.cos(a + k) * d, Z = z + Math.sin(a + k) * d; if (!this.w.grassAt(X, Z) || this.w.blocked(X, Z)) continue; p.pos.set(X, this.w.stand(X, Z), Z); p.yaw = rnd(0, 6.28); c.role = r < .30 ? 'talk' : 'text'; p.idle = c.role; const m = this.L.find(o => o !== c && o.role === 'talk' && o.solo && Math.hypot(o.p.pos.x - P.x, o.p.pos.z - P.z) > (near ? 5 : 30));
        if (c.role === 'talk') { if (m) { const q = m.p, b = rnd(0, 6.28); p.pos.set(q.pos.x + Math.sin(b) * 1.15, 0, q.pos.z + Math.cos(b) * 1.15); if (this.w.blocked(p.pos.x, p.pos.z)) { c.role = 'text'; p.idle = 'text'; } else { p.pos.y = this.w.stand(p.pos.x, p.pos.z); p.yaw = b + Math.PI; q.yaw = b; m.solo = false; c.solo = false; c.mate = m; m.mate = c; p.idle = Math.random() < .5 ? 'idle' : 'talk'; } } else c.solo = true; } return true; } }
    c.a = i; c.b = this.adj[i][Math.random() * this.adj[i].length | 0]; c.s = 0; c.v = rnd(1.12, 1.55); c.off0 = rnd(.35, .95); c.o = undefined; p.pos.set(x, this.w.stand(x, z), z); return true;
  }
  free(c) { if (c.bench) { c.bench.used = null; c.bench = null; } if (c.mate) { c.mate.mate = null; c.mate.solo = true; c.mate = null; } c.solo = false; }
  async grow(P, near) {
    if (this.busy || this.L.length >= this.want) return; this.busy = 1; try { const c = { p: await Person.make(this.ids[(this.L.length * 5 + 2) % this.ids.length], this.scene) }; this.place(c, P, near); this.L.push(c); } finally { this.busy = 0; }
  }
  update(t, dt, P, tick, near, cam) {
    this.grow(P, near); const Pd = this.w.peds ||= []; Pd.length = 0; for (const c of this.L) if (!c.off) Pd.push({ x: c.p.pos.x, z: c.p.pos.z, vx: Math.sin(c.p.yaw) * c.p.speed, vz: Math.cos(c.p.yaw) * c.p.speed, cross: !!c.kerb });
    this.L.forEach((c, k) => {
      const p = c.p, d = Math.hypot(p.pos.x - P.x, p.pos.z - P.z); if (c.hold) { p.update(dt); return; } if (d > R || c.off) { if ((tick + k) % 9 === 0) this.place(c, P); return; }
      const skip = d > 60 ? 4 : d > 32 ? 2 : 1; c.lag = (c.lag || 0) + dt; if ((tick + k) % skip) return; const D = c.lag; c.lag = 0;
      if (c.role === 'walk' && !c.talk) {
        let [ax, az] = this.nodes[c.a], [bx, bz] = this.nodes[c.b], l = Math.hypot(bx - ax, bz - az) || .01, ux = (bx - ax) / l, uz = (bz - az) / l; if (c.kerb || !this.w.roadAt(p.pos.x, p.pos.z) || this.w.mover(p.pos.x + ux * 1.1, p.pos.z + uz * 1.1, .3)) { const at = [1.2, 2.4, 3.4].find(q => this.w.roadAt(p.pos.x + ux * q, p.pos.z + uz * q)); c.kerb = (at && this.w.traffic?.coming(p.pos.x, p.pos.z, ux, uz)) || this.w.mover(p.pos.x + ux * 1.1, p.pos.z + uz * 1.1, .3) ? (c.kerb || 0) + D : 0; } else c.kerb = 0;
        const close = d < 1.5 && ((P.x - p.pos.x) * ux + (P.z - p.pos.z) * uz) > 0; c.wait = close ? Math.min(2.5, c.wait + D) : 0;
        p.speed += (((close && c.wait < 2.4) || c.kerb ? 0 : c.v) - p.speed) * Math.min(1, D * 5); c.s += p.speed * D;
        while (c.s > l) { c.s -= l; const o = this.adj[c.b].filter(n => n !== c.a), n = o.length ? o[Math.random() * o.length | 0] : c.a; c.a = c.b; c.b = n; [ax, az] = this.nodes[c.a]; [bx, bz] = this.nodes[c.b]; l = Math.hypot(bx - ax, bz - az) || .01; ux = (bx - ax) / l; uz = (bz - az) / l; }
        if (d < 60) { const o = this.w.dodge(ax + ux * c.s, az + uz * c.s, ux, uz, c.off0, 1.2, .24); c.o = (c.o ?? c.off0) + Math.max(-1.4 * D, Math.min(1.4 * D, o - (c.o ?? c.off0))); } else c.o = c.off0; const tx = ax + ux * c.s - uz * c.o, tz = az + uz * c.s + ux * c.o, kf = Math.min(1, D * 3.2), nx = p.pos.x + (tx - p.pos.x) * kf, nz = p.pos.z + (tz - p.pos.z) * kf; if (Math.hypot(tx - p.pos.x, tz - p.pos.z) > 6) p.pos.set(tx, 0, tz); else { p.pos.x = nx; p.pos.z = nz; }
        p.pos.y = this.w.stand(p.pos.x, p.pos.z); const y = Math.atan2(ux, uz), dy = Math.atan2(Math.sin(y - p.yaw), Math.cos(y - p.yaw)); p.yaw += dy * Math.min(1, D * 4);
      } else if (!c.talk) p.speed = 0;
      p.lookAt = d < 3.2 || c.talk ? P : c.mate ? c.mate.p.pos : null;
      if (c.talk) { p.speed *= .8; const y = Math.atan2(P.x - p.pos.x, P.z - p.pos.z) - p.yaw; if (c.role !== 'sit') p.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * Math.min(1, D * 4) * (c.aim === undefined ? 1 : 0); if (c.aim !== undefined) p.yaw += Math.atan2(Math.sin(c.aim - p.yaw), Math.cos(c.aim - p.yaw)) * Math.min(1, D * 5); }
      if (cam && d > 14) { const a = (p.pos.x - cam.position.x) * cam.dx + (p.pos.z - cam.position.z) * cam.dz; p.mesh.castShadow = d < 45; if (a < -6) { p.root.visible = false; return; } } p.root.visible = true; p.update(D);
    });
  }
  nearest(P, r) { let b = null; for (const c of this.L) { if (c.off || c.hold) continue; const d = Math.hypot(c.p.pos.x - P.x, c.p.pos.z - P.z); if (d < r) { r = d; b = c; } } return b; }
}
