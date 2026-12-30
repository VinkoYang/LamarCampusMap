// Which work stops the picture? Runs the recorder of js/walk/stalls.js on a phone-sized page.
//   node tools/perf/stalls.js --proof     makes stops of a known cause and looks whether the recorder names them
//   node tools/perf/stalls.js --walk      walks past the buildings, goes in and out, opens a photo, changes hour and season; --slow 4: a processor four times slower
//   node tools/perf/stalls.js --test      the Speed test itself, and that nothing of the recorder is left afterwards
//   --from <folder>  --shot <png>         a window that really draws: --window
import { parseArgs } from 'node:util'; import fs from 'node:fs'; import path from 'node:path'; import { open, root, wait } from './browser.js';
const { values: A } = parseArgs({ options: { from: { type: 'string', default: root }, proof: { type: 'boolean' }, walk: { type: 'boolean' }, test: { type: 'boolean' }, slow: { type: 'string', default: '1' }, shot: { type: 'string' }, part: { type: 'string', default: 'all' } } });
const B = await open({ from: path.resolve(A.from), size: [402, 714] }), { ask, send, go } = B; let bad = 0;
const shot = async n => { if (A.shot) fs.writeFileSync(`${A.shot}${n}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }, all = () => ask('JSON.stringify(dbg.stalls.list)').then(JSON.parse);
const url = (at, more = '') => `walk.html?low&debug${more}#xy=${at},0&time=12&weather=clear`;
try {
  if (A.proof) {
    await go(url('30,318')); await wait(6);
    const CASES = [
      ['script', 'a busy script', `{ const e = performance.now() + 500; const f = dbg.crowd.update; dbg.crowd.update = function (...a) { dbg.crowd.update = f; while (performance.now() < e + 0) ; return f.apply(this, a); }; }`],
      ['browser', 'work outside every piece that is timed', `setTimeout(() => { const e = performance.now() + 500; while (performance.now() < e) ; }, 5)`],
      ['nobody', 'no picture asked for', `{ const R = dbg.R, F = requestAnimationFrame; window.requestAnimationFrame = f => { window.requestAnimationFrame = F; return setTimeout(() => F(f), 500); }; }`],
      ['chip', 'a chip with a long list of work', `{ const g = dbg.R.getContext(), c = 0; const s = (t, x) => { const o = g.createShader(t); g.shaderSource(o, x); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, s(g.VERTEX_SHADER, '#version 300 es\\nvoid main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(q, 0., 1.); }')); g.attachShader(p, s(g.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; out vec4 o; uniform int n; void main(){ float a = gl_FragCoord.x; for (int i = 0; i < n; i++) a = sin(a * 1.3 + float(i)); o = vec4(a * 1e-9); }')); g.linkProgram(p); const f = dbg.crowd.update; dbg.crowd.update = function (...a) { dbg.crowd.update = f; const was = g.getParameter(g.CURRENT_PROGRAM), va = g.getParameter(g.VERTEX_ARRAY_BINDING); g.useProgram(p); g.bindVertexArray(null); g.uniform1i(g.getUniformLocation(p, 'n'), window.HARD || 40000); for (let i = 0; i < 12; i++) g.drawArrays(g.TRIANGLE_STRIP, 0, 3); g.useProgram(was); g.bindVertexArray(va); return f.apply(this, a); }; }`]
    ];
    for (const [want, what, code] of CASES) { const n = (await all()).length; await ask(`(() => { ${code} })()`); await wait(4); const L = (await all()).slice(n), s = L.sort((a, b) => b.gap - a.gap)[0], ok = s?.why === want; if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}: ${s ? `${s.gap} ms, ${s.why}; script ${s.script}, browser ${s.browser}, chip ${s.chip}; ${s.jobs.join(', ')}` : 'no stop'}`); }
    await ask(`document.getElementById('stops').click()`); await shot('proof');
  }
  if (A.walk) {
    await go(url('-64.3,156.6')); if (+A.slow > 1) await send('Emulation.setCPUThrottlingRate', { rate: +A.slow });
    const say = async (what, code, s) => { const n = (await all()).length; await ask(`(async () => { ${code} })()`); await wait(s); for (const x of (await all()).slice(n)) console.log(`${what} | ${x.gap} ms ${x.why} (script ${x.script}, browser ${x.browser}, chip ${x.chip}) ${x.where} | ${x.jobs.join(', ')} | ${x.handed.join('; ')} | ${x.under.join(', ')} | ${x.files.slice(0, 3).join(', ')}${x.sweep ? ' | swept' : ''}`); };
    if (A.part !== 'rest') {
      await say('stand', '', 4); const ids = await ask(`[...new Set(dbg.rooms.doors.map(d => d.id))].filter(i => dbg.places.has(i))`);
      for (const id of ids) { await say(`to ${id}`, `{ const d = dbg.rooms.doors.find(d => d.id === '${id}' && d.hit); if (d) { const h = d.hit; dbg.st.p.set(h.x + h.nx * 18, 0, h.z + h.nz * 18); dbg.st.p.y = dbg.W.stand(dbg.st.p.x, dbg.st.p.z); dbg.st.yaw = Math.atan2(h.nx, h.nz); dbg.st.stick = [0, -.5]; } }`, 5); }
    }
    if (A.part !== 'doors') {
      await say('start', '', 3); await say('go in', `dbg.st.stick = [0, 0]; dbg.goIn(dbg.rooms.doors.find(d => d.id === 'cherry-engineering'))`, 4); await say('go out', 'dbg.goOut()', 4); await say('go in again', `dbg.goIn(dbg.rooms.doors.find(d => d.id === 'mary-john-gray-library'))`, 4); await say('go out', 'dbg.goOut()', 4);
      for (const h of [19.6, 22, 12]) await say(`hour ${h}`, `dbg.setTime(${h})`, 3); await say('winter', 'dbg.season(3)', 3); await say('back', 'dbg.season(1)', 3); await say('rain', `dbg.sky.to('rain', 1)`, 4); await say('clear', `dbg.sky.to('clear', 1)`, 3);
      await say('run', `dbg.st.sprint = true; dbg.st.stick = [0, -1]; const t = setInterval(() => { dbg.st.yaw += .5; }, 1500); setTimeout(() => clearInterval(t), 11000)`, 12);
    }
    console.log(await ask('dbg.stalls.text()')); await ask(`document.getElementById('stops').click()`); await shot('walk');
  }
  if (A.test) {
    await go(url('30,318', '&nostalls&test')); for (let i = 0; i < 120 && !(await ask(`/Tap it to close|background/.test(document.getElementById('speed-box')?.textContent || '')`)); i++) await wait(1);
    console.log(await ask(`document.getElementById('speed-box').textContent`)); console.log('left behind:', await ask(`JSON.stringify([Object.hasOwn(dbg.R.getContext(), 'texImage2D'), Object.hasOwn(dbg.crowd, 'update'), !!document.getElementById('stops')])`)); await shot('test');
  }
  const E = [...new Set(B.errors)]; if (E.length) console.log('console:', E.slice(0, 4).join('\n'));
} finally { await B.close(); } process.exit(bad ? 1 : 0);
