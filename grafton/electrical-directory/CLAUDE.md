# Grafton electrical directory

A static web app documenting the Grafton house's main panel: which plugs, switches, lights and appliances are on each breaker, and which breaker to turn off to work on something. Live at https://derek-dorazio.github.io/home/grafton/electrical-directory/.

Users need two lookups, and they're the priority for any UI work:
1. **Breaker → devices:** what loses power if I turn off #N?
2. **Device → breaker:** which breaker do I flip to work on this plug, switch or appliance?

Enhancements are tracked as GitHub issues labelled `electrical-directory`.

## How the code is laid out

`index.html` is a thin shell. `js/main.js` fetches the two data files and renders everything else from them, so a data change means editing the JSON only. No build step.

- `data/panel-data.json`: circuits, devices and switch boxes. `data/floorplans.json`: floor plans and markers. Each fact lives in one place; don't add copies.
- `js/`: ES modules. `main.js` (startup order, search), `data.js` (loading), `model.js` (works out everything that follows from the data), `dom.js` (helpers), `icons.js`, `panel.js` (grid, pool subpanel), `circuits.js` (detail cards), `switch-boxes.js`, `smart-hub.js` (the Lutron hub card), `linked-controls.js`, `breaker-impact.js` (selection and highlighting), `impact-data.js` (what is on a breaker), `impact-panel.js`, `partly-live.js` (warnings about switch boxes with several breakers), `side-panels.js` (the shared place of the impact and detail panels: which is on top, hide, close, Escape, focus), `device-breakers.js` (breaker heading for a selected floor plan marker), `search-index.js` (what the search finds and how it matches) and `search.js` (the search box), `plan-numbers.js` (the small circuit numbers on the plan: wording and placement), `marker-picker.js` (which marker a tap means; asks when several are close), `photo-viewer.js` (photo dialog and paging), `print.js` (print dialog, short version's circuit list, version and print date), `device-result.js` (one device with its breaker and certainty, for the search and room lists), `floorplans.js`.
- `css/`: `base`, `search`, `cards`, `highlights`, `side-panels`, `directory`, `floorplans`, `touch` (44px controls on phones and touch screens), `print` (print dialog, both printed versions), linked in that order (later files override earlier ones).
- The app states facts, including "unknown" and "not confirmed". Open questions, plans and things to test live only in GitHub issues labelled `electrical-directory` (#12 for breakers to test), never in the data or on the page.
- Printing: the full page prints as is; `body.print-short` prints only the top-level elements with class `in-short`. Certainty on paper must be in words or line style, not only colour, and selection highlights stay inside `@media screen`. Update `updated` in `panel-data.json` when its facts change, because it is on every printout.

Modules talk through DOM attributes (`data-impact`, `data-control-group`, `data-breaker-select`, `data-breaker-open`, `data-box-details`, `data-locate`) and the `breaker-selection` / `linked-selection` window events. Escape closes one layer per press: photo dialog, linked highlight, then the side panel on top (`isFreeEscape` in `dom.js`). Render elements before initializing the modules that use them. Build elements with the `dom.js` helpers so data is inserted as text, not HTML.

`exports/` holds the basement drawings and historical PDFs. There is no offline copy of the site: breaker #16 powers the home network, so with #16 off the site needs another internet connection.

## Where each fact lives

Every fact is written once. `js/model.js` works out the rest when the page loads, and `check.py` rejects any field that isn't listed here. Look here before asking the owner anything, and record an answer in the same session.

| Fact | Its one place |
|---|---|
| Which breaker a device is on, or that it is unknown (`breaker: null`) | `devices[]` |
| Which devices a switch controls, its type and its position in the box | `switch_box_groups[].functions[]` |
| Where a switch box is (`where`), its photos, wiring diagram and wiring PDF pages | `switch_box_groups[]` |
| Where something is drawn | the marker in `floorplans.json` |
| The Lutron hub: model, serial number, photo | `smart_hub` |
| Safety warnings that nothing else says | `warning` on the circuit or switch box |
| Open questions, things to test (with breakers already ruled out), plans | GitHub issues, by topic: #12 for breakers |

There are no free-text notes. If something doesn't fit a field, it is an open question (an issue), history (git), or a new field to add here and in `check.py`.

## Data files

`data/panel-data.json`:
- `circuits[]`: `positions` (breaker numbers; 240V circuits have two), `amps`, `label`, `category`, optional `amps_verified: false` (panel shows `?A`), `warning`, and `original_label` and `breaker_type` (recorded, not shown).
- `devices[]`: `id` (stable, used by switches and markers), `floor`, `room`, `type` (switch|plug|appliance), `label` (unique, and clear without its room), `breaker` (main position or null), `status` (only with a breaker; the allowed values are in `check.py`), optional `suspected_breaker` (someone suspects it, never tested; only with `breaker: null`) `also_called` (other names that the search should find) and `pool_breaker` (first position of its breaker in the pool subpanel, with the pool feeder as `breaker`) `suspected_pool_breakers` (it is on one of these pool breakers, not checked which; only with `breaker: null`), `gfi` (id of the GFI switch that protects it, only when tested) and `in_box` (id of the switch box that an outlet shares; both then warn if they are on different breakers). One entry per load that is switched or tested separately. Don't list what is *not* on a circuit.
- `switch_box_groups[]`: `id` = index = **stable box ID** (`#gangN`, `box-N` photo folders). `functions[]` in left-to-right order: `controls` (device ids; empty with `unused` for a spare switch), `control` (type of switch; leave out if unknown), optional `position` (only when the order isn't confirmed but this one is), `unconfirmed` (`"type"` or `"load"`: what about the switch is from memory or inferred) and `feed_unverified` (the load's circuit is known, but not what feeds this switch). `order_verified`. Add `wiring_pdf_pages` only when text ties the page to the box, never from how the wiring looks. `wiring_diagram` {`path`, `label`} is a drawing in `assets/wiring-diagrams/box-N-*.svg`: draw only what the owner confirmed or the terminal markings say, and label line and load only when known.
- `smart_hub`: what the label of the Lutron hub says; `serial` is null until the owner gives it or a photo shows it clearly. The site is public: never add its pairing code, QR code or MAC address, and cover them in photos.
- `pool_subpanel`: `feeder` (main positions), `amps` and `branches[]`, the breakers in the pool panel: `positions` (1 to 4 down the left, 5 to 8 down the right), `amps`, optional `breaker_type` and `feeds` (what it feeds in a few words, shown as "not tested" until a device names this breaker in `pool_breaker`; leave it out if unknown or if the one device says enough). Guesses stay in #12. The page calls them P1 to P8.

`data/floorplans.json` {floor}: `svg` (architecture), `views` (zoom boxes), `view_rooms` {view: names of its rooms and switch boxes in the data} (what clicking a room lists; rooms not named here still get a button; optional `room_areas` {view: rectangles} where the zoom box is too loose for clicking; link a switch box to a room only when its name or `where` says so, not from where it is drawn), `markers[]` {`id`, `kind`, `x`, `y`, and `box` for a switch or `device` for anything else; `label` only to tell apart several markers of one device; the rest is about the drawing, such as `paired` and `combinedWith` for a fan with a light}. All floors share a 660 × 485 coordinate system.

What `model.js` adds is described at the top of `buildModel`: circuits' `status`, `display_groups` and `load_controls`; switches' `description`, `breaker`, `pool_breakers` and `load_breaker`; `highlight_groups` (switches that control the same device); and markers' `label`, `breaker`, `pool_breakers`, `box`, `slot` and `group`. Other modules read those and never the files. Pool house devices whose pool breaker is unknown stay `breaker: null` and show the pool feeder as tentative (`tentativeBreakers` in `impact-data.js`). Red warnings about switch boxes with several or unknown breakers come from `partlyLiveBoxes`, worded in `js/partly-live.js`.

Photos live in `assets/photos/box-N/`. Wiring photos are in `assets/wiring-diagrams/Wiring Photos.pdf`.

## Accuracy rules (safety-relevant)

- Keep three states distinct: **confirmed** (observed power loss/restoration, or the owner says so), **tentative** and **unknown** (`?`). Never upgrade tentative to confirmed without the owner saying so. If the owner confirms from the panel label without a test (dryer, range), use the status "Confirmed by panel label, not tested" on the circuit, so the page says how it is known.
- Never infer conductor functions from wire colors or photos.
- Highlighting is a simulation, not proof of isolation. Keep the "verify absence of voltage" reminder.
- Keep existing circuit numbers, odd/even panel alignment, box IDs, marker IDs and device IDs stable.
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
