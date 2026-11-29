import { selectThematicStage, thematicHash } from "./worldgen45/mme-thematic-stage.js";
import {
  canonicalMMESerialize,
  compiledDescriptorSha256,
  selectionKeySha256
} from "./worldgen45/mme-contract.js";

const IDENTITY_KEYS = Object.freeze([
  "schemaVersion",
  "logicalWorldId",
  "authoringDefinitionHash",
  "packageId",
  "compiledDescriptorSha256"
]);
const PROFILE_KEYS = Object.freeze(["artifact", "selectionPlan"]);
const SELECTION_PLAN_KEYS = Object.freeze([
  "schemaVersion",
  "logicalWorldId",
  "authoringDefinitionHash",
  "seed",
  "bounds",
  "worldGeographyRef",
  "worldGeographyDefinitionHash",
  "candidates",
  "sourceResourceHashes",
  "selectionKey"
]);
const CONTINUATION_KEYS = Object.freeze([
  "schemaVersion",
  "logicalWorldId",
  "compiledDescriptorSha256",
  "floorIndex",
  "depthProfileId",
  "depthModelId",
  "depthMilestoneId",
  "completedDepthMilestoneIds",
  "explorationProfileId",
  "explorationMode",
  "explorationSelection",
  "landmarkEvidenceIdentities"
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value, keys) {
  return isPlainObject(value)
    && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key));
}

function validHash(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function validModSetHash(value) {
  return typeof value === "string" && /^[0-9a-z.-]{8,512}$/i.test(value);
}

function validLogicalWorldId(value) {
  return typeof value === "string"
    && /^mme-(?:(?:0[1-9]|1[0-9]|2[0-4])-0[1-6]|fixture-b6-(?:natural|facility|island))$/.test(value);
}

function validPackageId(value) {
  return typeof value === "string" && /^mega-mega-expansion-(core|t(0[1-9]|1[0-9]|2[0-4]))$/.test(value);
}

function cloneJson(value) {
  const serialized = canonicalMMESerialize(value);
  return JSON.parse(serialized);
}

function normalizedBounds(value) {
  if (!isPlainObject(value)
    || !Number.isSafeInteger(value.x)
    || !Number.isSafeInteger(value.y)
    || !Number.isSafeInteger(value.width)
    || !Number.isSafeInteger(value.height)
    || value.width < 6 || value.height < 6 || value.width > 160 || value.height > 160) return null;
  return { x: value.x, y: value.y, width: value.width, height: value.height };
}

function profileIdentity(artifact) {
  const descriptor = artifact?.descriptor;
  const provenance = artifact?.provenance;
  if (!isPlainObject(descriptor) || !isPlainObject(provenance)
    || !["mme-compiled-world-v1", "mme-compiled-world-v2"].includes(descriptor.schemaVersion)
    || provenance.schemaVersion !== "mme-build-provenance-v1"
    || provenance.compilerVersion !== (descriptor.schemaVersion === "mme-compiled-world-v2" ? "mme-compiler-v2" : "mme-compiler-v1")
    || !validLogicalWorldId(descriptor.logicalWorldId)
    || !validPackageId(descriptor.packageId)
    || descriptor.identity?.logicalWorldId !== descriptor.logicalWorldId
    || !validHash(descriptor.identity?.authoringDefinitionHash)
    || provenance.authoringDefinitionSha256 !== descriptor.identity.authoringDefinitionHash
    || !validHash(provenance.compiledDescriptorSha256)
    || !validHash(provenance.worldGeographyDefinitionHash)
    || descriptor.provenance?.worldGeographyDefinitionHash !== provenance.worldGeographyDefinitionHash
    || !Array.isArray(provenance.dependencyVersions)
    || !Array.isArray(provenance.resources)) return null;
  let serializedDescriptor;
  let descriptorHash;
  try {
    serializedDescriptor = canonicalMMESerialize(descriptor);
    descriptorHash = compiledDescriptorSha256(descriptor);
  } catch {
    return null;
  }
  if (artifact.serializedDescriptor !== serializedDescriptor
    || descriptorHash !== provenance.compiledDescriptorSha256) return null;
  return {
    schemaVersion: 1,
    logicalWorldId: descriptor.logicalWorldId,
    authoringDefinitionHash: descriptor.identity.authoringDefinitionHash,
    packageId: descriptor.packageId,
    compiledDescriptorSha256: descriptorHash
  };
}

function expectedSourceResourceHashes(artifact) {
  return artifact.provenance.resources.map(row => ({
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    packVersion: row.packVersion,
    definitionHash: row.definitionHash,
    canonicalSha256: row.canonicalSha256
  })).sort((left, right) => `${left.resourceType}:${left.resourceId}`.localeCompare(`${right.resourceType}:${right.resourceId}`));
}

function expectedCandidates(descriptor) {
  return (descriptor.bindings?.localSources || []).map(binding => ({
    bindingId: binding.bindingId,
    sourceType: binding.sourceType,
    sourceRef: binding.sourceRef
  })).sort((left, right) => left.bindingId.localeCompare(right.bindingId));
}

function normalizeSelectionPlan(value, artifact) {
  if (!exactKeys(value, SELECTION_PLAN_KEYS)
    || value.schemaVersion !== "mme-local-source-selection-v1"
    || value.logicalWorldId !== artifact.descriptor.logicalWorldId
    || value.authoringDefinitionHash !== artifact.descriptor.identity.authoringDefinitionHash
    || value.worldGeographyRef !== artifact.descriptor.worldGeographyRef
    || value.worldGeographyDefinitionHash !== artifact.provenance.worldGeographyDefinitionHash
    || !Number.isInteger(value.seed) || value.seed < 0 || value.seed > 0xffffffff
    || !Array.isArray(value.candidates) || !Array.isArray(value.sourceResourceHashes)
    || !validHash(value.selectionKey)) return null;
  const bounds = normalizedBounds(value.bounds);
  if (!bounds) return null;
  try {
    if (selectionKeySha256(value) !== value.selectionKey
      || canonicalMMESerialize(value.candidates) !== canonicalMMESerialize(expectedCandidates(artifact.descriptor))
      || canonicalMMESerialize(value.sourceResourceHashes) !== canonicalMMESerialize(expectedSourceResourceHashes(artifact))) return null;
  } catch {
    return null;
  }
  return {
    ...cloneJson(value),
    bounds
  };
}

export function createMMEIdentity(artifact) {
  const identity = profileIdentity(artifact);
  if (!identity) throw new TypeError("MME compiled artifact identity/provenance is invalid");
  return Object.freeze(identity);
}

export function normalizeMMEIdentity(value) {
  if (!exactKeys(value, IDENTITY_KEYS)
    || value.schemaVersion !== 1
    || !validLogicalWorldId(value.logicalWorldId)
    || !validHash(value.authoringDefinitionHash)
    || !validPackageId(value.packageId)
    || !validHash(value.compiledDescriptorSha256)) return null;
  return {
    schemaVersion: 1,
    logicalWorldId: value.logicalWorldId,
    authoringDefinitionHash: value.authoringDefinitionHash,
    packageId: value.packageId,
    compiledDescriptorSha256: value.compiledDescriptorSha256
  };
}

export function sameMMEIdentity(left, right) {
  const a = normalizeMMEIdentity(left);
  const b = normalizeMMEIdentity(right);
  return Boolean(a && b && IDENTITY_KEYS.every(key => a[key] === b[key]));
}

export function normalizeMMEProfileSnapshot(value) {
  if (!exactKeys(value, PROFILE_KEYS) || !isPlainObject(value.artifact)) return null;
  const identity = profileIdentity(value.artifact);
  if (!identity) return null;
  const selectionPlan = normalizeSelectionPlan(value.selectionPlan, value.artifact);
  if (!selectionPlan) return null;
  try {
    return {
      artifact: {
        descriptor: cloneJson(value.artifact.descriptor),
        serializedDescriptor: value.artifact.serializedDescriptor,
        provenance: cloneJson(value.artifact.provenance)
      },
      selectionPlan
    };
  } catch {
    return null;
  }
}

export function snapshotMMEProfile(value) {
  const snapshot = normalizeMMEProfileSnapshot(value);
  if (!snapshot) throw new TypeError("MME active profile snapshot is invalid");
  return snapshot;
}

export function rebaseMMEProfile(value, { seed, bounds } = {}) {
  const snapshot = snapshotMMEProfile(value);
  const numericSeed = Number(seed);
  const normalizedBounds = normalizedBoundsForSelection(bounds);
  if (!Number.isInteger(numericSeed) || numericSeed < 0 || numericSeed > 0xffffffff || !normalizedBounds) {
    throw new TypeError("MME selection seed/bounds are invalid");
  }
  const selectionPlan = {
    ...snapshot.selectionPlan,
    seed: numericSeed,
    bounds: normalizedBounds
  };
  delete selectionPlan.selectionKey;
  selectionPlan.selectionKey = selectionKeySha256(selectionPlan);
  return { artifact: snapshot.artifact, selectionPlan };
}

function normalizedBoundsForSelection(value) {
  return normalizedBounds(value);
}

export function createMMEContinuationState({
  profile,
  floorIndex,
  explorationMode,
  explorationSelection,
  landmarkEvidence
} = {}) {
  const snapshot = snapshotMMEProfile(profile);
  const { descriptor } = snapshot.artifact;
  const identity = createMMEIdentity(snapshot.artifact);
  const exploration = descriptor.bindings?.explorationProfile;
  const depth = descriptor.bindings?.depthProfile;
  const thematic = selectThematicStage(snapshot.artifact, floorIndex, snapshot.selectionPlan.seed);
  if (!exploration || !depth || !Number.isInteger(floorIndex) || floorIndex < 1
    || floorIndex > depth.floorProgression.length
    || typeof explorationMode !== "boolean" || typeof explorationSelection !== "boolean"
    || !landmarkEvidence || landmarkEvidence.pass !== true
    || landmarkEvidence.logicalWorldId !== identity.logicalWorldId
    || landmarkEvidence.compiledDescriptorSha256 !== (thematic?.identity.selectedDescriptorSha256 || identity.compiledDescriptorSha256)
    || landmarkEvidence.activeFloorIndex !== floorIndex) {
    throw new TypeError("MME continuation requires matching Depth, Exploration and passing landmark evidence");
  }
  if (thematic && thematicHash(landmarkEvidence.thematicStageIdentity) !== thematicHash(thematic.identity)) throw new TypeError("MME continuation Stage identity mismatch");
  const landmarkEvidenceIdentities = landmarkEvidence.landmarks
    .map(row => row?.runEvidenceIdentity)
    .sort();
  const continuation = {
    schemaVersion: thematic ? 2 : 1,
    ...(thematic ? { thematicStageIdentity: thematic.identity } : {}),
    logicalWorldId: identity.logicalWorldId,
    compiledDescriptorSha256: identity.compiledDescriptorSha256,
    floorIndex,
    depthProfileId: depth.profileId,
    depthModelId: depth.modelId,
    depthMilestoneId: depth.floorProgression[floorIndex - 1].routeMilestoneId,
    completedDepthMilestoneIds: depth.floorProgression.slice(0, floorIndex).map(row => row.routeMilestoneId),
    explorationProfileId: exploration.profileId,
    explorationMode,
    explorationSelection,
    landmarkEvidenceIdentities
  };
  return normalizeMMEContinuationState(continuation, snapshot);
}

export function normalizeMMEContinuationState(value, profile) {
  const snapshot = normalizeMMEProfileSnapshot(profile);
  if (!snapshot) return null;
  let thematic;
  try { thematic = selectThematicStage(snapshot.artifact, value?.floorIndex, snapshot.selectionPlan.seed); } catch { return null; }
  if (!exactKeys(value, [...CONTINUATION_KEYS, ...(thematic ? ["thematicStageIdentity"] : [])])) return null;
  if (thematic) { try { if (thematicHash(value.thematicStageIdentity) !== thematicHash(thematic.identity)) return null; } catch { return null; } }
  const identity = profileIdentity(snapshot.artifact);
  const exploration = snapshot.artifact.descriptor.bindings?.explorationProfile;
  const depth = snapshot.artifact.descriptor.bindings?.depthProfile;
  const evidence = (thematic?.artifact || snapshot.artifact).descriptor.bindings?.landmarkPolicy?.landmarks;
  if (!identity || !exploration || !depth || !Array.isArray(evidence)
    || value.schemaVersion !== (thematic ? 2 : 1)
    || value.logicalWorldId !== identity.logicalWorldId
    || value.compiledDescriptorSha256 !== identity.compiledDescriptorSha256
    || !Number.isInteger(value.floorIndex) || value.floorIndex < 1 || value.floorIndex > depth.floorProgression.length
    || value.depthProfileId !== depth.profileId
    || value.depthModelId !== depth.modelId
    || value.depthMilestoneId !== depth.floorProgression[value.floorIndex - 1].routeMilestoneId
    || value.explorationProfileId !== exploration.profileId
    || typeof value.explorationMode !== "boolean"
    || typeof value.explorationSelection !== "boolean"
    || !Array.isArray(value.completedDepthMilestoneIds)
    || !Array.isArray(value.landmarkEvidenceIdentities)) return null;
  const expectedProgress = depth.floorProgression.slice(0, value.floorIndex).map(row => row.routeMilestoneId);
  const expectedEvidence = evidence.map(row => `${identity.logicalWorldId}:${thematic?.identity.selectedDescriptorSha256 || identity.compiledDescriptorSha256}:${snapshot.selectionPlan.seed}:${row.evidenceIdentity}`).sort();
  try {
    if (canonicalMMESerialize(value.completedDepthMilestoneIds) !== canonicalMMESerialize(expectedProgress)
      || canonicalMMESerialize(value.landmarkEvidenceIdentities) !== canonicalMMESerialize(expectedEvidence)) return null;
  } catch {
    return null;
  }
  return {
    schemaVersion: thematic ? 2 : 1,
    ...(thematic ? { thematicStageIdentity: cloneJson(thematic.identity) } : {}),
    logicalWorldId: identity.logicalWorldId,
    compiledDescriptorSha256: identity.compiledDescriptorSha256,
    floorIndex: value.floorIndex,
    depthProfileId: depth.profileId,
    depthModelId: depth.modelId,
    depthMilestoneId: depth.floorProgression[value.floorIndex - 1].routeMilestoneId,
    completedDepthMilestoneIds: expectedProgress,
    explorationProfileId: exploration.profileId,
    explorationMode: value.explorationMode,
    explorationSelection: value.explorationSelection,
    landmarkEvidenceIdentities: expectedEvidence
  };
}

export function isMMECheckpoint(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && (Object.hasOwn(value, "mmeIdentity")
      || Object.hasOwn(value, "mmeProfile")
      || Object.hasOwn(value, "mmeContinuation")
      || value.runConfig?.mmeProfile !== undefined));
}

function containsBounds(outer, inner) {
  return outer.x <= inner.x && outer.y <= inner.y
    && outer.x + outer.width >= inner.x + inner.width
    && outer.y + outer.height >= inner.y + inner.height;
}

export function validateContinueCheckpointMMEIdentity(checkpoint) {
  if (!isMMECheckpoint(checkpoint)) return true;
  const identity = normalizeMMEIdentity(checkpoint.mmeIdentity);
  const profile = normalizeMMEProfileSnapshot(checkpoint.mmeProfile || checkpoint.runConfig?.mmeProfile);
  if (!identity || !profile || !sameMMEIdentity(identity, profileIdentity(profile.artifact))) return false;
  const continuation = normalizeMMEContinuationState(checkpoint.mmeContinuation, profile);
  if (!continuation || continuation.floorIndex !== checkpoint.floor
    || continuation.explorationMode !== checkpoint.explorationMode) return false;

  const descriptor = profile.artifact.descriptor;
  const provenance = profile.artifact.provenance;
  const worldGeography = checkpoint.worldGeography;
  let selected;
  try { selected = selectThematicStage(profile.artifact, continuation.floorIndex, profile.selectionPlan.seed); } catch { return false; }
  const geographyRef = descriptor.worldGeographyRef;
  const actualGeographyRef = selected?.artifact.descriptor.worldGeographyRef || geographyRef;
  const generationIdentities = [
    { identity: checkpoint.generationIdentity, seed: checkpoint.seed },
    { identity: checkpoint.activeDungeonGenerationIdentity, seed: checkpoint.seed },
    { identity: checkpoint.floorGenerationIdentity, seed: checkpoint.floorGenerationIdentity?.seed }
  ];
  if (checkpoint.generationType?.kind !== "world-composition"
    || checkpoint.floorGenerationType?.kind !== "world-composition"
    || !checkpoint.generationIdentity
    || !checkpoint.floorGenerationIdentity
    || !worldGeography
    || worldGeography.type !== "world-geography-continuation"
    || worldGeography.resourceId !== actualGeographyRef
    || typeof worldGeography.definitionHash !== "string" || !worldGeography.definitionHash.length
    || typeof worldGeography.dependencyHash !== "string" || !worldGeography.dependencyHash.length
    || !Number.isInteger(worldGeography.worldSeed) || worldGeography.worldSeed < 0 || worldGeography.worldSeed > 0xffffffff
    || !worldGeography.canonicalBounds || !worldGeography.region?.bounds
    || !containsBounds(worldGeography.canonicalBounds, profile.selectionPlan.bounds)
    || !validModSetHash(worldGeography.modSetHash)
    || typeof checkpoint.modSetHash !== "string"
    || !Array.isArray(worldGeography.mod3PackKeys)
    || !checkpoint.mod3PackKeys.some(key => key.startsWith(`${identity.packageId}@`))) return false;
  if (profile.selectionPlan.seed !== checkpoint.seed
    || worldGeography.worldSeed !== checkpoint.seed) return false;
  if ([...worldGeography.mod3PackKeys].sort().join("\n") !== [...checkpoint.mod3PackKeys].sort().join("\n")) return false;
  for (const row of generationIdentities) {
    if (!row.identity) continue;
    if (row.identity.sourceSystem !== "worldgen45"
      || row.identity.resourceKind !== "worldGeography"
      || row.identity.resourceId !== geographyRef
      || row.identity.definitionHash !== provenance.worldGeographyDefinitionHash
      || row.identity.seed !== row.seed) return false;
  }
  return true;
}
