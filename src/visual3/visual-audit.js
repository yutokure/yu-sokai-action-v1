import { hashText32, stableStringify } from "../mods3/hash.js";
import { analysisSnapshot } from "../worldgen3/connectivity-validator.js";
import { snapshotRequiredCollision } from "../worldgen3/world-snapshot.js";
import { snapshotTileRequired } from "../worldgen3/world-map.js";

export const VISUAL_ARCHITECTURE_AUDIT_EXPECTATIONS = Object.freeze({
  bundledGenerators: 461,
  builtinGenerators: 14,
  legacyGenerators: 447,
  legacyProfiles: 19
});

function hashValues(values) {
  let hash = 2166136261;
  for (const value of values) {
    hash ^= hashText32(String(value), hash);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function boundsOf(world, bounds) {
  return bounds || world?.bounds || world?.objectiveBounds || { x: 0, y: 0, width: 0, height: 0 };
}

// Audit reads are analysis-phase reads: one ensure of the declared domain, then
// read-only resolution from the returned snapshot (GB-ACCESS-2).
export function hashCollisionGrid(world, boundsValue = null, { snapshot = null } = {}) {
  const bounds = boundsOf(world, boundsValue);
  const domain = snapshot || analysisSnapshot(world, bounds);
  const values = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) for (let x = bounds.x; x < bounds.x + bounds.width; x++) values.push(snapshotRequiredCollision(domain, x, y) ? 1 : 0);
  return hashValues(values);
}

export function hashSemanticBindings(world, boundsValue = null, { snapshot = null } = {}) {
  const bounds = boundsOf(world, boundsValue);
  const domain = snapshot || analysisSnapshot(world, bounds);
  const values = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
    const tile = snapshotTileRequired(domain, x, y);
    values.push(stableStringify({
      floor: tile.floorBinding || null,
      wall: tile.wallBinding || null,
      object: tile.objectBinding || null,
      decorations: tile.decorationBindings || []
    }));
  }
  return hashValues(values);
}

export function auditWorldMap(world, { resolver = null, bounds = null, worldSeed = 1, source = "unknown", profile = null } = {}) {
  const targetBounds = boundsOf(world, bounds);
  const snapshot = analysisSnapshot(world, targetBounds);
  const paths = { semantic: 0, core: 0, atlas: 0, neutral: 0, legacy: 0 };
  const minimapRoles = new Map();
  let unresolved = 0;
  for (let y = targetBounds.y; y < targetBounds.y + targetBounds.height; y++) for (let x = targetBounds.x; x < targetBounds.x + targetBounds.width; x++) {
    const tile = snapshotTileRequired(snapshot, x, y);
    const resolved = resolver?.resolveTile(tile, { x, y, worldSeed });
    const path = resolved?.primary?.source || "legacy";
    paths[path] = (paths[path] || 0) + 1;
    if (resolved?.primary?.neutral) unresolved += 1;
    const role = resolver?.resolveMinimapTile(tile, { x, y, worldSeed })?.role || null;
    if (role) minimapRoles.set(role, (minimapRoles.get(role) || 0) + 1);
  }
  const collisionHash = hashCollisionGrid(world, targetBounds, { snapshot });
  const semanticHash = hashSemanticBindings(world, targetBounds, { snapshot });
  return Object.freeze({
    source,
    profile,
    bounds: Object.freeze({ ...targetBounds }),
    collisionHash,
    semanticHash,
    paths: Object.freeze({ ...paths }),
    unresolved,
    minimapRoles: Object.freeze(Object.fromEntries([...minimapRoles.entries()].sort((left, right) => left[0].localeCompare(right[0])))),
    collisionStable: true,
    legacyFallbackDraws: paths.legacy
  });
}

export function createVisualArchitectureAudit({ catalog = [], profiles = [], maps = [], resolver = null, worldSeed = 1, expectations = VISUAL_ARCHITECTURE_AUDIT_EXPECTATIONS } = {}) {
  const records = maps.map((entry, index) => auditWorldMap(entry.world || entry, {
    resolver: entry.resolver || resolver,
    bounds: entry.bounds,
    worldSeed: entry.worldSeed ?? worldSeed,
    source: entry.source || entry.world?.source || `map-${index + 1}`,
    profile: entry.profile || null
  }));
  const bundledGenerators = catalog.length;
  const builtinGenerators = catalog.filter(entry => entry?.source === "builtin").length;
  const legacyGenerators = catalog.filter(entry => entry?.source === "legacy-v1").length;
  const unresolvedBundled = records.filter(record => record.unresolved > 0 && record.source !== "external-mod").length;
  const legacyFallbackDraws = records.reduce((sum, record) => sum + record.legacyFallbackDraws, 0);
  return Object.freeze({
    expectations,
    counts: Object.freeze({ bundledGenerators, builtinGenerators, legacyGenerators, legacyProfiles: profiles.length }),
    records: Object.freeze(records),
    unresolvedBundled,
    legacyFallbackDraws,
    collisionHashes: Object.freeze(records.map(record => record.collisionHash)),
    semanticHashes: Object.freeze(records.map(record => record.semanticHash)),
    gate: Object.freeze({
      catalogCount: bundledGenerators === expectations.bundledGenerators,
      sourceSplit: builtinGenerators === expectations.builtinGenerators && legacyGenerators === expectations.legacyGenerators,
      profileCount: profiles.length === expectations.legacyProfiles,
      unresolvedBundled: unresolvedBundled === 0,
      legacyFallbackDraws: legacyFallbackDraws === 0
    })
  });
}

export function assertVisualArchitectureAudit(audit, { requireExpectedCatalog = false } = {}) {
  const gate = audit?.gate || {};
  const required = ["unresolvedBundled", "legacyFallbackDraws"];
  if (requireExpectedCatalog) required.push("catalogCount", "sourceSplit", "profileCount");
  const failures = required.filter(key => !gate[key]);
  if (failures.length) throw new Error(`Visual architecture audit failed: ${failures.join(", ")}`);
  return audit;
}

export function resolverAuditSnapshot(resolver) {
  return resolver?.diagnosticsSnapshot?.() || Object.freeze({ semanticResolutions: 0, coreProceduralResolutions: 0, atlasResolutions: 0, atlasImageFallbacks: 0, numericMaterialBindings: 0, neutralFallbacks: 0, legacyFallbackDraws: 0, unresolvedBindings: 0 });
}
