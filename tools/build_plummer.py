"""Otho Plummer Administration Building: the floor plan of 1959, in room metres.

Source: "Floor Plan", sheet A1, 1959, reproduced on page 34 of the National Register nomination 15000838 (the project keeps it in
04_data/floorplans_2026-12-24/plummer). The sheet is a circle, so everything here is read as an angle on the sheet (degrees counter-clockwise
from the right) and a distance from the centre in feet. The picture was fitted to rings whose size the nomination gives in words:
wall 155 ft across, courtyard 52 ft, a walk 6 ft wide. Room metres: the centre of the building is 0, x runs east and z runs south.

  python tools/build_plummer.py [sheet.png]      writes data/walk/plummer.json; with the sheet (896 x 707 px), checks every wall against its ink

After 1959 (nomination, 2015): glass and metal screens stand half way in each of the three halls. They are drawn where the sheet has its gates.
"""
import json, math, sys
sys.path.insert(0, __file__.rsplit('build_', 1)[0] or '.')
from wallkit import strip, gap, cut_up, faces, rings
from shapely import unary_union
from shapely.geometry import LineString, Polygon, Point

FT, TURN, AT = .3048, 245.4, (202.57, -245.01)      # TURN: sheet angle to world angle; AT: world x, z of the centre, from the lidar
H = {'hall': 2.75, 'vest': 2.75, 'foyer': 2.75, 'corr': 2.6, 'office': 2.6, 'court': 4.0}
T_, B_, O_ = .07, .13, .15                          # half thickness: partition, brick, outer wall
WALL = 77.5 * FT - O_                               # middle of the outer wall
STEP = 2.5                                          # arcs are drawn in chords of this many degrees
SILL, HEAD = 5.5 * FT, (5.5 + 31 / 12) * FT         # window band: brick 5'-6", glass 2'-7"

def P(a, r):
    """Sheet angle and feet to room metres. Between the corners of an arc a point lies on the chord."""
    k = math.floor(a / STEP + 1e-9); f = a / STEP - k; q = lambda i: (r * FT * math.cos(math.radians(i * STEP + TURN)), -r * FT * math.sin(math.radians(i * STEP + TURN)))
    p, s = q(k), q(k + 1); return (p[0] + (s[0] - p[0]) * f, p[1] + (s[1] - p[1]) * f)
def arc(r, a, b):
    L = [a] + [i * STEP for i in range(math.ceil(a / STEP + 1e-6), math.floor(b / STEP - 1e-6) + 1)] + [b]; return [P(t, r) for t in L]
ray = lambda a, r0, r1: [P(a, r0), P(a, r1)]
AXIS = {'main': -90, 'right': 15, 'left': 165}
half = lambda d: 5.39 + .0695 * (d - 38.5)          # the halls widen outward
def hall(ax, d, s):                                 # a spot in a hall: feet along its axis and to the side (+ is counter-clockwise)
    t = math.radians(ax + TURN); c, k = math.cos(t), math.sin(t); return ((d * c - s * k) * FT, -(d * k + s * c) * FT)
def edge(ax, side, d0, d1): return [hall(ax, d0, side * half(d0)), hall(ax, d1, side * half(d1))]
def across(ax, side, r):                            # sheet angle where a hall's side wall crosses the ring r
    d = r
    for _ in range(6): d = math.sqrt(r * r - half(d) ** 2)
    return ax + side * math.degrees(math.atan2(half(d), d))
OUT = WALL / FT
E = {(n, s): across(AXIS[n], s, OUT) for n in AXIS for s in (-1, 1)}
at66, at38 = (lambda n, s: across(AXIS[n], s, 66)), (lambda n, s: across(AXIS[n], s, 38.4))
GATE = 56

# ── walls: kind, half thickness, points ──
W = []
def w(kind, pts): W.append((kind, {'b': B_, 'o': O_}.get(kind, T_), pts))
for n, a, b in (('B', E['main', 1], E['right', -1]), ('A', E['right', 1], E['left', -1]), ('C', E['left', 1], E['main', -1] + 360)): w('o', arc(OUT, a, b))
for n, s, d in (('main', 1, 41.2), ('main', -1, 41.2), ('right', -1, 41.2), ('left', 1, 41.2), ('right', 1, 27.5), ('left', -1, 27.5)):
    d0 = d - .3 if d > 30 else 27.3; w('b', edge(AXIS[n], s, d0 if d > 30 else d0, 77.1))
CRT = 27.5
# half B, between the main hall and the right hall
w('b', arc(CRT, -73, -60)); w('g', arc(CRT, -60, -7.5)); w('b', arc(CRT, -7.5, 6.25)); w('b', arc(CRT, 23.75, 37.5)); w('b', ray(-67.4, CRT, 38.4)); w('b', ray(-5.2, CRT, 38.4))
w('b', arc(38.4, -74, -52)); w('k', arc(38.4, -52, -35.5)); w('t', arc(38.4, -35.5, -23)); w('b', arc(38.4, -23, 1.5))
w('b', ray(-74, 38.4, 41.2)); w('b', arc(41.2, across(-90, 1, 41.2), -74)); w('b', ray(1.5, 38.4, 41.2)); w('b', arc(41.2, 1.5, across(15, -1, 41.2)))
w('p', ray(-35.5, 38.4, 45.6)); w('p', ray(-23, 38.4, 45.6)); w('p', arc(45.6, -35.5, -23)); w('b', ray(-57, 38.4, OUT))
w('p', arc(66, -57, at66('right', -1)))
for a in (-40, -32.5, -20, -5.2): w('p', ray(a, 66, OUT))
# half C
w('b', arc(CRT, 240, 253)); w('g', arc(CRT, 187.5, 240)); w('b', arc(CRT, 173.75, 187.5)); w('b', arc(CRT, 142.5, 156.25)); w('b', ray(247.8, CRT, 38.4)); w('b', ray(184.6, CRT, 38.4))
w('b', arc(38.4, 178.5, 202.5)); w('k', arc(38.4, 202.5, 219.5)); w('t', arc(38.4, 219.5, 231.7)); w('b', arc(38.4, 231.7, 254.5))
w('b', ray(254.5, 38.4, 41.2)); w('b', arc(41.2, 254.5, across(270, -1, 41.2))); w('b', ray(178.5, 38.4, 41.2)); w('b', arc(41.2, across(165, 1, 41.2), 178.5))
w('p', ray(219.5, 38.4, 45.4)); w('p', ray(231.7, 38.4, 45.4)); w('p', arc(45.4, 219.5, 231.7)); w('p', arc(66, at66('left', 1), at66('main', -1) + 360))
for a in (184.9, 197.3, 209.5, 220.3, 227.8, 240.4, 253): w('p', ray(a, 66, OUT))
# half A
A0, A1 = (lambda r: across(15, 1, r)), (lambda r: across(165, -1, r))
w('g', arc(CRT, 37.5, 67.5)); w('b', arc(CRT, 67.5, 112.5)); w('g', arc(CRT, 112.5, 142.5))
w('b', arc(48, A0(48), A1(48))); w('b', arc(54.6, A0(54.6), A1(54.6)))
for a in (52.5, 74.8, 111.5, 134.5): w('p', ray(a, CRT, 48))
for a in (45.7, 65.3, 109.7, 134.7): w('p', ray(a, 54.6, OUT))
for a, r0, r1 in ((87.2, 54.6, 69.5), (92.6, 54.6, OUT), (85.6, 69.5, OUT), (52.8, 66, OUT), (122, 66, OUT), (147.3, 66, OUT)): w('p', ray(a, r0, r1))
w('p', arc(69.5, 85.6, 92.6)); w('p', arc(66, 45.7, 52.8)); w('p', arc(66, 109.7, 134.7)); w('p', arc(66, 134.7, A1(66)))

# ── openings: kind, spot, width in m, head. d a frame you walk through, n an open mouth, x a way out ──
D = []
def door(kind, a, r, wide, head=2.13, along='arc', depth=.3):
    x, z = P(a, r); t = math.radians(a + TURN); u = (-math.sin(t), -math.cos(t)) if along == 'arc' else (math.cos(t), -math.sin(t)); D.append((kind, gap(x, z, *u, wide, depth), head, x, z, u, wide))
def hall_door(kind, n, s, d, wide, head, depth=.3):
    x, z = hall(AXIS[n], d, s * half(d)); t = math.radians(AXIS[n] + TURN) + s * math.atan(.0695); D.append((kind, gap(x, z, math.cos(t), -math.sin(t), wide, depth), head, x, z, (math.cos(t), -math.sin(t)), wide))
for a in (-26, -12, 0, 177, 191, 203, 234, 246, 258): door('d', a, 66, .95)
door('d', -5.2, 73, .95, along='ray'); door('d', 252.99, 73.2, .95, along='ray'); door('d', 184.9, 73, .95, along='ray'); door('d', 197.3, 73.4, .95, along='ray')
door('d', -57, 43.6, 1.0, along='ray')
for a, r in ((-67.4, 33), (247.8, 33), (-5.2, 33), (184.6, 33)): door('d', a, r, 1.7, 2.3, 'ray')
door('d', -77.6, 41.2, .95); door('d', 257.6, 41.2, .95); door('d', 4.3, 41.2, .95); door('d', 175.7, 41.2, .95)
door('d', -29.25, 45.6, .9); door('d', 225.6, 45.4, .9)
for a in (48, 57, 120, 145): door('d', a, 48, .95)
for a in (55, 68, 122, 145.5): door('d', a, 54.6, .95)
door('d', 109.7, 57.2, .95, along='ray'); door('d', 85.6, 74.6, .95, along='ray'); door('d', 92.6, 74.6, .95, along='ray')
door('d', 50, 66, .9); door('d', 116, 66, .9); door('d', 128, 66, .95); door('d', 141, 66, .95); door('d', 152.5, 66, .95)
hall_door('n', 'right', 1, 51, 6.1 * FT, 2.6); hall_door('n', 'left', -1, 51, 6.1 * FT, 2.6)
WAYS = []
for a, n in ((90, 'private'), (191.25, 'office west'), (243.75, 'office north'), (-11.25, 'records')): door('x', a, OUT, 1.94, 2.42); WAYS.append(n)

# ── glass: floor to ceiling, or the band ──
G = []; ring = lambda r0, r1, a, b: Polygon([P(*q) for q in [(t, r1) for t in deg(a, b)] + [(t, r0) for t in reversed(deg(a, b))]])
def deg(a, b): return [a] + [i * STEP for i in range(math.ceil(a / STEP + 1e-6), math.floor(b / STEP - 1e-6) + 1)] + [b]
IN, EX = (WALL - O_) / FT - .2, 77.5 + .2
GLASS_AT = [(-78.6, -14.2), (-8.3, 3.4), (46, 64.8), (110.2, 153.3), (176.6, 188.3), (194.2, 240.7), (246.7, 258.6)]      # js/walk/interiors/plummer-outside.js has the same numbers
SPLIT = [-57, -40, -32.5, -20, -5.2, 45.7, 52.8, 65.3, 109.7, 122, 134.7, 147.3, 184.9, 197.3, 209.5, 220.3, 227.8, 240.4, 253]
BAND = []
for a, b in GLASS_AT:
    c = [a - .2] + [s for s in SPLIT if a + .5 < s < b - .5] + [b + .2]; BAND += [(p + .2, q - .2) for p, q in zip(c, c[1:])]
FULL = [(70, 82.5), (93.2, 109.2)]
o_strip = unary_union([strip(p, t) for k, t, p in W if k == 'o'])
for a, b in BAND:
    if b - a > .8: G.append(('band', ring(IN, EX, a, b).intersection(o_strip), (SILL, HEAD), a, b))
for a, b in FULL: G.append(('full', ring(IN, EX, a, b).intersection(o_strip), (.06, 2.5), a, b))
gates = []
for n in AXIS:
    ax = AXIS[n]; h = half(GATE); line = [hall(ax, GATE, -h), hall(ax, GATE, h)]; gates.append((n, strip(line, T_, .05)))
    x, z = hall(ax, GATE, 0); t = math.radians(ax + TURN); D.append(('x', gap(x, z, -math.sin(t), -math.cos(t), 1.94, .3), 2.42, x, z, (-math.sin(t), -math.cos(t)), 1.94)); WAYS.append(n)

# ── areas ──
solid_ = unary_union([strip(p, t) for k, t, p in W if k in 'bpo'])
brick = unary_union([strip(p, t) for k, t, p in W if k == 'b'])
soft = {k: unary_union([strip(p, t, .05) for q, t, p in W if q == k]).difference(solid_) for k in 'gkt'}
every = unary_union([solid_, *soft.values(), *[g for _, g in gates]])
layers = []
for i, (k, g, head, *_) in enumerate(D): layers.append((('door', i), g.intersection(every)))
for i, (k, g, y, *_) in enumerate(G): layers.append((('win', i), g))
layers.append(('wall', solid_))
for n, g in gates: layers.append((('gate', n), g.difference(solid_)))
for k in 'gkt': layers.append((k, soft[k]))
layers = [(l, p) for l, p in layers if not p.is_empty]
def parts(L):
    for l, p in L:
        for q in getattr(p, 'geoms', [p]):
            if q.geom_type == 'Polygon' and q.area > 1e-5: yield l, q
# the edge between halls and courtyard has no wall: a hair line parts them
MOUTH = [('main', 253 - 360, -73), ('right', 6.25, 23.75), ('left', 156.25, 173.75)]
for n, a, b in MOUTH: layers.append((('mouth', n), strip(arc(CRT, a, b), .1, .05).difference(solid_)))
ROOMS = [  # name on the sheet, kind, spot; the text shown is in the web page
 ('main', 'hall', -90, 45), ('right', 'hall', 15, 45), ('left', 'hall', 165, 45),
 ('foyerB', 'foyer', -45, 30.5), ('foyerC', 'foyer', 217, 30.5), ('officeB', 'office', -40, 58), ('officeC', 'office', 210, 58), ('ibm', 'office', -70, 55), ('boothB', 'office', -29, 42), ('boothC', 'office', 225, 42),
 ('admissions', 'office', -26, 72), ('recordsRec', 'office', -12, 72), ('registrar', 'office', 2, 72),
 ('c1', 'office', 178, 72), ('receptionC1', 'office', 191, 72), ('c2', 'office', 203, 72), ('c3', 'office', 234, 72), ('receptionC2', 'office', 246, 72), ('comptroller', 'office', 258, 72),
 ('corridor', 'corr', 90, 51), ('a1', 'office', 38, 38), ('a2', 'office', 63, 38), ('a3', 'office', 122, 38), ('a4', 'office', 145, 38),
 ('publicity', 'office', 58, 60), ('publicity2', 'office', 49, 72), ('regents', 'office', 75, 64), ('entry', 'corr', 89, 75), ('president', 'office', 101, 64), ('work', 'office', 116, 72), ('assistantRec', 'office', 122, 60), ('assistant', 'office', 128, 72),
 ('deanRec', 'office', 146, 60), ('dean', 'office', 141, 72), ('dean2', 'office', 153, 72), ('court', 'court', 40, 10)]
KIND = {n: k for n, k, *_ in ROOMS}
flat = list(parts(layers)); FRAME = Point(0, 0).buffer(26); seeds = [(n, *P(a, r)) for n, k, a, r in ROOMS]


def air(l):
    if l is None or l == 'wall': return []
    if l in KIND: return [(-.45, H['court'])] if l == 'court' else [(0, H[KIND[l]])]
    if l == 'g': return [(.1, 2.6)]
    if l == 'k': return [(1.06, 2.15)]
    if l == 't': return [(1.06, 2.05)]
    k, i = l
    return [(0, D[i][2])] if k == 'door' else [G[i][2]] if k == 'win' else [(.06, 2.6)] if k == 'gate' else [(0, 2.75)]


def side(l, other, x, z):
    if l == 'court':
        a = (math.degrees(math.atan2(-z, x)) - TURN) % 360
        return 'cbrick' if (other == 'wall' and not 67.5 < a < 112.5) or (isinstance(other, tuple) and other[0] == 'mouth') else 'panel'
    if isinstance(l, tuple) and other is None: return None      # the open end of a window or a door, towards the street
    if isinstance(l, tuple): return {'door': 'frame' if l[0] == 'door' and D[l[1]][0] == 'd' else 'jamb', 'win': 'jamb', 'gate': 'jamb', 'mouth': 'brick'}[l[0]]
    if l in 'gkt': return 'jamb'
    k = KIND[l]
    if k in ('hall', 'foyer', 'corr'): return ('corr' if l == 'corridor' else 'brick') if brick.distance(Point(x, z)) < .01 else 'plaster'
    return 'wood' if l in ('president', 'regents', 'assistantRec', 'deanRec', 'dean', 'receptionC1', 'receptionC2') else 'plaster'


def lines(pts, cut, r):
    """What stays of a wall's middle line between the doorways: where nobody walks."""
    g = LineString(pts).difference(cut).simplify(.02); out = []
    for q in getattr(g, 'geoms', [g]):
        c = list(q.coords); out += [[round(v, 2) for v in (*a, *b)] + [r] for a, b in zip(c, c[1:])]
    return out


def build():
    areas = cut_up(flat, seeds, FRAME); lost = [n for n, *_ in ROOMS if not any(l == n for l, _ in areas)]; quads, odd = faces(areas, air, side)
    names = [l for l, _ in areas if l in KIND]; twice = {n for n in names if names.count(n) > 1}
    print(len(areas), 'areas,', len(quads), 'faces; rooms not found:', lost, '; found twice:', twice, '; edges with three sides:', len(odd), '; area', round(sum(f.area for _, f in areas), 1), 'of', round(FRAME.area, 1))
    for l, f in areas:
        if l is None and f.area > 1 and f.representative_point().distance(Point(0, 0)) < 23: q = f.representative_point(); print('  closed space', round(f.area, 1), 'm2 at sheet angle', round((math.degrees(math.atan2(-q.y, q.x)) - TURN) % 360), 'r', round(math.hypot(q.x, q.y) / FT, 1))
    walk = unary_union([g.buffer(.02) for k, g, *_ in D]); rd = lambda L: [round(v, 3) for v in L]
    out = {'source': 'Floor plan, sheet A1, 1959, National Register nomination 15000838, page 34', 'at': AT, 'turn': TURN, 'faces': quads}
    out['areas'] = [[l if isinstance(l, str) else l[0] + (D[l[1]][0] if l[0] == 'door' else ''), KIND.get(l) or (l if isinstance(l, str) else l[0]), *air(l)[0], rings(f)] for l, f in areas if air(l)]
    out['solid'] = [q for k, t, p in W for q in lines(p, walk, t)]
    out['lets'] = [q for k, t, p in W if k in 'gkt' for q in lines(p, walk, t)]; out['solid'] = [q for q in out['solid'] if q not in out['lets']]
    out['doors'] = [rd([x, z, *u, wide, head, B_ if brick.distance(Point(x, z)) < .01 else T_]) for k, g, head, x, z, u, wide in D if k == 'd']
    out['exits'] = [[n, *rd([x, z, u[1], -u[0]])] for n, (k, g, head, x, z, u, wide) in zip(WAYS, [d for d in D if d[0] == 'x'])]
    for e in out['exits']:                                    # the way in points to the middle of the building
        if e[1] * e[3] + e[2] * e[4] > 0: e[3], e[4] = -e[3], -e[4]
    out['exits'].sort(key=lambda e: ['main', 'right', 'left', 'private', 'office west', 'office north', 'records'].index(e[0]))
    out['lets'] += [q for n in AXIS for q in lines([hall(AXIS[n], GATE, -half(GATE)), hall(AXIS[n], GATE, half(GATE))], walk, T_)]
    way = unary_union([g for k, g, *_ in D])
    bits = lambda p: [[v for q in c.coords for v in rd(q)] for c in (lambda g: getattr(g, 'geoms', [g]))(LineString(p).difference(way))]
    out['glass'] = [[k, *air(k)[0], c] for k, t, p in W if k in 'gt' for c in bits(p)] + [['gate', .06, 2.6, c] for n in AXIS for c in bits([hall(AXIS[n], GATE, -half(GATE) + .43), hall(AXIS[n], GATE, half(GATE) - .43)])]
    out['band'] = [[a, b] for k, g, y, a, b in G if k == 'band']; out['full'] = [[a, b] for k, g, y, a, b in G if k == 'full']
    out['seeds'] = {n: rd(P(a, r)) for n, k, a, r in ROOMS}
    json.dump(out, open('data/walk/plummer.json', 'w'), separators=(',', ':')); return out, areas


def check(path, out, areas, save=None):
    """How much of each wall lies on ink, looking 3 px to either side; openings are left out."""
    from PIL import Image, ImageDraw
    import numpy as np
    from scipy.ndimage import gaussian_filter
    a = np.array(Image.open(path).convert('L')).astype(float); d = gaussian_filter(a, 9) - a; cx, cy, sx, sy, k = 344.351, 354.167, 2.79324, 2.84525, -.00251
    def px(x, z): r = math.hypot(x, z) / FT; t = math.atan2(-z, x) - math.radians(TURN); return cx + r * (sx * math.cos(t) + k * math.sin(t)), cy - r * (sy * math.sin(t) + k * math.cos(t))
    walk = unary_union([g for _, g, *_ in D]); bad = []; n = 0
    for kind, t, p in W:
        g = LineString(p); hit = tot = 0
        for i in range(2, int(g.length / .12) - 1):
            q = g.interpolate(i * .12)
            if walk.distance(q) < .1: continue
            b = g.interpolate(i * .12 + .05); u = (b.x - q.x, b.y - q.y); l = math.hypot(*u); m = []
            for s in np.arange(-.36, .37, .06): X, Y = px(q.x - u[1] / l * s, q.y + u[0] / l * s); m.append(d[int(round(Y)), int(round(X))])
            tot += 1; hit += max(m) > 14
        n += 1
        if tot and hit / tot < .8: q = g.interpolate(.5, True); bad.append((round(hit / tot, 2), kind, round((math.degrees(math.atan2(-q.y, q.x)) - TURN) % 360, 1), round(math.hypot(q.x, q.y) / FT, 1), round(g.length, 1)))
    print(n, 'walls,', len(bad), 'weak (share on ink, kind, angle, feet, metres)'); [print('  ', *b) for b in sorted(bad)]
    if save:
        K = 3; im = Image.open(path).convert('RGB'); c = im.crop((90, 90, 600, 620)).resize((510 * K, 530 * K)); dr = ImageDraw.Draw(c); S = lambda x, z: tuple((v - 90) * K for v in px(x, z))
        for l, f in areas:
            col = {'wall': (230, 0, 0)}.get(l) or ((0, 150, 0) if isinstance(l, tuple) and l[0] == 'door' else (0, 120, 255) if air(l) and l not in KIND else None)
            if col:
                for r in (f.exterior, *f.interiors): dr.line([S(*p) for p in r.coords], fill=col, width=1)
        c.save(save)


if __name__ == '__main__':
    o, a = build()
    if len(sys.argv) > 1: check(sys.argv[1], o, a, sys.argv[2] if len(sys.argv) > 2 else None)
