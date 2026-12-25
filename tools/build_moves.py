"""What people do outdoors, from motion capture: data/walk/people/moves.bin and moves.json.

usage: python tools/build_moves.py BVH_DIR [mine]
mine: the visitor's own moves (MINE below) instead, whole bodies, in mine.bin and mine.json
BVH_DIR holds the files named in MOVES (.bvh) of the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, free to use),
BVH conversion by Bruce Hahne: https://github.com/una-dinosauria/cmu-mocap (data/006/06_02.bvh and so on)
Each bone of our people takes the direction and roll of the matching captured bone. Only the joints that move are kept (moves.json: joints); the rest stay as in the bind pose (rest).
Per clip: hip f32x3 per frame in units of the standing hip height, then joint rotations i16x4 (parent space).
"""
import sys, json, numpy as np
src = sys.argv[1]; OUT = 'data/walk/people/'; meta = json.load(open(OUT + 'people.json')); J, PA = meta['joints'], meta['parents']; I = {n: i for i, n in enumerate(J)}
# name, pieces (file, from, to in seconds), frames per second, and what else to know:
#   once   played one time, keeps its own way over the ground; at = the moment a ball or a hand is met (seconds into the clip)
#   pair   the partner's file: a second clip name+'2', both in one frame of reference
#   meet   like pair, but each of the two looks at the other at that moment (seconds in the file); gap = the distance between them then
MOVES = [('jacks', [('22_16', .85, 3.45)], 30, {}), ('squat', [('22_14', .5, 5.8)], 20, {}), ('lunge', [('144_17', 4.6, 21)], 15, {}), ('twist', [('14_06', 27, 43)], 15, {}), ('yoga', [('113_29', .4, 35.6), ('113_28', .4, 42.6)], 10, {}),
    ('taichi', [('12_04', 9, 66)], 10, {}), ('warmup', [('42_01', .4, 9.3)], 12, {}), ('macarena', [('143_35', .5, 9.6)], 20, {}), ('breakdance', [('90_28', 1.7, 5.5), ('85_10', 2.2, 6.3)], 24, {}), ('salsa', [('60_08', 2, 27.5)], 15, dict(pair='61_08')), ('chicken', [('18_15', 1, 12.2)], 15, dict(pair='19_15')),
    ('dribble', [('06_02', 1.8, 4.75)], 24, {}), ('kick', [('10_02', 1.75, 4.5)], 24, dict(once=1, at=[1.17])), ('toss', [('143_20', 2.5, 4.9)], 24, dict(once=1, at=[.65, 1.65])), ('pitch', [('124_01', 1.4, 5.2)], 24, dict(once=1, at=[2.31])), ('bat', [('124_07', 1.2, 4.4)], 24, dict(once=1, at=[1.63])),
    ('sweep', [('14_16', 5, 30)], 12, {}), ('wipe', [('13_20', 3, 29)], 12, {}), ('violin', [('80_36', 2.6, 11.9)], 20, {}), ('explain', [('19_08', .8, 17.2)], 15, {}), ('biglaugh', [('13_14', 3, 9)], 15, {}), ('yawn', [('143_30', .25, 2.9)], 20, dict(once=1)), ('eat', [('79_15', .5, 6.6)], 15, {}), ('clap', [('80_43', 1.55, 4.9)], 30, {}), ('cheer', [('143_25', 3.35, 4.5)], 30, {}), ('wave', [('143_25', .4, 3.35)], 24, {}),
    ('shake', [('18_01', .7, 1.95)], 24, dict(once=1, meet=1.2, pair='19_01')), ('highfive', [('20_11', .75, 1.6)], 30, dict(once=1, meet=1.1, pair='21_11'))]

#   hold   the part (seconds into the clip) that goes to and fro while the pose is held
#   air    off the ground from, to (seconds in the file): the height of the flight is taken out, because the page makes its own
#   ahead  the body turns between these seconds, so that the right arm points straight ahead in the held part
#   mirror left and right changed over
MINE = [('wave', [('14_25', .5, 3.3)], 24, dict(once=1, hold=[1, 1.9])), ('cheer', [('143_25', 3.35, 4.5)], 30, {}), ('clap', [('80_43', 1.55, 4.9)], 30, {}), ('point', [('14_26', 13.6, 15.2)], 24, dict(once=1, hold=[.95, 1.45], ahead=[.1, .6])), ('selfie', [('79_78', 1.5, 9)], 15, {}),
    ('charleston', [('93_03', .5, 3.1)], 30, {}), ('twist', [('141_12', 1, 4)], 30, {}), ('macarena', [('143_35', .5, 9.6)], 20, {}),
    ('lawn', [('111_12', .3, 4.2)], 24, dict(once=1)), ('jump', [('13_39', 1.05, 2.7)], 30, dict(once=1, air=1)), ('leap', [('49_04', 1.1, 2.1)], 30, dict(once=1, air=1)), ('leap2', [('49_04', 1.1, 2.1)], 30, dict(once=1, air=1, mirror=1))]
NAME = 'moves'
if 'mine' in sys.argv[2:]: MOVES, NAME = MINE, 'mine'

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
def mirrored(N, off, G, P):
    S = np.array([-1, 1, 1]); o = lambda n: n.replace('Left', '~').replace('Right', 'Left').replace('~', 'Right') if 'Left' in n or 'Right' in n else {'L': 'R', 'R': 'L'}[n[0]] + n[1:] if n[1:] in ('HipJoint', 'Thumb', 'Thumb_end') else n
    return {o(n): i for n, i in N.items()}, off * S, G * np.outer(S, S), P * S
def piece(f, a, b, fps, frame=None, flip=False):      # frame: (rotation, origin) shared by two people
    N, off, G, P = (mirrored if flip else lambda *x: x)(*bvh(f'{src}/{f}.bvh')); t = np.arange(round(a * 120), round(b * 120), 120 / fps).round().astype(int); G, P = G[:, t], P[:, t]
    hd = G[N['Hips'], 0][:, 2]; Y = axis(np.array(-np.arctan2(hd[0], hd[2])), 1) if frame is None else frame[0]; G = Y @ G; P = (P - (0 if frame is None else frame[1])) @ Y.T      # the first frame looks ahead
    ln = lambda *n: sum(np.linalg.norm(off[N[k]]) for k in n); k = (np.linalg.norm(OFF[I['L Calf']]) + np.linalg.norm(OFF[I['L Foot']])) / ln('LeftLeg', 'LeftFoot'); W = np.zeros((len(J), len(t), 3, 3))
    for i, n in enumerate(J):
        if n not in MAP: W[i] = W[PA[i]] @ LOC[i]; continue
        c, *d = MAP[n]; A = turn(BP[I[d[0]]] - BP[i], off[N[d[1]]]) if d else np.eye(3); W[i] = G[N[c]] @ A @ BR[i]
        if n[2:] in ('Foot', 'Toe0'):      # flat when the captured one is flat: the first frame stands
            g = G[N[n.startswith('L') and 'LeftFoot' or 'RightFoot']][0]; yaw = axis(np.array(np.arctan2(g[0, 2], g[2, 2])), 1); W[i] = G[N[c.replace('ToeBase', 'Foot')]] @ g.T @ yaw @ BR[i]
    # the middle between the two hip joints follows the capture
    mid = (W[I['Pelvis']] @ OFF[I['Spine']]) + W[I['Spine']] @ ((OFF[I['L Thigh']] + OFF[I['R Thigh']]) / 2); hip = (P[N['LeftUpLeg']] + P[N['RightUpLeg']]) / 2 * k - mid; X = fk(W, hip)
    F = np.minimum(X[I['L Foot'], :, 1] - BP[I['L Foot'], 1], X[I['R Foot'], :, 1] - BP[I['R Foot'], 1]); hip[:, 1] -= np.percentile(F, 12); hip -= hip[0] * [1, 0, 1] * (frame is None)
    print(f, 'scale', k.round(4), 'feet above ground, low to high', np.percentile(F - np.percentile(F, 12), [0, 5, 50, 95, 100]).round(3)); return W, hip
def slerp(a, b, u): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); q = a + (b - a) * u; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def local(W): return np.stack([quat(W[i] if p < 0 else np.swapaxes(W[p], -1, -2) @ W[i]) for i, p in enumerate(PA)], 1)
KEEP = [i for i, n in enumerate(J) if n in MAP]; REST = np.stack([quat(L) for L in LOC])
def together(f, g, t, a, b):      # the frame two people share: ahead = across the line between them, origin = the middle of the piece
    (N, _, _, P), (_, _, _, R) = bvh(f'{src}/{f}.bvh'), bvh(f'{src}/{g}.bvh'); p, q = P[N['Hips']], R[N['Hips']]; flat = np.array([1, 0, 1])
    if t is not None: k = round(t * 120); d = (q[k] - p[k]) * flat; y = np.arctan2(d[0], d[2]); return [(axis(np.array(-y), 1), p[k] * flat), (axis(np.array(-y - np.pi), 1), q[k] * flat)], np.linalg.norm(d)
    s = slice(round(a * 120), round(b * 120)); return [(np.eye(3), (p[s].mean(0) + q[s].mean(0)) / 2 * flat)] * 2, 0
def loop(Qs, Hs, fps, search):      # the best pair of frames near both ends, then the end leans into the start; two people turn round together
    n = len(Qs[0]); m = max(3, n // 5); D = np.zeros((1, 1)); a, b = 0, n - 1
    if search:
        D = np.array([[sum(1 - np.abs((Q[a] * Q[b]).sum(-1)).mean() + 2 * abs(H[a, 1] - H[b, 1]) / HIP + (.6 * np.linalg.norm(H[a] - H[b]) / HIP if len(Qs) > 1 else 0) + .4 * np.abs((Q[a + 1] - Q[a]) - (Q[b] - Q[b - 1])).mean() for Q, H in zip(Qs, Hs)) for b in range(n - m, n)] for a in range(m)]); a, b = np.unravel_index(D.argmin(), D.shape); b += n - m
    out = []
    for Q, H in zip(Qs, Hs):
        Q, H = Q[a:b + 1].copy(), H[a:b + 1].copy(); n = len(Q); H = H - np.linspace(0, 1, n)[:, None] * (H[-1] - H[0]); w = max(3, round(fps * .4)); u = (np.arange(1, w + 1) / w)[:, None]; e = u * u * (3 - 2 * u); Q[-w:] = slerp(Q[-w:], np.repeat(Q[:1], w, 0), e[..., None])
        if len(Qs) == 1: H[:, [0, 2]] -= (H[:, [0, 2]].max(0) + H[:, [0, 2]].min(0)) / 2
        out.append((Q, H))
    return out, D.min()
blob, clips = REST.astype('<f4').tobytes(), []
for name, parts, fps, X in MOVES:
    files = [parts] + ([[(X['pair'], *parts[0][1:])]] if 'pair' in X else []); frames, gap = together(parts[0][0], X['pair'], X.get('meet'), *parts[0][1:]) if 'pair' in X else ([None], 0); Qs, Hs = [], []
    for ps, fr in zip(files, frames):
        Q = H = None
        for p in ps:
            W, h = piece(*p, fps, fr, 'mirror' in X); q = local(W)
            if Q is None: Q, H = q, h; continue
            n = fps; u = (np.arange(1, n + 1) / (n + 1))[:, None]; e = u * u * (3 - 2 * u); Q = np.concatenate([Q, slerp(Q[-1:], q[:1], e[..., None]), q]); H = np.concatenate([H, H[-1] + (h[0] - H[-1]) * e, h])
        Qs.append(Q); Hs.append(H)
    done, err = (list(zip(Qs, Hs)), 0) if X.get('once') else loop(Qs, Hs, fps, len(parts) == 1)
    for i, (Q, H) in enumerate(done):
        c = dict(name=name + ('2' if i else ''), frames=len(Q), fps=fps, at=len(blob))
        if X.get('once'): c['once'] = 1
        if 'hold' in X: c['hold'] = X['hold']
        if 'ahead' in X:
            G = []
            for i in range(len(J)): m = mat(Q[:, i]); G.append(m if PA[i] < 0 else G[PA[i]] @ m)
            Y = fk(G, H); k = round(sum(X['hold']) / 2 * fps); v = Y[I['R Hand'], k] - Y[I['R UpperArm'], k]; u = np.clip((np.arange(len(H)) / fps - X['ahead'][0]) / (X['ahead'][1] - X['ahead'][0]), 0, 1); a = -np.arctan2(v[0], v[2]) * u * u * (3 - 2 * u); T = axis(a, 1)
            Q = Q.copy(); Q[:, 0] = quat(T @ G[0]); H = np.einsum('tij,tj->ti', T, H - H[k] * [1, 0, 1]); print('   turned', np.degrees(a[-1]).round(1))
        if 'air' in X:      # both feet up = the longest stretch with the lower foot off the ground
            G = []
            for i in range(len(J)): m = mat(Q[:, i]); G.append(m if PA[i] < 0 else G[PA[i]] @ m)
            Y = fk(G, H); low = np.min([np.minimum(Y[I[s + 'Foot'], :, 1] - BP[I[s + 'Foot'], 1], Y[I[s + 'Toe0'], :, 1] - BP[I[s + 'Toe0'], 1]) for s in ('L ', 'R ')], 0); up = low > .03; e = np.flatnonzero(np.diff(np.r_[0, up, 0])); k = np.argmax(e[1::2] - e[::2]); a, b = e[2 * k] - 1, e[2 * k + 1]
            a = max(a, 0); b = min(b, len(H) - 1); t = np.arange(len(H)) / fps; H = H.copy(); H[:, 1] -= np.where((t > a / fps) & (t < b / fps), 4.905 * (t - a / fps) * (b / fps - t), 0); H[:, [0, 2]] -= np.linspace(0, 1, len(H))[:, None] * (H[-1] - H[0])[[0, 2]]; c['air'] = [round(a / fps, 3), round(b / fps, 3)]; print('   air', c['air'], 'feet', low.round(2), 'hip', (H[:, 1] / HIP).round(2))
        if 'at' in X:      # aim = where the ball goes, as an angle from straight ahead to the left: the way the hand or the toe moves at that moment
            c['hit'] = X['at']; k = I[{'kick': 'R Toe0', 'toss': 'L Hand'}.get(name, 'R Hand')]; G = []      # the one who tosses is left-handed
            for i in range(len(J)): m = mat(Q[:, i]); G.append(m if PA[i] < 0 else G[PA[i]] @ m)
            f = round(X['at'][-1] * fps); v = fk(G, H)[k]; v = v[f + 1] - v[f - 1]; c['aim'] = round(float(np.arctan2(v[0], v[2])), 3); print('   aim', c['aim'], v.round(2))
        if gap: c['gap'] = round(float(gap * .0562), 3); c['hit'] = [round(X['meet'] - parts[0][1], 3)]
        clips.append(c); blob += (H / HIP).astype('<f4').tobytes() + np.round(Q[:, KEEP] * 32767).astype('<i2').tobytes(); print('##', c['name'], len(Q), round(len(Q) / fps, 1), 's, hip', H.min(0).round(2), H.max(0).round(2), 'loop error', round(float(err), 4), gap and c['gap'])
        blob += b'\0' * (-len(blob) % 4)
open(OUT + NAME + '.bin', 'wb').write(blob); json.dump(dict(joints=KEEP, clips=clips), open(OUT + NAME + '.json', 'w'), separators=(',', ':')); print(len(blob))
