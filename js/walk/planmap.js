// The floor plan when it is opened large inside a building: scroll or pinch to zoom, drag to move, click a spot to be there at once.
// Zoomed out far enough it hands over to the campus map, and the campus map hands back when you zoom in on the building you are in.
const PAST = 1.5;      // how far you can zoom out, in plans, before the campus map takes over
export class PlanMap {
  // on: { room(), sheet(), st, redraw(), wide(open), campus(scale), go(x, y, z) }
  constructor(canvas, on) {
    Object.assign(this, { c: canvas, on, v: null, lv: null, spot: null, P: new Map(), m: 0 }); const bar = this.bar = document.createElement('div'); bar.id = 'plan-bar'; bar.innerHTML = '<p></p><div class="lv"></div><button data-p="in" aria-label="Zoom in">+</button><button data-p="out" aria-label="Zoom out">−</button><button data-p="all">Campus map</button><button data-p="x" aria-label="Close">×</button>'; canvas.after(bar);
    bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) { this.lv = +b.dataset.l; this.spot = null; on.redraw(); } const k = b.dataset.p; if (k === 'in') this.zoom(1 / 1.4); if (k === 'out') this.zoom(1.4); if (k === 'all') this.leave(); if (k === 'x') on.wide(false); };
    canvas.addEventListener('wheel', e => { if (!this.open) return; e.preventDefault(); this.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0016), e); }, { passive: false });
    canvas.addEventListener('pointerdown', e => { this.ate = this.open; if (!this.open) return; canvas.setPointerCapture(e.pointerId); if (!this.P.size) this.m = 0; this.P.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener('pointermove', e => {
      if (!this.open) return; const p = this.P.get(e.pointerId); if (!p) { this.spot = e.pointerType === 'mouse' ? this.find(e) : null; return; } const gap = () => { const [a, b] = [...this.P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, g0 = this.P.size === 2 ? gap() : 0, dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; this.m += Math.abs(dx) + Math.abs(dy); if (this.m < 6) return;
      if (g0) { const [a, b] = [...this.P.values()]; this.zoom(g0 / Math.max(1, gap()), { clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }); } const n = this.P.size, k = 2 * this.view().r / this.c.clientWidth / n, [x, z] = this.turn(dx * k, dy * k); this.v = { ...this.view(), x: this.view().x - x, z: this.view().z - z }; this.hold(); this.spot = null; on.redraw();
    });
    const up = e => { const had = this.P.delete(e.pointerId); if (!had || e.type === 'pointercancel' || !this.open || this.P.size || this.m >= 6) return; const q = this.find(e); if (q) { on.wide(false); on.go(q.x, q.y, q.z); } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { this.spot = null; });
    document.getElementById('view').addEventListener('pointerdown', () => { if (this.open) on.wide(false); }); addEventListener('keydown', e => { if (e.code === 'Escape' && this.open) { e.stopImmediatePropagation(); e.preventDefault(); on.wide(false); } }, true);
    const q = document.getElementById('q'), old = q.placeholder; new MutationObserver(() => { q.placeholder = document.body.classList.contains('indoors') ? 'Go to a room or a building...' : old; if (!this.open) { this.v = this.lv = this.spot = null; this.P.clear(); } bar.classList.toggle('on', this.open); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(() => { this.v = this.lv = this.spot = null; this.P.clear(); bar.classList.toggle('on', this.open); }).observe(canvas, { attributes: true, attributeFilter: ['class'] });
  }
  get open() { return !!this.on.room() && this.c.classList.contains('open'); }
  // the open plan has north at the top, like the campus map
  yaw(s) { const [a, b] = s.north; return Math.atan2(-a, -b); }
  whole() { const s = this.on.sheet(); return { x: s.mid[0], z: s.mid[1], r: s.mid[2] }; }
  view() { return this.v || this.whole(); }
  level() { const s = this.on.sheet(); return this.lv ?? s.level(this.on.st.p.y); }
  // from the screen to the room: a step to the right and down
  turn(dx, dy) { const y = this.yaw(this.on.sheet()), c = Math.cos(y), s = Math.sin(y); return [dx * c + dy * s, -dx * s + dy * c]; }
  at(e) { const b = this.c.getBoundingClientRect(), v = this.view(), k = 2 * v.r / b.width, [x, z] = this.turn((e.clientX - b.left - b.width / 2) * k, (e.clientY - b.top - b.height / 2) * k); return { x: v.x + x, z: v.z + z }; }
  hold() { const w = this.whole(), v = this.v, d = Math.hypot(v.x - w.x, v.z - w.z), m = w.r; if (d > m) { v.x = w.x + (v.x - w.x) * m / d; v.z = w.z + (v.z - w.z) * m / d; } }
  // k > 1 is out. The spot under the pointer stays where it is
  zoom(k, e) {
    const w = this.whole(), v = this.view(), r = Math.max(Math.min(9, w.r), v.r * k); if (k > 1 && r > w.r * PAST) return this.leave(); const a = e && r < w.r ? this.at(e) : null; this.v = { ...v, r }; if (a) { const b = this.at(e); this.v.x += a.x - b.x; this.v.z += a.z - b.z; } else if (r >= w.r) { const q = Math.min(1, (r / w.r - 1) * 4 + .25); this.v.x += (w.x - v.x) * q; this.v.z += (w.z - v.z) * q; } this.hold(); this.spot = null; this.on.redraw();
  }
  leave() { const v = this.view(), z = this.c.clientWidth / 2 / Math.max(v.r, this.whole().r * PAST); this.on.wide(false); this.on.campus(z); }
  // the free piece of floor closest to the pointer; the names on the plan count as places too
  find(e) { const p = this.at(e); return this.near(p.x, p.z, this.level(), 3.5); }
  near(x, z, l, reach = 8) {
    const s = this.on.sheet(), R = this.on.room(), g = s.sheet[l]?.cells; if (!g) return null; const i0 = (x - s.x0) / g.c | 0, j0 = (z - s.z0) / g.c | 0, N = Math.ceil(reach / g.c), ok = (i, j) => i >= 0 && j >= 0 && i < g.w && j < g.h && g.L[j * g.w + i] === 1, base = R.acts?.find(a => a.n === l)?.y || 0, was = R.lv; let tight = null, best = null; if (R.lv !== undefined) R.lv = l;
    for (let n = 0; n <= N && !best; n++) { let D = 1e9; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j += Math.abs(i) === n ? 1 : 2 * n || 1) { const a = i0 + i, b = j0 + j, d = i * i + j * j; if (d >= D || !ok(a, b)) continue; const X = s.x0 + (a + .5) * g.c, Z = s.z0 + (b + .5) * g.c, y = g.y[b * g.w + a] + base; if (R.blocked(X, Z, y)) continue; const q = { x: X, y, z: Z }; tight ||= q; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, w]) => ok(a + u, b + w))) { D = d; best = q; } } }
    if (R.lv !== undefined) R.lv = was; return best || tight;
  }
  // what plan.js needs to draw it, and the words beside it
  frame(under) {
    const s = this.on.sheet(), l = this.level(), n = s.sheet.length, L = this.bar.querySelector('.lv'), key = `${n} ${l}`; if (L.k !== key) { L.k = key; L.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<button data-l="${i}" class="${i === l ? 'on' : ''}" aria-label="Floor ${i + 1}">${i + 1}</button>`).join('') : ''; }
    const p = this.bar.firstElementChild, t = 'Click a place to go there'; if (p.textContent !== t) p.textContent = t; return { ...this.view(), l, under, spot: this.spot, yaw: this.yaw(s) };
  }
}
