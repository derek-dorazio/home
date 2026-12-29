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
devices = panel["devices"]
boxes = panel["switch_box_groups"]
FLOORS = list(floorplans)

# index.html stays a thin shell: data, styles and scripts live in their own files
if re.search(r"<style|<script(?![^>]*\ssrc=)", html):
    fail("index.html: inline <style> or <script>; use css/ and js/")
for p in sorted(set(re.findall(r'(?:src|href)="([^"#:]+)"', html))):
    if not (ROOT / p).exists():
        fail(f"index.html references missing file: {p}")

# Each fact is written once, so every record has only the fields below. js/model.js works out the rest: a circuit's
# loads and status, a switch's name and breaker, which switches are linked, and a marker's breaker and switch box.
def fields(record, where, required, optional=()):
    for k in sorted(set(required) - set(record)):
        fail(f"{where}: {k} is missing")
    for k in sorted(set(record) - set(required) - set(optional)):
        fail(f"{where}: unexpected field {k!r}. A fact lives in one place (see CLAUDE.md); an open question goes in a GitHub issue")

def unique(values, where):
    for v in sorted({v for v in values if values.count(v) > 1}):
        fail(f"{where}: {v!r} appears more than once")

fields(panel, "panel-data.json", ["version", "updated", "circuits", "devices", "switch_box_groups", "smart_hub", "pool_subpanel"])
for c in circuits:
    fields(c, f"circuit #{c['positions'][0]}", ["positions", "amps", "label", "category"],
           ["amps_verified", "original_label", "breaker_type", "warning"])
unique([p for c in circuits for p in c["positions"]], "breaker positions")
mains = [c["positions"][0] for c in circuits]

STATUSES = ["Confirmed", "Confirmed by panel label, not tested", "Mapped circuit; individual outlet not retested"]
for d in devices:
    where = f"device {d['id']}"
    fields(d, where, ["id", "floor", "room", "type", "label", "breaker"], ["status", "suspected_breaker", "also_called", "pool_breaker", "in_box", "gfi", "suspected_pool_breakers"])
    if d["floor"] not in FLOORS:
        fail(f"{where}: unknown floor {d['floor']!r}")
    if d["type"] not in ("switch", "plug", "appliance"):
        fail(f"{where}: unknown type {d['type']!r}")
    if d["breaker"] is None:
        if "status" in d:
            fail(f"{where}: no status while the breaker is unknown")
    else:
        if d["breaker"] not in mains:
            fail(f"{where}: breaker {d['breaker']!r} isn't the main position of a circuit")
        if d.get("status") not in STATUSES:
            fail(f"{where}: status {d.get('status')!r} must be one of {STATUSES}")
        if "suspected_breaker" in d:
            fail(f"{where}: suspected_breaker is only for a device whose breaker is unknown (null)")
    if d.get("suspected_breaker", mains[0]) not in mains:
        fail(f"{where}: suspected_breaker isn't the main position of a circuit")
unique([d["id"] for d in devices], "device ids")
unique([d["label"] for d in devices], "device labels")
by_id = {d["id"]: d for d in devices}
for d in devices:
    if "gfi" in d and d["gfi"] not in by_id:
        fail(f"device {d['id']}: gfi {d['gfi']!r} isn't a device")

# A light or fan needs its switch, except where the switch is still unknown (issue #60)
NO_KNOWN_SWITCH = {"two-recessed-lights-above-front-lounge-couch"}
controlled = {x for b in boxes for f in b["functions"] for x in f["controls"]}
for d in devices:
    if d["type"] == "switch" and (d["id"] in controlled) == (d["id"] in NO_KNOWN_SWITCH):
        fail(f"device {d['id']}: no switch controls it; add one, or list it in NO_KNOWN_SWITCH if its switch is unknown"
             if d["id"] not in controlled else f"device {d['id']}: has a switch now; remove it from NO_KNOWN_SWITCH")

pool = panel["pool_subpanel"]
if pool["feeder"] not in [c["positions"] for c in circuits if c["label"] == "Pool"]:
    fail(f"pool_subpanel: feeder {pool['feeder']} isn't the Pool circuit")
for b in pool["branches"]:
    fields(b, f"pool breaker P{b['positions'][0]}", ["positions", "amps"], ["breaker_type", "feeds"])
unique([p for b in pool["branches"] for p in b["positions"]], "pool breaker positions")
for d in devices:
    if "suspected_pool_breakers" in d:
        if d["breaker"] is not None:
            fail(f"device {d['id']}: suspected_pool_breakers is only for a device whose breaker is unknown (null)")
        if not set(d["suspected_pool_breakers"]) <= {b["positions"][0] for b in pool["branches"]}:
            fail(f"device {d['id']}: suspected_pool_breakers must be first positions of pool breakers")
    if "pool_breaker" in d:
        if d["breaker"] != pool["feeder"][0]:
            fail(f"device {d['id']}: something on a pool breaker is on main breaker {pool['feeder'][0]}")
        if d["pool_breaker"] not in [b["positions"][0] for b in pool["branches"]]:
            fail(f"device {d['id']}: pool_breaker {d['pool_breaker']!r} isn't the first position of a pool breaker")

# Switch boxes. A box's id is its index and the number of its photo folder and page anchor.
pdf = (ROOT / "assets/wiring-diagrams/Wiring Photos.pdf").read_bytes()
pdf_pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
for d in devices:
    if "in_box" in d and (d["in_box"] not in range(len(boxes)) or boxes[d["in_box"]]["floor"] != d["floor"]):
        fail(f"device {d['id']}: in_box {d['in_box']!r} isn't a switch box on its floor")
for i, b in enumerate(boxes):
    where = f"switch box {i} ({b['location']})"
    fields(b, where, ["id", "floor", "location", "gangs", "order_verified", "functions"],
           ["where", "warning", "wiring_pdf_pages", "photo_details", "wiring_diagram"])
    if b["id"] != i:
        fail(f"{where}: id {b['id']} must equal its position in the list")
    if b["floor"] not in FLOORS:
        fail(f"{where}: unknown floor {b['floor']!r}")
    if type(b["order_verified"]) is not bool:
        fail(f"{where}: order_verified must be true or false")
    # Every gang has one switch. Pico remotes are listed too, but don't take up a gang.
    wired = sum("Pico" not in f.get("control", "") for f in b["functions"])
    if b["gangs"] != wired:
        fail(f"{where}: {b['gangs']} gangs but {wired} wired switches")
    for s, f in enumerate(b["functions"]):
        at = f"{where} switch {s}"
        fields(f, at, ["controls"], ["control", "position", "unconfirmed", "feed_unverified", "unused"])
        for x in f["controls"]:
            if x not in by_id:
                fail(f"{at}: controls unknown device {x!r}")
        if bool(f["controls"]) == ("unused" in f):
            fail(f"{at}: must either control a device or be unused")
        if f.get("unconfirmed", "type") not in ("type", "load"):
            fail(f"{at}: unconfirmed must be 'type' or 'load'")
    for d in b.get("photo_details", []):
        fields(d, f"{where} photo", ["path", "label"])
        if not (ROOT / d["path"]).exists():
            fail(f"{where}: missing photo {d['path']}")
        if not d["path"].startswith(f"assets/photos/box-{i}/"):
            fail(f"{where}: photo {d['path']} belongs in assets/photos/box-{i}/")
    if "wiring_diagram" in b:
        fields(b["wiring_diagram"], f"{where} wiring diagram", ["path", "label"])
        path = b["wiring_diagram"].get("path", "")
        if not path.startswith(f"assets/wiring-diagrams/box-{i}-") or not (ROOT / path).exists():
            fail(f"{where}: wiring diagram {path!r} must be an existing assets/wiring-diagrams/box-{i}-* file")
    pages = b.get("wiring_pdf_pages", [1])
    if not pages or not all(type(n) is int and 1 <= n <= pdf_pages for n in pages) or pages != sorted(set(pages)):
        fail(f"{where}: wiring_pdf_pages {pages} must be ascending page numbers from 1 to {pdf_pages}")

# The smart switch hub. The site is public, so its pairing code (3-2-3 digits) must never be in the data.
hub = panel["smart_hub"]
fields(hub, "smart_hub", ["name", "model", "serial", "power", "network", "fcc_id", "support_url", "photo"])
fields(hub["photo"], "smart_hub photo", ["path", "label"])
if not (ROOT / hub["photo"]["path"]).exists():
    fail(f"smart_hub: missing photo {hub['photo']['path']}")
if re.search(r"\b\d{3}-\d{2}-\d{3}\b", json.dumps(panel)):
    fail("panel-data.json: contains what looks like a HomeKit pairing code; the site is public")

# Floor plan markers. A switch marker names its box and any other marker its device; both get their name from there.
DRAWING = ["short", "rotate", "estimate", "pendant", "mini", "compact", "exhaust", "paired", "combinedWith", "related",
           "inset", "original", "label"]
KINDS = {"plug": {"plug", "appliance"}, "smartplug": {"plug", "appliance"}, "appliance": {"appliance"}}
KINDS |= {k: {"switch", "plug"} for k in ("light", "recessed", "sconce", "chandelier", "fan", "camera")}
markers = [m for f in floorplans.values() for m in f["markers"]]
unique([m["id"] for m in markers], "marker ids")
for floor, f in floorplans.items():
    on_floor = {m["id"] for m in f["markers"]}
    for m in f["markers"]:
        where = f"{floor} marker {m['id']}"
        switch = m["kind"] == "switch"
        if not switch and m["kind"] not in KINDS:
            fail(f"{where}: unknown kind {m['kind']!r}")
            continue
        if not any(x <= m["x"] <= x + w and y <= m["y"] <= y + h for x, y, w, h in f["views"].values()):
            fail(f"{where}: ({m['x']}, {m['y']}) is outside every room view")
        fields(m, where, ["id", "kind", "x", "y", "box" if switch else "device"], DRAWING)
        for k in ("paired", "combinedWith", "related", "original"):
            if k in m and m[k] not in on_floor:
                fail(f"{where}: {k} names {m[k]!r}, which isn't on this floor")
        if switch:
            if m.get("box") not in range(len(boxes)):
                fail(f"{where}: unknown switch box {m.get('box')!r}")
            elif m.get("label") == boxes[m["box"]]["location"]:
                fail(f"{where}: label repeats the name of its switch box; leave it out")
            continue
        d = by_id.get(m.get("device"))
        if d is None:
            fail(f"{where}: unknown device {m.get('device')!r}")
            continue
        if m.get("label") == d["label"]:
            fail(f"{where}: label repeats the name of its device; leave it out")
        if d["type"] not in KINDS[m["kind"]]:
            fail(f"{where}: device {d['id']} is a {d['type']}, which doesn't fit a {m['kind']} marker")
        # A device drawn on another floor too, such as a chandelier over the stairs, has a switch on that floor
        if d["floor"] != floor and not any(d["id"] in x["controls"] for b in boxes if b["floor"] == floor for x in b["functions"]):
            fail(f"{where}: device {d['id']} is on the {d['floor'].lower()} and has no switch on this one")

# Facts, not questions or plans: those go in GitHub issues
def texts(value):
    if isinstance(value, dict):
        for k, v in value.items():
            if k != "svg":
                yield from texts(v)
    elif isinstance(value, list):
        for v in value:
            yield from texts(v)
    elif isinstance(value, str):
        yield value
for t in [*texts(panel), *texts(floorplans)]:
    if re.search(r"\?$|\?\s|\bTBD\b|\b[Vv]erify\b|\b[Tt]o confirm\b|\bplanned\b|\b[Dd]eferred\b", t) and "question mark" not in t:
        fail(f"data text reads as a question or plan: {t!r}")

# Rooms on the plan: the areas exist, and they name rooms or switch boxes that the data really has
for floor, f in floorplans.items():
    known = {d["room"] for d in devices if d["floor"] == floor}
    known |= {b["location"] for b in boxes if b["floor"] == floor}
    named = [n for names in f["view_rooms"].values() for n in names]
    for v in sorted(set(f["view_rooms"]) - set(f["views"])):
        fail(f"{floor} view_rooms '{v}' isn't one of the views")
    for v in sorted(set(f.get("room_areas", {})) - set(f["view_rooms"])):
        fail(f"{floor} room_areas '{v}' isn't one of the view_rooms")
    for n in sorted(set(named) - known):
        fail(f"{floor} view_rooms names '{n}', which is neither a room nor a switch box there")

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
