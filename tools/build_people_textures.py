"""Rocketbox TGA textures to WebP. usage: python tools/build_people_textures.py ROCKETBOX_DIR OUT_DIR"""
import sys, glob, os
from PIL import Image
src, out = sys.argv[1:]
for d in sorted(glob.glob(src + '/*_Adult_*')):
    n = os.path.basename(d)
    for k, s in (('body', 1024), ('head', 512), ('opacity', 512)):
        f = glob.glob(f'{d}/Textures/*_{k}_color.tga')
        if not f: Image.new('RGBA', (8, 8)).save(f'{out}/{n}_{k}.webp'); continue      # short hair: nothing see-through
        im = Image.open(f[0]); im = im.convert('RGBA' if k == 'opacity' else 'RGB').resize((s, s), Image.LANCZOS)
        im.save(f'{out}/{n}_{k}.webp', quality=80, method=6)
print(sum(os.path.getsize(f) for f in glob.glob(out + '/*')) / 1e6, 'MB')
