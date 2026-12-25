"""Dade Phelan Building (opened 2017 as CICE), both floors: an illustrative plan inside the true outline.

No floor plan was found. What is known, and from where:
  outline and roof heights   data/walk/world.json (lidar): a main block of two storeys and a north wing of one
  21,000 sq ft; 18 offices and conference rooms, 4 laboratories, 3 training rooms, an event center, a modeling and simulation center,
  a Student Idea Center and Hatchery, a high performance computing laboratory      opening news, lamar.edu, April 2017 (Internet Archive)
  two wet chemical and two mechanical labs, the Sun Room and the Board Room, looks of the rooms      video tour, Lamar University, May 2021
  room 113, divided into A and B by a retractable wall      Event Management, lamar.edu
  room 104 is the Hatchery      Student Success page, lamar.edu, 2021 (Internet Archive)
  room 118, 970 sq ft, a computer lab turned into an equipment lab in 2020      Texas TDLR, project TABS2020013764
The main door is on the north side towards the east, from memory; the aerial photo has paving from the car park to that corner.
Its exact spot, and the west door (paving leads to that corner too), are not checked.
Everything else is made up to fit: where each room lies, its size, all inner walls, the corridors, the second stair, and where the inner doors are. One hint for the lobby: the video shows a brick wing to the right of its tall windows, and only the north-west corner has one there.

Room metres: x runs along the long side from the north-west corner of the main block, z runs into the building (south). `yaw` turns them to the street.

  python tools/build_phelan.py      writes data/walk/dade-phelan-building.json and checks the plan
"""
import json, math, os, sys
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_science import surfaces

ID, UP = 'dade-phelan-building', 4.5
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'walk')

# where you can be: kind, ceiling above its own floor, x0, z0, x1, z1. Edges are the middle lines of the walls
ONE = [
 ('lobby',4.5,.2,.2,12.6,7.4),('under',3.9,.2,7.4,12.6,11.8),
 ('event',3.5,12.9,-12.2,29,.2),('foyer',3.1,18.9,.2,22.9,9.6),
 ('train',3,12.6,.2,18.9,9.6),('foyer',3,29.2,2.35,34.4,9.6),('train',3,34.4,.2,39,9.6),('train',3,.2,19.4,9.6,24.8),
 ('hatch',3.3,.2,11.8,9.6,17.4),('equip',3.1,11.6,11.8,27.7,17.4),('comp',3,27.7,11.8,33,17.4),
 ('corr',2.9,12.6,9.6,39,11.8),('corr',2.9,9.6,11.8,11.6,17.4),('corr',2.9,.2,17.4,39,19.4),('corr',2.9,36.2,11.8,39,17.4),
 ('wet',3,9.6,19.4,17,24.8),('wet',3,17,19.4,24.4,24.8),('mech',3,24.4,19.4,31.7,24.8),('mech',3,31.7,19.4,39,24.8),
 ('well',4.5,33,11.8,36.2,17.4),
]
TWO = [
 ('void',3.9,.2,.2,12.6,7.4),('gallery',2.9,.2,7.4,12.6,11.8),
 ('suite',2.8,12.6,.2,16,3.3),('suite',2.8,12.6,3.3,16,6.4),('suite',2.8,12.6,6.4,16,9.6),('corr',2.8,16,.2,17.4,9.6),('board',2.9,17.4,.2,22.9,9.6),
 ('shared',2.8,29.2,2.35,34.4,9.6),('sun',2.9,34.4,.2,39,9.6),
 ('corr',2.8,12.6,9.6,39,11.8),('corr',2.8,9.6,11.8,11.6,17.4),('corr',2.8,.2,17.4,39,19.4),('corr',2.8,36.2,11.8,39,17.4),
 ('inner',2.8,.2,11.8,4.9,17.4),('inner',2.8,4.9,11.8,9.6,17.4),('inner',2.8,11.6,11.8,15.6,17.4),('inner',2.8,15.6,11.8,19.6,17.4),('sim',2.9,19.6,11.8,27.7,17.4),
 *[('office',2.8,round(.2 + 4.85 * i, 2),19.4,round(.2 + 4.85 * (i + 1), 2),24.8) for i in range(8)],
 ('well',2.9,33,11.8,36.2,17.4),
]
# walls: s inside, b outside, g glass from the floor up, w window over a sill
def outside(kind, x0, z0, x1, z1, *wins):
    """An outer wall with windows cut into it, each a (from, to) along the wall."""
    out, at = [], 0; l = abs(x1 - x0) + abs(z1 - z0); ux, uz = (x1 - x0) / l, (z1 - z0) / l
    P = lambda t: (round(x0 + ux * t, 3), round(z0 + uz * t, 3))
    for a, b in [*wins, (l, l)]:
        if a - at > .01: out.append(('b', *P(at), *P(a)))
        if b - a > .01: out.append((kind, *P(a), *P(b)))
        at = b
    return out

WALL1 = [
 ('g',.2,.2,.2,7.4),('g',.2,7.4,.2,11.8),('g',.2,.2,12.6,.2),('g',.2,11.8,.2,17.4),('g',.2,17.4,.2,19.4),*outside('w',.2,19.4,.2,24.8,(1.2,4.4)),
 *outside('w',.2,24.8,39,24.8,(1.4,4.2),(5.2,8),(11.2,15.4),(18.6,22.8),(25.8,30),(33,37.2)),
 ('b',39,24.8,39,17.4),('b',39,17.4,39,16),('g',39,16,39,13.2),('b',39,13.2,39,9.6),*outside('w',39,9.6,39,.2,(1.4,4.4),(5.2,8.2)),
 *outside('w',39,.2,34.4,.2,(.8,3.8)),('b',34.4,.2,34.4,2.35),('g',34.4,2.35,29.2,2.35),('b',29.2,2.35,29.2,9.6),
 ('b',29,.2,29,-12.2),('b',29,-12.2,12.9,-12.2),('b',12.9,-12.2,12.9,.2),
 ('s',12.6,.2,29,.2),('s',12.6,.2,12.6,9.6),('s',18.9,.2,18.9,9.6),('s',22.9,.2,22.9,9.6),('s',34.4,2.35,34.4,9.6),
 ('s',12.6,9.6,18.9,9.6),('s',22.9,9.6,39,9.6),
 ('s',.2,11.8,9.6,11.8),('s',11.6,11.8,36.2,11.8),('s',9.6,11.8,9.6,17.4),('s',9.6,19.4,9.6,24.8),('s',.2,17.4,9.6,17.4),('s',11.6,11.8,11.6,17.4),('s',27.7,11.8,27.7,17.4),('s',33,11.8,33,17.4),('s',36.2,11.8,36.2,17.4),
 ('s',11.6,17.4,36.2,17.4),('s',.2,19.4,39,19.4),('s',17,19.4,17,24.8),('s',24.4,19.4,24.4,24.8),('s',31.7,19.4,31.7,24.8),
]
WALL2 = [
 ('g',.2,.2,.2,7.4),('g',.2,7.4,.2,11.8),('g',.2,.2,12.6,.2),*outside('w',.2,11.8,.2,24.8,(1,4.6),(6,7.2),(8.8,12)),
 *outside('w',.2,24.8,39,24.8,*[(4.85 * i + .75, 4.85 * i + 4.1) for i in range(8)]),
 ('b',39,24.8,39,19.4),*outside('w',39,19.4,39,9.6,(.4,1.6),(3,6),(7.9,9.4)),*outside('g',39,9.6,39,.2,(.6,4.2),(5,8.8)),
 *outside('g',39,.2,34.4,.2,(.7,4)),('b',34.4,.2,34.4,2.35),*outside('w',34.4,2.35,29.2,2.35,(1,4.2)),('b',29.2,2.35,29.2,9.6),
 *outside('w',22.9,.2,12.6,.2,(1,4.6),(5.7,6.7),(7.6,9.5)),
 ('s',12.6,.2,12.6,9.6),('s',16,.2,16,9.6),('s',17.4,.2,17.4,9.6),('s',22.9,.2,22.9,9.6),('s',34.4,2.35,34.4,9.6),('s',12.6,3.3,16,3.3),('s',12.6,6.4,16,6.4),
 ('s',12.6,9.6,16,9.6),('s',17.4,9.6,39,9.6),
 ('s',.2,11.8,9.6,11.8),('s',11.6,11.8,36.2,11.8),('s',9.6,11.8,9.6,17.4),('s',11.6,11.8,11.6,17.4),('s',4.9,11.8,4.9,17.4),('s',15.6,11.8,15.6,17.4),('s',19.6,11.8,19.6,17.4),('s',27.7,11.8,27.7,17.4),
 ('s',33,11.8,33,17.4),('s',36.2,11.8,36.2,17.4),('s',.2,17.4,9.6,17.4),('s',11.6,17.4,36.2,17.4),('s',.2,19.4,39,19.4),
 *[('s',round(.2 + 4.85 * i, 2),19.4,round(.2 + 4.85 * i, 2),24.8) for i in range(1, 8)],
]
# doors that stand open: x, z, width. The stairs are open to the corridor
OPEN1 = [(19.9,.2,1.3),(21.95,.2,1.3),(16.6,9.6,1.2),(31.8,9.6,2.7),(35.6,9.6,1.2),(9.6,14.6,1.2),(13,11.8,1.2),(26.2,17.4,1.2),(30.3,17.4,1.2),(7.9,19.4,1.2),
 (10.9,19.4,1.2),(18.3,19.4,1.2),(25.7,19.4,1.2),(33,19.4,1.2),(34.6,11.8,2.7)]
OPEN2 = [(16,1.2,1.2),(16,4.35,1.2),(16,7.6,1.2),(18.6,9.6,1.2),(33.2,9.6,1.2),(35.6,9.6,1.2),(1.4,17.4,1.2),(8.4,17.4,1.2),(12.8,17.4,1.2),(18.4,17.4,1.2),(21,11.8,1.2),(26.4,17.4,1.2),
 *[(round(.2 + 4.85 * i + 1.05, 2),19.4,1.2) for i in range(8)],(34.6,11.8,2.7)]
# leaves that stay shut: rest rooms, stores, machine rooms
SHUT1 = [(24.4,9.6),(27.6,9.6)]
SHUT2 = [(24.4,9.6),(27.6,9.6),(30.3,17.4)]
LIFT = [(26,9.6)]
# ways out: name, x, z, and the way into the building
EXITS = [('main',31.8,2.35,0,1),('west',.2,5.6,1,0)]

HALL = {'corr', 'foyer', 'gallery', 'under', 'well', 'lobby', 'void'}


def frame():
    """Where the room stands in the world: the two ends of the long north side give the origin and the turn."""
    b = next(b for b in json.load(open(os.path.join(OUT, 'world.json'), encoding='utf8'))['buildings'] if b['id'] == ID); r = b['ring']
    P = [(r[i], -r[i + 1]) for i in range(0, len(r), 2)]; sw, se = P[1], P[0]; nw = P[2]; yaw = -math.atan2(se[1] - sw[1], se[0] - sw[0]); c, s = math.cos(yaw), math.sin(yaw)
    loc = lambda p: ((p[0] - nw[0]) * c - (p[1] - nw[1]) * s, (p[0] - nw[0]) * s + (p[1] - nw[1]) * c)
    return nw, yaw, Polygon([loc(p) for p in P])


def floor(zones, walls, open_, shut, lifts, exits):
    out = {'zones': [list(q) for q in zones], 'walls': [list(w) for w in walls], 'open': [list(o) for o in open_], 'exits': [list(e) for e in exits], 'shut': [list(q) for q in shut], 'lifts': [list(q) for q in lifts]}
    surfaces(out); out.pop('_areas'); out.pop('_frame')
    # the leaf of a door lies flat on the wall inside the room, on the side with more room: x, z of its middle, and the way into the room
    at = lambda x, z: next((q for q in zones if q[2] < x < q[4] and q[3] < z < q[5]), None); out['leaves'] = []
    for x, z, w in open_:
        if w > 2: continue
        flat = any(b == d == z and min(a, c) < x < max(a, c) for _, a, b, c, d in walls); n = (0, 1) if flat else (1, 0)
        side = [(q, s) for s in (1, -1) for q in [at(x + n[0] * s * .4, z + n[1] * s * .4)] if q]; assert len(side) == 2, ('door leads nowhere', x, z)
        q, s = next((e for e in side if e[0][0] not in HALL), side[0]); u = (n[1], n[0]); a, b = (q[2], q[4]) if flat else (q[3], q[5]); t = x if flat else z; e = 1 if b - t > t - a else -1
        assert abs((b if e > 0 else a) - t) > 1.5 * w + .1, ('no room for the leaf', x, z); d = w + .04
        out['leaves'].append([round(x + u[0] * e * d + n[0] * s * .115, 3), round(z + u[1] * e * d + n[1] * s * .115, 3), n[0] * s, n[1] * s, w])
    return out


def main():
    (x, z), yaw, outline = frame(); data = {'at': [round(x, 3), round(z, 3)], 'yaw': round(yaw, 5), 'up': UP}
    data['floors'] = [floor(ONE, WALL1, OPEN1, SHUT1, LIFT, EXITS), floor(TWO, WALL2, OPEN2, SHUT2, LIFT, [])]
    for n, L in enumerate((ONE, TWO)):
        all_ = unary_union([box(*q[2:]) for q in L]); print('floor', n + 1, round(all_.area * 10.764), 'sq ft, outside the outline', round(all_.difference(outline).area, 2), 'm2, overlaps', round(sum(box(*q[2:]).area for q in L) - all_.area, 3))
    print('outline', round(outline.area * 10.764), 'sq ft,', [(round(a, 1), round(b, 1)) for a, b in outline.exterior.coords][:-1])
    json.dump(data, open(os.path.join(OUT, ID + '.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__': main()
