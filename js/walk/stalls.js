// Which work stops the picture? Only with walk.html?debug (?debug&cold: as on a first visit) and during the Speed test: whenever two pictures lie more than STOP ms apart,
// one line says what went on in between. Nothing here changes the campus: the page's own work is timed from outside, and all of it is
// taken off again at the end. Three clocks tell the causes apart:
//   the script   every piece of work of the page is timed, and what is handed to the graphics chip is counted
//   a heartbeat  a timer every 20 ms. As long as it ticks the page itself is free; if it stands still outside the script, the browser is at work
//   a fence      put behind every picture. A page that is free, with the fence not reached, waits for the graphics chip
const STOP = 200, BEAT = 20, SLOW = 60, BACK = 1500;      // BACK: what went to the chip this long before a stop may still be the cause of it
const now = () => performance.now(), MB = b => (b / 1048576).toFixed(b < 1e7 ? 1 : 0), clock = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
const NAMES = { script: 'the page\'s own script', browser: 'the browser, outside the script', screen: 'the browser, while it puts the picture on the screen', chip: 'the graphics chip', nobody: 'unknown, nobody was at work', away: 'page not in front' };

export function watch({ R, st, where, parts, people, panel, cold }) {
  const gl = R.getContext(), undo = [], list = [], stack = [], T0 = now(); let sums = new Map(), known = 0, sent = [], arrived = [], last = 0, first = true, turn = 0;
  const under = new Map(), done = new WeakSet(); let beat = now(), held = 0, chip = 0, reached = false, fence = null, away = false, touched = null, size = '', frames = 0, lag = 0, after = 0, waited = { ms: 0 };
  // ── the work of the page ──
  function timed(name, f, self, args) {
    const j = { name, t: now(), kids: 0 }; stack.push(j);
    try { return f.apply(self, args); } finally { stack.pop(); const ms = now() - j.t, s = sums.get(name) || { ms: 0, n: 0 }; s.ms += ms - j.kids; s.n++; sums.set(name, s); if (stack.length) stack[stack.length - 1].kids += ms; else known += ms; }
  }
  // stands in front of o[k]; name: a text or a function of the arguments; also(args): what to write down
  function wrap(o, k, name, also) {
    const f = o?.[k]; if (typeof f !== 'function') return; const own = Object.hasOwn(o, k), text = typeof name === 'function' ? name : () => name;
    const g = function (...a) { also?.(a); return timed(text(...a), f, this, a); }; o[k] = g; undo.push(() => { if (o[k] === g) { if (own) o[k] = f; else delete o[k]; } });
  }
  const give = (kind, n, what) => { sent.push({ t: now(), kind, n, what }); if (sent.length > 4000) sent.splice(0, 2000); };
  // work the page waits for without being busy with it, such as unpacking a picture
  const slow = (o, k, name) => { const f = o[k]; if (!f) return; const g = function (...a) { const id = {}; under.set(id, { name, t: now() }); const p = f.apply(this, a), end = () => under.delete(id); p.then(end, end); return p; }; o[k] = g; undo.push(() => { if (o[k] === g) o[k] = f; }); };

  // ── what goes to the graphics chip ── (pictures of 64 x 64 and less are the joints of the people, sent for every picture)
  const px = s => [s?.width || 0, s?.height || 0];
  for (const k of ['texImage2D', 'texSubImage2D']) wrap(gl, k, 'handing over pictures', a => { const s = a[a.length - 1], [w, h] = k === 'texSubImage2D' ? a.length > 7 ? [a[4], a[5]] : px(s) : a.length > 6 ? [a[3], a[4]] : px(s); if (s && w * h > 4096) give('picture', w * h * 4, `${w} x ${h}`); });
  for (const k of ['texImage3D', 'texSubImage3D', 'generateMipmap', 'copyTexSubImage2D', 'texStorage2D', 'renderbufferStorageMultisample']) wrap(gl, k, 'handing over pictures');
  for (const k of ['bufferData', 'bufferSubData']) wrap(gl, k, 'handing over shapes', a => { const b = k === 'bufferData' ? a[1] : a[2], n = typeof b === 'number' ? b : a[4] ? a[4] * (b.BYTES_PER_ELEMENT || 1) : b?.byteLength || 0; if (n > 65536) give('shape', n); });
  // the question whether a shader is done stops the page until it is; what the page was doing then says who could not wait
  const amid = w => () => `${w}${(stack.findLast(j => j.name.startsWith('drawing')) || 0).name ? ` while ${stack.findLast(j => j.name.startsWith('drawing')).name}` : stack.some(j => j.name === 'preparing shaders') ? ' ahead of time' : ''}`;
  for (const k of ['shaderSource', 'compileShader', 'linkProgram']) wrap(gl, k, amid('building shaders'), k === 'linkProgram' ? () => give('program', 1) : null);
  const ASK = ['getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation']; for (const k of ASK) wrap(gl, k, amid('waiting for shaders'));
  // the shader that was waited for longest, by the name of its material
  { const names = new WeakMap(), a = gl.attachShader; gl.attachShader = function (p, o) { const n = names.get(o) || /SHADER_(?:NAME|TYPE) (\S+)/.exec(gl.getShaderSource(o) || '')?.[1] || 'unnamed'; names.set(o, n); names.set(p, n); return a.call(gl, p, o); }; undo.push(() => { delete gl.attachShader; });
    for (const k of ASK) { const f = gl[k], g = function (o, ...x) { const t = now(), r = f.call(gl, o, ...x), ms = now() - t; if (ms > waited.ms) waited = { ms, name: names.get(o) || 'one from before' }; return r; }; gl[k] = g; undo.push(() => { gl[k] = f; }); } }
  // A phone keeps the shaders of an earlier visit, and then nothing stops. ?cold makes every one of them new: a comparison that never comes true, with a number of this visit
  if (cold) { const f = gl.shaderSource, K = (1e4 + Math.random() * 8e4).toFixed(2); gl.shaderSource = function (o, x) { const v = gl.getShaderParameter(o, gl.SHADER_TYPE) === gl.VERTEX_SHADER, m = /void\s+main\s*\(\s*(void)?\s*\)/; if (m.test(x) && (v || x.includes('pc_fragColor'))) x = `${x.replace(m, 'void main0()')}\nvoid main() { main0(); if (${v ? 'gl_Position.w' : 'gl_FragCoord.x'} == -${K}) ${v ? 'gl_Position.x' : 'pc_fragColor.r'} = ${K}; }\n`; return f.call(gl, o, x); }; undo.push(() => { delete gl.shaderSource; }); }
  for (const k of ['readPixels', 'getError', 'checkFramebufferStatus', 'finish', 'clientWaitSync']) wrap(gl, k, 'asking the chip something');
  // a program that is built is often only made ready for the chip when it draws for the first time, and once more for every kind of target
  { let p = null, target = null; const kinds = new WeakMap(), look = () => { if (!p) return; let s = kinds.get(p); if (!s) kinds.set(p, s = new Set()); const k = target ? target.kind ||= `t${++turn}` : 'screen'; if (!s.has(k)) { s.add(k); give(s.size === 1 ? 'first use' : 'new target', 1, p); } };
    const u = gl.useProgram, b = gl.bindFramebuffer; gl.useProgram = function (x) { p = x; look(); return u.call(gl, x); }; gl.bindFramebuffer = function (t, x) { if (t !== gl.READ_FRAMEBUFFER) { target = x; } return b.call(gl, t, x); }; undo.push(() => { delete gl.useProgram; delete gl.bindFramebuffer; }); }
  wrap(R, 'render', s => s === parts().scene ? 'drawing the campus' : 'drawing a room'); wrap(R, 'compile', 'preparing shaders'); wrap(R, 'setSize', 'changing the picture size'); wrap(people, 'sew', 'dressing a person'); wrap(people, 'update', 'crowd'); wrap(R, 'initTexture', 'handing over pictures');
  slow(HTMLImageElement.prototype, 'decode', 'unpacking a picture'); slow(window, 'createImageBitmap', 'unpacking a picture');

  // ── the parts of the campus, as soon as they are there ──
  const room = d => `building ${d.name}`;
  function dress() {
    const P = parts();
    for (const [k, o] of Object.entries(P)) {
      if (!o || k === 'scene' || done.has(o)) continue; done.add(o);
      if (k === 'rooms') { wrap(o, 'ahead', room); wrap(o, 'open', d => { queueMicrotask(() => { const r = o.now; if (r && !done.has(r)) { done.add(r); wrap(r, 'update', 'the room'); } }); return `going into ${d.name}`; }); wrap(o, 'free', r => `putting away ${r.id}`); } else if (k === 'the trees near you') wrap(o, 'placeTrees', k); else for (const f of ['update', 'draw', 'frame']) wrap(o, f, k);
    }
    return P;
  }
  const busy = () => { const L = [], r = parts().rooms; if (r) { for (const k in r.half) L.push(`${k} half built`); for (const k in r.made) if (r.made[k].warm && !r.made[k].ready) L.push(`${k} getting ready`); } const n = under.size; if (n) L.push(`unpacking ${n} picture${n > 1 ? 's' : ''}`); return L; };

  // ── the clocks ──
  // the first message after a picture comes when the browser has put it on the screen
  const line2 = new MessageChannel(), port = line2.port2; line2.port1.onmessage = () => { if (!after && fenceAt) after = now() - fenceAt - lag; }; undo.push(() => line2.port1.close());
  const tick = () => {
    const t = now(); if (t - beat > SLOW) held += t - beat - BEAT; beat = t; if (document.hidden) away = true;
    // asked only when a stop is under way: in Safari the question itself waits until the chip's own process has worked off its list
    if (fence && last && t - last > 120 && !reached) { const s = gl.getSyncParameter(fence, gl.SYNC_STATUS); beat = now(); if (s === gl.SIGNALED) { reached = true; chip = asked || beat - t > BEAT ? beat - fenceAt : 0; } asked = true; }
  };
  let fenceAt = 0, asked = false; const timer = setInterval(tick, BEAT);
  const on = (o, e, f) => { o.addEventListener(e, f, true); undo.push(() => o.removeEventListener(e, f, true)); };
  on(document, 'visibilitychange', () => { away = true; }); on(window, 'pageshow', () => { away = true; });
  on(window, 'click', e => { const b = e.target.closest?.('button, a, [role=button]'); touched = { t: now(), what: b ? (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 28) : 'the campus' }; });
  let net = null; try { net = new PerformanceObserver(l => { for (const e of l.getEntries()) arrived.push({ t: e.responseEnd, name: e.name.split('/').pop().split('?')[0] }); if (arrived.length > 200) arrived.splice(0, 100); }); net.observe({ type: 'resource' }); } catch { /* an old browser */ }
  // A big sweep of the memory cannot be seen from a page, only that something old is gone: a thing kept for 20 seconds and then let go of
  const kept = [], loose = []; let keptAt = 0; const swept = () => { let n = 0; for (let i = loose.length; i--;) if (!loose[i].deref()) { loose.splice(i, 1); n++; } return n > 0; };
  const litter = t => { if (!window.WeakRef || t - keptAt < 2000) return; keptAt = t; kept.push({ of: new Array(8).fill(t) }); if (kept.length > 10) loose.push(new WeakRef(kept.shift())); };

  // ── one stop, in words ──
  const amount = (L, kind) => L.filter(s => s.kind === kind), plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  function handed(from) {
    const L = sent.filter(s => s.t >= from), p = amount(L, 'picture'), g = amount(L, 'shape'), a = amount(L, 'program').length, f = amount(L, 'first use').length, t = amount(L, 'new target').length, z = L.findLast(s => s.kind === 'size'), sum = Q => Q.reduce((n, s) => n + s.n, 0), out = [];
    if (z) out.push(`picture size changed to ${z.what}`); if (a) out.push(`${plural(a, 'program')} built`); if (f) out.push(`${plural(f, 'program')} used for the first time`); if (t) out.push(`${plural(t, 'program')} used on a new target`);
    if (p.length && sum(p) > 1e5) out.push(`${plural(p.length, 'picture')}, ${MB(sum(p))} MB, largest ${p.reduce((m, s) => s.n > m.n ? s : m).what}`); if (g.length) out.push(`shapes, ${MB(sum(g))} MB`); return out;
  }
  // what in the campus or in a room is drawn with these programs
  const what = o => { const m = [o.material].flat()[0]; let p = o, n = ''; for (; p && !n; p = p.parent) n = p.name; const src = m.map?.image?.src || m.map?.name || ''; return `${o.isSkinnedMesh ? 'person ' : o.isInstancedMesh ? 'row ' : o.isSprite ? 'sprite ' : o.isPoints ? 'points ' : ''}${n || m.name || m.type}${m.transparent ? ', see-through' : ''}${m.map ? `, picture ${src.split('/').pop().slice(0, 30)}` : ''}${m.vertexColors ? ', coloured' : ''}, ${o.geometry?.attributes.position?.count || 0} points`; };
  function owners(from) {
    const L = new Set(sent.filter(s => s.t >= from && s.kind === 'first use').map(s => s.what)), out = []; if (!L.size) return out; const P = parts(), look = (S, n) => S?.traverse(o => { for (const m of [o.material].flat()) if (m) { const q = R.properties.get(m); for (const g of [q.currentProgram, ...(q.programs?.values() || [])]) if (g && L.delete(g.program)) out.push(`${n}: ${what(o)}`); } });
    look(P.scene, 'campus'); for (const k in P.rooms?.made) look(P.rooms.made[k].scene, k); if (L.size) out.push(`${L.size} not found`); return out;
  }
  function stop(t, gap) {
    const outside = Math.max(0, held - known), L = [...sums].map(([name, s]) => ({ name, ...s })).sort((a, b) => b.ms - a.ms), big = L.filter(s => s.ms > gap * .08).slice(0, 3);
    const why = away ? 'away' : known > gap * .5 ? 'script' : outside > gap * .4 ? after > outside * .6 ? 'screen' : 'browser' : chip > gap * .4 ? 'chip' : 'nobody';
    const s = { at: (t - T0) / 1000 - gap / 1000, gap: Math.round(gap), why, script: Math.round(known), browser: Math.round(outside), chip: Math.round(chip), after: Math.round(after), jobs: big.map(s => `${s.name} ${s.ms.toFixed(0)} ms${s.n > 1 ? ` (${s.n} times)` : ''}`), longest: waited.ms > 50 ? `${waited.name} ${waited.ms.toFixed(0)} ms` : '', fresh: owners(t - gap - 20), handed: handed(t - gap - BACK), under: before.concat(busy().filter(x => !before.includes(x))), files: arrived.filter(a => a.t > t - gap - 300 && a.t <= t).map(a => a.name), sweep: swept(), where: where(), scale: +R.getPixelRatio().toFixed(2), touched: touched && t - gap - touched.t < 1500 ? touched.what : null, test: !!st.test };
    list.push(s); show();
  }
  let before = [];
  function begin(t) {
    if (last && asked && !reached) chip = Math.max(0, t - fenceAt - Math.max(0, held - known)); chip = Math.max(chip, lag); asked = false;
    if (first || frames++ % 60 === 0) { dress(); first = false; } const gap = last ? t - last : 0; if (t - beat > SLOW) held += t - beat - BEAT; beat = t;
    if (gap > STOP) stop(t, gap); else if (frames % 30 === 0) swept();
    const now2 = `${R.domElement.width} x ${R.domElement.height}`; if (now2 !== size) { if (size) give('size', 1, now2); size = now2; }
    last = t; sums = new Map(); known = 0; waited = { ms: 0 }; held = chip = lag = after = 0; reached = away = false; before = busy(); litter(t); if (sent.length && t - sent[0].t > 6000) sent = sent.filter(s => t - s.t < 3000);
  }
  function loop(f) { return f && (ms => { begin(now()); timed('the rest of the campus', f, null, [ms]); const t = now(); if (t - beat > SLOW) held += t - beat; beat = t; if (fence) gl.deleteSync(fence); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); fenceAt = t; reached = false; beat = now(); lag = beat - t; after = 0; port.postMessage(0);      // in Safari even this waits for the chip's process
    }); }
  { const f = R.setAnimationLoop; R.setAnimationLoop = g => { last = 0; f.call(R, loop(g)); }; undo.push(() => { R.setAnimationLoop = f; }); }

  // ── what the visitor sees ──
  const line = s => `${s.gap} ms at ${clock(s.at)}, ${s.where}${s.touched ? `, after a tap on "${s.touched}"` : ''}\n  Cause: ${NAMES[s.why]}. Script ${s.script}, browser ${s.browser}${s.after > 60 ? ` (${s.after} straight after the picture)` : ''}, chip ${s.chip} ms, scale ${s.scale}.${s.jobs.length && s.why === 'script' ? `\n  Script: ${s.jobs.join(', ')}.${s.longest ? ` Longest wait: ${s.longest}.` : ''}` : ''}${s.handed.length ? `\n  To the chip just before: ${s.handed.join('; ')}.` : ''}${s.fresh.length ? `\n  New: ${s.fresh.slice(0, 3).join('; ')}.` : ''}${s.under.length ? `\n  Under way: ${s.under.join(', ')}.` : ''}${s.files.length ? `\n  Arrived: ${s.files.slice(0, 3).join(', ')}${s.files.length > 3 ? ` and ${s.files.length - 3} more` : ''}.` : ''}${s.sweep ? '\n  Old memory was swept.' : ''}`;
  function text(L = list, most = 5) {
    const M = L.filter(s => s.why !== 'away'), head = `Stops over ${STOP} ms: ${M.length} in ${clock((now() - T0) / 1000)}.`; if (!M.length) return head;
    const by = Object.keys(NAMES).map(k => [k, M.filter(s => s.why === k)]).filter(([, m]) => m.length).map(([k, m]) => `${m.length} x ${NAMES[k]}, ${m.reduce((n, s) => n + s.gap, 0)} ms`);
    return `${head} Longest ${Math.max(...M.map(s => s.gap))} ms.\n${by.join('\n')}\n\n${[...M].sort((a, b) => b.gap - a.gap).slice(0, most).map(line).join('\n\n')}${M.length > most ? `\n\nThe others:\n${M.filter(s => ![...M].sort((a, b) => b.gap - a.gap).slice(0, most).includes(s)).map(s => `${clock(s.at)} ${s.gap} ms ${s.why}${s.after > 60 ? ` ${s.after}` : ''}, ${s.where}${s.jobs[0] ? `: ${s.jobs[0]}` : ''}${s.handed[0] ? `; ${s.handed[0]}` : ''}${s.sweep ? '; old memory was swept' : ''}`).join('\n')}` : ''}`;
  }
  let pill = null, box = null;
  function show() { if (!pill) return; const M = list.filter(s => s.why !== 'away'); pill.textContent = `${M.length} stops${M.length ? `, longest ${Math.max(...M.map(s => s.gap))} ms` : ''}`; if (!box.hidden) box.firstChild.textContent = text(); }
  if (panel) {
    pill = document.createElement('button'); pill.id = 'stops'; pill.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left, 0px));top:44%;z-index:98;visibility:visible;font:600 13px/1 system-ui;padding:15px 14px;min-height:44px;border:0;border-radius:22px;background:#17191c;color:#faf8f3;white-space:nowrap';
    box = document.createElement('div'); box.id = 'stops-box'; box.hidden = true; box.setAttribute('role', 'status'); box.style.cssText = 'visibility:visible;position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top, 0px));z-index:99;background:#faf8f3;color:#17191c;font:12.5px/1.38 system-ui;padding:12px;border-top:6px solid #c8202f;white-space:pre-wrap;max-height:86vh;overflow:auto'; box.append(document.createTextNode(''), Object.assign(document.createElement('div'), { textContent: '\nTake a screenshot of this box. Tap it to close.' }));
    pill.onclick = e => { e.stopPropagation(); box.hidden = !box.hidden; show(); }; box.onclick = () => { box.hidden = true; }; document.body.append(pill, box); undo.push(() => { pill.remove(); box.remove(); }); show();
  }
  return { list, text, timed, get since() { return (now() - T0) / 1000; }, stop() { clearInterval(timer); net?.disconnect(); if (fence) gl.deleteSync(fence); fence = null; last = 0; for (const f of undo.reverse()) f(); undo.length = 0; } };
}
