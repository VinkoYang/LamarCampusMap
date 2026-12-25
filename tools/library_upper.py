"""Levels 2 to 7 of the Mary and John Gray Library, read from pages 235 to 240 of the same drawings as tools/build_library.py.

Here the drawing is read by itself: walls are the black areas; a pane in a wall is a thin black strip; a door leaf is a narrow white strip with
an arc from its tip to the jamb; the words inside a room say what it is; book stacks are white boxes of a few sizes. Loose furniture is listed by hand.
"""
import math, os, pickle, tempfile
import build_library as B

X0, Y0, X1, Y1, K = B.X0, B.Y0, B.X1, B.Y1, B.K
SHIFT = {2: (1.1, 5.3), 3: (6.2, 8.0), 4: (-.1, 7.0), 5: (23.2, 6.2), 6: (3.9, 7.1), 7: (6.2, 4.5)}      # against level 1, from the elevators, the stairs and the core
SHELF = {(7.5, 5.5), (5, 8), (2.5, 8), (7.5, 2.5), (6.5, 9), (8, 3.5), (6, 8), (6, 9), (6.5, 8)}
OPENROOM = ('STUDY', 'CONSULTATION', 'TUTORING', 'CONF.', 'MEETING', 'MULTIPURPOSE', 'SEMINAR', 'MEDITATION', 'READING', 'GROUP')
OFFICE = ('OFFICE', 'ADVISOR', 'DIRECTOR', 'STAFF', 'DESIGNERS', 'MANAGER', 'RESEARCH', 'RECEPTION', 'COORDINATOR', 'GROWTH', 'WORKSTATION', 'ADV.', 'DIRECTOR,', 'STUDENT')
DARK = ('MECHANICAL', 'IDF', 'RR', 'ELECTRICAL', 'CUSTODIAN', 'STORAGE', 'BREAK', 'STAIR', 'LACTATION', 'WORKROOM', 'MICROFORM', 'ART', 'DIGITIZATION', 'EQUIPMENT')


def drawings(pdf, page):
    import fitz
    keep = os.path.join(tempfile.gettempdir(), f'lamar_library_v{page}.pkl')
    if os.path.exists(keep): return pickle.load(open(keep, 'rb'))
    p = fitz.open(pdf)[page - 1]; white, black, arcs = [], [], []
    for q in p.get_drawings():
        r = q['rect']
        if r.x1 < X0 or r.x0 > X1 or r.y1 < Y0 or r.y0 > Y1: continue
        f = q.get('fill'); b = (r.x0, r.y0, r.x1, r.y1); one = len(q['items']) == 1 and q['items'][0][0] == 're'
        if q['type'] == 'f' and f and min(f) > .99: white.append((b, one, len(q['items'])))
        elif q['type'] == 'f' and f and max(f) < .05 and one: black.append(b)
        elif q['type'] == 's' and round(q.get('width') or 0, 2) in (.07, .1):
            for i in q['items']:
                if i[0] == 'l': arcs.append((i[1].x, i[1].y, i[2].x, i[2].y))
    w = [(t[0], t[1], t[2], t[3], t[4]) for t in p.get_text('words')]
    pickle.dump((white, black, arcs, w), open(keep, 'wb')); return white, black, arcs, w


def level(pdf, lv, show=None):
    import numpy as np, cv2
    page = lv + 233; xs, ys, ink, p = B.read(pdf, page); white, black, arcs, words = drawings(pdf, page); sx, sy = SHIFT[lv]; c_ = lambda r: (r[0] + sx, r[1] + sy, r[2] + sx, r[3] + sy)
    # ── doors: leaf, arc, gap ──
    ends = {}
    for a in arcs:
        for x, y in (a[:2], a[2:]): ends.setdefault((int(x), int(y)), []).append((x, y))
    near = lambda x, y, t: any(abs(q[0] - x) < t and abs(q[1] - y) < t for i in (-1, 0, 1) for j in (-1, 0, 1) for q in ends.get((int(x) + i, int(y) + j), ()))
    dark = lambda x0, y0, x1, y1: float(ink[max(0, int((y0 - Y0) * K)):int((y1 - Y0) * K) + 1, max(0, int((x0 - X0) * K)):int((x1 - X0) * K) + 1].mean())
    doors = []
    for (x0, y0, x1, y1), one, n in white:
        w, h = x1 - x0, y1 - y0; best = None
        for vert in (1, 0):
            t, l = (w, h) if vert else (h, w)
            if not (.25 < t < .6 and 5.5 < l < 8.8): continue
            for e in (0, 1):
                for s in (-1, 1):       # e: which end hangs on the wall, s: to which side the gap lies
                    kx, ky = (.914, 1)  # the page is squeezed sideways
                    if vert: hx, hy = (x0 + x1) / 2, (y1 if e else y0); L = l; pts = [(hx + s * L * kx * math.cos(a), hy + (-1 if e else 1) * L * math.sin(a)) for a in (0, .4, .8, 1.2)]
                    else: hx, hy = (x1 if e else x0), (y0 + y1) / 2; L = l / kx; pts = [(hx + (-1 if e else 1) * L * kx * math.sin(a), hy + s * L * math.cos(a)) for a in (0, .4, .8, 1.2)]
                    g = sum(near(*q, .75) for q in pts)
                    if g >= 3 and (best is None or g > best[0]): best = (g, vert, hx, hy, pts[0], (-1 if e else 1))
        if best: doors.append(best[1:])
    # one entry for each door: along x or y, from - to, on the line, side the leaf swings to
    D = []
    for v, hx, hy, (lx, ly), sw in doors:
        q = (min(hx, lx), max(hx, lx), hy, sw) if v else (min(hy, ly), max(hy, ly), hx, sw)
        if not any(d[0] == v and abs(d[1] - q[0]) < 1 and abs(d[3] - q[2]) < 1 for d in D): D.append((v, *q))
    glass = [r for r in black if min(r[2] - r[0], r[3] - r[1]) < .35 and max(r[2] - r[0], r[3] - r[1]) > 2.2]
    # ── grid ──
    own_x = [v for d in D for v in ((d[1], d[2]) if d[0] else ())] + [v for r in glass if r[2] - r[0] > r[3] - r[1] for v in (r[0], r[2])]; own_y = [v for d in D for v in (() if d[0] else (d[1], d[2]))] + [v for r in glass if r[2] - r[0] <= r[3] - r[1] for v in (r[1], r[3])]
    for r in FILL[lv]: own_x += [r[1] + sx, r[3] + sx]; own_y += [r[2] + sy, r[4] + sy]
    def lines(V, own):
        o = []
        for v in sorted(own):
            if not o or v - o[-1] > .35: o.append(round(v, 2))
        own = o; out = list(o); g = []
        for v in sorted(V):
            if min((abs(v - q) for q in own), default=9) < .45: continue
            if g and v - g[0] < .45: g.append(v)
            else:
                if g: out.append(sum(g) / len(g))
                g = [v]
        if g: out.append(sum(g) / len(g))
        return np.array(sorted(out))
    gx, gy = lines(xs, own_x), lines(ys, own_y); W, H = len(gx) - 1, len(gy) - 1; I = cv2.integral(ink); X = np.round((gx - X0) * K).astype(int).clip(0, ink.shape[1]); Y = np.round((gy - Y0) * K).astype(int).clip(0, ink.shape[0])
    S = I[np.ix_(Y[1:], X[1:])] - I[np.ix_(Y[:-1], X[1:])] - I[np.ix_(Y[1:], X[:-1])] + I[np.ix_(Y[:-1], X[:-1])]; ar = np.outer(np.diff(Y), np.diff(X)); g = np.where(S > .45 * np.maximum(ar, 1), '#', '.').astype('<U1')
    cx, cy = (gx[1:] + gx[:-1]) / 2, (gy[1:] + gy[:-1]) / 2
    def put(r, c, on='.'):
        a = (cx > r[0]) & (cx < r[2]); b = (cy > r[1]) & (cy < r[3]); s = np.ix_(b, a); g[s] = np.where(np.isin(g[s], list(on)), c, g[s]) if on else c
    def thick(v, a, b, m):              # how thick is the wall beside an opening from a to b on the line m
        out = []
        for e in (a - .9, b + .9):
            col = ink[:, int((e - X0) * K)] if v else ink[int((e - Y0) * K), :]; o = Y0 if v else X0; i = int((m - o) * K); L = [k for k in range(i - 14, i + 15) if 0 <= k < len(col) and col[k]]
            if not L: continue
            i = min(L, key=lambda k: abs(k - i)); p0 = p1 = i
            while p0 > 0 and col[p0 - 1] and i - p0 < 26: p0 -= 1
            while p1 < len(col) - 1 and col[p1 + 1] and p1 - i < 26: p1 += 1
            if p1 - p0 < 45: out.append((o + p0 / K, o + (p1 + 1) / K))
        if not out: return m - .8, m + .8
        q = min(out, key=lambda t: t[1] - t[0]); return (q[0], q[1]) if q[1] - q[0] < 3 else (m - .8, m + .8)
    panes, wait = [], []
    for r in glass:
        v = r[2] - r[0] > r[3] - r[1]; a, b, m = (r[0], r[2], (r[1] + r[3]) / 2) if v else (r[1], r[3], (r[0] + r[2]) / 2); wait.append([v, a, b, m, (dark(a - 1.6, m - .5, a - .2, m + .5) + dark(b + .2, m - .5, b + 1.6, m + .5) if v else dark(m - .5, a - 1.6, m + .5, a - .2) + dark(m - .5, b + .2, m + .5, b + 1.6)) >= .15 or b - a >= 9])
    hold = [(d[0], d[1], d[2], d[3]) for d in D]; more = True
    while more:                         # a pane counts if it touches wall, a door or another pane that counts
        more = False
        for w in wait:
            if w[4] is not None and (w[4] or any(w[0] == h[0] and abs(w[3] - h[3]) < 1.6 and min(abs(w[1] - h[2]), abs(w[2] - h[1])) < 1.6 for h in hold)):
                v, a, b, m, _ = w; w[4] = None; more = True; hold.append((v, a, b, m)); t0, t1 = thick(v, a, b, m); q = (a - .35, t0, b + .35, t1) if v else (t0, a - .35, t1, b + .35); put(q, 'G'); panes.append(q)
    for n, d in enumerate(D):
        t0, t1 = thick(d[0], d[1], d[2], d[3]); q = (d[1] - .3, t0, d[2] + .3, t1) if d[0] else (t0, d[1] - .3, t1, d[2] + .3); put(q, 'D', '.G'); D[n] = (*d, q)
    for f in FILL[lv]: r = c_(f[1:5]); put(r, f[0], f[5] if len(f) > 5 else None)
    # slits beside openings
    for A, e in ((g, gx), (g.T, gy)):
        for r in A:
            i = 0
            while i < len(r):
                if r[i] != '.': i += 1; continue
                k = i
                while k < len(r) and r[k] == '.': k += 1
                if i and k < len(r) and e[k] - e[i] < 2.4 and r[i - 1] in 'GD#' and r[k] in 'GD#': r[i:k] = '#'
                i = k
    # ── rooms ──
    n, lab, st, _ = cv2.connectedComponentsWithStats((g == '.').astype(np.uint8), connectivity=4); rooms = []; at = lambda x, y: (min(H - 1, max(0, int(np.searchsorted(gy, y) - 1))), min(W - 1, max(0, int(np.searchsorted(gx, x) - 1)))); T = {}
    for x0, y0, x1, y1, t in words:
        x, y = (x0 + x1) / 2, (y0 + y1) / 2
        if gx[0] < x < gx[-1] and gy[0] < y < gy[-1]:
            j, i = at(x, y)
            if lab[j, i]: T.setdefault(lab[j, i], []).append(t.strip().upper())
    out = {lab[0, 0]}; main = lab[at(MAIN[0] + sx, MAIN[1] + sy)]
    for k in range(1, n):
        m = lab == k; area = float((np.outer(np.diff(gy), np.diff(gx)) * m).sum()) * B.KX * B.KZ; w = T.get(k, []); i0, j0, iw, jh = st[k][:4]; bb = (gx[i0], gy[j0], gx[i0 + iw], gy[j0 + jh])
        edge = i0 == 0 or j0 == 0 or i0 + iw == W or j0 + jh == H
        kind = 'c' if k == main else '.' if edge else '#' if area < 3 else '#' if any(t in DARK for t in w) else 'u' if any(t in OPENROOM for t in w) else 'o' if any(t in OFFICE for t in w) else '#'
        for z, x, y in KIND[lv]:
            if lab[at(x + sx, y + sy)] == k: kind = z
        g[m] = kind
        if kind in 'uo': rooms.append([kind, ' '.join(w), bb, round(area, 1)])
        elif area > 5: print('  L%d %s %.0f m2 %s' % (lv, kind, area, ' '.join(w)[:70]))
    # doors: one you walk through where it leads to an open room, one that stays shut anywhere else
    shut, opened = [], []
    for v, a, b, m, sw, q in D:
        mid = (a + b) / 2; s = [str(g[at(mid, q[1] - .6)]) if v else str(g[at(q[0] - .6, mid)]), str(g[at(mid, q[3] + .6)]) if v else str(g[at(q[2] + .6, mid)])]
        if 't' in s and any(z in 'cu' for z in s) or all(z in 'cutxA' for z in s): put(q, 'D', 'DG.'); opened.append((q, sw, v, a, b)); continue
        put(q, '#', 'D')
        for e, z in enumerate(s):
            if z in 'cuA' and s[1 - e] not in '.t': shut.append((mid, m, 0, 1 if e else -1) if v else (m, mid, 1 if e else -1, 0))
    for r in panes:                     # a pane nobody sees is wall
        x, y = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2; v = r[2] - r[0] > r[3] - r[1]; s = [str(g[at(x, r[1] - .7)]), str(g[at(x, r[3] + .7)])] if v else [str(g[at(r[0] - .7, y)]), str(g[at(r[2] + .7, y)])]
        if not any(z in 'cuotA' for z in s): put(r, '#', 'G')
    for x, y, i, j in LIFTS: B_gap(g, gx, gy, x + sx, y + sy)
    x_ = lambda v: round((v - sx - B.CX) * B.KX, 3); z_ = lambda v: round((v - sy - B.CZ) * B.KZ, 3)
    # stacks: boxes of the shelf sizes standing on the floor
    units = [b for b, one, k in white if k < 9 and any(abs(b[2] - b[0] - s[0]) < .6 and abs(b[3] - b[1] - s[1]) < .6 for s in SHELF) and all(str(g[at(x, y)]) in 'cux' for x in (b[0] + .5, b[2] - .5) for y in (b[1] + .5, b[3] - .5))] if lv in (4, 5, 6) else []
    runs = []
    for b in sorted(units, key=lambda b: (round(b[1]), b[0])):
        long = b[2] - b[0] > b[3] - b[1] and b[3] - b[1] < 6.2 and not (lv == 7)
        for r in runs:
            if r[4] == long and (abs(r[1] - b[1]) < .5 and abs(r[3] - b[3]) < .5 and -.6 < b[0] - r[2] < .6 if long else abs(r[0] - b[0]) < .5 and abs(r[2] - b[2]) < .5 and -.6 < b[1] - r[3] < .6):
                r[2], r[3] = max(r[2], b[2]), max(r[3], b[3]); break
        else: runs.append([*b, long])
    seat, tops, ends = [], [], []
    for b, one, k in white:
        w, h = b[2] - b[0], b[3] - b[1]; c = ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
        if not (gx[0] < c[0] < gx[-1] and gy[0] < c[1] < gy[-1]) or str(g[at(*c)]) not in 'cuoA' or any(q[0] - .5 < c[0] < q[2] + .5 and q[1] - .5 < c[1] < q[3] + .5 for q in runs): continue
        if k > 8 and 3.3 < w < 8.2 and 3.3 < h < 8.2 and not one:
            if not any(math.hypot(c[0] - q[0], c[1] - q[1]) < 2.6 for q in seat): seat.append((*c, w, h, k))
        elif (min(w, h) > 2 and max(w, h) > 5 and k < 60 or min(w, h) > 4.4 and max(w, h) > 8.5) and max(w, h) < 48 and not any(abs(q[0] - b[0]) + abs(q[1] - b[1]) + abs(q[2] - b[2]) + abs(q[3] - b[3]) < 2 for q in tops): tops.append((*b, k))
    for t in list(tops):                # what is left of a row of shelves at a column or a corner
        for q in runs:
            if abs((t[0] + t[2]) - (q[0] + q[2])) < 1.6 and max(t[1] - q[3], q[1] - t[3]) < 1 and q[3] - q[1] > q[2] - q[0]: q[1], q[3] = min(q[1], t[1]), max(q[3], t[3]); break
            if abs((t[1] + t[3]) - (q[1] + q[3])) < 1.6 and max(t[0] - q[2], q[0] - t[2]) < 1 and q[2] - q[0] > q[3] - q[1]: q[0], q[2] = min(q[0], t[0]), max(q[2], t[2]); break
        else: continue
        tops.remove(t)
    if lv in (5, 6): runs += [[*t[:4], t[2] - t[0] > t[3] - t[1]] for t in tops if min(t[2] - t[0], t[3] - t[1]) < 3.2]; tops = [t for t in tops if min(t[2] - t[0], t[3] - t[1]) >= 3.2]
    L_put = furnish(lv, seat, tops, rooms, lambda x, y: str(g[at(x, y)]), sx, sy)
    if show:
        import fitz
        q = p.get_pixmap(matrix=fitz.Matrix(2.6, 2.6), clip=(X0, Y0, X1, Y1)); b = np.frombuffer(q.samples, np.uint8).reshape(q.h, q.w, 3)[:, :, ::-1].copy(); o = b.copy(); C = {'#': (0, 0, 200), 'G': (255, 160, 0), 'D': (0, 220, 0), 'c': (170, 230, 230), 'u': (230, 170, 200), 'o': (200, 200, 120), 't': (120, 255, 200), 'x': (150, 150, 255), 'A': (255, 210, 150), 'V': (255, 180, 220), 'W': (255, 180, 220), 'q': (0, 160, 255)}
        for j in range(H):
            for i in range(W):
                if g[j, i] != '.': cv2.rectangle(o, (int((gx[i] - X0) * 2.6), int((gy[j] - Y0) * 2.6)), (int((gx[i + 1] - X0) * 2.6) - 1, int((gy[j + 1] - Y0) * 2.6) - 1), C[str(g[j, i])], -1)
        o = cv2.addWeighted(b, .4, o, .6, 0); d = lambda x, y, c: cv2.circle(o, (int((x - X0) * 2.6), int((y - Y0) * 2.6)), 4, c, -1)
        for x, y, i, j in shut: d(x + i * 2, y + j * 2, (0, 0, 0))
        for k, v in L_put.items():
            for q in v:
                if k in ('table', 'desk', 'ret', 'case', 'counter'): cv2.rectangle(o, (int((q[0] - X0) * 2.6), int((q[1] - Y0) * 2.6)), (int((q[2] - X0) * 2.6), int((q[3] - Y0) * 2.6)), {'table': (0, 0, 255), 'desk': (255, 0, 0), 'ret': (0, 140, 255), 'case': (255, 0, 255), 'counter': (0, 0, 0)}[k], 2)
                elif k in ('chair', 'arm', 'sofa'): cv2.arrowedLine(o, (int((q[0] - X0) * 2.6), int((q[1] - Y0) * 2.6)), (int((q[0] + 5 * math.sin(q[2]) - X0) * 2.6), int((q[1] + 5 * math.cos(q[2]) - Y0) * 2.6)), (0, 0, 255) if k == 'chair' else (255, 0, 0), 2, tipLength=.4)
                else: d(q[0], q[1], (0, 0, 0) if k == 'round' else (0, 160, 0))
        for r in []: cv2.rectangle(o, (int((r[0] - X0) * 2.6), int((r[1] - Y0) * 2.6)), (int((r[2] - X0) * 2.6), int((r[3] - Y0) * 2.6)), (200, 0, 200), 1)
        for r in []: d(r[0], r[1], (0, 0, 255) if max(r[2:4]) < 6.4 else (255, 0, 0))
        for r in runs: cv2.rectangle(o, (int((r[0] - X0) * 2.6), int((r[1] - Y0) * 2.6)), (int((r[2] - X0) * 2.6), int((r[3] - Y0) * 2.6)), (0, 120, 0), 2)
        cv2.imwrite(os.path.join(show, f'lib{lv}.png'), o)
    kx = [0] + [i for i in range(1, W) if (g[:, i] != g[:, i - 1]).any()] + [W]; ky = [0] + [j for j in range(1, H) if (g[j] != g[j - 1]).any()] + [H]; rect = lambda r: [x_(r[0]), z_(r[1]), x_(r[2]), z_(r[3])]
    L = {'x': [x_(gx[i]) for i in kx], 'z': [z_(gy[j]) for j in ky], 'rows': [''.join(str(g[j, i]) for i in kx[:-1]) for j in ky[:-1]]}
    L['shut'] = [[x_(x), z_(y), i, j, 1, ''] for x, y, i, j in shut]; L['open'] = [[*rect(q), 0] for q, *_ in opened]; L['swing'] = [[x_(a) if v else x_(m), z_(m) if v else z_(a), v, round((b - a) * (B.KX if v else B.KZ), 2), sw] for v, a, b, m, sw, q in D if any(q == o[0] for o in opened)]
    L['glass'] = [[*rect(r), 0] for r in panes if str(g[at((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)]) == 'G'] + [[*[round(v, 3) for v in (x_(f[1] + sx), z_(f[2] + sy), x_(f[3] + sx), z_(f[4] + sy))], 0] for f in FILL[lv] if f[0] == 'G']
    L['lifts'] = [[x_(x + sx), z_(y + sy), i, j] for x, y, i, j in LIFTS]; L['stacks'] = [rect(r) + [int(r[4])] for r in runs]; L['rooms'] = [[k, title(t), *rect(b)] for k, t, b, a in rooms]; L['round'] = []; L['put'] = {k: [[x_(q[0]), z_(q[1]), *([x_(q[2]), z_(q[3]), *q[4:]] if k in ('table', 'desk', 'ret', 'case', 'counter') else q[2:])] for q in v] for k, v in L_put.items()}
    print('level', lv, 'seats', len(seat), 'tops', len(tops), len(L['x']), 'x', len(L['z']), 'doors', len(D), 'open', len(opened), 'shut', len(shut), 'panes', len(L['glass']), 'rooms', len(rooms), 'shelf runs', len(runs)); return L


def title(t):
    for key, n in (('CONSULTATION', 'Consultation'), ('MULTIPURPOSE', 'Multipurpose Meeting'), ('TUTORING', 'Group Tutoring'), ('INDIV.', 'Study Room'), ('LARGE STUDY', 'Large Study Room'), ('GROUP STUDY', 'Group Study'), ('SMALL CONF', 'Conference Room'), ('CONF.', 'Conference Room'), ('GROUP MTG', 'Group Meeting'), ('SMALL MEETING', 'Small Meeting Room'), ('LARGE MEETING', 'Large Meeting Room'),
                   ('MEETING', 'Meeting Room'), ('SEMINAR', 'Community Prep. Seminar'), ('MEDITATION', 'Meditation Room'), ('READING ROOM', 'Reading Room')):
        if all(k in t for k in key.split()): return n
    return ''


def furnish(lv, seat, tops, rooms, cell, sx, sy):
    """Tables, desks, chairs and armchairs from the white shapes of the drawing."""
    P = {'chair': [], 'arm': [], 'round': [], 'square': [], 'table': [], 'desk': [], 'ret': [], 'case': [], 'counter': [], 'sofa': []}; big = [q for q in seat if max(q[2:4]) >= 6.4]; small = [q for q in seat if max(q[2:4]) < 6.4]; gap = lambda x, y, r: math.hypot(max(r[0] - x, 0, x - r[2]), max(r[1] - y, 0, y - r[3])); far = lambda a, b: math.hypot(a[0] - b[0], (a[1] - b[1]) * .915)
    look = lambda x, y, tx, ty: round(math.atan2((tx - x) * B.KX, (ty - y) * B.KZ), 2)
    # pieces of one table lie side by side
    T = []
    for t in sorted(tops, key=lambda t: -(t[2] - t[0]) * (t[3] - t[1])):
        if any(gap((t[0] + t[2]) / 2, (t[1] + t[3]) / 2, q) < .1 for q in T): continue
        if cell((t[0] + t[2]) / 2 - sx * 0, (t[1] + t[3]) / 2) in 'cuoA': T.append([*t[:4]])
    # round tables with armchairs round them
    for q in big:
        ring = [o for o in big if o is not q and far(o, q) < 13]
        if cell(q[0], q[1]) == 'o' or q[0] - sx < 200 and not ring: continue
        if len(ring) == 4 and max(far(o, q) for o in ring) < 12 and sum(o[0] for o in ring) / 4 - q[0] < 1.5 and abs(sum(o[1] for o in ring) / 4 - q[1]) < 1.5: P['round'].append(q[:2])
        elif lv == 2 and not ring: P['round'].append(q[:2]); P['arm'] += [(q[0] + a * 8.2, q[1] + b * 7.6, look(a, b, 0, 0)) for a in (-1, 1) for b in (-1, 1)]
        else: P['arm'].append(q[:2])
    P['arm'] = [q if len(q) == 3 else (*q, look(*q, *min(P['round'], key=lambda c: far(c, q)))) if P['round'] and min(far(c, q) for c in P['round']) < 14 else (*q, 0) for q in P['arm']]
    HAND = BYHAND.get(lv, {}); mine = lambda x, y: any(q[0] < x - sx < q[2] and q[1] < y - sy < q[3] for q in HAND.get('out', []))
    P['arm'] = [q for q in P['arm'] if not mine(q[0], q[1])]
    for t in T:
        if mine((t[0] + t[2]) / 2, (t[1] + t[3]) / 2) or any(far(((t[0] + t[2]) / 2, (t[1] + t[3]) / 2), q) < 13 for q in P['round']): continue
        w, h = t[2] - t[0], t[3] - t[1]; k = cell((t[0] + t[2]) / 2, (t[1] + t[3]) / 2)
        if min(w, h) < 4 and k == 'o': P['ret'].append(t)
        elif k == 'o' and w > 20: continue
        elif w > 24 and h > 20: P['counter'].append((t[0], t[1], t[2], t[3]))
        elif abs(w - h) < 2.6 and 8 < w < 14: P['square'].append(((t[0] + t[2]) / 2, (t[1] + t[3]) / 2))
        elif min(w, h) < 4.2 and any(q is not t and q[0] - t[2] < 1 and t[0] - q[2] < 1 and q[1] - t[3] < 1 and t[1] - q[3] < 1 and min(q[2] - q[0], q[3] - q[1]) >= 4.2 and max(w, h) > 8 for q in T): P['table'].append(t)
        elif min(w, h) < 4.2:
            if max(w, h) > 9: P['case'].append(t)
        elif k == 'o': P['desk'].append(t)
        else: P['table'].append(t)
    flat = P['table'] + P['desk']; left = []; small = [q for q in small if not mine(q[0], q[1]) and not any(far(q, c) < 9 for c in P['square']) and not any(far(q, c) < 13 for c in P['round'])]
    for q in small:
        near = min(flat, key=lambda t: gap(q[0], q[1], t), default=None)
        if near and gap(q[0], q[1], near) < 7: P['chair'].append((q[0], q[1], look(q[0], q[1], min(max(q[0], near[0] + 1), near[2] - 1), min(max(q[1], near[1] + 1), near[3] - 1))))
        else: left.append(q)
    while left:                         # four chairs askew round a small square table
        q = left.pop(); m = sorted((o for o in left if far(o, q) < 13), key=lambda o: far(o, q))[:3]
        if len(m) < 2: P['chair'].append((q[0], q[1], 0)); continue
        L = [q, *m]; xs, ys = [o[0] for o in L], [o[1] for o in L]; c = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2); P['square'].append(c); P['chair'] += [(o[0], o[1], look(o[0], o[1], *c)) for o in L]; left = [o for o in left if o not in m]
    seen = list(P['chair'])
    for x, y in P['square'] + [(x + sx, y + sy) for x, y in HAND.get('square', [])]: P['chair'] += [(x + a * 5, y + b * 5.2, look(a, b, 0, 0)) for a in (-1, 1) for b in (-1, 1)]
    P['square'] += [(x + sx, y + sy) for x, y in HAND.get('square', [])]
    for t in P['table']:                # tables whose chairs the drawing makes of loose lines
        if any(gap(c[0], c[1], t) < 7 for c in seen) or min(t[2] - t[0], t[3] - t[1]) < 2.8: continue
        G = [t]                         # the tables it touches: people sit round the outside of the whole
        for a in G: G += [q for q in P['table'] if q not in G and q[0] - a[2] < 1 and a[0] - q[2] < 1 and q[1] - a[3] < 1 and a[1] - q[3] < 1]
        w, h = t[2] - t[0], t[3] - t[1]; U = (min(q[0] for q in G), min(q[1] for q in G), max(q[2] for q in G), max(q[3] for q in G)); side = (1,) if lv == 2 and h > w else (-1, 1)
        if h >= w * 1.2: C = [(t[0] - 3.4 if s < 0 else t[2] + 3.4, t[1] + h * (i + .5) / n, look(s, 0, 0, 0)) for n in [max(1, round(h / 6.4))] for i in range(n) for s in side]
        else: C = [(t[0] + w * (i + .5) / n, t[1] - 3.6 if s < 0 else t[3] + 3.6, look(0, s, 0, 0)) for n in [max(1, round(w / 6))] for i in range(n) for s in side]
        P['chair'] += [c for c in C if not (U[0] < c[0] < U[2] and U[1] < c[1] < U[3])]
    inside = lambda c: cell(c[0], c[1]) in 'cuoA' and not any(gap(c[0], c[1], t) < .6 for t in flat)
    P['chair'] = [c for c in P['chair'] if inside(c)]
    for k in ('case', 'table'): P[k] += [(q[0] + sx, q[1] + sy, q[2] + sx, q[3] + sy) for q in HAND.get(k, [])]
    for k in ('sofa', 'chair'): P[k] += [(q[0] + sx, q[1] + sy, q[2]) for q in HAND.get(k, [])]
    return P


# what the reader cannot tell by itself, in points of level 1: areas left to hand, and what stands there
def _p(lv, *q): return tuple(round((v + (30, 210)[i % 2]) / 2.6 + (40, 90)[i % 2] - SHIFT[lv][i % 2], 1) for i, v in enumerate(q))
BYHAND = {2: {'out': [_p(2, 620, 255, 690, 430), _p(2, 338, 250, 407, 358)], 'table': [(189.8, 274.6, 197.4, 282), (189.8, 282.8, 197.4, 291.9)],       # two consultation rooms, a table on each side of the wall
              'chair': [(193.1, 273, 0), (188.6, 279.5, 1.57), (198.7, 279.5, -1.57), (193.1, 293.2, 3.14), (188.6, 287, 1.57), (198.7, 287, -1.57)]},
          7: {'out': [_p(7, 703, 255, 795, 585)], 'case': [_p(7, 704, 270, 713, 305), _p(7, 704, 314, 716, 362), _p(7, 704, 372, 713, 406), _p(7, 741, 463, 785, 480), _p(7, 741, 563, 785, 580)], 'table': [_p(7, 753, 515, 774, 528)], 'sofa': [(*_p(7, 763, 492), 0), (*_p(7, 763, 552), 3.14)]}}


def B_gap(g, gx, gy, x, y):
    """The opening of an elevator becomes wall; its doors are put on the face."""
    i = int(sum(gx <= x) - 1)
    for j in range(len(gy) - 1):
        if abs((gy[j] + gy[j + 1]) / 2 - y) < 1.6:
            a = b = i
            while g[j, a] != '#' and i - a < 30: a -= 1
            while g[j, b] != '#' and b - i < 30: b += 1
            if g[j, a] == '#' and g[j, b] == '#': g[j, a:b] = '#'


MAIN = (360, 275)
LIFTS = [(401.8, 350.1, 0, 1), (423.2, 350.1, 0, 1), (401.8, 383.9, 0, -1), (423.2, 383.9, 0, -1)]
# fixed by hand, in points of level 1: letter, x0, y0, x1, y1, and the letters it may replace (none: all)
CORE = [('#', 120.4, 224, 123.2, 259, '.'), ('#', 120.4, 476, 123.2, 511, '.'),                    # the way into the west stairs beside their doors
        ('#', 390, 331, 436, 350.1, '.'), ('#', 390, 383.9, 436, 402.5, '.'),                      # elevator shafts
        ('#', 455, 212, 474.3, 230.6, '.'), ('#', 455, 503.4, 474.3, 516, '.'),                    # ducts beside stairs A and B
        ('#', 433, 245.9, 461, 247.9, None), ('#', 433, 485.6, 461, 487.6, None), ('#', 411.3, 469, 474.3, 471.2, None), ('#', 411.3, 262.6, 474.3, 264.4, None),      # the wall between the two flights, and the walls towards the rooms
        ('t', 411.3, 230.6, 474.3, 262.6, '.'), ('t', 411.3, 471, 474.3, 503.4, '.'), ('.', 474.6, 212, 516, 262, '.')]
EAST = [('G', 474.6, 263, 476.4, 471, '.')]
VOID = (289.2, 265.8, 348.4, 331.2)
FILL = {n: CORE + (EAST if n > 2 else []) for n in SHIFT}
FILL[2] = CORE + [('A', *VOID), ('V', 437.5, 262.6, 545, 471, '.')]
FILL[3] = FILL[3] + [('V', *VOID)]
for n in range(3, 8): FILL[n] = FILL[n] + [('#', 474.3, 208, 479, 262.6, 'G.'), ('#', 474.3, 471.2, 479, 524, 'G.'), ('#', 470, 208, 479, 262.6, 'G'), ('#', 470, 471.2, 479, 524, 'G')]
FILL[7] = FILL[7] + [('#', 124, 262.8, 143.9, 296.5, '.'), ('#', 124, 294, 137.5, 333, '.'), ('#', 124, 313.2, 161, 333, '.')]
KIND = {n: [] for n in SHIFT}                          # rooms whose name the drawing puts outside them: letter, a point inside
KIND[2] = [('u', 132.4, 277), ('u', 170.8, 283), ('u', 193.5, 273), ('u', 193.5, 293)]

def build(pdf, show=None):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(6) as e: return dict(zip(range(2, 8), e.map(level, [pdf] * 6, range(2, 8), [show] * 6)))


if __name__ == '__main__':
    import sys; build(*sys.argv[1:3])
