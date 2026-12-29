// The floor plans of the small map, traced ahead: which cells of a room are floor, furniture or shut, and how high they lie. js/walk/plan.js reads them.
//   node tools/plans.mjs            after every change to a room: walls, furniture, doors, stairs. Writes data/walk/plans/<room>.json
//   node tools/plans.mjs --check    changes nothing; says whether the files still fit (exit code 1 when one does not)
// Both the phone's and the computer's furniture are traced; a file holds one plan when they agree and two when they do not.
import fs from 'node:fs'; import path from 'node:path'; import { open, root } from './perf/browser.js';
const dir = path.join(root, 'data/walk/plans'), check = process.argv.includes('--check');
// the page finds no files, so it traces
const first = `{ const get = window.fetch; window.fetch = (u, o) => /data\\/walk\\/plans\\//.test(u.url || u) ? Promise.resolve(new Response('', { status: 404 })) : get(u, o); }`;
const trace = `(async () => { const D = dbg, P = await import('./js/walk/plan.js'), out = {}; D.R.setAnimationLoop(null); for (const id of [...new Set(D.rooms.doors.map(d => d.id))]) {
  D.goIn(D.rooms.doors.find(d => d.id === id)); const R = D.rooms.now, S = D.sheetOf(R); for (let i = 0; !S.ready; i++) { if (i > 4000) throw new Error(id + ': the plan is not done'); await new Promise(r => setTimeout(r)); P.turn(200); }
  const g = S.sheet[0].cells, floors = []; for (let l = 0; l < S.sheet.length; l++) { const { L, y } = S.sheet[l].cells, of = new Map(), kinds = [], runs = []; let last = -1; for (let n = 0; n < L.length; n++) { const v = L[n] ? y[n] : 0, k = L[n] + ' ' + v; let q = of.get(k); if (q === undefined) { of.set(k, q = kinds.length); let s = v; for (let d = 1; d < 10; d++) if (Math.fround(+v.toPrecision(d)) === v) { s = +v.toPrecision(d); break; } kinds.push([L[n], s]); } if (q === last) runs[runs.length - 1]++; else runs.push(last = q, 1); } floors.push({ kinds, runs }); }
  out[id] = { x0: S.x0, z0: S.z0, w: g.w, h: g.h, floors }; D.goOut(); } return JSON.stringify(out); })()`;
const all = async q => { const B = await open({ size: [402, 714], first }); try { await B.go(`walk.html?${q}&debug&nostalls#xy=30,318,0&weather=clear`); await B.ask(`new Promise(r => { const t = setInterval(() => { if (dbg.rooms.doors.length > 40) { clearInterval(t); r(); } }, 300); })`); return JSON.parse(await B.ask(trace)); } finally { await B.close(); } };
const [low, high] = await Promise.all([all('low'), all('high')]); let old = 0, sum = 0; fs.mkdirSync(dir, { recursive: true });
for (const id of Object.keys(high)) {
  const same = JSON.stringify(low[id]) === JSON.stringify(high[id]), text = JSON.stringify(same ? { any: high[id] } : { low: low[id], any: high[id] }) + '\n', f = path.join(dir, `${id}.json`), was = fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text; sum += text.length; if (!was) old++;
  console.log(`${id}: ${(text.length / 1024).toFixed(1)} KB, ${high[id].floors.length} storeys${same ? '' : ', phone and computer differ'}${was ? '' : check ? ': OLD' : ': written'}`); if (!check) fs.writeFileSync(f, text);
}
for (const f of fs.readdirSync(dir)) if (!high[f.replace('.json', '')]) { old++; console.log(`${f}: no such room`); if (!check) fs.unlinkSync(path.join(dir, f)); }
console.log(`${(sum / 1024).toFixed(0)} KB in all; ${check ? old ? `${old} OLD: run node tools/plans.mjs` : 'all of them fit' : `${old} changed`}`); if (check && old) process.exit(1);
