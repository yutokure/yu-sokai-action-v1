import { applicationLocalization } from "./runtime.js";

const localizedAttributes = ["aria-label", "content", "placeholder", "title"];

function matchingNodes(container, selector) {
  const nodes = [...container.querySelectorAll(selector)];
  if (container.matches?.(selector)) nodes.unshift(container);
  return nodes;
}

export function localizeElements(container, localization = applicationLocalization) {
  for (const node of matchingNodes(container, "[data-l10n]")) {
    node.textContent = localization.t(node.getAttribute("data-l10n"));
  }
  for (const attribute of localizedAttributes) {
    const marker = `data-l10n-${attribute}`;
    for (const node of matchingNodes(container, `[${marker}]`)) {
      node.setAttribute(attribute, localization.t(node.getAttribute(marker)));
    }
  }
}

export function bindDocumentLocalization(document, localization = applicationLocalization) {
  const update = () => {
    document.documentElement.lang = localization.locale;
    if (localization.locale === "ja") document.documentElement.style?.removeProperty("--localized-ui-font");
    else document.documentElement.style?.setProperty("--localized-ui-font", localization.profile.fontFamily);
    localizeElements(document, localization);
  };
  update();
  return localization.onChange(update);
}
