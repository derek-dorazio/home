// The panel that lists everything affected by the selected breakers.
import { h, link } from "./dom.js";
import { icon } from "./icons.js";
import { affectedBy, ampsText, circuitCertainty } from "./impact-data.js";
import { CATEGORY_COLORS } from "./panel.js";

const LOAD_TYPES = {
  switch: ["lighting", "Light or switched load"],
  plug: ["outlets", "Outlet"],
  appliance: ["appliance", "Appliance"],
  branch: ["specialty", "Subpanel branch"],
};

function loadItem(load, tags) {
  const [category, title] = LOAD_TYPES[load.type];
  return h(
    "li",
    { class: load.tentative && "tentative" },
    h("span", { style: `color:${CATEGORY_COLORS[category]}`, title }, icon(category)),
    h(
      "span",
      null,
      h("span", { class: "sr-only" }, title + ": "),
      load.label,
      load.tentative && h("small", null, ` · ${load.tentative}`),
      tags(load.breakers),
    ),
  );
}

function boxItem(box, tags) {
  return h(
    "li",
    null,
    h(
      "span",
      null,
      link(box.location, "gang" + box.id),
      box.note && h("small", null, ` · ${box.note}`),
      h(
        "ul",
        null,
        box.switches.map((s) =>
          h(
            "li",
            { class: s.tentative && "tentative" },
            s.description,
            s.note && h("small", null, ` · ${s.note}`),
            tags(s.breakers),
          ),
        ),
      ),
    ),
  );
}

function floorSection(f, tags) {
  return h(
    "section",
    { class: "impact-floor" },
    h("h3", null, f.floor),
    f.rooms
      .map((r) => [
        h("h4", null, r.room),
        h(
          "ul",
          null,
          r.loads.map((load) => loadItem(load, tags)),
        ),
      ])
      .flat(),
    f.boxes.length > 0 && [
      h("h4", null, "Wall switches on this floor"),
      h(
        "ul",
        { class: "impact-boxes" },
        f.boxes.map((b) => boxItem(b, tags)),
      ),
    ],
  );
}

/** Kept apart from the floor lists, so these never read as loads somebody has tested. */
function untestedSection(title, text, items, tags) {
  return h(
    "section",
    { class: "impact-untested" },
    h("h3", null, title),
    h("p", null, text),
    h(
      "ul",
      null,
      items.map((x) =>
        h(
          "li",
          { class: "tentative" },
          h("span", null, x.label, h("small", null, ` · ${x.floor}`), tags(x.breakers)),
        ),
      ),
    ),
  );
}

function circuitSummary(c) {
  const certainty = circuitCertainty(c);
  const main = c.positions[0];
  // Not a bare "#N" link: this one goes to the circuit card instead of reopening the panel.
  return h(
    "div",
    { class: "impact-circuit" },
    h("strong", null, `#${c.positions.join("/")} ${c.label} · ${ampsText(c)}`),
    " ",
    h("span", { class: "badge " + certainty.level }, certainty.text),
    " ",
    link("Circuit card", "b" + main),
  );
}

function exclusionItem(x, showFrom) {
  return h(
    "li",
    null,
    `${x.description}: not on ${showFrom ? "#" + x.from : "this circuit"}; `,
    x.actual ? ["see ", link("#" + x.actual, "b" + x.actual)] : "breaker unknown",
  );
}

/** Fill the side panel for the selected breakers, or remove it when there are none. */
export function renderImpactPanel(data, selected, panel) {
  if (!selected.length) {
    panel.remove();
    return;
  }
  const { circuits, floors, labelOnly, suspected, exclusions } = affectedBy(data, selected);
  const several = selected.length > 1;
  const these = several ? "these circuits" : "this circuit";
  const tags = (breakers) =>
    several && h("small", { class: "impact-tag" }, ` ${breakers.map((n) => "#" + n).join(" ")}`);

  const list = [
    h(
      "p",
      { class: "impact-warning" },
      h("strong", null, "Verify absence of voltage on every conductor before work."),
      " This is a simulation from mapped data. Devices that aren't listed are not proven energized or safe.",
    ),
    ...circuits.map(circuitSummary),
    selected.includes("16") &&
      h("p", null, "Indirect impact: home networking and connected devices may lose connectivity."),
    selected.includes("36") && h("p", null, "Pool feeder: everything on the pool subpanel is affected."),
    floors.length
      ? h(
          "div",
          null,
          floors.map((f) => floorSection(f, tags)),
        )
      : h("p", null, "No tested loads are mapped yet. Go by the panel label and test before relying on it."),
    labelOnly.length > 0 &&
      untestedSection(
        "Label only, not tested",
        `On the floor plan because of the panel label. Not confirmed to be on ${these}.`,
        labelOnly,
        tags,
      ),
    suspected.length > 0 &&
      untestedSection(
        "Suspected, not tested",
        `Marked on the floor plan as suspected. Not confirmed to be on ${these}.`,
        suspected,
        tags,
      ),
    exclusions.length > 0 &&
      h(
        "section",
        { class: "impact-exclusions" },
        h("h3", null, several ? "Not on these circuits" : "Not on this circuit"),
        h(
          "ul",
          null,
          exclusions.map((x) => exclusionItem(x, several)),
        ),
      ),
  ];
  const numbers = selected.map((n) => "#" + n).join(" + ");
  panel.show({
    heading: `If ${numbers} ${several ? "are" : "is"} off`,
    linkText: `Back to everything on ${numbers}`,
    content: list,
  });
}
