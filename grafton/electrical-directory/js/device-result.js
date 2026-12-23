// One device, switch box or circuit from the search index, with its breaker and how sure that is. Used by the
// search and by the list of a room's devices.
import { feedHeading } from "./device-breakers.js";
import { h } from "./dom.js";
import { circuitCertainty, circuitFor, isConfirmed } from "./impact-data.js";

/** What is known about the breaker, in one short line per fact. Never states more than the data does. */
function certainty(data, item) {
  const { feed, status, kind, foundBy } = item;
  const name = (n) => "#" + circuitFor(data, n).positions.join("/");
  if (foundBy === "note") return { level: "untested", text: "Only a note mentions it, not tested" };
  if (foundBy === "label")
    return { level: "partial", text: "Found by the circuit's label; see its list for the tested loads" };
  if (kind === "branch")
    return {
      level: item.pool.tentative ? "untested" : "confirmed",
      text: `${item.pool.load}. Fed by main ${name(feed.feeder)}`,
    };
  if (feed.labelOnly) return { level: "untested", text: "Panel label only, not tested" };
  if (feed.suspectedBreakers.length)
    return { level: "untested", text: `Suspected on ${feed.suspectedBreakers.map(name)}, not tested` };
  if (feed.loadBreakers.length)
    return {
      level: "untested",
      text: `Controls a load on ${feed.loadBreakers.map(name)}`,
    };
  if (feed.feeder)
    return {
      level: "untested",
      text: feed.poolGuess
        ? `Not tested. Fed by main ${name(feed.feeder)}`
        : `Downstream of main ${name(feed.feeder)}, branch unknown`,
    };
  if (!feed.breakers.length) return { level: "untested", text: "Not tested" };
  if (feed.feedUnverified)
    return { level: "partial", text: "On this circuit's list, not tested individually" };
  if (kind === "device" && !isConfirmed(status)) return { level: "partial", text: status };
  if (kind === "device")
    return feed.breakers.some((n) => circuitFor(data, n).amps_verified === false)
      ? { level: "partial", text: "Breaker confirmed, rating not verified" }
      : { level: "confirmed", text: status };
  // Switch boxes and circuits: how well the circuits were tested, not this box.
  const levels = feed.breakers.map((n) => circuitCertainty(circuitFor(data, n)));
  const worst = levels.find((l) => l.level === "untested") || levels[0];
  const part = feed.unknownSwitches.length ? "; part of this box unknown" : "";
  return { level: worst.level, text: `Circuit: ${worst.text}${part}` };
}

/** The breaker to show, worded as a mention when a tested circuit was only found by its label or a note. */
function resultHeading(data, { feed, kind, pool, foundBy }) {
  if (kind === "branch")
    return { level: pool.tentative ? "tentative" : "", heading: `Pool breaker ${pool.id}` };
  if (!foundBy) return feedHeading(data, feed, { amps: true });
  const { heading } = feedHeading(data, { ...feed, labelOnly: true });
  return {
    level: "tentative",
    heading: foundBy === "note" ? heading.replace("Panel label says", "Note on") : heading,
  };
}

/** A list item. `open(item, opener, moveFocus)` is called when the user selects it, if it is on the plan. */
export function resultItem(data, item, open) {
  const { feed } = item;
  const { heading, level } = resultHeading(data, item);
  const sure = certainty(data, item);
  const breakers = [...feed.breakers, ...feed.loadBreakers, ...feed.suspectedBreakers];
  if (feed.feeder && !breakers.includes(feed.feeder)) breakers.push(feed.feeder);
  const text = [
    h("span", { class: "search-title" }, item.title),
    h("span", { class: "search-place" }, item.place),
    h("span", { class: "search-breaker " + level }, heading),
    h("span", { class: "badge " + sure.level }, sure.text),
  ];
  let main;
  if (item.markers.length) {
    main = h("button", { type: "button", class: "search-open" }, text);
    main.onclick = (e) => open(item, main, e.detail === 0 && e.isTrusted);
  } else {
    const missing = item.kind === "device" && h("small", null, "Not on the floor plan");
    main = h("div", { class: "search-open", tabindex: -1 }, [...text, missing]);
  }
  const warnings = item.warning ? [item.warning] : [];
  const list = (numbers) => numbers.map((n) => "#" + n).join(" + ");
  for (const p of item.parts)
    warnings.push(
      `${p.name}: ${p.breakers.length ? "on " + list(p.breakers) : "breaker unknown, so it may stay live"}.`,
    );
  if (item.kind === "box") {
    // The same cases that the device details and the impact panel warn about.
    if (feed.breakers.length > 1 || feed.poolBreakers.length > 1)
      warnings.push("More than one breaker: turning off only one can leave part of this box live.");
    else if (feed.unknownSwitches.length)
      warnings.push(
        "Has a switch whose breaker is unknown: turning off only one can leave part of this box live.",
      );
    else if (feed.loadBreakers.length)
      warnings.push("The breaker feeding this switch is unknown, so it may stay live.");
  }
  const switchBreakers = (s) => (s.poolBreakers.length ? s.poolBreakers : s.breakers.map((n) => "#" + n));
  const switchLine = (s) => `${s.description} (${switchBreakers(s).join(" + ") || "breaker unknown"})`;
  return h(
    "li",
    null,
    main,
    item.switches.length > 0 &&
      h("p", { class: "search-switches" }, item.switches.map(switchLine).join(" · ")),
    item.foundBy === "note" && h("p", { class: "search-switches" }, `Note: ${item.note}`),
    item.gfiNote && h("p", { class: "search-switches" }, item.gfiNote),
    warnings.map((w) => h("p", { class: "warn" }, "⚠ " + w)),
    h(
      "div",
      { class: "search-actions" },
      breakers.map((n) =>
        h(
          "button",
          { type: "button", "data-breaker-open": circuitFor(data, n).positions[0] },
          `Show everything on #${circuitFor(data, n).positions.join("/")}`,
        ),
      ),
    ),
  );
}
