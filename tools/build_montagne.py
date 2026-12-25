"""Montagne Center (Neches Arena): the seating bowl and the concourse round it, in room metres.

There is no floor plan of this building in the project. What this file knows, and from where:
  outline        lidar outline in data/walk/world.json
  sections       published seating chart, sections A to U without I: five on each long side, three on each end, one on each cut corner, no lower
                 seats in B and M. The chart is not to scale, so only its order, its gaps and its corner lines are used
  event floor    lamar.edu/montagne-center/facilities.html: 115' x 70'10" with the telescopic rows pulled out
  way in         the Gate 1 terrace and its glass wall, same numbers as in js/walk/looks.js
Fitted, not measured: number and size of the rows, which sections have a portal, height of the event floor, width of the concourse.
The court runs along the long side of the building, because the seats are then equally deep all round. Sections P to T are on the stadium side:
photographs show the windows of the upper rooms behind them, and those rooms also look at the stadium.

Room metres: 0 is the middle of the building, x runs along the long side (to the north-east), z to the stadium, y = 0 is the terrace of Gate 1.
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

# ── Gate 1: the recess in the south-west side, next to the south corner ──
u0, u1, DEEP = B - 16.3, B - .7, 8                                  # as in looks.js, counted from the west corner
recess = [-L / 2 + DEEP + .15, u0 - B / 2 - .15]                    # inner faces: x of the glass, z of the side wall
g0, bay = u0 - B / 2 + .6, 1.7                                      # the mullions of the glass outside
exits = [[n, round(recess[0], 3), round(g0 + bay * (k + .5), 3), 1, 0] for n, k in (('gate1a', 2), ('gate1b', 5))]

# ── the bowl ──
hx, hz, cut = 115 * FT / 2, (70 + 10 / 12) * FT / 2, 2.0            # event floor with the telescopic rows out; its corners are cut
RUN, LOW, UP = .8, dict(n=7, rise=.2875), dict(n=21, rise=.36)
FLOOR, CROSS, WALK = -4.1, 1.6, 1.0                                 # event floor; cross aisle; walk behind the top row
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
SLOT, TUNNEL, BAND = 1.3, d2 + 12 * RUN, 3.6                        # half width of a portal; where the rows close over it; closed rooms behind it
inner = TUNNEL + BAND; CLOSED = 72                                  # inner wall of the concourse; the other three corners are cut at |x| + |z| = 72

# ── does it fit? ──
off = lambda x, z: max((x * q[0] + z * q[1]) - (q[2] * q[0] + q[3] * q[1]) for q in sides)
assert max(off(recess[0], recess[1]), d4) == off(recess[0], recess[1]), 'the top walk would cut the recess of Gate 1'
assert abs((d2 - d1) - CROSS) < 1e-9 and abs(yc + 5 * UP['rise']) < 1e-6, 'row 5 of the upper seats has to be level with the concourse'
wide = dict(long=Z - hz - inner, ends=X - hx - inner, gate=off(recess[0], recess[1]) - inner); assert min(wide.values()) > 3
y = lambda i: yc + i * UP['rise']; assert y(13) - 2.6 > .2 and y(int(BAND / RUN) + 13) - 3.6 > .2, 'the rows would come through the ceiling'
seats = 0
for q in sections:
    half = lambda d: sides[q['side']][4] + math.tan(math.pi / 8) * d
    for i in range(LOW['n'] + UP['n']):
        up = i - LOW['n'] + 1; d = (i + .5) * RUN if up < 1 else d2 + (up - .5) * RUN
        if up < 1 and not q['low'] or q['portal'] and up in (5, 6): continue
        a = -half(d) + .595 if q['lo'] is None else q['lo'] + .55; e = half(d) - .595 if q['hi'] is None else q['hi'] - .55
        for u, v in ([(a, -SLOT - .15), (SLOT + .15, e)] if q['portal'] and 7 <= up <= 12 else [(a, e)]): seats += max(0, int((v - u) / .52))
out = dict(at=[round(cx, 3), round(-cy, 3)], yaw=round(yaw, 5), wall=[round(X, 3), round(Z, 3)], recess=[round(v, 3) for v in recess], glass=[round(g0, 3), round(u1 - B / 2 - .6, 3), bay], exits=exits, floor=FLOOR, cross=round(yc, 4), run=RUN,
           low=LOW, up=UP, d=[round(v, 3) for v in (d1, d2, d3, d4)], sides=sides, sections=sections, slot=SLOT, tunnel=round(TUNNEL, 3), inner=round(inner, 3), closed=CLOSED)
json.dump(out, open(os.path.join(DATA, 'montagne-center.json'), 'w', encoding='utf8'), separators=(',', ':'))
print(f'{L:.1f} x {B:.1f} m, yaw {math.degrees(yaw):.1f}; {len(sections)} sections, {LOW["n"] + UP["n"]} rows, {seats} seats (published: 10,080 for basketball)')
print('concourse width', {k: round(v, 2) for k, v in wide.items()}, 'top row', round(y(21), 2), 'exits', exits)
