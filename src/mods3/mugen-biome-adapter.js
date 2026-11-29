import { qualifyMod3Reference } from "./pack-identity.js";

export function currentMugenBiomeEntries(runtime, catalog) {
  return Array.from(runtime.resourcesOfType("biome")?.values() ?? [])
    .filter(biome => !/^mega-mega-expansion-(?:core|t\d\d)$/.test(biome.packId || ""))
    .map(biome => {
      const generator = qualifyMod3Reference(biome.generator, biome.packId);
      const entry = catalog.find(row => row.sourceSystem !== "worldgen45"
        && ((row.kind === "generator" && row.id === generator) || (row.kind === "catalog-recipe" && row.id === generator)));
      const kind = entry?.kind ?? "generator";
      const id = entry?.id ?? generator ?? biome.id;
      return { key: "biome:" + biome.id, kind, id, generationType: { kind, id },
        sourcePackId: biome.packId, biomeRef: biome.id, tags: biome.tags,
        ...(entry ? {} : { unavailableReason: "BiomeのGeneratorまたはRecipeが利用できません" }) };
    });
}

export function mugenBiomeBinding(runtime, biomeRef, entry) {
  if (!biomeRef) return null;
  const biome = runtime.resource("biome", biomeRef);
  if (!biome || qualifyMod3Reference(biome.generator, biome.packId) !== entry.id
    || !["generator", "catalog-recipe"].includes(entry.kind) || entry.sourceSystem === "worldgen45") {
    throw new Error("Biomeの実行リソースを確認できません: " + biomeRef);
  }
  const visualScene = qualifyMod3Reference(biome.visualScene, biome.packId);
  const audioScene = qualifyMod3Reference(biome.audioScene, biome.packId);
  if (visualScene && !runtime.resource("visualScene", visualScene) || audioScene && !runtime.resource("audioScene", audioScene)) {
    throw new Error("Biomeに指定されたシーンがありません: " + biomeRef);
  }
  return { biomeRef, visualScene, audioScene };
}

export function applyMugenBiomeToFragment(fragment, binding) {
  // The visit owns the Biome channel for all cells of the declared generator.
  return binding ? { ...fragment, biomeMap: new Uint16Array(fragment.biomeMap.length) } : fragment;
}
