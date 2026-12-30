// Renders a comparison clip of tools/audio/measure.html in a Chrome of its own and saves it, for the PI to listen to.
// For development only: walk.html never loads this file.
//
//   node tools/audio/clip.mjs birds      tools/audio/cand/birds-compare.wav (birds as until 2026-12-28, then placed birds)
//   node tools/audio/clip.mjs cars       tools/audio/cand/cars-compare.wav (cars as in V0.37, then from recordings)
//   node tools/audio/clip.mjs round4     prints the round-4 car levels (RUN.round4 in measure.html); round5 the birds'
import fs from 'node:fs'; import path from 'node:path'; import { open, wait, root } from '../perf/browser.js';

const name = process.argv[2], fn = { birds: 'birdsClip', cars: 'carsClip', round4: 'round4', round5: 'round5' }[name]; if (!fn) { console.log('which: birds, cars, round4 or round5'); process.exit(1); }
const b = await open({ dice: true });
try {
  await b.send('Page.navigate', { url: `http://127.0.0.1:${b.port}/tools/audio/measure.html` });
  for (let i = 0; i < 100 && !(await b.ask('!!window.RUN').catch(() => false)); i++) await wait(.2);
  if (name.startsWith('round')) { await b.ask(`RUN.${fn}()`); console.log(JSON.stringify(await b.ask('window.RESULT'), null, 1)); if (b.errors.length) console.log('page errors:', b.errors); process.exit(0); }
  const r = await b.ask(`RUN.${fn}()`), buf = b.posts.get(`${name}-compare.wav`); if (!buf) throw new Error('no clip came back');
  const out = path.join(root, 'tools/audio/cand', `${name}-compare.wav`); fs.writeFileSync(out, buf); console.log(out, buf.length, 'bytes', JSON.stringify(r));
  if (b.errors.length) console.log('page errors:', b.errors);
} finally { await b.close(); }
