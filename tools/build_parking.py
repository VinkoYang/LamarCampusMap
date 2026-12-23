"""Build data/parking.json: Lamar parking lots with their permit rules.

Sources (both on lamar.edu, same base drawing):
  - "LU Building & Parking Map 2026-2027": current permit rules (LEGEND below,
    copied from its legend) and lot colours (COLOR_ALL_PERMIT). Its text is
    outlined, so it has no text layer.
  - "LU Building & Parking Map 2024-2025": has a text layer, so it gives the
    page position of every lot and building-number label. Lots new in
    2026-27 are added by hand in EXTRA_LABELS (measured on the rendered page).
The PDF is a drawn map, not a survey, so lot positions are found like this:
  1. read every text label and its position on the page (pypdf);
  2. building-number labels whose building we already have (by name) are
     control points page -> lng/lat; a locally weighted affine fit is used
     because the drawing's scale is not uniform (leave-one-out error is
     printed; ~15 m median when this was written);
  3. each lot label ("F-3", "T6") is placed with that fit;
  4. a lot gets an OSM parking polygon when it is the only lot label inside
     (or within 25 m of) that polygon; otherwise it stays an approximate point.
Permit rules are copied from the PDF's parking legend (LEGEND below).

usage:  python tools/build_parking.py MAP.pdf OSM_RAW.json
"""
import json, math, os, re, sys
import numpy as np
import pypdf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'data', 'parking.json')
MAP_NAME = 'LU Building & Parking Map 2026-2027'
MAP_URL = 'https://www.lamar.edu/_files/documents/finance-operations/lu-building-and-parking-map-26-27.pdf'
# lots printed only on the 2026-27 map: page position (PDF points, y up) of the label
EXTRA_LABELS = {'F-8': (352.0, 760.0)}

# building number on the map -> building id in data/buildings.geojson (matched by name)
NUM = {'29': 'cherry-engineering', '35': 'lucas-engineering', '23': 'maes', '37': 'mary-john-gray-library', '57': 'setzer-student-center',
       '61': 'chemistry', '66': 'hayes-biology', '24': 'education', '51': 'carl-parker-building', '59': 'social-behavioral-sciences',
       '55': 'archer-building', '58': 'geology', '54': 'h-c-galloway-college-of-business', '53': 'wimberly', '34': 'plummer',
       '74': 'montagne-center', '47': 'sheila-umphrey-recreational-sports-center', '48': 'communication', '50': 'university-police',
       '38': 'brooks-shivers-dining-hall', '21': 'speech-and-hearing', '22': 'hydraulics-lab', '60': 'science-auditorium',
       '62': 'health-human-performance-complex-building-a', '64': 'health-human-performance-complex-building-b', '63': 'art-house',
       '69': 'art', '70': 'dishman-art-museum', '71': 'mamie-mcfaddin-ward', '67': 'james-m-jimmy-simmons-music-building',
       '56': 'barnes-noble-at-lamar-university', '73': 'lamar-university-shipping-and-receiving', '76': 'dauphin-athletic-complex',
       '19': 'monroe-hall-cardinal-village-v', '25': 'morris-hall-cardinal-village-ii', '27': 'gentry-hall-cardinal-village-i',
       '68': 'theater-arts'}

# "LAMAR UNIVERSITY PARKING LEGEND" of the 2026-2027 map, as written there
LEGEND = {
    'employee': ('Employee permit: faculty, administration, full-time staff',
                 'A-4 A-6 C-1 D-4 D-7 F-3 F-7 F-8 G-2 G-3 G-6 G-9 H-6 H-7 J-5 J-7'),
    'gated': ('Gated employee parking', 'A-3 C-5 D-5 D-8 E-1 E-2 E-3 E-5 F-4 G-1 G-4 G-5 G-8'),
    'visitor': ('Visitor parking 7 AM–5 PM', 'C-3 E-2 E-4 F-3 F-6 F-7 G-3 G-7 G-9 H-1 H-3 H-4 H-5 H-6 H-7'),
    'temporary': ('Temporary all-permit parking', 'T-1 T-2 T-3 T-5 T-6 T-7 T-8 T-9 T-10'),
    'motorcycle': ('Motorcycle parking', 'C-1 C-3 E-4 F-3 F-4 F-5 H-3'),
    'ev': ('Electric car charging (4-hour limit)', 'A-5 D-4'),
}
# lots the legend does not list but that are drawn in the "All Permit Parking /
# No Letter Permit" green on the 2026-27 map (colour sampled around each label)
COLOR_ALL_PERMIT = 'A-2 A-5 C-2 C-4 D-1 D-2 F-1 F-2 H-2 J-4 J-6'.split()
ALL_PERMIT = 'All permit parking (no letter permit needed)'
LOT_NOTES = {
    'C-1': 'All permits after 12 noon only; senior permits 7 AM–12 PM.',
    'D-1': 'Compact cars only.',
}
LOT_RE = re.compile(r'([A-JT])-?(\d{1,2})')


def page_items(pdf):
    items = []
    def v(text, cm, tm, fd, fs):
        s = text.strip()
        if s:
            items.append((s, tm[4] * cm[0] + tm[5] * cm[2] + cm[4], tm[4] * cm[1] + tm[5] * cm[3] + cm[5]))
    pypdf.PdfReader(pdf).pages[0].extract_text(visitor_text=v)
    # the legend and the grid ruler are at the page bottom / left edge
    return [(s, x, y) for s, x, y in items if y > 300 and x > 40]


def local_fit(x, y, pts, sig=70.0):
    A = np.array([[px, py, 1.0] for px, py, _ in pts]); L = np.array([c for _, _, c in pts])
    w = np.sqrt(np.exp(-((A[:, 0] - x) ** 2 + (A[:, 1] - y) ** 2) / (2 * sig * sig)) + 1e-6)[:, None]
    sol, *_ = np.linalg.lstsq(A * w, L * w, rcond=None)
    q = np.array([x, y, 1.0]) @ sol
    return [round(float(q[0]), 6), round(float(q[1]), 6)]


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(30.04)), (a[1] - b[1]) * 110540)


def in_ring(p, ring):
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def ring_dist(p, ring):
    best = 1e9
    for a, b in zip(ring, ring[1:]):
        ax, ay = (a[0] - p[0]) * 96400, (a[1] - p[1]) * 110540
        bx, by = (b[0] - p[0]) * 96400, (b[1] - p[1]) * 110540
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        t = max(0.0, min(1.0, -(ax * dx + ay * dy) / L)) if L else 0.0
        best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best


def main(pdf, osm_raw):
    bl = json.load(open(os.path.join(os.path.dirname(HERE), 'data', 'buildings.geojson'), encoding='utf8'))
    C = {f['properties']['id']: (f['properties']['cx'], f['properties']['cy']) for f in bl['features']}
    items = page_items(pdf)
    ctrl = [(x, y, C[NUM[s]]) for s, x, y in items if s in NUM and NUM[s] in C]
    loo = sorted(metres(local_fit(x, y, ctrl[:i] + ctrl[i + 1:]), c) for i, (x, y, c) in enumerate(ctrl))
    print(f'{len(ctrl)} control points; leave-one-out error median {loo[len(loo) // 2]:.0f} m, 80% {loo[int(.8 * len(loo))]:.0f} m, max {loo[-1]:.0f} m')

    lots = {}
    for s, x, y in items:
        m = LOT_RE.fullmatch(s)
        if m:
            lots.setdefault(f'{m.group(1)}-{int(m.group(2))}', []).append(local_fit(x, y, ctrl))
    for k, (x, y) in EXTRA_LABELS.items():
        lots.setdefault(k, []).append(local_fit(x, y, ctrl))
    for k in lots:           # the same label printed twice in one spot
        pts = []
        for p in lots[k]:
            if all(metres(p, q) > 15 for q in pts):
                pts.append(p)
        lots[k] = pts

    raw = json.load(open(osm_raw, encoding='utf8'))
    nodes = {e['id']: (e['lon'], e['lat']) for e in raw['elements'] if e['type'] == 'node'}
    polys = [{'osm': f"way/{e['id']}", 'ring': [list(nodes[n]) for n in e['nodes'] if n in nodes], 'tags': e.get('tags', {})}
             for e in raw['elements'] if e['type'] == 'way' and e.get('tags', {}).get('amenity') == 'parking'
             and e['nodes'][0] == e['nodes'][-1]]
    hits = {i: set() for i in range(len(polys))}
    for k, pts in lots.items():
        for p in pts:
            for i, pl in enumerate(polys):
                if in_ring(p, pl['ring']) or ring_dist(p, pl['ring']) < 25:
                    hits[i].add(k)
    lot_poly = {}
    for i, ks in hits.items():
        if len(ks) == 1:
            lot_poly.setdefault(next(iter(ks)), []).append(i)

    out = []
    for k in sorted(lots, key=lambda s: (s[0], int(s.split('-')[1]))):
        permits = [label for label, ls in LEGEND.values() if k in ls.split()]
        if k in COLOR_ALL_PERMIT:
            permits.insert(0, ALL_PERMIT)
        rings = [polys[i]['ring'] for i in lot_poly.get(k, [])]
        out.append({'id': 'lot-' + k.lower(), 'lot': k, 'points': lots[k], 'rings': rings, 'approx': not rings,
                    'permits': permits, 'note': LOT_NOTES.get(k, '')})
    used = {i for v in lot_poly.values() for i in v}
    other = [{'ring': pl['ring'], 'name': pl['tags'].get('name', ''), 'osm': pl['osm']} for i, pl in enumerate(polys) if i not in used]
    doc = {'source': MAP_NAME, 'source_url': MAP_URL, 'rules_url': 'https://www.lamar.edu/parking',
           'placement_error_m': {'median': round(loo[len(loo) // 2]), 'p80': round(loo[int(.8 * len(loo))])},
           'lots': out, 'other_parking': other}
    json.dump(doc, open(OUT, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print(f'{len(out)} lots ({sum(1 for l in out if not l["approx"])} with an OSM outline); '
          f'{len(other)} other OSM parking areas -> {OUT}')
    print('lots with no permit type in the legend:', [l['lot'] for l in out if not l['permits']])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
