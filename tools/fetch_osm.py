"""Download the campus area from OpenStreetMap (Overpass API) as raw JSON.

Usage:
    python tools/fetch_osm.py <out.json>

Then build the app data:
    python tools/build_data.py <out.json> [hand_drawn_paths.geojson ...]
"""
import sys
import urllib.parse
import urllib.request

BBOX = '30.030,-94.087,30.062,-94.061'   # south, west, north, east
QUERY = f"""
[out:json][timeout:90];
(
  relation["amenity"="university"]({BBOX});
  way["building"]({BBOX});
  relation["building"]({BBOX});
  way["highway"]({BBOX});
  node["entrance"]({BBOX});
  node["highway"="bus_stop"]({BBOX});
  node["amenity"]({BBOX});
  way["amenity"]({BBOX});
);
out body;
>;
out skel qt;
"""

if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    req = urllib.request.Request(
        'https://overpass-api.de/api/interpreter',
        data=urllib.parse.urlencode({'data': QUERY}).encode(),
        headers={'User-Agent': 'campus-map-builder/0.1', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        body = r.read()
    with open(sys.argv[1], 'wb') as f:
        f.write(body)
    print(f'wrote {sys.argv[1]} ({len(body) // 1024} KB)')
