import { normalizeContinueCheckpoint } from "./continue-checkpoint.js";
import { canonicalMMESerialize, mmeSha256Hex } from "./worldgen45/mme-contract.js";

export const CURRENT_PLAYABLE_CHECKPOINT_SCHEMA = "current-playable-v1";
const PIN_KEYS = ["schemaVersion", "logicalWorldId", "compiledDescriptorSha256", "provenanceSha256", "artifactSource", "abi", "packs"];

function checkpointError(code, message) {
  return Object.assign(new Error(message), { code });
}

function verifyCheckpoint(pin, rawCheckpoint) {
  const checkpoint = normalizeContinueCheckpoint(rawCheckpoint);
  const lineage = checkpoint?.runLineage;
  const receipt = lineage?.floors.at(-1);
  const identity = checkpoint?.mmeIdentity;
  if (pin?.schemaVersion !== CURRENT_PLAYABLE_CHECKPOINT_SCHEMA
    || Object.keys(pin).length !== PIN_KEYS.length
    || PIN_KEYS.some(key => !Object.hasOwn(pin, key))
    || !pin.artifactSource || !pin.abi || !Array.isArray(pin.packs)
    || !identity || checkpoint.entryMode !== "normal"
    || checkpoint.floor !== rawCheckpoint.floor || checkpoint.seed !== rawCheckpoint.seed
    || identity.logicalWorldId !== pin.logicalWorldId
    || identity.compiledDescriptorSha256 !== pin.compiledDescriptorSha256
    || mmeSha256Hex(canonicalMMESerialize(checkpoint.mmeProfile.artifact.provenance)) !== pin.provenanceSha256
    || !receipt || lineage.clearedReceiptId !== null
    || lineage.logicalWorldId !== identity.logicalWorldId
    || lineage.compiledDescriptorSha256 !== identity.compiledDescriptorSha256
    || lineage.world !== checkpoint.world || lineage.dungeon !== checkpoint.dungeon
    || lineage.rootSeed !== checkpoint.seed
    || receipt.runId !== lineage.runId || receipt.nativeRunId !== lineage.nativeRunId
    || receipt.rootSeed !== lineage.rootSeed || receipt.floor !== checkpoint.floor
    || receipt.logicalWorldId !== pin.logicalWorldId
    || receipt.compiledDescriptorSha256 !== pin.compiledDescriptorSha256
    || receipt.packageSha256 !== lineage.packageSha256) {
    throw checkpointError("SAVED_ARTIFACT_UNAVAILABLE", "Saved current playable checkpoint does not match its World, Floor, or run identity");
  }
  return checkpoint;
}

// Display the saved World only when its pin, Floor receipt and checkpoint agree.
// Starting the adventure still verifies the active runtime artifact on resume.
export function currentPlayableCheckpointWorldId(saved) {
  if (saved?.schemaVersion !== CURRENT_PLAYABLE_CHECKPOINT_SCHEMA) return null;
  try {
    return verifyCheckpoint(saved.pin, saved.checkpoint).mmeIdentity.logicalWorldId;
  } catch {
    return null;
  }
}

export function createCurrentPlayableCheckpoint(pin, checkpoint) {
  const normalized = verifyCheckpoint(pin, checkpoint);
  return {
    schemaVersion: CURRENT_PLAYABLE_CHECKPOINT_SCHEMA,
    pin: JSON.parse(canonicalMMESerialize(pin)),
    checkpoint: normalized
  };
}

export function resumeCurrentPlayableCheckpoint(saved, resolve) {
  if (saved?.schemaVersion !== CURRENT_PLAYABLE_CHECKPOINT_SCHEMA) {
    throw checkpointError("SAVED_ARTIFACT_UNAVAILABLE", "Unsupported current playable checkpoint schema");
  }
  const checkpoint = verifyCheckpoint(saved.pin, saved.checkpoint);
  const selection = resolve(saved.pin, checkpoint);
  const resolvedPin = selection?.currentPlayablePin;
  if (!resolvedPin || canonicalMMESerialize(saved.pin) !== canonicalMMESerialize(resolvedPin)
    || selection.mmeProfile?.selectionPlan?.seed !== checkpoint.seed
    || canonicalMMESerialize(selection.mmeProfile) !== canonicalMMESerialize(checkpoint.mmeProfile)) {
    throw checkpointError("SAVED_ARTIFACT_UNAVAILABLE", "The saved playable does not match the authenticated artifact and selection");
  }
  return { pin: resolvedPin, checkpoint, selection };
}
