import { semanticBindingForMap } from "./core-visuals/semantic-migration.js";
import { safeWorldMapCellCoordinates } from "./full-map-view.js";
import { resolveLegacyVisualProfile } from "./legacy-visuals.js";
import { qualifyMod3Reference, resolveGameplayVisualSceneDefinition } from "./mods3/gameplay-scene-binding.js";
import { getVisualTheme, isVisualThemeRegistered, VISUAL_THEMES } from "./visuals.js";

// The first entry selects the character sheet family. The optional second
// entry selects an existing, more specific standard music pool.
const CORE_SCENE_THEMES = new Map([
  ["core:scene-medieval-castle", ["castle", "CM"]],
  ["core:scene-east-asian-shrine", ["castle", "CE"]],
  ["core:scene-village-domestic", ["castle"]],
  ["core:scene-verdant-forest", ["verdant", "VF"]],
  ["core:scene-wetland-fungal", ["verdant", "VS"]],
  ["core:scene-prehistoric-tribal", ["verdant"]],
  ["core:scene-solarpunk-eco-future", ["verdant"]],
  ["core:scene-arid-frontier", ["desert", "DA"]],
  ["core:scene-volcanic-infernal", ["desert", "DV"]],
  ["core:scene-waterways-coast", ["coast", "CW"]],
  ["core:scene-reef-undersea", ["coast", "CR"]],
  ["core:scene-ice-snow", ["coast", "CI"]],
  ["core:scene-neon-cyber", ["neon", "NC"]],
  ["core:scene-modern-metropolis", ["neon"]],
  ["core:scene-space-hologram", ["factory", "NS"]],
  ["core:scene-industrial-factory", ["factory", "FI"]],
  ["core:scene-laboratory-facility", ["factory", "FL"]],
  ["core:scene-steampunk-clockwork", ["factory"]],
  ["core:scene-post-apocalyptic-scrapyard", ["factory"]],
  ["core:scene-dream-festival", ["abstract", "AD"]],
  ["core:scene-crystal-geometric", ["abstract", "AG"]],
  ["core:scene-celestial-sky", ["abstract", "AD"]],
  ["core:scene-paper-ink", ["abstract"]],
  ["core:scene-toy-candy", ["abstract", "AD"]],
  ["core:scene-microscopic-cellular", ["abstract"]],
  ["core:scene-minimalist-bauhaus", ["abstract"]],
  ["core:scene-gothic-horror", ["void", "XH"]],
  ["core:scene-cosmic-void", ["void", "XC"]],
  ["core:scene-organic-corruption", ["void", "XP"]],
  ["core:scene-alien-biotech", ["void", "XP"]]
]);

// Existing atlas-led scenes may have no coreStyle, or use neutral geometry.
// Use their registered resource/pack IDs so released MOD archives stay intact.
const MOD_SCENE_THEMES = new Map([
  ["worldgen-biomes:openland", ["verdant"]],
  ["worldgen-biomes:highland", ["verdant"]],
  ["worldgen-biomes:signature-chalk", ["verdant"]],
  ["worldgen-biomes:signature-windbreak", ["verdant"]],
  ["worldgen-biomes:identity-open-farmland", ["verdant"]],
  ["worldgen-biomes:identity-open-mosaic", ["verdant"]],
  ["worldgen-biomes:identity-road-pilgrim", ["castle", "CE"]],
  ["worldgen-biomes:identity-road-ancient", ["castle"]]
]);
const MOD_PACK_THEMES = new Map([
  ["fantasy-sylvan", ["verdant", "VF"]],
  ["fantasy-crown", ["castle", "CM"]],
  ["fantasy-arcane", ["abstract", "AD"]],
  ["fantasy-celestial", ["abstract", "AD"]],
  ["fantasy-sunlands", ["desert", "DA"]],
  ["fantasy-jade", ["castle", "CE"]],
  ["fantasy-frost", ["coast", "CI"]],
  ["fantasy-deepforge", ["factory", "DV"]],
  ["fantasy-tidemire", ["coast", "CW"]],
  ["fantasy-ruins", ["castle"]],
  ["fantasy-shadow", ["void", "XH"]],
  ["fantasy-infernal", ["desert", "DV"]],
  ["fantasy-realms-worldgen-compositions", ["abstract", "AD"]]
]);

function taggedTheme(definition) {
  // A Generator, fixed map, Geography, or VisualScene may opt into an
  // existing gameplay theme with its usual resource tags.
  return VISUAL_THEMES.find(theme => definition?.tags?.includes(`gameplay-theme-${theme.id}`))?.id;
}

function sceneTheme(selection) {
  const sceneRef = selection?.sceneRef;
  const sceneDefinition = selection?.sceneDefinition;
  const tagged = taggedTheme(sceneDefinition);
  return (tagged ? [tagged] : null)
    || CORE_SCENE_THEMES.get(sceneDefinition?.coreStyle?.theme || sceneRef)
    || MOD_SCENE_THEMES.get(sceneRef)
    || MOD_PACK_THEMES.get(sceneDefinition?.packId || sceneRef?.split(":")[0]);
}

function geographySpawnScene(map, runtime, spawn) {
  const categories = map.geographyBiomeCategories;
  const world = map.worldMap;
  if (!categories?.length || !world || !spawn) return null;
  const point = safeWorldMapCellCoordinates(map, Math.floor(spawn.x), Math.floor(spawn.y));
  // Fixed peeks outside the map use a neutral tile with biome 0. An absent
  // chunk has no biome either, so only read terrain already admitted at spawn.
  if (!point || (world.mode === "fixed" && !world.inBounds(point.x, point.y))) return null;
  const biomeIndex = world.peekTileAt(point.x, point.y)?.biome;
  if (!Number.isSafeInteger(biomeIndex)) return null;
  const category = categories.find((row, index) => (row.index ?? index) === biomeIndex);
  const biomeRef = qualifyMod3Reference(category?.biome ?? category?.id, map.mod3.definition.packId);
  const biome = biomeRef && runtime.resource("biome", biomeRef);
  if (!biome) return null;
  const generatorRef = qualifyMod3Reference(biome.generator, biome.packId);
  const generator = generatorRef && runtime.resource("generator", generatorRef);
  const generatorSceneRef = qualifyMod3Reference(generator?.visualScene, generator?.packId);
  const generatorScene = generatorSceneRef && runtime.resource("visualScene", generatorSceneRef);
  if (generatorScene) return { sceneRef: generatorSceneRef, sceneDefinition: generatorScene };
  const sceneRef = qualifyMod3Reference(biome.visualScene, biome.packId);
  const sceneDefinition = sceneRef && runtime.resource("visualScene", sceneRef);
  return sceneDefinition ? { sceneRef, sceneDefinition } : null;
}

export function resolveGameplayMapTheme(map, runtime, { fallbackTheme = 0, spawn = null } = {}) {
  const definition = map?.mod3?.definition;
  const sceneSelection = resolveGameplayVisualSceneDefinition(map, runtime);
  const legacy = !definition && resolveLegacyVisualProfile(map, { fallbackTheme });
  const explicitTheme = taggedTheme(definition)
    || [map?.visualProfile, sceneSelection?.sceneRef].find(isVisualThemeRegistered);
  const biomeScene = definition && runtime && !sceneSelection?.sceneRef
    ? geographySpawnScene(map, runtime, spawn)
    : null;
  const scene = biomeScene || sceneSelection;
  const builtinScene = map && !definition && !legacy?.legacy ? semanticBindingForMap(map).theme : null;
  const [enemyThemeId, musicProfile = null] = (explicitTheme ? [explicitTheme] : null)
    || (legacy?.legacy ? [legacy.baseThemeId, legacy.profileCode] : null)
    || sceneTheme(scene)
    || MOD_PACK_THEMES.get(definition?.packId)
    || CORE_SCENE_THEMES.get(builtinScene)
    || [fallbackTheme];
  const enemyTheme = getVisualTheme(enemyThemeId);
  return Object.freeze({
    sceneId: scene?.sceneRef || builtinScene,
    enemyTheme,
    musicThemeId: VISUAL_THEMES[enemyTheme.enemyFamily].id,
    musicProfile
  });
}
