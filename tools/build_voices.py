"""Record what people on the 3D campus say to each other (js/walk/hear.js) as small mp3 files in data/voice/.

Every line is recorded once by a woman and once by a man, because the group that says it is chosen at run time.
Kokoro-82M (Apache-2.0), run locally:
    <kokoro env>/python tools/build_voices.py
Add file ids (t3-0-f ...) to record only those again. Needs node and ffmpeg.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
only = set(sys.argv[1:])
OUT = ROOT / 'data' / 'voice' / 'en'
OUT.mkdir(parents=True, exist_ok=True)
js = "globalThis.localStorage={getItem:()=>'en',setItem(){}};import('./js/walk/hear.js').then(m=>console.log(JSON.stringify({t:m.TALK,s:m.SHOW,d:m.DANCE,h:m.HALL})))"
sets = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, check=True).stdout)

# two different voices per sex, so that two women in one talk do not sound the same; the pair changes from talk to talk
CAST = {'f': ['af_heart', 'af_bella'], 'm': ['am_michael', 'am_puck', 'am_fenrir']}
jobs = []
for s, talks in sets.items():
    for i, talk in enumerate(talks):
        for k, (who, en, *_) in enumerate(talk):
            for sex, cast in CAST.items():
                jobs.append((f'{s}{i}-{k}-{sex}', en, cast[(i + who) % len(cast)], s))
jobs = [j for j in jobs if not only or j[0] in only]


def save(name, audio, sr):
    a = np.asarray(audio, dtype=np.float32)
    loud = np.flatnonzero(np.abs(a) > .012)
    a = a[max(0, loud[0] - sr // 25): loud[-1] + sr // 6]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-ar', '24000', '-b:a', '40k', str(OUT / f'{name}.mp3')],
                   input=a.tobytes(), check=True)


from kokoro import KPipeline
pipe = KPipeline(lang_code='a')
for name, text, voice, _ in jobs:
    save(name, np.concatenate([np.asarray(c) for _, _, c in pipe(text, voice=voice, speed=1.05)]), 24000)
print(len(jobs), 'lines recorded')
