// Downloads that survive a weak connection. A first visit takes over a hundred files; without this, one that breaks off stops the whole campus.
// A file that breaks off, or stands still while nothing else arrives either, is asked for again.
const PAUSE = [500, 1500, 4000], QUIET = 15, LONG = 180000;      // ms before each new try, the last one again and again for LONG ms; seconds without a single byte
const wait = ms => new Promise(r => setTimeout(r, ms));

// Seconds since anything arrived, for all downloads together: with many at once, one may wait long for its turn. Counted in ticks, so a phone that was locked does not come back to a timeout.
const open = new Set(); let quiet = 0, clock = 0;
const news = () => { quiet = 0; self.campusBytes = (self.campusBytes || 0) + 1; };      // walk.html watches campusBytes
function tick() { if (++quiet < QUIET) return; quiet = 0; for (const c of open) c.abort(); }

async function once(url, kind) {
  const c = new AbortController(); if (!open.size) { quiet = 0; clock = setInterval(tick, 1000); } open.add(c);
  try {
    const r = await fetch(url, { signal: c.signal }); news();
    if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { gone: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 });
    const parts = [], from = r.body.getReader(); let got = 0; for (;;) { const { done, value } = await from.read(); if (done) break; news(); parts.push(value); self.loadGot?.(url, got += value.length); }
    const b = new Blob(parts, { type: r.headers.get('Content-Type') || '' }); return kind === 'json' ? JSON.parse(await b.text()) : kind === 'blob' ? b : await b.arrayBuffer();
  } finally { open.delete(c); if (!open.size) clearInterval(clock); }
}

// kind: json, arrayBuffer or blob. A file that is not there is not asked for again
export async function file(url, kind) {
  const p = early.get(url); if (p) { early.delete(url); return p; }
  const t0 = performance.now(); for (let i = 0; ; i++) try { return await once(url, kind); } catch (e) { if (e.gone || performance.now() - t0 > LONG) throw e; await wait(PAUSE[Math.min(i, PAUSE.length - 1)]); }      // a line that was dead for a minute goes on where it stopped
}
// begins with a file that is needed later on; the next one to ask for it gets it
const early = new Map(); export function soon(url, kind) { const p = file(url, kind); p.catch(() => {}); early.set(url, p); }
// a picture for a three.js TextureLoader
export async function texture(loader, url) {
  const u = URL.createObjectURL(await file(url, 'blob')); try { return await loader.loadAsync(u); } finally { URL.revokeObjectURL(u); }
}
