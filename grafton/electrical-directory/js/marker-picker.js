// Taps on the floor plan. Markers are far smaller than a fingertip on a phone, so a tap selects the nearest one.
// When several are about as close, the user picks: the wrong device means the wrong breaker.
import { h, q } from "./dom.js";

const REACH = 22; // px around the tap, a 44 px target
const ABOUT_EQUAL = 8; // px
const FRESH = 1000; // ms between lifting the finger and the click it causes

/**
 * Remembers where a finger really touched. Browsers move the click of a tap onto something they think was meant,
 * so its own position and target can be a marker beside the finger. Returns a function that gives the position
 * behind a click, or null when no single finger tap caused it: a mouse, a pen, the keyboard, a screen reader, or
 * code. Each position is used once, and never after a scroll, a pinch or a cancelled touch.
 */
export function trackFinger() {
  const down = new Set();
  let tap = null;
  const listen = (type, handler) =>
    document.addEventListener(type, handler, { capture: true, passive: true });
  listen("pointerdown", (e) => {
    tap = null;
    if (e.pointerType !== "touch") return;
    if (e.isPrimary) down.clear(); // whatever was left from touches that ended unnoticed
    down.add(e.pointerId);
    if (down.size === 1) tap = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY, lifted: null };
  });
  listen("pointerup", (e) => {
    down.delete(e.pointerId);
    if (tap?.id === e.pointerId) tap.lifted = e.timeStamp;
  });
  listen("pointercancel", (e) => {
    down.delete(e.pointerId);
    tap = null;
  });
  return (click) => {
    const used = tap;
    tap = null;
    const caused = click.isTrusted && click.detail > 0 && used?.lifted != null;
    return caused && click.timeStamp - used.lifted < FRESH ? used : null;
  };
}

/**
 * Markers a tap at a finger position could mean, nearest first: [] when none is in reach, and one when the choice is clear. Several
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
      // Zoomed in, a marker can be bigger than a fingertip.
      return { g, m: find(g.dataset.marker), px, reach: Math.max(REACH, (r.width / 2) * scale) };
    })
    .filter(({ px, reach }) => px <= reach)
    .sort((a, b) => a.px - b.px);
  const seen = new Set();
  return near
    .filter(({ px }) => px <= near[0].px + ABOUT_EQUAL)
    .filter(({ m }) => !seen.has(key(m)) && seen.add(key(m)));
}

/** Ask which of several markers was meant. `describe` gives { kind, breaker } in a few words. */
export function askWhich(candidates, describe, choose) {
  const dialog = q("marker-picker");
  q("marker-choices").replaceChildren(
    ...candidates.map((c) => {
      const b = h(
        "button",
        { type: "button" },
        h("strong", null, c.m.label),
        h("small", null, describe(c.m).kind),
        h("span", null, describe(c.m).breaker),
      );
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
