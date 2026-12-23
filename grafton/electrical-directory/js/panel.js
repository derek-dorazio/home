// Breaker panel grid and pool subpanel table.
import { h, link, q } from "./dom.js";
import { icon } from "./icons.js";
import { ampsText, circuitCertainty } from "./impact-data.js";

export const CATEGORY_COLORS = {
  mixed: "#64748b",
  lighting: "#39846e",
  outlets: "#b28a24",
  appliance: "#c37649",
  hvac: "#357da9",
  specialty: "#8766a8",
};

function cell(circuits, position) {
  const c = circuits.find((c) => c.positions.includes(position));
  if (!c) return h("td", null, `#${position}`);
  const main = c.positions[0];
  const color = CATEGORY_COLORS[c.category];
  const ico = icon(c.category);
  const certainty = circuitCertainty(c);
  return h(
    "td",
    {
      class: certainty.level,
      role: "button",
      tabindex: 0,
      "aria-pressed": "false",
      "data-breaker-select": main,
      "data-impact": main,
      style: `border-left:6px solid ${color};background:${color}20`,
    },
    link("#" + position, "b" + main),
    " ",
    ico && h("span", { class: "panelico", style: `color:${color}` }, ico),
    ` ${c.label} (${ampsText(c)})`,
    h("span", { class: "print-only print-certainty" }, certainty.text),
  );
}

export function renderPanel({ circuits }) {
  const last = Math.max(...circuits.flatMap((c) => c.positions));
  const rows = [];
  for (let n = 1; n <= last; n += 2) rows.push(h("tr", null, cell(circuits, n), cell(circuits, n + 1)));
  q("panel-grid").replaceChildren(h("tbody", null, rows));
}

/** Rating and type for display, such as "20A GFCI". */
const branchRating = (b) => [`${b.amps}A`, b.breaker_type].filter(Boolean).join(" ");

/** Laid out like the real panel: the lower half of the numbers on the left, the rest on the right. */
export function renderPoolSubpanel({ pool_subpanel: pool }) {
  const last = Math.max(...pool.branches.flatMap((b) => b.positions));
  const cell = (position) => {
    const b = pool.branches.find((x) => x.positions[0] === position);
    return (
      b &&
      h(
        "td",
        {
          rowspan: b.positions.length,
          "data-impact": pool.feeder[0],
          "data-tentative": b.tentative && "true",
          style: `background:${b.tentative ? "#fff2cf" : CATEGORY_COLORS.specialty + "20"}`,
        },
        h("b", null, b.id),
        ` ${branchRating(b)}`,
        h("br"),
        h("small", null, b.load),
      )
    );
  };
  const rows = [];
  for (let n = 1; n <= last / 2; n++) rows.push(h("tr", null, cell(n), cell(n + last / 2)));
  q("pool-feeder").textContent = `Fed by main #${pool.feeder.join("/")} (${pool.amps}A).`;
  q("pool-branches").replaceChildren(h("tbody", null, rows));
}
