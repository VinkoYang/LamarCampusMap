"""Make every sound bank in data/sound/ and the candidates that tools/audio/listen.html plays.

    python tools/audio/build.py            all groups
    python tools/audio/build.py ui         only the interface sounds

Needs numpy, scipy and ffmpeg. The CC0 packs are downloaded to 04_data/audio_raw/ the first time.
"""
import json, sys
from common import CAND, OUT, bank

import ui

GROUPS = {'ui': ui}

want = sys.argv[1:] or list(GROUPS)
index_file = CAND / 'index.json'
index = json.loads(index_file.read_text()) if index_file.exists() else {}
for g in want:
    clips, report, gains = GROUPS[g].build()
    man = bank(g, clips, gains)
    index[g] = {'pick': GROUPS[g].PICK, 'gain': gains, 'cand': report, 'bank': man}
    size = (OUT / f'{g}.mp3').stat().st_size
    print(f'{g}: {len(clips)} clips, data/sound/{g}.mp3 {size} bytes')
index_file.parent.mkdir(parents=True, exist_ok=True)
index_file.write_text(json.dumps(index, indent=1))
