"""Add (or replace) a 360-degree photo on the campus map.

    python tools/add_pano.py PHOTO.jpg --id cherry-front (--heading 135 | --align X LNG LAT) \
        [--lng -94.0741 --lat 30.0404] [--building cherry-engineering] \
        [--caption "Cherry Engineering, main entrance"] [--width 4096]

PHOTO must be an equirectangular (2:1) still, as exported from the 360 camera's
app. The image is scaled to --width (default 4096 x 2048, which every current
phone can display) and saved as data/panos/<id>.jpg; data/panos.json gets the
entry. Position and capture date come from the photo's EXIF when present;
pass --lng/--lat to set or override them. --heading is the compass bearing
of the CENTRE of the image, degrees from north. If you don't know it, use
--align instead: X = the pixel column (in PHOTO) of something whose position
you know (a building corner, a lamp post), LNG LAT = that thing's position;
the heading is worked out from the bearing between the spot and it.
Without --building the script picks the building whose footprint is within
40 m of the spot, if any, and prints what it chose.

Needs Pillow (pip install pillow).
"""
import argparse, json, math, sys
from pathlib import Path

try:
    from PIL import Image, ExifTags
except ImportError:
    sys.exit('Pillow is required: pip install pillow')

ROOT = Path(__file__).resolve().parent.parent
PANOS = ROOT / 'data' / 'panos.json'
BUILDINGS = ROOT / 'data' / 'buildings.geojson'


def exif_info(img):
    """(lng, lat, 'YYYY-MM-DD') from EXIF, any of them None if missing."""
    try:
        ex = img.getexif()
    except Exception:
        return None, None, None
    taken = None
    sub = ex.get_ifd(0x8769) if hasattr(ex, 'get_ifd') else {}
    dt = sub.get(36867) or ex.get(306)          # DateTimeOriginal, DateTime
    if isinstance(dt, str) and len(dt) >= 10:
        taken = dt[:10].replace(':', '-')
    gps = ex.get_ifd(0x8825) if hasattr(ex, 'get_ifd') else {}
    lng = lat = None
    try:
        def deg(v):
            d, m, s = (float(x) for x in v)
            return d + m / 60 + s / 3600
        if 2 in gps and 4 in gps:
            lat = deg(gps[2]) * (-1 if gps.get(1) == 'S' else 1)
            lng = deg(gps[4]) * (-1 if gps.get(3) == 'W' else 1)
    except Exception:
        lng = lat = None
    return lng, lat, taken


def metres(a, b):
    k = math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110540)


def seg_dist(p, a, b):
    k = math.cos(math.radians(p[1]))
    P = (p[0] * 111320 * k, p[1] * 110540)
    A = (a[0] * 111320 * k, a[1] * 110540)
    B = (b[0] * 111320 * k, b[1] * 110540)
    dx, dy = B[0] - A[0], B[1] - A[1]
    t = 0 if dx == dy == 0 else max(0, min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(P[0] - A[0] - t * dx, P[1] - A[1] - t * dy)


def nearest_building(lng, lat, limit=40):
    if not BUILDINGS.exists():
        return None, None
    best = (None, None, limit)
    for f in json.loads(BUILDINGS.read_text(encoding='utf-8'))['features']:
        g = f['geometry']
        rings = [g['coordinates'][0]] if g['type'] == 'Polygon' else [p[0] for p in g['coordinates']]
        for r in rings:
            d = min(seg_dist((lng, lat), r[i], r[i + 1]) for i in range(len(r) - 1))
            if d < best[2]:
                best = (f['properties']['id'], f['properties'].get('name'), d)
    return best[0], best[1]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('photo')
    ap.add_argument('--id', required=True, help='short id, letters/digits/dashes, e.g. cherry-front')
    hd = ap.add_mutually_exclusive_group(required=True)
    hd.add_argument('--heading', type=float, help='compass bearing of the image centre, degrees')
    hd.add_argument('--align', type=float, nargs=3, metavar=('X', 'LNG', 'LAT'),
                    help='pixel column of a landmark in PHOTO and the landmark position')
    ap.add_argument('--lng', type=float)
    ap.add_argument('--lat', type=float)
    ap.add_argument('--building', help='place id of the building this photo belongs to')
    ap.add_argument('--caption', default='')
    ap.add_argument('--taken', help='YYYY-MM-DD (default: from EXIF)')
    ap.add_argument('--width', type=int, default=4096)
    a = ap.parse_args()

    img = Image.open(a.photo)
    w, h = img.size
    if abs(w / h - 2) > 0.02:
        sys.exit(f'{a.photo} is {w}x{h}; a 360 photo must be 2:1 (equirectangular). Export it as a 360 photo, not a reframed view.')
    lng, lat, taken = exif_info(img)
    lng = a.lng if a.lng is not None else lng
    lat = a.lat if a.lat is not None else lat
    if lng is None or lat is None:
        sys.exit('No GPS in the photo: pass --lng and --lat (read them from a phone GPS app while standing at the spot).')
    if metres((lng, lat), (-94.0745, 30.0405)) > 2500:
        sys.exit(f'({lng:.6f}, {lat:.6f}) is not on the Lamar campus. Check the position.')
    if a.align:
        x, L, B = a.align
        k = math.cos(math.radians(lat))
        brg = math.degrees(math.atan2((L - lng) * k, B - lat))
        a.heading = brg - (x / w - 0.5) * 360
        print(f'landmark bearing {brg % 360:.1f}, column {x:.0f}/{w} -> heading {a.heading % 360:.1f}')
    building = a.building
    if not building:
        building, name = nearest_building(lng, lat)
        print(f'building: {building} ({name})' if building else 'building: none within 40 m')

    out = ROOT / 'data' / 'panos' / f'{a.id}.jpg'
    out.parent.mkdir(parents=True, exist_ok=True)
    W = min(a.width, w)
    img.convert('RGB').resize((W, W // 2), Image.LANCZOS).save(out, 'JPEG', quality=82, optimize=True, progressive=True)

    data = json.loads(PANOS.read_text(encoding='utf-8')) if PANOS.exists() else {'panos': []}
    entry = {'id': a.id, 'lng': round(lng, 7), 'lat': round(lat, 7), 'heading': round(a.heading % 360, 1),
             'file': f'data/panos/{a.id}.jpg', 'caption': a.caption, 'taken': a.taken or taken}
    if building:
        entry['building'] = building
    entry = {k: v for k, v in entry.items() if v not in (None, '')}
    data['panos'] = [p for p in data.get('panos', []) if p.get('id') != a.id] + [entry]
    PANOS.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'saved {out.relative_to(ROOT)} ({W}x{W // 2}, {out.stat().st_size / 1e6:.1f} MB); {len(data["panos"])} photos in panos.json')


if __name__ == '__main__':
    main()
