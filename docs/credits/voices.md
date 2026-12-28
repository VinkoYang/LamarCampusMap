# Sounds and voices

Most sound effects are made in the browser by our own code; the recorded ones are listed under Recorded sounds. Spoken lines are made with the Kokoro-82M text-to-speech model (Apache-2.0).

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| Sound effects | footsteps, weather, traffic, buttons | this project | `js/walk/sound.js` | MIT (code) | — | `js/walk/sound.js` | 2026-12-25 |
| Kokoro-82M | text-to-speech model, voices af_heart, af_bella, am_michael, am_puck, am_fenrir | hexgrad | https://huggingface.co/hexgrad/Kokoro-82M | Apache-2.0, https://www.apache.org/licenses/LICENSE-2.0 | 140 lines read aloud on our computer, loudness evened, saved as 40 kbps MP3 | `data/voice/en/*.mp3`, `js/walk/hear.js` | 2026-12-25 |
