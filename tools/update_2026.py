"""Bring data/walk/world.json up to the official 2026-27 campus map. Run after build_walk.py.
Gone: footprints from older maps where the 2024-26 lidar shows bare ground. Named: new buildings that older maps lack."""
import json, pathlib
F = pathlib.Path(__file__).resolve().parent.parent / 'data/walk/world.json'; w = json.load(open(F, encoding='utf-8'))
GONE_ID = {'custodial-services', 'human-resources-annex'}; # the two grandstands are drawn seat row by seat row in js/walk/fields.js instead of as solid blocks
GONE_ID |= {'bldg-822794066', 'bldg-822794067'}; GONE = [(267, -287), (277, -301), (260, -298), (-808, -804), (-821, -743)]
NEW = {(178, 43): ('carolyn-j-keating-engineering-building', 'Carolyn J. Keating Engineering Building', 'Keating Engineering')}
near = lambda b, p: abs(b['c'][0] - p[0]) < 3 and abs(b['c'][1] - p[1]) < 3
n = len(w['buildings']); w['buildings'] = [b for b in w['buildings'] if b['id'] not in GONE_ID and not (b['src'] == 'guess' and any(near(b, p) for p in GONE))]
for b in w['buildings']:
    for p, (i, name, short) in NEW.items():
        if near(b, p): b.update(id=i, name=name, short=short)
json.dump(w, open(F, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('buildings', n, '->', len(w['buildings']))
