"""Repack the clips GLB that build_people.py writes, for the web.

  python pack_clips.py <in.glb> <out.glb>

- keeps translation only on the pelvis: every other bone keeps the avatar's own bone
  lengths (the clips were baked on one reference skeleton; its offsets would reshape
  everyone else)
- drops scale (always 1)
- stores rotation as normalized int16 (glTF 2.0 core allows it; three.js reads it)
- a channel that does not move becomes one key
- packs everything into three bufferViews instead of one per accessor
"""
import json, struct, sys
import numpy as np

src, dst = sys.argv[1:3]
b = open(src, 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + n])
binoff = 20 + n + 8
acc, bv = j['accessors'], j['bufferViews']
CT = {5126: np.float32, 5122: np.int16, 5123: np.uint16, 5121: np.uint8, 5120: np.int8}
NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}


def read(i):
    a = acc[i]; v = bv[a['bufferView']]
    dt = np.dtype(CT[a['componentType']])
    off = binoff + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    x = np.frombuffer(b, dt, a['count'] * NC[a['type']], off).reshape(a['count'], NC[a['type']])
    if a.get('normalized'):
        x = x.astype(np.float32) / {np.int16: 32767., np.int8: 127.}[CT[a['componentType']]]
    return x.astype(np.float32)


nodes = j['nodes']
out_acc, blobs = [], {'f': bytearray(), 's': bytearray()}
views = {'f': 0, 's': 1}
times = {}


def add(kind, arr, typ, comp, normalized=False, minmax=False):
    buf = blobs[kind]
    while len(buf) % 4: buf.append(0)
    a = {'bufferView': views[kind], 'byteOffset': len(buf), 'componentType': comp, 'count': len(arr), 'type': typ}
    if normalized: a['normalized'] = True
    if minmax: a['min'] = [float(arr.min())]; a['max'] = [float(arr.max())]
    buf += arr.tobytes()
    out_acc.append(a); return len(out_acc) - 1


def time_acc(t):
    key = t.tobytes()
    if key not in times: times[key] = add('f', t.astype(np.float32), 'SCALAR', 5126, minmax=True)
    return times[key]


kept = dropped = 0
for an in j['animations']:
    ch2, sm2 = [], []
    for ch in an['channels']:
        s = an['samplers'][ch['sampler']]; p = ch['target']['path']
        name = nodes[ch['target']['node']].get('name', '')
        if p == 'scale' or (p == 'translation' and not name.endswith('Pelvis')):
            dropped += 1; continue
        t, v = read(s['input'])[:, 0], read(s['output'])
        if np.abs(v - v[0]).max() < 1e-4: t, v = t[:1], v[:1]
        if p == 'rotation':
            v = v / np.linalg.norm(v, axis=1, keepdims=True)
            o = add('s', np.round(v * 32767).astype(np.int16), 'VEC4', 5122, normalized=True)
        else:
            o = add('f', v.astype(np.float32), 'VEC3', 5126)
        sm2.append({'input': time_acc(t), 'output': o, 'interpolation': s.get('interpolation', 'LINEAR')})
        ch2.append({'sampler': len(sm2) - 1, 'target': ch['target']}); kept += 1
    an['channels'], an['samplers'] = ch2, sm2

# the clips file has no mesh: a skin there only names joints, so its matrices can go
for sk in j.get('skins', []): sk.pop('inverseBindMatrices', None)
bin_ = bytes(blobs['f']) + bytes(blobs['s'])
j['accessors'] = out_acc
j['bufferViews'] = [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(blobs['f'])},
                    {'buffer': 0, 'byteOffset': len(blobs['f']), 'byteLength': len(blobs['s'])}]
j['buffers'] = [{'byteLength': len(bin_)}]
for k in ('meshes', 'materials', 'images', 'textures', 'samplers'):
    if k in j and not j[k]: j.pop(k)
js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4); bin_ += b'\0' * (-len(bin_) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_
open(dst, 'wb').write(glb)
print(f'{src}: {len(b)//1024} KB -> {dst}: {len(glb)//1024} KB; channels kept {kept}, dropped {dropped}')
