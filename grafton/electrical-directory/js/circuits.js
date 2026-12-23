// Circuit detail cards, laid out in odd/even pairs like the panel.
import { h, link, q } from "./dom.js";
import { icon } from "./icons.js";
import { circuitCertainty, partlyLiveBoxes } from "./impact-data.js";
import { CATEGORY_COLORS } from "./panel.js";
import { partlyLiveWarnings } from "./partly-live.js";

const section = (category, title, ...content) =>
  h(
    "section",
    { class: "loadgroup", style: `--accent:${CATEGORY_COLORS[category]}` },
    h("h4", null, icon(category), " " + title),
    ...content,
  );

/** One load as plain text. `others` are the further switch boxes that control it. */
function load(circuit, name, others = []) {
  return h(
    "li",
    { class: "load", "data-impact": circuit.positions[0] },
    name,
    others.length > 0 &&
      h(
        "small",
        null,
        "Also switched at ",
        // The commas are hidden on touch screens, where each link has its own line (touch.css).
        others.flatMap(({ id, location }, i) => [
          i > 0 && h("span", null, ", "),
          link(location, "gang" + id),
        ]),
      ),
  );
}

/**
 * Everything with a wall switch, under the box that controls it, so each box is a heading once. A load with switches
 * in several boxes is under its main one, the first in `load_controls`, and names the others.
 */
function switchedLoads(circuit, names, boxes) {
  const byBox = new Map();
  const noSwitch = [];
  for (const name of names) {
    const control = circuit.load_controls?.[name];
    if (!control) {
      noSwitch.push(load(circuit, name));
      continue;
    }
    const [main, ...others] = control.boxes;
    if (!byBox.has(main)) byBox.set(main, []);
    const item = load(
      circuit,
      name,
      others.map((id) => ({ id, location: boxes[id].location })),
    );
    byBox.get(main).push(item);
  }
  const group = (heading, items) => h("div", { class: "loadbox" }, h("h5", null, heading), h("ul", null, items));
  return [
    ...[...byBox].map(([id, items]) => group(link(boxes[id].location, "gang" + id), items)),
    ...(noSwitch.length ? [group("Switch location not recorded", noSwitch)] : []),
  ];
}

function loadGroups(circuit, boxes) {
  const { switch: lights = [], plug: outlets = [], appliance: appliances = [] } = circuit.display_groups || {};
  // A switched outlet belongs with its switch.
  const isSwitched = (name) => Boolean(circuit.load_controls?.[name]);
  const switched = [...lights, ...[...outlets, ...appliances].filter(isSwitched)];
  const plain = (names) => names.filter((name) => !isSwitched(name)).map((name) => load(circuit, name));
  const list = (category, title, items) => items.length > 0 && section(category, title, h("ul", null, items));
  return [
    switched.length > 0 &&
      section("lighting", "Lights, by switch location", ...switchedLoads(circuit, switched, boxes)),
    list("outlets", "Outlets", plain(outlets)),
    list("appliance", "Appliances", plain(appliances)),
  ].filter(Boolean);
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
      circuit.warning && h("p", { class: "warn" }, "⚠ ", circuit.warning),
    );
  const certainty = circuitCertainty(circuit);
  return h(
    "article",
    attrs,
    h("h3", null, `${number} ${circuit.label}`),
    h("p", null, h("span", { class: "badge " + certainty.level }, certainty.text)),
    circuit.warning && h("p", { class: "warn" }, "⚠ ", circuit.warning),
    loadGroups(circuit, data.switch_box_groups),
    partlyLiveWarnings(partlyLiveBoxes(data, [String(main)])),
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
