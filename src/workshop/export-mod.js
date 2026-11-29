import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { normalizeBinding, stableBindingKey } from "../core-visuals/bindings.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { neutralTerrainAsset } from "../core-visuals/neutral-assets.js";
import { fixedImageFileInfo } from "../editor3/fixed-image-files.js";
import { createYuActionMod3Zip, exportFixedImageMod3 } from "../editor3/mod-exporter.js";
import { MOD3_LIMITS } from "../mods3/constants.js";
import { resolveMod3Set } from "../mods3/dependency-resolver.js";
import { compileFixedTileDescriptor, resolveFixedTileMaterialReference } from "../mods3/fixed-tile-compiler.js";
import { disposeMod3Pack, inspectYuActionMod3 } from "../mods3/package-loader.js";
import { validateManifest3, validateResource3 } from "../mods3/validation.js";
import { decodeWorkshopImage, workshopImageBytes } from "./fixed-image.js";
import { createGameplayRules, projectTerrain, validateSceneDocument } from "./scene.js";

const MAP_ID = "workshop-map";
const MAP_PATH = "maps/workshop-map.json";
const TILE_KINDS = ["floor", "wall", "object", "decoration"];
const TILE_ARRAYS = { floor: "floorMaterialMap", wall: "wallMaterialMap", object: "objectMap", decoration: "decorationMap" };
const SCENE_REFS = ["visualScene", "audioScene"];
const PLACEMENT_FIELDS = new Set(["id", "kind", "x", "y", "asset", "assetRef", "appearance", "localAppearance", "collision", "attachments"]);
const DEFAULT_RULES = createGameplayRules();

function exportWarnings(document, terrain) {
  const warnings = [];
  if (document.entities.some(entity => entity.kind === "enemy" || entity.kind === "boss")) {
    warnings.push(t("workshop-operation.export-omits-enemies"));
  }
  if (document.goal || Object.keys(DEFAULT_RULES).some(key => document.rules[key] !== DEFAULT_RULES[key])) {
    warnings.push(t("workshop-operation.export-omits-rules"));
  }
  if (document.entities.some(entity => entity.kind === "light") || Object.keys(document.scene)
    .some(key => key !== "assetRefs" && key !== "tileAppearance" && !SCENE_REFS.includes(key))) {
    warnings.push(t("workshop-operation.export-omits-scene"));
  }
  if (document.entities.some(entity => entity.kind === "sound")) {
    warnings.push(t("workshop-operation.export-omits-audio"));
  }
  if (document.entities.some(entity => entity.scale !== undefined || entity.motionEnabled !== undefined || entity.animation !== undefined)) {
    warnings.push(t("workshop-operation.export-omits-motion"));
  }
  if (Object.values(document.scene.tileAppearance ?? {}).some(overlay => overlay.treatment)) {
    warnings.push(t("workshop-operation.export-omits-finish"));
  }
  if (document.entities.some(entity => ["object", "decoration"].includes(entity.kind)
    && (!entity.asset || entity.parentId != null || Object.keys(entity).some(key => !PLACEMENT_FIELDS.has(key))
      || entity.x % 1 !== 0.5 || entity.y % 1 !== 0.5))) {
    warnings.push(t("workshop-operation.export-omits-non-tile-placement"));
  }
  if (terrain.biomeMap.some(Boolean) || terrain.protectedRouteMask.some(Boolean)
      || terrain.backgroundHints.length || terrain.decorationCandidates.length || terrain.visualTags.size
      || terrain.compatibility?.tileMeta || terrain.compatibility?.visualProfile) {
    warnings.push(t("workshop-operation.export-omits-generation-tags"));
  }
  if (document.spawn.x % 1 !== 0.5 || document.spawn.y % 1 !== 0.5) warnings.push(t("workshop-operation.export-tile-centered-spawn"));
  if (terrain.bounds.x || terrain.bounds.y) warnings.push(t("workshop-operation.export-fixed-origin"));
  return warnings;
}

function tilesForFixedMap(terrain) {
  const size = terrain.floorMask.length;
  const tileMap = { format: "dense-v1", terrain: Array(size), bindings: {} };
  for (let index = 0; index < size; index++) tileMap.terrain[index] = terrain.wallMask[index] ? 2 : 1;
  for (const kind of TILE_KINDS) {
    const source = terrain[kind + "Bindings"];
    const values = terrain[TILE_ARRAYS[kind]];
    const table = [null];
    tileMap.bindings[kind] = table;
    const deduped = new Map();
    const reindexed = new Map();
    tileMap[kind] = Array.from(values, (value, index) => {
      if ((kind === "floor" && tileMap.terrain[index] === 2)
        || (kind === "wall" && tileMap.terrain[index] === 1)
        || (["object", "decoration"].includes(kind) && value === 0)) return 0;
      if (reindexed.has(value)) return reindexed.get(value);
      const original = source[value];
      if (!original && value !== 0) throw new Error(t("workshop-operation.export-missing-terrain-material"));
      const normalized = normalizeBinding(kind, original ?? { asset: neutralTerrainAsset(kind) });
      const binding = normalized.materialSet
        ? { materialSet: normalized.materialSet, material: normalized.material,
          appearance: { hsv: normalized.appearance.hsv, tint: normalized.appearance.tint } }
        : normalized;
      const key = stableBindingKey(kind, normalized);
      if (!deduped.has(key)) deduped.set(key, table.push(binding) - 1);
      const next = deduped.get(key);
      reindexed.set(value, next);
      return next;
    });
  }
  return tileMap;
}

function prepareWorkshopFixedImageExport(document, { id, name, author, version, runtime }) {
  const { fixedImage, terrain } = document;
  const { width, height } = terrain.bounds;
  if (Math.max(width, height) * fixedImage.pixelsPerTile > MOD3_LIMITS.normal.imageDimension) {
    throw new Error(t("workshop-operation.export-oversized-image"));
  }
  const warnings = [];
  if (document.entities.length || terrain.objectMap.some(Boolean) || terrain.objectCollisionMask.some(Boolean) || terrain.decorationMap.some(Boolean)) {
    warnings.push(t("workshop-operation.export-image-omits-placement"));
  }
  if (Object.keys(document.scene).length || document.dependencies.length) warnings.push(t("workshop-operation.export-image-omits-scene"));
  if (document.goal || Object.keys(DEFAULT_RULES).some(key => document.rules[key] !== DEFAULT_RULES[key])) {
    warnings.push(t("workshop-operation.export-image-omits-rules"));
  }
  warnings.push(t("workshop-operation.export-image-spawn"));
  const validRegion = !terrain.biomeMap.some(value => value > 255);
  if (!validRegion) warnings.push(t("workshop-operation.export-image-omits-regions"));
  return Object.freeze({ filename: id + ".yuactionmod", warnings: Object.freeze(warnings), runtime, loadGeneration: runtime?.loadGeneration,
    seed: document.seed, fixedImage, fixedImageOptions: Object.freeze({ id, name, author, version, description: document.description,
      width, height, pixelsPerTile: fixedImage.pixelsPerTile, collisionGrid: Object.freeze(Array.from(terrain.wallMask)) }),
    ...(validRegion && terrain.biomeMap.some(Boolean) && { regions: Object.freeze(Array.from(terrain.biomeMap)) }) });
}

function canvasPng(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  draw(context);
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error(t("workshop-operation.export-image-png-unavailable")));
  }, "image/png"));
}

async function fixedImageExportMedia(asset, key, width, height) {
  if (!asset) return null;
  const extension = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[asset.mime];
  const bytes = workshopImageBytes(asset);
  const { width: rawWidth, height: rawHeight } = fixedImageFileInfo(bytes, `image.${extension}`);
  if (width === rawWidth && height === rawHeight && width === asset.width && height === asset.height) {
    return { path: `assets/${key}.${extension}`, data: bytes };
  }
  const image = await decodeWorkshopImage(asset);
  const data = await canvasPng(width, height, context => context.drawImage(image, 0, 0));
  if (data.size > MOD3_LIMITS.normal.imageBytes) throw new Error(t("workshop-operation.export-image-size-limit"));
  return { path: `assets/${key}.png`, data };
}

async function exportWorkshopFixedImage(plan) {
  const { width, height, pixelsPerTile } = plan.fixedImageOptions;
  const [baseImage, foregroundImage, regionMap] = await Promise.all([
    fixedImageExportMedia(plan.fixedImage.base, "base", width * pixelsPerTile, height * pixelsPerTile),
    fixedImageExportMedia(plan.fixedImage.foreground, "foreground", width * pixelsPerTile, height * pixelsPerTile),
    plan.regions && canvasPng(width, height, context => {
      const data = context.createImageData(width, height);
      plan.regions.forEach((value, index) => data.data.set([value, value, value, 255], index * 4));
      context.putImageData(data, 0, 0);
    })
  ]);
  return exportFixedImageMod3({ ...plan.fixedImageOptions, baseImage, foregroundImage, regionMap });
}

export function prepareWorkshopModExport(document, {
  id = "workshop-" + document.id.toLowerCase().slice(0, 55), name = document.name,
  author = "Creative Workshop", version = "1.0.0", validate = validateSceneDocument, runtime = null
} = {}) {
  validate(document);
  const presentation = document.source.presentation;
  if (presentation?.fixedKind === "fixed-image") {
    throw new Error(t("workshop-operation.export-foreign-image"));
  }
  if (document.fixedImage) return prepareWorkshopFixedImageExport(document, { id, name, author, version, runtime });
  const { width, height } = document.terrain.bounds;
  if (width * height > 65_536) throw new Error(t("workshop-operation.export-fixed-tile-limit"));
  const { worldMap } = projectTerrain(document);
  const terrain = worldMap.fragment;
  const warnings = exportWarnings(document, terrain);
  const dependencies = new Map();
  const addReference = (type, reference) => {
    const [packId, localId, ...rest] = String(reference ?? "").split(":");
    if (!localId || rest.length || packId === id) throw new Error(t("workshop-operation.export-invalid-reference"));
    if (packId !== "core") {
      const pin = document.dependencies.find(candidate => candidate?.packId === packId);
      const pack = runtime?.packById(packId);
      if (!pin || !pack || pin.version !== pack.version || pin.integrity !== pack.integrity
          || !pack.manifest.exports?.[type]?.includes(localId)) {
        throw new Error(t("workshop-operation.export-required-material", { asset: reference }));
      }
      if (!dependencies.has(packId)) dependencies.set(packId, { pack: packId, version: pack.version, required: true, allow: new Set() });
      dependencies.get(packId).allow.add(type + ":" + localId);
    }
    return reference;
  };
  const tileMap = tilesForFixedMap(terrain);
  for (const kind of ["floor", "wall"]) {
    for (const binding of tileMap.bindings[kind]) {
      if (!binding?.materialSet) continue;
      addReference("materialSet", binding.materialSet);
      const core = CORE_VISUAL_LIBRARY.resources.materialSet;
      resolveFixedTileMaterialReference({ ...binding, kind }, id => id === core.id ? core : runtime?.resource("materialSet", id));
    }
  }
  const resource = {
    id: MAP_ID, name, kind: "fixed-tile", space: { mode: "fixed", width, height },
    spawn: { x: Math.floor(document.spawn.x), y: Math.floor(document.spawn.y) }, tileMap
  };
  for (const type of SCENE_REFS) {
    const reference = document.scene[type] ?? presentation?.[type];
    if (!reference) continue;
    if (typeof reference !== "string") throw new Error(t("workshop-operation.export-invalid-scene-reference"));
    if (reference.startsWith("core:") && (type !== "visualScene"
        || !CORE_VISUAL_LIBRARY.resources.scenes.some(scene => scene.id === reference))) {
      throw new Error(t("workshop-operation.export-unsupported-scene"));
    }
    resource[type] = addReference(type, reference);
  }
  validateResource3("fixedMap", resource, "$workshop.fixedMap", { ownerPackId: id });
  const compiled = compileFixedTileDescriptor(resource, { ownerPackId: id });
  const blocked = new Set(compiled.blockingCells);
  if (terrain.objectCollisionMask.some((value, index) => Boolean(value) !== blocked.has(index))) {
    throw new Error(t("workshop-operation.export-unsupported-collision"));
  }
  const imports = [...dependencies.values()].map(dependency => ({ ...dependency, allow: [...dependency.allow].sort() }));
  if (imports.length) warnings.push(t("workshop-operation.export-dependency-warning"));
  const manifest = validateManifest3({
    api: "3.0", kind: "map-visual", id, name, version, author,
    ...(document.description ? { description: document.description } : {}),
    usePolicy: imports.length ? "allow-list" : "self-only",
    ...(imports.length ? { imports } : {}),
    content: { fixedMaps: [MAP_PATH] }, exports: { fixedMap: [MAP_ID] }
  });
  // Keep only immutable archive contents across the asynchronous download.
  return Object.freeze({
    filename: id + ".yuactionmod", warnings: Object.freeze(warnings),
    manifest: JSON.stringify(manifest), map: JSON.stringify(resource),
    runtime, loadGeneration: runtime?.loadGeneration, seed: document.seed
  });
}

export async function exportWorkshopMod(plan, { allowPartial = false } = {}) {
  if (plan.warnings.length && !allowPartial) throw new Error(t("workshop-operation.export-review-required", { warnings: plan.warnings.join("\n") }));
  const checkRuntime = () => {
    if (plan.runtime?.loadGeneration !== plan.loadGeneration) throw new Error(t("workshop-operation.export-mod-changed"));
  };
  checkRuntime();
  // Dense tile records are highly repetitive and can exceed the strict ZIP
  // loader's compression-ratio limit even when both sizes are valid.
  const blob = plan.fixedImage ? await exportWorkshopFixedImage(plan)
    : await createYuActionMod3Zip([["manifest.json", plan.manifest], [MAP_PATH, plan.map]], { compress: false });
  const packageFile = { name: plan.filename, size: blob.size, arrayBuffer: () => blob.arrayBuffer() };
  const inspected = await inspectYuActionMod3(packageFile);
  try {
    checkRuntime();
    if (inspected.manifest.imports?.length) {
      const active = plan.runtime.resolved.packs
        .filter(pack => pack.id !== inspected.id).map(pack => plan.runtime.packById(pack.id));
      await resolveMod3Set([...active, inspected], plan.seed);
    }
    checkRuntime();
    return { blob, filename: plan.filename, warnings: plan.warnings };
  } finally {
    disposeMod3Pack(inspected);
  }
}
