// Simulates breakers being off: highlights everything with a matching data-impact and opens the impact panel.
// Dispatches "breaker-selection" on window with the selected breaker numbers.
import { isFreeEscape, q } from "./dom.js";
import { renderImpactPanel } from "./impact-panel.js";

/** Returns a function that reapplies the highlighting, for use after rendering new elements. */
export function initBreakerImpact(data) {
  const toggle = q("multi-toggle");
  const active = new Set();
  let multi = false;
  let opener = null;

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
    renderImpactPanel(data, [...active], { onClose: close });
  }

  function clear() {
    active.clear();
    update();
  }

  function close() {
    clear();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  function open(n) {
    if (!multi) active.clear();
    active.add(n);
    update();
  }

  /** Keyboard users land in the panel; mouse users keep their place. Adding more breakers keeps focus put. */
  function opened(element, byKeyboard) {
    if (!q("impact-panel").contains(element)) opener = element;
    if (byKeyboard && !multi && active.size)
      q("impact-panel").querySelector("h2").focus({ preventScroll: true });
  }

  function choose(cell, byKeyboard) {
    const n = cell.dataset.breakerSelect;
    if (active.has(n)) {
      active.delete(n);
      update();
    } else open(n);
    opened(cell, byKeyboard);
  }

  toggle.onclick = () => {
    multi = !multi;
    toggle.textContent = "Multi-breaker selection: " + (multi ? "on" : "off");
    toggle.setAttribute("aria-pressed", String(multi));
    if (!multi && active.size > 1) clear();
  };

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
    if (isFreeEscape(e) && active.size) close();
    if (["Enter", " "].includes(e.key) && e.target.matches("[data-breaker-select]")) {
      e.preventDefault();
      choose(e.target, true);
    }
  });
  return highlight;
}
