"""Build data/walk/ (the 3D campus) from USGS lidar, NAIP aerial photo and OpenStreetMap.

usage: python tools/build_walk.py OSM_RAW.json NAIP.tif LIDAR.npz [LIDAR.npz ...]

LIDAR.npz come from tools/clip_lidar.py; earlier files win where tiles overlap.
Local frame: metres, x = true east, y = true north, origin 30.0405 N 94.0745 W, height = NAVD88 metres.
Outputs: world.json, terrain.bin (int16 cm), trees.bin (uint16), ground.webp (colour), surface.webp (R grass, G asphalt, B concrete)
"""
import json, sys, pathlib
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import griddata
from scipy.spatial import cKDTree, Delaunay
from pyproj import Transformer
from shapely.geometry import Point, Polygon, LineString, shape
from shapely import affinity
from shapely.ops import unary_union
import rasterio
from rasterio import features
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from PIL import Image

# buildings on the 2026-27 campus map that OpenStreetMap lacks: id -> (name, x, y, number) in local metres
EXTRA = {'science-technology-building': ('Science & Technology Building', 4, -192, '20')}
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'walk'
OUT.mkdir(exist_ok=True)
LON0, LAT0, H = -94.0745, 30.0405, 1000          # box is 2H x 2H metres
E0, N0 = 395250, 3322450                         # offset used by clip_lidar.py
LOCAL = f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m'
ll = Transformer.from_crs('EPSG:4326', LOCAL, always_xy=True).transform
utm = Transformer.from_crs('EPSG:26915', LOCAL, always_xy=True).transform
osm_file, naip_file, *lidar_files = sys.argv[1:]

# ── lidar ──────────────────────────────────────────────────────────────
N = 2 * H                                        # 1 m cells, row 0 = north
T1 = from_origin(-H, H, 1, 1)
def cells(x, y): return np.floor(H - y).astype(int), np.floor(x + H).astype(int)
def grid(r, c, z, mode):
    g = np.full(N * N, -1e9 if mode == 'max' else 1e9)
    (np.maximum if mode == 'max' else np.minimum).at(g, r * N + c, z)
    g[np.abs(g) > 1e8] = np.nan
    return g.reshape(N, N)

ground = np.full((N, N), np.nan); top = ground.copy(); roof = ground.copy(); veg = ground.copy()
src = np.zeros((N, N), 'u1')
import os
CACHE = os.environ.get('WALK_CACHE')            # optional: keep the gridded lidar between runs
if CACHE and os.path.exists(CACHE):
    q = np.load(CACHE); ground, top, roof, veg, src = (q[k] for k in ('ground', 'top', 'roof', 'veg', 'src')); lidar_files = []
for k, f in enumerate(lidar_files, 1):
    d = np.load(f); p = d['xyz'].astype('f8'); cls = d['c']
    x, y = utm(p[:, 0] + E0, p[:, 1] + N0); z = p[:, 2]
    m = (np.abs(x) < H) & (np.abs(y) < H)
    x, y, z, cls, rn, nr = x[m], y[m], z[m], cls[m], d['rn'][m], d['nr'][m]
    if not len(x): continue
    r, c = cells(x, y)
    gnd = cls == 2
    gg = grid(r[gnd], c[gnd], z[gnd], 'min')
    dens = np.bincount(r * N + c, minlength=N * N).reshape(N, N)
    cover = ndi.uniform_filter((dens > 0).astype('f4'), 9) > .5
    use = cover & (src == 0)
    has6, hasveg = (cls == 6).any(), np.isin(cls, [3, 4, 5]).any()
    print(pathlib.Path(f).name, 'points', len(x), 'class 6:', has6, 'vegetation:', hasveg, 'new cells', int(use.sum()))
    first = rn == 1
    tt = grid(r[first], c[first], z[first], 'max')
    single = first & (nr == 1) & ~gnd
    rr = grid(r[single], c[single], z[single], 'max')
    vm = np.isin(cls, [3, 4, 5]) if hasveg else (nr > 1) & ~gnd
    vv = grid(r[vm], c[vm], z[vm], 'max') if vm.any() else np.full((N, N), np.nan)
    for dst, s in ((ground, gg), (top, tt), (roof, rr), (veg, vv)): dst[use] = s[use]
    src[use] = k

if CACHE and lidar_files: np.savez(CACHE, ground=ground, top=top, roof=roof, veg=veg, src=src)

# bare ground, filled below buildings
known = ~np.isnan(ground)
idx = ndi.distance_transform_edt(~known, return_distances=False, return_indices=True)
near = ground[tuple(idx)]
w = known.astype('f4')
sm = ndi.gaussian_filter(np.where(known, ground, 0), 6) / np.maximum(ndi.gaussian_filter(w, 6), 1e-3)
dem = np.where(known, ground, np.where(ndi.gaussian_filter(w, 6) > .02, sm, near))
dem = ndi.gaussian_filter(ndi.median_filter(dem, 3), 1.0)
print('ground elevation', np.nanpercentile(dem, [0, 5, 50, 95, 100]).round(2))

# ── footprints ─────────────────────────────────────────────────────────
raw = json.load(open(osm_file, encoding='utf-8'))['elements']
nodes = {e['id']: ll(e['lon'], e['lat']) for e in raw if e['type'] == 'node'}
campus = json.load(open(ROOT / 'data/buildings.geojson', encoding='utf-8'))['features']
content = json.load(open(ROOT / 'data/content.json', encoding='utf-8'))['buildings']
foot, seen = [], set()
def local(ring): return [ll(*q[:2]) for q in ring]
for f in campus:
    g, p = f['geometry'], f['properties']; seen.add(p['osm'])
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    c = content.get(p['id'], {})
    for q in polys:
        foot.append(dict(id=p['id'], name=c.get('display_name') or p['name'] or '', short=p['name'] or '', cat=c.get('cat') or p['cat'],
                         poly=Polygon(local(q[0]), [local(h) for h in q[1:]]).buffer(0), tag=''))
for e in raw:
    t = e.get('tags', {})
    if e['type'] == 'way' and 'building' in t and f"way/{e['id']}" not in seen and len(e['nodes']) > 3:
        foot.append(dict(id='', name='', short='', cat='', tag=t['building'], poly=Polygon([nodes[n] for n in e['nodes'] if n in nodes]).buffer(0)))
foot = [b for b in foot if b['poly'].geom_type == 'Polygon' and b['poly'].area > 12
        and max(map(abs, b['poly'].bounds)) < H - 5]

# ── aerial photo in the local frame, 0.5 m ─────────────────────────────
P = 4000
Tp = from_origin(-H, H, .5, .5)
with rasterio.open(naip_file) as s:
    rgbn = np.zeros((4, P, P), 'u1')
    reproject(rasterio.band(s, [1, 2, 3, 4]), rgbn, dst_transform=Tp, dst_crs=LOCAL, resampling=Resampling.cubic)
rgb = rgbn[:3].astype('f4'); nir = rgbn[3].astype('f4')
ndvi = (nir - rgb[0]) / (nir + rgb[0] + 1)
half = lambda a: a.reshape(N, 2, N, 2).mean((1, 3))
ndvi1 = half(ndvi)

# ── buildings that stand in the lidar but not in OpenStreetMap ─────────
have = features.rasterize([b['poly'].buffer(4) for b in foot], (N, N), transform=T1).astype(bool)
hr = np.where(np.isnan(roof), 0, roof - dem)
rough = ndi.generic_gradient_magnitude(ndi.median_filter(hr, 3), ndi.sobel) / 8
solid = (hr > 2.6) & (rough < .45) & (ndi.uniform_filter(ndvi1, 5) < .06) & ~have & (ndi.uniform_filter((~np.isnan(veg) & (veg - dem > 2.5)).astype('f4'), 5) < .45)
solid = ndi.binary_opening(ndi.binary_closing(solid, iterations=2), iterations=3)
lab, nl = ndi.label(solid); new = []
for i, sl in enumerate(ndi.find_objects(lab), 1):
    m = lab[sl] == i
    if m.sum() < 150: continue
    tr = from_origin(sl[1].start - H, H - sl[0].start, 1, 1)
    q = max((shape(s) for s, v in features.shapes(m.astype('u1'), m, transform=tr) if v), key=lambda a: a.area)
    q = Polygon(q.exterior).buffer(.5, join_style=2)
    # square up along the main wall direction
    box = q.minimum_rotated_rectangle; c = list(box.exterior.coords); a = np.degrees(np.arctan2(c[1][1] - c[0][1], c[1][0] - c[0][0]))
    q = affinity.rotate(affinity.rotate(q, -a, origin=(0, 0)).simplify(2.2), a, origin=(0, 0)).buffer(0)
    if q.geom_type != 'Polygon' or q.area < 150 or q.area / q.minimum_rotated_rectangle.area < .45: continue
    if max(map(abs, q.bounds)) > H - 5: continue
    name, bid = '', ''
    for k, (nm, x, y, _) in EXTRA.items():
        if q.buffer(6).contains(Point(x, y)): bid, name = k, nm
    foot.append(dict(id=bid, name=name, short=name, cat='academic' if bid else '', poly=q, tag='', found=1)); new.append((round(q.centroid.x), round(q.centroid.y), round(q.area), name))
print('added from lidar', len(new), sorted(new, key=lambda t: -t[2])[:30])

# ── buildings: levels and roofs from lidar ─────────────────────────────
rnd = lambda ring: [round(float(v), 1) for q in list(ring)[:-1] for v in q]
def polys_of(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
def hip(poly, eave, k, hi, inner, tr):
    """Roof surface: height = eave + slope x distance to the wall, capped at the measured ridge."""
    a = min(2.5, max(1.2, poly.area ** .5 / 9)); B = poly.boundary; pts = []
    for ln in getattr(B, 'geoms', [B]):
        cs = list(ln.coords)
        for p, q in zip(cs, cs[1:]):
            m = max(1, int(np.hypot(q[0] - p[0], q[1] - p[1]) / (a * 1.5)))
            pts += [(p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m) for i in range(m)]
    nb = len(pts); x0, y0, x1, y1 = poly.bounds
    ridge = (inner == ndi.maximum_filter(inner, 3)) & (inner > 1.5)      # sample ridges directly, so they stay sharp
    rr, rc = np.nonzero(ridge); cand = [(tr.c + c + .5, tr.f - r - .5) for r, c in zip(rr, rc)]
    cand += [(x, y) for x in np.arange(x0 + a / 2, x1, a) for y in np.arange(y0 + a / 2, y1, a)]
    prep = poly.buffer(-.5)
    pts += [p for p in cand if prep.contains(Point(p))]
    P = np.unique(np.round(np.array(pts), 1), axis=0)
    D = np.array([B.distance(Point(p)) for p in P]); z = np.minimum(eave + k * np.where(D < .25, 0, D), hi)
    T = [t for t in Delaunay(P).simplices if poly.buffer(.06).contains(Point(P[t].mean(0)))]
    return [[round(float(v), 2) for p, q in zip(P, z) for v in (*p, q)], [int(i) for t in T for i in t]]
out, nolidar = [], 0
for b in foot:
    poly = b['poly']; x0, y0, x1, y1 = poly.bounds
    r0, r1, c0, c1 = int(H - y1) - 1, int(H - y0) + 2, int(x0 + H) - 1, int(x1 + H) + 2
    r0, c0 = max(r0, 0), max(c0, 0); win = np.s_[r0:r1, c0:c1]
    tr = from_origin(c0 - H, H - r0, 1, 1)
    shp = dem[win].shape
    inside = features.rasterize([poly], shp, transform=tr).astype(bool)
    # courtyards OSM drew as solid: the laser reached the ground there
    openg = ndi.binary_opening(inside & (ndi.uniform_filter(known[win].astype('f4'), 5) > .4), iterations=3)
    if poly.area > 600 and .05 < openg.sum() / max(inside.sum(), 1) < .8:
        hole = [shape(q) for q, v in features.shapes(openg.astype('u1'), openg, transform=tr) if v]
        cut = poly.difference(unary_union([q.buffer(1).simplify(2) for q in hole if q.area > 80])).buffer(-1).buffer(1)
        parts = [q for q in polys_of(cut) if q.area > 80]
        if parts:
            poly = max(parts, key=lambda q: q.area); print('   courtyard cut:', b['short'] or 'unnamed', round(b['poly'].area), '->', round(poly.area))
            inside = features.rasterize([poly], shp, transform=tr).astype(bool)
    core = features.rasterize([poly.buffer(-1.2)], shp, transform=tr).astype(bool) if poly.area > 60 else inside
    base = float(np.percentile(dem[win][inside], 20)) if inside.any() else float(np.median(dem))
    z = np.where(core, roof[win], np.nan); hh = z - base
    hh[hh < 2.0] = np.nan
    ok = ~np.isnan(hh)
    o = dict(id=b['id'], name=b['name'], short=b['short'], cat=b['cat'], g=round(base, 2),
             c=[round(poly.representative_point().x, 1), round(poly.representative_point().y, 1)],
             ring=rnd(poly.simplify(.15).exterior.coords), holes=[rnd(h.coords) for h in poly.simplify(.15).interiors])
    frac = ok.sum() / max(core.sum(), 1)
    if ok.sum() < 8 or frac < .25:
        nolidar += 1
        o.update(h=4.0 if not b['id'] else 5.0, src='guess')
    else:
        v = hh[ok]; o['src'] = 'lidar'
        # pitched roof? height grows with the distance from the wall
        inner = ndi.distance_transform_edt(np.pad(inside, 1))[1:-1, 1:-1]
        di = inner[ok]
        lo, hi = np.percentile(v, [8, 97])
        half_w = np.percentile(di, 98)
        half_w = min(half_w, 14); near_edge = v[di < half_w * .35]; mid = v[di > half_w * .75]
        cor = np.corrcoef(di, v)[0, 1] if v.std() > .3 and di.std() > .3 else 0
        if 'Cardinal' in b['short']: print('   pitch?', b['short'][-22:], round(cor, 2), round(half_w, 1), 'edge', np.median(near_edge).round(1), 'mid', np.median(mid).round(1), 'lo/hi', lo.round(1), hi.round(1))
        if cor > .4 and len(mid) > 3 and len(near_edge) > 3 and np.median(mid) - np.median(near_edge) > .7 and half_w < 16 and (hi - lo) / half_w < 1.3:
            k, eave = np.polyfit(di, v, 1); k = min(max(k, .12), 1.1)
            eave = max(eave, 2.3); hi = max(hi, eave + .5)
            o.update(h=round(float(eave), 2), roof=[round(float(k), 3), round(float(hi), 2)], rm=hip(poly.simplify(.15), eave, k, hi, inner, tr))
        else:
            # flat levels: 1-D clustering of roof heights with gaps
            e = np.arange(2, max(v.max() + 1, 4), .5); cnt = np.histogram(v, e)[0].astype(float)
            cnt = ndi.gaussian_filter1d(cnt, 1.0); need = max(25, .06 * ok.sum())
            pk = [i for i in range(len(cnt)) if cnt[i] == cnt[max(0, i - 3):i + 4].max() and cnt[max(0, i - 2):i + 3].sum() >= need]
            lv = [np.median(v[np.abs(v - (e[i] + .25)) < 1.2]) for i in pk] or [np.median(v)]
            L = [lv[0]]
            for q in lv[1:]:
                if q - L[-1] > 1.6: L.append(q)
            fill = np.where(ok, hh, np.nan)
            nn = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True)
            fill = ndi.median_filter(fill[tuple(nn)], 5)
            lab = np.argmin(np.abs(fill[..., None] - np.array(L)), -1)
            o['h'] = round(float(L[0]), 2); ups = []
            for i in range(1, len(L)):
                m = ndi.binary_opening((lab >= i) & inside, iterations=2)
                if not m.any(): continue
                g = unary_union([shape(s) for s, val in features.shapes(m.astype('u1'), m, transform=tr) if val]).buffer(.6).simplify(1.3)
                g = g.intersection(poly)
                for q in polys_of(g):
                    if q.area > 20: ups.append([round(float(L[i]), 2), round(float(L[i - 1]) - .3, 2), rnd(q.exterior.coords)] + [rnd(h.coords) for h in q.interiors if Polygon(h).area > 12])
            if ups: o['up'] = ups
    ip = features.rasterize([poly.buffer(-2) if poly.area > 80 else poly], (r1 * 2 - r0 * 2, c1 * 2 - c0 * 2), transform=from_origin(c0 - H, H - r0, .5, .5)).astype(bool)
    px = rgb[:, r0 * 2:r1 * 2, c0 * 2:c1 * 2]; ip = ip[:px.shape[1], :px.shape[2]]
    o['rc'] = [int(v) for v in np.median(px[:, ip], 1)] if ip.any() else [170, 165, 160]
    if b['tag'] == 'roof': o['open'] = 1
    if b.get('found'): o['found'] = 1
    if b['id'] in EXTRA: o['ref'] = EXTRA[b['id']][3]
    out.append(o)
print('buildings', len(out), 'without lidar height', nolidar, 'pitched', sum('roof' in o for o in out), 'multi-level', sum('up' in o for o in out))
for o in out:
    if o['short'] and (o['h'] > 9 or 'up' in o): print('  ', o['short'][:40], o['h'], [u[0] for u in o.get('up', [])][:6], o.get('roof'))

# ── trees ──────────────────────────────────────────────────────────────
bmask = features.rasterize([b['poly'].buffer(1.5) for b in foot], (N, N), transform=T1).astype(bool)
chm = np.where(np.isnan(veg), 0, veg - dem); chm[(chm < 2.5) | (chm > 38) | bmask] = 0
chm[ndi.uniform_filter(ndvi1, 3) < .02] = 0
chm = np.where(ndi.uniform_filter((chm > 0).astype('f4'), 3) > .45, chm, 0)
s = ndi.gaussian_filter(ndi.grey_closing(chm, 3), 1.1)
pk = np.zeros_like(s, bool)
for lo, hi, rad in ((2.5, 8, 2), (8, 15, 3), (15, 40, 4)):
    yy, xx = np.ogrid[-rad:rad + 1, -rad:rad + 1]
    pk |= (s == ndi.maximum_filter(s, footprint=xx * xx + yy * yy <= rad * rad)) & (s >= lo * .8) & (s < hi)
pr, pc = np.nonzero(pk & (s > 2.2))
kt = cKDTree(np.c_[pr, pc]); cr, cc = np.nonzero(s > 1.8)
dd, own = kt.query(np.c_[cr, cc], distance_upper_bound=9)
area = np.bincount(own[own < len(pr)], minlength=len(pr))
ht = ndi.maximum_filter(chm, 3)[pr, pc]; rad = np.sqrt(area / np.pi)
keep = (area >= 5) & (ht > 2.8)
pr, pc, ht, rad = pr[keep], pc[keep], ht[keep], np.clip(rad[keep] * 1.12, 1.1, 9)
col = np.stack([half(c)[pr, pc] for c in rgb], 1)
tr = np.zeros((len(pr), 4), '<u2')
tr[:, 0] = (pc + .5) * 20; tr[:, 1] = (pr + .5) * 20; tr[:, 2] = ht * 100; tr[:, 3] = rad * 100
tr.tofile(OUT / 'trees.bin')
print('trees', len(tr), 'height', np.percentile(ht, [5, 50, 95]).round(1), 'crown r', np.percentile(rad, [5, 50, 95]).round(1))

# ── ground colour and surface classes ──────────────────────────────────
W = {'motorway': 11, 'motorway_link': 7, 'primary': 10, 'primary_link': 7, 'secondary': 9, 'secondary_link': 7, 'tertiary': 8.5, 'tertiary_link': 7,
     'residential': 6.5, 'unclassified': 6.5, 'service': 5}
roads, walks, lines = [], [], []
for e in raw:
    hw = e.get('tags', {}).get('highway')
    if e['type'] != 'way' or not hw: continue
    pts = [nodes[n] for n in e['nodes'] if n in nodes]
    if len(pts) < 2: continue
    if hw in W: roads.append(LineString(pts).buffer(W[hw] / 2))
    else: walks.append(LineString(pts).buffer(1.3))
R = features.rasterize(roads, (P, P), transform=Tp).astype(bool)
K = features.rasterize(walks, (P, P), transform=Tp).astype(bool) if walks else np.zeros((P, P), bool)
lum = rgb.mean(0); blur = lambda a, q: ndi.gaussian_filter(a.astype('f4'), q)
up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)
canopy = blur(up(s > 1.8), 1) > .3
shade = up(blur(s > 1.8, 4) > .12) & (lum < 95)
green = (blur(ndvi, 1.2) > .10)
grass = (green | canopy) & ~R & ~K
hard = ~grass
conc = hard & (blur(lum, 1.5) > 172) & ~R | K
asph = hard & ~conc
surf = np.stack([blur(grass, .8), blur(asph, .8), blur(conc, .8)])
# crowns and their shadows are 3D objects here: paint them out of the photo
sat = grass & ~canopy & ~shade & (lum > 70)
fillc = np.stack([blur(np.where(sat, c, 0), 12) / np.maximum(blur(sat, 12), 1e-3) for c in rgb])
have = blur(sat, 12) > .02
fillc = np.where(have, fillc, np.array([118, 122, 84])[:, None, None])
mg = blur((canopy | shade) & grass, 1.5)
g2 = rgb * (1 - mg) + fillc * mg
hs = hard & (shade | canopy)
okh = hard & ~shade & ~canopy
fh = np.stack([blur(np.where(okh, c, 0), 8) / np.maximum(blur(okh, 8), 1e-3) for c in rgb])
mh = blur(hs, 1) * (blur(okh, 8) > .02)
g2 = g2 * (1 - mh) + fh * mh
img = lambda a: Image.fromarray(np.moveaxis(np.clip(a, 0, 255).astype('u1'), 0, 2))
img(g2).save(OUT / 'ground.webp', quality=74, method=5)
img(surf * 255).save(OUT / 'surface.webp', quality=70, method=5)

# ── terrain, 8 m ───────────────────────────────────────────────────────
S = 8; n = N // S + 1
ax = np.minimum(np.arange(n) * S, N - 1)
t = ndi.gaussian_filter(dem, 1.2)[np.ix_(ax, ax)]
np.round(t * 100).astype('<i2').tofile(OUT / 'terrain.bin')
json.dump(dict(origin=[LON0, LAT0], half=H, terrain=dict(n=n, step=S), trees=len(tr), buildings=out,
               sources=['USGS 3DEP lidar: TX Statewide D24 (published 2026); TX Neches B1 2016 for the north end',
                        'USDA NAIP aerial photo, 17 Oct 2024', '© OpenStreetMap contributors (ODbL)']),
          open(OUT / 'world.json', 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
for f in OUT.iterdir(): print(f.name, round(f.stat().st_size / 1e6, 2), 'MB')
