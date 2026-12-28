// A Chrome of its own for the checks in this folder: serves the repository, opens a clean profile in the background, runs code in the
// page. For development only: walk.html never loads this file. Used by regress.js and same.js; perf.js has its own, with a real window.
import { createServer } from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';

export const wait = s => new Promise(r => setTimeout(r, s * 1000)), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', geojson: 'application/json', webmanifest: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', mp3: 'audio/mpeg' };

// The same dice in every run, so that two versions of the page can be laid side by side: cars, clothes and paths come out alike
const DICE = `(() => { let a = 20261225; window.dice = s => { a = s >>> 0; }; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();`;

// from: the folder to serve; dice: false for true chance; more: extra Chrome switches; change(path, text): the served script or page, rewritten; first: a script of the check that runs before those of the page
// three.js names each thing it makes by a throw of the dice; with its own row of numbers, one mesh more does not change who walks by
const NAMES = '$1(window.idn = ((window.idn || 7) * 16807) % 2147483647) / 2147483647';
export async function open({ from = root, size = [1920, 1080], dice = true, chrome, more = [], change, first = '' } = {}) {
  const posts = new Map(), server = createServer((q, s) => {
    if (q.method === 'POST') { const L = []; q.on('data', b => L.push(b)); q.on('end', () => { posts.set(q.url.slice(1), Buffer.concat(L)); s.end(); }); return; }
    const f = path.join(from, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(from) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end(); }
    if ((change || dice) && f.endsWith('.js') || change && f.endsWith('.html')) { let t = fs.readFileSync(f, 'utf8'); if (dice && f.endsWith('three.core.js')) t = t.replace(/(const d[0-3] = )Math\.random\(\)/g, NAMES); const b = Buffer.from(change ? change(path.relative(from, f), t) : t); s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()], 'Content-Length': b.length, 'Cache-Control': 'no-cache' }); return s.end(b); }
    s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size, 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise((r, no) => server.once('error', no).listen(0, '127.0.0.1', r)); const port = server.address().port;
  const exe = [chrome, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p)); if (!exe) throw new Error('Chrome not found: give its path with --chrome');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lamar-check-')), child = spawn(exe, [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--headless=new', `--window-size=${size.join()}`, ...more, 'about:blank'], { stdio: 'ignore' });
  process.on('exit', () => child.kill()); const errors = []; let ws;
  const close = async () => { try { ws?.close(); } catch { /* gone */ } child.kill(); server.close(); await wait(1); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); };
  try {
    const file = path.join(profile, 'DevToolsActivePort'); for (let i = 0; i < 450 && !(fs.existsSync(file) && fs.statSync(file).size); i++) await wait(.1); await wait(.3);
    const base = `http://127.0.0.1:${fs.readFileSync(file, 'utf8').split('\n')[0]}`; let tab; for (let i = 0; i < 80 && !tab; i++) { tab = (await fetch(base + '/json').then(r => r.json())).find(t => t.type === 'page'); if (!tab) await wait(.1); }
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; setTimeout(() => no(new Error('Chrome does not open its page')), 30000); });
    let id = 0; const calls = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [r, no] = calls.get(m.id); calls.delete(m.id); m.error ? no(new Error(m.error.message)) : r(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(`${m.params.type}: ${m.params.args.map(a => a.value ?? a.description).join(' ')}`.slice(0, 500)); };
    ws.onclose = e => { for (const [, no] of calls.values()) no(new Error(`The connection to Chrome ended: ${e.code} ${e.reason}`)); };
    const send = (method, params = {}) => new Promise((r, no) => { const to = setTimeout(() => no(new Error('Chrome did not answer for four minutes: ' + method)), 240000), end = f => x => { clearTimeout(to); f(x); }; calls.set(++id, [end(r), end(no)]); ws.send(JSON.stringify({ id, method, params })); });
    const ask = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('walk-seen', 1); } catch {} ${dice ? DICE : ''} ${first}` }); await send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    // opens a page and waits until the campus stands and somebody is on it
    const go = async url => { errors.length = 0; await send('Page.navigate', { url: 'about:blank' }); await wait(.5); await send('Page.navigate', { url: `http://127.0.0.1:${port}/${url}` }); let mute = 0; for (let i = 0; ; i++) { const up = await Promise.race([ask(`performance.getEntriesByName('ready').length > 0 && !!window.dbg?.st.playing`).catch(() => false), wait(5).then(() => 'mute')]); if (up === true) return; mute = up === 'mute' ? mute + 1 : 0; if (mute > 3) throw Object.assign(new Error('Chrome does not answer'), { mute: true }); if (i > 300 || errors.some(e => /^(SyntaxError|ReferenceError|TypeError)/.test(e)) && i > 6) { const at = await ask(`JSON.stringify([performance.getEntriesByType('mark').map(m => m.name + ' ' + (m.startTime | 0)).join(), document.getElementById('load-text')?.textContent, document.body?.className, performance.now() | 0, !!window.dbg?.st?.playing])`).catch(e => e.message); throw new Error(`${path.basename(from)} ${url} did not load, it stands at ${at}. ${errors[0] || ''}`); } await wait(.5); } };
    return { ask, send, go, errors, posts, close, pid: child.pid };
  } catch (e) { await close(); throw e; }
}
