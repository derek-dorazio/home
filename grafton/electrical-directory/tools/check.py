#!/usr/bin/env python3
"""Static checks for the electrical directory. Run from anywhere:

    python3 grafton/electrical-directory/tools/check.py         # check only
    python3 grafton/electrical-directory/tools/check.py --sync  # rewrite snapshots from index.html, then check

index.html is the runtime source of truth until issue #1 lands. The files in
data/, css/style-N.css and js/script-N.js are snapshots of its embedded blocks.
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors = []

def fail(msg):
    errors.append(msg)

html = (ROOT / "index.html").read_text()
styles = re.findall(r"<style[^>]*>(.*?)</style>", html, re.S)
scripts = [b for a, b in re.findall(r"<script([^>]*)>(.*?)</script>", html, re.S) if "application/json" not in a]
m = re.search(r'<script id="panel-data" type="application/json">(.*?)</script>', html, re.S)
if not m:
    sys.exit("index.html: embedded panel-data JSON block not found")
try:
    panel = json.loads(m.group(1))
except json.JSONDecodeError as e:
    sys.exit(f"index.html: embedded panel-data is not valid JSON: {e}")

snapshots = {ROOT / "data/panel-data.json": json.dumps(panel, indent=2, ensure_ascii=False) + "\n",
             ROOT / "data/floorplans.json": json.dumps(panel.get("floorplans", {}), indent=2, ensure_ascii=False) + "\n"}
snapshots.update({ROOT / f"css/style-{i}.css": s for i, s in enumerate(styles, 1)})
snapshots.update({ROOT / f"js/script-{i}.js": s for i, s in enumerate(scripts, 1)})

if "--sync" in sys.argv:
    for path, text in snapshots.items():
        path.write_text(text)
    print(f"synced {len(snapshots)} snapshot files from index.html")

# Snapshots match the embedded blocks
for path, text in snapshots.items():
    rel = path.relative_to(ROOT)
    if not path.exists():
        fail(f"{rel}: missing (run with --sync)")
    elif path.suffix == ".json":
        try:
            if json.loads(path.read_text()) != json.loads(text):
                fail(f"{rel}: differs from index.html (run with --sync)")
        except json.JSONDecodeError as e:
            fail(f"{rel}: invalid JSON: {e}")
    elif path.read_text().strip() != text.strip():
        fail(f"{rel}: differs from index.html (run with --sync)")

# Every referenced photo exists
for g in panel.get("switch_box_groups", []):
    for p in sorted(set(g.get("photos", []) + [d["path"] for d in g.get("photo_details", [])])):
        if not (ROOT / p).exists():
            fail(f"missing photo for {g.get('location')}: {p}")
for p in set(re.findall(r'(?:src|href)="(assets/[^"#]+)"', html)):
    if not (ROOT / p).exists():
        fail(f"index.html references missing file: {p}")

# Unique element IDs and valid in-page anchors
ids = re.findall(r'\sid="([^"]+)"', html)
for i in sorted({i for i in ids if ids.count(i) > 1}):
    fail(f"duplicate id: {i}")
for a in sorted(set(re.findall(r'href="#([^"]+)"', html)) - set(ids)):
    fail(f"anchor points to missing id: #{a}")

# Breaker numbers refer to real circuits
positions = {p for c in panel.get("circuits", []) for p in c.get("positions", [])}
for r in panel.get("room_index", []):
    b = r.get("breaker")
    if isinstance(b, int) and b not in positions:
        fail(f"room_index '{r.get('label')}' uses unknown breaker #{b}")

# JavaScript syntax
if shutil.which("node"):
    for i, s in enumerate(scripts, 1):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
            f.write(s)
        r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
        if r.returncode:
            fail(f"embedded script {i} syntax error:\n{r.stderr.strip()}")
else:
    print("note: node not found; skipped JavaScript syntax check")

for e in errors:
    print("FAIL", e)
print(f"{len(errors)} problem(s)" if errors else "all checks passed")
sys.exit(1 if errors else 0)
