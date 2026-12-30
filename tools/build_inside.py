"""Corridors, classrooms and door plates inside Cherry Engineering, for js/walk/cherry.js.

Source: the floor-plan signs photographed on 2026-12-23 (data/indoor/cherry-engineering-*.webp). Corridor and room outlines
below are traced by hand on those pictures, in pixels. Door plates sit where the plan draws a door in the colour of its room;
rooms whose door cannot be read from the picture get one at the nearest corridor wall.
Usage: python tools/build_inside.py <cherry-engineering.trace.json>
"""
import json, sys, math
import cv2, numpy as np
from PIL import Image
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, nearest_points
from shapely import transform
from shapely.geometry.polygon import orient
from pyproj import Transformer

J = json.load(open(sys.argv[1], encoding='utf-8'))
R = lambda x0, y0, x1, y1: box(x0, y0, x1, y1)
P = lambda *q: Polygon(list(zip(q[::2], q[1::2])))
S = lambda x0, y0, x1, y1, w: LineString([(x0, y0), (x1, y1)]).buffer(w, cap_style=2)
F1 = [S(108, 475, 448, 126, 16), P(440, 45, 478, 80, 498, 92, 478, 120, 452, 140, 425, 122, 446, 92, 424, 62), P(112, 420, 135, 395, 165, 425, 122, 470, 92, 496, 68, 470),
      S(284, 296, 384, 396, 14), P(383, 385, 445, 322, 447, 392, 485, 396, 487, 500, 542, 513, 542, 545, 508, 548, 450, 605, 510, 662, 530, 665, 530, 780, 497, 780, 497, 706, 484, 695, 335, 550, 344, 540, 385, 487, 336, 438, 370, 405),
      R(540, 509, 1092, 545), P(571, 511, 600, 475, 638, 511), P(905, 511, 958, 461, 1004, 511), P(1016, 515, 1018, 505, 1064, 459, 1070, 455, 1108, 492, 1092, 515), R(905, 513, 940, 1027), R(497, 776, 1300, 813), R(497, 690, 530, 1027), R(1265, 776, 1300, 1027), R(490, 992, 1552, 1027),
      P(1550, 1012, 1612, 975, 1665, 958, 1762, 912, 1700, 866, 1660, 848, 1625, 822, 1580, 822, 1560, 843, 1612, 843, 1612, 940, 1560, 940, 1548, 992), R(567, 1025, 640, 1103), R(1475, 1025, 1548, 1103)]
F2 = [S(125, 418, 428, 119, 16), P(412, 118, 450, 72, 482, 60, 512, 88, 480, 116, 455, 100, 430, 135), P(100, 400, 126, 378, 160, 402, 130, 436, 86, 485, 62, 462), S(276, 262, 384, 384, 14),
      P(365, 395, 385, 372, 448, 390, 487, 402, 487, 500, 542, 503, 542, 538, 347, 538, 387, 487, 333, 441), R(540, 499, 1108, 538), P(588, 501, 607, 466, 642, 501), P(920, 501, 974, 453, 1012, 501), P(376, 385, 443, 312, 443, 402, 380, 402), P(1020, 505, 1022, 497, 1070, 448, 1085, 447, 1122, 486, 1108, 510),
      R(687, 503, 718, 1036), R(687, 659, 950, 685), R(917, 503, 950, 1036), R(917, 776, 1420, 811), R(1379, 776, 1418, 1036), R(500, 998, 1760, 1036), P(1757, 925, 1932, 1106, 1757, 1106), R(572, 1034, 640, 1100), R(1497, 1034, 1570, 1104)]
ROOMS = [{'1006': R(511, 549, 677, 659), '1401': R(532, 666, 708, 773), '1103': R(532, 817, 690, 902), '1601': R(532, 908, 738, 989), '1000': P(333, 553, 481, 695, 370, 808, 220, 662, 220, 606, 302, 530)},
         {'Student Lounge': R(449, 545, 684, 686), 'Study Hall': R(721, 750, 915, 809), 'Study Spot': R(1008, 1039, 1177, 1075)}]
# openings between a corridor and a room: x, y, half width, direction
GAPS = [[(660, 547, 9, 0), (697, 775, 9, 0), (531, 840, 9, 1), (727, 990, 9, 0), (396, 610, 11, 2)],
        [(686, 600, 40, 1), (719, 780, 24, 1), (916, 780, 24, 1), (1092, 1037, 76, 0), (640, 541, 26, 0), (497, 541, 40, 0)]]
# rooms the reader may meet, by name instead of number
EXTRA = [[('MEN', 252, 402, 'wc'), ('WOMEN', 345, 388, 'wc'), ('WOMEN', 489, 440, 'wc'), ('MEN', 489, 480, 'wc'), ('MEN', 640, 1050, 'wc'), ('WOMEN', 640, 1090, 'wc')],
         [('WOMEN', 488, 425, 'wc'), ('MEN', 488, 478, 'wc'), ('WOMEN', 949, 835, 'wc'), ('MEN', 951, 870, 'wc'), ("DEAN'S SUITE", 687, 735, 'suite'), ('WELCOME SUITE', 719, 905, 'suite')]]
# read by eye where the search goes wrong; None = no plate (rooms inside a suite, labels of spaces)
FIX = [{'1004': None, '3104A': None, '198': None, '100': None, '105': None, '193': None, '104': None, '101': None, '102': None, '190': None, '1010': (1000, 546, 'lab'), '1403': (738, 775, 'lab')},
       {'298C': None, '193': None, '2100': None, '2100A': None, '2100D': None, '2100E': None, '2100G': None, '2000A': None, '290': None, '293': None, '2630C': None, '3212': None, '3205': (393, 148, 'lab'), '2034': (950, 575, 'class')}]
# outside walls that are windows, and the spot where the plan sign hangs
GLASS = [[(638, 509, 905, 509), (600, 475, 638, 511), (905, 511, 958, 461), (567, 1103, 640, 1103), (1475, 1103, 1548, 1103), (445, 322, 447, 392), (447, 392, 485, 396), (1762, 912, 1660, 848)],
         [(642, 499, 920, 499), (607, 466, 642, 501), (920, 501, 974, 453), (443, 312, 443, 402), (1008, 1075, 1177, 1075), (572, 1100, 640, 1100), (1497, 1104, 1570, 1104), (1757, 925, 1932, 1106), (1757, 1106, 1932, 1106)]]
PLAN = [(905, 950), (590, 998)]
# the wall each outside door is in
OUT = {'g_x1': (82, 486), 'g_x2': (431, 52), 'x_atr': (466, 394), 'x_n': (1089, 473), 'x_sw': (603, 1103), 'x_se': (1511, 1103), 'x_sc': (1700, 872)}
# The doors to the street must stand in the walls drawn outside, and those come from the survey (data/walk/world.json), not from the plan sign.
# Where the two disagree, the corridor is cut back to the outer wall less its thickness, a short hall joins it to the door, and the door goes
# where the photographs put it. In metres on the campus as js/walk/cherry.js places the building (x east, z south): POSE is its ways().pose.
POSE, THICK = (20.4, -101.2, .808952), .25
FOOT = Polygon([(x, -y) for x, y in (lambda r: zip(r[::2], r[1::2]))(next(b for b in json.load(open('data/walk/world.json', encoding='utf-8'))['buildings'] if b['id'] == 'cherry-engineering')['ring'])])
INNER = FOOT.buffer(-THICK, join_style=2)
# per door: the part of the ground floor that goes (all of the box that is not inside the walls), the hall added (kept inside the walls), the
# middle of the door in the outer wall
FIT = {'g_x1': (box(-40, -75, -30, -67), box(-35.3, -71.6, -32.2, -69.5).union(box(-34.6, -72.6, -32.6, -71.5)), (-33.6, -70.17)),      # on the straight south wall just east of the corner (photo 040: the door faces south, right of the tall glass strip at the corner); 2 m deep behind the door, out of the corner of 3118
       'g_x2': (box(-46, -118, -37.5, -112.5), box(-39.5, -116.15, -36.3, -113.2), (-38.73, -114.9)),      # in the west wall of the recess, under the middle of the canopy (its posts at z -112.96 and -116.89); the hall behind runs to the plan's wall at x -36.3
       'x_atr': (None, box(-21, -101.5, -18.6, -96.3), (-19.8, -101.25)),      # a hall from the slanted glass of the atrium, where the plan has its doors, straight out to the wall
       'x_sc': (box(60, -150, 100, -139.5), None, (72.95, -140.93))}      # in the glass front with the roof over it, second bay from the west (photo 056, bearing 176 from the point south.js uses)
# what the walls, floor and ceiling are made of, from the photographs 059-061 and IMG_5182 (2026-12-24): brown brick, quarry tile and dark metal
# slats in the lobby and the atrium, pale terrazzo and block elsewhere. The first ring that holds a point wins. Borders read off the photographs, about 0.5 m
A1 = P(290, 300, 540, 300, 540, 548, 512, 553, 462, 605, 512, 655, 512, 664, 488, 697, 290, 520); A2 = P(290, 296, 541, 296, 541, 541, 290, 541); LOUNGE1 = P(290, 300, 443, 300, 443, 497, 395, 497, 360, 430, 290, 430); LOUNGE2 = P(290, 296, 441, 296, 441, 488, 392, 488, 350, 420, 290, 420)
VOID = [P(332, 537, 452.7, 537, 452.7, 664.5)] * 2; LOBBY = [P(1008, 440, 1130, 440, 1130, 560, 1008, 560), P(1012, 430, 1140, 430, 1140, 545, 1012, 545)]
WALLS = [[('tiles', P(290, 300, 441, 300, 441, 414, 290, 414)), ('brick', A1), ('brick', LOBBY[0])], [('tiles', P(290, 296, 437, 296, 437, 420, 290, 420)), ('brick', A2), ('brick', LOBBY[1])]]
PAVER = [[A1.difference(LOUNGE1), LOBBY[0]], []]; SLATS = [[A1.difference(LOUNGE1).difference(VOID[0]), LOBBY[0]], [A2.difference(LOUNGE2), LOBBY[1]]]
out = {'source': J['source'], 'checked': J['checked'], 'floors': []}

def local(f, lon0lat0):
    r = f['reg']; T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=30.0405 +lon_0=-94.0745 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True); ox, oy = T.transform(*lon0lat0); c, s = math.cos(r['th']), math.sin(r['th'])
    def back(px, py): X = (px - r['u0']) / r['s']; Y = (py - r['v0']) / (r['s'] * r['asp']); return ox + c * X + s * Y, oy + s * X - c * Y
    return back

for L in (0, 1):
    f = J['floors'][L]; r = f['reg']; im = np.array(Image.open(f'data/indoor/cherry-engineering-{L + 1}.webp').convert('RGB')); k = im.shape[1] / f['rect'][0]
    M = lambda x, y: (round((x / k - r['u0']) / r['s'], 2), round((y / k - r['v0']) / (r['s'] * r['asp']), 2))
    hall = unary_union([F1, F2][L]).buffer(1, join_style=2).buffer(-1, join_style=2)
    for q in ROOMS[L].values(): hall = hall.difference(q.buffer(3, join_style=2))
    toPx = lambda x, z: (lambda X, Z: ((X * r['s'] + r['u0']) * k, (Z * r['s'] * r['asp'] + r['v0']) * k))(math.cos(POSE[2]) * (x - POSE[0]) - math.sin(POSE[2]) * (z - POSE[1]), math.sin(POSE[2]) * (x - POSE[0]) + math.cos(POSE[2]) * (z - POSE[1]))
    px = lambda g: transform(g, lambda a: np.array([toPx(*q) for q in a]).reshape(-1, 2)); inner, halls = px(INNER), {}
    if L == 0:
        for n, (cut, add, door) in FIT.items():
            if cut: hall = hall.difference(px(cut).difference(inner))
            if add:
                halls[n] = px(add).intersection(inner); hall = hall.union(halls[n])
                for m, q in ROOMS[0].items():      # a room the hall cuts into gives that piece up
                    if q.intersects(halls[n]): ROOMS[0][m] = q.difference(halls[n].buffer(3, join_style=2)); print('room', m, 'gives up', round(q.area - ROOMS[0][m].area), 'px2 to', n)
            OUT[n] = tuple(round(v, 1) for v in toPx(*door))
    if hall.geom_type != 'Polygon': hall = max(hall.geoms, key=lambda g: g.area)
    gaps = []
    for x, y, w, d in GAPS[L]:
        gaps.append(R(x - w, y - 7, x + w, y + 7) if d == 0 else R(x - 7, y - w, x + 7, y + w) if d == 1 else S(x - 9, y + 9, x + 9, y - 9, w))
    open_ = unary_union([hall, *ROOMS[L].values(), *gaps]); assert open_.geom_type == 'Polygon', open_.geom_type
    open_ = orient(open_.simplify(1.2)); rings = [[c for q in list(g.coords)[:-1] for c in M(*q)] for g in (open_.exterior, *open_.interiors)]
    # doors: patches of a room's colour that stand out into the corridor
    hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV); H, Sa, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]; mask = np.zeros(im.shape[:2], 'u1'); cv2.fillPoly(mask, [np.array(hall.buffer(-1.5).exterior.coords, 'i4')], 1)
    for h in hall.interiors: cv2.fillPoly(mask, [np.array(Polygon(h).buffer(1.5).exterior.coords, 'i4')], 0)
    seen, doors = {}, []; labels = {n: (p[0][0] * k, p[0][1] * k) for n, p in f['rooms'].items()}; edge = unary_union([LineString(hall.exterior.coords), *[LineString(h.coords) for h in hall.interiors]])
    tone = lambda x, y: (lambda q: 'lab' if 8 <= np.median(q[..., 0]) < 24 and np.median(q[..., 1]) > 110 else 'office' if 24 <= np.median(q[..., 0]) < 48 and np.median(q[..., 1]) > 60 else 'class' if (np.median(q[..., 0]) < 8 or np.median(q[..., 0]) > 168) and np.median(q[..., 1]) > 100 else 'room')(hsv[max(0, int(y) - 14):int(y) + 15, max(0, int(x) - 16):int(x) + 17])
    skip = set(ROOMS[L])
    for kind, c in (('lab', (H >= 8) & (H < 24) & (Sa > 120)), ('office', (H >= 24) & (H < 48) & (Sa > 70)), ('class', ((H < 8) | (H > 168)) & (Sa > 110))):
        n, lab, st, ce = cv2.connectedComponentsWithStats((c & (mask > 0)).astype('u1'))
        for i in range(1, n):
            if not 25 < st[i][4] < 400: continue
            q = Point(*ce[i]); best = sorted((q.distance(Point(*p)), m) for m, p in labels.items() if tone(*p) == kind)
            for d, m in best[:2]:
                if d < 130 and m not in seen: seen[m] = (kind, q); break
    for m, p in labels.items():
        if m in skip or m[-1].isalpha() and L == 0 and len(m) == 4: continue
        kind, q = seen.get(m, (tone(*p), None)); read = q is not None; b = nearest_points(edge, q or Point(*p))[0]
        if not read:
            if b.distance(Point(*p)) > 62: continue
            line = LineString([p, b]);
            if sum(line.distance(Point(*o)) < 9 for n2, o in labels.items() if n2 != m): continue
        doors.append([m, kind, b, read])
    doors = [d for d in doors if d[0] not in FIX[L]] + [[m, v[2], nearest_points(edge, Point(*v[:2]))[0], True] for m, v in FIX[L].items() if v]
    for t, x, y, kind in EXTRA[L]: doors.append([t, kind, nearest_points(edge, Point(x, y))[0], False])
    full = LineString(open_.exterior.coords); inn = [LineString(h.coords) for h in open_.interiors]; keep, res = [], []
    for m, kind, b, read in sorted(doors, key=lambda d: -d[3]):
        # slide along the wall until the leaf fits the straight piece and is clear of its neighbours
        segs = [(a, c) for g in [full, *inn] for a, c in zip(g.coords, g.coords[1:])]; a, c = min(segs, key=lambda s: LineString(s).distance(b)); l = math.dist(a, c)
        if l < 17: continue
        t = max(8.5, min(l - 8.5, LineString([a, c]).project(b))); ux, uy = (c[0] - a[0]) / l, (c[1] - a[1]) / l; ok = None
        for e in range(0, 60, 2):
            for s in (e, -e):
                T = t + s
                if 8.4 < T < l - 8.4 and all(math.hypot(a[0] + ux * T - x, a[1] + uy * T - y) > 15 for x, y in keep) and all(math.hypot(a[0] + ux * T - g[0], a[1] + uy * T - g[1]) > g[2] + 10 for g in GAPS[L]): ok = T; break
            if ok is not None: break
        if ok is None: continue
        x, y = a[0] + ux * ok, a[1] + uy * ok; keep.append((x, y)); X, Z = M(x, y); res.append([m, kind, X, Z, round(-uy, 3), round(ux, 3)])
    fl = {'open': rings, 'doors': res, 'rooms': {n: [c for q in list(orient(g).exterior.coords)[:-1] for c in M(*q)] for n, g in ROOMS[L].items()}, 'gaps': [[*M(x, y), round(w / k / r['s'], 2), d] for x, y, w, d in GAPS[L]], 'nodes': {n: M(p[0] * k, p[1] * k) for n, p in f['nodes'].items()}, 'paths': [[p.get('name', ''), *p['nodes']] for p in f['paths']], 'glass': [[*M(*g[:2]), *M(*g[2:])] for g in GLASS[L]], 'plan': [*M(*PLAN[L]), *M(0, 0), *M(im.shape[1], im.shape[0])]}
    ringsOf = lambda g: [[[c for q in list(h.coords)[:-1] for c in M(*q)] for h in (p.exterior, *p.interiors)] for p in (orient(p) for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 30)]
    atr = [halls['x_atr']] if 'x_atr' in halls else []; pav, sl = open_.intersection(unary_union(PAVER[L] + atr)), open_.intersection(unary_union(SLATS[L] + atr)); hole = VOID[L] if L == 0 else Polygon()
    fl['skins'] = [[k, ringsOf(g)[0][0]] for k, g in WALLS[L] + [('brick', h) for h in atr]]; fl['floors'] = {'paver': ringsOf(pav), 'plain': ringsOf(open_.difference(pav))}; fl['lids'] = {'slat': ringsOf(sl), 'plain': ringsOf(open_.difference(sl).difference(hole))}
    if L == 0:
        fl['void'] = ringsOf(VOID[0])[0][0]; fl['screen'] = [*M(335, 550), *M(484, 695)]; fl['vend'] = [-39.55, -24.1, .7, .714]      # the well, the glass front of 1000, the vending machines
        b = local(f, J['origin']); fl['exits'] = [[n, *M(*OUT[n]), *[round(v, 2) for v in b(*f['nodes'][n])], t] for n, t in f['doors'].items()]
    out['floors'].append(fl); print(L + 1, 'doors', len(res), 'read', sum(d[3] for d in doors), 'missing', ascii([m for m in labels if m not in [d[0] for d in res] and m not in skip]), 'rings', [len(q) // 2 for q in rings], 'bounds', [round(v) for v in Polygon(list(zip(rings[0][::2], rings[0][1::2]))).bounds])
    o = im.copy(); inv = lambda X, Z: (int((X * r['s'] + r['u0']) * k), int((Z * r['s'] * r['asp'] + r['v0']) * k))
    for q in rings: cv2.polylines(o, [np.array([inv(*c) for c in zip(q[::2], q[1::2])], 'i4')], True, (0, 90, 255), 2)
    for m, kd, X, Z, nx, nz in res: a = inv(X, Z); cv2.circle(o, a, 5, (255, 0, 255), -1); cv2.line(o, a, inv(X + nx, Z + nz), (255, 0, 255), 2); cv2.putText(o, m[:6], (a[0] + 4, a[1] - 4), 0, .35, (160, 0, 160), 1)
    if len(sys.argv) > 2: Image.fromarray(o).save(f'{sys.argv[2]}_{L + 1}.png')
json.dump(out, open('data/walk/cherry.json', 'w', encoding='utf-8'), separators=(',', ':'))
print(ascii(out['floors'][0]['exits']))
