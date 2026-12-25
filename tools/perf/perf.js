// Baseline measurements of the 3D campus. For development only: walk.html never loads this file.
//
//   node tools/perf/perf.js                          every view in views.json, three runs each (about an hour)
//   node tools/perf/perf.js --view quad-shade --runs 1
//   node tools/perf/perf.js --shots                  one picture of every view instead of numbers
//
// Under Node (22.7 or later) it serves the repository, opens Chrome in a window of its own and starts measure() in the page.
// In a page that is already open with ?high&debug, paste into the console:
//   (await import('./tools/perf/perf.js')).measure().then(r => console.log(JSON.stringify(r)))
// How to read the numbers: README.md, section "Performance baseline".

const wait = s => new Promise(r => setTimeout(r, s * 1000)), round = (x, n = 2) => +x.toFixed(n);
const sorted = L => [...L].sort((a, b) => a - b), at = (S, q) => S.length ? S[Math.min(S.length - 1, Math.floor(S.length * q))] : 0;

// ── in the page ──

// Counts what WebGL itself is asked to draw. renderer.info cannot be used for this: it starts again at every render() call.
function counter(gl) {
  const n = { calls: 0, tris: 0, parts: 0 }, undo = [];
  const tri = (mode, count, times = 1) => { n.tris += (mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, count - 2) : 0) * times; };
  const wrap = (o, name, note) => { const f = o?.[name]; if (!f) return; o[name] = function (...a) { n.calls++; note(a); return f.apply(o, a); }; undo.push(() => { delete o[name]; if (o[name] !== f) o[name] = f; }); };
  wrap(gl, 'drawArrays', a => { n.parts++; tri(a[0], a[2]); });
  wrap(gl, 'drawElements', a => { n.parts++; tri(a[0], a[1]); });
  wrap(gl, 'drawRangeElements', a => { n.parts++; tri(a[0], a[3]); });
  wrap(gl, 'drawArraysInstanced', a => { n.parts++; tri(a[0], a[2], a[3]); });
  wrap(gl, 'drawElementsInstanced', a => { n.parts++; tri(a[0], a[1], a[4]); });
  // one multi-draw is one call; "parts" adds up the draws packed into it
  const many = (mode, L, from, k, T, tf) => { n.parts += k; for (let i = 0; i < k; i++) tri(mode, L[from + i], T ? T[tf + i] : 1); };
  const x = gl.getExtension('WEBGL_multi_draw');
  wrap(x, 'multiDrawArraysWEBGL', a => many(a[0], a[3], a[4], a[5]));
  wrap(x, 'multiDrawElementsWEBGL', a => many(a[0], a[1], a[2], a[6]));
  wrap(x, 'multiDrawArraysInstancedWEBGL', a => many(a[0], a[3], a[4], a[7], a[5], a[6]));
  wrap(x, 'multiDrawElementsInstancedWEBGL', a => many(a[0], a[1], a[2], a[8], a[6], a[7]));
  return { n, undo: () => undo.forEach(f => f()) };
}

// view: an entry of views.json (only pitch and walk are used). warm, len: seconds. extra: written into the result as it is
export async function measure({ view = {}, warm = 30, len = 60, extra = {} } = {}) {
  const D = window.dbg; if (!D) throw new Error('Open walk.html with ?high&debug');
  while (!D.st.playing || !performance.getEntriesByName('ready').length) await wait(.2);
  const { st, R } = D, gl = R.getContext(), G = counter(gl), n = G.n, home = { x: st.p.x, z: st.p.z, yaw: st.yaw }, away = { hidden: 0, blurred: 0 }; let running = false, o = null, last = 0, probe = null;
  const hid = () => { if (document.hidden && running) away.hidden++; }, blur = () => { if (running) away.blurred++; }; document.addEventListener('visibilitychange', hid); addEventListener('blur', blur);
  const picture = () => ({ pixelRatio: R.getPixelRatio(), post: !!D.post, people: D.crowd.want, hour: round(D.sky.hour, 4), weather: D.sky.name, season: st.year, rooms: Object.keys(D.rooms.made).length });
  const place = () => { D.land(home.x, home.z, home.yaw); st.pitch = (view.pitch || 0) * Math.PI / 180; st.stick = [0, 0]; };

  // walking: towards one point after another, there and back, always at the walking pace of the page
  const W = view.walk || [], way = { i: 0, dir: 1, metres: 0, stuck: 0, t: 0, x: 0, z: 0, ax: 0, az: 0, d: 0 };
  function steer(dt) {
    const [e, no] = W[way.i], dx = e - st.p.x, dz = -no - st.p.z, d = Math.hypot(dx, dz), next = () => { if (W.length < 2) return; if (!W[way.i + way.dir]) way.dir *= -1; way.i += way.dir; };
    const want = Math.atan2(-dx, -dz), turn = Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw)); st.yaw += Math.max(-1.6 * dt, Math.min(1.6 * dt, turn)); st.stick = Math.abs(turn) > 1.2 ? [0, 0] : [0, -.9];
    way.metres += Math.hypot(st.p.x - way.x, st.p.z - way.z); way.d = Math.max(way.d, Math.hypot(st.p.x - way.ax, st.p.z - way.az)); way.x = st.p.x; way.z = st.p.z;
    if ((way.t += dt) > 3) { if (way.d < .6) { way.stuck++; next(); } way.t = way.d = 0; way.ax = st.p.x; way.az = st.p.z; }      // trembling against a wall covers metres too, but gets nowhere
    if (d < 1.5) next();
  }
  // one frame, noting what renderer.info says after each render() call in it, next to what WebGL was really asked for
  function look(ms) { const real = R.render, perRender = []; R.render = function (...a) { real.apply(R, a); perRender.push(R.info.render.calls); }; try { D.frame(ms); } finally { R.render = real; } probe({ perRender, afterFrame: R.info.render.calls, webgl: n.calls }); probe = null; }
  R.setAnimationLoop(ms => {
    const gap = last ? ms - last : 0; last = ms; if (o?.walk && gap) steer(Math.min(.05, gap / 1000));
    n.calls = n.tris = n.parts = 0; if (probe) { look(ms); return; }
    const t = performance.now(); D.frame(ms); const work = performance.now() - t;
    if (o && gap) { o.gaps.push(gap); o.t += gap / 1000; o.work.push(work); o.calls.push(n.calls); o.tris.push(n.tris); o.parts.push(n.parts); }
  });
  const part = async (seconds, walk) => {
    place(); await wait(3); way.x = way.ax = st.p.x; way.z = way.az = st.p.z; o = { t: 0, gaps: [], work: [], calls: [], tris: [], parts: [], walk }; const q = o; running = true;
    const end = performance.now() + seconds * 3000; while (q.t < seconds) { if (document.hidden || performance.now() > end) throw new Error('The page is not being drawn: it is hidden, or the screen is off or locked'); await wait(.05); } o = null; running = false; st.stick = [0, 0]; if (D.orbs?.on || D.rooms.now) throw new Error('The walk led into a 360 photo or a building');
    const g = sorted(q.gaps), w = sorted(q.work), c = sorted(q.calls), t = sorted(q.tris);
    return { seconds: round(q.t), frames: g.length, fps: round(g.length / q.t), frameMs: { median: round(at(g, .5)), p95: round(at(g, .95)), p99: round(at(g, .99)), max: round(g.at(-1)) }, scriptMs: { median: round(at(w, .5)), p95: round(at(w, .95)), max: round(w.at(-1)) },
      drawCalls: { median: at(c, .5), max: c.at(-1) }, drawParts: at(sorted(q.parts), .5), triangles: { median: Math.round(at(t, .5)), max: Math.round(t.at(-1)) }, ...(walk ? { metres: round(way.metres, 1), stuck: way.stuck } : {}) };
  };
  try {
    place(); st.test = false; const fresh = picture(); await wait(warm);
    st.test = true;      // from here on the page neither lowers its own picture quality nor builds rooms in the background
    if (D.orbs?.on) throw new Error('Inside a 360 photo: the campus rests there. Stand 3 m or more from the photo orbs');
    const start = picture(), info = await Promise.race([new Promise(r => { probe = r; }), wait(10).then(() => { throw new Error('The page is not being drawn: it is hidden, or the screen is off or locked'); })]);
    const stand = await part(len, false), walk = W.length ? await part(len, true) : null, end = picture();
    // a page that ran slowly while warming up has taken pixels, effects or people away: such numbers look better than they are
    const full = [start, end].every(q => q.pixelRatio === Math.min(devicePixelRatio, 1.75) && q.post && q.people >= fresh.people);
    const x = gl.getExtension('WEBGL_debug_renderer_info'), { VERSIONS } = await import(new URL('../../js/walk/versions.js', import.meta.url));
    return { view: view.id || location.hash.slice(1), ...extra, date: new Date().toISOString(), version: VERSIONS[0][0], url: location.pathname.split('/').pop() + location.search + location.hash, valid: !away.hidden && !document.hidden && full, fullQuality: full, away, warm, stand, walk,
      canvas: [gl.drawingBufferWidth, gl.drawingBufferHeight], window: [innerWidth, innerHeight], devicePixelRatio, pixelRatio: R.getPixelRatio(), picture: { fresh, start, end }, rendererInfo: info,
      browser: navigator.userAgent, gpu: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown', cores: navigator.hardwareConcurrency };
  } finally { G.undo(); st.test = false; st.stick = [0, 0]; R.setAnimationLoop(D.frame); document.removeEventListener('visibilitychange', hid); removeEventListener('blur', blur); }
}

// ── under Node ──

async function main() {
  const [{ createServer }, fs, path, os, { spawn, execSync }, { parseArgs }, { fileURLToPath }] = await Promise.all(['http', 'fs', 'path', 'os', 'child_process', 'util', 'url'].map(m => import('node:' + m)));
  const { values: A } = parseArgs({ options: { view: { type: 'string' }, runs: { type: 'string', default: '3' }, warm: { type: 'string' }, len: { type: 'string', default: '60' }, out: { type: 'string' }, shots: { type: 'boolean', default: false }, chrome: { type: 'string' }, port: { type: 'string', default: '8123' } } });
  const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = path.resolve(A.out || path.join(os.tmpdir(), 'lamar-perf')), warm = +(A.warm ?? 30), len = +A.len;
  const views = JSON.parse(fs.readFileSync(path.join(here, 'views.json'), 'utf8')).views.filter(v => !A.view || A.view.split(',').includes(v.id)); if (!views.length) throw new Error('No such view in views.json');
  const chrome = [A.chrome, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p)); if (!chrome) throw new Error('Chrome not found: give its path with --chrome');
  const run = (c, d = null) => { try { return execSync(c, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return d; } };
  fs.mkdirSync(out, { recursive: true });

  const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', geojson: 'application/json', webmanifest: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', mp3: 'audio/mpeg', bin: 'application/octet-stream' };
  let picture = null;      // the page hands its pictures over here
  const server = createServer((q, s) => { if (q.method === 'POST' && q.url === '/picture') { const L = []; q.on('data', b => L.push(b)); q.on('end', () => { s.end(); picture(Buffer.concat(L)); }); return; } const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size, 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r, no) => server.once('error', no).listen(+A.port, '127.0.0.1', r));

  // a profile of its own: no extensions, no saved settings, nothing of the user's Chrome is touched
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lamar-perf-chrome-'));
  const child = spawn(chrome, [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--window-position=40,40', ...(A.shots ? ['--headless=new', '--window-size=1920,1080'] : ['--window-size=1920,1200']), 'about:blank'], { stdio: 'ignore' });
  if (process.platform === 'darwin') spawn('caffeinate', ['-d', '-i', '-w', String(process.pid)], { stdio: 'ignore' });      // the screen must not go dark half way
  process.on('exit', () => child.kill());      // whatever happens, no window is left behind
  let gone = ''; child.on('exit', (c, sig) => { gone = ` (code ${c}, signal ${sig})`; });
  let ws; const stop = async () => { try { ws?.close(); } catch { /* gone */ } child.kill(); server.close(); await wait(1); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); };
  process.on('SIGINT', () => stop().then(() => process.exit(1)));
  try {
    const portFile = path.join(profile, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await wait(.1);
    const base = `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').split('\n')[0]}`; let tab; for (let i = 0; i < 50 && !tab; i++) { tab = (await fetch(base + '/json').then(r => r.json())).find(t => t.type === 'page'); if (!tab) await wait(.1); }
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
    let id = 0; const open = new Map(), errors = []; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [r, no] = open.get(m.id); open.delete(m.id); m.error ? no(new Error(m.error.message)) : r(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    ws.onclose = async e => { await wait(.5); for (const [, no] of open.values()) no(new Error(`The connection to Chrome ended, ${e.code} ${e.reason}${gone || ', Chrome still runs'}`)); };
    const send = (method, params = {}) => new Promise((r, no) => { open.set(++id, [r, no]); ws.send(JSON.stringify({ id, method, params })); });
    const ask = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('walk-seen', 1); } catch {}` });      // no lesson for newcomers on top of the picture
    // the page itself must be 1920 x 1080, whatever the browser puts around it
    const { windowId } = await send('Browser.getWindowForTarget'); for (let i = 0; i < 3; i++) { const [w, h] = await ask('[innerWidth, innerHeight]'), { bounds: b } = await send('Browser.getWindowBounds', { windowId }); if (w === 1920 && h === 1080) break; await send('Browser.setWindowBounds', { windowId, bounds: { width: b.width + 1920 - w, height: b.height + 1080 - h } }); await wait(.7); }
    const size = await ask('[innerWidth, innerHeight]'); if (size.join() !== '1920,1080') throw new Error(`The page is ${size.join(' x ')}, not 1920 x 1080: the screen is too small or scaled`);
    await send('Page.bringToFront'); const refreshHz = await ask(`new Promise(r => { const L = []; requestAnimationFrame(function f(t) { L.push(t); L.length < 150 ? requestAnimationFrame(f) : r(Math.round(1000 / L.slice(1).map((t, i) => t - L[i]).sort((a, b) => a - b)[74])); }); })`);
    const machine = { system: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model, memoryGB: Math.round(os.totalmem() / 2 ** 30), refreshHz }, commit = run('git rev-parse --short HEAD'), changed = !!run('git status --porcelain -- js css data walk.html');
    // how busy the graphics chip is while nothing of ours is drawn; only known on a Mac
    const busy = async () => { if (process.platform !== 'darwin') return null; const L = []; for (let i = 0; i < 5; i++) { L.push(+(run('ioreg -r -d 1 -c IOAccelerator') || '').match(/"Device Utilization %"=(\d+)/)?.[1]); await wait(1); } return at(sorted(L), .5); };
    console.error(`${A.shots ? 'Pictures' : `${A.runs} runs`} of ${views.length} views, screen ${refreshHz} Hz, ${commit}${changed ? ' with changes' : ''}. Leave the window in front. Results: ${out}`);

    const lost = [];
    for (const v of views) {
      const mine = [];
      for (let k = 1; k <= (A.shots ? 1 : +A.runs); k++) {
        await send('Page.navigate', { url: 'about:blank' }); await wait(4); const gpuBusyBefore = A.shots ? null : await busy(), load = round(os.loadavg()[0]); errors.length = 0;
        await send('Page.navigate', { url: `http://127.0.0.1:${A.port}/${v.url}` }); await send('Page.bringToFront');
        for (let i = 0; ; i++) { if (await ask(`performance.getEntriesByName('ready').length > 0 && !!window.dbg?.st.playing`).catch(() => false)) break; if (i > 240) throw new Error(`${v.id} did not load`); await wait(.5); }
        if (A.shots) {
          await ask(`dbg.st.pitch = ${(v.pitch || 0) * Math.PI / 180}; 0`); await wait(warm); const got = new Promise(r => { picture = r; });
          // straight from the canvas, in the same breath as a frame: no signs and buttons on it, and nothing lost
          await ask(`(async () => { const c = document.createElement('canvas'), v = dbg.R.domElement; c.width = v.width; c.height = v.height; await new Promise(r => dbg.R.setAnimationLoop(ms => { dbg.frame(ms); c.getContext('2d').drawImage(v, 0, 0); dbg.R.setAnimationLoop(dbg.frame); r(); })); const b = await new Promise(r => c.toBlob(r, 'image/png')); await fetch('/picture', { method: 'POST', body: b }); })()`); fs.writeFileSync(path.join(out, `${v.id}.png`), await got); console.error(`${v.id}.png`); continue;
        }
        let r; try { r = await ask(`import('./tools/perf/perf.js').then(m => m.measure(${JSON.stringify({ view: v, warm, len, extra: { run: k, commit, changed, machine, gpuBusyBefore, load } })}))`); } catch (e) { lost.push(`${v.id} ${k}`); console.error(`${v.id} ${k}: no result. ${e.message.split('\n')[0]}`); if (ws.readyState !== 1) throw e; continue; }
        r.errors = [...errors]; mine.push(r);
        fs.appendFileSync(path.join(out, 'results.jsonl'), JSON.stringify(r) + '\n'); console.log(JSON.stringify(r));
        console.error(`${v.id} ${k}: standing ${r.stand.fps} fps, 95% ${r.stand.frameMs.p95} ms, script ${r.stand.scriptMs.median} ms, ${r.stand.drawCalls.median} calls, ${(r.stand.triangles.median / 1e6).toFixed(2)} M${r.walk ? `; walking ${r.walk.fps} fps, ${r.walk.metres} m, stuck ${r.walk.stuck}` : ''}${r.valid ? '' : `  NOT VALID: the page ${r.fullQuality ? 'was hidden' : 'lowered its own quality'}`}`);
      }
      if (mine.length > 1) { const F = sorted(mine.map(r => r.stand.fps)); console.error(`${v.id}: median ${at(F, .5)} fps, spread ${((F.at(-1) - F[0]) / at(F, .5) * 100).toFixed(1)}%`); }
    }
    if (lost.length) throw new Error(`Without a result, run these again with --view: ${lost.join(', ')}`);
  } finally { await stop(); }
}
if (typeof process !== 'undefined' && process.versions?.node && process.argv[1]?.replace(/\\/g, '/').endsWith('tools/perf/perf.js')) main().then(() => process.exit(0), e => { console.error(e.message); process.exit(1); });
