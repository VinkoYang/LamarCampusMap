// Outside of the Montagne Center (Neches Arena): a white panel box with a terrace cut into each of its four corners.
// From the lidar: the outline and height, the terraces at 11.35 m, 4.8 m over the ground, and the big stairs that go down from three of them: from the west and
// the north corner to the north-west, from the south corner to the south-west. The east terrace looks over the stadium and has no stairs. The suites on the
// stadium side have their outline and roof heights from there too.
// From photographs: how a corner is cut, the round columns, the glass wall across the corner with its dark sign, GATE 1 at the west corner, the red rails, the
// red bands with the name over the windows, and the sign of the arena. By eye: number of steps, all smaller sizes. The names of the other gates are not in any
// photograph, so their signs carry no number.
// No code of its own runs later: looks.js calls montagneOutside() and covered.js calls montagneStairs(), once each. tools/build_montagne.py has the same numbers.
const CUT = 16.3, DEEP = 1.4, UP = 4.8, SOFFIT = 13.2, RISE = .17;
const WHITE = '#e9e6dc', s = (wall, o = {}) => ({ wall, type: 3, smooth: 1, cap: wall, ...o }), STONE = s('#dcdad3', { cap: '#d3d0c7' }), RED = s('#b3142b'), BLACK = s('#22262b'), GLASS = { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.7, storey: 3.5, win: .5, cap: '#30363a' };

// the four corners. a is the wall that ends at the corner and b the one that begins there, going counter-clockwise; stairs: on wall F, between u0 and u1 at the top
function corners(K, b) {
  const r = b.ring, P = [0, 1, 2, 3].map(i => [r[2 * i], r[2 * i + 1]]), far = f => P.reduce((a, c) => f(c) > f(a) ? c : a), N = far(c => c[1]), E = far(c => c[0]), S = far(c => -c[1]), W = far(c => -c[0]), z = b.g + UP;
  const L = [['n', E, N, W], ['w', N, W, S], ['s', W, S, E], ['e', S, E, N]].map(([key, p, c, q]) => {
    const a = K.face(p, c), f = K.face(c, q), l = a.len, cut = [a.at(l - CUT, 0), a.at(l - CUT, -DEEP), f.at(CUT, -DEEP), f.at(CUT, 0)];
    const stair = { w: { F: a, A: p, B: c, u0: l - 9.3, u1: l - .6, tap: 0, flare: 1, k: 29, run: .31, rails: [l - 7, l - 4.6, l - 2.2] }, n: { F: f, A: c, B: q, u0: .6, u1: 9.3, tap: -1, flare: 0, k: 29, run: .31, rails: [2.2, 4.6, 7] }, s: { F: a, A: p, B: c, u0: l - CUT, u1: l - .3, tap: .98, flare: .16, k: 29, run: .28, rails: [l - 7.1, l - 3.7] } }[key];
    return { key, c, a, f, l, z, cut, stair, across: K.face(cut[1], cut[2]), floor: [...cut, c].flat(), open: [a.at(l - CUT + .3, -DEEP), a.at(l - CUT + .3, .7), a.at(l + .7, .7), f.at(CUT - .3, .7), f.at(CUT - .3, -DEEP)].flat() };
  }); return { N, E, S, W, z, L };
}
// the open edges of a terrace: [wall, from, to], without the top of the stairs
const edges = q => { const t = q.stair, o = [[q.a, q.l - CUT, q.l - .1], [q.f, .1, CUT]].flatMap(([F, u0, u1]) => t?.F !== F ? [[F, u0, u1]] : [[F, u0, t.u0], [F, t.u1, u1]]); return o.filter(e => e[2] - e[1] > .4); };
const posts = q => [q.a.at(q.l - 1, -1), q.a.at(q.l - 8.6, -.9), q.f.at(8.6, -.9)];

export function montagneOutside(K, b) {
  const { prism, face, sign } = K, g = b.g, H = b.h, { N, E, S, W, z, L } = corners(K, b), panel = s(WHITE, { type: 4, bay: 2.72, storey: 1.65, cap: '#f3f2ee' });
  prism(L.flatMap(q => q.cut.flat()), g - .5, g + SOFFIT, panel); prism([...N, ...W, ...S, ...E], g + SOFFIT, g + H, panel, 1);
  for (const q of L) {
    prism(q.floor, g - .5, z, s(WHITE, { cap: STONE.cap })); for (const [x, y] of posts(q)) prism(K.poly(x, y, .55, 16), z - .1, g + SOFFIT + .05, s(WHITE));
    // the glass across the corner, and the dark sign over it with its two pairs of lines
    const R = q.across, m = R.len / 2, box = (u0, u1, n0, n1, y0, y1, l) => prism(R.box(m + u0, m + u1, n0, n1), y0, y1, l), put = (t, u0, u1, y, h, c) => sign(t, R.at(m + u0, .34), R.at(m + u1, .34), y, h, c);
    box(-9.35, 9.35, 0, .2, z, z + 3.45, GLASS); box(-8.3, 8.3, 0, .32, z + 3.45, z + 5.55, BLACK);
    for (const [u0, u1] of q.key === 'w' ? [[-8.1, -6.4], [-4.3, -2.9], [2.9, 4.3], [6.4, 8.1]] : [[-8.1, -5.4], [-3.3, 3.3], [5.4, 8.1]]) for (const y of [4.12, 4.62]) { box(u0, u1, .3, .34, z + y, z + y + .22, s('#f2f0ec')); box(u0, u1, .3, .335, z + y - .05, z + y + .27, RED); }
    const at = q.key === 'w' ? 5.35 : 4.35; for (const e of [-1, 1]) put('LU', e * at - .95, e * at + .95, z + 3.72, 1.55, '#d3202f'); if (q.key === 'w') put('GATE 1', -2.7, 2.7, z + 3.85, 1.3, '#f2f0ec');
    for (const [F, u0, u1] of edges(q)) { prism(F.box(u0, u1, -.34, -.26), z, z + .92, BLACK); prism(F.box(u0, u1, -.38, -.22), z + .92, z + 1.08, RED); }
    const t = q.stair; if (!t) continue; const { F, k, run } = t, lo = n => t.u0 + t.tap * n, hi = n => t.u1 + t.flare * n;
    for (let i = 0; i < k; i++) { const n = i * run, e = n + run; prism([...F.at(lo(n), n), ...F.at(hi(n), n), ...F.at(hi(e), e), ...F.at(lo(e), e)], g - 1, z - RISE * i, { ...STONE, cap: i % 2 ? '#cfccc3' : '#dcdad2' }); }
    // a white wall on each side, with a top that goes down with the steps
    for (const [u, v] of [[lo, -.25], [hi, .25]]) { const e = k * run + .35, y = n => z + .95 - RISE / run * Math.max(0, n), Q = (n, o, h) => [...F.at(u(Math.max(0, n)) + o, n), h], p = [-.3, 0, e]; for (let i = 0; i < 2; i++) { const [c, d] = [p[i], p[i + 1]], q4 = (...L) => K.poly3(L, WHITE); q4(Q(c, v - .25, y(c)), Q(c, v + .25, y(c)), Q(d, v + .25, y(d)), Q(d, v - .25, y(d))); for (const o of [v - .25, v + .25]) q4(Q(c, o, g - 1), Q(d, o, g - 1), Q(d, o, y(d)), Q(c, o, y(c))); } for (const n of [-.3, e]) K.poly3([Q(n, v - .25, g - 1), Q(n, v + .25, g - 1), Q(n, v + .25, y(n)), Q(n, v - .25, y(n))], WHITE); }
  }
  // the windows between two corners, under a red band with the name
  for (const [A, B, d] of [[W, S, 23], [N, W, 24.5]]) { const F = face(A, B), u0 = d, u1 = F.len - d, m = F.len / 2; prism(F.box(u0, u1, -.1, .06), z, z + 2.7, { ...GLASS, storey: 2.8 }); prism(F.box(u0 - .2, u1 + .2, -.1, .3), z + 2.7, z + 4.1, RED); prism(F.box(u0 - .2, u1 + .2, -.1, .34), g - .5, z, s(WHITE)); prism(F.box(u0, u1, .22, .3), z + .85, z + 1, RED);
    const n = Math.round((u1 - u0) / 5); for (let i = 0; i <= n; i++) prism(K.poly(...F.at(u0 + .3 + (u1 - u0 - .6) * i / n, .02), .3, 12), z, z + 2.75, s(WHITE)); sign('MONTAGNE CENTER', F.at(m - 4.6, .33), F.at(m + 4.6, .33), z + 2.92, 1, '#ffffff'); }
  // the sign of the arena, on both walls at the west corner
  { const l = L.find(q => q.key === 'w'); for (const [F, u] of [[l.a, l.l - 18], [l.f, 1.4]]) { prism(F.box(u, u + 2.8, 0, .14), g + 17.3, g + 20, s('#f4f3ef')); prism(F.box(u + .12, u + 2.68, 0, .18), g + 17.42, g + 19.88, s('#78b833')); sign('n', F.at(u + .4, .2), F.at(u + 2.4, .2), g + 17.35, 2.5, '#234f9c'); sign('neches arena', F.at(u + 3.4, .06), F.at(u + 16.6, .06), g + 18.05, 2.1, '#234f9c'); sign('FEDERAL CREDIT UNION', F.at(u + 3.5, .06), F.at(u + 11.2, .06), g + 17.3, .72, '#6da32f'); } }
  // on the stadium side the suites hang out over the bank: the Morgan Suites, with the Red Room above them. Floor levels, mullions and columns are by eye
  const V = face(S, E), glass = { wall: '#23343f', trim: '#dfe3e4', type: 2, bay: 2.3, storey: 4.1, win: .5, cap: '#e9e8e4' }, pan = s(WHITE, { cap: '#f3f2ee' }), s0 = 30.5, s1 = 62.6;
  prism(V.box(s0 + .3, s1 - .3, -.2, 7.8), g + 8.4, g + 16.6, glass, 1); prism(V.box(36.7, 55.8, 7.7, 9.5), g + 8.4, g + 12.1, { ...glass, storey: 3.7 }, 1); prism(V.box(36.4, 56.1, 7.6, 9.8), g + 12.1, g + 12.55, pan, 1);
  prism(V.box(s0, s1, -.2, 8.2), g + 7.8, g + 8.4, { ...pan, wall: '#b3142b', cap: '#b3142b' }, 1); prism(V.box(36.4, 56.1, 8.1, 9.8), g + 7.8, g + 8.4, { ...pan, wall: '#b3142b', cap: '#d9d7d0' }, 1); prism(V.box(s0, s1, -.2, 8.2), g + 16.6, g + 17.35, pan, 1); prism(V.box(s0 + .1, s1 - .1, 7.7, 7.95), g + 12.35, g + 12.95, pan, 1);
  for (const u of [s0, s1 - .5]) prism(V.box(u, u + .5, -.2, 8.2), g + 8.4, g + 16.6, pan, 1); for (let u = s0 + 1.2; u < s1; u += 5.94) prism(K.poly(...V.at(u, 7), .32, 12), g - 5, g + 7.8, s(WHITE));
}

// what you stand on and what stops you. E is entrance() of covered.js
export function montagneStairs(K, world, b, E) {
  const { z, L } = corners(K, b), line = (p, q, r) => world.solid.line(p[0], -p[1], q[0], -q[1], r);
  for (const q of L) {
    const t = q.stair, base = { n0: -CUT - .2, n1: 0, z, bare: 1, walls: 0, rise: RISE, poly: q.floor, open: q.open };
    // the slope reaches into the side walls; where it stopped short of the treads, their risers would count as walls
    if (t) { const n = t.k * t.run; E({ ...base, A: t.A, B: t.B, u0: t.u0 - .4, u1: t.u1 + .4, tap: t.tap, flare: t.flare, k: t.k, run: t.run, rails: t.rails, U0: Math.min(t.u0 - .4, t.u0 - .4 + t.tap * n, t.F === q.a ? q.l - CUT : 0), U1: Math.max(t.u1 + .4 + t.flare * n, t.F === q.a ? q.l : CUT) }); for (const [u, v, k] of [[t.u0, -.25, t.tap], [t.u1, .25, t.flare]]) line(t.F.at(u + v, -.3), t.F.at(u + v, 0), .25), line(t.F.at(u + v, 0), t.F.at(u + v + k * (n + .35), n + .35), .25); }
    else E({ ...base, A: q.c, B: q.f.at(q.f.len, 0), u0: 0, u1: CUT, U0: 0, U1: CUT, k: 0, run: .3 });
    line(q.across.at(0, .1), q.across.at(q.across.len, .1), .12); for (const i of [0, 2]) line(q.cut[i], q.cut[i + 1], .1); for (const p of posts(q)) world.solid.round(p[0], -p[1], .55); for (const [F, u0, u1] of edges(q)) line(F.at(u0, -.3), F.at(u1, -.3), .1);
  }
}
