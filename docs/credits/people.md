# People and motion

The people are Microsoft Rocketbox avatars (MIT licence). Exercise and yoga moves come from the CMU Graphics Lab Motion Capture Database.

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| Microsoft Rocketbox | 59 rigged people, walking and running | Microsoft | https://github.com/microsoft/Microsoft-Rocketbox | MIT, "Copyright (c) 2020 Microsoft"; full text in `data/walk/people/LICENSE.txt` | fewer polygons, smaller textures, motion resampled | `data/walk/people/`, `js/walk/people.js`, `img/walk/people.webp` (portraits rendered from them) | 2026-12-25 |
| CMU Graphics Lab Motion Capture Database | exercise and yoga moves | Carnegie Mellon University | http://mocap.cs.cmu.edu/ | free for research and commercial use (terms read from the copy below; the site itself did not open on 2026-12-25) | moves retargeted to our skeleton | `data/walk/people/moves.*`, `data/walk/people/mine.*`, `js/walk/moves.js`, `mymoves.js` | 2026-12-25 |
| CMU database in BVH format | conversion of the CMU files | Bruce Hahne | https://github.com/una-dinosauria/cmu-mocap | no added restrictions, in his words: "CMU places no restrictions on the use of the original dataset, and I (Bruce) place no additional restrictions on the use of this particular BVH conversion." | read by `tools/build_moves.py` | same | 2026-12-25 |

CMU asks for these two sentences:

> The data used in this project was obtained from mocap.cs.cmu.edu.
> The database was created with funding from NSF EIA-0196217.

The Rocketbox authors ask research users to cite: M. Gonzalez-Franco et al., "The Rocketbox library and the utility of freely available rigged avatars," Frontiers in Virtual Reality, 2020, https://doi.org/10.3389/frvir.2020.561558
