// Control relationship diagrams and the smart switch replacement tracker.
import { downloadJson, el, link, q, setOptions } from "./dom.js";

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
