# Changelog

## Unreleased
- The foyer chandelier's three switches show their likely types, none confirmed: four-way at the kitchen entrance from the foyer, three-way at the front door and the top of the landing. The photos of the last two look like three-ways, and there is no photo of the kitchen one (#60).
- The top of landing box has its left-to-right order confirmed by the owner: foyer chandelier (#14) on the left, landing sconces (#6) on the right. The right one is a three-way. The left one shows as "Three-way (not confirmed)"; it was listed as "Four-way system" (#60).
- The master suite entrance box has a wiring diagram of its new four-way switch (landing sconces, #6) and a photo of the wiring. Its left-to-right order is now confirmed: four-way for the sconces on the left, three-way for the master hallway lights on the right (#60).
- New "Smart switch hub" section below the switch boxes: the Lutron Caséta hub's model, power, network connection and FCC ID, with a photo of its label. The pairing code, QR code and MAC address are covered in the photo, because the site is public. The serial number shows as "Not recorded".
- Turning off #36/38 lists the pool house bar outlets, mini fridge and GFI switches again, as "P7 or P8, not confirmed" or "pool breaker unknown". In print they moved from the "Breaker not known" list to the #36/38 row. That list is empty now, so it is left out until something is unknown again, and the short version is back to 5 pages (#74).
- The two pool house GFI switches are listed separately, with what each one protects, from the owner's test: the right one the wall outlets (TV, refrigerator, microwave), the left one all the lights and the other outlets. The two sets of bar outlets and the mini fridge under the bar are shown as on P7 or P8, not confirmed: they were listed on P7, but the left GFI also covers the lights on P8. #36/38 advises turning off both P7 and P8 before working in the pool house (#12).
- The pool house has two GFI switches that everything in it runs through, left of its refrigerator. They are on the plan and in the search, and #36/38 says to check them. On the same wall, the TV outlets, a counter outlet on each side of the TV and the toaster and microwave outlets are added on pool breaker P7 (#12).
- The pool subpanel shows its real layout, read from the owner's photos: 8 positions, with P1/2 one double breaker, and each breaker's rating. The old P1 to P6 and the guesses about what they feed didn't match the panel and are gone. The owner says P1 to P5 are pool equipment, shown as not tested; P6 is confirmed for the outlet on the pool control post that the landscape lights plug into; P7 feeds the pool house outlets, refrigerator and mini fridge under the bar, and P8 all of the pool house lights, with the switched outlet for the globe lights; both are confirmed by the owner. Switch boxes, search and the pool house plan name the pool breaker, such as "P8". The order of the pool house kitchen 4-gang is corrected: from the left, globe lights, two recessed lights over the bar, exterior sconce, ceiling light. The bar outlets left of it and by the sink are on the plan. The outlet by the sink shares its box with the grill light switch but is on another pool breaker, so both warn about it, also in the search (#72). The pool pump, gas heater and Hayward control panel are listed as suspected on #36/38 (#12).
- Breaker #4 is confirmed by the owner's test: all wall outlets, the ceiling light and the closet light in both Madison's and Hailey's bedrooms (#12).
- Added the new outlet on the upstairs landing, left of Madison's door, confirmed on #4. It powers the Christmas lights on the railings.
- Added the attic lights, confirmed on #6, and their single switch in the hallway, right of the kids bathroom door. The attic has no floor plan, so only the switch is drawn.
- The kids bathroom sink lights, fan light and exhaust fan are confirmed on #6. Both of its GFCI outlets (#20), one on each side of the double sink, are on the plan (#12).
- The master bedroom ceiling fan's motor is confirmed on #2, like its light (#12).
- The smoke detectors are confirmed on #1. The one in the master bedroom is listed by name, and a warning on #1 says that turning it off appears to cut AC power to all of them (#12, #69).
- The master bathroom Jacuzzi is confirmed on #18, which was label only (#12).
- The master bedroom switch for the Backyard Ring camera is confirmed on #12. It is the other end of the three-way in the family room box by the slider (#12).
- The front bar beverage fridge in the basement is confirmed on #14 (#12).
- The basement bedroom closet's light and outlet are confirmed on #14, and its light switch, light and outlet are on the plan. The light was listed as "Playroom closet light" on #34; searching for that name still finds it (#12).
- The living room lamp on the Lutron smart plug is confirmed on #14 by its own test (#12).
- The garage outlet on the living room wall is confirmed on #16. It is at the front, by the garage door, not midway along the wall, so its name and place on the plan changed (#12).
- The washer is confirmed on #21 by test, no longer only from the panel label (#12). The dryer (#33/35) stays confirmed from the panel label, not tested (#69).
- The laundry countertop outlet, the garage refrigerator and the garage outlet behind the laundry counter are confirmed on #34. The name of #34 now includes them (#12).
- #34 is rated 15A, read off its handle. It showed "?A" before (#12).
- The outlet under the kitchen bar is confirmed on #12, with the family room outlets. The power strip beside it stays on #23 (#12).
- The foyer's only outlet is under the high side of the stairs, so its name and place on the plan changed. It is confirmed on #7, whose name now includes it (#12).
- Added the upstairs hallway outlet below the attic light switch, confirmed on #6 (#12).
- The data was restructured so that each fact is written once: a device names its breaker, a switch names the devices it controls, and the page works out the rest (`js/model.js`). `check.py` rejects repeated facts and open questions. No breaker assignment changed (#62).
- Devices have one name everywhere, on the circuit cards, switch boxes, floor plans and search. Loads with their own switch are listed separately, such as the family room fan's light and motor or the parts of the basement bathroom (#62).
- Free-text notes are gone. Switch boxes keep their location, and safety warnings are shown as warnings: #16 cuts the Internet, the #1 label also names the smoke detectors, and the front door's left switch is a dimmer on an outlet (#62).
- Switches say "Left", "Middle" and "Right" instead of "1 · LTR". The Jacuzzi suspected on #18 is listed as suspected (#62).
- Circuit cards list each switch box once, with the lights it controls under it as plain text. A light with switches in several places is under its main one and links to the others. The repeated "Controls" line and the notes are gone, a badge says how sure the list is, and the plan buttons read "See on second floor plan", now also for the first floor (#66).
- The sections below the circuit details are gone: control relationships, multi-location controls, kitchen wiring reference, replacement tracker, outstanding investigations and house layout notes. They repeated the switch cards and floor plans, or held open questions, which now live in GitHub issues. The short PDF lists devices as "Breaker not known" instead of "Still to verify" (#59).
- Switch details from the owner: garage entry, pantry junction and master hallway orders are confirmed (the master hallway box is walk-in closet left, hallway right); the front door exterior lights and left outlet are on Lutron Diva smart dimmers; the slider box has a single-pole deck light switch, a Lutron companion and a manual three-way for the camera; the family room main box switch types are from memory (#59).
- Removed the "Hailey bathroom" outlet, a room that doesn't exist, and the generic "unidentified" outlets that repeated the named laundry and garage ones. The kitchen under-bar outlet and front bar beverage fridge are listed in their rooms as unknown (#59).
- Every switch box and outlet on the floor plans shows its breaker in small numbers, for example "12/13". "?" is unknown, "4?" was not confirmed for that device and "12/?" has a part with an unknown breaker. The numbers move and resize with the zoom, so that they stay clear of devices and each other. "Edit plan" can add them to lights and appliances, in place of "Breaker labels" (#53). The under-bar power strip moved slightly on the plan, because the disposal covered it.
- Both garage door openers are confirmed on #12: neither door opened while the owner had the garage lights' circuit off (#29). The outstanding investigations say more about the laundry, garage and under-bar outlets, the front bar beverage fridge and the pool's landscape lighting.
- Circuit cards and the impact panel no longer list what is *not* on a circuit; each device is recorded on its own circuit only. Warnings about switch boxes with more than one breaker stay. Breakers already ruled out for a device that is still unknown are in the outstanding investigations (#20).
- The deck outlet by the slider is on #9, with the family room recessed lights; the owner confirmed it when rewiring it.
- Outdated unknowns: the master hallway lights show #1 in the multi-location table. The washer (#21), dryer (#33/35) and range (#37/39) are confirmed by the owner from the panel label, and say that they were not tested. The outstanding investigations no longer list settled rooms and now include unknown devices that were missing.
- "Print / Save PDF" offers a short version (breaker panel, pool subpanel, circuit list and what is still to verify; 5 pages) or the full page. Both show the version and print date, and mark untested circuits in words and with a dashed line, so it survives black and white. Selections are not printed. In the full version, circuit cards use the page width, so only #12, which is longer than a page, is split (#30).
- Rooms on the floor plan: clicking the beverage nook lists the nook, switch boxes appear in the room their name or note says, and a device without a recorded room appears in one room only (#48).
- Search: says clearly when it looked for a similar word instead, and no longer swaps doubtful ones ("intercom"). "branch 6", "p.6", "sub panel 6" and "P06" find the pool branch, #36 lists the feeder first, and "livingroom" works (#46).
- Page order: search, panel, floor plans with rooms, switch boxes, circuit details, then supporting sections that stay collapsed until you open them or follow a link into them. The reminder to verify absence of voltage is directly under the search (#11).
- Click a room on the floor plan, or its name below, to list its devices and breakers. This replaces the room directory dropdowns (#11).
- Marker labels, moving, export and import are behind "Edit plan". Filters show on and off by more than colour (#11).
- The Version 13 notes repeated the outstanding investigations and are gone; the house layout notes are kept. The version is at the end of the page (#11).
- Phones: tapping near a floor plan device selects the nearest one, and asks which one you meant when several are about as close. Buttons, menus and stand-alone links are at least 44px high (#9).
- The multi-breaker switch can be reached while a panel is open, and there is one inside the impact panel (#24).
- The selected device stays visible beside or above the details, also with a phone on its side (#36). Going back to the breaker list always shows it, and hidden details still say which breakers are selected (#35).
- Screen readers are told when a panel opens (#37). The photo dialog says when a photo is loading or could not be loaded, with "Try again" (#40).
- Search at the top of the page: type a device, room or breaker number to get its breaker, rating and how sure that is, then open it on the floor plan. It replaces the "Search circuit details" box, which only hid cards (#2).
- Photo dialog: previous/next buttons, arrow keys and swiping page through one switch box's photos, with "n of m" (#7).
- Five first-floor switch boxes link to their pages in `Wiring Photos.pdf` from the details panel (#8).
- Selecting a device on the floor plan opens its details in a side panel (a bottom sheet on phones) instead of below the plan. It shares its place with the breaker impact panel: the one opened last is on top, with a button back to the other (#5).
- Switch box cards open the same details, by clicking the card or "Open details". Boxes without photos say "No photos yet" (#6).
- Selecting #4 lists the Madison and Hailey wall outlets as "Suspected, not tested" and highlights them as tentative (dashed) on the plan. Their breaker is still unknown (#23).
- The "Basement · #N on plan" buttons on circuit cards select the breaker and scroll to the plan again (#27).
- Selecting #12 also highlights the master bedroom camera control on the floor plan, as tentative (#28).
- Floor plans: selecting a device shows its breaker first and large, with the circuit's rating and how well it was tested, or a clear "Breaker unknown". "Show everything on #N" opens the breaker impact panel. A fan and light with different feeds show each one (#4).
- Selecting #36/38 highlights the pool house markers, device list and switches as tentative (dashed). Their breaker is still unknown (#22).
- Breaker impact panel: floor plan devices known only from the panel label (the washer on #21) appear in a separate "Label only, not tested" section. Selecting #36/38 also lists the pool house switch boxes, branch unknown, and its branches are called "Subpanel branch" instead of "Appliance" (#18).
- Escape closes one thing at a time: photo, then linked-controls highlight, then impact panel. The badge for tested circuits now says "Tested · other loads possible" (#19).
- Breaker impact panel: selecting a breaker, or any `#N` link, lists everything affected by floor and room, with how certain the list is and what is *not* on the circuit. Several breakers combine into one list (#3).
- Circuit cards name the switch box for every switched load, including loads with a single switch (#14).
- Master bedroom camera control: links to #12 for the camera load again and highlights as tentative when #12 is off. The switch feed is still unverified (#15).
- The page now renders from `data/panel-data.json` and `data/floorplans.json`; CSS and JavaScript are separate named files (#1).
- Multi-location controls and outstanding investigations now show the current data; the old static lists were out of date. Landing sconces show #6.
- Circuit #12: main cabinet lights link to the right under-sink box instead of the left one.
- Switch box cards show their order notes. Circuits #1, #2 and #6 use the same card layout as the rest. 240V card titles show both positions.
- The standalone export is generated by `tools/export.py`.
- Development moved into this repository: CLAUDE.md, `tools/check.py`, GitHub issues for planned enhancements. AGENTS.md rules folded into CLAUDE.md.
- Keep only the newest standalone export.
- Removed the standalone offline HTML copy and its build script; the site is published only on GitHub Pages (#31).
- Circuit cards list devices that are on another breaker as neutral pointers ("Garbage disposal → #17"), and the impact panel words them the same way. Red warnings now name each switch box that can stay partly live because it also has another breaker, or a switch whose breaker is unknown (#10).
- Turning off #12 also warns about three switch boxes that only control a load on it, through a Pico or an unverified switch: they can stay live (#42).

## v14.3 — 2026-12-22
- Floor plans: zoom, pan, fit floor, room menu, architecture-only view and device filters.
- Second floor reviewed; basement v21 layout with circuit key; direct `#second-floor` and `#basement` views.


## v13 — 2026-12-22
Confirmed #1, #2, #6; garage and front door orientation; garage and master switch upgrades; photo associations; updated pending items and spatial notes.

## v12
Multi-breaker impact, room directory, relationships, replacement tracker.

## v14 — 2026-12-22
- Add interactive first-floor, second-floor, basement and pool-house plans; preserve shared footprint and confirmed extensions.
- Add clickable switch and fixture markers, linked controls and breaker impact, marker relocation and JSON export/import.
- Add realistic switch illustrations, labeled photo galleries and architectural reference photos.
- Split under-sink controls into two 2-gang boxes, update fridge box location and Pico group membership. Keep uncertain internal slot order explicit.
- Retain 35 circuits and previous project exports; preserve historical source snapshot.
- Browser interaction test blocked by local-file policy; static checks passed.
