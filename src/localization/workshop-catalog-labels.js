import { LOCALES } from "./locales.js";
import authoredLabelGroups from "./official-workshop-authored-labels.json" with { type: "json" };
import stockLabelGroups from "./workshop-stock-labels.json" with { type: "json" };

const localeColumns = new Map(LOCALES.map(({ id }, index) => [id, index]));

function labelLookup(groups) {
  const entries = new Map();
  for (const [original, references, ...labels] of groups) {
    const entry = { original, labels };
    for (const reference of references) entries.set(reference, entry);
  }
  return (reference, original, locale) => {
    const entry = entries.get(reference);
    if (!entry || entry.original !== original) return undefined;
    return entry.labels[localeColumns.get(locale)];
  };
}

export const workshopAuthoredLabel = labelLookup(authoredLabelGroups);
export const workshopStockLabel = labelLookup(stockLabelGroups);
