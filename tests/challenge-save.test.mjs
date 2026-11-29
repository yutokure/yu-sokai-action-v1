import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { planSaveDiscard } from "../src/adventure-save-discard.js";
import { getChallengeDungeon } from "../src/challenge-dungeons.js";
import {
  beginChallengeRun, bindChallengeVisit, challengeVisitMatches, completeChallengeFloor,
  getChallengeRecord, readChallengeSave, snapshotChallengeFloor, startChallengeFloorAttempt, writeChallengeSave
} from "../src/challenge-save.js";
import { drawCurrentPlayable } from "../src/mme-current-pool.js";
import { playerStats } from "../src/math.js";

const modConfiguration = { version: 1, packs: [{ api: 3, id: "test", version: "1.0.0", content: "f".repeat(64) }] };
const player = level => ({ level, exp: 0, kills: 0, hp: playerStats(level).maxHp, maxHp: playerStats(level).maxHp,
  weapon: "sword", x: 5.5, y: 5.5 });
const enemy = (overrides = {}) => ({ id: 1, alive: false, boss: false, hp: 0, x: 10.5, y: 10.5, ...overrides });
const begin = (worldId, dungeonId) => beginChallengeRun(readChallengeSave({}), {
  worldId, dungeonId, runId: "test-run", rootSeed: 20261128
});
const snapshot = (payload, args) => snapshotChallengeFloor(payload, {
  defeatedIds: args.enemies.filter(enemy => !enemy.alive).map(enemy => enemy.id), ...args
});
const next = (payload, floor, overrides = {}) => completeChallengeFloor(payload, { runId: "test-run", outerFloor: floor,
  encounter: payload.checkpoint?.floorState?.enemies.map(({ id, boss }) => ({ id, boss })),
  stairs: { x: 5.5, y: 5.5, active: true }, ...overrides });

test("challenge saves only its own slot and a finished normal run settles once", () => {
  const existing = {
    continueCheckpoint: { foreign: "normal" }, currentMugen: { foreign: "mugen" }, player: player(77),
    adventureSaves: { another: { preserved: true } }
  };
  let payload = begin("B", "1");
  assert.throws(() => beginChallengeRun(payload, {
    worldId: "A", dungeonId: "1", runId: "next-run", rootSeed: 1
  }), /Invalid challenge departure/u);
  const replaced = beginChallengeRun(payload, {
    worldId: "A", dungeonId: "1", runId: "next-run", replaceRunId: "test-run", rootSeed: 1
  });
  assert.equal(replaced.checkpoint.worldId, "A");

  const active = snapshot(payload, { player: { ...player(1), hp: 21, exp: 24, weapon: "gun", kills: 1 },
    enemies: [enemy({ alive: true, hp: 1 })], pendingExperience: 12,
    healthOrbs: [{ id: "hp-saved-one", x: 3, y: 4, bounceRemaining: 0.05, pickupLockRemaining: 0.3 }] });
  assert.equal(next(active, 1), null);
  const initial = writeChallengeSave(existing, active);
  assert.deepEqual(initial.adventureSaves.challenge.dependencies, { kind: "none" });
  assert.equal(initial.continueCheckpoint, existing.continueCheckpoint);
  assert.equal(initial.currentMugen, existing.currentMugen);
  assert.equal(initial.player, existing.player);
  assert.deepEqual(active.checkpoint.session, { hp: 21, maxHp: 100, weapon: "gun" });
  assert.equal(Object.hasOwn(active.checkpoint, "player"), false);
  assert.equal(initial.adventureSaves.another, existing.adventureSaves.another);
  assert.deepEqual(readChallengeSave(structuredClone(initial)), active);
  assert.equal(planSaveDiscard(initial, "all", { affectedKeys: ["external@1.0.0"] }).entries.length, 0);
  assert.equal(next(snapshot(active, { player: player(101), enemies: [enemy()], pendingExperience: 3 }), 1), null);
  assert.throws(() => snapshot(active, { player: { ...player(1), hp: 0 }, enemies: [enemy()] }), /Invalid live challenge floor/u);
  const atStairs = snapshot(active, { player: player(1), enemies: [enemy()] });
  assert.equal(next(atStairs, 1, { stairs: { x: 6.25, y: 5.5, active: true } }), null);
  assert.equal(next(atStairs, 1, { stairs: { x: 5.5, y: 5.5, active: false } }), null);
  assert.equal(next(atStairs, 1, { encounter: [] }), null);
  assert.equal(next(atStairs, 1, { encounter: [{ id: 2, boss: false }] }), null);

  for (let floor = 1; floor <= 10; floor++) {
    const uncompleted = snapshot(payload, { player: player(101), enemies: [enemy()] });
    if (floor === 10) assert.equal(next(uncompleted, floor), null, "the terminal requires a defeated boss");
    const completed = snapshot(payload, { player: player(101), enemies: [enemy({ boss: floor === 10 })] });
    assert.equal(completeChallengeFloor(completed, { runId: "other-run", outerFloor: floor }), null);
    payload = next(completed, floor);
    assert.equal(next(payload, floor), null, "the committed floor cannot be used twice");
  }
  assert.equal(payload.checkpoint, null);
  assert.deepEqual(getChallengeRecord(payload, getChallengeDungeon("B", "1")), { highestFloor: 10, clears: 1 });
  assert.deepEqual(getChallengeRecord(payload, getChallengeDungeon("B", "11")), { highestFloor: 0, clears: 0 });
  assert.deepEqual(readChallengeSave(writeChallengeSave(existing, payload)), payload);
});

test("a mixed visit resumes with the selected source, seed and internal floor and preserves its record on MOD discard", async () => {
  const type = { kind: "world-composition", id: "test:inner-world" };
  const lifecycle = { firstFloor: 1, lastFloor: 20, onTerminal: "existing-clear-behavior", unsupportedFloor: "reject" };
  const world = { candidateId: "mme:world", sourceGroup: "MME", executionIdentity: { host: "mme" }, runLifecycle: lifecycle };
  let payload = begin("X", "X");
  let draw, modded;
  for (let floor = 1; floor <= 25; floor++) {
    draw = await drawCurrentPlayable({ candidates: [world], rootSeed: payload.checkpoint.rootSeed, drawIndex: floor - 1,
      snapshot: { packs: [] }, resolveCurrentPlayable: intent => ({ ...intent, generationType: type, runLifecycle: lifecycle,
        currentPlayablePin: { compiledDescriptorSha256: "a".repeat(64) } }) });
    assert.ok(draw.innerFloor >= 1 && draw.innerFloor <= 20);
    payload = bindChallengeVisit(payload, draw, modConfiguration);
    assert.throws(() => bindChallengeVisit(payload, draw, modConfiguration), /Invalid challenge visit departure/u);
    payload = snapshot(payload, { player: player(1001), enemies: [enemy({ boss: floor === 25 })] });
    if (floor === 9) {
      const unrelated = { anotherOwner: { data: true } };
      modded = writeChallengeSave({ adventureSaves: unrelated }, payload);
      const resume = readChallengeSave(structuredClone(modded));
      assert.equal(resume.checkpoint.outerFloor, 9);
      const { visit } = resume.checkpoint;
      assert.equal(visit.innerFloor, draw.innerFloor);
      assert.equal(visit.seed, draw.selected.seed);
      assert.equal(visit.drawIndex, 8);
      assert.equal(challengeVisitMatches(visit, draw.selected, modConfiguration), true);
      assert.equal(challengeVisitMatches(visit, { ...draw.selected, seed: visit.seed + 1 }, modConfiguration), false);
      assert.equal(challengeVisitMatches(visit, draw.selected, { version: 1, packs: [] }), false);
      assert.deepEqual(modded.adventureSaves.challenge.dependencies, { kind: "configuration" });
      const fresh = startChallengeFloorAttempt(resume);
      assert.deepEqual(fresh.checkpoint, { ...resume.checkpoint, floorState: null, session: null });
      assert.deepEqual(fresh.records, resume.records);
      assert.deepEqual(readChallengeSave(writeChallengeSave({}, fresh)), fresh);
      const previouslyDefeated = structuredClone(modded);
      previouslyDefeated.adventureSaves.challenge.payload.checkpoint.session.hp = 0;
      assert.deepEqual(readChallengeSave(previouslyDefeated), fresh);
      assert.equal(planSaveDiscard(modded, "continue").entries.length, 0);
      const discard = planSaveDiscard(modded, "all", { affectedKeys: ["test@1.0.0"] });
      assert.equal(discard.entries.filter(entry => entry.kind === "registered").length, 1);
      assert.deepEqual(discard.save.adventureSaves.challenge.dependencies, { kind: "none" });
      assert.deepEqual(readChallengeSave(discard.save).records, payload.records);
      assert.equal(readChallengeSave(discard.save).checkpoint, null);
      assert.equal(discard.save.adventureSaves.anotherOwner, unrelated.anotherOwner);
      assert.equal(readChallengeSave(modded).checkpoint.outerFloor, 9);
    }
    payload = next(payload, floor);
    if (floor < 25) {
      assert.equal(payload.checkpoint.visit, null);
      assert.equal(payload.checkpoint.outerFloor, floor + 1);
    }
  }
  assert.equal(payload.checkpoint, null);
  assert.deepEqual(getChallengeRecord(payload, getChallengeDungeon("X", "X")), { highestFloor: 25, clears: 1 });
});

test("unknown versions, malformed visits and unexpected runtime states do not replace an existing save", () => {
  const payload = begin("A", "1");
  const data = writeChallengeSave({}, payload);
  const future = structuredClone(data);
  future.adventureSaves.challenge.payload.definitionVersion++;
  assert.equal(readChallengeSave(future), null);
  assert.equal(planSaveDiscard(future, "all").save, future);
  const corrupt = structuredClone(data);
  corrupt.adventureSaves.challenge.payload.checkpoint.outerFloor = 11;
  assert.equal(readChallengeSave(corrupt), null);
  assert.equal(planSaveDiscard(corrupt, "all").save, corrupt);
  assert.throws(() => snapshot(payload, {
    player: player(1), enemies: [enemy(), enemy()]
  }), /Invalid live challenge floor/u);
  assert.throws(() => snapshot(payload, { player: player(1), enemies: [] }), /Invalid live challenge floor/u);
  assert.throws(() => snapshot(payload, { player: player(1), enemies: [enemy()], defeatedIds: [] }), /Invalid live challenge floor/u);
  assert.throws(() => bindChallengeVisit(payload, {}, modConfiguration), /Invalid challenge visit departure/u);
});

test("legacy independent progress keeps its records and can be replaced explicitly", () => {
  const { checkpoint, revision, ...current } = begin("B", "1");
  const { session, ...visit } = checkpoint;
  const legacy = { ...current, version: 1, checkpoint: { ...visit, player: player(120) },
    records: { "B:1": { highestFloor: 4, clears: 0 } } };
  const existing = { player: player(7) };
  const saved = writeChallengeSave(existing, legacy);
  const previous = readChallengeSave(saved);
  assert.equal(previous.version, 1);
  assert.equal(previous.checkpoint.player.level, 120);
  assert.equal(next(previous, 1), null);
  const replacement = beginChallengeRun(previous, { worldId: "A", dungeonId: "1", runId: "replacement",
    replaceRunId: checkpoint.runId, rootSeed: 3 });
  assert.equal(replacement.version, 2);
  assert.deepEqual(replacement.records, legacy.records);
  assert.equal(writeChallengeSave(saved, replacement).player, existing.player);
});

test("real IndexedDB serializes the two save owners without rolling back either tab", { timeout: 45_000 }, async t => {
  const require = createRequire(import.meta.url);
  let chromium;
  for (const path of [process.cwd(), "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules"]) {
    try { ({ chromium } = require(require.resolve("playwright", { paths: [path] }))); break; }
    catch { /* Try the packaged browser test runner. */ }
  }
  const executablePath = process.env.WEB_GAME_CHROME || ["/usr/bin/chromium", chromium?.executablePath()].find(path => path && existsSync(path));
  if (!chromium || !executablePath) return t.skip("Playwright and Chromium are required");
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://127.0.0.1");
    if (pathname === "/") {
      response.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>Challenge storage</title>");
      return;
    }
    if (pathname !== "/assets/bundled-mods-index.json" && !/^\/src\/(?:[\w-]+\/)*[\w.-]+\.(?:js|json)$/u.test(pathname)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(new URL(`..${pathname}`, import.meta.url));
      response.writeHead(200, { "Content-Type": pathname.endsWith(".json") ? "application/json" : "text/javascript" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.addInitScript(() => Object.defineProperty(navigator, "locks", { value: undefined }));
  const normalTab = await context.newPage();
  const challengeTab = await context.newPage();
  await Promise.all([normalTab.goto(origin), challengeTab.goto(origin)]);
  assert.equal(await challengeTab.evaluate(() => typeof navigator.locks), "undefined");

  await normalTab.evaluate(() => new Promise((resolve, reject) => {
    const old = indexedDB.open("yu-sokai-action", 4);
    old.onupgradeneeded = () => old.result.createObjectStore("data");
    old.onerror = () => reject(old.error);
    old.onsuccess = () => {
      window.legacyDatabase = old.result;
      resolve();
    };
  }));
  await challengeTab.evaluate(async () => {
    const { openAppDatabase } = await import("/src/database.js");
    window.databaseOpening = openAppDatabase({ onBlocked: () => { window.upgradeBlocked = true; } }).then(db => {
      const version = db.version;
      db.close();
      return version;
    });
  });
  await challengeTab.waitForFunction(() => window.upgradeBlocked);
  await normalTab.evaluate(() => new Promise((resolve, reject) => {
    const tx = window.legacyDatabase.transaction("data", "readwrite");
    tx.objectStore("data").put({ player: { level: 76 }, continueCheckpoint: { seed: 1700 } }, "save");
    tx.onabort = () => reject(tx.error);
    tx.oncomplete = () => {
      window.legacyDatabase.close();
      resolve();
    };
  }));
  assert.equal(await challengeTab.evaluate(() => window.databaseOpening), 5);
  const migrated = await challengeTab.evaluate(async () => {
    const { openAppDatabase, readSaveSnapshot } = await import("/src/database.js");
    const db = await openAppDatabase();
    try { return (await readSaveSnapshot(db)).save; }
    finally { db.close(); }
  });
  assert.deepEqual(migrated, { player: { level: 76 }, continueCheckpoint: { seed: 1700 } });

  const baseline = await normalTab.evaluate(async () => {
    const { commitSaveTransaction, openAppDatabase } = await import("/src/database.js");
    const db = await openAppDatabase();
    try {
      return (await commitSaveTransaction(db, { save: { player: { level: 77 }, continueCheckpoint: { seed: 1701 } },
        preferences: { language: "ja" }, clearReceipts: [{ receiptId: "normal-clear" }], writerId: "profile-author",
        mergeReceipts: (previous, incoming) => [...(previous ?? []), ...incoming] })).ordinal;
    } finally { db.close(); }
  });

  const committed = await challengeTab.evaluate(async initial => {
    const { openAppDatabase } = await import("/src/database.js");
    const { beginChallengeRun, readChallengeSave, snapshotChallengeFloor, persistChallengePayload } = await import("/src/challenge-save.js");
    const db = await openAppDatabase();
    try {
      const departure = beginChallengeRun(readChallengeSave({}), { worldId: "A", dungeonId: "1", runId: "first-challenge",
        rootSeed: 9 });
      const enemy = { id: 1, x: 6.5, y: 6.5, hp: 5, alive: true, boss: false };
      const first = snapshotChallengeFloor(departure, { player: initial, enemies: [enemy], defeatedIds: [] });
      const firstWrite = await persistChallengePayload(db, { payload: first, expectedCheckpoint: null,
        challengeGrowthDelta: { epoch: 0, experience: 0, kills: 0 } });
      const next = snapshotChallengeFloor(first, { player: { ...initial, exp: 30, hp: 29 },
        enemies: [{ ...enemy, hp: 0, alive: false }], defeatedIds: [1] });
      const reward = { epoch: 0, experience: 30, kills: 1 };
      const write = { payload: next, expectedCheckpoint: first.checkpoint, expectedRevision: 1, challengeGrowthDelta: reward };
      let aborted;
      try { await persistChallengePayload(db, { ...write, fault: "abort-before-complete" }); }
      catch (error) { aborted = error.message; }
      const nextWrite = await persistChallengePayload(db, write);
      const staleWrite = await persistChallengePayload(db, write);
      let mismatch;
      try { await persistChallengePayload(db, { payload: first, expectedCheckpoint: next.checkpoint, expectedModRevision: 1 }); }
      catch (error) { mismatch = error.message; }
      return { firstWrite, nextWrite, staleWrite, mismatch, aborted };
    } finally { db.close(); }
  }, player(1));
  assert.equal(committed.firstWrite.previousOrdinal, baseline);
  assert.equal(committed.nextWrite.previousOrdinal, committed.firstWrite.ordinal);
  assert.equal(committed.staleWrite, null);
  assert.match(committed.aborted, /abort-before-complete/u);
  assert.match(committed.mismatch, /MOD/u);
  assert.equal(await normalTab.evaluate(() => new Promise(resolve => {
    const old = indexedDB.open("yu-sokai-action", 4);
    old.onerror = () => resolve(old.error.name);
    old.onsuccess = () => { old.result.close(); resolve("opened"); };
  })), "VersionError");

  const result = await normalTab.evaluate(async basisOrdinal => {
    const { commitSaveTransaction, openAppDatabase, readChallengeGrowth, readSaveSnapshot, CLEAR_RECEIPTS_KEY } = await import("/src/database.js");
    const { CHALLENGE_SAVE_OWNER, readChallengeSave } = await import("/src/challenge-save.js");
    const db = await openAppDatabase();
    try {
      const current = await readSaveSnapshot(db, ["preferences", CLEAR_RECEIPTS_KEY]);
      const full = await commitSaveTransaction(db, { save: { player: { level: 78, exp: 990, kills: 10, weapon: "gun" }, continueCheckpoint: { seed: 1742 },
        adventureSaves: { challenge: { outdated: true }, unrelated: { marker: "normal" } } },
      preferences: { language: "ja", zoom: 2 }, writerId: "second-profile-author", basisOrdinal,
      challengeGrowthBasis: readChallengeGrowth(),
      mergeReceipts: existing => existing, preserveAdventureSaveOwners: [CHALLENGE_SAVE_OWNER] });
      const next = await readSaveSnapshot(db, ["preferences", CLEAR_RECEIPTS_KEY]);
      const { IndexedDbMod3Repository } = await import("/src/mods3/package-store.js");
      const repository = new IndexedDbMod3Repository();
      try {
        const { planSaveDiscard } = await import("/src/adventure-save-discard.js");
        const discard = planSaveDiscard(next.save, "all");
        await repository.commitMutation({ updatedSave: discard.save,
          saveBasis: { ordinal: next.storageMeta.ordinal, writerId: "second-profile-author" } });
      } finally { repository.close(); }
      const discarded = await readSaveSnapshot(db);
      const oldOrdinal = discarded.storageMeta.ordinal + 1;
      await new Promise((resolve, reject) => {
        const tx = db.transaction("data", "readwrite");
        const store = tx.objectStore("data");
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        store.put({ ...discarded.save, player: { ...discarded.save.player, exp: 23 } }, "save");
        // Another current writer saved the profile before this tab committed.
        store.put({ ...discarded.storageMeta, profileOrdinal: oldOrdinal, ordinal: oldOrdinal,
          lastWriterId: "newer-profile-writer" }, "storageMeta");
      });
      const oldGuard = await commitSaveTransaction(db, { save: discarded.save, preferences: {},
        writerId: "second-profile-author", basisOrdinal: discarded.storageMeta.ordinal,
        challengeGrowthBasis: readChallengeGrowth(discarded.storageMeta), mergeReceipts: existing => existing });
      const preserved = await readSaveSnapshot(db);
      const imported = await commitSaveTransaction(db, { save: { player: { level: 2, exp: 7, kills: 0 } },
        preferences: {}, writerId: "reopened-profile", basisOrdinal: preserved.storageMeta.ordinal,
        expectedSaveOrdinal: preserved.storageMeta.ordinal, challengeGrowthBasis: readChallengeGrowth(preserved.storageMeta),
        replaceProfile: true, mergeReceipts: existing => existing });
      const { beginChallengeRun, persistChallengePayload } = await import("/src/challenge-save.js");
      const oldEpoch = await persistChallengePayload(db, { payload: beginChallengeRun(readChallengeSave(), {
        worldId: "A", dungeonId: "1", rootSeed: 6, runId: "pre-import-request"
      }), challengeGrowthDelta: { epoch: 0, experience: 30, kills: 1 } });
      const replaced = await readSaveSnapshot(db);
      return { current, full, next, discarded, oldGuard, preserved, imported, oldEpoch, replaced, challenge: readChallengeSave(next.save),
        remainingChallenge: readChallengeSave(discarded.save) };
    } finally { db.close(); }
  }, baseline);
  assert.equal(result.current.save.player.level, 77);
  assert.equal(result.current.save.player.exp, 30);
  assert.equal(result.current.save.continueCheckpoint.seed, 1701);
  assert.deepEqual(result.current.preferences, { language: "ja" });
  assert.deepEqual(result.current.clearReceipts, [{ receiptId: "normal-clear" }]);
  assert.equal(result.current.storageMeta.normalProfileOrdinal, baseline);
  assert.equal(result.current.storageMeta.lastNormalWriterId, "profile-author");
  assert.equal(result.current.storageMeta.profileOrdinal, committed.nextWrite.ordinal,
    "older clients must see an intervening profile writer");
  assert.notEqual(result.current.storageMeta.lastWriterId, "profile-author");
  assert.equal(result.current.storageMeta.ordinal, committed.nextWrite.ordinal);
  assert.equal(result.full.stale, false);
  assert.equal(result.next.storageMeta.profileOrdinal, result.full.ordinal);
  assert.deepEqual(result.next.save.player, { level: 79, exp: 20, kills: 11, weapon: "gun" });
  assert.equal(result.next.save.continueCheckpoint.seed, 1742);
  assert.deepEqual(result.next.save.adventureSaves.unrelated, { marker: "normal" });
  assert.equal(result.challenge.checkpoint.session.hp, 29);
  assert.equal(Object.hasOwn(result.challenge.checkpoint, "player"), false);
  assert.deepEqual(result.discarded.save.player, result.next.save.player);
  assert.deepEqual(result.discarded.storageMeta.challengeGrowth, result.next.storageMeta.challengeGrowth);
  assert.equal(result.remainingChallenge.checkpoint, null);
  assert.deepEqual(result.remainingChallenge.records, result.challenge.records);
  assert.equal(result.oldGuard.stale, true);
  assert.equal(result.preserved.save.player.exp, 23);
  assert.equal(result.oldEpoch, null, "an in-flight challenge from the pre-import profile cannot add rewards");
  assert.deepEqual(result.replaced.save.player, { level: 2, exp: 7, kills: 0 });
  assert.deepEqual(result.replaced.storageMeta.challengeGrowth, { epoch: result.imported.ordinal, experience: 0, kills: 0 });
});
