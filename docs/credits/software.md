# Software and fonts

The 3D campus runs on three.js and the 2D map on MapLibre GL JS with OpenFreeMap tiles. Text is set in Atkinson Hyperlegible and Big Shoulders Display, both under the SIL Open Font License.

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| three.js r188 and its add-ons (EffectComposer, MaskPass, OutputPass, Pass, RenderPass, ShaderPass, UnrealBloomPass, CopyShader, LuminosityHighPassShader, OutputShader, SimplexNoise) | 3D library | three.js authors | https://github.com/mrdoob/three.js | MIT, "Copyright © 2010-2026 three.js authors"; full text in `js/vendor/three.LICENSE` | none | `js/vendor/` | 2026-12-25 |
| MapLibre GL JS 4.7.1 | 2D map library, loaded from unpkg.com | MapLibre contributors | https://maplibre.org/ | BSD-3-Clause, "Copyright (c) 2023, MapLibre contributors", https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt | none | `index.html` | 2026-12-25 |
| Atkinson Hyperlegible | body text font, loaded from Google Fonts | Braille Institute of America | https://fonts.google.com/specimen/Atkinson+Hyperlegible | SIL Open Font License 1.1, "Copyright 2020 Braille Institute of America, Inc.", https://openfontlicense.org/ | none | `walk.html`, `index.html`, `safety/index.html` | 2026-12-25 |
| Big Shoulders Display | heading font, loaded from Google Fonts (now listed there as Big Shoulders) | The Big Shoulders Project Authors | https://fonts.google.com/specimen/Big+Shoulders | SIL Open Font License 1.1, "Copyright 2019 The Big Shoulders Project Authors (https://github.com/xotypeco/big_shoulders)" | none | same | 2026-12-25 |
| OpenFreeMap | 2D map tiles | OpenFreeMap | https://openfreemap.org/ | see Map and terrain | none | `js/app.js` | 2026-12-25 |

Blender, ffmpeg and Python were used on our computer to build the files above; they are not part of this site.
