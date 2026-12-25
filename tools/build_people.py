"""Turn Microsoft Rocketbox avatars and motion (MIT) into data/walk/people/.

usage: blender -b --factory-startup -P tools/build_people.py -- ROCKETBOX_DIR OUT_DIR
ROCKETBOX_DIR holds <Avatar>/Export/*.fbx and anim/*.fbx. Then: python tools/build_people_textures.py ROCKETBOX_DIR OUT_DIR

people.json  joints, parents, clips, one record per person
<id>.bin     quantised mesh: pos i16x4, nrm i8x4, uv u16x2, joints u8x4, weights u8x4, index u16
anim.bin     per clip: hip position f32x3 per frame, then joint rotations i16x4 (parent space)
Face bones are folded into the head: at walking distance they do nothing.
"""
import bpy, sys, os, glob, json
import numpy as np
from mathutils import Matrix
src, out = sys.argv[-2:]
C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))      # Blender Z-up to three.js Y-up
J = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
for s in 'LR':
    J += [f'{s} Clavicle', f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'] + [f'{s} Finger{a}{b}' for a in range(5) for b in ('', '1', '2')]
for s in 'LR': J += [f'{s} Thigh', f'{s} Calf', f'{s} Foot', f'{s} Toe0']
def rot(m): return m.to_quaternion().normalized()
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
people, parents = [], None
for f in sorted(glob.glob(src + '/*/Export/*.fbx')):
    name = os.path.basename(f)[:-4]; A = load(f); B = A.data.bones; nm = lambda j: B['Bip01 ' + j]
    if parents is None:
        parents = []
        for j in J:
            p = B['Bip01 ' + j].parent
            while p and p.name[6:] not in J: p = p.parent
            parents.append(J.index(p.name[6:]) if p else -1)
    A.data.pose_position = 'REST'; bpy.context.view_layer.update()
    W = [C @ A.matrix_world @ nm(j).matrix_local for j in J]
    bind = []
    for w in W: p, q = w.to_translation(), rot(w); bind += [round(v, 5) for v in (*p, q.x, q.y, q.z, q.w)]
    up = {}
    for b in B:
        q = b
        while q and q.name[6:] not in J: q = q.parent
        up[b.name] = J.index(q.name[6:]) if q else 0
    M = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = M.data
    X = C @ M.matrix_world; N = X.to_3x3().inverted().transposed(); g = {v.index: up.get(v.name, 0) for v in M.vertex_groups}
    me.calc_loop_triangles(); uv = me.uv_layers.active.data; ln = me.corner_normals
    P, Nn, U, Ji, Wt, key, tri = [], [], [], [], [], {}, {0: [], 1: [], 2: []}
    kind = ['body' if 'body' in m.name else 'head' if 'head' in m.name else 'opacity' for m in me.materials]
    slot = {'body': 0, 'head': 1, 'opacity': 2}
    for t in me.loop_triangles:
        for l in t.loops:
            vi = me.loops[l].vertex_index; u = uv[l].uv; n = (N @ ln[l].vector).normalized()
            k = (vi, round(u.x, 4), round(u.y, 4), round(n.x, 1), round(n.y, 1), round(n.z, 1), t.material_index)
            if k not in key:
                key[k] = len(P); P.append(tuple(X @ me.vertices[vi].co)); Nn.append(tuple(n)); U.append((u.x, u.y))
                w = {}
                for e in me.vertices[vi].groups: w[g[e.group]] = w.get(g[e.group], 0) + e.weight
                w = sorted(w.items(), key=lambda a: -a[1])[:4]; w += [(0, 0)] * (4 - len(w)); s = sum(a[1] for a in w) or 1
                q = [round(a[1] / s * 255) for a in w]; q[0] += 255 - sum(q); Ji.append([a[0] for a in w]); Wt.append(q)
            tri[slot[kind[t.material_index]]].append(key[k])
    P = np.array(P); U = np.array(U); lo, hi = P.min(0), P.max(0); S = (hi - lo).max()
    n = len(P); pad = lambda a, t: np.c_[a, np.zeros(n)].astype(t)
    idx = np.concatenate([np.array(tri[k], '<u2') for k in (0, 1, 2)])
    U = U - np.round(U.min(0))      # whole tiles only: a hair below zero is just the edge of the picture
    raw = b''.join(a.tobytes() for a in (pad(np.round((P - lo) / S * 32767), '<i2'), pad(np.round(np.array(Nn) * 127), 'i1'),
          np.round(np.clip(U, 0, 1) * 65535).astype('<u2'), np.array(Ji, 'u1'), np.array(Wt, 'u1'), idx))
    open(f'{out}/{name}.bin', 'wb').write(raw)
    people.append(dict(id=name, n=n, lo=[round(float(v), 5) for v in lo], s=round(float(S), 6), h=round(float(hi[1]), 3), tri=[len(tri[k]) for k in (0, 1, 2)], bind=bind))
    print('##', name, n, [len(tri[k]) // 3 for k in (0, 1, 2)], 'h', round(float(hi[1] - lo[1]), 2), 'uv', U.min(0), U.max(0), len(raw))
clips, blob = [], b''
SPEC = {'walk_neutral': (1, 0), 'run_neutral': (1, 0), 'idle_breathe_01': (2, 0), 'idle_look_around_01': (2, 0), 'gestic_talk_neutral_01': (2, 480), 'cell_phone_textmessage': (2, 360),
        'dancing_cool': (2, 480), 'dancing_neutral': (2, 480), 'headphones_idle': (2, 420), 'gestic_presentation_left_01': (2, 480), 'gestic_laugh_low': (2, 240), 'cell_phone_talk_01': (2, 360),
        'drink_idle': (2, 360), 'drink_drinking': (2, 240), 'gestic_thoughtful_01': (2, 300), 'gestic_listen_neutral_01': (2, 300), 'gestic_talk_excited_01': (2, 360), 'gestic_talk_relaxed_01': (2, 360), 'idle_stretch_arms_01': (2, 240)}
for f in sorted(glob.glob(src + '/anim/*.fbx')):
    k = os.path.basename(f).replace('.max.fbx', ''); st, cap = SPEC[k[2:]]; A = load(f); sc = bpy.context.scene
    end = int(max(a.frame_range[1] for a in bpy.data.actions)); fr = list(range(1, min(end, cap or end) + 1, st))
    H = bpy.data.objects.get('MotionExtractionHelper'); hip, Q, h = [], [], []
    for t in fr:
        sc.frame_set(t); W = [C @ A.matrix_world @ A.pose.bones['Bip01 ' + j].matrix for j in J]; q = [rot(w) for w in W]
        hip.append(tuple(W[0].to_translation())); h.append(tuple(C @ H.matrix_world.to_translation()) if H else (0, 0, 0))
        for i, p in enumerate(parents):
            r = q[i] if p < 0 else q[p].inverted() @ q[i]; Q.append((r.x, r.y, r.z, r.w))
    hip = np.array(hip); h = np.array(h); T = (fr[-1] - fr[0]) / 30
    print('##', k, len(fr), 'hip drift', (hip[-1] - hip[0]).round(2), 'helper', (h[-1] - h[0]).round(2), 'hip y', hip[:, 1].mean().round(3), 'T', T)
    d = hip[-1] - hip[0]; v = np.hypot(d[0], d[2]) / T
    if 'walk' in k or 'run' in k: hip = hip - np.outer(np.linspace(0, 1, len(hip)), [d[0], 0, d[2]])
    hip[:, [0, 2]] -= hip[:, [0, 2]].mean(0)
    clips.append(dict(name=k, frames=len(fr), fps=30 / st, speed=round(float(max(v, np.hypot(*(h[-1] - h[0])[[0, 2]]) / T)), 3), at=len(blob), hip=round(float(hip[:, 1].mean()), 4)))
    blob += hip.astype('<f4').tobytes() + np.round(np.array(Q) * 32767).astype('<i2').tobytes()
open(out + '/anim.bin', 'wb').write(blob)
json.dump(dict(joints=J, parents=parents, clips=clips, people=people), open(out + '/people.json', 'w'), separators=(',', ':'))
print('## joints', len(J), 'anim bytes', len(blob))
