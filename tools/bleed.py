"""Spread leaf colour under the transparent parts of a picture, so that its edges stay green when it shrinks. python tools/bleed.py in.png out.webp"""
import sys
import numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGBA'); a = np.asarray(im, np.float32) / 255; col, al = a[..., :3].copy(), a[..., 3:]
acc, wt = col * al, al.copy()
for r in (1, 2, 4, 8, 16, 32, 64):
    f = lambda q: np.asarray(Image.fromarray((np.clip(q, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    w = f(al[..., 0])[..., None]; c = np.stack([f((col * al)[..., k]) for k in range(3)], -1); hole = wt < .5; acc = np.where(hole, acc + c * .5, acc); wt = np.where(hole, wt + w * .5, wt)
out = np.where(al > .5, col, acc / np.maximum(wt, 1e-3)); mean = (col * al).sum((0, 1)) / al.sum(); out = np.where(wt < .002, mean, out)
Image.fromarray((np.concatenate([np.clip(out, 0, 1), al], -1) * 255).round().astype('u1'), 'RGBA').save(sys.argv[2], quality=88, method=6, exact=True)
