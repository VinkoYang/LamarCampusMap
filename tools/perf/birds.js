// Do birds fly into buildings? At each view of views.json a flock is set down where the page would put one and scared up, again and again; every
// bird is followed frame by frame until it is down, and counted if it is ever inside a building, or comes down under a roof or in a trunk or post.
// A few flocks high up are followed too. Then the time the birds take in a frame, with as many flocks as at the busiest hour.
// For development only: walk.html never loads this file.
//
//   node tools/perf/birds.js                       200 take-offs at each of the six views
//   node tools/perf/birds.js --n 48 --from <folder>     another copy of the site, such as the version before
//   --only setzer-evening,quad-shade      some views        --out result.json
import fs from 'node:fs'; import path from 'node:path'; import { parseArgs } from 'node:util'; import { open, root, wait } from './browser.js';
const { values: A } = parseArgs({ options: { from: { type: 'string', default: root }, n: { type: 'string', default: '200' }, only: { type: 'string' }, out: { type: 'string' }, chrome: { type: 'string' } } });
const V = JSON.parse(fs.readFileSync(path.join(root, 'tools/perf/views.json'), 'utf8')).views.filter(v => !A.only || A.only.split(',').includes(v.id));

// ── in the page ──
const page = (N0, H0) => {
  const D = window.dbg, W = D.W, N = D.nature, st = D.st, DT = 1 / 30; D.R.setAnimationLoop(null);
  const p = { x: st.p.x, y: st.p.y, z: st.p.z }, out = { flights: 0, birds: 0, inside: 0, flightsInside: 0, under: 0, trunk: 0, grass: 0, paving: 0, pigeonsOnGrass: 0, stayed: 0, over: 0, worst: 0, plan: 0, planMax: 0, tallest: 0, high: 0, highInside: 0 };
  for (const b of W.b) out.tallest = Math.max(out.tallest, b.top);
  const inBuilding = b => { const w = W.at(b.x, b.z); return w && b.y < w.g + w.top ? w : null; };
  let t = 0; N.gT = 1e9;
  for (let i = 0, tries = 0; i < N0 && tries < N0 * 5; tries++) {
    N.G = []; N.newFlock(p, false); const f = N.G[0]; if (!f) continue; i++; out.flights++; out.birds += f.B.length;
    const x0 = f.x, z0 = f.z, c0 = performance.now(); N.scare(f, p); const c = performance.now() - c0; out.plan += c; out.planMax = Math.max(out.planMax, c);
    if (Math.hypot(f.x1 - x0, f.z1 - z0) < .5) out.stayed++; else if (f.lift) out.over++;
    let hit = false; const seen = new Set();
    for (let s = 0; s < (f.T + 8) / DT; s++) {
      t += DT; N.flyBirds(t, DT, p, 1); f.t = 99;      // f.t: it stays down once it is down
      for (const b of f.B) { const w = inBuilding(b); if (w) { hit = true; if (!seen.has(b)) { seen.add(b); out.inside++; } out.worst = Math.max(out.worst, Math.round((w.g + w.top - b.y) * 10) / 10); } }
      if (f.on && f.B.every(b => b.f < .3)) break;
    }
    if (hit) out.flightsInside++;
    if (f.on) { for (const b of f.B) { const g = W.height(b.x, b.z); if (W.lid(b.x, b.z, g + .1) !== null) out.under++; if (W.solid.hit(b.x, b.z, .05, g + .1)) out.trunk++; } if (W.grassAt(f.x, f.z)) { out.grass++; if (f.dove) out.pigeonsOnGrass++; } else out.paving++; }
  }
  // high flocks circling round the visitor for a minute
  for (let i = 0; i < H0; i++) { N.G = []; N.newFlock(p, true); const f = N.G[0]; out.high++; let hit = false; for (let s = 0; s < 60 / DT; s++) { t += DT; N.flyBirds(t, DT, p, 1); for (const b of f.B) if (inBuilding(b)) hit = true; } if (hit) out.highInside++; }
  // is a flock on the ground still scared up by someone walking at it?
  { N.G = []; let up = 0, n = 0; for (let i = 0; i < 20; i++) { N.G = []; N.newFlock(p, false); const f = N.G[0]; if (!f) continue; n++; const q = { x: f.x + 5, y: p.y, z: f.z }; for (let s = 0; s < 10; s++) { t += DT; N.flyBirds(t, DT, q, 1); } if (!f.on) up++; } out.scared = `${up} of ${n}`; }
  // time in a frame: the page's own flocks, as many as at the busiest hour, for two minutes; the visitor walks a ring so that flocks get scared
  { N.G = []; N.gT = 0; let ms = 0, k = 0; const q = { ...p }; for (let s = 0; s < 120 / DT; s++) { t += DT; const a = s * DT / 20; q.x = p.x + Math.cos(a) * 25; q.z = p.z + Math.sin(a) * 25; const c0 = performance.now(); N.flyBirds(t, DT, q, 1); ms += performance.now() - c0; k++; } out.msFrame = Math.round(ms / k * 1000) / 1000; out.flocks = N.G.length; }
  out.plan = Math.round(out.plan / Math.max(1, out.flights) * 100) / 100; out.planMax = Math.round(out.planMax * 100) / 100; return out;
};

const B = await open({ from: path.resolve(A.from), chrome: A.chrome, size: [1280, 800] }), all = {};
try {
  for (const v of V) {
    await B.go(v.url); await wait(1);
    const r = await B.ask(`(${page})(${+A.n}, 10)`); all[v.id] = r;
    console.log(`${v.id.padEnd(15)} ${r.flights} take-offs, ${r.flightsInside} with a bird in a building (${r.inside} birds, deepest ${r.worst} m); down under a roof ${r.under}, in a trunk or post ${r.trunk}; on grass ${r.grass}, on paving ${r.paving}, pigeons on grass ${r.pigeonsOnGrass}; over the roofs ${r.over}, on the spot ${r.stayed}; high flocks ${r.highInside} of ${r.high} in a building; scared ${r.scared}; planning ${r.plan} ms on average, ${r.planMax} at most; birds ${r.msFrame} ms a frame with ${r.flocks} flocks; tallest building ${Math.round(r.tallest)} m`);
  }
  const s = Object.values(all).reduce((a, r) => (a.f += r.flights, a.i += r.flightsInside, a.h += r.highInside, a.u += r.under, a.t += r.trunk, a), { f: 0, i: 0, h: 0, u: 0, t: 0 });
  console.log(`\nall views: ${s.i} of ${s.f} take-offs with a bird in a building; ${s.h} high flocks in a building; ${s.u} birds down under a roof, ${s.t} in a trunk or post`);
  if (A.out) fs.writeFileSync(A.out, JSON.stringify(all, null, 1));
} finally { await B.close(); }
