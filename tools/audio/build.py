"""Make every sound bank in data/sound/ and the candidates that tools/audio/listen.html plays.

    python tools/audio/build.py            all groups
    python tools/audio/build.py ui         only the interface sounds
    python tools/audio/build.py crowd      only the crowd murmur
    python tools/audio/build.py birds      only the bird song
    python tools/audio/build.py steps      only the footsteps
    python tools/audio/build.py cars       only the car loops (recordings put by hand in 04_data/audio_raw/cars/, see cars.py)

Needs numpy, scipy and ffmpeg. The CC0 packs are downloaded to 04_data/audio_raw/ the first time; the crowd's
speech is recorded there the first time with the local Kokoro (crowd_voices.py, set KOKORO_PY if its python is elsewhere).
"""
import json, sys
from common import CAND, OUT, bank

import birds, cars, crowd, steps, ui

GROUPS = {'ui': ui, 'crowd': crowd, 'birds': birds, 'steps': steps, 'cars': cars}

want = sys.argv[1:] or list(GROUPS)
index_file = CAND / 'index.json'
index = json.loads(index_file.read_text()) if index_file.exists() else {}
for g in want:
    m = GROUPS[g]
    if hasattr(m, 'bank'):          # a group that lays out its own file (the crowd loops are stereo and padded)
        man, report = m.bank()
        index[g] = {'cand': report, 'bank': man}
        n = len(man)
    else:
        clips, report, gains = m.build()
        man = bank(g, clips, gains, kbps=getattr(m, 'KBPS', 96))
        index[g] = {'pick': m.PICK, 'gain': gains, 'cand': report, 'bank': man}
        n = len(clips)
    size = (OUT / f'{g}.mp3').stat().st_size
    print(f'{g}: {n} clips, data/sound/{g}.mp3 {size} bytes')
index_file.parent.mkdir(parents=True, exist_ok=True)
index_file.write_text(json.dumps(index, indent=1))
