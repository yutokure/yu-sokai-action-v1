import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { importWorkshopMap } from "./import-map.js";
import { normalizeBinding } from "../core-visuals/bindings.js";
import { neutralTerrainAsset } from "../core-visuals/neutral-assets.js";
import { workshopActiveTerrainBindings } from "./dependencies.js";
import { prepareWorkshopFixedImages } from "./fixed-image.js";
import { findNearestFloor, generateMap, reachableCells } from "../generator.js";
import { legacyGridToFragment } from "../mods3/compatibility-v2.js";
import { hasUnattributedTerrainCollision } from "./terrain-subjects.js";
import { blankTerrain, createSceneDocument, MAX_SCENE_EDGE, MAX_SCENE_ENTITIES, projectTerrain, readSceneDocument, sceneEntityFamily,
  validateSceneDocument, workshopLevel, writeSceneDocument } from "./scene.js";
import { decorateMapVisuals, VISUAL_THEMES } from "../visuals.js";
import { applyMapFragment, createMapFragment, finalizeMapFragment, fragmentIndex } from "../worldgen3/map-fragment.js";

export const PROJECT_NAME_LIMIT = 100;
export const PROJECT_DESCRIPTION_LIMIT = 1000;
export const PROJECT_FILE_BYTES = 24_000_000;
export const WORKSHOP_STARTER_PRESETS = [
  ["workshop-operation.starter-first-battle", name => createSceneDocument({
    name, width: 19, height: 15, spawn: { x: 4.5, y: 7.5 },
    entities: [
      { id: 1, kind: "enemy", level: 1, x: 10.5, y: 6.5 },
      { id: 2, kind: "enemy", level: 1, x: 13.5, y: 8.5 }
    ],
    scene: { legacyTheme: "castle" }, rules: { enemyMode: "individual", clear: "allEnemies" }
  })],
  ["workshop-operation.starter-green-maze", name => {
    const map = generateMap({ width: 21, height: 19, seed: 240725, type: "maze" });
    const spawn = findNearestFloor(map.grid, 2, 2);
    const goal = reachableCells(map.grid, spawn).at(-1);
    const terrain = legacyGridToFragment(map, { x: 0, y: 0, width: map.width, height: map.height });
    return createSceneDocument({ name, seed: map.seed, terrain, spawn, goal: { x: goal.x + 0.5, y: goal.y + 0.5 },
      scene: { legacyTheme: "verdant" }, rules: { clear: "stairs" }, source: { kind: "generated", generationType: { kind: "generator", id: map.type } } });
  }]
];

export function serializeProject(document, validate = validateSceneDocument, { separateImages = false } = {}) {
  validate(document);
  let snapshot = document, embeddedBytes = 0;
  if (separateImages && document.fixedImage) {
    const reference = ({ data, ...asset }) => {
      // Base64 and its JSON field name are ASCII. Keep the portable size limit
      // for the same snapshot even though the database stores the data once.
      embeddedBytes += data.length + ',"data":""'.length;
      return asset;
    };
    const { base, foreground, pixelsPerTile } = document.fixedImage;
    snapshot = { ...document, fixedImage: { base: reference(base), ...(foreground && { foreground: reference(foreground) }), pixelsPerTile } };
  }
  const payload = writeSceneDocument(snapshot);
  if (new Blob([payload]).size + embeddedBytes > PROJECT_FILE_BYTES) throw new Error(t("workshop-operation.project-file-limit"));
  return payload;
}

export function projectDetailsPatch(document, { name = document.name, description = document.description } = {}) {
  if (typeof name !== "string" || typeof description !== "string") throw new Error(t("workshop-operation.project-metadata-type"));
  const title = name.trim();
  if (!title || title.length > PROJECT_NAME_LIMIT) throw new Error(t("workshop-operation.project-name-length"));
  if (description.length > PROJECT_DESCRIPTION_LIMIT) throw new Error(t("workshop-operation.project-description-length"));
  return { name: title, description };
}

export async function saveProjectCopy(store, document, {
  name, description, thumbnail, validate = validateSceneDocument
} = {}) {
  const suffix = t("workshop-operation.copy-suffix");
  const sourceName = document.name.slice(0, PROJECT_NAME_LIMIT - suffix.length).replace(/[\uD800-\uDBFF]$/u, "");
  const details = projectDetailsPatch(document, { name: name ?? sourceName + suffix, description });
  const copy = createSceneDocument({ ...document, ...details, id: undefined, revision: 0 });
  const version = await store.save(copy, { expectedVersion: 0, thumbnail, validate });
  return { document: copy, version };
}

export async function loadProjectVersion(store, id, source = "saved") {
  const row = await store.load(id);
  if (!row) throw new Error(t("workshop-operation.project-not-found"));
  const choices = {
    saved: [row.document, row.error, t("workshop-operation.manual-save")],
    recovery: [row.recovery, row.recoveryError, t("workshop-operation.automatic-recovery")],
    backup: [row.backup, row.backupError, t("workshop-operation.backup-source")]
  };
  if (!Object.hasOwn(choices, source)) throw new Error(t("workshop-operation.project-source-format"));
  const [document, error, label] = choices[source];
  if (error) throw new Error(t("workshop-operation.project-source-error", { source: label }), { cause: error });
  if (!document) throw new Error(t("workshop-operation.project-source-missing", { source: label }));
  return { document, version: row.version, recoveryVersion: row.recoveryVersion, thumbnail: row.thumbnail, source };
}

export async function readProjectFile(file, { signal } = {}) {
  if (!file) return null;
  signal?.throwIfAborted();
  if (file.size > PROJECT_FILE_BYTES) throw new Error(t("workshop-operation.project-file-limit"));
  const buffer = await file.arrayBuffer();
  signal?.throwIfAborted();
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
  catch (error) { throw new Error(t("workshop-operation.project-invalid-encoding"), { cause: error }); }
  try {
    const source = JSON.parse(text);
    if (source?.format === "yu-sokai-sandbox-v1") return importLegacySandbox(source);
    return await prepareWorkshopFixedImages(readSceneDocument(text), { signal });
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(t("workshop-operation.project-invalid-json"), { cause: error });
    throw error;
  }
}

function importLegacySandbox(source) {
  const { grid, seed, width, height } = source;
  const imported = importWorkshopMap({ grid, seed, width, height, type: source.generator },
    { name: t("workshop-operation.legacy-sandbox-copy") });
  const legacy = source.visual;
  const theme = legacy?.themeId && VISUAL_THEMES.find(candidate => candidate.id === legacy.themeId);
  if (legacy?.themeId && !theme) throw new Error(t("workshop-operation.legacy-theme-unavailable"));
  const dimensions = imported.terrain.bounds;
  let legacySandboxVisual;
  if (theme) {
    const cells = dimensions.width * dimensions.height;
    const floorMaterials = Array.isArray(legacy.floorMaterials) && legacy.floorMaterials.length === cells
      && legacy.floorMaterials.every(index => Number.isInteger(index) && index >= 0 && index < theme.floors.length)
      ? legacy.floorMaterials : null;
    const props = Array.isArray(legacy.props) ? legacy.props.slice(0, cells).flatMap(entry => {
      const [key, record] = Array.isArray(entry) ? entry : [];
      const coordinates = typeof key === "string" && /^(?:0|[1-9]\d*),(?:0|[1-9]\d*)$/u.test(key) ? key.split(",").map(Number) : [];
      const [x, y] = coordinates;
      if (grid[y]?.[x] !== 0 || !theme.props.some(prop => prop.id === record?.id)
          || !Number.isInteger(record.variant) || record.variant < 0 || record.variant > 3) return [];
      return [[key, { id: record.id, variant: record.variant }]];
    }) : null;
    legacySandboxVisual = { themeId: theme.id, width: dimensions.width, height: dimensions.height, floorMaterials, props };
  }
  const enemies = Array.isArray(source.enemies) ? source.enemies : [];
  if (enemies.length > MAX_SCENE_ENTITIES) throw new Error(t("workshop-operation.legacy-enemy-limit"));
  return createSceneDocument({ ...imported,
    goal: source.stairs ?? null,
    nextEntityId: null,
    source: { ...imported.source, legacySandbox: true },
    entities: enemies.map((enemy, index) => ({
      id: index + 1, kind: enemy.boss ? "boss" : "enemy", level: workshopLevel(enemy.level ?? 1), x: enemy.x, y: enemy.y
    })),
    ...(theme ? { scene: { ...imported.scene, legacyTheme: theme.id, legacySandboxVisual } } : {}),
    rules: { ...imported.rules, enemyMode: enemies.length ? "individual" : "auto", clear: source.stairs ? "stairs" : "free" }
  });
}

export function legacySandboxExport(document, { validate = validateSceneDocument } = {}) {
  validate(document);
  const { width, height } = document.terrain.bounds;
  if (document.fixedImage || !document.source.legacySandbox || width < 15 || width > 160 || height < 15 || height > 160
      || document.dependencies.length || document.entities.length > 360
      || document.entities.some(entity => !["enemy", "boss"].includes(entity.kind))
      || Object.keys(document.scene).some(key => !["legacyTheme", "theme", "legacySandboxVisual"].includes(key))
      || document.rules.clear !== (document.goal ? "stairs" : "free")
      || document.rules.startMode !== "custom" || document.rules.startLevel !== 1
      || document.entities.length && document.rules.enemyMode !== "individual") {
    throw new Error(t("workshop-operation.legacy-export-limit"));
  }
  const map = projectTerrain(document);
  const defaultSpawn = findNearestFloor(map.grid, width / 2, height / 2);
  if (defaultSpawn.x !== document.spawn.x || defaultSpawn.y !== document.spawn.y
      || map.grid.some((row, y) => !row[0] || !row[width - 1] || (y === 0 || y === height - 1) && row.some(value => !value))) {
    throw new Error(t("workshop-operation.legacy-export-route"));
  }
  decorateMapVisuals(map, { theme: document.scene.legacyTheme ?? document.scene.theme ?? 0 });
  restoreWorkshopSandboxVisual(map, document);
  const { themeId, floorMaterials, props } = map.visual;
  const data = { format: "yu-sokai-sandbox-v1", width, height, seed: document.seed,
    generator: document.source.generationType?.id ?? "imported", grid: map.grid.map(row => Array.from(row)), stairs: document.goal,
    enemies: document.entities.map(({ id, x, y, level, kind }) => ({ id, x, y, level, boss: kind === "boss" })),
    visual: { themeId, floorMaterials: [...floorMaterials], props: [...props] } };
  return { blob: new Blob([JSON.stringify(data)], { type: "application/json" }), filename: `yu-sokai-map-${document.id}.json` };
}

export function restoreWorkshopSandboxVisual(map, document) {
  const { legacySandboxVisual: source } = document.scene;
  if (!source || source.themeId !== map.visual.themeId || !Number.isSafeInteger(source.width)
      || !Number.isSafeInteger(source.height) || source.width < 1 || source.height < 1
      || source.width > MAX_SCENE_EDGE || source.height > MAX_SCENE_EDGE) return;
  const theme = VISUAL_THEMES.find(candidate => candidate.id === source.themeId);
  if (!theme) return;
  if (source.floorMaterials?.length === source.width * source.height) {
    for (let y = 0; y < Math.min(map.height, source.height); y++) {
      for (let x = 0; x < Math.min(map.width, source.width); x++) {
        const slot = source.floorMaterials[y * source.width + x];
        if (map.grid[y][x] === 0 && Number.isInteger(slot) && slot >= 0 && slot < theme.floors.length) {
          map.visual.floorMaterials[y * map.width + x] = slot;
        }
      }
    }
  }
  if (Array.isArray(source.props)) {
    const legacyProps = new Map(source.props.filter(entry => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string"));
    for (let y = 0; y < Math.min(map.height, source.height); y++) {
      for (let x = 0; x < Math.min(map.width, source.width); x++) {
        const key = `${x},${y}`;
        const record = legacyProps.get(key);
        const prop = theme.props.find(candidate => candidate.id === record?.id);
        if (map.grid[y][x] === 0 && prop && Number.isInteger(record.variant) && record.variant >= 0 && record.variant <= 3) {
          map.visual.props.set(key, { ...prop, variant: record.variant });
        } else map.visual.props.delete(key);
      }
    }
  }
}

function withTileAppearance(terrain, appearance, translate = (x, y) => [x, y]) {
  const result = {};
  for (const [key, value] of Object.entries(appearance ?? {})) {
    const [x, y] = translate(...key.split(",").map(Number));
    if (fragmentIndex(terrain, x + terrain.bounds.x, y + terrain.bounds.y) >= 0) result[`${x},${y}`] = structuredClone(value);
  }
  return result;
}

export function resizeProjectTerrain(document, width, height) {
  const { terrain, scene, source } = document;
  const before = terrain.bounds;
  if (width === before.width && height === before.height) return {};
  if (document.fixedImage || source.presentation?.fixedKind === "fixed-image") throw new Error(t("workshop-operation.resize-fixed-image"));
  const resized = createMapFragment({ ...before, width, height }, blankTerrain(width, height));
  const outside = (x, y) => fragmentIndex(resized, x, y) < 0;
  for (let index = 0; index < terrain.protectedRouteMask.length; index++) {
    if (terrain.protectedRouteMask[index] && outside(before.x + index % before.width, before.y + Math.floor(index / before.width))) {
      throw new Error(t("workshop-operation.resize-protected-route"));
    }
  }
  applyMapFragment(resized, terrain, "overlay");
  if (terrain.compatibility) resized.compatibility = structuredClone(terrain.compatibility);
  return { terrain: finalizeMapFragment(resized),
    ...(scene.tileAppearance ? { scene: Object.freeze({ ...scene, tileAppearance: withTileAppearance(resized, scene.tileAppearance) }) } : {}) };
}

function includesPoint(bounds, x, y) {
  return x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
}

function captureMaterialTerrain(document, region) {
  if (!region) return null;
  const { terrain, source } = document;
  const bounds = terrain.bounds;
  if (document.fixedImage || source.presentation?.fixedKind === "fixed-image") {
    throw new Error(t("workshop-operation.material-fixed-area"));
  }
  if (![region.x, region.y, region.width, region.height].every(Number.isSafeInteger)
      || region.x < 0 || region.y < 0 || region.width < 1 || region.height < 1
      || region.x + region.width > bounds.width || region.y + region.height > bounds.height) {
    throw new Error(t("workshop-operation.material-select-area"));
  }
  const excerpt = createMapFragment({ ...region, x: region.x + bounds.x, y: region.y + bounds.y });
  applyMapFragment(excerpt, terrain, "overlay");
  // A material is local. Scene hints and protected routes remain in the source world.
  excerpt.visualTags.clear();
  excerpt.backgroundHints.length = 0;
  if (excerpt.protectedRouteMask.some(Boolean)) throw new Error(t("workshop-operation.material-protected-area"));
  const local = createMapFragment({ ...region, x: 0, y: 0 }, excerpt);
  local.compatibility = { collisionSource: hasUnattributedTerrainCollision(document) && local.objectCollisionMask.some(Boolean)
    ? "explicit" : "host-derived" };
  local.decorationCandidates = excerpt.decorationCandidates.map(row => ({ ...row, x: row.x - excerpt.bounds.x, y: row.y - excerpt.bounds.y }));
  return local;
}

export function captureAuthoredMaterial(document, ids, region, dependencies) {
  const entities = sceneEntityFamily(document.entities, ids);
  const included = new Set(entities.map(entity => entity.id));
  if (entities.some(entity => entity.parentId != null && !included.has(entity.parentId))) {
    throw new Error(t("workshop-operation.material-selection-parent"));
  }
  const terrain = captureMaterialTerrain(document, region);
  if (!entities.length && !terrain) throw new Error(t("workshop-operation.material-selection-required"));
  const origin = terrain ? { x: region.x, y: region.y } : {
    x: Math.min(...entities.map(entity => entity.x)), y: Math.min(...entities.map(entity => entity.y))
  };
  const references = entities.flatMap(entity => [entity.assetRef, ...(entity.attachments ?? []).map(attachment => attachment.assetRef)].filter(Boolean));
  for (const { kind, binding } of workshopActiveTerrainBindings(terrain)) {
    references.push({ type: "materialSet", id: binding.materialSet, member: binding.material, kind });
  }
  const tileAppearance = terrain && withTileAppearance(terrain, document.scene.tileAppearance, (x, y) => [x - origin.x, y - origin.y]);
  for (const entry of Object.values(tileAppearance ?? {})) if (entry.treatment) references.push(entry.treatment);
  return structuredClone({ format: 1, origin: { x: 0, y: 0 }, terrain, tileAppearance, dependencies: dependencies(references),
    entities: entities.map(entity => ({ ...entity, x: entity.x - origin.x, y: entity.y - origin.y })) });
}

export function placeAuthoredMaterial(document, material, position, nextEntityId = document.nextEntityId) {
  const { terrain, scene } = document;
  const x = Math.floor(position.x);
  const y = Math.floor(position.y);
  if ((material.format !== undefined && material.format !== 1) || !Number.isSafeInteger(x) || !Number.isSafeInteger(y) || !Number.isFinite(material.origin?.x)
      || !Number.isFinite(material.origin?.y) || !Array.isArray(material.entities) || !Array.isArray(material.dependencies)) {
    throw new Error(t("workshop-operation.material-placement-invalid"));
  }
  const dependencies = [...document.dependencies];
  const pins = new Map(dependencies.map(pin => [pin.packId, pin]));
  for (const pin of material.dependencies) {
    const previous = pins.get(pin.packId);
    if (previous && (pin.version !== previous.version || pin.integrity !== previous.integrity)) {
      throw new Error(t("workshop-operation.material-version-conflict", { pack: pin.packId }));
    }
    if (previous) continue;
    dependencies.push(pin);
    pins.set(pin.packId, pin);
  }
  const ids = new Map(material.entities.map((entity, index) => [entity.id, nextEntityId + index]));
  const newNextEntityId = nextEntityId + material.entities.length;
  if (!Number.isSafeInteger(newNextEntityId) || ids.size !== material.entities.length
      || document.entities.length + ids.size > MAX_SCENE_ENTITIES) throw new Error(t("workshop-operation.material-placement-limit"));
  const tileOffset = material.terrain ? 0 : 0.5;
  const created = material.entities.map(entity => {
    if (entity.parentId != null && !ids.has(entity.parentId)) throw new Error(t("workshop-operation.material-placement-parent"));
    return Object.freeze({ ...structuredClone(entity), id: ids.get(entity.id),
      x: entity.x + x + tileOffset - material.origin.x, y: entity.y + y + tileOffset - material.origin.y,
      ...(entity.parentId != null ? { parentId: ids.get(entity.parentId) } : {}) });
  });
  const patch = { entities: Object.freeze([...document.entities, ...created]), nextEntityId: newNextEntityId, dependencies };
  if (material.terrain) {
    const { width, height } = material.terrain.bounds;
    const region = { x, y, width, height };
    const localBounds = { ...terrain.bounds, x: 0, y: 0 };
    if (!Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1
        || !includesPoint(localBounds, x, y) || !includesPoint(localBounds, x + width - 1, y + height - 1)) {
      throw new Error(t("workshop-operation.material-placement-bounds"));
    }
    for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) {
      const index = row * terrain.bounds.width + column;
      if (terrain.protectedRouteMask[index] || terrain.objectMap[index] || terrain.objectCollisionMask[index] || terrain.decorationMap[index]) {
        throw new Error(t("workshop-operation.material-placement-free-area"));
      }
    }
    if ([document.spawn, document.goal, ...document.entities].some(item => item && includesPoint(region, item.x, item.y))) {
      throw new Error(t("workshop-operation.material-placement-no-overlap"));
    }
    const anchorX = terrain.bounds.x + x;
    const anchorY = terrain.bounds.y + y;
    const stamp = createMapFragment({ x: anchorX, y: anchorY, width, height }, material.terrain);
    stamp.decorationCandidates = stamp.decorationCandidates.map(row => ({ ...row, x: row.x + anchorX, y: row.y + anchorY }));
    const placed = createMapFragment(terrain.bounds, terrain);
    if (stamp.floorBindings.some(Boolean) || stamp.wallBindings.some(Boolean)) {
      // An imported binding cannot claim the implicit base slot used by cells outside the stamp.
      for (const kind of ["floor", "wall"]) {
        const table = placed[kind + "Bindings"];
        if (!table.some(Boolean)) table[0] = normalizeBinding(kind, { asset: neutralTerrainAsset(kind) });
      }
    }
    placed.decorationCandidates = placed.decorationCandidates.filter(row => !includesPoint(region, row.x - terrain.bounds.x, row.y - terrain.bounds.y));
    applyMapFragment(placed, stamp, "overlay");
    // Older region stamps have no ownership marker. Keep unknown collision as
    // terrain collision where a later entity edit could otherwise remove it.
    if (stamp.compatibility?.collisionSource !== "host-derived" && stamp.objectCollisionMask.some(Boolean)) {
      placed.compatibility = { ...placed.compatibility, collisionSource: "explicit" };
    } else if (stamp.compatibility?.collisionSource === "host-derived" && !terrain.compatibility?.collisionSource
        && !terrain.objectCollisionMask.some(Boolean)) {
      placed.compatibility = { ...placed.compatibility, collisionSource: "host-derived" };
    }
    patch.terrain = finalizeMapFragment(placed);
    if (scene.tileAppearance || material.tileAppearance) {
      const outside = Object.fromEntries(Object.entries(scene.tileAppearance ?? {}).filter(([key]) => !includesPoint(region, ...key.split(",").map(Number))));
      patch.scene = Object.freeze({ ...scene, tileAppearance: Object.freeze({ ...outside,
        ...withTileAppearance(placed, material.tileAppearance, (column, row) => [column + x, row + y]) }) });
    }
  }
  return { patch, hold: [...ids.values()] };
}

export function projectExport(document, { validate = validateSceneDocument } = {}) {
  const blob = new Blob([serializeProject(document, validate)], { type: "application/json" });
  return { blob, filename: projectFileName(document) };
}

export function projectFileName(document, extension = ".yuworld.json") {
  const safeName = document.name.replace(/[<>:"/\\|?*\u0000-\u001F]/gu, "_").trim();
  return "yu-sokai-" + (safeName || document.id) + extension;
}

export function downloadProject(document, options) {
  const { blob, filename } = projectExport(document, options);
  const url = URL.createObjectURL(blob);
  try {
    const anchor = globalThis.document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return filename;
}

/** Capture the caller's world frame after drawing it without editor overlays. */
export function workshopTerrainPreview({ terrain, spawn, goal }, { image = null, foreground = null, pixelsPerTile = 1 } = {}) {
  const { width, height } = terrain.bounds;
  const preview = globalThis.document.createElement("canvas");
  const context = preview.getContext("2d");
  const scale = Math.max(1, Math.floor(360 / Math.max(width, height)));
  preview.width = width * scale;
  preview.height = height * scale;
  preview.className = "workshop-terrain-preview";
  preview.setAttribute("role", "img");
  preview.setAttribute("aria-label", t("workshop-operation.terrain-preview-aria", { width: String(width), height: String(height) }));
  const drawImage = layer => {
    const factor = scale / pixelsPerTile;
    context.drawImage(layer, 0, 0, (layer.naturalWidth || layer.width) * factor, (layer.naturalHeight || layer.height) * factor);
  };
  if (image) drawImage(image);
  else {
    context.fillStyle = "#a6bca5";
    context.fillRect(0, 0, preview.width, preview.height);
  }
  if (foreground) {
    context.globalAlpha = 0.35;
    drawImage(foreground);
    context.globalAlpha = 1;
  }
  context.fillStyle = image ? "#a0123a68" : "#293c45";
  terrain.wallMask.forEach((value, index) => {
    if (value) context.fillRect(index % width * scale, Math.floor(index / width) * scale, scale, scale);
  });
  for (const [point, color] of [[spawn, "#8dffad"], [goal, "#ffe877"]]) {
    if (!point) continue;
    context.beginPath();
    context.arc(point.x * scale, point.y * scale, Math.max(2.5, scale * 0.5), 0, Math.PI * 2);
    context.fillStyle = color;
    context.strokeStyle = "#19222b";
    context.fill();
    context.stroke();
  }
  return preview;
}

export function captureProjectThumbnail(worldCanvas) {
  if (!worldCanvas?.width || !worldCanvas?.height) throw new Error(t("workshop-operation.thumbnail-not-ready"));
  const thumbnail = worldCanvas.ownerDocument.createElement("canvas");
  thumbnail.width = 320;
  thumbnail.height = 180;
  const context = thumbnail.getContext("2d");
  if (!context) throw new Error(t("workshop-operation.thumbnail-context-failed"));
  const scale = Math.min(thumbnail.width / worldCanvas.width, thumbnail.height / worldCanvas.height);
  const width = worldCanvas.width * scale;
  const height = worldCanvas.height * scale;
  context.drawImage(worldCanvas, (thumbnail.width - width) / 2, (thumbnail.height - height) / 2, width, height);
  return new Promise((resolve, reject) => {
    thumbnail.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error(t("workshop-operation.thumbnail-capture-failed")));
    }, "image/png");
  });
}
