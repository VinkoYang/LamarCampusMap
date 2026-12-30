// What a foot really lands on. Sidewalks, plazas, pitches, porch floors and low slabs are drawn a few centimetres above the
// terrain grid, more where a large paving triangle spans a dip. This keeps their upward faces in 4 m cells and tells the height.
const CELL = 4;
export class Surface {
  constructor(world) { this.w = world; this.half = world.half; this.n = Math.ceil(2 * world.half / CELL); this.C = new Map(); this.t = []; }
  // cap: how far above the terrain a face may lie and still be a floor; wide: shortest long side that counts, so that bench seats and bolts do not
  add(mesh, cap = .75, wide = 0) {
    const who = mesh.key || mesh; if ((this.seen ||= new WeakSet()).has(who)) return false; this.seen.add(who);      // once is enough
    const g = mesh.geometry, p = g.attributes.position, X = g.index?.array, n = X ? X.length : p.count, a = p.array, W = this.w, T = this.t, { x: ox, y: oy, z: oz } = mesh.position;
    for (let k = 0; k < n; k += 3) {
      const i = 3 * (X ? X[k] : k), j = 3 * (X ? X[k + 1] : k + 1), l = 3 * (X ? X[k + 2] : k + 2), ax = a[i] + ox, ay = a[i + 1] + oy, az = a[i + 2] + oz, bx = a[j] + ox, by = a[j + 1] + oy, bz = a[j + 2] + oz, cx = a[l] + ox, cy = a[l + 1] + oy, cz = a[l + 2] + oz;
      const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-4) continue;
      let top = cap; if (wide) { const e = Math.max(Math.hypot(ax - bx, az - bz), Math.hypot(bx - cx, bz - cz), Math.hypot(cx - ax, cz - az)); if (e > 6) top = Math.max(cap, .8); if (e < wide || Math.max(ay, by, cy) - Math.min(ay, by, cy) > .4) continue; const d = (ay + by + cy) / 3 - W.height((ax + bx + cx) / 3, (az + bz + cz) / 3); if (d < .02 || d > top) continue; }
      const id = T.push(ax, ay, az, bx, by, bz, cx, cy, cz, top) / 10 - 1, i0 = this.c(Math.min(ax, bx, cx)), i1 = this.c(Math.max(ax, bx, cx)), j0 = this.c(Math.min(az, bz, cz)), j1 = this.c(Math.max(az, bz, cz)), big = i1 - i0 > 1 && j1 - j0 > 1, s = Math.sign(D);
      for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) {
        if (big) { const x0 = u * CELL - this.half, z0 = v * CELL - this.half, out = (px, pz, qx, qz) => { let m = -Infinity; for (const x of [x0, x0 + CELL]) for (const z of [z0, z0 + CELL]) m = Math.max(m, s * ((qz - pz) * (px - x) + (px - qx) * (pz - z))); return m < 0; }; if (out(ax, az, bx, bz) || out(bx, bz, cx, cz) || out(cx, cz, ax, az)) continue; }
        const q = u * this.n + v; (this.C.get(q) || this.C.set(q, []).get(q)).push(id);
      }
    }
  }
  c(x) { return Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / CELL))); }
  // height of the highest floor just above terrain height g, or g itself
  y(x, z, g) {
    const L = this.C.get(this.c(x) * this.n + this.c(z)); if (!L) return g; let h = g; const T = this.t;
    for (const id of L) { const k = 10 * id, cx = T[k + 6], cz = T[k + 8], e = T[k + 5] - cz, f = cx - T[k + 3], dx = x - cx, dz = z - cz, D = e * (T[k] - cx) + f * (T[k + 2] - cz), u = (e * dx + f * dz) / D; if (u < 0) continue; const v = ((cz - T[k + 2]) * dx + (T[k] - cx) * dz) / D; if (v < 0 || u + v > 1) continue; const y = u * T[k + 1] + v * T[k + 4] + (1 - u - v) * T[k + 7]; if (y > h && y < g + T[k + 9]) h = y; }
    return h;
  }
}
