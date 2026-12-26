"""Crowd murmur: many people talking at once, none of them understood. Two seamless 20 s loops in data/sound/crowd.mp3:

near  people within about 30 m: 14 talkers, a little brighter, almost dry
far   the rest of the square: 40 talkers, duller, a short diffuse tail

Both lose everything under about 300 Hz: a crowd heard across a square has little body.

The speech is the Kokoro recording of every line in js/walk/hear.js (crowd_voices.py), five local voices at two speeds.
Each talker is one voice played a little faster or slower (0.88-1.13), which moves its pitch and formants, so the
five voices make many people. The words are broken up: every recording is cut at its quiet points into word-length
pieces, and a talker says random pieces of its own voice one after another, so the rhythm and tune of speech stay
but no sentence survives. Then the talkers are laid on a 20 s circle, staggered, panned across the stereo field;
the high frequencies are cut and a reverb is added on the same circle (filters and reverb by FFT on the whole loop),
so the end runs into the start with no seam.

The file holds one click at MARK for the decoder delay (as the other banks), then each loop with 0.5 s of its own tail
before and of its own head after, so that the mp3 encoder never sees an edge at the loop points.
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np
from scipy import signal
from common import SR, CAND, MARK, OUT, RAW, stats

LOOP = 20.0
PAD = .5
VOICE_SR = 24000
KOKORO = Path(os.environ.get('KOKORO_PY', r'C:\Users\wyang2\ai-tools\tts\kokoro\Scripts\python.exe'))
SRC = RAW / 'crowd_kokoro'
LAYERS = {   # talkers, level spread, lowpass Hz, highpass Hz, reverb tail s, reverb wet, stereo width, page gain
    # 12-26 the PI heard too much low rumble and reverb: highpass raised from 110 Hz (2nd order) to 4th order at
    # 260 / 320 Hz, far lowpass 1300 -> 1800 Hz, reverb near .7 s .22 -> .45 s .08, far 1.9 s .55 -> 1.1 s .25
    'near': dict(n=14, lo=.55, cut=4200, hp=260, tail=.45, wet=.08, width=.85, gain=1.0, seed=11),
    'far': dict(n=40, lo=.3, cut=1800, hp=320, tail=1.1, wet=.25, width=1.0, gain=1.0, seed=12),
}


def sources():
    if not (SRC / 'done.json').exists():
        print('recording the crowd voices with Kokoro (about 2 minutes on the GPU) ...')
        subprocess.run([str(KOKORO), str(Path(__file__).with_name('crowd_voices.py')), str(SRC)], check=True)
    by = {}
    for f in sorted(SRC.glob('*.f32')):
        v, s, _ = f.stem.split('-')
        a = np.frombuffer(f.read_bytes(), np.float32).astype(np.float64)
        by.setdefault((v, s), []).append(a / (np.sqrt(np.mean(a ** 2)) + 1e-9))
    return by


def pieces(a, sr=VOICE_SR):
    """Cut a recording at its quiet points into pieces of about one to three words (0.25-0.9 s)."""
    w = int(.012 * sr)
    env = np.sqrt(np.convolve(a ** 2, np.ones(w) / w, 'same'))
    lo = env < .25 * np.median(env[env > .05 * env.max()])
    cuts, last = [0], 0
    for i in range(int(.25 * sr), len(a), int(.006 * sr)):
        if i - last > .25 * sr and (lo[i] or i - last > .9 * sr):
            cuts.append(i)
            last = i
    cuts.append(len(a))
    out = []
    for i, j in zip(cuts, cuts[1:]):
        p = a[i:j].copy()
        if len(p) < .12 * sr:
            continue
        f = int(.008 * sr)
        p[:f] *= np.linspace(0, 1, f)
        p[-f:] *= np.linspace(1, 0, f)
        out.append(p)
    return out


def resample(a, k):
    """Play k times faster: higher and shorter (k > 1)."""
    n = int(len(a) / k * SR / VOICE_SR)
    return signal.resample(a, n) if n > 8 else a[:0]


def talker(chunks, rng, n):
    """One person on the circle: bursts of 1.2-4 s of speech, pauses of 0.3-1.6 s (listening to the others)."""
    y = np.zeros(n)
    k = rng.uniform(.88, 1.13)
    t = int(rng.uniform(0, LOOP) * SR)
    end = t + n
    while t < end - int(.5 * SR):
        burst, want = [], rng.uniform(1.2, 4.0) * SR
        while sum(map(len, burst)) < want:
            burst.append(resample(chunks[rng.integers(len(chunks))], k))
        u = np.concatenate(burst)
        u *= np.interp(np.arange(len(u)), [0, len(u) * .15, len(u)], [1.0, 1.0, rng.uniform(.55, .9)])   # phrases fall off at the end
        idx = (t + np.arange(len(u))) % n
        np.add.at(y, idx, u)
        t += len(u) + int(rng.uniform(.3, 1.6) * SR)
    return y


def circ(x, H):
    return np.fft.irfft(np.fft.rfft(x) * H, len(x))


def layer(by, n=14, lo=.5, cut=4000, hp=110, tail=1.0, wet=.3, width=1.0, seed=0, **_):
    rng = np.random.default_rng(seed)
    N = int(LOOP * SR)
    keys = sorted(by)
    cache = {}
    L, R = np.zeros(N), np.zeros(N)
    for i in range(n):
        key = keys[(i + rng.integers(len(keys))) % len(keys)]
        if key not in cache:
            cache[key] = [p for a in by[key] for p in pieces(a)]
        y = talker(cache[key], rng, N) * rng.uniform(lo, 1.0)
        p = rng.uniform(-width, width)
        L += y * np.cos((p + 1) * np.pi / 4)
        R += y * np.sin((p + 1) * np.pi / 4)
    f = np.fft.rfftfreq(N, 1 / SR)
    H = 1 / np.sqrt(1 + (f / cut) ** 4) / np.sqrt(1 + (hp / np.maximum(f, 1)) ** 8)    # 2nd-order lowpass, 4th-order highpass, no phase
    # reverb: decaying noise, a different one in each ear, darker as it dies away
    t = np.arange(int(tail * 1.5 * SR)) / SR
    out = []
    for ch, s in ((L, 1), (R, 2)):
        ir = np.random.default_rng(seed * 10 + s).standard_normal(len(t)) * np.exp(-6.9 * t / tail)
        ir = signal.sosfilt(signal.butter(1, 2500, 'lowpass', fs=SR, output='sos'), ir)
        ir[:int(.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        IR = np.zeros(N); IR[:len(ir)] = ir
        dry = circ(ch, H)
        out.append(dry * (1 - wet) + circ(dry, np.fft.rfft(IR)) * wet * 1.4)
    y = np.stack(out)
    return y / np.sqrt(np.mean(y ** 2)) * 10 ** (-20 / 20)       # -20 dBFS RMS; the page sets the level


def save2(path, y, kbps=64):
    y = np.clip(np.asarray(y.T, np.float32), -1, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ar', str(SR), str(path)], input=y.tobytes(), check=True)


def evenness(y):
    """How steady the murmur is: the spread of 0.5 s RMS levels around the loop, in dB."""
    m = y.mean(0)
    w = int(.5 * SR)
    r = [20 * np.log10(np.sqrt(np.mean(m[i:i + w] ** 2)) + 1e-12) for i in range(0, len(m) - w, w)]
    return round(float(np.max(r) - np.min(r)), 1), round(float(np.std(r)), 2)


def bank():
    by = sources()
    P, N = int(PAD * SR), int(LOOP * SR)
    parts, man, report = [], {}, {}
    at = .3
    for k, cfg in LAYERS.items():
        y = layer(by, **cfg)
        padded = np.concatenate([y[:, -P:], y, y[:, :P]], 1)
        parts.append((padded, at))
        man[k] = [round(at + PAD, 4), LOOP, cfg['gain']]
        s = stats(y.mean(0))
        rng_db, sd = evenness(y)
        report[k] = {'talkers': cfg['n'], 'lowpass_hz': cfg['cut'], 'highpass_hz': cfg['hp'], 'reverb_s': cfg['tail'], 'wet': cfg['wet'],
                     'peak_db': s['peak_db'], 'rms_db': -20.0, 'centroid_hz': s['centroid_hz'], 'level_range_db': rng_db, 'level_sd_db': sd}
        CAND.joinpath('crowd').mkdir(parents=True, exist_ok=True)
        save2(CAND / 'crowd' / f'{k}.mp3', np.concatenate([y, y], 1))   # two rounds, to hear the seam
        at += padded.shape[1] / SR + .12
    out = np.zeros((2, int((at + .05) * SR)))
    out[:, int(MARK * SR)] = .5
    for a, s in parts:
        i = int(s * SR)
        out[:, i:i + a.shape[1]] += a
    save2(OUT / 'crowd.mp3', out)
    (OUT / 'crowd.json').write_text(json.dumps({'mark': MARK, 'clips': man}, indent=0))
    return man, report
