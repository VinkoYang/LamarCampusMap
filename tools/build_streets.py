"""Build data/walk/streets.* : paving, kerbs, painted lines, parked cars. Also repaints ground.webp and surface.webp to match.

usage: python tools/build_streets.py OSM_RAW.json NAIP.tif [debug.png]     (run after build_walk.py)
       python tools/build_streets.py OSM_RAW.json NAIP.tif --paint         (only the painted lines and arrows; every other file and block stays)

Streets: OpenStreetMap centre lines, width from class and lanes. Parking lots: tools/lots.py, traced by eye on the
2024 aerial photo, only those the official parking map names. A car stands where the photo shows one, in about its
colour. Stall lines themselves are drawn, not measured.
"""
import json, sys, pathlib
import numpy as np, rasterio, shapely
from scipy import ndimage as ndi
from pyproj import Transformer
from rasterio import features
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import unary_union
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / 'data/walk'
import pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).parent)); from lots import LOTS, WAYS, DECKS, FIELD, deck_ring
LON0, LAT0, H, P = -94.0745, 30.0405, 1000, 4000
LOCAL = f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m'
ll = Transformer.from_crs('EPSG:4326', LOCAL, always_xy=True).transform
raw = json.load(open(sys.argv[1], encoding='utf-8'))['elements']
nodes = {e['id']: ll(e['lon'], e['lat']) for e in raw if e['type'] == 'node'}
T = from_origin(-H, H, .5, .5); area = box(-990, -990, 990, 990)
with rasterio.open(sys.argv[2]) as s:
    a = np.zeros((4, P, P), 'u1'); reproject(rasterio.band(s, [1, 2, 3, 4]), a, dst_transform=T, dst_crs=LOCAL, resampling=Resampling.cubic)
rgb = a[:3].astype('f4'); nir = a[3].astype('f4'); lum = rgb.mean(0); ndvi = (nir - rgb[0]) / (nir + rgb[0] + 1)
G = lambda m, q: ndi.gaussian_filter(m.astype('f4'), q)
ras = lambda g: features.rasterize([x for x in getattr(g, 'geoms', [g]) if not x.is_empty], (P, P), transform=T).astype(bool) if not g.is_empty else np.zeros((P, P), bool)
def polys(m, tol=.5, amin=20):
    return [q for q in (shape(s).simplify(tol).buffer(0) for s, v in features.shapes(m.astype('u1'), m, transform=T) if v) if q.area > amin]
world = json.load(open(OUT / 'world.json', encoding='utf-8'))
bld = unary_union([Polygon(np.array(b['ring']).reshape(-1, 2), [np.array(h).reshape(-1, 2) for h in b['holes']]).buffer(0) for b in world['buildings'] if not b.get('open')])

# ── street lines ──
WID = {'motorway': 11, 'motorway_link': 7, 'primary': 10, 'primary_link': 6.5, 'secondary': 9.5, 'secondary_link': 6, 'tertiary': 8.5, 'tertiary_link': 6, 'residential': 7, 'unclassified': 7, 'service': 5.5}
road, walk, cross, aisle, lots0, cls = [], [], [], [], [], []
TURN = {}                                                  # lane arrows as mapped: forward, backward, middle turning lane
for e in raw:
    t = e.get('tags', {}); hw = t.get('highway')
    if e['type'] != 'way': continue
    pts = [nodes[n] for n in e['nodes'] if n in nodes]
    if e.get('id') in WAYS: pts = WAYS[e['id']]
    if not pts: continue
    if t.get('amenity') == 'parking' and len(pts) > 3: lots0.append(Polygon(pts).buffer(0))
    if not hw or len(pts) < 2: continue
    L = LineString(pts)
    if not L.intersects(area): continue
    if hw in WID:
        if t.get('service') == 'parking_aisle': aisle.append(L)
        n = int(t['lanes']) if t.get('lanes', '').isdigit() else 0
        w = max(WID[hw], n * 3.5 + .8) if hw != 'service' else 5.5
        road.append((L, w, hw, n, t.get('oneway') == 'yes', t.get('bridge') == 'yes'))
        g = lambda k: [q for q in t[k].split('|')] if k in t else None
        TURN[L.wkb] = dict(f=g('turn:lanes') or g('turn:lanes:forward') or ([t['turn']] if 'turn' in t else None), b=g('turn:lanes:backward'), both='turn:lanes:both_ways' in t, nf=int(t['lanes:forward']) if t.get('lanes:forward', '').isdigit() else None)
    elif hw == 'steps' or (t.get('bridge') and hw == 'footway'): continue
    else:
        (cross if t.get('footway') == 'crossing' else walk).append(L)
for f in json.load(open(ROOT / 'data/paths.geojson', encoding='utf-8'))['features']:       # paths drawn in the 2D map's own editor
    g = f['geometry']
    for c in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []):
        if len(c) > 1: walk.append(LineString([ll(*p[:2]) for p in c]))
# On this campus roads and walks are equally pale in the photo, so place decides: service ways inside the Quad are cart paths.
CAMPUS = box(-480, -720, 330, 680); QUAD = Polygon([(-70, 300), (-20, 325), (10, 380), (60, 372), (135, 300), (130, 262), (20, 262), (-70, 268)]); pale = []
for k in list(road):
    if k[2] == 'service' and k[0].intersection(QUAD).length > .5 * k[0].length: pale.append(k); road.remove(k)
print('pale service ways', len(pale), 'of', sum(k[2] == 'service' for k in road) + len(pale)); walk += [k[0] for k in pale]
roads = unary_union([L.buffer(w / 2, cap_style=2, join_style=1) for L, w, hw, n, one, br in road if not (br and hw != 'service')] + [Point(p).buffer(w / 2) for L, w, hw, n, one, br in road if not (br and hw != 'service') for p in (L.coords[0], L.coords[-1])]).intersection(area)

# lines for the cars and the shuttle: class 0 service, 1 residential, 2 larger; one way; lanes; points in 0.1 m
drive = [[0 if hw == 'service' else 1 if hw in ('residential', 'unclassified') else 2, int(one), n, np.round(np.array(L.coords) * 10).astype(int).ravel().tolist()] for L, w, hw, n, one, br in road if L.within(area) and not any(L.equals(a) for a in aisle)]
# ── parking lots ──
green = G(ndvi, 1.4) > .085
sat = rgb.max(0) - rgb.min(0)
hard = ~green & ~ras(bld.buffer(1.0)); mroad = ras(roads)
painted = G(sat, 2) > 34                                 # tennis, track, turf
cand = ndi.binary_opening(hard & ~painted & ~ras(unary_union([L.buffer(1.2) for L in walk])), iterations=9)
cand = ndi.binary_closing(cand, iterations=5) & ~ras(bld.buffer(1.0))
major = unary_union([L.buffer(w / 2 + .5) for L, w, hw, *_ in road if hw != 'service'])
cand &= ~ras(major)
# the tank farm and plant yards beyond the railway, the rail yard and the school in the west are paved but are not campus parking
yards = unary_union([Polygon([(-75, 1000), (-60, 950), (220, 670), (400, 470), (580, 260), (800, 90), (890, 10), (1000, -20), (1000, 1000)]), box(-150, 690, 300, 1000), box(-1000, 100, -600, 520)])
cand &= ~ras(yards)

hp = np.abs(lum - ndi.median_filter(lum, 15)); hp[painted] = 0; carness = G(np.minimum(hp, 60), 1.0)
lots = [Polygon(l['ring']).buffer(0).difference(bld.buffer(.4)).buffer(0) for l in LOTS]; lots = [max(getattr(q, 'geoms', [q]), key=lambda g: g.area) for q in lots]
lotsU = unary_union(lots); print('lots', len(lots), 'ha', round(lotsU.area / 1e4, 1))

# ── rows and stalls ──
def sample(img, x, y): return ndi.map_coordinates(img, [(H - np.asarray(y)) * 2 - .5, (np.asarray(x) + H) * 2 - .5], order=1, mode='nearest')
stall, cars, ybar = [], [], []; W, D = 2.65, 5.2
def fitted(q):       # rows of a big lot from the photo: stalls nose to nose, then an aisle
    r = np.array(q.minimum_rotated_rectangle.exterior.coords); e = np.diff(r, axis=0); A0 = np.arctan2(e[0][1], e[0][0]); best = None
    x0, y0, x1, y1 = q.bounds; cx, cy = q.centroid.x, q.centroid.y; R = max(x1 - x0, y1 - y0) * .75
    for A in [A0 + d for d in np.radians(np.r_[np.arange(-8, 8.1, 1), np.arange(82, 98.1, 1)])]:
        u, v = np.array([np.cos(A), np.sin(A)]), np.array([-np.sin(A), np.cos(A)])
        s, t = np.meshgrid(np.arange(-R, R, .8), np.arange(-R, R, .5)); X = cx + s * u[0] + t * v[0]; Y = cy + s * u[1] + t * v[1]
        ins = shapely.contains_xy(q, X, Y); c = np.where(ins, sample(carness, X, Y), 0); n = ins.sum(1); pr = np.where(n > 6, c.sum(1) / np.maximum(n, 1), np.nan); ts = t[:, 0]
        for per in np.arange(16.5, 20.6, .4):
            for ph in np.arange(0, per, .5):
                d = np.abs((ts - ph + per / 2) % per - per / 2); st = d < 5.0; ok = ~np.isnan(pr)
                if (st & ok).sum() < 4 or (~st & ok).sum() < 2: continue
                w = np.where(ok, n, 0); sc = (pr[st & ok] * w[st & ok]).sum() / w[st & ok].sum() - (pr[~st & ok] * w[~st & ok]).sum() / w[~st & ok].sum()
                if best is None or sc > best[0]: best = (sc, A, per, ph)
    sc, A, per, ph = best; u, v = np.array([np.cos(A), np.sin(A)]), np.array([-np.sin(A), np.cos(A)]); print('fit', round(np.degrees(A)), round(per, 1), round(sc, 1))
    return [(*(np.array([cx, cy]) - u * R + v * (ph + k * per)), *(np.array([cx, cy]) + u * R + v * (ph + k * per)), 2, 0) for k in range(int(-R / per) - 2, int(R / per) + 3)]
for l, q in zip(LOTS, lots):
    inner = q.buffer(.9) if not l.get('fit') else q.buffer(-1.5); shapely.prepare(inner)
    for x0, y0, x1, y1, side, sl in (fitted(q) if l.get('fit') else l['rows']):
        A0, A1 = np.array([x0, y0]), np.array([x1, y1]); L = np.linalg.norm(A1 - A0); u = (A1 - A0) / L; nrm = np.array([-u[1], u[0]]); n = int(L / W); lo = (L - n * W) / 2; run = {}
        for sd in ((1, -1) if side == 2 else (side,)):
            z = nrm * sd; off = lo; g = np.linspace(-1.8, 1.8, 7); ax = (z * D + u * sl) / np.hypot(D, sl)
            mid = lambda i, o, k=.5: A0 + u * (o + (i + k) * W + sl / 2) + z * D / 2
            if not l.get('empty'):       # slide the stalls along the row until the cars in the photo stand in the middle of them
                def score(o): return sum(sample(carness, *(mid(i, o)[:, None] + ax[:, None] * g)).mean() - sample(carness, *(mid(i, o, 0)[:, None] + ax[:, None] * g)).mean() for i in range(n))
                off = max(np.arange(lo - W / 2, lo + W / 2, .2), key=score)
            for i in range(n):
                p0, p1 = A0 + u * (off + i * W), A0 + u * (off + (i + 1) * W); c = [p0, p1, p1 + z * D + u * sl, p0 + z * D + u * sl]
                if not inner.contains(Polygon(c)) or major.intersects(Point(mid(i, off))): continue
                stall.append((tuple(c[0]), tuple(c[3]))); stall.append((tuple(c[1]), tuple(c[2]))); run[i] = run.get(i, 0) + 1; m = mid(i, off); d = m[:, None] + ax[:, None] * g
                if not l.get('empty') and sample(carness, *d).mean() > 11.5: cars.append((*m, np.arctan2(ax[1], ax[0]) + (np.pi if (len(cars) * 7) % 3 == 0 else 0), *[np.median(sample(rgb[b_], *d)) for b_ in range(3)]))
        for i, k in run.items():
            if side == 2 and k == 2 and not sl: ybar.append((tuple(A0 + u * (lo + i * W)), tuple(A0 + u * (lo + (i + 1) * W))))
uniq = {}
for p, q in stall + ybar: uniq[tuple(np.round((*p, *q), 1))] = (p, q)
stall = list(uniq.values()); print('stall lines', len(stall), 'parked cars', len(cars))

# ── surfaces ──
asphalt = unary_union([roads, lotsU.buffer(.6)]).buffer(.8).buffer(-.8).difference(bld.buffer(.2)).simplify(.12)
wk = unary_union([L.buffer(1.35, cap_style=1) for L in walk] + [k[0].buffer(2.2) for k in pale])
rest = hard & ~painted & ~ras(asphalt.buffer(1.0)) & (sat < 40) & (G(lum, 1.2) > 118)          # tree shade is dark, not paved
rest = ndi.binary_opening(rest, iterations=2); plazas = unary_union([q.buffer(-1.7).buffer(3.2).buffer(-1.5) for q in polys(rest, .5, 90)]); plazas = unary_union([g for g in getattr(plazas, 'geoms', [plazas]) if g.area > 110]).difference(Polygon(FIELD).buffer(4))      # smooth, and no crumbs
plazas = plazas.intersection(box(-480, -720, 330, 680))          # campus only: yards outside stay as photographed
conc = unary_union([wk, plazas]).difference(asphalt).difference(bld).buffer(-.25).buffer(.25).simplify(.12)
conc = unary_union([g for g in getattr(conc, 'geoms', [conc]) if g.area > 6]).intersection(area); asphalt = asphalt.intersection(area)
print('asphalt ha', round(asphalt.area / 1e4, 1), 'concrete ha', round(conc.area / 1e4, 1))

# ── cut along the ground mesh triangles so paving lies exactly on it ──
S = 8
def drape(geom):
    V, I, seen = [], [], {}
    x = np.arange(-H, H, S); gx, gy = np.meshgrid(x, x); gx, gy = gx.ravel(), gy.ravel()
    a, b, c, d = (gx, gy + S), (gx, gy), (gx + S, gy), (gx + S, gy + S)      # a nw, b sw, c se, d ne: mesh diagonal b-d
    tri = np.concatenate([shapely.polygons(np.stack([np.stack(p, -1) for p in (a, b, d)], 1)), shapely.polygons(np.stack([np.stack(p, -1) for p in (b, c, d)], 1))])
    parts = [q for q in getattr(geom, 'geoms', [geom])]; cut = []
    for q in parts:
        X0, Y0, X1, Y1 = q.bounds
        for i in np.arange(np.floor(X0 / 80), np.ceil(X1 / 80)):
            for j in np.arange(np.floor(Y0 / 80), np.ceil(Y1 / 80)):
                g = q.intersection(box(i * 80, j * 80, i * 80 + 80, j * 80 + 80))
                cut += [h for h in getattr(g, 'geoms', [g]) if h.geom_type == 'Polygon' and h.area > .01]
    tree = shapely.STRtree(tri); qi, ti = tree.query(cut, predicate='intersects')
    pc = shapely.intersection(np.array(cut, object)[qi], tri[ti])
    for g in pc:
        for h in getattr(g, 'geoms', [g]):
            if h.geom_type != 'Polygon' or h.area < .02: continue
            for t in shapely.constrained_delaunay_triangles(h).geoms:
                k = []
                for p in t.exterior.coords[:3]:
                    q = (round(p[0] * 25), round(p[1] * 25))
                    if q not in seen: seen[q] = len(V); V.append(q)
                    k.append(seen[q])
                if len(set(k)) == 3:
                    (x0, y0), (x1, y1), (x2, y2) = (V[z] for z in k)
                    if (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) < 0: k.reverse()
                    I += k
    return np.array(V, '<i2'), np.array(I, '<u4')
A, C = drape(asphalt), drape(conc)
print('mesh', len(A[0]), len(A[1]) // 3, len(C[0]), len(C[1]) // 3)

# ── kerbs: edge of the asphalt, open where a walk crosses ──
gap = unary_union([L.buffer(1.9) for L in cross + walk]); K = []
edge = asphalt.simplify(.25).boundary.difference(gap).intersection(box(-985, -985, 985, 985)).difference(bld.buffer(1))
for L in getattr(edge, 'geoms', [edge]):
    if L.length < 2: continue
    c = np.array(shapely.segmentize(L, 6).coords); K.append(np.round(c * 25).astype(int).ravel().tolist())
# ── painted lines: x0,y0,x1,y1,width,colour(0 white 1 yellow) ──
M = [(*p, *q, .1, 0) for p, q in stall]
def dashes(L, on, off, w, c):
    s = 0
    while s < L.length:
        e = min(L.length, s + on); g = shapely.segmentize(LineString([L.interpolate(s), L.interpolate((s + e) / 2), L.interpolate(e)]), 5); k = list(g.coords)
        for p, q in zip(k, k[1:]): M.append((*p, *q, w, c))
        s = e + off
nodeuse = {}
for L, *_ in road:
    for p in L.coords: nodeuse[p] = nodeuse.get(p, 0) + 1
jn = unary_union([Point(p).buffer(8) for p, n in nodeuse.items() if n > 1 and sum(p == L.coords[0] or p == L.coords[-1] for L, *_ in road) < n + 1 and
                  sum(1 for L, w, hw, *_ in road if hw != 'service' and Point(p).distance(L) < .1) > 2])
cw = unary_union([L.buffer(3.4) for L in cross]) if cross else Polygon()
# where two streets cross: no lines and no arrows inside
def head(L):
    c = np.array(L.coords); d = c[-1] - c[0]; return d / max(np.linalg.norm(d), 1e-6)
big = [(L, w, head(L)) for L, w, hw, n, one, br in road if hw != 'service' and not br]; box_ = []
for i, (L, w, u) in enumerate(big):
    for K2, w2, u2 in big[i + 1:]:
        if L.distance(K2) > .1 or abs(u @ u2) > .82: continue
        for g in getattr(L.intersection(K2.buffer(.1)), 'geoms', [L.intersection(K2.buffer(.1))]):
            if g.is_empty: continue
            z = g.centroid.buffer(22); q = L.buffer(w / 2 + .5).intersection(z).intersection(K2.buffer(w2 / 2 + .5)); box_.append(q)
ramp = unary_union([Point(p).buffer(16.3) for L, w, hw, n, one, br in road if br for p in (L.coords[0], L.coords[-1])])      # js/walk/bridges.js paints its own approaches
box_ = unary_union(box_); keep = unary_union([box_, cw])
for L, w, hw, n, one, br in road:
    if hw in ('service', 'residential', 'unclassified') or br: continue
    base = L.difference(unary_union([jn, cw, box_, ramp])).intersection(area)
    if hw.startswith('motorway') and one:                  # edge lines: yellow on the left of the travel direction, white on the right
        rest = unary_union([K2.buffer(w2 / 2 - .4, cap_style=2) for K2, w2, h2, *_ in road if K2 is not L and h2 != 'service' and K2.distance(L) < 12])
        for side, col in (('left', 1), ('right', 0)):
            q = L.difference(ramp).intersection(area)
            for l in getattr(q, 'geoms', [q]):
                if l.length < 6: continue
                q2 = l.parallel_offset(w / 2 - (1.85 if hw == 'motorway' else .6), side).difference(rest)
                for z in getattr(q2, 'geoms', [q2]):
                    if z.length > 2: dashes(z, 5, 0, .14, col)
    for l in getattr(base, 'geoms', [base]):
        if l.length < 6: continue
        n2 = n or (2 if not one else 2)
        off = lambda d: l.parallel_offset(abs(d), 'left' if d > 0 else 'right')
        lw = (w - .8) / n2; tu = TURN.get(L.wkb, {}); mid = tu.get('both') and n2 % 2; nf = tu.get('nf') or (n2 - len(tu['b']) if tu.get('b') else len(tu['f']) if tu.get('f') and not one else n2 // 2)
        turn = lambda i, q: q and 0 <= i < len(q) and q[i] not in ('', 'none', 'through')
        for i in range(1, n2):
            o = off(-(w - .8) / 2 + i * lw) if abs(-(w - .8) / 2 + i * lw) > .05 else l
            for g in getattr(o, 'geoms', [o]):
                if g.length < 3: continue
                if mid and i in (n2 // 2, n2 // 2 + 1):
                    for d, a, o2 in ((.12, 3, 0), (-.12, 3, 6)):
                        h = g.parallel_offset(abs(d), 'left' if (d > 0) == (i > n2 // 2) else 'right')
                        for z in getattr(h, 'geoms', [h]): dashes(z, a, o2, .11, 1)
                elif not one and not mid and i == nf:
                    for d in (.12, -.12):
                        h = g.parallel_offset(abs(d), 'left' if d > 0 else 'right')
                        for z in getattr(h, 'geoms', [h]): dashes(z, 5, 0, .11, 1)
                else:      # solid beside a turning lane, dashed elsewhere
                    q = tu.get('f') or []; k = len(q) - 1; solid = (one or i < nf) and any(turn(k - j, q) != turn(k - j - 1, q) and j == i - 1 for j in range(k)); dashes(g, 3, 0 if solid else 9, .15 if solid else .12, 0)
for L in cross:
    Lx = L.intersection(roads)
    for g in getattr(Lx, 'geoms', [Lx]):
        if g.geom_type != 'LineString' or g.length < 3: continue
        g = g.simplify(.6)                                 # one crossing can go round a junction: each leg is painted by itself
        for p, q in zip(np.array(g.coords), np.array(g.coords)[1:]):
            if np.linalg.norm(q - p) < 3: continue
            d = (q - p) / np.linalg.norm(q - p); nrm = np.array([-d[1], d[0]])
            for s in np.arange(.5, np.linalg.norm(q - p) - .3, 1.1): c = p + d * s; M.append((*(c - nrm * 1.4), *(c + nrm * 1.4), .5, 0))
# arrows: way's last metres, one per lane as mapped; lanes left blank beside a turning lane get the arrow straight on
AR = []; BIT = {'left': 1, 'slight_left': 1, 'sharp_left': 1, 'through': 2, 'right': 4, 'slight_right': 4, 'sharp_right': 4, 'reverse': 8, 'merge_to_right': 16, 'merge_to_left': 32}
for L, w, hw, n, one, br in road:
    tu = TURN.get(L.wkb)
    if hw == 'service' or not tu: continue
    n2 = max(n, 1); lw = (w - .8) / n2 if n else w
    for q, back in ((tu['f'], 0), (tu['b'], 1)):
        if not q: continue
        l = LineString(L.coords[::-1]) if back else L
        def clear(s):                                      # the whole width of the approach, 2.5 m before and behind, is outside junction and crossing
            a, b = np.array(l.interpolate(max(0, s - 2.5)).coords[0]), np.array(l.interpolate(min(l.length, s + 2.5)).coords[0]); return not LineString([a, b]).buffer(w / 2 - .4, cap_style=2).intersects(keep)
        s0 = next((s for s in np.arange(l.length - 3, 2.4, -1) if clear(s)), None)
        if s0 is None: continue
        ends = [s0] + [s0 - k for k in (25, 50) if s0 - k > 10 and clear(s0 - k)]
        for s in ends:
            a, b = np.array(l.interpolate(max(0, s - 1)).coords[0]), np.array(l.interpolate(s + 1).coords[0]); u = (b - a) / max(np.linalg.norm(b - a), 1e-6); right = np.array([u[1], -u[0]])
            for j, k in enumerate(q):
                m = sum(BIT.get(z, 0) for z in k.split(';')) or 2
                if m == 2 and s != ends[0]: continue
                o = (w - .8) / 2 - (len(q) - j - .5) * lw if not (one and len(q) == n2) else -(w - .8) / 2 + (j + .5) * lw
                p = (a + b) / 2 + right * o
                if Point(p).within(area) and not br: AR.append((*(p * 25), np.arctan2(u[1], u[0]) * 1e4, m))
    if tu['both']:
        for s in np.arange(18, L.length - 12, 55):
            a, b = np.array(L.interpolate(s - 1).coords[0]), np.array(L.interpolate(s + 1).coords[0]); u = (b - a) / np.linalg.norm(b - a)
            for q, k in ((u, 1), (-u, 1)):
                p = (a + b) / 2 - q * 5
                if Point(p).within(area) and not Point(p).buffer(2.4).intersects(keep): AR.append((*(p * 25), np.arctan2(q[1], q[0]) * 1e4, k))
print('arrows', len(AR)); print('kerb lines', len(K), 'paint', len(M))

if '--paint' in sys.argv:
    J = json.load(open(OUT / 'streets.json', encoding='utf-8')); old = (OUT / 'streets.bin').read_bytes(); m = np.array(M)
    new = dict(mp=np.round(m[:, :4] * 25).astype('<i2'), mw=np.c_[np.round(m[:, 4] * 100), m[:, 5]].astype('u1'), ar=np.round(np.array(AR)).astype('<i2')); blob = b''
    for k, (at, n, dt) in J['head'].items():
        b = new[k].tobytes() if k in new else old[at:at + n * np.dtype(dt).itemsize]; blob += b'\0' * (-len(blob) % 4); J['head'][k] = [len(blob), len(b) // np.dtype(dt).itemsize, dt]; blob += b
    (OUT / 'streets.bin').write_bytes(blob); json.dump(J, open(OUT / 'streets.json', 'w'), separators=(',', ':')); print('paint only', len(old), '->', len(blob)); sys.exit()

# ── repaint photo and surface classes from the same shapes ──
ma, mc = ras(asphalt), ras(conc); g0 = np.asarray(Image.open(OUT / 'ground.webp').convert('RGB')).astype('f4').transpose(2, 0, 1)
clean = lambda m, q: np.stack([G(np.where(m, c, 0), q) for c in rgb]) / np.maximum(G(m, q), 1e-3)
fa = clean(ma & (carness < 9) & (ndvi < .06), 14); fa = .45 * fa + .55 * np.array([116, 114, 112])[:, None, None]
mlot = G(ras(lotsU), 1); w = G(ma, .7); g0 = g0 * (1 - w) + (fa * (.80 + .04 * mlot)) * w
w = G(mc, .7) * .75; g0 = g0 * (1 - w) + np.clip(clean(mc, 5), 150, 205) * w
lawn = np.median(rgb[:, (ndvi > .16) & (lum > 70) & (lum < 130)][:, ::97], axis=1)[:, None, None]; grain = G(np.random.default_rng(3).normal(size=ma.shape), 3) * 60
for q, c in [(Polygon(FIELD).buffer(3), lawn)] + [(Polygon(deck_ring(k, 2, 2)).difference(roads if k['under'] == 'grass' else Polygon()), lawn if k['under'] == 'grass' else np.array([116, 114, 112.])[:, None, None]) for k in DECKS]:      # what the photo shows there is not the ground
    w = G(ras(q), 2); g0 = g0 * (1 - w) + (c + grain) * w
Image.fromarray(np.clip(g0, 0, 255).astype('u1').transpose(1, 2, 0)).save(OUT / 'ground.webp', quality=76, method=5)
other = hard & ~ma & ~mc; oncampus = ras(CAMPUS); sf = np.stack([G(~(ma | mc | (other & (painted | ~oncampus))), .7), G(ma | (other & ~painted & ~oncampus), .7), G(mc | (other & painted), .7)])
Image.fromarray((sf * 255).clip(0, 255).astype('u1').transpose(1, 2, 0)).save(OUT / 'surface.webp', quality=74, method=5)

# ── write ──
blob, head = b'', {}
def put(k, a): 
    global blob
    blob += b'\0' * (-len(blob) % 4); head[k] = [len(blob), len(a.ravel()), a.dtype.str]; blob += a.tobytes()
put('av', A[0]); put('ai', A[1]); put('cv', C[0]); put('ci', C[1])
kf = np.concatenate([np.array(k, '<i2') for k in K]); put('kv', kf); put('kn', np.array([len(k) // 2 for k in K], '<u2'))
m = np.array(M); put('mp', np.round(m[:, :4] * 25).astype('<i2')); put('mw', np.c_[np.round(m[:, 4] * 100), m[:, 5]].astype('u1'))
c = np.array(cars); put('cp', np.c_[np.round(c[:, :2] * 25), np.round(np.angle(np.exp(1j * c[:, 2])) * 10000)].astype('<i2')); put('cc', np.clip(c[:, 3:], 0, 255).astype('u1'))
put('ar', np.round(np.array(AR)).astype('<i2'))
open(OUT / 'streets.bin', 'wb').write(blob)
json.dump(dict(head=head, unit=25, drive=drive, lots=[np.round(np.array(q.exterior.coords)).astype(int).ravel().tolist() for q in lots], names=[l['id'] for l in LOTS], gated=[int(l.get('gate', 0)) for l in LOTS]), open(OUT / 'streets.json', 'w'), separators=(',', ':'))
print('streets.bin', len(blob))
if len(sys.argv) > 3:
    im = Image.fromarray(np.moveaxis(a[:3], 0, 2).copy()); d = ImageDraw.Draw(im, 'RGBA'); X = lambda p: ((p[0] + H) * 2, (H - p[1]) * 2)
    for q in getattr(asphalt, 'geoms', [asphalt]): d.polygon([X(p) for p in q.exterior.coords], fill=(60, 60, 255, 50))
    for q in getattr(conc, 'geoms', [conc]): d.polygon([X(p) for p in q.exterior.coords], fill=(255, 140, 0, 90))
    for q in lots: d.line([X(p) for p in q.exterior.coords], fill=(0, 255, 255, 255), width=2)
    for x in M: d.line([X(x[:2]), X(x[2:4])], fill=(255, 255, 0, 255) if x[5] else (255, 255, 255, 255))
    for x in cars: p = X(x); d.ellipse((p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2), fill=(255, 0, 0, 255))
    im.save(sys.argv[3])

# ── lidar shapes that are really road bridges: they would stand across the street as solid blocks ──
wj = json.load(open(OUT / 'world.json', encoding='utf-8')); key = 'buildings' if 'buildings' in wj else 'b'; big = unary_union([L.buffer(4) for L, w, hw, *_ in road if hw not in ('service', 'residential', 'unclassified')])
span = [b for b in wj[key] if b.get('found') and (lambda p: p.intersection(big).area > .3 * p.area)(Polygon(np.array(b['ring']).reshape(-1, 2)).buffer(0))]
if span: wj[key] = [b for b in wj[key] if b not in span]; json.dump(wj, open(OUT / 'world.json', 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print('road bridges dropped from the buildings', len(span))
