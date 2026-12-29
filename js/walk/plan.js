// The small map while you are indoors: the floor plan of the room you are in, one sheet per storey. It is traced from what you
// can walk on, so it always agrees with the walls; `R.names` ([text, x, z, storey]) and `R.marks` add the words and signs.
// The tracing took a phone up to a second, so it is done ahead: tools/plans.mjs writes data/walk/plans/<room>.json. A room without
// a file that fits is traced here, a few milliseconds with every picture.
import { file } from './load.js';
const C = .2, PX = 8, INK = { land: '#dfe3cf', hall: '#b98f7c', edge: '#8f6d5d', floor: '#faf6ea', stuff: '#d9cdb4' };
// asked for when a room is begun, so that it is here when you walk in
const files = new Map(); export const ahead = id => { if (!files.has(id)) { const e = { D: undefined }; files.set(id, e); file(`data/walk/plans/${id}.json`, 'json').then(D => { e.D = D; }, () => { e.D = null; }); } return files.get(id); };
const rgb = new Uint8Array([250, 246, 234, 255, 217, 205, 180, 255]), INKS = new Uint32Array(rgb.buffer);      // floor and furniture
// what is still to be drawn, worked off by turn() with every picture for about ms milliseconds
const work = []; let end = 0;
export function turn(ms = 3) { if (!work.length) return; end = performance.now() + ms; do { const q = work[0]; let r; try { r = q.R.still ? q.R.still(() => q.it.next()) : q.it.next(); } catch (e) { console.error(e); r = { done: true }; } if (r.done || q.R.left) work.shift(); else if (r.value === 'later') { work.push(work.shift()); break; } } while (work.length && performance.now() < end); }
export class Plan {
  // first: the storey of the file that the first sheet stands for
  constructor(R, ring, first = 0) {
    const up = R.lit?.up || 99, box = [...R.box]; this.up = up; this.R = R; this.ring = [];
    if (ring) { const m = R.m.clone().invert(), e = m.elements; for (let i = 0; i < ring.length; i += 2) { const x = ring[i], z = -ring[i + 1], X = e[0] * x + e[8] * z + e[12], Z = e[2] * x + e[10] * z + e[14]; this.ring.push([X, Z]); box[0] = Math.min(box[0], X); box[1] = Math.min(box[1], Z); box[2] = Math.max(box[2], X); box[3] = Math.max(box[3], Z); } }
    this.mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2, Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + 2]; const x0 = this.x0 = box[0] - 2, z0 = this.z0 = box[1] - 2, w = this.w = Math.ceil((box[2] + 2 - x0) / C), h = this.h = Math.ceil((box[3] + 2 - z0) / C); this.sheet = [];
    // the outline is there at once, the floor inside follows
    for (let l = 0; l < (up < 99 ? 2 : 1); l++) {
      const c = document.createElement('canvas'); this.hall(c); this.sheet.push(c);
    }
    const e = R.m?.elements; this.north = e ? [-e[2], -e[10]] : [0, -1]; work.push({ R, it: this.steps(R, first, [...this.sheet]) });
  }
  // the outline of the building on an empty sheet
  hall(c) {
    const { x0, z0 } = this, R = this.R, k = C * PX; c.width = this.w * k; c.height = this.h * k; const q = c.getContext('2d'); q.fillStyle = INK.hall; q.strokeStyle = INK.edge; q.lineWidth = 3; q.beginPath(); if (this.ring.length) this.ring.forEach(([x, z], i) => q[i ? 'lineTo' : 'moveTo']((x - x0) * PX, (z - z0) * PX)); else q.rect((R.box[0] - .3 - x0) * PX, (R.box[1] - .3 - z0) * PX, (R.box[2] - R.box[0] + .6) * PX, (R.box[3] - R.box[1] + .6) * PX); q.closePath(); q.fill(); q.stroke(); return q;
  }
  *steps(R, first, sheets) {
    const { w, h } = this, f = ahead(R.id); while (f.D === undefined) yield 'later'; let cell = yield* this.kept(R, f.D, first, sheets.length); if (!cell) cell = yield* this.trace(R, sheets.length); yield;
    for (const [l, c] of sheets.entries()) {
      const { L, y } = cell[l], s = document.createElement('canvas'); s.width = w; s.height = h; const g = s.getContext('2d'), I = g.createImageData(w, h), P = new Uint32Array(I.data.buffer); yield; for (let n = 0; n < w * h; n++) { if (!(n & 8191) && performance.now() > end) yield; const k = L[n]; if (k === 1 || k === 2) P[n] = INKS[k - 1]; } yield;
      g.putImageData(I, 0, 0); yield; const q = this.hall(c); q.imageSmoothingEnabled = true; q.drawImage(s, 0, 0, c.width, c.height); c.cells = { L, y, w, h, c: C }; yield;
    }
  }
  get ready() { return this.sheet.every(c => c.cells); }
  // from the file: kinds [what, height] and runs [kind, how many, ...] over the rows. It counts only when it is as large as this room
  *kept(R, D, first, n) {
    const F = D && (R.low && D.low || D.any); if (!F || F.w !== this.w || F.h !== this.h || Math.abs(F.x0 - this.x0) > .01 || Math.abs(F.z0 - this.z0) > .01 || F.floors.length < first + n) return null;
    const out = []; for (const { kinds, runs } of F.floors.slice(first, first + n)) { const L = new Uint8Array(F.w * F.h), y = new Float32Array(F.w * F.h); let at = 0; yield; for (let i = 0; i < runs.length; i += 2) { if (!(i & 1023) && performance.now() > end) yield; const [k, v] = kinds[runs[i]], to = at + runs[i + 1]; if (k) { L.fill(k, at, to); if (v) y.fill(v, at, to); } at = to; } out.push({ L, y }); yield; } return out;
  }
  // spread over the floor from the front door, up the stairs too: 1 floor, 2 furniture, 3 looked at and shut
  *trace(R, levels) {
    const { up, x0, z0, w, h } = this, start = R.exits?.[0]?.start || R.start, lv = R.lv, own = lv !== undefined, cell = [], Q = [[(start[0] - x0) / C | 0, (start[1] - z0) / C | 0, 0]], at = y => levels > 1 && y > up * .55 ? 1 : 0; for (let l = 0; l < levels; l++) cell.push({ L: new Uint8Array(w * h), y: new Float32Array(w * h) }); let t = 0, was = lv;
    while (Q.length) {
      if (!(++t & 7) && performance.now() > end) { const at = R.lv; if (own) R.lv = was; yield; was = R.lv; if (own) R.lv = at; }
      const [i, j, y0] = Q.pop(); if (i < 0 || j < 0 || i >= w || j >= h) continue; const x = x0 + (i + .5) * C, z = z0 + (j + .5) * C, y = R.floor(x, z, y0); if (Math.abs(y - y0) > .62) continue; const { L, y: high } = cell[at(y)], n = j * w + i; if (L[n]) continue; high[n] = y;
      if (own) R.lv = y > up - .5 ? 1 : 0; if (R.wallAt(x, z) || R.solid.hit(x, z, 0, y + 1.9)) { L[n] = 3; continue; } L[n] = R.solid.hit(x, z, 0, y + .35) ? 2 : 1; Q.push([i + 1, j, y], [i - 1, j, y], [i, j + 1, y], [i, j - 1, y]);
    }
    if (own) R.lv = was; return cell;
  }
  level(y) { return this.sheet.length > 1 && y > this.up * .55 ? 1 : 0; }
  // whole: the plan opened large, { x, z, r: the part in view, l: storey, yaw, under: [campus picture, pixels per metre], spot }
  // P: you, yaw: the way you look, r: metres from the middle to the rim, face: turn of the arrow
  draw(m, S, you, yaw, r, face, arrow, blip, whole, way) {
    const R = this.R, P = whole ? { x: whole.x, y: you.y, z: whole.z } : you; if (whole) { r = whole.r; face += whole.yaw - yaw; yaw = whole.yaw; } const M = S / 2, z = M / r, l = whole ? whole.l : this.level(P.y), co = Math.cos(yaw), si = Math.sin(yaw), put = (x, y) => { const a = (x - P.x) * z, b = (y - P.z) * z; return [a * co - b * si, a * si + b * co]; };
    m.setTransform(1, 0, 0, 1, 0, 0); m.fillStyle = INK.land; m.fillRect(0, 0, S, S); m.translate(M, M); m.rotate(yaw); if (whole && R.m) { const e = R.m.elements, [img, k] = whole.under, d = 1 / (e[0] * e[10] - e[8] * e[2]); m.save(); m.scale(z, z); m.translate(-P.x, -P.z); m.transform(e[10] * d, -e[2] * d, -e[8] * d, e[0] * d, (e[8] * e[14] - e[10] * e[12]) * d, (e[2] * e[12] - e[0] * e[14]) * d); m.scale(1 / k, 1 / k); m.translate(-1000 * k, -1000 * k); m.drawImage(img, 0, 0); m.restore(); } m.scale(z / PX, z / PX); m.translate(-(P.x - this.x0) * PX, -(P.z - this.z0) * PX); m.drawImage(this.sheet[l], 0, 0); m.setTransform(1, 0, 0, 1, 0, 0);
    way?.draw(m, l, (x, y) => { const [a, b] = put(x, y); return [M + a, M + b]; }); m.fillStyle = '#5d6b70'; for (const p of R.people) if (this.level(p.p.pos.y) === l) { const [x, y] = put(p.p.pos.x, p.p.pos.z); m.beginPath(); m.arc(M + x, M + y, Math.max(2.2, z * .24), 0, 6.3); m.fill(); }
    m.textAlign = 'center'; m.textBaseline = 'middle'; m.lineJoin = 'round'; const done = []; for (const [t, x, y, v = 0] of R.names || []) { if (v !== l) continue; const [a, b] = put(x, y), s = Math.max(15, Math.min(22, z * 1.6)); if (Math.hypot(a, b) > M) continue; m.font = `700 ${s | 0}px "Atkinson Hyperlegible", sans-serif`; const w = m.measureText(t).width; if (done.some(q => Math.abs(q[0] - a) < (q[2] + w) / 2 && Math.abs(q[1] - b) < s)) continue; done.push([a, b, w]); m.lineWidth = 4; m.strokeStyle = 'rgba(255,255,255,.9)'; m.strokeText(t, M + a, M + b); m.fillStyle = '#1B1716'; m.fillText(t, M + a, M + b); }
    const rim = M - 22; for (const q of R.marks || []) if (q.lv === undefined || q.lv === l) { const [x, y] = put(q.x, q.z); if (Math.hypot(x, y) < rim) blip(x, y, 10, q.color, q.icon); } if (!l) for (const q of R.exits || []) { const [x, y] = put(q.x, q.z); if (Math.hypot(x, y) < rim) blip(x, y, 10, '#1c7a45', 'E'); }
    if (whole?.spot) { const [x, y] = put(whole.spot.x, whole.spot.z); m.beginPath(); m.arc(M + x, M + y, 13, 0, 6.3); m.lineWidth = 5; m.strokeStyle = '#fff'; m.stroke(); m.lineWidth = 3; m.strokeStyle = '#C8102E'; m.stroke(); m.beginPath(); m.arc(M + x, M + y, 4, 0, 6.3); m.fillStyle = '#C8102E'; m.fill(); }
    if (!whole || l === this.level(you.y)) { const [x, y] = put(you.x, you.z); m.save(); m.translate(M + x, M + y); arrow(m, face, 1.15); m.restore(); } const n = put(P.x + this.north[0], P.z + this.north[1]), d = Math.hypot(...n) || 1; blip(n[0] / d * rim, n[1] / d * rim, 14, '#1B1716', 'N');
  }
}
