// The six stairs of Cherry: open to the corridor, two flights that fold back on a half landing. Where they stand comes from the
// floor-plan signs; width, steps, rails and the way they join the corridor upstairs are by eye.
const L = 3.2, IN = .95, DEEP = IN + L + 1.25, PAIR = { g_s1: 'g2_s1', g_s2: 'g2_s2', s_atr: 's2_atr', s_n: 's2_n', s_sw: 's2_sw', s_se: 's2_se' };
const WIDE = { s_atr: 2.4, s_n: 2.3 };      // half widths of the two brick stairs, from photographs 059 and 060; the others by eye
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export function plan(D, edges, inside) {
  const E = D.floors.map(f => edges(f.open)), out = [];
  for (const [a, b] of Object.entries(PAIR)) {
    // stretches of corridor wall near the stair, on both floors
    const C = [a, b].map((n, lv) => { const [x, z] = D.floors[lv].nodes[n], S = []; for (const e of E[lv]) { if (e.l < 1.9) continue; const hw = Math.min(WIDE[a] || 1.35, e.l / 2 - .02), t = Math.max(hw, Math.min(e.l - hw, (x - e.a[0]) * e.u[0] + (z - e.a[1]) * e.u[1])), p = [e.a[0] + e.u[0] * t, e.a[1] + e.u[1] * t], d = Math.hypot(p[0] - x, p[1] - z); if (d < 4.2) S.push({ e, t, hw, p, d, n: [-e.u[1], e.u[0]], u: e.u }); } return S; });
    let best = null; for (const F of [0, 1]) for (const f of C[F]) {
      let free = a !== 's_atr' || dot(f.n, [.78, .62]) > .9; for (let d = .3; d < DEEP && free; d += .3) for (const s of [-1, -.5, 0, .5, 1]) for (const g of D.floors) if (inside(g.open, f.p[0] + f.u[0] * s * f.hw - f.n[0] * d, f.p[1] + f.u[1] * s * f.hw - f.n[1] * d)) free = false; if (!free) continue;
      for (const o of C[1 - F]) { const v = [o.p[0] - f.p[0], o.p[1] - f.p[1]], gap = dot(v, f.n), side = Math.abs(dot(v, f.u)), turn = 1 - dot(o.n, f.n), c = side + Math.abs(gap) + (gap < -.15 ? 6 : 0) + turn * 3 + (f.d + o.d) * .3 + (f.hw < (WIDE[a] || 1.35) - .4 ? 3 : f.hw < 1.2 ? 1 : 0); if (!best || c < best.c) best = { c, F, f, o }; }
    }
    if (best) { const { F, f, o } = best; out.push({ id: a, at: f.p, n: f.n, u: f.u, hw: f.hw, F, door: F ? [o, f] : [f, o], cost: best.c }); }
  }
  return out;
}
export function stairs(R, list, { UP, H, S, seg, flat, floor, DARK, WALL, skin }) {
  const M = UP / 2, N = 12, wells = list.map(s => { const K = skin?.(s.id), STEP = K ? '#73493a' : '#a7a9a8', EDGE = K ? '#3b3431' : '#4b4e52', PIPE = K ? '#d8d5cc' : DARK;      // K: brick walls, tiled steps, steel pipes
    const P = (u, d) => [s.at[0] + s.u[0] * u - s.n[0] * d, s.at[1] + s.u[1] * u - s.n[1] * d], w = s.hw, ry = Math.atan2(s.n[0], s.n[1]), box = (u, y, d, W, h, D, c, g) => { const p = P(u, d); S.box(p[0], y, p[1], W, h, D, c, g, ry); }, line = (a, b, r, y0, y1) => R.solid.line(...a, ...b, r, y0, y1);
    // the well: three walls, floor below, ceiling above
    for (const [a, b] of [[P(-w, 0), P(-w, DEEP)], [P(-w, DEEP), P(w, DEEP)], [P(w, DEEP), P(w, 0)]]) { seg(a, b, 0, UP + H, P(0, DEEP / 2), K?.wall); line(a, b, .03, -1, UP + H); } const ring = [...P(-w, 0), ...P(w, 0), ...P(w, DEEP), ...P(-w, DEEP)]; flat([ring], 0, K?.floor || floor, K ? 1.6 : 2.4); flat([ring], UP + H, K?.lid || null, K ? .8 : 1.2, true);
    // between the head of the lower opening and the upper floor
    seg(P(-w, 0), P(w, 0), H - .02, UP - .2, P(0, -1), K?.wall); seg(P(-w, 0), P(w, 0), H - .02, UP - .2, P(0, 1), K?.wall);
    // flights and landings
    for (let i = 0; i < N; i++) { const d = IN + L * (i + .5) / N, h = M * (i + 1) / N; for (const [u, y] of [[-w / 2, h], [w / 2, UP - h + M / N]]) { box(u, y - .13, d, w - .08, .26, L / N + .03, STEP); const e = u < 0 ? -1 : 1; box(u, y + .004, d + e * L / N * .42, w - .1, .012, .05, EDGE); } }
    box(0, M - .12, IN + L + .625, w * 2, .24, 1.25, STEP); box(0, UP - .12, IN / 2, w * 2, .24, IN, K ? '#c9c7bc' : STEP); box(0, UP + .004, IN - .03, w * 2, .012, .06, EDGE);
    const tube = (a, y0, b, y1, r = .024, c = PIPE) => S.tube([a[0], y0, a[1]], [b[0], y1, b[1]], r, c, 6), lo = IN - .05, hi = IN + L + .02;
    for (const [u, y0, y1] of [[-.07, 0, M], [.07, UP, M], [-w + .09, 0, M], [w - .09, UP, M]]) { tube(P(u, lo), y0 + .95, P(u, hi), y1 + .95); if (Math.abs(u) < 1) { if (K) { tube(P(u, lo), y0 + .38, P(u, hi), y1 + .38); tube(P(u, lo), y0 + .66, P(u, hi), y1 + .66); tube(P(u, lo), y0 - .02, P(u, hi), y1 - .02, .11, '#2a2523'); } else tube(P(u, lo), y0 + .2, P(u, hi), y1 + .2, .014); for (let i = 0; i <= 8; i++) { const t = i / 8, q = P(u, lo + (hi - lo) * t), y = y0 + (y1 - y0) * t; if (!K || i % 4 === 0) tube(q, y + .02, q, y + .95, i % 8 ? .009 : .024); } } }
    // rails: upstairs over the lower flight, and downstairs across the space under the upper one
    for (const [u0, u1, y] of [[-w + .04, -.07, UP], [.07, w - .04, 0]]) { for (const h of [.2, .55, .98]) tube(P(u0, lo), y + h, P(u1, lo), y + h, h > .9 ? .024 : .014); for (let i = 0; i <= 5; i++) { const q = P(u0 + (u1 - u0) * i / 5, lo); if (!K || i % 5 === 0) tube(q, y, q, y + .98, i % 5 ? .009 : .024); } line(P(u0, lo), P(u1, lo), .04, y - .6, y + 1); } line(P(0, lo), P(0, hi), .06, -1, UP + 1);
    // light: over the landing, and under the upper one
    box(0, UP + H - .02, IN + L * .6, 1.14, .03, .54, '#fffdf4', 1.1); box(0, UP - .26, IN / 2, 1.1, .04, .3, '#fffdf4', 1.1);
    // on the other floor the corridor stands a little apart: a short passage joins it
    const o = s.door[1 - s.F], y = (1 - s.F) * UP, A = P(-w, 0), B = P(w, 0), e = k => [o.p[0] + o.u[0] * o.hw * k, o.p[1] + o.u[1] * o.hw * k], len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); let C = e(-1), G = e(1); if (len(A, C) + len(B, G) > len(A, G) + len(B, C)) [C, G] = [G, C]; const pass = [...A, ...C, ...G, ...B], mid = [(pass[0] + pass[2] + pass[4] + pass[6]) / 4, (pass[1] + pass[3] + pass[5] + pass[7]) / 4], far = len(A, C) + len(B, G) > .1;
    if (far) { const T = K && !y; flat([pass], y + (s.F ? .002 : -.001), T ? K.floor : floor, T ? 1.6 : 2.4); flat([pass], y + H, K?.lid || null, K ? .8 : 1.2, true); for (const [p, q] of [[A, C], [B, G]]) if (len(p, q) > .05) { seg(p, q, y, y + H, mid, K?.wall); line(p, q, .03, y - 1, y + H); } }
    // signs beside both openings
    const sign = s.door.map((d, lv) => ({ x: d.p[0] + d.n[0] * .03, z: d.p[1] + d.n[1] * .03, y: lv * UP, d })); for (const q of sign) { const r = Math.atan2(...q.d.n); S.box(q.x, q.y + 2.76, q.z, .5, .2, .05, '#1c5c33', 0, r).box(q.x + q.d.n[0] * .03, q.y + 2.76, q.z + q.d.n[1] * .03, .36, .09, .01, '#7dffa0', 1, r); for (const k of [-1, 1]) S.box(q.d.p[0] + q.d.u[0] * k * q.d.hw, q.y + 1.3, q.d.p[1] + q.d.u[1] * k * q.d.hw, .1, 2.6, .14, '#6b6257', 0, r); S.box(q.d.p[0], q.y + 2.58, q.d.p[1], q.d.hw * 2 + .1, .1, .14, '#6b6257', 0, r); }
    const X = [...ring, ...pass]; for (let i = 0; i < X.length; i += 2) { R.box[0] = Math.min(R.box[0], X[i] - .3); R.box[2] = Math.max(R.box[2], X[i] + .3); R.box[1] = Math.min(R.box[1], X[i + 1] - .3); R.box[3] = Math.max(R.box[3], X[i + 1] + .3); }
    return { ...s, y, pass: [pass], uv: (x, z) => { const a = x - s.at[0], b = z - s.at[1], u = a * s.u[0] + b * s.u[1], d = -(a * s.n[0] + b * s.n[1]); return d > -.05 && d < DEEP && Math.abs(u) < w ? [u, d] : null; } };
  });
  const well = (x, z) => { for (const w of wells) { const q = w.uv(x, z); if (q) return q; } return null; };
  // each flight as treads.js knows a stair: the edge it comes down from, the way down, 12 steps. The top step of each flight is level
  // with the floor above it, as built
  const flight = (w, lower) => { const D = lower ? w.n : [-w.n[0], -w.n[1]], d = lower ? IN + L : IN, E = [w.at[0] - w.n[0] * d, w.at[1] - w.n[1] * d]; return { ax: E[0], ay: -E[1], uy: D[0], ux: D[1], n1: 0, run: L / N, k: N, rise: M / N, bare: true }; };
  const tread = (x, z, y) => { const q = well(x, z); if (!q || q[1] < IN) return y > M ? UP : 0; if (q[1] > IN + L) return M; const lo = q[0] < 0, i = Math.max(0, Math.min(N - 1, Math.floor((q[1] - IN + (lo ? .015 : -.015)) / (L / N)))); return lo ? M * (i + 1) / N : UP - M * i / N; };      // each step is drawn 1.5 cm deeper, over the edge of the one below
  const treads = (x, z, y = 0, m = 0) => {
    for (const w of wells) { const a = x - w.at[0], b = z - w.at[1], u = a * w.u[0] + b * w.u[1], d = -(a * w.n[0] + b * w.n[1]), lower = u < 0; if (Math.abs(u) > w.hw || d < IN - m || d > IN + L + m || (lower ? y > M + .6 : y < M - .6)) continue;
      const f = (w.fl ||= [flight(w, true), flight(w, false)])[lower ? 0 : 1]; return { p: f, n: lower ? IN + L - d : d - IN, H: (x, z) => tread(x, z, y) }; }
    return null;
  };
  return { wells, well, treads, floor(x, z, y) { const q = well(x, z), top = y > M ? UP : 0; if (!q || q[1] < IN) return top; if (q[1] > IN + L) return M; const h = M * (q[1] - IN) / L; return q[0] < 0 ? h : UP - h; }, lid(x, z, y) { const q = well(x, z); return q ? q[1] < IN && y < UP - .3 ? UP - .3 : UP + H : null; } };
}
