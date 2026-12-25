// Downloads that survive a weak connection. A first visit takes over a hundred files; without this, one that breaks off stops the whole campus.
// A file that breaks off, or stands still while nothing else arrives either, is asked for again.
const PAUSE = [500, 1500, 4000], QUIET = 15;      // ms before each new try; seconds without a single byte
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
    const parts = [], from = r.body.getReader(); for (;;) { const { done, value } = await from.read(); if (done) break; news(); parts.push(value); }
    const b = new Blob(parts, { type: r.headers.get('Content-Type') || '' }); return kind === 'json' ? JSON.parse(await b.text()) : kind === 'blob' ? b : await b.arrayBuffer();
  } finally { open.delete(c); if (!open.size) clearInterval(clock); }
}

// kind: json, arrayBuffer or blob. A file that is not there is not asked for again
export async function file(url, kind) {
  for (let i = 0; ; i++) try { return await once(url, kind); } catch (e) { if (e.gone || i >= PAUSE.length) throw e; await wait(PAUSE[i]); }
}
// a picture for a three.js TextureLoader
export async function texture(loader, url) {
  const u = URL.createObjectURL(await file(url, 'blob')); try { return await loader.loadAsync(u); } finally { URL.revokeObjectURL(u); }
}
