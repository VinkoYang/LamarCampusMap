"""Exercise and yoga for the people outdoors, from motion capture: data/walk/people/moves.bin and moves.json.

usage: python tools/build_moves.py BVH_DIR
BVH_DIR holds 22_16, 22_14, 144_17, 14_06, 113_28, 113_29 (.bvh) of the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, free to use),
BVH conversion by Bruce Hahne: https://github.com/una-dinosauria/cmu-mocap
Each bone of our people takes the direction and roll of the matching captured bone. Per frame: hip f32x3 in units of the standing hip height, joint rotations i16x4 (parent space).
"""
import sys, json, numpy as np
src = sys.argv[1]; OUT = 'data/walk/people/'; meta = json.load(open(OUT + 'people.json')); J, PA = meta['joints'], meta['parents']; I = {n: i for i, n in enumerate(J)}
#        name    pieces: file, from, to (seconds)              frames per second
MOVES = [('jacks', [('22_16', .85, 3.45)], 30), ('squat', [('22_14', .5, 5.8)], 20), ('lunge', [('144_17', 4.6, 21)], 15), ('twist', [('14_06', 27, 43)], 15), ('yoga', [('113_29', .4, 35.6), ('113_28', .4, 42.6)], 10)]

def axis(a, k):
    c, s = np.cos(a), np.sin(a); M = np.zeros(a.shape + (3, 3)); i, j, l = [(0, 1, 2), (1, 2, 0), (2, 0, 1)][k]
    M[..., i, i] = 1; M[..., j, j] = M[..., l, l] = c; M[..., j, l] = -s; M[..., l, j] = s; return M
def bvh(f):
    L = open(f).read().split('\n'); names, par, off, ch, st, i = [], [], [], [], [], 0
    while not L[i].startswith('MOTION'):
        t = L[i].split(); i += 1
        if not t: continue
        if t[0] in ('ROOT', 'JOINT', 'End'): names.append(t[1] if t[0] != 'End' else names[-1] + '_end'); par.append(st[-1] if st else -1); off.append(None); ch.append([])
        elif t[0] == '{': st.append(len(names) - 1)
        elif t[0] == '}': st.pop()
        elif t[0] == 'OFFSET': off[-1] = [float(v) for v in t[1:4]]
        elif t[0] == 'CHANNELS': ch[-1] = t[2:]
    n = int(next(l for l in L[i:i + 3] if 'Frames' in l).split()[-1]); k = next(q for q in range(i, i + 5) if 'Frame Time' in L[q]) + 1
    D = np.array([[float(v) for v in l.split()] for l in L[k:k + n]]); off = np.array(off); T = len(D); G, P, c = [], [], 0
    for j in range(len(names)):
        R = np.tile(np.eye(3), (T, 1, 1)); p = np.tile(off[j], (T, 1))
        for q in ch[j]:
            if 'pos' in q: p[:, 'XYZ'.index(q[0])] = D[:, c]
            else: R = R @ axis(np.radians(D[:, c]), 'XYZ'.index(q[0]))
            c += 1
        a = par[j]; G.append(R if a < 0 else G[a] @ R); P.append(p if a < 0 else P[a] + G[a] @ off[j])
    return {n: i for i, n in enumerate(names)}, off, np.array(G), np.array(P)
def mat(q): x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(np.shape(q)[:-1] + (3, 3))
def quat(M):      # largest of the four forms, safe at half turns
    m = lambda i, j: M[..., i, j]; Q = np.stack([np.stack([1 + m(0, 0) - m(1, 1) - m(2, 2), m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(2, 1) - m(1, 2)], -1), np.stack([m(0, 1) + m(1, 0), 1 - m(0, 0) + m(1, 1) - m(2, 2), m(1, 2) + m(2, 1), m(0, 2) - m(2, 0)], -1),
        np.stack([m(0, 2) + m(2, 0), m(1, 2) + m(2, 1), 1 - m(0, 0) - m(1, 1) + m(2, 2), m(1, 0) - m(0, 1)], -1), np.stack([m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + m(0, 0) + m(1, 1) + m(2, 2)], -1)], -2)
    k = np.argmax(np.stack([Q[..., i, i] for i in range(4)], -1), -1); q = np.take_along_axis(Q, k[..., None, None], -2)[..., 0, :]; return q / np.linalg.norm(q, axis=-1, keepdims=True)
unit = lambda v: v / np.linalg.norm(v)
def turn(a, b):      # shortest rotation from direction a to b
    a, b = unit(a), unit(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

B = np.array(next(p for p in meta['people'] if p['id'] == 'Male_Adult_06')['bind']).reshape(-1, 7); BP, BR = B[:, :3], mat(B[:, 3:]); HIP = BP[0, 1]
OFF = [BP[i] if p < 0 else BR[p].T @ (BP[i] - BP[p]) for i, p in enumerate(PA)]; LOC = [BR[i] if p < 0 else BR[p].T @ BR[i] for i, p in enumerate(PA)]
# ours: captured joint, and for limbs (our next joint, captured next joint) whose directions are matched. The thighs hang from Spine here, so Spine goes with the hips
MAP = {'Pelvis': ('Hips',), 'Spine': ('Hips',), 'Spine1': ('LowerBack',), 'Spine2': ('Spine1',), 'Neck': ('Neck1',), 'Head': ('Head',)}
for s, S in (('L ', 'Left'), ('R ', 'Right')):
    MAP |= {s + 'Clavicle': (S + 'Shoulder',), s + 'UpperArm': (S + 'Arm', s + 'Forearm', S + 'ForeArm'), s + 'Forearm': (S + 'ForeArm', s + 'Hand', S + 'Hand'), s + 'Hand': (S + 'Hand', s + 'Finger2', S + 'HandIndex1'),
            s + 'Thigh': (S + 'UpLeg', s + 'Calf', S + 'Leg'), s + 'Calf': (S + 'Leg', s + 'Foot', S + 'Foot'), s + 'Foot': (S + 'Foot',), s + 'Toe0': (S + 'ToeBase',)}
def fk(G, hip):
    P = [hip]
    for i in range(1, len(J)): P.append(P[PA[i]] + G[PA[i]] @ OFF[i])
    return np.array(P)
def piece(f, a, b, fps):
    N, off, G, P = bvh(f'{src}/{f}.bvh'); t = np.arange(round(a * 120), round(b * 120), 120 / fps).round().astype(int); G, P = G[:, t], P[:, t]
    hd = G[N['Hips'], 0][:, 2]; Y = axis(np.array(-np.arctan2(hd[0], hd[2])), 1); G = Y @ G; P = P @ Y.T      # the first frame looks ahead
    ln = lambda *n: sum(np.linalg.norm(off[N[k]]) for k in n); k = (np.linalg.norm(OFF[I['L Calf']]) + np.linalg.norm(OFF[I['L Foot']])) / ln('LeftLeg', 'LeftFoot'); W = np.zeros((len(J), len(t), 3, 3))
    for i, n in enumerate(J):
        if n not in MAP: W[i] = W[PA[i]] @ LOC[i]; continue
        c, *d = MAP[n]; A = turn(BP[I[d[0]]] - BP[i], off[N[d[1]]]) if d else np.eye(3); W[i] = G[N[c]] @ A @ BR[i]
        if n[2:] in ('Foot', 'Toe0'):      # flat when the captured one is flat: the first frame stands
            g = G[N[n.startswith('L') and 'LeftFoot' or 'RightFoot']][0]; yaw = axis(np.array(np.arctan2(g[0, 2], g[2, 2])), 1); W[i] = G[N[c.replace('ToeBase', 'Foot')]] @ g.T @ yaw @ BR[i]
    # the middle between the two hip joints follows the capture
    mid = (W[I['Pelvis']] @ OFF[I['Spine']]) + W[I['Spine']] @ ((OFF[I['L Thigh']] + OFF[I['R Thigh']]) / 2); hip = (P[N['LeftUpLeg']] + P[N['RightUpLeg']]) / 2 * k - mid; X = fk(W, hip)
    F = np.minimum(X[I['L Foot'], :, 1] - BP[I['L Foot'], 1], X[I['R Foot'], :, 1] - BP[I['R Foot'], 1]); hip[:, 1] -= np.percentile(F, 12); hip -= hip[0] * [1, 0, 1]
    print(f, 'scale', k.round(4), 'feet above ground, low to high', np.percentile(F - np.percentile(F, 12), [0, 5, 50, 95, 100]).round(3)); return W, hip
def slerp(a, b, u): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); q = a + (b - a) * u; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def local(W): return np.stack([quat(W[i] if p < 0 else np.swapaxes(W[p], -1, -2) @ W[i]) for i, p in enumerate(PA)], 1)
blob, clips = b'', []
for name, parts, fps in MOVES:
    Q = H = None
    for p in parts:
        W, h = piece(*p, fps); q = local(W)
        if Q is None: Q, H = q, h; continue
        n = fps; u = (np.arange(1, n + 1) / (n + 1))[:, None]; e = u * u * (3 - 2 * u); Q = np.concatenate([Q, slerp(Q[-1:], q[:1], e[..., None]), q]); H = np.concatenate([H, H[-1] + (h[0] - H[-1]) * e, h])
    # a loop: the best pair of frames near both ends, then the end leans into the start
    n = len(Q); m = max(3, n // 5); D = np.array([[1 - np.abs((Q[a] * Q[b]).sum(-1)).mean() + 2 * abs(H[a, 1] - H[b, 1]) + .4 * np.abs((Q[a + 1] - Q[a]) - (Q[b] - Q[b - 1])).mean() for b in range(n - m, n)] for a in range(m)]) if len(parts) == 1 else np.zeros((1, 1))
    a, b = np.unravel_index(D.argmin(), D.shape) if len(parts) == 1 else (0, m - 1); b += n - m; Q, H = Q[a:b + 1], H[a:b + 1] - H[a] * [1, 0, 1]; n = len(Q)
    H = H - np.linspace(0, 1, n)[:, None] * (H[-1] - H[0]); w = max(3, round(fps * .4)); u = (np.arange(1, w + 1) / w)[:, None]; e = u * u * (3 - 2 * u); Q[-w:] = slerp(Q[-w:], np.repeat(Q[:1], w, 0), e[..., None]); H[:, [0, 2]] -= (H[:, [0, 2]].max(0) + H[:, [0, 2]].min(0)) / 2
    clips.append(dict(name=name, frames=n, fps=fps, at=len(blob))); blob += (H / HIP).astype('<f4').tobytes() + np.round(Q * 32767).astype('<i2').tobytes(); print('##', name, n, round(n / fps, 1), 's, hip', H.min(0).round(2), H.max(0).round(2), 'loop error', D.min().round(4))
open(OUT + 'moves.bin', 'wb').write(blob); json.dump(dict(clips=clips), open(OUT + 'moves.json', 'w'), separators=(',', ':')); print(len(blob))
