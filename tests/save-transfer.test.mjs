import test from "node:test";
import assert from "node:assert/strict";
import {
  SAVE_EXPORT_FORMAT,
  SAVE_EXPORT_VERSION,
  buildSaveExport,
  parseSaveExport, readSelectedSaveFile } from "../src/save-transfer.js";

test("buildSaveExport creates the expected envelope", () => {
  const save = { player: { level: 7 }, world: "B", dungeon: 3 };
  const preferences = { schemaVersion: 3, settings: { autoBattle: true } };
  const exported = buildSaveExport(save, preferences);
  assert.equal(exported.format, SAVE_EXPORT_FORMAT);
  assert.equal(exported.version, SAVE_EXPORT_VERSION);
  assert.equal(typeof exported.exportedAt, "string");
  assert.ok(!Number.isNaN(Date.parse(exported.exportedAt)));
  assert.equal(exported.save, save);
  assert.equal(exported.preferences, preferences);
});

test("parseSaveExport round-trips a valid export", () => {
  const save = {
    player: { level: 12, exp: 340, weapon: "gun", kills: 88 },
    specialDungeons: { fire: { floor: 3, seed: 42 } },
    continueCheckpoint: { floor: 2, seed: 7 }
  };
  const preferences = { schemaVersion: 3, settings: { pointerMode: "move" } };
  const parsed = parseSaveExport(JSON.stringify(buildSaveExport(save, preferences)));
  assert.deepEqual(parsed.save, save);
  assert.deepEqual(parsed.preferences, preferences);
});

test("parseSaveExport rejects malformed JSON", () => {
  assert.throws(() => parseSaveExport("{oops"), /JSON/);
  assert.throws(() => parseSaveExport(""), /JSON/);
});

test("parseSaveExport rejects wrong format, version, and missing save", () => {
  assert.throws(
    () => parseSaveExport(JSON.stringify({ format: "other-game", version: 1, save: {} })),
    /保存データ/
  );
  assert.throws(
    () => parseSaveExport(JSON.stringify({ format: SAVE_EXPORT_FORMAT, version: 99, save: {} })),
    /バージョン/
  );
  assert.throws(
    () => parseSaveExport(JSON.stringify({ format: SAVE_EXPORT_FORMAT, version: SAVE_EXPORT_VERSION })),
    /進行状況/
  );
  assert.throws(
    () => parseSaveExport(JSON.stringify({ format: SAVE_EXPORT_FORMAT, version: SAVE_EXPORT_VERSION, save: null })),
    /進行状況/
  );
  assert.throws(
    () => parseSaveExport(JSON.stringify({ format: SAVE_EXPORT_FORMAT, version: SAVE_EXPORT_VERSION, save: [] })),
    /進行状況/
  );
});

test("parseSaveExport tolerates missing preferences", () => {
  const save = { player: { level: 1 }, settings: { autoAttack: true } };
  const parsed = parseSaveExport(JSON.stringify(buildSaveExport(save, null)));
  assert.deepEqual(parsed.save, save);
  assert.equal(parsed.preferences, undefined);
});

test("save imports keep published locales and preserve unrelated settings", () => {
  const save = { settings: { locale: "ko", preserved: "value" } };
  const preferences = { schemaVersion: 5, settings: { locale: "en", audioMasterVolume: 0.4 } };
  const parsed = parseSaveExport(JSON.stringify(buildSaveExport(save, preferences)));
  assert.deepEqual(parsed.save.settings, { locale: "ko", preserved: "value" });
  assert.deepEqual(parsed.preferences.settings, { locale: "en", audioMasterVolume: 0.4 });
  for (const locale of ["nl", "qps-ploc", "en-XA"]) {
    const unsupported = parseSaveExport(JSON.stringify(buildSaveExport(
      { settings: { ...save.settings, locale } },
      { ...preferences, settings: { ...preferences.settings, locale } }
    )));
    assert.deepEqual(unsupported.save.settings, { locale: "ja", preserved: "value" });
    assert.deepEqual(unsupported.preferences.settings, { locale: "ja", audioMasterVolume: 0.4 });
  }
});

test("file admission rejects malformed live profile values while preserving compatible old values and opaque slots", async () => {
  const poisoned = { toString: 0, valueOf: 0 };
  const examples = [
    buildSaveExport({ player: { level: poisoned } }),
    buildSaveExport({ player: { exp: [poisoned] } }),
    buildSaveExport({ dungeon: poisoned }),
    buildSaveExport({ blockDim: { block3Index: poisoned } }),
    buildSaveExport({ viewZoom: { scene: poisoned } }),
    buildSaveExport({ detailDraft: { bookmarks: [{ generationWeights: { "generator:field": poisoned } }] } }),
    buildSaveExport({ settings: { audioBgmVolume: poisoned } }),
    buildSaveExport({ settings: { gamepad: { innerDeadzone: poisoned } } }),
    buildSaveExport({}, { schemaVersion: poisoned, settings: {} }),
    buildSaveExport({}, { schemaVersion: 3, settings: { audioMasterVolume: poisoned } }),
    { ...buildSaveExport({}), clearReceipts: [{ receiptId: "example", runtimeCommittedAt: poisoned }] }
  ];
  for (const input of examples) {
    const file = { name: "bad-save.json", text: async () => JSON.stringify(input) };
    await assert.rejects(readSelectedSaveFile(file, () => true), { code: "E_SAVE_CORRUPT" });
  }

  const old = {
    player: { level: "45", exp: "673", kills: 3 }, generatorIndex: "1", blockDim: { nested: "31" },
    detailDraft: { generatorWeights: { field: "2" } },
    adventureSaves: { "future-mode": { version: 15, payload: poisoned } },
    futureExtension: poisoned
  };
  assert.deepEqual(parseSaveExport(JSON.stringify(buildSaveExport(old))).save, old);
});

test("a released save read cannot replace a later choice or revive a cancelled import", async () => {
  let finish, reject;
  let owner = "A";
  const previous = readSelectedSaveFile({
    name: "A.json", text: () => new Promise(resolve => { finish = resolve; })
  }, () => owner === "A");
  owner = "B";
  const current = await readSelectedSaveFile({
    name: "B.json", text: async () => JSON.stringify(buildSaveExport({ player: { level: 5 } }))
  }, () => owner === "B");
  finish("unreadable old selection");
  assert.equal(await previous, null);
  assert.equal(current.name, "B.json");
  assert.equal(current.save.player.level, 5);
  const cancelled = readSelectedSaveFile({
    name: "B.json", text: () => new Promise((_, fail) => { reject = fail; })
  }, () => owner === "B");
  owner = null;
  reject(new Error("released file read"));
  assert.equal(await cancelled, null);
});
