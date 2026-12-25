// People on campus: they walk the mapped paths alone or in small groups, stop to chat, text and sit. Simulated, not real people.
import { person as fresh } from './warm.js'; import * as THREE from 'three';
import { Person } from './people.js';
import { curve } from './traffic.js';
import { stairAt } from './covered.js'; import { captured, play, shake, shakeT, eating } from './moves.js'; import { joints } from './people.js';

const rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.random() * L.length | 0], ang = a => Math.atan2(Math.sin(a), Math.cos(a));
// share of the full crowd by hour: made up, there is no count of people behind it
export const DAY = [[0, .03], [5, .02], [6.5, .10], [7.6, .42], [8.6, .74], [10, .95], [12.2, 1], [13.6, .92], [15, .82], [16.6, .66], [18, .48], [20, .30], [22, .14], [24, .03]];
export function level(h, weekend, weather) { let k = curve(DAY, h) * (weekend ? .32 : 1); const m = (h % 1) * 60; if (!weekend && h > 7.7 && h < 17.2 && (m > 50 || m < 6)) k = Math.min(1.1, k * 1.3); return k * ({ drizzle: .75, rain: .5, snow: .6, fog: .85 }[weather] || 1); }      // a wave between classes, just before and after the hour
const SLOT = { 1: [[0, 0]], 2: [[-.42, 0], [.42, .12]], 3: [[-.8, .10], [0, 0], [.8, .16]], 4: [[-.44, 0], [.42, .10], [-.40, 1.30], [.44, 1.36]], 5: [[-.8, .10], [0, 0], [.8, .12], [-.44, 1.42], [.42, 1.36]] };

// who may be out for a run, and what they wear for it
const SPORT = ['Female_Adult_12', 'Male_Adult_01', 'Male_Adult_10', 'Male_Adult_17', 'Female_Adult_17', 'Male_Adult_16', 'Male_Adult_09'], RUN = { pack: 0, nospecs: 1, legs: '#1b1e24' };
export class Crowd {
  constructor(world, scene, ids, nodes, edges, benches, n) {
    Object.assign(this, { w: world, scene, ids, nodes, benches, L: [], U: [], want: n, busy: 0, tm: 0, R: world.q.low ? 80 : 98, made: 0 });
    this.adj = nodes.map(() => []); for (const e of edges) if (e.kind === 0 || e.kind === 1 || e.kind === 4 || (e.kind === 5 && this.paved(e))) { this.adj[e.a].push(e.b); this.adj[e.b].push(e.a); }
    this.ok = nodes.map((q, i) => i).filter(i => this.adj[i].length && !world.at(...nodes[i], .5));
  }
  paved(e) { const [ax, az] = this.nodes[e.a], [bx, bz] = this.nodes[e.b], n = Math.ceil(e.d / 1.4); if (e.d > 32 || e.d < 4) return false; for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (this.w.grassAt(x, z) || this.w.roadAt(x, z) || this.w.at(x, z, .6) || this.w.solid.hit(x, z, .5)) return false; } return true; }      // open ground such as a plaza
  next(a, b) { const o = this.adj[b].filter(n => n !== a); if (!o.length) return -1; const [bx, bz] = this.nodes[b], ux = bx - this.nodes[a][0], uz = bz - this.nodes[a][1], f = o.filter(n => { const x = this.nodes[n][0] - bx, z = this.nodes[n][1] - bz; return x * ux + z * uz > .3 * Math.hypot(x, z) * Math.hypot(ux, uz); }); return any(f.length && Math.random() < .8 ? f : o); }
  set count(n) { this.want = n; }
  target() { return Math.round(this.want * level(this.w.hour ?? 14, this.w.weekend, this.w.weather)); }
  async grow() { if (this.busy) return; this.busy = 1; try { let k = this.made++; const of = k => this.ids[(k * 5 + 2 + (k / this.ids.length | 0)) % this.ids.length]; while (of(k) === this.me && this.ids.length > 1) k = this.made++; const jog = this.L.filter(c => c.jog).length < this.joggers() && this.L.length > 5, c = { p: await Person.make(jog ? any(SPORT.filter(i => i !== this.me && this.ids.includes(i))) : of(k), this.scene), off: true, role: 'walk', lag: 0, jog }; c.p.dress(this.made * 31 + (Math.random() * 1e4 | 0), jog ? RUN : undefined); c.brolly = Math.random() < .76; c.p.umbC = Math.random() * 8 | 0; c.p.root.visible = false; await fresh(c.p, this.scene); this.L.push(c); } finally { this.busy = 0; } }

  // ── where a group starts ──
  // would the visitor notice somebody appearing or vanishing here? Not behind a building, not behind the camera, not a speck far away
  seen(x, z, P, cam) {
    const d = Math.hypot(x - P.x, z - P.z); if (d > (this.w.q.low ? 74 : 90)) return false; if (d < 14) return true; if (!cam) return d < 45; const cx = cam.position.x, cz = cam.position.z, ax = x - cx, az = z - cz, l = Math.hypot(ax, az); if (ax * cam.dx + az * cam.dz < l * .2 - 3) return false;
    if (cam.position.y > this.w.stand(P.x, P.z) + 9) return true; const nx = -az / l * .5, nz = ax / l * .5; for (const s of [1, -1]) { let hid = false; for (let q = 2; q < l - .5; q += 2.4) { const X = cx + ax * q / l + nx * s, Z = cz + az * q / l + nz * s, b = this.w.at(X, Z); if (b && !b.open && b.h > 2.6) { hid = true; break; } } if (!hid) return true; } return false;
  }
  spot(P, near, cam) { const D = (this.doors || []).filter(i => Math.hypot(this.nodes[i][0] - P.x, this.nodes[i][1] - P.z) < 75), use = D.length && Math.random() < .4; for (let k = 0; k < 160; k++) { const i = use && k < 40 ? any(D) : any(this.ok), [x, z] = this.nodes[i], d = Math.hypot(x - P.x, z - P.z); if (d > this.R * .93 || d < (near ? 6 : 16)) continue; if (near || !this.seen(x, z, P, cam)) return i; } return -1; }
  add(P, near, cam) {
    const F = this.L.filter(c => c.off && !c.unit && !c.hold && !c.jog); if (!F.length || (F.length < 5 && this.L.length < this.target())) return 0; const r = Math.random(); let role = r < .52 ? 'walk' : r < .60 ? 'chat' : r < .82 ? 'walk' : r < .92 ? 'sit' : 'text', n = 1;
    if (r < .17 || role === 'chat') { const q = Math.random(); n = q < .42 ? 2 : q < .74 ? 3 : q < .91 ? 4 : 5; } if (role === 'sit' && Math.random() < .3) n = 2; if (F.length < n) n = F.length; if (n === 1 && role === 'chat') role = 'walk';
    const fair = !/rain|snow|drizzle/.test(this.w.weather || ''), day = this.w.hour > 9 && this.w.hour < 19; let kind = 'talk'; if (role === 'chat' && fair && day) { const q = Math.random(); if (q < .26 && F.length >= 4 && !this.U.some(u => u.kind === 'show')) { kind = 'show'; n = Math.min(5, F.length); } else if (q < .5 && F.length >= 3 && !this.U.some(u => u.kind === 'dance')) { kind = 'dance'; n = Math.max(2, Math.min(4, n)); } }
    const M = [], ids = new Set(); for (const c of F) { if (M.length === n) break; if (!ids.has(c.p.id)) { ids.add(c.p.id); M.push(c); } } const u = { M, role, kind, T: rnd(35, 130), v: rnd(1.12, 1.52) - .05 * M.length, f: 1, base: M.length > 1 ? .3 : rnd(.35, .95), kerb: 0, trail: [], tk: 0 };
    if (role === 'sit' && this.wet) role = u.role = 'walk'; if (role === 'sit') { const B = this.benches.filter(b => !b.used && Math.hypot(b.x - P.x, b.z - P.z) < this.R * .85 && (near || !this.seen(b.x, b.z, P, cam)) && Math.hypot(b.x - P.x, b.z - P.z) > 5); if (!B.length) return 0; const b = any(B); b.used = u; u.bench = b; M.forEach((c, i) => { const o = M.length > 1 ? i ? .42 : -.42 : rnd(-.45, .45), p = c.p; this.wake(c, u, 'sit'); p.yaw = b.yaw; p.pos.set(b.x + Math.cos(b.yaw) * o, 0, b.z - Math.sin(b.yaw) * o); p.pos.y = this.w.stand(p.pos.x, p.pos.z); const k = M.length > 1 ? 'idle' : any(['text', 'read', 'read', 'music', 'idle']); p.pose = p.last = k === 'read' ? 'sitread' : 'sit'; p.poseK = 1; p.idle = k === 'text' ? 'text' : 'idle'; p.hold(k === 'text' ? 'phone' : k === 'read' ? 'book' : null); }); this.U.push(u); return M.length; }
    let i = this.spot(P, near, cam), at; if (role === 'chat' || role === 'text') { const D = (this.front || []).filter(d => { const q = Math.hypot(d.x - P.x, d.z - P.z); return q < 85 && q > 7 && (near || !this.seen(d.x, d.z, P, cam)); }); if (D.length && Math.random() < .5) { at = any(D); i = at.i; } } if (i < 0) return 0; u.a = i; u.b = any(this.adj[i]); u.s = 0; const [x, z] = this.nodes[i];
    if (role !== 'walk') { const c = (at && this.circle(u, at.x, at.z, [5, 7, 9, 11])) || this.circle(u, x, z); if (!c) u.role = 'walk'; else u.T = rnd(25, 100) * (kind === 'talk' ? 1 : 2.4); }
    M.forEach(c => { this.wake(c, u, u.role); }); this.aimAll(u, true); for (const c of M) { const p = c.p; p.pos.set(c.tx, this.w.stand(c.tx, c.tz), c.tz); p.yaw = c.face ?? 0; } if (u.role === 'text') this.solo(M[0], fair); if (u.role === 'walk' && n === 1 && fair && this.w.hour > 6 && this.w.hour < 21 && Math.random() < .14) this.life?.walkie(u); this.U.push(u); return M.length;
  }
  // runners: more of them in the cool hours, none in the rain or late at night
  joggers() { const h = this.w.hour ?? 14; return /rain|snow|drizzle/.test(this.w.weather || '') || h < 5.5 || h > 21.5 || !this.want ? 0 : Math.round((h < 9.5 || h > 16.5 ? 5 : 3) * (this.w.q.low ? .5 : 1)); }
  run(P, cam, near) {
    const c = this.L.find(c => c.jog && c.off && !c.unit && !c.hold); if (!c || this.U.filter(u => u.jog).length >= this.joggers()) return; const i = this.spot(P, near, cam); if (i < 0) return;
    const u = { M: [c], jog: true, role: 'walk', kind: 'talk', T: 1e9, v: rnd(2.6, 3.3), f: 1, base: rnd(.3, .8), kerb: 0, trail: [], tk: 0, a: i, b: any(this.adj[i]), s: 0 }; this.wake(c, u, 'walk'); this.aimAll(u, true); c.p.pos.set(c.tx, this.w.stand(c.tx, c.tz), c.tz); c.p.yaw = c.face ?? 0; this.U.push(u);
  }
  // a few people running laps on Ty Terrell Track, the way everybody runs them: with the left side to the grass
  async laps(dt, P) {
    const far = Math.hypot(P.x + 389, P.z + 303.6), on = far < 190 && this.joggers() > 0, L = this.track ||= []; if (on && L.length < (this.w.q.low ? 2 : 4) && !this.lapBusy) { this.lapBusy = true; const n = L.length, p = await Person.make(SPORT[(n * 3 + 1) % SPORT.length], this.scene); p.dress(n * 57 + 9, RUN); p.root.visible = false; await fresh(p, this.scene); p.root.visible = true; L.push({ p, s: n * 97 + 20, lane: [.5, 1.6, .5, 2.7][n], v: [3.1, 3.7, 2.7, 3.4][n] }); this.lapBusy = false; }
    for (const c of L) { c.p.root.visible = on; if (!on) continue; c.s += c.v * dt; const at = s => { const S = 46.6, r = 32.6 + c.lane, A = 2 * S, B = Math.PI * r; s %= 2 * (A + B); const [u, v] = s < A ? [s - S, r] : s < A + B ? [S + r * Math.sin((s - A) / r), r * Math.cos((s - A) / r)] : s < 2 * A + B ? [S - (s - A - B), -r] : [-S - r * Math.sin((s - 2 * A - B) / r), -r * Math.cos((s - 2 * A - B) / r)]; return [-389 + v, -303.6 - u]; }, [x, z] = at(c.s), [X, Z] = at(c.s + .3); c.p.pos.set(x, this.w.stand(x, z), z); c.p.yaw = Math.atan2(X - x, Z - z); c.p.speed = c.v; c.p.update(dt); }
  }
  // what somebody standing alone is up to
  solo(c, fair) { const p = c.p, ph = p.worn?.some(w => w.phones); let k = any(['text', 'text', 'read', 'read', 'call', 'drink', 'music', 'music', 'think', 'stretch', 'look', ...(this.M ? ['eat', 'eat', 'yawn', 'warmup'] : [])]); if (k === 'call' && ph) k = 'music'; if (k === 'music' && !ph) k = 'text'; p.idle = k === 'read' || this.M?.[k] ? 'idle' : k; if (this.M?.[k]) { p.clock = 0; p.pose = p.last = k === 'eat' ? eating(this.M, joints()) : play(this.M[k]); } if (k === 'read') { p.pose = p.last = 'read'; p.poseK = 1; } p.call = k === 'call'; p.hold({ text: 'phone', call: 'phone', read: 'book', drink: 'cup', eat: 'sandwich' }[k] || null); }
  wake(c, u, role) { const p = c.p; p.hold(null); p.call = false; Object.assign(c, { say: null, unit: u, off: false, role, talk: false, o: undefined, lag: 0, face: undefined }); p.pose = null; p.poseK = 0; p.speed = 0; p.idle = 'idle'; p.lookAt = null; p.act = null; p.root.visible = true; p.umb = !!this.wet && !!c.brolly && !this.w.dry?.(p.pos.x, p.pos.z, p.pos.y + 2); p.umbK = p.umb ? 1 : 0; if (p.roof) p.roof.visible = false; }
  end(u) { if (u.dog) { u.M[0].p.leash = false; u.dog.free(); u.dog = null; } for (const c of u.M) if (c.unit === u) { c.unit = null; c.off = true; c.p.root.visible = false; } if (u.bench) u.bench.used = null; this.U.splice(this.U.indexOf(u), 1); }
  circle(u, x, z, far) {                    // open ground beside the path, off the road, for people to stand in a ring
    const n = u.M.length, r = u.kind === 'show' ? 1.5 : u.kind === 'dance' ? .85 + .16 * n : n > 1 ? .46 + .14 * n : 0; for (const d of far || [2.4, 3.2, 1.8, 4.2]) for (let k = 0, a0 = rnd(0, 6.28); k < 8; k++) { const X = x + Math.cos(a0 + k * .785) * d, Z = z + Math.sin(a0 + k * .785) * d; if (this.w.roadAt(X, Z) || (!this.w.grassAt(X, Z) && (d < 3 || (far && this.nodes.some(q => Math.abs(q[0] - X) < 1.6 && Math.abs(q[1] - Z) < 1.6))))) continue; let bad = this.U.some(o => o.cx !== undefined && o !== u && Math.hypot(o.cx - X, o.cz - Z) < 2.6); for (let i = 0; i < n && !bad; i++) { const a = this.arc(u, i) + k; bad = this.w.blocked(X + Math.cos(a) * r, Z + Math.sin(a) * r) || this.w.roadAt(X + Math.cos(a) * r, Z + Math.sin(a) * r); } if (bad) continue; u.cx = X; u.cz = Z; u.cr = r; u.c0 = k; return true; } return false;
  }
  arc(u, i) { const n = u.M.length; return u.kind === 'show' ? i ? Math.PI + (i - n / 2) * .52 : 0 : i / n * 6.283; }      // a speaker faces the others
  back(u, d, o) {                      // the point d metres behind the front of the group along the way it came
    let s = u.s - d, a = u.a, b = u.b, i = u.trail.length; while (s < 0 && i > 0) { b = a; a = u.trail[--i]; s += Math.hypot(this.nodes[b][0] - this.nodes[a][0], this.nodes[b][1] - this.nodes[a][1]); } const [ax, az] = this.nodes[a], [bx, bz] = this.nodes[b], l = Math.hypot(bx - ax, bz - az) || .01; o.ux = (bx - ax) / l; o.uz = (bz - az) / l; o.x = ax + o.ux * s; o.z = az + o.uz * s; return o;
  }
  // the first direction with nothing in the way: nobody stands with their nose to a wall
  open(x, z, a) { for (const o of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.1]) { const S = Math.sin(a + o), C = Math.cos(a + o); if ([1, 2.2, 3.6, 5].every(d => !this.w.at(x + S * d, z + C * d))) return a + o; } return a; }
  aimAll(u, near) {
    const n = u.M.length; if (u.role === 'walk') { const q = this.tmp ||= {}; u.M.forEach((c, i) => { const S = SLOT[n][i]; this.back(u, S[1] * u.f + (1 - u.f) * i * .95, q); const want = u.base + (u.av || 0) + S[0] * u.f; let o = want; if (near && !u.fresh) { o = this.w.dodge(q.x, q.z, q.ux, q.uz, want, 1.2, .24); } c.o = c.o === undefined ? o : c.o + Math.max(-.12, Math.min(.12, o - c.o)); c.tx = q.x - q.uz * c.o; c.tz = q.z + q.ux * c.o; c.face = Math.atan2(q.ux, q.uz); }); }
    else if (u.cx !== undefined) u.M.forEach((c, i) => { const a = this.arc(u, i) + u.c0; c.tx = u.cx + Math.cos(a) * u.cr; c.tz = u.cz + Math.sin(a) * u.cr; c.face = n > 1 ? Math.atan2(u.cx - c.tx, u.cz - c.tz) : u.look ??= this.open(c.tx, c.tz, a); });
  }
  // ── one frame ──
  update(t, dt, P, tick, near, cam) {
    const W = this.w, N = this.target(), Pd = W.peds ||= []; Pd.length = 0; let here = 0; for (const u of this.U) here += u.M.length; this.here = here;
    if (this.L.length < Math.max(N, 1) + this.joggers() && this.want) this.grow(); this.tm -= dt;
    if (this.tm <= 0) { this.tm = near ? .05 : .22; if (here < N) for (let i = 0; i < (near ? 8 : 2); i++) here += this.add(P, near, cam); this.run(P, cam, near); if (here > N + 3 + this.joggers()) { const u = this.U.find(u => !u.jog && !u.M.some(c => c.talk || c.hold || this.seen(c.p.pos.x, c.p.pos.z, P, cam))); if (u) this.end(u); } }
    for (const u of [...this.U]) this.group(u, dt, P, tick, cam); for (const c of this.L) if (!c.unit && (c.hold || c.was)) { if (c.hold) { c.was = true; c.p.root.visible = true; c.p.far = false; c.p.update(dt); } else { c.was = false; this.rejoin(c); } }
    if (!near && !this.ask) { this.ask = true; captured().then(M => { this.M = M; }, () => { this.ask = false; }); } this.laps(dt, P); this.wet = W.u.rain.value > .06; for (const c of this.L) if (!c.off && (c.dry = (c.dry || 0) - dt) < 0) { c.dry = .3 + Math.random() * .4; this.shelter(c); }
    this.part(P); for (const c of this.L) if (!c.off) Pd.push({ x: c.p.pos.x, z: c.p.pos.z, vx: Math.sin(c.p.yaw) * c.p.speed, vz: Math.cos(c.p.yaw) * c.p.speed, cross: c.unit?.kerb > 0 });
  }
  // most people have an umbrella: up in the rain, down under a roof or a covered walk; the rest walk faster. Books go away, dancing stops
  shelter(c) {
    const p = c.p, u = c.unit, wet = this.wet && !this.w.dry?.(p.pos.x, p.pos.z, p.pos.y + 2); p.umb = wet && c.brolly && !c.hold && u?.kind !== 'dance'; if (!wet) return;
    if (p.has === 'book' || p.has === 'sandwich') { p.hold(null); p.pose = p.pose === 'sitread' ? 'sit' : null; if (p.pose) p.last = 'sit'; } if (u && (u.kind === 'dance' || u.kind === 'show')) u.T = Math.min(u.T, 2);
  }
  rejoin(c) { let b = -1, m = 1e9; for (const i of this.ok) { const d = Math.hypot(this.nodes[i][0] - c.p.pos.x, this.nodes[i][1] - c.p.pos.z); if (d < m) { m = d; b = i; } } const u = { M: [c], role: 'walk', T: rnd(40, 120), v: 1.3, f: 1, base: .6, kerb: 0, trail: [], tk: 0, a: b, b: any(this.adj[b]), s: 0 }; const y = c.p.yaw; this.wake(c, u, 'walk'); c.p.yaw = y; this.U.push(u); }
  // nobody stands inside somebody else: walkers and standing people give way, people on benches and the visitor do not
  part(P) {
    const W = this.w, A = this.L.filter(c => !c.off && Math.abs(c.p.pos.x - P.x) < 40 && Math.abs(c.p.pos.z - P.z) < 40).map(c => ({ p: c.p.pos, w: c.role === 'sit' || c.talk ? 0 : 1, u: c.unit })); if (!this.noself) A.push({ p: P, w: 0, me: true }); for (const e of this.extra || []) A.push({ p: e, w: 0 });
    for (let r = 0; r < 2; r++) for (let i = 0; i < A.length; i++) for (let k = i + 1; k < A.length; k++) { const a = A[i], b = A[k]; if (!a.w && !b.w) continue; const p = a.p, q = b.p, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), m = a.me || b.me ? .62 : a.u && a.u === b.u ? .60 : .66; if (d > m) continue; const ux = d < .001 ? 1 : dx / d, uz = d < .001 ? 0 : dz / d, g = (m - d) / (a.w + b.w) * .5;
      const go = (o, s) => { if (!o.w) return; const X = o.p.x + ux * g * s, Z = o.p.z + uz * g * s; if (!W.blocked(X, Z)) { o.p.x = X; o.p.z = Z; } else { const t = g * .8 * s; if (!W.blocked(o.p.x - uz * t, o.p.z + ux * t)) { o.p.x -= uz * t; o.p.z += ux * t; } } }; go(b, 1); go(a, -1); }
  }
  // a walker who meets somebody coming the other way moves over in good time
  steer(u, D, q, P) { const lead = u.M[0].p.pos; if ((u.st = (u.st || 0) - D) < 0) { u.st = .25; let av = 0; const test = (x, z) => { const dx = x - lead.x, dz = z - lead.z, f = dx * q.ux + dz * q.uz, s = -dx * q.uz + dz * q.ux; if (f > .2 && f < (u.jog ? 6 : 3.6) && Math.abs(s) < .72 + .3 * (u.M.length - 1)) av = s > 0 ? -.8 : .8; }; for (const o of this.L) if (!o.off && o.unit !== u) test(o.p.pos.x, o.p.pos.z); if (!this.noself) test(P.x, P.z); for (const e of this.extra || []) test(e.x, e.z); u.av1 = av; } u.av = (u.av || 0) + ((u.av1 || 0) - (u.av || 0)) * Math.min(1, D * 2.4); }
  group(u, dt, P, tick, cam) {
    const W = this.w; for (const c of u.M) if (c.hold) { u.M = u.M.filter(q => q !== c); c.unit = null; c.p.lookAt = null; if (u.role !== 'sit') u.cx = undefined; } if (!u.M.length) return this.end(u); const lead = u.M[0].p.pos, d = Math.hypot(lead.x - P.x, lead.z - P.z), talk = u.M.some(c => c.talk), k = u.M[0].k ??= Math.random() * 60 | 0; if (d > this.R + 8 && !talk) return this.end(u);
    const skip = d > 85 ? 4 : d > 62 ? 3 : d > 40 ? 2 : 1; u.lag = (u.lag || 0) + dt; if ((tick + k) % skip) return; const D = Math.min(.4, u.lag); u.lag = 0; if (!talk) u.T -= D;
    if (u.role === 'walk' && !talk) {
      const q = this.back(u, 0, this.q ||= {}), x = lead.x, z = lead.z; let stop = false;
      if (d < 95) { const at = !W.roadAt(x, z) && [1.0, 2.0, 3.2].find(e => W.roadAt(x + q.ux * e, z + q.uz * e)); u.kerb = at && W.traffic?.coming(x, z, q.ux, q.uz) ? u.kerb + D : 0; stop = u.kerb > 0 || u.M.some(c => W.mover(c.p.pos.x + q.ux * .9, c.p.pos.z + q.uz * .9, .35)); } else u.kerb = 0;
      if (d < 60) this.steer(u, D, q, P);
      const slow = u.M.some(c => Math.hypot(c.tx - c.p.pos.x, c.tz - c.p.pos.z) > 2.2); u.go = (u.go ?? u.v) + ((stop ? 0 : slow ? u.v * .45 : this.wet && u.M.some(c => !c.brolly) ? u.v * 1.3 : u.v) - (u.go ?? u.v)) * Math.min(1, D * 4); if (d < 45 && stairAt(W, x, -z, .1)) u.go = Math.min(u.go, .85); u.s += u.go * D;
      let [ax, az] = this.nodes[u.a], [bx, bz] = this.nodes[u.b], l = Math.hypot(bx - ax, bz - az) || .01; while (u.s > l) { u.s -= l; const o = this.next(u.a, u.b), n = o < 0 ? u.a : o; u.trail.push(u.a); if (u.trail.length > 8) u.trail.shift(); u.a = u.b; u.b = n; if (o < 0) u.trail.length = 0; [ax, az] = this.nodes[u.a]; [bx, bz] = this.nodes[u.b]; l = Math.hypot(bx - ax, bz - az) || .01;
        if (u.T < 0 && u.M.length > 1 && (u.kind = 'talk') && this.circle(u, ax, az)) { u.role = 'chat'; u.meet = undefined; u.T = rnd(25, 80); u.M.forEach(c => { c.role = 'chat'; c.o = undefined; }); break; } }
      if (u.role === 'walk' && u.M.length > 1 && d < 80 && (u.tk -= D) < 0) { u.tk = .4; const g = this.back(u, 0, {}), w = u.M.length > 2 ? 1.35 : .95, L = [-1, 1].map(s => [g.x - g.uz * (u.base + s * w), g.z + g.ux * (u.base + s * w)]), hard = L.filter(p => W.blocked(p[0], p[1])).length, soft = L.filter(p => W.grassAt(p[0], p[1])).length; u.want = hard ? 0 : soft > 1 && u.M.length > 2 ? .62 : 1; }
      u.f += ((u.want ?? 1) - u.f) * Math.min(1, D * 1.2);
    } else if (u.role === 'chat' && !talk) { u.kerb = 0; if (u.T < 0) { u.role = 'walk'; u.cx = u.look = undefined; u.T = rnd(50, 150); u.trail = []; let m = 1e9; for (const n of [u.a, u.b]) { const e = Math.hypot(this.nodes[n][0] - lead.x, this.nodes[n][1] - lead.z); if (e < m) { m = e; u.n0 = n; } } u.a = u.n0; u.b = any(this.adj[u.a]); u.s = 0; u.kind = 'talk'; u.M.forEach(c => { c.role = 'walk'; c.p.idle = 'idle'; c.p.pose = null; c.p.call = false; c.p.hold(null); }); } }
    this.aimAll(u, d < 60); u.say = (u.say ?? 0) - D; if (u.M.length > 1 && u.say < 0 && !u.heard) { u.say = rnd(2.4, 6.5); u.who = u.kind === 'show' ? 0 : Math.random() * u.M.length | 0; u.quiet = u.kind !== 'show' && Math.random() < .18; } if (u.who !== u.was) { u.was = u.who; u.tone = any(['talk', 'talk', 'excited', 'relaxed', 'relaxed', 'laugh', ...(this.M ? ['explain', 'explain'] : [])]); } if (u.role === 'chat' && u.kind === 'talk' && u.M.length === 2 && !talk) this.greet(u, D); const sp = u.M[u.who || 0];
    for (const c of u.M) {
      const p = c.p, e = Math.hypot(p.pos.x - P.x, p.pos.z - P.z);
      if (u.role !== 'sit' && !c.talk) {
        const dx = c.tx - p.pos.x, dz = c.tz - p.pos.z, r = Math.hypot(dx, dz), walk = u.role === 'walk', top = Math.max(1.35, u.v * 1.45); let m = Math.min(r, (walk ? Math.min(top, r * 3.2 + (u.go || 0) * .55) : Math.min(1.25, r * 2.4)) * D); if (r > 9 && !this.seen(p.pos.x, p.pos.z, P, cam) && !this.seen(c.tx, c.tz, P, cam)) m = r; else if (r > 3 && walk) m = Math.min(r, Math.max(2.2, u.v * 1.25) * D); if (m > 1e-4) { const ux = dx / r, uz = dz / r, X = p.pos.x + ux * m, Z = p.pos.z + uz * m; if (e < 45 && W.blocked(X, Z) && !W.blocked(p.pos.x, p.pos.z)) { const s = [1, -1].find(s => !W.blocked(p.pos.x - uz * m * s + ux * m * .3, p.pos.z + ux * m * s + uz * m * .3)); if (s) { p.pos.x += (-uz * s + ux * .3) * m; p.pos.z += (ux * s + uz * .3) * m; } else { p.pos.x = X; p.pos.z = Z; } } else { p.pos.x = X; p.pos.z = Z; } }
        const v = r > 9 && m === r ? 0 : Math.min(6, m / D);      // only a jump across the map is not a step
        p.speed += (v - p.speed) * Math.min(1, D * 6); if (p.speed < .12) p.speed = 0; p.pos.y = W.stand(p.pos.x, p.pos.z); const y = p.speed > .45 && !(walk && r < .5) ? Math.atan2(dx, dz) : c.face; if (y !== undefined && (p.speed > .3 || !walk)) p.yaw += ang(y - p.yaw) * Math.min(1, D * (u.jog ? 7 : walk ? 4 : 3));
        if (u.role === 'chat' && u.kind === 'show') { if (c === u.M[0]) { p.idle = 'present'; } else { p.idle = c.p.sex === 'f' || c.k2 ? 'listen' : 'idle'; if (!p.act && Math.random() < D * .035) p.do(Math.random() < .5 ? 'clap' : 'nod'); } }
        else if (u.role === 'chat' && u.kind === 'dance') p.idle = p.speed > .2 ? 'idle' : (c.jig ??= any(['dance', 'groove']));
        else if (u.role === 'chat') { const on = c === sp && !u.quiet && p.speed < .2; p.idle = on ? u.tone === 'explain' ? 'talk' : u.tone : 'idle'; if (!u.meet?.on) { const w = this.M && p.speed < .1 && !this.wet && !c.p.thing ? on && u.tone === 'explain' ? 'explain' : !on && u.tone === 'laugh' && !u.quiet && c.p.size > 1 ? 'biglaugh' : null : null; if (w !== c.say) { c.say = w; if (w) { p.clock = Math.random() * 9; p.pose = p.last = play(this.M[w]); } else p.pose = null; } } if (!on && !p.act && !p.pose && Math.random() < D * .06) p.do('nod'); }
      } else if (!c.talk) p.speed = 0;
      if (c.talk) { p.speed *= .8; const y = ang(Math.atan2(P.x - p.pos.x, P.z - p.pos.z) - p.yaw); if (c.role !== 'sit' && c.aim === undefined) p.yaw += y * Math.min(1, D * 4); if (c.aim !== undefined) p.yaw += ang(c.aim - p.yaw) * Math.min(1, D * 5); }
      const pal = u.M.length > 1 && u.kind !== 'dance' ? (u.kind === 'show' ? u.M[c === u.M[0] ? 1 + ((u.T / 4 | 0) % (u.M.length - 1)) : 0] : c === sp ? u.M[((u.who || 0) + 1) % u.M.length] : sp) : null; p.lookAt = c.talk || e < 1.8 || this.notice(c, u, P, e, D) ? P : pal && (u.role !== 'walk' || !u.quiet) ? pal.p.pos : talk && !c.talk ? P : null;
      if (p.pose?.call) { if (c.talk) { p.pose = null; c.say = null; } else p.clock += D; } p.far = false; if (cam) { const a = (p.pos.x - cam.position.x) * cam.dx + (p.pos.z - cam.position.z) * cam.dz; p.mesh.castShadow = e < (W.q.low ? 0 : 40); if (e > 9 && (a < -6 || (W.q.low && Math.abs((p.pos.x - cam.position.x) * cam.dz - (p.pos.z - cam.position.z) * cam.dx) > Math.max(0, a) * cam.wide + 5))) { p.root.visible = false; continue; } } p.root.visible = true; p.careful = e < 30 && !W.q.low; p.update(D);
    }
  }
  // two who have just stopped to talk: some shake hands or give a high five first. They step to the distance at which the captured hands meet
  greet(u, D) {
    if (u.meet === undefined) { if (!this.M || u.M.some(c => c.p.speed > .1 || c.p.thing || c.p.umb)) return; u.meet = Math.random() < .6 ? { k: Math.random() < .6 ? 'shake' : 'highfive', t: 0, cr: u.cr } : null; if (u.meet) u.cr = this.M[u.meet.k].gap / 2; return; }
    const m = u.meet; if (!m) return; m.t += D; const [a, b] = u.M, c = this.M[m.k];
    if (!m.on) { const d = Math.hypot(a.p.pos.x - b.p.pos.x, a.p.pos.z - b.p.pos.z); if (Math.abs(d - c.gap) < .05 && u.M.every(c => c.p.speed < .15 && Math.abs(ang(c.face - c.p.yaw)) < .08)) { m.on = true; m.t = 0; const S = m.k === 'shake' ? shake(this.M, joints(), a.p, b.p) : null; u.M.forEach((q, i) => { q.say = null; q.p.act = null; q.p.clock = 0; q.p.pose = q.p.last = S ? S[i] : play(this.M[m.k + (i ? '2' : '')]); }); } else if (m.t > 5) { u.cr = m.cr; u.meet = null; } }
    else if (m.t > (m.k === 'shake' ? shakeT(this.M) : c.T)) { u.M.forEach(q => { q.p.pose = null; }); u.cr = m.cr; u.meet = null; }
  }
  // a glance at whoever comes close: more likely, and from further off, when they are running or riding
  notice(c, u, P, e, D) {
    const v = this.speed || 0, far = v > 3 ? 11 : v > .3 ? 5.5 : 3.6; if ((c.eye = (c.eye || 0) - D) > 0) return e < far + 4; c.rest = (c.rest || 0) - D; if (e > far || c.rest > 0) return false;
    const a = ang(Math.atan2(P.x - c.p.pos.x, P.z - c.p.pos.z) - c.p.yaw); if (Math.abs(a) > (v > 3 ? 2.1 : 1.5)) return false; c.rest = Math.random() * 5 + 3; if (Math.random() > (v > 3 ? .92 : .62)) return false; c.eye = v > 3 ? 1.6 + Math.random() * 1.6 : .9 + Math.random() * 1.5;
    if (!c.p.act && c.role !== 'sit' && !c.p.thing && u.kind !== 'dance' && c.p.speed < 1.8 && Math.random() < (v > 3 ? .06 : .16)) c.p.do(Math.random() < .5 ? 'nod' : 'wave', 1.5); return true;
  }
  nearest(P, r) { let b = null; for (const c of this.L) { if (c.off || c.hold) continue; const d = Math.hypot(c.p.pos.x - P.x, c.p.pos.z - P.z); if (d < r) { r = d; b = c; } } return b; }
}
