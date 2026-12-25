# Audio sources

Every sound that comes from outside this project, and what was done to it. The sound banks in `data/sound/` are made by `tools/audio/build.py`; the raw recordings are not in the repository (they are downloaded to `04_data/audio_raw/` in the project folder).

Sounds not listed here are made by our own code: the synthesized sounds in `js/walk/sound.js`, and the struck sounds in `tools/audio/ui.py` (stone, wood and tuned bars, made by modal synthesis: damped sine modes weighted by the spectrum of the mallet's force pulse). Spoken lines are made with Kokoro-82M (Apache-2.0) by `tools/build_voices.py`. The crowd murmur in `data/sound/crowd.mp3` is made from Kokoro-82M readings of the same lines (`tools/audio/crowd_voices.py`, five voices already on the computer: af_heart, af_bella, am_michael, am_puck, am_fenrir), cut into word-length pieces, re-pitched, scrambled, stacked, low-passed and given a reverb by `tools/audio/crowd.py`; no outside recordings are in it.

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| bookFlip3.ogg, bookFlip2.ogg | page flips | Kenney (Kenney Vleugels), "50 RPG sound effects" | https://opengameart.org/content/50-rpg-sound-effects | CC0 | cut to the sound, faded out, mono, level set | `data/sound/ui.mp3` page (candidates 1 and 2) | 2026-12-25 |
| bookOpen.ogg, bookClose.ogg | book opened and closed | Kenney, same pack | same | CC0 | cut, faded; close also low-passed at 2.5 kHz | candidates for open and close (not in the bank now) | 2026-12-25 |
| metalClick.ogg, metalLatch.ogg | metal click, latch | Kenney, same pack | same | CC0 | click cut to 120 ms and high-passed at 800 Hz, latch laid 60 ms after it | `data/sound/ui.mp3` shutter (candidate 2) | 2026-12-25 |
| paper_01.ogg, paper_03.ogg | paper handled | rubberduck, "100 CC0 SFX" | https://opengameart.org/content/100-cc0-sfx | CC0 | paper_01 cut to 300 ms; paper_03 cut to its first 45 ms and high-passed at 1.5 kHz | page candidate 3, pass candidate 3 (not in the bank now) | 2026-12-25 |
| switch_01.ogg, switch_02.ogg | two switch clicks | rubberduck, same pack | same | CC0 | cut, switch_02 laid 70 ms after switch_01 at 80 % to sound like a shutter's two curtains | shutter candidate 1 (not in the bank now) | 2026-12-25 |
