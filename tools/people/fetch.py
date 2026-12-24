"""Fetch selected Rocketbox avatars (FBX + core textures) and animation clips from GitHub (MIT)."""
import os, sys, urllib.request, urllib.parse, json
BASE = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/"
OUT = "D:/rocketbox_cache"
TEX = ["body_color", "head_color", "opacity_color", "body_normal", "head_normal"]
def get(rel, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 0: return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = BASE + urllib.parse.quote(rel)
    req = urllib.request.Request(url, headers={"User-Agent": "campus-research-script/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r, open(dst + ".part", "wb") as f:
        while True:
            b = r.read(1 << 20)
            if not b: break
            f.write(b)
    os.replace(dst + ".part", dst)
def api(path):
    req = urllib.request.Request("https://api.github.com/repos/microsoft/Microsoft-Rocketbox/contents/Assets/" + urllib.parse.quote(path), headers={"User-Agent": "campus-research-script/1.0"})
    return json.load(urllib.request.urlopen(req, timeout=60))
def avatar(group, name):
    root = f"Avatars/{group}/{name}"
    get(f"{root}/Export/{name}.fbx", f"{OUT}/avatars/{name}/{name}.fbx")
    for t in api(f"{root}/Textures"):
        if any(t["name"].endswith(k + ".tga") for k in TEX):
            get(f"{root}/Textures/{t['name']}", f"{OUT}/avatars/{name}/Textures/{t['name']}")
    print("ok", name, flush=True)
def anim(folder, clip):
    get(f"Animations/{folder}/{clip}.max.fbx", f"{OUT}/anims/{clip}.fbx"); print("ok", clip, flush=True)
if __name__ == "__main__":
    spec = json.load(open(sys.argv[1]))
    for g, n in spec.get("avatars", []): avatar(g, n)
    for f, c in spec.get("anims", []):
        try: anim(f, c)
        except Exception as e: print("MISSING", c, e, flush=True)
