// Reaud, the dining hall and the welcome center, built from photographs and the 2024 aerial photo. x = east, y = north.
// RINGS: outlines the walls really have, where the lidar outline took in a colonnade or missed a wing.
export const RINGS = {
  'wayne-a-reaud-building': [65.6, -433, 81.8, -433, 81.8, -468.6, 121.7, -468.6, 121.7, -486.6, 65.6, -486.6],
  'brooks-shivers-dining-hall': [-231.2, 78.8, -181.6, 78.8, -181.6, 95, -191, 95, -191, 122.6, -181.6, 122.6, -181.6, 138.2, -231.2, 138.2, -231.2, 122.6, -224.7, 122.6, -224.7, 114.8, -232, 114.8, -232, 102, -224.7, 102, -224.7, 95, -231.2, 95],
  'nancy-and-ken-evans-welcome-center': [201.5, -553, 209.5, -545, 231, -553, 230.4, -574.4, 229, -582.5, 211.5, -578.5, 212.6, -571, 215.4, -570.6, 216, -560.4],
};
export function halls(K, by) {
  const { prism, face, sign, box, poly, poly3 } = K, S = '#e6dfd0', TAN = '#d9c9a4', W = '#f1eee6', DK = '#30363a', plain = c => ({ wall: c, type: 3, smooth: 1, cap: c });
  const col = (x, y, r, z0, z1, c, n = 16) => prism(poly(x, y, r, n), z0, z1, plain(c));
  // two slopes along x or y, gable triangles at both ends
  const saddle = (x0, y0, x1, y1, alongX, z, h, c, gc, o = .7, oe = .5) => { const q = (u, v, k) => alongX ? [u, v, k] : [v, u, k], [a0, a1, b0, b1] = alongX ? [x0, x1, y0, y1] : [y0, y1, x0, x1], m = (b0 + b1) / 2, s = h / ((b1 - b0) / 2), P = [[a0 - oe, b0 - o], [a1 + oe, b1 + o]];
    for (const g of [-1, 1]) { const e = g < 0 ? b0 - o : b1 + o, ze = z - s * o; poly3([q(P[0][0], e, ze + .28), q(P[1][0], e, ze + .28), q(P[1][0], m, z + h + .28), q(P[0][0], m, z + h + .28)], c); poly3([q(P[0][0], e, ze), q(P[1][0], e, ze), q(P[1][0], m, z + h), q(P[0][0], m, z + h)], '#6b6257'); poly3([q(P[0][0], e, ze), q(P[1][0], e, ze), q(P[1][0], e, ze + .28), q(P[0][0], e, ze + .28)], c); for (const a of [P[0][0], P[1][0]]) poly3([q(a, e, ze), q(a, m, z + h), q(a, m, z + h + .28), q(a, e, ze + .28)], c); }
    if (gc) for (const a of [a0, a1]) poly3([q(a, b0, z), q(a, b1, z), q(a, m, z + h)], gc); };
  // hipped roof over a rectangle
  const hip = (x0, y0, x1, y1, z, h, c, soffit = '#e9e5da') => { const w = Math.min(x1 - x0, y1 - y0) / 2, X = x1 - x0 > y1 - y0, m = (X ? y0 + y1 : x0 + x1) / 2, A = X ? [x0 + w, m, z + h] : [m, y0 + w, z + h], B = X ? [x1 - w, m, z + h] : [m, y1 - w, z + h], a = [x0, y0, z], b = [x1, y0, z], d = [x1, y1, z], e = [x0, y1, z]; if (X) { poly3([a, b, B, A], c); poly3([d, e, A, B], c); poly3([b, d, B], c); poly3([e, a, A], c); } else { poly3([a, b, A], c); poly3([b, d, B, A], c); poly3([d, e, B], c); poly3([e, a, A, B], c); }
    poly3([a, b, d, e], soffit); prism([x0, y0, x1, y0, x1, y1, x0, y1], z - .32, z, plain(W)); };

  { // ── Wayne A. Reaud Building: brick below, tan above, dark saddle roofs, porticoes on two sides, a white cupola ──
    const b = by['wayne-a-reaud-building'], g = b.g, R = '#8c4232', roof = '#3e4247', Z = g + 14.4, bays = { bay: 3.4, win: .17 };
    prism(b.ring, g - .6, g + .9, plain(TAN)); prism(b.ring, g + .9, g + 9.3, { wall: R, trim: S, type: 0, storey: 4.2, ...bays, cap: R }); prism(b.ring, g + 9.3, g + 9.6, plain(S)); prism(b.ring, g + 9.6, Z, { wall: TAN, trim: S, type: 0, storey: 5, smooth: 1, ...bays, cap: TAN });
    saddle(65.6, -486.6, 121.7, -468.6, true, Z, 5, roof, TAN); saddle(65.6, -478, 81.8, -433, false, Z, 5, roof, TAN);
    const big = (A, B, u, w, z0, z1) => { const F = face(A, B); u = u ?? F.len / 2; prism(F.box(u - w / 2 - .25, u + w / 2 + .25, -.2, .14), g + z0 - .3, g + z1 + .3, plain(S)); prism(F.box(u - w / 2, u + w / 2, -.2, .2), g + z0, g + z1, { wall: DK, trim: '#39434a', type: 2, bay: 1.7, storey: 1.9, win: .5, cap: DK }); };
    // large windows in the gable ends and along the wings, wide low ones under them
    big([121.7, -486.6], [121.7, -468.6], null, 7, 5.4, 12.8); big([121.7, -486.6], [121.7, -468.6], null, 8.6, 1, 3.4); big([81.8, -433], [65.6, -433], null, 7, 5.4, 12.8); big([81.8, -433], [65.6, -433], null, 8, 1, 3.4); big([65.6, -468], [65.6, -486.6], null, 7, 5.4, 12.8);
    big([121.7, -468.6], [81.8, -468.6], 8.2, 6.4, 5.4, 12.4); big([121.7, -468.6], [81.8, -468.6], 8.2, 8, 1, 3.4); big([65.6, -486.6], [121.7, -486.6], 48, 6.4, 5.4, 12.4); big([65.6, -486.6], [121.7, -486.6], 9, 6.4, 5.4, 12.4); big([81.8, -468.6], [81.8, -433], 13, 7, 5.4, 11.8); big([81.8, -468.6], [81.8, -433], 27, 7, 5.4, 11.8);
    // porticoes: tall square columns in pairs, a glass wall behind brick piers
    const port = (A, B, depth) => { const F = face(A, B), L = F.len, H = 12.3;
      prism(F.box(-1.5, L + 1.5, -.1, depth + 1.4), g - .6, g + .07, { wall: R, type: 3, cap: '#9c6654' });
      const post = (u, n) => { prism(F.box(u - .82, u + .82, n - .82, n + .82), g, g + 1.7, plain(S)); prism(F.box(u - .7, u + .7, n - .7, n + .7), g + 1.7, g + 1.95, plain(W)); prism(F.box(u - .55, u + .55, n - .55, n + .55), g + 1.9, g + H - .5, plain(S)); prism(F.box(u - .75, u + .75, n - .75, n + .75), g + H - .55, g + H, plain(S)); K.posts.push([...F.at(u, n), .85]); };
      for (const u of [1, 3.05, L - 3.05, L - 1]) post(u, depth - .9); for (const u of [1, L - 1]) { if (depth > 5) post(u, depth - 3.1); prism(F.box(u - .6, u + .6, -.1, .4), g, g + H, plain(S)); }
      prism(F.box(-.2, L + .2, -.3, depth), g + H, g + Z - g - .02, plain(S), 1); prism(F.box(-.45, L + .45, -.3, depth + .25), g + H + 1.25, g + H + 1.6, plain(W), 1);
      prism(F.box(3.4, L - 3.4, -.2, .3), g + .07, g + H, { wall: DK, trim: '#39434a', type: 2, bay: 1.55, storey: 2.45, win: .5, cap: DK }); for (const u of [4.2, L - 4.2]) prism(F.box(u - .75, u + .75, -.1, .75), g, g + H - 1.5, { wall: R, type: 3, cap: R });
      for (const u of [2, L / 2 - 3, L / 2, L / 2 + 3, L - 2]) for (const n of [depth * .35, depth * .7]) K.lights3.push([...F.at(u, n), g + H - .03]); };
    K.lights3 = []; port([105.2, -468.6], [89.2, -468.6], 6.6); port([89.2, -486.6], [105.2, -486.6], 5); saddle(89.2, -491.6, 105.2, -462, false, Z, 5.2, roof, S);
    prism(box(93.9, -480.6, 100.5, -474), g + 17, g + 20.8, { wall: '#8c3f33', type: 3, smooth: 1, cap: '#8c3f33' }); prism(box(93.5, -481, 100.9, -473.6), g + 20.8, g + 21.15, plain(W)); prism(poly(97.2, -477.3, 2.2, 8), g + 21.1, g + 25.2, { wall: W, trim: '#cfcabb', type: 6, bay: 1.6, storey: .3, smooth: 1, cap: W }); prism(poly(97.2, -477.3, 2.55, 8), g + 25.2, g + 25.6, plain(W));
    for (let i = 0; i < 4; i++) { const r = [2.4, 2.1, 1.45, .55][i], r2 = [2.1, 1.45, .55, .06][i], z = [0, 1, 1.75, 2.15][i], z2 = [1, 1.75, 2.15, 3.1][i], n = 8, a = k => k / n * 6.28318; for (let k = 0; k < n; k++) poly3([[97.2 + r * Math.cos(a(k)), -477.3 + r * Math.sin(a(k)), g + 25.6 + z], [97.2 + r * Math.cos(a(k + 1)), -477.3 + r * Math.sin(a(k + 1)), g + 25.6 + z], [97.2 + r2 * Math.cos(a(k + 1)), -477.3 + r2 * Math.sin(a(k + 1)), g + 25.6 + z2], [97.2 + r2 * Math.cos(a(k)), -477.3 + r2 * Math.sin(a(k)), g + 25.6 + z2]], '#6b3a34'); }
    // the Honors College door on the west wing
    const V = face([81.8, -468.6], [81.8, -433]); prism(V.box(4.4, 9.6, -.1, 1.5), g + 3, g + 3.95, plain(S), 1); for (const u of [4.7, 6.1, 7.9, 9.3]) prism(V.box(u - .2, u + .2, 1, 1.4), g - .2, g + 3, plain(S)); prism(V.box(5, 9, -.1, .14), g, g + 3, { wall: DK, trim: '#8a8f91', type: 2, bay: 1, storey: 2.4, win: .5, cap: DK }); sign('REAUD HONORS COLLEGE', V.at(4.6, 1.52), V.at(9.4, 1.52), g + 3.25, .42, '#4b4538');
  }
  { // ── Brooks-Shivers Dining Hall: colonnades all round, hipped roofs, three dormers and a white tower ──
    const b = by['brooks-shivers-dining-hall'], g = b.g, R = '#9a4a37', roof = '#44494f', E = g + 3.75, door = { use: 2, wall: R, trim: W, type: 10, bay: 4.6, storey: 3.5, win: .34, cap: R };
    prism(b.ring, g - .6, E + .2, door);
    const wing = (y0, y1) => { hip(-234.2, y0, -178.6, y1, E + .32, 5.1, roof); }; wing(76.2, 97.6); wing(119.8, 141);
    // the middle: a low roof on the colonnade, a white clerestory, the upper hip
    prism(box(-222.5, 95, -194.5, 122.6), E, g + 6.9, { use: 2, wall: W, trim: '#d9d5ca', type: 4, bay: 3.4, storey: 9, smooth: 1, cap: W }); for (const [a, c] of [[[-187.4, 97.6], [-187.4, 119.8]], [[-226.4, 119.8], [-226.4, 97.6]]]) { const e = a[0] > -200, xi = e ? -194.5 : -222.5; poly3([[...a, E + .32], [...c, E + .32], [xi, c[1], g + 5.6], [xi, a[1], g + 5.6]], roof); poly3([[...a, E + .3], [...c, E + .3], [xi, c[1], E + .3], [xi, a[1], E + .3]], '#e9e5da'); prism(box(Math.min(a[0], xi), 97.6, Math.max(a[0], xi), 119.8), E, E + .3, plain(W), 1); }
    hip(-223.6, 93.6, -193.4, 124, g + 7.2, 4.2, roof); prism(box(-232.4, 101.6, -224.7, 115.2), E, E + .5, plain(W)); hip(-232.8, 101.2, -224.2, 115.6, E + .5, 2, roof);
    // dormers on the east and west slopes and on the two wings
    const dormer = (x, y, z, dx, dy) => { const at = (u, n) => [x + dx * n - dy * u, y + dy * n + dx * u], p = (u0, u1, n0, n1) => [...at(u0, n0), ...at(u1, n0), ...at(u1, n1), ...at(u0, n1)]; prism(p(-1.15, 1.15, -3.4, 0), z, z + 2.3, plain(W)); const q = (u, n, h) => [...at(u, n), h]; poly3([q(-1.15, .01, z + 2.3), q(1.15, .01, z + 2.3), q(0, .01, z + 3.7)], W); for (const s of [-1, 1]) poly3([q(1.5 * s, .35, z + 2.05), q(0, .35, z + 3.95), q(0, -4.6, z + 3.95), q(1.5 * s, -4.6, z + 2.05)], roof); prism(p(-.55, .55, -.1, .06), z + .45, z + 1.75, { use: 2, wall: '#24302c', trim: W, type: 2, bay: .55, storey: .7, win: .5, cap: W }); const a = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI; a.push(q(.55 * Math.cos(t), .065, z + 1.75 + .55 * Math.sin(t))); } poly3(a, '#24302c'); };
    for (const y of [103.6, 108.8, 114]) { dormer(-195.4, y, g + 7.5, 1, 0); dormer(-221.6, y, g + 7.5, -1, 0); } for (const x of [-217, -206.5, -196]) { dormer(x, 78.4, E + .9, 0, -1); dormer(x, 138.8, E + .9, 0, 1); }
    // tower: a white block with a gable on each side and a steep pointed roof
    const X = -207, Y = 108.8, t = 2.9; prism(box(X - 3.7, Y - 3.7, X + 3.7, Y + 3.7), g + 9, g + 11.6, plain(W)); prism(box(X - 4, Y - 4, X + 4, Y + 4), g + 11.5, g + 11.8, plain(W)); prism(box(X - t, Y - t, X + t, Y + t), g + 11.6, g + 14.6, plain(W));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = (u, n, z) => [X + dx * n - dy * u, Y + dy * n + dx * u, z]; poly3([at(-t, t + .02, g + 14.6), at(t, t + .02, g + 14.6), at(0, t + .02, g + 17.2)], W); for (const s of [-1, 1]) poly3([at(s * (t + .35), t + .4, g + 14.3), at(0, t + .4, g + 17.5), at(0, 0, g + 17.5), at(s * (t + .35), 0, g + 14.3)], roof); const a = [at(-.62, t + .05, g + 12.5), at(.62, t + .05, g + 12.5)]; for (let i = 0; i <= 8; i++) { const q = i / 8 * Math.PI; a.push(at(.62 * Math.cos(q), t + .05, g + 14.2 + .62 * Math.sin(q))); } poly3(a, '#24302c'); }
    K.cone(X, Y, 2.6, g + 15.6, 4.4, roof);
    // round white columns under the eaves
    const run = (x0, y0, x1, y1, n) => { for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; col(x, y, .24, g - .3, E, W, 14); prism(box(x - .34, y - .34, x + .34, y + .34), E - .16, E, plain(W)); prism(box(x - .34, y - .34, x + .34, y + .34), g - .3, g + .16, plain(W)); K.posts.push([x, y, .27]); } };
    run(-233.4, 77, -179.4, 77, 14); run(-179.4, 80.8, -179.4, 96.8, 4); run(-188.2, 101, -188.2, 105.4, 1); run(-188.2, 112.2, -188.2, 116.6, 1); run(-179.4, 120.7, -179.4, 136.4, 4); run(-179.4, 140.2, -233.4, 140.2, 14); run(-233.4, 124, -233.4, 136.4, 3); run(-233.4, 80.8, -233.4, 93.4, 3); run(-183.8, 96.8, -188.2, 96.8, 1); run(-183.8, 120.7, -188.2, 120.7, 1);
    const F = face([-191, 95], [-191, 122.6]); sign('BROOKS-SHIVERS DINING HALL', [-187.2, 104], [-187.2, 113.6], E - .02, .36, '#5b544a'); prism(F.box(11.4, 16.2, -.1, .12), g, g + 3, { use: 2, wall: DK, trim: W, type: 2, bay: 1.2, storey: 2.4, win: .5, cap: DK });
  }
  { // ── Ken and Nancy Evans Welcome Center: two low brick wings, a tan wall, glass under a raised roof ──
    const b = by['nancy-and-ken-evans-welcome-center'], g = b.g, R = '#94493a', br = { wall: R, type: 3, cap: '#d9d8d0' }, gl = { use: 2, wall: DK, trim: '#3b3f42', type: 2, bay: 1.5, storey: 2.4, win: .5, cap: DK };
    const N = [201.5, -553, 209.5, -545, 231, -553, 230.5, -562, 216, -560.5], So = [212.6, -571, 230.4, -574.4, 229, -582.5, 211.5, -578.5]; for (const r of [N, So]) { prism(r, g - .6, g + 5, br); prism(r, g + 5, g + 5.3, plain('#c9bda3')); }
    prism([216, -560.2, 230.4, -561.8, 230.4, -574.4, 215.4, -570.8], g - .6, g + 4, gl); prism([215.6, -559, 230.8, -561, 230.8, -575, 215, -571.6], g + 4, g + 4.35, plain('#4a4e51'), 1); prism([217, -561, 230, -562.6, 230, -573.8, 216.4, -570.6], g + 4.3, g + 6.3, { ...gl, bay: 1.9 }); prism([214, -558, 231.6, -560, 231.6, -576, 213.4, -573], g + 6.3, g + 6.65, plain('#55595c'), 1);
    // the tan wall wraps the west corner; a dark green door beside it
    const F = face([209.5, -545], [201.5, -553]), V = face([201.5, -553], [216, -560.5]); prism(F.box(6.6, F.len + .12, -.2, .12), g - .3, g + 5.1, plain('#d8bd8c')); prism(V.box(-.12, 6.5, -.2, .12), g - .3, g + 5.1, plain('#d8bd8c')); prism(F.box(1.6, 3, -.2, .1), g, g + 3.4, plain('#1f3a30')); prism(F.box(-.05, F.len + .15, -.2, .2), g - .4, g + .5, plain('#c9bda3'));
    const D = face([216, -560.4], [215.4, -570.6]); prism(D.box(1, D.len - 1, -.1, 3), g + 3.1, g + 3.4, plain('#4a4e51'), 1); for (const u of [1.6, D.len - 1.6]) { const [x, y] = D.at(u, 2.6); col(x, y, .13, g - .3, g + 3.1, '#6b7074', 10); K.posts.push([x, y, .18]); } sign('WELCOME CENTER', D.at(2, 3.02), D.at(D.len - 2, 3.02), g + 3.42, .5, '#f2efe6');
  }
}
