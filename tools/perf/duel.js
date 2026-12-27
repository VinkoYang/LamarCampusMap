// Two versions of the campus side by side, in the background: each draws for a few seconds in turn, as fast as it can, while the other
// rests, so that whatever else the computer does hits both. Good for telling after every step whether it helped; the numbers that count
// come from perf.js, in a real window. For development only: walk.html never loads this file.
//
//   node tools/perf/duel.js --before <folder with the other version> [--view a,b] [--rounds 4] [--secs 3] [--low] [--out file.json]
import fs from 'node:fs'; import path from 'node:path'; import { parseArgs } from 'node:util'; import { open, root, wait } from './browser.js';
const { values: A } = parseArgs({ options: { before: { type: 'string' }, after: { type: 'string', default: root }, view: { type: 'string' }, rounds: { type: 'string', default: '4' }, secs: { type: 'string', default: '3' }, low: { type: 'boolean' }, out: { type: 'string' } } });
const views = JSON.parse(fs.readFileSync(new URL('./views.json', import.meta.url), 'utf8')).views.filter(v => !A.view || A.view.split(',').includes(v.id)), med = L => [...L].sort((a, b) => a - b)[L.length >> 1], more = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
const page = () => { const D = dbg, gl = D.R.getContext(), n = { c: 0, t: 0 }; const T = (m, c, k = 1) => { n.c++; if (m === gl.TRIANGLES) n.t += c / 3 * k; else if (m === gl.TRIANGLE_STRIP) n.t += Math.max(0, c - 2) * k; }; for (const [name, f] of [['drawArrays', a => T(a[0], a[2])], ['drawElements', a => T(a[0], a[1])], ['drawRangeElements', a => T(a[0], a[3])], ['drawArraysInstanced', a => T(a[0], a[2], a[3])], ['drawElementsInstanced', a => T(a[0], a[1], a[4])]]) { const real = gl[name]; gl[name] = function (...a) { f(a); return real.apply(gl, a); }; }
  const med = L => L.sort((a, b) => a - b)[L.length >> 1]; window.rest = () => D.R.setAnimationLoop(null); window.run = s => new Promise(done => { const work = [], C = [], Q = []; let t0 = 0, k = 0; D.R.setAnimationLoop(ms => { const t = performance.now(); if (++k === 12) t0 = t; n.c = n.t = 0; D.frame(ms); if (k > 12) { work.push(performance.now() - t); C.push(n.c); Q.push(n.t); } if (t0 && t - t0 > s * 1000) { D.R.setAnimationLoop(null); done({ fps: (k - 12) / (t - t0) * 1000, script: med(work), calls: med(C), tris: med(Q) }); } }); }); };
const from = [path.resolve(A.before), path.resolve(A.after)], B = await Promise.all(from.map(from => open({ from, more }))), all = {};
// now and then a Chrome in the background never opens its page at all, not one line of it runs: then a fresh one takes its place
const go = async (i, url) => { for (let k = 0; ; k++) try { return await B[i].go(url); } catch (e) { if (!e.mute || k > 1) throw e; console.log('  (Chrome did not answer: started again)'); await B[i].close(); B[i] = await open({ from: from[i], more }); } };
try {
  for (const v of views) {
    const url = A.low ? v.url.replace('?high', '?low') : v.url;
    for (const i of [0, 1]) { await go(i, url); await B[i].ask(`(async () => { const st = dbg.st; st.test = true; st.pitch = ${(v.pitch || 0) * Math.PI / 180}; for (let i = 0; i < 60 && dbg.rooms.doors.length < 47; i++) await new Promise(r => setTimeout(r, 50)); ${A.low ? '' : 'for (let i = 0; i < 20; i++) { const d = dbg.rooms.doors.find(d => !dbg.rooms.made[d.key || d.id]); if (!d) break; dbg.rooms.build(d, dbg.me.id, false); }'} (${page})(); await new Promise(r => setTimeout(r, 6000)); rest(); })()`); }
    const R = [[], []]; for (let k = 0; k < +A.rounds; k++) for (const i of k % 2 ? [1, 0] : [0, 1]) { R[i].push(await B[i].ask(`run(${+A.secs})`)); await wait(.15); }
    // script time by itself: with a small picture the graphics chip never makes the page wait
    for (const b of B) await b.ask(`{ const D = dbg, R = D.R; R.setPixelRatio(.25); D.post?.size(innerWidth, innerHeight, .25); 0 }`); for (let k = 0; k < +A.rounds; k++) for (const i of k % 2 ? [1, 0] : [0, 1]) { R[i][k].script = (await B[i].ask(`run(2)`)).script; await wait(.1); }
    const m = R.map(L => Object.fromEntries(['fps', 'script', 'calls', 'tris'].map(k => [k, med(L.map(q => q[k]))]))), ms = R[0].map((q, i) => 1000 / q.fps - 1000 / R[1][i].fps); all[v.id] = { rounds: R, errors: B.map(b => [...new Set(b.errors)]) };
    console.log(`${v.id.padEnd(15)} fps ${m[0].fps.toFixed(1)} > ${m[1].fps.toFixed(1)} (${med(ms).toFixed(1)} ms saved, rounds ${ms.map(x => x.toFixed(1)).join(' ')})  script ${m[0].script.toFixed(2)} > ${m[1].script.toFixed(2)}  calls ${m[0].calls} > ${m[1].calls}  M ${(m[0].tris / 1e6).toFixed(2)} > ${(m[1].tris / 1e6).toFixed(2)}`); for (const e of new Set(B[1].errors)) if (!B[0].errors.includes(e)) console.log('  NEW message: ' + e.split('\n')[0]);
  }
} finally { await Promise.all(B.map(b => b.close())); if (A.out) fs.writeFileSync(A.out, JSON.stringify(all)); }
process.exit(0);
