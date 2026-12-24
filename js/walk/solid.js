// Things you cannot walk through, other than buildings and parked cars: trunks, posts, benches, rails, low walls.
// Circles and thick lines in a 4 m grid. Heights are optional: a rail on a footbridge does not stop anyone below it.
export class Solids {
  constructor() { this.cell = new Map(); this.n = 0; }
  drop(o) { for (const k of o.k) { const L = this.cell.get(k); L.splice(L.indexOf(o), 1); } }
  put(x0, z0, x1, z1, o) { o.k = []; for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const k = i * 8192 + j; o.k.push(k); (this.cell.get(k) || this.cell.set(k, []).get(k)).push(o); } this.n++; return o; }
  round(x, z, r, y0, y1) { const q = r + .5; return this.put(x - q, z - q, x + q, z + q, { x, z, r, y0, y1 }); }
  line(ax, az, bx, bz, r, y0, y1) { const q = r + .5; return this.put(Math.min(ax, bx) - q, Math.min(az, bz) - q, Math.max(ax, bx) + q, Math.max(az, bz) + q, { x: ax, z: az, dx: bx - ax, dz: bz - az, l: (bx - ax) ** 2 + (bz - az) ** 2 || 1, r, y0, y1 }); }
  hit(x, z, pad, y) {
    const L = this.cell.get(Math.floor(x / 4) * 8192 + Math.floor(z / 4)); if (!L) return null;
    for (const o of L) { if (o.off || (o.y0 !== undefined && y !== undefined && (y < o.y0 || y > o.y1))) continue; let a = x - o.x, b = z - o.z; if (o.l) { const t = Math.max(0, Math.min(1, (a * o.dx + b * o.dz) / o.l)); a -= o.dx * t; b -= o.dz * t; } if (a * a + b * b < (o.r + pad) ** 2) return o; }
    return null;
  }
}
