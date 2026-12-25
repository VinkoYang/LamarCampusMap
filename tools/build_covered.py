"""Covered walks -> data/walk/covered.json, measured from the lidar.

    python tools/build_covered.py core.npy

core.npy: lidar points of the campus core, columns x east, y north, z, class, survey (0 = 2024, 1 = 2016), in world metres.
The rough lines below were read off a map of low flat roofs (2.1-6 m above ground). This script moves each line onto
the middle of the roof and reads its width and height. Lines without enough points are reported and left out.
"""
import json, pathlib, sys
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
LINES = {                                              # name: polyline, x east / y north
    'Cherry west, Maes, Geology': [[(-38, 151.5), (-54.5, 151.5), (-54.5, 83), (-38, 55), (-35, 53.5), (20.5, 53.5)], [(20.5, 50), (36, 66)], [(24.5, 51), (24.5, 4)], [(24.5, 4), (-10, 4)], [(-51, 115), (-40, 115)], [(10, -8), (10, -18)]],
    'Library to Wimberly': [[(-13.5, 260), (-13.5, 191)], [(-18, 204), (-32, 204)], [(-11, 237), (-7, 237)]],
    'Lucas to Plummer and Communication': [[(128, 257), (157, 257.5), (165, 264), (163, 274), (147.5, 292)], [(166, 263), (177, 256)]],
    'Lucas wings': [[(43.4, 264), (43.4, 208)], [(72.8, 246), (72.8, 208)], [(101.9, 246), (101.9, 219)]],
    'East of Setzer': [[(-60, 481), (-75, 468.5), (-51, 437.5), (-34, 416)], [(-27, 409), (-5, 382.5)], [(-51, 437.5), (-55, 434)], [(10, 372), (52, 405.5), (90, 358)], [(85, 364), (95, 371.5)], [(-46.5, 344.5), (-35, 338.5)]],
    'Arts': [[(-237, 503), (-152, 504), (-146, 499), (-104, 481.5), (-78, 466)], [(-104, 481.5), (-104, 490), (-93, 492), (-87.5, 501), (-88, 509)], [(-88, 471), (-88.5, 462)], [(-84, 517), (-71, 501), (-61, 509)], [(-220, 503), (-220.5, 496)], [(-131, 551.5), (-118, 553), (-114, 558)], [(-108, 540), (-96, 526)]],
}
SHELTERS = [('rect', 103, -42.5, 117.5, -31.5), ('rect', -358, 207.5, -345, 220), ('round', .8, 30, 4), ('rect', -90, 508, -79, 519)]


def main(core):
    P = np.load(core)
    a = P[:, 4] == 0                                   # use the 2016 survey only where 2024 has nothing
    has = set(map(tuple, np.unique((P[a, :2] // 3).astype(int), axis=0)))
    keep = a.copy(); b = np.where(~a)[0]; keep[b] = [tuple(q) not in has for q in (P[b, :2] // 3).astype(int)]
    P = P[keep]; G = P[P[:, 3] == 2]; T = P[P[:, 3] != 2]
    def base(x, y, r=5):
        m = (np.abs(G[:, 0] - x) < r) & (np.abs(G[:, 1] - y) < r)
        return float(np.median(G[m, 2])) if m.any() else np.nan
    out = []
    for name, L in LINES.items():
        for line in L:
            seg = []
            for A, B in zip(line, line[1:]):
                A, B = np.array(A, float), np.array(B, float); l = np.hypot(*(B - A)); u = (B - A) / l; n = np.array([u[1], -u[0]])
                box = (T[:, 0] > min(A[0], B[0]) - 4) & (T[:, 0] < max(A[0], B[0]) + 4) & (T[:, 1] > min(A[1], B[1]) - 4) & (T[:, 1] < max(A[1], B[1]) + 4); Q = T[box]
                s, o = (Q[:, :2] - A) @ u, (Q[:, :2] - A) @ n; g = base(*((A + B) / 2), 5 + l / 4); h = Q[:, 2] - g
                m = (s > 0) & (s < l) & (np.abs(o) < 3) & (h > 2.2) & (h < 5.4)
                if m.sum() < 8: seg.append(None); continue
                H = np.median(h[m]); m &= np.abs(h - H) < .5; lo, hi = np.percentile(o[m], [6, 94]); seg.append([A + n * (lo + hi) / 2, u, float(hi - lo) + .3, g + float(np.median(h[m])), int(m.sum())])
            pts = []
            for i, q in enumerate(line):               # meet neighbouring middle lines at the corners
                s0, s1 = seg[i - 1] if i else None, seg[i] if i < len(seg) else None
                if s0 and s1:
                    c = s0[1][0] * s1[1][1] - s0[1][1] * s1[1][0]; d = s1[0] - s0[0]
                    p = s0[0] + s0[1] * (d[0] * s1[1][1] - d[1] * s1[1][0]) / c if abs(c) > .2 else s1[0]
                    if np.hypot(*(p - q)) > 4: p = np.array(q, float)
                elif s1 or s0: s = s1 or s0; p = s[0] + s[1] * ((np.array(q) - s[0]) @ s[1])
                else: p = np.array(q, float)
                pts.append([round(float(v), 2) for v in p])
            for i, s in enumerate(seg):
                if not s: print('no roof found', name, line[i], line[i + 1]); continue
                out.append({'n': name, 'a': pts[i], 'b': pts[i + 1], 'w': round(min(5.5, max(1.8, s[2])), 2), 'z': round(s[3], 2)})
                print(f"{name[:26]:26s} {pts[i]} {pts[i + 1]} w {s[2]:.1f} top {s[3] - base(*((np.array(line[i]) + line[i + 1]) / 2)):.2f} m, {s[4]} points")
    sh = []
    for k, *v in SHELTERS:
        c = (v[0], v[1]) if k == 'round' else ((v[0] + v[2]) / 2, (v[1] + v[3]) / 2); m = (np.hypot(T[:, 0] - c[0], T[:, 1] - c[1]) < (v[2] if k == 'round' else 5)); g = base(*c, 9); h = T[m, 2] - g; h = h[(h > 2.2) & (h < 5.4)]
        if len(h) < 8: print('no shelter', v); continue
        sh.append({'k': k, 'v': v, 'z': round(g + float(np.median(h)), 2)}); print('shelter', v, round(float(np.median(h)), 2))
    out = today(out)
    (ROOT / 'data/walk/covered.json').write_text(json.dumps({'walks': out, 'shelters': sh}, separators=(',', ':')), encoding='utf-8')


def today(walks):
    """What the photos of December 2026 show and the older survey does not."""
    out = [w for w in walks if w['a'] != [-18.0, 203.91]                       # the round Mary Gray Plaza is open to the sky
           and w['n'] != 'Library to Wimberly'                                 # taken down with the renovation (photos 051, 052)
           and w['a'] != [-46.29, 344.9]                                       # the shelter south of Setzer's front doors (photo 022)
           and w['a'] != [-38.0, 150.23]]                                      # so is the short arm south of the library (photo 049)
    J = [6.5, 368.7]                                                           # photo 020 stands where the two walks meet, under one roof
    for w in out:
        if w['a'] == [-27.01, 408.99]: w['b'] = J
        if w['a'] == [10.25, 371.69]: w['a'] = J
    if not any(w['b'] == [-27.01, 408.99] for w in out):
        i = next(i for i, w in enumerate(out) if w['b'] == [-33.99, 416.01])
        out.insert(i + 1, {'n': 'East of Setzer', 'a': [-33.99, 416.01], 'b': [-27.01, 408.99], 'w': 3.07, 'z': 10.14})
    return out


main(sys.argv[1])
