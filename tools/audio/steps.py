"""Footsteps: recorded single steps, six of each ground, in data/sound/steps.mp3.

concrete  pavement, the road bridges, covered ways     congusbongus "boots" (from swuing's footstep-concrete, CC-BY 3.0)
grass     lawns                                        congusbongus "grass" (CC-BY 3.0)
leaves    the dry leaves on a lawn in autumn, laid      TinyWorlds leaves01, leaves02 (CC0, from pdsounds.org)
          over the grass step
tile      floors inside the buildings                   Kenney RPG Audio footstep00-09 (CC0); congusbongus "tile"
                                                        was used first, the PI found it harsh (2026-12-27), so it is a
                                                        candidate now (tile-old)

brick (Fantozzi's stone steps, CC0) and wood (congusbongus "wood") are made as candidates for the listen page only:
the map does not say yet where the ground is brick or boards, so they are not in the bank.

Each step is trimmed to its sound, faded, the low rumble under 70 Hz taken off, and set to the same loudness
(loudest 50 ms at -14 dBFS RMS); the page sets the level of each ground with the gain in the manifest.
"""
import numpy as np
from common import CAND, band, fade, fetch, load, save, stats, trim, SR

KBPS = 64
C = 'congusbongus_steps'
GROUNDS = {   # where from, which files, page gain, in the bank
    'concrete': (C, [f'footsteps/boots/{i}.ogg' for i in range(6)], 1.0, True),
    'grass': (C, [f'footsteps/grass/{i}.ogg' for i in range(6)], .93, True),
    'leaves': ('tinyworlds_steps', ['leaves01.ogg', 'leaves02.ogg'], 1.5, True),
    'tile': ('kenney_rpg', [f'footstep0{i}.ogg' for i in range(10)], 1.25, True),
    'tile-old': (C, [f'footsteps/tile/{i}.ogg' for i in range(6)], 1.1, False),
    'brick': ('fantozzi_steps', [f'Fantozzi-footsteps/flac/Fantozzi-Stone{s}{i}.flac' for s in 'LR' for i in (1, 2, 3)], .9, False),
    'wood': (C, [f'footsteps/wood/{i}.ogg' for i in range(6)], .9, False),
}


def level(y):
    w = int(.05 * SR)
    return max(np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, max(1, len(y) - w), w // 4))


def one(path):
    a = trim(load(path), thresh=.01, pre=.003)
    a = band(a, 70, None)
    a = fade(a, .002, min(.04, len(a) / SR * .3))
    return a * (10 ** (-14 / 20) / (level(a) + 1e-12))


def build():
    clips, gains, report = {}, {}, {}
    CAND.joinpath('steps').mkdir(parents=True, exist_ok=True)
    for g, (pack, files, gain, use) in GROUNDS.items():
        d = fetch(pack)
        rows = []
        for i, f in enumerate(files):
            y = one(d / f)
            y = y * min(1, 10 ** (-1 / 20) / (np.abs(y).max() + 1e-12))
            k = f'{g}-{i + 1}'
            st = stats(y)
            rows.append(dict(clip=k, file=f'{pack}/{f}', ms=st['ms'], peak_db=st['peak_db'], centroid_hz=st['centroid_hz'], bank=use))
            if use:
                clips[k] = y
                gains[k] = gain
        # the listen page plays each ground as a short walk, steps 0.55 s apart, at the gain it has on the page
        walk = np.zeros(int((.55 * 8 + .5) * SR))
        rng = np.random.default_rng(1)
        for n in range(8):
            y = one(d / files[n % len(files)])
            i = int(n * .55 * SR)
            walk[i:i + len(y)] += y * gain * rng.uniform(.8, 1)
        save(CAND / 'steps' / f'{g}.mp3', walk, KBPS)
        report[g] = {'gain': gain, 'bank': use, 'cand': rows}
    return clips, report, gains


PICK = None
