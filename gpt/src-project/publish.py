"""Build the no-server-code release for the directory above src-project/."""
from base64 import b64encode
import json
from pathlib import Path
import re
from shutil import copyfile
from urllib.parse import unquote

SOURCE = Path(__file__).resolve().parent / "src"
OUT = SOURCE.parent.parent
ASSETS = OUT / "assets"


def read(name):
    return (SOURCE / name).read_text(encoding="utf-8-sig")


def write(path, text):
    path.write_bytes((text.rstrip() + "\n").encode("utf-8"))


def publish():
    ASSETS.mkdir(exist_ok=True)
    html = read("template.html")
    icon = re.search(r'href="data:image/svg\+xml,([^"]+)"', html)
    if not icon:
        raise ValueError("Missing inline favicon")
    write(ASSETS / "orbit.svg", unquote(icon[1]))
    html = html.replace(icon[0], 'href="./assets/orbit.svg"')
    html = html.replace("<style>/*STYLES*/</style>", '<link rel="stylesheet" href="./assets/style.css">')
    write(ASSETS / "style.css", read("style.css"))
    materials = []
    for surface in ("rock_face_04", "metal_plate_02"):
        for layer in ("diff", "nor_gl", "arm"):
            name = f"{surface}_{layer}_1k.jpg"
            copyfile(SOURCE / "materials" / name, ASSETS / name)
            materials.append("./assets/" + name)
    copyfile(SOURCE / "track.mp3", ASSETS / "track.mp3")

    data = {
        "src": {n: read(n + ".glsl") for n in ("common", "sky", "mesh", "ocean", "look")},
        "materials": materials,
        "heights": b64encode((SOURCE / "terrain.bin").read_bytes()).decode("ascii"),
        "subs": json.loads(read("subs.json")),
        "soundtrack": "./assets/track.mp3",
    }
    parts = ["'use strict';"]
    for key, value in data.items():
        parts.append("const " + key + "=" + json.dumps(value, ensure_ascii=False) + ";")
    for name in ("engine", "model", "sites", "film", "game", "app"):
        text = read(name + ".js")
        if name == "engine":
            old = "i.src='data:image/jpeg;base64,'+data;"
            if text.count(old) != 1:
                raise ValueError("Expected one inline JPEG loader")
            text = text.replace(old, "i.src=data;")
        parts.append(text.rstrip())
    write(ASSETS / "echo-tide.js", "\n".join(parts))
    write(OUT / "index.html", html.rstrip() + '\n<script src="./assets/echo-tide.js"></script>\n</body>\n</html>')


if __name__ == "__main__":
    publish()
