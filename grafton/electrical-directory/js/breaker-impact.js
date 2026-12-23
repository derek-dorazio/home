// Simulates breakers being off: highlights everything with a matching data-impact and opens the impact panel.
// Dispatches "breaker-selection" on window with the selected breaker numbers.
import { h, q } from "./dom.js";
import { renderImpactPanel } from "./impact-panel.js";
import { sidePanel } from "./side-panels.js";

/** Returns a function that reapplies the highlighting, for use after rendering new elements. */
export function initBreakerImpact(data) {
  const toggle = q("multi-toggle");
  // The same switch inside the panel, for when the page is scrolled away from the first one.
  const inPanel = h("button", { type: "button", class: "multi-in-panel" });
  const active = new Set();
  const panel = sidePanel("impact-panel", { noun: "list", onClose: clear, keepVisible: true });
  let multi = false;

  function highlight() {
    document
      .querySelectorAll(".impact-active,.impact-card")
      .forEach((x) => x.classList.remove("impact-active", "impact-card"));
    document
      .querySelectorAll("[data-breaker-select]")
      .forEach((x) => x.setAttribute("aria-pressed", "false"));
    document.querySelectorAll("[data-impact]").forEach((x) => {
      if (x.dataset.impact.split(" ").some((n) => active.has(n))) {
        x.classList.add("impact-active");
        if (x.dataset.breakerSelect) x.setAttribute("aria-pressed", "true");
      }
    });
    for (const n of active) q("b" + n)?.classList.add("impact-card");
  }

  function update() {
    highlight();
    window.dispatchEvent(new CustomEvent("breaker-selection", { detail: [...active] }));
    renderImpactPanel(data, [...active], panel, inPanel);
  }

  function clear() {
    active.clear();
    update();
  }

  function open(n) {
    if (!multi) active.clear();
    active.add(n);
    update();
  }

  /** Adding more breakers from the keyboard keeps focus put. */
  function opened(element, byKeyboard) {
    if (active.size) panel.openedBy(element, byKeyboard && !multi);
  }

  function choose(cell, byKeyboard) {
    const n = cell.dataset.breakerSelect;
    if (active.has(n)) {
      active.delete(n);
      update();
    } else open(n);
    opened(cell, byKeyboard);
  }

  function label() {
    const text = "Multi-breaker selection: " + (multi ? "on" : "off");
    for (const b of [toggle, inPanel]) {
      b.textContent = text;
      b.setAttribute("aria-pressed", String(multi));
    }
  }

  function switchMulti() {
    multi = !multi;
    label();
    if (!multi && active.size > 1) panel.close();
  }
  toggle.onclick = inPanel.onclick = switchMulti;
  label();

  document.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-breaker-select]");
    if (cell) {
      e.preventDefault();
      choose(cell, e.detail === 0 && e.isTrusted);
      return;
    }
    // "Show everything on #N" buttons act like "#N" links.
    const show = e.target.closest("[data-breaker-open]");
    if (show) {
      open(show.dataset.breakerOpen);
      opened(show, e.detail === 0 && e.isTrusted);
      return;
    }
    // Every plain "#N" link opens the panel. Links with other text go to the circuit card.
    const a = e.target.closest('a[href^="#b"]');
    const n = a?.getAttribute("href").match(/^#b(\d+)$/)?.[1];
    if (!n || !/^#\d+$/.test(a.textContent.trim())) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(n);
    opened(a, e.detail === 0 && e.isTrusted);
  });
  document.addEventListener("keydown", (e) => {
    if (["Enter", " "].includes(e.key) && e.target.matches("[data-breaker-select]")) {
      e.preventDefault();
      choose(e.target, true);
    }
  });
  return highlight;
}
