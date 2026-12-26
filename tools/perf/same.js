// Do two versions of the campus give the same picture? Both are drawn with the same dice and the same clock, frame by frame, so that
// people, cars and clouds stand alike, and are then compared pixel by pixel. For development only: walk.html never loads this file.
//
//   node tools/perf/same.js --before <folder with the other version> --out <folder for pictures>
//   --view quad-shade,cherry-front     --sky day,dusk,night,rain     --frames 60     --turn 90 (degrees turned at once, two frames before the picture)     --room setzer (from inside)     --hide people
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { parseArgs } from 'node:util'; import { open, root } from './browser.js';
const { values: A } = parseArgs({ options: { before: { type: 'string' }, after: { type: 'string', default: root }, out: { type: 'string', default: 'same' }, view: { type: 'string' }, sky: { type: 'string', default: 'day' }, frames: { type: 'string', default: '60' }, turn: { type: 'string', default: '0' }, low: { type: 'boolean' }, hide: { type: 'string', default: '' }, room: { type: 'string', default: '' } } });
const views = JSON.parse(fs.readFileSync(new URL('./views.json', import.meta.url), 'utf8')).views.filter(v => !A.view || A.view.split(',').includes(v.id)), SKY = { day: null, dusk: 'time=20.1&weather=clear', night: 'time=22.5&weather=clear', rain: 'time=14&weather=rain' }; fs.mkdirSync(A.out, { recursive: true });

// the page draws only when it is told to, and knows what is still being loaded
const first = `(() => { const Q = []; window.requestAnimationFrame = f => { Q.push(f); return Q.length; }; window.cancelAnimationFrame = () => {}; window.going = 0; const F = window.fetch; window.fetch = (...a) => { going++; return F(...a).finally(() => setTimeout(() => going--, 5)); };
  window.step = async ms => { dice(ms * 7 | 0); const L = Q.splice(0); for (const f of L) f(ms); for (let k = 0, calm = 0; k < 400 && calm < 2; k++) { await new Promise(r => setTimeout(r, 4)); calm = going ? 0 : calm + 1; } }; })();`;
// the dice start afresh at fixed places of the start, as what is loaded side by side arrives in any order
let k = 1; const change = (f, s) => { if (f !== path.join('js', 'walk', 'main.js')) return s; for (const w of ['W = new World(data', 'W.buildTrees(trees, wood);', 'bridges = new Bridges(W);', 'traffic = new Traffic(W', 'shelters = new Shelters(W', 'life = new Life(W', 'crowd = new Crowd(W', 'active = new Active(W', 'rooms = new Rooms(W']) { if (!s.includes(w)) throw new Error('main.js has changed: ' + w); s = s.replace(w, `dice(${k++ % 9 + 1}); ${w}`); } return s; };
const dress = `for (const d of dbg.rooms.doors) if (!d.diced) { d.diced = true; const m = d.make; let h = 7; for (const c of d.id) h = h * 31 + c.charCodeAt() | 0; d.make = (...a) => { dice(h); return m(...a); }; }`;

async function shoot(from) {
  const B = await open({ from, change, first }), out = {}; try {
    for (const v of views) for (const sky of A.sky.split(',')) {
      let url = v.url; if (SKY[sky]) url = url.replace(/time=[\d.]+&weather=\w+/, SKY[sky]); if (A.low) url = url.replace('?high', '?low');
      await B.go(url); await B.ask(`(async () => { ${dress} const st = dbg.st; st.test = true; st.pitch = ${(v.pitch || 0) * Math.PI / 180}; st.t0 = undefined; let t = 100000;
        for (let i = 0; i < 400 && dbg.rooms.doors.length < 47; i++) await new Promise(r => setTimeout(r, 50)); ${dress} for (let i = 0; i < 200 && Object.keys(dbg.rooms.made).length < 11; i++) { for (const d of dbg.rooms.doors) if (!dbg.rooms.made[d.key || d.id]) { dbg.rooms.build(d, dbg.me.id, false); break; } }
        for (let i = 0; i < ${+A.frames}; i++) await step(t += 33); const hide = ${JSON.stringify(A.hide)}; if (hide.includes('people')) for (const c of dbg.crowd.L) c.p.root.traverse(o => o.layers.disableAll()); if ('${A.room}') { dbg.goIn(dbg.rooms.doors.find(d => d.id === '${A.room}')); for (let i = 0; i < 6; i++) await step(t += 33); }
        st.yaw += ${+A.turn * Math.PI / 180}; st.face = st.yaw + Math.PI; st.dist = st.zoom; await step(t += 33); await step(t += 33);
        const c = document.createElement('canvas'), V = dbg.R.domElement, real = dbg.R.setAnimationLoop; c.width = V.width; c.height = V.height; const gl = dbg.R.getContext(), n = [0, 0], T = (m, c, k = 1) => { n[0]++; n[1] += m === gl.TRIANGLES ? c / 3 * k : m === gl.TRIANGLE_STRIP ? Math.max(0, c - 2) * k : 0; }; for (const [name, f] of [['drawArrays', a => T(a[0], a[2])], ['drawElements', a => T(a[0], a[1])], ['drawArraysInstanced', a => T(a[0], a[2], a[3])], ['drawElementsInstanced', a => T(a[0], a[1], a[4])]]) { const real = gl[name]; gl[name] = function (...a) { f(a); return real.apply(gl, a); }; }
        dice(5); dbg.frame(t += 33); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(V, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i * 5e5 < d.length; i++) await fetch('/raw' + i, { method: 'POST', body: d.slice(i * 5e5, (i + 1) * 5e5) }); return [c.width, c.height, ...n]; })()`).then(([w, h, calls, tris]) => { out[`${v.id} ${sky}`] = { w, h, calls, tris, d: Buffer.concat(Array.from({ length: Math.ceil(w * h * 4 / 5e5) }, (_, i) => B.posts.get('raw' + i))), errors: [...new Set(B.errors)] }; });
    }
  } catch (e) { console.error(from, e.message.slice(0, 600)); throw e; } finally { await B.close(); } return out;
}
function png(w, h, d) { const rows = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) rows[y * (w * 3 + 1) + 1 + x * 3 + c] = d[(y * w + x) * 4 + c]; const part = (t, b) => { const L = Buffer.alloc(4), T = Buffer.concat([Buffer.from(t), b]), C = Buffer.alloc(4); L.writeUInt32BE(b.length); C.writeUInt32BE(zlib.crc32(T)); return Buffer.concat([L, T, C]); }, H = Buffer.alloc(13); H.writeUInt32BE(w); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', H), part('IDAT', zlib.deflateSync(rows, { level: 3 })), part('IEND', Buffer.alloc(0))]); }

const [a, b] = await Promise.all([shoot(path.resolve(A.before)), shoot(path.resolve(A.after))]);
for (const id in a) {
  const p = a[id], q = b[id], n = p.w * p.h, D = Buffer.alloc(n * 4); let any = 0, seen = 0, most = 0, sum = 0; for (let i = 0; i < n; i++) { const e = Math.max(Math.abs(p.d[4 * i] - q.d[4 * i]), Math.abs(p.d[4 * i + 1] - q.d[4 * i + 1]), Math.abs(p.d[4 * i + 2] - q.d[4 * i + 2])); if (e) any++; if (e > 8) seen++; if (e > most) most = e; sum += e; D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = Math.min(255, e * 8); }
  const name = id.replace(' ', '-'); fs.writeFileSync(path.join(A.out, `${name} before.png`), png(p.w, p.h, p.d)); fs.writeFileSync(path.join(A.out, `${name} after.png`), png(q.w, q.h, q.d)); if (any) fs.writeFileSync(path.join(A.out, `${name} difference.png`), png(p.w, p.h, D));
  console.log(`${id}: ${any ? `${(any / n * 100).toFixed(3)}% of the pixels differ, ${(seen / n * 100).toFixed(3)}% by more than 8 of 255, largest ${most}, mean ${(sum / n).toFixed(4)}` : 'identical'}; calls ${p.calls} > ${q.calls}, M ${(p.tris / 1e6).toFixed(2)} > ${(q.tris / 1e6).toFixed(2)}${q.errors.filter(e => !p.errors.includes(e)).map(e => '\n  NEW message: ' + e.split('\n')[0]).join('')}`);
}
process.exit(0);
