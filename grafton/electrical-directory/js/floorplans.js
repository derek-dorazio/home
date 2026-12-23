// Interactive floor plans: tabs, zoom/pan, markers, device details and marker relocation.
// Reads the rendered switch box cards (#gangN) and circuit cards (#bN), so call it after those exist.
import { deviceBreakers, feedHeading } from "./device-breakers.js";
import { resultItem } from "./device-result.js";
import { breakerNumbers, downloadJson, el, h, join, q } from "./dom.js";
import { deviceFeed, markerTentativeBreakers } from "./impact-data.js";
import { askWhich, markersNear, trackFinger } from "./marker-picker.js";
import { numberSize, numberText, placeNumbers } from "./plan-numbers.js";
import { isSheet, sidePanel } from "./side-panels.js";

const WIRING_PDF = "assets/wiring-diagrams/Wiring%20Photos.pdf";

/** Links to a switch box's pages in the wiring photo PDF. Some phone browsers ignore #page and open page 1. */
function wiringPages(pages) {
  const links = pages.map((n) =>
    h("a", { href: `${WIRING_PDF}#page=${n}`, target: "_blank", rel: "noopener" }, `Page ${n}`),
  );
  return h(
    "div",
    { class: "wiring-pages" },
    h("h4", null, "Wiring photos (PDF)"),
    h("p", null, ...join(links, " ")),
    h("small", null, "If the PDF opens at page 1, scroll to the page number shown here."),
  );
}

/** `index` is what the search can find; rooms list their devices from it. */
export function initFloorPlans(data, index) {
  const { version, floorplans: plans, switch_box_groups: boxes, highlight_groups: groups } = data;
  let floor = "First floor",
    selected = null,
    matched = [], // other markers of the device that the search opened
    off = [],
    linked = [],
    moving = null;
  const original = Object.fromEntries(
    Object.values(plans).flatMap((p) => p.markers.map((m) => [m.id, [m.x, m.y]])),
  );
  const ns = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}) {
    let e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }
  const detail = sidePanel("detail-panel", {
    noun: "details",
    onClose: () => {
      selected = null;
      shift = 0;
      view();
      matched = [];
      outline(null);
      state();
    },
  });
  const byKeyboard = (e) => e.detail === 0 && e.isTrusted;
  const num = (m) => breakerNumbers(m.breaker);
  function ids(m, f = floor) {
    return [...new Set(parts(m, f).flatMap(singleIds))];
  }
  function parts(m, f = floor) {
    return m.paired ? [m, plans[f].markers.find((t) => t.id === m.paired)] : [m];
  }
  function singleIds(m) {
    if (m.group != null) return [String(m.group)];
    if (m.box == null) return [];
    return groups.flatMap((g, i) =>
      g.members.some((v) => v.box === m.box && (m.kind === "switch" || v.slot === m.slot)) ? [String(i)] : [],
    );
  }
  function state() {
    document.querySelectorAll("#floor-plans [data-marker]").forEach((e) => {
      const m = plans[floor].markers.find((v) => v.id === e.dataset.marker);
      if (!m) return;
      e.classList.toggle("selected", selected === m.id);
      e.classList.toggle("matched", matched.includes(m.id));
      const mapped = num(m).some((n) => off.includes(n));
      const tentative = !mapped && markerTentativeBreakers(data, floor, m).some((n) => off.includes(n));
      e.classList.toggle("impact-active", mapped || tentative);
      e.toggleAttribute("data-tentative", tentative);
      e.classList.toggle(
        "linked-active",
        ids(m).some((n) => linked.includes(n)),
      );
      if (e.tagName === "BUTTON") e.setAttribute("aria-pressed", String(selected === m.id));
    });
    document.querySelectorAll("#detail-panel .slot").forEach((e) => {
      e.classList.toggle(
        "impact-active",
        (e.dataset.impact || "").split(" ").some((n) => off.includes(n)),
      );
      e.classList.toggle(
        "linked-active",
        (e.dataset.controlGroup || "").split(" ").some((n) => linked.includes(n)),
      );
    });
  }
  window.addEventListener("breaker-selection", (e) => {
    off = e.detail;
    state();
  });
  window.addEventListener("linked-selection", (e) => {
    linked = e.detail;
    state();
  });
  function shape(g, m) {
    let add = (tag, attrs) => g.append(svg(tag, attrs)),
      r = (x, y, w, h, cls = "symbol") => add("rect", { x, y, width: w, height: h, rx: 1, class: cls }),
      c = (x, y, rad, cls = "symbol") => add("circle", { cx: x, cy: y, r: rad, class: cls }),
      p = (d, cls = "symbol-line") => add("path", { d, class: cls });
    if (m.pendant) {
      add("path", { d: "M0 -5Q-7 4 0 5Q7 4 0 -5Z", class: "symbol" });
    } else if (m.mini) {
      c(0, 0, 2.55);
      p("M-1.3 0h2.6 M0 -1.3v2.6");
    } else if (m.compact && floor === "Basement") {
      add("path", { d: "M-3 -2h6l-1.5 4h-3Z", class: "symbol" });
    } else if (m.exhaust) {
      r(-4, -4, 8, 8);
      p("M-3 -2h6 M-3 0h6 M-3 2h6");
      c(0, 0, 1.8);
    } else if (m.compact) {
      c(0, 0, 1.65);
    } else if (m.kind === "switch") {
      const n = Math.min(m.count || 1, 5),
        w = n * 4.8 + 3;
      r(-w / 2, -5, w, 10);
      for (let i = 0; i < n; i++) r(-w / 2 + 2 + i * 4.8, -3.3, 3.5, 6.6, "symbol");
    } else if (m.kind === "recessed") {
      c(0, 0, 3.1);
      p("M-2 0h4 M0 -2v4");
    } else if (m.kind === "light") {
      c(0, 0, 4);
      c(0, 0, 1.2);
    } else if (m.kind === "chandelier") {
      c(0, 0, 3);
      for (let a = 0; a < 6; a++) {
        let t = (a * Math.PI) / 3;
        p(`M${3 * Math.cos(t)} ${3 * Math.sin(t)}L${6 * Math.cos(t)} ${6 * Math.sin(t)}`);
        c(6 * Math.cos(t), 6 * Math.sin(t), 1.1);
      }
    } else if (m.kind === "fan") {
      for (let a = 0; a < 5; a++)
        add("ellipse", { cx: 0, cy: -7, rx: 2.3, ry: 5, transform: `rotate(${a * 72})`, class: "symbol" });
      c(0, 0, 2.5);
    } else if (m.kind === "sconce") {
      r(-2.5, -3.5, 5, 7);
      p("M-5 -5l-2 -2 M0 -5v-3 M5 -5l2 -2");
    } else if (m.kind === "plug" || m.kind === "smartplug") {
      r(-4, -4.5, 8, 9);
      p("M-1.6 -2v3 M1.6 -2v3 M0 2v1");
    } else if (m.kind === "camera") {
      r(-4, -3, 8, 6);
      p("M4 -2l4 -2v8l-4 -2");
      c(0, 0, 1.2);
    } else {
      r(-4, -4, 8, 8);
      p("M-2 0h4 M0 -2v4");
    }
  }
  /** Open the detail panel for a marker on floor f, which need not be the floor on screen. */
  function show(m, f = floor, room = null) {
    selected = m.id;
    matched = [];
    outline(null);
    let panel = el("div");
    panel.className = "plan-detail";
    if (room) {
      const back = h("button", { type: "button", class: "bs-link" }, "Back to " + room.name);
      back.onclick = (e) => showRoom(room, null, byKeyboard(e));
      panel.append(back);
    }
    panel.append(deviceBreakers(data, f, parts(m, f)), el("p", "On the plan: " + m.status));
    for (const part of parts(m, f)) {
      const m = part;
      if (m.box != null) {
        let b = boxes[m.box],
          card = q("gang" + m.box);
        if (card) {
          let a = el("a", "Switch box card: " + b.location + " →");
          a.href = "#gang" + m.box;
          panel.append(a);
          let slots = card.querySelector(".gangslots").cloneNode(true);
          slots.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
          panel.append(slots);
          let photos = card.querySelector(".photo-gallery");
          if (photos) panel.append(photos.cloneNode(true));
          else panel.append(el("p", "No photos yet"));
          if (b.wiring_pdf_pages) panel.append(wiringPages(b.wiring_pdf_pages));
          if (b.notes) panel.append(el("p", b.notes));
        }
      }
    }
    const relatives = [...new Set(ids(m, f).flatMap((i) => groups[i].members.map((v) => v.box)))].filter(
      (i) => !parts(m, f).some((v) => v.box === i),
    );
    if (relatives.length) {
      let nav = el("p", "Other controls · ");
      for (const i of relatives) {
        const a = el("a", boxes[i].location + " ↗ ");
        a.href = "#gang" + i;
        nav.append(a);
      }
      panel.append(nav);
    }
    if ((m.kind !== "switch" || f === "Basement") && ids(m, f).length) {
      let btn = el("button", "Highlight linked controls");
      btn.dataset.controlGroup = ids(m, f).join(" ");
      panel.append(btn);
    }
    if (f === "Basement") {
      const nav = el("div");
      const jump = (text, target) => {
        const b = el("button", text);
        b.className = "bs-link";
        b.onclick = (e) => {
          const { opener } = detail;
          if (floor !== f) change(f);
          view(target.x, target.y, Math.max(z, 2.65));
          select(target, opener, byKeyboard(e));
        };
        nav.append(b);
      };
      const matches = plans[f].markers.filter((v) => !v.combinedWith && !v.unplaced && v.id !== m.id);
      for (const v of matches) {
        if (v.original === m.id || m.original === v.id)
          jump(v.inset ? "Show counter detail" : "Show on floor", v);
        else if (m.related === v.id || v.related === m.id) jump(v.label, v);
        else if (m.kind !== "switch" && v.kind === "switch" && ids(m, f).some((id) => ids(v, f).includes(id)))
          jump("Locate · " + v.label, v);
        else if (m.kind === "switch" && v.kind !== "switch" && ids(m, f).some((id) => ids(v, f).includes(id)))
          jump(v.label, v);
      }
      panel.append(nav);
    }
    const breakers = [...panel.querySelectorAll(".device-breaker")].map((b) => b.textContent);
    detail.show({
      heading: m.label,
      linkText: "Back to details: " + m.label,
      summary: breakers.join(", "),
      content: panel,
    });
    state();
  }
  /** The same details, opened from a switch box card. The plan keeps its floor, so the page doesn't shift. */
  function showBox(i, opener, moveFocus) {
    const f = boxes[i].floor;
    show(
      plans[f].markers.find((m) => m.kind === "switch" && m.box === i),
      f,
    );
    detail.openedBy(opener, moveFocus);
  }
  /**
   * What a room lists: the devices and switch boxes recorded for it, then devices without a recorded room whose
   * drawing is in its area. Those appear in one room only: where most of their markers are.
   */
  function roomItems(room) {
    const here = [...index.devices, ...index.boxes].filter((x) => x.floor === floor);
    const listed = here.filter((x) => room.names.includes(x.kind === "box" ? x.title : x.room));
    const areaOf = (x) => {
      const names = x.markers.map((id) => areaAt(plans[floor].markers.find((m) => m.id === id))?.name);
      const count = (name) => names.filter((n) => n === name).length;
      return names.sort((a, b) => count(b) - count(a))[0];
    };
    const drawn = here.filter((x) => x.kind === "device" && !x.room && areaOf(x) === room.name);
    return { listed, drawn };
  }
  /** List a room's devices in the detail panel. A room is { name, names, areas }; see roomsOn. */
  function showRoom(room, opener, moveFocus) {
    const { listed, drawn } = roomItems(room);
    const list = (title, items) =>
      items.length > 0 && [
        h("h3", null, title),
        h(
          "ul",
          { class: "results" },
          items.map((x) => resultItem(data, x, (item, b, keys) => openOnPlan(item, b, keys, room))),
        ),
      ];
    selected = null;
    matched = [];
    shift = 0;
    view();
    detail.show({
      heading: room.name,
      linkText: "Back to " + room.name,
      summary: `${listed.length + drawn.length} devices and switch boxes`,
      content: h(
        "div",
        { class: "plan-detail" },
        ...[
          list(
            "Devices",
            listed.filter((x) => x.kind === "device"),
          ),
          list(
            "Switch boxes",
            listed.filter((x) => x.kind === "box"),
          ),
          list("Also drawn here on the plan (positions approximate)", drawn),
        ]
          .filter(Boolean)
          .flat(),
        !listed.length && !drawn.length && h("p", null, "Nothing is recorded for this room yet."),
        h("p", { class: "device-verify" }, "A device that isn't listed may not be mapped yet."),
      ),
    });
    detail.openedBy(opener, moveFocus);
    outline(room.areas);
    state();
    if (room.areas) showMarker(host.querySelector(".room-picked"));
  }
  /** Ring around the room whose devices are listed. */
  function outline(areas) {
    host.querySelector(".room-picked")?.remove();
    if (!areas) return;
    const ring = svg("g", { class: "room-picked" });
    for (const [x, y, width, height] of areas) ring.append(svg("rect", { x, y, width, height, rx: 3 }));
    host.querySelector('[data-layer="electrical"]').before(ring);
  }
  /**
   * Rooms on a floor: those of the plan, with the room names that the data uses for them (`view_rooms`), then
   * every other room or switch box location in the data, so that nothing is out of reach.
   */
  function roomsOn(f) {
    const { views, view_rooms: known = {}, room_areas: tight = {} } = plans[f];
    const drawn = Object.entries(known).map(([name, names]) => ({
      name,
      names,
      areas: tight[name] ?? [views[name]],
    }));
    const used = new Set(drawn.flatMap((r) => r.names));
    const others = [...index.devices, ...index.boxes]
      .filter((x) => x.floor === f)
      .map((x) => (x.kind === "box" ? x.title : x.room))
      .filter((name) => name && !used.has(name));
    return [...drawn, ...[...new Set(others)].sort().map((name) => ({ name, names: [name], areas: null }))];
  }
  /**
   * The room at a point of the plan. The areas are drawn generously and overlap: one inside another wins, and
   * otherwise the one that the point is most central to.
   */
  function areaAt({ x, y }) {
    const offCentre = ([left, top, w, h]) =>
      Math.max(Math.abs(x - left - w / 2) / (w / 2), Math.abs(y - top - h / 2) / (h / 2));
    const holds = (a, b) =>
      a[0] <= b[0] && a[1] <= b[1] && a[0] + a[2] >= b[0] + b[2] && a[1] + a[3] >= b[1] + b[3];
    const at = roomsOn(floor)
      .flatMap((room) => (room.areas || []).map((area) => ({ room, area })))
      .filter(({ area }) => offCentre(area) <= 1);
    return at
      .filter((r) => !at.some((inner) => inner !== r && holds(r.area, inner.area)))
      .sort((a, b) => offCentre(a.area) - offCentre(b.area))[0]?.room;
  }
  const roomAt = ({ clientX, clientY }) =>
    areaAt(new DOMPoint(clientX, clientY).matrixTransform(host.firstChild.getScreenCTM().inverse()));
  /** What a marker is and its breaker, for the list of close markers. Says when a part of it has another one. */
  function inShort(m) {
    const kinds = {
      switch: "Switch box",
      light: "Light",
      recessed: "Recessed light",
      sconce: "Wall light",
      chandelier: "Chandelier",
      fan: "Fan",
      plug: "Outlet",
      smartplug: "Smart plug",
      appliance: "Appliance",
      camera: "Camera",
    };
    const found = parts(m).map((p) => {
      const feed = deviceFeed(data, floor, p);
      const text = feedHeading(data, feed).heading;
      return {
        name: parts(m).length > 1 ? boxes[p.box].functions[p.slot].description + ": " : "",
        text: text + (feed.unknownSwitches.length ? "; part of this box unknown" : ""),
      };
    });
    const same = found.every((f) => f.text === found[0].text);
    return {
      kind: kinds[m.kind],
      breaker: same ? found[0].text : found.map((f) => f.name + f.text).join("; "),
    };
  }
  /** List the room at a clicked or tapped point, unless markers are being edited. */
  function openRoomAt(point) {
    const room = !q("plan-edit").checked && roomAt(point);
    if (room) showRoom(room, null, false);
  }
  /** Bring the plan into view, above a panel that covers the lower half of an upright phone. */
  function scrollToPlan() {
    host.scrollIntoView({ block: isSheet() || innerHeight < host.offsetHeight ? "start" : "center" });
  }
  /**
   * Make sure the selected marker, or the room, isn't off screen or behind the detail panel. The plan moves under a panel at
   * the side, and the page scrolls: not at all if possible, else to the whole plan, else to the marker.
   */
  function showMarker(target = host.querySelector(".map-marker.selected")) {
    // Start from the plan's own position, not from where it was moved for the previous selection.
    shift = 0;
    view();
    const box = () => target.getBoundingClientRect();
    const panel = detail.root.getBoundingClientRect();
    const plan = host.getBoundingClientRect();
    const GAP = 12;
    if (!isSheet() && box().right > panel.left - GAP && box().width < panel.left) {
      shift += (box().right - panel.left + GAP) / host.firstChild.getScreenCTM().a;
      view();
    }
    const bottom = isSheet() ? panel.top : innerHeight;
    const { top, bottom: end } = box();
    const fits = (by) => top - by >= GAP && end - by <= bottom - GAP;
    const wholePlan = isSheet() || plan.height > bottom ? plan.top : plan.top - (bottom - plan.height) / 2;
    if (!fits(0)) scrollBy({ top: fits(wholePlan) ? wholePlan : (top + end - bottom) / 2 });
  }
  function select(m, opener, moveFocus, room) {
    reveal(m);
    if (q("plan-edit").checked) {
      // No panel here: it would cover the places a marker can move to.
      moving = selected = m.id;
      detail.remove();
      state();
      q("plan-note").textContent = "Moving " + m.label + " — click the new location on the plan.";
      return;
    }
    show(m, floor, room);
    detail.openedBy(opener, moveFocus);
    showMarker();
    if (floor === "Basement" && !ids(m).length && !q("linked-controls").hidden)
      q("linked-controls").querySelector("button")?.click();
    if ((m.kind !== "switch" || floor === "Basement") && ids(m).length) {
      const b = detail.root.querySelector("button[data-control-group]:not(.slot)");
      if (b) b.click();
    }
  }
  const host = q("plan-map"),
    toolbar = el("div");
  toolbar.className = "plan-tools explorer";
  host.before(toolbar);
  const rooms = el("select"),
    meter = el("strong");
  rooms.setAttribute("aria-label", "Zoom to room");
  toolbar.append(rooms);
  let x = 330,
    y = 242.5,
    z = 1,
    shift = 0, // moves the plan left, out from under a side panel
    drag = null,
    blocked = false,
    numbers = [], // { m, text, device, label } of the circuit numbers on this floor
    obstacles = {}, // boxes of the devices and of the names on this floor
    numbered = null; // text size the numbers were placed for
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function view(cx = x, cy = y, scale = z) {
    z = clamp(scale, 1, 8);
    const w = 660 / z,
      h = 485 / z;
    x = clamp(cx, w / 2, 660 - w / 2);
    y = clamp(cy, h / 2, 485 - h / 2);
    host.firstChild?.setAttribute("viewBox", [x - w / 2 + shift, y - h / 2, w, h].join(" "));
    host.classList.toggle("magnified", z > 1);
    meter.textContent = Math.round(z * 100) + "%";
    arrangeNumbers();
  }
  /** Size and place the circuit numbers for the zoom and the width of the screen. */
  function arrangeNumbers() {
    const scale = host.firstChild?.getScreenCTM()?.a;
    const size = scale && numberSize(scale);
    if (!size || size === numbered) return;
    numbered = size;
    const at = placeNumbers(numbers, obstacles.devices, obstacles.words, size, [660, 485]);
    numbers.forEach(({ label }, i) => {
      label.setAttribute("x", at[i].x);
      label.setAttribute("y", at[i].y + size * 0.36);
      label.setAttribute("font-size", size);
      label.setAttribute("stroke-width", size * 0.3);
    });
  }
  function button(label, fn) {
    let b = el("button", label);
    b.type = "button";
    b.onclick = fn;
    toolbar.append(b);
    return b;
  }
  button("−", () => view(x, y, z / 1.4)).ariaLabel = "Zoom out";
  toolbar.append(meter);
  button("+", () => view(x, y, z * 1.4)).ariaLabel = "Zoom in";
  button("Fit floor", () => {
    rooms.selectedIndex = 0;
    view(330, 242.5, 1);
  });
  rooms.onchange = () => {
    let [a, b, w, h] = rooms.value.split(",").map(Number);
    view(a + w / 2, b + h / 2, Math.min(660 / w, 485 / h));
  };
  function roomMenu() {
    rooms.replaceChildren();
    for (let [name, bounds] of Object.entries({ "Whole floor": [0, 0, 660, 485], ...plans[floor].views })) {
      let o = el("option", name);
      o.value = bounds.join(",");
      rooms.append(o);
    }
  }
  const categories = {
    Switches: ["switch"],
    Lights: ["light", "recessed", "sconce", "chandelier", "fan"],
    Outlets: ["plug", "smartplug"],
    Appliances: ["appliance"],
    Cameras: ["camera"],
  };
  const toggles = {};
  for (let name of ["Architecture only", "Furnishings", ...Object.keys(categories)]) {
    let b = button(name, () => {
      b.setAttribute("aria-pressed", String(!on(name)));
      if (on("Architecture only")) {
        moving = null;
        q("plan-edit").checked = false;
        q("plan-edit").onchange();
      }
      filter();
    });
    toggles[name] = b;
    b.setAttribute("aria-pressed", String(name !== "Architecture only"));
  }
  function on(k) {
    return toggles[k].getAttribute("aria-pressed") === "true";
  }
  function category(m) {
    return Object.keys(categories).find((k) => categories[k].includes(m.kind));
  }
  function filter() {
    let plain = on("Architecture only");
    for (let [name, b] of Object.entries(toggles)) if (name !== "Architecture only") b.disabled = plain;
    q("plan-edit").disabled = plain;
    q("plan-breakers").disabled = plain;
    host.querySelector('[data-layer="furnishings"]').style.display =
      !plain && on("Furnishings") ? "" : "none";
    if (floor === "Basement") host.querySelector(".bs-key").style.display = plain ? "none" : "";
    for (let g of host.querySelectorAll("[data-marker]")) {
      let m = plans[floor].markers.find((v) => v.id === g.dataset.marker);
      g.style.display = !plain && (!m.inset || on("Furnishings")) && on(category(m)) ? "" : "none";
    }
    for (const { m, label } of numbers)
      label.style.display = host.querySelector(`[data-marker="${m.id}"]`).style.display;
  }
  function reveal(m) {
    toggles["Architecture only"].setAttribute("aria-pressed", "false");
    if (m.inset) toggles.Furnishings.setAttribute("aria-pressed", "true");
    toggles[category(m)].setAttribute("aria-pressed", "true");
    filter();
    if (Math.abs(x - m.x) > 315 / z || Math.abs(y - m.y) > 225 / z) view(m.x, m.y);
  }
  host.onpointerdown = (e) => {
    blocked = false;
    if (z === 1 || e.button !== 0 || q("plan-edit").checked) return;
    drag = { id: e.pointerId, a: e.clientX, b: e.clientY, x, y, s: host.firstChild.getScreenCTM().a };
  };
  host.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    let dx = e.clientX - drag.a,
      dy = e.clientY - drag.b;
    if (!blocked && Math.hypot(dx, dy) < 5) return;
    blocked = true;
    host.setPointerCapture(e.pointerId);
    view(drag.x - dx / drag.s, drag.y - dy / drag.s);
  };
  host.onpointerup = host.onpointercancel = () => (drag = null);
  const fingerBehind = trackFinger();
  host.addEventListener(
    "click",
    (e) => {
      if (blocked && e.detail) {
        e.stopPropagation();
        blocked = false;
        return;
      }
      // Everything but a tap, and the basement key when it is what was tapped, acts on its exact target.
      const finger = fingerBehind(e);
      if (!finger) return;
      const key = document
        .elementFromPoint(finger.clientX, finger.clientY)
        ?.closest("#plan-map [data-breaker-select]");
      if (key && key.contains(e.target)) return;
      e.stopPropagation();
      if (key) {
        key.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
        return;
      }
      if (moving) {
        place(finger); // the tap says where the marker goes
        return;
      }
      const near = markersNear(
        host,
        finger,
        (id) => plans[floor].markers.find((m) => m.id === id),
        (m) => [m.label, m.breaker, m.box, m.slot].join("|"),
      );
      const pick = ({ g, m }) => select(m, g, false);
      if (near.length === 1) pick(near[0]);
      else if (near.length) askWhich(near, inShort, pick);
      else openRoomAt(finger);
    },
    true,
  );
  host.tabIndex = 0;
  host.setAttribute("aria-label", "Floor plan. Zoom then drag or use arrow keys to pan.");
  host.onkeydown = (e) => {
    let v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (v && z > 1) {
      e.preventDefault();
      view(x + (v[0] * 50) / z, y + (v[1] * 50) / z);
    }
  };
  toolbar.append(el("small", "Zoom in to pan by dragging or using arrow keys. Select a symbol for details."));
  roomMenu();

  /** Put the marker that is being moved where the plan was clicked. */
  function place(e) {
    const map = host.firstChild;
    let point = map.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;
    point = point.matrixTransform(map.getScreenCTM().inverse());
    const m = plans[floor].markers.find((v) => v.id === moving);
    m.x = Math.max(8, Math.min(652, Math.round(point.x)));
    m.y = Math.max(8, Math.min(477, Math.round(point.y)));
    m.status = "User relocated in current session; export positions to preserve";
    moving = null;
    render();
    q("plan-note").textContent =
      "Moved " + m.label + ". Select another marker, or export positions when finished.";
  }

  function render() {
    const p = plans[floor];
    q("plan-note").textContent = p.note;
    q("plan-map").replaceChildren();
    let map = svg("svg", {
      viewBox: "0 0 660 485",
      class: "plan-map-svg",
      role: "group",
      "aria-label": floor + " electrical plan",
    });
    let base = svg("g");
    base.innerHTML = p.svg;
    if (floor === "Basement")
      for (const k of base.querySelectorAll("[data-breaker-select]"))
        k.setAttribute("aria-pressed", String(off.includes(k.dataset.breakerSelect)));
    const devices = svg("g", { "data-layer": "electrical" });
    // Above every device, so that no highlight covers a number. Screen readers get the breaker with the device.
    const labels = svg("g", { "data-layer": "numbers", "aria-hidden": "true" });
    map.append(base, devices, labels);
    const icons = [];
    for (let m of p.markers) {
      if (m.combinedWith || m.unplaced) continue;
      let g = svg("g", {
        transform: `translate(${m.x} ${m.y})`,
        class:
          "map-marker " +
          m.kind +
          (m.estimate ? " provisional" : "") +
          (m.pendant ? " pendant" : "") +
          (m.compact ? " uplight" : "") +
          (num(m).length ? "" : " unknown"),
        tabindex: 0,
        role: "button",
        "aria-label": m.label + ", " + (num(m).length ? "breaker " + num(m).join(", ") : "unknown breaker"),
        "data-marker": m.id,
      });
      let t = svg("title");
      t.textContent = m.label + " — " + (num(m).length ? "#" + num(m).join("/#") : "?");
      g.append(
        t,
        svg("circle", {
          r: m.compact ? 2.45 : Math.max(5, (m.count || 1) * 2.5),
          class: "hit",
          "data-layer": "interaction",
        }),
      );
      let icon = svg("g", { transform: "rotate(" + (m.rotate || 0) + ")" });
      shape(icon, m);
      g.append(icon);
      icons.push({ m, icon });
      g.addEventListener("click", (e) => {
        e.stopPropagation();
        select(m, g, false);
      });
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select(m, g, true);
        }
      });
      devices.append(g);
    }
    map.addEventListener("click", (e) => {
      if (e.target?.closest?.("[data-breaker-select]")) return;
      if (moving) place(e);
      else openRoomAt(e);
    });
    host.append(map);
    const boxIn = (element) => {
      const r = element.getBoundingClientRect();
      const toPlan = map.getScreenCTM().inverse();
      const [p, q] = [
        [r.left, r.top],
        [r.right, r.bottom],
      ].map(([left, top]) => new DOMPoint(left, top).matrixTransform(toPlan));
      return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, a: (q.x - p.x) / 2, b: (q.y - p.y) / 2 };
    };
    obstacles = {
      devices: icons.map(({ m, icon }) => ({ ...boxIn(icon), text: numberText(data, floor, parts(m)) })),
      words: [...base.querySelectorAll("text")].map(boxIn),
    };
    const everything = q("plan-breakers").checked;
    numbers = icons.flatMap(({ m }, i) => {
      if (!everything && !["Switches", "Outlets"].includes(category(m))) return [];
      const letter = everything && m.short ? m.short + " " : "";
      const text = letter + numberText(data, floor, parts(m));
      return [{ m, text, device: obstacles.devices[i], label: null }];
    });
    // Two outlets drawn on the same spot need one number.
    numbers = numbers.filter(
      (n, i) => !numbers.slice(0, i).some((o) => o.text === n.text && o.m.x === n.m.x && o.m.y === n.m.y),
    );
    for (const n of numbers) {
      n.label = svg("text", { class: "marker-label" + (n.text.includes("?") ? " unsure" : "") });
      n.label.textContent = n.text;
      labels.append(n.label);
    }
    numbered = null;
    view();
    filter();
    q("room-buttons").replaceChildren(
      ...roomsOn(floor).map((room) => {
        const b = h("button", { type: "button" }, room.name);
        b.onclick = (e) => showRoom(room, b, byKeyboard(e));
        return b;
      }),
    );
    q("plan-switch-buttons").replaceChildren();
    q("plan-device-list").replaceChildren();
    for (let m of p.markers) {
      if (m.combinedWith || m.unplaced) continue;
      if (m.kind === "switch") {
        let b = el("button", (m.short ? m.short + " · " : "") + m.label);
        b.dataset.marker = m.id;
        b.onclick = (e) => select(m, b, byKeyboard(e));
        q("plan-switch-buttons").append(b);
      }
      let row = el("div");
      row.className = "plan-list-row";
      row.dataset.marker = m.id;
      row.append(el("span", m.label), el("span", num(m).length ? "#" + num(m).join("/#") : "?"));
      let b = el("button", "Locate");
      b.onclick = (e) => {
        select(m, b, byKeyboard(e));
      };
      row.append(b);
      q("plan-device-list").append(row);
    }
    for (let b of q("plan-tabs").children) b.setAttribute("aria-pressed", String(b.textContent === floor));
    state();
  }
  function change(f) {
    floor = f;
    roomMenu();
    view(330, 242.5, 1);
    selected = null;
    matched = [];
    moving = null;
    shift = 0;
    detail.remove();
    render();
  }
  for (let f of ["First floor", "Second floor", "Basement", "Pool house"]) {
    let b = el("button", f);
    b.onclick = () => change(f);
    q("plan-tabs").append(b);
  }
  new ResizeObserver(arrangeNumbers).observe(host);
  q("plan-breakers").onchange = render;
  q("plan-edit").onchange = () => {
    moving = null;
    if (q("plan-edit").checked) {
      detail.remove();
      shift = 0;
      view();
    }
    q("plan-map").classList.toggle("editing", q("plan-edit").checked);
    q("plan-note").textContent = q("plan-edit").checked
      ? "Select a marker, then click its new position. Export positions when finished."
      : plans[floor].note;
  };
  q("plan-editing").onclick = () => {
    const open = q("plan-edit-tools").hidden;
    q("plan-edit-tools").hidden = !open;
    q("plan-editing").setAttribute("aria-expanded", String(open));
    q("plan-editing").textContent = open ? "Done editing" : "Edit plan";
    if (open) return;
    if (q("plan-edit").checked) q("plan-edit").click(); // never leave marker moving on out of sight
    const moved = Object.values(plans).some((p) =>
      p.markers.some((m) => m.x !== original[m.id][0] || m.y !== original[m.id][1]),
    );
    if (moved)
      q("plan-note").textContent =
        "Moved markers stay where you put them until you leave this page. To keep them, export the positions.";
  };
  q("plan-export").onclick = () => {
    let payload = {
      version: Number(version),
      positions: Object.fromEntries(
        Object.values(plans).flatMap((p) => p.markers.map((m) => [m.id, [m.x, m.y]])),
      ),
    };
    downloadJson("floorplan-marker-positions.json", payload);
  };
  q("plan-import").onchange = async () => {
    try {
      let obj = JSON.parse(await q("plan-import").files[0].text());
      if (!obj.positions) throw Error("Missing positions");
      for (let p of Object.values(plans))
        for (let m of p.markers) {
          let a = obj.positions[m.id];
          if (
            Array.isArray(a) &&
            a.length === 2 &&
            a.every(Number.isFinite) &&
            a[0] >= 0 &&
            a[0] <= 660 &&
            a[1] >= 0 &&
            a[1] <= 485
          ) {
            [m.x, m.y] = a;
            m.status = "Imported position; verify location";
          }
        }
      render();
      q("plan-note").textContent = "Positions imported for this session.";
    } catch (e) {
      q("plan-note").textContent = "Could not import positions: " + e.message;
    }
    q("plan-import").value = "";
  };
  q("plan-reset").onclick = () => {
    for (let p of Object.values(plans)) for (let m of p.markers) [m.x, m.y] = original[m.id];
    moving = null;
    render();
    q("plan-note").textContent = `Marker positions reset to Version ${version} baseline.`;
  };
  document.addEventListener("click", (e) => {
    let b = e.target.closest("[data-locate]");
    if (b) {
      let i = Number(b.dataset.locate);
      change(boxes[i].floor);
      let m = plans[floor].markers.find((m) => m.kind === "switch" && m.box === i);
      if (m) {
        reveal(m);
        show(m);
        detail.openedBy(b, byKeyboard(e));
        if (floor === "Basement") view(m.x, m.y, 2.5);
        showMarker();
      } else scrollToPlan();
      return;
    }
    // A switch box card opens its details, except where it has something of its own to click.
    const card = e.target.closest('#switch-boxes article[id^="gang"]');
    if (card) {
      const button = card.querySelector("[data-box-details]");
      const own = e.target.closest("a, button, [role=button]");
      if (own === button || (!own && !String(getSelection())))
        showBox(Number(button.dataset.boxDetails), button, byKeyboard(e));
    }
  });
  for (const f of ["First floor", "Second floor", "Basement"]) {
    const numbers = new Set(plans[f].markers.flatMap(num));
    for (const n of numbers) {
      const card = q("b" + n);
      if (!card) continue;
      const jump = el("button", "See on " + f.toLowerCase() + " plan");
      jump.className = "locate-box";
      jump.dataset.breakerOpen = n; // breaker-impact.js selects the breaker once this handler has run
      jump.onclick = () => {
        change(f);
        for (const [k, b] of Object.entries(toggles))
          b.setAttribute("aria-pressed", String(k !== "Architecture only"));
        filter();
        scrollToPlan();
      };
      card.append(jump);
    }
  }
  render();
  function planRoute() {
    const key = location.hash.slice(1);
    const f = {
      "second-floor": "Second floor",
      basement: "Basement",
      "first-floor": "First floor",
      "pool-house": "Pool house",
    }[key];
    if (f) {
      change(f);
      q("floor-plans").scrollIntoView();
    }
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest('a[href="#basement"]') && location.hash === "#basement") {
      change("Basement");
      q("floor-plans").scrollIntoView();
    }
  });
  window.addEventListener("hashchange", planRoute);
  planRoute();

  /**
   * Show a device from the search or a room: details for its first marker, and a ring around the others. From a
   * room, the details lead back to it.
   */
  function openOnPlan({ floor: f, markers: ids }, opener, moveFocus, room) {
    if (q("plan-edit").checked) q("plan-edit").click(); // selecting would start moving the marker
    if (floor !== f) change(f);
    select(
      plans[f].markers.find((m) => m.id === ids[0]),
      opener,
      moveFocus,
      room,
    );
    matched = ids.slice(1);
    state();
  }
  return openOnPlan;
}
