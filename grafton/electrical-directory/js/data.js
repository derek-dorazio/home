async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

/** Panel data with the floor plans attached as `floorplans`. */
export async function loadData() {
  // The standalone export embeds the data because fetch() doesn't work from file://.
  const embedded = document.getElementById("embedded-data");
  if (embedded) return JSON.parse(embedded.textContent);
  const [panel, floorplans] = await Promise.all([
    fetchJson("data/panel-data.json"),
    fetchJson("data/floorplans.json"),
  ]);
  return { ...panel, floorplans };
}
