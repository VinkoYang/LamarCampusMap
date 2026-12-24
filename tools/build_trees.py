"""Trees for the 3D walk: live oaks, other broadleaf trees and pines.
Twigs and leaves are pictures of Poly Haven models (CC0): searsia_lucida, tree_small_02, pine_sapling_small. Trunks and limbs are grown here (space colonisation), no survey of species.
Run: blender --background --factory-startup --python tools/build_trees.py -- <folder with the downloaded models> <folder for the pictures> [mesh]
Writes data/walk/trees_mesh.bin + trees_mesh.json; the picture sprays.png becomes data/walk/sprays.webp (see the end).
"""
import bpy, json, math, os, sys
import numpy as np
SRC, PIC = sys.argv[sys.argv.index('--') + 1:][:2]; ONLY = sys.argv[-1] == 'mesh'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'walk')

# ---------- pictures of twigs: 4 x 2 cells; the twig leaves the cell from the middle of its lower edge ----------
def sprays():
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 64; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 512
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception: pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.35; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.rotation_euler = (math.pi / 2, 0, 0)
    ball = {}
    def load(n):
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, n, n + '.gltf')); L = [o for o in set(bpy.data.objects) - before if o.type == 'MESH']
        for m in {m for o in L for m in o.data.materials}:      # outside a wavy ball the model is not drawn: cuts a twig out of a whole tree
            nt = m.node_tree; N = nt.nodes.new; K = nt.links.new; out = next(q for q in nt.nodes if q.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket; g, d, noi, ad, lt, tr, mx = N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'), N('ShaderNodeTexNoise'), N('ShaderNodeMath'), N('ShaderNodeMath'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader')
            d.operation = 'DISTANCE'; d.inputs[1].default_value = (0, 0, 0); noi.inputs['Scale'].default_value = 5; ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .5; lt.operation = 'GREATER_THAN'; lt.inputs[1].default_value = 99; K(g.outputs['Position'], d.inputs[0]); K(g.outputs['Position'], noi.inputs[0]); K(noi.outputs[0], ad.inputs[0]); K(d.outputs['Value'], ad.inputs[2]); K(ad.outputs[0], lt.inputs[0]); K(lt.outputs[0], mx.inputs[0]); K(src, mx.inputs[1]); K(tr.outputs[0], mx.inputs[2]); K(mx.outputs[0], out.inputs[0]); ball[m.name] = (d, lt)
        for o in L: o.hide_render = True
        return sorted(L, key=lambda o: o.name)
    A = load('searsia_lucida'); T = load('tree_small_02'); P = load('pine_sapling_small'); pick = lambda L, k: next(o for o in L if k in o.name)
    # object, turn about its axis, centre x, base z, width of the cell, ball (centre, radius)
    J = [(pick(A, '_c_'), 0, None, 0, 1.62, None), (pick(A, '_d_'), 1.2, None, 0, 1.45, None), (pick(A, '_e_'), 0, None, 0, 1.06, None), (pick(A, '_b_'), 2.2, None, 0, 1.95, None),
         (T[0], 3.3, (.35, 0, 3.75), 3.05, 1.40, .95), (T[0], 0, (.95, 0, 3.05), 2.5, 1.35, .86), (pick(P, '_b'), 0, None, .18, .90, None), (pick(P, '_c'), 1.6, None, .14, .86, None)]
    sheet = np.zeros((1024, 2048, 4), np.float32)
    for i, (o, turn, c, z0, W, R) in enumerate(J):
        for q in A + T + P: q.hide_render = q is not o
        o.location = (0, 0, 0); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, turn)
        for d, lt in ball.values(): lt.inputs[1].default_value = 99
        if R:
            for d, lt in ball.values(): d.inputs[1].default_value = c; lt.inputs[1].default_value = R
        cam.data.ortho_scale = W; cam.location = (c[0] if c else 0, -8, z0 + W / 2); f = os.path.join(PIC, f'spray{i}.png'); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f, check_existing=False); a = np.array(im.pixels[:], np.float32).reshape(512, 512, 4); sheet[(1 - i // 4) * 512:(2 - i // 4) * 512, i % 4 * 512:(i % 4 + 1) * 512] = a
    im = bpy.data.images.new('sheet', 2048, 1024, alpha=True); im.pixels = sheet.ravel(); im.filepath_raw = os.path.join(PIC, 'sprays.png'); im.file_format = 'PNG'; im.save()

# ---------- growing a tree: crown radius 1, y up, height H ----------
def grow(rng, H, fork, trunk_r, attract, primary, step=.055, near=.62, kill=.10, up=.10, lean=0.):
    pos, par = [], []
    def node(p, k): pos.append(np.array(p, float)); par.append(k); return len(pos) - 1
    k = node((0, 0, 0), -1); n = max(3, int(fork * H / step))
    for i in range(1, n + 1): u = i / n; k = node((0, fork * H * u, 0), k)
    forked = k
    for az, el, length, bend in primary:            # the big limbs leave the trunk first, then find their own way
        k, p, a, e = forked, pos[forked].copy(), az, el
        for _ in range(int(length / step)): p = p + step * np.array((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); k = node(p, k); a += rng.normal(0, .13); e += bend * step + rng.normal(0, .10)
    A = attract.copy(); alive = np.ones(len(A), bool)
    for _ in range(140):
        Q = np.array(pos); a = A[alive]
        if len(a) < 8: break
        D = np.linalg.norm(a[:, None] - Q[None], axis=2); D[:, :max(1, forked - 1)] = 9; j = D.argmin(1); d = D.min(1); far = d < near; idx = np.nonzero(alive)[0]
        if not far.any(): break
        new = 0
        for q in np.unique(j[far]):
            v = a[far & (j == q)] - Q[q]; v = (v / np.linalg.norm(v, axis=1)[:, None]).mean(0); v[1] += up; v += rng.normal(0, .16, 3); L = np.linalg.norm(v)
            if L < .05: continue
            c = Q[q] + v / L * step
            if min(np.linalg.norm(np.array(pos) - c, axis=1)) < step * .45: continue
            node(c, int(q)); new += 1
        Q = np.array(pos); alive[idx[np.linalg.norm(a[:, None] - Q[None], axis=2).min(1) < kill]] = False
        if not new: break
    P, par = np.array(pos), np.array(par); n = len(P); kids = [[] for _ in range(n)]
    for i in range(1, n): kids[par[i]].append(i)
    for _ in range(2):                              # take the corners off
        S = P.copy()
        for i in range(forked + 1, n):
            if kids[i]: S[i] = .5 * P[i] + .25 * P[par[i]] + .25 * P[max(kids[i], key=lambda q: len(kids[q]))]
        P = S
    w = np.zeros(n)
    for i in range(n - 1, -1, -1): w[i] = (sum(w[c] ** 2.35 for c in kids[i]) or 1) ** (1 / 2.35)
    r = w / w[forked] * trunk_r * .80; tr = np.arange(forked + 1) / max(1, forked); r[:forked + 1] = trunk_r * (1.0 - .16 * tr + .62 * np.exp(-tr * 7.5)); r = np.maximum(r, .0022); return P, par, kids, r, forked

def wood(P, par, kids, r, rmin, skip, sides):       # tubes along each limb, thickest child first
    V, N, I, stack = [], [], [], [(0, None)]
    while stack:
        i, frm = stack.pop(); ch = [] if frm is None else [frm]; k = i
        while True:
            ch.append(k); nx = sorted([c for c in kids[k] if r[c] >= rmin], key=lambda c: -r[c])
            for c in nx[1:]: stack.append((c, k))
            if not nx: break
            k = nx[0]
        if len(ch) < 2: continue
        keep = ch[:2] + ch[2:-1][::skip] + [ch[-1]] if frm is not None else ch[::max(1, skip // 2)] + ([ch[-1]] if (len(ch) - 1) % max(1, skip // 2) else []); C = P[keep]; R = r[keep].copy()
        if frm is not None: R[0] = min(R[0], R[1] * 1.15)
        R[-1] *= .45; m = sides(R[min(1, len(R) - 1)]); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; u = np.cross(T[0], (0, 0, 1.) if abs(T[0][2]) < .9 else (1., 0, 0)); base = len(V)
        for q in range(len(C)):
            u = u - T[q] * u.dot(T[q]); u /= np.linalg.norm(u); v = np.cross(T[q], u)
            for s in range(m): f = 2 * math.pi * s / m; e = u * math.cos(f) + v * math.sin(f); V.append(C[q] + e * R[q]); N.append(e)
        for q in range(len(C) - 1):
            for s in range(m): a, b = base + q * m + s, base + q * m + (s + 1) % m; I += [a, b, a + m, b, b + m, a + m]
    return np.array(V), np.array(N), np.array(I)

def cards(rng, P, par, kids, r, n, size, cells, c0, rad, droop, forked):
    tip = np.array([i for i in range(forked + 2, len(P)) if r[i] < .016]); w = np.array([3. if not kids[i] else 1. for i in tip]); L = rng.choice(tip, n, replace=n > len(tip) * .8, p=w / w.sum()); out = []
    for i in L:
        d = P[i] - P[par[i]]; d /= np.linalg.norm(d) + 1e-9; o = (P[i] - c0) / rad; o /= np.linalg.norm(o) + 1e-9; d = d * .75 + o * .65 + rng.normal(0, .38, 3); d[1] = max(d[1], -.18) - droop * abs(o[0] + o[2]) * .3; d /= np.linalg.norm(d); s = size * rng.uniform(.72, 1.22); a = np.cross(d, o + rng.normal(0, .55, 3)); a /= np.linalg.norm(a) + 1e-9
        out.append((P[i] - d * s * .12 + rng.normal(0, .02, 3), d * s, a * s * .5 * rng.choice((1, -1)), cells[rng.integers(len(cells))]))
    return out

def leafmesh(rng, C, k, grow_, c0, rad):
    V, N, U, A = [], [], [], []
    for j, (b, d, a, cell) in enumerate(C[:k]):
        mid = b + d * .5; b = mid - d * .5 * grow_; d = d * grow_; a = a * grow_; bow = np.cross(d, a); bow *= .10 * np.linalg.norm(d) / (np.linalg.norm(bow) + 1e-9)
        for u, v in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            p = b + d * v + a * u - bow * v; o = (p - c0) / rad; l = np.linalg.norm(o); n = o / rad; n /= np.linalg.norm(n) + 1e-9; n = n + np.array((0, .28, 0)) + rng.normal(0, .10, 3); n /= np.linalg.norm(n)
            V.append(p); N.append(n); U.append(((cell % 4 + .004 + .992 * (u * .5 + .5)) / 4, (cell // 4 + .004 + .992 * (1 - v)) / 2)); A.append((min(1, l), (j * .618034) % 1))
    return map(np.array, (V, N, U, A))

def dome(rng, n, c0, rad, inner, lobes, low):       # points mostly in the shell of a lumpy crown
    P = []; L = [(rng.normal(0, 1, 3)) for _ in range(lobes)]; L = [l / np.linalg.norm(l) for l in L]
    while len(P) < n:
        q = rng.normal(0, 1, 3); q /= np.linalg.norm(q); bump = 1 - .24 + .34 * max(max(0, q.dot(l)) ** 6 for l in L); f = bump * (inner + (1 - inner) * rng.random() ** .45); p = c0 + q * rad * f
        if p[1] > low: P.append(p)
    return np.array(P)

SPEC = {  # height over crown radius, fork (share of height), trunk radius, crown centre and radii, cells, limbs
    'oakA': (11, 1.80, .13, .066, 6, (.30, .72)), 'oakB': (23, 1.72, .11, .072, 5, (.24, .66)), 'oakC': (37, 1.95, .16, .060, 7, (.36, .80)),
    'elmA': (41, 2.10, .20, .050, 5, (.65, 1.1)), 'elmB': (59, 2.30, .24, .046, 4, (.8, 1.2)), 'pine': (71, 6.00, .52, .085, 0, None)}
blob, meta = bytearray(), {}
def put(a): blob.extend(b'\0' * (-len(blob) % 4)); at = len(blob); blob.extend(a.tobytes()); return at
def build():
    for name, (seed, H, fork, tr, limbs, el) in SPEC.items():
        rng = np.random.default_rng(seed); oak, pine = name[:3] == 'oak', name == 'pine'
        if pine: c0, rad = np.array((0, .74 * H, 0)), np.array((.88, .255 * H, .88)); att = dome(rng, 620, c0, rad, .25, 9, .50 * H)
        elif oak: c0, rad = np.array((0, .60 * H, 0)), np.array((.93, .385 * H, .93)); att = dome(rng, 1500, c0, rad, .56, 11, .37 * H)
        else: c0, rad = np.array((0, .61 * H, 0)), np.array((.90, .385 * H, .90)); att = dome(rng, 1300, c0, rad, .40, 8, .27 * H)
        prim = [(2 * math.pi * (i + rng.uniform(-.25, .25)) / limbs, rng.uniform(*el), rng.uniform(.42, .72) if oak else rng.uniform(.3, .5), rng.uniform(-.2, .9) if oak else .3) for i in range(limbs)]
        if oak: prim.append((rng.uniform(0, 6.28), 1.25, .45, 0))
        if pine: prim = [(0, 1.5, .40 * H, 0)]
        T = grow(rng, H, fork, tr, att, prim, near=.95 if pine else .62, up=.02 if pine else .10); P, par, kids, r, fk = T
        n0, size, cells = (1150, .30, (0, 1, 2, 3)) if oak else (620, .52, (6, 7)) if pine else (1000, .36, (4, 5)); C = cards(rng, P, par, kids, r, n0, size, cells, c0, rad, .12 if oak else .1, fk); low, high = P[:, 1].min(), max(p[0][1] + max(0, p[1][1]) for p in C); reach = np.percentile([np.hypot(*(p[0] + p[1])[[0, 2]]) for p in C], 96)
        s = lambda V: (V / np.array((reach, high, reach)) * 8000).round().astype('<i2'); m = {'fork': round(fork * H / high, 4), 'r': round(tr / reach, 4)}
        for lod, (rmin, skip, sd, k, g) in enumerate([(.0048, 2, lambda q: 11 if q > .04 else 7 if q > .018 else 5 if q > .009 else 3, n0, 1), (.013, 4, lambda q: 7 if q > .04 else 4 if q > .018 else 3, int(n0 * .30), 1.62), (.035, 6, lambda q: 4, int(n0 * .058), 3.2)]):
            V, N, I = wood(P, par, kids, r, rmin, skip, sd); lv, ln, lu, la = leafmesh(rng, C, k, g, c0, rad)
            m[f'w{lod}'] = [len(V), len(I), put(s(V)), put((N * 127).round().astype('<i1')), put(I.astype('<u2'))]; m[f'l{lod}'] = [len(lv), put(s(lv)), put((ln * 127).round().astype('<i1')), put((lu * 65535).round().astype('<u2')), put((np.clip(la, 0, 1) * 255).round().astype('u1'))]
        meta[name] = m; print('TREE', name, len(P), {k: v[1] // 3 if k[0] == 'w' else v[0] // 2 for k, v in m.items() if isinstance(v, list)}, m['fork'], m['r'])
    open(os.path.join(OUT, 'trees_mesh.bin'), 'wb').write(blob); json.dump(meta, open(os.path.join(OUT, 'trees_mesh.json'), 'w'), separators=(',', ':')); print('BYTES', len(blob))
if not ONLY: sprays()
build()
# python -c "from PIL import Image; import numpy as np; ..." : bleed the leaf colour under the transparent parts, then save as webp (tools/bleed.py)
