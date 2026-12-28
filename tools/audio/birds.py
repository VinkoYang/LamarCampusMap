"""Bird song: real recordings of the birds that live around Lamar, cut into single phrases, in data/sound/birds.mp3.

Which birds: the songbirds of town and campus among the iNaturalist research-grade records within 12 km of Lamar
(checked 2026-12-26; the marsh birds of Cattail Marsh lead that list and are left out).
Where from: CC0 recordings made in Texas on iNaturalist, plus four public-domain ones on Wikimedia Commons
(bird_sources.json lists each file, who made it, where and the licence). They are downloaded to
04_data/audio_raw/birds/ the first time.

How a phrase is found: the recording is band-passed to where that bird sings, the frame energy in that band is
compared with the recording's own quiet (its 20th percentile), and loud frames close together make one phrase.
Phrases are scored by how far they stand above the quiet and how quiet it is just before and after them (a bird
alone, not a chorus). The best ones, from as many different recordings as possible, are cleaned (the recording's
own background spectrum subtracted, band-passed, faded) and go into the bank as <bird>-<n>.
"""
import json, urllib.request, time
from pathlib import Path
import numpy as np
from scipy import signal
from common import SR, CAND, RAW, load, save, stats, fade

HERE = Path(__file__).parent
SRC = json.loads((HERE / 'bird_sources.json').read_text(encoding='utf-8'))
DIR = RAW / 'birds'

# band where it sings (Hz), phrase length limits (s), how many phrases go into the bank, page gain;
# find: a narrower band to find the phrases in, gap: the longest pause inside one phrase (s), thr: dB over the quiet
BIRDS = {
    'cardinal':    dict(band=(1500, 9000), dur=(.8, 3.5), n=4, gain=1.0, use=(2, 3, 4, 5)),
    'mockingbird': dict(band=(1200, 9500), dur=(.8, 3.5), n=3, gain=1.0),
    'grackle':     dict(band=(700, 9000), dur=(.4, 3.0), n=3, gain=1.0, use=(1, 4)),
    'bluejay':     dict(band=(800, 7000), dur=(.3, 2.5), n=2, gain=.9),
    'redwing':     dict(band=(1000, 8000), dur=(.5, 2.5), n=2, gain=.9, use=(1, 3)),
    'wren':        dict(band=(1800, 9000), dur=(.6, 3.0), n=3, gain=1.0),
    'woodpecker':  dict(band=(600, 6000), dur=(.2, 2.0), n=2, gain=.8, use=(1, 4)),
    'wwdove':      dict(band=(330, 1500), find=(450, 700), gap=1.0, thr=7, dur=(.8, 5.0), n=2, gain=1.0),   # doves coo low and
    'mdove':       dict(band=(330, 1500), find=(450, 700), gap=1.0, thr=7, dur=(.8, 5.0), n=1, gain=1.0),   # slowly: found in a narrow band
    'sparrow':     dict(band=(2000, 8500), dur=(.2, 2.0), n=2, gain=.8),
}
KBPS = 56
NFFT, HOP = 1024, 256


def sources():
    DIR.mkdir(parents=True, exist_ok=True)
    out = []
    for x in SRC:
        p = DIR / f"{x['bird']}-{x['id']}.{x['url'].rsplit('.', 1)[1]}"
        if not p.exists():
            print('downloading', p.name)
            for i in range(4):
                try:
                    p.write_bytes(urllib.request.urlopen(urllib.request.Request(x['url'], headers={'User-Agent': 'campus-map-audio/0.1'}), timeout=60).read())
                    break
                except Exception:
                    time.sleep(8 * (i + 1))
            time.sleep(.6)
        out.append((x, p))
    return out


def spec(a):
    f, t, Z = signal.stft(a, SR, nperseg=NFFT, noverlap=NFFT - HOP)
    return f, t, Z


def phrases(a, band, dur, gap=.45, thr=12):
    """(start s, end s, snr dB, isolation dB) of each phrase in a recording."""
    f, t, Z = spec(a)
    m = (f >= band[0]) & (f <= band[1])
    e = (np.abs(Z[m]) ** 2).sum(0) + 1e-20
    e = np.convolve(e, np.ones(3) / 3, 'same')
    floor = np.percentile(e, 20)
    loud = e > floor * 10 ** (thr / 10)     # thr dB above the quiet
    fr = HOP / SR
    ev, i = [], 0
    while i < len(loud):
        if loud[i]:
            j = i
            while j < len(loud) and loud[j]:
                j += 1
            ev.append([i, j])
            i = j
        else:
            i += 1
    ev = [x for x in ev if (x[1] - x[0]) * fr > .025]
    out, k = [], 0
    while k < len(ev):            # join notes less than gap apart into one phrase
        s, e2 = ev[k]
        while k + 1 < len(ev) and (ev[k + 1][0] - e2) * fr < gap and (ev[k + 1][1] - s) * fr < dur[1]:
            k += 1
            e2 = ev[k][1]
        k += 1
        L = (e2 - s) * fr
        if not dur[0] <= L <= dur[1]:
            continue
        core = e[s:e2]
        snr = 10 * np.log10(np.percentile(core, 75) / floor)
        pad = int(.35 / fr)
        around = np.concatenate([e[max(0, s - pad):max(0, s - 2)], e[e2 + 2:e2 + pad]])
        iso = 10 * np.log10(np.percentile(core, 75) / (np.percentile(around, 90) if len(around) > 4 else floor))
        out.append((s * fr, e2 * fr, float(snr), float(iso)))
    return out


def clean(a, s, e, band):
    """The phrase with 80 ms around it, the recording's quiet spectrum taken off, band-passed and faded."""
    f, t, Z = spec(a)
    mag = np.abs(Z)
    eband = (mag[(f >= band[0]) & (f <= band[1])] ** 2).sum(0)
    quiet = mag[:, eband <= np.percentile(eband, 25)].mean(1, keepdims=True)
    i0, i1 = max(0, int((s - .08) * SR / HOP)), min(Z.shape[1], int((e + .08) * SR / HOP) + 1)
    Zs = Z[:, i0:i1]
    g = np.clip(1 - 1.6 * quiet / (np.abs(Zs) + 1e-12), .08, 1)        # spectral subtraction with a floor
    g = signal.convolve2d(g, np.ones((3, 3)) / 9, 'same', 'symm')       # smooth it so it does not warble
    _, y = signal.istft(Zs * g, SR, nperseg=NFFT, noverlap=NFFT - HOP)
    sos = signal.butter(4, [band[0] * .8, min(band[1] * 1.15, SR * .45)], 'bandpass', fs=SR, output='sos')
    y = signal.sosfiltfilt(sos, y)
    return fade(y, .012, .06)


def level(y):
    w = int(.05 * SR)
    return max(np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, max(1, len(y) - w), w // 4))


def build():
    by = {}
    for x, p in sources():
        by.setdefault(x['bird'], []).append((x, p))
    clips, gains, report = {}, {}, {}
    CAND.joinpath('birds').mkdir(parents=True, exist_ok=True)
    for bird, cfg in BIRDS.items():
        found = []
        for x, p in by.get(bird, []):
            a = load(p)
            if np.abs(a).max() < 1e-4:
                continue
            for s, e, snr, iso in phrases(a, cfg.get('find', cfg['band']), cfg['dur'], cfg.get('gap', .45), cfg.get('thr', 12)):
                clipped = np.mean(np.abs(a[int(s * SR):int(e * SR)]) > .985 * np.abs(a).max()) > .002 and np.abs(a).max() > .97
                if clipped:
                    continue
                found.append(dict(file=p.name, src=x, s=s, e=e, snr=snr, iso=iso, score=snr + .7 * iso))
        found.sort(key=lambda r: -r['score'])
        first = {}                    # the best phrase of each recording first, so that the bank mixes recordings
        for r in found:
            first.setdefault(r['file'], r)
        rest = [r for r in found if first[r['file']] is not r]
        pick = (list(first.values()) + rest)[:cfg['n'] + 2]   # two spare candidates for the listen page
        use = cfg.get('use', range(1, cfg['n'] + 1))           # candidate numbers that go in the bank; chosen by ear on 2026-12-26
        rows = []
        cache = {}
        for i, r in enumerate(pick):
            a = cache.setdefault(r['file'], load(DIR / r['file']))
            y = clean(a, r['s'], r['e'], cfg['band'])
            y = y * (10 ** (-16 / 20) / (level(y) + 1e-12))               # loudest 50 ms at -16 dBFS RMS
            y = y * min(1, 10 ** (-1 / 20) / (np.abs(y).max() + 1e-12))    # and never above -1 dBFS peak
            k = f'{bird}-{i + 1}'
            save(CAND / 'birds' / f'{k}.mp3', y, KBPS)
            st = stats(y)
            rows.append(dict(clip=k, file=r['file'], at=round(r['s'], 2), len=round(r['e'] - r['s'], 2), snr_db=round(r['snr'], 1),
                             iso_db=round(r['iso'], 1), peak_db=st['peak_db'], centroid_hz=st['centroid_hz'], by=r['src']['by'],
                             licence=r['src']['licence'], where=r['src']['where'], url=r['src']['obs'], gain=cfg['gain'], bank=i + 1 in use))
            if i + 1 in use:
                clips[k] = y
                gains[k] = cfg['gain']
        report[bird] = {'phrases_found': len(found), 'cand': rows}
    return clips, report, gains


PICK = {b: list(c.get('use', range(1, c['n'] + 1))) for b, c in BIRDS.items()}   # bank candidate numbers per bird
