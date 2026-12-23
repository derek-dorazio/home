// Works out what is mapped to a set of breakers. No DOM access.
import { breakerNumbers } from "./dom.js";

export const FLOORS = ["First floor", "Second floor", "Basement", "Pool house"];

/** How sure we are about a circuit's list. Even tested circuits may feed loads nobody has found yet. */
export function circuitCertainty({ status = "" }) {
  if (/other loads possible/i.test(status)) return { level: "partial", text: "Other loads possible" };
  if (/^confirmed/i.test(status)) return { level: "confirmed", text: "Confirmed" };
  if (status) return { level: "partial", text: status };
  return { level: "untested", text: "Label only, not tested" };
}

/**
 * Everything mapped to the given breakers (main circuit numbers, as strings).
 *   circuits:   the selected circuits, in the order given
 *   floors:     [{ floor, rooms: [{ room, loads: [{ type, label, breakers, tentative }] }],
 *                  boxes: [{ id, location, switches: [{ slot, description, breakers, note, tentative }] }] }]
 *   exclusions: [{ description, from, actual }] for devices that are NOT on the selected breakers
 */
export function affectedBy(data, selected) {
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
    const switches = box.functions.flatMap((f, slot) => {
      const wired = on(f.breaker);
      const breakers = wired.length ? wired : on(f.load_breaker);
      if (!breakers.length) return [];
      const note = !wired.length
        ? "switch feed unverified"
        : /wireless|pico/i.test(f.control || "")
          ? "wireless control"
          : null;
      return [{ slot, description: f.description, breakers, note, tentative: !wired.length }];
    });
    if (switches.length) floorEntry(box.floor).boxes.push({ id, location: box.location, switches });
  });

  const pool = data.pool_subpanel;
  if (selected.includes(String(pool.feeder[0]))) {
    const { rooms } = floorEntry("Pool house");
    rooms.set("Pool subpanel", {
      room: "Pool subpanel",
      loads: pool.branches.map((b) => ({
        type: "appliance",
        label: `${b.id} ${b.function}`,
        breakers: [String(pool.feeder[0])],
        tentative: b.status,
      })),
    });
  }

  const circuits = selected.map((n) => data.circuits.find((c) => String(c.positions[0]) === n));
  const exclusions = circuits.flatMap((c) =>
    c.excluded_devices
      // With several breakers off, a device on another selected breaker is affected after all.
      .filter((x) => !selected.includes(String(x.actual_breaker)))
      .map((x) => ({ description: x.description, from: c.positions[0], actual: x.actual_breaker })),
  );

  const order = [...new Set([...FLOORS, ...floors.keys()])];
  return {
    circuits,
    exclusions,
    floors: order.flatMap((name) => {
      const f = floors.get(name);
      if (!f) return [];
      const rooms = [...f.rooms.values()].sort((a, b) => a.room.localeCompare(b.room));
      return [{ ...f, rooms }];
    }),
  };
}
