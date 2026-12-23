// The photo dialog. Previous/next, the arrow keys and swiping page through the photos of one switch box.
import { q } from "./dom.js";

const SWIPE = 50; // px
const QUIET = 400; // ms before saying that a photo is loading
const SLOW = 10000; // ms before offering to try again

export function initPhotoViewer() {
  const dialog = q("photo-dialog");
  const image = q("photo-full");
  let photos = [];
  let index = 0;
  let timers = [];

  function say(text, retry = false) {
    q("photo-status").textContent = text;
    q("photo-retry").hidden = !retry;
  }
  function settled() {
    timers.forEach(clearTimeout);
    say("");
  }

  /** Browsers keep showing the old photo until the new one loads, so it is hidden meanwhile. */
  function load(href) {
    settled();
    image.style.visibility = "hidden";
    image.hidden = false;
    image.removeAttribute("src"); // so that trying again asks for the same photo again
    image.src = href;
    timers = [
      setTimeout(() => say("Loading photo…"), QUIET),
      setTimeout(() => say("This photo is taking a long time to load.", true), SLOW),
    ];
  }

  function show(i) {
    index = (i + photos.length) % photos.length;
    const { href, caption } = photos[index];
    load(href);
    image.alt = caption;
    q("photo-caption").textContent = caption;
    q("photo-count").textContent = `${index + 1} of ${photos.length}`;
    q("photo-original").href = href;
  }
  const step = (by) => photos.length > 1 && show(index + by);

  image.onload = () => {
    settled();
    image.style.visibility = "";
  };
  image.onerror = () => {
    settled();
    image.hidden = true;
    say("This photo could not be loaded. Check your connection.", true);
  };
  q("photo-retry").onclick = () => {
    load(photos[index].href);
    q("photo-close").focus(); // the button just went away
  };
  dialog.onclose = settled;
  q("photo-close").onclick = () => dialog.close();
  q("photo-previous").onclick = () => step(-1);
  q("photo-next").onclick = () => step(1);

  document.addEventListener("click", (e) => {
    const opened = e.target.closest(".photo-open");
    if (!opened) return;
    e.preventDefault();
    // Photos outside a switch box gallery (the architectural ones) open on their own.
    const links = [...(opened.closest(".photo-gallery")?.querySelectorAll(".photo-open") ?? [opened])];
    photos = links.map((a) => ({ href: a.href, caption: a.dataset.caption }));
    q("photo-nav").hidden = photos.length < 2;
    show(links.indexOf(opened));
    dialog.showModal();
  });

  document.addEventListener("keydown", (e) => {
    if (!dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  // Only watches the touch, so scrolling and pinch zoom keep working. A second finger, or moving around a
  // zoomed-in photo, is not a swipe.
  let start = null;
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  dialog.addEventListener(
    "touchstart",
    (e) => (start = e.touches.length === 1 && !zoomed() ? e.touches[0] : null),
    { passive: true },
  );
  dialog.addEventListener("touchcancel", () => (start = null));
  dialog.addEventListener("touchend", (e) => {
    if (!start || e.touches.length || zoomed()) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) >= SWIPE && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });
}
