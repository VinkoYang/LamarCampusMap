// How large is every file that you wait for on the start page? Opens the campus once as a phone and once as a computer and writes js/walk/loadsize.js, which the button there counts with.
//   node tools/loadsize.mjs            before every release, after the last change to a file that is loaded at the start
//   node tools/loadsize.mjs --check    changes nothing; says whether the list still fits (exit code 1 when it does not)
// A file counts as the server sends it: GitHub Pages packs everything but pictures and sound. Of the people only the one you walk as is waited for.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'; import { open, root } from './perf/browser.js';
const out = path.join(root, 'js/walk/loadsize.js'), SELF = 'js/walk/loadsize.js', sizes = f => { const s = fs.readFileSync(path.join(root, f)); return [/\.(webp|png|jpg|mp3)$/.test(f) ? s.length : zlib.gzipSync(s).length, s.length]; };
const list = async q => {
  const B = await open({ size: [402, 714] }); try { await B.go(`walk.html?${q}&debug&nostalls#xy=0,0`);
    const L = await B.ask(`(() => { const end = performance.getEntriesByName('at-crowd')[0].startTime, base = new URL('.', location.href).href; return performance.getEntriesByType('resource').filter(e => e.name.startsWith(base) && e.responseEnd <= end && e.startTime < end).map(e => decodeURIComponent(e.name.slice(base.length).split('?')[0])); })()`);
    return [...new Set(L)].filter(f => f !== SELF).sort(); } finally { await B.close(); }
};
const [low, high] = await Promise.all([list('low'), list('high')]), S = { low: Object.fromEntries(low.map(f => [f, sizes(f)])), high: Object.fromEntries(high.map(f => [f, sizes(f)])) }, id = createHash('sha1').update(JSON.stringify(S)).digest('hex').slice(0, 10);
const text = `// Written by tools/loadsize.mjs, not by hand: for every file you wait for on the start page, its bytes as sent and as they are.\nwindow.loadSize = ${JSON.stringify({ id, ...S })};\n`, mb = o => (Object.values(o).reduce((a, f) => a + f[0], 0) / 1e6).toFixed(2);
console.log(`phone: ${low.length} files, ${mb(S.low)} MB; computer: ${high.length} files, ${mb(S.high)} MB`);
if (process.argv.includes('--check')) { const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === text; console.log(same ? 'js/walk/loadsize.js is right' : 'js/walk/loadsize.js is OLD: run node tools/loadsize.mjs'); process.exit(same ? 0 : 1); } fs.writeFileSync(out, text);
