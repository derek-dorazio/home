# Grafton electrical directory

A static web app documenting the Grafton house's main panel: which plugs, switches, lights and appliances are on each breaker, and which breaker to turn off to work on something. Live at https://derek-dorazio.github.io/home/grafton/electrical-directory/.

Users need two lookups, and they're the priority for any UI work:
1. **Breaker → devices:** what loses power if I turn off #N?
2. **Device → breaker:** which breaker do I flip to work on this plug, switch or appliance?

Enhancements are tracked as GitHub issues labelled `electrical-directory`. Issue #1 (splitting `index.html` into runtime-loaded files) is the foundation for most of the others.

## How the code is laid out (until issue #1 lands)

`index.html` is the **only runtime source**. It embeds:
- the full data as `<script id="panel-data" type="application/json">`
- 8 `<style>` blocks and 4 `<script>` blocks
- static, pre-rendered HTML for the **panel grid, circuit detail cards, switch box cards, multi-location table and investigation lists**. These do *not* update from the JSON.

The floor plans, room directory, control relationships, replacement tracker and breaker-impact highlighting are rendered by JavaScript from the embedded JSON.

`data/panel-data.json`, `data/floorplans.json` (= `panel-data.floorplans`), `css/style-N.css` and `js/script-N.js` are **snapshots** of the embedded blocks. Editing them changes nothing at runtime. `css/floorplans.css` and `js/floorplans.js` are stale leftovers; ignore them (issue #1 removes them).

So a data change means: edit the embedded JSON **and** the matching static HTML (circuit card, switch box card, panel cell), then run `python3 tools/check.py --sync` to refresh the snapshots.

`data/panel-data-v13.json` is a frozen v13 backup. `exports/electrical-panel-v14.3.html` is a standalone copy with photos embedded as base64 (~13 MB). Don't regenerate it for every change; only keep the newest export, if any.

## Data model (`panel-data`)

- `circuits[]`: `positions` (breaker numbers; 240V circuits have two), `amps`, `label`, `category`, `status`, `devices`, `confirmed_devices`, `display_groups` {switch, plug, appliance}, `excluded_devices[]` {description, actual_breaker}, `notes`.
- `switch_box_groups[]`: index = **stable box ID** (`box-N` photo folders and floor plan `box` refer to it). `location`, `floor`, `gangs`, `functions[]` {description, breaker, control} in left-to-right order, `order_verified`, `notes`, `photos[]`, `photo_details[]` {path, label}.
- `room_index[]`: flat lookup {floor, room, type: switch|plug|appliance, label, breaker, status}.
- `floorplans{floor}`: `svg` (architecture), `rooms`, `views` (zoom boxes), `markers[]` {id, kind, label, x, y, breaker, box, status}. All floors share a 660 × 485 coordinate system.
- Also: `control_relationships`, `highlight_groups`, `pool_subpanel`, `replacement_tracker`, `spatial_notes`, `wiring_reference`.

Photos live in `assets/photos/box-N/` (N = switch box index). Wiring photos are in `assets/wiring-diagrams/Wiring Photos.pdf`.

## Accuracy rules (safety-relevant)

- Keep three states distinct: **confirmed** (observed power loss/restoration), **tentative** and **unknown** (`?`). Never upgrade tentative to confirmed without the owner saying it was tested.
- Never infer conductor functions from wire colors or photos.
- Highlighting is a simulation, not proof of isolation. Keep the "verify absence of voltage" reminder.
- Keep existing circuit numbers, odd/even panel alignment, box IDs, marker IDs and control group membership stable.
- Picos and app scenes are logical control relationships, not hardwired circuits.
- Provisional floor plan coordinates are not electrical facts. Basement interior and second-floor positions are approximate.
- Keep original photo files and before/after labels; they record installation history.

## Checking changes

```
python3 tools/check.py          # JSON validity, snapshot sync, photo paths, unique IDs, anchors, breaker refs, JS syntax
python3 tools/check.py --sync   # refresh snapshots from index.html, then check
python3 -m http.server 8000     # from the repo root; open /grafton/electrical-directory/
```

For UI changes, also click through in a browser: floor tabs, switch markers and the details they open, multi-breaker impact, linked groups, photo dialog, marker move/export/import, and the page at phone width (~390px).

Record user-visible changes in `CHANGELOG.md`, and open verification items in `TODO.md`.
