// Printing, or saving as PDF: the choice between the short version and the full page, the short version's circuit
// list, and the version and date on paper. Only CSS changes what is printed (print.css), so the page itself keeps
// its selection, open panel and floor.
import { h, q } from "./dom.js";
import { FLOORS, affectedBy, ampsText, circuitCertainty, partlyLiveBoxes, upstreamFeeder } from "./impact-data.js";

const LOAD_TYPES = [
  ["switch", "Lights and switched loads"],
  ["plug", "Outlets"],
  ["appliance", "Appliances"],
];

const longDate = (date) => date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

const line = (title, names, className) =>
  names.length > 0 && h("p", { class: className }, h("strong", null, title + ": "), names.join("; "));

/** One switch box that can stay live with only this breaker off, with what else feeds it. */
function liveBox({ location, off, others, unknown }) {
  const feeds = [...others.map((n) => "#" + n), ...(unknown ? ["a switch whose breaker is unknown"] : [])];
  return `${location} (${off.length ? "also " : ""}${feeds.join(", ")})`;
}

function circuitRow(data, circuit) {
  const main = String(circuit.positions[0]);
  const isFeeder = circuit.positions[0] === data.pool_subpanel.feeder[0];
  const certainty = circuitCertainty(circuit);
  const { floors, suspected } = affectedBy(data, [main]);
  const labels = (list) => list.map((x) => `${x.label} (${x.floor.toLowerCase()})`);
  // Listed on the circuit, but not tested one by one. The pool branches have their own table.
  const untested = floors.flatMap((f) =>
    f.rooms.flatMap((r) =>
      r.loads
        .filter((l) => l.tentative && l.type !== "branch")
        .map((l) => `${l.label} (${isFeeder ? l.note : r.room})`),
    ),
  );
  const loads = LOAD_TYPES.map(([type, title]) => line(title, circuit.display_groups?.[type] || []));
  return h(
    "tr",
    { class: certainty.level },
    h("th", { scope: "row" }, "#" + circuit.positions.join("/"), h("small", null, ampsText(circuit))),
    h("td", null, h("b", null, circuit.label), h("span", { class: "print-certainty" }, certainty.text)),
    h(
      "td",
      null,
      loads,
      isFeeder && h("p", null, "Everything on the pool subpanel. Individual branch loads are not fully verified."),
      !isFeeder && !loads.some(Boolean) && h("p", { class: "print-untested" }, "No tested loads recorded."),
      line(isFeeder ? "Pool breaker not confirmed" : "Not tested individually", untested, "print-untested"),
      line("Suspected, not tested", labels(suspected), "print-untested"),
      line(
        `⚠ Switch boxes that can stay live with only #${circuit.positions.join("/")} off`,
        partlyLiveBoxes(data, [main]).map(liveBox),
      ),
      circuit.warning && h("p", null, h("strong", null, "⚠ "), circuit.warning),
    ),
  );
}

/** Which version this is and when it was printed. The date is filled in just before printing. */
const stamp = (data) => [
  `Version ${data.version} · data updated ${longDate(new Date(data.updated + "T00:00"))} · printed `,
  h("span", { class: "print-date" }),
];

/**
 * Everything whose breaker nobody has found, by floor. The pool branches have their own table, and outlets and
 * appliances in the pool house are in the row of the main breaker that feeds it.
 */
function unknownList(data) {
  const names = (floor) => [
    ...data.devices
      .filter((d) => d.floor === floor && d.breaker == null)
      .filter((d) => d.type === "switch" || !upstreamFeeder(data, floor, d.breaker))
      .map((d) => d.label + (d.suspected_breaker ? ` (#${d.suspected_breaker} suspected)` : "")),
    // A switch whose load is known but not its own feed
    ...data.switch_box_groups
      .filter((b) => b.floor === floor && b.functions.some((f) => f.feed_unverified))
      .map((b) => `${b.location} (switch)`),
  ];
  return FLOORS.map((floor) => line(floor, names(floor), "print-floor")).filter(Boolean);
}

function renderPrintList(data) {
  q("print-list").replaceChildren(
    h(
      "table",
      null,
      // Browsers repeat the table head on every page.
      h(
        "thead",
        null,
        h(
          "tr",
          null,
          h(
            "td",
            { colspan: 3 },
            h("strong", null, "Verify absence of voltage on every conductor before work. "),
            stamp(data),
          ),
        ),
        h("tr", null, h("th", null, "Breaker"), h("th", null, "Circuit"), h("th", null, "What it feeds")),
      ),
      h(
        "tbody",
        null,
        [...data.circuits]
          .sort((a, b) => a.positions[0] - b.positions[0])
          .map((c) => circuitRow(data, c)),
      ),
    ),
  );
  const unknown = unknownList(data);
  q("print-unknown").replaceChildren(...unknown);
  q("print-unknown").previousElementSibling.hidden = !unknown.length;
}

export function initPrint(data) {
  q("print-stamp").replaceChildren(...stamp(data));
  renderPrintList(data);

  const setDate = () => {
    for (const x of document.querySelectorAll(".print-date")) x.textContent = longDate(new Date());
  };
  setDate();
  window.addEventListener("beforeprint", setDate);

  // Phones can report that printing is over while the preview is still being made. So the short version stays
  // chosen until the page is used again, and the browser's own print command then gives the full page.
  const setShort = (on) => document.body.classList.toggle("print-short", on);
  for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => setShort(false), true);

  const dialog = q("print-dialog");
  const choose = (short) => () => {
    dialog.close();
    setShort(short);
    window.print();
  };
  q("print-open").onclick = () => dialog.showModal();
  q("print-short").onclick = choose(true);
  q("print-full").onclick = choose(false);
  q("print-cancel").onclick = () => dialog.close();
}
