// The breaker impact panel and the device detail panel share one place: the right side on desktop, a bottom
// sheet on phones. The one opened last is on top, and a button in it leads back to the other.
import { h, isFreeEscape, q } from "./dom.js";

const open = []; // open panels, the visible one last

export const isPhone = () => matchMedia("(max-width: 700px)").matches;

/** Show only the top panel, with a way to the one under it. */
function layout() {
  const under = open.at(-2);
  open.forEach((p, i) => (p.root.hidden = i < open.length - 1));
  if (!open.length) return;
  const { back } = open.at(-1);
  back.hidden = !under;
  back.textContent = under ? under.linkText : "";
}

function toTop(panel) {
  if (open.includes(panel)) open.splice(open.indexOf(panel), 1);
  open.push(panel);
  layout();
}

/**
 * A panel in the shared place. `id` is its <aside>, `noun` what the hide button hides ("list"), and `onClose`
 * runs when the user closes it.
 */
export function sidePanel(id, { noun, onClose }) {
  const root = q(id);
  const panel = { root, back: null, linkText: "", opener: null, show, remove, openedBy };
  let title, body, collapse;

  /** Another panel may have been opened from a button in here that is about to go away. */
  function release(heir) {
    for (const p of open) if (p !== panel && root.contains(p.opener)) p.opener = heir;
  }

  function setCollapsed(collapsed) {
    root.classList.toggle("collapsed", collapsed);
    collapse.textContent = `${collapsed ? "Show" : "Hide"} ${noun}`;
    collapse.setAttribute("aria-expanded", String(!collapsed));
  }

  /** Fill the panel and put it on top. `linkText` labels the button that leads here from the other panel. */
  function show({ heading, linkText, content }) {
    release(panel.opener);
    title = h("h2", { id: id + "-title", tabindex: -1 }, heading);
    body = h("div", { id: id + "-body", class: "panel-body" }, content);
    collapse = h("button", { type: "button", "aria-controls": body.id });
    collapse.onclick = () => setCollapsed(!root.classList.contains("collapsed"));
    const close = h("button", { type: "button" }, "Close");
    close.onclick = panel.close;
    panel.back = h("button", { type: "button", class: "panel-back" });
    panel.back.onclick = () => {
      const under = open.at(-2);
      toTop(under);
      under.focus();
    };
    panel.linkText = linkText;
    root.setAttribute("aria-labelledby", title.id);
    root.replaceChildren(h("div", { class: "panel-head" }, title, collapse, close), panel.back, body);
    setCollapsed(false);
    toTop(panel);
  }

  /** Keyboard users land in the panel; mouse users keep their place. */
  function openedBy(element, moveFocus) {
    if (element?.isConnected && !root.contains(element)) panel.opener = element;
    if (moveFocus) panel.focus();
  }

  /** Take the panel away without moving focus. */
  function remove() {
    if (!open.includes(panel)) return;
    release(panel.opener);
    open.splice(open.indexOf(panel), 1);
    panel.opener = null;
    root.hidden = true;
    root.replaceChildren();
    layout();
  }

  panel.focus = () => title.focus({ preventScroll: true });
  panel.close = () => {
    const { opener } = panel;
    remove();
    onClose();
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
    else open.at(-1)?.focus();
  };

  // Following a link to something this panel would cover makes way for it.
  root.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || /^#\d+$/.test(a.textContent.trim())) return; // "#N" links open the impact panel instead
    const target = q(a.hash.slice(1))?.getBoundingClientRect();
    const own = root.getBoundingClientRect();
    if (isPhone() || (target && target.right > own.left && target.left < own.right)) setCollapsed(true);
  });
  return panel;
}

/** Escape closes the top panel. Call after initLinkedControls, which gets the key first. */
export function initSidePanels() {
  document.addEventListener("keydown", (e) => {
    if (!isFreeEscape(e) || !open.length) return;
    e.preventDefault();
    open.at(-1).close();
  });
}
