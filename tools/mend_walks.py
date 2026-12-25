"""Join up the walks on the surface map.

The map comes from an aerial photo: a walk breaks off where a crown or its shadow covers it, and single patches are left lying in
the grass. This links loose stretches and dead ends to the nearest paving, and turns small stray patches into lawn.
The links are drawn by eye rules, not surveyed. Run once after build_walk.py:
    python tools/mend_walks.py [--show picture.png]        (writes data/walk/surface.webp and ground.webp; needs numpy, pillow, scipy)
"""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1]; W = ROOT / 'data/walk'
d = json.load(open(W / 'world.json', encoding='utf-8')); g = json.load(open(ROOT / 'data/graph.json', encoding='utf-8'))
lon0, lat0 = d['origin']; H = d['half']; s = math.sqrt(1 - .00669438 * math.sin(math.radians(lat0)) ** 2); R = math.radians(1) * 6378137
mx = R * math.cos(math.radians(lat0)) / s; my = R * (1 - .00669438) / s ** 3; xy = lambda lng, lat: ((lng - lon0) * mx, (lat - lat0) * my)
A = np.asarray(Image.open(W / 'surface.webp').convert('RGB')).astype('f4'); G = np.asarray(Image.open(W / 'ground.webp').convert('RGB')).astype('f4'); N = len(A); K = N / (2 * H)
P = lambda x, y: (int((x + H) * K), int((H - y) * K))            # metres to column, row
# the campus only, without sports grounds, the pond and the plant
X0, Y1 = P(-600, 700); X1, Y0 = P(560, -640); box = (slice(X0 * 0 + Y1, Y0), slice(X0, X1))
off = Image.new('1', (N, N)); q = ImageDraw.Draw(off)
for x0, y0, x1, y1 in [(-437, 160, -266, 400), (-220, -515, -122, -392), (-4, -412, 112, -345), (430, 380, 1000, 1000)]: q.rectangle([*P(x0, y1), *P(x1, y0)], fill=1)
q.polygon([P(*p) for p in [(345, 320), (430, 395), (535, 275), (450, 205)]], fill=1); off = np.asarray(off)
roof = Image.new('1', (N, N)); q = ImageDraw.Draw(roof)
for b in d['buildings']: q.polygon([P(b['ring'][i], b['ring'][i + 1]) for i in range(0, len(b['ring']), 2)], fill=1)
roof = np.asarray(roof); near_roof = nd.binary_dilation(roof, iterations=3)
hard = (A[..., 0] < 128) & ~roof; new = np.zeros((N, N), 'u1'); count = dict(ends=0, pieces=0, lawn=0)

def link(a, b):
    """paint a 2 m walk between two (column, row) points unless a building is in the way"""
    n = max(2, int(math.dist(a, b) * 2)); t = np.linspace(0, 1, n); c = (a[0] + (b[0] - a[0]) * t).astype(int); r = (a[1] + (b[1] - a[1]) * t).astype(int)
    if (roof[r, c].sum() > 3 * K * 2) or off[r, c].any(): return False
    im = Image.fromarray(new); q = ImageDraw.Draw(im); w = 1.05 * K; q.line([a, b], fill=1, width=round(2 * w)); [q.ellipse([p[0] - w, p[1] - w, p[0] + w, p[1] + w], fill=1) for p in (a, b)]; new[:] = np.asarray(im); return True

# the network of paving everything should hang on: the largest connected piece
lab, n = nd.label(hard, np.ones((3, 3))); size = np.bincount(lab.ravel()); size[0] = 0; main = lab == size.argmax()
big = np.isin(lab, np.flatnonzero(size * .25 > 400)); D, (IR, IC) = nd.distance_transform_edt(~big, return_indices=True)
# 1 loose pieces of walk; small ones with nothing near become lawn
lab, n = nd.label((hard | new > 0), np.ones((3, 3))); size = np.bincount(lab.ravel()) * .25; erase = np.zeros((N, N), bool); sl = nd.find_objects(lab)
for i in range(1, n + 1):
    a, b = sl[i - 1]
    if a.start < Y1 or a.stop > Y0 or b.start < X0 or b.stop > X1 or size[i] > 400: continue
    m = lab[a, b] == i; full = (a, b)
    if off[a, b][m].any() or new[a, b][m].any(): continue
    k = np.where(m, D[a, b], 1e9); r, c = np.unravel_index(k.argmin(), k.shape); gap = k[r, c] / K; r += a.start; c += b.start; long = max(m.shape) / K
    if gap <= 1: continue
    if size[i] >= 14 and long > 6 and gap < 13 and link((int(c), int(r)), (int(IC[r, c]), int(IR[r, c]))): count['pieces'] += 1
    elif size[i] < 60 and not near_roof[a, b][m].any(): erase[a, b] |= m; count['lawn'] += 1
# 2 mapped footways that stop short: carry on the same way to paving or a wall
c, f = g['nodes'], g['edges']; pt = [xy(c[i], c[i + 1]) for i in range(0, len(c), 2)]; nb = {}
for i in range(0, len(f), 5):
    if f[i + 3] in (0, 1, 3): nb.setdefault(f[i], []).append(f[i + 1]); nb.setdefault(f[i + 1], []).append(f[i])
allhard = hard | (new > 0)
for v, L in nb.items():
    if len(L) != 1: continue
    (x, y), (px, py) = pt[v], pt[L[0]]; l = math.hypot(x - px, y - py) or 1; ux, uy = (x - px) / l, (y - py) / l; c0, r0 = P(x, y)
    if not (X0 < c0 < X1 and Y1 < r0 < Y0) or off[r0, c0] or roof[r0, c0]: continue
    for k in range(4, 26):
        c1, r1 = P(x + ux * k / 2, y + uy * k / 2)
        if allhard[r1, c1] or roof[r1, c1]:
            if k > 4 and link((c0, r0), (c1, r1)): count['ends'] += 1
            break

# the grass inside Ty Terrell Track: worn patches the aerial photo reads as paving
a, b = P(-392, 349), P(-362, 270); erase[a[1]:b[1], a[0]:b[0]] = True
M = nd.gaussian_filter(np.where(roof | (A[..., 1] > 140), 0, new).astype('f4'), .7)[..., None]; E = nd.gaussian_filter(nd.binary_dilation(erase, iterations=2).astype('f4'), .8)[..., None] * (1 - M)
lawn = (A[..., 0] > 200) & ~roof; w = nd.gaussian_filter(lawn.astype('f4'), 10); fill = np.stack([nd.gaussian_filter(np.where(lawn, G[..., i], 0), 10) / np.maximum(w, 1e-3) for i in range(3)], -1)
S = A * (1 - M - E) + np.array([0, 0, 255.]) * M + np.array([255., 0, 0]) * E; G2 = G * (1 - M - E) + np.array([194, 190, 182.]) * M + fill * E
u8 = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('u1'))
if '--show' in sys.argv:
    v = G2.copy(); v[M[..., 0] > .5] = [255, 0, 0]; v[E[..., 0] > .5] = [0, 90, 255]; u8(v[box]).save(sys.argv[-1])
else: u8(S).save(W / 'surface.webp', quality=74, method=5); u8(G2).save(W / 'ground.webp', quality=78, method=5)
print(count)
