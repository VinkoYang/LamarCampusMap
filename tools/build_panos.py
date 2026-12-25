"""Turn the field table of 360 photos into what the 3D campus and the 2D map read.

    python tools/build_panos.py "<.../04_data/field_2026-12-24/C_360>"

Writes data/walk/panos.json (3D, all points), data/panos.json (2D map, outdoor points only) and copies
the photos to data/panos/ (4096 x 2048), data/panos/ball/ (1024 x 512) and data/panos/hd/ (8000 x 4000, WebP; the 3D campus on a computer).
The photos are public once pushed: check faces and number plates first; HIDE lists what gets blurred.
"""
import json
import math
import shutil
import sys
from concurrent.futures import ThreadPoolExecutor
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

# Number plates and people, blurred in every copy that goes public: left, top, right, bottom in the 8000 x 4000 photo.
# Found by eye on 2026-12-25 on enlarged pieces of all 53 photos at 8000 x 4000: every car whose front or back shows and every
# figure that could be a person, also where nothing can be read. 031 has the only face: somebody behind the newspaper box.
HIDE = {
    '007': [(5284, 1986, 5298, 1999)], '009': [(2480, 2028, 2492, 2039)],
    '010': [(1113, 2078, 1137, 2098), (1424, 2086, 1453, 2111)],
    '012': [(3633, 1910, 3672, 1947), (3602, 1940, 3618, 1965), (3764, 1944, 3782, 1968)],
    '014': [(1008, 2003, 1028, 2014)], '028': [(6134, 1999, 6154, 2011)], '029': [(326, 2002, 352, 2017)],
    '031': [(592, 1973, 628, 1998), (4687, 2035, 4727, 2066)],
    '032': [(155, 1995, 173, 2007), (272, 1993, 289, 2005), (512, 1997, 529, 2010)], '033': [(7621, 2001, 7645, 2013)],
    '034': [(2678, 2002, 2697, 2016), (3732, 1992, 3777, 2023), (4258, 2002, 4283, 2022), (4379, 1986, 4410, 2012), (4613, 1980, 4648, 2008)],
    '035': [(727, 2027, 782, 2055), (3213, 1980, 3273, 2014), (3297, 1988, 3328, 2014), (3590, 1990, 3621, 2014), (3918, 1975, 3953, 2000),
            (4028, 1993, 4048, 2010), (4723, 2000, 4793, 2031)],
    '036': [(6546, 1933, 6568, 1946)], '037': [(7906, 2050, 7941, 2070), (4688, 1970, 4706, 1998)], '038': [(6232, 1998, 6257, 2015)],
    '042': [(543, 1905, 564, 1952)], '043': [(748, 1998, 773, 2016), (943, 1999, 959, 2012), (167, 1975, 187, 1987)],
    '045': [(1766, 2043, 1797, 2065)], '049': [(3551, 2031, 3568, 2046)], '051': [(2720, 2038, 2740, 2050)],
    '052': [(6581, 1982, 6596, 1994), (6652, 1982, 6669, 1993), (6699, 1980, 6723, 1994), (6779, 1980, 6801, 1994), (6827, 1980, 6845, 1993), (6861, 1980, 6881, 1994)],
    '055': [(6738, 1996, 6770, 2023), (6910, 1996, 6941, 2016), (6914, 2020, 6938, 2035)],
    '056': [(3621, 2014, 3672, 2049), (5865, 2142, 5897, 2195), (7803, 2035, 7830, 2055), (132, 2024, 157, 2043)],
    '058': [(5168, 2033, 5187, 2055), (5481, 2049, 5496, 2061)]}


def publish(src, dst, boxes, quality=93):
    if not boxes and dst.suffix == src.suffix:
        return shutil.copyfile(src, dst)
    im = Image.open(src).convert('RGB')
    k = im.width / 8000
    for box in boxes or []:
        box = [math.floor(box[0] * k), math.floor(box[1] * k), math.ceil(box[2] * k), math.ceil(box[3] * k)]
        part = im.crop(box)
        # down to a few cells and up again: nothing to sharpen back
        im.paste(part.resize((max(1, part.width // 9), max(1, part.height // 9)), Image.BOX).resize(part.size, Image.BICUBIC), box[:2])
    if dst.suffix == '.webp':
        im.save(dst, quality=quality, method=4)
    else:
        im.save(dst, quality=quality, subsampling=0)


def publish_all(src, name):
    boxes, pano = HIDE.get(name[:3]), ROOT / 'data/panos'
    publish(src / '全景_4096' / name, pano / name, boxes)
    publish(src / '魔球贴图_1024' / name, pano / 'ball' / name, boxes)
    publish(src / '全景_8000' / name, (pano / 'hd' / name).with_suffix('.webp'), boxes, 82)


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
    for d in ('ball', 'hd'):
        (ROOT / 'data/panos' / d).mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda p: publish_all(src, p['file']), points))
    for p in points:
        p = dict(p, taken=p['taken'][:10].replace(':', '-'))
        move(p)
        walk.append({k: p[k] for k in KEEP} | ({'of': BEHIND[p['id']]} if p['id'] in BEHIND else {}))
        if not p['indoor']:
            flat.append({'id': p['id'], 'lng': p['lng'], 'lat': p['lat'], 'heading': p['heading'],
                         'file': f"data/panos/{p['file']}", 'caption': p['caption'], 'taken': p['taken']}
                        | ({'building': p['building']} if p['building'] else {}))
    (ROOT / 'data/walk/panos.json').write_text('{"panos": [\n' + ',\n'.join(map(row, walk)) + '\n]}\n', encoding='utf-8', newline='\n')
    about = json.loads((ROOT / 'data/panos.json').read_text(encoding='utf-8'))['about']
    (ROOT / 'data/panos.json').write_text('{\n "about": ' + json.dumps(about, ensure_ascii=False) + ',\n "panos": [\n' + ',\n'.join(map(row, flat)) + '\n]}\n', encoding='utf-8', newline='\n')
    print(len(walk), 'points for the 3D campus,', len(flat), 'for the 2D map')


if __name__ == '__main__':
    main(sys.argv[1])
