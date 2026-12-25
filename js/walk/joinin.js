// Taking part in what people do outdoors (scenes.js): a place in the group and the same captured movement, a turn at the ball, a swing with the bat, clapping along.
// The visitor is led there and steps out again by walking, or with the button.
import * as THREE from 'three';
import { captured, play } from './moves.js';

const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), z2 = (en, zh) => ({ en, zh });
// how one takes part: clip = move with them, ball = in somebody's place, bat, clap
export const HOW = {
  taichi: { clip: 'taichi', ask: z2('Join in', '一起练') }, warmup: { clip: 'warmup', ask: z2('Warm up with them', '一起热身') },
  macarena: { clip: 'macarena', ask: z2('Dance with them', '一起跳') }, chicken: { clip: 'chicken', ask: z2('Dance with them', '一起跳') },
  toss: { ball: 1, ask: z2('Join the toss', '一起传球') }, kick: { ball: 1, ask: z2('Join the passing', '一起踢') }, bat: { ball: 1, bat: 1, ask: z2('Take the bat', '拿起球棒') },
  break: { clap: 1, ask: z2('Clap along', '跟着鼓掌') }, salsa: { clap: 1, ask: z2('Clap along', '跟着鼓掌') }, violin: { clap: 1, ask: z2('Clap', '鼓掌') },
};
const EARLY = .30;      // seconds from pressing the button to the bat meeting the ball

export class JoinIn {
  // api: W st zh toast sound me() doings() moving() ready() event(kind, scene, value)
  constructor(api) { Object.assign(this, api); this.s = null; }
  get on() { return !!this.s; }
  // the scene next to the visitor
  near(P) { let best = null, D = 9; for (const s of this.doings()?.S || []) { if (!s.on || s.away || !HOW[s.k]) continue; for (const q of s.L) { const d = Math.hypot(q.p.pos.x - P.x, q.p.pos.z - P.z); if (d < D && d < (HOW[s.k].ball ? 9 : 4.5)) { D = d; best = s; } } } return best; }
  // what the E button does here
  act(P) {
    const zh = this.zh(), l = o => zh ? o.zh : o.en; if (this.s) { if (HOW[this.s.k].bat) return [zh ? '挥棒' : 'Swing', () => this.swing(), zh ? '走开就结束' : 'Walk away to stop', 1]; return [zh ? '不玩了' : 'Stop', () => this.stop(), this.s.guest?.third ? zh ? '转向谁，球就传给谁' : 'Face a player to pass' : '', 1]; }
    const s = this.near(P); return s && [l(HOW[s.k].ask), () => this.start(s), '', 1];
  }
  start(s) {
    const h = HOW[s.k], me = this.me(), st = this.st; if (h.clap) { let x = 0, z = 0; for (const q of s.L) { x += q.p.pos.x / s.L.length; z += q.p.pos.z / s.L.length; } st.face = Math.atan2(x - st.p.x, z - st.p.z); this.ready(); me.do('clap', 4); this.event('clap', s); return; }
    captured().then(M => {
      if (this.s || !s.on) return; this.ready(); this.s = s; this.M = M; this.t = 0; this.n = 0; this.free = !this.moving(); this.pose = null; this.V = null;
      this.third = h.ball && !h.bat ? this.doings().third(s) : null; if (this.third) { const [x, z] = this.third, [a, b] = s.L; this.go = { x, z, yaw: Math.atan2((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) }; } else if (h.ball) { const b = s.L[1]; this.go = { x: b.x, z: b.z, yaw: b.yaw }; this.aside(s); } else this.go = this.place(s); this.was = [st.p.x, st.p.z]; this.zoom = st.zoom; st.zoom = Math.max(st.zoom, this.third && innerWidth < innerHeight ? 9 : 4.6);
      this.view = this.third ? this.go.yaw + Math.PI : h.bat ? Math.atan2(-s.out[0], -s.out[1]) + .22 : h.ball ? (s.L[1].look ?? s.L[1].yaw) + Math.PI + .4 : s.yaw + ((this.go.x - s.x) * Math.cos(s.yaw) - (this.go.z - s.z) * Math.sin(s.yaw) < 0 ? -1 : 1) * .95;      // the group from the front, the ball over the shoulder
      this.view = this.open(this.view, this.third ? .4 : h.ball ? 1.1 : 2.2);
    }, () => this.toast(this.zh() ? '动作还没下载好，等一下再试' : 'Still loading. Try again in a moment'));
  }
  // the direction nearest to this one from which nothing stands in the way, a tree above all
  open(a, most) { let best = a, far = -1; for (let o = 0; o <= most; o += .18) for (const b of o ? [a + o, a - o] : [a]) { const d = this.clear(this.go.x, this.go.z, b); if (d >= 4.4) return b; if (d > far + .3) { far = d; best = b; } } return best; }
  // a free place beside or behind the group, facing as they do
  place(s) {
    const d = this.doings(), P = this.st.p; let best = null, D = 1e9; const X = s.spots.map(q => q[0]), wide = Math.max(...X.map(Math.abs));
    for (const u of [wide + 1.6, -wide - 1.6, wide + 2.2, -wide - 2.2, .9, -.9, 0]) for (const v of [0, -.8, -1.7, -2.6, -3.5]) { if (s.spots.some(q => Math.hypot(q[0] - u, q[1] - v) < 1.3)) continue; const [x, z] = d.at(s, [u, v]); if (this.W.blocked(x, z, undefined, .6) || this.W.at(x, z)) continue; const l = Math.hypot(x - P.x, z - P.z); if (l < D) { D = l; best = { x, z, yaw: s.yaw }; } }
    return best || { x: P.x, z: P.z, yaw: s.yaw };
  }
  // the second player stands back and watches
  aside(s) { const b = s.L[1], a = b.look ?? b.yaw, c = Math.cos(a), n = Math.sin(a); s.bench = s.out ? [b.x - n * 3.2 - s.out[0], b.z - c * 3.2 - s.out[1]] : [b.x + c * 2.6 + n * .8, b.z - n * 2.6 + c * .8]; b.p.pose = null; b.start = 1e9; b.end = null; s.paused = true; if (s.ball) s.ball.visible = s.k !== 'bat'; }
  // the visitor as one of the two players: scenes.js moves this stand-in and the real figure follows it
  player(s) {
    const me = this.me(), b = s.L[1], P = this.st.p, V = this.V = { pos: new THREE.Vector3(P.x, P.y, P.z), yaw: this.st.face, speed: 0, clock: 0, pose: null, last: null, lookAt: null, get poseK() { return me.poseK; }, get a() { return me.a; }, get size() { return me.size; }, get p() { return me.p; }, get root() { return me.root; }, handAt: (o, l) => me.handAt(o, l) };
    if (this.third) {      // the third corner; the two go on, and the next ball comes over here
      const g = s.guest = { p: V, x: this.third[0], z: this.third[1], c: b.c, pose: b.pose, base: b.base, start: 1e9, done: true, guest: 1, third: 1 }; this.doings().aim(g, s.has || s.L[0]); s.L[0].to = s.L[1].to = null; s.onpass = () => { this.sound.play.catch(); this.count(); };
      this.mark ||= new THREE.Mesh(new THREE.ConeGeometry(.15, .26, 20).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#d5393c' })); s.G.add(this.mark); this.mark.visible = false; return;
    }
    s.guest = { p: V, x: b.x, z: b.z, yaw: b.yaw, look: b.look, c: b.c, pose: b.pose, in: b.in, start: 1e9, guest: 1 }; s.paused = false; s.soft = true; s.onpass = () => { this.sound.play.catch(); this.count(); }; s.onhit = ok => { if (ok) { this.sound.play.knock(); this.count(); } this.toast(ok ? this.zh() ? '打中了！' : 'A hit!' : this.zh() ? '没打中，等球快到面前再挥' : 'Missed. Swing when the ball is almost there'); };
  }
  // the player nearest to the middle of the picture gets the visitor's next ball; the red arrow shows who
  choose(s) {
    const st = this.st, P = st.p, g = s.guest, x = P.x + Math.sin(st.yaw) * st.dist, z = P.z + Math.cos(st.yaw) * st.dist, off = q => Math.abs(ang(Math.atan2(q.p.pos.x - x, q.p.pos.z - z) - st.yaw - Math.PI)), [a, b] = s.L; if (!g.choice) g.choice = off(a) < off(b) ? a : b; else { const o = g.choice === a ? b : a; if (off(o) < off(g.choice) - .06) g.choice = o; }
    const q = g.choice.p; this.mark.visible = true; this.mark.position.set(q.pos.x, q.pos.y + 2.2 + Math.sin(s.t * 4) * .05, q.pos.z);
  }
  count() { this.n++; this.event('join', this.s, this.n); }
  swing() { const s = this.s, q = s?.guest; if (!q || !s.fly || s.swung) return; s.swung = true; q.start = s.t - (q.c.hit[0] - EARLY); q.end = null; }
  stop() {
    const s = this.s; if (!s) return; this.s = null; this.pose = null; this.V = null; this.st.zoom = this.zoom; if (!HOW[s.k].ball) return; this.mark?.removeFromParent(); if (this.third) { this.doings().leave(s); return; } const b = s.L[1]; s.guest = s.bench = null; s.paused = false; s.onpass = s.onhit = null; if (s.ball) s.ball.visible = true; b.start = 1e9; b.end = [0, 0]; b.back = true; s.soft = true;
  }
  // instead of the ordinary walking while one takes part
  move(dt) {
    const s = this.s, st = this.st, P = st.p, h = HOW[s.k], G = this.go; const m = this.moving(); if (!m) this.free = true; if (m && this.free || !s.on || st.mode !== 'foot' || st.fly || Math.hypot(P.x - this.was[0], P.z - this.was[1]) > 1.2) return this.stop();
    const turn = (a, k) => { st.face += ang(a - st.face) * Math.min(1, k); };
    if (this.view !== null) { const d = ang(this.view - st.yaw); st.yaw += d * Math.min(1, dt * 2.5); if (Math.abs(d) < .03) this.view = null; st.pitch += (-.06 - st.pitch) * Math.min(1, dt * 2.5); }
    if (G) {      // walking to the place
      const x = G.x - P.x, z = G.z - P.z, d = Math.hypot(x, z); if (d > .06) { const v = Math.min(1.9, d * 3 + .25), l = Math.min(d, v * dt); P.x += x / d * l; P.z += z / d * l; st.v = d > .25 ? v : 0; if (d > .25) turn(Math.atan2(x, z), dt * 8); else turn(G.yaw, dt * 8); } else { st.v = 0; turn(G.yaw, dt * 8); if (Math.abs(ang(G.yaw - st.face)) < .06) { this.go = null; if (h.ball) this.player(s); else this.pose = play(this.M[h.clip], { lag: .12 }); } }
    } else if (this.V) { if (s.guest?.third) this.choose(s); const V = this.V; P.x = V.pos.x; P.z = V.pos.z; st.face = V.yaw; st.v = V.speed; this.pose = V.pose; this.look = V.lookAt; }
    else { st.v = 0; const a = Math.floor(this.t); this.t += dt; if (Math.floor(this.t) !== a) this.event('join', s, Math.floor(this.t)); }
    P.y = this.W.stand(P.x, P.z); this.was = [P.x, P.z];
  }
  clock() { return this.V ? this.V.clock : this.s.t; }
}
