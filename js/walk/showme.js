// For testing: walk.html?see puts a row of buttons at the bottom. Each one takes you to one of the campus activities at an hour when it is on.
// g = getters of main.js: st, W, doings, crowd, sky, setTime(h)
import { play as move, eating } from './moves.js'; import { joints } from './people.js';
const NAMES = { taichi: 'Tai chi', toss: 'Football', break: 'Breakdance', macarena: 'Group dance', violin: 'Violin', salsa: 'Salsa', chicken: 'Chicken dance', kick: 'Soccer', dribble: 'Basketball', warmup: 'Warm-up', bat: 'Baseball', sweep: 'Sweeping', wipe: 'Windows' };
const PEOPLE = { shake: 'Handshake', highfive: 'High five', explain: 'Explain', biglaugh: 'Laugh', yawn: 'Yawn', eat: 'Eat', stretch: 'Stretch', clap: 'Clap', cheer: 'Cheer', wave: 'Wave' };
export function showme(g) {
  const bar = document.createElement('nav'); bar.id = 'showme'; bar.setAttribute('aria-label', 'Test: go to an activity');
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(8px + var(--b));z-index:40;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:0 10px;pointer-events:none';
  const { st } = g, wait = ms => new Promise(r => setTimeout(r, ms)), seen = {}; let turn = 0;
  const stand = (x, z, d, a0) => {      // a free spot at distance d from which x, z can be seen
    const W = g.W; for (const far of [d, d * .75, d * 1.3, d * .5]) for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
      const a = a0 + o, X = x + Math.sin(a) * far, Z = z + Math.cos(a) * far; let ok = !W.blocked(X, Z, undefined, .5); for (let t = .3; ok && t < .95; t += .08) { const u = x + Math.sin(a) * far * t, v = z + Math.cos(a) * far * t; if (W.at(u, v) || W.blocked(u, v, undefined, .35)) ok = false; } if (!ok) continue;
      if (g.crowd?.extra?.some(p => p.pos && Math.hypot(p.pos.x - X, p.pos.z - Z) < 1)) continue;
      st.p.set(X, W.stand(X, Z), Z); st.yaw = a; st.pitch = -.1; st.third = false; st.fly = false; st.v = 0; return; } };
  const start = async () => { if (document.body.classList.contains('gate')) { document.getElementById('explore').click(); await wait(900); } document.querySelector('#lesson button')?.click(); g.sky.to('clear', 1); };
  const scene = async k => { ++turn; await start(); const all = g.doings?.S.filter(s => s.k === k) || [], s = all[seen[k] = ((seen[k] ?? -1) + 1) % (all.length || 1)]; if (!s) return; g.setTime(s.hours.map(([a, b]) => Math.min(b - .3, Math.max(a + .3, 13))).sort((p, q) => Math.abs(p - 13) - Math.abs(q - 13))[0]); const side = s.pass ? s.yaw + .45 : s.k === 'bat' ? Math.PI - 1 : s.k === 'wipe' ? s.yaw + 2.4 : s.yaw + .35; stand(s.x, s.z, s.pass ? 11 : s.k === 'break' || k === 'macarena' ? 6.5 : 5, side);
    const mine = turn, b = [...bar.children].find(b => b.textContent === NAMES[k]); for (let i = 0; i < 80 && !s.on && mine === turn; i++) { b.textContent = 'Loading people…'; await wait(250); } b.textContent = NAMES[k]; };
  const people = async k => {
    const mine = ++turn; await start(); g.setTime(12); const C = g.crowd, W = g.W, pair = ['shake', 'highfive', 'explain', 'biglaugh'].includes(k), pick = () => C.U.filter(u => pair ? u.role === 'chat' && u.kind === 'talk' && u.M.length === 2 && u.M.every(c => c.p.speed < .1) : u.role === 'text' && u.M[0].p.speed < .1).sort((a, b) => dist(a) - dist(b))[0], dist = u => Math.hypot(u.M[0].p.pos.x - st.p.x, u.M[0].p.pos.z - st.p.z);
    let u = C.M && pick(); if (!u) { st.p.set(20, W.stand(20, -318), -318); for (let i = 0, n = 0; i < 80 && n < 6 && !u && mine === turn; i++) { if (C.M && C.U.length > 8) n++; await wait(250); u = C.M && pick(); } } if (mine !== turn) return;
    if (!u) {      // nobody is standing about: the nearest walkers stop here
      const n = pair ? 2 : 1; for (const w of C.U.filter(w => w.role === 'walk' && !w.jog && w.M.length === n).sort((a, b) => dist(a) - dist(b))) { const [x, z] = C.nodes[w.a]; w.kind = 'talk'; if (!C.circle(w, x, z)) continue; w.role = pair ? 'chat' : 'text'; w.M.forEach(c => { c.role = w.role; c.o = undefined; }); w.T = 90; C.aimAll(w, true); for (const c of w.M) { c.p.pos.set(c.tx, W.stand(c.tx, c.tz), c.tz); c.p.yaw = c.face ?? 0; } u = w; break; } if (!u) return; }
    u.T = 90; const L = u.M.map(c => c.p), x = L.reduce((s, p) => s + p.pos.x, 0) / L.length, z = L.reduce((s, p) => s + p.pos.z, 0) / L.length; stand(x, z, 2.8, pair ? Math.atan2(L[1].pos.x - L[0].pos.x, L[1].pos.z - L[0].pos.z) + 1.57 : L[0].yaw + .4); await wait(700);
    if (k === 'shake' || k === 'highfive') { L.forEach(p => { p.hold(null); p.pose = null; }); u.meet = { k, t: 0, cr: .74 }; u.cr = C.M[k].gap / 2; }
    else if (pair) { u.meet = null; u.who = 0; u.was = 0; u.say = 12; u.quiet = false; u.tone = k === 'explain' ? 'explain' : 'laugh'; }
    else if (['clap', 'cheer', 'wave'].includes(k)) { const p = L[0]; p.pose = null; p.hold(null); p.idle = 'idle'; p.do(k, k === 'wave' ? 5.6 : 9); }
    else { const p = L[0]; p.hold(k === 'eat' ? 'sandwich' : null); p.idle = 'idle'; p.act = null; p.clock = 0; p.pose = p.last = k === 'eat' ? eating(C.M, joints()) : move(C.M[k === 'stretch' ? 'warmup' : k]); }
  };
  const add = (k, n, f, c) => { const b = document.createElement('button'); b.textContent = n; b.style.cssText = `pointer-events:auto;min-height:36px;padding:6px 12px;border-radius:10px;color:#fff;font-weight:700;font-size:14px;background:${c}`; b.onclick = () => { for (const o of bar.children) o.style.outline = ''; b.style.outline = '3px solid #FFD54A'; f(k); document.getElementById('view').focus({ preventScroll: true }); }; bar.append(b); };
  for (const [k, n] of Object.entries(NAMES)) add(k, n, scene, 'var(--glass)'); for (const [k, n] of Object.entries(PEOPLE)) add(k, n, people, '#8E0B20'); document.body.append(bar);
}
