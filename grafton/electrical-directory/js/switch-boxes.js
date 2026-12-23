// Switch box directory. A box's index in switch_box_groups is its stable ID (#gangN, box-N photo folders).
import { breakerNumbers, h, join, link, q } from "./dom.js";
import { deviceDrawing } from "./icons.js";
import { FLOORS, isWireless, upstreamFeeder } from "./impact-data.js";

function slot(box, f, boxId, slotId, data) {
  const control = f.control || "Wired switch (type not verified)";
  const breakers = breakerNumbers(f.breaker);
  // An unverified feed still highlights, but as tentative (dashed): with the load it controls, or with the
  // feeder upstream of the pool house.
  const feeder = upstreamFeeder(data, box.floor, f.breaker);
  const tentative = breakers.length ? [] : [...breakerNumbers(f.load_breaker), ...(feeder ? [feeder] : [])];
  const linked = data.highlight_groups.flatMap((g, i) =>
    g.members.some((m) => m.box === boxId && m.slot === slotId) ? [i] : [],
  );
  const interactive = linked.length
    ? { "data-control-group": linked.join(" "), role: "button", tabindex: 0, "aria-pressed": "false" }
    : {};
  return h(
    "div",
    {
      id: `control-${boxId}-${slotId}`,
      class: "slot" + (breakers.length ? "" : " unknown") + (isWireless(f) ? " wireless" : ""),
      "data-impact": [...breakers, ...tentative].join(" "),
      "data-tentative": tentative.length ? "true" : null,
      ...interactive,
    },
    deviceDrawing(control),
    h("small", null, f.position || `${slotId + 1} · ${box.order_verified ? "LTR" : "order TBD"}`),
    h(
      "b",
      null,
      breakers.length
        ? join(
            breakers.map((n) => link("#" + n, "b" + n)),
            " / ",
          )
        : "?",
    ),
    h("span", null, f.description),
    h("small", null, control),
  );
}

function gallery(photos) {
  if (!photos?.length) return null;
  return h(
    "div",
    { class: "photo-gallery" },
    h("h4", null, "Installation photographs"),
    h(
      "div",
      { class: "photo-grid" },
      photos.map(({ path, label }) =>
        h(
          "figure",
          null,
          h(
            "a",
            { class: "photo-open", "data-caption": label, href: path },
            h("img", { alt: label, loading: "lazy", src: path }),
          ),
          h("figcaption", null, label),
        ),
      ),
    ),
  );
}

function card(box, id, data) {
  const wired = box.functions.filter((f) => !isWireless(f));
  const known = [...new Set(wired.flatMap((f) => breakerNumbers(f.breaker)))].sort((a, b) => a - b);
  const loadOnly = [...new Set(box.functions.flatMap((f) => breakerNumbers(f.load_breaker)))];
  const anyUnknown = wired.some((f) => !breakerNumbers(f.breaker).length);
  return h(
    "article",
    { id: "gang" + id },
    h("h3", null, box.location),
    h(
      "p",
      null,
      `${box.floor} · Known wired loads: `,
      known.length
        ? join(
            known.map((n) => link("#" + n, "b" + n)),
            ", ",
          )
        : "Unknown",
    ),
    h("p", null, box.order_verified ? "Left-to-right confirmed" : "Order not fully verified"),
    loadOnly.length > 0 &&
      h(
        "p",
        null,
        "Controls a load on ",
        join(
          loadOnly.map((n) => link("#" + n, "b" + n)),
          ", ",
        ),
        " · switch feed unverified",
      ),
    box.order_note?.trim() && h("p", null, box.order_note.trim()),
    h(
      "div",
      { class: "gangslots" },
      box.functions.map((f, i) => slot(box, f, id, i, data)),
    ),
    box.notes && h("p", null, box.notes),
    h("button", { class: "locate-box", "data-locate": id }, "Locate on floor plan"),
    (known.length > 1 || anyUnknown) &&
      h("p", { class: "warn" }, "Multiple or unidentified circuits: verify every conductor before work."),
    gallery(box.photo_details),
  );
}

export function renderSwitchBoxes(data) {
  const boxes = data.switch_box_groups;
  const floors = [...new Set([...FLOORS, ...boxes.map((b) => b.floor)])];
  q("switch-boxes").replaceChildren(
    ...floors.flatMap((floor) => [
      h("h3", { class: "floorheading" }, floor),
      ...boxes.flatMap((b, i) => (b.floor === floor ? [card(b, i, data)] : [])),
    ]),
  );
}
