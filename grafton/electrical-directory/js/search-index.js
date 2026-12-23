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
  exterior: ["exterior", "outside", "deck", "entrance"],
  outside: ["exterior", "outside", "deck", "entrance"],
  outdoor: ["exterior", "outside", "deck", "entrance"],
  patio: ["deck"],
  porch: ["entrance", "deck"],
  upstairs: ["second", "upstairs"],
  downstairs: ["basement"],
  cellar: ["basement"],
  restroom: ["bath"],
  washroom: ["bath"],
  sofa: ["couch"],
  waste: ["garbage"],
  extractor: ["exhaust", "hood"],
  broiler: ["range"],
  hob: ["range"],
  modem: ["internet", "networking"],
};
// Said in more than one word.
const PHRASES = [
  [/\bwi-fi\b/g, "wifi"],
  [/\ba\/c\b/g, "ac"],
  [/\bair[- ]?con(dition(er|ing|ers))?\b/g, "ac"],
  [/\b(clothes )?wash(ing|er) machine\b/g, "washer"],
  [/\bclothes (?=washer|dryer)/g, ""],
  [/\b(tumble dryer|dryer machine)\b/g, "dryer"],
  [/\bhot ?tub\b/g, "spa"],
  [/\bmicrowave oven\b/g, "microwave"],
  [/\bdish washer\b/g, "dishwasher"],
  [/\b1st\b/g, "first"],
  [/\b2nd\b/g, "second"],
];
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

const normalize = (text) => PHRASES.reduce((t, [said, word]) => t.replace(said, word), text.toLowerCase());
const words = (text) => normalize(text).match(/[a-z0-9]+/g) || [];

/**
 * Query -> terms:
 *   { number, loose }        a main breaker; `loose` when it could also be part of a name ("downlight 2")
 *   { branch }               a pool subpanel branch, never a main breaker: "p6", "pool 6"
 *   { word, alternatives }   anything else
 */
export function parseQuery(query, feeder = []) {
  let text = normalize(query)
    .replace(/\(\d+\)/g, " ") // a count in a name: "Sink recessed (2)"
    .replace(/\b(breaker|circuit|branch)s?\s*(?=#?\s*p?\s*-?\s*\d)/g, "#")
    .replace(/\bp\s*[-#]?\s*(\d+)\b/g, " branch$1 ");
  // Beside "pool", a number is one of its branches unless it is the feeder's own.
  if (/\b(pool|subpanel)\b/.test(text))
    text = text.replace(/#?\s*\b(\d+)\b/g, (all, n) => (feeder.includes(n) ? all : ` branch${n} `));
  const all = text.match(/branch\d+|[a-z]+|#?\s*\d+/g) || [];
  const useful = all.filter((w) => !FILLER.has(w));
  return (useful.length ? useful : all).map((word) => {
    if (/^branch\d/.test(word)) return { branch: word.slice(6) };
    if (/\d/.test(word))
      return { number: word.match(/\d+/)[0], loose: !word.includes("#") && useful.length > 1 };
    return wordTerm(word);
  });
}

function wordTerm(word) {
  // "lights" and an unfinished "frid" count too.
  const keys = Object.keys(SYNONYMS).filter(
    (k) => k === word || k + "s" === word || (word.length > 2 && k.startsWith(word)),
  );
  return {
    word: word.length > 4 ? word.replace(/s$/, "") : word,
    alternatives: keys.flatMap((k) => SYNONYMS[k]),
  };
}

/** Typing mistakes between two words: letters added, left out, changed or swapped. */
function mistakes(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The known word that a word matching nothing was probably meant to be, or null. */
function corrected(word, vocabulary) {
  const allowed = word.length > 7 ? 2 : word.length > 4 ? 1 : 0;
  const close = [...vocabulary]
    .filter((v) => v.length > 3 && Math.abs(v.length - word.length) <= allowed)
    .map((v) => [mistakes(word, v), v])
    .filter(([n]) => n <= allowed)
    .sort((a, b) => a[0] - b[0]);
  return close[0]?.[1] ?? null;
}

/** How well one term matches: 0 for not at all. */
function termScore(term, item, list) {
  if (term.branch) return item.branch === "P" + term.branch ? 4 : 0;
  if (term.number)
    return item.numbers.includes(term.number) ? 4 : term.loose && list.includes(term.number) ? 1 : 0;
  const { word, alternatives } = term;
  // Two letters are too few for parts of words, unless nothing else is known about them ("ac" is not "accent").
  if (list.includes(word)) return 4;
  if (!(word.length < 3 && alternatives.length) && list.some((w) => w.startsWith(word))) return 3.5;
  if (alternatives.some((a) => list.some((w) => w.startsWith(a) && (a.length > 2 || w === a)))) return 3;
  return word.length > 3 && list.some((w) => w.includes(word)) ? 1 : 0;
}

/**
 * Every term must match something. A match in the title counts double, most of all when it is most of the title.
 * The room where a device is counts more than a word in its name: "garage outlet" isn't the garage entry hallway.
 */
function score(terms, item, extra = "") {
  const title = words(item.title);
  const room = words(item.room || "");
  const list = [...title, ...room, ...words(item.text + " " + extra)];
  let total = 0;
  let inTitle = 0;
  for (const term of terms) {
    const s = termScore(term, item, list);
    if (!s) return 0;
    const t = termScore(term, { numbers: [] }, title);
    total += s + t + 1.5 * (term.word ? termScore(term, item, room) : 0);
    if (t) inTitle++;
  }
  return total + (4 * inTitle) / (title.length || 1);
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
    return { text: "", status: null, switches: [], parts: [], ...fields, numbers };
  };

  const slotOf = (m) => data.switch_box_groups[m.box]?.functions[m.slot];
  /** Other parts and controls of a device whose breaker differs or is unknown: [{ name, breakers }]. */
  const otherParts = (drawn, breaker) => {
    const own = breakerNumbers(breaker).join();
    const found = new Map();
    for (const { floor, m } of drawn) {
      // A combined fixture, such as a fan and its light
      for (const o of data.floorplans[floor].markers)
        if (
          (o.id === m.paired || o.id === m.combinedWith || o.paired === m.id) &&
          !(o.load && o.load === m.load)
        )
          found.set(slotOf(o).description, breakerNumbers(o.breaker));
      // Another switch for the same load, with a feed nobody has found
      for (const g of data.highlight_groups)
        if (g.members.some((x) => x.box === m.box && x.slot === m.slot))
          for (const x of g.members) {
            const box = data.switch_box_groups[x.box];
            if (box.functions[x.slot].breaker == null) found.set(`${box.location} (switch)`, []);
          }
    }
    return [...found].filter(([, n]) => n.join() !== own).map(([name, breakers]) => ({ name, breakers }));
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
        room: r.room,
        place: `${r.room} · ${r.floor}`,
        text: [r.room, r.floor, r.type, r.type === "plug" ? "outlet" : ""]
          .concat(
            aliases.map((o) => o.label),
            drawn.map(({ m }) => m.label),
          )
          .join(" "),
        status: r.status,
        feed: deviceFeed(data, r.floor, marker),
        parts: otherParts(drawn, r.breaker),
        markers: spots(drawn),
      });
    });

  // Loads that only their switch box mentions, because nobody has found their breaker yet.
  data.switch_box_groups.forEach((box, i) =>
    box.functions.forEach((f, slot) => {
      const drawn = markers.filter(
        ({ floor, m }) => floor === box.floor && m.kind !== "switch" && m.box === i && m.slot === slot,
      );
      if (f.breaker != null || f.load_breaker != null || /unused/i.test(f.control || "")) return;
      if (drawn.some(({ m }) => m.load)) return;
      devices.push(
        item({
          kind: "device",
          title: f.description,
          floor: box.floor,
          room: box.location,
          place: `${box.location} · ${box.floor}`,
          text: [box.floor, ...drawn.map(({ m }) => m.label)].join(" "),
          feed: deviceFeed(data, box.floor, { breaker: null }),
          parts: otherParts(drawn, null),
          markers: spots(drawn),
        }),
      );
    }),
  );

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
      numberOnly: drawn, // that device is found by itself
      tested,
      // Notes that rule something out would match exactly what isn't on the circuit.
      note: c.notes && !/\b(no|not|withdrawn)\b/i.test(c.notes) ? c.notes : "",
      feed: { ...deviceFeed(data, "", { breaker: main }), labelOnly: !c.status },
      markers: [],
    });
  });

  const pool = data.pool_subpanel;
  for (const b of pool.branches)
    circuits.push(
      item({
        kind: "branch",
        branch: b.id,
        title: `${b.id} ${b.function}`,
        place: "Pool subpanel",
        text: "pool subpanel",
        status: b.status,
        feed: { ...deviceFeed(data, "", {}), feeder: String(pool.feeder[0]) },
        markers: [],
      }),
    );

  const vocabulary = new Set(Object.keys(SYNONYMS));
  for (const x of [...devices, ...boxes, ...circuits])
    for (const w of words([x.title, x.text, x.note, ...x.switches.map((s) => s.description)].join(" ")))
      if (!/\d/.test(w)) vocabulary.add(w);
  return { devices, boxes, circuits, vocabulary, feeder: pool.feeder.map(String) };
}

/** Best first. Of two equally good matches, the one with an unknown breaker leads. */
const best = (list) =>
  list
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score || a.feed.breakers.length - b.feed.breakers.length);

/**
 * Results by group, best first, or null for an empty query. Switch boxes carry the switches that matched, or all
 * when the box itself did. `corrected` lists the spellings that were used instead of what was typed.
 */
export function search(index, query) {
  let terms = parseQuery(query, index.feeder);
  if (!terms.length) return null;
  const known = [...index.vocabulary];
  const fixes = [];
  terms = terms.map((t) => {
    if (!t.word || termScore(t, { numbers: [] }, known)) return t;
    const fix = corrected(t.word, index.vocabulary);
    if (!fix) return t;
    fixes.push(fix);
    return wordTerm(fix);
  });
  const numbers = terms.every((t) => t.number || t.branch);
  const devices = best(index.devices.map((x) => ({ ...x, score: score(terms, x) })));
  const boxes = best(
    index.boxes.map((x) => {
      const whole = score(terms, x);
      const switches = x.switches.filter((s) =>
        score(terms, { ...x, numbers: [...s.breakers, ...s.tentative] }, s.description),
      );
      const partial = switches.length ? Math.max(...switches.map((s) => score(terms, x, s.description))) : 0;
      return { ...x, score: Math.max(whole, partial), switches: switches.length ? switches : x.switches };
    }),
  );
  // A tested circuit found by its label or a note says so: neither proves that a device is on it.
  const circuits = best(
    index.circuits.map((x) => ({
      ...x,
      foundBy: x.tested && !numbers ? "label" : null,
      score: x.numberOnly && !numbers ? 0 : score(terms, x),
    })),
  );
  if (!devices.length && !boxes.length && !circuits.length)
    circuits.push(
      ...best(
        index.circuits.map((x) => ({
          ...x,
          foundBy: "note",
          score: x.note && !numbers ? score(terms, { ...x, title: "", room: "" }, x.note) : 0,
        })),
      ),
    );
  return { byNumber: numbers, corrected: fixes, devices, boxes, circuits };
}
