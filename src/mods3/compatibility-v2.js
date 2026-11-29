import { createMacroRegionGenerator } from "../worldgen3/macro-region.js";
import { createMapFragment, setFragmentCollision } from "../worldgen3/map-fragment.js";

const SAFE_COLOR = /^#[0-9a-f]{3,8}$/i;

function slug(value, fallback) {
  const normalized = String(value || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return /^[a-z0-9]/.test(normalized) ? normalized : fallback;
}

function text(value, maximum = 240) {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function semver(value) {
  const match = String(value || "").match(/^(\d+)\.(\d+)\.(\d+)/);
  return match ? `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}` : "2.1.0";
}

function color(value, fallback) {
  return SAFE_COLOR.test(String(value || "")) ? String(value) : fallback;
}

function material(raw, index, prefix) {
  return {
    id: slug(raw?.id || raw?.name, `${prefix}-${index + 1}`),
    name: text(raw?.name || `${prefix} ${index + 1}`, 120),
    color: color(raw?.color, prefix === "floor" ? "#58606a" : "#293039"),
    pattern: slug(raw?.pattern, "solid"),
    ...(raw?.category ? { tags: [slug(raw.category, "legacy")] } : {})
  };
}

function safeLayout(layout) {
  if (!Array.isArray(layout) || layout.length < 3) return null;
  const rows = layout.slice(0, 1024).map(row => String(row).slice(0, 1024).replace(/[^.#01 ]/g, "#"));
  return Math.max(...rows.map(row => row.length)) >= 3 ? rows : null;
}

function convertTheme(raw, index, packId) {
  const id = slug(raw?.id, `theme-${index + 1}`);
  const materialId = `${id}-materials`;
  const decorationId = `${id}-decorations`;
  const atlasId = `${id}-atlas`;
  const pages = (Array.isArray(raw?.atlasPages) ? raw.atlasPages : []).slice(0, 32).map((page, pageIndex) => ({
    id: slug(page?.id, `page-${pageIndex + 1}`),
    asset: text(page?.path, 240),
    ...(Number.isInteger(page?.tileWidth) ? { tileWidth: page.tileWidth } : {}),
    ...(Number.isInteger(page?.tileHeight) ? { tileHeight: page.tileHeight } : {})
  })).filter(page => /^assets\/.+\.(?:png|webp|jpe?g)$/i.test(page.asset));
  const entries = (Array.isArray(raw?.props) ? raw.props : []).slice(0, 256).map((prop, propIndex) => ({
    id: slug(prop?.id || prop?.name, `prop-${propIndex + 1}`),
    name: text(prop?.name || prop?.kind || `prop ${propIndex + 1}`, 120),
    kind: slug(prop?.kind, "legacy-procedural")
  }));
  return {
    id,
    materialSet: {
      id: materialId,
      name: `${text(raw?.name || id, 100)} Materials`,
      floors: (Array.isArray(raw?.floors) ? raw.floors : []).slice(0, 256).map((value, itemIndex) => material(value, itemIndex, "floor")),
      walls: (Array.isArray(raw?.walls) ? raw.walls : []).slice(0, 256).map((value, itemIndex) => material(value, itemIndex, "wall")),
      proceduralOverlay: pages.length === 0
    },
    decorationSet: entries.length ? { id: decorationId, name: `${text(raw?.name || id, 100)} Decorations`, entries, placement: { mode: "sparse", density: 0.06 } } : null,
    imageAtlas: pages.length ? { id: atlasId, name: `${text(raw?.name || id, 100)} Atlas`, pages } : null,
    visualScene: {
      id,
      name: text(raw?.name || id, 120),
      materialSet: `${packId}:${materialId}`,
      ...(entries.length ? { decorationSets: [`${packId}:${decorationId}`] } : {}),
      backgrounds: [{ type: "solid", color: color(raw?.palette?.void, "#080b12"), opacity: 1 }],
      lighting: { ambientColor: color(raw?.palette?.glow, "#dbe8ff"), ambientIntensity: 0.55 }
    }
  };
}

export function convertV2ManifestToMod3(manifest) {
  if (!manifest || !["2", "2.0", "2.1"].includes(String(manifest.api))) throw new Error("MOD 2.1 manifestが必要です");
  const id = slug(manifest.id, "legacy-v2-pack");
  const themes = (Array.isArray(manifest.visuals?.themes) ? manifest.visuals.themes : []).slice(0, 32).map((theme, index) => convertTheme(theme, index, id));
  const themeIds = new Set(themes.map(theme => theme.id));
  const generators = (Array.isArray(manifest.generators) ? manifest.generators : []).slice(0, 4096).map((raw, index) => {
    const generatorId = slug(raw?.id, `generator-${index + 1}`);
    const layout = safeLayout(raw?.layout);
    return {
      id: generatorId,
      name: text(raw?.name || generatorId, 120),
      description: text(raw?.description, 2000),
      class: layout ? "whole-map" : "classic",
      capabilities: ["fixed"],
      kind: layout ? "fixed" : slug(raw?.kind || raw?.algorithm, "rooms"),
      ...(layout ? { layout } : {}),
      ...(themeIds.has(String(raw?.visualProfile)) ? { visualScene: `${id}:${String(raw.visualProfile)}` } : {})
    };
  });
  return Object.freeze({
    api: "3.0-internal",
    sourceApi: String(manifest.api),
    id,
    name: text(manifest.name || id, 120),
    version: semver(manifest.version),
    author: text(manifest.author || "Unknown", 120),
    description: text(manifest.description, 2000),
    generators: Object.freeze(generators),
    materialSets: Object.freeze(themes.map(theme => theme.materialSet)),
    imageAtlases: Object.freeze(themes.map(theme => theme.imageAtlas).filter(Boolean)),
    visualScenes: Object.freeze(themes.map(theme => theme.visualScene)),
    decorationSets: Object.freeze(themes.map(theme => theme.decorationSet).filter(Boolean)),
    droppedGameplayFields: Object.freeze(["blocks", "enemyFamily", "hazards", "enemies", "rewards", "rules"])
  });
}

export function legacyGridToFragment(map, bounds) {
  const fragment = createMapFragment(bounds);
  for (let y = 0; y < bounds.height; y++) {
    for (let x = 0; x < bounds.width; x++) setFragmentCollision(fragment, bounds.x + x, bounds.y + y, map.grid[y]?.[x] ? 1 : 0);
  }
  if (map.visualProfile) fragment.visualTags.add(`legacy-visual:${map.visualProfile}`);
  if (map.generatorMeta?.stableKey) fragment.visualTags.add(`legacy-generator:${map.generatorMeta.stableKey}`);
  fragment.compatibility = {
    visualProfile: map.visualProfile || null,
    generatorMeta: map.generatorMeta || null,
    addonId: map.addonId || null,
    generatorName: map.generatorName || null,
    tileMeta: map.tileMeta || null,
    fixed: map.fixed || null
  };
  return fragment;
}

export function registerLegacyGeneratorsInMod3(registry, { getCatalog, generateMap, chunkSize = 32 } = {}) {
  if (!registry || typeof getCatalog !== "function" || typeof generateMap !== "function") throw new Error("legacy互換ホストのAPIが不足しています");
  const registered = [];
  for (const catalogEntry of getCatalog()) {
    const id = String(catalogEntry.id);
    const wholeMap = context => {
      const generated = generateMap({ width: context.bounds.width, height: context.bounds.height,
        seed: context.seed, type: id, floor: context.floor || 1, maxFloor: context.maxFloor || 10 });
      const fragment = legacyGridToFragment(generated, context.bounds);
      if (generated.type && generated.type !== id) fragment.compatibility.legacyFallbackType = generated.type;
      return fragment;
    };
    const chunked = createMacroRegionGenerator(wholeMap, { generatorId: id, chunkSize });
    registry.registerGenerator({
      id,
      name: catalogEntry.name || id,
      description: catalogEntry.description || "",
      class: "macro-region",
      capabilities: ["fixed", "chunked"],
      role: "independent",
      family: "legacy",
      profile: Object.freeze({
        topologyTags: Object.freeze(["legacy"]),
        playStyle: Object.freeze(["hybrid"]),
        eligibleFor: Object.freeze(["chaos-biome"]),
        regionSafe: true,
        modifierSafe: false,
        requiredSemantics: Object.freeze([]),
        providedMasks: Object.freeze([]),
        costClass: "medium"
      }),
      compatibilitySource: catalogEntry.source || "legacy",
      compatibilityProvider: catalogEntry.addonId ?? null,
      ...(catalogEntry.runLifecycle ? { runLifecycle: catalogEntry.runLifecycle } : {})
    }, context => Number.isInteger(context.chunkX) && Number.isInteger(context.chunkY)
      ? chunked({ ...context, worldSeed: context.worldSeed ?? context.seed })
      : wholeMap(context));
    registered.push(id);
  }
  return Object.freeze(registered);
}
