// The way through a building: from where you stand to the door that is best for what comes next, or to somebody inside.
// It uses the cells of the floor plan (plan.js), so it goes where you can walk, up and down the stairs too.
import * as THREE from 'three';
const NEXT = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export class IndoorWay {
  constructor() { this.key = null; this.path = null; this.t = 0; }
  clear() { this.grow = this.key = this.path = this.F = null; if (this.dots) this.dots.removeFromParent(); }
  // goals: [{ x, z, y, r (metres round it that will do), cost (metres still to walk from there) }]. The field holds the metres left from every cell
  aim(R, S, goals, key) {
    if (this.key === key) return; this.clear(); if (!S.ready) return; this.key = key; this.R = R; this.S = S; const N = S.sheet.length, G = Array.from({ length: N }, (_, l) => S.sheet[l].cells), base = this.base = G.map((_, l) => R.acts?.find(a => a.n === l)?.y || 0); this.G = G; if (!G[0]) return;
    const { w, h, c } = G[0], n = w * h, F = this.F = new Float32Array(n * N).fill(Infinity), K = [], V = []; this.n = n;
    const push = (k, v) => { let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }, pop = () => { const v = V[0], k = K.pop(), u = V.pop(), m = K.length; if (m) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= m) break; if (q + 1 < m && K[q + 1] < K[q]) q++; if (K[q] >= k) break; K[i] = K[q]; V[i] = V[q]; i = q; } K[i] = k; V[i] = u; } return v; };
    const free = v => G[v / n | 0].L[v % n] === 1, y = v => G[v / n | 0].y[v % n] + base[v / n | 0], seed = (v, d) => { if (d < F[v]) { F[v] = d; push(d, v); } };
    for (const g of goals) { const l = Math.min(N - 1, S.level(g.y || 0)); for (let r = g.r || .5, hit = false; !hit && r < 5; r += .7) { const m = Math.ceil(r / c), i0 = (g.x - S.x0) / c | 0, j0 = (g.z - S.z0) / c | 0; for (let i = i0 - m; i <= i0 + m; i++) for (let j = j0 - m; j <= j0 + m; j++) { const d = Math.hypot(i - i0, j - j0) * c; if (i < 0 || j < 0 || i >= w || j >= h || d > r) continue; const v = l * n + j * w + i; if (free(v)) { hit = true; seed(v, (g.cost || 0) + d); } } } }
    // lifts and stairs that carry you: from the far end back to where you step in
    const jump = new Map(), cell = (x, z, l) => { const i = (x - S.x0) / c | 0, j = (z - S.z0) / c | 0; for (let r = 0; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const v = l * n + (j + b) * w + i + a; if (i + a >= 0 && i + a < w && j + b >= 0 && j + b < h && free(v)) return v; } return -1; };
    const link = (a, b) => { if (a >= 0 && b >= 0) jump.set(b, [...(jump.get(b) || []), a]); }, lifts = (R.acts || []).filter(a => a.n !== undefined && a.n < N); for (const a of lifts) for (const b of lifts) if (a.n !== b.n && Math.hypot(a.x - b.x, a.z - b.z) < 3) link(cell(a.x, a.z, a.n), cell(b.x, b.z, b.n)); for (const a of R.acts || []) if (a.n === undefined && Array.isArray(a.to)) link(cell(a.x, a.z, S.level(a.y)), cell(a.to[0], a.to[2], S.level(a.to[1])));
    const done = new Uint8Array(n * N); this.J = new Map(); let turn = 0;
    this.grow = ms => { const end = performance.now() + ms; while (K.length) { if (!(++turn & 255) && performance.now() > end) return false;
      const v = pop(); if (done[v]) continue; done[v] = 1; const l = v / n | 0, q = v % n, i = q % w, j = q / w | 0, yv = y(v);
      for (const [a, b, s] of NEXT) { const I = i + a, Z = j + b; if (I < 0 || Z < 0 || I >= w || Z >= h) continue; for (let m = Math.max(0, l - 1); m <= Math.min(N - 1, l + 1); m++) { if (m !== l && base[m] !== base[l]) continue; const u = m * n + Z * w + I; if (done[u] || !free(u) || Math.abs(y(u) - yv) > .62) continue; if (a && b && (!this.any(l, i + a, j) || !this.any(l, i, j + b))) continue; let near = 0; for (const [e, f] of NEXT) if (!this.any(m, I + 2 * e, Z + 2 * f)) near++; seed(u, F[v] + s * c * (1 + near * .18)); } }
      for (const u of jump.get(v) || []) if (!done[u] && F[v] + 9 < F[u]) { this.J.set(u, v); seed(u, F[v] + 9); }
    } this.grow = null; return true; };
  }
  any(l, i, j) { const { L, w, h } = this.G[l]; if (i < 0 || j < 0 || i >= w || j >= h) return false; const v = j * w + i; return L[v] === 1 || this.G.some((g, m) => m !== l && this.base[m] === this.base[l] && g.L[v] === 1); }
  // the field takes a quarter of a second or more: a few milliseconds of it each frame
  // walk down the field from where you are: [[x, y, z, storey], ...]
  trace(P) {
    if (!this.F) return this.path = null; const { w, h, c } = this.G[0], n = this.n, S = this.S, N = this.G.length, l0 = Math.min(N - 1, S.level(P.y)), i0 = (P.x - S.x0) / c | 0, j0 = (P.z - S.z0) / c | 0; let v = -1, D = 1e9;
    for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= w || j >= h) continue; const u = l0 * n + j * w + i, d = Math.hypot(a, b); if (isFinite(this.F[u]) && d < D) { D = d; v = u; } } if (v < 0) return this.path = null;
    const T = []; for (let k = 0; k < 6000; k++) {
      const l = v / n | 0, q = v % n, i = q % w, j = q / w | 0; T.push([S.x0 + (i + .5) * c, this.G[l].y[q] + this.base[l], S.z0 + (j + .5) * c, l]); let best = this.F[v], to = -1; if (this.J.has(v)) { v = this.J.get(v); T.push(null); continue; }
      for (const [a, b] of NEXT) { const I = i + a, Z = j + b; if (I < 0 || Z < 0 || I >= w || Z >= h) continue; for (let m = Math.max(0, l - 1); m <= Math.min(N - 1, l + 1); m++) { const u = m * n + Z * w + I; if (this.F[u] < best && Math.abs(this.G[m].y[u % n] + this.base[m] - T[T.length - 1][1]) < .7) { best = this.F[u]; to = u; } } } if (to < 0) break; v = to;
    }
    const near = (a, b) => a && b && a[3] === b[3]; this.path = T.map((p, k) => { if (!p) return p; let x = 0, z = 0, m = 0; for (let e = -4; e <= 4; e++) { const f = Math.abs(e), a = T[k - f], b = T[k + f]; if (!near(p, a) || !near(p, b)) continue; const s = T[k + e]; x += s[0]; z += s[2]; m++; } return [x / m, p[1], z / m, p[3]]; }); return this.path;
  }
  // on the plan: m = canvas context, put = metres to canvas, l = storey shown
  draw(m, l, put) { if (!this.path) return; m.lineJoin = m.lineCap = 'round'; for (const [w, f] of [[11, '#fff'], [6, '#C8102E']]) { m.strokeStyle = f; m.lineWidth = w; m.beginPath(); let on = false; for (const p of this.path) { if (!p || p[3] !== l) { on = false; continue; } const [x, y] = put(p[0], p[2]); m[on ? 'lineTo' : 'moveTo'](x, y); on = true; } m.stroke(); } const e = this.path[this.path.length - 1]; if (e && e[3] === l) { const [x, y] = put(e[0], e[2]); m.beginPath(); m.arc(x, y, 9, 0, 6.3); m.fillStyle = '#f2b632'; m.fill(); m.lineWidth = 3; m.strokeStyle = '#fff'; m.stroke(); } }
  // on the floor, like the red dots outdoors
  floor(scene) {
    const D = this.dots ||= (() => { const o = new THREE.InstancedMesh(new THREE.CircleGeometry(.11, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#C8102E' }), 160); o.frustumCulled = false; return o; })(), M = new THREE.Matrix4(); let k = 0, s = 0, last = null;
    for (const p of this.path || []) { if (!p) { last = null; continue; } if (last) s += Math.hypot(p[0] - last[0], p[2] - last[2]); last = p; if (s > 1.1 && k < 160) { s = 0; D.setMatrixAt(k++, M.makeTranslation(p[0], p[1] + .05, p[2])); } } D.count = k; D.instanceMatrix.needsUpdate = true; if (D.parent !== scene) scene.add(D);
  }
}
