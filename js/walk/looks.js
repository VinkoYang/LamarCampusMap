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
  'wayne-a-reaud-building': { custom: 1, wall: dark, trim: stone, cap: stone, type: T.WINDOWS, bay: 4.2, win: .27, storey: 4.7, base: 1.1 },
  'dade-phelan-building': { wall: '#a15a42', trim: stone, cap: stone, type: T.TALL, bay: 5, storey: 4.6, win: .7 },
  'science-technology-building': { custom: 1, wall: '#9f5842', trim: steel, cap: '#8d9194' },
  'plummer': { custom: 1, wall: '#a9573a', trim: white, cap: white, hole: court },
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
  'brooks-shivers-dining-hall': { custom: 1, ...village, type: T.TALL, bay: 4.6, storey: 4.6, win: .7 },
  'john-gray-center-a': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 }, 'john-gray-center-b': { ...mid, wall: '#9b7a5d', type: T.WINDOWS, win: .4, storey: 3.4 },
  'nancy-and-ken-evans-welcome-center': { custom: 1, wall: '#9f5842', trim: stone, cap: stone, type: T.TALL, bay: 4, storey: 4.6, win: .7 },
  'dauphin-athletic-complex': { ...mid, type: T.RIBBON, win: .45, storey: 4 },
};
import { halls, RINGS } from './halls.js';  import { ring, court } from './interiors/plummer-outside.js'; RINGS.plummer = ring();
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
  { // ── Setzer: two-storey pavilion with a loggia, the curved glazed front, the tall west porch ──
    const b = by['barnes-noble-at-lamar-university'], g = b.g, A = [-30.2, 339.5], C = [-19.1, 361.2], D = [-37.6, 370.1], E = [-48.5, 349.5];
    const br = { wall: '#a45b43', trim: S, type: 3, cap: S };
    const F = face(A, C), L = F.len;                       // south-east front
    prism([...E, ...A, ...C, ...D], g - .5, g + 4.6, { ...br, edges: { 1: { type: 10, bay: L / 5, storey: 4.6, win: .74 }, 0: { type: 10, bay: 4.4, storey: 4.6, win: .7 } } });
    prism(F.box(-.5, L + .5, -.5, .45), g + 4.6, g + 5.15, { wall: S, type: 3, smooth: 1, cap: S });
    prism(F.box(1.6, L - 1.6, -10, -3), g + 5, g + 10.2, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.7, storey: 2.6, win: .5, cap: DK });
    // a loggia of round columns between square piers, on a brick band with wall lamps
    for (const u of [.75, L - .75]) prism(F.box(u - .7, u + .7, -1.5, -.05), g + 5.1, g + 10, { wall: W, type: 3, smooth: 1, cap: W });
    for (const u of [L * .2, L * .36, L * .64, L * .8]) { const [x, y] = F.at(u, -.75); col(x, y, .46, g + 5.1, g + 9.7, W, 18); prism(F.box(u - .6, u + .6, -1.35, -.15), g + 9.6, g + 10, { wall: W, type: 3, smooth: 1, cap: W }); prism(F.box(u - .6, u + .6, -1.35, -.15), g + 5.1, g + 5.35, { wall: W, type: 3, smooth: 1, cap: W }); }
    for (const u of [.6, L - 1.4]) prism(F.box(u, u + .8, -11, -1), g + 5, g + 10, { wall: '#a45b43', type: 3, cap: S });
    prism(F.box(-.2, L + .2, -11, .2), g + 10, g + 11.3, { wall: W, type: 3, smooth: 1, cap: W });
    // ground floor: a white stone portal round the doors
    prism(F.box(L * .22, L * .78, -.1, .5), g + 3.55, g + 4.35, { wall: W, type: 3, smooth: 1, cap: W }); for (const u of [.22, .34, .66, .78]) prism(F.box(L * u - .45, L * u + .45, -.1, .5), g - .3, g + 3.6, { wall: W, type: 3, smooth: 1, cap: W });
    prism(F.box(L * .35, L * .65, .02, .16), g + .1, g + 3.5, { use: 2, wall: '#30363a', trim: '#b98d58', type: 2, bay: 1.3, storey: 2.5, win: .5, cap: DK });
    prism(F.box(-3.6, L + 3.6, -14, 3.8), g + 11, g + 11.55, { wall: '#3c4044', type: 3, smooth: 1, cap: '#6b6f72' }, 1);
    for (let u = -3; u < L + 3.4; u += 1.5) prism(F.box(u, u + .22, -13.6, 3.4), g + 10.7, g + 11, { wall: '#55504a', type: 3, smooth: 1, cap: '#55504a' }, 1);
    prism(F.box(.2, L - .2, .14, .2), g + 6.1, g + 6.18, { wall: '#777', type: 3, smooth: 1, cap: '#777' });
    sign('SETZER STUDENT CENTER', F.at(L * .28, .52), F.at(L * .72, .52), g + 3.74, .42, '#3a3a38');
    // the curve between the pavilion and the south corner
    const P = [-57.6, 325.7], Q = [-44.6, 345.4], M = [-47.6, 333.2], pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, s = 1 - t; pts.push(s * s * P[0] + 2 * s * t * M[0] + t * t * Q[0], s * s * P[1] + 2 * s * t * M[1] + t * t * Q[1]); }
    prism([...pts, -52, 351], g - .5, g + 7.8, { wall: '#a45b43', trim: S, type: 3, cap: S }); prism([...pts, -52, 351], g + 7.8, g + 8.05, { wall: S, type: 3, smooth: 1, cap: S });
    // each bay: a deep white frame, louvres above, a door or window below
    for (let i = 0; i < 8; i++) { const at = t => { t = Math.max(0, Math.min(.9999, t)) * 10; const k = t | 0, f = t - k; return [pts[2 * k] + (pts[2 * k + 2] - pts[2 * k]) * f, pts[2 * k + 1] + (pts[2 * k + 3] - pts[2 * k + 1]) * f]; }, f = face(at((i + .1) / 8), at((i + .9) / 8)), l = f.len, w = { wall: W, type: 3, smooth: 1, cap: W }; for (const u of [0, l - .32]) prism(f.box(u, u + .32, -.2, .85), g - .3, g + 5.5, w); prism(f.box(-.05, l + .05, -.2, .95), g + 5.3, g + 5.75, w); prism(f.box(.3, l - .3, -.2, .7), g + 2.75, g + 3.1, w); prism(f.box(.32, l - .32, -.1, .18), g + .05, g + 2.8, { use: 2, wall: '#30363a', trim: '#e6dfd0', type: 2, bay: .95, storey: 2.6, win: .5, cap: DK }); prism(f.box(.32, l - .32, -.1, .2), g + 3.1, g + 5.35, { wall: '#3a3f42', trim: '#25282a', type: 4, bay: .22, storey: 9, smooth: 1, cap: DK }); }
    // west porch
    const c = by['setzer-student-center'], V = face([-123.8, 400.7], [-133.6, 381.2]), v = V.len, q = c.g;
    prism(V.box(3, v - 3, -.4, .25), q, q + 8.6, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.8, storey: 2.9, win: .5, cap: DK });
    for (const u of [3.2, 8.4, v - 9.4, v - 4.2]) for (const n of [1.2, 7.4]) prism(V.box(u, u + 1.1, n, n + 1.1), q - .4, q + 10.2, { wall: W, type: 4, bay: 2, storey: 2.4, smooth: 1, cap: W });
    prism(V.box(0, v, -3, 11), q + 10.2, q + 10.8, { wall: '#44484b', type: 3, smooth: 1, cap: '#8b8f91' }, 1);
    for (let u = .6; u < v; u += 1.6) prism(V.box(u, u + .25, -2.6, 10.6), q + 9.85, q + 10.2, { wall: '#5a554f', type: 3, smooth: 1, cap: '#5a554f' }, 1);
  }
  { // ── Montagne Center: white panel box, red band, and at the south corner a recess with the big stairs down to the plaza on the south-west ──
    // the place, width and height of the stairs come from the aerial photo and the lidar; columns, band and glass follow photographs
    const b = by['montagne-center'], g = b.g, r = b.ring, P4 = [0, 1, 2, 3].map(i => [r[2 * i], r[2 * i + 1]]), far = f => P4.reduce((a, c) => f(c) > f(a) ? c : a), N = far(c => c[1]), E = far(c => c[0]), So = far(c => -c[1]), We = far(c => -c[0]), H = b.h, w = { wall: W, type: 4, bay: 2.9, storey: 1.5, smooth: 1, cap: '#f3f2ee' };
    const F = face(We, So), len = F.len, u0 = len - 16.3, u1 = len - .7, D = 8, z = g + 4.1, body = [...N, ...We, ...F.at(u0, 0), ...F.at(u0, -D), ...F.at(u1, -D), ...F.at(u1, 0), ...So, ...E], stone = { wall: '#dcdad3', type: 3, smooth: 1, cap: '#d9d7d0' };
    prism(body, g - .5, g + 3.4, { ...w, trim: '#c8c8c4', type: 5, bay: 3, storey: 3.4, win: .5 }); prism(body, g + 3.4, g + 4.4, { wall: '#b3142b', type: 3, smooth: 1, cap: '#b3142b' }); prism(body, g + 4.4, g + 12, w); prism([...N, ...We, ...So, ...E], g + 12, g + H, w, 1);
    prism(F.box(u0, u1, -D, 0), g - .5, z, stone); for (const u of [u0 + 3.2, (u0 + u1) / 2, u1 - 3.2]) col(...F.at(u, -1.3), .55, z - .1, g + 12, W);
    const R = face(F.at(u0, -D), F.at(u1, -D)); prism(R.box(.6, R.len - .6, 0, .3), z, g + 7.6, { wall: '#30363a', trim: '#8a8f91', type: 2, bay: 1.7, storey: 3.5, win: .5, cap: DK }); prism(R.box(.2, R.len - .2, 0, .5), g + 7.6, g + 9.4, { wall: '#b3142b', type: 3, smooth: 1, cap: '#b3142b' }); sign('MONTAGNE CENTER', R.at(1, .55), R.at(9.2, .55), g + 8, .95, '#ffffff'); sign('GATE 1', R.at(10.9, .55), R.at(14.4, .55), g + 8, .95, '#ffffff');
    // the flight gets narrower on its way down, between two white walls
    for (let i = 0; i < 24; i++) { const n = i * .32, m = n + .32, L = n => u0 + .98 * n, Q = n => u1 + .4 + .16 * n; prism([...F.at(L(n), n), ...F.at(Q(n), n), ...F.at(Q(m), m), ...F.at(L(m), m)], g - 1, z - .17 * (i + 1) + .17, { ...stone, cap: i % 2 ? '#d2d0c8' : '#dedcd5' }); }
    for (const [a, c] of [[u0 - .1, u0 + 7.9], [len - .25, len + 1.05]]) prism([...F.at(a - .3, 0), ...F.at(a + .3, 0), ...F.at(c + .3, 8.1), ...F.at(c - .3, 8.1)], g - 1, g + 5.2, { wall: W, type: 3, smooth: 1, cap: W });
    // on the stadium side the suites hang out over the bank: the Morgan Suites, with the Red Room above them. Outline and roof heights are lidar;
    // the floor levels, mullions and columns are by eye
    const V = face(So, E), glass = { wall: '#23343f', trim: '#dfe3e4', type: 2, bay: 2.3, storey: 4.1, win: .5, cap: '#e9e8e4' }, pan = { wall: W, type: 3, smooth: 1, cap: '#f3f2ee' }, s0 = 30.5, s1 = 62.6;
    prism(V.box(s0 + .3, s1 - .3, -.2, 7.8), g + 8.4, g + 16.6, glass, 1); prism(V.box(36.7, 55.8, 7.7, 9.5), g + 8.4, g + 12.1, { ...glass, storey: 3.7 }, 1); prism(V.box(36.4, 56.1, 7.6, 9.8), g + 12.1, g + 12.55, pan, 1);
    prism(V.box(s0, s1, -.2, 8.2), g + 7.8, g + 8.4, { ...pan, wall: '#b3142b', cap: '#b3142b' }, 1); prism(V.box(36.4, 56.1, 8.1, 9.8), g + 7.8, g + 8.4, { ...pan, wall: '#b3142b', cap: '#d9d7d0' }, 1); prism(V.box(s0, s1, -.2, 8.2), g + 16.6, g + 17.35, pan, 1); prism(V.box(s0 + .1, s1 - .1, 7.7, 7.95), g + 12.35, g + 12.95, pan, 1);
    for (const u of [s0, s1 - .5]) prism(V.box(u, u + .5, -.2, 8.2), g + 8.4, g + 16.6, pan, 1); for (let u = s0 + 1.2; u < s1; u += 5.94) col(...V.at(u, 7), .32, g - 5, g + 7.8, W, 12);
  }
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
    ent([22.7, 61.4], [44.7, 84.1], 8, 1); ent([70.3, 111.1], [100.2, 141.3], 10); ent([31.2, 123.7], [22.9, 131.7], 5); ent([100.2, 141.3], [62.9, 140.8], 26, 1); ent([-45.3, 78.2], [-35, 70.2], 9.5);
  }
}
export { dark as DARK };
