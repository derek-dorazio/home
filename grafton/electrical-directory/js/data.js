async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

/** Panel data with the floor plans attached as `floorplans`. */
export async function loadData() {
  const [panel, floorplans] = await Promise.all([
    fetchJson("data/panel-data.json"),
    fetchJson("data/floorplans.json"),
  ]);
  return { ...panel, floorplans };
}
