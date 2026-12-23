// What the search can find, and how a query matches it. No DOM access.
import { breakerNumbers } from "./dom.js";
import { deviceFeed, tentativeBreakers } from "./impact-data.js";

// What people type -> words used in the data. Only the query is expanded, so "chandelier" doesn't find every light.
const SYNONYMS = {
  light: ["light", "lamp", "chandelier", "sconce", "recessed", "pendant", "uplight", "downlight"],
  lamp: ["lamp", "light"],
  plug: ["outlet", "plug", "gfci", "strip"],
  outlet: ["outlet", "plug", "gfci", "strip"],
  socket: ["outlet", "plug"],
  receptacle: ["outlet", "plug"],
  fridge: ["refrigerator", "fridge"],
  refrigerator: ["refrigerator", "fridge"],
  stove: ["range", "stove"],
  oven: ["range"],
  cooktop: ["range"],
  ac: ["ac", "condenser", "air"],
  hvac: ["ac", "condenser", "air", "burner"],
  furnace: ["burner", "boiler"],
  boiler: ["boiler", "burner"],
  heat: ["burner", "boiler"],
  tv: ["tv"],
  television: ["tv"],
  jacuzzi: ["spa"],
  tub: ["spa"],
  wifi: ["internet", "networking"],
  router: ["internet", "networking"],
  powder: ["half"],
  bathroom: ["bath"],
  hallway: ["hall"],
  outside: ["exterior", "outside", "deck"],
  outdoor: ["exterior", "outside", "deck"],
  patio: ["deck"],
  porch: ["entrance", "deck"],
  upstairs: ["second", "upstairs"],
  downstairs: ["basement"],
};
const FILLER = new Set([
  "the",
  "a",
  "an",
  "in",
  "on",
  "of",
  "for",
  "by",
  "to",
  "my",
  "and",
  "at",
  "with",
  "room",
]);

const normalize = (text) =>
  text
    .toLowerCase()
    .replace(/\ba\/c\b/g, "ac")
    .replace(/\bwi-fi\b/g, "wifi");
const words = (text) => normalize(text).match(/[a-z0-9]+/g) || [];

/** Query -> terms: { number } for a breaker, or { word, alternatives }. */
export function parseQuery(query) {
  const text = normalize(query)
    .replace(/\b1st\b/g, "first")
    .replace(/\b2nd\b/g, "second")
    .replace(/\b(breaker|circuit)s?\s*#?(?=\d)/g, "");
  const all = text.match(/[a-z]+|\d+/g) || [];
  const useful = all.filter((w) => !FILLER.has(w));
  return (useful.length ? useful : all).map((word) => {
    if (/^\d/.test(word)) return { number: word };
    // "lights" and an unfinished "frid" count too.
    const keys = Object.keys(SYNONYMS).filter(
      (k) => k === word || k + "s" === word || (word.length > 2 && k.startsWith(word)),
    );
    return {
      word: word.length > 4 ? word.replace(/s$/, "") : word,
      alternatives: keys.flatMap((k) => SYNONYMS[k]),
    };
  });
}

/** How well one term matches: 0 for not at all. */
function termScore(term, item, list) {
  if (term.number) return item.numbers.includes(term.number) ? 4 : 0;
  const { word, alternatives } = term;
  // Two letters are too few for parts of words, unless nothing else is known about them ("ac" is not "accent").
  if (list.includes(word)) return 4;
  if (!(word.length < 3 && alternatives.length) && list.some((w) => w.startsWith(word))) return 3.5;
  if (alternatives.some((a) => list.some((w) => w.startsWith(a) && (a.length > 2 || w === a)))) return 3;
  return word.length > 3 && list.some((w) => w.includes(word)) ? 1 : 0;
}

/** Every term must match something. A match in the title counts double, most of all when it is most of the title. */
function score(terms, item, extra = "") {
  const title = words(item.title);
  const list = [...title, ...words(item.text + " " + extra)];
  let total = 0;
  let inTitle = 0;
  for (const term of terms) {
    const s = termScore(term, item, list);
    if (!s) return 0;
    const t = termScore(term, { numbers: [] }, title);
    total += s + t;
    if (t) inTitle++;
  }
  return total + (4 * inTitle) / title.length;
}

/** Everything searchable. Each item has a feed (see deviceFeed) that says what is known about its breaker. */
export function buildIndex(data) {
  const markers = Object.entries(data.floorplans).flatMap(([floor, p]) =>
    p.markers.map((m) => ({ floor, m })),
  );
  // Where to open an item: its markers on the plan, or the marker that a combined fixture is drawn as.
  const spots = (list) => [
    ...new Set(
      list
        .filter(({ m }) => !m.inset && (!m.unplaced || m.combinedWith))
        .map(({ m }) => m.combinedWith ?? m.id),
    ),
  ];
  const item = (fields) => {
    const { feed } = fields;
    const own = [...feed.breakers, ...feed.loadBreakers, ...feed.suspectedBreakers];
    if (feed.feeder) own.push(feed.feeder);
    const numbers = own.flatMap((n) =>
      data.circuits.find((c) => c.positions.includes(Number(n))).positions.map(String),
    );
    return { text: "", status: null, switches: [], ...fields, numbers };
  };

  const devices = data.room_index
    .filter((r) => !r.same_as)
    .map((r) => {
      const drawn = markers.filter(({ floor, m }) => floor === r.floor && m.load === r.label);
      const aliases = data.room_index.filter((o) => o.same_as === r.label && o.floor === r.floor);
      const marker = {
        breaker: r.breaker,
        feed_unverified: drawn.some(({ m }) => m.feed_unverified),
      };
      return item({
        kind: "device",
        title: r.label,
        floor: r.floor,
        place: `${r.room} · ${r.floor}`,
        text: [r.room, r.floor, r.type, r.type === "plug" ? "outlet" : ""]
          .concat(
            aliases.map((o) => o.label),
            drawn.map(({ m }) => m.label),
          )
          .join(" "),
        status: r.status,
        feed: deviceFeed(data, r.floor, marker),
        markers: spots(drawn),
      });
    });

  // Plan markers that neither room_index nor a switch box covers, one item per label.
  const loose = new Map();
  for (const entry of markers) {
    const { floor, m } = entry;
    if (m.box != null || m.load || m.inset) continue;
    const key = floor + "/" + m.label;
    loose.set(key, [...(loose.get(key) || []), entry]);
  }
  for (const group of loose.values()) {
    const { floor, m } = group[0];
    devices.push(
      item({
        kind: "device",
        title: m.label,
        floor,
        place: floor,
        text: `${floor} ${m.kind === "plug" ? "outlet plug" : m.kind}`,
        feed: deviceFeed(data, floor, m),
        markers: spots(group),
      }),
    );
  }

  const boxes = data.switch_box_groups.map((box, i) => {
    const drawn = markers.filter(({ floor, m }) => floor === box.floor && m.kind === "switch" && m.box === i);
    return item({
      kind: "box",
      title: box.location,
      floor: box.floor,
      place: `Switch box · ${box.floor}`,
      text: `${box.floor} switch box`,
      feed: deviceFeed(data, box.floor, drawn[0].m),
      switches: box.functions.map((f) => ({
        description: f.description,
        breakers: breakerNumbers(f.breaker),
        tentative: tentativeBreakers(data, box.floor, f),
      })),
      markers: spots(drawn),
    });
  });

  const circuits = data.circuits.map((c) => {
    const main = String(c.positions[0]);
    const tested = data.room_index.some((r) => breakerNumbers(r.breaker).includes(main));
    const drawn = markers.some(({ m }) => m.label_only && breakerNumbers(m.breaker).includes(main));
    return item({
      kind: "circuit",
      title: c.label,
      place: "Circuit on the main panel",
      // The loads of a tested circuit are found by themselves, and so is a device drawn from its label.
      numberOnly: tested || drawn,
      feed: { ...deviceFeed(data, "", { breaker: main }), labelOnly: !c.status },
      markers: [],
    });
  });

  const pool = data.pool_subpanel;
  const branches = new Map();
  for (const b of pool.branches) branches.set(b.function, [...(branches.get(b.function) || []), b]);
  for (const [name, list] of branches)
    circuits.push(
      item({
        kind: "branch",
        title: name,
        place: `Pool subpanel · ${list.map((b) => b.id).join(", ")}`,
        text: "pool subpanel",
        status: list[0].status,
        feed: { ...deviceFeed(data, "", {}), feeder: String(pool.feeder[0]) },
        markers: [],
      }),
    );
  return { devices, boxes, circuits };
}

const best = (list) => list.filter((r) => r.score).sort((a, b) => b.score - a.score);

/** Results by group, best first. Switch boxes carry the switches that matched, or all when the box itself did. */
export function search(index, query) {
  const terms = parseQuery(query);
  if (!terms.length) return null;
  return {
    byNumber: terms.every((t) => t.number),
    devices: best(index.devices.map((x) => ({ ...x, score: score(terms, x) }))),
    boxes: best(
      index.boxes.map((x) => {
        const whole = score(terms, x);
        const switches = x.switches.filter((s) =>
          score(terms, { ...x, numbers: [...s.breakers, ...s.tentative] }, s.description),
        );
        const partial = switches.length
          ? Math.max(...switches.map((s) => score(terms, x, s.description)))
          : 0;
        return { ...x, score: Math.max(whole, partial), switches: switches.length ? switches : x.switches };
      }),
    ),
    circuits: best(
      index.circuits.map((x) => ({
        ...x,
        score: x.numberOnly && !terms.every((t) => t.number) ? 0 : score(terms, x),
      })),
    ),
  };
}
