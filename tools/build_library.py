"""Mary and John Gray Library: floor plans of all eight levels, read from the drawing's own lines, in room metres. Levels 1 and 8 here, 2 to 7 in library_upper.py.

Source: Design Development Submission, Stantec, May 16 2024, in the May 2024 board materials of the Texas State University System,
pages 234 (level 1) to 241 (level 8). A design drawing, not a record of what was built.
The walls come from the vector lines: their coordinates make a grid, and a cell is wall where the page is black. Doors, glass and furniture
are listed below in page points. The page is squeezed sideways: round columns are 0.915 as wide as high, and so is the plan against the
elevations on pages 228 and 229. The scale is fitted to the elevations and to the lidar outline of the towers.
Room metres are world metres moved by AT: x runs east, z runs south.

  python tools/build_library.py board_materials.pdf [folder for check pictures]     writes data/walk/mary-john-gray-library.json
"""
import json, sys, os

KX, KZ, CX, CZ = .1224, .112, 284.5, 366.85
AT = (-68.4, -201.6)                                  # world x, z of the room's origin
SHIFT = {1: (0, 0), 8: (2.45, 7.1)}                   # level 8 on its page against level 1, from the round columns and the towers
X0, Y0, X1, Y1, K = 40, 90, 560, 625, 10

# glass from floor to ceiling: x0, y0, x1, y1
GLASS = {1: [
 (170.6,129.3,181.6,131.2),(201.7,129.3,212.8,131.2),(238,129.3,270.3,131.2),(295.3,129.3,327.6,131.2),(357.7,129.3,417.2,131.2),(415.5,131.2,417.2,170.2),
 (192.2,169.3,193.6,175.3),(192.2,195.2,193.6,215.3),(172,265.2,192,266.6),
 (224.4,296.7,226,302.8),(224.4,322,226,328.3),(224.4,351,226,357.5),(224.4,376,226,382),(224.4,405.8,226,412),(224.4,431.3,226,437.3),
 (238.2,296.7,239.8,302.8),(238.2,322,239.8,328.3),(238.2,378.3,239.8,384.5),(238.2,405.8,239.8,412),(238.2,431.3,239.8,437.3),
 (235.5,466.8,241.2,468.4),(258.8,466.8,264.3,468.4),
 (225,603.4,252,605.1),(267,603.4,287,605.1),
 (289,603.4,301.3,605.1),(316.3,603.4,319.8,605.1),(334.8,603.4,347.3,605.1),(289,574.7,301.3,576.4),(316.3,574.7,319.8,576.4),(334.8,574.7,347.3,576.4),
 (352.5,467.2,400.8,468.6),(380.2,603.4,391.2,605.1),(401.5,603.4,417.3,605.1),(415.7,580.8,417.3,603.4),
 (514.5,259.2,535.8,261.2),(533.7,261.2,535.8,344.5),(533.7,360.8,535.8,373.3),(533.7,389.5,535.8,473),(514.5,473,535.8,475.2),
 (511.7,339.2,533.7,341.3),(511.7,392.8,533.7,395.2),(511.7,341.3,513.7,344.5),(511.7,360.8,513.7,373.3),(511.7,389.5,513.7,392.8),
], 8: [(x0, y0, x1, y1) for y0, y1 in ((201.4,203.3),(545.1,547)) for x0, x1 in ((166.4,223.2),(229.4,286.4),(292.4,349.3),(354.8,412.2))]
   + [(477,274.9,478.7,333.7),(477,340.1,478.7,408.3),(477,414.9,478.7,473.8)]}
# doorways you walk through
OPEN = {1: [(301.3,574.7,316.3,576.4),(319.8,574.7,334.8,576.4),(511.7,344.5,513.7,360.8),(511.7,373.3,513.7,389.5),(400.8,467.2,408.5,468.6),(416.6,260.2,424.2,262.8),(416.6,471.8,424.2,474.4)],
        8: [(427,295,428.8,311),(427,437.3,428.8,453.2),(454,257.2,456.2,264.6),(454,483.4,456.2,491.4)]}
# ways out: name, x, y in the middle of the opening, half of its width in points, the way into the building
EXITS = [('east1',534.7,352.6,8.1,-1,0),('east2',534.7,381.4,8.1,-1,0),('south1',308.8,604.2,7.5,0,-1),('south2',327.3,604.2,7.5,0,-1),('west',86,294.5,8.2,1,0),('west2',86,458.5,8,1,0),('cafe',259.5,604.2,7.5,0,-1)]
# doors that stay shut: x, y on the wall line, the side you see it from, leaves; s: a plate beside it
SHUT = {1: [
 (137,266.4,0,1,1,'Mailroom'),(151.1,266.4,0,1,2,'Receiving'),(168.4,266,0,1,1,'One Button Studio'),(418.5,209,0,1,1,'Supply Storage'),(425.6,222.5,-1,0,1,''),(95.8,331.7,0,-1,2,'Mechanical'),(104.3,290.8,-1,0,1,''),(149.7,284.4,0,-1,2,'Staff'),(187.8,284.4,0,-1,1,'Break Room'),
 (193.4,179.3,1,0,1,'Office'),(193.4,191.2,1,0,1,'Office'),
 (225.9,306.8,1,0,1,'Office'),(225.9,318,1,0,1,'Office'),(225.9,361.3,1,0,1,'Workroom'),(225.9,371.9,1,0,1,'Office'),(225.9,416,1,0,1,'Office'),(225.9,427.3,1,0,1,'Office'),
 (238.3,306.8,-1,0,1,'Office'),(238.3,318,-1,0,1,'Office'),(238.3,388.5,-1,0,1,'Workroom'),(238.3,416,-1,0,1,'Office'),(238.3,427.3,-1,0,1,'Office'),
 (245,467,0,-1,1,'Office'),(255,467,0,-1,1,'Office'),(204,501,1,0,1,''),(204,501,-1,0,1,''),
 (149.2,439.5,1,0,1,'Men'),(163.6,439.5,-1,0,1,'Women'),(117.7,449,0,1,1,'Restroom'),(91.6,449,0,1,1,''),
 (169.6,487.8,1,0,1,''),(190.8,519,1,0,1,''),(190.8,532.7,1,0,1,''),
], 8: [
 (227.2,216.3,1,0,2,''),(227.2,532.5,1,0,2,''),(225.6,216.3,-1,0,2,''),(225.6,532.5,-1,0,2,''),(251.4,227.3,0,-1,2,'Kitchen'),(251.4,520.7,0,1,2,'Kitchen'),
 (438.3,260.3,1,0,1,'Women'),(438.3,488.5,1,0,1,'Men')]}
# elevator doors: x, y on the wall line, the side you see it from
LIFTS = {1: [(401.8,350.1,0,1),(423.2,350.1,0,1),(401.8,383.9,0,-1),(423.2,383.9,0,-1)], 8: [(404.3,357.2,0,1),(425.4,357.2,0,1),(404.3,391,0,-1),(425.4,391,0,-1)]}
# rooms: letter, a point inside; the rest of the page is left solid
SEEDS = {1: [('c',150,275),('u',176,150),('u',180,205),('u',175,235),('o',205,295),('o',205,325),('o',200,350),('o',210,385),('o',210,410),('o',210,435),('o',255,295),('o',255,325),('o',255,350),('o',255,410),('o',255,435),
             ('o',228,480),('o',268,480),('s',240,560),('v',318,590),('w',523,352),('i',375,520),('t',420,250),('t',420,480)],
         8: [('e',320,300),('p',455,300),('k',190,215),('k',200,532),('t',465,240),('t',465,505)]}
# parts of a room with a ceiling or floor of their own; the stair to level 2 stands free in the lobby
RECTS = {1: [('l',193.6,131.2,415.5,266.3),('a',437.5,261.2,533.7,473),('a',431.6,266.8,509,281.6)], 8: [('b',394.3,357.2,438,391),('T',476.8,215,518,269.5),('T',476.8,475,518,533),('T',466,218,476.8,237.6),('T',466,510.3,476.8,524)]}
CLEAR = {1: [(431.2,266.9,513,281.7),(282.4,342.9,290,391.6),(447.6,230.6,451.6,243.4),(455.6,246.6,460,260),(433,474.4,437.4,485.6),(447,490.6,451.2,503)], 8: []}      # drawn in the wall pen but not a wall up to the ceiling: the stair, the unit behind the desk
ROUND = {1: [(475.2,329.7,2.6),(530.5,264.2,1.75),(530.5,329.7,1.75),(530.5,404.6,1.75),(530.5,470.1,1.75),(412.4,599.3,1.65),(475.2,404.6,2.6),(349.6,332.8,2.6),(349.6,401.5,2.6),(286.8,332.8,2.6),(286.8,401.5,2.6),(412.4,135,2.6)],
         8: [(289.2,y,2.3) for y in (271.2,339.9,408.8,477.1)]}


# stretches kept solid: a shaft beside stair A, a few shut doors, and on level 8 the kitchen, stores and plant rooms behind the event room
SOLID = {1: [(431.6,463.8,514.5,472.6),(189.4,526.5,190.7,539.2),(112.5,447.6,122.8,449.7),(203.3,495.5,204.9,506.5),(238.2,437.3,239.8,448),(455,212,474.3,230),(455,503.6,474.3,516)],
         8: [(225.6,207,227,225.5),(225.6,523,227,541.5),(58,227.3,262,520.7),(58,178,166.4,228),(58,520,123.8,571),(123,543,166.4,571),(454.3,491.2,456.2,494.4),(454.3,254,456.2,257.4)]}


# the glass box round the east vestibule is lower than the lobby it stands in
LOW = [(511.7,339.2,533.7,341.3),(511.7,392.8,533.7,395.2),(511.7,341.3,513.7,344.5),(511.7,360.8,513.7,373.3),(511.7,389.5,513.7,392.8),(511.7,344.5,513.7,360.8),(511.7,373.3,513.7,389.5)]


def furniture():
    """Centres in page points of level 1 or 8, read off the drawing; the 3D file gives them their shape."""
    pods = [(211.3,151.7)] + [(x, y) for y in (151.7,182.6,213.6,244.6) for x in (242,272.8,303.8,332,365.2,393.7) if not (y == 244.6 and x > 390)] + [(211.3,213.6)]
    desks = [(x, y) for x in (366.3,379.8,393.2) for y in (487.5,497,506.4,515.7,525.1,545.5,554.9,564.3,573.7,583.1)]
    lounge = [(340.2,304,0),(340.2,426.6,0),(468.3,426.6,0)]
    chairs = [(405,309.5,1),(405,317.5,1),(426.2,309.2,-1),(426.2,317,-1)] + [(405,y,1) for y in (418.9,426.7,438.8,446.7)] + [(426.2,y,-1) for y in (418.9,426.7,438.4,446.4)]
    small = [(410.4,315),(420.8,315),(410.4,422.4),(420.8,422.4),(410.4,442.6),(420.8,442.6)]
    dining = [(318,510,1),(318,539.7,1),(523.5,420,1),(523.5,448.4,1)]
    window = [(523.4,283.5),(523.4,313)]
    rounds = [(x, y) for y, L in ((257,(299.8,327.8)),(287.8,(284.7,312.6,340.4)),(319.8,(284.7,312.6,340.4)),(356.3,(284.7,312.6,340.4)),(391.2,(284.7,312.6,340.4)),(428.4,(284.7,312.6,340.4)),(459.9,(284.7,312.6,340.4)),(492.3,(297.4,325.2))) for x in L]
    return pods, desks, lounge, chairs, small, dining, window, rounds, [(466.8,310.1),(465.8,437)]


def read(pdf, page):
    import fitz, numpy as np, cv2, pickle, tempfile
    p = fitz.open(pdf)[page - 1]; xs, ys = [], []; keep = os.path.join(tempfile.gettempdir(), f'lamar_library_{page}.pkl')      # reading the drawing takes a while
    if os.path.exists(keep): return (*pickle.load(open(keep, 'rb')), p)
    for q in p.get_drawings():
        if q['type'] != 's' or round(q.get('width') or 0, 2) not in (.38, .17): continue
        for it in q['items']:
            if it[0] != 'l': continue
            a, b = it[1], it[2]
            if not (X0 < min(a.x, b.x) and max(a.x, b.x) < X1 and Y0 < min(a.y, b.y) and max(a.y, b.y) < Y1): continue
            if abs(a.x - b.x) < .05: xs.append(a.x)
            if abs(a.y - b.y) < .05: ys.append(a.y)
    pm = p.get_pixmap(matrix=fitz.Matrix(K, K), clip=fitz.Rect(X0, Y0, X1, Y1), colorspace=fitz.csGRAY)
    a = np.frombuffer(pm.samples, np.uint8).reshape(pm.h, pm.stride)[:, :pm.w]
    out = xs, ys, cv2.morphologyEx((a < 60).astype(np.uint8), cv2.MORPH_OPEN, np.ones((10, 10), np.uint8)); pickle.dump(out, open(keep, 'wb')); return (*out, p)


def level(pdf, lv, page, show=None):
    import numpy as np, cv2
    xs, ys, ink, p = read(pdf, page)
    for x, y, r in ROUND[lv]: cv2.circle(ink, (int((x - X0) * K), int((y - Y0) * K)), int((r + 1) * K), 0, -1)       # round columns are built round
    def lines(V, own):                                # the edges named above are kept as they are, drawn lines within .45 pt of one another or of them fall together
        out = sorted(set(own)); own = list(out); g = []
        for v in sorted(V):
            if min((abs(v - o) for o in own), default=9) < .45: continue
            if g and v - g[0] < .45: g.append(v)
            else:
                if g: out.append(sum(g) / len(g))
                g = [v]
        if g: out.append(sum(g) / len(g))
        return sorted(out)
    R = GLASS[lv] + OPEN[lv] + [r[1:] for r in RECTS[lv]] + CLEAR[lv]
    ways = [(x - (h if j else 2.4), y - (h if i else 2.4), x + (h if j else 2.4), y + (h if i else 2.4)) for _, x, y, h, i, j in EXITS] if lv == 1 else []
    fit = lambda L: L                                 # named edges closer than .25 pt become one
    own = lambda k: [round(r[q], 2) for r in R for q in (k, k + 2)] + [round(w[q], 2) for w in ways for q in (k, k + 2)]
    def join(L):
        o = []
        for v in sorted(L):
            if not o or v - o[-1] > .3: o.append(v)
        return o
    ox, oy = join(own(0)), join(own(1)); gx, gy = lines(xs, ox), lines(ys, oy); near = lambda L, v: min(L, key=lambda q: abs(q - v))
    W, H = len(gx) - 1, len(gy) - 1; I = cv2.integral(ink); px = lambda v, o: int(round((v - o) * K)); g = np.full((H, W), '.', '<U1')
    for j in range(H):
        for i in range(W):
            a0, b0, a1, b1 = px(gx[i], X0), px(gy[j], Y0), px(gx[i + 1], X0), px(gy[j + 1], Y0)
            if I[b1, a1] - I[b0, a1] - I[b1, a0] + I[b0, a0] > .45 * (a1 - a0) * (b1 - b0): g[j, i] = '#'
    def fill(r, c, on=None):
        i0, j0, i1, j1 = gx.index(near(gx, r[0])), gy.index(near(gy, r[1])), gx.index(near(gx, r[2])), gy.index(near(gy, r[3])); s = g[j0:j1, i0:i1]
        s[...] = c if on is None else np.where(np.isin(s, list(on)), c, s)
    for r in CLEAR[lv]: fill(r, '.')
    for r in SOLID[lv]: fill(r, '#')
    for r in GLASS[lv]: fill(r, 'G')
    # gaps where a shut door hangs: solid, the door is put on the face
    for x, y, i, j, n, _ in SHUT[lv]: fill_gap(g, gx, gy, x, y, i, j)
    for x, y, i, j in LIFTS[lv]: fill_gap(g, gx, gy, x, y, i, j)
    for r in OPEN[lv]: fill(r, 'D')
    if lv == 1:
        for r in LOW: fill(r, 'g', 'G'); fill(r, 'd', 'D')
    for n, x, y, h, i, j in (EXITS if lv == 1 else []):
        fill((x - (h if j else 1), y - (h if i else 1), x + (h if j else 1), y + (h if i else 1)), 'X')
    # the jambs: slits up to 1.4 pt between an opening and the wall beside it
    for A, e in ((g, gx), (g.T, gy)):
        for r in A:
            i = 0
            while i < len(r):
                if r[i] != '.': i += 1; continue
                k = i
                while k < len(r) and r[k] == '.': k += 1
                if i and k < len(r) and e[k] - e[i] < 1.4 and (r[i - 1] in 'GDXgd' or r[k] in 'GDXgd'): r[i:k] = '#'
                i = k
    # flood each room
    at = lambda x, y: (max(k for k in range(H) if gy[k] <= y), max(k for k in range(W) if gx[k] <= x))
    for c, x, y in SEEDS[lv]:
        q = [at(x, y)]; came = {q[0]: None}
        if g[q[0]] != '.': print('level', lv, 'seed', c, x, y, 'is on', g[q[0]])
        for j, i in q:                                # nearest first, so that a leak can be traced back to the hole
            if j in (0, H - 1) or i in (0, W - 1):
                s, way = (j, i), []
                while s: way.append((round(gx[s[1]], 1), round(gy[s[0]], 1))); s = came[s]
                print(f'level {lv}: room {c} at {x},{y} is open to the page: {way[::-1][::3]}'); break
            if g[j, i] != '.': continue
            g[j, i] = c
            for t in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if t not in came and g[t] == '.': came[t] = (j, i); q.append(t)
    for r in RECTS[lv]: fill(r[1:], r[0], 't' if r[0] == 'T' else 'cepl')
    # slits narrower than .2 m between a wall and a line beside it
    for _ in range(3):
        for j in range(1, H - 1):
            for i in range(1, W - 1):
                if g[j, i] in '#.GDXgd': continue
                for a, b, s in ((g[j, i - 1], g[j, i + 1], (gx[i + 1] - gx[i]) * KX), (g[j - 1, i], g[j + 1, i], (gy[j + 1] - gy[j]) * KZ)):
                    if a in '#.' and b in '#.' and s < .2: g[j, i] = '#'
    if show:
        b = np.frombuffer((q := p.get_pixmap(matrix=__import__('fitz').Matrix(3, 3), clip=(X0, Y0, X1, Y1))).samples, np.uint8).reshape(q.h, q.w, 3)[:, :, ::-1].copy(); o = b.copy()
        C = {'#': (0, 0, 200), 'G': (255, 160, 0), 'D': (0, 200, 0), 'X': (0, 120, 0), 'c': (170, 230, 230), 'l': (230, 210, 120), 'a': (150, 200, 255), 'o': (200, 170, 230), 'u': (230, 170, 200), 's': (190, 220, 190), 'v': (120, 255, 200), 'w': (120, 255, 200), 'g': (255, 160, 0), 'd': (0, 200, 0), 'i': (220, 150, 150), 'e': (160, 160, 255), 'p': (150, 220, 255), 'k': (200, 200, 200), 'b': (255, 200, 255), 't': (0, 255, 200), 'T': (120, 160, 255)}
        for j in range(H):
            for i in range(W):
                if g[j, i] != '.': cv2.rectangle(o, (int((gx[i] - X0) * 3), int((gy[j] - Y0) * 3)), (int((gx[i + 1] - X0) * 3) - 1, int((gy[j + 1] - Y0) * 3) - 1), C[g[j, i]], -1)
        cv2.imwrite(os.path.join(show, f'lib{lv}.png'), cv2.addWeighted(b, .4, o, .6, 0))
    sx, sy = SHIFT[lv]
    # only the lines between two different cells are needed
    kx = [0] + [i for i in range(1, W) if (g[:, i] != g[:, i - 1]).any()] + [W]; ky = [0] + [j for j in range(1, H) if (g[j] != g[j - 1]).any()] + [H]
    x_ = lambda v: round((v - sx - CX) * KX, 3); z_ = lambda v: round((v + -sy - CZ) * KZ, 3)
    return {'x': [x_(gx[i]) for i in kx], 'z': [z_(gy[j]) for j in ky], 'rows': [''.join(g[j, i] for i in kx[:-1]) for j in ky[:-1]]}, x_, z_


def fill_gap(g, gx, gy, x, y, i, j):
    """Close the opening that (x, y) lies in: along the wall to the next solid cells, through the thickness of the wall."""
    W, H = len(gx) - 1, len(gy) - 1; ci = max(k for k in range(W) if gx[k] <= x); cj = max(k for k in range(H) if gy[k] <= y)
    along = (0, 1) if j else (1, 0); reach = lambda a, b: abs(gx[min(max(b, 0), W)] - gx[a]) if j else abs(gy[min(max(b, 0), H)] - gy[a])
    lines = range(max(0, cj - 14), min(H, cj + 15)) if j else range(max(0, ci - 14), min(W, ci + 15)); c = ci if j else cj; n = W if j else H; mid = y if j else x
    n_ = 0
    for k in lines:
        e = gy if j else gx
        if min(abs(e[k] - mid), abs(e[k + 1] - mid)) > 1.7 : continue
        s = g[k, :] if j else g[:, k]
        if s[c] != '.': continue
        a = b = c
        while a > 0 and s[a] == '.' and reach(c, a) < 10: a -= 1
        while b < n - 1 and s[b] == '.' and reach(c, b) < 10: b += 1
        if s[a] != '.' and s[b] != '.': s[a + 1:b] = '#'; n_ += 1
    if not n_ and g[cj, ci] != '#': print('no gap closed at', x, y)


def build(pdf, show=None):
    out = {'source': 'Design Development Submission, Stantec, May 16 2024, levels 1 to 8', 'at': AT, 'levels': {}}
    pods, desks, lounge, chairs, small, dining, window, rounds, cafe = furniture(); f = {1: dict(pods=pods, desks=desks, lounge=lounge, chairs=chairs, small=small, dining=dining, window=window), 8: dict(rounds=rounds, cafe=cafe)}
    for lv, page in ((1, 234), (8, 241)):
        L, x_, z_ = level(pdf, lv, page, show); P = lambda q: [x_(q[0]), z_(q[1]), *q[2:]]
        L['shut'] = [P(q) for q in SHUT[lv]]; L['lifts'] = [P(q) for q in LIFTS[lv]]; L['round'] = [[x_(x), z_(y), round(r * KX, 2)] for x, y, r in ROUND[lv]]; L['put'] = {k: [P(q) for q in v] for k, v in f[lv].items()}
        rect = lambda r: [x_(r[0]), z_(r[1]), x_(r[2]), z_(r[3])]; L['glass'] = [rect(r) + [int(lv == 1 and r in LOW)] for r in GLASS[lv]]; L['open'] = [rect(r) + [int(lv == 1 and r in LOW)] for r in OPEN[lv]]
        if lv == 1: L['exits'] = [[n, x_(x), z_(y), i, j] for n, x, y, h, i, j in EXITS]
        out['levels'][lv] = L; print('level', lv, len(L['x']), 'x', len(L['z']))
    import library_upper; out['levels'].update(library_upper.build(pdf, show)); out['levels'] = {k: out['levels'][k] for k in sorted(out['levels'])}
    json.dump(out, open('data/walk/mary-john-gray-library.json', 'w'), separators=(',', ':')); return out


if __name__ == '__main__':
    build(*sys.argv[1:3])
