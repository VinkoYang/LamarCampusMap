"""More people to choose from: adds avatars that are not in data/walk/people/ yet, without touching the others or the motion.

usage: python tools/add_people.py ROCKETBOX_AVATARS BUILT_DIR...
ROCKETBOX_AVATARS = .../Microsoft-Rocketbox/Assets/Avatars (textures); BUILT_DIR = output of build_people.py, later ones win
The new ones are marked extra: a visitor can pick them, the crowd does not use them.
"""
import sys, json, glob, os, shutil
from PIL import Image
src, *built = sys.argv[1:]; OUT = 'data/walk/people/'; meta = json.load(open(OUT + 'people.json')); old = {p['id'] for p in meta['people'] if not p.get('extra')}
new = {}
for b in built:
    m = json.load(open(b + '/people.json')); assert m['joints'] == meta['joints'] and m['parents'] == meta['parents']
    for p in m['people']:
        if p['id'] not in old and p['tri'][1]: new[p['id']] = (b, p)
def add(a):
    n, (b, p) = a; total = 0; shutil.copy(f'{b}/{n}.bin', f'{OUT}{n}.bin'); T = glob.glob(f'{src}/*/{n}/Textures/')[0]
    for i, (k, s) in enumerate((('body', 1024), ('head', 512), ('opacity', 512))):
        f = glob.glob(f'{T}*_{k}_color*.tga') or [t for t in glob.glob(f'{T}*_color.tga') if k == 'opacity' and '_body_' not in t and '_head_' not in t]      # a helmet, a mask, a scarf
        if not f or not p['tri'][i]: im = Image.new('RGBA', (8, 8))
        else: im = Image.open(f[0]).convert('RGBA' if k == 'opacity' else 'RGB').resize((s, s), Image.LANCZOS)
        if not f and p['tri'][i]: print('!! no', k, n)
        im.save(f'{OUT}{n}_{k}.webp', quality=78, method=6); total += os.path.getsize(f'{OUT}{n}_{k}.webp')
    total += os.path.getsize(f'{OUT}{n}.bin'); p['extra'] = 1; return total
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(6) as X: total = sum(X.map(add, sorted(new.items())))
meta['people'] = [p for p in meta['people'] if not p.get('extra')] + [p for _, (_, p) in sorted(new.items(), key=lambda a: a[0])]
json.dump(meta, open(OUT + 'people.json', 'w'), separators=(',', ':')); print(len(new), 'new,', len(meta['people']), 'in all,', round(total / 1e6, 1), 'MB')
