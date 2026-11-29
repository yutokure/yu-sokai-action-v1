// WG45-PSC — WorldGen 4.5 Pipeline Stamp Consumer (versioned host extension).
//
// Heavy or authored Pipelines (MME E1 / E2 build-time Pipelines) run only at
// build time.  Their committed stamp files keep the Raw evidence.  A separate
// build step (tools/worldgen45-psc-materialize.mjs) turns one stamp instance
// into a small canonical *materialized stamp artifact*: a finite local raster
// of already-interpreted semantic roles (floor / wall) with full provenance and
// a content hash.  This module is the runtime side: a pure data consumer.
//
//   * It never sees a Raw algorithm payload type (graph, symbol sequence,
//     feature set, constraint domain, rule table …) and never runs a kernel,
//     adapter or Pipeline.
//   * Every artifact is preflighted (schema, version, encoding, dimensions,
//     cell count, decoded size, memory estimate, semantic value set, content
//     hash) before anything is decoded.  Work and allocation are bounded by
//     the MME patch limit; nothing is decompressed.
//   * Placement is an explicit integer translation of the canonical local
//     coordinates (0,0 = top-left) to an absolute anchor.  No scale, rotate,
//     shear, flip or crop.  A stamp that does not fit inside its target patch
//     fails closed.
//   * It is reachable only through the explicit MME local-source type
//     `materializedStamp`; no legacy source definition, Pipeline, Generator or
//     Random / Chaos route can reach it.
import { MME_EXECUTION_LIMITS, canonicalMMESerialize, mmeSha256Hex } from "./mme-contract.js";
import { WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION, WORLDGEN45_PIPELINE_GAMEPLAY_ROLES } from "./pipeline-gameplay-projection.js";

export const WORLDGEN45_PSC_VERSION = "worldgen45-psc-v1";
export const WORLDGEN45_PSC_ARTIFACT_SCHEMA = "worldgen45-psc-materialized-stamp-v1";
export const WORLDGEN45_PSC_STAMP_VERSION = 1;
export const WORLDGEN45_PSC_ENCODINGS = Object.freeze(["worldgen45-psc-rows-v1"]);
export const WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION = "worldgen45-psc-semantic-projection-v1";
export const WORLDGEN45_PSC_PLACEMENT_POLICY = "worldgen45-psc-translate-v1";
export const WORLDGEN45_PSC_BUILD_WINDOW_POLICY = "worldgen45-psc-build-window-v1";
export const WORLDGEN45_PSC_SOURCE_TYPE = "materializedStamp";
export const WORLDGEN45_PSC_SOURCE_NAMESPACE = "wg45-psc";
export const WORLDGEN45_PSC_ROLES = WORLDGEN45_PIPELINE_GAMEPLAY_ROLES;

// MapFragment bytes per cell: floor, wall, objectCollision, protectedRoute
// (Uint8) + biome, floorMaterial, wallMaterial, object, decoration (Uint16).
const FRAGMENT_BYTES_PER_CELL = 4 + 5 * 2;
const DECODED_BYTES_PER_CELL = 1;
export const WORLDGEN45_PSC_LIMITS = Object.freeze({
  maxDimension: 256,
  maxCells: MME_EXECUTION_LIMITS.maxPatchCells,
  maxDecodedBytes: MME_EXECUTION_LIMITS.maxPatchCells * DECODED_BYTES_PER_CELL,
  maxMemoryBytes: MME_EXECUTION_LIMITS.maxPatchCells * (DECODED_BYTES_PER_CELL + FRAGMENT_BYTES_PER_CELL),
  maxSemanticValues: 8,
  maxMetaStringLength: 512,
  maxMetaEntries: 16
});

const ARTIFACT_KEYS = Object.freeze([
  "schemaVersion", "stampVersion", "artifactId", "sourcePipelineId", "sourcePipelineDefinitionHash", "sourceArtifactHash",
  "sourceStampId", "sourceSeed", "sourceBounds", "sourceWindow", "width", "height", "encoding", "semanticValues", "cells",
  "semanticProjection", "provenance", "contentHash"
]);
const SEMANTIC_PROJECTION_KEYS = Object.freeze(["version", "hostProjectionVersion", "origin", "output", "kind", "values", "converterVersion"]);
const SEMANTIC_PROJECTION_ORIGINS = Object.freeze(["stamp-projection", "materialization-spec"]);
const BINDING_PIN_KEYS = Object.freeze(["artifactId", "contentHash", "sourcePipelineDefinitionHash", "placement"]);
// MEX-11.7 versioned pin extension of a genuinely built (stampBuilds)
// artifact: its Raw door sidecar and build receipt, both or neither. This pure
// consumer checks their pinned digests; their semantic re-derivation is owned
// by mme-psc-structure.js (strict Compiler load and the CSC verifier).
const BUILT_PIN_KEYS = Object.freeze(["semanticSidecarSha256", "buildReceiptSha256"]);
const BUILT_EMBEDDED_KEYS = Object.freeze(["semanticSidecar", "buildReceipt"]);
const PLACEMENT_KEYS = Object.freeze(["policy", "anchor"]);
const ARTIFACT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PIPELINE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const HASH = /^[a-f0-9]{64}$/;
const SEMANTIC_KEY = /^[0-9]$/;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(message, path, Type = TypeError) {
  throw new Type(`${path}: ${message}`);
}

function exactKeys(value, keys, path) {
  if (!isPlainObject(value)) fail("must be a plain object", path);
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail(`unsupported field ${key}`, path);
  for (const key of keys) if (!Object.hasOwn(value, key)) fail(`${key} is required`, path);
}

function safeInteger(value, path, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(`must be a safe integer in ${min}..${max}`, path);
  return value;
}

function boundsValue(value, path, { maxDimension = Number.MAX_SAFE_INTEGER } = {}) {
  exactKeys(value, ["x", "y", "width", "height"], path);
  const bounds = {
    x: safeInteger(value.x, `${path}.x`),
    y: safeInteger(value.y, `${path}.y`),
    width: safeInteger(value.width, `${path}.width`, { min: 1, max: maxDimension }),
    height: safeInteger(value.height, `${path}.height`, { min: 1, max: maxDimension })
  };
  if (!Number.isSafeInteger(bounds.x + bounds.width) || !Number.isSafeInteger(bounds.y + bounds.height)) fail("end coordinate is not a safe integer", path);
  return Object.freeze(bounds);
}

function shortString(value, path, { nullable = false } = {}) {
  if (value === null && nullable) return null;
  if (typeof value !== "string" || !value.length || value.length > WORLDGEN45_PSC_LIMITS.maxMetaStringLength) {
    fail(`must be a string of 1..${WORLDGEN45_PSC_LIMITS.maxMetaStringLength} characters${nullable ? " or null" : ""}`, path);
  }
  return value;
}

// Flat, bounded metadata (provenance): string / null / safe-integer values only.
function flatMeta(value, path) {
  if (!isPlainObject(value)) fail("must be a plain object", path);
  const entries = Object.entries(value);
  if (entries.length > WORLDGEN45_PSC_LIMITS.maxMetaEntries) fail(`has more than ${WORLDGEN45_PSC_LIMITS.maxMetaEntries} fields`, path);
  for (const [key, item] of entries) {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,63}$/.test(key)) fail(`field name ${key} is not canonical`, path);
    if (item === null || Number.isSafeInteger(item)) continue;
    shortString(item, `${path}.${key}`);
  }
}

function narrowLimits(limits) {
  if (limits === undefined) return WORLDGEN45_PSC_LIMITS;
  if (!isPlainObject(limits)) fail("must be a plain object", "$psc.limits");
  const narrowed = { ...WORLDGEN45_PSC_LIMITS };
  for (const [key, value] of Object.entries(limits)) {
    if (!Object.hasOwn(WORLDGEN45_PSC_LIMITS, key)) fail(`unknown limit ${key}`, "$psc.limits");
    // Callers may only narrow the host limits, never widen them.
    narrowed[key] = Math.min(WORLDGEN45_PSC_LIMITS[key], safeInteger(value, `$psc.limits.${key}`, { min: 1 }));
  }
  return Object.freeze(narrowed);
}

export function materializedStampContentHash(artifact) {
  const { contentHash: _ignored, ...content } = artifact;
  return mmeSha256Hex(canonicalMMESerialize(content));
}

export function materializedStampSourceRef(artifactId) {
  return `${WORLDGEN45_PSC_SOURCE_NAMESPACE}:${artifactId}`;
}

// Preflight: everything that bounds work / memory is checked before the cell
// rows are scanned, and the content hash is checked last over data that is
// already known to be bounded.  Returns a frozen report; never decodes.
export function preflightMaterializedStamp(artifact, { limits, path = "$psc.artifact" } = {}) {
  const bounded = narrowLimits(limits);
  exactKeys(artifact, ARTIFACT_KEYS, path);
  if (artifact.schemaVersion !== WORLDGEN45_PSC_ARTIFACT_SCHEMA) fail(`unknown schema version ${String(artifact.schemaVersion)}`, `${path}.schemaVersion`);
  if (artifact.stampVersion !== WORLDGEN45_PSC_STAMP_VERSION) fail(`unknown stamp version ${String(artifact.stampVersion)}`, `${path}.stampVersion`);
  if (!WORLDGEN45_PSC_ENCODINGS.includes(artifact.encoding)) fail(`unknown encoding ${String(artifact.encoding)}`, `${path}.encoding`);
  const width = safeInteger(artifact.width, `${path}.width`, { min: 1, max: bounded.maxDimension });
  const height = safeInteger(artifact.height, `${path}.height`, { min: 1, max: bounded.maxDimension });
  const cells = width * height;
  if (cells > bounded.maxCells) fail(`cell count ${cells} exceeds ${bounded.maxCells}`, path, RangeError);
  const decodedBytes = cells * DECODED_BYTES_PER_CELL;
  if (decodedBytes > bounded.maxDecodedBytes) fail(`decoded size ${decodedBytes} B exceeds ${bounded.maxDecodedBytes} B`, path, RangeError);
  const memoryEstimateBytes = cells * (DECODED_BYTES_PER_CELL + FRAGMENT_BYTES_PER_CELL);
  if (memoryEstimateBytes > bounded.maxMemoryBytes) fail(`memory estimate ${memoryEstimateBytes} B exceeds ${bounded.maxMemoryBytes} B`, path, RangeError);

  if (typeof artifact.artifactId !== "string" || !ARTIFACT_ID.test(artifact.artifactId)) fail("must be a canonical artifact id", `${path}.artifactId`);
  if (typeof artifact.sourcePipelineId !== "string" || !PIPELINE_ID.test(artifact.sourcePipelineId)) fail("must be a Pipeline id", `${path}.sourcePipelineId`);
  for (const key of ["sourcePipelineDefinitionHash", "sourceArtifactHash", "contentHash"]) {
    if (typeof artifact[key] !== "string" || !HASH.test(artifact[key])) fail("must be a SHA-256 hex digest", `${path}.${key}`);
  }
  if (typeof artifact.sourceStampId !== "string" || !ARTIFACT_ID.test(artifact.sourceStampId)) fail("must be a canonical stamp id", `${path}.sourceStampId`);
  safeInteger(artifact.sourceSeed, `${path}.sourceSeed`);
  const sourceBounds = boundsValue(artifact.sourceBounds, `${path}.sourceBounds`, { maxDimension: 4096 });
  const sourceWindow = boundsValue(artifact.sourceWindow, `${path}.sourceWindow`, { maxDimension: bounded.maxDimension });
  if (sourceWindow.x < 0 || sourceWindow.y < 0 || sourceWindow.x + sourceWindow.width > sourceBounds.width
    || sourceWindow.y + sourceWindow.height > sourceBounds.height) {
    fail("must lie inside the source stamp (local coordinates)", `${path}.sourceWindow`);
  }
  if (sourceWindow.width !== width || sourceWindow.height !== height) fail("width / height must equal the source window", path);

  if (!isPlainObject(artifact.semanticValues)) fail("must be a plain object", `${path}.semanticValues`);
  const legend = Object.entries(artifact.semanticValues);
  if (!legend.length || legend.length > bounded.maxSemanticValues) fail(`must declare 1..${bounded.maxSemanticValues} values`, `${path}.semanticValues`);
  const roleByChar = new Map();
  for (const [key, role] of legend) {
    if (!SEMANTIC_KEY.test(key)) fail(`semantic value key ${key} is not a single digit`, `${path}.semanticValues`);
    if (!WORLDGEN45_PSC_ROLES.includes(role)) fail(`unknown semantic value ${String(role)} (host roles: ${WORLDGEN45_PSC_ROLES.join(", ")})`, `${path}.semanticValues.${key}`);
    roleByChar.set(key, role);
  }

  const projection = artifact.semanticProjection;
  exactKeys(projection, SEMANTIC_PROJECTION_KEYS, `${path}.semanticProjection`);
  if (projection.version !== WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION) fail(`unknown semantic projection version ${String(projection.version)}`, `${path}.semanticProjection.version`);
  if (projection.hostProjectionVersion !== WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION) fail("unknown host projection version", `${path}.semanticProjection.hostProjectionVersion`);
  if (!SEMANTIC_PROJECTION_ORIGINS.includes(projection.origin)) fail("unknown projection origin", `${path}.semanticProjection.origin`);
  shortString(projection.output, `${path}.semanticProjection.output`);
  if (!["binary-mask", "tile-map"].includes(projection.kind)) fail("unknown projected output kind", `${path}.semanticProjection.kind`);
  shortString(projection.converterVersion, `${path}.semanticProjection.converterVersion`, { nullable: true });
  if (!isPlainObject(projection.values) || Object.keys(projection.values).length < 2 || Object.keys(projection.values).length > 16) {
    fail("must map 2..16 output values", `${path}.semanticProjection.values`);
  }
  for (const [key, role] of Object.entries(projection.values)) {
    if (!/^-?(0|[1-9][0-9]{0,2})$/.test(key) || !WORLDGEN45_PSC_ROLES.includes(role)) fail(`invalid projection entry ${key}`, `${path}.semanticProjection.values`);
  }
  flatMeta(artifact.provenance, `${path}.provenance`);

  // Size-bounded row scan (rows were proven to number `height` of length
  // `width` before any character is read).
  if (!Array.isArray(artifact.cells) || artifact.cells.length !== height) fail(`must hold exactly ${height} rows`, `${path}.cells`);
  const counts = Object.fromEntries(WORLDGEN45_PSC_ROLES.map(role => [role, 0]));
  for (let y = 0; y < height; y++) {
    const row = artifact.cells[y];
    if (typeof row !== "string" || row.length !== width) fail(`row ${y} must be a string of exactly ${width} cells`, `${path}.cells`);
  }
  for (let y = 0; y < height; y++) {
    const row = artifact.cells[y];
    for (let x = 0; x < width; x++) {
      const role = roleByChar.get(row[x]);
      if (!role) fail(`cell ${x},${y} holds unknown semantic value ${JSON.stringify(row[x])}`, `${path}.cells`);
      counts[role]++;
    }
  }
  const actualHash = materializedStampContentHash(artifact);
  if (actualHash !== artifact.contentHash) fail(`content hash mismatch (declared ${artifact.contentHash}, actual ${actualHash})`, `${path}.contentHash`);
  return Object.freeze({
    artifactId: artifact.artifactId,
    width,
    height,
    cells,
    decodedBytes,
    memoryEstimateBytes,
    encoding: artifact.encoding,
    semanticValues: Object.freeze(Object.fromEntries([...roleByChar.entries()].sort(([left], [right]) => left.localeCompare(right)))),
    counts: Object.freeze(counts),
    contentHash: actualHash
  });
}

// Decodes a preflighted artifact into its local role raster (1 = floor,
// 0 = wall), one byte per cell.  Local (0,0) is the top-left cell.
export function decodeMaterializedStamp(artifact, options = {}) {
  const report = preflightMaterializedStamp(artifact, options);
  const roleByChar = new Map(Object.entries(report.semanticValues));
  const data = new Uint8Array(report.cells);
  for (let y = 0; y < report.height; y++) {
    const row = artifact.cells[y];
    for (let x = 0; x < report.width; x++) data[y * report.width + x] = roleByChar.get(row[x]) === "floor" ? 1 : 0;
  }
  return Object.freeze({ report, width: report.width, height: report.height, data });
}

export function normalizeMaterializedStampPlacement(placement, path = "$psc.placement") {
  exactKeys(placement, PLACEMENT_KEYS, path);
  if (placement.policy !== WORLDGEN45_PSC_PLACEMENT_POLICY) fail(`unknown placement policy ${String(placement.policy)}`, `${path}.policy`);
  exactKeys(placement.anchor, ["x", "y"], `${path}.anchor`);
  return Object.freeze({
    policy: placement.policy,
    anchor: Object.freeze({ x: safeInteger(placement.anchor.x, `${path}.anchor.x`), y: safeInteger(placement.anchor.y, `${path}.anchor.y`) })
  });
}

// Translation-only placement.  Returns the absolute rectangle the stamp
// occupies; it must lie completely inside the target patch (fail closed).
export function placeMaterializedStamp(stamp, placement, patchBounds, path = "$psc.placement") {
  const normalized = normalizeMaterializedStampPlacement(placement, path);
  const patch = boundsValue(patchBounds, `${path}.patchBounds`);
  const { x, y } = normalized.anchor;
  const right = x + stamp.width;
  const bottom = y + stamp.height;
  if (!Number.isSafeInteger(right) || !Number.isSafeInteger(bottom)) fail("placed stamp end coordinate is not a safe integer", path, RangeError);
  if (x < patch.x || y < patch.y || right > patch.x + patch.width || bottom > patch.y + patch.height) {
    fail(`placed stamp ${stamp.width}x${stamp.height} at ${x},${y} does not fit inside target patch ${patch.x},${patch.y} ${patch.width}x${patch.height} (no crop)`, path, RangeError);
  }
  return Object.freeze({ placement: normalized, bounds: Object.freeze({ x, y, width: stamp.width, height: stamp.height }), patchBounds: patch });
}

// Calls visit(worldX, worldY, role) for every stamp cell at its placed
// absolute position, in row-major local order.
export function forEachPlacedStampCell(decoded, placed, visit) {
  const { x: originX, y: originY } = placed.bounds;
  for (let index = 0; index < decoded.data.length; index++) {
    visit(originX + (index % decoded.width), originY + Math.floor(index / decoded.width), decoded.data[index] ? "floor" : "wall");
  }
}

// Identity / provenance record of one placed stamp.  Every field is content
// or contract sensitive; it is recorded in fragment compatibility and assembly
// evidence.  (The MME compiled descriptor embeds the whole artifact, so the
// save / continuation identity — compiledDescriptorSha256 — covers it too.)
export function materializedStampIdentity(artifact, placement, built = null) {
  return Object.freeze({
    ...(built ? { semanticSidecarSha256: built.semanticSidecarSha256, buildReceiptSha256: built.buildReceiptSha256 } : {}),
    consumerVersion: WORLDGEN45_PSC_VERSION,
    schemaVersion: artifact.schemaVersion,
    stampVersion: artifact.stampVersion,
    artifactId: artifact.artifactId,
    contentHash: artifact.contentHash,
    encoding: artifact.encoding,
    semanticProjectionVersion: artifact.semanticProjection.version,
    placementPolicy: placement.policy,
    anchor: Object.freeze({ x: placement.anchor.x, y: placement.anchor.y }),
    sourcePipelineId: artifact.sourcePipelineId,
    sourcePipelineDefinitionHash: artifact.sourcePipelineDefinitionHash,
    sourceArtifactHash: artifact.sourceArtifactHash
  });
}

// Validates one MME local-source binding of type `materializedStamp`.
//   authoring form: materializedStamp = { artifactId, contentHash,
//     sourcePipelineDefinitionHash, placement }  (a pin; the artifact is
//     supplied by the build step and embedded by the B1 compiler)
//   compiled form: the same pin + `artifact` (the full canonical artifact).
// Missing artifact, pin / artifact disagreement (content hash, Pipeline
// definition hash, id) and placement outside the patch all fail closed.
export function consumeMaterializedStampBinding(binding, { artifact, limits } = {}) {
  const path = `$mme.localSources.${binding?.bindingId ?? "?"}`;
  if (!isPlainObject(binding) || binding.sourceType !== WORLDGEN45_PSC_SOURCE_TYPE) fail("is not a materializedStamp local source", path);
  const pinValue = binding.materializedStamp;
  if (!isPlainObject(pinValue)) fail("materializedStamp pin is required", `${path}.materializedStamp`);
  const embedded = Object.hasOwn(pinValue, "artifact");
  const { artifact: embeddedArtifact, semanticSidecar, buildReceipt, ...pin } = pinValue;
  const built = Object.hasOwn(pin, BUILT_PIN_KEYS[0]) || Object.hasOwn(pin, BUILT_PIN_KEYS[1]);
  exactKeys(pin, built ? [...BINDING_PIN_KEYS, ...BUILT_PIN_KEYS] : BINDING_PIN_KEYS, `${path}.materializedStamp`);
  if (built) for (const key of BUILT_PIN_KEYS) if (typeof pin[key] !== "string" || !HASH.test(pin[key])) fail("must be a SHA-256 hex digest", `${path}.materializedStamp.${key}`);
  // The compiled form embeds the sidecar and receipt exactly when it embeds the artifact.
  for (const key of BUILT_EMBEDDED_KEYS) if (Object.hasOwn(pinValue, key) !== (built && embedded)) fail(`${key} must be embedded with a built artifact only`, `${path}.materializedStamp.${key}`);
  if (typeof pin.artifactId !== "string" || !ARTIFACT_ID.test(pin.artifactId)) fail("must be a canonical artifact id", `${path}.materializedStamp.artifactId`);
  for (const key of ["contentHash", "sourcePipelineDefinitionHash"]) {
    if (typeof pin[key] !== "string" || !HASH.test(pin[key])) fail("must be a SHA-256 hex digest", `${path}.materializedStamp.${key}`);
  }
  if (binding.sourceRef !== materializedStampSourceRef(pin.artifactId)) fail(`sourceRef must be ${materializedStampSourceRef(pin.artifactId)}`, `${path}.sourceRef`);
  const resolvedArtifact = embedded ? embeddedArtifact : artifact;
  if (embedded && artifact !== undefined) fail("artifact is supplied twice", `${path}.materializedStamp`);
  if (resolvedArtifact === undefined || resolvedArtifact === null) fail(`materialized stamp artifact is missing: ${pin.artifactId}`, `${path}.materializedStamp.artifact`);
  const decoded = decodeMaterializedStamp(resolvedArtifact, { limits, path: `${path}.materializedStamp.artifact` });
  if (resolvedArtifact.artifactId !== pin.artifactId) fail(`artifact id ${resolvedArtifact.artifactId} does not match the pinned ${pin.artifactId}`, `${path}.materializedStamp`);
  if (resolvedArtifact.contentHash !== pin.contentHash) fail(`content hash mismatch (pinned ${pin.contentHash}, artifact ${resolvedArtifact.contentHash})`, `${path}.materializedStamp.contentHash`);
  if (resolvedArtifact.sourcePipelineDefinitionHash !== pin.sourcePipelineDefinitionHash) {
    fail(`source Pipeline definition hash mismatch (pinned ${pin.sourcePipelineDefinitionHash}, artifact ${resolvedArtifact.sourcePipelineDefinitionHash})`, `${path}.materializedStamp.sourcePipelineDefinitionHash`);
  }
  if (!isPlainObject(binding.scope) || !Object.hasOwn(binding.scope, "bounds")) fail("requires an absolute patch scope.bounds", `${path}.scope`);
  const placed = placeMaterializedStamp(decoded, pin.placement, binding.scope.bounds, `${path}.materializedStamp.placement`);
  if (built && embedded) {
    const digest = value => mmeSha256Hex(canonicalMMESerialize(value));
    if (!isPlainObject(semanticSidecar) || digest(semanticSidecar) !== pin.semanticSidecarSha256) fail("semantic door sidecar does not match its pin", `${path}.materializedStamp.semanticSidecar`);
    if (!isPlainObject(buildReceipt) || digest(buildReceipt) !== pin.buildReceiptSha256) fail("build receipt does not match its pin", `${path}.materializedStamp.buildReceipt`);
  }
  const identity = materializedStampIdentity(resolvedArtifact, placed.placement, built ? pin : null);
  return Object.freeze({
    bindingId: binding.bindingId,
    artifactId: pin.artifactId,
    contentHash: resolvedArtifact.contentHash,
    artifact: resolvedArtifact,
    pin: Object.freeze({ artifactId: pin.artifactId, contentHash: pin.contentHash, sourcePipelineDefinitionHash: pin.sourcePipelineDefinitionHash, placement: placed.placement,
      ...(built ? { semanticSidecarSha256: pin.semanticSidecarSha256, buildReceiptSha256: pin.buildReceiptSha256 } : {}) }),
    ...(built && embedded ? { semanticSidecar, buildReceipt } : {}),
    decoded,
    placed,
    identity,
    identityKey: canonicalMMESerialize(identity)
  });
}
