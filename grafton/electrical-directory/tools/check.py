#!/usr/bin/env python3
"""Static checks for the electrical directory. Run from anywhere:

    python3 grafton/electrical-directory/tools/check.py
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors = []

def fail(msg):
    errors.append(msg)

def load(rel):
    try:
        return json.loads((ROOT / rel).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        sys.exit(f"FAIL {rel}: {e}")

html = (ROOT / "index.html").read_text(encoding="utf-8")
panel = load("data/panel-data.json")
floorplans = load("data/floorplans.json")
circuits = panel["circuits"]
boxes = panel["switch_box_groups"]
groups = panel["highlight_groups"]

# index.html stays a thin shell: data, styles and scripts live in their own files
if re.search(r"<style|<script(?![^>]*\ssrc=)", html):
    fail("index.html: inline <style> or <script>; use css/ and js/")
for p in sorted(set(re.findall(r'(?:src|href)="([^"#:]+)"', html))):
    if not (ROOT / p).exists():
        fail(f"index.html references missing file: {p}")

# One copy of each fact
if "floorplans" in panel:
    fail("panel-data.json: floorplans belong in data/floorplans.json")
# Retired lists that repeated facts from the circuits, switch boxes and room_index, or held open questions
for k in ("pending", "control_relationships", "replacement_tracker", "spatial_notes", "wiring_reference", "rooms"):
    if k in panel:
        fail(f"panel-data.json: {k} is retired; record the fact on its device or switch box, and open questions in a GitHub issue")
for c in circuits:
    for k in ("devices", "confirmed_devices"):
        if k in c:
            fail(f"circuit #{c['positions'][0]}: {k} is retired; use display_groups")

# Every referenced photo exists
for b in boxes:
    for d in b.get("photo_details", []):
        if not (ROOT / d["path"]).exists():
            fail(f"missing photo for {b['location']}: {d['path']}")

# Wiring PDF pages exist, and stay within what the box's own source text cites
pdf = (ROOT / "assets/wiring-diagrams/Wiring Photos.pdf").read_bytes()
pdf_pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
for b in boxes:
    if "wiring_pdf_pages" not in b:
        continue
    pages = b["wiring_pdf_pages"]
    if not pages or not all(type(n) is int and 1 <= n <= pdf_pages for n in pages) or pages != sorted(set(pages)):
        fail(f"{b['location']}: wiring_pdf_pages {pages} must be ascending page numbers from 1 to {pdf_pages}")
        continue
    cited = re.search(r"Wiring Photos\.pdf pp?\. (\d+)(?:–(\d+))?", b.get("source", ""))
    if not cited or pages[0] < int(cited[1]) or pages[-1] > int(cited[2] or cited[1]):
        fail(f"{b['location']}: wiring_pdf_pages {pages} go beyond its source '{b.get('source')}'")

# Breaker numbers refer to real circuits, and no position is used twice
positions = [p for c in circuits for p in c["positions"]]
for p in sorted({p for p in positions if positions.count(p) > 1}):
    fail(f"breaker position #{p} belongs to more than one circuit")

def check_breaker(value, where):
    for n in re.findall(r"\d+", str(value if value is not None else "")):
        if int(n) not in positions:
            fail(f"{where} uses unknown breaker #{n}")

for r in panel["room_index"]:
    check_breaker(r.get("breaker"), f"room_index '{r['label']}'")
for b in boxes:
    for f in b["functions"]:
        where = f"{b['location']} / {f['description']}"
        check_breaker(f.get("breaker"), where)
        check_breaker(f.get("load_breaker"), f"{where} load_breaker")
        if f.get("breaker") is not None and f.get("load_breaker") is not None:
            fail(f"{where}: load_breaker is only for functions whose own breaker is unverified (null)")

# Links from circuits to switch boxes and highlight groups
def check_index(i, seq, where):
    if not (isinstance(i, int) and 0 <= i < len(seq)):
        fail(f"{where}: index {i} out of range")
        return False
    return True

for c in circuits:
    name = f"circuit #{c['positions'][0]}"
    if "excluded_devices" in c:
        fail(f"{name}: excluded_devices is retired; record the device on its own circuit, or in room_index with a null breaker if unknown")
    shown = [d for loads in c.get("display_groups", {}).values() for d in loads]
    # The breaker impact panel lists loads from room_index, so a gap there would hide an affected device
    for label in shown:
        if not any(r["label"] == label and str(c["positions"][0]) in re.findall(r"\d+", str(r["breaker"]))
                   for r in panel["room_index"]):
            fail(f"{name}: '{label}' is in display_groups but not in room_index for this breaker")
    for label, control in c.get("load_controls", {}).items():
        where = f"{name} load_controls '{label}'"
        if label not in shown:
            fail(f"{where}: not in display_groups")
        if not control["boxes"]:
            fail(f"{where}: no boxes")
        for i in control["boxes"]:
            check_index(i, boxes, where)
        if "highlight_group" in control:
            check_index(control["highlight_group"], groups, where)
    # The circuit card reaches switch boxes only through its loads
    linked = {i for control in c.get("load_controls", {}).values() for i in control["boxes"]}
    for i, b in enumerate(boxes):
        if i not in linked and any(str(c["positions"][0]) in re.findall(r"\d+", str(f["breaker"])) for f in b["functions"]):
            fail(f"{name}: switch box {i} ({b['location']}) has a switch on it, but no load_controls entry names the box")
for g in groups:
    for m in g["members"]:
        if check_index(m["box"], boxes, f"highlight group '{g['name']}'"):
            check_index(m["slot"], boxes[m["box"]]["functions"], f"highlight group '{g['name']}' slot")

# Floor plan markers
marker_ids = [m["id"] for f in floorplans.values() for m in f["markers"]]
for i in sorted({i for i in marker_ids if marker_ids.count(i) > 1}):
    fail(f"duplicate marker id: {i}")
for floor, f in floorplans.items():
    for m in f["markers"]:
        check_breaker(m.get("breaker"), f"{floor} marker '{m['id']}'")
        if m.get("box") is not None:
            check_index(m["box"], boxes, f"{floor} marker '{m['id']}'")

# The breaker impact panel lists loads from room_index and the switch boxes, so every marker on a breaker must
# be covered there or be marked label_only. A marker without a box names the room_index entry it draws in `load`.
def numbers(value):
    return set(re.findall(r"\d+", str(value if value is not None else "")))

# An outlet may be listed as the appliance in it; a light without a box may be plugged in
LOAD_TYPES = {"plug": {"plug", "appliance"}, "smartplug": {"plug", "appliance"}, "appliance": {"appliance"}}
for floor, f in floorplans.items():
    for m in f["markers"]:
        where = f"{floor} marker '{m['id']}' ({m['label']})"
        mapped = numbers(m.get("breaker"))
        if m.get("feed_unverified") and not mapped:
            fail(f"{where}: feed_unverified needs a breaker; leave an unknown breaker null")
        # Suspicions stay apart from mapped breakers, and the label and the field must tell the same story
        suspected = m.get("suspected_breaker")
        in_label = re.search(r"#(\d+) suspected", m["label"])
        if suspected != (int(in_label[1]) if in_label else None):
            fail(f"{where}: suspected_breaker {suspected} doesn't match the label")
        if suspected is not None:
            if suspected not in [c["positions"][0] for c in circuits]:
                fail(f"{where}: suspected_breaker {suspected} isn't the main position of a circuit")
            if m.get("breaker") is not None or m.get("label_only"):
                fail(f"{where}: suspected_breaker is only for markers whose breaker is unknown (null)")
        # The search opens a room_index entry on the plan through the markers that name it
        if "load" in m:
            named = [r for r in panel["room_index"] if r["floor"] == floor and r["label"] == m["load"]]
            if len(named) != 1 or "same_as" in named[0] or numbers(named[0]["breaker"]) != mapped:
                fail(f"{where}: load {m['load']!r} must be one room_index entry on this floor with the same breaker")
            elif named[0]["type"] not in LOAD_TYPES.get(m["kind"], {"switch", "plug"}):
                fail(f"{where}: load {m['load']!r} is a {named[0]['type']}, which doesn't fit a {m['kind']} marker")
            if m["kind"] == "switch" or m.get("label_only") or suspected is not None:
                fail(f"{where}: load is only for loads, and not with label_only or suspected_breaker")
        if m.get("label_only"):
            if not mapped or m.get("box") is not None:
                fail(f"{where}: label_only needs a breaker and no switch box")
            continue
        box = boxes[m["box"]] if m.get("box") in range(len(boxes)) else None
        if floor == "Pool house" and not mapped:
            if box is None or box["floor"] != floor:
                fail(f"{where}: needs a pool house switch box, or the #36/38 impact panel leaves it out")
            continue
        if box is not None:
            functions = box["functions"]
            if m["kind"] != "switch":
                if not check_index(m.get("slot"), functions, f"{where} slot"):
                    continue
                functions = [functions[m["slot"]]]
            covered = {n for x in functions for n in numbers(x.get("breaker")) or numbers(x.get("load_breaker"))}
            advice = "map the switch, or correct the marker"
        else:
            types = LOAD_TYPES.get(m["kind"], {"switch", "plug"})
            covered = {n for r in panel["room_index"]
                       if r["floor"] == floor and r["label"] == m.get("load") and r["type"] in types
                       for n in numbers(r["breaker"])}
            advice = f"load {m.get('load')!r} must be a room_index entry of a matching type on this floor and breaker"
        for n in sorted(mapped - covered):
            fail(f"{where}: #{n} impact panel doesn't list it; {advice}, or set label_only if it's untested")

# Rooms on the plan: the areas exist, and they name rooms or switch boxes that the data really has
for floor, f in floorplans.items():
    known = {r["room"] for r in panel["room_index"] if r["floor"] == floor}
    known |= {b["location"] for b in boxes if b["floor"] == floor}
    named = [n for names in f["view_rooms"].values() for n in names]
    for v in sorted(set(f["view_rooms"]) - set(f["views"])):
        fail(f"{floor} view_rooms '{v}' isn't one of the views")
    for v in sorted(set(f.get("room_areas", {})) - set(f["view_rooms"])):
        fail(f"{floor} room_areas '{v}' isn't one of the view_rooms")
    for n in sorted(set(named) - known):
        fail(f"{floor} view_rooms names '{n}', which is neither a room nor a switch box there")

# Two names for one load: the search lists it once, under the entry that same_as names
for r in panel["room_index"]:
    if "same_as" in r and not any(o["label"] == r["same_as"] and "same_as" not in o and
                                  all(o[k] == r[k] for k in ("floor", "room", "type", "breaker"))
                                  for o in panel["room_index"]):
        fail(f"room_index '{r['label']}': same_as {r['same_as']!r} isn't an entry in the same room and on the same breaker")

# A switch box card opens the details of its plan marker, so every box needs one on its own floor
for i, b in enumerate(boxes):
    if not any(m["kind"] == "switch" and m.get("box") == i for m in floorplans[b["floor"]]["markers"]):
        fail(f"switch box {i} ({b['location']}) has no switch marker on the {b['floor']} plan")

# Unique element IDs and valid in-page anchors
ids = re.findall(r'\sid="([^"]+)"', html)
for i in sorted({i for i in ids if ids.count(i) > 1}):
    fail(f"duplicate id: {i}")
for a in sorted(set(re.findall(r'href="#([^"]+)"', html)) - set(ids)):
    fail(f"anchor points to missing id: #{a}")

# JavaScript: elements the scripts look up exist, and the syntax is valid
modules = sorted((ROOT / "js").glob("*.js"))
for path in modules:
    source = path.read_text(encoding="utf-8")
    for i in sorted(set(re.findall(r'\bq\("([^"]+)"\)', source)) - set(ids)):
        fail(f"js/{path.name}: looks up missing element #{i}")
    if shutil.which("node"):
        r = subprocess.run(["node", "--input-type=module", "--check"], input=source, capture_output=True, text=True)
        if r.returncode:
            fail(f"js/{path.name} syntax error:\n{r.stderr.strip()}")
if not shutil.which("node"):
    print("note: node not found; skipped JavaScript syntax check")

for e in errors:
    print("FAIL", e)
print(f"{len(errors)} problem(s)" if errors else "all checks passed")
sys.exit(1 if errors else 0)
