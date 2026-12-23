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

export function renderPoolSubpanel({ pool_subpanel: pool }) {
  const cells = pool.branches.map((b) =>
    h(
      "td",
      {
        "data-impact": pool.feeder[0],
        "data-tentative": "true",
        style: `background:${/^owner identified/i.test(b.status) ? "#eee6f5" : "#fff2cf"}`,
      },
      h("b", null, b.id),
      ` ${b.function}${b.amps ? ` (${b.amps}A)` : ""}`,
      h("br"),
      h("small", null, b.status),
    ),
  );
  const rows = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(h("tr", null, cells.slice(i, i + 2)));
  const unknownAmps = pool.branches.some((b) => !b.amps);
  q("pool-feeder").textContent =
    `Fed by main #${pool.feeder.join("/")} (${pool.amps}A).` +
    (unknownAmps ? " Branch amperages unknown." : "");
  q("pool-branches").replaceChildren(h("tbody", null, rows));
}
