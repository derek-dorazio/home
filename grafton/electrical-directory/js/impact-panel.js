// The panel that lists everything affected by the selected breakers.
import { h, link, q } from "./dom.js";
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

function circuitSummary(c, collapse) {
  const certainty = circuitCertainty(c);
  const main = c.positions[0];
  // Not a bare "#N" link: this one goes to the circuit card instead of reopening the panel.
  const details = link("Circuit card", "b" + main);
  details.addEventListener("click", collapse);
  return h(
    "div",
    { class: "impact-circuit" },
    h("strong", null, `#${c.positions.join("/")} ${c.label} · ${ampsText(c)}`),
    " ",
    h("span", { class: "badge " + certainty.level }, certainty.text),
    " ",
    details,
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

/** Fill the panel for the selected breakers, or hide it when there are none. */
export function renderImpactPanel(data, selected, { onClose }) {
  const panel = q("impact-panel");
  panel.hidden = !selected.length;
  if (!selected.length) {
    panel.replaceChildren();
    return;
  }
  const { circuits, floors, labelOnly, suspected, exclusions } = affectedBy(data, selected);
  const several = selected.length > 1;
  const these = several ? "these circuits" : "this circuit";
  const tags = (breakers) =>
    several && h("small", { class: "impact-tag" }, ` ${breakers.map((n) => "#" + n).join(" ")}`);

  const collapse = h("button", { type: "button", "aria-expanded": "true", "aria-controls": "impact-list" });
  const setCollapsed = (collapsed) => {
    panel.classList.toggle("collapsed", collapsed);
    collapse.textContent = collapsed ? "Show list" : "Hide list";
    collapse.setAttribute("aria-expanded", String(!collapsed));
  };
  collapse.onclick = () => setCollapsed(!panel.classList.contains("collapsed"));
  // On a phone the panel covers the lower half of the screen, so make way for whatever was opened.
  const makeWay = () => {
    if (matchMedia("(max-width: 700px)").matches) setCollapsed(true);
  };
  const close = h("button", { type: "button" }, "Close");
  close.onclick = onClose;

  const list = h(
    "div",
    { id: "impact-list" },
    h(
      "p",
      { class: "impact-warning" },
      h("strong", null, "Verify absence of voltage on every conductor before work."),
      " This is a simulation from mapped data. Devices that aren't listed are not proven energized or safe.",
    ),
    circuits.map((c) => circuitSummary(c, makeWay)),
    selected.includes("16") &&
      h("p", null, "Indirect impact: home networking and connected devices may lose connectivity."),
    selected.includes("36") && h("p", null, "Pool feeder: everything on the pool subpanel is affected."),
    floors.length
      ? floors.map((f) => floorSection(f, tags))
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
  );
  list.addEventListener("click", (e) => {
    if (e.target.closest('a[href^="#gang"]')) makeWay();
  });

  panel.replaceChildren(
    h(
      "div",
      { class: "impact-head" },
      h(
        "h2",
        { id: "impact-title", tabindex: -1 },
        `If ${selected.map((n) => "#" + n).join(" + ")} ${several ? "are" : "is"} off`,
      ),
      collapse,
      close,
    ),
    list,
  );
  setCollapsed(false);
}
