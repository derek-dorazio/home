// Circuit detail cards, laid out in odd/even pairs like the panel.
import { breakerNumbers, h, join, link, q } from "./dom.js";
import { icon } from "./icons.js";
import { isConfirmed, partlyLiveBoxes } from "./impact-data.js";
import { CATEGORY_COLORS } from "./panel.js";
import { partlyLiveWarnings } from "./partly-live.js";

const LOAD_GROUPS = [
  ["switch", "lighting", "Switch-controlled loads / lighting"],
  ["plug", "outlets", "Outlets & power strips"],
  ["appliance", "appliance", "Appliances & equipment"],
];

function load(circuit, name, boxes) {
  const control = circuit.load_controls?.[name];
  let body = name;
  if (control) {
    body = h(
      "div",
      { class: "loadlinkbody" },
      h(
        "a",
        {
          class: "loadlink",
          href: "#gang" + control.boxes[0],
          "data-control-group": control.highlight_group,
        },
        name,
      ),
      h(
        "div",
        { class: "loadlocations" },
        control.boxes.map((i) => link(boxes[i].location, "gang" + i)),
      ),
    );
  }
  return h("div", { class: "load", "data-impact": circuit.positions[0] }, icon("bolt", "bolt"), body);
}

function loadGroups(circuit, boxes) {
  return LOAD_GROUPS.filter(([key]) => circuit.display_groups?.[key]?.length).map(([key, category, title]) =>
    h(
      "section",
      { class: "loadgroup", style: `--accent:${CATEGORY_COLORS[category]}` },
      h("h4", null, icon(category), " " + title),
      circuit.display_groups[key].map((name) => load(circuit, name, boxes)),
    ),
  );
}

/** Switch boxes with a function on this breaker. */
function controlRefs(circuit, boxes) {
  const n = String(circuit.positions[0]);
  const refs = boxes.flatMap((b, i) =>
    b.functions.some((f) => breakerNumbers(f.breaker).includes(n)) ? [link(b.location, "gang" + i)] : [],
  );
  return refs.length ? h("div", { class: "gangrefs" }, "Controls: ", join(refs, " · ")) : null;
}

function loadsHeading({ status }, groups) {
  if (!groups.length) return "Unverified label";
  return isConfirmed(status) ? status : "Confirmed loads (observed power loss / restoration)";
}

function card(circuit, data) {
  const main = circuit.positions[0];
  const attrs = { id: "b" + main, "data-impact-card": main };
  const number = "#" + circuit.positions.join("/");
  if (main === data.pool_subpanel.feeder[0])
    return h(
      "article",
      attrs,
      h("h3", null, `${number} ${circuit.label} feeder · ${circuit.amps}A`),
      h(
        "p",
        null,
        "Confirmed feeder to ",
        link("pool subpanel", "pool"),
        ". Individual branch loads not fully verified.",
      ),
      circuit.notes && h("p", null, circuit.notes),
    );
  const groups = loadGroups(circuit, data.switch_box_groups);
  return h(
    "article",
    attrs,
    h("h3", null, `${number} ${circuit.label}`),
    h("p", null, loadsHeading(circuit, groups)),
    groups.length
      ? groups
      : h(
          "ul",
          { class: "unverified", "data-impact": main, "data-tentative": "true" },
          h("li", null, circuit.label),
        ),
    partlyLiveWarnings(partlyLiveBoxes(data, [String(main)])),
    circuit.notes && h("p", null, circuit.notes),
    controlRefs(circuit, data.switch_box_groups),
  );
}

export function renderCircuits(data) {
  const { circuits } = data;
  const slot = (position) => {
    const c = circuits.find((c) => c.positions.includes(position));
    if (!c) return h("div");
    if (c.positions[0] === position) return card(c, data);
    return h(
      "div",
      { class: "polecontinuation" },
      link(`#${position} — continuation of #${c.positions.join("/")}`, "b" + c.positions[0]),
    );
  };
  const last = Math.max(...circuits.flatMap((c) => c.positions));
  const pairs = [];
  for (let n = 1; n <= last; n += 2) pairs.push(h("div", { class: "detailpair" }, slot(n), slot(n + 1)));
  q("circuit-details").replaceChildren(...pairs);
}
