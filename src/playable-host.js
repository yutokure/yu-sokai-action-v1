import { canonicalMMESerialize, mmeSha256Hex } from "./worldgen45/mme-contract.js";

// Explicit Host selections. Legacy Random/Chaos keep their existing draw.
const credentials = new WeakMap();
const fail = (code, message) => { const error = new Error(`${code}: ${message}`); error.code = code; throw error; };
const packIdentity = runtime => [...runtime.packs.values()].map(({ id, version, integrity }) => ({ id, version, integrity }))
  .sort((a, b) => a.id.localeCompare(b.id));
// Geography rows are lazy getters that produce a new frozen object on every
// read. Bind their stable execution identity, never the wrapper reference.
const entryIdentity = entry => JSON.stringify(['key', 'kind', 'id', 'sourceSystem', 'sourcePackId', 'sourcePackKey',
  'sourcePackVersion', 'resourceKind', 'resourceId', 'resourceVersion', 'definitionHash'].map(key => entry?.[key] ?? null));
function freezeProfile(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeProfile(child);
    Object.freeze(value);
  }
  return value;
}

export function capturePlayableRuntime(runtime, manager) {
  const stored = manager.snapshot(), packs = packIdentity(runtime);
  if (manager.resolved !== runtime.resolved || stored.modSetHash !== (runtime.resolved?.modSetHash || null)
    || stored.activePackKeys.length !== packs.length) fail('E_PLAYABLE_RUNTIME', 'pack管理とRuntimeのsnapshotが一致しません');
  const activeKeys = new Set(stored.activePackKeys);
  const records = new Map(stored.packages.map(record => [record.key, record]));
  for (const pack of packs) {
    const key = `${pack.id}@${pack.version}`, record = records.get(key);
    if (!activeKeys.has(key) || !record?.enabled || record.integrity !== pack.integrity) {
      fail('E_PLAYABLE_PACK', `${key} が認証済みactive packではありません`);
    }
  }
  return Object.freeze({ loadGeneration: runtime.loadGeneration, modSetHash: stored.modSetHash,
    packs: Object.freeze(packs.map(Object.freeze)) });
}

// The existing panel offers ordinary WG45 publications and one standard
// Generator. MME-owned Geography is reached through its strict World picker.
export function diagnosticHostEntries(catalog) {
  return catalog.filter(entry => (entry.kind === 'generator' && entry.id === 'rooms')
    || (entry.sourceSystem === 'worldgen45' && !/^mega-mega-expansion-(?:core|t\d\d)$/.test(entry.sourcePackId || '')));
}

export function resolveCurrentPlayable(intent, context) {
  const { candidateId, seed, sourceGroup, snapshot } = intent;
  return prepareHostPlayable({ ...context, candidateId, seed, sourceGroup, snapshot });
}

function inspectHostCandidate({ candidateId, sourceGroup: requestedGroup, catalog, explicitEntries = null, checkEntry = null, mugenBiomeEntries = null }, selectMME) {
  if (typeof candidateId !== 'string' || !candidateId) fail('E_PLAYABLE_UNAVAILABLE', '出撃先が指定されていません');
  let entry, sourceGroup, mmeSelection, biomeRef = null;
  if (candidateId.startsWith('mme:')) {
    mmeSelection = selectMME(candidateId.slice(4));
    const { generationType } = mmeSelection;
    entry = catalog.find(item => item.kind === generationType.kind && item.id === generationType.id);
    sourceGroup = 'MME';
  } else if (candidateId.startsWith('biome:') && mugenBiomeEntries) {
    const biome = mugenBiomeEntries.find(item => item.key === candidateId);
    if (biome && !biome.unavailableReason) {
      entry = catalog.find(item => item.kind === biome.kind && item.id === biome.id);
      biomeRef = biome.biomeRef;
    }
    sourceGroup = 'LEGACY';
  } else {
    entry = (explicitEntries ?? diagnosticHostEntries(catalog)).find(item => item.key === candidateId);
    sourceGroup = entry?.sourceSystem === 'worldgen45' ? 'WG45' : 'LEGACY';
  }
  if (!entry || (requestedGroup && requestedGroup !== sourceGroup)) {
    fail('E_PLAYABLE_UNAVAILABLE', `${candidateId} は現在の正規Gameplay Catalogにありません`);
  }
  if (sourceGroup !== 'MME' && checkEntry) {
    // Geography carries a structural eligibility receipt. Algorithms carry their quality preflight.
    const publication = entry.resourceKind === 'worldGeography' ? entry.catalogEligibility : entry.qualityGate;
    if (sourceGroup === 'WG45' && (entry.playable !== true || publication?.pass !== true)) {
      fail('E_PLAYABLE_UNAVAILABLE', `${candidateId} は公開済みの生成タイプではありません`);
    }
    if (!checkEntry(entry)) fail('MISSING_RESOURCE', `${candidateId} の実行リソースが見つかりません`);
  }
  return { entry, sourceGroup, mmeSelection, biomeRef };
}

// A draw already verified the full pack snapshot. This check admits no Host
// credential and does not rebase a profile to a seed; the winner still goes
// through normal preparation and admission against the complete snapshot.
export function checkHostPlayable(candidate, { runtime, manager, snapshot, catalog, explicitEntries, checkEntry, mugenBiomeEntries, resolveMMEEligibility }) {
  if (snapshot.loadGeneration !== runtime.loadGeneration || manager.resolved !== runtime.resolved
    || snapshot.modSetHash !== (runtime.resolved?.modSetHash || null)) {
    fail('E_PLAYABLE_STALE', '候補の確認中にRuntimeが変わりました');
  }
  inspectHostCandidate({ ...candidate, catalog, explicitEntries, checkEntry, mugenBiomeEntries }, resolveMMEEligibility);
  return true;
}

export function prepareHostPlayable({ candidateId, seed, sourceGroup: requestedGroup, snapshot: expectedSnapshot,
  runtime, manager, catalog, mmeCatalog, resolveMME, resolveCurrentMME, explicitEntries = null, checkEntry = null, mugenBiomeEntries = null }) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) fail('E_PLAYABLE_SEED', 'シードが不正です');
  const snapshot = capturePlayableRuntime(runtime, manager);
  if (expectedSnapshot && JSON.stringify(expectedSnapshot) !== JSON.stringify(snapshot)) {
    fail('E_PLAYABLE_STALE', '選択中にRuntimeが変わりました');
  }
  const { entry, sourceGroup, mmeSelection, biomeRef } = inspectHostCandidate({ candidateId, sourceGroup: requestedGroup,
    catalog, explicitEntries, checkEntry, mugenBiomeEntries }, logicalWorldId => {
    if (resolveCurrentMME) return resolveCurrentMME(logicalWorldId, seed);
    const row = mmeCatalog.find(item => item.logicalWorldId === logicalWorldId);
    if (!row?.selectable) fail('E_PLAYABLE_MME', row?.disabledReason || `${logicalWorldId} はこの配布にありません`);
    return resolveMME(mmeCatalog, logicalWorldId, seed);
  });
  const profile = mmeSelection ? freezeProfile(mmeSelection.mmeProfile) : null;
  const runLifecycle = profile?.artifact?.descriptor?.bindings?.runLifecycle ?? entry.runLifecycle;
  const currentPin = mmeSelection?.currentPlayablePin;
  const currentAdmission = mmeSelection?.currentPlayableAdmission;
  const entryPin = sourceGroup === 'MME' ? null : mmeSha256Hex(canonicalMMESerialize({
    entry: entryIdentity(entry), ...(biomeRef ? { biomeRef } : {}), packs: snapshot.packs, generatorVersion: runtime.resolved?.generatorVersion ?? null
  }));
  const selection = Object.freeze({ candidateId, sourceGroup, seed, snapshot, entryPin,
    generationType: Object.freeze({ kind: entry.kind, id: entry.id }), mmeProfile: profile,
    ...(runLifecycle ? { runLifecycle } : {}),
    ...(biomeRef ? { biomeRef } : {}),
    ...(currentPin ? { currentPlayablePin: freezeProfile(currentPin), currentPlayableAdmission: currentAdmission } : {}) });
  credentials.set(selection, { runtime, resolved: runtime.resolved, catalog, mmeCatalog, entryIdentity: entryIdentity(entry) });
  return selection;
}

export function admitHostPlayable(selection, { runtime, manager, catalog, mmeCatalog }) {
  const proof = selection && credentials.get(selection);
  const reason = !proof ? '選択の認証情報がありません'
    : proof.runtime !== runtime || proof.resolved !== runtime.resolved ? 'Runtime集合が変わりました'
    : proof.catalog !== catalog ? 'Gameplay Catalogが変わりました'
    : proof.mmeCatalog !== mmeCatalog ? 'MME Catalogが変わりました'
    : selection.snapshot.loadGeneration !== runtime.loadGeneration ? `Runtime世代が変わりました (${selection.snapshot.loadGeneration} → ${runtime.loadGeneration})`
    : JSON.stringify(selection.snapshot) !== JSON.stringify(capturePlayableRuntime(runtime, manager)) ? 'active pack identityが変わりました'
    : entryIdentity(catalog.find(entry => entry.kind === selection.generationType.kind && entry.id === selection.generationType.id)) !== proof.entryIdentity
      ? '選択したGameplay entryのidentityが変わりました' : null;
  if (reason) fail('E_PLAYABLE_STALE', `${reason}。選び直してください（保存は保持）`);
  return { seed: selection.seed, ...(selection.mmeProfile
    ? { mmeProfile: selection.mmeProfile, objectiveSize: selection.mmeProfile.selectionPlan.bounds.width }
    : { hybridGenerationType: selection.generationType }) };
}
