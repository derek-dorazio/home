// Warnings for switch boxes that other breakers also feed, the same on the circuit cards and in the impact panel.
import { h, join, link } from "./dom.js";

/** "a", "a and b", "a, b and c" */
const listed = (nodes) =>
  nodes.length < 2 ? nodes : [...join(nodes.slice(0, -1), ", "), " and ", nodes.at(-1)];

/** Red warnings for switch boxes that can stay live. Takes the result of partlyLiveBoxes. */
export function partlyLiveWarnings(boxes) {
  const names = (list) => list.map((n) => "#" + n).join(" + ");
  return boxes.map(({ id, location, off, reached, others, unknown }) => {
    const also = [
      ...others.map((n) => link("#" + n, "b" + n)),
      ...(unknown ? ["a switch whose breaker is unknown"] : []),
    ];
    let text;
    if (off.length)
      text = [
        " switch box also has ",
        ...listed(also),
        `. Turning off only ${names(off)} can leave part of the box live.`,
      ];
    else if (!others.length) text = [": the breaker feeding this switch is unknown, so it may stay live."];
    else
      text = [
        " switch box has ",
        ...listed(also),
        // An unknown switch could still be on the breaker that is off.
        unknown
          ? `. Turning off ${names(reached)} can leave part of the box live.`
          : `. Turning off ${names(reached)} does not turn off its wired switches.`,
      ];
    return h("p", { class: "warn" }, "⚠ ", link(location, "gang" + id), ...text);
  });
}
