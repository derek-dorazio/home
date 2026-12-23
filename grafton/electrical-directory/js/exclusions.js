// Devices that are not on a circuit, worded the same on the circuit cards and in the impact panel. Items are
// { description, actual, sharedBox, from }, with `from` (a breaker number) only when several circuits are listed.
import { h, link } from "./dom.js";

const target = (x) => (x.actual ? [" → ", link("#" + x.actual, "b" + x.actual)] : " · breaker unknown");

/** Red warnings for devices on another breaker whose switch box is shared with this circuit. */
export function sharedBoxWarnings(items) {
  return items
    .filter((x) => x.sharedBox)
    .map((x) =>
      h(
        "p",
        { class: "warn" },
        `⚠ Switch box shared with ${x.from ? "#" + x.from : "this circuit"}: ${x.description}`,
        ...[target(x)].flat(),
        ". Turning off only one can leave part of the box live.",
      ),
    );
}

/** Neutral pointers to where the other excluded devices are. `level` is the heading element. */
export function exclusionList(items, level) {
  const others = items.filter((x) => !x.sharedBox);
  if (!others.length) return null;
  return h(
    "section",
    { class: "excluded" },
    h(level, null, others[0].from ? "Not on these circuits" : "Not on this circuit"),
    h(
      "ul",
      null,
      others.map((x) => h("li", null, x.description, x.from && ` (not on #${x.from})`, target(x))),
    ),
  );
}
