"""Science & Technology Building, level 1: the traced floor plan, in room metres.

Source: "First Floor Plan" by Gensler, AIA Chicago 2020 Design Excellence Awards (north is up, every wall square to the page but one).
Everything below is read off that drawing in its own pixels (1669 x 1080 copy). The drawing is fitted to the building outline in
data/walk/world.json, not to its scale bar: the bar gives a building about 7 % smaller than the lidar outline.
Room metres are world metres moved by `at`, so x runs east and z runs south.

  python tools/build_science.py [plan.jpg]      writes data/walk/science-technology-building.json; with the picture, checks every wall against it
"""
import json, math, os, sys
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wallkit import cut_up, faces, rings, strip

# px -> world: west glass line 125 -> -37.4, east wall 723 -> 62.5; north wall 145 -> -142.3, south wall 605 -> -219.4 (y north)
KX, KZ = (62.5 + 37.4) / (723 - 125), (219.4 - 142.3) / (605 - 145)
AT = (-37.4, 185.8)                                   # world x, z of the room's origin
X = lambda p: round((p - 125) * KX - 37.4 - AT[0], 2)
Z = lambda p: round(142.3 + (p - 145) * KZ - AT[1], 2)

# walls: kind, x0, y0, x1, y1. s inner wall, b outer wall, g glass from floor to ceiling, w lab window over a low wall, o overhead door with panes
WALLS = [
 # north wing
 ('b',145,145,145,220),('b',145,229,145,247),('g',145,247,145,285),('b',145,285,145,297),('g',145,297,145,332),('b',145,332,145,342),('g',145,342,145,378),('b',145,378,145,386),
 ('g',125,196,125,573),('g',125,196,145,196),('g',125,219,145,219),
 ('b',145,145,188,145),('o',188,145,213,145),('b',213,145,220,145),('o',220,145,245,145),('b',245,145,287,145),
 ('b',287,145,287,250),('w',287,250,287,265),('b',287,265,287,309),('o',287,309,287,331),('b',287,331,287,342),('g',287,342,287,377),('b',287,377,287,386),
 ('s',216,145,216,203),('s',161,203,272,203),('s',161,203,161,218),('s',272,203,272,218),('s',145,218,287,218),
 ('s',145,229,277,229),('s',216,239,287,239),('s',186,229,186,297),('s',216,229,216,297),('s',186,258,216,258),('s',145,297,287,297),
 ('g',145,383,204,383),('s',204,383,221,383),('b',221,384,287,384),('s',204,383,204,409),('s',221,384,221,409),('s',264,386,264,409),
 # main bar, north side
 ('g',204,409,204,472),('s',204,409,264,409),('s',253,409,253,472),('g',264,406,352,406),('s',204,472,360,472),
 ('b',351,406,351,472),('s',351,487,351,523),('s',351,487,360,487),('s',351,523,360,523),
 ('g',352,430,406,430),('g',376,430,376,449),('g',376,449,406,449),('b',407,406,407,472),('s',406,487,406,523),
 ('w',410,408,611,408),('s',407,472,418,472),('s',418,468,501,468),('s',489,409,489,468),('s',501,472,540,472),('s',530,409,530,468),('s',540,468,611,468),('b',611,409,611,472),
 ('b',611,408,627,408),('s',627,409,627,427),('s',621,427,627,427),('s',621,427,621,450),('s',621,450,651,450),('s',611,468,651,468),('s',651,424,651,472),('s',651,424,672,424),('s',651,472,672,472),
 ('w',627,408,672,408),('s',672,409,672,472),('s',672,472,672,487),('b',672,408,690,408),('w',690,408,722,408),('s',690,409,690,523),
 # the core between the two corridors
 ('g',204,487,204,523),('s',204,487,264,487),('s',204,523,264,523),('s',227,487,227,523),('s',264,487,264,523),
 ('s',274,487,351,487),('s',274,523,351,523),('s',274,487,274,523),
 ('s',406,487,451,487),('s',406,523,451,523),('s',451,487,451,523),('s',476,487,613,487),('s',476,523,613,523),('s',486,487,486,523),('s',613,487,613,523),
 ('s',649,487,674,487),('s',649,523,722,523),('s',649,487,649,523),('s',674,487,674,523),
 # main bar, south side
 ('s',204,538,252,538),('s',204,538,204,568),('s',252,542,318,542),('s',318,538,376,538),('s',376,542,440,542),('s',440,538,451,538),('s',451,538,451,575),('s',476,538,497,538),('s',486,538,486,575),
 ('s',497,542,561,542),('s',561,538,618,538),('s',618,542,682,542),('s',682,538,722,538),
 ('s',246,542,246,600),('s',327,542,327,600),('s',368,542,368,600),('b',452,575,452,602),('b',485,575,485,602),('s',570,542,570,600),('s',611,542,611,600),('s',692,538,692,600),
 ('w',246,602,451,602),('w',486,602,722,602),('g',452,575,485,575),('b',722,404,722,512),('g',722,512,722,541),('b',722,541,722,602),
 ('b',204,568,246,600),
 # the lobby front and its draught lobby
 ('g',125,573,204,573),('g',163,563,191,563),('b',163,563,163,573),('b',191,563,191,573),
 # not walls on the drawing: the open edges of the outdoor project lab, the covered walk and the north porch, which the 3D campus closes with glass
 ('g',331,197,331,406),('g',287,197,331,197),('g',125,145,145,145),('g',125,145,125,196),('g',352,407,406,407),
]
CHECK_SKIP = {(331,197,331,406),(287,197,331,197),(125,145,145,145),(125,145,125,196),(352,407,406,407)}

# doors: x, y, width in px, state. open: a frame you walk through; shut: a leaf; both: two leaves wide
OPEN = [
 (145,224.5,9),(141,196,6),(141,219,6),(145,304,8),(145,369,8),(216,190,9),(153,218,9),(280,218,9),(186,254.5,7),(216,254.5,7),(165,297,13),(224,297,12),(281,297,8),(176,383,12),(287,303,6),
 (214,383,10),(215,409,8),(259,472,8),(340,472,8),(204,515,9),(392,449,12),(392,430,12),
 (422,468,8),(474,468,8),(545,468,9),(597,468,8),(615,468,6),(672,479.5,13),(682,523,13),
 (258,542,9),(312,542,9),(382,542,9),(434,542,9),(503,542,9),(555,542,9),(624,542,9),(676,542,9),(177,563,12),
 (281.5,229,11),(287,224,6),
]
SHUT = [
 (171,203),(192,203),(212,203),(220,203),(234,203),(255,203),(201,297),(221,398),(236,487),(252,523),(274,494),(274,516),(342,487),(342,523),(225,538),(344,538),(508,472),(588,538),
 (423,487),(431,487),(423,523),(431,523),(505,487),(560,487),(582,487),(505,523),(516,523),(543,523),(580,523),(600,523),(664,523),(672,416),(672,432),(690,424),(690,446),(690,474),(690,494),(703,538),(655,472),
]
LIFTS = [(256,487),(602,487)]
# ways out: name, x, y on the wall, and the way into the building
EXITS = [('main',177,573,0,-1),('north',392,407,0,1),('yard',331,300,-1,0),('pilot1',180,145,0,1),('pilot2',252,145,0,1),('walk',135,145,0,1),('stair',619,408,0,1),('service',679,408,0,1)]
# where you can be: kind, height of the ceiling, x0, y0, x1, y1
ZONES = [
 ('lobby',3.9,125,383,204,573),('hall',3.6,125,196,145,383),('walk',3.3,125,145,145,196),('pilot',4.6,145,145,216,218),('pilot',4.6,216,145,287,218),('corr',2.9,145,218,287,229),('stairw',7.4,216,229,287,239),
 ('shop',4.2,145,229,186,297),('store',2.9,186,229,216,258),('shop',4.2,216,239,287,297),('project',7.4,145,297,287,383),('yard',7.4,287,197,331,406),('yard',7.4,264,386,287,406),
 ('store',2.9,204,383,221,409),('work',3.1,204,409,253,472),('flex',3.1,253,406,351,472),('corr',2.9,204,472,351,487),('corr',2.9,204,523,351,538),('cafe',3.1,204,487,227,523),('corr',2.9,264,487,274,523),
 ('hub',3.9,351,449,407,538),('porch',3.9,352,407,407,430),('view',3.9,452,575,485,602),('hub',3.9,352,430,376,449),('hub',3.9,376,430,407,449),('corr',2.9,407,472,651,487),('corr',2.9,407,523,722,538),('corr',2.9,451,487,486,523),('corr',2.9,613,487,649,523),('hub',3.9,451,538,486,575),
 ('corr',2.9,651,472,690,487),('corr',2.9,674,487,690,523),('corr',2.9,672,408,690,472),('corr',2.9,611,408,621,468),('corr',2.9,621,408,627,427),('stairw',7.4,621,450,651,468),
 ('lab',3.2,407,408,489,468),('lab',3.2,530,408,611,468),('lab',3.2,246,542,327,602),('lab',3.2,368,542,451,602),('lab',3.2,486,542,570,602),('lab',3.2,611,542,692,602),
 # strips where the corridor wall steps back at the lab doors
 ('corr',2.9,252,538,318,542),('corr',2.9,376,538,440,542),('corr',2.9,497,538,561,542),('corr',2.9,618,538,682,542),('corr',2.9,418,468,501,472),('corr',2.9,540,468,611,472),('corr',2.9,611,468,651,472),
]
COLUMNS = [(145,432),(145,470),(145,484),(145,523),(145,540),(145,569),(329,244),(329,290),(329,336)]
PIERS = [(125,y,5,10) for y in (198,243,290,337,383,432)] + [(x,408,11,5) for x in (448,489,530,570,651)] + [(x,602,11,6) for x in (286,327,368,408,530,570,611,651)] + [(x,410,4,5) for x in (286,326)]
TABLES = [(x,y) for y in (318,339,359) for x in (181,199,217,236,254)]        # project lab, four seats each
MACHINES = [(172,265,11,14),(180,236,6,8),(247,248,17,11),(273,253,12,13),(274,275,11,16)]
BENCHES = [(181,176,10,27),(250,176,10,27)]
STAIRS = {'main': {'x': [150,161.5,173], 'low': 522, 'turn': 497, 'back': 487, 'top': 532}, 'wing': {'low': 274, 'high': 228, 'top': 217, 'y': [229,239]}, 'east': {'low': 625, 'turn': 645, 'end': 651, 'y': [450,459,468]}}


T, DOOR, WAY = .07, 2.25, 2.42                        # half a wall, height of a doorway inside, of a way out
def surfaces(out):
    """The faces of all walls, cut from one map of the floor: solid wall, openings and rooms share their corners, so two walls that meet leave no gap and no overlap."""
    Q = [(k, h, min(a, c), min(b, d), max(a, c), max(b, d)) for k, h, a, b, c, d in out['zones']]
    tall = lambda x, z: max([q[1] for q in Q if q[2] < x < q[4] and q[3] < z < q[5]] or [0])
    holes, glass, solid = [], [], []; AIR = {}
    def add(L, kind, i, poly, air): AIR[(kind, i)] = air; L.append(((kind, i), poly))
    for i, (k, x0, z0, x1, z1) in enumerate(out['walls']):
        l = math.hypot(x1 - x0, z1 - z0); u = ((x1 - x0) / l, (z1 - z0) / l); n = (-u[1], u[0]); P = lambda t, d=0: (x0 + u[0] * t + n[0] * d, z0 + u[1] * t + n[1] * d)
        ways = []
        for L, way in ((out['open'], 0), ([[e[1], e[2], 1.9] for e in out['exits']], 1)):
            for x, z, w in L:
                t, s = (x - x0) * u[0] + (z - z0) * u[1], abs((x - x0) * u[1] - (z - z0) * u[0])
                if s < .32 and .1 < t < l - .1: ways.append((t, .97 if way else max(1.2, w) / 2, WAY if way else DOOR))
        if k not in 'sb':      # an opening is as high as the higher room beside it
            step = sorted({0, l, *(t for q in Q for c in ((q[2], q[4]) if u[0] else (q[3], q[5])) for t in [(c - (x0 if u[0] else z0)) / (u[0] or u[1])] if .3 < t < l - .3)})
            for m, (a, b) in enumerate(zip(step, step[1:])):
                c = (a + b) / 2; h = max(tall(*P(c, .25)), tall(*P(c, -.25)))
                if not h: continue
                a_, b_ = a - (T if m == 0 else 0), b + (T if m == len(step) - 2 else 0)
                add(glass, 'pane', (i, m), Polygon([P(a_, T), P(b_, T), P(b_, -T), P(a_, -T)]), {'g': (0, h), 'w': (.85, min(h, 2.95)), 'o': (0, min(h, 3.7))}[k])
        for j, (t, w, h) in enumerate(ways):
            if k in 'go': continue
            if k == 'w': h = 2.95
            add(holes, 'door', (i, j), Polygon([P(t - w, T + .003), P(t + w, T + .003), P(t + w, -T - .003), P(t - w, -T - .003)]), (0, h))
        if k in 'sb': solid.append((k, strip([(x0, z0), (x1, z1)], T, T)))
    frame = unary_union([box(*q[2:]) for q in Q]).buffer(.2, join_style=2).buffer(-.2, join_style=2)
    rooms = [((q[0], 'zone', i), box(*q[2:])) for i, q in enumerate(Q)] + [((q[0], 'zone', i), box(*q[2:]).buffer(.2, join_style=2).intersection(frame)) for i, q in enumerate(Q)]
    outer = unary_union([p for k, p in solid if k == 'b']); inner = unary_union([p for k, p in solid if k == 's'])
    areas = cut_up([*holes, ('wall', unary_union([outer, inner])), *glass, *rooms], [], frame)
    air = lambda l: [] if l is None or l == 'wall' else [(0, Q[l[2]][1])] if len(l) == 3 else [AIR[l]]
    def side(l, other, x, z):
        if len(l) == 2: return None if other is None else 'jamb'
        if other == 'wall': return 'wall' if inner.buffer(.01).contains(box(x - .001, z - .001, x + .001, z + .001)) else 'outer'
        if not other: return None if l[0] == 'view' else 'bare'      # the edge of the plan; the view goes on
        return 'step'
    out['faces'], odd = faces(areas, air, side)
    out['caps'] = [[*AIR[l], rings(f)] for l, f in areas if isinstance(l, tuple) and len(l) == 2]
    out['_areas'] = areas; out['_frame'] = frame
    # every doorway must lead from one room to another, or to the street
    rm = {}; [rm.setdefault(l, []).append(f) for l, f in areas]
    bad = [l for l in AIR if l[0] == 'door' and sum(unary_union(rm.get(l, [])).buffer(.02).intersects(unary_union(f)) for k, f in rm.items() if isinstance(k, tuple) and len(k) == 3) < 1]
    print(len(areas), 'areas,', len(out['faces']), 'faces, odd edges', len(odd), ', doors without a room', bad, ', area', round(sum(f.area for _, f in areas), 2), 'of', round(frame.area, 2), ', unnamed', round(sum(f.area for l, f in areas if l is None), 3))


def build():
    r = lambda L: [round(v, 2) for v in L]
    out = {'source': 'First floor plan, Gensler, AIA Chicago 2020 Design Excellence Awards', 'at': AT}
    out['walls'] = [[k, X(a), Z(b), X(c), Z(d)] for k, a, b, c, d in WALLS]
    out['open'] = [[X(a), Z(b), round(w * KX, 2)] for a, b, w in OPEN]
    out['shut'] = [[X(a), Z(b)] for a, b in SHUT]
    out['lifts'] = [[X(a), Z(b)] for a, b in LIFTS]
    out['exits'] = [[n, X(a), Z(b), i, j] for n, a, b, i, j in EXITS]
    out['zones'] = [[k, h, X(a), Z(b), X(c), Z(d)] for k, h, a, b, c, d in ZONES]
    out['columns'] = [[X(a), Z(b)] for a, b in COLUMNS]
    size = lambda L: [[X(a), Z(b), round(w * KX, 2), round(d * KZ, 2)] for a, b, w, d in L]
    out['piers'], out['machines'], out['benches'] = size(PIERS), size(MACHINES), size(BENCHES)
    out['tables'] = [[X(a), Z(b)] for a, b in TABLES]
    s = STAIRS
    out['stairs'] = {'main': {'x': [X(v) for v in s['main']['x']], **{k: Z(s['main'][k]) for k in ('low', 'turn', 'back', 'top')}},
                     'wing': {**{k: X(s['wing'][k]) for k in ('low', 'high', 'top')}, 'z': [Z(v) for v in s['wing']['y']]},
                     'east': {**{k: X(s['east'][k]) for k in ('low', 'turn', 'end')}, 'z': [Z(v) for v in s['east']['y']]}}
    surfaces(out)
    areas, frame = out.pop('_areas'), out.pop('_frame')
    json.dump(out, open('data/walk/science-technology-building.json', 'w'), separators=(',', ':'))
    return out


def check(path, save=None):
    """How much of each traced wall lies on ink, looking 3 px to either side; doors are left out."""
    from PIL import Image, ImageDraw
    import numpy as np
    im = Image.open(path).convert('L'); a = np.array(im); bad = []
    gaps = [(x, y, w / 2 + 2) for x, y, w in OPEN] + [(x, y, 6) for x, y in SHUT + LIFTS] + [(e[1], e[2], 7) for e in EXITS]
    for w in WALLS:
        k, x0, y0, x1, y1 = w
        if w[1:] in CHECK_SKIP: continue
        n = max(abs(x1 - x0), abs(y1 - y0)); hit = tot = 0
        for i in range(2, n - 1):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            if any(abs(x - g[0]) <= g[2] and abs(y - g[1]) <= g[2] for g in gaps): continue
            X_, Y_ = int(round(x)), int(round(y)); s = a[Y_ - 3:Y_ + 4, X_] if x0 != x1 else a[Y_, X_ - 3:X_ + 4]
            tot += 1; hit += s.min() < (215 if k in 'gwo' else 190)
        if tot and hit / tot < .8: bad.append((round(hit / tot, 2), w))
    print(len(WALLS), 'walls,', len(bad), 'weak'); [print(*b) for b in sorted(bad)]
    if save:
        K = 3; c = im.crop((95, 135, 735, 615)).resize((640 * K, 480 * K)).convert('RGB'); d = ImageDraw.Draw(c); P = lambda x, y: ((x - 95) * K, (y - 135) * K)
        for z in ZONES: d.rectangle([*P(z[2], z[3]), *P(z[4], z[5])], outline=(120, 200, 120))
        for w in WALLS: d.line([*P(w[1], w[2]), *P(w[3], w[4])], fill={'g': (0, 150, 255), 'w': (0, 200, 200), 'o': (160, 0, 255)}.get(w[0], (230, 0, 0)), width=2)
        for x, y, w in OPEN: d.ellipse([*P(x - w / 2, y - w / 2), *P(x + w / 2, y + w / 2)], outline=(0, 170, 0), width=2)
        for x, y in SHUT + LIFTS: d.ellipse([*P(x - 2, y - 2), *P(x + 2, y + 2)], fill=(255, 140, 0))
        for e in EXITS: d.ellipse([*P(e[1] - 3, e[2] - 3), *P(e[1] + 3, e[2] + 3)], fill=(0, 120, 0))
        c.save(save)


if __name__ == '__main__':
    build()
    if len(sys.argv) > 1: check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
