#!/usr/bin/env python3
"""Build the standalone offline copy: one HTML file with the CSS, JavaScript, data and photos embedded.

    python3 grafton/electrical-directory/tools/export.py

Writes exports/electrical-panel-v<version>.html (~13 MB), which opens straight from disk.
"""
import base64, json, mimetypes, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
mimetypes.add_type("image/webp", ".webp")

def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")

def data_uri(rel):
    mime = mimetypes.guess_type(rel)[0]
    return f"data:{mime};base64,{base64.b64encode((ROOT / rel).read_bytes()).decode()}"

IMPORT = re.compile(r'^import\s+(?:[^;]*?\sfrom\s+)?"\./([\w-]+\.js)";\n', re.M)

def bundle(name, seen):
    """Concatenate a module after its imports. Top-level names must be unique across js/ or be wrapped."""
    if name in seen:
        return ""
    seen.add(name)
    source = read(f"js/{name}")
    deps = "".join(bundle(dep, seen) for dep in IMPORT.findall(source))
    source = IMPORT.sub("", source)
    exports = re.findall(r"^export (?:async )?(?:function|const) (\w+)", source, re.M)
    source = re.sub(r"^export ", "", source, flags=re.M)
    if not exports:
        return deps + source
    names = ", ".join(exports)
    # A function scope per module keeps private helpers with the same name apart.
    return f"{deps}const {{ {names} }} = (() => {{\n{source}return {{ {names} }};\n}})();\n"

def main():
    panel = json.loads(read("data/panel-data.json"))
    panel["floorplans"] = json.loads(read("data/floorplans.json"))
    for box in panel["switch_box_groups"]:
        for photo in box.get("photo_details", []):
            photo["path"] = data_uri(photo["path"])
    # "<" is escaped so that no string in the data can close the script element
    data = json.dumps(panel, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    script = bundle("main.js", set())
    assert "</script" not in script

    html = read("index.html")
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)" />', lambda m: f"<style>\n{read(m[1])}</style>", html)
    html = re.sub(r'(href|src)="(assets/[^"]+)"', lambda m: f'{m[1]}="{data_uri(m[2])}"', html)
    html, n = re.subn(
        r'<script type="module" src="js/main.js"></script>',
        lambda m: f'<script id="embedded-data" type="application/json">{data}</script>\n'
                  f'<script type="module">\n{script}</script>',
        html,
    )
    assert n == 1, "index.html: main.js script tag not found"

    out = ROOT / f"exports/electrical-panel-v{panel['version']}.html"
    out.write_text(html, encoding="utf-8")
    print(f"wrote {out.relative_to(ROOT)} ({out.stat().st_size / 1e6:.1f} MB)")

if __name__ == "__main__":
    main()
