// Simulates breakers being off by highlighting everything with a matching data-impact.
// Dispatches "breaker-selection" on window with the selected breaker numbers.
import { el, link, q } from "./dom.js";

/** Returns a function that reapplies the highlighting, for use after rendering new elements. */
export function initBreakerImpact() {
  const bar = q("impact-toolbar"),
    toggle = q("multi-toggle");
  let multi = false;
  const active = new Set();
  function render() {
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
    window.dispatchEvent(new CustomEvent("breaker-selection", { detail: [...active] }));
    bar.replaceChildren();
    bar.hidden = !active.size;
    if (!active.size) return;
    bar.append(
      el("strong", "Simulated off: " + [...active].map((n) => "#" + n).join(", ")),
      el(
        "p",
        "Blue = mapped affected load/control; dashed = tentative. Other loads are not proven energized or safe.",
      ),
    );
    for (const n of active) {
      const c = q("b" + n);
      if (c) c.classList.add("impact-card");
      bar.append(link(" #" + n + " details ", "b" + n));
    }
    if (active.has("16"))
      bar.append(el("p", "Indirect impact: home networking and connected devices may lose connectivity."));
    if (active.has("36")) bar.append(el("p", "Pool feeder: downstream pool subpanel affected."));
    let b = el("button", "Clear breaker selection");
    b.onclick = () => {
      active.clear();
      render();
    };
    bar.append(b);
  }
  function choose(n) {
    if (active.has(n)) active.delete(n);
    else {
      if (!multi) active.clear();
      active.add(n);
    }
    render();
  }
  toggle.onclick = () => {
    multi = !multi;
    toggle.textContent = "Multi-breaker selection: " + (multi ? "on" : "off");
    toggle.setAttribute("aria-pressed", String(multi));
    if (!multi && active.size > 1) {
      active.clear();
      render();
    }
  };
  document.addEventListener("click", (e) => {
    let t = e.target.closest("[data-breaker-select]");
    if (t) {
      e.preventDefault();
      choose(t.dataset.breakerSelect);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      active.clear();
      render();
    }
    if (["Enter", " "].includes(e.key) && e.target.matches("[data-breaker-select]")) {
      e.preventDefault();
      choose(e.target.dataset.breakerSelect);
    }
  });
  return render;
}
