# People for the safety drills

16 animated, customisable people for `safety/`, built from the Microsoft Rocketbox Avatar Library (MIT; `safety/people/LICENSE-rocketbox.txt`).

## Using them

```js
import { People } from './js/people.js';
const lib = await People.load('people/');            // people.json + clips.glb (5.4 MB, once)
const root = await lib.make('Female_Adult_05', { skin: 'brown', hair: 'black', hue: 120, sat: .8 });
scene.add(root);
const p = root.userData.person;
p.play('walk');                                      // cross-fades from the current move
p.speed('walk');                                     // m/s the clip was made at: move root at this speed so the feet do not slide
p.setLook({ hair: 'grey' });                         // any time
// every frame: p.update(dt)
```

Moves (`MOVES` in `people.js`): idle, look, nervous, cough, wave, phone, umbrella, door, crouch, sitChair, sitDesk, walk, hurry, run, sprint, limp. Walking moves have their travel removed: the scene moves `root`. Clip speeds in m/s: walk 1.0–1.2, hurry 1.5, run 2.8, sprint 5.4–5.8, limp 0.7–1.1.

Looks: `skin` and `hair` are keys of `SKIN` / `HAIR` (or `as_is`), `hue` in degrees turns the clothes, `sat` 0–1.6 mutes or deepens them. `safety/avatar.html` is the chooser; it saves the look in `localStorage['lamarSafety.avatar']` as `{ id, skin, hair, hue, sat }`. URL parameters `id, move, yaw, skin, hair, hue, sat` set it for screenshots.

Who: faculty or staff ×3, students ×9, firefighter, police officer, swimmer ×2. Heights 1.73–1.86 m, 0.9–2.8 MB each.

## How they are made

All in `tools/people/`; `build_all.sh` runs the lot (Blender 4.5 headless, about 25 min).

1. `fetch.py`: avatars and 36 motion FBX from the Rocketbox GitHub repo into `D:/rocketbox_cache` (outside OneDrive).
2. `build_people.py clips`: every motion is retargeted onto one reference skeleton (Female_Adult_01) with world-space rotation constraints and baked; travel is taken off walking clips and recorded as speed; idles longer than 9 s are cut to a loop whose last pose matches the first; face and finger-tip tracks are dropped; exported at 15 fps.
3. `build_people.py avatar`: each avatar's rest pose is set to the reference's, so one clips file fits all; textures to 1024 px.
4. `pack_clips.py`: translation kept only on the pelvis (each avatar keeps its own bone lengths), scale dropped, rotation stored as int16, one key for still channels: 14.2 MB to 5.4 MB.
5. `skin_masks.py`: a 128 px mask per head texture, red = skin, green = hair. Rocketbox paints hair caps and ponytails into the head texture in colours close to skin; the mask separates them by smoothness (skin is smooth, hair has strands) as well as colour.
6. `make_index.py`: copies into `safety/people/` and writes `people.json` (labels by look, speeds, clip lengths, licence line).

## Known gaps

- No props: phone, umbrella and door moves are mimed.
- Blond hair recoloured dark keeps a few light strands, and dark hair recoloured blond a few dark ones.
- One reference skeleton for everyone: not yet checked for hands passing through bodies on the tallest and shortest people.
- Faces do not animate.
