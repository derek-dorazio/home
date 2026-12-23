// The small circuit numbers beside devices on the floor plan: what they say, and where they fit.
import { deviceFeed } from "./impact-data.js";

const PX = 11.5; // wanted size on screen
const LARGEST = 11; // plan units; bigger ones don't fit when a whole floor is on a phone
const GAP = 1.2;

/**
 * The text for a marker (`parts` has two markers for a combined fan and light): "12/13" for several circuits. A
 * "?" never leaves room for doubt: "?" is unknown, "4?" was not confirmed for this device, and "12/?" has a part
 * with an unknown breaker.
 */
export function numberText(data, floor, parts) {
  const feeds = parts.map((m) => deviceFeed(data, floor, m));
  const list = (key) => [...new Set(feeds.flatMap((f) => f[key]))].sort((a, b) => a - b).join("/");
  const known = list("breakers");
  const guess = feeds.map((f) => f.poolGuess?.replaceAll(" or ", "/")).find(Boolean) ?? list("suspectedBreakers");
  if (!known) return guess + "?";
  // The nearest breaker, which is the one to flip: "P8", not the "36" that feeds it
  const near = [...new Set(feeds.flatMap((f) => f.poolBreakers))].join("/") || known;
  const untested = feeds.some((f) => f.labelOnly || f.feedUnverified);
  const partUnknown = feeds.some((f) => !f.breakers.length || f.unknownSwitches.length);
  return near + (untested ? "?" : "") + (partUnknown ? "/?" : "");
}

/** Text size in plan units, so that it stays about as large on screen at every zoom. `scale` is px per unit. */
export const numberSize = (scale) => Math.min(LARGEST, PX / scale);

/** Half the width and height of a number, in Arial bold. */
function halfSize(text, size) {
  const widths = { "/": 0.28, "?": 0.61 };
  const width = [...text].reduce((sum, c) => sum + (widths[c] ?? 0.56), 0);
  return [(width * size) / 2, size * 0.37];
}

/** Boxes are { x, y, a, b }: the centre, and half the width and height. */
function overlap(p, q) {
  const w = p.a + q.a - Math.abs(p.x - q.x);
  const h = p.b + q.b - Math.abs(p.y - q.y);
  return w > 0 && h > 0 ? (Math.min(w, 2 * p.a) * Math.min(h, 2 * p.b)) / (4 * p.a * p.b) : 0;
}

const distance = (p, q) =>
  Math.hypot(Math.max(0, Math.abs(p.x - q.x) - p.a - q.a), Math.max(0, Math.abs(p.y - q.y) - p.b - q.b));

/** How easily a number at `p` is taken for that of device `d`, which has another one. Worst right above or below it. */
function misread(p, d) {
  const closeness = Math.max(0, 1 - distance(p, d) / 6);
  return closeness * (Math.abs(p.x - d.x) < p.a + d.a ? 6 : 3);
}

/** Places around a device for a number, the preferred ones first. */
function places({ x, y, a, b }, [w, h]) {
  const found = [];
  for (const [far, cost] of [
    [GAP, 0],
    [GAP + 4, 0.5],
  ]) {
    const right = a + w + far;
    const down = b + h + far;
    const add = (dx, dy, extra) => found.push({ x: x + dx, y: y + dy, a: w, b: h, cost: cost + extra });
    add(0, down, 0);
    add(0, -down, 0.05);
    add(right, 0, 0.1);
    add(-right, 0, 0.1);
    for (const side of [1, -1])
      for (const part of [0.5, 1]) {
        add(side * part * (a + w), down, 0.1 + part * 0.1);
        add(side * part * (a + w), -down, 0.15 + part * 0.1);
        add(side * right, part * b, 0.15 + part * 0.1);
        add(side * right, -part * b, 0.15 + part * 0.1);
      }
  }
  return found;
}

/**
 * Centre of each number: near its own device, and off other numbers, devices and room names where there is room.
 *   numbers: [{ text, device }]
 *   devices: boxes of every device on the floor, including those in `numbers`, each with the `text` of its number
 *   words:   boxes of the names drawn on the plan
 */
export function placeNumbers(numbers, devices, words, size, [width, height]) {
  const options = numbers.map(({ text, device }) => {
    const others = devices.filter((d) => d !== device);
    return places(device, halfSize(text, size))
      .map((p) => {
        const outside = p.x < p.a || p.y < p.b || p.x > width - p.a || p.y > height - p.b;
        const own = distance(p, device);
        let cost = p.cost + (outside ? 100 : 0);
        for (const d of others) {
          cost += 12 * overlap(p, d);
          if (distance(p, d) < own + 0.5) cost += 1;
          if (d.text !== text) cost += misread(p, d);
        }
        for (const w of words) cost += 5 * overlap(p, w);
        return { ...p, cost };
      })
      .sort((p, q) => p.cost - q.cost);
  });
  const chosen = options.map((o) => o[0]);
  const near = numbers.map((n, i) =>
    numbers.flatMap((m, j) => (i !== j && distance(n.device, m.device) < size * 8 ? [j] : [])),
  );
  // Numbers close together need a gap, or "34" and "34" read as "3434", and "12" above "9" as one label.
  const clash = (p, other) => {
    const touching = overlap({ ...p, a: p.a + size * 0.18, b: p.b + size * 0.18 }, other);
    return touching ? 6 + 20 * touching : overlap({ ...p, b: p.b + size * 0.6 }, other) && 2;
  };
  for (let round = 0; round < 8; round++)
    options.forEach((o, i) => {
      const total = (p) => near[i].reduce((sum, j) => sum + clash(p, chosen[j]), p.cost);
      chosen[i] = o.reduce((best, p) => (total(p) < total(best) ? p : best), chosen[i]);
    });
  return chosen;
}
