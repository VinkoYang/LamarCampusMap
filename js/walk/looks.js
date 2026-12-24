// How each building looks. Read from photographs by eye: colours and window layouts are close, not measured.
// type: 0 single windows, 1 tall slots, 2 curtain wall, 3 blank, 4 panels, 5 ribbon windows, 6 louvres,
//       7 library front, 8 concrete frets, 9 big sloped frames, 10 stone-framed tall windows
export const T = { WINDOWS: 0, SLOTS: 1, CURTAIN: 2, BLANK: 3, PANELS: 4, RIBBON: 5, LOUVRE: 6, LIBRARY: 7, FRETS: 8, FRAMES: 9, TALL: 10 };
const brick = '#b06d50', dark = '#935341', cream = '#ddd2bb', stone = '#e6dfd0', white = '#efece4', steel = '#5b6064';
const mid = { wall: brick, trim: white, cap: white, type: T.SLOTS, bay: 3.6, win: .95, storey: 4.1 };
const village = { wall: '#a9613f', trim: stone, cap: stone, type: T.WINDOWS, bay: 3.3, win: .36, storey: 2.95 };
export const LOOKS = {
  'cherry-engineering': { ...mid, type: T.BLANK, edges: { 19: { type: T.SLOTS }, 20: { type: T.SLOTS }, 22: { type: T.SLOTS }, 27: { type: T.SLOTS, bay: 5.4 }, 9: { type: T.SLOTS }, 10: { type: T.SLOTS }, 14: { type: T.SLOTS }, 28: { type: T.SLOTS } } },
  'mary-john-gray-library': { custom: 1, wall: '#ab5a3f', trim: steel, cap: '#7b7f82' },
  'setzer-student-center': { wall: '#a45b43', trim: stone, cap: stone, type: T.BLANK, storey: 5, bay: 4.3, win: .7, edges: { 5: { skip: 1 }, 6: { skip: 1 }, 9: { type: T.TALL }, 10: { type: T.TALL }, 12: { type: T.TALL }, 13: { type: T.TALL }, 16: { type: T.TALL } } },
  'barnes-noble-at-lamar-university': { custom: 1, wall: '#a45b43', trim: stone, cap: '#4a4c4e' },
  'montagne-center': { custom: 1, wall: white, trim: '#b3142b', cap: white },
  'wayne-a-reaud-building': { wall: dark, trim: stone, cap: stone, type: T.WINDOWS, bay: 4.2, win: .27, storey: 4.7, base: 1.1 },
  'dade-phelan-building': { wall: '#a15a42', trim: stone, cap: stone, type: T.TALL, bay: 5, storey: 4.6, win: .7 },
  'science-technology-building': { custom: 1, wall: '#9f5842', trim: steel, cap: '#8d9194' },
  'plummer': { wall: white, trim: white, cap: white, type: T.FRETS, bay: 1.7, storey: 2.45, win: .5, smooth: 1, hole: [202.5, 245.5, 8.6], eave: 1.6 },
  'science-auditorium': { wall: '#b0694c', trim: white, cap: white, type: T.FRAMES, bay: 5.2, storey: 6, win: .5, eave: 1.8 },
  'wimberly': { wall: cream, trim: '#8b8272', cap: white, type: T.RIBBON, bay: 3.2, win: .5, storey: 3.6, smooth: 1 },
  'lucas-engineering': { wall: cream, trim: '#8b8272', cap: white, type: T.RIBBON, bay: 3, win: .5, storey: 3.7, smooth: 1 },
  'h-c-galloway-college-of-business': { ...mid, type: T.RIBBON, win: .5, storey: 3.5 },
  'family-consumer-sciences': { ...mid, wall: '#b7785a', type: T.RIBBON, win: .45 },
  'maes': mid, 'education': mid, 'archer-building': mid, 'geology': mid, 'chemistry': { ...mid, wall: '#ab5d3f' }, 'hayes-biology': { ...mid, bay: 4.6 },
  'social-behavioral-sciences': { ...mid, wall: '#b06a48', win: 1.2, bay: 4.4 }, 'mamie-mcfaddin-ward': { ...mid, bay: 5.5 }, 'carl-parker-building': { ...mid, bay: 5 },
  'dishman-art-museum': { ...mid, type: T.BLANK, wall: '#a05f43' }, 'university-theatre-kvlu': { ...mid, type: T.BLANK }, 'theater-arts': { ...mid, type: T.BLANK }, 'rothwell-recital-hall': { ...mid, type: T.BLANK },
  'james-m-jimmy-simmons-music-building': { ...mid, bay: 6 }, 'communication': { ...mid, bay: 5 }, 'speech-and-hearing': { ...mid, wall: '#a56245', bay: 5 },
  'sheila-umphrey-recreational-sports-center': { wall: '#9d4e35', trim: stone, cap: '#5f8a93', type: T.WINDOWS, bay: 6, win: .38, storey: 5 },
  'gentry-hall-cardinal-village-i': village, 'morris-hall-cardinal-village-ii': village, 'combs-hall-cardinal-village-iii': village, 'campbell-hall-cardinal-village-iv': village, 'monroe-hall-cardinal-village-v': village,
  'brooks-shivers-dining-hall': { ...village, type: T.TALL, bay: 4.6, storey: 4.6, win: .7 },
  'john-gray-center-a': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 }, 'john-gray-center-b': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 },
  'nancy-and-ken-evans-welcome-center': { wall: '#9f5842', trim: stone, cap: stone, type: T.TALL, bay: 4, storey: 4.6, win: .7 },
  'dauphin-athletic-complex': { ...mid, type: T.RIBBON, win: .45, storey: 4 },
};
const HOUSE = ['#d9d4c8', '#c9c2b2', '#b9b4a8', '#e2ded4', '#a9a79c', '#a8694c'];
export const lookOf = (b, seed) => LOOKS[b.id] || (b.id ? { ...mid, bay: 4.4 } : { wall: HOUSE[Math.floor(seed * HOUSE.length)], trim: '#e6e2d8', cap: '#d8d3c8', type: T.WINDOWS, bay: 3.6, win: .26, storey: 3, smooth: 1 });

// Parts that a plain outline cannot give. K comes from buildings.js; x = east, y = north, heights in metres above sea.
export function landmarks(K, by) {
  const { prism, wall, lid, face, sign, gable, box, poly } = K, S = '#e6dfd0', W = '#efece4', DK = '#3d4245', G = '#8f9598';
  const col = (x, y, r, y0, y1, c, n = 14) => prism(poly(x, y, r, n), y0, y1, { wall: c, type: 3, smooth: 1, cap: c });
  { // ── Gray Library after the 2024-26 renovation: brick towers, glass between them ──
    const b = by['mary-john-gray-library'], g = b.g, B = '#ab5a3f', H = 34.3, tw = { wall: B, type: 3, cap: B }, cw = { wall: '#a5553b', trim: '#6c7174', type: 7, bay: 8.4, storey: 4.15, win: .5, cap: '#c9c9c4' };
    prism(box(-85.6, 183.4, -43, 219.6), g, g + H - 1.6, cw);
    prism(box(-86.4, 182.6, -42.2, 220.4), g + H - 1.6, g + H - .5, { wall: '#85898b', type: 3, smooth: 1, cap: '#a3a6a4' });
    for (const [x0, y0, x1, y1, h] of [[-88, 216.5, -81.4, 222.8, 36.2], [-48.2, 216.5, -41.6, 222.8, 36.2], [-88, 180.2, -81.4, 186.5, 36.2], [-48.2, 180.2, -41.6, 186.5, 36.2],
      [-96.8, 212.6, -85, 218.4, 31.6], [-96.8, 184.4, -85, 190, 31.6], [-44, 212.6, -38.6, 218.2, 31.6], [-44, 185.6, -38.6, 190.6, 31.6]]) prism(box(x0, y0, x1, y1), g - .5, g + h, tw);
    const lob = { wall: '#34393c', trim: '#777d80', type: 2, bay: 1.9, storey: 2.6, win: .5, cap: G }, can = { wall: '#8b9194', type: 3, smooth: 1, cap: '#a5aaac' };
    prism(box(-81.4, 219.6, -48.2, 224), g - .3, g + 5, lob); prism(box(-83.5, 219.8, -46, 228.2), g + 5, g + 5.7, can, 1);
    prism(box(-81.4, 179.3, -48.2, 183.4), g - .3, g + 5, lob); prism(box(-83.5, 175.2, -46, 183.2), g + 5, g + 5.7, can, 1);
    prism(box(-43, 190.6, -36.4, 212.6), g - .3, g + 6.4, lob); prism(box(-42.6, 188.4, -30.6, 214.6), g + 6.4, g + 7.2, can, 1);
    for (const y of [190, 197.6, 205.4, 213]) col(-31.8, y, .24, g - .3, g + 6.4, '#6d7376', 10);
    for (const x of [-82, -71, -59, -47.4]) { col(x, 227.2, .22, g - .3, g + 5, '#6d7376', 10); col(x, 176.2, .22, g - .3, g + 5, '#6d7376', 10); }
    sign('MARY AND JOHN GRAY LIBRARY', [-30.5, 192], [-30.5, 211], g + 6.42, .62, '#ffffff');
  }
  { // ── Setzer: two-storey pavilion with a loggia, the curved glazed front, the tall west porch ──
    const b = by['barnes-noble-at-lamar-university'], g = b.g, A = [-30.2, 339.5], C = [-19.1, 361.2], D = [-37.6, 370.1], E = [-48.5, 349.5];
    const br = { wall: '#a45b43', trim: S, type: 3, cap: S };
    const F = face(A, C), L = F.len;                       // south-east front
    prism([...E, ...A, ...C, ...D], g - .5, g + 4.6, { ...br, edges: { 1: { type: 10, bay: L / 5, storey: 4.6, win: .74 }, 0: { type: 10, bay: 4.4, storey: 4.6, win: .7 } } });
    prism(F.box(-.5, L + .5, -.5, .45), g + 4.6, g + 5.15, { wall: S, type: 3, smooth: 1, cap: S });
    prism(F.box(1.6, L - 1.6, -10, -3), g + 5, g + 10.2, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.7, storey: 2.6, win: .5, cap: DK });
    for (const u of [.9, L * .27, L * .5, L * .73, L - .9]) prism(F.box(u - .5, u + .5, -1.1, -.1), g + 5.1, g + 10, { wall: W, type: 3, smooth: 1, cap: W });
    for (const u of [.6, L - 1.4]) prism(F.box(u, u + .8, -11, -1), g + 5, g + 10, { wall: '#a45b43', type: 3, cap: S });
    prism(F.box(-.2, L + .2, -11, .2), g + 10, g + 10.7, { wall: W, type: 3, smooth: 1, cap: W });
    prism(F.box(-3.6, L + 3.6, -14, 3.8), g + 11, g + 11.55, { wall: '#3c4044', type: 3, smooth: 1, cap: '#6b6f72' }, 1);
    for (let u = -3; u < L + 3.4; u += 1.5) prism(F.box(u, u + .22, -13.6, 3.4), g + 10.7, g + 11, { wall: '#55504a', type: 3, smooth: 1, cap: '#55504a' }, 1);
    for (let u = .4; u < L; u += .16) prism(F.box(u, u + .02, .16, .18), g + 5.1, g + 6.1, { wall: '#777', type: 3, smooth: 1, cap: '#777' });
    prism(F.box(.2, L - .2, .14, .2), g + 6.1, g + 6.18, { wall: '#777', type: 3, smooth: 1, cap: '#777' });
    prism(F.box(L * .3, L * .7, 0, 1.6), g + 3.6, g + 3.85, { wall: DK, type: 3, smooth: 1, cap: DK }, 1);
    sign('SETZER STUDENT CENTER', F.at(L * .28, .5), F.at(L * .72, .5), g + 4.66, .42, '#3a3a38');
    // the curve between the pavilion and the south corner
    const P = [-57.6, 325.7], Q = [-44.6, 345.4], M = [-47.6, 333.2], pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, s = 1 - t; pts.push(s * s * P[0] + 2 * s * t * M[0] + t * t * Q[0], s * s * P[1] + 2 * s * t * M[1] + t * t * Q[1]); }
    prism([...pts, -52, 351], g - .5, g + 7.6, { wall: '#a45b43', trim: S, type: 10, bay: 2.55, storey: 7.4, win: .72, cap: S, run: 1 });
    // west porch
    const c = by['setzer-student-center'], V = face([-123.8, 400.7], [-133.6, 381.2]), v = V.len, q = c.g;
    prism(V.box(3, v - 3, -.4, .25), q, q + 8.6, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.8, storey: 2.9, win: .5, cap: DK });
    for (const u of [3.2, 8.4, v - 9.4, v - 4.2]) for (const n of [1.2, 7.4]) prism(V.box(u, u + 1.1, n, n + 1.1), q - .4, q + 10.2, { wall: W, type: 4, bay: 2, storey: 2.4, smooth: 1, cap: W });
    prism(V.box(0, v, -3, 11), q + 10.2, q + 10.8, { wall: '#44484b', type: 3, smooth: 1, cap: '#8b8f91' }, 1);
    for (let u = .6; u < v; u += 1.6) prism(V.box(u, u + .25, -2.6, 10.6), q + 9.85, q + 10.2, { wall: '#5a554f', type: 3, smooth: 1, cap: '#5a554f' }, 1);
  }
  { // ── Montagne Center: white panel box, red band, open corner with the big stairs ──
    const b = by['montagne-center'], g = b.g, r = b.ring, p = i => [r[2 * i], r[2 * i + 1]], N = p(0), E = p(1), So = p(2), We = p(3), H = b.h, w = { wall: W, type: 4, bay: 2.9, storey: 1.5, smooth: 1, cap: '#f3f2ee' };
    const mix = (a, c, d) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [a[0] + (c[0] - a[0]) * d / l, a[1] + (c[1] - a[1]) * d / l]; };
    const a = mix(So, We, 17), c = mix(So, E, 17), inn = [a[0] + c[0] - So[0], a[1] + c[1] - So[1]];
    prism([...N, ...We, ...a, ...inn, ...c, ...E], g - .5, g + 3.4, { ...w, trim: '#c8c8c4', type: 5, bay: 3, storey: 3.4, win: .5 });
    prism([...N, ...We, ...a, ...inn, ...c, ...E], g + 3.4, g + 4.4, { wall: '#b3142b', type: 3, smooth: 1, cap: '#b3142b' });
    prism([...N, ...We, ...a, ...inn, ...c, ...E], g + 4.4, g + 12, w); prism([...N, ...We, ...So, ...E], g + 12, g + H, w, 1);
    const ci = [So[0] + (inn[0] - So[0]) * .12, So[1] + (inn[1] - So[1]) * .12]; col(...ci, .8, g, g + 12, W); const m1 = mix(So, We, 9), m2 = mix(So, E, 9); col(m1[0] + .6, m1[1] + .8, .6, g, g + 12, W); col(m2[0] - .4, m2[1] + .9, .6, g, g + 12, W);
    const F = face(a, inn), R = face(inn, c); for (const f of [F, R]) { prism(f.box(1, f.len - .4, 0, .3), g + 4.3, g + 7.6, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.7, storey: 3.3, win: .5, cap: DK }); prism(f.box(1, f.len - .4, 0, .5), g + 7.6, g + 9.4, { wall: '#b3142b', type: 3, smooth: 1, cap: '#b3142b' }); }
    sign('MONTAGNE CENTER', F.at(2, .55), F.at(F.len - 2, .55), g + 7.95, 1.05, '#ffffff'); sign('GATE 1', R.at(4, .55), R.at(R.len - 4, .55), g + 7.95, 1.05, '#ffffff');
    // stairs run out from the corner toward the south-west
    const dx = (So[0] - inn[0]), dy = (So[1] - inn[1]), l = Math.hypot(dx, dy), u = [dx / l, dy / l], n = [-u[1], u[0]], at = (s, t) => [inn[0] + u[0] * s + n[0] * t, inn[1] + u[1] * s + n[1] * t];
    prism([...a, ...So, ...c, ...inn], g - .5, g + 4.3, { wall: W, type: 3, smooth: 1, cap: '#d9d7d0' });
    for (let i = 0; i < 24; i++) { const s = l - 1 + i * .42; prism([...at(s, -9), ...at(s + .42, -9), ...at(s + .42, 9), ...at(s, 9)].reduce((o, v) => (o.push(v), o), []), g - .5, g + 4.3 - i * .18, { wall: '#dcdad3', type: 3, smooth: 1, cap: i % 2 ? '#d2d0c8' : '#dedcd5' }); }
    for (const t of [-9.5, 9.5]) prism([...at(l - 2, t - .45), ...at(l + 9.5, t - .45), ...at(l + 9.5, t + .45), ...at(l - 2, t + .45)], g - .5, g + 4.9, { wall: W, type: 3, smooth: 1, cap: W });
  }
  { // ── Reaud: cream porticoes, big end windows, cupola ──
    const b = by['wayne-a-reaud-building'], g = b.g;
    const port = (A, B, depth, h) => { const F = face(A, B), L = F.len;
      prism(F.box(-.2, L + .2, -.4, depth + 1), g - .5, g + .75, { wall: dark, type: 3, cap: '#c9bfae' });
      for (let i = 0; i < 6; i++) { const u = 1 + (L - 2) * [0, .12, .32, .68, .88, 1][i]; prism(F.box(u - .75, u + .75, depth - 1.1, depth + .4), g + .7, g + 2, { wall: S, type: 3, smooth: 1, cap: S }); prism(F.box(u - .5, u + .5, depth - .85, depth + .15), g + 2, g + h, { wall: S, type: 3, smooth: 1, cap: S }); }
      prism(F.box(-.3, L + .3, -.5, depth + .5), g + h, g + h + 1.5, { wall: S, type: 3, smooth: 1, cap: S }, 1); gable(F, -.8, L + .8, -8, depth + 1, g + h + 1.5, 4.2, S, '#4a4d52');
      prism(F.box(L * .3, L * .7, -.2, .35), g + .7, g + h, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.6, storey: 2.7, win: .5, cap: DK }); };
    port([87.5, -487], [105.3, -487], 8.5, 12); port([104.1, -463.5], [89.1, -463.5], 2.5, 12);
    for (const [A, B] of [[[66.3, -470], [66.3, -486]], [[121.8, -484.5], [121.6, -468.5]], [[81.7, -433], [65.4, -433.2]]]) { const F = face(A, B); prism(F.box(F.len / 2 - 3.6, F.len / 2 + 3.6, -.2, .25), g + 5.2, g + 13.6, { wall: '#30363a', trim: S, type: 2, bay: 1.8, storey: 2.8, win: .5, cap: S }); }
    prism(box(93.6, -479.6, 98.6, -474.6), g + 19, g + 22.6, { wall: W, type: 3, smooth: 1, cap: W }); prism(poly(96.1, -477.1, 1.9, 8), g + 22.6, g + 25.4, { wall: W, trim: W, type: 10, bay: 1.4, storey: 2.8, win: .5, smooth: 1, cap: '#4a4d52' }); K.cone(96.1, -477.1, 2.3, g + 25.4, 2.6, '#4a4d52');
  }
  { // ── Science & Technology: brick bar, louvred west side, glass corner under a steel pergola ──
    const b = by['science-technology-building'], g = b.g, br = { wall: '#9f5842', trim: '#c9cbc8', type: 10, bay: 6.4, storey: 9.6, win: .7, cap: '#9ea2a4' };
    prism([-32.3, -189.6, -32.3, -144, -3.5, -144, -3.5, -189.6], g - .5, g + 9.4, { ...br, edges: { 0: { type: 3 }, 1: { type: 0, win: .36, bay: 4, storey: 4.6 }, 2: { type: 2, bay: 2, storey: 3.2, wall: '#4b4f52', trim: '#8a8f91' } } });
    prism([-37.6, -204, -37.6, -189.6, 62.5, -189.6, 62.5, -219.4, -14, -219.4, -14, -204].reverse().reduce((o, v, i, a) => (i % 2 ? o.push(v, a[i - 1]) : 0, o), []), g - .5, g + 10.4, br);
    prism(box(-12, -209.6, 58, -195.6), g + 10.4, g + 14.8, { wall: '#777d81', type: 4, bay: 1.2, storey: 4.4, smooth: 1, cap: '#b8bbbc' });
    prism(box(-37.6, -214.4, -14, -204), g - .5, g + 10.2, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 2, storey: 2.55, win: .5, cap: '#9ea2a4' });
    prism(box(-14, -219.8, -2, -219.2), g - .5, g + 9.6, { wall: '#cbb891', type: 4, bay: 1.3, storey: .8, smooth: 1, cap: '#cbb891' }); sign('SCIENCE + TECHNOLOGY', [-13.4, -219.95], [-3.4, -219.95], g + 7, .55, '#4a4438');
    prism(box(-41.2, -214.4, -40.6, -146), g + 3.4, g + 11.4, { wall: '#7d4a38', trim: '#4e2c21', type: 6, bay: 5, storey: .34, win: .5, smooth: 1, cap: '#7d4a38' }, 1);
    for (let y = -214; y <= -146; y += 6.8) prism(box(-41.1, y - .15, -40.7, y + .15), g - .5, g + 3.4, { wall: '#7b8083', type: 3, smooth: 1, cap: G });
    for (const x of [-40.6, -31, -21.5, -12]) col(x, -224.4, .26, g - .5, g + 10.8, '#868b8e', 10);
    for (const y of [-224.4, -219.6, -214.8]) prism(box(-41.2, y - .15, -11, y + .15), g + 10.8, g + 11.3, { wall: '#868b8e', type: 3, smooth: 1, cap: '#868b8e' }, 1);
    for (let x = -41; x < -11; x += .8) prism(box(x, -224.8, x + .16, -204), g + 11.3, g + 11.55, { wall: '#7a7f82', type: 3, smooth: 1, cap: '#7a7f82' }, 1);
  }
  { // ── Cherry: entrances where the floor plans have doors, white canopies, the name in white letters ──
    const g = by['cherry-engineering'].g;
    const ent = (A, B, u, name) => { const F = face(A, B); prism(F.box(u - 3.1, u + 3.1, -.3, .12), g - .3, g + 7.5, { wall: '#2c3236', trim: '#dfe0dc', type: 2, bay: 1.24, storey: 3.75, win: .5, cap: DK }); prism(F.box(u - 3.4, u + 3.4, 0, 2.3), g + 3.2, g + 3.95, { wall: '#ded8c9', type: 3, smooth: 1, cap: '#ded8c9' }, 1); prism(F.box(u - 4, u + 4, 0, 3), g - .4, g + .12, { wall: '#c9c5ba', type: 3, smooth: 1, cap: '#c9c5ba' });
      if (name) { const k = u + 5, f = k + 11 < F.len ? [k, k + 7.5] : [u - 12, u - 4.5]; sign('LLOYD B. CHERRY', F.at(f[0], .1), F.at(f[1] - 1, .1), g + 5, .62, '#f4f2ea'); sign('ENGINEERING', F.at(f[0], .1), F.at(f[1], .1), g + 4.1, .8, '#f4f2ea'); } };
    ent([22.7, 61.4], [44.7, 84.1], 8, 1); ent([42.9, 86.9], [68.2, 112.9], 22); ent([70.3, 111.1], [100.2, 141.3], 10); ent([31.2, 123.7], [22.9, 131.7], 5); ent([100.2, 141.3], [62.9, 140.8], 26, 1); ent([-45.3, 78.2], [-35, 70.2], 9.5);
  }
  { // ── covered walks (white from Plummer to Wimberly, grey elsewhere) ──
    const run = (P, h, w, c, post) => { for (let i = 0; i + 1 < P.length; i++) { const F = face(P[i], P[i + 1]), g = K.ground(...P[i]); prism(F.box(-w / 2, F.len + w / 2, -w / 2, w / 2), g + h, g + h + .35, { wall: c, type: 3, smooth: 1, cap: c }, 1); for (let u = 1; u < F.len; u += 4.2) for (const n of [-w / 2 + .3, w / 2 - .5]) { const q = F.at(u, n); prism(F.box(u, u + .22, n, n + .22), K.ground(...q) - .3, g + h, { wall: post, type: 3, smooth: 1, cap: post }); } } };
    run([[-52, 175], [-53.5, 84], [-39.5, 53.5], [20, 52], [42, 74]].slice(1), 3, 2.6, '#6f7271', '#8f9290');
    run([[-14, 262], [-15.5, 196]], 3, 2.6, '#6f7271', '#8f9290');
    run([[-64, 478], [-18, 442], [30, 398], [58, 374], [88, 345]], 3, 2.8, '#c9c7bf', '#d6d4cb');
    run([[128, 258], [160, 257], [169, 262], [166, 274], [152, 290]], 3.3, 3, '#f0eee8', '#f0eee8'); run([[165, 262], [178, 256]], 3.3, 3, '#f0eee8', '#f0eee8');
  }
}
export { dark as DARK };
