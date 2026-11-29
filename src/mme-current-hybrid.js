import { createCurrentPlayableCheckpoint } from './mme-current-checkpoint.js';
import { MME_HYBRID_SCHEMA, commitHybridClear, commitHybridFloor, hybridError, validateHybridSave } from './mme-hybrid.js';
import { CURRENT_POOL_SELECTOR_VERSION, LEGACY_POOL_SELECTOR_VERSION, MUGEN_SELECTION_FAMILIES,
  isPlayableVisitFloor, isPlayableVisitLifecycle } from './mme-current-pool.js';
import { SPECIAL_DUNGEON_FLOOR_SEED_STEP } from './special-dungeons.js';
import { canonicalMMESerialize, mmeSha256Hex } from './worldgen45/mme-contract.js';
import { normalizeGenerationType } from './generation-types.js';
import { normalizeModConfiguration } from './mods3/mod-configuration.js';
import { CLEAR_RECEIPT_SCHEMA } from './worldgen45/mme-floor-lifecycle.js';

export const CURRENT_HYBRID_SCHEMA = 'mme-current-mugen-v1';
export const MUGEN_VISIT_POLICY = 'mugen-single-floor-v1';
export const MUGEN_PROGRESS_SCHEMA = 'mugen-progress-v1';
export const LEGACY_SPECIAL_CLEAR_SCHEMA = 'mme-legacy-special-clear-v1';
const sourceGroups = ['LEGACY', 'WG45', 'MME'];
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const uint = value => Number.isSafeInteger(value) && value >= 0;
const seed = value => uint(value) && value <= 0xffffffff;
const positive = value => uint(value) && value > 0;
const present = value => typeof value === 'string' && value.length > 0;
const clone = value => JSON.parse(canonicalMMESerialize(value));

function requireThat(condition, code, message) {
  if (!condition) throw hybridError(code, message);
}

function verifyIntegrity({ integrity, ...body }) {
  requireThat(isHash(integrity) && hash(body) === integrity,
    'E_HYBRID_INTEGRITY', 'Saved Mugen integrity differs');
}

function verifyReceipt(receipt) {
  const { receiptId, ...body } = receipt || {};
  requireThat(body.schemaVersion === CLEAR_RECEIPT_SCHEMA && isHash(receiptId) && receiptId === hash(body)
    && present(body.runId) && present(body.nativeRunId) && body.nativeRunId.startsWith(`${body.runId}:`),
  'E_HYBRID_CLEAR_RECEIPT', 'The terminal Host receipt is invalid');
}

export function validateLegacySpecialClear(document) {
  requireThat(document?.schemaVersion === LEGACY_SPECIAL_CLEAR_SCHEMA, 'E_HYBRID_VERSION', 'Invalid legacy special boundary version');
  verifyIntegrity(document);
  verifyReceipt(document.clearReceipt);
  requireThat(document.phase === 'CLEARED' && document.seed === document.rootSeed && seed(document.rootSeed)
    && positive(document.outerFloor) && document.nextDrawIndex === 0 && document.completedWorlds === 0
    && document.clearReceipt.logicalWorldId === null && document.clearReceipt.compiledDescriptorSha256 === null
    && document.clearReceipt.terminalFloor === document.outerFloor
    && document.clearReceipt.rootSeed === document.rootSeed + document.outerFloor * SPECIAL_DUNGEON_FLOOR_SEED_STEP,
  'E_HYBRID_CLEAR_RECEIPT', 'The legacy receipt does not identify the saved special Floor');
  return clone(document);
}

export function createLegacySpecialClear({ rootSeed, outerFloor, receipt }) {
  verifyReceipt(receipt);
  const body = { schemaVersion: LEGACY_SPECIAL_CLEAR_SCHEMA, phase: 'CLEARED', seed: rootSeed, rootSeed,
    outerFloor, nextDrawIndex: 0, completedWorlds: 0, clearReceipt: clone(receipt) };
  return validateLegacySpecialClear({ ...body, integrity: hash(body) });
}

function sessionIdentity({ selectorVersion, poolHash, rootSeed, poolEpoch, replacementEpoch }, { drawIndex, candidateId, sourceGroup, worldSeed }) {
  return hash({ selectorVersion, poolHash, rootSeed, poolEpoch, drawIndex, candidateId, sourceGroup, worldSeed,
    ...(replacementEpoch ? { replacementEpoch } : {}) });
}

function visitIdentity(document, current) {
  return hash({ policy: MUGEN_VISIT_POLICY, sessionId: sessionIdentity(document, current), floor: current.floor,
    selectionFamily: current.visit.selectionFamily });
}

function verifyVisit(document, current) {
  const expected = current.selected.runLifecycle;
  requireThat(current.visit?.policy === MUGEN_VISIT_POLICY && MUGEN_SELECTION_FAMILIES.includes(current.visit.selectionFamily)
    && current.visit.id === visitIdentity(document, current)
    && isPlayableVisitFloor(expected, current.floor)
    && (current.sourceGroup === 'MME') === (current.visit.selectionFamily === 'mme'),
  'E_HYBRID_VISIT', 'Invalid one-Floor visit identity');
}

function seal(document) {
  const { integrity, ...body } = document;
  return clone({ ...body, integrity: hash(body) });
}

function verifyVisitReceipt(document) {
  const { receiptId, ...body } = document.visitReceipt ?? {};
  const current = document.current;
  requireThat(body.schemaVersion === 'mugen-visit-receipt-v1' && isHash(receiptId) && receiptId === hash(body)
    && body.visitId === (current.visit?.id ?? current.sessionId)
    && body.floor === current.floor && body.outerFloor === document.outerFloor
    && body.worldSeed === current.worldSeed && body.logicalWorldId === current.logicalWorldId
    && body.runId === current.checkpoint?.runLineage?.runId && present(body.transactionId),
  'E_HYBRID_VISIT', 'The visit completion does not identify the saved Floor');
}

export function completeMugenVisit(document, { transactionId, runId }) {
  requireThat(document?.phase === 'ACTIVE' && runId === document.current.checkpoint?.runLineage?.runId && present(transactionId),
    'E_HYBRID_VISIT', 'Visit owner is no longer active');
  const { current } = document;
  const body = { schemaVersion: 'mugen-visit-receipt-v1', visitId: current.visit?.id ?? current.sessionId,
    floor: current.floor, outerFloor: document.outerFloor, worldSeed: current.worldSeed, logicalWorldId: current.logicalWorldId,
    runId, transactionId };
  return seal({ ...document, phase: 'VISITED', visitReceipt: { ...body, receiptId: hash(body) },
    ...(current.visit ? { completedVisits: document.nextDrawIndex } : {}) });
}

export function restoreLegacyVisitedBoundary(document) {
  requireThat(document?.schemaVersion === MME_HYBRID_SCHEMA && document.phase === 'VISITED',
    'E_HYBRID_VERSION', 'Invalid legacy visit boundary');
  verifyIntegrity(document);
  verifyVisitReceipt(document);
  const { visitReceipt, ...body } = document;
  return seal({ ...body, phase: 'ACTIVE' });
}

function verifySelection(current) {
  const selection = current.selected;
  const mme = current.sourceGroup === 'MME';
  requireThat(sourceGroups.includes(current.sourceGroup) && present(current.candidateId)
    && present(current.logicalWorldId) && current.logicalWorldId === selection?.logicalWorldId
    && selection.worldKind === (mme ? 'mme' : 'legacy') && selection.generationType?.kind && selection.generationType.id
    && isPlayableVisitLifecycle(selection.runLifecycle)
    && (selection.biomeRef == null || current.candidateId === `biome:${selection.biomeRef}`)
    && (selection.legacyBounds == null || typeof selection.legacyBounds === 'boolean')
    && (!selection.legacyBounds || current.sourceGroup === 'LEGACY' && selection.generationType.kind === 'generator' && !selection.biomeRef),
  'E_HYBRID_DESCRIPTOR', 'Invalid Mugen Host selection');
  requireThat(mme
    ? current.candidateId === `mme:${current.logicalWorldId}` && current.entryPin === null
      && current.playablePin?.logicalWorldId === current.logicalWorldId
      && isHash(selection.compiledDescriptorSha256)
      && current.playablePin.compiledDescriptorSha256 === selection.compiledDescriptorSha256
    : current.logicalWorldId === current.candidateId && current.playablePin === null && current.entryPin,
  'E_HYBRID_DESCRIPTOR', 'The selected playable identity is not pinned');
}

function previousMigration(previous) {
  if (previous.schemaVersion === CURRENT_HYBRID_SCHEMA) {
    validateCurrentHybridSave(previous);
    return previous.migrationFrom;
  }
  if (previous.schemaVersion === LEGACY_SPECIAL_CLEAR_SCHEMA) {
    validateLegacySpecialClear(previous);
  } else {
    requireThat(previous.schemaVersion === MME_HYBRID_SCHEMA && previous.current?.checkpoint,
      'E_HYBRID_VERSION', 'Invalid previous hybrid save version');
    if (previous.phase === 'VISITED') restoreLegacyVisitedBoundary(previous);
    else {
      verifyIntegrity(previous);
      verifyReceipt(previous.clearReceipt);
      commitHybridClear({ ...previous, phase: 'ACTIVE', clearReceipt: null }, previous.clearReceipt);
    }
  }
  const sourceSlot = previous.schemaVersion === LEGACY_SPECIAL_CLEAR_SCHEMA ? 'special:mugen' : 'mmeHybrid';
  const migration = { sourceSlot, sourceFingerprint: previous.integrity, clearReceiptId: (previous.visitReceipt ?? previous.clearReceipt).receiptId,
    effectiveFromDraw: previous.nextDrawIndex, effectiveFromOuterFloor: previous.outerFloor + 1 };
  return { ...migration, idempotencyKey: hash(migration) };
}

export function beginCurrentHybrid(drawResult, { previous = null, legacySpecial = null } = {}) {
  return draftCurrentHybrid(drawResult, previous ?? legacySpecial, false, previous && legacySpecial);
}

export function validateMugenReplacementSource(document, format) {
  if (format === 'legacySpecial') {
    requireThat(seed(document?.seed) && positive(document.floor)
      && (document.generationType == null || normalizeGenerationType(document.generationType)), 'E_HYBRID_STATE', '旧ムゲンジゲンの階層またはシードが不正です');
    return { ...document, rootSeed: document.seed, outerFloor: document.floor, phase: 'ACTIVE',
      current: { drawIndex: 0, worldSeed: (document.seed + document.floor * SPECIAL_DUNGEON_FLOOR_SEED_STEP) >>> 0 } };
  }
  if (document?.schemaVersion === MME_HYBRID_SCHEMA) return validateHybridSave(document, { structuralOnly: true });
  return validateCurrentHybridSave(document);
}

// This boundary spends no draw and carries no executable references. Closed
// visits keep their completion boundary and advance on the next draw.
export function extractMugenProgress(document, format, owner) {
  const specialClear = document?.schemaVersion === LEGACY_SPECIAL_CLEAR_SCHEMA;
  requireThat(format !== 'legacySpecial' || specialClear || document?.schemaVersion == null,
    'E_HYBRID_VERSION', 'Unknown legacy special save version');
  const legacyVisited = document?.schemaVersion === MME_HYBRID_SCHEMA && document.phase === 'VISITED';
  const saved = specialClear ? validateLegacySpecialClear(document)
    : legacyVisited ? validateMugenReplacementSource(restoreLegacyVisitedBoundary(document), format)
    : validateMugenReplacementSource(document, format);
  const closed = ['CLEARED', 'VISITED'].includes(document.phase);
  const { rootSeed = saved.seed, outerFloor, poolEpoch = 0, replacementEpoch = 0, completedWorlds = 0 } = saved;
  const drawIndex = closed ? saved.nextDrawIndex : saved.current.drawIndex;
  const migrationFrom = saved.migrationFrom ?? (closed && saved.schemaVersion !== CURRENT_HYBRID_SCHEMA
    ? previousMigration(document) : null);
  return validateMugenProgress(seal({
    schemaVersion: MUGEN_PROGRESS_SCHEMA, owner, rootSeed, outerFloor, poolEpoch, replacementEpoch,
    completedWorlds, completedVisits: drawIndex, drawIndex, closed, migrationFrom,
    worldSeed: closed ? null : saved.current.worldSeed,
    previousClearReceiptId: document.clearReceipt?.receiptId ?? saved.previousClearReceiptId ?? null,
    previousVisitReceiptId: document.visitReceipt?.receiptId ?? saved.previousVisitReceiptId ?? null
  }), owner);
}

export function validateMugenProgress(document, owner) {
  requireThat(document?.schemaVersion === MUGEN_PROGRESS_SCHEMA, 'E_HYBRID_VERSION', 'Invalid Mugen progress version');
  verifyIntegrity(document);
  const { rootSeed, outerFloor, drawIndex, completedVisits, completedWorlds, closed, worldSeed, poolEpoch, replacementEpoch,
    previousVisitReceiptId, previousClearReceiptId, migrationFrom } = document;
  requireThat(['current', 'legacyHybrid', 'legacySpecial'].includes(owner) && document.owner === owner
    && seed(rootSeed) && positive(outerFloor) && uint(drawIndex) && positive(drawIndex + 1)
    && uint(poolEpoch) && uint(replacementEpoch) && positive(replacementEpoch + 1)
    && typeof closed === 'boolean' && (closed ? worldSeed === null && positive(outerFloor + 1) : seed(worldSeed))
    && outerFloor + Number(closed) > drawIndex && completedVisits === drawIndex
    && uint(completedWorlds) && completedWorlds <= drawIndex
    && [previousClearReceiptId, previousVisitReceiptId].every(id => id === null || isHash(id)),
  'E_HYBRID_STATE', 'Invalid Mugen progress');
  verifyMigration(migrationFrom, drawIndex, outerFloor + Number(closed));
  requireThat(!migrationFrom || Object.keys(migrationFrom).length === 6,
    'E_HYBRID_STATE', 'Unknown Mugen migration fields');
  return clone(document);
}

// Adapt only in memory to the existing draw interface.
export function mugenProgressDrawBasis(document, owner) {
  const progress = validateMugenProgress(document, owner);
  return { ...progress, phase: progress.closed ? 'VISITED' : 'ACTIVE', nextDrawIndex: progress.drawIndex,
    current: { drawIndex: progress.drawIndex, worldSeed: progress.worldSeed } };
}

function verifyMigration(migration, drawIndex, outerFloor) {
  if (migration === null) return;
  const { idempotencyKey, ...body } = migration || {};
  requireThat(['special:mugen', 'mmeHybrid'].includes(body.sourceSlot) && isHash(body.sourceFingerprint)
    && isHash(body.clearReceiptId) && uint(body.effectiveFromDraw) && body.effectiveFromDraw <= drawIndex
    && positive(body.effectiveFromOuterFloor) && body.effectiveFromOuterFloor <= outerFloor
    && isHash(idempotencyKey) && idempotencyKey === hash(body),
  'E_HYBRID_STATE', 'Invalid legacy Mugen migration boundary');
}

export function replaceCurrentMugenVisit(drawResult, prior) {
  requireThat(prior?.phase === 'ACTIVE' && seed(prior.rootSeed ?? prior.seed) && positive(prior.outerFloor)
    && uint(prior.current?.drawIndex) && seed(prior.current?.worldSeed)
    && drawResult?.selected?.seed !== prior.current.worldSeed,
  'E_HYBRID_STATE', '作り直し対象の訪問または新しいシードが不正です');
  return draftCurrentHybrid(drawResult, prior, true);
}

function draftCurrentHybrid(drawResult, prior, replace, duplicatePrior = false) {
  requireThat(!duplicatePrior, 'E_HYBRID_STATE', 'Multiple prior Mugen slots supplied');
  requireThat(!prior || replace || ['CLEARED', 'VISITED'].includes(prior.phase), 'E_HYBRID_CLEAR_REQUIRED', 'An uncleared World cannot draw another World');
  const { ok, selectorVersion, poolHash, rootSeed, drawIndex, selected, selectionFamily, innerFloor, legacyBounds, runLifecycle } = drawResult || {};
  requireThat(ok && selectorVersion === CURRENT_POOL_SELECTOR_VERSION && isHash(poolHash) && seed(rootSeed)
    && seed(selected?.seed), 'E_HYBRID_SELECTOR', 'Invalid current selector result');
  requireThat(drawIndex === (replace ? prior.current.drawIndex : prior?.nextDrawIndex ?? 0) && uint(drawIndex) && positive(drawIndex + 1)
    && (!prior || rootSeed === (prior.rootSeed ?? prior.seed)) && positive((prior?.outerFloor ?? 0) + 1),
  'E_HYBRID_DRAW', 'Draw does not follow committed Mugen progress');
  const progressOnly = prior?.schemaVersion === MUGEN_PROGRESS_SCHEMA;
  const migrationFrom = replace || progressOnly ? prior.migrationFrom ?? null : prior ? previousMigration(prior) : null;
  const poolEpoch = prior ? (prior.poolEpoch ?? 0) + (prior.poolHash === poolHash ? 0 : 1) : 0;
  const { candidateId, sourceGroup, mmeProfile, generationType, biomeRef } = selected;
  const playablePin = selected.currentPlayablePin ?? null, entryPin = selected.entryPin ?? null;
  const logicalWorldId = sourceGroup === 'MME' ? playablePin?.logicalWorldId : candidateId;
  const selection = { logicalWorldId, worldKind: sourceGroup === 'MME' ? 'mme' : 'legacy', generationType,
    compiledDescriptorSha256: playablePin?.compiledDescriptorSha256 ?? null,
    ...(biomeRef ? { biomeRef } : {}), ...(legacyBounds !== undefined ? { legacyBounds } : {}),
    runLifecycle: sourceGroup === 'MME' ? mmeProfile?.artifact?.descriptor?.bindings?.runLifecycle : runLifecycle ?? {
      firstFloor: 1, lastFloor: 1, onTerminal: 'existing-clear-behavior', unsupportedFloor: 'reject'
    } };
  const current = { drawIndex, candidateId, sourceGroup, logicalWorldId, selected: selection,
    playablePin, entryPin, worldSeed: selected.seed, floor: innerFloor, checkpoint: null };
  verifySelection(current);
  const document = { schemaVersion: CURRENT_HYBRID_SCHEMA, selectorVersion, poolHash, poolEpoch, migrationFrom,
    rootSeed, seed: rootSeed, phase: 'DRAFT', outerFloor: replace ? prior.outerFloor : (prior?.outerFloor ?? 0) + 1,
    ...(replace ? { replacementEpoch: (prior.replacementEpoch ?? 0) + 1 } : {}),
    nextDrawIndex: drawIndex + 1, completedWorlds: prior?.completedWorlds ?? 0,
    previousClearReceiptId: (replace || progressOnly ? prior.previousClearReceiptId : prior?.clearReceipt?.receiptId) ?? null, clearReceipt: null,
    ...((replace || progressOnly ? prior.previousVisitReceiptId : prior?.visitReceipt?.receiptId)
      ? { previousVisitReceiptId: replace || progressOnly ? prior.previousVisitReceiptId : prior.visitReceipt.receiptId } : {}),
    completedVisits: replace ? prior.completedVisits ?? drawIndex : prior?.nextDrawIndex ?? 0 };
  current.sessionId = sessionIdentity(document, current);
  current.visit = { policy: MUGEN_VISIT_POLICY, selectionFamily };
  current.visit.id = visitIdentity(document, current);
  verifyVisit(document, current);
  return clone({ ...document, current });
}

export function validateCurrentHybridSave(document) {
  requireThat(document?.schemaVersion === CURRENT_HYBRID_SCHEMA, 'E_HYBRID_VERSION', 'Unsupported current Mugen save version');
  verifyIntegrity(document);
  if (Object.hasOwn(document, 'modConfiguration')) normalizeModConfiguration(document.modConfiguration);
  const { current, phase, migrationFrom, replacementEpoch } = document;
  const singleVisit = document.selectorVersion === CURRENT_POOL_SELECTOR_VERSION;
  const closed = phase === 'CLEARED' || phase === 'VISITED';
  requireThat((singleVisit || document.selectorVersion === LEGACY_POOL_SELECTOR_VERSION) && isHash(document.poolHash)
    && uint(document.poolEpoch) && (replacementEpoch === undefined || (singleVisit && positive(replacementEpoch))) && seed(document.rootSeed) && document.seed === document.rootSeed
    && (phase === 'ACTIVE' || closed) && current && uint(current.drawIndex)
    && positive(document.nextDrawIndex) && current.drawIndex + 1 === document.nextDrawIndex
    && positive(current.floor) && positive(document.outerFloor)
    && (singleVisit ? phase !== 'CLEARED' && uint(document.completedWorlds) && document.completedWorlds <= current.drawIndex
      && document.completedVisits === current.drawIndex + (phase === 'VISITED' ? 1 : 0) && document.outerFloor >= document.nextDrawIndex
      : current.visit == null && document.completedWorlds === current.drawIndex + (phase === 'CLEARED' ? 1 : 0)
      && document.outerFloor >= current.floor + current.drawIndex),
  'E_HYBRID_STATE', 'Malformed current Mugen state');
  verifyMigration(migrationFrom, current.drawIndex, document.outerFloor);
  verifySelection(current);
  if (singleVisit) verifyVisit(document, current);
  requireThat(seed(current.worldSeed) && current.sessionId === sessionIdentity(document, current)
    && current.floor === current.checkpoint?.floor, 'E_HYBRID_SESSION', 'Saved Mugen session or Floor differs');
  const active = { ...document, phase: 'ACTIVE', clearReceipt: null,
    completedWorlds: document.completedWorlds - (phase === 'CLEARED' ? 1 : 0) };
  commitHybridFloor(active, current.checkpoint);
  if (current.playablePin) createCurrentPlayableCheckpoint(current.playablePin, current.checkpoint);
  if (phase === 'VISITED') {
    verifyVisitReceipt(document);
    requireThat(document.clearReceipt === null, 'E_HYBRID_CLEAR_RECEIPT', 'A visit cannot have a World clear receipt');
  } else if (phase === 'CLEARED') {
    requireThat(document.visitReceipt == null, 'E_HYBRID_VISIT', 'A cleared World cannot carry a visit receipt');
    verifyReceipt(document.clearReceipt);
    requireThat(document.clearReceipt.compiledDescriptorSha256 === (current.selected.compiledDescriptorSha256 ?? null),
      'E_HYBRID_CLEAR_RECEIPT', 'The terminal receipt descriptor differs');
    commitHybridClear(active, document.clearReceipt);
  } else {
    requireThat(document.clearReceipt === null, 'E_HYBRID_CLEAR_RECEIPT', 'An active Mugen World already has a terminal receipt');
    requireThat(document.visitReceipt == null, 'E_HYBRID_VISIT', 'An active visit already has a visit receipt');
  }
  return clone(document);
}
