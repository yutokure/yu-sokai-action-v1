import release from "../mme-release-candidates.generated.json" with { type: "json" };
import { names01To06 } from "./mme-world-names/names-01-06.js";
import { names07To12 } from "./mme-world-names/names-07-12.js";
import { names13To18 } from "./mme-world-names/names-13-18.js";
import { names19To24 } from "./mme-world-names/names-19-24.js";

const addedLocales = ["ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const translations = new Map();
for (const table of [names01To06, names07To12, names13To18, names19To24]) {
  for (const line of table.trim().split("\n")) {
    const [id, ...labels] = line.split("|");
    if (translations.has(id) || labels.length !== addedLocales.length || labels.some(label => !label.trim())) {
      throw new TypeError(`Incomplete MME display name row: ${id}`);
    }
    translations.set(id, Object.fromEntries(addedLocales.map((locale, index) => [locale, labels[index]])));
  }
}

const names = new Map(release.worlds.flatMap(world => {
  // The published catalog remains the source of the Japanese and English names.
  const variants = Object.freeze({ ...translations.get(world.logicalWorldId), ...world.name });
  return [[world.logicalWorldId, variants], [world.worldGeographyRef, variants]];
}));

export function mmeWorldNameVariants(reference) {
  return names.get(reference);
}
