import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { attachSemanticWorldMap } from "../core-visuals/semantic-migration.js";
import { validateObjectPlacements } from "../core-visuals/bindings.js";
import { generationCatalogEntry, normalizeGenerationType } from "../generation-types.js";
import { findNearestFloor, reachableCells } from "../generator.js";
import { buildLegacyVisualRenderPlan } from "../legacy-visuals.js";
import { legacyGridToFragment } from "../mods3/compatibility-v2.js";
import { stableStringify } from "../mods3/hash.js";
import { qualifyMod3Reference } from "../mods3/pack-identity.js";
import { applyMapFragment, createMapFragment, fragmentCollision, fragmentHashInput } from "../worldgen3/map-fragment.js";
import { FixedWorldMap } from "../worldgen3/world-map.js";
import { snapshotCoveringFragments, snapshotCoversBounds } from "../worldgen3/world-snapshot.js";
import { workshopActiveTerrainBindings } from "./dependencies.js";
import { createSceneDocument, MAX_SCENE_EDGE, projectTerrain } from "./scene.js";

const INDEPENDENT_MODES = new Set(["blockdim", "nested", "special", "mugen", "mugen-legacy", "mme", "mme-hybrid"]);
const LEGACY_TILE_CHANNELS = ["floorColors", "wallColors", "floorTypes", "textures"];

function importBounds(map) {
  const width = map.grid?.[0]?.length;
  const height = map.grid?.length;
  const bounds = map.objectiveBounds ?? map.worldMap?.fragment?.bounds
    ?? { x: map.originX ?? 0, y: map.originY ?? 0, width, height };
  const { x, y } = bounds;
  if (!Array.isArray(map.grid) || ![x, y, width, height, x + width, y + height].every(Number.isSafeInteger)
      || width < 3 || height < 3 || width > MAX_SCENE_EDGE || height > MAX_SCENE_EDGE
      || width !== bounds.width || height !== bounds.height
      || (map.width != null && width !== map.width) || (map.height != null && height !== map.height)
      || (map.originX != null && x !== map.originX) || (map.originY != null && y !== map.originY)) {
    throw new Error(t("workshop-operation.import-finite-range"));
  }
  for (const row of map.grid) {
    if ((!Array.isArray(row) && !ArrayBuffer.isView(row)) || row.length !== width) {
      throw new Error(t("workshop-operation.import-rectangle"));
    }
    for (const value of row) {
      if (value !== 0 && value !== 1) throw new Error(t("workshop-operation.import-invalid-collision"));
    }
  }
  return { x, y, width, height };
}

function sameBounds(left, right) {
  return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
}

function materializedTerrain(map, bounds, snapshot) {
  const world = map.worldMap;
  if (!world && !map.infiniteScenery && !map.mod3) {
    const legacyMap = { ...map, grid: map.grid.map(row => Array.from(row)) };
    legacyMap.worldMap = new FixedWorldMap(legacyGridToFragment(legacyMap, bounds), { forceBorder: false });
    return attachSemanticWorldMap(legacyMap, buildLegacyVisualRenderPlan(legacyMap)).worldMap.fragment;
  }
  if (world?.mode === "chunked") {
    if (!Array.isArray(snapshot) || !snapshotCoversBounds(snapshot, bounds)) {
      throw new Error(t("workshop-operation.import-finite-generated"));
    }
    const terrain = createMapFragment(bounds);
    for (const fragment of snapshotCoveringFragments(snapshot, bounds)) {
      applyMapFragment(terrain, fragment, "overlay");
      if (fragment.compatibility?.collisionSource === "explicit") terrain.compatibility = { collisionSource: "explicit" };
    }
    return terrain;
  }
  if (!map.infiniteScenery && world?.fragment?.bounds && (!world.mode || world.mode === "fixed")
      && sameBounds(world.fragment.bounds, bounds)) {
    return world.fragment;
  }
  throw new Error(t("workshop-operation.import-unsupported-format"));
}

function assertCollisionMatches(terrain, grid, bounds) {
  for (let y = 0; y < bounds.height; y++) {
    for (let x = 0; x < bounds.width; x++) {
      if (fragmentCollision(terrain, x + bounds.x, y + bounds.y) !== grid[y][x]) {
        throw new Error(t("workshop-operation.import-collision-mismatch"));
      }
    }
  }
}

function centerOfCell(cell) {
  if (!Number.isSafeInteger(cell?.x) || !Number.isSafeInteger(cell?.y)) {
    throw new Error(t("workshop-operation.import-invalid-endpoints"));
  }
  return { x: cell.x + 0.5, y: cell.y + 0.5 };
}

function encodeLegacyTileMeta(metadata) {
  if (!metadata) return null;
  return {
    ...Object.fromEntries(LEGACY_TILE_CHANNELS.map(key => [key, Array.from(metadata[key] ?? [])])),
    ...(metadata.ambient ? { ambient: metadata.ambient } : {})
  };
}

export function restoreWorkshopLegacyMapMetadata(map, document) {
  const compatibility = document.terrain.compatibility;
  if (!compatibility) return;
  const { tileMeta, visualProfile, generatorMeta, addonId, generatorName } = compatibility;
  Object.assign(map, { visualProfile, generatorMeta, addonId, generatorName });
  if (tileMeta) {
    map.tileMeta = { ambient: structuredClone(tileMeta.ambient) };
    for (const key of LEGACY_TILE_CHANNELS) {
      const entries = Array.isArray(tileMeta[key])
        ? tileMeta[key].filter(entry => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string")
        : [];
      map.tileMeta[key] = new Map(structuredClone(entries));
    }
  }
}

function importedPresentation(map) {
  const definition = map.mod3?.definition;
  if (!definition?.packId) return null;
  return {
    ...(definition.id ? { resourceId: definition.id, packId: definition.packId } : {}),
    ...(definition.kind === "fixed-image" || definition.kind === "fixed-tile" ? { fixedKind: definition.kind } : {}),
    visualScene: qualifyMod3Reference(map.mod3.visualScene || definition.visualScene, definition.packId),
    audioScene: qualifyMod3Reference(map.mod3.audioScene || definition.audioScene, definition.packId)
  };
}

export function resolveWorkshopSourcePresentation({ source, dependencies }, runtime, catalog, canUseEntry, definitionFor) {
  const presentation = source.presentation;
  if (presentation == null) return null;
  const { resourceId, packId, fixedKind } = presentation;
  const matchesResource = entry => (entry.resourceId ?? entry.id) === resourceId && entry.sourcePackId === packId;
  const matchesKind = entry => source.kind === (entry.kind === "fixed-map" ? "fixed-map" : "generated");
  const candidates = source.generationType == null
    ? catalog.filter(entry => matchesResource(entry) && matchesKind(entry) && canUseEntry(entry))
    : [generationCatalogEntry(source.generationType, catalog)];
  const entry = candidates.length === 1 ? candidates[0] : null;
  if (!resourceId || !packId || !entry || !matchesResource(entry) || !matchesKind(entry) || !canUseEntry(entry)
      || !dependencies.some(pin => pin.packId === packId)) {
    throw new Error(t("workshop-operation.import-material-version"));
  }
  const definition = definitionFor(entry);
  const actualFixedKind = entry.kind === "fixed-map" ? definition?.kind : null;
  if (definition?.id !== resourceId || definition.packId !== packId || (fixedKind ?? null) !== actualFixedKind) {
    throw new Error(t("workshop-operation.import-material-version"));
  }
  // Recipes use the Generator's scene declarations. Catalog materialization
  // already qualified and checked this same Generator edge when publishing it.
  const sceneSource = entry.kind === "catalog-recipe"
    ? runtime.resource("generator", qualifyMod3Reference(definition.generator, definition.packId)) : definition;
  const inherited = {};
  for (const type of ["visualScene", "audioScene"]) {
    const expected = qualifyMod3Reference(sceneSource?.[type], sceneSource?.packId);
    if (presentation[type] != null && presentation[type] !== expected) {
      throw new Error(t("workshop-operation.import-scene-mismatch"));
    }
    const owner = expected && runtime.packById(runtime.resource(type, expected)?.packId);
    // Earlier saved recipes pin only the originating pack. Keep their exact
    // declared scene edge through the active Registry's validated dependency.
    if (owner && source.generation != null && !dependencies.some(pin => pin.packId === owner.id)) {
      throw new Error(t("workshop-operation.import-scene-version"));
    }
    inherited[type] = expected;
  }
  return { definition, ...inherited };
}

export function importWorkshopMap(map, { name, theme, entryMode, snapshot, dependencies = [], generation = null } = {}) {
  if (!map || !Number.isSafeInteger(map.seed)) throw new Error(t("workshop-operation.import-invalid-seed"));
  if (INDEPENDENT_MODES.has(entryMode) || INDEPENDENT_MODES.has(map.entryMode) || map.blockDim || map.nestedDimension != null) {
    throw new Error(t("workshop-operation.import-protected-mode"));
  }
  if (map.mmeIdentity || map.mmeProfile) {
    throw new Error(t("workshop-operation.import-mme-progress"));
  }
  const bounds = importBounds(map);
  const fragment = materializedTerrain(map, bounds, snapshot);
  const terrain = structuredClone(fragment);
  const compatibility = terrain.compatibility ?? {};
  const definition = map.mod3?.definition;
  const knownDerived = !map.mod3 && !map.worldMap || definition?.kind === "fixed-tile" || definition?.graph?.collision === "host-derived";
  terrain.compatibility = {
    collisionSource: compatibility.collisionSource ?? (knownDerived ? "host-derived" : "explicit"),
    visualProfile: map.visualProfile ?? compatibility.visualProfile,
    generatorMeta: map.generatorMeta ?? compatibility.generatorMeta,
    addonId: map.addonId ?? compatibility.addonId,
    generatorName: map.generatorName ?? compatibility.generatorName,
    tileMeta: encodeLegacyTileMeta(map.tileMeta ?? compatibility.tileMeta)
  };
  const placement = map.objectiveHandoff ?? map.placedObjectives;
  const spawnCell = placement?.spawn ?? map.authoredSpawn;
  const spawn = spawnCell ? centerOfCell(spawnCell) : findNearestFloor(map.grid, bounds.width / 2, bounds.height / 2);
  const goal = placement?.stairs ? centerOfCell(placement.stairs) : null;
  const generationType = normalizeGenerationType(map.generationType ?? map.type, { legacyKind: map.generationKind ?? "generator" });
  const presentation = importedPresentation(map);
  const themeId = theme ?? map.visual?.themeId;
  const sourceName = [map.generationName, map.generatorName].find(value => typeof value === "string" && value.trim());
  const document = createSceneDocument({
    name: name ?? sourceName?.trim().slice(0, 100) ?? t("workshop-operation.imported-world"),
    seed: map.seed,
    terrain, spawn, goal, dependencies,
    scene: { ...(themeId != null ? { theme: themeId } : {}) },
    source: {
      kind: generationType?.kind === "fixed-map" ? "fixed-map" : "generated",
      ...(generationType ? { generationType } : {}),
      ...(generation ? { generation } : {}),
      ...(map.generationSourceSystem ? { system: map.generationSourceSystem } : {}),
      ...(presentation ? { presentation } : {})
    }
  });
  assertCollisionMatches(document.terrain, map.grid, bounds);
  return document;
}

export function pinWorkshopMapResources(document, runtime) {
  const packIds = new Set();
  const presentation = document.source.presentation;
  if (presentation?.packId) packIds.add(presentation.packId);
  const add = (type, id) => {
    const owner = id && runtime.resource(type, id)?.packId;
    if (owner) packIds.add(owner);
  };
  add("visualScene", presentation?.visualScene);
  add("audioScene", presentation?.audioScene);
  for (const { binding } of workshopActiveTerrainBindings(document.terrain)) add("materialSet", binding.materialSet);
  const pins = new Map(document.dependencies.map(pin => [pin.packId, pin]));
  for (const id of packIds) {
    const pack = runtime.packById(id);
    if (pack && !pins.has(id)) pins.set(id, Object.freeze({ packId: id, version: pack.version, integrity: pack.integrity }));
  }
  return Object.freeze({ ...document, dependencies: Object.freeze([...pins.values()]) });
}

export function completeWorkshopRegionImport(document, imported, change, region) {
  const { terrain } = change;
  if (imported.terrain.bounds.width !== region.width || imported.terrain.bounds.height !== region.height
      || imported.source.presentation?.fixedKind) {
    throw new Error(t("workshop-operation.generation-rect-required"));
  }
  if (!validateObjectPlacements(imported.terrain).ok || !validateObjectPlacements(terrain).ok) {
    throw new Error(t("workshop-operation.import-region-crossing"));
  }
  const previous = document.terrain.compatibility?.tileMeta;
  const incoming = imported.terrain.compatibility?.tileMeta;
  if (imported.terrain.compatibility?.collisionSource === "explicit") {
    terrain.compatibility = { ...terrain.compatibility, collisionSource: "explicit" };
  }
  if (previous || incoming) {
    // Legacy tile hints are local cell keys. Keep global presentation and
    // replace their entries only where the same finite terrain was applied.
    const hints = {};
    for (const channel of LEGACY_TILE_CHANNELS) {
      const merged = new Map(previous?.[channel] ?? []);
      for (const key of merged.keys()) {
        const [x, y] = String(key).split(",").map(Number);
        if (x >= region.x && y >= region.y && x < region.x + region.width && y < region.y + region.height) merged.delete(key);
      }
      for (const [key, value] of incoming?.[channel] ?? []) {
        const [x, y] = String(key).split(",").map(Number);
        if (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < region.width && y < region.height) {
          merged.set((region.x + x) + "," + (region.y + y), value);
        }
      }
      hints[channel] = [...merged];
    }
    if (previous?.ambient) hints.ambient = previous.ambient;
    terrain.compatibility = { ...terrain.compatibility, tileMeta: hints };
  }
  const candidate = { ...document, ...change };
  if (document.goal) {
    const reachesGoal = snapshot => reachableCells(projectTerrain(snapshot).grid, document.spawn)
      .some(cell => cell.x === Math.floor(document.goal.x) && cell.y === Math.floor(document.goal.y));
    if (reachesGoal(document) && !reachesGoal(candidate)) {
      throw new Error(t("workshop-operation.import-region-route"));
    }
  }
  return change;
}

export function workshopRegionUnchanged(original, change) {
  return stableStringify(original.source.regionGeneration) === stableStringify(change.source.regionGeneration)
    && stableStringify(original.dependencies) === stableStringify(change.dependencies)
    && stableStringify(original.scene.tileAppearance) === stableStringify((change.scene ?? original.scene).tileAppearance)
    && stableStringify(original.terrain.compatibility) === stableStringify(change.terrain.compatibility)
    && fragmentHashInput(original.terrain) === fragmentHashInput(change.terrain);
}
