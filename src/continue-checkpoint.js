import { validLoadedIdentity } from "./worldgen45/mme-dependency-compatibility.js";
import { normalizeFloorGeneration } from "./floor-generation.js";
import { generationTypeKey, normalizeGenerationType } from "./generation-types.js";
import { stableStringify } from "./mods3/hash.js";
import { assertMod3PackKeys, MAX_MOD3_PACK_KEY_BYTES } from "./mods3/pack-identity.js";
import { normalizeRunLineage } from "./run-lineage.js";
import {
  isMMECheckpoint,
  normalizeMMEContinuationState,
  normalizeMMEIdentity,
  normalizeMMEProfileSnapshot,
  validateContinueCheckpointMMEIdentity
} from "./mme-identity.js";

export { validateContinueCheckpointMMEIdentity };

export const CHECKPOINT_VERSION = 1;
export const CONTINUE_ENTRY_MODES = Object.freeze(["normal", "blockdim"]);

function cloneValue(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function safeInteger(value, fallback, minimum = Number.MIN_SAFE_INTEGER, maximum = Number.MAX_SAFE_INTEGER) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.floor(numeric)));
}

function optionalString(value, maximum = 512) {
  return typeof value === "string" && value.length > 0 && value.length <= maximum ? value : null;
}

function sameGenerationType(left, right) {
  return !left || !right || (left.kind === right.kind && left.id === right.id);
}

export function normalizeGenerationIdentity(value) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (value.sourceSystem !== "worldgen45") return null;
  const schemaVersion = Object.hasOwn(value, "schemaVersion") ? value.schemaVersion : 1;
  if (schemaVersion !== 1) return null;
  const generationType = normalizeGenerationType(value.generationType);
  const resourceKind = optionalString(value.resourceKind, 64);
  const resourceId = optionalString(value.resourceId, 512);
  if (!generationType || !resourceKind || !resourceId) return null;
  const rawSeed = value.seed === undefined || value.seed === null ? null : Number(value.seed);
  if (rawSeed !== null && (!Number.isFinite(rawSeed) || !Number.isInteger(rawSeed) || rawSeed < 0 || rawSeed > 0xffffffff)) return null;
  const seed = rawSeed === null ? null : rawSeed >>> 0;
  return {
    schemaVersion,
    sourceSystem: "worldgen45",
    generationType,
    resourceKind,
    resourceId,
    sourcePackId: optionalString(value.sourcePackId, 128),
    sourcePackKey: optionalString(value.sourcePackKey, MAX_MOD3_PACK_KEY_BYTES),
    sourcePackVersion: optionalString(value.sourcePackVersion, MAX_MOD3_PACK_KEY_BYTES),
    packId: optionalString(value.packId, 128),
    packKey: optionalString(value.packKey, MAX_MOD3_PACK_KEY_BYTES),
    packVersion: optionalString(value.packVersion, MAX_MOD3_PACK_KEY_BYTES),
    resourceVersion: optionalString(value.resourceVersion, MAX_MOD3_PACK_KEY_BYTES),
    definitionHash: optionalString(value.definitionHash, 512),
    ...(seed === null ? {} : { seed }),
    ...(Object.hasOwn(value, "parameters") ? { parameters: cloneValue(value.parameters) } : {})
  };
}

export function cloneContinueCheckpoint(checkpoint) {
  return cloneValue(checkpoint ?? null);
}

export function normalizeContinueCheckpoint(
  value,
  { worlds = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "X"], maxDungeon = 10,
    onInvalidPackKeys } = {}
) {
  if (!value || typeof value !== "object") return null;
  // Versionless checkpoints predate the envelope. Keep their shape intact
  // while reading: old hybrid integrity seals cover the original document.
  const hasVersion = Object.hasOwn(value, "checkpointVersion");
  if (hasVersion && value.checkpointVersion !== CHECKPOINT_VERSION) return null;
  if (!CONTINUE_ENTRY_MODES.includes(value.entryMode)) return null;

  let mod3PackKeys;
  try {
    mod3PackKeys = [...assertMod3PackKeys(value.mod3PackKeys ?? [], "$checkpoint.mod3PackKeys")];
    for (const [geography, path] of [[value.worldGeography, "$checkpoint.worldGeography"],
      [value.runConfig?.worldGeography, "$checkpoint.runConfig.worldGeography"]]) {
      if (geography?.mod3PackKeys != null) assertMod3PackKeys(geography.mod3PackKeys, `${path}.mod3PackKeys`);
    }
  } catch (error) {
    onInvalidPackKeys?.(error);
    return null;
  }

  const world = worlds.includes(value.world) ? value.world : "A";
  const blockDim = value.entryMode === "blockdim" && value.blockDim && typeof value.blockDim === "object"
    ? {
      nested: safeInteger(value.blockDim.nested, 1, 1),
      dimensionIndex: safeInteger(value.blockDim.dimensionIndex, 0, 0),
      block1Index: safeInteger(value.blockDim.block1Index, 0, 0),
      block2Index: safeInteger(value.blockDim.block2Index, 0, 0),
      block3Index: safeInteger(value.blockDim.block3Index, 0, 0)
    }
    : null;
  const generationIdentity = normalizeGenerationIdentity(value.generationIdentity);
  const activeDungeonGenerationIdentity = normalizeGenerationIdentity(value.activeDungeonGenerationIdentity);
  const floorGenerationIdentity = normalizeGenerationIdentity(value.floorGenerationIdentity);
  if ((value.generationIdentity !== undefined && value.generationIdentity !== null && !generationIdentity)
    || (value.activeDungeonGenerationIdentity !== undefined && value.activeDungeonGenerationIdentity !== null && !activeDungeonGenerationIdentity)
    || (value.floorGenerationIdentity !== undefined && value.floorGenerationIdentity !== null && !floorGenerationIdentity)) return null;
  const generationType = normalizeGenerationType(value.generationType || value.generatorId)
    || generationIdentity?.generationType
    || null;
  const activeDungeonGenerationType = normalizeGenerationType(value.activeDungeonGenerationType || value.activeDungeonGeneratorId)
    || activeDungeonGenerationIdentity?.generationType
    || null;
  const floorGenerationType = normalizeGenerationType(value.floorGenerationType || value.floorGeneratorId)
    || floorGenerationIdentity?.generationType
    || null;
  if (!sameGenerationType(generationType, generationIdentity?.generationType)
    || !sameGenerationType(activeDungeonGenerationType, activeDungeonGenerationIdentity?.generationType)
    || !sameGenerationType(floorGenerationType, floorGenerationIdentity?.generationType)) return null;
  const topLevelWorldGeography = value.worldGeography !== undefined
    ? cloneValue(value.worldGeography)
    : undefined;
  const legacyRunConfigWorldGeography = value.runConfig?.worldGeography !== undefined
    ? cloneValue(value.runConfig.worldGeography)
    : undefined;
  if (topLevelWorldGeography !== undefined && legacyRunConfigWorldGeography !== undefined
    && stableStringify(topLevelWorldGeography) !== stableStringify(legacyRunConfigWorldGeography)) {
    return null;
  }
  const worldGeography = topLevelWorldGeography !== undefined
    ? topLevelWorldGeography
    : legacyRunConfigWorldGeography;
  const mmeCheckpoint = isMMECheckpoint(value);
  const mmeProfile = mmeCheckpoint
    ? normalizeMMEProfileSnapshot(value.mmeProfile || value.runConfig?.mmeProfile)
    : null;
  const mmeIdentity = mmeCheckpoint ? normalizeMMEIdentity(value.mmeIdentity) : null;
  const mmeContinuation = mmeCheckpoint && mmeProfile
    ? normalizeMMEContinuationState(value.mmeContinuation, mmeProfile)
    : null;
  if (mmeCheckpoint && (!mmeProfile || !mmeIdentity || !mmeContinuation)) return null;
  const runLineage = normalizeRunLineage(value.runLineage);
  if (mmeCheckpoint && (value.world !== world || !Number.isSafeInteger(value.dungeon) || value.dungeon < 1 || value.dungeon > maxDungeon
    || !Number.isSafeInteger(value.floor) || value.floor < 1 || !Number.isSafeInteger(value.seed)
    || (value.runLineage != null && !runLineage))) return null;

  const rawRunConfig = value.runConfig;
  let floorGeneration;
  if (rawRunConfig != null && Object.hasOwn(rawRunConfig, "floorGeneration")) {
    if (typeof rawRunConfig !== "object" || Array.isArray(rawRunConfig)) return null;
    floorGeneration = normalizeFloorGeneration(rawRunConfig.floorGeneration);
    const floorType = floorGenerationType || activeDungeonGenerationType || generationType;
    if (!floorGeneration || rawRunConfig.pendingFloorGeneration === true
      || floorGeneration.scope.generationKey !== generationTypeKey(floorType)
      || floorGeneration.scope.floor !== value.floor || floorGeneration.scope.seed !== value.seed
      || (runLineage && (runLineage.visit?.id ?? null) !== (floorGeneration.scope.visitId ?? null))) return null;
  }
  const runConfig = cloneValue(rawRunConfig);
  const hasRunConfigObject = runConfig && typeof runConfig === "object" && !Array.isArray(runConfig);
  if (floorGeneration && !hasRunConfigObject) return null;
  if (hasRunConfigObject) {
    delete runConfig.worldGeography;
    delete runConfig.mmeProfile;
    delete runConfig.mmeLoadedIdentity;
    if (floorGeneration) runConfig.floorGeneration = floorGeneration;
  }

  if (value.mmeLoadedIdentity !== undefined && (!mmeCheckpoint || !validLoadedIdentity(value.mmeLoadedIdentity))) return null;
  const checkpoint = {
    ...(hasVersion ? { checkpointVersion: CHECKPOINT_VERSION } : {}),
    ...(mmeCheckpoint && value.mmeLoadedIdentity ? { mmeLoadedIdentity: cloneValue(value.mmeLoadedIdentity) } : {}),
    entryMode: value.entryMode,
    explorationMode: typeof value.explorationMode === "boolean" ? value.explorationMode : false,
    world,
    dungeon: safeInteger(value.dungeon, 1, 1, maxDungeon),
    floor: safeInteger(value.floor, 1, 1),
    seed: safeInteger(value.seed, 1),
    generationType,
    activeDungeonGenerationType,
    floorGenerationType,
    ...(generationIdentity ? { generationIdentity } : {}),
    ...(activeDungeonGenerationIdentity ? { activeDungeonGenerationIdentity } : {}),
    ...(floorGenerationIdentity ? { floorGenerationIdentity } : {}),
    generatorId: typeof value.generatorId === "string" ? value.generatorId : null,
    activeDungeonGeneratorId: typeof value.activeDungeonGeneratorId === "string"
      ? value.activeDungeonGeneratorId
      : null,
    floorGeneratorId: typeof value.floorGeneratorId === "string" ? value.floorGeneratorId : null,
    mod3PackKeys,
    // Runtime hashes may include seed/appearance suffixes separated by dots
    // (for example `<resolved>.<seed>.core-...`). Preserve that established
    // format without accepting whitespace or path-like punctuation.
    modSetHash: typeof value.modSetHash === "string" && /^[0-9a-z.-]{8,512}$/i.test(value.modSetHash)
      ? value.modSetHash.toLowerCase()
      : null,
    runConfig,
    blockDim,
    ...(worldGeography === undefined ? {} : { worldGeography }),
    ...(mmeCheckpoint ? { mmeIdentity, mmeProfile, mmeContinuation } : {}),
    // Checkpoints written before the run lineage contract have no lineage.
    ...(runLineage ? { runLineage } : {})
  };
  if (!validateContinueCheckpointMMEIdentity(checkpoint)) return null;
  return checkpoint;
}

export function validateContinueCheckpointWorldgen45Identities(checkpoint, {
  resolveEntry,
  matchesIdentity
} = {}) {
  if (!checkpoint || typeof checkpoint !== "object"
    || typeof resolveEntry !== "function" || typeof matchesIdentity !== "function") return false;

  const identities = [
    { identity: checkpoint.generationIdentity, seed: checkpoint.seed },
    { identity: checkpoint.activeDungeonGenerationIdentity, seed: checkpoint.seed },
    { identity: checkpoint.floorGenerationIdentity, seed: checkpoint.floorGenerationIdentity?.seed }
  ];
  for (const { identity, seed } of identities) {
    if (identity?.sourceSystem !== "worldgen45") continue;
    const entry = resolveEntry(identity.generationType);
    if (!entry) return false;
    const context = { parameters: entry.parameters || {} };
    if (seed !== undefined) context.seed = seed;
    if (!matchesIdentity(identity, entry, context)) return false;
  }
  return true;
}
