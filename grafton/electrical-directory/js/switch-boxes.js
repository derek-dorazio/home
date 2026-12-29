// Switch box directory. A box's index in switch_box_groups is its stable ID (#gangN, box-N photo folders).
import { breakerNumbers, h, join, link, q } from "./dom.js";
import { deviceDrawing } from "./icons.js";
import { FLOORS, isWireless, tentativeBreakers, upstreamFeeder, wiredBreakers } from "./impact-data.js";

/** Where a switch is in its box, in the order somebody has checked. */
function position({ functions, order_verified: checked }, i) {
  const n = functions.length;
  if (n === 1) return "Single";
  if (!checked) return `${i + 1} · order not confirmed`;
  if (n > 3) return `${i + 1} of ${n} from left`;
  return i === 0 ? "Left" : i === n - 1 ? "Right" : "Middle";
}

function slot(box, f, boxId, slotId, data) {
  const { control } = f;
  const breakers = breakerNumbers(f.breaker);
  const tentative = tentativeBreakers(data, box.floor, f);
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
    h("small", null, f.position || position(box, slotId)),
    h(
      "b",
      null,
      breakers.length
        ? join(
            f.pool_breakers.length
              ? f.pool_breakers.map((p) => link(p, "pool"))
              : breakers.map((n) => link("#" + n, "b" + n)),
            " / ",
          )
        : "?",
    ),
    h("span", null, f.description),
    h("small", null, control),
  );
}

function figure({ path, label }, loading = "lazy") {
  return h(
    "figure",
    null,
    h(
      "a",
      { class: "photo-open", "data-caption": label, href: path },
      h("img", { alt: label, loading, src: path }),
    ),
    h("figcaption", null, label),
  );
}

/** The photos and wiring diagram of a box. They share a gallery, so the photo dialog pages from one to the other. */
function gallery({ photo_details: photos, wiring_diagram: diagram }) {
  if (!photos?.length && !diagram) return null;
  return h(
    "div",
    { class: "photo-gallery" },
    diagram && [h("h4", null, "Wiring diagram"), h("div", { class: "wiring-diagram" }, figure(diagram, "eager"))],
    photos?.length > 0 && [
      h("h4", null, "Installation photographs"),
      h("div", { class: "photo-grid" }, photos.map((photo) => figure(photo))),
    ],
  );
}

function card(box, id, data) {
  const { known, unknown } = wiredBreakers(box);
  const poolBreakers = [...new Set(box.functions.flatMap((f) => f.pool_breakers))];
  const feeder = box.functions.map((f) => upstreamFeeder(data, box.floor, f.breaker)).find(Boolean);
  const loadOnly = [...new Set(box.functions.flatMap((f) => breakerNumbers(f.load_breaker)))];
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
      poolBreakers.length > 0 && [", pool breaker ", ...join(poolBreakers.map((p) => link(p, "pool")), ", ")],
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
    box.where && h("p", null, box.where),
    box.warning && h("p", { class: "warn" }, "⚠ ", box.warning),
    feeder &&
      h(
        "p",
        null,
        "Fed through the pool subpanel by main ",
        link("#" + data.pool_subpanel.feeder.join("/"), "b" + feeder),
        known.length ? ", with part of this box on an unknown pool breaker" : ", branch unknown",
      ),
    h(
      "div",
      { class: "gangslots" },
      box.functions.map((f, i) => slot(box, f, id, i, data)),
    ),
    h("button", { class: "locate-box", "data-box-details": id }, "Open details"),
    h("button", { class: "locate-box", "data-locate": id }, "Locate on floor plan"),
    (known.length > 1 || poolBreakers.length > 1 || unknown) &&
      h("p", { class: "warn" }, "Multiple or unidentified circuits: verify every conductor before work."),
    gallery(box),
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
