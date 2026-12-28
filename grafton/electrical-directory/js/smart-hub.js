// The hub that connects the smart switches to the app: what its label says, with a photo of it.
import { h, q } from "./dom.js";

export function renderSmartHub({ smart_hub: hub }) {
  const { path, label } = hub.photo;
  const facts = [
    ["Model", hub.model],
    ["Serial number", hub.serial ?? "Not recorded"],
    ["Power", hub.power],
    ["Network", hub.network],
    ["FCC ID", hub.fcc_id],
    ["Help", h("a", { href: hub.support_url, rel: "noopener", target: "_blank" }, "Lutron support for this hub")],
  ];
  q("smart-hub-card").replaceChildren(
    h(
      "figure",
      null,
      h(
        "a",
        { class: "photo-open", "data-caption": label, href: path },
        h("img", { alt: label, loading: "lazy", src: path }),
      ),
    ),
    h(
      "div",
      null,
      h("h3", null, hub.name),
      h(
        "dl",
        null,
        facts.map(([name, value]) => h("div", null, h("dt", null, name), h("dd", null, value))),
      ),
    ),
  );
}
