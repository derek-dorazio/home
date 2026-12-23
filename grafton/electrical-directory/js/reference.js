// Multi-location table, wiring reference, outstanding investigations and layout notes.
import { breakerNumbers, el, h, q } from "./dom.js";

export function renderReference(data) {
  q("multi-location").replaceChildren(
    h(
      "tbody",
      null,
      h(
        "tr",
        null,
        ["Load", "Control locations", "Breaker"].map((t) => el("th", t)),
      ),
      data.control_relationships.map((r) =>
        h(
          "tr",
          { "data-impact": breakerNumbers(r.breaker).join(" ") || null },
          [r.load, r.locations, r.breaker ?? "?"].map((t) => el("td", t)),
        ),
      ),
    ),
  );
  const w = data.wiring_reference;
  q("kitchen-wiring").textContent =
    `Light junctions: ${w.kitchen_junction} (${w.source}). No conductor roles inferred from photographs.`;
  q("investigations").replaceChildren(...data.pending.map((t) => el("li", t)));
  q("layout-notes").replaceChildren(...data.spatial_notes.map((t) => el("li", t)));
}
