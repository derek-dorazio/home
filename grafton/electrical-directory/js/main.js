import { initBreakerImpact } from "./breaker-impact.js";
import { renderCircuits } from "./circuits.js";
import { loadData } from "./data.js";
import { initRelationships, initTracker } from "./directory.js";
import { q } from "./dom.js";
import { initFloorPlans } from "./floorplans.js";
import { initLinkedControls } from "./linked-controls.js";
import { renderPanel, renderPoolSubpanel } from "./panel.js";
import { initPhotoViewer } from "./photo-viewer.js";
import { initPrint } from "./print.js";
import { renderReference } from "./reference.js";
import { buildIndex } from "./search-index.js";
import { initSearch } from "./search.js";
import { initSections } from "./sections.js";
import { initSidePanels } from "./side-panels.js";
import { renderSwitchBoxes } from "./switch-boxes.js";

async function start() {
  const data = await loadData();
  q("version").textContent = data.version;

  renderPanel(data);
  renderCircuits(data);
  renderPoolSubpanel(data);
  renderSwitchBoxes(data);
  renderReference(data);

  initLinkedControls(data); // before the side panels, so it gets the Escape key first
  initSidePanels();
  initBreakerImpact(data);
  initRelationships(data);
  initTracker(data);
  q("load-status").hidden = true; // before the floor plans, which may scroll into view
  initPhotoViewer();
  const index = buildIndex(data);
  const openOnPlan = initFloorPlans(data, index);
  initSearch(data, index, openOnPlan); // after the side panels, which get the Escape key first

  initPrint(data);
  initSections();

  // The browser looked for the #target before it was rendered, so go to it now.
  q(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}

start().catch((e) => {
  console.error(e);
  const status = q("load-status");
  status.hidden = false;
  status.textContent = `Could not load the circuit data (${e.message}). Don't rely on this page until it loads.`;
});
