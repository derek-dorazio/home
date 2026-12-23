// Taps on the floor plan. Markers are far smaller than a fingertip on a phone, so a tap selects the nearest one.
// When several are about as close, the user picks: the wrong device means the wrong breaker.
import { h, q } from "./dom.js";

const REACH = 22; // px around the tap, a 44 px target
const ABOUT_EQUAL = 8; // px

/**
 * Markers a tap could mean, nearest first: [] when none is in reach, and one when the choice is clear. Several
 * markers of one device (same `key`) count as one.
 */
export function markersNear(host, { clientX, clientY }, find, key) {
  // Zooming the whole page with two fingers makes markers bigger under the same fingertip.
  const scale = window.visualViewport?.scale ?? 1;
  const near = [...host.querySelectorAll("[data-marker]")]
    .filter((g) => g.style.display !== "none")
    .map((g) => {
      const r = g.querySelector(".hit").getBoundingClientRect();
      const px = Math.hypot(clientX - (r.left + r.right) / 2, clientY - (r.top + r.bottom) / 2) * scale;
      return { g, m: find(g.dataset.marker), px };
    })
    .filter(({ px }) => px <= REACH)
    .sort((a, b) => a.px - b.px);
  const seen = new Set();
  return near
    .filter(({ px }) => px <= near[0].px + ABOUT_EQUAL)
    .filter(({ m }) => !seen.has(key(m)) && seen.add(key(m)));
}

/** Ask which of several markers was meant. `describe` gives the breaker in a few words. */
export function askWhich(candidates, describe, choose) {
  const dialog = q("marker-picker");
  q("marker-choices").replaceChildren(
    ...candidates.map((c) => {
      const b = h("button", { type: "button" }, h("strong", null, c.m.label), h("span", null, describe(c.m)));
      b.onclick = () => {
        dialog.close();
        choose(c);
      };
      return h("li", null, b);
    }),
  );
  q("marker-cancel").onclick = () => dialog.close();
  dialog.showModal();
}
