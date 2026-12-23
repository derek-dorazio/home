// The search at the top of the page: which breaker is this device on?
import { resultItem } from "./device-result.js";
import { h, isFreeEscape, q } from "./dom.js";
import { search } from "./search-index.js";
import { isSheet } from "./side-panels.js";

const FIRST = 12; // results per group before "Show all"

/** `openOnPlan(item, opener, moveFocus)` shows a device on the floor plan with its details. */
export function initSearch(data, index, openOnPlan) {
  const input = q("search-input");
  const results = q("search-results");
  const status = q("search-status");
  const box = q("search");
  const open = (item, opener, moveFocus) => openOnPlan(item, opener, moveFocus);

  function group(title, items) {
    if (!items.length) return null;
    const list = h(
      "ul",
      { class: "results" },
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
      status.classList.remove("corrected");
      return;
    }
    const { devices, boxes, circuits } = found;
    const count = devices.length + boxes.length + circuits.length;
    const list = (words) => words.map((w) => `“${w}”`).join(" or ");
    const instead = found.corrected.length
      ? `Nothing matches ${list(found.corrected.map((c) => c.typed))}. Showing results for ${list(found.corrected.map((c) => c.used))} instead: `
      : "";
    status.classList.toggle("corrected", count > 0 && instead !== "");
    status.textContent = count
      ? `${instead}${count} result${count === 1 ? "" : "s"}`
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
    if (isSheet() || innerHeight < 500) (innerHeight < 300 ? input : box).scrollIntoView({ block: "start" });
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
