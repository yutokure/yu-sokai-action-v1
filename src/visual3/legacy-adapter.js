import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import {
  LEGACY_VISUAL_PROFILES,
  legacyFloorTypeCategory,
  legacyTextureCategory
} from "../legacy-visual-registry.js";

const PROFILE_SCENES = Object.freeze({
  I: "core:scene-geometry-neutral",
  CM: "core:scene-medieval-castle",
  CE: "core:scene-east-asian-shrine",
  VF: "core:scene-verdant-forest",
  VS: "core:scene-wetland-fungal",
  DA: "core:scene-arid-frontier",
  DV: "core:scene-volcanic-infernal",
  CW: "core:scene-waterways-coast",
  CR: "core:scene-reef-undersea",
  CI: "core:scene-ice-snow",
  NC: "core:scene-neon-cyber",
  NS: "core:scene-space-hologram",
  FI: "core:scene-industrial-factory",
  FL: "core:scene-laboratory-facility",
  AD: "core:scene-dream-festival",
  AG: "core:scene-crystal-geometric",
  XH: "core:scene-gothic-horror",
  XC: "core:scene-cosmic-void",
  XP: "core:scene-organic-corruption"
});

const CATEGORY_TINTS = Object.freeze({
  water: ["#438fc2", "water"],
  reef: ["#d981a8", "water"],
  ice: ["#83c5d1", "ice"],
  volcanic: ["#a94427", "hazard"],
  corruption: ["#7b4d87", "corruption"],
  portal: ["#806bd4", "portal"],
  nature: ["#6a8c2f", "vegetation"],
  shrine: ["#c99a68", "shrine"],
  industrial: ["#8e9ca9", "industrial"],
  abstract: ["#9c7fe8", "abstract"],
  medieval: ["#b9b5ac", "stone"],
  festive: ["#e2a34f", "festive"],
  hazard: ["#b9482e", "hazard"],
  route: ["#9b805d", "route"],
  glow: ["#94e5ff", "glow"]
});

function stableKey(map) {
  return String(map?.generatorMeta?.stableKey || `${map?.addonId || "legacy"}/${map?.type || "unknown"}`)
    .toLowerCase().replace(/[^a-z0-9/_-]+/g, "-").slice(0, 120);
}

function profileCodeFor(map, renderPlan) {
  return String(renderPlan?.profileCode || map?.semanticMigration?.source || "I").replace(/^legacy-profile:/, "")
    .split(":").at(-1) || "I";
}

function sceneForProfile(profileCode, fallbackTheme = null) {
  const sceneId = PROFILE_SCENES[profileCode]
    || (String(fallbackTheme || "").startsWith("core:") ? String(fallbackTheme) : PROFILE_SCENES.I);
  return CORE_VISUAL_LIBRARY.resources.scenes.find(scene => scene.id === sceneId)
    || CORE_VISUAL_LIBRARY.resources.scenes.find(scene => scene.id === PROFILE_SCENES.I);
}

function valuesAt(map, collection, x, y) {
  return map?.tileMeta?.[collection]?.get?.(`${x},${y}`) || null;
}

export function legacyTileVisualTags(map, x, y) {
  const categories = new Set();
  const floorCategory = legacyFloorTypeCategory(valuesAt(map, "floorTypes", x, y));
  const textureCategory = legacyTextureCategory(valuesAt(map, "textures", x, y));
  if (floorCategory) categories.add(floorCategory);
  if (textureCategory) categories.add(textureCategory);
  return Object.freeze([...categories].sort().map(category => `legacy:${category}`));
}

function categoriesForMap(map) {
  const categories = new Set();
  for (const value of map?.tileMeta?.floorTypes?.values?.() || []) {
    const category = legacyFloorTypeCategory(value);
    if (category) categories.add(category);
  }
  for (const value of map?.tileMeta?.textures?.values?.() || []) {
    const category = legacyTextureCategory(value);
    if (category) categories.add(category);
  }
  return [...categories].sort();
}

function treatmentSet(map, category, index) {
  const [tint, tag] = CATEGORY_TINTS[category] || ["#7d8793", category];
  const id = `legacy-v1:${stableKey(map)}:treatment-${String(index + 1).padStart(2, "0")}`;
  return Object.freeze({
    id,
    localId: id.split(":").at(-1),
    packId: "legacy-v1",
    resourceType: "surfaceTreatmentSet",
    name: `Legacy ${category} treatment`,
    target: "floor",
    filters: { semanticTags: [`legacy:${category}`] },
    entries: Object.freeze([Object.freeze({
      id: `category-${category}`,
      tint,
      semanticTags: [`legacy:${category}`, tag],
      opacity: category === "glow" ? .16 : .1,
      blend: category === "hazard" || category === "volcanic" ? "source-over" : "multiply",
      placement: { mode: "random", density: category === "route" ? .18 : .32 }
    })]),
    placement: { mode: "random", density: .55 },
    criticalCellExclusion: true,
    decorationDensity: 1
  });
}

/**
 * Translate a legacy-v1 render plan into declarative Core visual resources.
 * The adapter never writes collision, object, or minimap decisions.
 */
export function createLegacyVisualAdapter(map, renderPlan, { coreVisualLibrary = CORE_VISUAL_LIBRARY } = {}) {
  const profileCode = profileCodeFor(map, renderPlan);
  const profile = LEGACY_VISUAL_PROFILES[profileCode] || LEGACY_VISUAL_PROFILES.I;
  const scene = sceneForProfile(profileCode, renderPlan?.baseThemeId || map?.semanticMigration?.theme);
  const categories = categoriesForMap(map);
  const surfaceTreatmentSets = categories.map((category, index) => treatmentSet(map, category, index));
  const source = renderPlan?.source || "legacy-fallback";
  const diagnostics = [];
  if (source === "legacy-inference") diagnostics.push("legacy-v1-inference-fallback");
  if (source === "legacy-fallback") diagnostics.push("legacy-v1-neutral-profile");
  for (const hint of renderPlan?.ignoredHints || []) diagnostics.push(`ignored:${hint}`);
  const sceneId = `legacy-v1:${stableKey(map)}:scene`;
  const adaptedScene = Object.freeze({
    ...scene,
    id: sceneId,
    localId: "scene",
    packId: "legacy-v1",
    resourceType: "visualScene",
    // Keep the explicit Core theme scene's decoration ownership and append
    // only visual-only legacy treatments.
    surfaceTreatmentSets: Object.freeze([
      ...(scene.surfaceTreatmentSets || []),
      ...surfaceTreatmentSets.map(set => set.id)
    ]),
    coreStyle: Object.freeze({
      ...(scene.coreStyle || {}),
      decorationDensity: Math.max(0, Math.min(4, Number(scene.coreStyle?.decorationDensity ?? 1) || 1))
    })
  });
  return Object.freeze({
    profileCode,
    profile,
    scene: adaptedScene,
    surfaceTreatmentSets: Object.freeze(surfaceTreatmentSets),
    decorationSets: Object.freeze([...(scene.decorationSets || [])]),
    categories: Object.freeze(categories),
    diagnostics: Object.freeze(diagnostics),
    source,
    tileTags: legacyTileVisualTags
  });
}

export function legacyProfileSceneCatalog() {
  return PROFILE_SCENES;
}
