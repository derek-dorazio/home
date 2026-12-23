// What a circuit's list leaves open, worded the same on the circuit cards and in the impact panel: switch boxes
// that other breakers also feed, and devices that are on another breaker.
import { h, join, link } from "./dom.js";

const target = (x) => (x.actual ? [" → ", link("#" + x.actual, "b" + x.actual)] : " · breaker unknown");

/** Red warnings for switch boxes that can stay partly live. Takes the result of partlyLiveBoxes. */
export function partlyLiveWarnings(boxes) {
  return boxes.map(({ id, location, off, others, unknown }) =>
    h(
      "p",
      { class: "warn" },
      "⚠ ",
      link(location, "gang" + id),
      " switch box also has ",
      ...join(
        others.map((n) => link("#" + n, "b" + n)),
        " and ",
      ),
      others.length > 0 && unknown && " and ",
      unknown && "a switch whose breaker is unknown",
      `. Turning off only ${off.map((n) => "#" + n).join(" + ")} can leave part of the box live.`,
    ),
  );
}

/**
 * Neutral pointers to where excluded devices are. Items are { description, actual, from }, with `from` (a breaker
 * number) only when several circuits are listed. `level` is the heading element.
 */
export function exclusionList(items, level) {
  if (!items.length) return null;
  return h(
    "section",
    { class: "excluded" },
    h(level, null, items[0].from ? "Not on these circuits" : "Not on this circuit"),
    h(
      "ul",
      null,
      items.map((x) => h("li", null, x.description, x.from && ` (not on #${x.from})`, target(x))),
    ),
  );
}
