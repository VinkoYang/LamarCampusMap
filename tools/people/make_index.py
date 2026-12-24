"""Write safety/people/people.json from the GLBs that build_people.py made, and copy them into the site.

  python tools/people/make_index.py D:/rocketbox_cache/out/people safety/people [clips_dir]

clips_dir (default: the people folder) holds clips.glb + its report from build_people.py clips;
the copy in the site is that file put through pack_clips.py.
"""
import json, os, re, shutil, sys

src, dst = sys.argv[1], sys.argv[2]
csrc = sys.argv[3] if len(sys.argv) > 3 else src
# by look, not by the library's folder name: Male_Adult_03 is an older man, the two Sports_ avatars wear swimwear
OWN = {"Male_Adult_03": "Faculty or staff", "Sports_Male_01": "Swimmer", "Sports_Female_01": "Swimmer"}
ROLE = [("Sports_", "Student athlete"), ("Business_", "Faculty or staff"), ("Fire_", "Firefighter"), ("Police_", "Police officer"), ("", "Student")]
people, n = [], {}
for f in sorted(os.listdir(src)):
    if not f.endswith(".glb") or f == "clips.glb": continue
    pid = f[:-4]; sex = "f" if "Female" in pid else "m"
    role = OWN.get(pid) or next(r for k, r in ROLE if pid.startswith(k) or k == "")
    n[role] = n.get(role, 0) + 1
    people.append({"id": pid, "file": f, "sex": sex, "role": role, "k": n[role], "source": f"Microsoft Rocketbox {pid}"})
    shutil.copy2(os.path.join(src, f), os.path.join(dst, f))
    if os.path.exists(os.path.join(dst, pid + ".skin.png")): people[-1]["skin"] = pid + ".skin.png"   # from skin_masks.py
for p in people: p["label"] = f'{p["role"]} {p.pop("k")}' if n[p["role"]] > 1 else (p.pop("k") and p["role"])
log = os.path.join(src, "..", "..", "work", "build_all.log")
if os.path.exists(log):
    for line in open(log, encoding="utf-8", errors="ignore"):
        m = re.search(r"wrote \S*?out/people/(\w+)\.glb (\d+) height ([\d.]+)", line)
        if m:
            for p in people:
                if p["id"] == m.group(1): p["height"] = float(m.group(3)); p["bytes"] = int(m.group(2))
rep = json.load(open(os.path.join(csrc, "clips.glb.report.json")))
import subprocess
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "pack_clips.py"), os.path.join(csrc, "clips.glb"), os.path.join(dst, "clips.glb")], check=True)
index = {"people": people, "speeds": {k: v["speed"] for k, v in rep.items() if v["speed"] > 0},
         "clips": {k: v["seconds"] for k, v in rep.items()},
         "licence": "Models and motion: Microsoft Rocketbox Avatar Library, (c) 2020 Microsoft, MIT (LICENSE-rocketbox.txt). Changed: rest pose unified, textures reduced, clips retargeted to one skeleton, travel removed from walking clips, long idles cut to a loop, bone offsets left to each avatar."}
json.dump(index, open(os.path.join(dst, "people.json"), "w"), indent=1)
print(len(people), "people;", sum(p.get("bytes", 0) for p in people) // 1024, "KB;", os.path.getsize(os.path.join(dst, "clips.glb")) // 1024, "KB clips")
