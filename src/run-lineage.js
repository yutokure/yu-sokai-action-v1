// MEX-11.8 run identity and clear history. A run lineage names one normal
// run (one dungeon: Floor 1 to its terminal) across checkpoint continues; a
// ClearReceipt records that run's terminal exactly once. Receipts live in their
// own append-only store and are never rewritten by a later run's checkpoint.
import { canonicalMMESerialize, mmeSha256Hex } from "./worldgen45/mme-contract.js";

export const RUN_LINEAGE_SCHEMA = "mme-run-lineage-v1";
export const CLEAR_HISTORY_LIMIT = 512;
const LINEAGE_KEYS = ["schemaVersion", "runId", "nativeRunId", "runSerial", "continueSerial", "rootSeed", "mode", "world", "dungeon",
  "logicalWorldId", "compiledDescriptorSha256", "packageSha256", "origin", "floors", "clearedReceiptId", "visit"];
const plain = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export function randomToken() {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export function mmePackageSha256({ packKeys = [], modSetHash = null } = {}) {
  return mmeSha256Hex(canonicalMMESerialize({ packKeys: [...packKeys].sort(), modSetHash: modSetHash ? String(modSetHash).split(".")[0] : null }));
}

export function createRunLineage({ profileNonce, runSerial, hostSessionId, rootSeed, mode, world, dungeon, mme = null, origin = "new-run", visit = null }) {
  const runId = `${profileNonce}:${runSerial}`;
  return {
    schemaVersion: RUN_LINEAGE_SCHEMA, runId, nativeRunId: `${runId}:${hostSessionId}`, runSerial, continueSerial: 0,
    rootSeed, mode, world, dungeon,
    logicalWorldId: mme?.logicalWorldId ?? null, compiledDescriptorSha256: mme?.compiledDescriptorSha256 ?? null, packageSha256: mme?.packageSha256 ?? null,
    origin, floors: [], clearedReceiptId: null, ...(visit ? { visit: { id: visit.id, floor: visit.floor } } : {})
  };
}

export function normalizeRunLineage(value) {
  if (!plain(value) || value.schemaVersion !== RUN_LINEAGE_SCHEMA || Object.keys(value).some(key => !LINEAGE_KEYS.includes(key))) return null;
  if (typeof value.runId !== "string" || typeof value.nativeRunId !== "string" || !value.nativeRunId.startsWith(`${value.runId}:`)
    || !Number.isSafeInteger(value.runSerial) || value.runSerial < 1 || !Number.isSafeInteger(value.continueSerial) || value.continueSerial < 0
    || !Number.isSafeInteger(value.rootSeed) || !["exploration", "combat"].includes(value.mode) || typeof value.world !== "string"
    || !Number.isSafeInteger(value.dungeon) || (value.visit && (!/^[a-f0-9]{64}$/.test(value.visit.id)
      || !Number.isSafeInteger(value.visit.floor) || value.visit.floor < 1)) || !Array.isArray(value.floors) || value.floors.length > 64) return null;
  return JSON.parse(JSON.stringify(value));
}

// A supported continue keeps the run identity and native run id; the
// continue serial is the witnessed restore event.
export function continuedRunLineage(lineage) {
  return { ...JSON.parse(JSON.stringify(lineage)), continueSerial: lineage.continueSerial + 1, origin: "continue" };
}

export function mergeClearReceipts(stored, incoming) {
  const byId = new Map();
  for (const receipt of [...(Array.isArray(stored) ? stored : []), ...(Array.isArray(incoming) ? incoming : [])]) {
    if (plain(receipt) && typeof receipt.receiptId === "string" && !byId.has(receipt.receiptId)) byId.set(receipt.receiptId, receipt);
  }
  return [...byId.values()]
    .sort((left, right) => String(left.runtimeCommittedAt).localeCompare(String(right.runtimeCommittedAt)) || left.receiptId.localeCompare(right.receiptId))
    .slice(-CLEAR_HISTORY_LIMIT);
}
