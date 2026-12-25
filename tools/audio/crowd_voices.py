"""Raw speech for the crowd murmur (tools/audio/crowd.py): every line people say in js/walk/hear.js, read by each
of the Kokoro voices already on this computer, at two speeds. Kokoro-82M (Apache-2.0), run locally, offline:

    C:/Users/wyang2/ai-tools/tts/kokoro/Scripts/python tools/audio/crowd_voices.py <out folder>

build.py runs this by itself when the folder is empty. The recordings stay outside the repository.
Needs node (to read hear.js) and eSpeak NG (Kokoro's fallback for unknown words).
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np

os.environ.setdefault('HF_HUB_OFFLINE', '1')
os.environ.setdefault('PHONEMIZER_ESPEAK_LIBRARY', r'C:\Program Files\eSpeak NG\libespeak-ng.dll')
ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
VOICES = ['af_heart', 'af_bella', 'am_michael', 'am_puck', 'am_fenrir']   # the five in the local cache; no new downloads
SPEEDS = [.95, 1.12]

js = "globalThis.localStorage={getItem:()=>'en',setItem(){}};import('./js/walk/hear.js').then(m=>console.log(JSON.stringify([m.TALK,m.SHOW,m.DANCE,m.HALL])))"
sets = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, check=True).stdout)
lines = sorted({en for talks in sets for talk in talks for _, en, *_ in talk})

from kokoro import KPipeline
pipe = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')
n = 0
for v in VOICES:
    for s in SPEEDS:
        for i, text in enumerate(lines):
            f = OUT / f'{v}-{s:.2f}-{i:03d}.f32'
            if f.exists():
                continue
            a = np.concatenate([np.asarray(c, np.float32) for _, _, c in pipe(text, voice=v, speed=s)])
            loud = np.flatnonzero(np.abs(a) > .01)
            f.write_bytes(a[max(0, loud[0] - 240): loud[-1] + 2400].tobytes())   # 24 kHz mono float32
            n += 1
(OUT / 'done.json').write_text(json.dumps({'voices': VOICES, 'speeds': SPEEDS, 'lines': len(lines), 'sr': 24000}))
print(n, 'clips recorded,', len(lines), 'lines x', len(VOICES), 'voices x', len(SPEEDS), 'speeds')
