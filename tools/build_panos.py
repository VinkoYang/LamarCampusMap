"""Turn the field table of 360 photos into what the 3D campus and the 2D map read.

    python tools/build_panos.py "<.../04_data/field_2026-12-24/C_360>"

Writes data/walk/panos.json (3D, all points), data/panos.json (2D map, outdoor points only) and copies
the photos to data/panos/ (4096 x 2048) and data/panos/ball/ (1024 x 512).
The photos are public once pushed: check faces and number plates first; HIDE lists what gets blurred.
"""
import json
import math
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
# Points a few metres apart: only the first stands on the campus, the other is reached by an arrow inside the photo.
BEHIND = {'028': '029', '057': '058', '061': '060'}
# The lens was 1.2 m above the ground at every point (as told by the photographer; js/walk/orbs.js).
# Where the camera really stood, read from the picture itself: the phone that logged the position was carried a few metres off.
# id: (x, y) in campus metres; indoors (x, z) on the floor plan. Bearings of walls, corners and doors against the plan or the model.
FIX = {'007': (124.3, 113.2), '008': (102.1, 106.8), '009': (78.3, 112.4), '010': (105.9, 140.7), '011': (313.2, 173.6), '012': (235.9, 227.7), '013':
       (196.6, 211.2), '014': (159.8, 266.0), '015': (222.4, 310.2), '016': (111.5, 287.4), '017': (80.6, 302.8), '018': (29.2, 327.1), '019': (36.5,
       357.8), '020': (6.98, 368.86), '021': (25.1, 383.1), '022': (-20.2, 349.5), '023': (-33.5, 415.5), '024': (-64.8, 455.4), '026': (-106.2, 488.0),
       '027': (-134.2, 514.9), '028': (-115.6, 402.1), '029': (-118.1, 393.9), '030': (-186.2, 404.2), '031': (-247.8, 409.0), '032': (-250.7, 476.8),
       '033': (-147.2, 375.0), '034': (-166.5, 295.7), '035': (-176.7, 256.4), '036': (-174.0, 139.4), '037': (-169.9, 104.0),
       '038': (-122.8, 101.8), '039': (-86.2, 61.4), '040': (-38.4, 52.9), '041': (-26.6, -5.8), '042': (10.6, 4.6), '056': (71.8, 158.4), '043':
       (10.6, -26.8), '044': (80.7, 28.1), '045': (32.4, 62.5), '047': (18.9, 48.6), '048': (4.2, 29.9), '049': (-59.2, 154.9),
       '051': (-15.2, 201.8), '052': (-34.2, 233.2), '053': (8.4, 288.6), '054': (36.3, 263.9), '055': (44.0, 202.2), '057': (19.5, 137.9), '058': (18.6, 147.9)}
# Degrees to add to the heading. Under the west porch of Setzer the sun was hidden and the compass was off; the rest from corners of buildings.
TURN = {'022': -0.6, '026': 6.5, '028': 12, '029': 22.4, '032': -2, '033': 3.5, '042': -3.5, '043': 2.5, '057': 3, '058': 1.2}
INSIDE = {'059': (16.7, -17.6), '060': (-34.0, -16.3), '061': (-33.15, -17.2)}
KEEP = ('id', 'slug', 'x', 'y', 'heading', 'caption', 'name_zh', 'building', 'taken', 'indoor', 'file')

# Number plates and passers-by, blurred in the copy that goes public: left, top, right, bottom in the 4096 x 2048 photo.
# Checked by eye at full size on 2026-12-25, all 53. Nobody's face can be made out; the two people are small and far off.
HIDE = {'010': [(570, 1064, 582, 1074), (729, 1068, 744, 1081)], '012': [(1860, 978, 1880, 997)],
        '031': [(2400, 1042, 2420, 1058)], '034': [(1911, 1020, 1934, 1036), (2242, 1017, 2258, 1030), (2362, 1014, 2380, 1028)],
        '035': [(372, 1038, 392, 1052), (1650, 1014, 1676, 1031), (1688, 1018, 1704, 1031), (1838, 1019, 1854, 1031), (2006, 1011, 2024, 1024),
                (2418, 1024, 2454, 1040)], '037': [(4048, 1040, 4066, 1052)], '045': [(1334, 1022, 1348, 1050)],
        '055': [(3450, 1022, 3466, 1036), (3538, 1022, 3554, 1036)], '056': [(1854, 1031, 1880, 1049), (3003, 1097, 3019, 1124)]}


def publish(src, dst, boxes):
    if not boxes:
        return shutil.copyfile(src, dst)
    im = Image.open(src).convert('RGB')
    k = im.width / 4096
    for box in boxes:
        box = [round(v * k) for v in box]
        part = im.crop(box)
        # down to a few cells and up again: nothing to sharpen back
        im.paste(part.resize((max(1, part.width // 9), max(1, part.height // 9)), Image.BOX).resize(part.size, Image.BICUBIC), box[:2])
    im.save(dst, quality=93, subsampling=0)


def row(p):
    """One point on one line, so that a diff shows which point changed."""
    return '  ' + json.dumps(p, ensure_ascii=False)


def move(p):
    p['heading'] = round((p['heading'] + TURN.get(p['id'], 0)) % 360, 1)
    if p['id'] in INSIDE:       # the same turn and shift as js/walk/cherry.js
        a, b = INSIDE[p['id']]
        p['indoor'] = dict(p['indoor'], x=a, z=b)
        c, s = math.cos(.808952), math.sin(.808952)
        x, y = round(20.4 + c * a + s * b, 1), round(101.2 + s * a - c * b, 1)
    elif p['id'] in FIX:
        x, y = FIX[p['id']]
    else:
        return
    # metres to degrees at the latitude of the campus
    p['lng'] = round(p['lng'] + (x - p['x']) / 96480, 7)
    p['lat'] = round(p['lat'] + (y - p['y']) / 110850, 7)
    p['x'], p['y'] = x, y


def main(src):
    src = Path(src)
    points = json.loads((src / 'panos_field.json').read_text(encoding='utf-8'))['panos']
    walk, flat = [], []
    (ROOT / 'data/panos/ball').mkdir(parents=True, exist_ok=True)
    for p in points:
        p = dict(p, taken=p['taken'][:10].replace(':', '-'))
        move(p)
        walk.append({k: p[k] for k in KEEP} | ({'of': BEHIND[p['id']]} if p['id'] in BEHIND else {}))
        if not p['indoor']:
            flat.append({'id': p['id'], 'lng': p['lng'], 'lat': p['lat'], 'heading': p['heading'],
                         'file': f"data/panos/{p['file']}", 'caption': p['caption'], 'taken': p['taken']}
                        | ({'building': p['building']} if p['building'] else {}))
        publish(src / '全景_4096' / p['file'], ROOT / 'data/panos' / p['file'], HIDE.get(p['id']))
        publish(src / '魔球贴图_1024' / p['file'], ROOT / 'data/panos/ball' / p['file'], HIDE.get(p['id']))
    (ROOT / 'data/walk/panos.json').write_text('{"panos": [\n' + ',\n'.join(map(row, walk)) + '\n]}\n', encoding='utf-8', newline='\n')
    about = json.loads((ROOT / 'data/panos.json').read_text(encoding='utf-8'))['about']
    (ROOT / 'data/panos.json').write_text('{\n "about": ' + json.dumps(about, ensure_ascii=False) + ',\n "panos": [\n' + ',\n'.join(map(row, flat)) + '\n]}\n', encoding='utf-8', newline='\n')
    print(len(walk), 'points for the 3D campus,', len(flat), 'for the 2D map')


if __name__ == '__main__':
    main(sys.argv[1])
