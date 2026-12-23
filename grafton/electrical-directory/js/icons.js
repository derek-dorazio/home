import { h, svgFrom } from "./dom.js";

const ICONS = {
  lighting: '<rect height="20" rx="3" width="14" x="5" y="2"/><path d="M9 8h6v8H9z M9 12h6"/>',
  outlets: '<rect height="18" rx="4" width="16" x="4" y="3"/><path d="M9 7v5m6-5v5m-3 4v2"/>',
  appliance:
    '<rect height="18" rx="3" width="18" x="3" y="3"/><circle cx="12" cy="14" r="4"/><path d="M6 6h2m3 0h2"/>',
  hvac: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
  specialty: '<path d="m12 2 10 10-10 10L2 12z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z" fill="currentColor" stroke="none"/>',
};

/** Icon by name, or null when there is none (mixed-use circuits). */
export function icon(name, extraClass) {
  if (!ICONS[name]) return null;
  return h(
    "span",
    { class: "ico" + (extraClass ? " " + extraClass : "") },
    svgFrom(`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`),
  );
}

const face = (x, width) =>
  `<rect fill="#f6f7f8" height="64" rx="2" stroke="#b9bfc6" width="${width}" x="${x}" y="12"/>`;
const slider =
  face(12, 26) +
  '<path d="M41 16v56" stroke="#a5aab0" stroke-width="2"/>' +
  '<rect fill="#fff" height="11" rx="1" stroke="#9ca3af" width="6" x="38" y="33"/>';
const picoButton = (y) =>
  `<rect fill="#e9edf2" height="11" rx="2" stroke="#aab3bd" width="26" x="14" y="${y}"/>`;

// First match on the control description wins. Purely illustrative, never evidence of what's installed.
const DEVICE_DRAWINGS = [
  [/pico/i, [13, 29, 45, 61].map(picoButton).join("")],
  [/smart dimmer/i, slider + '<path d="M41 49v18" stroke="#3986bb" stroke-width="2"/>'],
  [/dimmer|diva/i, slider],
  [/companion/i, face(13, 28) + '<path d="M14 44h26" stroke="#aaa"/>'],
  [
    /wemo/i,
    '<rect fill="#f6f7f8" height="64" rx="3" stroke="#bbb" width="30" x="12" y="12"/>' +
      '<circle cx="27" cy="62" fill="none" r="5" stroke="#3986bb"/>',
  ],
  [
    /rotary/i,
    '<circle cx="27" cy="44" fill="#eee" r="14" stroke="#aaa"/><path d="M27 32v10" stroke="#777" stroke-width="2"/>',
  ],
  [/unused/i, face(13, 28) + '<path d="M19 35l16 18m0-18L19 53" stroke="#aaa"/>'],
  [
    /pull chain/i,
    '<circle cx="27" cy="25" fill="#eee" r="9" stroke="#aaa"/><path d="M27 34v36" stroke="#888" stroke-dasharray="2 2"/>',
  ],
];

/** Illustration of a wall control, chosen from its description. */
export function deviceDrawing(control) {
  const match = DEVICE_DRAWINGS.find(([pattern]) => pattern.test(control));
  return svgFrom(
    '<svg aria-hidden="true" class="device-drawing" viewBox="0 0 54 88">' +
      '<rect fill="#e5e7eb" height="84" rx="5" stroke="#a1a1aa" width="50" x="2" y="2"/>' +
      '<rect fill="#fff" height="72" rx="3" stroke="#b8bec5" width="38" x="8" y="8"/>' +
      (match ? match[1] : face(13, 28)) +
      "</svg>",
  );
}
