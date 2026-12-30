// Do the doors fit their walls? For every open door on campus: how the opening in the room and the one in the facade stand to each other
// (the angle between them, how far one is beside the other, how far apart they are), whether the door found its wall or was put down
// blind, and whether there is wall right behind the whole width of the opening and beyond its frame on both sides.
// For development only: walk.html never loads this file.
//
//   node tools/perf/doorfit.js                    every door, a table, and the doors that miss the marks
//   node tools/perf/doorfit.js --id cherry-engineering --out fit.json      one building; everything measured into a file
//   node tools/perf/doorfit.js --from <folder>    another copy of the site
//
// The marks (plan A1h): angle at most 2 degrees, beside at most 0.1 m, apart at most 1.2 m (and not below 0: then the room's opening stands
// outside the facade), wall within 0.35 m of the door's plane behind every point of the opening and 0.15 and 0.4 m past each side.
import fs from 'node:fs'; import path from 'node:path'; import { parseArgs } from 'node:util'; import { open, root } from './browser.js';
const { values: A } = parseArgs({ options: { from: { type: 'string', default: root }, chrome: { type: 'string' }, id: { type: 'string', default: 'all' }, out: { type: 'string' } } });
export const MARKS = { turn: 2, side: .1, gap: 1.2, wall: .35 };

// what open() knew when it put the door down: the opening in the room, and whether a wall was found on the way out
const HIT = 'd.hit = { x: b.x, z: b.z, nx: c.x, nz: c.z };';
const change = (f, s) => {
  if (f === path.join('js', 'walk', 'main.js')) { const w = 'window.dbg = { st,'; if (!s.includes(w)) throw new Error('main.js has changed'); return s.replace(w, 'window.dbg = { get inside() { return inside; }, st,'); }
  if (f === path.join('js', 'walk', 'inside.js')) { if (!s.includes(HIT)) throw new Error('inside.js has changed: no ' + HIT);
    return s.replace(HIT, HIT + ` { const f = V().set(-Math.sin(e.face), 0, -Math.cos(e.face)).transformDirection(m); d.probe = { p: [a.x, a.z], f: [f.x, f.z], blind: !H && !d.at, at: !!d.at, w: o.w, h: o.h, y }; }`); }
  return s;
};


// in the page: the rays behind each opening
const measure = `(async () => {
  const D = window.dbg, I = D.inside, W = D.W, sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 300 && (D.rooms.doors.length < 47 || I.doors.length < D.rooms.doors.length); i++) await sleep(50);
  const walls = W.group.userData.walls || I.walls, three = await import('three'), ray = new three.Raycaster(), o = new three.Vector3(), v = new three.Vector3();
  const ring = id => W.b.filter(b => b.id === id).map(b => b.ring), inPoly = (r, x, y) => { let k = false; for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) { const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
  // the distance from the door's plane to the wall behind it, at s along the door and y up; null: no wall within 6 m
  const behind = (h, s, y) => { o.set(h.x + h.nx * 2.5 + h.nz * s, y, h.z + h.nz * 2.5 - h.nx * s); v.set(-h.nx, 0, -h.nz); ray.set(o, v); ray.far = 8.5; const H = ray.intersectObject(walls, false); if (!H.length) return null; const near = H.find(q => Math.abs(q.distance - 2.5) <= ${MARKS.wall}); return +((near || H.find(q => q.distance > 2.5 - ${MARKS.wall}) || H[0]).distance - 2.5).toFixed(2); };
  return I.doors.map(d => { const h = d.hit, p = d.probe; if (!p) return { id: d.id, n: d.n || '', none: true };
    const dx = h.x - p.p[0], dz = h.z - p.p[1], f = p.f, gap = dx * f[0] + dz * f[1], side = dx * f[1] - dz * f[0], turn = Math.acos(Math.max(-1, Math.min(1, f[0] * h.nx + f[1] * h.nz))) * 180 / Math.PI, half = p.w / 2;
    const at = [-half - .4, -half - .15, -half + .05, -half / 2, 0, half / 2, half - .05, half + .15, half + .4], rows = [p.y + .3, p.y + 1.2, p.y + p.h - .15].map(y => at.map(s => behind(h, s, y)));
    const rs = ring(d.id), q = [p.p[0] - f[0] * .3, p.p[1] - f[1] * .3], inner = rs.some(r => inPoly(r, q[0], -q[1]));      // 0.3 m in from the room's opening, rings in x, north
    return { id: d.id, n: d.n || '', blind: p.blind, at: p.at, w: p.w, x: +h.x.toFixed(2), z: +h.z.toFixed(2), nx: +h.nx.toFixed(3), nz: +h.nz.toFixed(3), room: p.p.map(q => +q.toFixed(2)), turn: +turn.toFixed(1), side: +side.toFixed(2), gap: +gap.toFixed(2), wall: rows, along: at.map(s => +s.toFixed(2)), inner: rs.length ? inner : null };
  });
})()`;

const B = await open({ from: path.resolve(A.from), size: [402, 714], chrome: A.chrome, change }); let L; try {
  await B.go('walk.html?low&debug#xy=30,-100,0&time=13&weather=clear&season=summer'); L = await B.ask(measure);
  const E = B.errors.filter(e => !/roughness/.test(e)); if (E.length) console.log('MESSAGES', E.slice(0, 5).join('\n'));
} finally { await B.close(); }
if (A.id !== 'all') L = L.filter(d => A.id.split(',').includes(d.id));
// what is wrong with a door, in words
const faults = d => { if (d.none) return ['not measured']; const F = []; if (d.blind) F.push('no wall found: put down 1 m out'); if (d.turn > MARKS.turn) F.push(`angle ${d.turn}°`); if (Math.abs(d.side) > MARKS.side) F.push(`beside ${d.side} m`); if (d.gap > MARKS.gap) F.push(`apart ${d.gap} m`); if (d.gap < 0) F.push(`room opening ${-d.gap} m outside the facade`);
  const names = ['frame left +0.4', 'frame left +0.15', 'left edge', 'left', 'middle', 'right', 'right edge', 'frame right +0.15', 'frame right +0.4']; const miss = new Set(); d.wall.forEach(row => row.forEach((q, i) => { if (q === null || Math.abs(q) > MARKS.wall) miss.add(i); }));
  if (miss.size) F.push('no wall behind: ' + [...miss].sort((a, b) => a - b).map(i => names[i] + ' (' + d.wall.map(r => r[i] ?? '–').join('/') + ')').join(', '));
  if (d.inner === false) F.push('room opening more than 0.3 m outside the footprint'); return F; };
console.log('door'.padEnd(40), 'angle', ' beside', '  apart', ' blind', ' wall behind (m, middle row, left to right)');
let bad = 0; for (const d of L) { const F = faults(d); if (F.length) bad++; console.log(`${(d.id + ' ' + d.n).padEnd(40)} ${String(d.turn ?? '').padStart(5)} ${String(d.side ?? '').padStart(7)} ${String(d.gap ?? '').padStart(7)} ${d.blind ? '  yes ' : d.at ? '   at ' : '      '} ${(d.wall?.[1] || []).map(q => q === null ? '  –  ' : String(q).padStart(5)).join(' ')}`); }
console.log(`\n${L.length} doors, ${bad} miss the marks (angle ≤ ${MARKS.turn}°, beside ≤ ${MARKS.side} m, apart 0–${MARKS.gap} m, wall within ${MARKS.wall} m behind):`);
for (const d of L) { const F = faults(d); if (F.length) console.log(`  ${d.id} ${d.n}: ${F.join('; ')}`); }
if (A.out) fs.writeFileSync(A.out, JSON.stringify(L, null, 1));
