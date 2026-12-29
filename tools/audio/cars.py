"""Cars: four seamless mono loops cut from real recordings, in data/sound/cars.mp3 (plan 12-28, round four).

idle    a petrol car standing, engine ticking over: Freesound 522225 (Nox_Sound, Peugeot 308 idle, exterior, CC0)
drive   a petrol car rolling up slowly in a low gear: Freesound 508901 (ahriik, SUV arriving and parking, CC0)
diesel  the school buses and work vans: BigSoundBank 1145 (Joseph Sardin, Iveco Daily idling, CC0)
tyre    tyres on asphalt at town speed, the car already past: BigSoundBank 2987 (Joseph Sardin, car passing 50 km/h #3, CC0)

The files are downloaded by hand (Freesound needs a login, BigSoundBank a form) into <project>/04_data/audio_raw/cars/.
Each loop is a stretch where the sound is steady, its slow level changes taken out (divided by its own 0.4 s RMS
envelope), and its last CROSS seconds faded into the stretch just before its start, so it runs on without a seam.
They are decoded on the page at 22.05 kHz: 4 loops of 4-4.5 s are about 1.85 MB there.
"""
import json
import numpy as np
from scipy import signal
from common import SR, CAND, MARK, OUT, RAW, load, save, stats

DIR = RAW / 'cars'
CROSS = .5
LOOPS = {   # file (start of name), from s, loop length s, highpass Hz, lowpass Hz
    'idle': ('522225', 3.0, 4.5, 40, 9000),
    'drive': ('508901', 8.4, 4.0, 40, 9000),
    'diesel': ('VEHCar_Truck engine', 10.0, 4.0, 40, 9000),
    'tyre': ('VEHCar_Car passing 50km h 3', 8.0, 4.5, 180, 10000),
}


def src(name):
    return load(next(DIR.glob(name + '*.wav')))


def steady(a, w=.4):
    """Take out slow changes of level: divide by the RMS envelope over w seconds (smoothed again so it does not pump)."""
    n = int(w * SR)
    box = lambda x: signal.fftconvolve(x, np.ones(n) / n, 'same')
    env = box(np.sqrt(np.maximum(box(a ** 2), 0)))
    return a / np.maximum(env, 1e-6 * env.max())


def loop(a, at, length):
    """length seconds from at, whose last CROSS s are crossfaded (equal power) with the CROSS s before at."""
    X, L, i = int(CROSS * SR), int(length * SR), int(at * SR)
    seg = a[i - X:i + L]
    out = seg[X:X + L].copy()
    t = np.linspace(0, np.pi / 2, X)
    out[L - X:] = seg[L:L + X] * np.cos(t) + seg[:X] * np.sin(t)
    return out


def seam(y):
    """Jump in level across the loop point, dB: the last and first 50 ms."""
    w = int(.05 * SR)
    r = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
    return round(abs(r(y[-w:]) - r(y[:w])), 2)


def bank():
    clips, report = {}, {}
    for k, (f, at, length, hp, lp) in LOOPS.items():
        a = src(f)
        a = signal.sosfiltfilt(signal.butter(2, [hp, lp], 'bandpass', fs=SR, output='sos'), a)
        a = steady(a)
        y = loop(a, at, length)
        y *= 10 ** (-20 / 20) / np.sqrt(np.mean(y ** 2))      # -20 dBFS RMS; the page sets the level
        clips[k] = y
        s = stats(y)
        report[k] = {'source': f, 'from_s': at, 'loop_s': length, 'peak_db': s['peak_db'], 'centroid_hz': s['centroid_hz'], 'seam_db': seam(y)}
        CAND.joinpath('cars').mkdir(parents=True, exist_ok=True)
        save(CAND / 'cars' / f'{k}.mp3', np.tile(y, 3))        # three rounds, to hear the seam
    # one click at MARK for the decoder delay (as the other banks), then each loop with CROSS s of its own tail before
    # and of its own head after, so the mp3 encoder never sees an edge at the loop points
    P, at, parts, man = int(CROSS * SR), .3, [], {}
    for k, y in clips.items():
        padded = np.concatenate([y[-P:], y, y[:P]])
        parts.append((padded, at))
        man[k] = [round(at + CROSS, 4), round(len(y) / SR, 4), 1.0]
        at += len(padded) / SR + .12
    out = np.zeros(int((at + .05) * SR))
    out[int(MARK * SR)] = .5
    for p, s in parts:
        i = int(s * SR)
        out[i:i + len(p)] += p
    save(OUT / 'cars.mp3', out, kbps=64)
    (OUT / 'cars.json').write_text(json.dumps({'mark': MARK, 'clips': man}, indent=0))
    return man, report


if __name__ == '__main__':
    man, report = bank()
    for k, v in report.items():
        print(k, v)
    size = (OUT / 'cars.mp3').stat().st_size
    secs = sum(v[1] for v in man.values())
    print(f'cars.mp3 {size} bytes; decoded at 22.05 kHz about {round((secs + 4 * (2 * CROSS + .12) + .35) * 22050 * 4 / 1e6, 2)} MB')
