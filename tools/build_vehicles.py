"""Vehicles for the 3D campus. Runs in Blender without a window, so an open Blender is not touched:

  blender --background --factory-startup --python tools/build_vehicles.py -- <folder with the car GLBs> [folder for test pictures]

Cars: "Cars Bundle" by Quaternius (CC0, poly.pizza). Pickup, van: cut from the same SUV. City bus and campus shuttle: modelled here.
Writes data/walk/vehicles.bin + vehicles.json. Metres, X forward, Y up, Z right.
"""
import bpy, bmesh, sys, os, json, math, struct
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; SRC = A[0]; PIC = A[1] if len(A) > 1 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'walk')
PAINT, GLASS, BLACK, METAL, HEAD, TAIL, FIX = range(7)
IDS = dict(coupe='34db1344-31cc-49ac-bc46-c055f68e39ca', police='179e43ce-b9e0-40cf-8b99-641693d3207e', sedan='59a67a6c-490e-472e-bae6-5a4d2541f1c7', sport='e6410e19-a88f-4158-bc91-c19fccf85028',
           hatch='d35173c8-6078-4367-8f87-b1f2599f0bb7', taxi='3622a7bf-f213-44c8-8949-c1bdd1e961a9', suv='e5fbf2ee-5c9e-47d5-8ab6-80cacd463baa')
# real length, and how much to change width and height after scaling to that length (typical cars, not one make)
SIZE = dict(sedan=(4.85, .93, 1.07), hatch=(4.25, .92, 1.02), coupe=(4.6, .90, 1.0), sport=(4.55, .90, 1.0), suv=(4.8, .86, 1.0), police=(5.0, .84, .95), taxi=(4.9, .92, 1.02), pickup=(5.75, .87, 1.03), van=(5.15, .86, 1.0))
PARTS = {'Windows': GLASS, 'Black': BLACK, 'Material.007': BLACK, 'DarkOrange': BLACK, 'Grey': METAL, 'Headlights': HEAD, 'TailLights': TAIL, 'WhiteLights': HEAD, 'BlueLights': FIX}

mats = {}
def mat(part, col=(1, 1, 1)):
    k = (part, tuple(round(c, 3) for c in col))
    if k not in mats:
        m = bpy.data.materials.new('m%d' % len(mats)); m['part'] = part; m['col'] = list(col); mats[k] = m; m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); show = {GLASS: (.02, .025, .03), BLACK: (.015,) * 3, METAL: (.4,) * 3, HEAD: (.9, .9, .85), TAIL: (.45, .01, .01)}.get(part, col)
        b.inputs['Base Color'].default_value = (*show, 1); b.inputs['Roughness'].default_value = .15 if part == GLASS else .45
    return mats[k]
def smooth(o, deg=38):
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(deg))
def obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

# ---------- cars ----------
def load(name):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, IDS[name] + '.glb')); new = [o for o in bpy.data.objects if o not in before]; body, wheels = None, []
    for o in new:
        if o.type != 'MESH': continue
        o.data.transform(o.matrix_world); o.matrix_world = Matrix(); o.parent = None
        for i, s in enumerate(o.material_slots): n = s.material.name.split('.0')[0] if s.material.name not in PARTS else s.material.name; s.material = mat(PARTS.get(n, PAINT), (.05, .2, .8) if n == 'BlueLights' else (1, 1, 1))
        # glTF Z forward comes in as Blender -Y; turn so that +X is forward
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z')); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(o.data); bm.free(); o.data.update()
        wheels.append(o) if 'Wheel' in o.name else None
        if 'Wheel' not in o.name: body = o
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    return body, wheels
def centres(wheels):
    f = [v.co for o in wheels if 'Front' in o.name for v in o.data.vertices]; r = [v.co for o in wheels if 'Back' in o.name for v in o.data.vertices]; c = []
    for s in (f, r): x = [v.x for v in s]; z = [v.z for v in s]; c.append(((min(x) + max(x)) / 2, (min(z) + max(z)) / 2, (max(z) - min(z)) / 2, max(abs(v.y) for v in s)))
    return c
def make_pickup(o):
    bm = bmesh.new(); bm.from_mesh(o.data); cut, belt = -.42, 1.0
    slot = {m.material['part']: i for i, m in enumerate(o.material_slots)}
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(cut, 0, 0), plane_no=(1, 0, 0)); R = [f for f in bm.faces if f.calc_center_median().x < cut]
    g = set(R) | {e for f in R for e in f.edges} | {v for f in R for v in f.verts}; bmesh.ops.bisect_plane(bm, geom=list(g), plane_co=(0, 0, belt), plane_no=(0, 0, 1)); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x < cut and f.calc_center_median().z > belt - .001], context='FACES')
    # roof rails and rear parts that hung on the old cabin
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > 1.488 and f.material_index == slot[BLACK]], context='FACES')
    for v in bm.verts:
        if v.co.x < -.8: v.co.x -= .95
    def quad(p, m):
        f = bm.faces.new([bm.verts.new(q) for q in p]); f.material_index = slot[m]; return f
    zt = 1.44; quad([(cut, .93, belt - .3), (cut, -.93, belt - .3), (cut, -.86, belt + .02), (cut, .86, belt + .02)], PAINT); quad([(cut, .86, belt), (cut, -.86, belt), (cut, -.70, zt), (cut, .70, zt)], PAINT); quad([(cut - .012, .74, belt + .06), (cut - .012, -.74, belt + .06), (cut - .012, -.64, zt - .07), (cut - .012, .64, zt - .07)], GLASS)
    x0, x1, w, W = -2.95, cut, .78, .955; fl = .68
    quad([(x0, -w, fl), (x1, -w, fl), (x1, w, fl), (x0, w, fl)], BLACK)
    for s in (1, -1): quad([(x0, s * w, fl), (x1, s * w, fl), (x1, s * w, belt), (x0, s * w, belt)][::s], PAINT); quad([(x0 - .07, s * w, belt), (x1, s * w, belt), (x1, s * W, belt), (x0 - .02, s * W, belt)][::-s], BLACK)
    quad([(x0, w, fl), (x0, -w, fl), (x0, -w, belt), (x0, w, belt)][::-1], PAINT); quad([(x0 - .09, w, belt), (x0 - .09, -w, belt), (x0, -w, belt), (x0, w, belt)][::-1], BLACK)
    bm.to_mesh(o.data); bm.free()
def make_van(o):
    bm = bmesh.new(); bm.from_mesh(o.data); slot = {m.material['part']: i for i, m in enumerate(o.material_slots)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > 1.488 and f.material_index == slot[BLACK]], context='FACES')
    for v in bm.verts:
        h = max(0, v.co.z - .98)
        if v.co.x > -.9: v.co.x += min(1, h / .1) * .42 * min(1, (v.co.x + .9) / .9)
        if h: v.co.z += h * .42
        if v.co.x < -1.75 and h: v.co.x -= h * .30
        v.co.y *= 1 + min(.05, h * .12)
    bm.to_mesh(o.data); bm.free()
def weigh(o):
    m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 80; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
def join(objs, name):
    # one mesh with a shared list of materials
    bm = bmesh.new(); used = []
    for o in objs:
        ix = []
        for s in o.material_slots:
            if s.material not in used: used.append(s.material)
            ix.append(used.index(s.material))
        t = bmesh.new(); t.from_mesh(o.data)
        for f in t.faces: f.material_index = ix[f.material_index] if ix else 0
        tmp = bpy.data.meshes.new('t'); t.to_mesh(tmp); t.free(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
    r = obj(name, bm)
    for m in used: r.data.materials.append(m)
    return r
def rough(o, faces, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.collection.objects.link(c); bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.012); bmesh.ops.triangulate(bm, faces=bm.faces); n = len(bm.faces); bm.to_mesh(c.data); bm.free()
    m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, faces / n); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(c.evaluated_get(dg)); c.modifiers.clear(); c.data = me; return c
def rims(C, seg, hub, s):
    bm = bmesh.new()
    for cx, cz, r, w in C:
        for q in (1, -1):
            ring = lambda rr, y: [bm.verts.new((cx + math.cos(a * math.tau / seg) * rr, q * y, cz + math.sin(a * math.tau / seg) * rr)) for a in range(seg)]
            a, b = ring(r, w - .2 * s), ring(r, w)
            for i in range(seg): bm.faces.new([a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]][::q]).material_index = 0
            bm.faces.new(b[::-q]).material_index = 0
            if hub: bm.faces.new(ring(r * .62, w + .012)[::-q]).material_index = 1
    o = obj('rim', bm); o.data.materials.append(mat(BLACK)); o.data.materials.append(mat(METAL)); return o

MODELS = {}
def finish(name, lods, C, half, colored=False): MODELS[name] = dict(lods=lods, wheels=[[round(c[0], 3), round(c[1], 3), round(c[2], 3)] for c in C], half=half, colored=colored)
def car(name, src):
    body, wheels = load(src)
    if name == 'pickup': make_pickup(body)
    if name == 'van': make_van(body)
    C = centres(wheels)
    if name == 'pickup':
        for o in wheels:
            if 'Back' in o.name: o.data.transform(Matrix.Translation((-.95, 0, 0)))
        C[1] = (C[1][0] - .95, *C[1][1:])
    xs = [v.co.x for v in body.data.vertices]; L, kw, kh = SIZE[name]; s = L / (max(xs) - min(xs)); mid = (max(xs) + min(xs)) / 2; low = min(v.co.z for o in wheels for v in o.data.vertices)
    T = Matrix.Diagonal((s, s * kw, s * kh, 1)) @ Matrix.Translation((-mid, 0, -low))
    for o in [body] + wheels: o.data.transform(T)
    C = [((c[0] - mid) * s, (c[1] - low) * s * kh, c[2] * s, c[3] * s * kw) for c in C]
    near = join([body] + wheels, name + '0'); mid_ = join([rough(body, 520, name + 'b1'), rims(C, 12, 1, s)], name + '1'); far = join([rough(body, 130, name + 'b2'), rims(C, 6, 0, s)], name + '2')
    for o in [body] + wheels: o.hide_render = True
    w = max(abs(v.co.y) for v in near.data.vertices if .5 < v.co.z < .8); smooth(near, 35); smooth(mid_, 45); smooth(far, 50); weigh(near); weigh(mid_); finish(name, [near, mid_, far], C, [round(L / 2, 2), round(w, 2)])
for n, s in [('sedan', 'sedan'), ('hatch', 'hatch'), ('coupe', 'coupe'), ('sport', 'sport'), ('suv', 'suv'), ('pickup', 'suv'), ('van', 'suv'), ('police', 'police'), ('taxi', 'taxi')]: car(n, s)

# ---------- buses ----------
class Build:
    def __init__(s): s.objs = []
    def put(s, bm, m, deg=35): o = obj('p', bm); o.data.materials.append(m); s.objs.append(o); return o
    def box(s, c, d, m, r=0, seg=2, rot=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=d, verts=bm.verts)
        if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        if rot: bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(rot[1], 3, rot[0]))
        bmesh.ops.translate(bm, vec=c, verts=bm.verts); return s.put(bm, m)
    def slab(s, c, w, h, t, axis, m, r=.08):       # flat panel with rounded corners; axis = the way it faces, +-x or +-y
        bm = bmesh.new(); P = []
        for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for k in range(5 if r > .03 else 1): a = math.radians(a0 + k * 22.5); P.append((sx * (w / 2 - r) + math.cos(a) * r, sy * (h / 2 - r) + math.sin(a) * r))
        n = Vector({'x': (1, 0, 0), '-x': (-1, 0, 0), 'y': (0, 1, 0), '-y': (0, -1, 0)}[axis]); u = Vector((0, 0, 1)).cross(n); V = lambda q, o: bm.verts.new(Vector(c) + u * q[0] + Vector((0, 0, q[1])) + n * o); a, b = [V(q, 0) for q in P], [V(q, t) for q in P]
        bm.faces.new(b)
        for i in range(len(P)): j = (i + 1) % len(P); bm.faces.new((a[i], a[j], b[j], b[i]))
        return s.put(bm, m)
    def rod(s, a, b, r, m, seg=8):
        a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=seg, radius1=r, radius2=r, depth=d.length, cap_ends=True); bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts); return s.put(bm, m)
    def disc(s, x, y, z, r, w, m, seg=24): return s.rod((x, y - w / 2, z), (x, y + w / 2, z), r, m, seg)
    def shell(s, x0, x1, w, z0, z1, col, front=.30, top=.17, rear=.10):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x1 - x0, w, z1 - z0), verts=bm.verts); bmesh.ops.translate(bm, vec=((x0 + x1) / 2, 0, (z0 + z1) / 2), verts=bm.verts)
        E = lambda t: [e for e in bm.edges if t((e.verts[0].co + e.verts[1].co) / 2, e.verts[0].co - e.verts[1].co)]
        bmesh.ops.bevel(bm, geom=E(lambda c, d: abs(d.z) > .5 and c.x > 0), offset=front, segments=6, profile=.5, affect='EDGES'); bmesh.ops.bevel(bm, geom=E(lambda c, d: abs(d.z) > .5 and c.x < 0), offset=rear, segments=3, profile=.5, affect='EDGES')
        bm.edges.ensure_lookup_table(); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(v.co.z > z1 - .001 for v in e.verts) and len(e.link_faces) == 2 and any(abs(f.normal.z) < .5 for f in e.link_faces)], offset=top, segments=4, profile=.5, affect='EDGES')
        o = s.put(bm, mat(PAINT, col)); return o
    def cut(s, o, planes, colour):                 # planes: [(point, normal)], colour(centre) -> material
        bm = bmesh.new(); bm.from_mesh(o.data)
        for p, n in planes: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n)
        ms = []
        for f in bm.faces:
            m = colour(f.calc_center_median(), f.normal)
            if m not in ms: ms.append(m)
            f.material_index = ms.index(m)
        o.data.materials.clear(); bm.to_mesh(o.data); bm.free()
        for m in ms: o.data.materials.append(m)
    def wheels(s, xs, w, r, rim, dual=()):
        for i, x in enumerate(xs):
            for q in (1, -1):
                s.disc(x, q * (w / 2 - .02), r + .04, r + .13, .05, mat(BLACK), 28); s.disc(x, q * (w / 2 - .11), r, r, .26, mat(BLACK), 28); y = q * (w / 2 + .024); s.disc(x, y, r, r * .62, .02, mat(FIX, rim), 24); s.disc(x, y + q * .012, r, r * .26, .06, mat(FIX, (.34, .34, .35)), 14)
                for k in range(10): a = k * math.tau / 10; s.disc(x + math.cos(a) * r * .45, y + q * .008, r + math.sin(a) * r * .45, r * .075, .012, mat(BLACK), 8)
def lin(h): return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5))
GREEN, GREY, WHITE, YEL, ORG, ALU = map(lin, ('#1d4a2c', '#5c6462', '#eef0ee', '#e9d83c', '#ef8a1c', '#c9cccd'))
def city_bus():
    b = Build(); L, W, H = 10.7, 2.59, 2.86; x0, x1 = -L / 2, L / 2; G, K, Y = mat(GLASS), mat(BLACK), mat(FIX, YEL)
    o = b.shell(x0, x1, W, .33, H, GREEN); sl = Vector((1, 0, .55)).normalized()       # the stripe leans back as it rises
    P = [((1.9, 0, .33), sl), ((1.35, 0, .33), sl), ((1.24, 0, .33), sl), ((-3.95, 0, .33), sl)]
    def paint(c, n):
        d = (c - Vector((0, 0, .33))).dot(sl); e = [Vector((p[0][0], 0, 0)).dot(sl) for p in P]
        return mat(PAINT, GREEN if d > e[0] or abs(n.z) > .9 and d > e[1] else GREY if d > e[1] else YEL if d > e[2] else WHITE if d > e[3] else GREY)
    b.cut(o, P, paint)
    b.box((0, 0, .36), (L - .5, W - .12, .22), K); b.box((x1 - .06, 0, .46), (.42, W - .02, .30), K, .08); b.box((x0 + .02, 0, .5), (.28, W - .04, .3), K, .06)
    # front: windshield in two halves, line sign, lights, wipers, bicycle rack
    f = x1 - .004; b.slab((f, 0, 1.72), 2.16, 1.46, .02, 'x', K, .2)
    for s in (1, -1): b.slab((f + .02, s * .525, 1.72), 1.0, 1.34, .012, 'x', G, .16); b.rod((f + .06, s * .12, 1.06), (f + .06, s * .60, 1.72), .014, K); b.rod((f + .055, s * .46, 1.42), (f + .055, s * .78, 2.05), .016, K)
    b.slab((f, 0, 2.62), 1.96, .32, .016, 'x', K, .06)
    for y in (-.95, -.25, 0, .25, .95): b.box((x1 - .13, y, H - .015), (.12, .15, .06), mat(FIX, ORG), .015)
    for s in (1, -1):
        b.slab((f, s * .83, .78), .40, .2, .03, 'x', mat(METAL), .04); b.slab((f + .03, s * .74, .78), .16, .14, .012, 'x', mat(HEAD), .03); b.slab((f + .03, s * .92, .78), .16, .14, .012, 'x', mat(HEAD), .03); b.box((x1 - .13, s * 1.17, .78), (.22, .16, .16), mat(FIX, ORG), .03)
        # mirrors on arms
        b.rod((x1 - .2, s * 1.2, 2.5), (x1 + .22, s * 1.52, 2.5), .024, K); b.rod((x1 + .22, s * 1.52, 2.5), (x1 + .22, s * 1.52, 2.3), .024, K); b.box((x1 + .2, s * 1.52, 2.05), (.13, .26, .5), K, .04)
        # corner glass beside the driver
        b.slab((x1 - .95, s * W / 2 - s * .004, 1.72), .98 if s > 0 else .02, 1.18, .02, 'y' if s > 0 else '-y', K, .01 if s < 0 else .1)
    b.slab((x1 - .95, W / 2 + .014, 1.72), .88, 1.06, .01, 'y', G, .07); R = mat(FIX, ALU)
    for z in (.62, .86, 1.04): b.rod((x1 + .3, -.72, z), (x1 + .3, .72, z), .02, R)
    for y in (-.72, -.3, .3, .72): b.rod((x1 + .3, y, .62), (x1 + .3, y, 1.04), .018, R)
    for y in (-.3, .3): b.rod((x1 + .02, y, .5), (x1 + .32, y, .62), .025, R)
    b.slab((f + .03, 0, .82), .32, .16, .01, 'x', mat(FIX, (.8, .82, .86)), .01)
    # side windows; doors on the right
    for s, spans in ((1, [(2.55, .62), (1.55, 1.12), (.33, 1.12), (-.89, 1.12), (-2.11, 1.12), (-3.33, 1.12)]), (-1, [(2.55, 1.12), (1.33, 1.12), (-1.5, 1.12), (-2.72, 1.12), (-3.94, .9)])):
        ax = 'y' if s > 0 else '-y'
        for x, w in spans: b.slab((x, s * (W / 2 - .004), 1.80), w, .98, .018, ax, K, .09); b.slab((x, s * (W / 2 + .012), 1.80), w - .1, .88, .01, ax, G, .07); b.box((x, s * (W / 2 + .022), 2.0), (w - .1, .008, .03), K)
    for x in (x1 - .92, -.12):
        b.slab((x, -W / 2 + .004, 1.42), 1.16, 2.02, .02, '-y', K, .06)
        for q in (.27, -.27): b.slab((x + q, -W / 2 - .016, 1.45), .46, 1.8, .01, '-y', G, .05)
    for s in (1, -1):
        for k in range(16):
            x = x1 - .75 - k * .62
            if s < 0 and (abs(x - x1 + .92) < .75 or abs(x + .12) < .75): continue
            b.slab((x, s * (W / 2 - .002), 1.17), .3, .1, .008, 'y' if s > 0 else '-y', Y, .005)
        for x in (2.0, -.6, -4.9): b.box((x, s * (W / 2 + .005), .95), (.12, .03, .06), mat(FIX, ORG))
    b.wheels((2.62, -2.9), W, .49, ALU)
    # gas tanks on the roof, under a white cover that starts behind the driver
    o = b.shell(-3.9, 2.3, 1.9, H - .05, H + .52, WHITE, .5, .24, .4); b.cut(o, [((1.35, 0, 0), (1, 0, 0))], lambda c, n: mat(PAINT, GREEN if c.x > 1.35 else WHITE)); b.box((-4.65, 0, H + .06), (.9, 1.6, .22), mat(FIX, (.5, .52, .52)), .05)
    # back
    r = x0 + .004; b.slab((r, 0, 2.62), 1.2, .24, .014, '-x', K, .04); b.slab((r, 0, 1.15), 1.9, .9, .02, '-x', mat(FIX, (.16, .18, .17)), .04)
    for k in range(7): b.box((x0 - .02, 0, .82 + k * .11), (.02, 1.7, .03), K)
    for s in (1, -1):
        for z, m in ((1.75, TAIL), (1.93, TAIL), (2.11, FIX)): b.disc(0, 0, 0, .001, .001, K, 3); b.slab((r, s * 1.02, z), .15, .15, .02, '-x', mat(m, ORG if m == FIX else (1, 1, 1)), .07)
    return b, [(2.62, .49, .49), (-2.9, .49, .49)], [L / 2, W / 2]
def shuttle():
    b = Build(); L, W = 7.6, 2.3; x0 = -L / 2; G, K = mat(GLASS), mat(BLACK); RED = lin('#b3142b'); C = lin('#f1f0ec')
    o = b.shell(x0, 2.35, W, .42, 2.88, C, .12, .16, .1); b.cut(o, [((0, 0, .80), (0, 0, 1)), ((0, 0, 1.02), (0, 0, 1)), ((0, 0, 1.07), (0, 0, 1)), ((0, 0, 1.11), (0, 0, 1)), ((0, 0, 2.5), (0, 0, 1)), ((0, 0, 2.62), (0, 0, 1))], lambda c, n: mat(PAINT, RED if .80 < c.z < 1.02 or 1.07 < c.z < 1.11 or 2.5 < c.z < 2.62 and abs(n.z) < .9 else C))
    # van front: hood, slanted windshield, doors
    bm = bmesh.new(); S = [(2.2, .42, 1.12, 2.75), (2.55, .42, 1.12, 2.72), (3.12, .42, 1.09, 1.30), (3.6, .45, 1.03, 1.18), (3.76, .5, .95, 1.04), (3.8, .56, .88, .9)]; rows = []
    for x, z0, w, z1 in S: zb = min(1.28, z1 - .04); k = .82 if z1 > 1.5 else .94; rows.append([bm.verts.new(p) for p in ((x, w * .97, z0), (x, w, z0 + (zb - z0) * .5), (x, w * .98, zb), (x, w * k, z1), (x, 0, z1 + .02), (x, -w * k, z1), (x, -w * .98, zb), (x, -w, z0 + (zb - z0) * .5), (x, -w * .97, z0))])
    for a, c in zip(rows, rows[1:]):
        for i in range(8): bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = b.put(bm, mat(PAINT, C)); b.cut(o, [((0, 0, .80), (0, 0, 1)), ((0, 0, 1.02), (0, 0, 1))], lambda c, n: mat(PAINT, RED if .80 < c.z < 1.02 and abs(n.x) < .8 else C))
    bm = bmesh.new(); q = [bm.verts.new(p) for p in ((3.135, .96, 1.38), (3.135, -.96, 1.38), (2.63, -.84, 2.62), (2.63, .84, 2.62))]; bm.faces.new(q); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.faces[:][0].normal.x < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    b.put(bm, G)
    for s in (1, -1):
        bm = bmesh.new(); q = [bm.verts.new(p) for p in ((3.02, s * 1.105, 1.36), (2.42, s * 1.125, 1.36), (2.42, s * .955, 2.42), (2.68, s * .955, 2.42))]; bm.faces.new(q[::s]); b.put(bm, G); b.rod((2.95, s * 1.1, 1.42), (3.0, s * 1.36, 1.5), .02, K); b.box((3.0, s * 1.38, 1.62), (.1, .2, .34), K, .03)
        b.slab((3.735, s * .7, .92), .3, .17, .05, 'x', mat(HEAD), .05); b.box((3.62, s * .95, .92), (.16, .1, .12), mat(FIX, ORG), .02)
        for x in (1.75, .72, -.31, -1.34, -2.37) if s > 0 else (.25, -.78, -1.81, -2.84): b.slab((x, s * (W / 2 - .004), 1.78), .94, .98, .018, 'y' if s > 0 else '-y', K, .1); b.slab((x, s * (W / 2 + .012), 1.78), .84, .88, .01, 'y' if s > 0 else '-y', G, .08)
    b.box((3.78, 0, .56), (.18, 2.0, .24), K, .05); b.slab((3.79, 0, .86), .9, .2, .02, 'x', K, .04); b.box((x0, 0, .56), (.16, 2.2, .22), K, .05)
    b.slab((1.55, -W / 2 + .004, 1.52), 1.0, 2.0, .02, '-y', K, .05)
    for q in (.23, -.23): b.slab((1.55 + q, -W / 2 - .016, 1.54), .40, 1.8, .01, '-y', G, .04)
    b.box((2.36, 0, 2.70), (.10, 1.7, .26), K, .03); b.box((-1.2, 0, 2.95), (1.5, 1.5, .24), mat(FIX, (.72, .72, .70)), .06); r = x0 + .004; b.slab((r, 0, 1.86), 1.2, .8, .014, '-x', G, .08)
    for y in (-.8, -.3, 0, .3, .8): b.box((2.38, y, 2.88), (.08, .12, .05), mat(FIX, ORG), .01)
    for s in (1, -1): b.slab((r, s * .98, 1.2), .16, .42, .02, '-x', mat(TAIL), .05)
    b.wheels((2.85, -2.05), W, .39, (.62, .63, .64)); return b, [(2.85, .39, .39), (-2.05, .39, .39)], [L / 2, W / 2]
for name, fn in (('zip', city_bus), ('shuttle', shuttle)):
    b, C, half = fn(); o = join(b.objs, name + '0')
    for p in b.objs: bpy.data.objects.remove(p)
    smooth(o, 32); finish(name, [o], C, half, True)

# ---------- write ----------
head, blob = {}, bytearray()
for name, M in MODELS.items():
    H = head[name] = dict(half=M['half'], wheels=M['wheels'], lods=[])
    for o in M['lods']:
        me = o.data; me.calc_loop_triangles(); nm = me.corner_normals; seen, V, I = {}, [], []
        for t in me.loop_triangles:
            if t.area < 1e-7: continue
            m = me.materials[t.material_index]; part = m['part']; col = tuple(min(255, round((c ** (1 / 2.2)) * 255)) for c in m['col'])
            for li in t.loops:
                p = me.vertices[me.loops[li].vertex_index].co; n = nm[li].vector; w = 0
                for k, (cx, cz, r) in enumerate(M['wheels']):
                    if part in (BLACK, METAL, FIX) and math.hypot(p.x - cx, p.z - cz) < r * 1.04 and abs(p.y) > .5: w = k + 1
                if w and M['colored'] is False and part == BLACK and math.hypot(p.x - M['wheels'][w - 1][0], p.z - M['wheels'][w - 1][1]) > r * 1.02: w = 0
                key = (round(p.x * 1000), round(p.z * 1000), round(-p.y * 1000), round(n.x * 120), round(n.z * 120), round(-n.y * 120), part, w, *col)
                if key not in seen: seen[key] = len(V); V.append(key)
                I.append(seen[key])
        while len(blob) % 4: blob.append(0)
        L = dict(at=len(blob), v=len(V), i=len(I)); H['lods'].append(L)
        for k in V: blob += struct.pack('<4h', k[0], k[1], k[2], 0)
        for k in V: blob += struct.pack('<4b', k[3], k[4], k[5], 0)
        for k in V: blob += struct.pack('<4B', *k[8:11], k[6] + 16 * k[7])
        blob += struct.pack('<%dH' % len(I), *I); assert len(V) < 65536
    print(name, [(l['v'], l['i'] // 3) for l in H['lods']], H['half'], H['wheels'])
open(os.path.join(OUT, 'vehicles.bin'), 'wb').write(blob); json.dump(head, open(os.path.join(OUT, 'vehicles.json'), 'w'), separators=(',', ':')); print('bytes', len(blob))

# ---------- test pictures ----------
if PIC:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'; sc.display.shading.show_shadows = True; sc.render.resolution_x = 1600; sc.render.resolution_y = 900; sc.render.image_settings.file_format = 'JPEG'
    for m in mats.values(): m.diffuse_color = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or not any(o in M['lods'] for M in MODELS.values()): bpy.data.objects.remove(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    def look(p, t, f): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f
    names = [n for n in MODELS if n not in ('zip', 'shuttle')]
    for i, n in enumerate(names):
        for k, o in enumerate(MODELS[n]['lods']): o.location = ((i % 5) * 6.6 - 13, -(i // 5) * 10 - k * 3.0, 0)
    for n in ('zip', 'shuttle'): MODELS[n]['lods'][0].location = (0, 200 if n == 'zip' else 400, 0)
    J = lambda n: (setattr(sc.render, 'filepath', os.path.join(PIC, n)), bpy.ops.render.render(write_still=True))
    look((4, 20, 13), (0, -7, 0), 42); J('cars.jpg'); look((12, 212, 4), (0, 200, 1.4), 45); J('zipL.jpg'); look((11, 188, 4), (0, 200, 1.4), 45); J('zipR.jpg'); look((-13, 208, 4), (0, 200, 1.4), 45); J('zipB.jpg'); look((9, 409, 3), (0, 400, 1.2), 45); J('shL.jpg'); look((9, 391, 3), (0, 400, 1.2), 45); J('shR.jpg')
