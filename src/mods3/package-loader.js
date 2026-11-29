import { requiredResourceFeatures } from "./resource-features.js";
import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import {
  AUDIO_EXTENSIONS,
  COLLISION_EXTENSIONS,
  CONTENT_DIRECTORIES,
  IMAGE_EXTENSIONS,
  MOD3_LIMITS,
  RESOURCE_COLLECTIONS,
  WORLDGEN45_FEATURES,
  WORLDGEN45_RESOURCE_TYPES,
  WORLDGEN45_RUNTIME_VERSION,
  mediaLimits
} from "./constants.js";
import { Mod3AssetRegistry } from "./asset-registry.js";
import {
  canonicalResourceDefinition,
  canonicalResourceDefinitions,
  sha256Hex,
  stableStringify,
  worldGeographyDefinitionSnapshot,
  WORLD_GEOGRAPHY_METADATA_PROFILE
} from "./hash.js";
import { qualifiedResourceId, satisfiesSemver, validateManifest3, validateResource3 } from "./validation.js";
import { migrateLegacyGenerationGraph } from "../worldgen3/generation-graph.js";
import { Mod3ZipArchiveSource } from "./archive-source.js";
import { normalizeArchivePath, readMod3Zip } from "./zip-reader.js";
import { modTranslationLocale, readModDisplayTranslations } from "./display-translations.js";
import { compileFixedTileDescriptor } from "./fixed-tile-compiler.js";
import {
  decodeCollisionBinary,
  decodeCollisionJson,
  decodeCollisionPng,
  decodeRegionPng,
  validateFixedImageDimensions
} from "../editor3/collision-codec.js";

export const MOD3_LARGE_MEDIA_CONFIRMATION_REQUIRED = "MOD3_LARGE_MEDIA_CONFIRMATION_REQUIRED";

function extension(path) {
  return String(path).toLowerCase().split(".").pop() || "";
}

function collectionPaths(value) {
  if (value === undefined) return [];
  return typeof value === "string" ? [value] : value;
}

// MOD 3 package loading is the legacy compatibility boundary.  Once a
// generator resource is registered, its graph has the canonical N contract;
// the executor and validator never interpret legacy primitive references.
function migrateLegacyGeneratorResource(resource) {
  if (!resource || typeof resource !== "object" || !resource.graph) return resource;
  return { ...resource, graph: migrateLegacyGenerationGraph(resource.graph) };
}

function migrateLegacyVisualRecipePlacement(placement, path, diagnostics) {
  if (!placement || typeof placement !== "object" || placement.mode !== "poisson") return placement;
  const canonical = { ...placement, mode: "jittered-grid" };
  // minDistance belonged only to the removed divergent poisson algorithm. It
  // is intentionally discarded at the compatibility boundary.
  delete canonical.minDistance;
  diagnostics.push(`deprecated visual recipe placement normalized at ${path}: poisson -> jittered-grid`);
  return canonical;
}

function migrateLegacyVisualRecipeResource(resource, type, path, diagnostics) {
  if (!resource || !["decorationSet", "surfaceTreatmentSet"].includes(type)) return resource;
  const normalizedResourcePlacement = migrateLegacyVisualRecipePlacement(resource.placement, `${path}.placement`, diagnostics);
  let entriesChanged = false;
  const normalizedEntries = Array.isArray(resource.entries)
    ? resource.entries.map((entry, index) => {
      const placement = migrateLegacyVisualRecipePlacement(entry?.placement, `${path}.entries[${index}].placement`, diagnostics);
      if (placement === entry?.placement) return entry;
      entriesChanged = true;
      return { ...entry, placement };
    })
    : resource.entries;
  if (normalizedResourcePlacement === resource.placement && !entriesChanged) return resource;
  return {
    ...resource,
    ...(normalizedResourcePlacement === resource.placement ? {} : { placement: normalizedResourcePlacement }),
    ...(entriesChanged ? { entries: normalizedEntries } : {})
  };
}

function migrateLegacyManifest(manifest, diagnostics = []) {
  const normalized = { ...manifest };
  for (const [collection, type] of Object.entries(RESOURCE_COLLECTIONS)) {
    if (Array.isArray(normalized[collection])) {
      normalized[collection] = normalized[collection].map((resource, index) => {
        const migratedGenerator = type === "generator" ? migrateLegacyGeneratorResource(resource) : resource;
        return migrateLegacyVisualRecipeResource(migratedGenerator, type, `$manifest.${collection}[${index}]`, diagnostics);
      });
    }
  }
  return normalized;
}

function allowedArchiveEntry(path) {
  if (path === "manifest.json") return true;
  if (modTranslationLocale(path)) return true;
  const type = extension(path);
  if (/^(algorithms|geography|generators|biomes|visuals|audio|realms|recipes|worlds|models)\//.test(path)) return type === "json";
  if (path.startsWith("maps/")) return type === "json" || COLLISION_EXTENSIONS.includes(type);
  if (/^assets\/tiles\/[a-z0-9._-]+\.meta\.json$/i.test(path)) return true;
  if (path.startsWith("assets/")) return IMAGE_EXTENSIONS.includes(type) || AUDIO_EXTENSIONS.includes(type);
  return false;
}

function collectLocalAssetReferences(value, result = new Set()) {
  if (typeof value === "string") {
    if (value.startsWith("assets/") || /^maps\/.+\.(?:json|bin|png)$/i.test(value)) result.add(normalizeArchivePath(value));
    return result;
  }
  if (Array.isArray(value)) {
    for (const child of value) collectLocalAssetReferences(child, result);
    return result;
  }
  if (value && typeof value === "object") for (const child of Object.values(value)) collectLocalAssetReferences(child, result);
  return result;
}

function frozenResource(packId, type, resource, manifest) {
  return Object.freeze({
    ...resource,
    id: qualifiedResourceId(packId, resource.id),
    localId: resource.id,
    packId,
    resourceType: type,
    packFeatures: Object.freeze([...(manifest.features || [])]),
    minimumRuntime: manifest.minimumRuntime || null
  });
}

function deepFreeze(value, seen = new Set()) {
  if (!value || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) deepFreeze(child, seen);
  return Object.freeze(value);
}

const WORLD_GEOGRAPHY_IDENTITY_FIELDS = new Set(["id", "localId", "name", "definitionHash"]);

// Geography payload is immutable after inspection. Keep per-resource identity
// on each row and share equal metadata profiles through the row prototype.
export function internWorldGeographyMetadata(definitions) {
  const internedValues = new Map();
  const metadataProfiles = new Map();
  return definitions.map(definition => {
    const metadata = {};
    for (const [key, value] of Object.entries(definition)) {
      if (WORLD_GEOGRAPHY_IDENTITY_FIELDS.has(key)) continue;
      let sharedValue = value;
      if (value && typeof value === "object") {
        const prototype = Object.getPrototypeOf(value);
        if (Array.isArray(value) || prototype === Object.prototype || prototype === null) {
          const serialized = stableStringify(value);
          let existing = internedValues.get(serialized);
          if (!existing) {
            existing = deepFreeze(structuredClone(value));
            internedValues.set(serialized, existing);
          }
          sharedValue = existing;
        }
      }
      metadata[key] = sharedValue;
    }

    const profileKey = stableStringify(metadata);
    let sharedMetadata = metadataProfiles.get(profileKey);
    if (!sharedMetadata) {
      sharedMetadata = Object.assign(Object.create(null), metadata);
      Object.defineProperty(sharedMetadata, WORLD_GEOGRAPHY_METADATA_PROFILE, { value: true });
      sharedMetadata = deepFreeze(sharedMetadata);
      metadataProfiles.set(profileKey, sharedMetadata);
    }

    const sharedDefinition = Object.create(sharedMetadata);
    for (const [key, value] of Object.entries(definition)) {
      if (!WORLD_GEOGRAPHY_IDENTITY_FIELDS.has(key)) continue;
      Object.defineProperty(sharedDefinition, key, {
        value,
        enumerable: true,
        writable: false,
        configurable: false
      });
    }
    return Object.freeze(sharedDefinition);
  });
}

// Canonical rows remain ordinary own-property objects for JSON/hash stability,
// but their immutable metadata values can share the same subtrees retained by
// the runtime resource rows.
export function internWorldGeographyMetadataValues(definitions, sharedDefinitions) {
  const internedValues = new Map();
  const isJsonValue = value => {
    if (!value || typeof value !== "object") return false;
    const prototype = Object.getPrototypeOf(value);
    return Array.isArray(value) || prototype === Object.prototype || prototype === null;
  };
  const register = value => {
    if (!isJsonValue(value)) return;
    for (const child of Object.values(value)) register(child);
    const key = stableStringify(value);
    if (!internedValues.has(key)) internedValues.set(key, value);
  };
  for (const definition of sharedDefinitions) {
    const snapshot = worldGeographyDefinitionSnapshot(definition);
    for (const [key, value] of Object.entries(snapshot)) {
      if (WORLD_GEOGRAPHY_IDENTITY_FIELDS.has(key)) continue;
      register(value);
    }
  }

  const intern = value => {
    if (!isJsonValue(value)) return value;
    const existing = internedValues.get(stableStringify(value));
    if (existing) return existing;
    const candidate = Array.isArray(value)
      ? value.map(intern)
      : Object.fromEntries(Object.entries(value).map(([key, child]) => [key, intern(child)]));
    const key = stableStringify(candidate);
    const normalized = internedValues.get(key);
    if (normalized) return normalized;
    deepFreeze(candidate);
    internedValues.set(key, candidate);
    return candidate;
  };

  return definitions.map(definition => {
    const sharedDefinition = {};
    for (const [key, value] of Object.entries(definition)) {
      sharedDefinition[key] = WORLD_GEOGRAPHY_IDENTITY_FIELDS.has(key) ? value : intern(value);
    }
    return Object.freeze(sharedDefinition);
  });
}

function requireFeature(manifest, feature, path, reason) {
  if (!(manifest.features || []).includes(feature)) {
    throw new Error(t("mod-admission.feature-required", { reason, feature, path }));
  }
}

function assertFeatureUsage(type, resource, manifest, path) {
  for (const feature of requiredResourceFeatures(type, resource)) requireFeature(manifest, feature, path, `${type} resource`);
  if (type === "generator" && (manifest.features || []).includes("worldgen-family-kernels-v2") && resource.kind?.endsWith("-family")) {
    if (!resource.role || !resource.roleBasis) throw new Error(t("mod-admission.family-role", { path }));
  }
  if (type === "modifier") {
    if ((manifest.features || []).includes("terrain-modifiers-v2") && !resource.effectMetric) throw new Error(t("mod-admission.modifier-metric", { path }));
    if ((manifest.features || []).includes("modifier-kernels-v1") && !resource.effectKernel) throw new Error(t("mod-admission.modifier-kernel", { path }));
  }
}

function assertContentLocation(collection, path) {
  const normalized = normalizeArchivePath(path);
  if (!normalized.startsWith(CONTENT_DIRECTORIES[collection]) || !normalized.toLowerCase().endsWith(".json")) {
    throw new Error(t("mod-admission.content-location", { collection, directory: CONTENT_DIRECTORIES[collection], path: normalized }));
  }
  return normalized;
}

async function compileFixedMaps(resources, source, assetRegistry, limits) {
  const compiled = new Map();
  for (const resource of resources.get("fixedMap").values()) {
    const { width, height } = resource.space;
    if (width > limits.fixedMapDimension || height > limits.fixedMapDimension) throw new Error(t("mod-admission.fixed-dimension", { id: resource.id }));
    if (resource.kind === "fixed-tile") {
      const descriptor = compileFixedTileDescriptor(resource, {
        ownerPackId: resource.packId,
        materialSets: resources.get("materialSet")
      });
      compiled.set(resource.id, Object.freeze({ kind: "fixed-tile", resource, descriptor }));
      continue;
    }
    if (resource.kind !== "fixed-image") throw new Error(t("mod-admission.fixed-kind", { kind: String(resource.kind) }));
    const collisionPath = normalizeArchivePath(resource.imageMap.collision);
    const collisionExtension = extension(collisionPath);
    const collision = collisionExtension === "json"
      ? decodeCollisionJson(await source.readJson(collisionPath), limits.fixedMapDimension)
      : collisionExtension === "bin"
        ? decodeCollisionBinary(await source.read(collisionPath, { cache: false }), limits.fixedMapDimension)
        : await decodeCollisionPng(await source.read(collisionPath, { cache: false }), { maximum: limits.fixedMapDimension });
    if (collision.width !== width || collision.height !== height) throw new Error(t("mod-admission.fixed-collision-size", { id: resource.id }));
    const baseInfo = assetRegistry.assetInfo.get(normalizeArchivePath(resource.imageMap.base));
    if (!baseInfo || baseInfo.kind !== "image") throw new Error(t("mod-admission.fixed-base-image", { id: resource.id }));
    validateFixedImageDimensions({ width, height, pixelsPerTile: resource.imageMap.pixelsPerTile, imageWidth: baseInfo.width, imageHeight: baseInfo.height });
    if (resource.imageMap.foreground) {
      const foregroundInfo = assetRegistry.assetInfo.get(normalizeArchivePath(resource.imageMap.foreground));
      if (!foregroundInfo || foregroundInfo.kind !== "image" || foregroundInfo.width !== baseInfo.width || foregroundInfo.height !== baseInfo.height) {
        throw new Error(t("mod-admission.fixed-foreground-size", { id: resource.id }));
      }
    }
    let regionMap = null;
    if (resource.imageMap.regionMap) {
      const regionPath = normalizeArchivePath(resource.imageMap.regionMap);
      regionMap = await decodeRegionPng(await source.read(regionPath, { cache: false }), { maximum: limits.fixedMapDimension });
      if (regionMap.width !== width || regionMap.height !== height) throw new Error(t("mod-admission.fixed-region-size", { id: resource.id }));
    }
    compiled.set(resource.id, Object.freeze({ kind: "fixed-image", resource, collision, baseInfo, regionMap }));
  }
  return compiled;
}

// Shared inspection for both physical sources (Gate R-A.4). Everything below
// this line talks to the Mod3ArchiveSource contract only, so a bundled pack is
// inspected with exactly the same manifest/resource/asset rules as a user ZIP
// while reading only the files it actually needs.
export async function inspectMod3Archive(source, { allowLarge = false, deviceSupportsLargeImages = true } = {}) {
  try {
    const migrationDiagnostics = [];
    const manifest = validateManifest3(migrateLegacyManifest(await source.readJson("manifest.json"), migrationDiagnostics));
    const world4Features = ["modifier-kernels-v1", "cross-realm-palette-v1", "world-composition-v1"];
    if (world4Features.some(feature => (manifest.features || []).includes(feature))
      && (!manifest.minimumRuntime || !satisfiesSemver(manifest.minimumRuntime, ">=4.0.0"))) {
      throw new Error(t("mod-admission.runtime-version", { version: "4.0", minimum: "4.0.0" }));
    }
    if (WORLDGEN45_FEATURES.some(feature => (manifest.features || []).includes(feature))
      && (!manifest.minimumRuntime || !satisfiesSemver(manifest.minimumRuntime, `>=${WORLDGEN45_RUNTIME_VERSION}`))) {
      throw new Error(t("mod-admission.runtime-version", { version: "4.5", minimum: WORLDGEN45_RUNTIME_VERSION }));
    }
    const profile = manifest.mediaProfile === "large" ? "large" : "normal";
    const limits = mediaLimits(profile);
    if (profile === "large" && !allowLarge) {
      throw Object.assign(new Error(t("mod-admission.large-media-confirmation")), { code: MOD3_LARGE_MEDIA_CONFIRMATION_REQUIRED });
    }
    if (profile === "large" && !deviceSupportsLargeImages) throw new Error(t("mod-admission.large-image-unsupported"));
    if (source.packBytes > limits.archiveBytes) throw new Error(t("mod-admission.pack-size", { size: limits.archiveBytes / 1024 / 1024 }));
    if (source.totalUncompressedBytes > limits.totalUncompressedBytes) throw new Error(t("mod-admission.expanded-size"));
    const archiveEntries = source.list();
    for (const entry of archiveEntries) if (!allowedArchiveEntry(entry.name)) throw new Error(t("mod-admission.archive-entry", { entry: entry.name }));

    const resources = new Map(Object.values(RESOURCE_COLLECTIONS).map(type => [type, new Map()]));
    const materialJsonSha256s = {};
    const listedJson = new Set(["manifest.json"]);
    const register = (collection, resource, path) => {
      const type = RESOURCE_COLLECTIONS[collection];
      const migratedGenerator = type === "generator" ? migrateLegacyGeneratorResource(resource) : resource;
      const resourceForValidation = migrateLegacyVisualRecipeResource(migratedGenerator, type, path, migrationDiagnostics);
      validateResource3(type, resourceForValidation, path, { ownerPackId: manifest.id });
      assertFeatureUsage(type, resourceForValidation, manifest, path);
      const id = qualifiedResourceId(manifest.id, resourceForValidation.id);
      if (resources.get(type).has(id)) throw new Error(t("mod-admission.duplicate-resource", { type, id }));
      const normalized = frozenResource(manifest.id, type, resourceForValidation, manifest);
      resources.get(type).set(id, WORLDGEN45_RESOURCE_TYPES.includes(type) ? deepFreeze(normalized) : normalized);
    };
    for (const collection of Object.keys(RESOURCE_COLLECTIONS)) {
      const type = RESOURCE_COLLECTIONS[collection];
      for (const [index, resource] of (manifest[collection] || []).entries()) register(collection, resource, `$manifest.${collection}[${index}]`);
      for (const pathValue of collectionPaths(manifest.content?.[collection])) {
        const path = assertContentLocation(collection, pathValue);
        if (listedJson.has(path)) throw new Error(t("mod-admission.duplicate-content", { path }));
        listedJson.add(path);
        const document = await source.readJson(path);
        if (type === "materialSet") {
          materialJsonSha256s[path] = await sha256Hex(await source.read(path, { cache: true }));
        }
        const entries = Array.isArray(document) ? document : [document];
        for (const [index, resource] of entries.entries()) register(collection, resource, `${path}[${index}]`);
      }
    }
    const assetRegistry = new Mod3AssetRegistry(manifest.id, source, profile);
    const references = new Set();
    const assetHashes = {};
    for (const typeResources of resources.values()) for (const resource of typeResources.values()) collectLocalAssetReferences(resource, references);
    for (const reference of references) {
      if (!source.has(reference)) throw new Error(t("mod-admission.missing-file", { path: reference }));
      const isAsset = reference.startsWith("assets/");
      if (isAsset) await assetRegistry.validate(reference);
      // Bundled assets are verified against the build catalog when read.
      // Use its digest here so inspection does not eagerly fetch display media.
      const declaredHash = isAsset ? source.assetInfo?.(reference)?.sha256 : null;
      assetHashes[reference] = declaredHash ?? await sha256Hex(await source.read(reference, { cache: true }));
    }
    const canonical45Resources = canonicalResourceDefinitions(resources, WORLDGEN45_RESOURCE_TYPES);
    const resourceDefinitionHashes = {};
    for (const type of WORLDGEN45_RESOURCE_TYPES) {
      const hashes = {};
      for (const resource of resources.get(type).values()) {
        hashes[resource.localId] = await sha256Hex(stableStringify(canonicalResourceDefinition(resource, type)));
      }
      resourceDefinitionHashes[type] = hashes;
    }
    for (const type of WORLDGEN45_RESOURCE_TYPES) {
      for (const resource of resources.get(type).values()) {
        resources.get(type).set(resource.id, deepFreeze({
          ...resource,
          definitionHash: resourceDefinitionHashes[type][resource.localId]
        }));
      }
    }
    const sharedGeographies = internWorldGeographyMetadata([...resources.get("worldGeography").values()]);
    resources.set("worldGeography", new Map(sharedGeographies.map(resource => [resource.id, resource])));
    canonical45Resources.worldGeography = internWorldGeographyMetadataValues(
      canonical45Resources.worldGeography,
      sharedGeographies
    );
    for (const [type, ids] of Object.entries(manifest.exports || {})) for (const id of ids) {
      if (!resources.get(type).has(qualifiedResourceId(manifest.id, id))) throw new Error(t("mod-admission.missing-export", { type, id }));
    }
    const localDefault = (type, reference, label) => {
      if (!reference) return;
      const [packId, localId] = reference.includes(":") ? reference.split(":") : [manifest.id, reference];
      if (packId === manifest.id && !resources.get(type).has(`${packId}:${localId}`)) throw new Error(t("mod-admission.missing-default", { label, reference }));
    };
    localDefault("visualScene", manifest.defaultVisualScene, "defaultVisualScene");
    localDefault("audioScene", manifest.defaultAudioScene, "defaultAudioScene");
    const display = await readModDisplayTranslations(source, manifest.id, resources, archiveEntries);
    const warnings = [...migrationDiagnostics, ...display.warnings, ...archiveEntries
      .filter(entry => entry.name.endsWith(".json") && !listedJson.has(entry.name) && !references.has(entry.name) && !modTranslationLocale(entry.name))
      .map(entry => `未列挙JSONは読み込みません: ${entry.name}`)];
    const compiledFixedMaps = await compileFixedMaps(resources, source, assetRegistry, limits);
    const integrity = await source.computeIntegrity();
    const resourceSummary = Object.fromEntries([...resources].map(([type, values]) => [type, [...values.keys()].sort()]));
    // The source retains raw JSON bytes while inspection is in progress so
    // repeated reads can reuse decompression. Parsed resource objects are the
    // runtime representation; keeping both representations for the pack's
    // full lifetime is unnecessary. A later explicit readJson() still works.
    source.cache.clear();
    const canonicalPayload = WORLDGEN45_FEATURES.some(feature => (manifest.features || []).includes(feature))
      ? { manifest, resourceSummary, worldgen45Resources: canonical45Resources }
      : { manifest, resourceSummary };
    return Object.freeze({
      api: "3.0",
      key: `${manifest.id}@${manifest.version}`,
      id: manifest.id,
      version: manifest.version,
      integrity,
      manifest: Object.freeze(manifest),
      displayTranslations: display.translations,
      mediaProfile: profile,
      resources,
      materialJsonSha256s: Object.freeze({ ...materialJsonSha256s }),
      assetHashes: Object.freeze(assetHashes),
      compiledFixedMaps,
      resourceSummary: Object.freeze(resourceSummary),
      canonicalDefinition: stableStringify(canonicalPayload),
      canonicalResourceDefinitions: deepFreeze(canonical45Resources),
      resourceDefinitionHashes: deepFreeze(resourceDefinitionHashes),
      archive: source,
      assetRegistry,
      warnings: Object.freeze(warnings)
    });
  } catch (error) {
    source.dispose();
    throw error;
  }
}

// User MOD entry point: .yuactionmod bytes -> strict ZIP validation (zip bomb,
// encryption, path and duplicate-entry checks in zip-reader.js) -> archive
// backed source. External MODs keep this strict route unchanged (Gate R-A.2).
export async function inspectYuActionMod3(file, options = {}) {
  if (!file?.name?.toLowerCase().endsWith(".yuactionmod")) throw new Error(t("mod-admission.extension"));
  const archive = await readMod3Zip(file);
  return inspectMod3Archive(new Mod3ZipArchiveSource(archive), options);
}

// Bundled MOD entry point: expanded resource source plus the build-time
// metadata recorded in the canonical index. The metadata must describe the
// pack that was just opened; otherwise the pack is quarantined instead of
// loading under a different identity.
export async function inspectBundledMod3(source, metadata = {}, options = {}) {
  let pack = null;
  try {
    pack = await inspectMod3Archive(source, options);
    if (metadata.key && pack.key !== metadata.key) throw new Error(t("mod-admission.bundled-key", { key: pack.key }));
    if (metadata.integrity && pack.integrity !== metadata.integrity) throw new Error(t("mod-admission.bundled-integrity", { key: pack.key }));
    if (metadata.mediaProfile && pack.mediaProfile !== metadata.mediaProfile) throw new Error(t("mod-admission.bundled-media-profile", { key: pack.key }));
    return pack;
  } catch (error) {
    if (pack) disposeMod3Pack(pack);
    else source?.dispose?.();
    throw error;
  }
}

export function disposeMod3Pack(pack) {
  pack?.assetRegistry?.dispose?.();
  pack?.archive?.dispose?.();
}
