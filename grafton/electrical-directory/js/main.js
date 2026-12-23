import { initBreakerImpact } from "./breaker-impact.js";
import { renderCircuits } from "./circuits.js";
import { loadData } from "./data.js";
import { initRelationships, initRoomDirectory, initTracker } from "./directory.js";
import { q } from "./dom.js";
import { initFloorPlans } from "./floorplans.js";
import { initLinkedControls } from "./linked-controls.js";
import { renderPanel, renderPoolSubpanel } from "./panel.js";
import { initPhotoViewer } from "./photo-viewer.js";
import { renderReference } from "./reference.js";
import { initSearch } from "./search.js";
import { initSidePanels } from "./side-panels.js";
import { renderSwitchBoxes } from "./switch-boxes.js";

async function start() {
  const data = await loadData();
  document.title += ` V${data.version}`;
  q("version").textContent = ` V${data.version}`;

  renderPanel(data);
  renderCircuits(data);
  renderPoolSubpanel(data);
  renderSwitchBoxes(data);
  renderReference(data);

  initLinkedControls(data); // before the side panels, so it gets the Escape key first
  initSidePanels();
  const refreshImpact = initBreakerImpact(data);
  initRoomDirectory(data, refreshImpact);
  initRelationships(data);
  initTracker(data);
  q("load-status").hidden = true; // before the floor plans, which may scroll into view
  initPhotoViewer();
  const openOnPlan = initFloorPlans(data);
  initSearch(data, openOnPlan); // after the side panels, which get the Escape key first

  // The browser looked for the #target before it was rendered, so navigate to it again.
  if (location.hash && q(location.hash.slice(1))) location.replace(location.hash);
}

start().catch((e) => {
  console.error(e);
  const status = q("load-status");
  status.hidden = false;
  status.textContent = `Could not load the circuit data (${e.message}). Don't rely on this page until it loads.`;
});
