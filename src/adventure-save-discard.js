import { CHECKPOINT_VERSION, CONTINUE_ENTRY_MODES, normalizeContinueCheckpoint } from "./continue-checkpoint.js";
import { isRewardOwner, sameRewardOwner } from "./combat-rewards.js";
import { scopedFloorGeneration } from "./floor-generation.js";
import { generationTypeKey } from "./generation-types.js";
import { currentPlayableCheckpointWorldId } from "./mme-current-checkpoint.js";
import { assertMod3PackKeys, MOD3_PACK_ID_PATTERN } from "./mods3/pack-identity.js";
import { isMMECheckpoint } from "./mme-identity.js";
import { createQuarantineEntry } from "./save-quarantine.js";
import { extractMugenProgress, MUGEN_PROGRESS_SCHEMA, validateMugenProgress } from "./mme-current-hybrid.js";
import { mugenResumeSlots } from "./mugen-adventure.js";
import { sanitizeSpecialDungeonProgress, specialDungeonEntries } from "./special-dungeons.js";
import { canonicalMMESerialize } from "./worldgen45/mme-contract.js";
import { t } from "./localization/index.js";
import "./localization/ja-save-flow.js";
import "./localization/ja-mod-manager.js";

const object = value => value && typeof value === "object" && !Array.isArray(value);
const resumeScopes = ["all", "continue"];
const mmeScopes = [...resumeScopes, "mme"];
const SAVE_COLLECTION = "adventureSaves";
const dependencyKinds = ["none", "packs", "configuration"];

function legacyMMEEvidence(checkpoint) {
  if (checkpoint?.entryMode !== "normal" || !isMMECheckpoint(checkpoint)) return [];
  return [checkpoint.mmeIdentity, checkpoint.mmeContinuation, checkpoint.mmeProfile, checkpoint.runConfig?.mmeProfile];
}

function legacyMMEOwner(checkpoint) {
  return legacyMMEEvidence(checkpoint).some(value => {
    const id = value?.logicalWorldId ?? value?.artifact?.descriptor?.logicalWorldId;
    return typeof id === "string" && id.trim().length > 0;
  });
}

function readableCheckpoint(checkpoint) {
  try { return Boolean(normalizeContinueCheckpoint(checkpoint)); }
  catch { return false; }
}

function continuationOwner(document) {
  if (legacyMMEOwner(document)) return "legacy-mme";
  if (document?.entryMode === "blockdim") return "blockdim";
  if (document?.entryMode === "normal" && !isMMECheckpoint(document)) return "normal";
  return null;
}

// Paths in the legacy save stay where their existing readers expect them.
const builtInSaveOwners = [
  { id: "normal", kind: "normal", label: () => t("save-flow.owner.normal"), key: "continueCheckpoint", scopes: resumeScopes,
    detects: document => continuationOwner(document) === "normal", valid: hasContinueVersion },
  { id: "blockdim", kind: "blockdim", label: "BlockDim", key: "continueCheckpoint", scopes: resumeScopes,
    detects: document => continuationOwner(document) === "blockdim", valid: hasContinueVersion },
  { id: "legacy-mme", kind: "mme", label: () => t("save-flow.owner.legacy-mme"), key: "continueCheckpoint", scopes: mmeScopes,
    detects: legacyMMEOwner, valid: readableCheckpoint, unsupported: "quarantine" },
  { id: "mme", kind: "mme", label: () => t("save-flow.mme-slot"), key: "currentPlayable", scopes: ["all", "mme"],
    detects: () => true, valid: currentPlayableCheckpointWorldId, unsupported: "quarantine" },
  { id: "mugen", kind: "mugen", slots: ["currentMugen", "mmeHybrid", "specialDungeons.mugen", "mugenBranches"],
    scopes: ["all"], inspect: inspectMugen, retained: "階層・ルートシード・抽選の進行位置・完了数・枝の所有情報" },
  { id: "special", kind: "special", slots: ["specialDungeons"], scopes: ["all"], inspect: inspectSpecial }
].map(owner => ({ modDependency: "configuration", temporary: "再開チェックポイント", retained: "共通の成長・実績・設定・CLEAR履歴",
  unsupported: "hold", ...owner }));

function hasContinueVersion(document) {
  return CONTINUE_ENTRY_MODES.includes(document.entryMode)
    && (!Object.hasOwn(document, "checkpointVersion") || document.checkpointVersion === CHECKPOINT_VERSION);
}

const registeredSaveOwners = new Map();
const ownerText = value => typeof value === "function" ? value() : value;

export function registerAdventureSaveOwner({ id, label, modDependency, detect, temporary, retained, discardTemporary, hasTemporary = () => true }) {
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]*$/u.test(id) || builtInSaveOwners.some(owner => owner.id === id) || registeredSaveOwners.has(id)
    || !label || !temporary || !retained || !(dependencyKinds.includes(modDependency) || typeof modDependency === "function")
    || [detect, discardTemporary, hasTemporary].some(check => typeof check !== "function")) throw new Error("保存所有者の定義が不正です");
  registeredSaveOwners.set(id, Object.freeze({ id, label, modDependency, detect, temporary, retained, discardTemporary, hasTemporary, slot: [SAVE_COLLECTION, id], unsupported: "hold" }));
}

function ownerDependencyKind(owner, payload) {
  try {
    const kind = typeof owner.modDependency === "function" ? owner.modDependency(payload) : owner.modDependency;
    return dependencyKinds.includes(kind) ? kind : null;
  } catch {
    return null;
  }
}

function declaredDependency(document) {
  const kind = document?.dependencies?.kind;
  if (document?.version !== 1 || !Object.hasOwn(document, "payload")) return null;
  const keys = document.dependencies?.packKeys;
  if ((kind === "none" || kind === "configuration") && keys === undefined) return { kind };
  if (kind !== "packs" || !Array.isArray(keys) || !keys.length || new Set(keys).size !== keys.length) return null;
  const mod3Keys = [];
  for (const key of keys) {
    if (typeof key !== "string") return null;
    if (!key.startsWith("v2:")) mod3Keys.push(key);
    else if (!MOD3_PACK_ID_PATTERN.test(key.slice(3))) return null;
  }
  try { assertMod3PackKeys(mod3Keys); }
  catch { return null; }
  return { kind, packKeys: keys };
}

// Future modes write through the registered namespace. Imported or older
// versions may put unknown documents there; inspect those before any bulk change.
export function withAdventureSave(save, ownerId, payload, packKeys) {
  const owner = registeredSaveOwners.get(ownerId);
  if (!owner || !owner.detect(payload)) throw new Error("保存所有者が未登録か、保存形式が不正です");
  const document = { version: 1, dependencies: { kind: ownerDependencyKind(owner, payload), ...(packKeys === undefined ? {} : { packKeys }) }, payload };
  if (!declaredDependency(document) || (save[SAVE_COLLECTION] != null && !object(save[SAVE_COLLECTION]))) {
    throw new Error("保存のMOD依存情報または保存領域が不正です");
  }
  return { ...save, [SAVE_COLLECTION]: { ...save[SAVE_COLLECTION], [ownerId]: document } };
}

const MANAGED_SAVE_FIELDS = new Set(["player", "world", "dungeon", "seed", "generatorIndex", "generationTypeIndex",
  "generationType", "generationIdentity", "generatorId", "explorationSelection", "blockDim", "blockDimHistory", "blockDimBookmarks",
  "runConfig", "specialDungeons", "mugenBranches", "mugenAdventureStats", "mmeHybrid", "currentMugen", "currentPlayable",
  "continueCheckpoint", "combatRewards", "runIdentity", "detailDraft", "settings", "viewZoom"]);
export const passiveSaveFields = save => Object.fromEntries(Object.entries(save ?? {}).filter(([key]) => !MANAGED_SAVE_FIELDS.has(key)));

export function planSaveDiscard(save, scope, { affectedKeys, basis = { ordinal: 0 } } = {}) {
  if (!["mme", "all", "continue", "rescue-continue"].includes(scope)) throw new Error("未対応の保存破棄範囲です");
  const entries = [], unknown = [], quarantine = [], preserved = [];
  const result = { entries, unknown, quarantine, preserved, save, scope, unownedContinue: null };
  if (save == null) return result;
  if (!object(save)) { unknown.push(t("save-flow.owner.save-document")); return result; }
  const next = { ...save };
  const runIds = new Set(), owners = new Set();
  const add = (kind, label, owner, checkpoint, details = {}) => {
    const entry = { kind, label, ...details };
    entries.push(entry);
    owners.add(owner);
    if (typeof checkpoint?.runLineage?.runId === "string") runIds.add(checkpoint.runLineage.runId);
    return entry;
  };
  const context = { save, next, add, unknown, preserved, affected: affectedKeys && new Set(affectedKeys) };
  for (const owner of builtInSaveOwners) {
    if (!owner.scopes.includes(scope)) continue;
    if (owner.inspect) { owner.inspect(context); continue; }
    const document = save[owner.key];
    if (document == null || !owner.detects(document)) continue;
    const readable = owner.valid(document);
    const label = ownerText(owner.label);
    if (!readable && owner.unsupported === "hold") { unknown.push(label); continue; }
    const isContinue = owner.key === "continueCheckpoint";
    add(owner.kind, label, isContinue ? "continue" : owner.id, isContinue ? document : document.checkpoint,
      { ...(isContinue ? { continueCheckpoint: true } : {}), ...(!readable ? { quarantine: true } : {}) });
    if (!readable) quarantine.push(createQuarantineEntry(owner.key, document, basis));
    if (isContinue) next[owner.key] = null;
    else delete next[owner.key];
  }
  if (save.continueCheckpoint != null && !continuationOwner(save.continueCheckpoint)) {
    if (scope === "continue") unknown.push(t("save-flow.owner.continue"));
    else result.unownedContinue = createQuarantineEntry("continueCheckpoint", save.continueCheckpoint, basis, "unknown");
  }
  if (scope === "all") {
    inspectRegisteredSaves(context);
    inspectUnownedFields(context);
    if (!result.unownedContinue && entries.some(entry => entry.kind !== "registered") && !unknown.length && object(next.runConfig)
      && ["mmeProfile", "floorGeneration", "mugenGameplayVersion", "generationTypes", "types"].some(key => Object.hasOwn(next.runConfig, key))) next.runConfig = null;
  } else if (scope === "mme" && entries.length && next.runConfig?.mmeProfile && next.continueCheckpoint == null) next.runConfig = null;
  if (object(save.combatRewards) && owners.size) discardRewards(next, save.combatRewards, owners, runIds);
  return { ...result, unknown: [...new Set(unknown)], save: entries.length ? next : save };
}

function inspectMugen({ save, next, add, unknown }) {
  const sources = { current: save.currentMugen, legacyHybrid: save.mmeHybrid, legacySpecial: save.specialDungeons?.mugen };
  const branches = save.mugenBranches;
  const visible = new Map(mugenResumeSlots({ ...sources, branches }).map(slot => [slot.id, slot.document]));
  const nextBranches = { ...branches };
  const invalidBranches = branches != null && !object(branches);
  if (invalidBranches) unknown.push(t("save-flow.owner.mugen-branches"));
  if (save.specialDungeons != null && !object(save.specialDungeons)) unknown.push(t("travel-display.special-dungeons"));
  const special = { ...save.specialDungeons };
  const stats = { ...save.mugenAdventureStats };
  const mode = t("travel-display.mugen");
  for (const slot of Object.keys(sources)) {
    const formatKey = { legacyHybrid: "travel-display.mugen-format.legacy-hybrid",
      legacySpecial: "travel-display.mugen-format.legacy-special" }[slot];
    const label = formatKey ? t("save-flow.owner.mugen-legacy", { mode, format: t(formatKey) }) : mode;
    const discard = (document, format, remove) => {
      if (document == null) return;
      try {
        if (document.schemaVersion === MUGEN_PROGRESS_SCHEMA) {
          validateMugenProgress(document, slot);
          return;
        }
        const progress = extractMugenProgress(document, format, slot);
        const entry = add("mugen", label, "mugen:" + slot, document.current?.checkpoint);
        remove();
        if (visible.get(slot) === document) {
          if (slot === "current") next.currentMugen = progress;
          else nextBranches[slot] = progress;
          entry.outerFloor = progress.outerFloor;
          entry.resumeFloor = progress.outerFloor + Number(progress.closed);
          entry.completedWorlds = progress.completedWorlds;
          entry.completedVisits = progress.completedVisits;
        }
        delete stats[slot];
      } catch {
        unknown.push(label);
      }
    };
    if (invalidBranches && slot !== "current") continue;
    const unknownBeforeBranch = unknown.length;
    discard(branches?.[slot], "current", () => { delete nextBranches[slot]; });
    if (unknown.length !== unknownBeforeBranch) continue;
    discard(sources[slot], slot, () => {
      if (slot === "current") delete next.currentMugen;
      else if (slot === "legacyHybrid") delete next.mmeHybrid;
      else delete special.mugen;
    });
  }
  for (const slot of Object.keys(nextBranches)) {
    if (!["legacyHybrid", "legacySpecial"].includes(slot)) unknown.push(t("save-flow.owner.named", { mode, id: slot }));
  }
  if (Object.hasOwn(save, "specialDungeons") && object(save.specialDungeons)) next.specialDungeons = special;
  if (!invalidBranches && (Object.hasOwn(save, "mugenBranches") || Object.keys(nextBranches).length)) next.mugenBranches = nextBranches;
  if (object(save.mugenAdventureStats)) next.mugenAdventureStats = stats;
}

function inspectSpecial({ save, next, add, unknown }) {
  if (!object(save.specialDungeons)) return;
  const special = { ...next.specialDungeons };
  const definitions = new Map(specialDungeonEntries().map(definition => [definition.id, definition.name]));
  for (const [id, document] of Object.entries(special)) {
    if (id === "mugen" || document == null) continue;
    const name = definitions.get(id);
    if (name && object(document) && document.schemaVersion == null && sanitizeSpecialDungeonProgress(document)) {
      add("special", name, "special:" + id);
      delete special[id];
    } else unknown.push(name ?? t("save-flow.owner.named", { mode: t("travel-display.special-dungeons"), id }));
  }
  next.specialDungeons = special;
}

function affectsSave(dependency, affected) {
  return !affected || !dependency || dependency.kind === "configuration"
    || dependency.kind === "packs" && dependency.packKeys.some(key => affected.has(key));
}

function inspectRegisteredSaves({ save, next, add, unknown, preserved, affected }) {
  const collection = save[SAVE_COLLECTION];
  if (collection == null) return;
  if (!object(collection)) { unknown.push(t("save-flow.owner.extra-mode-saves")); return; }
  const remaining = { ...collection };
  for (const [id, document] of Object.entries(collection)) {
    const owner = registeredSaveOwners.get(id);
    const label = ownerText(owner?.label) ?? t("save-flow.owner.extra-mode", { id });
    const dependency = declaredDependency(document);
    const matchesOwner = !owner || ownerDependencyKind(owner, document?.payload) === dependency?.kind;
    if (!owner && dependency?.kind === "none") {
      preserved.push(t("save-flow.preserve-unregistered-independent", { label }));
      continue;
    }
    if (matchesOwner && !affectsSave(dependency, affected)) {
      if (!owner) preserved.push(t("save-flow.preserve-unregistered-unaffected", { label }));
      continue;
    }
    if (!owner || !matchesOwner || !owner.detect(document.payload)) { unknown.push(label); continue; }
    if (!owner.hasTemporary(document.payload)) continue;
    const retained = owner.discardTemporary(structuredClone(document.payload));
    const retainedKind = retained == null ? null : ownerDependencyKind(owner, retained);
    const retainedDependency = retainedKind === dependency?.kind ? document.dependencies : { kind: retainedKind };
    const retainedDocument = { ...document, dependencies: retainedDependency, payload: retained };
    if (retained != null && (!owner.detect(retained) || !declaredDependency(retainedDocument))) { unknown.push(label); continue; }
    add("registered", label, id, null, { temporary: ownerText(owner.temporary), retained: ownerText(owner.retained) });
    if (retained == null) delete remaining[id];
    else remaining[id] = retainedDocument;
  }
  next[SAVE_COLLECTION] = remaining;
}

function inspectUnownedFields({ save, unknown, preserved, affected }) {
  // Preserve unrelated extension data. Flag recognizable adventure/MOD
  // markers on old top-level saves written outside the registered namespace.
  for (const [key, value] of Object.entries(passiveSaveFields(save))) {
    if (key === SAVE_COLLECTION || !object(value)) continue;
    const dependency = declaredDependency(value);
    if (dependency?.kind === "none" || dependency && !affectsSave(dependency, affected)) {
      preserved.push(t("save-flow.preserve-unregistered-unaffected", { label: key }));
    } else if (dependency || (value.version === 1 && Object.hasOwn(value, "payload") && Object.hasOwn(value, "dependencies"))
      || [value, value.checkpoint, value.current?.checkpoint].some(document => object(document)
      && ["checkpointVersion", "mod3PackKeys", "modConfiguration", "modSetHash"].some(field => Object.hasOwn(document, field)))) {
      unknown.push(key);
    }
  }
}

function identifyRescueRewards(checkpoint, save, rewards, runs) {
  const lineage = checkpoint?.runLineage;
  const runId = lineage?.runId;
  if (typeof runId !== "string" || !runId) return null;
  const token = value => typeof value === "string" && value ? value : null;
  const health = (Array.isArray(rewards.healthVisits) ? rewards.healthVisits : [])
    .filter(visit => visit?.slot === "continue" && visit.runId === runId && token(visit.visitId) && Array.isArray(visit.orbs));
  const explicitVisit = token(lineage.visit?.id);
  const floor = explicitVisit ? null : continueFloorKey(checkpoint);
  const floorVisits = new Set(floor === null ? [] : health.filter(visit => visit.floorKey === floor).map(visit => visit.visitId));
  if (floorVisits.size > 1) return null;
  const [floorVisit] = floorVisits;
  const visitId = explicitVisit ?? floorVisit;
  const segmentId = token(checkpoint.resultSegment?.id);
  const identified = { runId, visitId, segmentId };
  const result = { owner: null, visitId, runId, floor: floorVisit ? floor : null };
  if (isRewardOwner(identified)) return { ...result, owner: identified };

  // A legacy checkpoint has no visit/segment pins. A floor match can link
  // deferred rewards to it. Without that link, only the current saved run
  // can supply the missing IDs, and competing owners leave it ambiguous.
  const compatible = owner => isRewardOwner(owner) && owner.runId === runId
    && (!visitId || owner.visitId === visitId) && (!segmentId || owner.segmentId === segmentId);
  const summaries = runs.filter(run => run?.anchor === runId && compatible(run.owner));
  const currentPosition = floor !== null && save.world === checkpoint.world
    && save.dungeon === checkpoint.dungeon && save.seed === checkpoint.seed;
  const candidate = summaries.find(run => run.segment?.id === run.owner.segmentId
    && (visitId || (currentPosition && run === rewards.run && run.stats?.entryMode === checkpoint.entryMode)));
  if (!candidate) return result;
  if (!visitId && health.some(visit => visit.visitId !== candidate.owner.visitId || (floor !== null && visit.floorKey !== floor))) return null;
  const pending = Array.isArray(rewards.pending) ? rewards.pending : [];
  if (summaries.some(run => !sameRewardOwner(run.owner, candidate.owner))
    || pending.some(owner => compatible(owner) && !sameRewardOwner(owner, candidate.owner))) return null;
  return { ...result, owner: candidate.owner, visitId: candidate.owner.visitId };
}

function discardRewards(next, savedRewards, owners, runIds, checkpoint) {
  const rewards = { ...savedRewards };
  const runs = [rewards.run, ...(Array.isArray(rewards.deferredRuns) ? rewards.deferredRuns : [])];
  const rescue = identifyRescueRewards(checkpoint, next, rewards, runs);
  const rescuedRun = run => rescue?.owner && run.anchor === rescue.runId
    && run.segment?.id === rescue.owner.segmentId && sameRewardOwner(run.owner, rescue.owner);
  const owned = run => runIds.has(run?.anchor) || runIds.has(run?.owner?.runId)
    || (typeof run?.anchor === "string" && [...owners].some(owner =>
      (owner.startsWith("mugen:") || owner.startsWith("special:")) && run.anchor.startsWith(owner + ":")));
  const removed = runs.filter(run => run?.owner && (owned(run) || rescuedRun(run)));
  const retained = runs.filter(run => isRewardOwner(run?.owner) && !removed.includes(run));
  if (removed.includes(rewards.run)) delete rewards.run;
  if (Array.isArray(rewards.deferredRuns)) rewards.deferredRuns = rewards.deferredRuns.filter(run => !removed.includes(run));
  if (Array.isArray(rewards.pending)) rewards.pending = rewards.pending.filter(reward => {
    if (!isRewardOwner(reward) || retained.some(run => sameRewardOwner(reward, run.owner))) return true;
    return !(removed.some(run => sameRewardOwner(reward, run.owner))
      || rescue?.owner && sameRewardOwner(reward, rescue.owner));
  });
  if (Array.isArray(rewards.healthVisits)) {
    rewards.healthVisits = rewards.healthVisits.filter(visit => {
      if (owners.has(visit?.slot)) return false;
      return !(rescue?.visitId && visit?.slot === "continue" && visit.runId === rescue.runId
        && visit.visitId === rescue.visitId && (rescue.floor === null || visit.floorKey === rescue.floor));
    });
  }
  next.combatRewards = rewards;
}

function continueFloorKey(checkpoint) {
  if (!CONTINUE_ENTRY_MODES.includes(checkpoint?.entryMode) || typeof checkpoint.world !== "string"
    || ![checkpoint.dungeon, checkpoint.floor, checkpoint.seed].every(Number.isSafeInteger)
    || typeof checkpoint.explorationMode !== "boolean") return null;
  const type = generationTypeKey(checkpoint.floorGenerationType || checkpoint.floorGeneratorId);
  return type ? JSON.stringify([checkpoint.entryMode, checkpoint.world, checkpoint.dungeon, checkpoint.floor,
    checkpoint.seed, checkpoint.explorationMode, type, null, null]) : null;
}

function sameSavedConfig(left, right) {
  if (!object(left) || !object(right) || !Object.keys(right).length) return false;
  try { return canonicalMMESerialize(left) === canonicalMMESerialize(right); }
  catch { return false; }
}

function discardContinueRunConfig(config, checkpoint) {
  if (!object(config)) return config;
  const saved = checkpoint?.runConfig;
  const floor = scopedFloorGeneration(saved?.floorGeneration, {
    generationKey: generationTypeKey(checkpoint?.floorGenerationType || checkpoint?.floorGeneratorId),
    seed: checkpoint?.seed, floor: checkpoint?.floor, visitId: checkpoint?.runLineage?.visit?.id
  });
  const profile = checkpoint?.mmeProfile ?? saved?.mmeProfile;
  const worldId = profile?.artifact?.descriptor?.logicalWorldId;
  const sameProfile = typeof worldId === "string" && worldId.length > 0
    && sameSavedConfig(config.mmeProfile, profile);
  const sameFloor = floor && sameSavedConfig(config.floorGeneration, saved.floorGeneration);
  if (!sameProfile && !sameFloor) return config;
  const next = { ...config };
  if (sameFloor) delete next.floorGeneration;
  if (sameProfile) delete next.mmeProfile;
  const geography = checkpoint?.worldGeography ?? saved?.worldGeography;
  if (sameSavedConfig(config.worldGeography, geography)) delete next.worldGeography;
  if (sameSavedConfig(config.mmeLoadedIdentity, checkpoint?.mmeLoadedIdentity ?? saved?.mmeLoadedIdentity)) delete next.mmeLoadedIdentity;
  return Object.keys(next).length ? next : null;
}

// The ambiguous slot is absent from the write plan until its dedicated consent.
export function withUnownedContinueRescue(plan) {
  if (!plan.unownedContinue) return plan;
  const checkpoint = plan.unownedContinue.document;
  const save = { ...plan.save, continueCheckpoint: null };
  if (object(save.combatRewards)) discardRewards(save, save.combatRewards, new Set(), new Set(), checkpoint);
  if (Object.hasOwn(save, "runConfig")) save.runConfig = discardContinueRunConfig(save.runConfig, checkpoint);
  return { ...plan, unownedContinue: null,
    save,
    entries: [...plan.entries, { kind: "unowned-continue", label: t("save-flow.unowned-continue"), quarantine: true, continueCheckpoint: true }],
    quarantine: [...plan.quarantine, plan.unownedContinue]
  };
}

function matchesQuarantinedContinue(entry) {
  if (entry.owner === "unknown") return continuationOwner(entry.document) === null;
  if (legacyMMEOwner(entry.document)) return true;
  // Existing V1 archives did not carry an owner field and used the earlier
  // MME header check. Preserve their original slot on explicit restoration.
  return entry.owner === undefined && legacyMMEEvidence(entry.document)
    .some(value => object(value) && Object.keys(value).length > 0);
}

export function planQuarantineRestore(save, entry) {
  if (!["currentPlayable", "continueCheckpoint"].includes(entry?.slot) || entry.document == null
    || (entry.slot === "continueCheckpoint" && !matchesQuarantinedContinue(entry))) {
    throw new Error(t("save-flow.quarantine-restore-unknown-slot"));
  }
  if (save != null && !object(save)) throw new Error(t("save-flow.quarantine-restore-invalid-save"));
  if (save?.[entry.slot] != null) throw new Error(t("save-flow.quarantine-restore-slot-occupied"));
  return { ...save, [entry.slot]: entry.document };
}

export async function readAdventureSave(repository, basis) {
  const snapshot = await repository.readSaveBasis();
  if (basis && snapshot.ordinal !== basis.ordinal) throw new Error(t("mod-storage.save-conflict-reopen"));
  if (basis?.revision !== undefined && snapshot.revision !== basis.revision) {
    throw new Error(t("mod-storage.configuration-conflict-reopen"));
  }
  const checkedBasis = { ...basis, ordinal: snapshot.ordinal, revision: snapshot.revision, committedAt: snapshot.committedAt };
  return { save: snapshot.save, basis: checkedBasis };
}

export async function inspectDiscardableSaves(repository, scope, expectedBasis, affectedKeys) {
  const { save, basis } = await readAdventureSave(repository, expectedBasis);
  return { ...planSaveDiscard(save, scope, { affectedKeys, basis }), basis };
}

export async function commitSaveDiscard(repository, plan, mutation = {}) {
  try {
    return await repository.commitMutation({ ...mutation, saveBasis: plan.basis,
      ...(plan.entries.length ? { updatedSave: plan.save, quarantine: plan.quarantine } : {}) });
  } catch (error) {
    if (plan.quarantine?.length && error.name === "QuotaExceededError") {
      throw new Error(t("save-flow.quarantine-storage-full"), { cause: error });
    }
    throw error;
  }
}
