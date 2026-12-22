# Grafton electrical directory — v14

Open `index.html` from the extracted project folder. It works offline with the adjacent `assets/` directory. `exports/electrical-panel-v14.html` is a standalone version with embedded photos. Keep the project private; home layouts and security device locations are sensitive.

## Using the floor plans

- Select First floor, Second floor, Basement or Pool house.
- Click a Decora-style switch marker on the plan or its matching button below to view the switch layout and photos. Click a light to highlight its mapped controls.
- Select a breaker in the existing panel (enable multi-breaker selection for more than one). The mapped markers highlight across floors. This is a simulation, not a test of electrical isolation.
- Enable **Move markers**, select a marker, then click its new position. Export marker positions to JSON to preserve edits; import the JSON in another session. Reset returns to the v14 baseline. Changes do not automatically rewrite the project.
- Click a photo thumbnail for a larger view. Before/after labels describe the installation history, not an electrical safety certification.

## Source and limitations

`index.html` contains embedded JSON, CSS and JavaScript. `data/panel-data.json`, `data/floorplans.json`, `css/` and `js/` are synchronized reference snapshots; changing them alone does not change the runtime. `data/panel-data-v13.json` is the baseline backup. Historical exports remain unchanged. First-floor room relationships are reviewed, but dimensions are conceptual. Second-floor marker positions and basement interior are provisional. Pool house orientation and branch circuits remain tentative. Some markers represent grouped loads rather than a known individual fixture count. Unknown circuits are shown as `?`.

Static checks: valid JSON, unique HTML IDs, valid internal anchors, photo paths, group references and JavaScript syntax. Live browser testing was blocked by the environment's local-file policy; verify in your own browser before committing.
