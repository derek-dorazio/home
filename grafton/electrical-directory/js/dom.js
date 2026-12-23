// Small DOM helpers shared by every module.
export const q = (id) => document.getElementById(id);

/** Element with optional text content. */
export function el(tag, text) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  return e;
}

/** Element with attributes and children. null/undefined/false attributes and children are skipped. */
export function h(tag, attrs, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...children.flat().filter((c) => c != null && c !== false));
  return e;
}

/** Link to an element on this page. */
export function link(text, id) {
  return h("a", { href: "#" + id }, text);
}

/** Interleave a separator between nodes: join([a, b], ", ") -> [a, ", ", b]. */
export const join = (nodes, sep) => nodes.flatMap((n, i) => (i ? [sep, n] : [n]));

/** Element built from a constant SVG string. Never pass data through this. */
export function svgFrom(markup) {
  const t = document.createElement("template");
  t.innerHTML = markup;
  return t.content.firstElementChild;
}

export function setOptions(select, values) {
  select.replaceChildren(...values.map((v) => el("option", v)));
}

export function downloadJson(name, value) {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * True when this Escape press is still unclaimed, so that one press closes one layer: photo dialog, then
 * linked-controls highlight, then the side panel on top. A handler that closes something calls preventDefault().
 * The browser closes an open dialog itself, and a held-down key counts once.
 */
export const isFreeEscape = (e) =>
  e.key === "Escape" && !e.repeat && !e.defaultPrevented && !document.querySelector("dialog[open]");

/** Breaker numbers in a value such as 12, "12 + 13" or null, as strings. */
export const breakerNumbers = (value) => String(value ?? "").match(/\d+/g) || [];
