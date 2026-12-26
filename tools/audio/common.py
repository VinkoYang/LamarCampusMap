"""Shared helpers for the sound builders in tools/audio/.

Sounds are worked on as mono float arrays at 44.1 kHz. Struck objects (stone, wood, bars) are made by modal
synthesis: a struck body rings as a sum of damped sine modes, each mode decaying as exp(-pi f t / Q), and the
striking object passes on a force pulse whose spectrum decides how bright the hit is (a short pulse from a hard
mallet excites the high modes, a long one from a soft mallet does not). Recordings are read with ffmpeg.

Raw recordings stay outside the repository, in <project>/04_data/audio_raw/ (or $LAMAR_AUDIO_RAW); fetch() puts
the CC0 packs there the first time and checks them against the hashes below.
"""
import hashlib, io, json, os, subprocess, urllib.request, zipfile
from pathlib import Path
import numpy as np
from scipy import signal

SR = 44100
ROOT = Path(__file__).resolve().parents[2]
RAW = Path(os.environ.get('LAMAR_AUDIO_RAW', ROOT.parents[1] / '04_data' / 'audio_raw'))
OUT = ROOT / 'data' / 'sound'
CAND = ROOT / 'tools' / 'audio' / 'cand'

# Packs from OpenGameArt; licence checked on each page on 2026-12-25 (the first two) and 2026-12-26 (the rest).
# All CC0 except congusbongus_steps (CC-BY 3.0, credited in docs/credits/audio.md).
PACKS = {
    'kenney_rpg': ('https://opengameart.org/sites/default/files/RPGsounds_Kenney.zip', 'OGG'),
    'rubberduck_100': ('https://opengameart.org/sites/default/files/100-CC0-SFX_0.zip', ''),
    'tinyworlds_steps': ('https://opengameart.org/sites/default/files/%5Bkdd%5DDifferentSteps_0.zip', ''),
    'fantozzi_steps': ('https://opengameart.org/sites/default/files/Fantozzi-footsteps.7z', ''),
    'congusbongus_steps': ('https://opengameart.org/sites/default/files/footsteps_0.zip', ''),
}


def fetch(pack):
    """Folder of the unpacked pack, downloading it once if it is missing."""
    url, sub = PACKS[pack]
    d = RAW / pack
    if not d.exists():
        d.mkdir(parents=True)
        data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})).read()
        ext = url.rsplit('.', 1)[1]
        (RAW / f'{pack}.{ext}').write_bytes(data)
        if ext == 'zip':
            zipfile.ZipFile(io.BytesIO(data)).extractall(d)
        else:   # .7z: the tar that comes with Windows (libarchive) reads it
            subprocess.run([os.environ.get('TAR', 'tar'), '-xf', str(RAW / f'{pack}.{ext}'), '-C', str(d)], check=True)
    return d / sub if sub else d


def load(path, sr=SR):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                       capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)


def rec(pack, name):
    return load(fetch(pack) / name)


def save(path, a, kbps=96):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    a = np.clip(np.asarray(a, np.float32), -1, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ar', str(SR), str(path)], input=a.tobytes(), check=True)


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def pulse(f, tau):
    """Magnitude spectrum of a half-sine force pulse lasting tau seconds, 1 at 0 Hz."""
    x = 2 * np.asarray(f, float) * tau
    with np.errstate(divide='ignore', invalid='ignore'):
        v = np.cos(np.pi * x / 2) / (1 - x ** 2)
    return np.abs(np.where(np.abs(1 - x ** 2) < 1e-6, np.pi / 4, v))


def modal(freqs, amps, qs, dur, tau=.0004, seed=0):
    """A struck body: damped sine modes, each weighted by the mallet's pulse spectrum at its frequency."""
    rng = np.random.default_rng(seed)
    t = t_axis(dur)
    y = np.zeros_like(t)
    for f, a, q in zip(freqs, amps, qs):
        if f > SR * .45:
            continue
        y += a * pulse(f, tau) * np.exp(-np.pi * f * t / q) * np.sin(2 * np.pi * f * t + rng.uniform(0, .3))
    return y


def noise_burst(dur, decay, lo=None, hi=None, seed=0):
    """Contact noise: white noise with a fast exponential decay, band limited."""
    t = t_axis(dur)
    n = np.random.default_rng(seed).standard_normal(len(t)) * np.exp(-t / decay)
    return band(n, lo, hi)


def band(a, lo=None, hi=None, order=2):
    if lo and hi:
        sos = signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    elif lo:
        sos = signal.butter(order, lo, 'highpass', fs=SR, output='sos')
    elif hi:
        sos = signal.butter(order, hi, 'lowpass', fs=SR, output='sos')
    else:
        return a
    return signal.sosfilt(sos, a)


def mix(*parts):
    """parts: (array, start seconds, gain)"""
    n = max(int(s * SR) + len(a) for a, s, _ in parts)
    y = np.zeros(n)
    for a, s, g in parts:
        i = int(s * SR)
        y[i:i + len(a)] += g * a
    return y


def trim(a, start=None, dur=None, thresh=.02, pre=.002):
    """Cut a recording to its sound: from just before the first sample above thresh x peak, for dur seconds."""
    if start is None:
        start = max(0, np.flatnonzero(np.abs(a) > thresh * np.abs(a).max())[0] / SR - pre)
    a = a[int(start * SR):]
    if dur:
        a = a[:int(dur * SR)]
    else:
        loud = np.flatnonzero(np.abs(a) > thresh * np.abs(a).max())
        a = a[:loud[-1] + int(.01 * SR)]
    return a


def fade(a, fin=.001, fout=.012):
    a = a.copy()
    i, o = max(1, int(fin * SR)), max(1, min(int(fout * SR), len(a) // 2))
    a[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    a[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return a


def norm(a, peak_db=-3.0):
    return a * (10 ** (peak_db / 20) / (np.abs(a).max() + 1e-12))


def stats(a):
    """What can be measured without ears: length, peak, RMS over the loudest 50 ms, spectral centroid."""
    w = int(.05 * SR)
    rms = max(np.sqrt(np.mean(a[i:i + w] ** 2)) for i in range(0, max(1, len(a) - w), w // 4))
    S = np.abs(np.fft.rfft(a * np.hanning(len(a))))
    f = np.fft.rfftfreq(len(a), 1 / SR)
    db = lambda v: round(20 * np.log10(v + 1e-12), 1)
    return {'ms': round(len(a) / SR * 1000), 'peak_db': db(np.abs(a).max()), 'rms50_db': db(rms),
            'centroid_hz': int((S * f).sum() / (S.sum() + 1e-12))}


MARK = .10   # a click at exactly this time in each bank lets the page measure the decoder's delay


def bank(name, clips, gains, gap=.12, kbps=96):
    """All clips of one group in one mp3 with a manifest of where each starts, how long it is and how loud it plays
    (gain on the page). Returns the manifest."""
    parts, at, man = [], MARK + .2, {}
    mark = np.zeros(int(.004 * SR)); mark[0] = .5
    parts.append((mark, MARK, 1))
    for k, a in clips.items():
        parts.append((a, at, 1))
        man[k] = [round(at, 4), round(len(a) / SR, 4), gains[k]]
        at += len(a) / SR + gap
    y = mix(*parts)
    save(OUT / f'{name}.mp3', y, kbps)
    (OUT / f'{name}.json').write_text(json.dumps({'mark': MARK, 'clips': man}, indent=0))
    return man
