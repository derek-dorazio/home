// The search at the top of the page: which breaker is this device on?
import { h, isFreeEscape, q } from "./dom.js";
import { feedHeading } from "./device-breakers.js";
import { circuitCertainty, circuitFor } from "./impact-data.js";
import { buildIndex, search } from "./search-index.js";
import { isPhone } from "./side-panels.js";

const FIRST = 12; // results per group before "Show all"

/** What is known about the breaker, in one short line per fact. Never states more than the data does. */
function certainty(data, item) {
  const { feed, status, kind, foundBy } = item;
  const name = (n) => "#" + circuitFor(data, n).positions.join("/");
  if (foundBy === "note") return { level: "untested", text: "Only a note mentions it, not tested" };
  if (foundBy === "label")
    return { level: "partial", text: "Found by the circuit's label; see its list for the tested loads" };
  if (kind === "branch") return { level: "untested", text: `${status}. Fed by main ${name(feed.feeder)}` };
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
      text: `Downstream of main ${name(feed.feeder)}, branch unknown`,
    };
  if (!feed.breakers.length) return { level: "untested", text: "Needs testing" };
  if (feed.feedUnverified)
    return { level: "partial", text: "On this circuit's list, not tested individually" };
  if (kind === "device" && status !== "Confirmed") return { level: "partial", text: status };
  if (kind === "device")
    return feed.breakers.some((n) => circuitFor(data, n).amps_verified === false)
      ? { level: "partial", text: "Breaker confirmed, rating not verified" }
      : { level: "confirmed", text: "Confirmed" };
  // Switch boxes and circuits: how well the circuits were tested, not this box.
  const levels = feed.breakers.map((n) => circuitCertainty(circuitFor(data, n)));
  const worst = levels.find((l) => l.level === "untested") || levels[0];
  const part = feed.unknownSwitches.length ? "; part of this box unknown" : "";
  return { level: worst.level, text: `Circuit: ${worst.text}${part}` };
}

/** The breaker to show, worded as a mention when a tested circuit was only found by its label or a note. */
function resultHeading(data, { feed, kind, branch, foundBy }) {
  if (kind === "branch") return { level: "tentative", heading: `Pool subpanel ${branch}` };
  if (!foundBy) return feedHeading(data, feed, { amps: true });
  const { heading } = feedHeading(data, { ...feed, labelOnly: true });
  return {
    level: "tentative",
    heading: foundBy === "note" ? heading.replace("Panel label says", "Note on") : heading,
  };
}

function resultItem(data, item, open) {
  const { feed } = item;
  const { heading, level } = resultHeading(data, item);
  const sure = certainty(data, item);
  const breakers = [...feed.breakers, ...feed.loadBreakers, ...feed.suspectedBreakers];
  if (feed.feeder) breakers.push(feed.feeder);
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
  const warnings = [];
  const list = (numbers) => numbers.map((n) => "#" + n).join(" + ");
  for (const p of item.parts)
    warnings.push(
      `${p.name}: ${p.breakers.length ? "on " + list(p.breakers) : "breaker unknown, so it may stay live"}.`,
    );
  if (item.kind === "box") {
    // The same cases that the device details and the impact panel warn about.
    if (feed.breakers.length > 1)
      warnings.push("More than one breaker: turning off only one can leave part of this box live.");
    else if (feed.unknownSwitches.length)
      warnings.push(
        "Has a switch whose breaker is unknown: turning off only one can leave part of this box live.",
      );
    else if (feed.loadBreakers.length)
      warnings.push("The breaker feeding this switch is unknown, so it may stay live.");
  }
  const switchLine = (s) =>
    `${s.description} (${s.breakers.length ? s.breakers.map((n) => "#" + n).join(" + ") : "breaker unknown"})`;
  return h(
    "li",
    null,
    main,
    item.switches.length > 0 &&
      h("p", { class: "search-switches" }, item.switches.map(switchLine).join(" · ")),
    item.foundBy === "note" && h("p", { class: "search-switches" }, `Note: ${item.note}`),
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

/** `openOnPlan(floor, markerIds, opener, moveFocus)` shows a device on the floor plan with its details. */
export function initSearch(data, openOnPlan) {
  const index = buildIndex(data);
  const input = q("search-input");
  const results = q("search-results");
  const status = q("search-status");
  const box = q("search");
  const open = (item, opener, moveFocus) => openOnPlan(item.floor, item.markers, opener, moveFocus);

  function group(title, items) {
    if (!items.length) return null;
    const list = h(
      "ul",
      null,
      items.slice(0, FIRST).map((x) => resultItem(data, x, open)),
    );
    const more = items.length > FIRST && h("button", { type: "button" }, `Show all ${items.length}`);
    if (more)
      more.onclick = () => {
        const added = items.slice(FIRST).map((x) => resultItem(data, x, open));
        list.append(...added);
        more.remove();
        added[0].querySelector(".search-open").focus();
      };
    return h("section", null, h("h3", null, title), list, more);
  }

  function update() {
    const found = search(index, input.value);
    results.replaceChildren();
    results.hidden = !found;
    if (!found) {
      status.textContent = "";
      return;
    }
    const { devices, boxes, circuits } = found;
    const count = devices.length + boxes.length + circuits.length;
    const instead = found.corrected.length ? ` for “${found.corrected.join(" ")}”` : "";
    status.textContent = count
      ? `${count} result${count === 1 ? "" : "s"}${instead}`
      : `Nothing matches “${input.value.trim()}”. Try fewer or simpler words, a room, or a breaker number such as #14. A device that isn't found may not be mapped yet, so test before you rely on a breaker.`;
    const groups = [group("Devices", devices), group("Switch boxes", boxes)];
    const panel = group("Main panel and pool subpanel", circuits);
    results.append(...(found.byNumber ? [panel, ...groups] : [...groups, panel]).filter(Boolean));
  }

  /** Move between the input and the results; every result has one stop. */
  function move(by) {
    const stops = [input, ...results.querySelectorAll(".search-open")];
    const here = stops.findIndex(
      (s) => s === document.activeElement || s.closest("li")?.contains(document.activeElement),
    );
    stops[Math.min(stops.length - 1, Math.max(0, here + by))]?.focus();
  }

  input.oninput = update;
  // Leaves the most room for results above an on-screen keyboard.
  input.onfocus = () => {
    if (isPhone() || innerHeight < 500) (innerHeight < 300 ? input : box).scrollIntoView({ block: "start" });
  };
  box.addEventListener("keydown", (e) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key] ?? (e.key === "Enter" && e.target === input ? 1 : 0);
    if (!by || e.isComposing) return;
    e.preventDefault();
    move(by);
  });
  // After the side panels, so an open panel closes first.
  document.addEventListener("keydown", (e) => {
    if (!isFreeEscape(e) || !box.contains(document.activeElement)) return;
    e.preventDefault();
    if (document.activeElement === input) {
      input.value = "";
      update();
    } else input.focus();
  });
  update(); // the browser may have kept a query from before a reload
}
