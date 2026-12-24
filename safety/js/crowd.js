// People in the safety scene: the player's own person (look from avatar.html) and a crowd walking the campus paths.
// Uses people.js; the crowd walks the 2D map's walking network (graph.json) and keeps to a ring around the player.
import * as THREE from 'three';
import { People } from './people.js';

export const LOOK_KEY = 'lamarSafety.avatar';
export function savedLook() { try { return JSON.parse(localStorage.getItem(LOOK_KEY) || '{}') || {}; } catch { return {}; } }

const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const wrap = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

// The player: one person whose clip follows how fast the controller actually moved it.
export class Player {
  constructor(lib, root) {
    this.root = root; this.p = root.userData.person; this.yaw = 0; this.v = 0; this.move = 'idle'; this.p.play('idle', 0);
    this.walk = this.p.speed('walk') || 1.1; this.run = this.p.speed('run') || 2.8; this.hurry = this.p.speed('hurry') || 1.5;
  }
  static async make(lib, look) {
    const ids = lib.index.people.map(p => p.id), id = ids.includes(look.id) ? look.id : (lib.index.people.find(p => p.role === 'Student') || lib.index.people[0]).id;
    return new Player(lib, await lib.make(id, look));
  }
  // x, z: where the controller put the player this frame; run: the run key is held
  update(dt, x, y, z, run) {
    const r = this.root, dx = x - r.position.x, dz = z - r.position.z, d = Math.hypot(dx, dz), v = dt > 0 ? d / dt : 0;
    if (d > 6) { r.position.set(x, y, z); this.v = 0; }                       // a jump (Go there, Start here): no walking blend
    else r.position.set(x, y, z);
    this.v += (v - this.v) * Math.min(1, dt * 10);
    if (d > .002 && d < 6) this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 9);
    r.rotation.y = this.yaw;
    const next = this.v < .25 ? 'idle' : run && this.v > this.walk * 1.4 ? 'run' : 'walk';
    if (next !== this.move) { this.p.play(next, .25); this.move = next; }
    const a = this.p.action; if (a) a.timeScale = next === 'idle' ? 1 : Math.min(1.25, Math.max(.55, this.v / (next === 'run' ? this.run : this.walk)));
    this.p.update(dt);
  }
}

// The crowd: each person walks along network edges from node to node, sometimes stops for a while, and is moved to the
// far side of the ring when the player leaves them behind.
export class Crowd {
  constructor(scene, W, graph, sky) {
    this.scene = scene; this.W = W; this.g = graph; this.sky = sky; this.list = [];
    const n = graph.n; this.xz = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const [x, z] = W.toXZ(graph.coord[i]); this.xz[2 * i] = x; this.xz[2 * i + 1] = z; }
    // edges a person may take: not through a building, not along a road carriageway
    this.ok = graph.edges.map(e => isFinite(e.cost) && e.kind !== 2);
    this.deg = Array.from({ length: n }, (_, i) => graph.adj[i].filter(id => this.ok[id]).length);
    this.near = 12; this.far = 140;
  }
  async fill(lib, count, kinds, exclude) {
    const pool = lib.index.people.filter(p => p.id !== exclude && /Student|Faculty/.test(p.role));
    const ids = []; while (ids.length < Math.min(kinds, pool.length)) { const p = pick(pool); if (!ids.includes(p.id)) ids.push(p.id); }
    for (let k = 0; k < count; k++) {
      const look = { hue: Math.random() < .4 ? 0 : Math.round(rnd(-90, 90) / 5) * 5, sat: +rnd(.75, 1.15).toFixed(2) };
      const root = await lib.make(ids[k % ids.length], look), p = root.userData.person;
      const c = { root, p, gait: rnd(.92, 1.08), side: rnd(.5, 1.1) * (Math.random() < .5 ? -1 : 1), edge: -1, from: 0, to: 0, s: 0, len: 1, wait: 0, move: '', yaw: 0 };
      this.scene.add(root); this.list.push(c); this.place(c, this.near, 100, false);
    }
  }
  // put a person on a usable edge at distance lo..hi from the player; behind the view when asked
  place(c, lo, hi, behind) {
    const { xz, g } = this, px = this.px ?? 0, pz = this.pz ?? 0;
    for (let t = 0; t < 400; t++) {
      const i = Math.random() * g.n | 0; if (!this.deg[i]) continue;
      const x = xz[2 * i] - px, z = xz[2 * i + 1] - pz, d = Math.hypot(x, z); if (d < lo || d > hi) continue;
      if (behind && this.fx !== undefined && (x * this.fx + z * this.fz) / d > -.2 && t < 300) continue;
      this.enter(c, i, -1); c.s = rnd(0, c.len * .9); c.wait = Math.random() < .2 ? rnd(2, 10) : 0; this.pose(c, 0); return true;
    }
    return false;
  }
  enter(c, node, cameFrom) {
    const { g } = this, opts = g.adj[node].filter(id => this.ok[id] && id !== cameFrom);
    const id = opts.length ? pick(opts) : cameFrom >= 0 ? cameFrom : -1;
    if (id < 0) { c.edge = -1; c.wait = 1e9; return; }
    const e = g.edges[id], to = e.a === node ? e.b : e.a;
    c.edge = id; c.from = node; c.to = to; c.s = 0; c.len = Math.max(.5, Math.hypot(this.xz[2 * to] - this.xz[2 * node], this.xz[2 * to + 1] - this.xz[2 * node + 1]));
  }
  pose(c, dt) {
    const { xz, W } = this, ax = xz[2 * c.from], az = xz[2 * c.from + 1], bx = xz[2 * c.to], bz = xz[2 * c.to + 1];
    const ux = (bx - ax) / c.len, uz = (bz - az) / c.len, f = Math.min(1, c.s / c.len);
    let x = ax + (bx - ax) * f, z = az + (bz - az) * f;
    // keep to one side of the path so people walking the other way pass, unless that side is inside a building
    const ox = x - uz * c.side, oz = z + ux * c.side; if (!W.blocked(ox, oz)) { x = ox; z = oz; }
    c.root.position.set(x, W.height(x, z), z);
    const want = Math.atan2(ux, uz); c.yaw = dt ? c.yaw + wrap(want - c.yaw) * Math.min(1, dt * 6) : want; c.root.rotation.y = c.yaw;
  }
  update(dt, px, pz, fx, fz, cam) {
    this.px = px; this.pz = pz; this.fx = fx; this.fz = fz;
    const S = this.sky.cur, gait = S.wind > 16 ? 'run' : S.rain > .3 || S.hail > .1 ? 'hurry' : 'walk';
    for (const c of this.list) {
      let x = c.root.position.x - px, z = c.root.position.z - pz, d = Math.hypot(x, z);
      if (d > this.far) { this.place(c, 60, 125, true); x = c.root.position.x - px; z = c.root.position.z - pz; d = Math.hypot(x, z); }
      let move;
      if (c.wait > 0) {
        c.wait -= dt; move = c.stand || 'idle';
        if (c.wait <= 0) c.stand = null;
      } else {
        // the player stands in the way, a step or two ahead: wait for them
        const ux = Math.sin(c.yaw), uz = Math.cos(c.yaw), ahead = -x * ux - z * uz, aside = Math.abs(-x * uz + z * ux);
        if (d < 1.6 && ahead > 0 && aside < .7) move = 'look';
        else {
          move = gait; const v = (c.p.speed(gait) || 1.1) * c.gait; c.s += v * dt;
          if (c.s >= c.len) {
            const at = c.to, from = c.edge; this.enter(c, at, from);
            // stop now and then at a junction, more often when it is dry
            if (Math.random() < (gait === 'walk' ? .06 : .015)) { c.wait = rnd(3, 9); c.stand = pick(gait === 'walk' ? ['idle', 'look', 'phone', 'phone', 'cough'] : ['look', 'nervous']); }
          }
          this.pose(c, dt);
        }
      }
      if (move !== c.move) { c.p.play(move, c.move ? .3 : 0); c.move = move; }
      if (c.p.action) c.p.action.timeScale = move === gait && move !== 'idle' ? c.gait : 1;
      // far or off screen: still moves, but the skeleton is not animated
      c.root.visible = d < this.far - 10;
      if (c.root.visible && (d < 45 || cam && inView(cam, c.root.position))) c.p.update(dt);
    }
  }
}

const _v = new THREE.Vector3();
function inView(cam, p) { _v.copy(p).project(cam); return _v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2; }

export async function loadPeople(base = 'people/') { return People.load(base); }
