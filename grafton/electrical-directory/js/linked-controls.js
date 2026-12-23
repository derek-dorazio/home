// Highlights every switch in a shared control group (three-way, four-way, Pico).
// Dispatches "linked-selection" on window with the selected group indexes.
import { el, link, q } from "./dom.js";

export function initLinkedControls({ highlight_groups: groups, switch_box_groups: boxes }) {
  const bar = q("linked-controls");
  function clear() {
    document.querySelectorAll(".linked-active").forEach((x) => {
      x.classList.remove("linked-active");
      if (x.matches(".slot")) x.setAttribute("aria-pressed", "false");
    });
    bar.hidden = true;
    window.dispatchEvent(new CustomEvent("linked-selection", { detail: [] }));
  }
  function show(id) {
    clear();
    const ids = String(id).split(" ");
    const members = [
      ...new Map(ids.flatMap((i) => groups[i].members).map((m) => [m.box + ":" + m.slot, m])).values(),
    ];
    const g = { name: ids.map((i) => groups[i].name).join(" / "), members };
    document.querySelectorAll("[data-control-group]").forEach((x) => {
      if (!x.dataset.controlGroup.split(" ").some((i) => ids.includes(i))) return;
      x.classList.add("linked-active");
      if (x.matches(".slot")) x.setAttribute("aria-pressed", "true");
    });
    bar.replaceChildren();
    const count = g.members.length;
    bar.append(el("strong", `${g.name} — ${count} linked control${count === 1 ? "" : "s"}`), el("br"));
    for (const m of g.members) {
      bar.append(link(boxes[m.box].location, `control-${m.box}-${m.slot}`));
    }
    const b = el("button", "Clear highlight");
    b.onclick = clear;
    bar.append(b);
    bar.hidden = false;
    window.dispatchEvent(new CustomEvent("linked-selection", { detail: ids }));
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-control-group]");
    if (!t || e.target.closest(".slot a")) return;
    show(t.dataset.controlGroup);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clear();
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".slot[data-control-group]")) {
      e.preventDefault();
      show(e.target.dataset.controlGroup);
    }
  });
}
