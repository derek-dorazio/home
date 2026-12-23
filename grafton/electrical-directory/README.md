# Grafton electrical directory

Which plugs, switches, lights and appliances are on each breaker, and which breaker to turn off to work on them.

- Live: https://derek-dorazio.github.io/home/grafton/electrical-directory/
- Locally: run `python3 -m http.server 8000` from the repo root and open `/grafton/electrical-directory/`. Opening `index.html` directly from disk doesn't work.
- There is no offline copy. Breaker #16 powers the home network, so use another internet connection when it is off.
- Planned work: GitHub issues labelled `electrical-directory`. Developer notes: `CLAUDE.md`.

## Finding a breaker

Type a device, a room or a breaker number in the search at the top: "fridge", "foyer light", "#14". Each result shows the breaker, its rating and how sure that is. Select a result to open it on the floor plan, or "Show everything on #N" to see what else that breaker feeds. Use the arrow keys and Enter to move through the results.

## Printing

**Print / Save PDF** offers a short version (breaker panel and circuit list, about 5 pages) to keep by the panel, or the full page (about 40 pages, with the floor plan that is showing). Choose "Save as PDF" in the print window for a file. Both show the version and the print date; compare them with the site before relying on an old copy.

## Using the floor plans

- Select First floor, Second floor, Basement or Pool house.
- On a phone, tap near a device. If several are about as close, the page asks which one you meant; zooming in helps.
- Click a Decora-style switch marker on the plan or its matching button below to open a panel with its breaker, switch layout and photos. Clicking a switch box card opens the same panel. Click a light to highlight its mapped controls.
- Select a breaker in the panel, or any `#N` link, to list everything mapped to it by floor and room. The mapped markers highlight across floors too. Turn on multi-breaker selection to combine several breakers. This is a simulation, not a test of electrical isolation.
- The small numbers beside switches and outlets are their breakers. `12/13` means more than one, `4?` was not confirmed for that device, `?` is unknown, and `12/?` means part of the box is unknown. **Edit plan** can add numbers to lights and appliances.
- Click a room, or its name below the plan, to list its devices and breakers.
- Press **Edit plan** and enable **Move markers**, then select a marker, then click its new position. Export marker positions to JSON to preserve edits; import the JSON in another session. Reset returns to the v14.3 baseline. Changes do not automatically rewrite the project.
- Click a photo thumbnail for a larger view, and use the buttons, arrow keys or a swipe for the box's other photos. Some first-floor boxes also link to pages of the wiring photo PDF. Before/after labels describe the installation history, not an electrical safety certification.

## Source and limitations

The page is rendered from `data/panel-data.json` and `data/floorplans.json`; edit those to change it. `data/panel-data-v13.json` is the baseline backup. Historical exports remain unchanged. First-floor room relationships are reviewed, but dimensions are conceptual. Second floor reviewed. Positions are approximate. Basement v21 layout incorporated. Outlets may represent a group. Dotted rings mark approximate placements. Pool house orientation and branch circuits remain tentative. Some markers represent grouped loads rather than a known individual fixture count. Unknown circuits are shown as `?`.

Run `python3 tools/check.py` before committing. It checks JSON validity, photo paths, IDs, breaker and switch box references, and JavaScript syntax.

Use the room menu or + and − to zoom. Drag to pan. Fit floor restores the overview. Architecture only hides furnishings and electrical symbols. Device filters affect the drawing. Selecting a device from the directory reveals its layer. The SVG uses a fixed 660 × 485 coordinate system.

Direct views use #second-floor and #basement. Combined fixtures show both controls. One unplaced legacy bathroom outlet remains in the data pending clarification.

The basement circuit key toggles load highlighting. Choose a device to navigate to its switch, circuit or paired controls. Tool room/boiler room includes storage. The gym closet contains the oil tank. The bathroom fan and light positions need confirmation. Do not import older basement coordinates unless you intend to override this revision.
