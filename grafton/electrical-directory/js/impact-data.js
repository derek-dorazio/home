// Works out what is mapped to a set of breakers. No DOM access.
import { breakerNumbers } from "./dom.js";

const POOL_HOUSE = "Pool house";
export const FLOORS = ["First floor", "Second floor", "Basement", POOL_HOUSE];

/** Picos control loads wirelessly, so they say nothing about which circuits are wired into the box. */
export const isWireless = (f) => /wireless|pico/i.test(f.control || "");

/** The circuit that owns a breaker number (a 240V circuit has two). */
export const circuitFor = (data, n) => data.circuits.find((c) => c.positions.includes(Number(n)));

/** Rating for display, "?A" until it has been verified. */
export const ampsText = (c) => `${c.amps_verified === false ? "?" : (c.amps ?? "?")}A`;

/**
 * Main breaker number (string) feeding something with no breaker of its own, or null. The whole pool house is
 * downstream of the pool feeder, but which branch feeds what is unknown, so always show this as tentative.
 */
export function upstreamFeeder({ pool_subpanel: pool }, floor, breaker) {
  return floor === POOL_HOUSE && !breakerNumbers(breaker).length ? String(pool.feeder[0]) : null;
}

/**
 * Breakers that something may depend on although its own breaker is unknown: the circuit of the load it
 * controls, a suspected circuit, or the feeder upstream. Highlight these as tentative (dashed) and keep
 * showing the breaker as unknown. Takes a switch box function or a marker.
 */
export function tentativeBreakers(data, floor, { breaker, load_breaker, suspected_breaker }) {
  if (breakerNumbers(breaker).length) return [];
  const feeder = upstreamFeeder(data, floor, breaker);
  return [...breakerNumbers(load_breaker), ...breakerNumbers(suspected_breaker), ...(feeder ? [feeder] : [])];
}

/** The switch box functions a marker stands for: the whole box for a switch, one slot for a load. */
function markerFunctions(data, marker) {
  const box = data.switch_box_groups[marker.box];
  if (!box) return [];
  return marker.kind === "switch" ? box.functions : [box.functions[marker.slot]];
}

/** Tentative breakers of a marker and its switches, without those it is already mapped to. */
export function markerTentativeBreakers(data, floor, marker) {
  const known = breakerNumbers(marker.breaker);
  return [marker, ...markerFunctions(data, marker)]
    .flatMap((item) => tentativeBreakers(data, floor, item))
    .filter((n) => !known.includes(n));
}

/**
 * What is known about the breaker behind a floor plan marker.
 *   breakers:        mapped breaker numbers, empty when unknown
 *   labelOnly:       the breaker comes from the panel label and was never tested
 *   feedUnverified:  mapped with its circuit, but this device was not tested individually
 *   loadBreakers:    circuits of the load a switch controls, when the switch's own feed is unverified
 *   suspectedBreakers: breakers someone suspects, never tested
 *   feeder:          main breaker upstream of a device with no known breaker (pool house)
 *   controlUnverified: the load is mapped, but the feed of its wall switch is not
 *   picoControlled:  breakers whose only recorded control in a switch box is a Pico; wiring there is unknown
 *   unknownSwitches: switches in the box whose breaker is unknown, when others are known
 */
export function deviceFeed(data, floor, marker) {
  const isBox = marker.kind === "switch";
  const functions = markerFunctions(data, marker);
  const breakers = breakerNumbers(marker.breaker).sort((a, b) => a - b);
  const unfed = functions.filter((f) => !breakerNumbers(f.breaker).length);
  const known = breakers.length > 0;
  return {
    breakers,
    labelOnly: Boolean(marker.label_only),
    feedUnverified: Boolean(marker.feed_unverified),
    loadBreakers: known ? [] : [...new Set(unfed.flatMap((f) => breakerNumbers(f.load_breaker)))],
    suspectedBreakers: known ? [] : breakerNumbers(marker.suspected_breaker),
    feeder: upstreamFeeder(data, floor, marker.breaker),
    controlUnverified: known && !isBox && unfed.length > 0,
    picoControlled: breakers.filter((n) => {
      const uses = isBox ? functions.filter((f) => breakerNumbers(f.breaker).includes(n)) : [];
      return uses.length > 0 && uses.every(isWireless);
    }),
    unknownSwitches: known && isBox ? unfed.map((f) => f.description) : [],
  };
}

/** Devices known not to be on a circuit, with the breaker they are on where that is known. */
export const circuitExclusions = (circuit) =>
  circuit.excluded_devices.map((x) => ({
    description: x.description,
    actual: x.actual_breaker,
  }));

/**
 * Breakers wired into a switch box: { known: ["12", "13"], unknown: true when a switch's breaker isn't known }.
 * Picos are left out. They say nothing about whether their circuit is also in the box.
 */
export function wiredBreakers(box) {
  const wired = box.functions.filter((f) => !isWireless(f));
  return {
    known: [...new Set(wired.flatMap((f) => breakerNumbers(f.breaker)))].sort((a, b) => a - b),
    unknown: wired.some((f) => !breakerNumbers(f.breaker).length),
  };
}

/**
 * Switch boxes that can stay live, in part or whole, with only the selected breakers off:
 * [{ id, location, off, reached, others, unknown }]. `off` and `others` are the breakers of its wired switches
 * that are selected and those that aren't. `reached` is for a box with none in `off`: the selected breakers it
 * only controls a load on, through a Pico or a switch with an unverified feed. Whether those are also wired into
 * the box isn't recorded.
 */
export function partlyLiveBoxes(data, selected) {
  return data.switch_box_groups.flatMap((box, id) => {
    const { known, unknown } = wiredBreakers(box);
    const off = known.filter((n) => selected.includes(n));
    const others = known.filter((n) => !selected.includes(n));
    const controlled = box.functions.flatMap((f) => [
      ...(isWireless(f) ? breakerNumbers(f.breaker) : []),
      ...breakerNumbers(f.load_breaker),
    ]);
    const reached = off.length ? [] : selected.filter((n) => controlled.includes(n));
    const listed = off.length || reached.length;
    return listed && (others.length || unknown)
      ? [{ id, location: box.location, off, reached, others, unknown }]
      : [];
  });
}

/** How sure we are about a circuit's list. Even tested circuits may feed loads nobody has found yet. */
export function circuitCertainty({ status = "" }) {
  if (/other loads possible/i.test(status))
    return { level: "partial", text: "Tested · other loads possible" };
  if (/^confirmed/i.test(status)) return { level: "confirmed", text: "Confirmed" };
  if (status) return { level: "partial", text: status };
  return { level: "untested", text: "Label only, not tested" };
}

/**
 * Everything mapped to the given breakers (main circuit numbers, as strings).
 *   circuits:   the selected circuits, in the order given
 *   floors:     [{ floor, rooms: [{ room, loads: [{ type, label, breakers, tentative }] }],
 *                  boxes: [{ id, location, note, switches: [{ slot, description, breakers, note, tentative }] }] }]
 *   labelOnly:  [{ floor, label, breakers }] for floor plan markers placed from a panel label, never tested
 *   suspected:  the same for markers suspected on a breaker, never tested; one entry per label
 *   partlyLive: see partlyLiveBoxes
 *   exclusions: [{ description, from, actual }] for devices that are NOT on the selected breakers
 */
export function affectedBy(data, selected) {
  const pool = data.pool_subpanel;
  const feeder = String(pool.feeder[0]);
  const on = (value) => breakerNumbers(value).filter((n) => selected.includes(n));
  const floors = new Map();
  const floorEntry = (floor) => {
    if (!floors.has(floor)) floors.set(floor, { floor, rooms: new Map(), boxes: [] });
    return floors.get(floor);
  };

  for (const r of data.room_index) {
    const breakers = on(r.breaker);
    if (!breakers.length) continue;
    const { rooms } = floorEntry(r.floor);
    if (!rooms.has(r.room)) rooms.set(r.room, { room: r.room, loads: [] });
    const tentative = r.status === "Confirmed" ? null : r.status;
    rooms.get(r.room).loads.push({ type: r.type, label: r.label, breakers, tentative });
  }

  data.switch_box_groups.forEach((box, id) => {
    let poolFed = false;
    const switches = box.functions.flatMap((f, slot) => {
      if (upstreamFeeder(data, box.floor, f.breaker) && selected.includes(feeder)) {
        poolFed = true;
        return [{ slot, description: f.description, breakers: [feeder], note: null, tentative: true }];
      }
      const wired = on(f.breaker);
      const breakers = wired.length ? wired : on(f.load_breaker);
      if (!breakers.length) return [];
      const note = !wired.length ? "switch feed unverified" : isWireless(f) ? "wireless control" : null;
      return [{ slot, description: f.description, breakers, note, tentative: !wired.length }];
    });
    const note = poolFed ? "fed through the pool subpanel, branch unknown" : null;
    if (switches.length) floorEntry(box.floor).boxes.push({ id, location: box.location, note, switches });
  });

  if (selected.includes(feeder)) {
    const { rooms } = floorEntry(POOL_HOUSE);
    rooms.set("Pool subpanel", {
      room: "Pool subpanel",
      loads: pool.branches.map((b) => ({
        type: "branch",
        label: `${b.id} ${b.function}`,
        breakers: [feeder],
        tentative: b.status,
      })),
    });
  }

  // Other markers are drawings of loads already listed above (check.py makes sure of it).
  const untested = (breakerOf) => {
    const found = new Map(); // several markers can draw one group of outlets
    for (const [floor, { markers }] of Object.entries(data.floorplans))
      for (const m of markers) {
        const breakers = on(breakerOf(m));
        if (breakers.length) found.set(`${floor}/${m.label}`, { floor, label: m.label, breakers });
      }
    return [...found.values()];
  };
  const labelOnly = untested((m) => m.label_only && m.breaker);
  const suspected = untested((m) => m.suspected_breaker);

  const circuits = selected.map((n) => data.circuits.find((c) => String(c.positions[0]) === n));
  const exclusions = circuits.flatMap((c) =>
    circuitExclusions(c)
      // With several breakers off, a device on another selected breaker is affected after all.
      .filter((x) => !selected.includes(String(x.actual)))
      .map((x) => ({ ...x, from: selected.length > 1 ? c.positions[0] : null })),
  );

  const order = [...new Set([...FLOORS, ...floors.keys()])];
  return {
    circuits,
    exclusions,
    partlyLive: partlyLiveBoxes(data, selected),
    labelOnly,
    suspected,
    floors: order.flatMap((name) => {
      const f = floors.get(name);
      if (!f) return [];
      const rooms = [...f.rooms.values()].sort((a, b) => a.room.localeCompare(b.room));
      return [{ ...f, rooms }];
    }),
  };
}
