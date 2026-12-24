#!/bin/bash
# Full rebuild of safety/people from the Rocketbox sources (about 25 min on LU-96NNWB4).
# Needs Blender 4.5, Python with numpy/scipy/Pillow, and the sources in $C (fetch.py puts them there).
# Run from the repository root.
B="/c/Program Files/Blender Foundation/Blender 4.5/blender.exe"
C=/d/rocketbox_cache; T=$(pwd)/tools/people
mkdir -p $C/out/people $C/out/clips
# 1. the clips, baked on the reference skeleton; writes the rest pose every avatar is normalised to
"$B" -b --factory-startup --python-exit-code 1 -P $T/build_people.py -- clips $C/avatars/Female_Adult_01/Female_Adult_01.fbx $C/out/clips/clips.glb $C/out/people/rest.json $C/anims/*.fbx 2>&1 | grep -E "baked|wrote|Error|Traceback"
# 2. the avatars, 1024 px textures
for d in $C/avatars/*/; do n=$(basename $d)
  "$B" -b --factory-startup --python-exit-code 1 -P $T/build_people.py -- avatar $d$n.fbx $C/out/people/$n.glb $C/out/people/rest.json 1024 2>&1 | grep -E "wrote|Error|Traceback"
done | tee $C/work/build_all.log
# 3. into the site: GLBs, packed clips, skin/hair masks, people.json
python $T/make_index.py $C/out/people safety/people $C/out/clips
python $T/skin_masks.py $C/avatars safety/people
python $T/make_index.py $C/out/people safety/people $C/out/clips   # again, now that the masks exist
