"""Interface sounds: eight kinds, each a struck object or a short recording.

pass   slide over a button, move a slider, type, drag the map
pick   press a button
open   open a panel or switch something on
close  close a panel or switch something off
page   turn a page of the campus book or the menu
arrive reach a tour stop or the next step of a job: two warm notes a fifth apart, the only tune
shutter take a photo
begin  start walking, start a job

Every kind has two or three candidates (tools/audio/cand/ui/<kind>-<n>.mp3); PICK says which one goes into
data/sound/ui.mp3. Struck sounds are modelled here, page and shutter come from the CC0 packs.
"""
import numpy as np
from common import (SR, CAND, band, fade, mix, modal, noise_burst, norm, rec, save, stats, trim, t_axis)



# ── struck objects ──
def stone(f0, dur=.05, q=45, tau=.00025, seed=1):
    """A small stone tapped with another: dense inharmonic modes, short ring, a click of contact noise."""
    r = np.random.default_rng(seed)
    ratios = np.array([1, 1.58, 2.29, 2.94, 3.71, 4.62, 5.53, 6.81]) * r.uniform(.97, 1.03, 8)
    amps = np.array([1, .8, .6, .5, .35, .25, .18, .12]) * r.uniform(.7, 1.2, 8)
    qs = q * r.uniform(.7, 1.3, 8)
    y = modal(f0 * ratios, amps, qs, dur, tau, seed)
    return y + .25 * noise_burst(dur, .0006, 2500, None, seed)


def wood(f0, dur=.08, q=32, tau=.0006, seed=2):
    """A hardwood block: the modes of a free bar (1 : 2.76 : 5.40 : 8.93), wood's low Q, a dull thump."""
    ratios = np.array([1, 2.756, 5.404, 8.933])
    y = modal(f0 * ratios, [1, .55, .3, .15], [q, q * 1.1, q * 1.2, q * 1.3], dur, tau, seed)
    return y + .15 * noise_burst(dur, .0012, 400, 4000, seed)


def bar(f0, kind='marimba', dur=.6, tau=.0009, seed=3):
    """A tuned bar. Marimba bars are cut to 1 : 3.93 : 9.2 and sit over a tube that feeds the first mode;
    xylophone bars are cut to 1 : 3 : 6 and ring short; vibraphone (aluminium) to 1 : 4 : 10 and ring long."""
    R, A, Q = {
        'marimba': ([1, 3.93, 9.2], [1, .35, .12], [150, 210, 260]),
        'xylo': ([1, 3.0, 6.0], [1, .5, .25], [70, 110, 140]),
        'vibe': ([1, 4.0, 10.0], [1, .3, .1], [700, 600, 500]),
    }[kind]
    y = modal(f0 * np.array(R), A, Q, dur, tau, seed)
    if kind == 'marimba':   # the resonator: a little more of the first mode, a little longer
        t = t_axis(dur)
        y += .35 * pulse_mode(f0, 260, t)
    y += .06 * noise_burst(dur, .002, 150, 1500, seed)   # the mallet's felt on the wood
    return y


def pulse_mode(f, q, t):
    return np.exp(-np.pi * f * t / q) * np.sin(2 * np.pi * f * t)


def done(a, fout=.012, peak=-3):
    return norm(fade(trim(a, thresh=.004), .0005, fout), peak)


NOTE = lambda n: 440 * 2 ** ((n - 69) / 12)    # MIDI note number to Hz
C5, E5, G5, A5, C6, E6, G6, A6, D5, G4, F5 = (NOTE(n) for n in (72, 76, 79, 81, 84, 88, 91, 93, 74, 67, 77))


# ── candidates ──
def candidates():
    K = {}
    K['pass'] = [
        ('small stone tick', stone(3600, .03, 30, .0002, 11) * .7),
        ('light wood tick', wood(1900, .04, 26, .0004, 12)),
        ('paper brush', band(trim(rec('rubberduck_100', 'paper_03.ogg'), dur=.045), 1500, None)),
    ]
    K['pick'] = [
        ('stone on stone', stone(2300, .06, 50, .00025, 21)),
        ('hard marimba key, high', bar(NOTE(96), 'marimba', .12, .00035, 22)),
        ('ceramic cup tap', stone(2900, .09, 140, .0002, 23)),
    ]
    K['open'] = [
        ('xylophone, two notes up', mix((bar(E6, 'xylo', .14, .0004), 0, 1), (bar(A6, 'xylo', .16, .0004), .045, .9))),
        ('wood blocks, low then high', mix((wood(1050, .07), 0, 1), (wood(1500, .07, seed=4), .055, .85))),
        ('book opened', trim(rec('kenney_rpg', 'bookOpen.ogg'))),
    ]
    K['close'] = [
        ('xylophone, two notes down', mix((bar(A6, 'xylo', .14, .0004), 0, .9), (bar(E6, 'xylo', .16, .0004), .045, 1))),
        ('wood blocks, high then low', mix((wood(1500, .07, seed=4), 0, .85), (wood(1050, .07), .055, 1))),
        ('book closed, softened', band(trim(rec('kenney_rpg', 'bookClose.ogg')), None, 2500)),
    ]
    K['page'] = [
        ('page flip, short', trim(rec('kenney_rpg', 'bookFlip3.ogg'))),
        ('page flip, long', trim(rec('kenney_rpg', 'bookFlip2.ogg'))),
        ('paper turned', trim(rec('rubberduck_100', 'paper_01.ogg'), dur=.3)),
    ]
    K['arrive'] = [
        ('marimba C5 then G5', mix((bar(C5, 'marimba', .7), 0, 1), (bar(G5, 'marimba', .7), .14, .9))),
        ('vibraphone F5 then C6', mix((bar(F5, 'vibe', .9, .0012), 0, 1), (bar(C6, 'vibe', .9, .0012), .15, .85))),
        ('marimba G4 then D5, lower', mix((bar(G4, 'marimba', .8, .0011), 0, 1), (bar(D5, 'marimba', .8, .0011), .15, .9))),
    ]
    sw1, sw2 = trim(rec('rubberduck_100', 'switch_01.ogg')), trim(rec('rubberduck_100', 'switch_02.ogg'))
    mc, ml = trim(rec('kenney_rpg', 'metalClick.ogg'), dur=.12), trim(rec('kenney_rpg', 'metalLatch.ogg'))
    K['shutter'] = [
        ('two switch clicks, 70 ms apart', mix((sw1, 0, 1), (sw2, .07, .8))),
        ('metal click and latch', mix((band(mc, 800, None), 0, .9), (ml, .06, .7))),
    ]
    K['begin'] = [
        ('wood thock with a marimba note', mix((wood(620, .09, 40, .0008), 0, .8), (bar(C5, 'marimba', .5), .01, .8))),
        ('two stone taps, second higher', mix((stone(1900, .06, 50, .00025, 31), 0, 1), (stone(2500, .07, 55, .00025, 32), .09, .9))),
        ('low marimba C4, soft mallet', bar(NOTE(60), 'marimba', .6, .0014)),
    ]
    fouts = {'arrive': .25, 'begin': .15, 'page': .04, 'shutter': .02}
    return {k: [(name, done(a, fouts.get(k, .012))) for name, a in v] for k, v in K.items()}


# which candidate (0, 1 or 2) of each kind goes into the site
PICK = {'pass': 0, 'pick': 1, 'open': 0, 'close': 0, 'page': 0, 'arrive': 2, 'shutter': 1, 'begin': 0}  # chosen by the PI 2026-12-25


# How loud each candidate plays on the page (times the master volume). Measured in Chrome with an OfflineAudioContext through the
# site's master gain (0.6) and limiter, played 0.5 s in (Chrome's limiter holds the level down for its first ~0.2 s), so that each
# plays as loud as the old synthesized sound of its kind, by RMS over its loudest 50 ms: pass -55 dBFS (old slider tick -49.1,
# typing -55.4, map drag -57.8, hover -58.7), pick -41 (old tap -41.1), open -40 (-39.7), close -40.5 (-40.3), page -42 (new),
# arrive -33 (old step -33.2), shutter -31.5 (-31.3), begin -38 (old go -38.1). Measure again after changing a sound.
GAIN = {'pass-0': .0422, 'pass-1': .0251, 'pass-2': .0292, 'pick-0': .1603, 'pick-1': .0569, 'pick-2': .0923,
        'open-0': .0716, 'open-1': .1135, 'open-2': .1549, 'close-0': .075, 'close-1': .1047, 'close-2': .1,
        'page-0': .2239, 'page-1': .2512, 'page-2': .1603, 'arrive-0': .0966, 'arrive-1': .0841, 'arrive-2': .0955,
        'shutter-0': .5754, 'shutter-1': .3508, 'begin-0': .0638, 'begin-1': .1995, 'begin-2': .0479}


def build():
    K = candidates()
    report = {}
    for k, v in K.items():
        for i, (name, a) in enumerate(v):
            save(CAND / 'ui' / f'{k}-{i}.mp3', a)
            report[f'{k}-{i}'] = {'name': name, 'gain': GAIN[f'{k}-{i}'], **stats(a)}
    return {k: v[PICK[k]][1] for k, v in K.items()}, report, {k: GAIN[f'{k}-{PICK[k]}'] for k in K}
