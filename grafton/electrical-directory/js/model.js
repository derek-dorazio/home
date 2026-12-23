// Works out everything that follows from the data files, so that each fact is written down once. The files say which
// breaker a device is on and which devices a switch controls; the rest of the page also needs it the other way round.
// No DOM access.
import { breakerNumbers } from "./dom.js";
import { isConfirmed } from "./impact-data.js";

const numeric = (values) => [...new Set(values)].sort((a, b) => a - b);
const CONFIRMED = "Confirmed";

/** Pico remotes and companion switches come after the switch or dimmer that does the work. */
const rank = ({ control = "" }) => (/pico/i.test(control) ? 2 : /companion/i.test(control) ? 1 : 0);

/** "Bedroom fan light" and "Bedroom fan motor" as "Bedroom fan light and motor". */
function bothNames(a, b) {
  const [first, second] = [a.split(" "), b.split(" ")];
  const differ = second.findIndex((word, i) => word !== first[i]);
  return `${a} and ${second.slice(differ).join(" ")}`;
}

function circuitStatus(circuit, devices, pool) {
  if (circuit.positions[0] === pool.feeder[0]) return "Feeder confirmed; branch assignments incomplete";
  const on = devices.filter((d) => circuit.positions.includes(d.breaker));
  if (on.some((d) => d.status === CONFIRMED)) return "Tested loads; other loads possible";
  return on[0]?.status ?? null;
}

/**
 * The data with these fields added:
 *   devices[]:           `status` "Unknown" without a breaker, `switches` [{ box, slot }], main one first
 *                        `pool_guess` (such as "P7 or P8", when nobody has checked which),
 *                        `gfi_note` (the GFI switch it is behind, or what a GFI switch protects),
 *                        and `warning` when it shares a box with a switch on another breaker (its box has one too)
 *   switch box functions: `description`, `breaker` (what the devices it controls are on), or `load_breaker` instead
 *                        when the switch's own feed is unverified, `control` always filled in
 *                        and `pool_breakers`, the names of the pool subpanel breakers these devices are on
 *   circuits[]:          `status`, `display_groups` { switch, plug, appliance } with the names of its loads, and
 *                        `load_controls` { name: { boxes } }, main one first
 *   pool_subpanel.branches[]: `id`, the breaker's name, such as "P3" or "P1/2", `load`, what is known about its load,
 *                        and `tentative` when no device is confirmed on it
 *   highlight_groups[]:  { name, members: [{ box, slot }] } for the switches of each switched device
 *   markers[]:           `label`, `breaker`, `box`; `pool_breakers`; for a load also `slot`, `group` and what its device says about the
 *                        breaker; for a switch box `count`
 */
export function buildModel(
  { devices: rawDevices, switch_box_groups: rawBoxes, circuits: rawCircuits, ...rest },
  plans,
) {
  const pool = rest.pool_subpanel;
  const byId = new Map(rawDevices.map((d) => [d.id, { status: "Unknown", ...d, switches: [] }]));
  const devices = [...byId.values()];
  /** The names of the pool subpanel breakers that some devices are on, such as "P1/2". */
  const poolNames = (on) =>
    pool.branches
      .filter((b) => on.some((d) => d.pool_breaker === b.positions[0]))
      .map((b) => "P" + b.positions.join("/"));
  /** "P7 or P8" for a device that is on one of them, when nobody has checked which. */
  for (const d of devices)
    if (d.suspected_pool_breakers)
      d.pool_guess = poolNames(d.suspected_pool_breakers.map((n) => ({ pool_breaker: n }))).join(" or ");

  const boxes = rawBoxes.map((box) => ({
    ...box,
    functions: box.functions.map((f, slot) => {
      const loads = f.controls.map((id) => byId.get(id));
      for (const d of loads) d.switches.push({ box: box.id, slot });
      const breaker = numeric(loads.flatMap((d) => breakerNumbers(d.breaker))).join(" + ") || null;
      const control = f.control || "Wired switch (type not verified)";
      const doubt =
        { type: " (not confirmed)", load: " · what it controls is not confirmed" }[f.unconfirmed] ?? "";
      return {
        ...f,
        description: f.unused ?? loads.map((d) => d.label).join(" + "),
        control: (f.unused && !f.control ? "Unused" : control) + doubt,
        breaker: f.feed_unverified ? null : breaker,
        pool_breakers: poolNames(loads),
        ...(f.feed_unverified && { load_breaker: breaker }),
      };
    }),
  }));
  // An outlet in a switch box, on another breaker than the switches: the box and the outlet both warn about it.
  const nearest = ({ breaker, pool_breakers: names }) =>
    names.length ? names.map((p) => `pool breaker ${p}`) : breakerNumbers(breaker).map((n) => "#" + n);
  for (const d of devices.filter((d) => d.in_box != null)) {
    const box = boxes[d.in_box];
    const own = nearest({ breaker: d.breaker, pool_breakers: poolNames([d]) }).join(" and ");
    const others = [...new Set(box.functions.flatMap(nearest))].join(" and ");
    if (own && own === others) continue;
    const on = (names, guess) =>
      names ? `on ${names}` : guess ? `on ${guess} (not confirmed)` : "on an unknown breaker";
    const live = `Turning off only one ${own && others ? "leaves" : "can leave"} part of the box live.`;
    d.warning = [
      `This is in the same box as a switch ${on(others)}, but is itself ${on(own, d.pool_guess)}. ${live}`,
      box.warning,
    ]
      .filter(Boolean)
      .join(" ");
    const outlet = `${d.label} is in the same box, ${on(own, d.pool_guess)}. The switches are ${on(others)}. ${live}`;
    box.warning = [outlet, box.warning].filter(Boolean).join(" ");
  }
  // What a GFI switch protects, said on both sides, because resetting it brings the power back.
  for (const gfi of devices) {
    const covered = devices.filter((d) => d.gfi === gfi.id);
    if (!covered.length) continue;
    gfi.gfi_note = `Protects: ${covered.map((d) => d.label).join("; ")}.`;
    for (const d of covered) d.gfi_note = `Protected by: ${gfi.label}. Check it if this has no power.`;
  }
  const at = ({ box, slot }) => boxes[box].functions[slot];
  for (const d of devices) d.switches.sort((a, b) => rank(at(a)) - rank(at(b)) || a.box - b.box);

  const groups = devices
    .filter((d) => d.switches.length)
    .map((d) => ({ device: d.id, name: d.label, members: d.switches }));

  const circuits = rawCircuits.map((c) => {
    const on = devices.filter((d) => c.positions.includes(d.breaker));
    // Those not confirmed on the circuit are only in the breaker impact panel, which says so.
    const names = (type) => on.filter((d) => d.type === type && isConfirmed(d.status)).map((d) => d.label);
    return {
      ...c,
      status: circuitStatus(c, devices, pool),
      display_groups: { switch: names("switch"), plug: names("plug"), appliance: names("appliance") },
      load_controls: Object.fromEntries(
        on
          .filter((d) => d.switches.length)
          .map((d) => [d.label, { boxes: [...new Set(d.switches.map((s) => s.box))] }]),
      ),
    };
  });

  const switchMarker = (m) => {
    const { location, functions } = boxes[m.box];
    const breaker = numeric(functions.flatMap((f) => breakerNumbers(f.breaker))).join(" ") || null;
    const pool_breakers = [...new Set(functions.flatMap((f) => f.pool_breakers))];
    return { label: location, ...m, breaker, pool_breakers, count: functions.length };
  };
  const loadMarker = (m, floor) => {
    const d = byId.get(m.device);
    // The switch to show with it: one on this floor if there is one
    const main = d.switches.find((s) => boxes[s.box].floor === floor) ?? d.switches[0];
    return {
      label: d.label,
      ...m,
      ...main,
      breaker: d.breaker,
      pool_breakers: poolNames([d]),
      warning: d.warning,
      gfi_note: d.gfi_note,
      pool_guess: d.pool_guess,
      suspected_breaker: d.suspected_breaker,
      feed_unverified: d.breaker != null && !isConfirmed(d.status),
      ...(main && { group: groups.findIndex((g) => g.device === d.id) }),
    };
  };
  const floorplans = Object.fromEntries(
    Object.entries(plans).map(([floor, plan]) => {
      const markers = plan.markers.map((m) => (m.kind === "switch" ? switchMarker(m) : loadMarker(m, floor)));
      const find = (id) => markers.find((o) => o.id === id);
      for (const m of markers) {
        if (m.paired) m.label = bothNames(m.label, find(m.paired).label);
        if (m.inset) m.label = `Enlarged · ${find(m.original).label}`;
      }
      return [floor, { ...plan, markers }];
    }),
  );
  const branches = pool.branches.map((b) => {
    const on = devices.filter((d) => d.pool_breaker === b.positions[0]).map((d) => d.label);
    return {
      ...b,
      id: "P" + b.positions.join("/"),
      load: on.length ? (b.feeds ?? on.join("; ")) : b.feeds ? `${b.feeds}, not tested` : "Load unknown",
      tentative: !on.length,
    };
  });
  const pool_subpanel = { ...pool, branches };
  return { ...rest, pool_subpanel, devices, circuits, switch_box_groups: boxes, highlight_groups: groups, floorplans };
}
