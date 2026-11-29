import { t } from "../localization/index.js";
import "../localization/ja-workshop-scene.js";
import { findNearestFloor, reachableCells } from "../generator.js";
import { createMapFragment, finalizeMapFragment, fragmentCollision, setFragmentCollision, fragmentIndex } from "../worldgen3/map-fragment.js";
import { mergeBindingTable, normalizeBinding, validateObjectPlacements,
  rotatedObjectFootprint, rotatedObjectSize, rotatedSurfacePoint, stableBindingKey } from "../core-visuals/bindings.js";
import { neutralTerrainAsset } from "../core-visuals/neutral-assets.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { normalizeColor, normalizeHsv, stableStringify, validColor } from "../core-visuals/appearance.js";
import { createFixedTileOverlayIndex } from "../visual3/fixed-tile-overlay-cache.js";
import { FixedWorldMap } from "../worldgen3/world-map.js";
import { hydrateWorkshopFixedImage, normalizeWorkshopFixedImage, workshopFixedImageBounds } from "./fixed-image.js";

export const WORKSHOP_FORMAT = "yu-sokai-workshop";
export const WORKSHOP_VERSION = 1;
export const MAX_SCENE_EDGE = 320;
export const MAX_SCENE_ENTITIES = 2048;
const MASKS = ["floorMask", "wallMask", "objectCollisionMask", "protectedRouteMask"];
const MAPS = ["biomeMap", "floorMaterialMap", "wallMaterialMap", "objectMap", "decorationMap"];
const CLEAR_CONDITIONS = ["free", "allEnemies", "boss", "stairs", "survive"];
const repairedWorkshopRules = new WeakSet();

export function workshopClearCondition(clear) {
  // The initial Workshop format accepted goal as an alias for touching the stairs.
  return clear === "goal" ? "stairs" : clear;
}

export function workshopLevel(value, minimum = 1) {
  if (typeof value === "string" && !/^\d+$/.test(value.trim())) throw new Error(t("workshop-scene.document.level-integer"));
  if (!["number", "string"].includes(typeof value)) throw new Error(t("workshop-scene.document.level-required"));
  const level = Number(value);
  if (!Number.isSafeInteger(level) || level < minimum) throw new Error(t("workshop-scene.document.level-range", { minimum: String(minimum), maximum: String(Number.MAX_SAFE_INTEGER) }));
  return level;
}

function optionalWorkshopLevel(value, active, onRepair) {
  try {
    return workshopLevel(value ?? 1);
  } catch (error) {
    if (active) throw error;
    onRepair?.();
    return 1;
  }
}

export function createEditorSettings(settings = {}, { onRepair } = {}) {
  const liveMode = ["profile", "god", "custom"].includes(settings.liveMode) ? settings.liveMode : "profile";
  return Object.freeze({
    godLevel: workshopLevel(settings.godLevel ?? 3000, 1000),
    liveMode,
    liveLevel: optionalWorkshopLevel(settings.liveLevel, liveMode === "custom", onRepair),
    speed: Number.isFinite(settings.speed) ? Math.max(1, Math.min(24, settings.speed)) : 7,
    noclip: settings.noclip ?? true,
    aura: settings.aura ?? true,
    snap: settings.snap ?? true,
    grid: settings.grid ?? false
  });
}

export function createGameplayRules(rules = {}) {
  const clear = workshopClearCondition(rules.clear ?? "free");
  if (!["profile", "custom"].includes(rules.startMode ?? "custom")
      || !["auto", "individual"].includes(rules.enemyMode ?? "auto")
      || !CLEAR_CONDITIONS.includes(clear)) throw new Error(t("workshop-scene.document.invalid-rules"));
  const startMode = rules.startMode ?? "custom";
  let seconds = rules.seconds ?? 30;
  let repaired = false;
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 3600) {
    if (clear === "survive") throw new Error(t("workshop-scene.document.survival-seconds"));
    seconds = 30;
    repaired = true;
  }
  const startLevel = optionalWorkshopLevel(rules.startLevel, startMode === "custom", () => { repaired = true; });
  const normalized = Object.freeze({ startMode, startLevel, enemyMode: rules.enemyMode ?? "auto", clear, seconds });
  if (repaired) repairedWorkshopRules.add(normalized);
  return normalized;
}

export function workshopRulesWereRepaired(rules) {
  return repairedWorkshopRules.has(rules);
}

function checkBounds({ x, y, width, height }) {
  if (![x, y, width, height].every(Number.isSafeInteger)
      || !Number.isSafeInteger(x + width) || !Number.isSafeInteger(y + height)
      || width < 3 || height < 3 || width > MAX_SCENE_EDGE || height > MAX_SCENE_EDGE) {
    throw new Error(t("workshop-scene.document.dimension-range", { maximum: String(MAX_SCENE_EDGE) }));
  }
}

export function blankTerrain(width, height) {
  const bounds = { x: 0, y: 0, width, height };
  checkBounds(bounds);
  const terrain = createMapFragment(bounds);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      setFragmentCollision(terrain, x, y, Number(x === 0 || y === 0 || x === width - 1 || y === height - 1));
    }
  }
  return terrain;
}

function normalizeTerrain(source) {
  if (!source?.bounds) throw new Error(t("workshop-scene.document.terrain-required"));
  checkBounds(source.bounds);
  const size = source.bounds.width * source.bounds.height;
  for (const name of [...MASKS, ...MAPS]) {
    const values = source[name];
    const max = MASKS.includes(name) ? 1 : 65535;
    if ((!Array.isArray(values) && !ArrayBuffer.isView(values))
        || values.length !== size || !values.every(value => Number.isInteger(value) && value >= 0 && value <= max)) {
      throw new Error(t("workshop-scene.document.terrain-corrupt"));
    }
  }
  return finalizeMapFragment(createMapFragment(source.bounds, source));
}

function groundAt(terrain, position) {
  return position && Number.isFinite(position.x) && Number.isFinite(position.y)
    && fragmentCollision(terrain, position.x + terrain.bounds.x, position.y + terrain.bounds.y) === 0;
}

export function sceneCellIndex(terrain, { x, y }) {
  return fragmentIndex(terrain, x + terrain.bounds.x, y + terrain.bounds.y);
}

export function sceneObjectCells(entity) {
  const x = Math.floor(entity.x), y = Math.floor(entity.y);
  const footprint = entity.asset ? CORE_VISUAL_LIBRARY.asset(entity.asset).footprint : entity.footprint ?? [[0, 0]];
  const orientation = entity.appearance?.orientation ?? 0;
  return rotatedObjectFootprint(footprint, entity.asset ? Math.floor(Number(orientation)) : orientation)
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
}

function workshopAssetAnchorIssue(terrain, kind, index, duplicateAnchor = false) {
  if (index < 0 || terrain.wallMask[index]) return t("workshop-scene.document.material-ground");
  if (duplicateAnchor || terrain[kind + "Map"][index]) return t("workshop-scene.document.material-duplicate");
  return "";
}

export function workshopCoreObjectPlacementIssue(terrain, entity, duplicateAnchor = false) {
  const anchorIssue = workshopAssetAnchorIssue(terrain, "object", sceneCellIndex(terrain, entity), duplicateAnchor);
  if (anchorIssue) return anchorIssue;
  for (const cell of sceneObjectCells(entity)) {
    const index = sceneCellIndex(terrain, cell);
    if (index < 0 || terrain.wallMask[index]) return t("workshop-scene.document.space-required");
    if (entity.collision === "blocking" && terrain.protectedRouteMask[index]) return t("workshop-scene.document.protected-route");
  }
  return groundAt(terrain, entity) ? "" : t("workshop-scene.document.blocked-placement");
}

export function canPlaceWorkshopBlockingCells(terrain, cells, previous = []) {
  return cells.every(cell => {
    const index = sceneCellIndex(terrain, cell);
    return index >= 0 && !terrain.wallMask[index] && !terrain.protectedRouteMask[index]
      && (!terrain.objectCollisionMask[index] || previous.some(old => old.x === cell.x && old.y === cell.y));
  });
}

export function sceneLightOrSound(entity) {
  return entity.kind === "light" || entity.kind === "sound";
}

function entityUsesProjectedGround(entity) {
  return entity.kind === "enemy" || entity.kind === "boss";
}

export function workshopBlockingCellsCoverEntity(cells, entities, moving = null) {
  return entities.some(entity => {
    if (!entityUsesProjectedGround(entity) || moving?.has(entity.id)) return false;
    const x = Math.floor(entity.x), y = Math.floor(entity.y);
    return cells.some(cell => cell.x === x && cell.y === y);
  });
}

function placementError(entity, message) {
  return Object.assign(new Error(message), { entityId: entity.id });
}

function positionError(position, message) {
  return Object.assign(new Error(message), { position });
}

export function sceneBaseBinding(terrain, index) {
  const kind = terrain.wallMask[index] ? "wall" : "floor";
  const binding = terrain[kind + "Bindings"][terrain[kind + "MaterialMap"][index]];
  return { kind, binding: binding ?? { asset: neutralTerrainAsset(kind) } };
}

export function sceneFillCells(terrain, start, { matchMaterial = true } = {}) {
  const first = sceneCellIndex(terrain, start);
  if (first < 0) throw new Error(t("workshop-scene.document.select-within-work"));
  const { width, height } = terrain.bounds;
  const mask = terrain.wallMask;
  const material = terrain[`${mask[first] ? "wall" : "floor"}MaterialMap`];
  const visited = new Uint8Array(mask.length);
  const pending = [first];
  visited[first] = 1;
  const cells = [];
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const index = pending[cursor];
    const x = index % width, y = Math.floor(index / width);
    cells.push({ x, y });
    const neighbors = [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1,
      y > 0 ? index - width : -1, y < height - 1 ? index + width : -1];
    for (const neighbor of neighbors) {
      if (neighbor < 0 || visited[neighbor] || mask[neighbor] !== mask[first]
          || matchMaterial && material[neighbor] !== material[first]) continue;
      visited[neighbor] = 1;
      pending.push(neighbor);
    }
  }
  return cells;
}

function normalizeLocalAppearance(appearance) {
  if (!appearance || typeof appearance !== "object" || Array.isArray(appearance)
      || Object.keys(appearance).some(key => !["tint", "hsv", "palette"].includes(key))) {
    throw new Error(t("workshop-scene.document.paint-invalid"));
  }
  const result = {};
  if (appearance.tint !== undefined) result.tint = normalizeColor(appearance.tint);
  if (appearance.hsv !== undefined) result.hsv = normalizeHsv(appearance.hsv);
  if (appearance.palette !== undefined) {
    const entries = Object.entries(appearance.palette ?? {});
    if (entries.length > 16) throw new Error(t("workshop-scene.document.paint-color-cap"));
    result.palette = Object.freeze(Object.fromEntries(entries.map(([key, color]) => [key, normalizeColor(color)])));
  }
  return Object.freeze(result);
}

export function sceneAppearance(base = {}, local, assetId = null) {
  if (!local) return base;
  const slots = CORE_VISUAL_LIBRARY.asset(assetId, { required: false })?.paletteSlots ?? [];
  const palette = { ...base.palette };
  for (const slot of slots) if (Object.hasOwn(local.palette ?? {}, slot)) palette[slot] = local.palette[slot];
  return { ...base, ...local, palette, hsv: { ...base.hsv, ...local.hsv } };
}

export function sceneHasFixedImage(document) {
  return Boolean(document?.fixedImage || document?.source?.presentation?.fixedKind === "fixed-image");
}

function tileAppearanceEntries(terrain, entries, fixedImage = false) {
  if (!entries || typeof entries !== "object" || Array.isArray(entries)
      || Object.keys(entries).length > terrain.floorMask.length) throw new Error(t("workshop-scene.document.paint-range"));
  return Object.entries(entries).map(([key, value]) => {
    if (!/^\d+,\d+$/.test(key)) throw new Error(t("workshop-scene.document.paint-position"));
    const [x, y] = key.split(",").map(Number);
    const index = sceneCellIndex(terrain, { x, y });
    const validKind = fixedImage ? ["floor", "wall"].includes(value?.kind) : value?.kind === sceneBaseBinding(terrain, index).kind;
    if (index < 0 || key !== `${x},${y}` || !validKind) {
      throw new Error(t("workshop-scene.document.paint-position"));
    }
    const treatment = value.treatment;
    if (treatment !== undefined && (treatment?.type !== "surfaceTreatmentSet" || typeof treatment.id !== "string"
        || typeof treatment.member !== "string")) throw new Error(t("workshop-scene.document.treatment-reference"));
    return { key, index, kind: value.kind, appearance: normalizeLocalAppearance(value.appearance ?? {}),
      ...(treatment && { treatment: Object.freeze({ type: treatment.type, id: treatment.id, member: treatment.member }) }) };
  });
}

function normalizeSceneAppearance(terrain, sourceScene, fixedImage) {
  const { paintCells, ...scene } = structuredClone(sourceScene);
  const tileAppearance = Object.fromEntries(tileAppearanceEntries(terrain, scene.tileAppearance ?? {}, fixedImage)
    .map(({ key, index, ...value }) => [key, Object.freeze(value)]));
  if (paintCells && typeof paintCells === "object") {
    const updated = createMapFragment(terrain.bounds, terrain);
    let migrated = false;
    for (const [key, original] of Object.entries(paintCells)) {
      if (!/^\d+,\d+$/.test(key) || !original || Object.hasOwn(tileAppearance, key)) continue;
      const [x, y] = key.split(",").map(Number);
      const index = sceneCellIndex(terrain, { x, y });
      if (index < 0) continue;
      const { kind, binding } = sceneBaseBinding(terrain, index);
      // Legacy material replacement left the previous binding in paintCells even
      // when the cell had already been painted with a different base material.
      if (binding.asset !== original.asset || binding.materialSet !== original.materialSet || binding.material !== original.material) continue;
      const normalized = normalizeBinding(kind, original);
      const tint = binding.appearance?.tint;
      if (!tint || tint === normalized.appearance.tint
          || stableStringify({ ...binding.appearance, tint })
            !== stableStringify({ ...normalized.appearance, tint })) continue;
      const table = updated[kind + "Bindings"];
      updated[kind + "MaterialMap"][index] = mergeBindingTable(kind, table, [normalized]).get(0);
      tileAppearance[key] = Object.freeze({ kind, appearance: Object.freeze({ tint }) });
      migrated = true;
    }
    if (migrated) terrain = finalizeMapFragment(updated);
  }
  if (Object.keys(tileAppearance).length) scene.tileAppearance = Object.freeze(tileAppearance);
  else delete scene.tileAppearance;
  return { terrain, scene: Object.freeze(scene) };
}

function normalizedPosition(position, label) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) throw new Error(t("workshop-scene.document.invalid-position", { label }));
  return Object.freeze({ x: position.x, y: position.y });
}

function normalizeEntities(entities, rules) {
  if (!Array.isArray(entities) || entities.length > MAX_SCENE_ENTITIES) throw new Error(t("workshop-scene.document.entity-cap"));
  const ids = new Set();
  return Object.freeze(entities.map(entity => {
    if (!entity || !Number.isSafeInteger(entity.id) || entity.id < 1 || ids.has(entity.id)
        || !["enemy", "boss", "object", "decoration", "light", "sound"].includes(entity.kind)) throw new Error(t("workshop-scene.document.entity-invalid"));
    ids.add(entity.id);
    const copy = structuredClone(entity);
    Object.assign(copy, normalizedPosition(copy, t("workshop-scene.document.entity-label")));
    if (["enemy", "boss"].includes(copy.kind)) {
      copy.level = optionalWorkshopLevel(copy.level, rules.enemyMode === "individual", () => repairedWorkshopRules.add(rules));
    }
    if (copy.localAppearance !== undefined) copy.localAppearance = normalizeLocalAppearance(copy.localAppearance);
    return Object.freeze(copy);
  }));
}

export function createSceneDocument({
  id = globalThis.crypto.randomUUID(), name = t("workshop-scene.document.default-name"), description = "", width = 40, height = 40,
  seed = 240725, terrain = blankTerrain(width, height), spawn = null, goal = null,
  entities = [], scene = {}, source = { kind: "blank" }, dependencies = [], rules = {}, revision = 0,
  nextEntityId = null, fixedImage = null
} = {}) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(id) || typeof name !== "string"
      || !name.trim() || name.length > 100 || typeof description !== "string" || description.length > 1000
      || !Number.isSafeInteger(seed) || !Number.isSafeInteger(revision) || revision < 0) throw new Error(t("workshop-scene.document.invalid-info"));
  const normalized = normalizeSceneAppearance(normalizeTerrain(terrain), scene, sceneHasFixedImage({ fixedImage, source }));
  const normalizedTerrain = normalized.terrain;
  const normalizedRules = createGameplayRules(rules);
  const normalizedEntities = normalizeEntities(entities, normalizedRules);
  const minimumEntityId = normalizedEntities.reduce((next, entity) => Math.max(next, entity.id + 1), 1);
  if (nextEntityId !== null && (!Number.isSafeInteger(nextEntityId) || nextEntityId < minimumEntityId)) {
    throw new Error(t("workshop-scene.document.entity-sequence"));
  }
  if (!Number.isSafeInteger(minimumEntityId) || !Array.isArray(dependencies)) throw new Error(t("workshop-scene.document.invalid-reference"));
  const document = Object.freeze({
    format: WORKSHOP_FORMAT, version: WORKSHOP_VERSION, id, name: name.trim(), description, seed,
    terrain: normalizedTerrain,
    ...(fixedImage && { fixedImage: normalizeWorkshopFixedImage(fixedImage, normalizedTerrain.bounds) }),
    spawn: normalizedPosition(spawn ?? { x: Math.floor(normalizedTerrain.bounds.width / 2) + 0.5,
      y: Math.floor(normalizedTerrain.bounds.height / 2) + 0.5 }, t("workshop-scene.document.start-label")),
    goal: goal === null ? null : normalizedPosition(goal, t("workshop-scene.document.stairs-label")),
    entities: normalizedEntities,
    nextEntityId: nextEntityId ?? minimumEntityId,
    scene: normalized.scene,
    source: Object.freeze(structuredClone(source)),
    dependencies: Object.freeze(structuredClone(dependencies)),
    rules: normalizedRules,
    revision
  });
  validateSceneDocument(document);
  return document;
}

export function createBlankWorkshopDocument({ width = 40, height = 40, seed } = {}) {
  const terrain = blankTerrain(width, height);
  for (const kind of ["floor", "wall"]) {
    terrain[`${kind}Bindings`][0] = normalizeBinding(kind, {
      asset: neutralTerrainAsset(kind),
      appearance: { solidSurface: true }
    });
  }
  return createSceneDocument({ seed, terrain });
}

export function sceneTerrainWithChanges(terrain, cells, collision, binding = null) {
  const next = createMapFragment(terrain.bounds, terrain);
  let changed = false;
  const kind = collision === 1 ? "wall" : "floor";
  const materials = next[kind + "MaterialMap"];
  if (binding && !next[kind + "Bindings"][0]) {
    next[kind + "Bindings"][0] = normalizeBinding(kind, { asset: neutralTerrainAsset(kind) });
  }
  const bindingIndex = binding ? mergeBindingTable(kind, next[kind + "Bindings"], [normalizeBinding(kind, binding)]).get(0) : 0;
  for (const { x, y } of cells) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new Error(t("workshop-scene.document.terrain-position"));
    const { width, height } = terrain.bounds;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const index = y * width + x;
    if (next.wallMask[index] === collision && next.floorMask[index] === 1 - collision
        && (!binding || materials[index] === bindingIndex)) continue;
    if (collision && !next.wallMask[index]) {
      const position = { x: x + 0.5, y: y + 0.5 };
      if (next.protectedRouteMask[index]) throw positionError(position, t("workshop-scene.document.terrain-protected-wall"));
      if (next.objectMap[index] || next.objectCollisionMask[index] || next.decorationMap[index]) {
        throw positionError(position, t("workshop-scene.document.terrain-clear-props"));
      }
    }
    // A new basic floor/wall uses the default binding. A dormant material
    // from a previously replaced cell cannot become active again here.
    materials[index] = bindingIndex;
    setFragmentCollision(next, x + terrain.bounds.x, y + terrain.bounds.y, collision);
    changed = true;
  }
  return changed ? finalizeMapFragment(next) : terrain;
}

export function sceneTerrainEdit(document, cells, collision, binding = null) {
  if (!binding && sceneHasFixedImage(document)) return sceneFixedPassabilityEdit(document, cells, collision);
  const { terrain, scene } = document;
  const next = sceneTerrainWithChanges(terrain, cells, collision, binding);
  if (next === terrain || !scene.tileAppearance) return { terrain: next };
  const tileAppearance = { ...scene.tileAppearance };
  let changed = false;
  for (const cell of cells) {
    const index = sceneCellIndex(next, cell);
    const key = `${cell.x},${cell.y}`;
    const overlay = tileAppearance[key];
    if (index < 0 || !overlay) continue;
    const { kind, binding } = sceneBaseBinding(next, index);
    if (overlay.kind !== kind) {
      delete tileAppearance[key];
      changed = true;
    } else if (overlay.appearance.palette) {
      const slots = CORE_VISUAL_LIBRARY.asset(binding.asset, { required: false })?.paletteSlots ?? [];
      const source = Object.entries(overlay.appearance.palette);
      const retained = source.filter(([slot]) => slots.includes(slot));
      if (source.length === retained.length) continue;
      const { palette, ...appearance } = overlay.appearance;
      if (retained.length) appearance.palette = Object.freeze(Object.fromEntries(retained));
      if (!Object.keys(appearance).length && !overlay.treatment) delete tileAppearance[key];
      else tileAppearance[key] = Object.freeze({ ...overlay, appearance: Object.freeze(appearance) });
      changed = true;
    }
  }
  return changed ? { terrain: next, scene: sceneWithTileAppearance(scene, tileAppearance) } : { terrain: next };
}

const fixedPassabilityOccupancy = new WeakMap();

function fixedPassabilityOccupiedCells(document) {
  if (fixedPassabilityOccupancy.has(document)) return fixedPassabilityOccupancy.get(document);
  const { terrain, entities } = document;
  const { x: originX, y: originY, width } = terrain.bounds;
  const occupied = new Map();
  const add = (cell, id = null) => {
    const index = sceneCellIndex(terrain, cell);
    if (index >= 0 && (id !== null || !occupied.has(index))) occupied.set(index, id);
  };
  for (const candidate of terrain.decorationCandidates) {
    add({ x: candidate.x - originX, y: candidate.y - originY });
  }
  terrain.objectMap.forEach((value, index) => {
    const binding = value && terrain.objectBindings[value];
    if (!binding?.asset || !CORE_VISUAL_LIBRARY.asset(binding.asset, { required: false })) return;
    for (const cell of sceneObjectCells({ asset: binding.asset, appearance: binding, x: index % width, y: Math.floor(index / width) })) add(cell);
  });
  for (const entity of entities) {
    if (sceneLooseDecoration(entity) || sceneLightOrSound(entity)) continue;
    for (const cell of entity.kind === "object" ? sceneObjectCells(entity) : [entity]) add(cell, entity.id);
  }
  fixedPassabilityOccupancy.set(document, occupied);
  return occupied;
}

export function sceneFixedPassabilityCandidate(document, cells, collision) {
  const { terrain, spawn, goal } = document;
  const { width, height } = terrain.bounds;
  const occupied = collision ? fixedPassabilityOccupiedCells(document) : null;
  const startIndex = sceneCellIndex(terrain, spawn);
  const goalIndex = goal ? sceneCellIndex(terrain, goal) : -1;
  const editable = [];
  let error, edge, outside, valid = false;
  for (const cell of cells) {
    const { x, y } = cell;
    const index = sceneCellIndex(terrain, cell);
    if (index < 0) {
      outside ??= new Error(t("workshop-scene.document.image-select-within"));
      continue;
    }
    const failure = message => positionError({ x: x + 0.5, y: y + 0.5 }, message);
    if (document.fixedImage && !collision && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) {
      edge ??= failure(t("workshop-scene.document.image-edge-blocked"));
      continue;
    }
    valid = true;
    if (terrain.wallMask[index] === collision) continue;
    if (collision) {
      if (terrain.protectedRouteMask[index]) error ??= failure(t("workshop-scene.document.route-blocked"));
      else if (index === startIndex) error ??= positionError(spawn, t("workshop-scene.document.cell-start"));
      else if (index === goalIndex) error ??= positionError(goal, t("workshop-scene.document.cell-stairs"));
      else if (occupied.has(index) || terrain.objectMap[index] || terrain.objectCollisionMask[index] || terrain.decorationMap[index]) {
        if (!error) {
          error = failure(t("workshop-scene.document.image-clear-props"));
          const id = occupied.get(index);
          if (id != null) error.entityId = id;
        }
      }
    }
    editable.push(cell);
  }
  if (!valid) error = edge ?? outside;
  return { cells: editable, error, notice: edge };
}

export function sceneFixedPassabilityEdit(document, cells, collision) {
  if (!sceneHasFixedImage(document)) throw new Error(t("workshop-scene.document.fixed-image-required"));
  const candidate = sceneFixedPassabilityCandidate(document, cells, collision);
  if (candidate.error) throw candidate.error;
  const terrain = candidate.cells.length ? sceneTerrainWithChanges(document.terrain, candidate.cells, collision) : document.terrain;
  return { terrain };
}

function sceneWithTileAppearance(scene, tileAppearance) {
  const { tileAppearance: previous, ...properties } = scene;
  if (Object.keys(tileAppearance).length) properties.tileAppearance = Object.freeze(tileAppearance);
  return Object.freeze(properties);
}

export function sceneTilePaint(document, cells, appearance, treatment = null) {
  const normalized = appearance && normalizeLocalAppearance(appearance);
  const { terrain, scene } = document;
  const tileAppearance = { ...scene.tileAppearance };
  let changed = false;
  for (const cell of cells) {
    const index = sceneCellIndex(terrain, cell);
    if (index < 0) continue;
    const key = `${cell.x},${cell.y}`;
    const prior = tileAppearance[key];
    if (normalized || treatment) {
      const { kind, binding } = sceneBaseBinding(terrain, index);
      if (appearance?.palette) {
        const slots = CORE_VISUAL_LIBRARY.asset(binding.asset, { required: false })?.paletteSlots ?? [];
        if (Object.keys(appearance.palette).some(slot => !slots.includes(slot))) {
          throw new Error(t("workshop-scene.document.material-unsupported-color"));
        }
      }
      const value = normalizeLocalAppearance({ ...prior?.appearance, ...normalized,
        ...(normalized?.palette ? { palette: { ...prior?.appearance.palette, ...normalized.palette } } : {}) });
      const selectedTreatment = treatment ?? prior?.treatment;
      const appearanceKind = sceneHasFixedImage(document) && !treatment ? prior?.kind ?? kind : kind;
      const next = Object.freeze({ kind: appearanceKind, appearance: value, ...(selectedTreatment && { treatment: selectedTreatment }) });
      if (stableStringify(prior) === stableStringify(next)) continue;
      tileAppearance[key] = next;
    } else {
      if (!prior) continue;
      delete tileAppearance[key];
    }
    changed = true;
  }
  return { scene: changed ? sceneWithTileAppearance(scene, tileAppearance) : scene };
}

export function scenePaintObjects(document, cells, appearance) {
  const areas = new Set(cells.map(({ x, y }) => `${x},${y}`));
  const paint = appearance && normalizeLocalAppearance(appearance);
  const painted = [];
  let supported = false;
  const entities = document.entities.map(entity => {
    if (entity.kind !== "object" || !entity.asset || entity.parentId != null) return entity;
    const asset = CORE_VISUAL_LIBRARY.asset(entity.asset);
    const footprint = rotatedObjectFootprint(asset.footprint, entity.appearance?.orientation);
    const x = Math.floor(entity.x), y = Math.floor(entity.y);
    if (!footprint.some(([dx, dy]) => areas.has(`${x + dx},${y + dy}`))) return entity;
    supported = true;
    const { localAppearance, ...properties } = entity;
    if (Object.keys(paint?.palette ?? {}).some(slot => !asset.paletteSlots.includes(slot))) {
      throw new Error(t("workshop-scene.document.object-unsupported-color"));
    }
    const next = paint ? normalizeLocalAppearance({ ...localAppearance, ...paint,
      ...(paint.palette && { palette: { ...localAppearance?.palette, ...paint.palette } }) }) : undefined;
    if (stableStringify(localAppearance) === stableStringify(next)) return entity;
    painted.push(entity.id);
    return Object.freeze({ ...properties, ...(next && { localAppearance: next }) });
  });
  if (!supported) throw new Error(t("workshop-scene.document.paint-object"));
  return { change: painted.length ? { entities: Object.freeze(entities) } : {}, hold: painted };
}

export function sceneEraseMapDecoration(terrain, cells) {
  const indices = cells.map(cell => sceneCellIndex(terrain, cell)).filter(index => index >= 0 && terrain.decorationMap[index]);
  if (!indices.length) return terrain;
  const next = createMapFragment(terrain.bounds, terrain);
  for (const index of indices) next.decorationMap[index] = 0;
  return next;
}

export function sceneEntityFamily(entities, ids) {
  const family = new Set(ids.filter(Number.isSafeInteger));
  const children = new Map();
  for (const { id, parentId } of entities) {
    if (parentId == null) continue;
    const siblings = children.get(parentId) ?? [];
    siblings.push(id);
    children.set(parentId, siblings);
  }
  // A Set iterator visits descendants appended during traversal.
  for (const id of family) for (const child of children.get(id) ?? []) family.add(child);
  return entities.filter(entity => family.has(entity.id));
}

export function sceneLooseDecoration(entity) {
  return entity.kind === "decoration" && (entity.parentId != null || entity.freePlacement === true);
}

export function sceneAttachmentChild(entity) {
  return entity.kind === "decoration" || entity.kind === "light" || entity.kind === "sound";
}

export function sceneDetach(entity) {
  const { parentId, ...properties } = entity;
  return Object.freeze({ ...properties, ...(entity.kind === "decoration" && { freePlacement: true }) });
}

function attachmentFrame(entity) {
  const orientation = entity.appearance?.orientation ?? 0;
  const scale = entity.kind === "decoration" ? entity.scale ?? 1 : 1;
  if (entity.kind === "object") {
    const footprint = entity.asset ? CORE_VISUAL_LIBRARY.asset(entity.asset).footprint : entity.footprint ?? [[0, 0]];
    return { x: entity.asset ? Math.floor(entity.x) : entity.x - 0.5,
      y: entity.asset ? Math.floor(entity.y) : entity.y - 0.5, scale, orientation,
      ...rotatedObjectSize(footprint, orientation) };
  }
  return { x: entity.x - scale / 2, y: entity.y - scale / 2, width: scale, height: scale, scale, orientation };
}

function applyAttachmentPose(entity, previousParent, newParent) {
  const from = attachmentFrame(previousParent);
  const to = attachmentFrame(newParent);
  if (from.orientation === to.orientation && from.scale === to.scale && from.width === to.width && from.height === to.height) {
    const dx = to.x - from.x, dy = to.y - from.y;
    return dx || dy ? Object.freeze({ ...entity, x: entity.x + dx, y: entity.y + dy }) : entity;
  }
  const local = rotatedSurfacePoint((entity.x - from.x) / from.width, (entity.y - from.y) / from.height, (360 - from.orientation) % 360);
  const point = rotatedSurfacePoint(local.x, local.y, to.orientation);
  const position = { x: to.x + point.x * to.width, y: to.y + point.y * to.height };
  if (entity.kind !== "decoration") return Object.freeze({ ...entity, ...position });
  const offset = (to.orientation + 360 - from.orientation) % 360;
  const scale = (entity.scale ?? 1) * to.scale / from.scale;
  return Object.freeze({ ...entity, ...position,
    ...(offset && { appearance: Object.freeze({ ...entity.appearance,
      orientation: ((entity.appearance?.orientation ?? 0) + offset) % 360 }) }),
    ...(from.scale !== to.scale && { scale }) });
}

function insideTerrain(terrain, position) {
  const { width, height } = terrain.bounds;
  return Number.isFinite(position.x) && Number.isFinite(position.y)
    && position.x >= 0 && position.y >= 0 && position.x < width && position.y < height;
}

function optionalNumberInRange(value, minimum, maximum) {
  return value === undefined || Number.isFinite(value) && value >= minimum && value <= maximum;
}

/** Retain v1 world anchors and apply changes through the same local orientation/footprint as Core slots. */
export function sceneFollowAttachments(previous, entities, { terrain = null, held = null, simulation = false } = {}) {
  if (!previous.some(entity => entity.parentId != null)) return entities;
  const prior = new Map(previous.map(entity => [entity.id, entity]));
  const current = new Map(entities.map(entity => [entity.id, entity]));
  const resolved = new Map();
  const resolve = entity => {
    if (resolved.has(entity.id)) return resolved.get(entity.id);
    const path = [];
    let item = entity;
    while (item && !resolved.has(item.id) && item.parentId != null && prior.get(item.id)?.parentId === item.parentId) {
      path.push(item);
      item = current.get(item.parentId);
    }
    if (item && !resolved.has(item.id)) resolved.set(item.id, item);
    while (path.length) {
      const child = path.pop();
      const before = prior.get(child.parentId);
      const parent = resolved.get(child.parentId);
      let next = child;
      if (!parent && simulation) next = sceneDetach(child);
      else if (parent && before && sceneAttachmentChild(child) && !held?.has(child.id)) {
        next = applyAttachmentPose(child, before, parent);
        if (simulation && !insideTerrain(terrain, next)) {
          next = sceneDetach(child);
        }
      }
      resolved.set(child.id, next);
    }
    return resolved.get(entity.id);
  };
  const result = entities.map(resolve);
  return result.some((entity, index) => entity !== entities[index]) ? Object.freeze(result) : entities;
}

export function validateSceneDocument(document, { resolve = null, forPlay = false } = {}) {
  const { terrain, spawn, goal, entities, rules, dependencies, fixedImage } = document;
  if (fixedImage) {
    const { width, height } = terrain.bounds;
    const imageBounds = workshopFixedImageBounds(fixedImage);
    if (imageBounds.width !== width || imageBounds.height !== height) {
      throw new Error(t("workshop-scene.document.image-size-mismatch"));
    }
    const blocked = (x, y) => terrain.wallMask[y * width + x] && !terrain.floorMask[y * width + x];
    for (let x = 0; x < width; x++) {
      if (!blocked(x, 0) || !blocked(x, height - 1)) throw new Error(t("workshop-scene.document.image-passability-edge"));
    }
    for (let y = 1; y < height - 1; y++) {
      if (!blocked(0, y) || !blocked(width - 1, y)) throw new Error(t("workshop-scene.document.image-passability-edge"));
    }
    if (terrain.objectMap.some(Boolean)) {
      let anchor;
      const recordIssue = index => { anchor ??= index; };
      const placements = validateObjectPlacements(terrain, { onInvalidFootprint: recordIssue, onBlockingOverlap: recordIssue });
      if (!placements.ok) throw positionError(anchor == null ? null : {
        x: anchor % width + 0.5, y: Math.floor(anchor / width) + 0.5
      }, t("workshop-scene.document.terrain-props-overlap"));
    }
  }
  if (!groundAt(terrain, spawn)) throw positionError(spawn, t("workshop-scene.document.start-needs-floor"));
  if (goal && !groundAt(terrain, goal)) throw positionError(goal, t("workshop-scene.document.stairs-needs-floor"));
  const worldTerrain = composeSceneTerrain(document);
  const entitiesById = new Map(entities.map(entity => [entity.id, entity]));
  if (entities.length > MAX_SCENE_ENTITIES || entitiesById.size !== entities.length || !Number.isSafeInteger(document.nextEntityId)) {
    throw new Error(t("workshop-scene.document.invalid-count-or-id"));
  }
  const verifiedParents = new Set();
  for (const entity of entities) {
    const surface = entityUsesProjectedGround(entity) ? worldTerrain : terrain;
    if (!insideTerrain(terrain, entity)) throw placementError(entity, t("workshop-scene.document.placement-within-work"));
    if (entity.kind !== "decoration" && !sceneLightOrSound(entity) && !groundAt(surface, entity)) {
      throw placementError(entity, t("workshop-scene.document.blocked-placement"));
    }
    if (!Number.isSafeInteger(entity.id) || entity.id < 1 || entity.id >= document.nextEntityId) {
      throw new Error(t("workshop-scene.document.invalid-placement-id"));
    }
    if (entity.localAppearance !== undefined && (entity.kind !== "object" || !entity.asset)) {
      throw new Error(t("workshop-scene.document.object-paint-unavailable"));
    }
    if (entity.freePlacement !== undefined && (entity.kind !== "decoration" || typeof entity.freePlacement !== "boolean")) {
      throw new Error(t("workshop-scene.document.invalid-decoration-placement"));
    }
    if (entity.scale !== undefined && (entity.kind !== "decoration" || !Number.isFinite(entity.scale) || entity.scale < 0.5 || entity.scale > 2)) {
      throw new Error(t("workshop-scene.document.invalid-decoration-size"));
    }
    if (entity.kind === "sound" && (entity.assetRef?.type !== "audioAsset"
        || entity.loop !== undefined && typeof entity.loop !== "boolean"
        || !optionalNumberInRange(entity.range, Number.MIN_VALUE, 128) || !optionalNumberInRange(entity.volume, 0, 1))) {
      throw placementError(entity, t("workshop-scene.document.invalid-sound-placement"));
    }
    if (entity.kind === "light" && (entity.color !== undefined && !validColor(entity.color)
        || !optionalNumberInRange(entity.range, Number.MIN_VALUE, 16) || !optionalNumberInRange(entity.strength, 0, 1)
        || !optionalNumberInRange(entity.flicker, 0, 0.5))) {
      throw placementError(entity, t("workshop-scene.document.invalid-light-placement"));
    }
    if (entity.parentId != null && !verifiedParents.has(entity.id)) {
      const seen = new Set();
      let current = entity;
      while (current.parentId != null && !verifiedParents.has(current.id)) {
        if (seen.has(current.id)) throw new Error(t("workshop-scene.document.attachment-cycle"));
        seen.add(current.id);
        current = entitiesById.get(current.parentId);
        if (!current) throw new Error(t("workshop-scene.document.attachment-missing"));
      }
      for (const id of seen) verifiedParents.add(id);
    }
  }
  if (!groundAt(worldTerrain, spawn)) throw positionError(spawn, t("workshop-scene.document.start-needs-route"));
  if (goal && !groundAt(worldTerrain, goal)) throw positionError(goal, t("workshop-scene.document.stairs-needs-route"));
  resolve?.(dependencies, document);
  if (!forPlay) return document;
  if (workshopClearCondition(rules.clear) === "stairs") {
    if (!goal) throw new Error(t("workshop-scene.document.stairs-required"));
    const world = projectTerrain(document);
    if (!reachableCells(world.grid, spawn).some(cell => cell.x === Math.floor(goal.x) && cell.y === Math.floor(goal.y))) {
      throw positionError(goal, t("workshop-scene.document.stairs-unreachable"));
    }
  }
  if (rules.clear === "boss" && !entities.some(entity => entity.kind === "boss")) throw new Error(t("workshop-scene.document.boss-required"));
  return document;
}

function composeSceneTerrain(document) {
  const placements = document.entities.filter(entity => (entity.kind === "object" || entity.kind === "decoration") && entity.asset
    && entity.parentId == null && !sceneLooseDecoration(entity));
  const spriteObjects = document.entities.filter(entity => entity.kind === "object" && !entity.asset && entity.collision === "blocking");
  const fixedImage = sceneHasFixedImage(document);
  const appearances = document.scene.tileAppearance && tileAppearanceEntries(document.terrain, document.scene.tileAppearance, fixedImage);
  const paintEntries = fixedImage ? [] : appearances ?? [];
  if (!placements.length && !spriteObjects.length && !paintEntries.length) return document.terrain;
  const terrain = createMapFragment(document.terrain.bounds, document.terrain);
  const paintBindings = new Map();
  for (const { index, appearance } of paintEntries) {
    if (!Object.keys(appearance).length) continue;
    const { kind, binding } = sceneBaseBinding(document.terrain, index);
    const paint = normalizeBinding(kind, { ...binding, appearance: sceneAppearance(binding.appearance, appearance, binding.asset) });
    const key = stableBindingKey(kind, paint);
    const table = terrain[kind + "Bindings"];
    if (!table[0]) table[0] = normalizeBinding(kind, { asset: neutralTerrainAsset(kind) });
    if (!paintBindings.has(key)) paintBindings.set(key, mergeBindingTable(kind, table, [paint]).get(0));
    terrain[kind + "MaterialMap"][index] = paintBindings.get(key);
  }
  if (!placements.length && !spriteObjects.length) return terrain;
  const objectIds = new Map();
  for (const entity of placements) {
    const { kind } = entity;
    const index = sceneCellIndex(terrain, entity);
    const issue = kind === "object" ? workshopCoreObjectPlacementIssue(terrain, entity) : workshopAssetAnchorIssue(terrain, kind, index);
    if (issue) throw placementError(entity, issue);
    const cells = terrain[kind + "Map"];
    const appearance = sceneAppearance(entity.appearance, entity.localAppearance, entity.asset);
    const binding = normalizeBinding(kind, { asset: entity.asset, appearance,
      collision: kind === "object" ? entity.collision ?? "passable" : undefined, attachments: entity.attachments });
    if (kind === "object") objectIds.set(index, entity.id);
    cells[index] = mergeBindingTable(kind, terrain[kind + "Bindings"], [binding]).get(0);
  }
  let overlap;
  const validation = validateObjectPlacements(terrain, { onBlockingOverlap(anchor, other) {
    if (overlap) return;
    const ids = [objectIds.get(anchor), objectIds.get(other)].filter(Number.isSafeInteger);
    if (ids.length) overlap = ids;
  } });
  if (!validation.ok) {
    const error = new Error(t("workshop-scene.document.space-required"));
    if (overlap) Object.assign(error, { entityId: overlap[0], entityIds: overlap });
    throw error;
  }
  // The imported mask can also describe geometry with no editable binding.
  // Only add collision owned by the Workshop placements above.
  for (const entity of placements) {
    if (entity.collision !== "blocking") continue;
    const cells = sceneObjectCells(entity);
    if (!canPlaceWorkshopBlockingCells(document.terrain, cells)) throw placementError(entity, t("workshop-scene.document.space-required"));
    for (const cell of cells) terrain.objectCollisionMask[sceneCellIndex(terrain, cell)] = 1;
  }
  for (const entity of spriteObjects) {
    const cells = sceneObjectCells(entity);
    if (!canPlaceWorkshopBlockingCells(terrain, cells)) throw placementError(entity, t("workshop-scene.document.space-required"));
    for (const cell of cells) terrain.objectCollisionMask[sceneCellIndex(terrain, cell)] = 1;
  }
  return terrain;
}

export function projectTerrain(document) {
  const worldMap = new FixedWorldMap(composeSceneTerrain(document), { forceBorder: false });
  const { width, height, x: originX, y: originY } = worldMap.bounds;
  const fixedImage = sceneHasFixedImage(document);
  if (fixedImage) {
    const { objectMap, objectBindings, decorationMap } = worldMap.fragment;
    const anchors = [];
    for (let index = 0; index < objectMap.length; index++) {
      if (!objectMap[index] && !decorationMap[index]) continue;
      const binding = objectBindings[objectMap[index]];
      const asset = binding && CORE_VISUAL_LIBRARY.asset(binding.asset, { required: false });
      const size = asset ? rotatedObjectSize(asset.footprint, binding.orientation) : { width: 1, height: 1 };
      anchors.push({ x: index % width, y: Math.floor(index / width), ...size });
    }
    worldMap.fixedTileOverlayIndex = createFixedTileOverlayIndex(anchors);
  }
  const appearances = Object.entries(document.scene.tileAppearance ?? {});
  const treatments = appearances.flatMap(([position, overlay]) => overlay.treatment ? [[position, overlay.treatment]] : []);
  return {
    worldMap, grid: worldMap.toGrid(), width, height, originX, originY,
    seed: document.seed, workshopRevision: document.revision,
    ...(document.fixedImage && { workshopFixedImage: document.fixedImage }),
    ...(fixedImage && appearances.length && { workshopFixedPaint: new Map(appearances) }),
    ...(treatments.length && { workshopTileTreatments: new Map(treatments) })
  };
}

export function sceneStart(map, requested, radius = 0.31) {
  const inBounds = (x, y) => map.grid[Math.floor(y)]?.[Math.floor(x)] === 0;
  if (Number.isFinite(requested?.x) && Number.isFinite(requested?.y)) {
    const { x, y } = requested;
    if (inBounds(x - radius, y - radius) && inBounds(x + radius, y - radius)
        && inBounds(x - radius, y + radius) && inBounds(x + radius, y + radius)) return { x, y };
    const safe = findNearestFloor(map.grid, x, y);
    if (inBounds(safe.x, safe.y)) return safe;
  }
  throw new Error(t("workshop-scene.document.no-playable-start"));
}

export function writeSceneDocument(document) {
  return JSON.stringify(document, (_property, value) => {
    if (ArrayBuffer.isView(value) || value instanceof Set) return Array.from(value);
    return value;
  });
}

export function readSceneDocument(text, imageData = null) {
  if (typeof text !== "string" || text.length > 24_000_000) throw new Error(t("workshop-scene.document.file-size"));
  const source = JSON.parse(text);
  if (source?.format !== WORKSHOP_FORMAT || source.version !== WORKSHOP_VERSION) throw new Error(t("workshop-scene.document.file-format"));
  if (source.fixedImage && imageData) source.fixedImage = hydrateWorkshopFixedImage(source.fixedImage, imageData);
  return createSceneDocument(source);
}
