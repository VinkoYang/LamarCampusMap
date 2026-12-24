"""Present-day American car shapes for the 3D campus, modelled from numbers. Runs in Blender without a window:

  blender --background --factory-startup --python tools/build_cars.py -- [folder for test pictures]

Proportions follow the common size classes (full-size pickup, compact crossover, ...); no maker's design or badge is copied.
Run after tools/build_vehicles.py: these are added to data/walk/vehicles.bin + vehicles.json. Metres, X forward, Y up, Z right.
"""
import bpy, bmesh, sys, os, json, math, struct
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; PIC = A[0] if A else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'walk')
PAINT, GLASS, BLACK, METAL, HEAD, TAIL, FIX = range(7)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
SHOW = {PAINT: (.75, .06, .05), GLASS: (.02, .025, .03), BLACK: (.02,) * 3, METAL: (.5,) * 3, HEAD: (.9, .9, .85), TAIL: (.5, .01, .01)}
mats = {}
def mat(part, col=(1, 1, 1)):
    k = (part, col)
    if k not in mats: m = bpy.data.materials.new('m%d' % len(mats)); m['part'] = part; m['col'] = list(col); m.diffuse_color = (*SHOW.get(part, col), 1); mats[k] = m
    return mats[k]
ORDER = [mat(p) for p in range(6)] + [mat(FIX, (.10, .10, .105)), mat(FIX, (.75, .77, .8)), mat(FIX, (.9, .35, .03))]      # 6 grey plastic, 7 plate, 8 amber
PLAST, PLATE, AMBER = 6, 7, 8

def smoothline(pts, xs, s):
    pts = sorted(pts); g = np.linspace(pts[0][0] - 1, pts[-1][0] + 1, 1600); y = np.interp(g, [p[0] for p in pts], [p[1] for p in pts]); d = g[1] - g[0]
    if s > 0: k = np.exp(-.5 * (np.arange(-120, 121) * d / s) ** 2); y = np.convolve(np.pad(y, 120, mode='edge'), k / k.sum(), 'valid')
    return np.interp(xs, g, y)

class Car:
    def __init__(s, M, d):
        s.M = M; s.d = d; s.bm = bmesh.new(); L, W = M['L'], M['W']; s.x0, s.x1 = -L / 2, L / 2; s.fx = s.x1 - M['fo']; s.rx = s.fx - M['wb']; s.r = M['r']; s.body(); s.cut(); s.house(); s.tree = BVHTree.FromBMesh(s.bm); s.dress(); s.wheels()
    def loft(s, rows, m):
        V = [[s.bm.verts.new(p) for p in r] for r in rows]; F = []
        for a, b in zip(V, V[1:]):
            for i in range(len(a) - 1): F.append(s.bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])))
        F += [s.bm.faces.new(V[0]), s.bm.faces.new(V[-1][::-1])]
        for f in F: f.material_index = m
        bmesh.ops.recalc_face_normals(s.bm, faces=F); return F
    def body(s):
        M, W = s.M, s.M['W'] / 2; n = (46, 18, 9)[s.d]; e = M.get('corner', .42); q = np.linspace(-1, 1, n); xs = np.sign(q) * (1 - (1 - np.abs(q)) ** 1.35) * s.x1
        T = smoothline([(s.x1 - a, z) for a, z in M['top']], xs, M.get('soft', .05)); lo = M['gc']; B = smoothline([(s.x1, lo + M.get('chin', .06)), (s.x1 - .35, lo), (s.x0 + .4, lo), (s.x0, lo + .16)], xs, .05); rows = []
        for x, t, b in zip(xs, T, B):
            f = max(0, 1 - (s.x1 - x) / e); r = max(0, 1 - (x - s.x0) / (e * .7)); w = W * (1 - M.get('nose', .20) * f ** 2.2 - .13 * r ** 2.4); t -= .05 * f ** 5 + .03 * r ** 5; h = t - b; k = M.get('waist', .02)
            sec = [(0, b), (w - .10, b), (w - .02, b + .09), (w, b + h * .42), (w - k, b + h * .60), (w - .004, t - .13), (w - .03, t - .04), (w - .12, t), (w * .5, t + M.get('crown', .03) * .8), (0, t + M.get('crown', .03))]
            rows.append([(x, y, z) for y, z in sec] + [(x, -y, z) for y, z in sec[-2:0:-1]])
        rows = [r + [r[0]] for r in rows]; V = []
        for r in rows: v = [s.bm.verts.new(p) for p in r[:-1]]; V.append(v + [v[0]])
        F = []
        for a, b in zip(V, V[1:]):
            for i in range(len(a) - 1): F.append(s.bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])))
        F += [s.bm.faces.new(V[0][:-1]), s.bm.faces.new(V[-1][:-1])]; bmesh.ops.recalc_face_normals(s.bm, faces=F)
    def boolean(s, parts):
        def ob(bm, n):
            me = bpy.data.meshes.new(n); bm.to_mesh(me); o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o)
            for m in ORDER: me.materials.append(m)
            return o
        a = ob(s.bm, 'a')
        for i, c in enumerate(parts):
            for f in c.faces: f.material_index = BLACK
            b = ob(c, 'b%d' % i); m = a.modifiers.new('x%d' % i, 'BOOLEAN'); m.object = b; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
        me = bpy.data.meshes.new_from_object(a.evaluated_get(bpy.context.evaluated_depsgraph_get())); s.bm = bmesh.new(); s.bm.from_mesh(me)
        for o in list(bpy.data.objects):
            if o.name[0] in 'ab' and not o.name.startswith('out'): bpy.data.objects.remove(o)
    def cyl(s, x, y, z, r, w, seg): bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=seg, radius1=r, radius2=r, depth=w, cap_ends=True); bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts); return bm
    def cut(s):
        M, W = s.M, s.M['W'] / 2
        if s.d == 2: return
        C = [s.cyl(x, q * (W - .10), s.r + .02, s.r + M.get('gap', .06), .44, (24, 14)[s.d]) for x in (s.fx, s.rx) for q in (1, -1)]
        if 'bed' in M:
            a, b, z = M['bed']; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(b - a, M['W'] - .22, 1), verts=bm.verts); bmesh.ops.translate(bm, vec=(s.x1 - (a + b) / 2, 0, z + .5), verts=bm.verts); C.append(bm)
        s.boolean(C)
    def house(s):
        M, W = s.M, s.M['W'] / 2; a0, a1, b1, b0 = [s.x1 - v for v in M['cab']]; Zb, H = M['belt'], M['H']; n = (30, 12, 6)[s.d]; ti = M.get('tuck', .17)
        xs = np.linspace(b0, a0, n); xs = np.unique(np.concatenate([xs, [a1, b1, (a0 + a1) / 2]])) if s.d else np.unique(np.concatenate([xs, np.linspace(b1, a1, 8), np.linspace(a1, a0, 8)]))
        G = smoothline([(b0, Zb), (b1, H - M.get('rake', .05)), ((a1 + b1) / 2, H), (a1, H - .03), (a0, Zb)], xs, .0 if s.d == 2 else M.get('softroof', .09)); G[0] = G[-1] = Zb + .005; w0 = W - M.get('inset', .07); hh = H - Zb; F = []; V = []
        for x, g in zip(xs, G):
            h = max(.004, g - Zb); e = min(1, h / .10); nar = .06 * max(0, (x - (a1 + b1) / 2) / (a0 - b0)) + .06 * max(0, ((a1 + b1) / 2 - x) / (a0 - b0)); y = lambda z: w0 - nar - ti * (z / hh)
            sec = [(y(0), Zb - .10), (y(0), Zb), (y(h * .5), Zb + h * .5), (y(h - .07 * e), Zb + h - .07 * e), (y(h) - .035 * e, Zb + h - .015 * e), (y(h) - .14 * e, Zb + h), (0, Zb + h + .02 * e)]
            V.append([s.bm.verts.new((x, p, z)) for p, z in sec] + [s.bm.verts.new((x, -p, z)) for p, z in sec[-2::-1]])
        for a, b in zip(V, V[1:]):
            for i in range(len(a) - 1): F.append(s.bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])))
        F += [s.bm.faces.new(V[0]), s.bm.faces.new(V[-1])]; bmesh.ops.recalc_face_normals(s.bm, faces=F); roof = GLASS if M.get('glassroof') else PAINT
        for f in F:
            c = f.calc_center_median(); f.normal_update(); top = float(np.interp(c.x, xs, G)); mid = b1 - .06 < c.x < a1 + .02
            f.material_index = (roof if f.normal.z > .8 else PAINT) if mid and (f.normal.z > .55 or c.z > top - .055) else GLASS
        s.G = lambda x: float(np.interp(x, xs, G))
    # a patch laid on the surface: four corners seen from one side, projected straight on
    def patch(s, q, face, m, nu=4, nv=2, off=None, both=True):
        off = off or (.007, .016, .03)[s.d]; k = (1, .5, .25)[s.d]; nu, nv = max(1, round(nu * k)), max(1, round(nv * k)); L = 4
        for sy in ((1, -1) if both else (1,)):
            P = {}
            for i in range(nu + 1):
                for j in range(nv + 1):
                    u, v = i / nu, j / nv; a = [(1 - u) * (1 - v) * q[0][t] + u * (1 - v) * q[1][t] + u * v * q[2][t] + (1 - u) * v * q[3][t] for t in (0, 1)]
                    o, d = {'side': (Vector((a[0], sy * L, a[1])), Vector((0, -sy, 0))), 'front': (Vector((L + 2, sy * a[0], a[1])), Vector((-1, 0, 0))), 'back': (Vector((-L - 2, sy * a[0], a[1])), Vector((1, 0, 0))), 'top': (Vector((a[0], sy * a[1], L)), Vector((0, 0, -1)))}[face]
                    h = s.tree.ray_cast(o, d)
                    if h[0] is not None: nn = h[1] if h[1].dot(d) < 0 else -h[1]; P[i, j] = s.bm.verts.new(h[0] + (nn * .5 - d * .5) * off)
            for i in range(nu):
                for j in range(nv):
                    c = [P.get(t) for t in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
                    if None in c or max((p.co - r.co).length for p in c for r in c) > max(2.2 * max(math.dist(q[0], q[1]) / nu, math.dist(q[1], q[2]) / nv), .10): continue      # a cell that spans a step in the body
                    f = s.bm.faces.new(c); f.normal_update(); f.material_index = m
                    if f.normal.dot(d) > 0: f.normal_flip()
    def rect(s, x0, x1, z0, z1, *a, **k): s.patch(((x0, z0), (x1, z0), (x1, z1), (x0, z1)), *a, **k)
    def box(s, c, d, m, bev=.02, rz=0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=d, verts=bm.verts)
        if bev and s.d == 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ Matrix.Rotation(rz, 4, 'Z'), verts=bm.verts); s.take(bm, m)
    def take(s, bm, m):
        mp = {v: s.bm.verts.new(v.co) for v in bm.verts}
        for f in bm.faces: g = s.bm.faces.new([mp[v] for v in f.verts]); g.material_index = m if m is not None else f.material_index
        bm.free()
    def dress(s):
        M, W = s.M, s.M['W'] / 2; a0, a1, b1, b0 = [s.x1 - v for v in M['cab']]; Zb, H, gc = M['belt'], M['H'], M['gc']; d = s.d; R, S, F, K = s.rect, 'side', 'front', 'back'; boxy = M.get('boxy'); bed = 'bed' in M
        T = lambda x: float(smoothline([(s.x1 - a, z) for a, z in M['top']], [x], M.get('soft', .05))[0]); hz = M['lamp']; tz = M['tail']; zt = lambda x: s.G(x) - .06
        # pillars: the painted strips between the windows
        def pillar(xb, xt, w, m=PAINT): s.patch(((xb - w / 2, Zb + .02), (xb + w / 2, Zb + .02), (xt + w / 2, zt(xt) + .012), (xt - w / 2, zt(xt) + .012)), S, m, 1, 5)
        ap = [(a0 - .10 - (a0 - a1) * v, Zb + (s.G(a1) - Zb) * v) for v in (0, .5, .93)]
        s.patch(((ap[0][0] - .13, Zb + .02), (ap[0][0] + .06, Zb + .02), (ap[2][0] + .07, ap[2][1]), (ap[2][0] - .02, ap[2][1])), S, PAINT, 2, 6)
        if d < 2:
            for x in M['doors'][1:-1]: pillar(x - .02, x - .05, .11, BLACK)
        c = M.get('rearpillar', .16); s.patch(((b0 + (b1 - b0) * .10, Zb + .02), (b0 + (b1 - b0) * .10 + c * 1.6 + .1, Zb + .02), (b1 + c * .6, zt(b1 + .1)), (b1 - .05, zt(b1 - .03) - .02)), S, PAINT, 3, 5)
        if M.get('dpillar') and d < 2: pillar(M['dpillar'], M['dpillar'] - .03, .12)
        # the frame of the windshield and the rear window
        if d == 0:
            for q0, q1, face in ((a0 - .03, a1 + .03, 'top'), (b0 + .04, b1 + .04, 'top')):
                w0, w1 = W - M.get('inset', .07) - .13, W - M.get('inset', .07) - M.get('tuck', .17) - .10
                if abs(q0 - q1) > .15: s.patch(((q0, w0 - .05), (q0, w0 + .06), (q1, w1 + .06), (q1, w1 - .03)), 'top', PAINT, 1, 6)
            for k in (.05, .55): s.patch(((a0 - .04, k), (a0 - .02, k), (a0 - .10, k + .5), (a0 - .12, k + .5)), 'top', BLACK, 1, 4, off=.014, both=False)
        # doors
        side = lambda x0, z0, x1, z1, m, w=.012, off=.004: s.patch(((x0 - w / 2, z0), (x0 + w / 2, z0), (x1 + w / 2, z1), (x1 - w / 2, z1)) if abs(z1 - z0) > abs(x1 - x0) else ((x0, z0 - w / 2), (x1, z1 - w / 2), (x1, z1 + w / 2), (x0, z0 + w / 2)), S, m, 1 if abs(z1 - z0) > abs(x1 - x0) else 8, 8 if abs(z1 - z0) > abs(x1 - x0) else 1, off=off)
        D = M['doors']; zl = gc + .13
        if d == 0:
            for x in D: side(x, zl, x, Zb - .01, BLACK)
            side(D[-1], zl, D[0], zl, BLACK)
            for x in D[1:]: R(x + .07, x + .25, Zb - .16, Zb - .125, S, METAL if M.get('chrome') else PAINT, 2, 1, off=.03); R(x + .05, x + .27, Zb - .175, Zb - .165, S, BLACK, 2, 1, off=.012)
            if M.get('slide'): side(D[-1] - .75, Zb - .19, D[-1], Zb - .19, BLACK, .02)
            side(b0 + .03, Zb + .008, a0 - .06, Zb + .008, METAL if M.get('chrome') else BLACK, .022, .006); s.patch(((a0 + .10, .12), (a0 + .13, .12), (a0 + .13, W - .16), (a0 + .10, W - .16)), 'top', BLACK, 1, 4)
            side(s.fx + s.r + .25, T(s.fx) - .16, s.fx + s.r + .24, T(s.fx) - .06, BLACK, .008)
            if 'hoodx' not in M: s.patch(((a0 + .1, W - .22), (a0 + .1, W - .208), (s.x1 - .22, W - .30), (s.x1 - .22, W - .312)), 'top', BLACK, 10, 1)
        # cladding round the wheels and along the sills
        if M.get('clad'):
            for x in (s.fx, s.rx):
                n = (14, 8, 5)[d]; r0, r1 = s.r + .05, s.r + .115
                for i in range(n): a, b = [math.radians(-8 + 196 * t / n) for t in (i, i + 1)]; P = lambda r, q: (x + math.cos(q) * r, max(gc + .02, s.r + .02 + math.sin(q) * r)); s.patch((P(r0, a), P(r1, a), P(r1, b), P(r0, b)), S, PLAST, 1, 1, off=.018)
            R(s.rx + s.r + .1, s.fx - s.r - .1, gc + .09, gc + .22, S, PLAST, 8, 1, off=.014)
        # face
        g = M['grille']; gx = g.get('w', W * .62)
        if d < 2 or g.get('h', 0) > .2:
            if g.get('h'): R(0, gx, g['z'] - g['h'] / 2, g['z'] + g['h'] / 2, F, BLACK, 5, 2)
            if g.get('bars') and d == 0:
                for i in range(g['bars']): z = g['z'] - g['h'] / 2 + g['h'] * (i + .5) / g['bars']; R(0, gx - .03, z - g.get('bt', .012), z + g.get('bt', .012), F, METAL if M.get('chrome') else PLAST, 5, 1, off=.03)
            if g.get('slots') and d == 0:
                for i in range(g['slots']): y = (i - (g['slots'] - 1) / 2) * gx * 2 / g['slots']; s.rect(y - .024, y + .024, g['z'] - g['h'] / 2, g['z'] + g['h'] / 2, F, BLACK, 1, 2, both=False)
            if g.get('frame') and d == 0:
                for z in (-1, 1): R(0, gx + .02, g['z'] + z * g['h'] / 2 - .015, g['z'] + z * g['h'] / 2 + .015, F, METAL, 5, 1, off=.035)
            R(0, W * M.get('mouth', .6), gc + .09, gc + .22, F, BLACK, 5, 1)
        lh, lw = M.get('lh', .11), M.get('lw', .36); yo = W * (1 - M.get('nose', .20) * .92)
        if M.get('round'):
            n = (12, 8, 6)[d]
            for q in (1, -1):
                bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=n, radius=.10); f = bm.faces[:][0]; bmesh.ops.transform(bm, matrix=Matrix.Translation((s.x1 + .02, q * W * .60, hz)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=bm.verts); f.normal_update()
                if f.normal.x < 0: f.normal_flip()
                s.take(bm, HEAD)
            s.box((s.x1 + .06, 0, gc + .16), (.16, W * 1.72, .16), BLACK, .03)
        else:
            s.patch(((yo - lw, hz - lh / 2), (yo + .10, hz - lh * .3), (yo + .16, hz + lh * .62), (yo - lw + .05, hz + lh * .45)), F, BLACK, 9, 2, off=(.013, .024, .04)[d]); s.patch(((yo - lw + .04, hz - lh * .30), (yo + .02, hz - lh * .12), (yo + .06, hz + lh * .42), (yo - lw + .08, hz + lh * .28)), F, HEAD, 9, 2, off=(.022, .035, .05)[d])
            if d == 0: s.rect(s.x1 - .52, s.x1 - .20, hz - lh * .15, hz + lh * .5, S, HEAD, 6, 3, off=.02)
        if d == 0: R(yo - .16, yo - .06, gc + .20, gc + .26, F, HEAD, 1, 1)
        s.rect(-.155, .155, gc + .25, gc + .40, F, PLATE, 1, 1, both=False, off=.02) if d == 0 else None
        # tail
        th, tw = M.get('th', .16), M.get('tw', .34); yb = W * .87
        if M.get('tallTail'): R(yb - .16, yb + .06, tz - th / 2, tz + th / 2, K, TAIL, 4, 5, off=(.02, .03, .045)[d]); s.rect(s.x0 + .02, s.x0 + .13, tz - th / 2, tz + th / 2, S, TAIL, 3, 5, off=(.02, .03, .045)[d])
        else: s.patch(((yb - tw, tz - th * .35), (yb + .06, tz - th / 2), (yb + .10, tz + th / 2), (yb - tw, tz + th * .4)), K, TAIL, 9, 3, off=(.02, .03, .045)[d]); s.rect(s.x0 + .05, s.x0 + .36, tz - th * .35, tz + th * .4, S, TAIL, 7, 3, off=(.02, .03, .045)[d])
        if M.get('bar') and d < 2: R(0, yb - tw + .02, tz - .025, tz + .025, K, TAIL, 4, 1)
        if d == 0:
            s.rect(-.155, .155, M['plate'] - .075, M['plate'] + .075, K, PLATE, 1, 1, both=False, off=.02); R(0, yb - .1, gc + .17, gc + .28, K, PLAST, 4, 1)
            if not bed: s.patch(((yb - .14, gc + .34), (yb - .13, gc + .34), (yb - .13, Zb - .05), (yb - .14, Zb - .05)), K, BLACK, 1, 6)
            else: R(0, yb - .06, gc + .40, gc + .41, K, BLACK, 4, 1); s.patch(((yb - .07, gc + .40), (yb - .058, gc + .40), (yb - .058, 1.2), (yb - .07, 1.2)), K, BLACK, 1, 5); s.rect(-.12, .12, T(s.x0 + .1) - .17, T(s.x0 + .1) - .11, K, BLACK, 1, 1, both=False)
        if bed: s.box((s.x0 - .03, 0, gc + .14), (.20, W * 1.80, .20), METAL if M.get('chrome') else PLAST, .04)
        if M.get('bumper'): s.box((s.x1 - .06, 0, gc + .16), (.24, W * 1.66, .25), METAL if M.get('chrome') else PLAST, .05)
        if M.get('spoiler') and d < 2: s.box((b1 - .02, 0, H - M.get('rake', .05) - .03), (.26, W * 1.16, .04), PAINT, .012)
        if M.get('lip') and d < 2: s.box((s.x0 + .10, 0, T(s.x0 + .1) + .028), (.13, W * 1.42, .05), PAINT, .012)
        if M.get('rails') and d < 2:
            for q in (1, -1): y = q * (W - M.get('inset', .07) - M.get('tuck', .17) - .08); s.box(((a1 + b1) / 2 - .05, y, H + .045), ((a1 - b1) * .86, .035, .03), BLACK if not M.get('chrome') else METAL, .01); [s.box((x, y, H + .015), (.10, .035, .05), BLACK, .01) for x in (a1 - .3, b1 + .25)]
        if M.get('spare'):
            s.take(s.cyl(0, 0, 0, s.r * .92, .22, (24, 12, 8)[d]), BLACK); vs = s.bm.verts[:]; k = (24, 12, 8)[d] * 2; bmesh.ops.transform(s.bm, matrix=Matrix.Translation((s.x0 - .11, .12, 1.02)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'), verts=vs[-k:])
            if d == 0: s.take(s.cyl(0, 0, 0, s.r * .5, .24, 16), PLAST); vs = s.bm.verts[:]; bmesh.ops.transform(s.bm, matrix=Matrix.Translation((s.x0 - .12, .12, 1.02)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'), verts=vs[-32:])
        if M.get('flares'):
            for x in (s.fx, s.rx):
                for q in (1, -1): s.box((x, q * (W + .03), s.r * 2 + .10), (s.r * 2.1, .26, .05), BLACK, .02); [s.box((x + e * (s.r + .13), q * (W + .03), s.r * 1.78), (.05, .26, .24), BLACK, .015) for e in (1, -1)] if d < 2 else None
        # mirrors
        if d < 2:
            big = M.get('mirror', 1)
            for q in (1, -1): s.box((a0 - .30, q * (W + .09), Zb + .07 * big), (.10, .20, .13 * big), PAINT if big == 1 else BLACK, .035); s.box((a0 - .30, q * (W - .02), Zb + .03), (.05, .12, .03), BLACK, 0)
        # ladder rack for the work van
        if M.get('rack') and d < 2:
            for x in (a1 - .3, (a1 + b1) / 2, b1 + .3): s.box((x, 0, H + .10), (.05, W * 1.6, .04), METAL, 0)
    def wheels(s):
        M, W, r = s.M, s.M['W'] / 2, s.r; seg = (26, 14, 8)[s.d]; ro = M.get('rim', .66) * r; out = W - M.get('tuckin', .015) + (.08 if M.get('flares') else 0); s.C = [[s.fx, r, r], [s.rx, r, r]]
        for x in (s.fx, s.rx):
            for q in (1, -1):
                def ring(R, y, n=seg, a0=0): return [s.bm.verts.new((x + math.cos(a0 + a * math.tau / n) * R, q * y, r + math.sin(a0 + a * math.tau / n) * R)) for a in range(n)]
                def strip(a, b, m):
                    for i in range(len(a)):
                        f = s.bm.faces.new((a[i], b[i], b[(i + 1) % len(a)], a[(i + 1) % len(a)])[::q]); f.material_index = m
                prof = [(r * .98, out - .24, BLACK), (r, out - .2, BLACK), (r, out - .035, BLACK), (r * .955, out - .008, BLACK), (ro + .012, out, BLACK), (ro, out - .008, METAL), (ro * .93, out - .05, BLACK)] if s.d == 0 else [(r, out - .22, BLACK), (r, out - .02, BLACK), (ro, out, BLACK)]
                P = [ring(p[0], p[1]) for p in prof]
                for i in range(len(P) - 1): strip(P[i], P[i + 1], prof[i + 1][2])
                f = s.bm.faces.new(P[-1][::q]); f.normal_update(); f.material_index = BLACK if s.d == 0 else METAL if s.d == 1 else PLAST
                if f.normal.y * q < 0: f.normal_flip()
                if s.d == 1:
                    n = M.get('spokes', 5)
                    for i in range(n): a = (i + .5) * math.tau / n; c = Vector((x + math.cos(a) * ro * .62, q * (out + .012), r + math.sin(a) * ro * .62)); u = Vector((math.cos(a), 0, math.sin(a))); t = Vector((-u.z, 0, u.x)); k = ro * .34 * 5 / n; g = s.bm.faces.new([s.bm.verts.new(c + u * e * ro * .26 + t * h * k * (1.2 if e > 0 else .4)) for e, h in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); g.normal_update(); g.material_index = BLACK; g.normal.y * q < 0 and g.normal_flip()
                if s.d: continue
                n = M.get('spokes', 5)
                for i in range(n):
                    for o in ((-.10, .10) if M.get('split') else (0,)):
                        a = i * math.tau / n; u = Vector((math.cos(a), 0, math.sin(a))); t = Vector((-u.z, 0, u.x)); c = Vector((x, 0, r)); w0, w1 = (.030, .020) if M.get('split') else (.045 * 5 / n + .01, .035 * 5 / n + .012); y0, y1 = q * (out - .012), q * (out - .014); I, O = c + u * ro * .12, c + u * ro * .97
                        v = [s.bm.verts.new(p) for p in (I + t * -w0 + Vector((0, y0, 0)), O + t * (o * ro * 2 - w1) + Vector((0, y1, 0)), O + t * (o * ro * 2 + w1) + Vector((0, y1, 0)), I + t * w0 + Vector((0, y0, 0)))]; b = [s.bm.verts.new(p.co + Vector((0, -q * .035, 0))) for p in v]; fs = [s.bm.faces.new(v)] + [s.bm.faces.new((v[j], v[(j + 1) % 4], b[(j + 1) % 4], b[j])) for j in range(4)]
                        for g in fs: g.normal_update(); g.material_index = METAL if not M.get('dark') else PLAST; g.calc_center_median()
                        if fs[0].normal.y * q < 0: [g.normal_flip() for g in fs]
                s.take(s.cyl(x, q * (out - .02), r, ro * .20, .035, 10), METAL if not M.get('dark') else PLAST)

base = dict(gc=.20, corner=.5)
SPEC = {
 'crossover': dict(L=4.62, W=1.87, H=1.69, wb=2.69, fo=.93, r=.36, belt=1.06, top=[(0, .72), (.05, .90), (.14, .97), (1.15, 1.06), (4.35, 1.10), (4.62, 1.04)], cab=(1.08, 1.92, 4.05, 4.50), rake=.10, doors=(1.42, 2.45, 3.42), clad=1, rails=1, spoiler=1, grille=dict(z=.70, h=.24, w=.50, bars=4), lamp=.86, tail=.98, plate=.80, spokes=5, split=1, gc=.22),
 'threerow': dict(L=5.02, W=1.98, H=1.77, wb=2.95, fo=.95, r=.385, belt=1.12, top=[(0, .80), (.04, .98), (.14, 1.05), (1.2, 1.12), (4.8, 1.15), (5.02, 1.08)], cab=(1.12, 1.95, 4.62, 4.93), rake=.07, doors=(1.42, 2.52, 3.55), dp=4.05, rails=1, spoiler=1, chrome=1, grille=dict(z=.78, h=.32, w=.60, bars=5, frame=1), lamp=.95, tail=1.02, plate=.86, spokes=6, bar=1, gc=.21),
 'bigsuv': dict(L=5.36, W=2.06, H=1.92, wb=3.07, fo=.96, r=.41, belt=1.22, boxy=1, nose=.12, top=[(0, .95), (.03, 1.12), (.10, 1.17), (1.35, 1.22), (5.2, 1.24), (5.36, 1.2)], cab=(1.30, 1.98, 5.10, 5.30), rake=.03, tuck=.13, doors=(1.55, 2.68, 3.72), dp=4.30, rails=1, spoiler=1, chrome=1, crown=.05, grille=dict(z=.90, h=.40, w=.70, bars=4, frame=1), lamp=1.02, lh=.15, lw=.26, tail=1.18, th=.40, tallTail=1, plate=1.0, spokes=6, gc=.25, waist=.01),
 'fourbyfour': dict(L=4.60, W=1.80, H=1.85, wb=3.00, fo=.70, r=.42, belt=1.20, boxy=1, nose=.05, corner=.2, soft=.02, softroof=.03, crown=.02, top=[(0, 1.02), (.02, 1.14), (.08, 1.17), (1.25, 1.20), (4.5, 1.21), (4.60, 1.20)], cab=(1.42, 1.66, 4.40, 4.55), rake=.01, tuck=.09, inset=.05, doors=(1.72, 2.62, 3.42), dp=3.60, grille=dict(z=.93, h=.34, w=.38, slots=7), round=1, lamp=.96, tail=1.0, th=.24, tallTail=1, plate=.72, spokes=8, dark=1, rim=.52, gap=.13, flares=1, spare=1, mirror=1.3, gc=.36, chin=.12, waist=.0),
 'fullpickup': dict(L=5.90, W=2.03, H=1.96, wb=3.70, fo=.95, r=.415, belt=1.28, boxy=1, nose=.10, corner=.32, soft=.03, top=[(0, 1.02), (.03, 1.18), (.12, 1.23), (1.45, 1.28), (3.98, 1.30), (4.05, 1.38), (5.90, 1.38)], cab=(1.35, 2.08, 3.72, 3.98), rake=.04, tuck=.14, softroof=.06, doors=(1.62, 2.72, 3.72), rearpillar=.06, bed=(4.16, 5.80, .92), chrome=1, bumper=1, crown=.05, grille=dict(z=.96, h=.42, w=.66, bars=3, bt=.02, frame=1), lamp=1.05, lh=.22, lw=.22, tail=1.14, th=.42, tallTail=1, plate=.62, spokes=6, mirror=1.7, gc=.30, gap=.08, waist=.012),
 'midpickup': dict(L=5.40, W=1.91, H=1.81, wb=3.35, fo=.93, r=.39, belt=1.17, boxy=1, nose=.14, corner=.4, top=[(0, .90), (.04, 1.05), (.15, 1.12), (1.38, 1.17), (3.72, 1.19), (3.79, 1.26), (5.40, 1.27)], cab=(1.28, 2.05, 3.46, 3.74), rake=.05, tuck=.15, softroof=.07, doors=(1.58, 2.58, 3.50), rearpillar=.08, bed=(3.90, 5.30, .86), clad=1, dark=1, crown=.05, grille=dict(z=.86, h=.34, w=.52, bars=2, bt=.018), lamp=.98, lh=.14, lw=.28, tail=1.05, th=.34, tallTail=1, plate=.60, spokes=6, mirror=1.3, gc=.30, gap=.09),
 'midsedan': dict(L=4.92, W=1.84, H=1.45, wb=2.83, fo=1.00, r=.335, belt=.94, top=[(0, .62), (.05, .74), (.20, .82), (1.35, .93), (3.9, .97), (4.75, .99), (4.92, .92)], cab=(1.30, 2.25, 3.40, 4.40), rake=.06, doors=(1.60, 2.66, 3.62), rearpillar=.20, grille=dict(z=.48, h=.18, w=.62, bars=3), lamp=.70, lh=.10, lw=.46, tail=.86, th=.13, tw=.42, bar=1, plate=.66, spokes=5, split=1, gc=.15, mouth=.3),
 'compact': dict(L=4.66, W=1.80, H=1.42, wb=2.73, fo=.93, r=.325, belt=.92, top=[(0, .62), (.05, .73), (.20, .80), (1.25, .91), (3.7, .96), (4.50, 1.0), (4.66, .93)], cab=(1.18, 2.10, 3.20, 4.28), rake=.05, doors=(1.48, 2.50, 3.42), rearpillar=.18, lip=1, grille=dict(z=.56, h=.12, w=.56, bars=2), lamp=.68, lh=.10, lw=.38, tail=.84, th=.13, tw=.36, plate=.62, spokes=10, dark=1, gc=.15),
 'evsedan': dict(L=4.72, W=1.85, H=1.44, wb=2.88, fo=.84, r=.34, belt=.93, top=[(0, .56), (.06, .68), (.25, .78), (1.05, .90), (3.9, .97), (4.60, 1.0), (4.72, .95)], cab=(.98, 2.02, 3.10, 4.42), rake=.05, softroof=.14, doors=(1.42, 2.46, 3.42), rearpillar=.14, glassroof=1, grille=dict(z=.5), lamp=.68, lh=.09, lw=.30, tail=.88, th=.15, tw=.38, plate=.72, spokes=5, dark=1, gc=.14, mouth=.55),
 'evcross': dict(L=4.76, W=1.92, H=1.62, wb=2.89, fo=.88, r=.36, belt=1.02, top=[(0, .64), (.06, .78), (.25, .88), (1.05, 1.0), (4.0, 1.08), (4.60, 1.10), (4.76, 1.04)], cab=(.98, 2.02, 3.50, 4.62), rake=.06, softroof=.14, doors=(1.42, 2.48, 3.50), rearpillar=.14, glassroof=1, clad=1, grille=dict(z=.5), lamp=.78, lh=.09, lw=.30, tail=.98, th=.15, tw=.38, bar=1, plate=.80, spokes=5, split=1, dark=1, gc=.17, mouth=.55),
 'muscle': dict(L=4.80, W=1.92, H=1.38, wb=2.72, fo=.90, r=.35, belt=.95, nose=.13, top=[(0, .66), (.04, .80), (.14, .86), (1.7, .96), (3.8, 1.0), (4.70, 1.02), (4.80, .96)], cab=(1.68, 2.45, 3.25, 4.35), rake=.05, doors=(1.95, 3.28), rearpillar=.30, lip=1, crown=.06, grille=dict(z=.68, h=.20, w=.62, bars=2), lamp=.74, lh=.09, lw=.24, tail=.86, th=.16, tw=.44, plate=.60, spokes=5, split=1, dark=1, rim=.70, gc=.14, waist=.035),
 'minivan': dict(L=5.18, W=1.99, H=1.75, wb=3.03, fo=.98, r=.36, belt=1.06, top=[(0, .70), (.05, .86), (.20, .95), (.95, 1.06), (4.95, 1.10), (5.18, 1.04)], cab=(.88, 1.95, 4.72, 5.05), rake=.07, doors=(1.55, 2.58, 3.72), dp=4.0, slide=1, rails=1, spoiler=1, chrome=1, grille=dict(z=.70, h=.22, w=.60, bars=4), lamp=.86, lw=.44, tail=1.04, th=.20, plate=.84, spokes=10, gc=.17),
 'workvan': dict(L=5.60, W=2.06, H=2.45, wb=3.45, fo=1.00, r=.36, belt=1.22, boxy=1, nose=.16, top=[(0, .84), (.05, 1.0), (.18, 1.10), (.95, 1.22), (5.55, 1.24), (5.60, 1.22)], cab=(.88, 1.70, 5.50, 5.57), rake=.02, tuck=.12, inset=.04, softroof=.05, doors=(1.42, 2.42, 3.55), slide=1, panel=2.50, rack=1, clad=1, dark=1, grille=dict(z=.80, h=.26, w=.62, bars=3), lamp=.98, lh=.20, lw=.26, tail=1.05, th=.50, tallTail=1, plate=.74, spokes=8, mirror=1.9, gc=.24),
}
def smooth(me, deg):
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(deg))
MODELS = {}
for name, q in SPEC.items():
    M = {**base, **q}; x1 = M['L'] / 2; M['doors'] = [x1 - v for v in M['doors']]
    if 'dp' in M: M['dpillar'] = x1 - M['dp']
    lods = []
    for d in range(3):
        c = Car(M, d)
        if 'panel' in M:      # cargo body: no windows behind the front doors
            for f in c.bm.faces:
                p = f.calc_center_median()
                if f.material_index == GLASS and p.x < x1 - M['panel']: f.material_index = PAINT
        bmesh.ops.triangulate(c.bm, faces=c.bm.faces); me = bpy.data.meshes.new(name); c.bm.to_mesh(me); o = bpy.data.objects.new('out_%s%d' % (name, d), me); bpy.context.collection.objects.link(o)
        for m in ORDER: me.materials.append(m)
        smooth(me, (34, 44, 50)[d])
        if d < 2: w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me2
        lods.append(o)
    MODELS[name] = dict(lods=lods, wheels=[[round(v, 3) for v in w] for w in c.C], half=[round(M['L'] / 2, 2), round(M['W'] / 2, 2)])

# ---------- write: old shapes stay, these are added behind them ----------
head = json.load(open(os.path.join(OUT, 'vehicles.json'))); old = open(os.path.join(OUT, 'vehicles.bin'), 'rb').read(); blob = bytearray()
for k in list(head):
    if k in SPEC or k in ('sedan', 'suv', 'pickup', 'van', 'hatch', 'coupe'): del head[k]; continue
    for l in head[k]['lods']:
        while len(blob) % 4: blob.append(0)
        at = len(blob); blob += old[l['at']:l['at'] + l['v'] * 16 + l['i'] * 2]; l['at'] = at
for name, M in MODELS.items():
    H = head[name] = dict(half=M['half'], wheels=M['wheels'], lods=[])
    for o in M['lods']:
        me = o.data; me.calc_loop_triangles(); nm = me.corner_normals; seen, V, I = {}, [], []
        for t in me.loop_triangles:
            if t.area < 1e-7: continue
            m = me.materials[t.material_index]; part = m['part']; col = tuple(min(255, round((c ** (1 / 2.2)) * 255)) for c in m['col']); w = 0
            P = [me.vertices[me.loops[li].vertex_index].co for li in t.loops]
            for k, (cx, cz, r) in enumerate(M['wheels']):
                if part != PAINT and all(math.hypot(p.x - cx, p.z - cz) < r * 1.004 and abs(p.y) > M['half'][1] - .30 for p in P): w = k + 1
            for li, p in zip(t.loops, P):
                n = nm[li].vector; key = (round(p.x * 1000), round(p.z * 1000), round(-p.y * 1000), round(n.x * 120), round(n.z * 120), round(-n.y * 120), part, w, *col)
                if key not in seen: seen[key] = len(V); V.append(key)
                I.append(seen[key])
        while len(blob) % 4: blob.append(0)
        H['lods'].append(dict(at=len(blob), v=len(V), i=len(I)))
        for k in V: blob += struct.pack('<4h', k[0], k[1], k[2], 0)
        for k in V: blob += struct.pack('<4b', k[3], k[4], k[5], 0)
        for k in V: blob += struct.pack('<4B', *k[8:11], k[6] + 16 * k[7])
        blob += struct.pack('<%dH' % len(I), *I); assert len(V) < 65536
    print(name, [(l['v'], l['i'] // 3) for l in H['lods']], H['half'])
if not os.environ.get('DRY'): open(os.path.join(OUT, 'vehicles.bin'), 'wb').write(blob); json.dump(head, open(os.path.join(OUT, 'vehicles.json'), 'w'), separators=(',', ':'))
print('bytes', len(blob))

if PIC:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_shadows = True; sh.show_cavity = True; sh.studio_light = 'Default'; sh.background_type = 'VIEWPORT'; sh.background_color = (.6, .65, .7); sc.render.resolution_x = 1900; sc.render.resolution_y = 1200; sc.render.image_settings.file_format = 'JPEG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    def look(p, t, f): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f
    N = list(MODELS)
    for half, off in ((N[:6], 0), (N[6:], 0)):
        for n in N:
            for k, o in enumerate(MODELS[n]['lods']): o.hide_render = n not in half or k > 0
        for tag, rot in (('f', math.radians(-52)), ('b', math.radians(128))):
            for i, n in enumerate(half): o = MODELS[n]['lods'][0]; o.rotation_euler = (0, 0, rot); o.location = ((i % 3) * 6 - 6, -(i // 3) * 6.0, 0)
            look((0, -23, 7.5), (0, -3.2, .6), 44); sc.render.filepath = os.path.join(PIC, 'car_%s%d.jpg' % (tag, N.index(half[0]))); bpy.ops.render.render(write_still=True)
