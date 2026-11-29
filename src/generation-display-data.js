import { t } from "./localization/index.js";
import { generationNameKey } from "./localization/ja-generation-names.js";

function ownLabel(group, id) {
  const key = generationNameKey(group, id);
  return key ? t(key) : "";
}

function worldgenBiomeName(id) {
  const match = /^([a-z]+)-world-([a-z]+)$/u.exec(id);
  const theme = match && ownLabel("theme", match[1]);
  const shape = match && ownLabel("shape", match[2]);
  return theme && shape ? t("generation-name.theme-shape", { theme, shape }) : ownLabel("biome", id);
}

function goldenName(id) {
  const divider = id.indexOf("-");
  const realm = ownLabel("realm", id.slice(0, divider));
  const variant = ownLabel("golden-variant", id.slice(divider + 1));
  return realm && variant ? t("generation-name.realm-variant", { realm, variant }) : ownLabel("golden-recipe", id);
}

function crossRealmName(id) {
  const pair = /^([a-z]+)-([a-z]+)-confluence$/u.exec(id);
  const first = pair && ownLabel("realm", pair[1]);
  const second = pair && ownLabel("realm", pair[2]);
  if (first && second) return t("generation-name.realm-confluence", { first, second });
  const composition = /^fantasy-world-(\d+)-([a-z-]+)$/u.exec(id);
  const style = composition && ownLabel("composition", composition[2]);
  if (!style) return "";
  // Repeat compositions differ in scale and regional ordering.
  return Number(composition[1]) >= 16 ? t("generation-name.outer-world", { style }) : t("generation-name.inner-world", { style });
}

export function builtinGenerationName(id) {
  return ownLabel("builtin", id);
}

export function officialGenerationName(reference) {
  const separator = reference.indexOf(":");
  if (separator < 0) return builtinGenerationName(reference) || ownLabel("legacy", reference);
  const pack = reference.slice(0, separator);
  const id = reference.slice(separator + 1);
  switch (pack) {
    case "worldgen-biomes": return worldgenBiomeName(id);
    case "fantasy-realms-golden-recipes": return goldenName(id);
    case "fantasy-realms-worldgen-compositions": return crossRealmName(id);
    case "worldgen45-showcase": return ownLabel("showcase", id);
    case "worldgen-research-algorithms": return researchName(id);
    case "core-visual-showcase": return id === "showcase" ? t("generation-name.core-showcase") : "";
    default: return "";
  }
}

function researchName(id) {
  if (id.startsWith("hybrid-")) return ownLabel("pipeline", id.slice(7));
  if (id.startsWith("preset-")) {
    const name = ownLabel("kernel", id.slice(7));
    return name ? t("generation-name.adjusted", { name }) : "";
  }
  return id.endsWith("-kernel") ? ownLabel("kernel", id.slice(0, -7)) : "";
}
