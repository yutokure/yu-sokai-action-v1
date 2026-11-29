import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BLOB47_MASKS } from "../src/visual3/autotile.js";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const TILE_ATLAS_REGISTRY = path.join(ROOT, "art", "tile-atlas-registry.json");
export const ATLAS_LAYOUT = Object.freeze({
  width: 2048,
  height: 2048,
  tileWidth: 48,
  tileHeight: 48,
  stride: 50,
  columns: 40,
  floorFamilies: 24,
  floorVariations: 6,
  wallFamilies: 16,
  wallMasks: 47
});

export function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function sha256File(file) {
  return sha256(await readFile(file));
}

function pngDimensions(bytes) {
  const signature = "89504e470d0a1a0a";
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== signature || bytes.subarray(12, 16).toString("ascii") !== "IHDR") {
    throw new Error("source is not a valid PNG with an IHDR header");
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function fail(errors, message) {
  errors.push(message);
}

function isRelativeProjectPath(value) {
  return typeof value === "string"
    && value.length > 0
    && !path.isAbsolute(value)
    && !value.replaceAll("\\", "/").split("/").includes("..");
}

function expectedFamilyCounts(families) {
  return {
    floors: families.filter(family => family.kind === "floor").length,
    walls: families.filter(family => family.kind === "wall").length
  };
}

export async function readAuthoringManifest(file) {
  const bytes = await readFile(file);
  return { manifest: JSON.parse(bytes.toString("utf8")), bytes, sha256: sha256(bytes) };
}

export async function validateAuthoringManifest(file, { verifySources = true, requireAccepted = true } = {}) {
  const { manifest, sha256: manifestSha256 } = await readAuthoringManifest(file);
  const errors = [];
  const atlas = manifest?.atlas || {};
  const families = Array.isArray(manifest?.families) ? manifest.families : [];
  if (manifest?.schemaVersion !== 1) fail(errors, "schemaVersion must be 1");
  for (const key of ["width", "height", "tileWidth", "tileHeight", "stride", "columns"]) {
    if (atlas[key] !== ATLAS_LAYOUT[key]) fail(errors, `atlas.${key} must be ${ATLAS_LAYOUT[key]}`);
  }
  if (!isRelativeProjectPath(atlas.output)) fail(errors, "atlas.output must be a safe project-relative path");
  const counts = expectedFamilyCounts(families);
  if (counts.floors !== ATLAS_LAYOUT.floorFamilies) fail(errors, `floor family count must be ${ATLAS_LAYOUT.floorFamilies}`);
  if (counts.walls !== ATLAS_LAYOUT.wallFamilies) fail(errors, `wall family count must be ${ATLAS_LAYOUT.wallFamilies}`);
  const ids = new Set();
  const runtimeIds = new Set();
  const slots = { floor: new Set(), wall: new Set() };
  const manifestDir = path.dirname(file);
  for (const [index, family] of families.entries()) {
    const label = `families[${index}]`;
    if (!family || typeof family !== "object") { fail(errors, `${label} must be an object`); continue; }
    if (!family.id || ids.has(family.id)) fail(errors, `${label}.id is missing or duplicated`); else ids.add(family.id);
    if (!family.runtimeId || runtimeIds.has(family.runtimeId)) fail(errors, `${label}.runtimeId is missing or duplicated`); else runtimeIds.add(family.runtimeId);
    if (!slots[family.kind]) fail(errors, `${label}.kind must be floor or wall`);
    else if (!Number.isInteger(family.slot) || family.slot < 0 || family.slot >= (family.kind === "floor" ? 24 : 16) || slots[family.kind].has(family.slot)) {
      fail(errors, `${label}.slot is invalid or duplicated`);
    } else slots[family.kind].add(family.slot);
    if (typeof family.name !== "string" || !family.name.trim() || /(?:床|壁)\s*\d+$/.test(family.name)) fail(errors, `${label}.name must be semantic, not a numbered placeholder`);
    if (typeof family.description !== "string" || family.description.trim().length < 8) fail(errors, `${label}.description is too short`);
    if (!Array.isArray(family.localeRoles) || !family.localeRoles.length) fail(errors, `${label}.localeRoles must not be empty`);
    const source = family.source || {};
    if (!isRelativeProjectPath(source.path)) fail(errors, `${label}.source.path must be safe and relative to the manifest`);
    if (source.tool !== "OpenAI ImageGen") fail(errors, `${label}.source.tool must be OpenAI ImageGen`);
    if (source.mode !== "built-in") fail(errors, `${label}.source.mode must be built-in`);
    if (typeof source.prompt !== "string" || source.prompt.length < 80) fail(errors, `${label}.source.prompt is missing or too short`);
    if (!/^[a-f0-9]{64}$/.test(source.sha256 || "")) fail(errors, `${label}.source.sha256 is invalid`);
    if (!source.crop
      || !["x", "y"].every(key => Number.isInteger(source.crop[key]) && source.crop[key] >= 0)
      || !["width", "height"].every(key => Number.isInteger(source.crop[key]) && source.crop[key] >= ATLAS_LAYOUT.tileWidth)) {
      fail(errors, `${label}.source.crop is invalid`);
    }
    const review = family.review || {};
    if (requireAccepted && review.status !== "accepted") fail(errors, `${label}.review.status must be accepted`);
    if (review.sourceSha256 !== source.sha256) fail(errors, `${label}.review is stale for the current source`);
    const requiredChecks = family.kind === "floor"
      ? ["semanticMatch", "strictTopDown", "floorReadable", "repeatSuitable", "noTextOrWatermark", "noPeopleOrIp"]
      : ["semanticMatch", "strictTopDown", "wallReadable", "singleMaterial", "noTextOrWatermark", "noPeopleOrIp"];
    for (const check of requiredChecks) if (review.checks?.[check] !== true) fail(errors, `${label}.review.checks.${check} must be true`);
    if (verifySources && isRelativeProjectPath(source.path)) {
      const sourceFile = path.resolve(manifestDir, source.path);
      if (!sourceFile.startsWith(`${manifestDir}${path.sep}`)) fail(errors, `${label}.source.path escapes the manifest directory`);
      else {
        try {
          const sourceBytes = await readFile(sourceFile);
          const actual = sha256(sourceBytes);
          if (actual !== source.sha256) fail(errors, `${label}.source.sha256 does not match ${source.path}`);
          const dimensions = pngDimensions(sourceBytes);
          if (source.crop && (source.crop.x + source.crop.width > dimensions.width || source.crop.y + source.crop.height > dimensions.height)) {
            fail(errors, `${label}.source.crop exceeds ${dimensions.width}x${dimensions.height} source bounds`);
          }
        } catch (error) {
          fail(errors, `${label}.source cannot be read: ${error?.message || error}`);
        }
      }
    }
  }
  return { ok: errors.length === 0, errors, manifest, manifestSha256, counts };
}

export function tilePosition(index) {
  return {
    x: index % ATLAS_LAYOUT.columns * ATLAS_LAYOUT.stride + 1,
    y: Math.floor(index / ATLAS_LAYOUT.columns) * ATLAS_LAYOUT.stride + 1,
    width: ATLAS_LAYOUT.tileWidth,
    height: ATLAS_LAYOUT.tileHeight
  };
}

const CARDINAL_DIRECTIONS = Object.freeze([
  ["north", 1], ["east", 4], ["south", 16], ["west", 64]
]);
const DIAGONAL_DIRECTIONS = Object.freeze([
  ["north-east", 2, 1, 4], ["south-east", 8, 4, 16],
  ["south-west", 32, 16, 64], ["north-west", 128, 64, 1]
]);

function wallTopology(neighborMask) {
  const connectedDirections = CARDINAL_DIRECTIONS.filter(([, bit]) => neighborMask & bit).map(([name]) => name);
  const exposedDirections = CARDINAL_DIRECTIONS.filter(([, bit]) => !(neighborMask & bit)).map(([name]) => name);
  const openInnerCorners = DIAGONAL_DIRECTIONS
    .filter(([, diagonal, first, second]) => (neighborMask & first) && (neighborMask & second) && !(neighborMask & diagonal))
    .map(([name]) => name);
  let topologyRole;
  if (connectedDirections.length === 0) topologyRole = "isolated-cap";
  else if (connectedDirections.length === 1) topologyRole = `end-${connectedDirections[0]}`;
  else if (connectedDirections.length === 2) {
    const [first, second] = connectedDirections;
    const opposite = (first === "north" && second === "south") || (first === "east" && second === "west");
    topologyRole = opposite ? `straight-${first}-${second}` : `corner-${first}-${second}`;
  } else if (connectedDirections.length === 3) {
    topologyRole = `tee-open-${exposedDirections[0]}`;
  } else topologyRole = openInnerCorners.length ? "cross-with-open-inner-corners" : "fully-surrounded";
  return { topologyRole, connectedDirections, exposedDirections, openInnerCorners };
}

export function compileAtlasMeta(manifest, { manifestSha256, atlasSha256, derivedTileReviewStatus = "pending" }) {
  const tiles = [];
  for (const family of manifest.families.filter(value => value.kind === "floor").sort((a, b) => a.slot - b.slot)) {
    for (let variation = 0; variation < ATLAS_LAYOUT.floorVariations; variation += 1) {
      const index = family.slot * ATLAS_LAYOUT.floorVariations + variation;
      tiles.push({
        tileId: `${family.runtimeId}.variation-${variation}`,
        familyId: family.id,
        runtimeId: family.runtimeId,
        kind: "floor",
        ...tilePosition(index),
        variation,
        variationRole: `non-mirrored-material-offset-${variation}`,
        name: family.name,
        description: family.description,
        localeRoles: family.localeRoles,
        connectGroup: family.connectGroup,
        source: { id: family.source.id, sha256: family.source.sha256, tool: family.source.tool, mode: family.source.mode },
        sourceReviewStatus: family.review.status,
        derivedTileReviewStatus,
        derivation: {
          method: "offset-crop-with-periodic-edge-processing",
          seed: family.slot * 17 + variation * 23,
          changesMeaning: false,
          changesColorway: false
        }
      });
    }
  }
  for (const family of manifest.families.filter(value => value.kind === "wall").sort((a, b) => a.slot - b.slot)) {
    for (let maskIndex = 0; maskIndex < ATLAS_LAYOUT.wallMasks; maskIndex += 1) {
      const index = ATLAS_LAYOUT.floorFamilies * ATLAS_LAYOUT.floorVariations + family.slot * ATLAS_LAYOUT.wallMasks + maskIndex;
      const neighborMask = BLOB47_MASKS[maskIndex];
      tiles.push({
        tileId: `${family.runtimeId}.mask-${maskIndex}`,
        familyId: family.id,
        runtimeId: family.runtimeId,
        kind: "wall",
        ...tilePosition(index),
        mask: maskIndex,
        maskIndex,
        neighborMask,
        ...wallTopology(neighborMask),
        name: family.name,
        description: family.description,
        localeRoles: family.localeRoles,
        connectGroup: family.connectGroup,
        source: { id: family.source.id, sha256: family.source.sha256, tool: family.source.tool, mode: family.source.mode },
        sourceReviewStatus: family.review.status,
        derivedTileReviewStatus,
        derivation: {
          method: "shared-material-with-blob47-edge-thickness-and-occlusion",
          materialSeed: 2000 + family.slot * 29,
          changesMeaning: false,
          changesColorway: false
        }
      });
    }
  }
  return {
    schemaVersion: 1,
    atlasId: manifest.atlas.id,
    image: path.basename(manifest.atlas.output),
    layout: { ...ATLAS_LAYOUT },
    manifestSha256,
    atlasSha256,
    derivedTileReviewStatus,
    tiles
  };
}

export function validateAtlasMeta(meta, manifest, { manifestSha256, atlasSha256 } = {}) {
  const errors = [];
  if (meta?.schemaVersion !== 1) fail(errors, "atlas meta schemaVersion must be 1");
  if (meta?.atlasId !== manifest?.atlas?.id) fail(errors, "atlas meta atlasId does not match authoring manifest");
  if (manifestSha256 && meta?.manifestSha256 !== manifestSha256) fail(errors, "atlas meta manifestSha256 is stale");
  if (atlasSha256 && meta?.atlasSha256 !== atlasSha256) fail(errors, "atlas meta atlasSha256 is stale");
  if (!["pending", "accepted"].includes(meta?.derivedTileReviewStatus)) fail(errors, "atlas meta derivedTileReviewStatus must be pending or accepted");
  for (const key of Object.keys(ATLAS_LAYOUT)) if (meta?.layout?.[key] !== ATLAS_LAYOUT[key]) fail(errors, `atlas meta layout.${key} must be ${ATLAS_LAYOUT[key]}`);
  const tiles = Array.isArray(meta?.tiles) ? meta.tiles : [];
  if (tiles.length !== 896) fail(errors, `atlas meta must contain 896 tiles, received ${tiles.length}`);
  const expected = compileAtlasMeta(manifest, { manifestSha256: manifestSha256 || meta?.manifestSha256, atlasSha256: atlasSha256 || meta?.atlasSha256 });
  const ids = new Set();
  const rectangles = new Set();
  for (let index = 0; index < tiles.length; index += 1) {
    const tile = tiles[index];
    const wanted = expected.tiles[index];
    if (!tile || !wanted) continue;
    if (ids.has(tile.tileId)) fail(errors, `atlas meta tileId is duplicated: ${tile.tileId}`); else ids.add(tile.tileId);
    const rectangle = `${tile.x},${tile.y},${tile.width},${tile.height}`;
    if (rectangles.has(rectangle)) fail(errors, `atlas meta rectangle is duplicated: ${rectangle}`); else rectangles.add(rectangle);
    for (const key of ["tileId", "familyId", "runtimeId", "kind", "x", "y", "width", "height", "sourceReviewStatus"]) {
      if (tile[key] !== wanted[key]) fail(errors, `atlas meta tiles[${index}].${key} does not match authoring layout`);
    }
    if (tile.derivedTileReviewStatus !== meta.derivedTileReviewStatus) fail(errors, `atlas meta tiles[${index}].derivedTileReviewStatus is inconsistent`);
    if (tile.source?.sha256 !== wanted.source.sha256) fail(errors, `atlas meta tiles[${index}].source.sha256 is stale`);
    if (tile.kind === "floor" && (tile.variation !== wanted.variation || tile.variationRole !== wanted.variationRole
      || tile.derivation?.method !== wanted.derivation.method || tile.derivation?.seed !== wanted.derivation.seed)) {
      fail(errors, `atlas meta tiles[${index}] floor variation derivation is invalid`);
    }
    if (tile.kind === "wall" && (tile.mask !== wanted.mask || tile.maskIndex !== wanted.maskIndex
      || tile.neighborMask !== wanted.neighborMask || tile.topologyRole !== wanted.topologyRole
      || JSON.stringify(tile.connectedDirections) !== JSON.stringify(wanted.connectedDirections)
      || JSON.stringify(tile.exposedDirections) !== JSON.stringify(wanted.exposedDirections)
      || JSON.stringify(tile.openInnerCorners) !== JSON.stringify(wanted.openInnerCorners)
      || tile.derivation?.method !== wanted.derivation.method || tile.derivation?.materialSeed !== wanted.derivation.materialSeed)) {
      fail(errors, `atlas meta tiles[${index}] wall mask topology or derivation is invalid`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function validateApprovalRecord(approval, { manifestSha256, manifestPath, atlasSha256, requireUser = true, realm } = {}) {
  const errors = [];
  if (approval?.schemaVersion !== 1) fail(errors, "approval schemaVersion must be 1");
  if (realm && approval?.realm !== realm) fail(errors, `approval realm must be ${realm}`);
  if (approval?.codex?.status !== "accepted") fail(errors, "Codex atlas review is not accepted");
  if (requireUser && approval?.user?.status !== "accepted") fail(errors, "user atlas approval is not accepted");
  if (approval?.manifestSha256 !== manifestSha256) {
    const pathHint = manifestPath ? `; possible EOL-sensitive text file: ${manifestPath}` : "; check the checkout EOL policy for text authoring files";
    fail(errors, `approval is stale for the current manifest (expected SHA-256 ${manifestSha256}, actual ${approval?.manifestSha256 || "<missing>"}${pathHint})`);
  }
  if (approval?.atlasSha256 !== atlasSha256) {
    fail(errors, `approval is stale for the current atlas (expected SHA-256 ${atlasSha256}, actual ${approval?.atlasSha256 || "<missing>"})`);
  }
  for (const [reviewer, review] of [["codex", approval?.codex], ["user", approval?.user]]) {
    if (!review || typeof review.notes !== "string") fail(errors, `approval ${reviewer} notes are missing`);
    if (review?.status === "accepted" && !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedAt || "")) {
      fail(errors, `approval ${reviewer} accepted review date is missing`);
    }
  }
  const artifacts = Array.isArray(approval?.artifacts) ? approval.artifacts : [];
  if (!artifacts.length) fail(errors, "approval review artifacts are missing");
  const roles = new Set();
  for (const [index, artifact] of artifacts.entries()) {
    if (!artifact?.role || roles.has(artifact.role)) fail(errors, `approval artifacts[${index}].role is missing or duplicated`);
    else roles.add(artifact.role);
    if (!isRelativeProjectPath(artifact?.path)) fail(errors, `approval artifacts[${index}].path must be project-relative`);
    if (!/^[a-f0-9]{64}$/.test(artifact?.sha256 || "")) fail(errors, `approval artifacts[${index}].sha256 is invalid`);
  }
  return { ok: errors.length === 0, errors };
}

export async function writeAtlasMeta(file, manifest, hashes) {
  const meta = compileAtlasMeta(manifest, hashes);
  await writeFile(file, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  return meta;
}

export async function readTileAtlasRegistry() {
  return JSON.parse(await readFile(TILE_ATLAS_REGISTRY, "utf8"));
}

export async function validateTileAtlasRegistry({ release = false } = {}) {
  const registry = await readTileAtlasRegistry();
  const errors = [];
  const ids = new Set();
  for (const entry of Array.isArray(registry.entries) ? registry.entries : []) {
    if (!entry.id || ids.has(entry.id)) { fail(errors, `registry id is missing or duplicated: ${entry.id || "<missing>"}`); continue; }
    ids.add(entry.id);
    const atlasFile = path.resolve(ROOT, entry.atlas);
    if (!atlasFile.startsWith(`${ROOT}${path.sep}`)) { fail(errors, `${entry.id}: atlas path escapes the repository`); continue; }
    if (entry.policy === "legacy-exempt" || entry.policy === "migration-pending") {
      try {
        const actual = await sha256File(atlasFile);
        if (actual !== entry.sha256) fail(errors, `${entry.id}: legacy atlas changed; authoring migration is required`);
      } catch (error) { fail(errors, `${entry.id}: ${error?.message || error}`); }
      if (release && entry.policy === "migration-pending") fail(errors, `${entry.id}: migration is pending and release is blocked`);
    } else if (entry.policy === "authoring-required") {
      try {
        const result = await validateAuthoringManifest(path.resolve(ROOT, entry.authoring));
        for (const error of result.errors) fail(errors, `${entry.id}: ${error}`);
        if (release) await assertRealmReleaseApproved(entry.realm);
      } catch (error) { fail(errors, `${entry.id}: ${error?.message || error}`); }
    } else if (entry.policy === "library-authoring-required") {
      try {
        await assertLibraryReviewApproved(entry.id, { requireUser: release });
      } catch (error) { fail(errors, `${entry.id}: ${error?.message || error}`); }
    } else fail(errors, `${entry.id}: unknown policy ${entry.policy}`);
  }
  return { ok: errors.length === 0, errors, entries: registry.entries?.length || 0 };
}

export async function registryEntryForRealm(realmId) {
  const registry = await readTileAtlasRegistry();
  return registry.entries.find(entry => entry.realm === realmId) || null;
}

async function checkApprovalArtifacts(approvalFile, approvalBytes, approval, errors) {
  const frozen = JSON.parse(await readFile(new URL("../art/release-approvals-v1.json", import.meta.url), "utf8"));
  const approvalPath = path.relative(ROOT, approvalFile).replaceAll("\\", "/");
  const frozenV1Approval = frozen.schemaVersion === 1 &&
    frozen.approvals[approvalPath] === sha256(approvalBytes);

  for (const [index, artifact] of (approval.artifacts || []).entries()) {
    if (!isRelativeProjectPath(artifact.path)) continue;
    const artifactFile = path.resolve(ROOT, artifact.path);
    if (!artifactFile.startsWith(`${ROOT}${path.sep}`)) {
      fail(errors, `approval artifacts[${index}].path escapes the repository`);
      continue;
    }
    try {
      const actual = await sha256File(artifactFile);
      if (actual !== artifact.sha256) {
        const eolHint = /\.(?:json|html?|txt|md|xml|ya?ml|csv|svg|css|m?js)$/i.test(artifact.path)
          ? "; possible EOL-sensitive text file"
          : "";
        fail(errors, `approval artifact is stale: ${artifact.path} (expected SHA-256 ${artifact.sha256}, actual ${actual}${eolHint})`);
      }
    } catch (error) {
      // The private evidence was checked at migration. Its committed record
      // pins every artifact SHA, and present artifacts still verify as usual.
      if (error?.code === "ENOENT" && frozenV1Approval && artifact.path.startsWith("reports/")) continue;
      fail(errors, `approval artifact cannot be read: ${artifact.path}: ${error?.message || error}`);
    }
  }
}

export async function assertRealmReviewApproved(realmId, { requireUser = false } = {}) {
  const entry = await registryEntryForRealm(realmId);
  if (!entry) throw new Error(`${realmId}: tile atlas registry entry is missing`);
  if (entry.policy !== "authoring-required") throw new Error(`${realmId}: ${entry.policy} atlas cannot be released`);
  const authoringFile = path.resolve(ROOT, entry.authoring);
  const validation = await validateAuthoringManifest(authoringFile);
  if (!validation.ok) throw new Error(`${realmId}: authoring validation failed: ${validation.errors.join("; ")}`);
  const atlasFile = path.resolve(ROOT, entry.atlas);
  const approvalFile = path.resolve(path.dirname(authoringFile), "atlas.approval.json");
  const approvalBytes = await readFile(approvalFile);
  const approval = JSON.parse(approvalBytes);
  const atlasSha256 = await sha256File(atlasFile);
  const approvalValidation = validateApprovalRecord(approval, {
    manifestSha256: validation.manifestSha256,
    manifestPath: entry.authoring,
    atlasSha256,
    realm: realmId,
    requireUser
  });
  await checkApprovalArtifacts(approvalFile, approvalBytes, approval, approvalValidation.errors);
  approvalValidation.ok = approvalValidation.errors.length === 0;
  if (!approvalValidation.ok) throw new Error(`${realmId}: ${approvalValidation.errors.join("; ")}`);
  return { entry, approval, manifestSha256: validation.manifestSha256, atlasSha256 };
}

export async function assertRealmReleaseApproved(realmId) {
  return assertRealmReviewApproved(realmId, { requireUser: true });
}

export async function assertLibraryReviewApproved(libraryId, { requireUser = false } = {}) {
  const registry = await readTileAtlasRegistry();
  const entry = registry.entries.find(row => row.id === libraryId) || null;
  if (!entry) throw new Error(`${libraryId}: tile atlas registry entry is missing`);
  if (entry.policy !== "library-authoring-required") throw new Error(`${libraryId}: ${entry.policy} library cannot be released`);
  const resolveEntryPath = (value, label) => {
    if (!isRelativeProjectPath(value)) throw new Error(`${libraryId}: ${label} must be project-relative`);
    const file = path.resolve(ROOT, value);
    if (!file.startsWith(`${ROOT}${path.sep}`)) throw new Error(`${libraryId}: ${label} escapes the repository`);
    return file;
  };
  const authoringFile = resolveEntryPath(entry.authoring, "authoring path");
  const atlasFile = resolveEntryPath(entry.atlas, "atlas path");
  const metadataFile = resolveEntryPath(entry.metadata, "metadata path");
  const approvalFile = resolveEntryPath(entry.approval, "approval path");
  const authoringBytes = await readFile(authoringFile);
  const manifest = JSON.parse(authoringBytes.toString("utf8"));
  const errors = [];
  if (manifest?.library?.id !== libraryId) fail(errors, `authoring library id must be ${libraryId}`);
  if (!Array.isArray(manifest?.sources) || manifest.sources.length !== 48) fail(errors, "authoring source count must be 48");
  const sourceIds = new Set();
  for (const [index, source] of (manifest.sources || []).entries()) {
    if (!source?.semanticId || sourceIds.has(source.semanticId)) fail(errors, `authoring sources[${index}] semanticId is missing or duplicated`);
    else sourceIds.add(source.semanticId);
    try {
      const sourceFile = resolveEntryPath(source?.source?.path, `authoring sources[${index}] path`);
      if (await sha256File(sourceFile) !== source?.source?.sha256) fail(errors, `authoring source hash is stale: ${source?.source?.path}`);
    } catch (error) { fail(errors, error?.message || String(error)); }
  }
  const manifestSha256 = sha256(authoringBytes);
  const atlasSha256 = await sha256File(atlasFile);
  const metadataBytes = await readFile(metadataFile);
  const metadataSha256 = sha256(metadataBytes);
  const metadata = JSON.parse(metadataBytes.toString("utf8"));
  if (metadata?.libraryId !== libraryId) fail(errors, `metadata libraryId must be ${libraryId}`);
  if (metadata?.sourceManifestSha256 !== manifestSha256) fail(errors, "metadata is stale for the current authoring manifest");
  if (metadata?.atlasSha256 !== atlasSha256) fail(errors, "metadata is stale for the current atlas");
  if (!Array.isArray(metadata?.tiles) || metadata.tiles.length !== 1496) fail(errors, "metadata tile count must be 1,496");
  const approvalBytes = await readFile(approvalFile);
  const approval = JSON.parse(approvalBytes);
  const approvalValidation = validateApprovalRecord(approval, { manifestSha256, manifestPath: entry.authoring, atlasSha256, requireUser });
  errors.push(...approvalValidation.errors);
  if (approval?.library !== libraryId) fail(errors, `approval library must be ${libraryId}`);
  if (approval?.metadataSha256 !== metadataSha256) {
    fail(errors, `approval is stale for the current metadata (expected SHA-256 ${metadataSha256}, actual ${approval?.metadataSha256 || "<missing>"}; possible EOL-sensitive text file: ${entry.metadata})`);
  }
  await checkApprovalArtifacts(approvalFile, approvalBytes, approval, errors);
  if (errors.length) throw new Error(errors.join("; "));
  return { entry, approval, manifest, manifestSha256, atlasSha256, metadataSha256 };
}

export async function assertLibraryReleaseApproved(libraryId) {
  return assertLibraryReviewApproved(libraryId, { requireUser: true });
}
