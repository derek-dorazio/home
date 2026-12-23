import { buildModel } from "./model.js";

async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

/** The data files, with everything that follows from them worked out (see model.js). */
export async function loadData() {
  const [panel, floorplans] = await Promise.all([
    fetchJson("data/panel-data.json"),
    fetchJson("data/floorplans.json"),
  ]);
  return buildModel(panel, floorplans);
}
