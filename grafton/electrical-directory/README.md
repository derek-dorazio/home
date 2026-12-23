# Grafton electrical directory

Which plugs, switches, lights and appliances are on each breaker, and which breaker to turn off to work on them.

- Live: https://derek-dorazio.github.io/home/grafton/electrical-directory/
- Locally: open `index.html` directly (everything is embedded), or run `python3 -m http.server 8000` from the repo root and open `/grafton/electrical-directory/`.
- Offline copy: `exports/electrical-panel-v14.3.html` is a single file with photos embedded.
- Planned work: GitHub issues labelled `electrical-directory`. Developer notes: `CLAUDE.md`.

## Using the floor plans

- Select First floor, Second floor, Basement or Pool house.
- Click a Decora-style switch marker on the plan or its matching button below to view the switch layout and photos. Click a light to highlight its mapped controls.
- Select a breaker in the existing panel (enable multi-breaker selection for more than one). The mapped markers highlight across floors. This is a simulation, not a test of electrical isolation.
- Enable **Move markers**, select a marker, then click its new position. Export marker positions to JSON to preserve edits; import the JSON in another session. Reset returns to the v14.3 baseline. Changes do not automatically rewrite the project.
- Click a photo thumbnail for a larger view. Before/after labels describe the installation history, not an electrical safety certification.

## Source and limitations

`index.html` contains embedded JSON, CSS and JavaScript. `data/panel-data.json`, `data/floorplans.json`, `css/` and `js/` are synchronized reference snapshots; changing them alone does not change the runtime. `data/panel-data-v13.json` is the baseline backup. Historical exports remain unchanged. First-floor room relationships are reviewed, but dimensions are conceptual. Second floor reviewed. Positions are approximate. Basement v21 layout incorporated. Outlets may represent a group. Dotted rings mark approximate placements. Pool house orientation and branch circuits remain tentative. Some markers represent grouped loads rather than a known individual fixture count. Unknown circuits are shown as `?`.

Run `python3 tools/check.py` before committing. It checks JSON validity, snapshot sync, photo paths, unique HTML IDs, internal anchors, breaker references and JavaScript syntax; `--sync` refreshes the snapshots from `index.html`.

Use the room menu or + and − to zoom. Drag to pan. Fit floor restores the overview. Architecture only hides furnishings and electrical symbols. Device filters affect the drawing. Selecting a device from the directory reveals its layer. The SVG uses a fixed 660 × 485 coordinate system. The embedded data and scripts in index.html run offline.

Direct views use #second-floor and #basement. Combined fixtures show both controls. One unplaced legacy bathroom outlet remains in the data pending clarification.

The basement circuit key toggles load highlighting. Choose a device to navigate to its switch, circuit or paired controls. Tool room/boiler room includes storage. The gym closet contains the oil tank. The bathroom fan and light positions need confirmation. Do not import older basement coordinates unless you intend to override this revision.
