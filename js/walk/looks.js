// How each building looks. Read from photographs by eye: colours and window layouts are close, not measured.
// type: 0 single windows, 1 tall slots, 2 curtain wall, 3 blank, 4 panels, 5 ribbon windows, 6 louvres,
//       7 library front, 8 concrete frets, 9 big sloped frames, 10 stone-framed tall windows
export const T = { WINDOWS: 0, SLOTS: 1, CURTAIN: 2, BLANK: 3, PANELS: 4, RIBBON: 5, LOUVRE: 6, LIBRARY: 7, FRETS: 8, FRAMES: 9, TALL: 10 };
const brick = '#b06d50', dark = '#935341', cream = '#ddd2bb', stone = '#e6dfd0', white = '#efece4', steel = '#5b6064';
const mid = { wall: brick, trim: white, cap: white, type: T.SLOTS, bay: 3.6, win: .95, storey: 4.1 };
const village = { wall: '#a9613f', trim: stone, cap: stone, type: T.WINDOWS, bay: 3.3, win: .36, storey: 2.95 };
export const LOOKS = {
  'cherry-engineering': { ...mid, type: T.BLANK, edges: { 19: { type: T.SLOTS }, 20: { type: T.SLOTS }, 22: { type: T.SLOTS }, 27: { type: T.SLOTS, bay: 5.4 }, 28: { type: T.SLOTS } } },
  'mary-john-gray-library': { custom: 1, wall: '#ab5a3f', trim: steel, cap: '#7b7f82' },
  'setzer-student-center': { wall: '#a45b43', trim: stone, cap: stone, type: T.BLANK, storey: 5, bay: 4.3, win: .7, edges: { 11: { type: T.TALL } } },
  'barnes-noble-at-lamar-university': { custom: 1, wall: '#a45b43', trim: stone, cap: '#4a4c4e' },
  'montagne-center': { custom: 1, wall: white, trim: '#b3142b', cap: white },
  'wayne-a-reaud-building': { custom: 1, wall: dark, trim: stone, cap: stone, type: T.WINDOWS, bay: 4.2, win: .27, storey: 4.7, base: 1.1 },
  'dade-phelan-building': { wall: '#a15a42', trim: stone, cap: stone, type: T.TALL, bay: 5, storey: 4.6, win: .7 },
  'science-technology-building': { custom: 1, wall: '#9f5842', trim: steel, cap: '#8d9194' },
  'plummer': { custom: 1, wall: '#a9573a', trim: white, cap: white, hole: court },
  'science-auditorium': { wall: '#b0694c', trim: white, cap: white, type: T.BLANK, eave: 1.3 },
  'texas-success-initiative-developmental-studies': { ...mid, type: T.BLANK, cap: '#46525a' },
  'wimberly': { wall: cream, trim: '#8b8272', cap: white, type: T.RIBBON, bay: 3.2, win: .5, storey: 3.6, smooth: 1 },
  'lucas-engineering': { wall: '#d9c7ab', trim: '#8b8272', cap: '#565a5c', type: T.BLANK, smooth: 1 },
  'h-c-galloway-college-of-business': { ...mid, type: T.RIBBON, win: .5, storey: 3.5 },
  'family-consumer-sciences': { wall: '#dccfb4', trim: '#c9bda3', cap: '#8b8880', type: T.BLANK, smooth: 1, bay: 6, storey: 5, win: .5 },
  'maes': { ...mid, type: T.BLANK }, 'education': { ...mid, type: T.BLANK }, 'archer-building': mid, 'geology': mid, 'chemistry': { custom: 1, wall: '#ad6852', cap: '#7b8084' }, 'hayes-biology': { ...mid, bay: 4.6 },
  'social-behavioral-sciences': { ...mid, wall: '#b06a48', win: 1.2, bay: 4.4 }, 'mamie-mcfaddin-ward': { ...mid, bay: 5.5 }, 'carl-parker-building': { wall: '#d5ccbd', trim: '#4a4e50', cap: '#cfc8ba', type: T.RIBBON, bay: 2.6, win: .4, storey: 5.4, smooth: 1, eave: .9 },
  'dishman-art-museum': { ...mid, type: T.BLANK, wall: '#a05f43' }, 'university-theatre-kvlu': { ...mid, type: T.BLANK }, 'theater-arts': { ...mid, type: T.BLANK }, 'rothwell-recital-hall': { ...mid, type: T.BLANK },
  'james-m-jimmy-simmons-music-building': { ...mid, bay: 6 }, 'communication': { ...mid, type: T.BLANK, cap: '#33373a' }, 'speech-and-hearing': { ...mid, wall: '#a56245', bay: 5 },
  'health-human-performance-complex-building-a': { custom: 1, wall: '#a65f49', cap: '#7b8084' },
  'sheila-umphrey-recreational-sports-center': { custom: 1, wall: '#9d4e35', trim: stone, cap: '#5f8a93', type: T.WINDOWS, bay: 6, win: .38, storey: 5 },
  'gentry-hall-cardinal-village-i': village, 'morris-hall-cardinal-village-ii': village, 'combs-hall-cardinal-village-iii': village, 'campbell-hall-cardinal-village-iv': village, 'monroe-hall-cardinal-village-v': village,
  'brooks-shivers-dining-hall': { custom: 1, ...village, type: T.TALL, bay: 4.6, storey: 4.6, win: .7 },
  'john-gray-center-a': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 }, 'john-gray-center-b': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 },
  'nancy-and-ken-evans-welcome-center': { custom: 1, wall: '#9f5842', trim: stone, cap: stone, type: T.TALL, bay: 4, storey: 4.6, win: .7 },
  'dauphin-athletic-complex': { ...mid, type: T.RIBBON, win: .45, storey: 4 },
};
import { SETZER, SZ } from './covered.js';
import { halls, RINGS } from './halls.js';  import { ring, court } from './interiors/plummer-outside.js'; RINGS.plummer = ring(); import { montagneOutside } from './interiors/montagne-outside.js';
// the lidar is older than the library's renovation: this is the outline of its new ground floor
RINGS['mary-john-gray-library'] = [-83.9, 174.7, -52.1, 174.7, -52.1, 179.6, -47.6, 179.6, -47.6, 184.8, -40.2, 184.8, -40.2, 189.5, -37.65, 189.5, -37.65, 213.65, -40.2, 213.65, -40.2, 218.3, -47.6, 218.3, -47.6, 223.6, -52.2, 223.6, -52.2, 228.3, -84.2, 228.3, -84.2, 223.6, -88.8, 223.6, -88.8, 218.3, -96.5, 218.3, -96.5, 213.2, -92.9, 213.2, -92.9, 205.7, -95.1, 205.7, -95.1, 197.4, -92.9, 197.4, -92.9, 189.8, -96.5, 189.8, -96.5, 184.8, -88.8, 184.8, -88.8, 179.6, -83.9, 179.6];
const HOUSE = ['#d9d4c8', '#c9c2b2', '#b9b4a8', '#e2ded4', '#a9a79c', '#a8694c'];
export const lookOf = (b, seed) => LOOKS[b.id] || (b.id ? { ...mid, bay: 4.4 } : { wall: HOUSE[Math.floor(seed * HOUSE.length)], trim: '#e6e2d8', cap: '#d8d3c8', type: T.WINDOWS, bay: 3.6, win: .26, storey: 3, smooth: 1 });

// Parts that a plain outline cannot give. K comes from buildings.js; x = east, y = north, heights in metres above sea.
export function landmarks(K, by) {
  halls(K, by);
  const { prism, wall, lid, face, sign, gable, box, poly } = K, S = '#e6dfd0', W = '#efece4', DK = '#3d4245', G = '#8f9598';
  const col = (x, y, r, y0, y1, c, n = 14) => prism(poly(x, y, r, n), y0, y1, { wall: c, type: 3, smooth: 1, cap: c });
  { // ── Gray Library after the 2024-26 renovation: brick towers, glass between them, one storey further out on the north and south ──
    // plan of level 1 and 8 and the four elevations of the 2024 design drawings (tools/build_library.py); heights over the ground floor in metres
    const b = by['mary-john-gray-library'], g = b.g, B = '#ab5a3f', tw = { wall: B, type: 3, cap: B }, met = { wall: '#8b9194', type: 3, smooth: 1, cap: '#a5aaac' }, gl = (bay, storey, trim = '#777d80') => ({ use: 2, wall: '#34393c', trim, type: 2, bay, storey, win: .5, cap: G });
    prism(box(-83.1, 182.3, -53.1, 220.8), g, g + 32.5, { wall: '#a5553b', trim: '#6c7174', type: 7, bay: 7.3, storey: 3.93, win: .5, cap: '#c9c9c4', use: 2 });
    prism(box(-54, 189.6, -45, 213.6), g + 8.8, g + 32.5, { ...gl(1.55, 3.93), edges: { 0: tw, 2: tw, 3: tw } }); for (const y of [197.4, 205.7]) prism(box(-45.2, y - .45, -44.3, y + .45), g + 8.8, g + 32.6, met);
    for (const x of [-75.8, -68.1, -60.4]) for (const y of [221.1, 182]) prism(box(x - .45, y - .45, x + .45, y + .45), g + 5, g + 32.6, met);
    prism(box(-83.9, 181.5, -52.3, 221.6), g + 32.5, g + 34.1, met, 1); prism(box(-54, 189.6, -44.2, 213.6), g + 32.5, g + 34.1, met, 1);
    for (const [x0, y0, x1, y1, h] of [[-88.8, 212.9, -83.1, 223.6, 35.1], [-96.5, 213, -88.3, 218.3, 35.1], [-88.8, 179.6, -83.1, 190, 35.1], [-96.5, 184.8, -88.3, 190, 35.1], [-52.6, 212.8, -47.6, 223.6, 35.1], [-48, 213.5, -40.2, 218.3, 35.1], [-52.6, 179.6, -47.6, 189.9, 35.1], [-48, 184.8, -40.2, 189.7, 35.1],
      [-88.3, 189.6, -83, 213.4, 33.9], [-90, 197, -88.2, 206.2, 33.9], [-87.2, 195.9, -79.4, 207.4, 38.8], [-55.8, 195.9, -49.9, 207.4, 38.8], [-92.9, 189.8, -88.2, 213.2, 4.9], [-95.1, 197.4, -88.2, 205.7, 4.9]]) prism(box(x0, y0, x1, y1), g - .5, g + h, tw);
    for (const [y0, y1, x] of [[189.9, 197.4, -93.3], [197.4, 205.7, -95.4], [205.7, 213.1, -93.3]]) K.poly3([[x, y0, g + 5], [x, y1, g + 5], [-88.2, y1, g + 9.2], [-88.2, y0, g + 9.2]].reverse(), '#8a8f8f');
    for (let i = 0; i < 6; i++) prism(box(-90.1, 199.9, -89.9, 203.3), g + (i ? 9.4 + 3.93 * (i - 1) : .5), g + (i ? 12 + 3.93 * (i - 1) : 3.3), { wall: '#a9a6a0', type: 6, bay: 3, storey: .3, smooth: 1, cap: G });
    // ground floor: brick with panes between, a flat roof over each side
    prism(box(-84.2, 220.6, -52.2, 228.3), g - .5, g + 4.3, tw); prism(box(-84.8, 220.6, -51.6, 229.1), g + 4.2, g + 5.4, met, 1); prism(box(-83.9, 174.7, -52.1, 182.4), g - .5, g + 4.3, tw); prism(box(-84.6, 173.6, -51.5, 182.4), g + 4.2, g + 5.4, met, 1);
    for (const [x0, x1] of [[-82.35, -81], [-78.53, -77.18], [-74.09, -70.14], [-67.08, -63.12], [-59.44, -52.14]]) prism(box(x0, 228, x1, 228.36), g - .05, g + 4.2, gl(1.4, 4.3)); prism(box(-52.4, 223.6, -52.12, 228.34), g - .05, g + 4.2, gl(1.5, 4.3));
    for (const [x0, x1] of [[-75.68, -60.7], [-56.7, -55.35], [-54.08, -52.04]]) prism(box(x0, 174.64, x1, 175), g - .05, g + 4.2, gl(1.4, 4.3)); prism(box(-52.3, 174.66, -52.02, 177.64), g - .05, g + 4.2, gl(1.5, 4.3));
    // the tall lobby on the plaza
    prism(box(-41, 189.5, -37.65, 213.65), g - .5, g + 7.8, gl(1.45, 2.6)); prism(box(-46, 187.2, -32.4, 216), g + 7.7, g + 8.5, met, 1); prism(box(-46, 188.6, -33.8, 214.6), g + 8.5, g + 9.1, met);
    sign('MARY AND JOHN GRAY LIBRARY', [-32.38, 192.2], [-32.38, 211], g + 7.8, .58, '#ffffff'); sign('STARBUCKS', [-75.2, 174.6], [-69.4, 174.6], g + 3.4, .5, '#ffffff');
  }
  { // ── Family & Consumer Sciences and Carl Parker, the sides toward the library plaza, from photos 051 and 052 ──
    const w = (c, cap = '#8b8880') => ({ wall: c, type: 3, smooth: 1, cap }), gl = { use: 0, wall: '#2a2f32', trim: '#8f8a7c', type: 2, bay: 1.6, storey: 1.3, win: .5, cap: '#8b8880' }; let g = by['family-consumer-sciences'].g, h = by['family-consumer-sciences'].h;
    prism(box(-6.9, 211.4, 2, 221.8), g - .4, g + h + .7, w('#dfd2b7')); prism(box(-7, 209.2, -5.4, 211.4), g + 3, g + 3.35, w('#cfc3a8'), 1); prism(box(-5.75, 209.5, -5.4, 211), g, g + 2.6, gl); prism(box(-6.3, 223, -5.6, 233), g + 1.1, g + 3.5, gl); prism(box(-6.35, 234.6, -5.6, 237.6), g, g + 2.8, gl); prism(box(-8.2, 233.8, -5.6, 238.6), g + 3.1, g + 3.6, w('#cfc3a8'), 1);
    sign('NUTRITION, HOSPITALITY', [-6.42, 247.4], [-6.42, 240.6], g + 3, .42, '#3a3a38'); sign('& HUMAN SERVICES', [-6.42, 246.4], [-6.42, 241.6], g + 2.45, .42, '#3a3a38');
    g = by['carl-parker-building'].g; h = by['carl-parker-building'].h; prism(box(-32.2, 240.5, -29.1, 243.4), g - .4, g + Math.max(5.2, h + .8), w('#cbc4b5')); prism(box(-35.8, 240.75, -32.2, 241.6), g, g + 3, gl); prism(box(-36.4, 239.4, -32.2, 241.4), g + 3.1, g + 3.6, w('#bdb6a7'), 1); prism(box(-29.1, 240.8, -25.2, 241.6), g + 1, g + 2.6, gl); ['CARL', 'PARKER', 'BUILDING'].forEach((s, i) => sign(s, [-31.8, 240.44], [-31.8 + [.95, 1.5, 1.9][i], 240.44], g + 3.7 - i * .48, .36, '#3a3a38'));
  }
  { // ── Setzer: two-storey pavilion with a loggia, the curved glazed front, the tall west porch ──
    const b = by['barnes-noble-at-lamar-university'], g = b.g, p = SETZER.floor(K), F = face(SETZER.A, SETZER.C), L = F.len, u = x => x + L / 2, bx = (x0, x1, z0, z1) => F.box(u(x0), u(x1), z0 + 3.3, z1 + 3.3);
    const br = { wall: '#a45b43', trim: S, type: 3, cap: S }, st = { wall: W, type: 3, smooth: 1, cap: W }, dk = (c, cap = c) => ({ wall: c, type: 3, smooth: 1, cap }), gl = (bay, storey) => ({ use: 2, wall: '#25282a', trim: '#2b2827', type: 2, bay, storey, win: .5, cap: DK });
    // the block behind the doors, brick up to the roof on both sides of the balcony
    prism(SETZER.body.flatMap(q => SZ(...q)), p - .6, p + 3.9, br); prism(bx(6.4, 10.78, -20.47, -7.6), p + 3.9, p + 8.5, br); prism([[-7.6, -10.6], [-7.1, -7.6], [-6.4, -7.6], [-6.4, -20.47], [-12, -20.47]].flatMap(q => SZ(...q)), p + 3.9, p + 8.5, br);
    // the brick front, 1.1 m thick: a wide stone portal and a narrow one on each side, open to the porch (photos 022, IMG_5166)
    for (const [a, c] of [[-6.4, -5.45], [-3.55, -2.8], [2.8, 3.55], [5.45, 6.4]]) { prism(bx(a, c, -4.4, -3.3), p + .85, p + 3.1, br); prism(bx(a - .03, c + .03, -4.43, -3.24), p - .6, p + .91, st); }
    for (const [c, w] of [[0, 2.8], [-4.5, .95], [4.5, .95]]) { for (const s of [-1, 1]) prism(bx(c + s * (w - .1) - .1, c + s * (w - .1) + .1, -4.4, -3.2), p - .6, p + 2.86, st); prism(bx(c - w, c + w, -4.4, -3.2), p + 2.85, p + 3.02, st, 1); }
    prism(bx(-6.4, 6.4, -4.4, -3.3), p + 3.02, p + 3.66, br, 1);
    // the porch: a plain ceiling with lamps, an opening at each end, and the glass wall with the doors
    prism(bx(-6.4, 6.4, -7.6, -4.4), p + 3.26, p + 3.66, st, 1); for (const s of [-1, 1]) { const e = (z0, z1, y0, y1, l, o) => prism(s < 0 ? bx(-6.4, -5.5, z0, z1) : bx(5.5, 6.4, z0, z1), y0, y1, l, o); e(-7.6, -6.4, p - .6, p + 3.3, st); e(-6.4, -4.4, p + 2.85, p + 3.3, st, 1); }
    prism(bx(-5.5, 5.5, -7.6, -7.45), p + .02, p + 3.27, gl(1.375, 2.55)); for (const x of [-4.9, -2.5, 0, 2.5, 4.9]) prism(K.poly(...F.at(u(x), -2.6), .085, 12), p + 2.94, p + 3.27, dk('#c9c2b4'), 1);
    // the balcony over it: a stone edge, four round columns, two square pillars and dark glass behind them; its glass rail is in campus.js
    prism(bx(-6.65, 6.65, -7.6, -3.05), p + 3.64, p + 4.02, st, 1); for (const x of [-5.55, -3.08, 3.08, 5.55]) { const [X, Y] = F.at(u(x), -.38); col(X, Y, .37, p + 4, p + 7.85, W, 22); col(X, Y, .42, p + 4, p + 5, W, 22); col(X, Y, .43, p + 7.8, p + 8.02, W, 22); }
    for (const s of [-1, 1]) prism(bx(s * 5.7 - .5, s * 5.7 + .5, -7, -5.85), p + 4, p + 8.2, st); prism(bx(-6.4, 6.4, -20.4, -7), p + 4, p + 8.7, { ...gl(1.5, 2.3), trim: '#4c5153' });
    prism(bx(-6.2, 6.2, -7.2, -3.7), p + 8.15, p + 8.76, st, 1); prism(bx(-6.3, 6.3, -4.1, -3.15), p + 8, p + 8.75, st, 1); for (const s of [-1, 1]) prism(bx(s * 6 - .3, s * 6 + .3, -7.6, -3.2), p + 8, p + 8.75, st, 1);
    // the flat dark roof reaches 2.5 m out to the front and 1.6 m to the sides, on ribs
    prism(bx(-6, 6, -20.4, -3.6), p + 8.7, p + 9.12, dk('#2b2e30')); prism(bx(-8, 8, -21.6, -.8), p + 9.1, p + 9.48, dk('#3c4a58', '#6b6f72'), 1); for (let x = -7.4; x < 7.6; x += 1.48) prism(bx(x - .07, x + .07, -21, -1), p + 8.84, p + 9.12, dk('#303234'), 1);
    sign('RICHARD W. SETZER', F.at(u(-1.12), .02), F.at(u(1.12), .02), p + 3.42, .19, '#2a2624'); sign('STUDENT CENTER', F.at(u(-1.32), .02), F.at(u(1.32), .02), p + 3.1, .3, '#2a2624');
    // the bookstore's front (IMG_5162, IMG_5167, photo 022): a pair of doors under a flat canopy at the court end, a brick pier, then
    // windows with dark panels above them up to the brick at the far end. Bearings in photo 022 give the pier and the door
    // the brick court beside it (IMG_5167, IMG_5168): a black gutter along the top of the walls and two black downpipes, sizes by eye
    for (const [A, B, L] of [[SZ(17.06, -4.35), SZ(17.06, -20.47), [1.1, 9.6]], [SZ(17.06, -20.47), SZ(10.78, -20.47), []]]) for (const f of [face(A, B), face(B, A)]) { const bl = { wall: '#1c1e20', type: 3, smooth: 1, cap: '#2a2c2e' }, M = SZ(13.9, -12), far = n => { const q = f.at(f.len / 2, n); return Math.hypot(q[0] - M[0], q[1] - M[1]); }; if (far(1) > far(-1)) continue; prism(f.box(-.1, f.len + .1, -.2, 1.42), g + 4.95, g + 5.42, bl, 1); for (const v of L) { const u = v; prism(f.box(u, u + .15, 0, .16), g - .3, g + 4.8, bl); prism(f.box(u - .08, u + .23, 0, .24), g + 4.6, g + 4.96, bl); } }
    { const S = face(SZ(17.06, -4.35), SZ(33, 1.05)), l = S.len, dk = { wall: '#34383b', type: 3, smooth: 1, cap: '#4a4f52' }, bk = { wall: '#a45b43', type: 3, cap: '#4a4c4e' }, u0 = 3.25, u1 = l - .75, n = 8, zg = g + 2.95, top = g + 4.65;
      prism(S.box(0, l, -.3, .06), top - .02, g + 5.1, dk); prism(S.box(-.3, l + .3, -1, .5), g + 4.95, g + 5.3, { ...dk, wall: '#292c2e' }, 1);
      for (const [a, c] of [[0, .45], [2.44, u0], [u1, l]]) prism(S.box(a, c, -.3, .22), g - .4, top, bk);
      const door = S.box(.45, 2.44, -.3, .05); prism(door, g - .2, g + 3.05, { use: 2, wall: '#2b3034', trim: '#3a3630', type: 2, bay: .995, storey: 3.25, win: .5, cap: DK }); prism(door, g + 3.05, top, dk);
      for (const u of [.45, 1.38, 2.32]) prism(S.box(u, u + .12, 0, .12), g - .2, g + 2.55, { wall: '#4a443b', type: 3, smooth: 1, cap: '#4a443b' }); for (const z of [-.1, 2.45]) prism(S.box(.45, 2.44, 0, .12), g + z, g + z + .14, { wall: '#4a443b', type: 3, smooth: 1, cap: '#4a443b' }); for (const u of [1.27, 1.55]) prism(S.box(u, u + .04, .12, .18), g + .85, g + 1.25, { wall: '#b9bcbe', type: 3, smooth: 1, cap: '#b9bcbe' });
      prism(S.box(.1, 3.1, -.1, 2.1), g + 3.02, g + 3.16, { wall: '#c9c2b2', type: 3, smooth: 1, cap: '#c9c2b2' }, 1); prism(S.box(.05, 3.15, -.1, 2.15), g + 3.14, g + 3.5, { wall: '#5d6467', type: 3, smooth: 1, cap: '#5d6467' }, 1);
      prism(S.box(u0, u1, -.3, .04), g - .2, zg, { use: 2, wall: '#2b3034', trim: '#1d2022', type: 2, bay: (u1 - u0) / n, storey: 3.2, win: .5, cap: DK }); prism(S.box(u0, u1, -.3, .05), zg, top, { ...dk, wall: '#3d4144' });
      for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0 - .09) * i / n; prism(S.box(u, u + .09, 0, .13), g - .3, top, dk); } for (const z of [-.12, 2.9]) prism(S.box(u0, u1, 0, .12), g + z, g + z + .1, dk);
      sign('BARNES & NOBLE', S.at(u0 + .22, .07), S.at(u0 + 1.88, .07), g + 2.32, .25, '#eef0f0'); sign('LAMAR UNIVERSITY', S.at(u0 + .42, .07), S.at(u0 + 1.88, .07), g + 1.96, .15, '#eef0f0');
      prism(S.box(2.2, 2.36, .55, .67), g - .4, g + 1.05, { wall: '#b4b8ba', type: 3, smooth: 1, cap: '#2a2c2e' }); }      // post with the door button
    // the curve south of the doors, as on the plan; heights from photo 022: brick to 9.6 m, seven deep white frames with louvres above a dark canopy
    const pts = SETZER.bow.flatMap(q => SZ(...q)), back = SZ(-12, -20.47); prism([...pts, ...back], p - .6, p + 9.6, br); prism([...pts, ...back], p + 9.6, p + 9.8, { wall: '#4a4c4e', type: 3, smooth: 1, cap: '#8b8f91' });
    const N = pts.length / 2 - 1, at = t => { t = Math.max(0, Math.min(.9999, t)) * N; const k = t | 0, f = t - k; return [pts[2 * k] + (pts[2 * k + 2] - pts[2 * k]) * f, pts[2 * k + 1] + (pts[2 * k + 3] - pts[2 * k + 1]) * f]; };
    for (let i = 0; i < 7; i++) { const f = face(at((i + .05) / 7), at((i + .95) / 7)), l = f.len; for (const u of [0, l - .32]) prism(f.box(u, u + .32, -.25, .85), p - .6, p + 6.9, st); prism(f.box(-.05, l + .05, -.25, .95), p + 6.8, p + 7.65, st, 1); prism(f.box(-.02, l + .02, -.2, 1.15), p + 3.12, p + 3.46, dk('#3f4448'), 1); prism(f.box(.32, l - .32, -.2, .18), p, p + 3.14, { ...gl(.95, 2.6), wall: '#30363a' }); prism(f.box(.32, l - .32, -.2, .2), p + 3.4, p + 6.85, { wall: '#3a3f42', trim: '#25282a', type: 4, bay: .22, storey: 9, smooth: 1, cap: DK }); }
  }
  montagneOutside(K, by['montagne-center']);
  { // ── Science & Technology: brick bar, louvred west side, glass corner under a steel pergola ──
    const b = by['science-technology-building'], g = b.g, br = { wall: '#9f5842', trim: '#c9cbc8', type: 10, bay: 6.4, storey: 9.6, win: .7, cap: '#9ea2a4' };
    // roof outlines and heights from the lidar: the upper floor reaches out over the walk on the west and carries the louvres. What is glass on the
    // ground floor, the porches and the slanted corner follow the floor plan (tools/build_science.py); the edges are named by their place
    const clear = { type: 2, bay: 2, storey: 3.2, wall: '#4b4f52', trim: '#8a8f91' }, wide = { ...clear, bay: 4.6, storey: 4.15 }, plain = { type: 3 };
    prism([-2.6, -189.6, -2.6, -151, -9.5, -151, -9.5, -142.3, -34.1, -142.3, -34.1, -142, -37.7, -142, -37.7, -189.6], g - .5, g + 8.3, { ...br, type: 3, edges: { 0: wide, 1: wide, 5: clear, 6: clear } });      // the glass stands .3 m in front of the room, which keeps what is right behind it in the picture
    for (const [x0, x1] of [[-26.9, -22.7], [-21.5, -17.4]]) prism(box(x0, -142.35, x1, -142), g - .2, g + 3.9, { ...clear, bay: 1, storey: .8, cap: G });      // overhead doors of the pilot labs
    prism(box(-40.6, -189.6, -37.4, -142.3), g + 3.4, g + 8.3, { ...br, type: 3 }, 1); prism(box(-40.6, -214.4, -37.4, -189.6), g + 3.4, g + 10.4, { ...br, type: 3 }, 1);
    prism([62.5, -219.4, 62.5, -185.8, 9.6, -185.8, .5, -185.8, -13, -185.8, -13, -189.6, -37.7, -189.6, -37.7, -204, -24.2, -204, -24.2, -214.4, -17.7, -219.4, 17.25, -219.4, 22.75, -219.4], g - .5, g + 10.4, { ...br, edges: { 0: plain, 2: clear, 3: clear, 4: plain, 5: plain, 6: clear, 7: plain, 8: plain, 9: plain, 11: clear } });
    prism(box(62.45, -208.7, 62.6, -203.8), g - .2, g + 9.6, { ...clear, bay: 1.2, cap: G });      // the end of the corridor
    prism(box(-12, -209.6, 58, -195.6), g + 10.4, g + 14.8, { wall: '#777d81', type: 4, bay: 1.2, storey: 4.4, smooth: 1, cap: '#b8bbbc' });
    prism(box(-37.7, -214.7, -24.2, -204), g - .5, g + 10.4, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 2, storey: 2.55, win: .5, cap: '#9ea2a4' });
    prism(box(-14, -219.8, -2, -219.2), g + 4.3, g + 9.6, { wall: '#cbb891', type: 4, bay: 1.3, storey: .8, smooth: 1, cap: '#cbb891' }, 1); sign('SCIENCE + TECHNOLOGY', [-13.4, -219.95], [-3.4, -219.95], g + 7, .55, '#4a4438');
    for (const [y0, y1, h] of [[-189.6, -142.3, 8.5], [-214.4, -189.6, 10.6]]) prism(box(-41, y0, -40.6, y1), g + 3.4, g + h, { wall: '#7d4a38', trim: '#4e2c21', type: 6, bay: 5, storey: .34, win: .5, smooth: 1, cap: '#7d4a38' }, 1);
    for (let y = -214; y <= -146; y += 6.8) prism(box(-41.1, y - .15, -40.7, y + .15), g - .5, g + 3.4, { wall: '#7b8083', type: 3, smooth: 1, cap: G });
    for (const x of [-40.6, -31, -21.5, -12]) col(x, -224.4, .26, g - .5, g + 10.8, '#868b8e', 10);
    for (const y of [-224.4, -219.6, -214.8]) prism(box(-41.2, y - .15, -11, y + .15), g + 10.8, g + 11.3, { wall: '#868b8e', type: 3, smooth: 1, cap: '#868b8e' }, 1);
    for (let x = -41; x < -11; x += .8) prism(box(x, -224.8, x + .16, -204), g + 11.3, g + 11.55, { wall: '#7a7f82', type: 3, smooth: 1, cap: '#7a7f82' }, 1);
  }
  { // ── Cherry: entrances where the floor plans have doors, white canopies, the name in white letters ──
    const g = by['cherry-engineering'].g;
    const ent = (A, B, u, name) => { const F = face(A, B); prism(F.box(u - 3.1, u + 3.1, -.3, .12), g - .3, g + 7.5, { wall: '#2c3236', trim: '#dfe0dc', type: 2, bay: 1.24, storey: 3.75, win: .5, cap: DK }); prism(F.box(u - 3.4, u + 3.4, 0, 2.3), g + 3.2, g + 3.95, { wall: '#ded8c9', type: 3, smooth: 1, cap: '#ded8c9' }, 1); prism(F.box(u - 4, u + 4, 0, 3), g - .4, g + .12, { wall: '#c9c5ba', type: 3, smooth: 1, cap: '#c9c5ba' });
      if (name) { const k = u + 5, f = k + 11 < F.len ? [k, k + 7.5] : [u - 12, u - 4.5]; sign('LLOYD B. CHERRY', F.at(f[0], .1), F.at(f[1] - 1, .1), g + 5, .62, '#f4f2ea'); sign('ENGINEERING', F.at(f[0], .1), F.at(f[1], .1), g + 4.1, .8, '#f4f2ea'); } };
    ent([22.7, 61.4], [44.7, 84.1], 8, 1); ent([70.3, 111.1], [100.2, 141.3], 10); { const F = face([70.3, 111.1], [100.2, 141.3]); sign('LLOYD B. CHERRY', F.at(2.2, .1), F.at(5.7, .1), g + 3.75, .36, '#f4f2ea'); sign('ENGINEERING', F.at(1.9, .1), F.at(6, .1), g + 3.12, .46, '#f4f2ea'); }      // photo 009
     ent([-45.3, 78.2], [-35, 70.2], 9.5);
  }
}
export { dark as DARK };
