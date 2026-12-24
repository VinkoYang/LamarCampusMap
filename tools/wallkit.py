"""Walls with thickness for the walk-in rooms, joined without gaps or overlaps.

A floor plan is cut into areas that share every corner: rooms, doorways, windows and the solid wall between them. Each area has "air",
the heights at which it is empty: a room (0, ceiling), a doorway (0, head), a window (sill, head), a wall nothing at all.
Where two areas meet, a face is needed exactly at the heights where one is empty and the other is not. Corners, jambs, lintels, sills
and steps in the ceiling all follow from that one rule, so there is no place left for a crack, and no two faces lie on each other.
"""
import math
from shapely import set_precision, unary_union
from shapely.geometry import LineString, Polygon, Point
from shapely.strtree import STRtree

GRID = .001


def strip(pts, t, ext=None):
    """A wall along a line of points, t to either side, run on at both ends so that corners close."""
    e = t - .004 if ext is None else ext; p = [tuple(q) for q in pts]
    def on(a, b, d): l = math.dist(a, b); return (b[0] + (b[0] - a[0]) / l * d, b[1] + (b[1] - a[1]) / l * d)
    a, b = on(p[1], p[0], e), on(p[-2], p[-1], e)
    return LineString([a, *p[1:-1], b]).buffer(t, cap_style='flat', join_style='mitre')


def gap(x, z, ux, uz, w, d):
    """The box a doorway cuts out of a wall: centre, direction of the wall, width, depth to either side."""
    c = lambda s, n: (x + ux * s * w / 2 - uz * n * d, z + uz * s * w / 2 + ux * n * d)
    return Polygon([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)])


def minus(A, B):
    out = []
    for a, b in A:
        cuts = [(a, b)]
        for c, d in B: cuts = [q for p, r in cuts for q in ((p, min(r, c)), (max(p, d), r)) if q[1] - q[0] > .004]
        out += cuts
    return out


def cut_up(layers, seeds, frame):
    """layers: [(label, polygon)], the first that holds a spot names it. seeds: [(label, x, z)] name what is left over inside frame.
    Returns [(label, polygon)] in which neighbours have every corner in common."""
    out, taken = [], Polygon(); one = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 2e-5]
    for l, p in layers:
        p = set_precision(p, GRID); q = p.difference(taken, grid_size=GRID); taken = unary_union([taken, p], grid_size=GRID); out += [(l, r) for r in one(q)]
    for q in one(frame.difference(taken, grid_size=GRID)):
        out.append((next((s[0] for s in seeds if q.contains(Point(s[1], s[2]))), None), q))
    # a corner of one area on the side of another becomes a corner of both
    pts = [Point(c) for c in {(round(x, 3), round(z, 3)) for _, p in out for r in (p.exterior, *p.interiors) for x, z in r.coords}]; tree = STRtree(pts)
    def full(r):
        c = [(round(x, 3), round(z, 3)) for x, z in r.coords]; o = []
        for p, q in zip(c, c[1:]):
            if p == q: continue
            s = LineString([p, q]); on = sorted((s.project(pts[i]), pts[i].coords[0]) for i in tree.query(s.buffer(.002)) if s.distance(pts[i]) < .0015); o.append(p); o += [v for d, v in on if v not in (p, q) and .0005 < d < s.length - .0005]
        return o
    return [(l, Polygon(full(p.exterior), [full(r) for r in p.interiors])) for l, p in out]


def faces(areas, air, side):
    """air(label) -> [(y0, y1)]; side(label, neighbour, x, z) -> material, or None to leave the face out.
    Returns [material, x0, z0, x1, z1, y0, y1, u0] with the empty side on the left of 0 -> 1 when x runs right and z down, and u0 the run along the wall."""
    key = lambda p, q: tuple(sorted(((round(p[0], 3), round(p[1], 3)), (round(q[0], 3), round(q[1], 3))))); of = {}
    for i, (l, f) in enumerate(areas):
        for r in (f.exterior, *f.interiors):
            c = list(r.coords)
            for p, q in zip(c, c[1:]): of.setdefault(key(p, q), []).append(i)
    out = []; odd = [k for k, v in of.items() if len(v) > 2]
    for i, (l, f) in enumerate(areas):
        mine = air(l)
        if not mine: continue
        for r in (f.exterior, *f.interiors):
            c = list(r.coords); u = 0
            ccw = r.is_ccw if r is f.exterior else not r.is_ccw
            if not ccw: c = c[::-1]
            for p, q in zip(c, c[1:]):
                d = math.dist(p, q); v = of[key(p, q)]; n = [j for j in v if j != i and v.count(j) == 1]; other = areas[n[0]][0] if n else None
                for y0, y1 in minus(mine, air(other)):
                    m = side(l, other, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
                    if m: out.append([m, *(round(v, 3) for v in (*p, *q, y0, y1)), round(u, 2)])
                u += d
    return out, odd


def rings(f):
    return [[round(v, 3) for p in list(r.coords)[:-1] for v in p] for r in (f.exterior, *f.interiors)]
