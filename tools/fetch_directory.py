"""Collect faculty office rooms from lamar.edu department pages.

Reads each department's faculty list, opens every profile linked from it and
keeps an office only when the page states a building name followed by a room
number (e.g. "Cherry Engineering, Rm. 2000", "Lucas 101"). Nothing is guessed:
people whose pages give no room are recorded with office = null.

usage:  python tools/fetch_directory.py OUT.json
"""
import html, json, re, sys, time, urllib.parse, urllib.request
from datetime import date

UA = {'User-Agent': 'Mozilla/5.0 (LamarCampusMap directory build)'}
DEPTS = [
    ('ise',  'Industrial and Systems Engineering',      'https://www.lamar.edu/engineering/industrial/faculty/index.html'),
    ('me',   'Mechanical Engineering',                  'https://www.lamar.edu/engineering/mechanical/faculty-staff/index.html'),
    ('cee',  'Civil and Environmental Engineering',     'https://www.lamar.edu/engineering/civil/faculty/index.html'),
    ('ece',  'Electrical and Computer Engineering',     'https://www.lamar.edu/engineering/electrical/faculty-and-staff/index.html'),
    ('che',  'Chemical and Biomolecular Engineering',   'https://www.lamar.edu/engineering/chemical/faculty/index.html'),
]
# building words as they appear on lamar.edu pages -> building id in data/buildings.geojson
BUILDINGS = {
    'cherry': 'cherry-engineering', 'lucas': 'lucas-engineering', 'maes': 'maes',
    'engineering research center': 'engineering-research-center', 'hydraulics': 'hydraulics-lab',
    'archer': 'archer-building', 'galloway': 'h-c-galloway-college-of-business',
}
BWORD = r'(Cherry|Lucas|Maes|Engineering Research Center|Hydraulics|Archer|Galloway)'
ROOM = r'(\d{3,4})-?([A-Z])?\b'
# "Cherry Engineering, Rm. 2000" / "Lucas Engineering: #148" / "Archer Physics Bldg., 100-B"
ROOM_RE = re.compile(BWORD + r'(?:\s+(?:Physics|Eng\.?|Engineering))?(?:\s+(?:Building|Bldg\.?))?[,:]?\s*'
                     r'(?:Room|Rm\.?|Suite|Ste\.?|#)?\s*' + ROOM, re.I)
# "Rm. 2308, Cherry Eng. Bldg" / "Room 2416 Cherry Bldg." / "Room 3201 | Cherry Engineering Building"
ROOM_FIRST_RE = re.compile(r'(?:Room|Rm\.?)\s*' + ROOM + r'[,\s|]*' + BWORD, re.I)


def get(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read().decode('utf8', 'replace')
        except Exception as e:                      # noqa: BLE001 - retry any network error
            err = e
            time.sleep(2)
    raise err


def text_of(page):
    page = re.sub(r'(?is)<(script|style)\b.*?</\1>', ' ', page)
    t = re.sub(r'<[^>]+>', ' | ', page)
    return re.sub(r'(\s*\|\s*)+', ' | ', html.unescape(t))


def main_part(page):
    """the page body after the breadcrumb, without site header/footer"""
    t = text_of(page)
    a = t.find('Faculty')                       # breadcrumb "... | Faculty & Staff | Name"
    end = t.find('Lamar University | P.O. Box') if 'Lamar University | P.O. Box' in t else len(t)
    return t[a:end] if a >= 0 else t


def find_office(chunk):
    """building + room, only when the page names both; room-first order is accepted too"""
    found = None
    m = ROOM_RE.search(chunk)
    if m:
        found = (m.group(1), m.group(2) + (m.group(3) or ''), m.group(0))
    m2 = ROOM_FIRST_RE.search(chunk)
    if m2 and (not m or m2.start() < m.start()):
        found = (m2.group(3), m2.group(1) + (m2.group(2) or ''), m2.group(0))
    if not found:
        return None
    word, room, written = found
    bid = next(v for k, v in BUILDINGS.items() if word.lower().startswith(k.split()[0]))
    return {'building': bid, 'room': room.upper(), 'as_written': re.sub(r'\s*\|\s*', ' ', written).strip(' ,|')}


def profiles(list_url, page):
    base = list_url.rsplit('/', 1)[0] + '/'
    out = []
    for href, label in re.findall(r'<a[^>]+href="([^"#]+)"[^>]*>(.*?)</a>', page, re.S):
        u = urllib.parse.urljoin(list_url, href)
        name = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', '', label))).strip()
        if u.startswith(base) and u != list_url and u.endswith('index.html') and name and len(name) < 80 \
                and u.count('/') == base.count('/') + 1 and u not in [o[0] for o in out]:
            out.append((u, name))
    return out


def main(out_path):
    people = []
    for key, dept, url in DEPTS:
        page = get(url)
        links = profiles(url, page)
        print(f'{key}: {len(links)} profile links', flush=True)
        for purl, name in links:
            try:
                body = main_part(get(purl))
            except Exception as e:                  # noqa: BLE001
                print('  failed', purl, e); continue
            # the contact block sits right after the name, before Education/Research
            head = body[:1500]
            office = find_office(head)
            title = None
            m = re.search(r'\|\s*((?:Interim |Associate |Assistant |Visiting |Distinguished |Regents\' )*'
                          r'(?:Professor|Instructor|Chair|Dean|Lecturer)[^|]{0,120})\|', head)
            if m:
                title = m.group(1).strip()
            people.append({'dept': key, 'name': name, 'title': title, 'office': office, 'source': purl})
            print(f'  {name[:40]:40} {office["as_written"] if office else "-"}', flush=True)
            time.sleep(0.4)
        # offices stated on the list page itself (staff without a profile, e.g. "Lucas 101")
        lt = text_of(page)
        people.append({'dept': key, '_list_page_rooms': sorted({m.group(0).strip(' ,|') for m in ROOM_RE.finditer(lt)}),
                       'source': url})
    json.dump({'fetched': date.today().isoformat(), 'people': people}, open(out_path, 'w', encoding='utf8'),
              ensure_ascii=False, indent=1)
    print('wrote', out_path)


if __name__ == '__main__':
    main(sys.argv[1])
