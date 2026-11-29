// R1 outer Mugen session. The inner session is the existing normal finite Host;
// this document never changes the old special progression or its save slot.
import { canonicalMMESerialize, mmeSha256Hex } from './worldgen45/mme-contract.js';
import { normalizeContinueCheckpoint, validateContinueCheckpointMMEIdentity } from './continue-checkpoint.js';
import { legacyRandomGameplayCandidates } from './generation-types.js';
import { MME_SELECTOR_VERSION, hashWorldCandidates, selectWorldCandidate } from './mme-selector.js';

export const MME_HYBRID_SCHEMA = 'mme-mugen-hybrid-v1';
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));
const integer = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => integer(value) && value > 0;
const same = (a, b) => canonicalMMESerialize(a) === canonicalMMESerialize(b);
export function hybridError(code, message) { return Object.assign(new Error(message), { code }); }
function requireThat(condition, code, message) { if (!condition) throw hybridError(code, message); }
const oneFloor = Object.freeze({ schemaVersion: 'mme-run-lifecycle-v1', firstFloor: 1, lastFloor: 1,
  onTerminal: 'existing-clear-behavior', unsupportedFloor: 'reject', derivedFrom: 'hybrid-single-floor-v1' });

export function buildHybridCandidates(mmeWorlds, gameplayCatalog) {
  const mme = mmeWorlds.map(row => ({ ...clone(row), worldKind: 'mme' }));
  // This is a projection into the NEW selector only. The old candidate arrays,
  // order and RNG consumer are never modified.
  const legacy = legacyRandomGameplayCandidates(gameplayCatalog).map(entry => ({
    logicalWorldId: `legacy:${entry.kind || 'generator'}:${entry.id}`,
    worldKind: 'legacy', category: 'LEGACY', geographyFamily: 'legacy', costTier: 'light', rarityWeight: 1,
    requiredPackIds: entry.sourcePackId ? [entry.sourcePackId] : [],
    generationType: { kind: entry.kind || 'generator', id: entry.id }, runLifecycle: { ...oneFloor },
    name: entry.name || entry.id
  }));
  return [...mme, ...legacy];
}

export function hybridCatalogHash(candidates) { return hashWorldCandidates(candidates); }
export function availableHybridPackIds(packs, gameplayCatalog = []) {
  // Runtime Map keys are id@version, while selector dependencies are pack IDs.
  return [...new Set([...packs.values()].map(pack => pack.id).concat(
    buildHybridCandidates([], gameplayCatalog).flatMap(row => row.requiredPackIds)))].sort();
}

export function drawHybridSelection({ candidates, catalogHash, seed, drawIndex, selectionPackIds }) {
  requireThat(hybridCatalogHash(candidates) === catalogHash, 'E_HYBRID_CATALOG', 'Hybrid candidate catalog hash differs');
  const result = selectWorldCandidate({ candidates, catalogHash, entryPoint: 'mugen-hybrid', seed, drawIndex,
    availablePackIds: selectionPackIds, allowedCostTiers: ['light', 'medium'] });
  if (!result.ok) throw hybridError(result.code, result.reason);
  return result;
}

// DRAFT is intentionally not a save document. Only a ready Host checkpoint
// can turn it into an ACTIVE transaction snapshot.
export function beginHybridSession(selection, { selectionPackIds, previous = null } = {}) {
  requireThat(selection?.ok && selection.selectorVersion === MME_SELECTOR_VERSION, 'E_HYBRID_SELECTOR', 'Invalid selector result');
  requireThat(!previous || previous.phase === 'CLEARED', 'E_HYBRID_CLEAR_REQUIRED', 'An uncleared World cannot draw another World');
  requireThat(selection.drawIndex === (previous?.nextDrawIndex ?? 0), 'E_HYBRID_DRAW', 'Draw index is not the committed next draw');
  requireThat(Number.isSafeInteger(selection.drawIndex + 1), 'E_HYBRID_DRAW', 'Next draw index would overflow');
  if (previous) requireThat(selection.seed === previous.seed && selection.catalogHash === previous.catalogHash,
    'E_HYBRID_SELECTOR', 'Next draw changed the saved selector identity');
  const selected = clone(selection.selected), lifecycle = selected.runLifecycle;
  requireThat(lifecycle?.firstFloor === 1 && Number.isSafeInteger(lifecycle.lastFloor) && lifecycle.lastFloor >= 1,
    'E_HYBRID_DEPTH', 'World has no finite Depth contract');
  const sessionId = hash({ selectorVersion: selection.selectorVersion, catalogHash: selection.catalogHash,
    seed: selection.seed, drawIndex: selection.drawIndex, logicalWorldId: selected.logicalWorldId });
  return { schemaVersion: MME_HYBRID_SCHEMA, selectorVersion: selection.selectorVersion, catalogHash: selection.catalogHash,
    seed: selection.seed, nextDrawIndex: selection.drawIndex + 1,
    selectionPackIds: [...new Set(selectionPackIds || previous?.selectionPackIds || [])].sort(),
    outerFloor: previous ? previous.outerFloor + 1 : 1, completedWorlds: previous?.completedWorlds ?? 0, phase: 'DRAFT',
    current: { drawIndex: selection.drawIndex, logicalWorldId: selected.logicalWorldId, selected, sessionId,
      worldSeed: Number.parseInt(hash({ sessionId, role: 'inner-world-seed' }).slice(0, 8), 16), floor: 1, checkpoint: null },
    clearReceipt: null, previousClearReceiptId: previous?.clearReceipt?.receiptId ?? null };
}

function seal(document) {
  const result = clone(document); delete result.integrity;
  return { ...result, integrity: hash(result) };
}

// outerFloor describes the published (or first draft) inner Floor. The Host
// can already be generating the next inner Floor before publication advances it.
export function hybridOuterFloorAt(session, innerFloor = session?.current?.floor) {
  const outerFloor = session?.outerFloor;
  if (!positive(outerFloor)) return null;
  const savedInnerFloor = session.current?.floor;
  if (savedInnerFloor == null && innerFloor == null) return outerFloor;
  if (!positive(savedInnerFloor) || !positive(innerFloor)) return null;
  if (session.current.visit && innerFloor !== savedInnerFloor) return null;
  const projected = outerFloor + (innerFloor - savedInnerFloor);
  return positive(projected) ? projected : null;
}

function checkpointFor(document, checkpoint) {
  const normalized = normalizeContinueCheckpoint(checkpoint), current = document.current;
  requireThat(normalized && normalized.entryMode === 'normal' && validateContinueCheckpointMMEIdentity(normalized),
    'E_HYBRID_DESCRIPTOR', 'The inner Host checkpoint is invalid');
  requireThat(Number.isSafeInteger(checkpoint?.floor) && checkpoint.floor === normalized.floor,
    'E_HYBRID_FLOOR', 'Invalid raw checkpoint Floor cannot be clamped during recovery');
  requireThat(normalized.floor >= 1 && normalized.floor <= current.selected.runLifecycle.lastFloor,
    'E_HYBRID_FLOOR', 'Saved inner Floor is outside the World Depth');
  if (current.selected.worldKind === 'mme') {
    requireThat(normalized.mmeIdentity?.logicalWorldId === current.logicalWorldId
      && normalized.mmeIdentity?.compiledDescriptorSha256 === current.selected.compiledDescriptorSha256
      && same(normalized.mmeProfile?.artifact?.descriptor?.bindings?.runLifecycle, current.selected.runLifecycle),
    'E_HYBRID_DESCRIPTOR', 'The checkpoint is not the selected compiled World');
  } else {
    requireThat(!normalized.mmeIdentity && same(normalized.floorGenerationType || normalized.generationType,
      current.selected.generationType), 'E_HYBRID_DESCRIPTOR', 'The checkpoint is not the selected single-Floor resource');
  }
  requireThat(normalized.seed === current.worldSeed, 'E_HYBRID_SEED', 'Inner World seed differs');
  const lineage = normalized.runLineage;
  requireThat(lineage && lineage.clearedReceiptId === null && lineage.rootSeed === current.worldSeed
    && lineage.world === normalized.world && lineage.dungeon === normalized.dungeon
    && (current.visit ? lineage.visit?.id === current.visit.id && lineage.visit.floor === current.floor : lineage.visit == null)
    && lineage.mode === (normalized.explorationMode ? 'exploration' : 'combat')
    && lineage.logicalWorldId === (normalized.mmeIdentity?.logicalWorldId ?? null)
    && lineage.compiledDescriptorSha256 === (normalized.mmeIdentity?.compiledDescriptorSha256 ?? null),
  'E_HYBRID_LINEAGE', 'Hybrid checkpoint requires its same uncleared inner run identity');
  return clone(normalized);
}

export function commitHybridFloor(document, checkpoint, modConfiguration = undefined) {
  requireThat(['DRAFT', 'ACTIVE'].includes(document?.phase), 'E_HYBRID_PHASE', 'Cannot publish a Floor after CLEAR');
  const normalized = checkpointFor(document, checkpoint), previousFloor = document.current.floor;
  requireThat(normalized.floor === previousFloor || (document.phase === 'ACTIVE' && !document.current.visit && normalized.floor === previousFloor + 1),
    'E_HYBRID_FLOOR', 'Inner Floor publication skipped or rewound a Floor');
  if (document.current.checkpoint) requireThat(normalized.runLineage.runId === document.current.checkpoint.runLineage.runId
    && normalized.runLineage.nativeRunId === document.current.checkpoint.runLineage.nativeRunId,
  'E_HYBRID_LINEAGE', 'Floor publication cannot replace the inner run');
  const outerFloor = hybridOuterFloorAt(document, normalized.floor);
  requireThat(outerFloor !== null, 'E_HYBRID_FLOOR', 'Cumulative Floor is outside the supported range');
  return seal({ ...document, ...(modConfiguration ? { modConfiguration } : {}), phase: 'ACTIVE', outerFloor,
    current: { ...document.current, floor: normalized.floor, checkpoint: normalized } });
}

export function commitHybridClear(document, receipt) {
  requireThat(document?.phase === 'ACTIVE', 'E_HYBRID_CLEAR_REPLAY', 'This World has already cleared');
  const current = document.current, checkpoint = current.checkpoint;
  requireThat(!current.visit && current.floor === current.selected.runLifecycle.lastFloor, 'E_HYBRID_TERMINAL', 'A nonterminal Floor cannot clear');
  requireThat(receipt?.receiptId && receipt.runId === checkpoint?.runLineage?.runId
    && receipt.nativeRunId === checkpoint.runLineage.nativeRunId
    && receipt.terminalFloor === current.floor && receipt.rootSeed === current.worldSeed,
  'E_HYBRID_CLEAR_RECEIPT', 'CLEAR is not the inner Host terminal receipt');
  requireThat((receipt.logicalWorldId ?? null) === (checkpoint.mmeIdentity?.logicalWorldId ?? null),
    'E_HYBRID_CLEAR_RECEIPT', 'CLEAR World identity differs');
  return seal({ ...document, phase: 'CLEARED', completedWorlds: document.completedWorlds + 1, clearReceipt: clone(receipt) });
}

export function validateHybridSave(value, { candidates, catalogHash, availablePackIds, structuralOnly = false } = {}) {
  requireThat(value?.schemaVersion === MME_HYBRID_SCHEMA, 'E_HYBRID_VERSION', 'Unsupported hybrid save version');
  const body = clone(value); delete body.integrity;
  requireThat(typeof value.integrity === 'string' && hash(body) === value.integrity,
    'E_HYBRID_INTEGRITY', 'Hybrid save integrity differs; original save is retained');
  requireThat(value.selectorVersion === MME_SELECTOR_VERSION && /^[a-f0-9]{64}$/u.test(value.catalogHash)
    && (structuralOnly || (value.catalogHash === catalogHash && hybridCatalogHash(candidates) === catalogHash)),
  'E_HYBRID_CATALOG', 'Saved hybrid selector/catalog is unavailable');
  requireThat(integer(value.seed) && value.seed <= 0xffffffff && integer(value.nextDrawIndex) && value.nextDrawIndex > 0
    && integer(value.outerFloor) && value.outerFloor > 0 && integer(value.completedWorlds)
    && ['ACTIVE', 'CLEARED'].includes(value.phase) && Array.isArray(value.selectionPackIds)
    && value.selectionPackIds.every(id => typeof id === 'string'), 'E_HYBRID_STATE', 'Malformed outer hybrid progress');
  const current = value.current;
  requireThat(current && integer(current.drawIndex) && current.drawIndex + 1 === value.nextDrawIndex
    && current.logicalWorldId === current.selected?.logicalWorldId && Number.isSafeInteger(current.floor)
    && current.floor >= 1 && current.floor <= current.selected?.runLifecycle?.lastFloor,
    'E_HYBRID_FLOOR', 'Saved inner Floor/draw index is invalid');
  requireThat(['mme', 'legacy'].includes(current.selected.worldKind)
    && typeof current.logicalWorldId === 'string' && current.logicalWorldId
    && current.selected.runLifecycle?.firstFloor === 1
    && Number.isSafeInteger(current.selected.runLifecycle.lastFloor)
    && Array.isArray(current.selected.requiredPackIds)
    && current.selected.requiredPackIds.every(id => typeof id === 'string'),
  'E_HYBRID_STATE', 'Malformed saved World selection');
  if (!structuralOnly) {
    const expected = drawHybridSelection({ candidates, catalogHash, seed: value.seed, drawIndex: current.drawIndex,
      selectionPackIds: value.selectionPackIds });
    requireThat(same(expected.selected, current.selected), 'E_HYBRID_DRAW', 'Saved selection does not match its deterministic draw');
  }
  const expectedSession = hash({ selectorVersion: value.selectorVersion, catalogHash: value.catalogHash, seed: value.seed,
    drawIndex: current.drawIndex, logicalWorldId: current.logicalWorldId });
  requireThat(current.sessionId === expectedSession
    && current.worldSeed === Number.parseInt(hash({ sessionId: expectedSession, role: 'inner-world-seed' }).slice(0, 8), 16),
  'E_HYBRID_SESSION', 'Saved inner session identity differs');
  const available = new Set(availablePackIds || []);
  const missing = (current.selected.requiredPackIds || []).filter(id => !available.has(id));
  requireThat(structuralOnly || !missing.length, 'E_HYBRID_PACK_MISSING', `Saved World requires missing packs: ${missing.join(', ')}`);
  const checkpoint = checkpointFor(value, current.checkpoint);
  requireThat(checkpoint.floor === current.floor, 'E_HYBRID_FLOOR', 'Checkpoint and outer state disagree');
  requireThat(value.completedWorlds === current.drawIndex + (value.phase === 'CLEARED' ? 1 : 0),
    'E_HYBRID_DRAW', 'Completed World count differs from committed draws');
  if (value.phase === 'CLEARED') {
    const replay = { ...clone(value), phase: 'ACTIVE', completedWorlds: value.completedWorlds - 1, clearReceipt: null };
    commitHybridClear(replay, value.clearReceipt);
  } else requireThat(value.clearReceipt === null, 'E_HYBRID_CLEAR_RECEIPT', 'Active World already has a CLEAR');
  return clone(value);
}
