"""Turf pictures and fire hydrant for the 3D walk, from Poly Haven models (CC0): grass_bermuda_01, grass_medium_02, fire_hydrant.
Run in Blender: blender --background --factory-startup --python tools/build_nature.py -- <folder with the downloaded models> <folder for the pictures>
The pictures turf0-3.png (stacked) and top.png become data/walk/turf.webp and turf_top.webp.
Writes data/walk/nature.bin (int16 positions in 1/10000 m, int8 normals, uint16 uv, uint16 index) and nature.json.
"""
import bpy, json, math, os, random, struct, sys
import numpy as np
from mathutils import Matrix, Vector

SRC = sys.argv[sys.argv.index('--') + 1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'walk')
random.seed(4)
blob, meta = bytearray(), {}

def load(name):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, name + '.gltf')); return [o for o in bpy.data.objects if o.type == 'MESH']

def arrays(ob):                       # three.js axes: x, y up, z = -blender y
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers.active.data; seen, P, N, U, I = {}, [], [], [], []
    for t in me.loop_triangles:
        for li in t.loops:
            v = me.vertices[me.loops[li].vertex_index].co; n = me.corner_normals[li].vector; q = uv[li].uv; k = (me.loops[li].vertex_index, round(q[0], 4), round(q[1], 4), round(n[0], 1), round(n[1], 1), round(n[2], 1))
            if k not in seen: seen[k] = len(P); P.append((v[0], v[2], -v[1])); N.append((n[0], n[2], -n[1])); U.append((q[0], 1 - q[1]))
            I.append(seen[k])
    return np.array(P), np.array(N), np.array(U), np.array(I)

def put(name, parts):
    P, N, U, I, n = [], [], [], [], 0
    for p, m, u, i in parts: P.append(p); N.append(m); U.append(u); I.append(i + n); n += len(p)
    P, N, U, I = map(np.concatenate, (P, N, U, I)); at = len(blob)
    pad = lambda b: b + b'\0' * (-len(b) % 4)
    blob.extend(pad((P * 10000).round().astype('<i2').tobytes())); a = len(blob); blob.extend(pad((N * 127).round().astype('<i1').tobytes())); b = len(blob); blob.extend(pad((np.clip(U % 1.0000001, 0, 1) * 65535).round().astype('<u2').tobytes())); c = len(blob); blob.extend(pad(I.astype('<u2').tobytes()))
    meta[name] = {'n': n, 'i': len(I), 'at': [at, a, b, c]}; print(name, n, len(I) // 3, P.min(0).round(3), P.max(0).round(3))

parts = []
for ob in load('fire_hydrant'):
    if ob.name.split('.')[0] == 'fire_hydrant_aged' or any(m and 'aged' in m.name for m in ob.data.materials): continue
    n = len(ob.data.polygons); ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix(); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, {22888: 1500, 14426: 420}.get(n, 130) / n); bpy.context.view_layer.update(); print(ob.name, n); parts.append(arrays(ob))
m = np.concatenate([q[0] for q in parts]); c = (m.min(0) + m.max(0)) / 2; parts = [(q[0] - [c[0], 0, c[2]], *q[1:]) for q in parts]; put('hydrant', parts)
open(os.path.join(OUT, 'nature.bin'), 'wb').write(blob); json.dump(meta, open(os.path.join(OUT, 'nature.json'), 'w'), separators=(',', ':')); print(len(blob))

# ---------- side views of dense turf, four strips 0.64 m x 0.16 m, for the grass cards ----------
def turf(pic):
    sc = bpy.context.scene; mats = {}
    def plant(name, keep):
        obs = load(name) if not mats else None
        if obs is None: before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, name + '.gltf')); obs = [o for o in set(bpy.data.objects) - before if o.type == 'MESH']
        obs.sort(key=lambda o: o.name); d = os.path.join(SRC, name); m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
        col, alp, em, tr, mx, out = N('ShaderNodeTexImage'), N('ShaderNodeTexImage'), N('ShaderNodeEmission'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'), N('ShaderNodeOutputMaterial')
        col.image = bpy.data.images.load(os.path.join(d, 'textures', name + '_diff_1k.jpg')); alp.image = bpy.data.images.load(os.path.join(d, 'alpha.png')); alp.image.colorspace_settings.name = 'Non-Color'
        L(col.outputs[0], em.inputs[0]); L(alp.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0]); mats[name] = m
        for o in obs: o.data.materials.clear(); o.data.materials.append(m); o.hide_render = True; o.location = (0, 0, 0)
        return [o for o in obs if keep(o)]
    a = plant('grass_bermuda_01', lambda o: .04 < max(v.co.y if False else v.co.z for v in o.data.vertices) < .125); b = plant('grass_medium_02', lambda o: max(v.co.z for v in o.data.vertices) < .24)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1024, 256; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.transparent_max_bounces = 64
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = .64; cam.location = (0, -2, .078); cam.rotation_euler = (math.pi / 2, 0, 0); sc.camera = cam
    for k in range(4):
        made = []
        for i in range(150):
            src = random.choice(a) if random.random() < .72 else random.choice(b); o = src.copy(); o.hide_render = False; sc.collection.objects.link(o); s = random.uniform(.85, 1.25) if src in a else random.uniform(.38, .62); o.scale = (s, s, s); o.rotation_euler = (0, 0, random.random() * 6.283); x = (i / 150 - .5) * .60; o.location = (x * (1 - .06 * random.random()), random.uniform(-.05, .05), -.004); made.append(o)
        sc.render.filepath = os.path.join(pic, f'turf{k}.png'); bpy.ops.render.render(write_still=True)
        for o in made: bpy.data.objects.remove(o, do_unlink=True)
    # the same turf from above, 1 m x 1 m and repeating, for the ground under the cards
    sc.render.resolution_x = sc.render.resolution_y = 768; sc.render.film_transparent = False; cam.data.ortho_scale = 1; cam.location = (0, 0, 3); cam.rotation_euler = (0, 0, 0)
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.040, .050, .016, 1); bg.inputs[1].default_value = 1
    for i in range(2300):
        src = random.choice(a) if random.random() < .74 else random.choice(b); s = random.uniform(.9, 1.4) if src in a else random.uniform(.45, .7); r = random.random() * 6.283; x, y, z = random.random() - .5, random.random() - .5, random.random() * -.03
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if abs(x + dx) < .66 and abs(y + dy) < .66: o = src.copy(); o.hide_render = False; sc.collection.objects.link(o); o.scale = (s, s, s); o.rotation_euler = (random.uniform(-.5, .5) if False else 0, 0, r); o.location = (x + dx, y + dy, z)
    sc.render.filepath = os.path.join(pic, 'top.png'); bpy.ops.render.render(write_still=True)
if len(sys.argv) > sys.argv.index('--') + 2: turf(sys.argv[sys.argv.index('--') + 2])
