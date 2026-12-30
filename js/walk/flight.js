// The way a flock of birds flies when it takes off: worked out once, at take-off, so that nothing has to be asked of the buildings while it is
// in the air. Pigeons, blackbirds and sparrows all use it. A flock is a loose disc about five metres across and a metre or two deep.
//
// A flight f = { x0, z0, x1, z1, side, h1 } is the old arc: straight across with a swing to one side, up to h1 above the ground and down again.
// With f.lift it climbs on the spot to the height f.Y, crosses, and comes down on the spot; f.away keeps it up there (a flock leaving for good).

const WIDE = 3.4, ABOVE = 2.2, STEP = 1.5;     // how far a bird may stray from the middle of its flock, how far above a roof it keeps, metres between checks
const clamp = k => Math.max(0, Math.min(1, k)), ease = k => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);

// where the middle of the flock is at k, from 0 (take-off) to 1 (down again)
export function along(W, f, k, o) {
  if (f.lift) {
    const c = f.lift, u = ease(clamp((k - c) / (1 - 2 * c))), x = f.x0 + (f.x1 - f.x0) * u + Math.sin(u * Math.PI) * f.side, z = f.z0 + (f.z1 - f.z0) * u, g = W.height(x, z), v = ease(Math.min(1, k / c, f.away ? 1 : (1 - k) / c));
    const y0 = k < .5 && f.y0 !== undefined ? f.y0 : g; o[0] = x; o[1] = y0 + (f.Y - y0) * v; o[2] = z; return o;      // y0: already up in the air at the start
  }
  const x = f.x0 + (f.x1 - f.x0) * k + Math.sin(k * Math.PI) * f.side, z = f.z0 + (f.z1 - f.z0) * k + Math.cos(k * 2 * Math.PI) * f.side * .4 - f.side * .4;
  o[0] = x; o[1] = W.height(x, z) + Math.sin(Math.min(1, k * 1.02) * Math.PI) * f.h1; o[2] = z; return o;
}

const at = [0, 0, 0];
// true if the whole flock gets from one end to the other without touching a wall, a roof or a canopy. Near the ends it is still on the ground and
// spread less wide, so the room it needs grows from the ends inwards
export function clear(W, f) {
  const L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0) + Math.abs(f.side) * 2 + (f.lift ? 2 * (f.Y - W.height(f.x0, f.z0)) : 0), n = Math.max(4, Math.ceil(L / STEP));
  for (let i = 1; i < n; i++) {
    const k = i / n, [x, y, z] = along(W, f, k, at), pad = Math.min(WIDE, .5 + Math.min(k, 1 - k) * L * .5);
    const b = W.at(x, z, pad); if (b && y - 1.5 < b.g + b.top + ABOVE) return false;
    if (y - W.height(x, z) < 9) { const r = W.lid(x, z, y - 1.5); if (r !== null && r < y + 1.5) return false; }      // a covered walk or a porch roof across the way
  }
  return true;
}
// the highest roof near the straight line between two places
function roofs(W, x0, z0, x1, z1) { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP)); let h = -1e9; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, b = W.at(x, z, WIDE); if (b) h = Math.max(h, b.g + b.top); } return h; }

// a flight from where the flock is to one of the places pick() offers, with no building in the way: first the usual arc, swung either way; then
// up over the roofs; and if nothing will do, straight up and down on the same spot. Never null
export function plan(W, f, pick, tries = 6) {
  const from = { x0: f.x, z0: f.z }, tried = [];
  for (let i = 0; i < tries; i++) {
    const s = pick(); if (!s) continue; tried.push(s); const side = rnd(-14, 14), h1 = rnd(7, 13);
    for (const sd of [side, -side, side * .3]) { const q = { ...from, x1: s[0], z1: s[1], h1, side: sd }; if (clear(W, q)) return q; }
  }
  for (const s of tried.slice(0, 3)) { const top = roofs(W, f.x, f.z, s[0], s[1]), q = { ...from, x1: s[0], z1: s[1], h1: 0, side: 0, lift: .25, Y: Math.max(W.height(f.x, f.z) + 9, top + ABOVE + 1.5) }; if (clear(W, q)) return q; }
  return { ...from, x1: f.x, z1: f.z, h1: 0, side: 0, lift: .5, Y: W.height(f.x, f.z) + rnd(7, 11) };
}
// a flock leaving for good: up on the spot above the roofs ahead, then away along (dx, dz) without coming down again
export function away(W, f, dx, dz) {
  const x1 = f.x + dx, z1 = f.z + dz, top = roofs(W, f.x, f.z, x1, z1); return { x0: f.x, z0: f.z, x1, z1, h1: 0, side: 0, lift: .2, away: true, y0: f.y, Y: Math.max(f.y ?? 0, W.height(f.x, f.z) + 12, top + ABOVE + 1.5) };
}
// seconds for a flight: about 8 m/s along the way, climbs included
export const time = (W, f) => 3 + (Math.hypot(f.x1 - f.x0, f.z1 - f.z0) + (f.lift ? (f.away ? 1 : 2) * Math.max(0, f.Y - W.height(f.x0, f.z0)) : 0)) / 8;
// what a flight leaves behind on the flock that the next one must not inherit
export const FRESH = { lift: 0, away: false, Y: 0, y0: undefined };

// room to come down: no building, roof or porch over the flock, and no trunk, post or bench within reach of a bird hopping about (2.6 m out)
export function room(W, x, z) {
  if (W.at(x, z, WIDE)) return false; const g = W.height(x, z), C = W.solid.cell, R = 2.9;
  for (let r = 0; r <= 2.8; r += 1.4) for (let k = 0; k < (r ? 8 : 1); k++) { const a = k * Math.PI / 4 + r; if (W.lid(x + Math.cos(a) * r, z + Math.sin(a) * r, g + .3) !== null) return false; }
  for (let i = Math.floor((x - R - .5) / 4); i <= Math.floor((x + R + .5) / 4); i++) for (let j = Math.floor((z - R - .5) / 4); j <= Math.floor((z + R + .5) / 4); j++) for (const o of C.get(i * 8192 + j) || []) {
    if (o.off || (o.y0 !== undefined && o.y0 > g + 1)) continue; let a = x - o.x, b = z - o.z; if (o.l) { const t = Math.max(0, Math.min(1, (a * o.dx + b * o.dz) / o.l)); a -= o.dx * t; b -= o.dz * t; } if (a * a + b * b < (o.r + R) ** 2) return false;
  }
  return true;
}
// how high a flock circling at radius R round (cx, cz) has to keep to pass over every tall building on its ring
export function ceiling(W, cx, cz, R) {
  let h = 0; for (const b of W.tall ||= W.b.filter(b => b.top > 16)) { const [x0, y0, x1, y1] = b.box, Y = -cz, nx = Math.max(x0 - cx, 0, cx - x1), ny = Math.max(y0 - Y, 0, Y - y1), fx = Math.max(Math.abs(x0 - cx), Math.abs(x1 - cx)), fy = Math.max(Math.abs(y0 - Y), Math.abs(y1 - Y)); if (Math.hypot(nx, ny) < R + 12 && Math.hypot(fx, fy) > R - 12) h = Math.max(h, b.g + b.top + 7); }
  return h;
}

// a last guard for one bird in the air, asked now and then: a wall just ahead, or a roof it is under. Returns the height it has to climb to, or 0
export function wall(W, b) { const x = b.x + b.vx * .35, z = b.z + b.vz * .35, w = W.at(x, z, .4) || W.at(b.x, b.z, .2); return w && b.y < w.g + w.top + .8 ? w.g + w.top + 1.2 : 0; }
