"""Paint walks and lawns that the 360 photographs of 2026-12-24 show and the ground pictures do not.

The aerial photo (October 2024) hides ground under crowns and still shows the Quad under construction; the mapped walks east of the
statue are older than the wide walk that is there now. Edges were read from each photograph turned into a view from above (lens
1.2 m up, level ground): good to about half a metre near the camera and to a few metres at 15 m. The long stretches between two
photographs are straight lines between them. Run once, after build_streets.py and mend_walks.py:
    python tools/photo_walks.py [--show picture.png]       (writes data/walk/surface.webp, ground.webp and the paving mesh in streets.json / streets.bin)
"""
import json, sys
from pathlib import Path
import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
from PIL import Image, ImageDraw
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
W = Path(__file__).resolve().parents[1] / 'data/walk'
A = np.asarray(Image.open(W / 'surface.webp').convert('RGB')).astype('f4'); G = np.asarray(Image.open(W / 'ground.webp').convert('RGB')).astype('f4')
N = len(A); H = 1000; K = N / (2 * H); UP = 4
at = lambda p, L: [(p[0] + x, p[1] + y) for x, y in L]
P16, P17, P27, P37, P39 = (111.5, 287.4), (80.6, 302.8), (-134.2, 514.9), (-169.9, 104.0), (-86.2, 61.4)
# lawn: ('line', points, width) or ('area', points)
LAWN = [('line', [(136, 276), (92, 291), (76, 311)], 4.6), ('line', [(92, 291), (36.5, 271)], 4.6), ('line', [(92, 295.1), (41, 295.1)], 5),
        ('area', [(-169.6, 84), (-169.6, 121), (-160, 121), (-160, 84)]),
        ('area', [(-105, 65.3), (-105, 63.2), (-60, 63.2), (-60, 71.6), (-78.9, 71.6), (-78.9, 65.3)]), ('area', [(-103, 60.1), (-60, 60.1), (-60, 58), (-103, 58)]),
        ('area', [(-97.2, 70), (-105, 70), (-105, 80), (-97.2, 80)]), ('area', [(-92.6, 70.3), (-78, 70.3), (-78, 80), (-92.6, 80)])]
# concrete, painted over the lawn
WALK = [('line', [(137, 275.2), at(P16, [(0, -.3)])[0], P17, (33, 324.5)], 4.8), ('area', at(P16, [(-6.5, 14), (-1.5, 12.2), (.3, 13), (1, 18), (-1, 21), (-7.5, 20)])),
        ('area', at(P16, [(-20, -4.2), (-15, -3.8), (-9.5, -5), (-6.6, -7), (-7, -8), (-14, -7.5)])),
        ('line', at(P17, [(-1, 4), (0, 7), (-4.6, 12.4), (-8.6, 17.5)]), 2), ('line', [*at(P17, [(-3, -3.4), (-10, -4.8), (-18, -5.4)]), (40, 293.6), (26, 291.8)], 2),
        ('line', at(P17, [(7.5, -1), (15, 5.5), (24, 13)]), 1.5), ('line', at(P17, [(8, -4), (7.4, -8), (4.8, -12), (4, -17), (5, -30)]), 1.5),
        ('area', at(P27, [(-2.8, 4), (0, 5.4), (2.2, 4), (1.7, -1), (1.4, -2.6), (0, -2.4), (-2, -1.4), (-3, -.8), (-2.6, 1)])), ('line', at(P27, [(-1.4, 3), (-2.9, 13), (-4.4, 22)]), 2.3),
        ('line', at(P27, [(1, 3), (6.6, 16), (10.5, 25)]), 2.2), ('line', at(P27, [(-1.5, -.8), (-13.4, -6.8), (-20, -10)]), 2.3), ('line', at(P27, [(.8, -2), (6.6, -17), (8, -20)]), 2.6),
        ('area', at(P37, [(-3.2, -20), (0, -20), (0, 25), (-3.2, 25)])), ('area', at(P37, [(0, -8.3), (1.7, -8.3), (1.7, -2.6), (0, -2.6)])),
        ('area', at(P37, [(-3, -1), (-3, 10.5), (-12, 7), (-12, 3)])), ('line', [(-171, 85.5), (-150, 101.5)], 2.4),
        ('line', at(P39, [(-19, .2), (0, .2), (28, .45)]), 2.6), ('area', at(P39, [(-2.3, 0), (2.3, 0), (2.3, -6), (-2.3, -6)])), ('line', at(P39, [(-7.2, 0), (-9.4, -6)]), 1.5),
        ('area', at(P39, [(-20, 4.1), (7.3, 4.1), (7.3, 8.5), (-6.4, 8.5), (-6.4, 19), (-11, 19), (-11, 8.5), (-20, 8.5)]))]


def paint(shapes, soft=.6):
    """share of every pixel that the shapes cover, 0 to 1"""
    im = np.zeros((N, N), 'f4')
    for kind, L, *w in shapes:
        q = [((x + H) * K, (H - y) * K) for x, y in L]; pad = 8 + (w[0] * K if w else 0)
        x0, y0 = int(min(p[0] for p in q) - pad), int(min(p[1] for p in q) - pad); x1, y1 = int(max(p[0] for p in q) + pad), int(max(p[1] for p in q) + pad)
        t = Image.new('L', ((x1 - x0) * UP, (y1 - y0) * UP)); d = ImageDraw.Draw(t); r = [((a - x0) * UP, (b - y0) * UP) for a, b in q]
        if kind == 'area': d.polygon(r, fill=255)
        else:
            u = w[0] * K * UP / 2; d.line(r, fill=255, width=round(2 * u))
            for a, b in r: d.ellipse([a - u, b - u, a + u, b + u], fill=255)
        m = np.asarray(t.resize((x1 - x0, y1 - y0), Image.BOX)).astype('f4') / 255; im[y0:y1, x0:x1] = np.maximum(im[y0:y1, x0:x1], m)
    return nd.gaussian_filter(im, soft)[..., None]


def remesh():
    """the same change in the concrete of streets.bin: triangles cut along the 8 m ground mesh, as in build_streets.py"""
    J = json.load(open(W / 'streets.json', encoding='utf-8')); raw = (W / 'streets.bin').read_bytes(); U = J['unit']; arr = lambda k: np.frombuffer(raw, J['head'][k][2], J['head'][k][1], J['head'][k][0])
    solid = lambda L: unary_union([Polygon(a[1]) if a[0] == 'area' else LineString(a[1]).buffer(a[2] / 2) for a in L])
    lawn, walk = solid(LAWN), solid(WALK); area = unary_union([lawn, walk]); V = arr('cv').reshape(-1, 2) / U; I = arr('ci').reshape(-1, 3); T = shapely.polygons(V[I]); hit = shapely.intersects(T, area)
    AV = arr('av').reshape(-1, 2) / U; AT = shapely.polygons(AV[arr('ai').reshape(-1, 3)]); asphalt = unary_union(AT[shapely.intersects(AT, area)]); bld = unary_union([Polygon(np.reshape(b['ring'], (-1, 2))).buffer(0) for b in d['buildings']])
    old = unary_union(shapely.buffer(T[hit], .02)); new = unary_union([old.difference(lawn), walk.difference(asphalt).difference(bld)]).buffer(-.1).buffer(.1).simplify(.05)
    cells = shapely.box(*np.array([(x, y, x + 8, y + 8) for x in range(-H, H, 8) for y in range(-H, H, 8)]).T); cells = cells[shapely.intersects(cells, new)]; out = [tuple(v) for v in arr('cv').reshape(-1, 2)[I[~hit]].reshape(-1, 2).tolist()]
    for c in cells:
        x, y, X, Y = c.bounds
        for t in (Polygon([(x, Y), (x, y), (X, Y)]), Polygon([(x, y), (X, y), (X, Y)])):
            g = new.intersection(t)
            for h in getattr(g, 'geoms', [g]):
                if h.geom_type != 'Polygon' or h.area < .02: continue
                for q in shapely.constrained_delaunay_triangles(h).geoms:
                    k = [(round(a * U), round(b * U)) for a, b in q.exterior.coords[:3]]; z = (k[1][0] - k[0][0]) * (k[2][1] - k[0][1]) - (k[2][0] - k[0][0]) * (k[1][1] - k[0][1])
                    if z: out += k if z > 0 else k[::-1]
    P, ix = np.unique(np.array(out), axis=0, return_inverse=True); new_arr = dict(cv=P.astype('<i2').ravel(), ci=ix.ravel().astype('<u4')); blob = b''; head = {}
    for k in J['head']:
        a = new_arr.get(k, arr(k)); blob += b'\0' * (-len(blob) % 4); head[k] = [len(blob), len(a), J['head'][k][2]]; blob += a.tobytes()
    J['head'] = head; (W / 'streets.bin').write_bytes(blob); json.dump(J, open(W / 'streets.json', 'w', encoding='utf-8', newline='\n'), separators=(',', ':'), ensure_ascii=False); print('paving triangles', len(I), '->', len(ix) // 3)


d = json.load(open(W / 'world.json', encoding='utf-8')); roof = Image.new('1', (N, N)); q = ImageDraw.Draw(roof)
for b in d['buildings']: q.polygon([((b['ring'][i] + H) * K, (H - b['ring'][i + 1]) * K) for i in range(0, len(b['ring']), 2)], fill=1)
E = paint(LAWN); M = paint(WALK); lawn = (A[..., 0] > 200) & ~np.asarray(roof); w = nd.gaussian_filter(lawn.astype('f4'), 10)
fill = np.stack([nd.gaussian_filter(np.where(lawn, G[..., i], 0), 10) / np.maximum(w, 1e-3) for i in range(3)], -1)
S = A * (1 - E) + np.array([255., 0, 0]) * E; S = S * (1 - M) + np.array([0, 0, 255.]) * M
G2 = G * (1 - E) + fill * E; G2 = G2 * (1 - M) + np.array([194, 190, 182.]) * M
u8 = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('u1'))
if '--show' in sys.argv: u8(np.hstack([S, G2])).save(sys.argv[-1])
else:
    remesh(); u8(S).save(W / 'surface.webp', quality=78, method=5); u8(G2).save(W / 'ground.webp', quality=82, method=5)
print('lawn m2', round(float(E.sum()) / K ** 2), 'walk m2', round(float(M.sum()) / K ** 2))
