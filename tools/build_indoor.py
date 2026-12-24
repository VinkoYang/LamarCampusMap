"""Floor plans and indoor walking network for one building, from a hand trace.

    python tools/build_indoor.py ../../04_data/indoor/cherry-engineering.trace.json

Reads the trace (see README, "室内导航"), the wall-sign photos it names and
data/buildings.geojson. Writes
    data/indoor/<building>.json          floors, network, rooms, doors
    data/indoor/<building>-<level>.webp  the plan of each floor, cut to the building
    ../../04_data/doors_<building>.geojson  the outside doors, for build_data.py
and, with --check DIR, an overlay image per floor for checking the trace by eye.
Needs numpy, scipy and Pillow.
"""
import argparse, json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageOps
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
OUT_SCALE = 0.5          # plan images are written at half the rectified size (about 8 cm per pixel)
MASK_BUFFER_M = 4.0      # keep this much of the plan outside the OSM outline (walls drawn outside it)
STAIR_M = 12             # walking-length equivalent of one flight of stairs
ELEV_M = 40              # ... and of an elevator ride (waiting included)


def homography(src, dst):
    """3x3 H with dst ~ H @ src, from four point pairs."""
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    h = np.linalg.solve(np.array(A, float), np.array(b, float))
    return np.append(h, 1).reshape(3, 3)


def rectify(photo, panel, size):
    im = ImageOps.exif_transpose(Image.open(photo)).convert('RGB')
    W, H = size
    # PIL wants the map from output pixels to input pixels
    H_out_in = homography([(0, 0), (W, 0), (W, H), (0, H)], panel)
    return im.transform((W, H), Image.Transform.PERSPECTIVE, tuple((H_out_in / H_out_in[2, 2]).flatten()[:8]), Image.Resampling.BICUBIC)


class Frame:
    """Rectified plan pixels <-> lng/lat (see 'method' in the trace)."""
    def __init__(self, reg, origin):
        self.u0, self.v0, self.s, self.th, self.asp = (reg[k] for k in ('u0', 'v0', 's', 'th', 'asp'))
        self.cx, self.cy = origin
        self.kx = 111320 * math.cos(math.radians(self.cy)); self.ky = 110540
        self.c, self.sn = math.cos(self.th), math.sin(self.th)

    def to_ll(self, u, v):
        a, b = (u - self.u0) / self.s, (v - self.v0) / (self.s * self.asp)
        x, y = self.c * a + self.sn * b, self.sn * a - self.c * b      # the matrix is its own inverse
        return [round(self.cx + x / self.kx, 7), round(self.cy + y / self.ky, 7)]

    def to_px(self, lng, lat):
        x, y = (lng - self.cx) * self.kx, (lat - self.cy) * self.ky
        return (self.u0 + self.s * (self.c * x + self.sn * y), self.v0 + self.s * self.asp * (self.sn * x - self.c * y))


def hav(a, b):
    R = 6371008.8
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dp, dl = p2 - p1, math.radians(b[0] - a[0])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def bearing(a, b):
    y = math.sin(math.radians(b[0] - a[0])) * math.cos(math.radians(b[1]))
    x = math.cos(math.radians(a[1])) * math.sin(math.radians(b[1])) - math.sin(math.radians(a[1])) * math.cos(math.radians(b[1])) * math.cos(math.radians(b[0] - a[0]))
    return (math.degrees(math.atan2(y, x)) + 360) % 360


COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']


def project(p, a, b):
    """closest point to p on segment ab, in a local metric frame -> (t, distance m)"""
    k = 111320 * math.cos(math.radians(p[1]))
    ax, ay = (a[0] - p[0]) * k, (a[1] - p[1]) * 110540
    bx, by = (b[0] - p[0]) * k, (b[1] - p[1]) * 110540
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, -(ax * dx + ay * dy) / L))
    return t, math.hypot(ax + t * dx, ay + t * dy)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('trace')
    ap.add_argument('--check', help='folder for overlay images')
    a = ap.parse_args()
    tr = json.load(open(a.trace, encoding='utf8'))
    data04 = os.path.dirname(os.path.dirname(os.path.abspath(a.trace)))
    bid = tr['building']
    bf = json.load(open(os.path.join(APP, 'data', 'buildings.geojson'), encoding='utf8'))
    feat = next(f for f in bf['features'] if f['properties']['id'] == bid)
    ring = feat['geometry']['coordinates'][0] if feat['geometry']['type'] == 'Polygon' else feat['geometry']['coordinates'][0][0]
    origin = tr['origin']
    center = [feat['properties']['cx'], feat['properties']['cy']]
    out_dir = os.path.join(APP, 'data', 'indoor'); os.makedirs(out_dir, exist_ok=True)

    nodes, ids, kinds, edges, names = [], [], [], [], []
    idx = {}
    floors_out, doors_out, rooms_out = [], [], {}

    def name_id(n):
        if n is None: return -1
        if n not in names: names.append(n)
        return names.index(n)

    for fl in tr['floors']:
        L = fl['level']
        fr = Frame(fl['reg'], origin)
        rect = rectify(os.path.join(data04, fl['photo']), fl['panel'], fl['rect'])
        W, H = rect.size
        # keep the plan inside the building outline (plus a margin): drops the legend and the sign's background
        poly = [fr.to_px(*p) for p in ring]
        m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
        inside = np.asarray(m) > 0
        keep = ndi.distance_transform_edt(~inside) <= MASK_BUFFER_M * fr.s
        ys, xs = np.nonzero(keep)
        x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(W, xs.max() + 3), min(H, ys.max() + 3)
        alpha = Image.fromarray((keep * 255).astype('uint8')).crop((x0, y0, x1, y1))
        img = rect.crop((x0, y0, x1, y1)).convert('RGBA'); img.putalpha(alpha)
        img = img.resize((round(img.width * OUT_SCALE), round(img.height * OUT_SCALE)), Image.Resampling.LANCZOS)
        fname = f'{bid}-{L}.webp'
        img.save(os.path.join(out_dir, fname), quality=82, method=6)
        corners = [fr.to_ll(x0, y0), fr.to_ll(x1, y0), fr.to_ll(x1, y1), fr.to_ll(x0, y1)]
        floors_out.append(dict(level=L, name=fl['name'], image=f'data/indoor/{fname}', corners=corners))

        for nid, (u, v) in fl['nodes'].items():
            key = f'{L}:{nid}'
            idx[key] = len(nodes)
            nodes.append(fr.to_ll(u, v) + [L]); ids.append(key)
            kinds.append(1 if nid in fl.get('doors', {}) else 2 if nid in fl.get('stairs', []) else 3 if nid in fl.get('elevators', []) else 0)
        first_edge = len(edges)
        for p in fl['paths']:
            for u, v in zip(p['nodes'], p['nodes'][1:]):
                A, B = idx[f'{L}:{u}'], idx[f'{L}:{v}']
                edges.append([A, B, round(hav(nodes[A], nodes[B]), 1), name_id(p.get('name')), 0])
        for nid, nm in fl.get('doors', {}).items():
            doors_out.append(dict(n=idx[f'{L}:{nid}'], name=nm))

        # rooms: hang each label on the nearest corridor (not on stubs to doors, stairs, lifts)
        cand = [e for e in range(first_edge, len(edges)) if kinds[edges[e][0]] == 0 and kinds[edges[e][1]] == 0]
        for room, pts in fl['rooms'].items():
            want = fl.get('attach', {}).get(room)
            for (u, v) in pts:
                c = fr.to_ll(u, v)
                best = None
                for e in cand:
                    if want and (edges[e][3] < 0 or names[edges[e][3]] != want): continue
                    t, d = project(c, nodes[edges[e][0]], nodes[edges[e][1]])
                    if best is None or d < best[0]: best = (d, e, t)
                rooms_out.setdefault(room, []).append(c + [L, best[1], round(best[2], 3)])
        if a.check:
            os.makedirs(a.check, exist_ok=True)
            ck = rect.convert('RGB'); d = ImageDraw.Draw(ck)
            d.line(poly, fill=(0, 120, 255), width=4)
            for e in range(first_edge, len(edges)):
                pa, pb = fr.to_px(*nodes[edges[e][0]][:2]), fr.to_px(*nodes[edges[e][1]][:2])
                d.line([pa, pb], fill=(230, 0, 160) if edges[e][3] >= 0 else (0, 170, 90), width=7)
            for k, (nid, uv) in enumerate(fl['nodes'].items()):
                kd = kinds[idx[f'{L}:{nid}']]
                col = [(40, 40, 40), (0, 160, 0), (150, 60, 0), (0, 90, 220)][kd]
                d.ellipse([uv[0] - 11, uv[1] - 11, uv[0] + 11, uv[1] + 11], fill=col)
                d.text((uv[0] + 12, uv[1] - 22), nid, fill=(0, 0, 0))
            for room, lst in rooms_out.items():
                for c in lst:
                    if c[2] != L: continue
                    e, t = c[3], c[4]
                    A, B = nodes[edges[e][0]], nodes[edges[e][1]]
                    q = fr.to_px(A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]))
                    d.line([fr.to_px(c[0], c[1]), q], fill=(255, 140, 0), width=3)
            ck.resize((W // 2, H // 2)).save(os.path.join(a.check, f'{bid}-{L}-check.jpg'), quality=85)

    # stairs and elevators between floors
    for ka, kb, kind in tr['links']:
        A, B = idx[ka], idx[kb]
        gap = hav(nodes[A], nodes[B])
        if gap > 8: print(f'  warning: {ka} and {kb} are {gap:.1f} m apart in plan; check the trace', file=sys.stderr)
        edges.append([A, B, STAIR_M if kind == 'stairs' else ELEV_M, -1, 1 if kind == 'stairs' else 2])

    # name the outside doors by their side of the building (unless the trace names them)
    for d in doors_out:
        if not d['name']:
            d['name'] = f'{COMPASS[round(bearing(center, nodes[d["n"]][:2]) / 45) % 8]} entrance'
    seen = {}
    for d in doors_out: seen.setdefault(d['name'], []).append(d)
    for nm, ds in seen.items():
        if len(ds) > 1: print(f'  note: {len(ds)} doors share the name "{nm}"; name them in the trace', file=sys.stderr)

    # connectivity check
    adj = {i: [] for i in range(len(nodes))}
    for e in edges: adj[e[0]].append(e[1]); adj[e[1]].append(e[0])
    seen_n, stack = {0}, [0]
    while stack:
        for j in adj[stack.pop()]:
            if j not in seen_n: seen_n.add(j); stack.append(j)
    if len(seen_n) != len(nodes):
        print('  warning: not connected: ' + ', '.join(ids[i] for i in range(len(nodes)) if i not in seen_n), file=sys.stderr)

    out = dict(building=bid, source=tr['source'], checked=tr.get('checked', ''), floors=floors_out,
               nodes=nodes, ids=ids, kinds=kinds, edges=edges, names=names, doors=doors_out,
               rooms=dict(sorted(rooms_out.items(), key=lambda kv: kv[0])))
    path = os.path.join(out_dir, f'{bid}.json')
    json.dump(out, open(path, 'w', encoding='utf8'), separators=(',', ':'))
    print(f'  wrote {os.path.relpath(path, APP)}  {os.path.getsize(path) // 1024} KB; '
          f'{len(nodes)} nodes, {len(edges)} edges, {len(rooms_out)} rooms, {len(doors_out)} outside doors')
    for f in floors_out:
        print(f'  wrote {f["image"]}  {os.path.getsize(os.path.join(APP, f["image"])) // 1024} KB')

    # the outside doors as entrance points for build_data.py
    dg = dict(type='FeatureCollection', features=[dict(type='Feature', geometry=dict(type='Point', coordinates=nodes[d['n']][:2]),
              properties=dict(entrance='yes', method='floor plan', name=d['name'], building=bid)) for d in doors_out])
    dpath = os.path.join(data04, f'doors_{bid}.geojson')
    json.dump(dg, open(dpath, 'w', encoding='utf8'), indent=1)
    print(f'  wrote {dpath}  ({len(doors_out)} doors; add it to the build_data.py command)')

    # index of buildings with indoor data
    ipath = os.path.join(out_dir, 'index.json')
    index = json.load(open(ipath, encoding='utf8')) if os.path.exists(ipath) else {'buildings': {}}
    index['buildings'][bid] = dict(file=f'data/indoor/{bid}.json', floors=[f['level'] for f in floors_out])
    json.dump(index, open(ipath, 'w', encoding='utf8'), indent=1)


if __name__ == '__main__':
    main()
