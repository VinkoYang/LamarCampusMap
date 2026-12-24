"""Rocketbox avatars and clips -> GLB for the Lamar safety demo. Runs inside Blender 4.5 (background).

  blender -b --factory-startup -P build_people.py -- clips  <ref_avatar.fbx> <out.glb> <rest.json> <clip.fbx>...
  blender -b --factory-startup -P build_people.py -- avatar <avatar.fbx> <out.glb> <rest.json> [tex_size]

clips:  bakes every clip onto the reference skeleton (each bone takes the world orientation of the same bone in the
        clip's own skeleton; the pelvis also takes its position) and writes all of them as actions into one GLB,
        plus the reference's parent-relative rest rotations to rest.json.
avatar: turns the avatar's rest pose into the reference rest pose (mesh deformed with it), so that every avatar
        plays the shared clips; shrinks textures and writes one GLB without animation.
Source models and motions: Microsoft Rocketbox Avatar Library, MIT.
"""
import bpy, sys, json, os, math
from mathutils import Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
mode = argv[0]


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False, ignore_leaf_bones=True, use_anim=True)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    return arm, new


def only(objs):
    bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.object and bpy.context.object.mode != 'OBJECT' else None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def drop(objs):
    for o in objs:
        try:
            if o.name in bpy.data.objects: bpy.data.objects.remove(o, do_unlink=True)
        except ReferenceError: pass


FACE = ('MJaw', 'MBottomLip', 'MTongue', 'Mouth', 'MUpperLip', 'Eyebrow', 'Eyelid', 'Cheek', 'MNose', 'REye', 'LEye', 'Finger02', 'Finger12', 'Finger22', 'Finger32', 'Finger42')


def rest_rel(bone):
    m = bone.matrix_local
    return (bone.parent.matrix_local.inverted() @ m).to_quaternion() if bone.parent else m.to_quaternion()


def apply_transform(arm, objs):
    """Bake the FBX object scale (0.01) and rotation into the data, so that everything is in metres."""
    keep = [o for o in objs if o.type in ('ARMATURE', 'MESH')]
    drop([o for o in objs if o not in keep])
    only(keep)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


if mode == 'clips':
    ref_path, out, rest_json, clips = argv[1], argv[2], argv[3], argv[4:]
    fresh()
    ref, objs = load(ref_path)
    apply_transform(ref, objs)
    drop([o for o in bpy.data.objects if o.type == 'MESH'])
    if ref.animation_data: ref.animation_data_clear()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    json.dump({b.name: list(rest_rel(b)) for b in ref.data.bones}, open(rest_json, 'w'))
    ref.name = 'Bip01'
    report = {}
    for path in clips:
        name = os.path.basename(path).replace('.fbx', '')
        src, sobjs = load(path)
        act = src.animation_data.action
        f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
        only([ref]); bpy.ops.object.mode_set(mode='POSE')
        for pb in ref.pose.bones:
            for c in list(pb.constraints): pb.constraints.remove(c)
            if pb.name not in src.pose.bones: continue
            c = pb.constraints.new('COPY_ROTATION'); c.target = src; c.subtarget = pb.name; c.target_space = c.owner_space = 'WORLD'
            if pb.parent is None:
                c = pb.constraints.new('COPY_LOCATION'); c.target = src; c.subtarget = pb.name; c.target_space = c.owner_space = 'WORLD'
        bpy.ops.pose.select_all(action='SELECT')
        bpy.ops.nla.bake(frame_start=f0, frame_end=f1, only_selected=True, visual_keying=True, clear_constraints=True, use_current_action=False, bake_types={'POSE'})
        bpy.ops.object.mode_set(mode='OBJECT')
        new = ref.animation_data.action; new.name = name; new.use_fake_user = True
        # walking and running clips travel: take the straight drift out of the pelvis, so they loop in place; keep the speed
        root = ref.pose.bones[0].name
        drift = 0.0
        for fc in [fc for fc in new.fcurves if fc.data_path == f'pose.bones["{root}"].location']:
            k = fc.keyframe_points; a, b = k[0].co[1], k[-1].co[1]
            if abs(b - a) > 0.1:
                drift += (b - a) ** 2
                for p in k:
                    t = (p.co[0] - f0) / max(1, f1 - f0); d = (b - a) * t
                    p.co[1] -= d; p.handle_left[1] -= d; p.handle_right[1] -= d
            fc.update()
        # long idle takes: cut where the pose comes back closest to the first frame (between 5 and 9 s), so the loop does not jump
        if drift == 0 and f1 - f0 > 9 * 30:
            rot = [fc for fc in new.fcurves if 'rotation_quaternion' in fc.data_path]
            first = [fc.evaluate(f0) for fc in rot]
            best = min(range(f0 + 150, f0 + 271, 2), key=lambda f: sum(abs(fc.evaluate(f) - a) for fc, a in zip(rot, first)))
            for fc in new.fcurves:
                for p in [p for p in fc.keyframe_points if p.co[0] > best][::-1]: fc.keyframe_points.remove(p)
            f1 = best
        # the face and finger tips do not show at walking distance
        for fc in list(new.fcurves):
            if any(w in fc.data_path for w in FACE): new.fcurves.remove(fc)
        report[name] = {'frames': f1 - f0 + 1, 'seconds': round((f1 - f0) / 30, 3), 'speed': round(math.sqrt(drift) / ((f1 - f0) / 30), 3)}
        ref.animation_data.action = None
        acts = {a for a in bpy.data.actions if a.users == 0 and not a.use_fake_user}
        drop(sobjs)
        for a in list(bpy.data.actions):
            if a is not new and not a.use_fake_user: bpy.data.actions.remove(a)
        print('baked', name, report[name], flush=True)
    for a in bpy.data.actions:  # one NLA track per clip, so the exporter writes all of them
        t = ref.animation_data.nla_tracks.new(); t.name = a.name; t.strips.new(a.name, int(a.frame_range[0]), a)
    only([ref])
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_skins=True)
    json.dump(report, open(out + '.report.json', 'w'), indent=1)
    print('wrote', out, os.path.getsize(out))

elif mode == 'avatar':
    src, out, rest_json = os.path.abspath(argv[1]), argv[2], argv[3]
    size = int(argv[4]) if len(argv) > 4 else 1024
    ref_rest = {k: Quaternion(v) for k, v in json.load(open(rest_json)).items()}
    fresh()
    arm, objs = load(src)
    apply_transform(arm, objs)
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    if arm.animation_data: arm.animation_data_clear()
    # 1. pose the avatar into the reference rest pose, deform the mesh with it, make that the new rest
    only([arm]); bpy.ops.object.mode_set(mode='POSE')
    worst = 0
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'; pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
        q = ref_rest.get(pb.name)
        pb.rotation_quaternion = rest_rel(pb.bone).inverted() @ q if q is not None else Quaternion()
        if q is not None: worst = max(worst, math.degrees(rest_rel(pb.bone).rotation_difference(q).angle))
    bpy.ops.object.mode_set(mode='OBJECT')
    mod = next(m for m in mesh.modifiers if m.type == 'ARMATURE')
    only([mesh]); bpy.ops.object.modifier_apply(modifier=mod.name)
    only([arm]); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
    m = mesh.modifiers.new('Armature', 'ARMATURE'); m.object = arm
    # 2. materials: find the textures by name, rebuild simple PBR materials (opacity = hair, lashes: alpha mask)
    tdir = os.path.join(os.path.dirname(src), 'Textures')
    files = os.listdir(tdir) if os.path.isdir(tdir) else []
    def img(key, s):
        f = next((x for x in files if x.endswith(key + '.tga')), None)
        if not f: return None
        im = bpy.data.images.load(os.path.join(tdir, f)); im.scale(s, s); im.file_format = 'PNG'; return im
    for mat in mesh.data.materials:
        part = 'opacity' if 'opacity' in mat.name else 'head' if 'head' in mat.name else 'body'
        mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bsdf.outputs[0], outn.inputs[0])
        bsdf.inputs['Roughness'].default_value = 0.75 if part != 'opacity' else 0.6
        col = img(f'{part}_color', size)
        if col:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = col; nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            if part == 'opacity':
                nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha']); mat.blend_method = 'CLIP' if hasattr(mat, 'blend_method') else None
                try: mat.surface_render_method = 'DITHERED'
                except Exception: pass
        nrm = img(f'{part}_normal', size // 2) if part != 'opacity' else None
        if nrm:
            nrm.colorspace_settings.name = 'Non-Color'
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = nrm; n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs['Color'], n.inputs['Color']); nt.links.new(n.outputs['Normal'], bsdf.inputs['Normal'])
    arm.name = 'Bip01'
    only([arm, mesh])
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=False, export_skins=True,
                              export_image_format='WEBP', export_image_quality=82, export_tangents=False)
    h = max(v.co.z for v in mesh.data.vertices)
    print('wrote', out, os.path.getsize(out), 'height', round(h, 3), 'verts', len(mesh.data.vertices), 'max rest change deg', round(worst, 1))
