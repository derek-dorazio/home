// The supporting sections at the end of the page are collapsed until something leads into them.
import { q } from "./dom.js";

/** Open every collapsed section around an element. */
function reveal(target) {
  for (let d = target?.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
}

const fromHash = () => reveal(q(decodeURIComponent(location.hash.slice(1))));

export function initSections() {
  // Before the browser follows the link, so that it scrolls to the right place.
  document.addEventListener("click", (e) => reveal(q(e.target.closest('a[href^="#"]')?.hash.slice(1))), true);
  window.addEventListener("hashchange", fromHash);
  fromHash();

  // Paper has no way to open them.
  let closed = [];
  window.addEventListener("beforeprint", () => {
    closed = [...document.querySelectorAll("details.support:not([open])")];
    for (const d of closed) d.open = true;
  });
  window.addEventListener("afterprint", () => {
    for (const d of closed) d.open = false;
  });
}
