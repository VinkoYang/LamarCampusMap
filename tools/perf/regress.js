// Does everything still work? Every photo orb in and out, every door in and out, the walks of the start page to their ends, the walks
// of views.json without getting stuck, and what stops a walker, sampled over the campus and in every room.
// For development only: walk.html never loads this file.
//
//   node tools/perf/regress.js --out before.json                 a minute or two, five Chromes in the background
//   node tools/perf/regress.js --out after.json --against before.json
//   --only orbs,doors,walks,solid     some of it        --low     the light picture        --frail     the one after a crash        --from <folder>     another copy of the site
import fs from 'node:fs'; import { parseArgs } from 'node:util'; import { open, root } from './browser.js';

// ── in the page ──
const page = () => {
  const D = window.dbg, st = D.st, W = D.W, R = D.R, wait = ms => new Promise(r => setTimeout(r, ms)), DT = 1 / 30; let clock = performance.now() + 1000; R.setAnimationLoop(null); st.test = true;
  const real = R.render, blind = on => { R.render = on ? () => {} : real; };      // blind: nothing is drawn, for the long walks
  const tick = (s, each) => { for (let i = 0; i < s / DT; i++) { D.frame(clock += DT * 1000); if (each?.()) return true; } return false; };
  // frames, with a breath in between for whatever the page is loading
  // real: at least that long by the clock on the wall too, for what a phone prepares while you stand there
  const until = async (s, f, real) => { const end = performance.now() + (real ? s * 1000 : 0); for (let t = 0; t < s || performance.now() < end; t += .2) { if (tick(.2, f)) return true; await wait(real ? 30 : 4); } return !!f(); };
  const rest = () => { st.stick = [0, 0]; st.keys.clear(); };
  const face = (x, z) => { st.yaw = Math.atan2(st.p.x - x, st.p.z - z); st.face = st.yaw + Math.PI; };
  const r2 = x => Math.round(x * 100) / 100;

  async function orbs() {
    const O = D.orbs, out = {};
    for (const o of O.all) for (let k = 0; k < 2 && !(out[o.id]?.in && out[o.id].out); k++) {      // a second try, for a photo that came late
      const q = out[o.id] = { in: false, out: false }; try {
        await D.visit(o); rest(); tick(.3); const at = [st.p.x, st.p.z];
        if (o.of) { await O.enter(o, { now: true }); q.by = 'link'; }      // a second picture from the same place has no ball: it is reached from the first
        else { q.by = 'foot'; for (const y of [0, 0, 0]) { if (await until(4, () => { if (O.on || O.asked) { rest(); return true; } face(o.X, o.Z); st.stick = [0, -.6]; })) break; } }
        rest(); for (let i = 0; i < 900 && !(O.on === o && O.k === 1); i++) { tick(DT); await wait(10); } q.in = O.on === o && O.k === 1; q.start = at.map(r2);
        for (let i = 0; i < 200 && !o.big; i++) await wait(10); O.exit(); await until(2, () => !O.on); q.out = !O.on; q.free = !W.blocked(st.p.x, st.p.z, st.p.y); q.far = r2(Math.hypot(st.p.x - o.X, st.p.z - o.Z));
      } catch (e) { q.error = String(e); }
    }
    D.goOut(); return out;
  }
  async function doors(part, of) {
    const out = {}, key = d => `${d.id} ${d.n ?? ''}`.trim(), N = [...D.rooms.doors].sort((a, b) => key(a) < key(b) ? -1 : 1).filter((d, i) => i % of === part);      // buildings arrive in any order
    for (const d of N) {
      const q = out[key(d)] = { in: false, out: false }; try {
        D.goOut(); rest(); const h = d.hit; if (!h) { q.error = 'no way in'; continue; } let ok = null; for (const f of [2.6, 2, 1.5, 1.1]) { const x = h.x + h.nx * f, z = h.z + h.nz * f; if (!W.blocked(x, z)) { ok = [x, z]; break; } } if (!ok) { q.error = 'no room to stand in front'; continue; }
        D.land(...ok, 0); st.p.x = ok[0]; st.p.z = ok[1]; st.p.y = W.stand(...ok); face(h.x, h.z); tick(.8);
        q.in = await until(12, () => { if (D.rooms.now && !st.pass) return true; if (!st.pass) { face(h.x, h.z); st.stick = [0, -.6]; } }, true); q.room = D.rooms.now?.id; rest(); if (!q.in) continue; tick(1); q.free = !W.blocked(st.p.x, st.p.z, st.p.y); q.at = [r2(st.p.x), r2(st.p.z)];
        const o = D.rooms.now, e = o.exits?.find(e => e.n === d.n) || o.exits?.[0], X = e.x - Math.sin(e.face) * 1.5, Z = e.z - Math.cos(e.face) * 1.5;
        q.out = await until(14, () => { if (!D.rooms.now && !st.pass) return true; if (!st.pass) { face(X, Z); st.stick = [0, -.6]; } }); rest(); q.off = r2(Math.hypot(st.p.x - h.x, st.p.z - h.z));
      } catch (e) { q.error = String(e); }
    }
    D.goOut(); return out;
  }
  async function walks(L, views, part, of) { let k = 0; const mine = () => k++ % of === part;
    const out = {}; blind(true); try {
      for (const [name, from, list] of L) { if (!mine()) continue; const P = id => D.places.get(id), q = out[name] = { there: false }; D.startRoute(P(from), list.map(P).filter(Boolean), true); const r = st.route; if (!r) { q.error = 'no route'; continue; } q.length = r2(r.length); st.auto = true; let hit = 0, n = 0; q.there = await until(r.length / 1.2 + 60, () => { if (!st.route) return true; if (++n % 5 === 0 && W.at(st.p.x, st.p.z)?.id) hit++; }); q.inWalls = hit; q.end = [r2(st.p.x), r2(st.p.z)]; }
      for (const v of views) { if (!mine()) continue; const [e, n, a] = v.url.match(/xy=([-\d.,]+)/)[1].split(',').map(Number); D.land(e, -n, -a * Math.PI / 180); const q = out[`view ${v.id}`] = { there: false }, way = [...v.walk, ...v.walk.slice(0, -1).reverse()]; let i = 0; q.there = await until(150, () => { const [X, Y] = way[i]; if (Math.hypot(X - st.p.x, -Y - st.p.z) < 1.5 && ++i === way.length) return true; const [x, y] = way[i]; face(x, -y); st.stick = [0, -.9]; }); rest(); q.reached = i; }
    } finally { blind(false); D.endRoute(); }
    return out;
  }
  // one letter a point: blocked or not, and the height you stand at; a string of them can be compared letter by letter
  const code = (x, z, y) => { if (W.blocked(x, z, y)) return '#'; const h = W.floor(x, z, y ?? W.stand(x, z)); return String.fromCharCode(65 + ((Math.round(h * 20) % 26) + 26) % 26); };
  async function solid() {
    D.goOut(); const out = {}, S = W.half - 70; W.mover = () => false; { let s = ''; for (let z = -S; z < S; z += 1.5) for (let x = -S; x < S; x += 1.5) s += code(x, z); out.campus = s; } delete W.mover;      // without the cars that drive about
    for (const id of [...new Set(D.rooms.doors.map(d => d.id))]) { D.goIn(D.rooms.doors.find(d => d.id === id)); const o = D.rooms.now, [a, b, c, d] = o.box; let s = ''; for (const y of [0, ...(o.lit?.up ? [o.lit.up] : [])]) for (let z = b - .5; z < d + .5; z += .25) for (let x = a - .5; x < c + .5; x += .25) s += code(x, z, y); out[id] = s; D.goOut(); }
    out.edges = D.graph.edges.map(e => isFinite(e.cost) ? '1' : '0').join(''); return out;
  }
  return { orbs, doors, walks, solid };
};

// ── under Node ──
const { values: A } = parseArgs({ options: { out: { type: 'string' }, against: { type: 'string' }, only: { type: 'string', default: 'solid,doors,orbs,walks' }, low: { type: 'boolean' }, frail: { type: 'boolean' }, from: { type: 'string', default: root }, chrome: { type: 'string' } } });
const views = JSON.parse(fs.readFileSync(new URL('./views.json', import.meta.url), 'utf8')).views, res = {}, errors = new Set();
// the walks of the start page, read out of main.js so that this list cannot grow old
const WALKS = new Function(`return ${fs.readFileSync(A.from + '/js/walk/main.js', 'utf8').match(/const WALKS = (\[\[[\s\S]*?\]\]\]);/)[1]}`)(), only = A.only.split(',');
async function one(jobs) {
  const B = await open({ from: A.from, size: [640, 360], chrome: A.chrome }); try {
    await B.go(`walk.html?${A.frail ? 'low&frail' : A.low ? 'low' : 'high'}&debug#xy=30,318,0&time=10.5&weather=clear&season=summer`);
    // the net of paths is mended behind the start page, or at once for the first route; the doors of the later buildings come one after another
    await B.ask(`new Promise(r => { dbg.startRoute(dbg.places.get('wimberly'), [dbg.places.get('maes')]); dbg.endRoute(); let was = 0, n = 0; const t = setInterval(() => { const now = dbg.rooms.doors.length; n = now === was && now > 40 ? n + 1 : 0; was = now; if (n > 15 || performance.now() > 60000) { clearInterval(t); r(); } }, 300); })`);
    await B.ask(`window.check = (${page})(); 0`); for (const [k, part = 0, of = 1] of jobs) Object.assign(res[k] ||= {}, await B.ask(`check.${k}(${k === 'walks' ? `${JSON.stringify(WALKS)}, ${JSON.stringify(views)}, ` : ''}${part}, ${of})`));
    for (const e of B.errors) errors.add(e);
  } finally { await B.close(); }
}
await Promise.all([[['solid'], ['orbs']], [['doors', 0, 4], ['doors', 2, 4]], [['doors', 1, 4], ['doors', 3, 4]], [['walks', 0, 2]], [['walks', 1, 2]]].map(L => L.filter(([k]) => only.includes(k))).filter(L => L.length).map(one)); res.errors = [...errors];
if (A.out) fs.writeFileSync(A.out, JSON.stringify(res));

let bad = 0; const was = A.against && JSON.parse(fs.readFileSync(A.against, 'utf8')), say = (...a) => console.log(...a);
for (const [k, good] of [['orbs', q => q.in && q.out && q.free], ['doors', q => q.in && q.out && q.free], ['walks', q => q.there]]) { if (!res[k]) continue; const L = Object.entries(res[k]), no = L.filter(([, q]) => !good(q)); say(`${k}: ${L.length - no.length} of ${L.length} work`); for (const [id, q] of no) { const old = was?.[k]?.[id], same = old && !good(old); if (!same) bad++; say(`  ${id}: ${JSON.stringify(q)}${was ? same ? '  (the same before)' : '  NEW' : ''}`); } if (was?.[k]) for (const id in was[k]) if (!res[k][id]) { bad++; say(`  ${id} is gone`); } }
if (res.solid) for (const [k, s] of Object.entries(res.solid)) { const o = was?.solid?.[k]; let d = 0; const at = []; if (o !== undefined) { if (o.length !== s.length) d = -1; else for (let i = 0; i < s.length; i++) if (s[i] !== o[i]) { d++; if (k === 'campus' && d < 12) { const S = Math.round(Math.sqrt(s.length)); at.push(`${((i % S - S / 2) * 1.5).toFixed(1)},${(-(Math.floor(i / S) - S / 2) * 1.5).toFixed(1)} ${o[i]}${s[i]}`); } } if (d < 0 || d > (k === 'campus' ? 80 : 0)) bad++; }      // a parked car or two is there by chance: some thirty points each
    say(`solid ${k}: ${s.length} points${k === 'edges' ? '' : `, ${s.split('#').length - 1} blocked`}${o === undefined ? '' : d ? `, ${d < 0 ? 'another size' : `${d} DIFFERENT ${at.join('; ')}`}` : ', all as before'}`); }
const news = res.errors.filter(e => !was?.errors?.includes(e)); say(`messages in the console: ${res.errors.length}${was ? `, new: ${news.length}` : ''}`); for (const e of was ? news : res.errors) say('  ' + e.split('\n')[0]); if (was) say(bad || news.length ? `NOT the same: ${bad} differences` : 'Everything as before'); process.exit(bad || (was && news.length) ? 1 : 0);
