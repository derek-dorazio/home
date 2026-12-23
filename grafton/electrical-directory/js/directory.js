// Room directory, control relationship diagrams and the smart switch replacement tracker.
import { downloadJson, el, link, q, setOptions } from "./dom.js";

export function initRoomDirectory({ room_index: index, switch_box_groups: boxes }, refreshImpact) {
  const floor = q("room-floor"),
    room = q("room-name"),
    out = q("room-results");
  setOptions(floor, [...new Set([...index.map((r) => r.floor), ...boxes.map((b) => b.floor)])]);
  function rooms() {
    setOptions(
      room,
      [
        ...new Set([
          ...index.filter((r) => r.floor === floor.value).map((r) => r.room),
          ...boxes.filter((b) => b.floor === floor.value).map((b) => b.location),
        ]),
      ].sort(),
    );
    showRoom();
  }
  function showRoom() {
    out.replaceChildren();
    let rows = index.filter((r) => r.floor === floor.value && r.room === room.value);
    for (const type of ["switch", "plug", "appliance"]) {
      let list = rows.filter((r) => r.type === type);
      if (!list.length) continue;
      let group = el("section");
      group.className = "loadgroup";
      group.style.setProperty("--accent", { switch: "#39846e", plug: "#b28a24", appliance: "#c37649" }[type]);
      group.append(
        el("h4", { switch: "Lighting / switched loads", plug: "Outlets", appliance: "Appliances" }[type]),
      );
      for (const r of list) {
        let line = el("div");
        line.className = "roomrow";
        line.append(el("span", r.label));
        if (r.breaker) {
          line.dataset.impact = String(r.breaker);
          line.append(link("#" + r.breaker, "b" + r.breaker));
        } else line.append(el("span", "Unknown"));
        group.append(line);
      }
      out.append(group);
    }
    boxes.forEach((b, i) => {
      if (
        b.floor === floor.value &&
        (b.location === room.value || b.location.toLowerCase().includes(room.value.toLowerCase()))
      ) {
        let p = el("p");
        p.append(link(b.location + " — switch layout", "gang" + i));
        out.append(p);
      }
    });
    if (!out.children.length) out.append(el("p", "No mapped loads in this selection."));
    refreshImpact();
  }
  floor.onchange = rooms;
  room.onchange = showRoom;
  rooms();
}

export function initRelationships({ highlight_groups: groups, switch_box_groups: boxes }) {
  const rel = q("relationship-select");
  setOptions(
    rel,
    groups.map((g) => g.name),
  );
  function diagram() {
    let g = groups[rel.selectedIndex],
      o = q("relationship-diagram");
    o.replaceChildren();
    let top = el("div");
    top.className = "relboxes";
    for (const m of g.members) {
      let b = boxes[m.box],
        f = b.functions[m.slot];
      top.append(
        link(b.floor + " / " + b.location + " — " + f.description, "control-" + m.box + "-" + m.slot),
      );
    }
    let stem = el("div", "↓  Shared control group  ↓");
    stem.className = "relstem";
    let target = el("div", g.name);
    target.className = "relstem";
    o.append(top, stem, target);
  }
  rel.onchange = diagram;
  diagram();
}

export function initTracker({ replacement_tracker: tracker }) {
  const tr = q("tracker-rows");
  for (const r of tracker) {
    let row = el("div");
    row.className = "trackerrow";
    row.append(link(r.label, "gang" + r.box), el("span", r.planned));
    let sel = el("select");
    setOptions(sel, [
      ...new Set([
        r.status,
        "Pending",
        "Planned",
        "Deferred",
        "Installed",
        "Retain",
        "Verify current status",
      ]),
    ]);
    sel.onchange = () => (r.status = sel.value);
    row.append(sel);
    tr.append(row);
  }
  q("tracker-export").onclick = () => downloadJson("switch-replacement-tracker.json", tracker);
}
