import { registerAdventureSaveOwner, withAdventureSave } from "./adventure-save-discard.js";
import { CHALLENGE_DEFINITION_VERSION, challengeFloorSpec, getChallengeDungeon } from "./challenge-dungeons.js";
import { CONFIG, playerStats } from "./math.js";
import { normalizeGenerationType } from "./generation-types.js";
import { CURRENT_POOL_SELECTOR_VERSION, MUGEN_SELECTION_FAMILIES, isPlayableVisitFloor } from "./mme-current-pool.js";
import { compareModConfiguration, normalizeModConfiguration } from "./mods3/mod-configuration.js";
import { stableStringify } from "./mods3/hash.js";
import { commitAdventureSaveUpdate } from "./database.js";
import { challengeEncounterDefeated, hasChallengeStairContact } from "./challenge-visit.js";
import { t } from "./localization/index.js";
import "./localization/ja-challenge.js";

export const CHALLENGE_SAVE_OWNER = "challenge";
const SAVE_VERSION = 2;
const NO_RECORD = Object.freeze({ highestFloor: 0, clears: 0 });
const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
const uint32 = value => integer(value, 0, 0xffffffff);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
const runIdentity = value => typeof value === "string" && /^[a-z0-9][a-z0-9:._-]{0,127}$/iu.test(value);
const candidateId = value => typeof value === "string" && value.length > 0 && value.length <= 512;
const recordKey = ({ worldId, dungeonId }) => `${worldId}:${dungeonId}`;

function normalizeLegacyPlayer(player) {
  if (!player || !integer(player.level, 1) || !integer(player.exp, 0, CONFIG.expPerLevel - 1)
    || !integer(player.kills) || !["sword", "gun"].includes(player.weapon)
    || !Number.isFinite(player.hp) || player.hp < 0 || player.hp > playerStats(player.level).maxHp) return null;
  const { level, exp, kills, hp, weapon } = player;
  return { level, exp, kills, hp, weapon };
}

function normalizeSession(session) {
  if (!session || !["sword", "gun"].includes(session.weapon)
    || !Number.isFinite(session.maxHp) || session.maxHp <= 0
    || !Number.isFinite(session.hp) || session.hp < 0 || session.hp > session.maxHp) return null;
  const { hp, maxHp, weapon } = session;
  return { hp, maxHp, weapon };
}

function normalizePosition(position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position.y) || position.x < 0 || position.y < 0) return null;
  return { x: position.x, y: position.y };
}

function normalizeFloorState(value, legacy) {
  if (!value || !integer(value.pendingExperience) || !Array.isArray(value.enemies) || value.enemies.length > 360
    || !Array.isArray(value.healthOrbs) || value.healthOrbs.length > 360) return null;
  const position = normalizePosition(value.position);
  if (!position) return null;
  const ids = new Set();
  const enemies = [];
  for (const enemy of value.enemies) {
    const point = normalizePosition(enemy);
    if (!point || !integer(enemy.id, 1) || ids.has(enemy.id)
      || !Number.isFinite(enemy.hp) || enemy.hp < 0 || typeof enemy.boss !== "boolean"
      || typeof enemy.alive !== "boolean" || enemy.alive !== (enemy.hp > 0)) return null;
    enemies.push({ id: enemy.id, ...point, hp: enemy.hp, boss: enemy.boss, alive: enemy.alive });
    ids.add(enemy.id);
  }
  const healthOrbs = [];
  ids.clear();
  for (const orb of value.healthOrbs) {
    const point = normalizePosition(orb);
    if (!point || !runIdentity(orb.id) || ids.has(orb.id) || !Number.isFinite(orb.bounceRemaining)
      || orb.bounceRemaining < 0 || !Number.isFinite(orb.pickupLockRemaining) || orb.pickupLockRemaining < 0) return null;
    healthOrbs.push({ id: orb.id, ...point, bounceRemaining: orb.bounceRemaining, pickupLockRemaining: orb.pickupLockRemaining });
    ids.add(orb.id);
  }
  if (legacy) return { position, enemies, healthOrbs, pendingExperience: value.pendingExperience };
  if (!Array.isArray(value.defeatedIds) || !enemies.length) return null;
  const defeated = new Set(value.defeatedIds);
  if (defeated.size !== value.defeatedIds.length || enemies.filter(enemy => !enemy.alive).length !== defeated.size
    || enemies.some(enemy => defeated.has(enemy.id) === enemy.alive)) return null;
  return { position, enemies, healthOrbs, pendingExperience: value.pendingExperience, defeatedIds: [...defeated] };
}

function normalizeVisit(value, outerFloor) {
  if (!value || value.selectorVersion !== CURRENT_POOL_SELECTOR_VERSION || value.drawIndex !== outerFloor - 1
    || !hash(value.poolHash) || !candidateId(value.candidateId) || !uint32(value.seed)
    || !["LEGACY", "WG45", "MME"].includes(value.sourceGroup) || !MUGEN_SELECTION_FAMILIES.includes(value.selectionFamily)
    || !isPlayableVisitFloor(value.runLifecycle, value.innerFloor) || (value.sourceGroup === "MME") !== (value.selectionFamily === "mme")
    || (value.legacyBounds != null && typeof value.legacyBounds !== "boolean")) return null;
  const generationType = normalizeGenerationType(value.generationType);
  if (!generationType) return null;
  const mme = value.sourceGroup === "MME";
  if (mme ? value.entryPin !== null || !hash(value.compiledDescriptorSha256)
    : !hash(value.entryPin) || value.compiledDescriptorSha256 !== null) return null;
  let modConfiguration;
  try { modConfiguration = normalizeModConfiguration(value.modConfiguration); }
  catch { return null; }
  const { selectorVersion, drawIndex, poolHash, candidateId: id, seed, sourceGroup, selectionFamily, innerFloor, runLifecycle: lifecycle,
    entryPin, compiledDescriptorSha256, legacyBounds } = value;
  const { firstFloor, lastFloor, onTerminal, unsupportedFloor, availableFloors, authoredFloorSizes } = lifecycle;
  const runLifecycle = { firstFloor, lastFloor, onTerminal, unsupportedFloor,
    ...(availableFloors ? { availableFloors: [...availableFloors] } : {}),
    ...(authoredFloorSizes ? { authoredFloorSizes: structuredClone(authoredFloorSizes) } : {}) };
  return { selectorVersion, drawIndex, poolHash, candidateId: id, seed, sourceGroup, selectionFamily, innerFloor,
    runLifecycle, generationType, entryPin, compiledDescriptorSha256, ...(legacyBounds != null ? { legacyBounds } : {}), modConfiguration };
}

function normalizeCheckpoint(checkpoint, legacy = false) {
  if (!checkpoint || !runIdentity(checkpoint.runId) || !uint32(checkpoint.rootSeed)) return null;
  const { worldId, dungeonId, outerFloor, runId, rootSeed } = checkpoint;
  const dungeon = getChallengeDungeon(worldId, dungeonId);
  const spec = challengeFloorSpec(dungeon, outerFloor);
  if (!spec) return null;
  const visit = normalizeVisit(checkpoint.visit, outerFloor);
  const floorState = normalizeFloorState(checkpoint.floorState, legacy);
  if (checkpoint.visit !== null && (!dungeon.mixed || !visit) || checkpoint.floorState !== null && (!floorState || dungeon.mixed && !visit)) return null;
  const sessionFields = { worldId, dungeonId, outerFloor, runId, rootSeed, visit, floorState };
  if (legacy) {
    const player = normalizeLegacyPlayer(checkpoint.player);
    return player && player.level >= challengeFloorSpec(dungeon, 1).startLevel ? { ...sessionFields, player } : null;
  }
  const session = normalizeSession(checkpoint.session);
  if (Object.hasOwn(checkpoint, "player") || (floorState ? !session : checkpoint.session !== null)) return null;
  // Older builds could save the losing roster alongside zero hero HP.
  if (session?.hp === 0) return { ...sessionFields, floorState: null, session: null };
  return { ...sessionFields, session };
}

function normalizeChallengePayload(payload) {
  if (![1, SAVE_VERSION].includes(payload?.version) || payload.definitionVersion !== CHALLENGE_DEFINITION_VERSION
    || !object(payload.records)) return null;
  const legacy = payload.version === 1;
  if (!legacy && !integer(payload.revision)) return null;
  const records = {};
  for (const [key, record] of Object.entries(payload.records)) {
    const [worldId, dungeonId] = key.split(":");
    const dungeon = getChallengeDungeon(worldId, dungeonId);
    if (!dungeon || key !== recordKey(dungeon) || !integer(record?.highestFloor, 1, dungeon.lastFloor)
      || !integer(record.clears) || record.clears > 0 && record.highestFloor !== dungeon.lastFloor) return null;
    records[key] = { highestFloor: record.highestFloor, clears: record.clears };
  }
  const checkpoint = normalizeCheckpoint(payload.checkpoint, legacy);
  if (payload.checkpoint !== null && !checkpoint) return null;
  if (payload.checkpoint?.floorState && (records[recordKey(checkpoint)]?.highestFloor ?? 0) < checkpoint.outerFloor) return null;
  return { version: payload.version, definitionVersion: CHALLENGE_DEFINITION_VERSION, records, checkpoint,
    ...(!legacy && { revision: payload.revision }) };
}

const dependencyKind = payload => payload?.checkpoint?.visit ? "configuration" : "none";

export function discardChallengeRun(payload) {
  return { ...payload, version: SAVE_VERSION, revision: (payload.revision ?? 0) + 1, checkpoint: null };
}

registerAdventureSaveOwner({
  id: CHALLENGE_SAVE_OWNER,
  label: () => t("challenge.title"),
  modDependency: dependencyKind,
  temporary: () => t("challenge.save.checkpoint"),
  retained: () => t("challenge.save.records"),
  detect: payload => normalizeChallengePayload(payload) !== null,
  hasTemporary: payload => payload.checkpoint !== null,
  discardTemporary: discardChallengeRun
});

export function readChallengeSave(save) {
  const collection = save?.adventureSaves;
  if (collection != null && !object(collection)) return null;
  const document = collection?.[CHALLENGE_SAVE_OWNER];
  if (document === undefined) return { version: SAVE_VERSION, definitionVersion: CHALLENGE_DEFINITION_VERSION, records: {}, checkpoint: null, revision: 0 };
  if (document?.version !== 1 || document.dependencies?.kind !== dependencyKind(document.payload)
    || Object.hasOwn(document.dependencies, "packKeys")) return null;
  return normalizeChallengePayload(document.payload);
}

export function writeChallengeSave(save, payload) {
  const normalized = normalizeChallengePayload(payload);
  if (!normalized) throw new Error("Invalid challenge save");
  return withAdventureSave(save, CHALLENGE_SAVE_OWNER, normalized);
}

export async function persistChallengePayload(db, { payload, expectedCheckpoint = null, expectedRevision = 0,
  expectedModRevision, challengeGrowthDelta, fault }) {
  const normalized = normalizeChallengePayload({ ...payload, revision: expectedRevision + 1 });
  if (normalized?.version !== SAVE_VERSION) throw new Error("Invalid challenge save");
  const expected = stableStringify(expectedCheckpoint);
  const saved = await commitAdventureSaveUpdate(db, currentSave => {
    const current = readChallengeSave(currentSave);
    if (!current || (current.revision ?? 0) !== expectedRevision || stableStringify(current.checkpoint) !== expected) return null;
    // A tab may open the menu while no run is active, and another tab can
    // finish a run before it departs. Its newer durable records must survive.
    for (const [key, record] of Object.entries(current.records)) {
      const next = normalized.records[key];
      if (!next || next.highestFloor < record.highestFloor || next.clears < record.clears) return null;
    }
    return writeChallengeSave(currentSave, normalized);
  }, { expectedModRevision, challengeGrowthDelta, fault });
  return saved && { ...saved, payload: normalized };
}

export function getChallengeRecord(payload, dungeon) {
  return dungeon ? payload?.records[recordKey(dungeon)] ?? NO_RECORD : NO_RECORD;
}

export function beginChallengeRun(payload, { worldId, dungeonId, runId, rootSeed, replaceRunId = null }) {
  const checkpoint = normalizeCheckpoint({ worldId, dungeonId, runId, rootSeed, session: null, outerFloor: 1, visit: null, floorState: null });
  if (!checkpoint || !payload || (payload.checkpoint?.runId ?? null) !== replaceRunId || replaceRunId === runId) {
    throw new Error("Invalid challenge departure");
  }
  return { ...payload, version: SAVE_VERSION, revision: payload.revision ?? 0, checkpoint };
}

export function bindChallengeVisit(payload, draw, modConfiguration) {
  const checkpoint = payload?.checkpoint;
  const selection = draw?.selected;
  if (!checkpoint || checkpoint.visit || checkpoint.floorState || draw?.ok !== true || draw.rootSeed !== checkpoint.rootSeed
    || !getChallengeDungeon(checkpoint.worldId, checkpoint.dungeonId)?.mixed) throw new Error("Invalid challenge visit departure");
  const visit = normalizeVisit({
    selectorVersion: draw.selectorVersion, drawIndex: draw.drawIndex, poolHash: draw.poolHash,
    candidateId: selection?.candidateId, seed: selection?.seed, sourceGroup: selection?.sourceGroup,
    selectionFamily: draw.selectionFamily, generationType: selection?.generationType,
    innerFloor: draw.innerFloor, runLifecycle: draw.runLifecycle, entryPin: selection?.entryPin ?? null,
    compiledDescriptorSha256: selection?.currentPlayablePin?.compiledDescriptorSha256 ?? null,
    legacyBounds: draw.legacyBounds, modConfiguration
  }, checkpoint.outerFloor);
  if (!visit) throw new Error("Invalid selected challenge visit");
  return { ...payload, checkpoint: { ...checkpoint, visit } };
}

export function challengeVisitMatches(visit, selection, modConfiguration) {
  const currentLifecycle = selection?.runLifecycle;
  const expectedLifecycle = visit?.runLifecycle;
  return Boolean(visit && selection
    && compareModConfiguration(visit.modConfiguration, modConfiguration) === "unchanged"
    && selection.seed === visit.seed && selection.candidateId === visit.candidateId && selection.sourceGroup === visit.sourceGroup
    && selection.generationType?.kind === visit.generationType.kind && selection.generationType.id === visit.generationType.id
    && (currentLifecycle ? isPlayableVisitFloor(currentLifecycle, visit.innerFloor)
      && currentLifecycle.lastFloor === expectedLifecycle.lastFloor
      && JSON.stringify(currentLifecycle.availableFloors) === JSON.stringify(expectedLifecycle.availableFloors)
      && stableStringify(currentLifecycle.authoredFloorSizes ?? null) === stableStringify(expectedLifecycle.authoredFloorSizes ?? null)
      : expectedLifecycle?.lastFloor === 1)
    && (selection.entryPin ?? null) === visit.entryPin
    && (selection.currentPlayablePin?.compiledDescriptorSha256 ?? null) === visit.compiledDescriptorSha256);
}

export function snapshotChallengeFloor(payload, { player, enemies, defeatedIds, pendingExperience = 0, position = player, healthOrbs = [] }) {
  const session = { hp: player.hp, maxHp: player.maxHp, weapon: player.weapon };
  if (session.hp <= 0) throw new Error("Invalid live challenge floor");
  const checkpoint = normalizeCheckpoint({ ...payload?.checkpoint, session,
    floorState: { position, enemies, healthOrbs, pendingExperience, defeatedIds: [...defeatedIds] } });
  if (!checkpoint) throw new Error("Invalid live challenge floor");
  return recordChallengeFloor(payload, checkpoint);
}

// An installed attempt has an identity and a reached-floor record. Only a
// successful save-and-exit publishes a suspended encounter for the next load.
export function startChallengeFloorAttempt(payload) {
  return recordChallengeFloor(payload, { ...payload.checkpoint, floorState: null, session: null });
}

function recordChallengeFloor(payload, checkpoint) {
  const key = recordKey(checkpoint);
  const record = getChallengeRecord(payload, checkpoint);
  const highestFloor = Math.max(checkpoint.outerFloor, record.highestFloor);
  return { ...payload, checkpoint, records: highestFloor !== record.highestFloor
    ? { ...payload.records, [key]: { ...record, highestFloor } } : payload.records };
}

export function completeChallengeFloor(payload, { runId, outerFloor, encounter, stairs }) {
  const checkpoint = payload?.checkpoint;
  const floor = checkpoint?.floorState;
  if (payload.version !== SAVE_VERSION || !floor || checkpoint.runId !== runId || checkpoint.outerFloor !== outerFloor
    || floor.pendingExperience !== 0 || !hasChallengeStairContact({ ...floor.position, hp: checkpoint.session.hp }, stairs)) return null;
  const dungeon = getChallengeDungeon(checkpoint.worldId, checkpoint.dungeonId);
  const spec = challengeFloorSpec(dungeon, outerFloor);
  if (!spec || !challengeEncounterDefeated(encounter, floor.enemies, new Set(floor.defeatedIds), spec.boss)) return null;
  if (!spec.boss) return { ...payload, checkpoint: { ...checkpoint, outerFloor: outerFloor + 1, visit: null, floorState: null, session: null } };
  const record = getChallengeRecord(payload, dungeon);
  return { ...payload, checkpoint: null, records: { ...payload.records, [recordKey(dungeon)]: {
    highestFloor: dungeon.lastFloor, clears: Math.min(Number.MAX_SAFE_INTEGER, record.clears + 1)
  } } };
}
