import { FIXED_MAP_200_PACKS } from "../fixed-map-200-catalog.js";
import mmeRelease from "../mme-release-candidates.generated.json" with { type: "json" };
import { defineMessages, t } from "./runtime.js";

const mmeCategories = new Map(mmeRelease.worlds.map(world => [world.category, world.categoryNameJa]));

defineMessages("official-world", [
  ...[...mmeCategories].map(([id, name]) => [`mme-category.${id.toLowerCase()}`, name]),
  ...FIXED_MAP_200_PACKS.flatMap(pack => [
    [`fixed-theme.${pack.runtimePackId}`, pack.nameJa],
    ...pack.maps.map(map => [`fixed-map.${map.localId}`, map.name])
  ]),
  ["fixed-maps", "Fixed Map 200（全体）"],
  ["fixed-theme-label", "{gate} {name}"]
]);

export function mmeCategoryLabel(id) {
  return mmeCategories.has(id) ? t(`official-world.mme-category.${id.toLowerCase()}`) : "";
}

export function fixedMapThemeLabel(pack) {
  return t("official-world.fixed-theme-label", {
    gate: pack.gate,
    name: fixedMapThemeName(pack)
  });
}

export function fixedMapThemeName(pack) {
  return t(`official-world.fixed-theme.${pack.runtimePackId}`);
}

export function fixedMapName(map) {
  return t(`official-world.fixed-map.${map.localId}`);
}
