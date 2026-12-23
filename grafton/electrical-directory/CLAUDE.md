# Grafton electrical directory

A static web app documenting the Grafton house's main panel: which plugs, switches, lights and appliances are on each breaker, and which breaker to turn off to work on something. Live at https://derek-dorazio.github.io/home/grafton/electrical-directory/.

Users need two lookups, and they're the priority for any UI work:
1. **Breaker → devices:** what loses power if I turn off #N?
2. **Device → breaker:** which breaker do I flip to work on this plug, switch or appliance?

Enhancements are tracked as GitHub issues labelled `electrical-directory`.

## How the code is laid out

`index.html` is a thin shell. `js/main.js` fetches the two data files and renders everything else from them, so a data change means editing the JSON only. No build step.

- `data/panel-data.json`: circuits, switch boxes, the room index and linked-switch groups. `data/floorplans.json`: floor plans and markers. Each fact lives in one place; don't add copies.
- `js/`: ES modules. `main.js` (startup order, search), `data.js` (loading), `dom.js` (helpers), `icons.js`, `panel.js` (grid, pool subpanel), `circuits.js` (detail cards), `switch-boxes.js`, `linked-controls.js`, `breaker-impact.js` (selection and highlighting), `impact-data.js` (what is on a breaker), `impact-panel.js`, `partly-live.js` (warnings about switch boxes with several breakers), `side-panels.js` (the shared place of the impact and detail panels: which is on top, hide, close, Escape, focus), `device-breakers.js` (breaker heading for a selected floor plan marker), `search-index.js` (what the search finds and how it matches) and `search.js` (the search box), `plan-numbers.js` (the small circuit numbers on the plan: wording and placement), `marker-picker.js` (which marker a tap means; asks when several are close), `photo-viewer.js` (photo dialog and paging), `print.js` (print dialog, short version's circuit list, version and print date), `device-result.js` (one device with its breaker and certainty, for the search and room lists), `floorplans.js`.
- `css/`: `base`, `search`, `cards`, `highlights`, `side-panels`, `directory`, `floorplans`, `touch` (44px controls on phones and touch screens), `print` (print dialog, both printed versions), linked in that order (later files override earlier ones).
- The app states facts, including "unknown" and "not confirmed". Open questions, plans and things to test live only in GitHub issues labelled `electrical-directory` (#12 for breakers to test), never in the data or on the page.
- Printing: the full page prints as is; `body.print-short` prints only the top-level elements with class `in-short`. Certainty on paper must be in words or line style, not only colour, and selection highlights stay inside `@media screen`. Update `updated` in `panel-data.json` when its facts change, because it is on every printout.

Modules talk through DOM attributes (`data-impact`, `data-control-group`, `data-breaker-select`, `data-breaker-open`, `data-box-details`, `data-locate`) and the `breaker-selection` / `linked-selection` window events. Escape closes one layer per press: photo dialog, linked highlight, then the side panel on top (`isFreeEscape` in `dom.js`). Render elements before initializing the modules that use them. Build elements with the `dom.js` helpers so data is inserted as text, not HTML.

`data/panel-data-v13.json` is a frozen v13 backup. `exports/` holds the basement drawings and historical PDFs. There is no offline copy of the site: breaker #16 powers the home network, so with #16 off the site needs another internet connection.

## Where each fact lives

Look here before asking the owner anything, and record an answer here in the same session:

| Fact | Its one place |
|---|---|
| What a switch does, its type, its position in the box | `switch_box_groups[].functions[]` |
| Which switches control the same light | `highlight_groups` |
| Which breaker a device is on, or that it is unknown (`breaker: null`) | `room_index` (`display_groups`, box functions and markers repeat the number for their own use; `check.py` compares them) |
| Where something is | the marker in `floorplans.json` |
| What is still to test (with breakers already ruled out), open questions, plans | GitHub issues, by topic: #12 for breakers |

When an answer changes a fact, search both files for other text about the same switch or device (notes, `order_note`, circuit notes, marker `status`) and correct or remove it.

## Data model

- `circuits[]`: `positions` (breaker numbers; 240V circuits have two), `amps`, `label`, `category`, `status`, `original_label` (as written on the panel, not shown), `display_groups` {switch, plug, appliance} (the loads shown on the card), `load_controls` {load name: {`boxes`, optional `highlight_group`}} (links a `display_groups` load to its switch boxes, main one first; the card lists the load under the main one, and every box with a switch on the circuit must be named by one of its loads), `amps_verified: false` (panel shows `?A`), optional `warning` (safety text shown at the top of the card), `notes` (not shown on the cards).
- `switch_box_groups[]`: index = **stable box ID** (`box-N` photo folders and floor plan `box` refer to it). `location`, `floor`, `gangs`, `functions[]` {description, breaker, control, optional `position` label, optional `load_breaker` (circuit of the controlled load when the switch's own feed is unverified; keep `breaker: null`)} in left-to-right order, `order_verified`, `order_note`, `notes`, `photo_details[]` {path, label}, optional `source` (where the box's switch list came from) and `wiring_pdf_pages` (pages of `Wiring Photos.pdf` that show or describe this box, by PDF page number; must lie within the pages `source` cites. Add pages only when text ties them to the box, never from how the wiring looks).
- `room_index[]`: flat lookup {floor, room, type: switch|plug|appliance, label, breaker, status, optional `same_as`: label of another entry for the same load, so the search lists it once}. The breaker impact panel lists loads from here, so every `display_groups` load needs an entry (`check.py` enforces it).
- `floorplans.json` {floor}: `svg` (architecture), `rooms`, `views` (zoom boxes), `view_rooms` {view: names of its rooms and switch boxes in the data} (what clicking a room lists; rooms not named here still get a button; optional `room_areas` {view: rectangles} where the zoom box is too loose for clicking; link a switch box to a room only when its name or notes say so, not from where it is drawn), `markers[]` {id, kind, label, x, y, breaker, box, status, optional `label_only: true` (breaker comes from the panel label and was never tested; the impact panel lists it separately), optional `feed_unverified: true` (on a tested circuit, but this device was not tested individually), optional `suspected_breaker` (main breaker number someone suspects, never tested; keep `breaker: null` and "#N suspected" in the label; the panel lists it separately)}. Every marker with a breaker must be covered by its switch box, name the `room_index` entry it draws in `load` (the entry's exact label, on the same floor and breaker; several markers may share one; also used on markers with a switch box or an unknown breaker, so the search can open the entry on the plan), or be `label_only` (`check.py` enforces it). Pool house markers need a pool house switch box, because the panel lists those under #36/38; keep their breaker `null`. Anything with an unknown breaker highlights as tentative with its `load_breaker`, `suspected_breaker` or the pool feeder, through `tentativeBreakers` in `impact-data.js`. Marker `status` is mostly about position; don't show it as the breaker's certainty. All floors share a 660 × 485 coordinate system.
- Record each device on the circuit it is on. Don't list what is *not* on a circuit: those discovery lists (`excluded_devices`) are retired. A device whose breaker is unknown gets a `room_index` entry with `breaker: null` and status "Unknown", which also puts it in the short PDF's "Breaker not known" list. Breakers already ruled out go in issue #12. Red warnings about switch boxes with several or unknown breakers come from `switch_box_groups` (`partlyLiveBoxes`, worded in `js/partly-live.js`).
- `highlight_groups[]`: switches that control the same load, as {`box`, `slot`}. `slot` is the index in `functions[]`, so update it (and marker `slot`s) when you reorder a box. Also `pool_subpanel`.
- `control_relationships`, `replacement_tracker`, `spatial_notes`, `wiring_reference`, `pending`, `rooms` and the circuits' `devices` lists are retired, because they repeated these facts and went out of date (`check.py` rejects them).

Photos live in `assets/photos/box-N/` (N = switch box index). Wiring photos are in `assets/wiring-diagrams/Wiring Photos.pdf`.

## Accuracy rules (safety-relevant)

- Keep three states distinct: **confirmed** (observed power loss/restoration, or the owner says so), **tentative** and **unknown** (`?`). Never upgrade tentative to confirmed without the owner saying so. If the owner confirms from the panel label without a test (washer, dryer, range), use the status "Confirmed by panel label, not tested" on the circuit and its `room_index` entry, so the page says how it is known.
- Never infer conductor functions from wire colors or photos.
- Highlighting is a simulation, not proof of isolation. Keep the "verify absence of voltage" reminder.
- Keep existing circuit numbers, odd/even panel alignment, box IDs, marker IDs and control group membership stable.
- Picos and app scenes are logical control relationships, not hardwired circuits.
- Provisional floor plan coordinates are not electrical facts. Basement interior and second-floor positions are approximate.
- Keep original photo files and before/after labels; they record installation history.

## Checking changes

```
python3 tools/check.py          # JSON validity, file and photo paths, unique IDs, breaker/box/group references, JS syntax
python3 -m http.server 8000     # from the repo root; open /grafton/electrical-directory/
```

For UI changes, also click through in a browser: floor tabs, switch markers and the details they open, multi-breaker impact, linked groups, photo dialog, marker move/export/import, and the page at phone width (~390px).

Record user-visible changes in `CHANGELOG.md`, and open questions in the GitHub issue for their topic.
