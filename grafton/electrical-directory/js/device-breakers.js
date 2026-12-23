// The breaker heading shown first when a floor plan marker is selected.
import { h, join, link } from "./dom.js";
import { ampsText, circuitCertainty, circuitFor, deviceFeed } from "./impact-data.js";

const numbers = (c) => "#" + c.positions.join("/");

/** One circuit with its certainty. The badge describes the circuit's testing, not this device. */
function circuitRow(c, { amps, note }) {
  const certainty = circuitCertainty(c);
  const main = c.positions[0];
  return h(
    "div",
    { class: "device-circuit" },
    h("span", null, `Circuit ${numbers(c)}${amps ? ` · ${ampsText(c)}` : ""}: ${c.label}`),
    h("span", { class: "badge " + certainty.level }, certainty.text),
    note && h("small", null, note),
    h("button", { type: "button", "data-breaker-open": main }, `Show everything on ${numbers(c)}`),
    link("Circuit card", "b" + main),
  );
}

function feedBlock(data, feed, part) {
  const circuits = (list) => list.map((n) => circuitFor(data, n));
  const mapped = circuits(feed.breakers);
  let heading;
  let level = "";
  let notes = [];
  let rows = mapped.map((c, i) =>
    circuitRow(c, {
      amps: mapped.length > 1,
      note:
        feed.picoControlled.includes(feed.breakers[i]) &&
        `Controlled from here by a Pico (wireless). Whether ${numbers(c)} is also wired into this box is not recorded.`,
    }),
  );
  if (feed.labelOnly) {
    level = "tentative";
    heading = `Panel label says ${mapped.map((c) => `${numbers(c)} · ${ampsText(c)}`).join(", ")}`;
    notes = ["Not confirmed to be on this breaker."];
  } else if (mapped.length === 1) {
    heading = `Breaker ${numbers(mapped[0])} · ${ampsText(mapped[0])}`;
  } else if (mapped.length) {
    heading = `Breakers ${mapped.map(numbers).join(" + ")}`;
    notes = ["More than one breaker: turning off only one can leave part of this live."];
  } else {
    level = "unknown";
    heading = "Breaker unknown";
    if (feed.loadBreakers.length) {
      notes = ["This switch's own feed is unverified. The load it controls is on the circuit below."];
      rows = circuits(feed.loadBreakers).map((c) => circuitRow(c, { amps: true }));
    } else if (feed.suspectedBreakers.length) {
      notes = ["Suspected to be on the circuit below. Not confirmed by a test."];
      rows = circuits(feed.suspectedBreakers).map((c) => circuitRow(c, { amps: true }));
    } else if (feed.feeder) {
      notes = ["Fed through the pool subpanel, branch unknown. The main feeder upstream is below."];
      rows = circuits([feed.feeder]).map((c) => circuitRow(c, { amps: true }));
    }
  }
  if (feed.feedUnverified) notes.push("Mapped with this circuit; this device was not tested individually.");
  if (feed.controlUnverified) notes.push("The wall switch for this load has an unverified feed.");
  if (feed.unknownSwitches.length)
    notes.push(`Breaker unknown for part of this box: ${feed.unknownSwitches.join("; ")}.`);
  return h(
    "div",
    { class: "device-feed " + level },
    part && h("p", { class: "device-part" }, part),
    h("p", { class: "device-breaker" }, heading),
    notes.length > 0 && h("p", null, ...join(notes, " ")),
    rows,
  );
}

/** Breaker details for a marker, or for each control of a paired one (such as a fan and its light). */
export function deviceBreakers(data, floor, parts) {
  const feeds = parts.map((m) => deviceFeed(data, floor, m));
  const same = feeds.every((f) => JSON.stringify(f) === JSON.stringify(feeds[0]));
  const name = (m) => data.switch_box_groups[m.box].functions[m.slot].description;
  return h(
    "div",
    { class: "device-breakers" },
    same ? feedBlock(data, feeds[0]) : parts.map((m, i) => feedBlock(data, feeds[i], name(m))),
    h("p", { class: "device-verify" }, "Verify absence of voltage before work."),
  );
}
