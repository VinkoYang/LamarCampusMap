"""Montagne Center (Neches Arena): the seating bowl and the concourse round it, in room metres.

There is no floor plan of this building in the project. What this file knows, and from where:
  outline        lidar outline in data/walk/world.json
  sections       published seating chart, sections A to U without I: five on each long side, three on each end, one on each cut corner, no lower
                 seats in B and M. The chart is not to scale, so only its order, its gaps and its corner lines are used
  event floor    lamar.edu/montagne-center/facilities.html: 115' x 70'10" with the telescopic rows pulled out
  gates          a terrace is cut into each of the four corners. Lidar: they lie at 11.35 m, 4.8 m over the ground, and big stairs go down from three of them
                 (west and north corner to the north-west, south corner to the south-west); the east one looks over the stadium and has none. Photographs show the
                 name GATE 1 at the west corner, round columns, and a glass wall that runs across the corner. Same numbers as in montagne-outside.js
  portals        photographs: a portal opens on a level landing with a rail in front, and the aisle beside it is level there too
Fitted, not measured: number and size of the rows, which sections have a portal, height of the event floor, width of the concourse, place of the doors.
The court runs along the long side of the building, because the seats are then equally deep all round. Sections P to T are on the stadium side:
photographs show the windows of the upper rooms behind them, and those rooms also look at the stadium.

Room metres: 0 is the middle of the building, x runs along the long side (to the north-east), z to the stadium, y = 0 is the level of the terraces.
A spot in the bowl is a side (0 to 7), t metres along it and d metres out from the event floor.

  python tools/build_montagne.py       writes data/walk/montagne-center.json and checks that everything fits in the outline
"""
import json, math, os
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data', 'walk')
FT = .3048
b = next(q for q in json.load(open(os.path.join(DATA, 'world.json'), encoding='utf8'))['buildings'] if q['id'] == 'montagne-center')
P = list(zip(b['ring'][::2], b['ring'][1::2])); far = lambda f: max(P, key=f)
N, E, S, W = far(lambda p: p[1]), far(lambda p: p[0]), far(lambda p: -p[1]), far(lambda p: -p[0])
cx, cy = (sum(p[i] for p in (N, E, S, W)) / 4 for i in (0, 1)); L = math.dist(W, N); B = math.dist(W, S); yaw = math.atan2(N[1] - W[1], N[0] - W[0])
WALL = .35; X, Z = L / 2 - WALL, B / 2 - WALL                       # inner faces of the outer walls

# ── the gates: each corner is cut from CUT metres along both walls, first DEEP metres straight in and then across ──
CUT, DEEP = 16.3, 1.4                                               # as in montagne-outside.js
CLOSED = L / 2 + B / 2 - CUT - DEEP - .22                           # inner face of the glass walls: |x| + |z|
BAY, GLASS = 1.7, 1.7 * 5.5                                         # the mullions, and half the length of the glass
gates, exits = [], []
for n, key, sx, sz, side in (('Gate 1', 'w', -1, -1, 5), ('North gate', 'n', 1, -1, 7), ('South gate', 's', -1, 1, 3), ('East terrace', 'e', 1, 1, 1)):
    h = math.sqrt(.5); i, j = -sx * h, -sz * h; c = (sx * (X + CLOSED - Z) / 2, sz * (Z + CLOSED - X) / 2)
    gates.append(dict(n=n, key=key, c=[round(v, 4) for v in c], i=round(i, 6), j=round(j, 6), side=side))
    exits += [[f'gate-{key}{m}', round(c[0] + a * j, 3), round(c[1] - a * i, 3), round(i, 6), round(j, 6)] for m, a in ((1, -2 * BAY), (2, 2 * BAY))]

# ── the bowl ──
hx, hz, cut = 115 * FT / 2, (70 + 10 / 12) * FT / 2, 2.0            # event floor with the telescopic rows out; its corners are cut
RUN, LOW, UP = .8, dict(n=7, rise=.375), dict(n=21, rise=.36, flat=6, step=.18)
FLOOR, CROSS, WALK = -4.8, 1.6, 1.0                                 # event floor, level with the ground outside; cross aisle; walk behind the top row
d1 = LOW['n'] * RUN; d2 = d1 + CROSS; d3 = d2 + UP['n'] * RUN; d4 = d3 + WALK
yc = FLOOR + (LOW['n'] + 1) * LOW['rise']                           # level of the cross aisle
s = math.sqrt(.5); sides = []
for k in range(8):                                                  # outward normal, middle of the side at d = 0, half its length there
    a = k * math.pi / 4; n = (round(math.cos(a), 9), round(math.sin(a), 9))
    c, h = ((n[0] * hx, n[1] * hz), (hz if k % 4 == 0 else hx) - cut) if k % 2 == 0 else ((math.copysign(hx - cut / 2, n[0]), math.copysign(hz - cut / 2, n[1])), cut * s)
    sides.append([*n, round(c[0], 4), round(c[1], 4), round(h, 4)])
w = 7.9                                                             # width of the middle sections, from the chart's 36 of 147 units of the court
cuts = {0: [-3.6, 3.6], 2: [-1.5 * w, -.5 * w, .5 * w, 1.5 * w], 4: [-3.6, 3.6], 6: [-1.5 * w, -.5 * w, .5 * w, 1.5 * w]}
names = {6: 'EFGHJ', 7: 'K', 0: 'LMN', 1: 'O', 2: 'PQRST', 3: 'U', 4: 'ABC', 5: 'D'}
PORTAL = 'BDFHKMOQSU'
sections = []
for k in range(8):
    q = [None, *cuts.get(k, []), None]
    for i, name in enumerate(names[k]):
        lo, hi = q[i], q[i + 1]; mid = 0 if lo is None and hi is None else (lo + hi) / 2 if None not in (lo, hi) else ((lo + sides[k][4] + 6) / 2 if hi is None else (hi - sides[k][4] - 6) / 2)
        sections.append(dict(n=name, side=k, lo=lo, hi=hi, mid=round(mid, 3), portal=name in PORTAL, low=name not in 'BM'))
SLOT, TUNNEL, BAND = 1.3, d2 + 13 * RUN, 2.8                        # half width of a portal; where the rows close over it; closed rooms behind it
inner = TUNNEL + BAND                                               # inner wall of the concourse

# ── does it fit? ──
off = lambda x, z: max((x * q[0] + z * q[1]) - (q[2] * q[0] + q[3] * q[1]) for q in sides)
y = lambda i: yc + i * UP['rise'] if i < 6 else 0 if i == 6 else UP['step'] + (i - 7) * UP['rise']      # rows 5 and 6 are level with the concourse, and the steps start behind them
assert abs(y(5)) < 1e-6, 'row 5 of the upper seats has to be level with the concourse'
wide = dict(long=Z - hz - inner, ends=X - hx - inner, gate=off(gates[0]['c'][0], gates[0]['c'][1]) - inner); assert min(wide.values()) > 3
assert y(14) - 2.5 > .15 and y(int(BAND / RUN) + 14) - 3.6 > .15, 'the rows would come through the ceiling'
seats = 0
for q in sections:
    half = lambda d: sides[q['side']][4] + math.tan(math.pi / 8) * d
    for i in range(LOW['n'] + UP['n']):
        up = i - LOW['n'] + 1; d = (i + .5) * RUN if up < 1 else d2 + (up - .5) * RUN
        if up < 1 and not q['low'] or q['portal'] and up in (5, 6): continue
        a = -half(d) + .595 if q['lo'] is None else q['lo'] + .55; e = half(d) - .595 if q['hi'] is None else q['hi'] - .55
        for u, v in ([(a, -SLOT - .15), (SLOT + .15, e)] if q['portal'] and 7 <= up <= 13 else [(a, e)]): seats += max(0, int((v - u) / .52))
out = dict(at=[round(cx, 3), round(-cy, 3)], yaw=round(yaw, 5), wall=[round(X, 3), round(Z, 3)], gates=gates, glass=[GLASS, BAY], exits=exits, floor=FLOOR, cross=round(yc, 4), run=RUN,
           low=LOW, up=UP, d=[round(v, 3) for v in (d1, d2, d3, d4)], sides=sides, sections=sections, slot=SLOT, tunnel=round(TUNNEL, 3), inner=round(inner, 3), closed=round(CLOSED, 3))
json.dump(out, open(os.path.join(DATA, 'montagne-center.json'), 'w', encoding='utf8'), separators=(',', ':'))
print(f'{L:.1f} x {B:.1f} m, yaw {math.degrees(yaw):.1f}; {len(sections)} sections, {LOW["n"] + UP["n"]} rows, {seats} seats (published: 10,080 for basketball)')
print('concourse width', {k: round(v, 2) for k, v in wide.items()}, 'top row', round(y(21), 2), 'exits', exits)
