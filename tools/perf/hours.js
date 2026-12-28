// Does the campus go on being drawn at every hour, in every weather and season? On a phone the page's copy of what never changes is dropped; anything
// that does change after all stops the picture for good.
//   node tools/perf/hours.js        --from <folder>
import { parseArgs } from 'node:util'; import path from 'node:path'; import { open, root } from './browser.js';
const { values: A } = parseArgs({ options: { from: { type: 'string', default: root } } }), jobs = []; let bad = 0, n = 0;
for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const hour of [6.5, 12, 19.5, 22]) for (const w of [0, 1]) jobs.push([season, hour, w ? ['rain', 'snow', 'storm', 'fog'][n++ % 4] : 'clear']);
const one = async () => { const B = await open({ from: path.resolve(A.from), size: [402, 714] }); try { for (let j; (j = jobs.shift());) { const [season, hour, weather] = j; await B.go(`walk.html?low&debug#xy=30,318,0&time=${hour}&weather=${weather}&season=${season}`); 
  const r = await B.ask(`(async () => { const D = dbg, L = new Set(); let t = performance.now() + 1e5; D.R.setAnimationLoop(null); for (const [x, y] of [[30, 318], [-90, 220], [-168, -440], [120, 100], [-20, 540]]) { try { D.see(x, y, 1.65, 0, 0); } catch (e) { L.add(e.message.slice(0, 90)); } for (let i = 0; i < 25; i++) { try { D.frame(t += 40); } catch (e) { L.add(e.message.slice(0, 90)); } if (i % 6 === 0) await new Promise(r => setTimeout(r, 1)); } } return [...L]; })()`), E = [...new Set([...r, ...B.errors.filter(e => /Error/.test(e)).map(e => e.slice(0, 110))])]; if (E.length) { bad++; console.log(`${season} ${hour} h ${weather}: ${E[0]}`); } } } finally { await B.close(); } };
await Promise.all([one(), one(), one(), one()]); console.log(`${bad} of 32 stop`); process.exit(bad ? 1 : 0);
