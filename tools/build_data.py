"""Build the app's data files from an OpenStreetMap Overpass dump.

Usage:
    python tools/build_data.py <osm_raw.json> [extra_paths.geojson ...]

Writes into data/:
    campus.geojson     Lamar University boundary (from OSM relation 10706204)
    buildings.geojson  building polygons inside the campus, with id/name/ref/cat/levels
    paths.geojson      walkable ways, for display (kind: foot / crossing / road / steps / added)
    pois.geojson       parking, bus stops, food, police, ...
    graph.json         walking network for in-browser routing

Extra path files are hand-drawn footways (GeoJSON LineStrings, e.g. drawn in
geojson.io or exported from the app's ?edit=1 mode). Their vertices are snapped
onto the OSM network when they come within SNAP_M metres of it.
"""
import json
import math
import os
import re
import sys
from collections import defaultdict

CAMPUS_REL = 10706204          # "Lamar University" amenity=university relation
CAMPUS_BUFFER_M = 60           # keep buildings whose centroid is this close to the boundary
SNAP_M = 8.0                   # snap hand-drawn vertices to the network within this distance
MERGE_M = 2.5                  # treat hand-drawn vertices this close to a node as that node

# walking cost multipliers per highway class (1.0 = dedicated footway)
COST = {
    'footway': 1.0, 'pedestrian': 1.0, 'path': 1.0, 'steps': 1.0, 'corridor': 1.0,
    'living_street': 1.1, 'service': 1.15, 'residential': 1.25, 'unclassified': 1.25,
    'tertiary': 1.4, 'tertiary_link': 1.4, 'secondary': 1.6, 'secondary_link': 1.6,
    'primary': 2.0, 'primary_link': 2.0, 'track': 1.2, 'cycleway': 1.1,
}
KIND_FOOT, KIND_CROSSING, KIND_ROAD, KIND_STEPS, KIND_ADDED, KIND_OPEN = 0, 1, 2, 3, 4, 5
KIND_NAME = {0: 'foot', 1: 'crossing', 2: 'road', 3: 'steps', 4: 'added', 5: 'open'}

# "open" links: straight walks across lawns / plazas between network nodes where
# no path is mapped. Only inside the campus, never through a building, never
# across a busy road, and costlier than a mapped path.
OPEN_MAX_M = 45.0
OPEN_COST = 1.35
DENSIFY_M = 20.0
BUSY_ROADS = {'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'motorway', 'trunk'}

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'data')


# ── geometry helpers ─────────────────────────────────────────────────────────
def hav(a, b):
    R = 6371000.0
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dp, dl = p2 - p1, math.radians(b[0] - a[0])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


# OSM names that are out of date or missing, fixed from the LU Building & Parking
# Map 2024-2025 (building numbers placed on the map, see tools/build_parking.py)
# and lamar.edu: the Welcome Center is "at the corner of Jim Gilligan Way and
# Rolfe Christopher Drive" (lamar.edu/admissions/campus-tours/directions-to-campus.html).
NAME_FIX = {
    'way/259834307': ('Nancy and Ken Evans Welcome Center', 'Welcome Center; Admissions; Campus Tours; Visitor Center'),  # OSM: "Human Resources" (map #4; HR is #33 elsewhere)
    'way/259861461': ('Spindletop-Gladys City Boomtown Museum Visitor Center', 'Boomtown Museum; Gladys City'),           # OSM: "Visitor Center" (map #12)
    'way/866857042': ('Wayne A. Reaud Building', 'Reaud; Administration; Reaud Honors College'),                          # unnamed (map #1)
    'way/1453142650': ('Dade Phelan Building', 'CICE; Center for Innovation, Commercialization & Entrepreneurship'),           # unnamed (map #2; CICE on the 2024-25 map)
    'way/1453142652': ('Planning & Construction', ''),                                                                      # unnamed (map #3)
}
DOOR_SNAP_M = 10      # a hand-marked door must be this close to a building wall
LAT0 = 30.04
MX = 111320.0 * math.cos(math.radians(LAT0))
MY = 110540.0


def to_xy(p):
    return (p[0] * MX, p[1] * MY)


def proj_seg(p, a, b):
    """Project p onto segment ab (lon/lat). Returns (t, point, dist_m)."""
    px, py = to_xy(p)
    ax, ay = to_xy(a)
    bx, by = to_xy(b)
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
    q = (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
    return t, q, hav(p, q)


def point_in_ring(p, ring):
    x, y = p
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi:
            inside = not inside
        j = i
    return inside


def ring_centroid(ring):
    # area-weighted centroid; falls back to vertex mean for degenerate rings
    a = cx = cy = 0.0
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    for i in range(len(pts)):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % len(pts)]
        f = x0 * y1 - x1 * y0
        a += f
        cx += (x0 + x1) * f
        cy += (y0 + y1) * f
    if abs(a) < 1e-14:
        return [sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)]
    a *= 0.5
    return [cx / (6 * a), cy / (6 * a)]


def dist_to_ring(p, ring):
    return min(proj_seg(p, ring[i], ring[i + 1])[2] for i in range(len(ring) - 1))


def assemble_rings(segments):
    """Join open way node-lists into closed rings."""
    segs = [list(s) for s in segments if len(s) >= 2]
    rings = []
    while segs:
        cur = segs.pop(0)
        changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == cur[-1]:
                    cur += s[1:]
                elif s[-1] == cur[-1]:
                    cur += s[::-1][1:]
                elif s[-1] == cur[0]:
                    cur = s + cur[1:]
                elif s[0] == cur[0]:
                    cur = s[::-1] + cur[1:]
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        if cur[0] == cur[-1] and len(cur) >= 4:
            rings.append(cur)
    return rings


# ── classification ───────────────────────────────────────────────────────────
def building_cat(name, tags):
    b = tags.get('building', '')
    n = (name or '').lower()
    if b in ('dormitory', 'residential', 'apartments', 'house') or re.search(r'\bhall\b.*village|cardinal village|residence', n):
        return 'housing'
    if re.search(r'engineer|maes|technical arts|petrochemical|process tech|hydraulics|technology center', n):
        return 'engineering'
    if 'library' in n:
        return 'library'
    if re.search(r'\bart\b|art house|music|theat|recital|dishman|museum|wimberly', n):
        return 'arts'
    if re.search(r'nursing|speech|hearing|allied health', n):
        return 'health'
    if re.search(r'montagne|athletic|recreational sports|health & human performance|stadium|ice box|dauphin', n) or b == 'stadium':
        return 'recreation'
    if re.search(r'plummer|human resources|police|president|visitor center|welcome center|reaud|planning & construction|shipping|custodial', n):
        return 'admin'
    if re.search(r'setzer|student center|dining|bookstore|eagles|baptist student|wesley', n) or b == 'retail':
        return 'student'
    if not name:
        return 'other'
    return 'academic'


def walk_kind(tags):
    hw = tags.get('highway')
    if hw == 'steps':
        return KIND_STEPS
    if hw == 'footway' and tags.get('footway') == 'crossing':
        return KIND_CROSSING
    if hw in ('footway', 'pedestrian', 'path', 'corridor', 'cycleway'):
        return KIND_FOOT
    return KIND_ROAD


def walkable(tags):
    hw = tags.get('highway')
    if hw not in COST:
        return False
    if tags.get('foot') == 'no' or tags.get('access') == 'no':
        return False
    if tags.get('area') == 'yes':
        return False
    return True


# ── main ─────────────────────────────────────────────────────────────────────
def main(raw_path, extra_paths):
    raw = json.load(open(raw_path, encoding='utf8'))
    nodes, ways, rels = {}, {}, {}
    for e in raw['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = e
        elif e['type'] == 'way':
            ways[e['id']] = e
        else:
            rels[e['id']] = e

    def ll(nid):
        n = nodes[nid]
        return [round(n['lon'], 7), round(n['lat'], 7)]

    # campus boundary
    rel = rels[CAMPUS_REL]
    outer = assemble_rings([ways[m['ref']]['nodes'] for m in rel['members']
                            if m['type'] == 'way' and m.get('role', 'outer') in ('outer', '') and m['ref'] in ways])
    campus_rings = [[ll(n) for n in r] for r in outer]
    print(f'campus: {len(campus_rings)} outer ring(s)')

    def on_campus(p):
        if any(point_in_ring(p, r) for r in campus_rings):
            return True
        return min(dist_to_ring(p, r) for r in campus_rings) < CAMPUS_BUFFER_M

    # buildings
    entrances = {nid: n for nid, n in nodes.items() if n.get('tags', {}).get('entrance')}
    bfeats, seen_ids = [], defaultdict(int)
    building_src = []
    for w in ways.values():
        t = w.get('tags', {})
        if 'building' in t and w['nodes'][0] == w['nodes'][-1]:
            building_src.append((t, [w['nodes']], f"way/{w['id']}"))
    for r in rels.values():
        t = r.get('tags', {})
        if 'building' in t:
            rings = assemble_rings([ways[m['ref']]['nodes'] for m in r['members']
                                    if m['type'] == 'way' and m.get('role') == 'outer' and m['ref'] in ways])
            if rings:
                building_src.append((t, rings, f"relation/{r['id']}"))
    for t, rings_nodes, osm_id in building_src:
        rings = [[ll(n) for n in rn] for rn in rings_nodes]
        c = ring_centroid(rings[0])
        if not on_campus(c):
            continue
        name = t.get('name') or t.get('official_name') or ''
        fix_alt = ''
        if osm_id in NAME_FIX:
            name, fix_alt = NAME_FIX[osm_id]
        cat = building_cat(name, t)
        base = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-') if name else 'bldg-' + osm_id.split('/')[1]
        seen_ids[base] += 1
        bid = base if seen_ids[base] == 1 else f'{base}-{seen_ids[base]}'
        ent = [ll(n) for rn in rings_nodes for n in rn if n in entrances]
        props = {
            'id': bid, 'name': name, 'cat': cat, 'osm': osm_id,
            'ref': t.get('ref', ''), 'alt': '; '.join(x for x in (fix_alt, t.get('alt_name'), t.get('official_name'), t.get('short_name')) if x and x != name),
            'levels': int(float(t['building:levels'])) if re.match(r'^\d+(\.\d+)?$', t.get('building:levels', '')) else None,
            'height': float(t['height']) if re.match(r'^\d+(\.\d+)?$', t.get('height', '')) else None,
            'addr': ' '.join(x for x in (t.get('addr:housenumber'), t.get('addr:street')) if x),
            'cx': round(c[0], 7), 'cy': round(c[1], 7),
        }
        if ent:
            props['entrances'] = ent
        geom = {'type': 'Polygon', 'coordinates': rings} if len(rings) == 1 else \
               {'type': 'MultiPolygon', 'coordinates': [[r] for r in rings]}
        bfeats.append({'type': 'Feature', 'properties': props, 'geometry': geom})
    print(f'buildings on campus: {len(bfeats)} ({sum(1 for f in bfeats if f["properties"]["name"])} named)')

    # walking graph from OSM
    idx = {}            # key -> node index
    coords = []         # node index -> [lon, lat]
    edges = {}          # (a,b) a<b -> [len_m, kind, cost]

    def node_index(key, p):
        if key not in idx:
            idx[key] = len(coords)
            coords.append(p)
        return idx[key]

    def add_edge(a, b, kind, cost, busy=False):
        if a == b:
            return
        k = (min(a, b), max(a, b))
        d = hav(coords[a], coords[b])
        old = edges.get(k)
        if old is None or old[2] * old[0] > cost * d:
            edges[k] = [d, kind, cost, busy]

    path_feats = []
    for w in ways.values():
        t = w.get('tags', {})
        if 'highway' not in t or not walkable(t):
            continue
        pts = [ll(n) for n in w['nodes']]
        if not any(on_campus(p) for p in pts[::max(1, len(pts) // 6)] + [pts[-1]]):
            continue
        kind = walk_kind(t)
        cost = COST[t['highway']]
        if t.get('highway') == 'service' and t.get('service') in ('parking_aisle', 'drive-through'):
            cost = 1.3
        ids = [node_index(('osm', n), ll(n)) for n in w['nodes']]
        busy = t['highway'] in BUSY_ROADS
        for a, b in zip(ids, ids[1:]):
            add_edge(a, b, kind, cost, busy)
        path_feats.append({'type': 'Feature', 'properties': {'kind': KIND_NAME[kind], 'hw': t['highway'], 'name': t.get('name', '')},
                           'geometry': {'type': 'LineString', 'coordinates': pts}})

    # hand-drawn footways
    added = 0
    for fp in extra_paths:
        g = json.load(open(fp, encoding='utf8'))
        for f in g['features']:
            if f['properties'].get('@id'):
                continue      # already in OSM
            if f['geometry']['type'] != 'LineString':
                continue
            pts = [[round(x, 7), round(y, 7)] for x, y, *_ in f['geometry']['coordinates']]
            ids = []
            for p in pts:
                ids.append(snap_point(p, coords, edges, node_index, add_edge))
            pr = f['properties']
            kind = KIND_STEPS if pr.get('highway') == 'steps' else KIND_CROSSING if pr.get('footway') == 'crossing' else KIND_ADDED
            for a, b in zip(ids, ids[1:]):
                add_edge(a, b, kind, 1.0)
            path_feats.append({'type': 'Feature', 'properties': {'kind': KIND_NAME[kind], 'hw': pr.get('highway', 'footway'), 'name': ''},
                               'geometry': {'type': 'LineString', 'coordinates': [coords[i] for i in ids]}})
            added += 1
    print(f'hand-drawn footways merged: {added}')

    # hand-marked doors (Point features with an entrance tag, from the editor):
    # each is moved onto the nearest building wall within DOOR_SNAP_M. A building
    # with doors is then reached only through them, so mark all of its public doors.
    for bf in bfeats:
        pr = bf['properties']
        if pr.get('entrances'):
            pr['doors'] = [{'c': c, 'src': 'osm'} for c in pr['entrances']]
    n_doors, n_far = 0, 0
    for fp in extra_paths:
        for f in json.load(open(fp, encoding='utf8'))['features']:
            if f['geometry']['type'] != 'Point' or not f['properties'].get('entrance'):
                continue
            p = f['geometry']['coordinates'][:2]
            best = None
            for bf in bfeats:
                g = bf['geometry']
                for ring in (g['coordinates'][:1] if g['type'] == 'Polygon' else [pl[0] for pl in g['coordinates']]):
                    for i in range(len(ring) - 1):
                        _, q, d = proj_seg(p, ring[i], ring[i + 1])
                        if best is None or d < best[0]:
                            best = (d, q, bf)
            if not best or best[0] > DOOR_SNAP_M:
                n_far += 1
                continue
            d, q, bf = best
            q = [round(q[0], 7), round(q[1], 7)]
            pr = bf['properties']
            if any(hav(q, e) < 3 for e in pr.get('entrances', [])):
                continue          # same door marked twice
            pr.setdefault('entrances', []).append(q)
            fpp = f['properties']
            pr.setdefault('doors', []).append({'c': q, 'src': fpp.get('method', 'hand'), 'kind': fpp.get('entrance'),
                                               'step_free': fpp.get('wheelchair') == 'yes'})
            n_doors += 1
    print(f'hand-marked doors merged: {n_doors}' + (f' ({n_far} more than {DOOR_SNAP_M} m from any building, skipped)' if n_far else ''))
    print(f'buildings with doors: {sum(1 for bf in bfeats if bf["properties"].get("entrances"))}')

    building_rings = [f['geometry']['coordinates'][0] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0][0]
                      for f in bfeats]
    lattice, perimeter = add_lattice(coords, node_index, campus_rings, bfeats)
    add_open_links(coords, edges, add_edge, node_index, campus_rings, building_rings,
                   lattice + [i for v in perimeter.values() for i in v])

    # largest connected component only
    adj = defaultdict(list)
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    comp, comps = {}, []
    for s in adj:
        if s in comp:
            continue
        stack, members = [s], []
        comp[s] = len(comps)
        while stack:
            u = stack.pop()
            members.append(u)
            for v in adj[u]:
                if v not in comp:
                    comp[v] = len(comps)
                    stack.append(v)
        comps.append(members)
    comps.sort(key=len, reverse=True)
    keep = set(comps[0])
    print(f'graph components: {len(comps)}; largest {len(comps[0])} nodes; dropped {sum(len(c) for c in comps[1:])} nodes in {len(comps)-1} islands')

    remap, out_nodes = {}, []
    for i in sorted(keep):
        remap[i] = len(out_nodes) // 2
        out_nodes += [round(coords[i][0], 6), round(coords[i][1], 6)]
    out_edges = []
    for (a, b), (d, kind, cost, _busy) in edges.items():
        if a in keep and b in keep:
            out_edges += [remap[a], remap[b], round(d, 1), kind, round(cost, 2)]

    # building access nodes: nearest network nodes around each footprint
    real = {remap[a] for (a, b), v in edges.items() if v[1] != KIND_OPEN and a in keep} | \
           {remap[b] for (a, b), v in edges.items() if v[1] != KIND_OPEN and b in keep}
    kept_coords = [(remap[i], coords[i]) for i in keep if remap[i] in real]
    grid = defaultdict(list)
    G = 0.0004
    for j, p in kept_coords:
        grid[(int(p[0] / G), int(p[1] / G))].append((j, p))

    def near_nodes(p, r_cells=2):
        gx, gy = int(p[0] / G), int(p[1] / G)
        for dx in range(-r_cells, r_cells + 1):
            for dy in range(-r_cells, r_cells + 1):
                yield from grid.get((gx + dx, gy + dy), [])

    all_grid = defaultdict(list)          # every kept node, open ground included (for doors)
    for i in keep:
        all_grid[(int(coords[i][0] / G), int(coords[i][1] / G))].append((remap[i], coords[i]))
    b_rings = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r), r)
               for r in (bf['geometry']['coordinates'][0] if bf['geometry']['type'] == 'Polygon'
                         else bf['geometry']['coordinates'][0][0] for bf in bfeats)]

    def door_node(p, r_cells=3):
        """nearest node to door p whose straight link to it crosses no building wall"""
        gx, gy = int(p[0] / G), int(p[1] / G)
        near = sorted((hav(p, q), j, q) for dx in range(-r_cells, r_cells + 1) for dy in range(-r_cells, r_cells + 1)
                      for j, q in all_grid.get((gx + dx, gy + dy), []))
        for d, j, q in near:
            # stop 0.3 m short of the door, which sits on its own wall
            k = 0.3 / max(d, 0.3)
            pe = (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
            x0, x1, y0, y1 = min(pe[0], q[0]), max(pe[0], q[0]), min(pe[1], q[1]), max(pe[1], q[1])
            if not any(not (bx1 < x0 or bx0 > x1 or by1 < y0 or by0 > y1) and
                       any(seg_cross(pe, q, r[i], r[i + 1]) for i in range(len(r) - 1))
                       for bx0, by0, bx1, by1, r in b_rings):
                return j
        return near[0][1] if near else None

    access = {}
    for f in bfeats:
        pr = f['properties']
        # building-side points (reached over open ground) + nearest mapped-network nodes
        # (the only option for step-free routes)
        per = [] if pr.get('entrances') else [remap[i] for i in perimeter.get(pr['id'], []) if i in remap]
        ring = f['geometry']['coordinates'][0] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0][0]
        targets = pr.get('entrances') or ring[:-1]
        cands = {}
        for p in targets:
            for j, q in near_nodes(p, 3):
                d = hav(p, q)
                if j not in cands or d < cands[j][0]:
                    cands[j] = (d, p)
        if not cands:
            if per:
                access[pr['id']] = [[j, out_nodes[2 * j], out_nodes[2 * j + 1]] for j in per]
            continue
        ranked = sorted(cands.items(), key=lambda kv: kv[1][0])
        best = ranked[0][1][0]
        chosen = []
        if pr.get('entrances'):
            # every marked door stays reachable: each one gets the nearest node (open ground
            # included) whose straight link to the door crosses no building; indoor routing
            # then picks the door that is best for the room
            for p in targets:
                j = door_node(p)
                if j is not None:
                    chosen.append((j, [round(p[0], 6), round(p[1], 6)]))
        for j, (d, p) in ([] if chosen else ranked):
            if d > best + 30 or len(chosen) >= 4:
                break
            jp = out_nodes[2 * j:2 * j + 2]
            if all(hav(jp, out_nodes[2 * k:2 * k + 2]) > 25 for k, _ in chosen):
                chosen.append((j, [round(p[0], 6), round(p[1], 6)]))
        access[pr['id']] = [[j, out_nodes[2 * j], out_nodes[2 * j + 1]] for j in per] + \
                           [[j, p[0], p[1]] for j, p in chosen]   # node, door/edge point
        pr['access_m'] = round(best, 1)
    far = [(f['properties']['name'] or f['properties']['id'], f['properties'].get('access_m')) for f in bfeats
           if f['properties'].get('access_m', 999) > 40 and f['properties']['name']]
    if far:
        print('named buildings >40 m from any mapped path (add footways here):')
        for n, d in sorted(far, key=lambda x: -(x[1] or 999)):
            print(f'   {d} m  {n}')

    # POIs
    pois = []
    POI_CATS = {'parking': 'parking', 'cafe': 'food', 'fast_food': 'food', 'restaurant': 'food',
                'police': 'police', 'post_office': 'post', 'bicycle_parking': 'bike', 'charging_station': 'ev',
                'toilets': 'toilets', 'atm': 'atm'}
    for e in list(nodes.values()) + list(ways.values()):
        t = e.get('tags', {})
        cat = 'bus' if t.get('highway') == 'bus_stop' else POI_CATS.get(t.get('amenity'))
        if not cat or 'building' in t:
            continue
        if e['type'] == 'node':
            p = [e['lon'], e['lat']]
        else:
            if e['nodes'][0] != e['nodes'][-1]:
                continue
            p = ring_centroid([ll(n) for n in e['nodes']])
        if not on_campus(p):
            continue
        name = t.get('name') or t.get('ref') or ''
        pois.append({'type': 'Feature', 'properties': {'cat': cat, 'name': name, 'access': t.get('access', '')},
                     'geometry': {'type': 'Point', 'coordinates': [round(p[0], 6), round(p[1], 6)]}})
    print(f'POIs: {len(pois)}')

    os.makedirs(OUT, exist_ok=True)

    def dump(name, obj):
        with open(os.path.join(OUT, name), 'w', encoding='utf8') as fh:
            json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'))
        print(f'  wrote data/{name}  {os.path.getsize(os.path.join(OUT, name)) // 1024} KB')

    stamp = raw.get('osm3s', {}).get('timestamp_osm_base', '')
    dump('campus.geojson', {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'name': 'Lamar University'}, 'geometry': {'type': 'Polygon', 'coordinates': [r]}} for r in campus_rings]})
    dump('buildings.geojson', {'type': 'FeatureCollection', 'osm_timestamp': stamp, 'features': bfeats})
    dump('paths.geojson', {'type': 'FeatureCollection', 'features': path_feats})
    dump('pois.geojson', {'type': 'FeatureCollection', 'features': pois})
    dump('graph.json', {'v': 1, 'osm_timestamp': stamp, 'kinds': KIND_NAME,
                        'nodes': out_nodes, 'edges': out_edges, 'access': access})


def snap_point(p, coords, edges, node_index, add_edge):
    """Return a node index for hand-drawn vertex p, merging with / splitting the OSM network when close."""
    best_n, best_d = None, MERGE_M
    for i, q in enumerate(coords):
        if abs(q[0] - p[0]) < 0.0001 and abs(q[1] - p[1]) < 0.0001:
            d = hav(p, q)
            if d < best_d:
                best_n, best_d = i, d
    if best_n is not None:
        return best_n
    best_e, best = None, (None, None, SNAP_M)
    for (a, b), val in edges.items():
        A, B = coords[a], coords[b]
        if min(A[0], B[0]) - 0.0002 > p[0] or max(A[0], B[0]) + 0.0002 < p[0] or \
           min(A[1], B[1]) - 0.0002 > p[1] or max(A[1], B[1]) + 0.0002 < p[1]:
            continue
        t, q, d = proj_seg(p, A, B)
        if d < best[2]:
            best_e, best = (a, b), (t, q, d)
    if best_e is None:
        return node_index(('add', p[0], p[1]), p)
    a, b = best_e
    t, q, d = best
    if t < 0.02:
        return a
    if t > 0.98:
        return b
    d0, kind, cost, busy = edges.pop(best_e)
    m = node_index(('split', round(q[0], 7), round(q[1], 7)), [round(q[0], 7), round(q[1], 7)])
    add_edge(a, m, kind, cost, busy)
    add_edge(m, b, kind, cost, busy)
    # p itself is off the path by d metres: connect it with a short footway
    if d < 1.0:
        return m
    n = node_index(('add', p[0], p[1]), p)
    add_edge(n, m, KIND_ADDED, 1.0)
    return n



def seg_cross(p1, p2, p3, p4):
    """Proper intersection of segments p1p2 and p3p4 (touching at endpoints does not count)."""
    def orient(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    d1, d2 = orient(p3, p4, p1), orient(p3, p4, p2)
    d3, d4 = orient(p1, p2, p3), orient(p1, p2, p4)
    return (d1 * d2 < 0) and (d3 * d4 < 0)


LATTICE_M = 25.0      # spacing of open-ground nodes
WALL_CLEAR_M = 3.0    # keep open-ground nodes this far from walls
PERIM_STEP_M = 12.0   # spacing of building-side arrival points


def add_lattice(coords, node_index, campus_rings, bfeats):
    """Open-ground nodes on a grid inside the campus, plus arrival points just outside each building."""
    rings = []
    for f in bfeats:
        g = f['geometry']
        rings.append(g['coordinates'][0] if g['type'] == 'Polygon' else g['coordinates'][0][0])
    boxes = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r), r) for r in rings]
    pad = 5e-5

    def clear(p):
        for x0, y0, x1, y1, r in boxes:
            if p[0] < x0 - pad or p[0] > x1 + pad or p[1] < y0 - pad or p[1] > y1 + pad:
                continue
            if point_in_ring(p, r) or dist_to_ring(p, r) < WALL_CLEAR_M - 0.2:
                return False
        return True

    xs = [p[0] for r in campus_rings for p in r]
    ys = [p[1] for r in campus_rings for p in r]
    dx, dy = LATTICE_M / MX, LATTICE_M / MY
    lattice = []
    y = min(ys)
    row = 0
    while y <= max(ys):
        x = min(xs) + (dx / 2 if row % 2 else 0)      # staggered rows
        while x <= max(xs):
            p = [round(x, 7), round(y, 7)]
            if any(point_in_ring(p, r) for r in campus_rings) and clear(p):
                lattice.append(node_index(('lat', p[0], p[1]), p))
            x += dx
        y += dy
        row += 1

    perimeter = {}
    for f, r in zip(bfeats, rings):
        if not f['properties']['name']:
            continue
        ids = []
        for i in range(len(r) - 1):
            A, B = r[i], r[i + 1]
            L = hav(A, B)
            if L < 1:
                continue
            ux, uy = (B[0] - A[0]) * MX / L, (B[1] - A[1]) * MY / L
            n = max(1, int(L // PERIM_STEP_M))
            for k in range(n):
                t = (k + 0.5) / n
                m = (A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]))
                for sgn in (1, -1):
                    q = [round(m[0] + sgn * uy * WALL_CLEAR_M / MX, 7), round(m[1] - sgn * ux * WALL_CLEAR_M / MY, 7)]
                    if not point_in_ring(q, r):
                        break
                if clear(q) and all(hav(q, coords[j]) > 5 for j in ids):
                    ids.append(node_index(('per', q[0], q[1]), q))
        if ids:
            perimeter[f['properties']['id']] = ids
    print(f'open-ground nodes: {len(lattice)}; building-side points: {sum(len(v) for v in perimeter.values())}')
    return lattice, perimeter


def add_open_links(coords, edges, add_edge, node_index, campus_rings, building_rings, extra=()):
    import heapq
    # 1. densify long edges so open links have somewhere to attach
    for (a, b), (d, kind, cost, busy) in list(edges.items()):
        if d <= DENSIFY_M or busy:
            continue
        n = int(math.ceil(d / DENSIFY_M))
        A, B = coords[a], coords[b]
        del edges[(a, b)]
        prev = a
        for i in range(1, n):
            t = i / n
            q = [round(A[0] + t * (B[0] - A[0]), 7), round(A[1] + t * (B[1] - A[1]), 7)]
            m = node_index(('dense', a, b, i), q)
            add_edge(prev, m, kind, cost, busy)
            prev = m
        add_edge(prev, b, kind, cost, busy)

    adj = defaultdict(list)
    busy_segs = []
    for (a, b), (d, kind, cost, busy) in edges.items():
        adj[a].append((b, d * cost))
        adj[b].append((a, d * cost))
        if busy:
            busy_segs.append((coords[a], coords[b]))
    busy_nodes = {a for (a, b), v in edges.items() if v[3]} | {b for (a, b), v in edges.items() if v[3]}
    quiet_nodes = {a for (a, b), v in edges.items() if not v[3]} | {b for (a, b), v in edges.items() if not v[3]}
    cand = [i for i in adj if i in quiet_nodes and any(point_in_ring(coords[i], r) for r in campus_rings)]
    cand = [i for i in cand if not any(point_in_ring(coords[i], r) for r in building_rings)]
    cand += list(extra)
    G = 0.0008
    grid = defaultdict(list)
    for i in cand:
        grid[(int(coords[i][0] / G), int(coords[i][1] / G))].append(i)
    bboxes = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r), r) for r in building_rings]

    def blocked(P, Q):
        x0, x1 = min(P[0], Q[0]), max(P[0], Q[0])
        y0, y1 = min(P[1], Q[1]), max(P[1], Q[1])
        mid = ((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2)
        for bx0, by0, bx1, by1, r in bboxes:
            if bx1 < x0 - 2e-5 or bx0 > x1 + 2e-5 or by1 < y0 - 2e-5 or by0 > y1 + 2e-5:
                continue
            if point_in_ring(mid, r):
                return True
            for i in range(len(r) - 1):
                if seg_cross(P, Q, r[i], r[i + 1]):
                    return True
            # keep ~2 m clear of walls
            for v in r[:-1]:
                if proj_seg(v, P, Q)[2] < 2.0:
                    return True
        for A, B in busy_segs:
            if max(A[0], B[0]) < x0 or min(A[0], B[0]) > x1 or max(A[1], B[1]) < y0 or min(A[1], B[1]) > y1:
                continue
            if seg_cross(P, Q, A, B):
                return True
        return False

    def net_dist(s, limit):
        dist = {s: 0.0}
        pq = [(0.0, s)]
        while pq:
            d, u = heapq.heappop(pq)
            if d > dist.get(u, 1e18) or d > limit:
                continue
            for v, w in adj[u]:
                nd = d + w
                if nd < dist.get(v, 1e18) and nd <= limit:
                    dist[v] = nd
                    heapq.heappush(pq, (nd, v))
        return dist

    added = 0
    for i in cand:
        P = coords[i]
        gx, gy = int(P[0] / G), int(P[1] / G)
        near = []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((gx + dx, gy + dy), []):
                    if j != i:
                        d = hav(P, coords[j])
                        if 3.0 < d <= OPEN_MAX_M:
                            near.append((d, j))
        if not near:
            continue
        nd = net_dist(i, OPEN_MAX_M * 2.2)
        links = 0
        for d, j in sorted(near):
            if links >= 6:
                break
            if nd.get(j, 1e18) <= d * 1.8:
                continue              # the network (incl. earlier links) is already nearly as direct
            if blocked(P, coords[j]):
                continue
            add_edge(i, j, KIND_OPEN, OPEN_COST)
            adj[i].append((j, d * OPEN_COST))
            adj[j].append((i, d * OPEN_COST))
            nd = net_dist(i, OPEN_MAX_M * 2.2)
            added += 1
            links += 1
    print(f'open-area links added: {added}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2:])
