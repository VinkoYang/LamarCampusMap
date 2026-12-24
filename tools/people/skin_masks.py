"""Bake a skin mask for each avatar's head texture: white where the texture shows skin.

  python tools/people/skin_masks.py D:/rocketbox_cache/avatars safety/people [preview.png]

Rocketbox paints hair caps and ponytails into the head texture, often in a colour close
to the skin (blond, light brown), so a colour match alone recolours the hair too. Skin is
also smooth where hair has strands: the mask takes pixels near the avatar's own skin
colour AND low in local variation of log luminance, keeps the big regions, and fills
holes (lips, eyelids). Hair is the rest of the painted texture, outside the corner that
holds eyeballs, teeth and tongue (bottom left in every Rocketbox head layout checked).
One 128 px PNG per avatar, <id>.skin.png: red = skin, green = hair.
"""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, dst = sys.argv[1], sys.argv[2]
preview = sys.argv[3] if len(sys.argv) > 3 else None
N = 256
tiles = []
for d in sorted(glob.glob(os.path.join(src, '*'))):
    pid = os.path.basename(d)
    if not os.path.exists(os.path.join(dst, pid + '.glb')): continue
    heads = glob.glob(os.path.join(d, 'Textures', '*head_color.*'))
    if not heads: print(pid, 'no head texture'); continue
    im = np.asarray(Image.open(heads[0]).convert('RGB').resize((N, N), Image.LANCZOS), float) / 255
    lin = im ** 2.2; Y = np.maximum(lin @ [.299, .587, .114], .004)
    L = np.log(Y); m = nd.uniform_filter(L, 5); s = np.sqrt(np.maximum(nd.uniform_filter(L * L, 5) - m * m, 0))
    u, v = (lin[..., 2] - Y) / Y, (lin[..., 0] - Y) / Y
    warm = (v > .2) & (Y > .05)
    if warm.sum() < 200: sk = np.zeros((N, N), bool)
    else:
        calm = warm & (s < np.percentile(s[warm], 20))
        ref = np.median(u[calm]), np.median(v[calm])
        sk = (np.hypot(u - ref[0], v - ref[1]) < .35) & (s < .10) & (Y > .03)
        sk = nd.binary_closing(nd.binary_opening(sk), iterations=3)
        lab, n = nd.label(sk)
        if n:   # the face with ears and neck is one big region; hair that passed the test lies in islands
            size = nd.sum(sk, lab, range(1, n + 1)); sk = np.isin(lab, 1 + np.where(size > max(150, .15 * size.max()))[0])
        sk = nd.binary_fill_holes(sk)
    yy, xx = np.mgrid[0:N, 0:N] / N
    hair = ~nd.binary_dilation(sk, iterations=2) & (Y > .004) & ~((xx < .45) & (yy > .6))
    hair = nd.binary_opening(hair)
    if pid.startswith(('Fire_', 'Police_')): hair[:] = False   # hood and balaclava, not hair
    sk, hair = nd.gaussian_filter(sk.astype(float), 1.5), nd.gaussian_filter(hair.astype(float), 1.)
    rgb = np.stack([sk, hair, np.zeros_like(sk)], -1)
    Image.fromarray((rgb * 255).astype(np.uint8)).resize((128, 128), Image.LANCZOS).save(os.path.join(dst, pid + '.skin.png'), optimize=True)
    print(pid, 'skin %.2f hair %.2f' % (sk.mean(), hair.mean()))
    tiles.append(np.concatenate([im, rgb * .7 + im * .3], 1))
if preview and tiles:
    rows = [np.concatenate(tiles[i:i + 4] + [np.zeros_like(tiles[0])] * (4 - len(tiles[i:i + 4])), 1) for i in range(0, len(tiles), 4)]
    Image.fromarray((np.concatenate(rows, 0) * 255).astype(np.uint8)).resize((1024, 128 * len(rows))).save(preview)
