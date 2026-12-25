// The open campus: jobs, the official tour, birds to find. Keeps its state in this browser only.
import { person as fresh } from './warm.js'; import * as THREE from 'three';
import { Person } from './people.js';
import { Kit, kitMaterial } from './kit.js';
import { INTRO, SPOTS, TOUR, tx } from './guide.js';
import { QUESTS, BIRDS, GRADES } from './quests.js';
import { IndoorWay } from './indoorway.js';

const GROUP = { taichi: ['Tai chi', '太极'], warmup: ['Track warm-up', '跑道热身'], kick: ['Soccer', '足球'], macarena: ['Macarena', 'Macarena'], break: ['Breakdance circle', '霹雳舞圈'], salsa: ['Salsa', 'Salsa'], toss: ['Football toss', '传橄榄球'], bat: ['Batting practice', '棒球练习'], sweep: ['Grounds crew', '校园保洁'], wipe: ['Window washer', '擦窗的师傅'], violin: ['Violin', '小提琴'] };
const KEY = 'walk-game', YEL = '#f2b632', RED = '#c8102e';
export class Game {
  // api: W scene st sound toast blips say(text, options) begin(c) endTalk route(place) endRoute places point(x, y, name) rooms sky zh ids me() $ esc playing()
  constructor(api) {
    Object.assign(this, api); this.S = { done: [], birds: [], tour: [], pts: 0, ...(JSON.parse(localStorage.getItem(KEY) || 'null') || {}) }; this.job = null; this.touring = -1; this.min = !!localStorage.getItem('job-min'); this.G = []; this.tick = 0;
    const W = this.W; this.spot = Object.fromEntries(SPOTS.map(([id, name, x, y, r, text]) => [id, { id, name, x, z: -y, r, text }]));
    // where a step happens: the door of a building, or a spot
    this.door = id => { if (id[0] === '@') { const s = this.scene1(id.slice(1)); return s && { x: s.x, z: s.z }; } const s = this.spot[id]; if (s) return { x: s.x, z: s.z }; const p = this.places.get(id); if (!p) return null; const a = p.access[0]; if (a) { const [x, z] = W.toXZ([a[1], a[2]]); return { x, z }; } return { x: p.b.c[0], z: -p.b.c[1] }; };
    this.clear = (x, z, r0 = 0, ok) => { for (let r = r0; r < 40; r += .8) for (let k = 0; k < 12; k++) { const a = k * .5236 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!W.blocked(X, Z, undefined, .7) && !W.roadAt(X, Z) && !W.at(X, Z, .9) && W.height(X, Z) > 2 && (!ok || ok(X, Z))) return { x: X, z: Z }; } return { x, z }; };
    // marker over the goal: a tall soft ring of light
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); this.mark = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(YEL) }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t; void main(){ float a = pow(1. - u.y, 1.6) * .62 + .10 * smoothstep(.04, .0, abs(fract(u.y * 1.0 - t * .35) - .5)); gl_FragColor = vec4(c, a); }' })); this.mark.visible = false; this.scene.add(this.mark);
    // birds
    const k = new Kit(); k.ball(0, .1, 0, .16, '#d3182c', .25, 1, 1.35).ball(0, .28, .14, .1, '#d3182c', .25).add(new THREE.ConeGeometry(.05, .12, 6).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, .27, .26), '#f0a83a', .2).add(new THREE.ConeGeometry(.06, .16, 6), new THREE.Matrix4().makeTranslation(0, .42, .1), '#d3182c', .25).box(0, .09, -.27, .1, .03, .26, '#a01020', .2).ball(0, .27, .2, .06, '#161213', 0).cyl(0, -.42, 0, .2, .16, .34, '#d9d3c6', .1, 14); const bg = k.geometry(), bm = kitMaterial(W);
    this.birds = BIRDS.map((b, i) => { const a = b.length > 1 ? { x: b[0], z: -b[1] } : this.door(b[0]); if (!a) return null; const p = this.clear(a.x, a.z, b.length > 1 ? 0 : 3.2); return { i, id: b[b.length - 1], x: p.x, z: p.z, y: W.height(p.x, p.z) }; }).filter(Boolean);
    for (const b of this.birds) { b.m = new THREE.Mesh(bg, bm); b.m.castShadow = true; b.m.position.set(b.x, Math.max(b.y, W.stand(b.x, b.z)) + .44, b.z); b.m.scale.setScalar(1.25); b.m.visible = !this.S.birds.includes(b.i); this.scene.add(b.m); }
    this.givers = QUESTS.map((q, i) => { const d = this.door(q.giver[0]); if (!d) return null; const p = this.clear(d.x, d.z, q.giver[0][0] === '@' ? q.giver[1] : q.giver[1] ? 2.6 : 3); return { q, x: p.x, z: p.z, dx: d.x, dz: d.z, i }; }).filter(Boolean);
    this.hud = this.$('job'); this.hud.onclick = e => { const a = e.target.closest('[data-j]')?.dataset.j; if (a === 'drop') this.drop(); if (a === 'way') this.way(); if (a === 'min') { this.min = !this.min; localStorage.setItem('job-min', this.min ? '1' : ''); this.show(); this.$('view').focus({ preventScroll: true }); } if (a === 'next') this.tourNext(); }; this.log = this.$('log'); this.log.onclick = e => this.click(e); this.show();
  }
  keep() { localStorage.setItem(KEY, JSON.stringify(this.S)); }
  grade() { let g = GRADES[0]; for (const q of GRADES) if (this.S.pts >= q[0]) g = q; return g; }
  get step() { return this.job && this.job.q.steps[this.job.n]; }
  // a step that ends with the person who gave the job: that same person, on the same spot
  host() { const J = this.job, t = this.step?.npc?.tag; return t && t[0] === J.q.tag[0] ? this.givers.find(g => g.q === J.q) : null; }
  target() { const s = this.step; if (!s) return null; if (s.near) { const d = this.rooms().doors.find(d => d.id === s.near); if (d) return d; } if (s.in) { const d = this.rooms().doors.find(d => d.id === s.in); if (d) return d; } if (s.doing) return this.job.doing || null; if (!s.at) return null; return this.job.at ||= (() => { const d = this.door(s.at); return s.npc ? this.host() || this.clear(d.x, d.z, this.spot[s.at] ? 4 : 2.6, (x, z) => this.givers.every(g => Math.hypot(g.x - x, g.z - z) > 4)) : d; })(); }
  // what people do outdoors (scenes.js): the group of that kind nearest to a point, or the first one
  scene1(k, P) { const L = this.doings.S.filter(s => s.k === k && !s.bad), d = s => Math.hypot(s.x - P.x, s.z - P.z); return P ? L.sort((a, b) => d(a) - d(b))[0] : L[0]; }
  where(q) { return q.where ? tx(q.where) : this.spot[q.giver[0]] ? tx(this.spot[q.giver[0]].name) : this.places.get(q.giver[0])?.short || ''; }
  // the group has its hours and stays away in the rain: the clock moves to a good one
  gather() { const J = this.job, D = J.doing, O = this.doings; if (!D || this.st.tween || J.q.steps.slice(J.n).every(s => !s.doing || O.open(this.scene1(s.doing), this.W.hour)) && !/rain|snow|drizzle/.test(this.sky.name)) return; const h = J.q.hour; this.hour(h); const H = h | 0, m = String(Math.round((h % 1) * 60)).padStart(2, '0'); this.toast(this.zh() ? `时间调到 ${H}:${m}，他们这时候在` : `The clock moves to ${H % 12 || 12}:${m} ${H < 12 ? 'am' : 'pm'}, when they are here`); }
  // news from joinin.js: k = join (n = seconds or turns so far) or clap
  doing(k, D, n) { const s = this.step, J = this.job; if (!s?.doing || J.doing !== D) return; if (k === 'join' && s.join) { J.got = n; this.count(); if (n >= s.join) this.win(s); } else if (k === 'clap' && s.clap) this.win(s); }
  count() { const e = this.hud.querySelector('time'), s = this.step; if (e && s) e.textContent = `${Math.min(this.job.got || 0, s.join || s.stay)} / ${s.join || s.stay}`; }
  // ── jobs ──
  start(q) { this.drop(true); this.touring = -1; this.job = { q, n: -1 }; this.sound.play.job?.(); this.next(); }
  next() {
    const J = this.job; if (J.p) { const p = J.p, h = this.host(); J.p = null; p.p.do('wave', 1.6); if (h) { h.c?.p.dispose(); h.c = p; } else { setTimeout(() => p.p.dispose(), 9000); (this.old ||= []).push(p); setTimeout(() => this.old.shift(), 9000); } }
    const was = J.doing; J.n++; J.at = J.dry = J.doing = null; J.left = null; J.got = 0; const s = this.step; if (!s) return this.finish(); if (s.doing) { J.doing = was?.k === s.doing ? was : this.scene1(s.doing, was || this.st.p); this.gather(); } if (s.t) J.left = s.t; if (s.weather) this.sky.to(s.weather, 6);
    this.show(); if ((s.at || s.doing) && !s.hint && !s.bike) { const a = s.doing && this.target(); if (!a || Math.hypot(a.x - this.st.p.x, a.z - this.st.p.z) > 30) this.way(); else this.endRoute(); } else this.endRoute();
  }
  // indoors: the way to the person of this step, or to the door that is best for the next place. sheet(room) = its floor plan
  indoors(sheet) {
    const R = this.rooms().now, s = this.step, L = this.inner ||= new IndoorWay(); if (!R || !s) { L.clear(); return null; } let G, key;
    if (s.room === R.id) { const C = R.people.filter(c => c.job === s.who); if (!C.length) return null; G = C.map(c => ({ x: c.p.pos.x, z: c.p.pos.z, y: c.p.pos.y, r: 2.6 })); key = `${s.who} ${C.length}`; }
    else { const a = s.room ? this.rooms().doors.find(d => d.id === s.room) : this.target(); if (!a) { L.clear(); return null; } G = (R.exits || []).map(e => { const d = this.rooms().doors.find(d => d.id === R.id && d.n === e.n) || a; return { x: e.start[0], z: e.start[1], y: 0, r: .5, cost: Math.hypot(d.x - a.x, d.z - a.z) }; }); key = 'out'; }
    L.aim(R, sheet(R), G, `${R.id} ${this.job.q.id} ${this.job.n} ${key}`); if (L.grow) return null; if ((L.tick = (L.tick || 0) + 1) % 2) { L.trace(this.st.p); L.floor(R.scene); } return L;
  }
  // where to go for it: the thing itself, or for the pond a spot on the shore
  goal() { const a = this.target(), W = this.W; if (!a || !W.wet(a.x, a.z) || (this.rooms().now && !this.job.dry)) return a; return this.job.dry ||= (() => { const p = this.clear(a.x, a.z), l = Math.hypot(p.x - a.x, p.z - a.z) || 1, x = p.x + (p.x - a.x) / l * 1.6, z = p.z + (p.z - a.z) / l * 1.6; return W.blocked(x, z) ? p : { x, z }; })(); }
  way() { if (this.rooms().now) { this.later = !this.step.room; this.toast(this.inner?.key && !this.inner.grow && !this.inner.path ? this.zh() ? '从这里走不到，先回到走廊' : 'No way from here. Go back to a hall first' : this.zh() ? '跟着地上的红点走，小地图上也有路线' : 'Follow the red dots on the floor. The small map shows the way too'); return; } const a = this.goal() || this.rooms().doors.find(d => d.id === this.step.room); if (!a) return; if (Math.hypot(a.x - this.st.p.x, a.z - this.st.p.z) <= 30) this.toast(this.zh() ? '就在附近，找黄色的光圈' : 'It is close by. Look for the yellow light'); const s = this.step, n = (this.spot[s.at]?.name && tx(this.spot[s.at].name)) || this.places.get(s.at)?.name || a.name || (s.doing ? tx(GROUP[s.doing]) : ''); if (Math.hypot(a.x - this.st.p.x, a.z - this.st.p.z) > 30) this.route(this.point(a.x, -a.z, n)); }
  finish() { const q = this.job.q, first = !this.S.done.includes(q.id); this.job = null; this.endRoute(); if (first) { this.S.done.push(q.id); this.add(q.pts); } this.keep(); this.sound.play.win?.(); this.banner(tx(q.name), first ? `+${q.pts}` : '', q.end ? tx(q.end) : ''); this.me().do('cheer'); this.show(); }
  fail(why) { const q = this.job.q; this.drop(true); this.banner(tx(q.name), this.zh() ? '没赶上' : 'Out of time', why); this.sound.play.lose?.(); }
  drop(quiet) { const J = this.job; if (!J) return; if (J.p) J.p.p.dispose(); if (J.q.steps.some(s => s.weather) && J.n >= 0 && this.sky.name !== 'clear') this.sky.to('clear', 6); this.job = null; this.endRoute(); this.show(); if (!quiet) this.toast(this.zh() ? '任务放下了，随时可以再接' : 'Job dropped. You can take it again'); }
  add(n) { const a = this.grade(); this.S.pts += n; const b = this.grade(); if (a !== b) setTimeout(() => this.banner(tx(b[1]), this.zh() ? '升级' : 'Moved up', this.zh() ? `校园分 ${this.S.pts}` : `${this.S.pts} campus points`), 5200); }
  banner(a, b, c) { const e = this.$('banner'); e.innerHTML = `<b>${this.esc(a)}</b>${b ? `<i>${this.esc(b)}</i>` : ''}${c ? `<span>${this.esc(c)}</span>` : ''}`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => e.classList.remove('on'), 4800); }
  event(k, v) {
    const s = this.step, P = this.st.p; if (!s) return; const a = this.target();
    if ((k === 'enter' && s.in === v && s.ev !== 'indoors') || (k === 'enter' && s.ev === 'indoors')) return this.win(s);
    if (s.doing) { if (s.clap && (k === 'clap' || k === 'cheer') && a && Math.hypot(a.x - P.x, a.z - P.z) < 10 && this.job.doing.on) this.win(s); return; }
    if (s.ev === k && a) { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d > s.r) return k === 'photo' && this.toast(this.zh() ? '太远了，走近一点再拍' : 'Too far away. Get closer'); if (k === 'photo') { const c = v, x = a.x - c.position.x, z = a.z - c.position.z, f = new THREE.Vector3(); c.getWorldDirection(f); if ((x * f.x + z * f.z) / ((Math.hypot(x, z) || 1) * (Math.hypot(f.x, f.z) || 1)) < .8) return this.toast(this.zh() ? '它不在画面里，转过去再拍' : 'It is not in the picture. Turn to it'); } this.win(s); }
  }
  win(s) { if (s.tell) this.toast(tx(s.tell)); this.sound.play.step?.(); this.next(); }
  // ── talking ──
  talk(c, lines, answers, tag, done) { c.tag = tag; this.begin(c); let i = 0; const more = this.zh() ? '嗯，然后呢？' : 'Go on'; const go = () => { const last = i === lines.length - 1; this.say(tx(lines[i]), last ? answers.map(a => [tx(a), () => { this.endTalk(); done(a[2]); }, 1]) : [[more, () => { i++; c.p.idle = 'talk'; go(); }, 1]]); }; go(); }
  act(P) {      // what E does here, before anything else
    const s = this.step, R = this.rooms().now; if (R) { if (s?.room === R.id) { const c = R.people.find(c => c.job === s.who && Math.hypot(c.p.pos.x - P.x, c.p.pos.z - P.z) < 3.4); if (c) return ['Talk', () => this.talk(c, s.L, s.a, s.who === 'cook' ? ['Food counter', '餐台'] : ['Storekeeper', '店主'], () => this.win(s)), this.job.q && tx(this.job.q.name)]; } return null; }
    if (s?.talk && this.job.doing?.on) { const p = this.job.doing.L[0].p; if (Math.hypot(p.pos.x - P.x, p.pos.z - P.z) < 3) return ['Talk', () => { const c = { p }; this.talk(c, s.talk, s.a, s.tag, () => { p.do('nod'); this.win(s); }); }, tx(this.job.q.name)]; }
    const J = this.job; if (J?.p && Math.hypot(J.p.p.pos.x - P.x, J.p.p.pos.z - P.z) < 3) return ['Talk', () => this.meet(s), tx(J.q.name)];
    for (const g of this.givers) if (g.c && Math.hypot(g.x - P.x, g.z - P.z) < 2.8 && J?.q !== g.q) return ['Talk', () => this.offer(g), tx(g.q.name)]; return null;
  }
  meet(s) { const J = this.job, n = s.npc; if (n.a === 'major') return this.talk(J.p, n.L, [[...['Engineering', '工程'], 'eng'], [...['Business', '商科'], 'biz'], [...['Science', '理科'], 'sci'], [...['I still do not know', '还是不知道'], '']], n.tag, a => { const T = { eng: ['Then start at Cherry, room 2000, and ask for an adviser.', '那就从 Cherry 楼 2000 室开始，找一位导师聊聊。'], biz: ['Then Galloway it is. The career center is in the same building as the college.', '那就去 Galloway，就业中心就在商学院那栋楼。'], sci: ['Then go and see the Bird House and the greenhouses again, slowly this time.', '那就再去看看 Bird House 和温室，这次慢慢看。'], '': ['That is fine. Undergraduate advising is in the Carl Parker Building. They do this all day.', '没关系，本科生咨询在 Carl Parker 楼，他们天天帮人想这个。'] }[a]; J.q.end = T; this.win(s); }); this.talk(J.p, n.L, n.a, n.tag, () => this.win(s)); }
  // somebody on campus knows who needs help: what they are doing decides whom they send you to
  lead(c) { if (this.job) return null; const L = this.givers.filter(g => !this.S.done.includes(g.q.id)); if (!L.length) return null; const like = { show: ['club', 'major'], dance: ['club', 'photo'], read: ['paper', 'lost'], sitread: ['lost', 'paper'], drink: ['lunch'], music: ['race', 'club'], call: ['lost'], text: ['first', 'photo'] }[c.unit?.kind !== 'talk' && c.unit?.kind || c.p.pose || c.p.idle] || [], P = this.st.p, g = L.find(g => like.includes(g.q.id)) || L.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], n = g.q.where ? tx(g.q.where) : this.spot[g.q.giver[0]] ? tx(this.spot[g.q.giver[0]].name) : this.places.get(g.q.giver[0]).name; return [this.zh() ? `有啊，${tx(g.q.tag)}在${n}那边找人帮忙。` : `Yes! Somebody by ${n} is asking for help: ${tx(g.q.tag).toLowerCase()}.`, () => this.route(this.point(g.x, -g.z, tx(g.q.name)))]; }
  offer(g) { const q = g.q, z = this.zh(); this.talk(g.c, [q.hello], [z ? ['', '我来帮忙', 1] : ['I will do it', '', 1], z ? ['', '以后再说', 0] : ['Maybe later', '', 0]], q.tag, a => { if (a) { this.start(q); g.c.p.do('nod'); } }); }
  // ── the official tour ──
  tour(i = TOUR.findIndex(id => !this.S.tour.includes(id))) { this.drop(true); this.touring = i < 0 ? 0 : i; this.arrived = false; this.tourGo(); }
  tourName(i) { const id = TOUR[i]; return this.spot[id] ? tx(this.spot[id].name) : this.places.get(id)?.name; }
  tourGo() { const id = TOUR[this.touring], d = this.door(id); this.arrived = false; this.route(this.places.get(id) || this.point(d.x, -d.z, this.tourName(this.touring))); this.led = true; this.show(); }
  tourNext() { if (this.touring >= TOUR.length - 1) { this.touring = -1; this.endRoute(); this.show(); return; } this.touring++; this.tourGo(); }
  tourAt() { const id = TOUR[this.touring]; this.arrived = true; this.endRoute(); this.sound.play.step?.(); if (!this.S.tour.includes(id)) { this.S.tour.push(id); this.add(15); this.keep(); if (this.S.tour.length === TOUR.length) this.banner(this.zh() ? '官方路线走完了' : 'Tour complete', '+15', this.zh() ? '11 站都去过了' : 'All 11 stops'); } this.show(); }
  // ── every frame ──
  update(t, dt, P, cam) {
    this.inner?.grow?.(6);
    const inside = !!this.rooms().now, s = this.step, J = this.job; this.mark.visible = false;
    if (J && s) { const a = this.target(), d = a ? Math.hypot(a.x - P.x, a.z - P.z) : 1e9;
      if (J.left !== null && !this.busy()) { J.left -= dt; if (J.left <= 0) return this.fail(this.zh() ? '再去接一次吧' : 'Ask for it again any time'); if ((J.left | 0) !== J.sec) { J.sec = J.left | 0; const e = this.hud.querySelector('time'); if (e) { e.textContent = this.clock(J.left); e.className = J.left < 15 ? 'hot' : ''; } } }
      if (!inside) {
        if (s.bike && !s.at) { if (this.st.mode === 'bike') return this.win(s); }
        else if (s.doing) { if (d < 70 && this.tick % 30 === 0) this.gather(); if (s.stay && J.doing?.on && d < 7) { J.stay = (J.stay || 0) + dt; const n = J.stay | 0; if (n !== J.got) { J.got = n; this.count(); if (n >= s.stay) { J.stay = 0; return this.win(s); } } } }
        else if (a && !s.npc && !s.in && !s.ev && d < (s.r || 5) && (!s.bike || this.st.mode === 'bike')) return this.win(s);
        if (s.npc && d < 95 && !J.p && !J.load) { J.load = true; const n = J.n; const h = this.host(); this.person(h ? J.q.id : J.q.id + n, a, h ? J.q.look : s.npc.look).then(c => { J.load = false; if (this.job !== J || J.n !== n) return c.p.dispose(); J.p = c; }); }
        if (a && d < 220 && !(s.hint && d > 26) && !(s.doing && d < 9)) { const r = s.npc || s.in ? .8 : s.ev === 'photo' ? 1.6 : Math.min(4, s.r || 2.4), m = this.mark, g = this.goal(); m.visible = true; m.position.set(g.x, this.W.stand(g.x, g.z) + 1.5, g.z); m.scale.set(r, 3, r); m.material.uniforms.t.value = t; }
      } }
    if (inside) return; if (this.later) { this.later = false; if (this.job) this.way(); }
    if (this.touring >= 0 && !this.arrived) { const id = TOUR[this.touring], d = this.door(id), b = this.places.get(id)?.b, m = Math.min(Math.hypot(d.x - P.x, d.z - P.z), b ? this.W.edge(b, P.x, P.z) : 99); if (m < (b ? 7 : 16) || (this.led && !this.st.route && m < 40)) this.tourAt(); }
    if (++this.tick % 20 === 0) {
      for (const g of this.givers) { const d = Math.hypot(g.x - P.x, g.z - P.z), want = d < 70 && J?.q !== g.q; if (want && !g.c && !g.load) { g.load = true; this.person(g.q.id, g, g.q.look).then(c => { g.load = false; if (g.c) c.p.dispose(); else g.c = c; }); } else if (g.c && (!want || d > 95) && !g.c.talk) { g.c.p.dispose(); g.c = null; } }
      this.marks(P);
    }
    for (const b of this.birds) { if (!b.m.visible) continue; const d = Math.hypot(b.x - P.x, b.z - P.z); if (d > 120) continue; b.m.rotation.y = t * 1.2; if (d < 1.5 && this.playing()) { b.m.visible = false; this.S.birds.push(b.i); this.add(10); this.keep(); this.sound.play.bird?.(); const w = INTRO[b.id] || this.spot[b.id]?.text; this.banner(this.zh() ? `红雀 ${this.S.birds.length} / ${this.birds.length}` : `Cardinal ${this.S.birds.length} of ${this.birds.length}`, '+10', w && tx(w)); } }
    for (const c of [...this.givers.map(g => g.c), J?.p, ...(this.old || [])]) if (c) { const p = c.p, d = Math.hypot(p.pos.x - P.x, p.pos.z - P.z); if (d < 7 || c.talk) p.yaw += Math.atan2(Math.sin(Math.atan2(P.x - p.pos.x, P.z - p.pos.z) - p.yaw), Math.cos(Math.atan2(P.x - p.pos.x, P.z - p.pos.z) - p.yaw)) * Math.min(1, dt * 4); p.lookAt = d < 8 ? P : null; if (!c.waved && d < 9 && !c.talk) { c.waved = true; p.do('wave'); } if (d < 60) p.update(dt); }
  }
  async person(key, a, look) { let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 997; const ids = this.ids.filter(i => i !== this.me().id), p = await Person.make(ids[h % ids.length], this.scene); p.dress(h, look?.wear); p.root.visible = false; await fresh(p, this.scene); p.root.visible = true; p.pos.set(a.x, this.W.stand(a.x, a.z), a.z); p.yaw = a.dx === undefined ? Math.random() * 6 : Math.atan2(a.x - a.dx, a.z - a.dz); if (look === 'read') { p.pose = p.last = 'read'; p.hold('book'); } else if (look) { p.idle = look.idle || 'idle'; if (look.hold) p.hold(look.hold); if (look.call) p.call = true; } return { p, role: 'quest', unit: null }; }
  marks(P) {
    const B = this.blips; B.length = 0; const J = this.job, a = J && this.goal(); if (a && !(this.step.hint && Math.hypot(a.x - P.x, a.z - P.z) > 60)) B.push({ x: a.x, z: a.z, icon: '★', color: YEL, ink: '#1b1716', r: 15, edge: true });
    else if (!J && this.touring < 0) for (const g of this.givers) if (!this.S.done.includes(g.q.id)) B.push({ x: g.x, z: g.z, icon: '!', color: YEL, ink: '#1b1716', r: 13 });
    if (this.touring >= 0) TOUR.forEach((id, i) => { const d = this.door(id); if (d) B.push({ x: d.x, z: d.z, icon: String(i + 1), color: i === this.touring ? RED : this.S.tour.includes(id) ? '#4d5658' : '#7a1020', r: 14, edge: i === this.touring }); });
    for (const b of this.birds) if (b.m.visible && Math.hypot(b.x - P.x, b.z - P.z) < 70) B.push({ x: b.x, z: b.z, icon: '', color: RED, r: 7 });
  }
  clock(s) { return `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }
  // ── on screen ──
  show() {
    const h = this.hud, z = this.zh(), s = this.step, E = this.esc; h.hidden = !s && this.touring < 0; if (h.hidden) return; h.classList.toggle('min', !!this.min); const fold = `<button class="fold" data-j="min" aria-expanded="${!this.min}" aria-label="${this.min ? z ? '展开' : 'Show more' : z ? '收起' : 'Make smaller'}"></button>`;
    if (s) { h.innerHTML = `${fold}<small>${E(tx(this.job.q.name))} ${this.job.n + 1}/${this.job.q.steps.length}</small><b>${E(tx(s.say))}</b>${this.job.left !== null ? `<time>${this.clock(this.job.left)}</time>` : s.join || s.stay ? `<time>${Math.min(this.job.got || 0, s.join || s.stay)} / ${s.join || s.stay}</time>` : ''}<div>${(s.at && !s.hint) || s.room || s.doing ? `<button data-j="way">${z ? '显示路线' : 'Show the way'}</button>` : ''}<button data-j="drop">${z ? '放下' : 'Drop it'}</button></div>`; return; }
    const i = this.touring, id = TOUR[i], w = INTRO[id] || this.spot[id]?.text; h.innerHTML = `${fold}<small>${z ? '官方参观路线' : 'Campus tour'} ${i + 1}/${TOUR.length}</small><b>${E(this.tourName(i))}</b>${this.arrived ? `<p>${E(tx(w))}</p>` : `<p>${z ? '跟着红点走，或者点"自动走"。' : 'Follow the red dots, or press Walk for me.'}</p>`}<div><button data-j="next">${i === TOUR.length - 1 ? z ? '走完了' : 'Finish' : this.arrived ? z ? '下一站' : 'Next stop' : z ? '跳过' : 'Skip'}</button></div>`;
  }
  open(on = this.log.hidden) {
    this.log.hidden = !on; if (!on) return; const z = this.zh(), E = this.esc, S = this.S, g = this.grade(), n = GRADES[GRADES.indexOf(g) + 1];
    this.log.innerHTML = `<div id="log-in"><button class="x" data-l="x" aria-label="Close">×</button><h2>${z ? '校园手册' : 'Campus book'}</h2><p class="rank"><b>${E(tx(g[1]))}</b> ${S.pts} ${z ? '分' : 'points'}${n ? z ? `，再得 ${n[0] - S.pts} 分升到${tx(n[1])}` : `, ${n[0] - S.pts} more to ${tx(n[1])}` : ''}</p>
      <h3>${z ? '官方参观路线' : 'Campus tour'} <span>${S.tour.length}/${TOUR.length}</span></h3><ol>${TOUR.map((id, i) => `<li><button data-l="tour" data-i="${i}" class="${S.tour.includes(id) ? 'ok' : ''}">${E(this.tourName(i))}</button></li>`).join('')}</ol><button class="pri" data-l="go">${S.tour.length && S.tour.length < TOUR.length ? z ? '接着走' : 'Carry on' : z ? '从第一站开始' : 'Start at stop 1'}</button>
      <h3>${z ? '任务' : 'Jobs'} <span>${S.done.length}/${QUESTS.length}</span></h3><ul>${QUESTS.map((q, i) => `<li><button data-l="job" data-i="${i}" class="${S.done.includes(q.id) ? 'ok' : ''}"><b>${E(tx(q.name))}</b><small>${E(this.where(q))} · ${q.pts}</small></button></li>`).join('')}</ul>
      <h3>${z ? '红雀雕像' : 'Cardinals'} <span>${S.birds.length}/${this.birds.length}</span></h3><p>${z ? '校园里藏着 20 只小红雀，靠近了小地图会显示红点。' : 'Twenty small red birds stand around campus. Red dots on the radar show the near ones.'}</p>
      <p class="fine">${z ? '任务里的人和故事是虚构的；院系、办公室和景点的信息来自学校网站。分数只是游戏分。' : 'The people and stories are made up. Departments, offices and places come from the university website. Points are only for this game.'}</p></div>`;
  }
  click(e) { const b = e.target.closest('[data-l]'); if (!b) { if (e.target === this.log) this.open(false); return; } const a = b.dataset.l, i = +b.dataset.i; this.open(false); if (a === 'go') this.tour(); if (a === 'tour') this.tour(i); if (a === 'job') { const g = this.givers.find(g => g.i === i); if (!g) return; this.drop(true); this.touring = -1; this.show(); this.route(this.point(g.x, -g.z, tx(QUESTS[i].name))); this.toast(this.zh() ? '跟着红点去找这个人' : 'Follow the red dots to meet them'); } this.$('view').focus({ preventScroll: true }); }
}
