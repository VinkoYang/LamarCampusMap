// People in the safety scene: the player's own person (look from avatar.html) and a crowd.
// The crowd walks the 2D map's walking network (graph.json), stands about in small groups outside building doors, keeps
// clear of each other, the player and tree trunks, carries umbrellas in the rain, and can be sent indoors (shelter) or
// to a meeting point (evacuate) by a scenario script.
import * as THREE from 'three';
import { People } from './people.js';

export const LOOK_KEY = 'lamarSafety.avatar';
export function savedLook() { try { return JSON.parse(localStorage.getItem(LOOK_KEY) || '{}') || {}; } catch { return {}; } }
export async function loadPeople(base = 'people/') { return People.load(base); }

const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const wrap = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ROAD = 2;
// umbrella weather: rain, and not so much wind that an umbrella is no use
const umbrellaWeather = S => S.rain > .25 && S.wind < 15 && S.hail < .1;

// ── umbrella: the left arm takes the pose of the umbrella clip, and a simple umbrella sits in the left hand ──
const ARM = /^Bip01_L_(Clavicle|UpperArm|Forearm|Hand|Finger\d+)$/, poses = new Map();
function armPose(lib, sex) {
  if (poses.has(sex)) return poses.get(sex);
  const c = lib.clips.get(`${sex}_umbrella_idle_01`) || lib.clips.get('f_umbrella_idle_01'), m = new Map();
  for (const t of c?.tracks || []) {
    const [bone, prop] = t.name.split('.'); if (prop !== 'quaternion' || !ARM.test(bone)) continue;
    const k = (t.times.length >> 1) * 4; m.set(bone, new THREE.Quaternion().fromArray(t.values, k));
  }
  poses.set(sex, m); return m;
}
const COLOURS = ['#1b1b1f', '#1f2f55', '#C8102E', '#2f4d3a', '#5a2a52', '#d9b13b', '#3d3d42'];
class Umbrella {
  constructor(scene, lib, root, sex, colour) {
    this.w = 0; this.bones = []; const pose = armPose(lib, sex);
    root.traverse(o => { if (pose.has(o.name)) this.bones.push([o, pose.get(o.name)]); if (o.name === 'Bip01_L_Hand') this.hand = o; });
    const g = this.g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: colour, roughness: .55, side: THREE.DoubleSide });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(.55, .24, 8, 1, true), cloth); canopy.position.y = .86; canopy.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.02, 5), new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: .4, metalness: .6 })); shaft.position.y = .43;
    g.add(canopy, shaft); g.visible = false; scene.add(g); this.v = new THREE.Vector3();
  }
  // after the mixer: blend the arm towards the umbrella pose, then put the umbrella in the hand, leaning into the wind
  apply(dt, on, root, wind) {
    this.w = clamp(this.w + (on ? dt : -dt) / .45, 0, 1);
    if (this.w > 0) for (const [b, q] of this.bones) b.quaternion.slerp(q, this.w);
    this.g.visible = this.w > .55 && root.visible && !!this.hand;
    if (!this.g.visible) return;
    root.updateMatrixWorld(true); this.hand.getWorldPosition(this.v); this.g.position.copy(this.v); this.g.position.y -= .06;
    this.g.rotation.set(clamp(-wind.z * .012, -.25, .25), 0, clamp(wind.x * .012, -.25, .25));
  }
  hide() { this.g.visible = false; this.w = 0; }
}

// ── the player: the clip follows how fast the controller actually moved the person ──
export class Player {
  constructor(lib, root, scene) {
    this.root = root; this.p = root.userData.person; this.yaw = 0; this.v = 0; this.move = 'idle'; this.p.play('idle', 0);
    this.walk = this.p.speed('walk') || 1.1; this.run = this.p.speed('run') || 2.8;
    this.umb = new Umbrella(scene, lib, root, this.p.info.sex, '#C8102E');
    // crouch (low under smoke) and raise a hand: from session 6749d7. main.js sets this.low and reads this.crouch (m/s)
    this.crouch = this.walk * .5; this.low = false; this.lowW = 0; this.hand = 0;
    const c = this.p.clip?.('crouch'), ref = this.p.clip?.('idle');
    if (c && ref) {                    // crouch pose relative to the first idle frame, played additively over the walk (Rocketbox has no crouch walk)
      const names = new Set(ref.tracks.map(t => t.name)), add = c.clone(); add.tracks = add.tracks.filter(t => names.has(t.name)); add.name = 'crouch_add';
      THREE.AnimationUtils.makeClipAdditive(add, 0, ref, 15);
      this.lowA = this.p.mixer.clipAction(add); this.lowA.setEffectiveWeight(0); this.lowA.play();
    }
  }
  // raise a hand (wave); false when it cannot be done now
  raise() { if (this.low || this.v > .25) return false; this.hand = this.p.clip?.('wave')?.duration || 3; return true; }
  static async make(lib, look, scene) {
    const ids = lib.index.people.map(p => p.id), id = ids.includes(look.id) ? look.id : (lib.index.people.find(p => p.role === 'Student') || lib.index.people[0]).id;
    return new Player(lib, await lib.make(id, look), scene);
  }
  // x, z: where the controller put the player this frame; run: the run key is held; S: the weather's live state
  update(dt, x, y, z, run, S, wind) {
    const r = this.root, dx = x - r.position.x, dz = z - r.position.z, d = Math.hypot(dx, dz), v = dt > 0 ? d / dt : 0;
    r.position.set(x, y, z); if (d > 6) this.v = 0;                                   // a jump (Go there, Start here)
    else this.v += (v - this.v) * Math.min(1, dt * 10);
    if (d > .002 && d < 6) this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 9);
    r.rotation.y = this.yaw;
    const still = this.v < (this.low ? .12 : .25);
    if (!still || this.low) this.hand = 0; else this.hand = Math.max(0, this.hand - dt);
    const running = !still && !this.low && run && this.v > this.walk * 1.4;
    const umb = umbrellaWeather(S) && !running && !this.low && !(this.hand > 0);       // the umbrella is put away to crouch or wave
    const next = this.low ? (still ? 'crouch' : 'walk') : still ? (this.hand > 0 ? 'wave' : umb ? 'umbrella' : 'idle') : running ? 'run' : 'walk';
    if (next !== this.move) { this.p.play(next, next === 'crouch' || this.move === 'crouch' ? .45 : .25); this.move = next; }
    const a = this.p.action; if (a) a.timeScale = still ? 1 : this.low ? clamp(this.v / this.walk, .4, 1) : clamp(this.v / (running ? this.run : this.walk), .55, 1.25);
    if (this.lowA) { this.lowW += ((this.low && !still ? 1 : 0) - this.lowW) * Math.min(1, dt * 6); this.lowA.setEffectiveWeight(this.lowW); }
    this.p.update(dt); this.umb.apply(dt, umb, r, wind);
  }
}

// ── the crowd ──
// Each person has a position and follows a path (a polyline in scene x, z): a network edge while wandering, a whole
// route when sent somewhere. They steer towards a point a little ahead on the path, kept to the right of it, and are
// pushed apart from each other, the player and trunks; someone in the way ahead slows them and makes them step right.
export class Crowd {
  constructor(scene, W, graph, sky) {
    this.scene = scene; this.W = W; this.g = graph; this.sky = sky; this.list = []; this.groups = []; this.mode = 'wander'; this.cap = Infinity;
    const n = graph.n; this.xz = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const [x, z] = W.toXZ(graph.coord[i]); this.xz[2 * i] = x; this.xz[2 * i + 1] = z; }
    this.ok = graph.edges.map(e => isFinite(e.cost) && e.kind !== ROAD);                // not through a building, not along a carriageway
    this.deg = Array.from({ length: n }, (_, i) => graph.adj[i].filter(id => this.ok[id]).length);
    this.near = 12; this.far = 140; this.px = 0; this.pz = 0;
    // tree trunks in 4 m cells: radius as drawn in world.js (0.10 + 1.6 % of the height)
    this.trunks = new Map();
    for (let i = 0; i < W.nt; i++) { const t = W.trees, x = t[5 * i], z = t[5 * i + 2], k = cell(x, z); if (!this.trunks.has(k)) this.trunks.set(k, []); this.trunks.get(k).push([x, z, .1 + t[5 * i + 3] * .016]); }
    // doors: where groups stand about
    this.doors = Object.values(graph.access || {}).flat().filter(a => Array.isArray(a) && a.length >= 3).map(([node, lng, lat]) => { const [x, z] = W.toXZ([lng, lat]); return { node, x, z }; });
  }

  async fill(lib, { walkers, groups, kinds, exclude }) {
    this.lib = lib;
    const pool = lib.index.people.filter(p => p.id !== exclude && /Student|Faculty/.test(p.role)), ids = [];
    while (ids.length < Math.min(kinds, pool.length)) { const p = pick(pool); if (!ids.includes(p.id)) ids.push(p.id); }
    let k = 0; const one = async () => {
      const look = { hue: Math.random() < .4 ? 0 : Math.round(rnd(-90, 90) / 5) * 5, sat: +rnd(.75, 1.15).toFixed(2) };
      const root = await lib.make(ids[k++ % ids.length], look), p = root.userData.person; this.scene.add(root);
      const c = { root, p, x: 0, z: 0, v: 0, yaw: 0, gait: rnd(.92, 1.08), side: rnd(.5, 1), path: null, s: 0, seg: 0, len: 1, node: -1, edge: -1,
        wait: 0, stand: null, move: '', kind: 'walk', state: 'wander', stuck: 0, umb: null, hasUmb: Math.random() < .65 };
      c.i = this.list.length; c.umb = new Umbrella(this.scene, lib, root, p.info.sex, pick(COLOURS)); this.list.push(c); return c;
    };
    for (let i = 0; i < walkers; i++) { const c = await one(); this.spawn(c, this.near, 100, false); }
    for (let i = 0; i < groups; i++) {
      const G = { members: [], x: 0, z: 0 }; for (let j = 0, m = Math.random() < .5 ? 2 : 3; j < m; j++) { const c = await one(); c.kind = 'stand'; c.group = G; G.members.push(c); }
      this.groups.push(G); if (!this.placeGroup(G, 15, 110, false)) G.members.forEach(c => this.toNetwork(c));
    }
  }

  // ── placing ──
  behind(x, z, d) { return this.fx === undefined || (x * this.fx + z * this.fz) / d < -.2; }
  spawn(c, lo, hi, behind) {
    const { xz, g } = this;
    for (let t = 0; t < 400; t++) {
      const i = Math.random() * g.n | 0; if (!this.deg[i]) continue;
      const x = xz[2 * i] - this.px, z = xz[2 * i + 1] - this.pz, d = Math.hypot(x, z); if (d < lo || d > hi) continue;
      if (behind && t < 300 && !this.behind(x, z, d)) continue;
      c.node = i; c.edge = -1; this.nextEdge(c); if (!c.path) continue; const f = rnd(0, .9);
      c.x = c.path[0] + (c.path[2] - c.path[0]) * f; c.z = c.path[1] + (c.path[3] - c.path[1]) * f; this.progress(c);
      c.kind = 'walk'; c.state = 'wander'; c.wait = Math.random() < .15 ? rnd(2, 8) : 0; c.yaw = Math.atan2(c.path[2] - c.path[0], c.path[3] - c.path[1]); c.root.visible = true; this.pose(c); return true;
    }
    return false;
  }
  placeGroup(G, lo, hi, behind) {
    const { W } = this; if (!this.doors.length) return false;
    for (let t = 0; t < 300; t++) {
      const D = pick(this.doors), x = D.x - this.px, z = D.z - this.pz, d = Math.hypot(x, z); if (d < lo || d > hi) continue;
      if (behind && t < 200 && !this.behind(x, z, d)) continue;
      // out from the door onto open ground: not inside or against a building, not on a road, not at a trunk
      const a = rnd(0, Math.PI * 2), r = rnd(5, 11), cx = D.x + Math.cos(a) * r, cz = D.z + Math.sin(a) * r;
      if (W.blocked(cx, cz) || W.at(cx, cz, 2.5) || this.trunkNear(cx, cz, 1.4) || this.nearRoad(cx, cz)) continue;
      const n = G.members.length, a0 = rnd(0, 6.28), spots = G.members.map((_, j) => { const b = a0 + j * 6.28 / n + rnd(-.3, .3), q = rnd(.6, .8); return [cx + Math.cos(b) * q, cz + Math.sin(b) * q]; });
      if (spots.some(([x, z]) => W.blocked(x, z) || this.trunkNear(x, z, .5))) continue;
      G.x = cx; G.z = cz;
      G.members.forEach((c, j) => { c.kind = 'stand'; c.state = 'wander'; [c.x, c.z] = spots[j]; c.path = null; c.yaw = Math.atan2(cx - c.x, cz - c.z); c.stand = pick(['idle', 'idle', 'look', 'phone', 'cough']); c.wait = rnd(5, 15); c.root.visible = true; this.pose(c); });
      return true;
    }
    return false;
  }
  nearRoad(x, z) { const s = this.g.snap(this.W.toLngLat(x, z)); return !!s && s.d < 5 && this.g.edges[s.edge].kind === ROAD; }
  trunkNear(x, z, pad) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [tx, tz, r] of this.trunks.get(cell(x + i * 4, z + j * 4)) || []) if (Math.hypot(x - tx, z - tz) < r + pad) return true;
    return false;
  }

  // ── paths ──
  setPath(c, pts) {
    const q = [pts[0], pts[1]];                       // drop repeated points: a zero-length segment stalls progress()
    for (let i = 2; i < pts.length; i += 2) if (Math.hypot(pts[i] - q[q.length - 2], pts[i + 1] - q[q.length - 1]) > .05) q.push(pts[i], pts[i + 1]);
    if (q.length < 4) q.push(pts[pts.length - 2] + .01, pts[pts.length - 1]);
    pts = q; const cum = [0]; for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    c.path = pts; c.cum = cum; c.len = Math.max(.01, cum[cum.length - 1]); c.s = 0; c.seg = 0; c.stuck = 0; c.best = -1; c.veer = 0; c.skips = 0;
  }
  nextEdge(c) {                       // wander: from c.node along any usable edge but the one just walked
    const opts = this.g.adj[c.node].filter(id => this.ok[id] && id !== c.edge), id = opts.length ? pick(opts) : c.edge;
    if (id < 0) { c.path = null; return; }
    const e = this.g.edges[id], to = e.a === c.node ? e.b : e.a, { xz } = this;
    this.setPath(c, [xz[2 * c.node], xz[2 * c.node + 1], xz[2 * to], xz[2 * to + 1]]); c.edge = id; c.node = to;
  }
  nearestNode(x, z) {
    let b = -1, bd = Infinity; const { xz } = this;
    for (let i = 0; i < this.g.n; i++) { if (!this.deg[i]) continue; const d = (xz[2 * i] - x) ** 2 + (xz[2 * i + 1] - z) ** 2; if (d < bd) { bd = d; b = i; } }
    return b;
  }
  // from where c stands to the nearest usable node, then wander on
  toNetwork(c) {
    const n = this.nearestNode(c.x, c.z); if (n < 0) return; c.kind = 'walk'; c.state = 'wander'; c.edge = -1; c.wait = 0;
    this.setPath(c, [c.x, c.z, this.xz[2 * n], this.xz[2 * n + 1]]); c.node = n;
  }
  at(c, s) {                          // point and direction on c's path at distance s
    const P = c.path, C = c.cum; let k = 0; while (k < C.length - 2 && C[k + 1] < s) k++;
    const L = C[k + 1] - C[k] || 1, f = clamp((s - C[k]) / L, 0, 1), ux = (P[2 * k + 2] - P[2 * k]) / L, uz = (P[2 * k + 3] - P[2 * k + 1]) / L;
    return [P[2 * k] + (P[2 * k + 2] - P[2 * k]) * f, P[2 * k + 1] + (P[2 * k + 3] - P[2 * k + 1]) * f, ux, uz];
  }
  progress(c) {                       // how far along the path c is: projection on the current segment, moving on when past it
    const P = c.path, C = c.cum;
    for (;;) {
      const k = c.seg, L = C[k + 1] - C[k] || 1, ux = (P[2 * k + 2] - P[2 * k]) / L, uz = (P[2 * k + 3] - P[2 * k + 1]) / L, q = (c.x - P[2 * k]) * ux + (c.z - P[2 * k + 1]) * uz;
      if (q >= L - Math.min(1, L * .5) && k < C.length - 2) { c.seg++; continue; }   // near the end of a segment (or past a short one): on to the next
      c.s = C[k] + clamp(q, 0, L); return;
    }
  }

  // ── scenario hooks ──
  // everyone goes into the nearest building (a door within 300 m) and is gone from the scene
  shelter(gait = 'run') {
    this.mode = 'shelter';
    for (const c of this.list) {
      if (c.state === 'inside' || c.off) continue;
      const doors = this.doors.filter(D => Math.hypot(D.x - c.x, D.z - c.z) < 300).map(D => [D.node, ...this.W.toLngLat(D.x, D.z)]);
      this.send(c, doors, gait, 'inside');
    }
  }
  // everyone walks to a meeting point ({x, z} in the scene) and waits there, spread over a few metres
  evacuate(to, gait = 'hurry') {
    this.mode = 'evacuate'; this.meet = to; const n = this.nearestNode(to.x, to.z); if (n < 0) return;
    const target = [[n, ...this.W.toLngLat(this.xz[2 * n], this.xz[2 * n + 1])]];
    for (const c of this.list) if (c.state !== 'inside' && !c.off) this.send(c, target, gait, 'there');
  }
  // back to ordinary life: people indoors come out again out of sight
  resume() {
    this.mode = 'wander';
    for (const c of this.list) { if (c.off) continue; const was = c.state; c.state = 'wander'; if (was === 'inside') this.spawn(c, 40, 120, true); else if (was !== 'wander') this.toNetwork(c); }
    for (const G of this.groups) if (this.placeGroup(G, 40, 120, true)) G.members.forEach(c => { c.root.visible = true; });
  }
  send(c, targets, gait, end) {
    const r = targets.length ? this.g.route(this.W.toLngLat(c.x, c.z), targets) : null;
    if (!r) { if (end === 'inside') { c.state = 'inside'; c.root.visible = false; c.umb.hide(); } return; }
    const pts = [c.x, c.z]; for (const q of r.coords) pts.push(...this.W.toXZ(q));
    if (end === 'there') {             // a spot of its own near the meeting point
      const ex = pts[pts.length - 2], ez = pts[pts.length - 1];   // the point itself, or the end of the route when the point is not walkable
      for (const [mx, mz] of [[this.meet.x, this.meet.z], [ex, ez]]) { let ok = false;
        for (let t = 0; t < 20 && !ok; t++) { const a = rnd(0, 6.28), q = rnd(1.5, 7), x = mx + Math.cos(a) * q, z = mz + Math.sin(a) * q; if (!this.W.blocked(x, z) && !this.trunkNear(x, z, .5)) { pts.push(x, z); ok = true; } }
        if (ok) break; }
    }
    c.kind = 'walk'; c.state = 'go'; c.end = end; c.goGait = gait; c.wait = 0; c.stand = null; this.setPath(c, pts);
  }

  // the player cannot walk through people or trunks; moving away from one is always allowed
  solid(x, z, ox, oz) {
    for (const c of this.list) {
      if (!c.root.visible || c.off || c.state === 'inside') continue; const d = Math.hypot(x - c.x, z - c.z); if (d < .6 && d < Math.hypot(ox - c.x, oz - c.z)) return true;
    }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [tx, tz, r] of this.trunks.get(cell(x + i * 4, z + j * 4)) || []) { const d = Math.hypot(x - tx, z - tz); if (d < r + .3 && d < Math.hypot(ox - tx, oz - tz)) return true; }
    return false;
  }
  // fewer people when the device cannot keep up
  thin() {
    const on = this.list.filter(c => !c.off); if (on.length <= 4) return false; const keep = Math.max(4, Math.floor(on.length * .7));
    on.slice(keep).forEach(c => { c.off = true; c.root.visible = false; c.umb.hide(); }); return true;
  }

  pose(c) { c.root.position.set(c.x, this.W.height(c.x, c.z), c.z); c.root.rotation.y = c.yaw; }

  // ── every frame ──
  update(dt, px, pz, fx, fz, cam) {
    this.px = px; this.pz = pz; this.fx = fx; this.fz = fz;
    const S = this.sky.cur, rainy = umbrellaWeather(S), wind = this.sky.windV || ZERO;
    const weatherGait = S.wind > 16 ? 'run' : S.rain > .25 || S.hail > .1 ? 'hurry' : 'walk';
    if (this.mode === 'wander') for (const G of this.groups) {
      // a group the player left far behind is set up again on the far side; rain without umbrellas sends people off
      const standing = G.members.filter(c => c.kind === 'stand' && !c.off);
      if (standing.length && Math.hypot(G.x - px, G.z - pz) > this.far && G.members.every(c => c.kind === 'stand' || Math.hypot(c.x - px, c.z - pz) > this.far)) this.placeGroup(G, 60, 125, true);
      if (S.rain > .25 || S.wind > 16) for (const c of standing) if (!c.hasUmb || !rainy) this.toNetwork(c);
    }
    for (const c of this.list) {
      if (c.off || c.state === 'inside') continue;
      let d = Math.hypot(c.x - px, c.z - pz);
      if (this.mode === 'wander' && c.kind === 'walk' && d > this.far && !this.spawn(c, 60, 125, true)) continue;
      d = Math.hypot(c.x - px, c.z - pz);
      const umb = c.hasUmb && rainy && c.state === 'wander';
      let move;
      if (c.kind === 'stand' || c.wait > 0 || c.state === 'there') { move = this.idle(c, dt, umb); c.v = 0; }
      else {
        const gait = c.state === 'go' ? c.goGait : umb ? 'walk' : weatherGait, sp = c.p.speed(gait) || 1.1;
        this.steer(c, dt, sp * c.gait, d);
        // a door lies on the wall, inside the padding a person keeps from walls: within 2.2 m of it counts as gone in
        if (c.s >= c.len - .4 || c.state === 'go' && c.end === 'inside' && this.toEnd(c) < 2.2) this.arrive(c);
        move = c.v < .15 ? (umb ? 'umbrella' : 'idle') : gait;
        if (move === gait) { if (move !== c.move) { c.p.play(move, c.move ? .3 : 0); c.move = move; } if (c.p.action) c.p.action.timeScale = clamp(c.v / sp, .6, 1.3); }
      }
      if (move !== c.move) { c.p.play(move, c.move ? .3 : 0); c.move = move; if (c.p.action) c.p.action.timeScale = 1; }
      if (c.state === 'inside') continue;
      c.root.visible = d < this.far - 10;
      this.pose(c);
      // far or off screen: still moves, but the skeleton is not animated
      if (c.root.visible && (d < 45 || cam && inView(cam, c.root.position))) { c.p.update(dt); c.umb.apply(dt, umb, c.root, wind); }
      else c.umb.g.visible = false;
    }
  }
  idle(c, dt, umb) {
    if (c.kind === 'stand' && c.group) {                 // face the group, change what one is doing now and then
      c.yaw += wrap(Math.atan2(c.group.x - c.x, c.group.z - c.z) - c.yaw) * Math.min(1, dt * 3);
      if ((c.wait -= dt) <= 0) { c.wait = rnd(6, 16); c.stand = pick(['idle', 'idle', 'look', 'phone', 'cough', 'wave']); }
      return umb ? 'umbrella' : c.stand;
    }
    if (c.state === 'there') return c.stand || (c.stand = pick(['look', 'nervous', 'phone', 'idle']));
    if ((c.wait -= dt) <= 0) { c.wait = 0; c.stand = null; }
    return umb ? 'umbrella' : c.stand || 'idle';
  }
  clear(x, z, ux, uz) {               // the nearest walkable point across the path from x, z
    for (const q of [.4, -.4, .8, -.8, 1.2, -1.2, 1.8, -1.8]) { const a = x - uz * q, b = z + ux * q; if (!this.W.blocked(a, b)) return [a, b]; }
    return [x, z];
  }
  toEnd(c) { const P = c.path; return Math.hypot(P[P.length - 2] - c.x, P[P.length - 1] - c.z); }
  arrive(c) {
    if (c.state === 'go') {
      if (c.end === 'inside') { c.state = 'inside'; c.root.visible = false; c.umb.hide(); }
      else { c.state = 'there'; c.stand = null; }
      return;
    }
    const from = c.edge; this.nextEdge(c);
    if (!c.path) { this.toNetwork(c); return; }
    if (from >= 0 && Math.random() < .06) { c.wait = rnd(3, 9); c.stand = pick(['idle', 'look', 'phone', 'phone', 'cough']); }
  }
  steer(c, dt, sp, dp) {
    const { W } = this;
    let [tx, tz, ux, uz] = this.at(c, Math.min(c.len, c.s + 1.6));
    if (c.len - c.s > 2) { const ox = tx - uz * c.side, oz = tz + ux * c.side; if (!W.blocked(ox, oz)) { tx = ox; tz = oz; } }   // keep right
    if (W.blocked(tx, tz)) [tx, tz] = this.clear(tx, tz, ux, uz);   // the network runs along a wall, inside the gap a person keeps from it
    let dx = tx - c.x, dz = tz - c.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let pushX = 0, pushZ = 0, slow = 1, veer = false;
    if (dp < 70) {
      const near = (ox, oz, rad, k, o) => {
        const rx = c.x - ox, rz = c.z - oz, d = Math.hypot(rx, rz); if (d > 2.2 || d < 1e-4) return;
        if (d < rad) { pushX += rx / d * (rad - d) * k; pushZ += rz / d * (rad - d) * k; }
        const ahead = -(rx * dx + rz * dz), aside = Math.abs(-rx * dz + rz * dx);
        if (!(ahead > 0 && ahead < 2 && aside < .75)) return;
        // each in the other's way (side by side, converging): only one gives way, or both stop and shuffle for ever
        if (o && o.v > .15 && rx * Math.sin(o.yaw) + rz * Math.cos(o.yaw) > 0 && c.i < o.i) return;
        slow = Math.min(slow, clamp((ahead - .55) / 1.2, 0, 1));
      };
      near(this.px, this.pz, 1.1, 3, null);
      for (const o of this.list) if (o !== c && !o.off && o.state !== 'inside' && o.root.visible) near(o.x, o.z, .9, 2.4, o);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [x, z, r] of this.trunks.get(cell(c.x + i * 4, c.z + j * 4)) || []) {
        const rx = c.x - x, rz = c.z - z, d = Math.hypot(rx, rz), R = r + .45; if (d > R + 1.2 || d < 1e-4) continue;
        if (d < R) { pushX += rx / d * (R - d) * 4; pushZ += rz / d * (R - d) * 4; }
        // a trunk ahead on the line: veer round it, on the side chosen when it first came up (re-deciding every frame flickers)
        const ahead = -(rx * dx + rz * dz), side = -rx * dz + rz * dx;
        if (ahead > 0 && ahead < 1.6 && Math.abs(side) < R) { if (!c.veer) c.veer = side >= 0 ? 1 : -1; veer = true; pushX -= dz * c.veer * .9; pushZ += dx * c.veer * .9; }
      }
    }
    // someone in the way: slow down and step to the right, so two people meeting head on pass each other
    if (!veer) c.veer = 0;
    let vx = dx * sp * slow + pushX + dz * (1 - slow) * .7, vz = dz * sp * slow + pushZ - dx * (1 - slow) * .7;
    const v = Math.hypot(vx, vz), m = sp * 1.15; if (v > m) { vx *= m / v; vz *= m / v; }
    const x0 = c.x, z0 = c.z;
    if (!W.blocked(c.x + vx * dt, c.z)) c.x += vx * dt; if (!W.blocked(c.x, c.z + vz * dt)) c.z += vz * dt;
    const moved = Math.hypot(c.x - x0, c.z - z0) / Math.max(dt, 1e-4);
    c.v += (moved - c.v) * Math.min(1, dt * 8);
    if (moved > .1) c.yaw += wrap(Math.atan2(c.x - x0, c.z - z0) - c.yaw) * Math.min(1, dt * 6);
    this.progress(c);
    // no headway along the path for a while (a corner the path cuts, a trunk at the door, a crowd): skip a little ahead.
    // Measured as progress along the path, not speed: pushed back and forth on the spot still counts as stuck.
    c.held = slow < .5 ? (c.held || 0) + dt : 0;          // held up by a person: wait, no skipping past them (for 8 s at most)
    if (c.s > (c.best ?? -1) + .5 || c.held > 0 && c.held < 8) { c.best = Math.max(c.best ?? -1, c.s); c.stuck = 0; } else c.stuck += dt;
    if (c.stuck > 4) {
      c.stuck = 0; c.veer = 0; c.skips = (c.skips || 0) + 1;
      if (c.state === 'go' && (this.toEnd(c) < 6 || c.end === 'inside' && c.skips > 3)) { c.s = c.len; return; }   // cannot get closer: call it there
      for (const ahead of [2.5, 4, 6, 10]) {
        const s = Math.min(c.len, c.s + ahead); let [x, z, ux, uz] = this.at(c, s); if (W.blocked(x, z)) [x, z] = this.clear(x, z, ux, uz);
        if (!W.blocked(x, z) && !this.trunkNear(x, z, .5) || s >= c.len) { if (!W.blocked(x, z)) { c.x = x; c.z = z; } this.progress(c); if (s >= c.len) c.s = c.len; c.best = c.s; break; }
      }
    }
  }
}

const ZERO = new THREE.Vector3();
const cell = (x, z) => (Math.floor(x / 4) + 4096) * 8192 + Math.floor(z / 4) + 4096;
const _v = new THREE.Vector3();
function inView(cam, p) { _v.copy(p).project(cam); return _v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2; }
