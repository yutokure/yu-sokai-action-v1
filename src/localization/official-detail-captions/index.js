import { LOCALES } from "../locales.js";
import { captions as fantasyGenerators } from "./fantasy-generators.js";
import { captions as fantasyRecipes } from "./fantasy-recipes.js";
import { captions as mmeGeography } from "./mme-geography.js";
import { captions as showcaseResearch } from "./showcase-research.js";
import { captions as worldgenBiomes } from "./worldgen-biomes.js";

const byPack = new Map();
const localeColumn = new Map(LOCALES.map(({ id }, column) => [id, column]));
for (const rows of [fantasyGenerators, fantasyRecipes, mmeGeography, showcaseResearch, worldgenBiomes]) {
  for (const [packId, key, ...texts] of rows) {
    if (!byPack.has(packId)) byPack.set(packId, new Map());
    const resources = byPack.get(packId);
    if (resources.has(key) || texts.length !== LOCALES.length || texts.some(text => !text.trim())) {
      throw new TypeError(`Invalid official resource caption: ${packId}:${key}`);
    }
    resources.set(key, texts);
  }
}

export function officialDetailCaption(packId, key, locale) {
  return byPack.get(packId)?.get(key)?.[localeColumn.get(locale)];
}
