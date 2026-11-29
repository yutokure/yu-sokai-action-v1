// Run with an isolated Chromium profile prepared at --url with the desired packs.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const arg = name => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const url = arg('url'), profile = arg('profile'), output = arg('output');
const legacyOnly = arg('legacy-only') === 'true';
assert.ok(url && profile && output, 'Pass --url, --profile and --output for an isolated prepared test profile');
const { chromium } = createRequire(import.meta.url)('playwright');
const report = { url, legacyOnly, status: 'RUNNING', cases: [], pageErrors: [], observerSha256: createHash('sha256')
  .update(await fs.readFile(new URL(import.meta.url))).digest('hex') };
await fs.mkdir(path.dirname(output), { recursive: true });
const write = async () => fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
const checkpoint = async (name, fields) => {
  report.cases.push({ name, status: 'PASS', ...fields });
  await write();
  console.log(name);
};

let context, page;
const ready = () => page.waitForFunction(() => {
  const s = window.__yuDebug?.state;
  return s?.saveReady && s.modulesReady && s.gameplayGenerationCatalogReady;
}, null, { timeout: 180000 });
const read = () => page.evaluate(() => {
  const d = window.__yuDebug, s = d.state, saved = d.currentMugen, life = d.getLifecycleState();
  return { screen: s.screen, ready: s.map?.floorGenerationReady, entryMode: s.entryMode, seed: s.seed, floor: s.floor,
    type: s.map?.generationType, sourceSystem: s.map?.generationSourceSystem, runId: life.runLineage?.runId,
    worldId: s.map?.mmeIdentity?.logicalWorldId, faultCount: s.frameSafety.diagnostics.length,
    normalSelection: { world: s.world, dungeon: s.dungeon },
    mode: s.explorationMode, titleExploration: s.explorationSelection, stairsOpen: s.stairs?.active,
    bounds: { width: s.map?.width, height: s.map?.height },
    enemyLevels: s.enemies.map(enemy => enemy.level), bosses: s.enemies.filter(enemy => enemy.boss).length,
    player: { level: s.player.level, exp: s.player.exp, kills: s.player.kills, hp: s.player.hp },
    stats: d.getRunStats(), progress: d.getMugenProgress().display,
    failure: s.generationUi?.failure, toast: s.toast, specialMugen: s.specialDungeons.mugen,
    outerFloor: saved?.outerFloor, phase: saved?.phase, drawIndex: saved?.current?.drawIndex,
    sourceGroup: saved?.current?.sourceGroup, completedWorlds: saved?.completedWorlds,
    migration: saved?.migrationFrom, previousClearReceiptId: saved?.previousClearReceiptId,
    clearReceipt: saved?.clearReceipt, clearHistory: life.clearHistory,
    durable: life.persistence.durable, failures: life.persistence.failures,
    diagnostics: s.generationCatalogDiagnostics.filter(row => row.code === 'E_MUGEN_DRAFT_GENERATION' || row.code === 'E_HYBRID_DURABILITY') };
});
const savedSlots = () => page.evaluate(async () => {
  const { openAppDatabase } = await import('/src/database.js');
  const db = await openAppDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('data').objectStore('data').get('save');
      request.onsuccess = () => {
        const { currentMugen, mmeHybrid, specialDungeons, mugenBranches } = request.result;
        resolve({ currentMugen, mmeHybrid, specialDungeons, mugenBranches });
      };
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
});
const leave = () => page.evaluate(async () => {
  const d = window.__yuDebug;
  if (d.state.screen === 'playing' || d.state.screen === 'pause') await d.finishRun('manual');
  if (d.state.screen === 'result') await d.dismissResult();
});
const loadSlots = async (legacy = null, { currentMugen = null, mmeHybrid = null, exploration = true, clearedLegacy = null } = {}) => {
  await leave();
  assert.equal(await page.evaluate(async ({ legacy, currentMugen, mmeHybrid, clearedLegacy }) => {
    const d = window.__yuDebug, payload = JSON.parse(d.exportSaveData());
    payload.save.currentMugen = currentMugen;
    payload.save.mmeHybrid = mmeHybrid;
    payload.save.specialDungeons = legacy ? { mugen: legacy } : {};
    delete payload.save.mugenBranches;
    delete payload.save.mugenAdventureStats;
    if (clearedLegacy) {
      const { createLegacySpecialClear } = await import('/src/mme-current-hybrid.js');
      const { createRunLineage } = await import('/src/run-lineage.js');
      const { createClearReceipt } = await import('/src/worldgen45/mme-floor-lifecycle.js');
      const { SPECIAL_DUNGEON_FLOOR_SEED_STEP } = await import('/src/special-dungeons.js');
      const { rootSeed, outerFloor: floor } = clearedLegacy;
      const runLineage = createRunLineage({ profileNonce: 'level-test-profile', runSerial: 1, hostSessionId: 'level-test-host',
        rootSeed: rootSeed + floor * SPECIAL_DUNGEON_FLOOR_SEED_STEP, mode: 'combat', world: 'A', dungeon: 1 });
      const receipt = createClearReceipt(runLineage, { floor, clearBehavior: 'title', now: '2026-11-21T00:00:00Z' });
      payload.save.mugenBranches = { legacySpecial: createLegacySpecialClear({ ...clearedLegacy, receipt }) };
    }
    return (await d.importSaveData(JSON.stringify(payload))).durable;
  }, { legacy, currentMugen, mmeHybrid, clearedLegacy }), true);
  await ready();
  await page.evaluate(async exploration => {
    const d = window.__yuDebug;
    d.setExplorationMode(exploration);
    d.setAutoBattle(false);
    await d.saveNow();
  }, exploration);
};
const waitForFloorSave = async (after = 0) => {
  const handle = await page.waitForFunction(after => {
    const commit = window.__yuDebug.state.persistence.durable;
    return commit?.reason === 'hybrid-floor-commit' && commit.localSerial > after ? commit.localSerial : false;
  }, after);
  try { return await handle.jsonValue(); } finally { await handle.dispose(); }
};
const waitForScreen = screen => page.waitForFunction(screen => window.__yuDebug.state.screen === screen, screen);
const canvasLabels = () => page.evaluate(() => {
  const labels = [];
  const prototype = CanvasRenderingContext2D.prototype;
  const fillText = prototype.fillText;
  prototype.fillText = function (value, ...args) {
    labels.push(String(value));
    return fillText.call(this, value, ...args);
  };
  try { window.advanceTime(0); } finally { prototype.fillText = fillText; }
  return labels;
});
const press = async key => {
  await page.keyboard.press(key);
  await page.evaluate(() => window.advanceTime(34));
};
async function assertMMEEnemies(level) {
  const roster = await page.evaluate(async level => {
    const { enemyStats } = await import('/src/math.js');
    const { enemies, map } = window.__yuDebug.state;
    const expected = enemyStats(level);
    return { count: enemies.length, firstLevel: enemies[0]?.level, objective: Boolean(map.objectiveHandoff),
      matches: enemies.every(enemy => !enemy.boss && enemy.level === expected.level
        && enemy.maxHp === expected.maxHp && enemy.attack === expected.attack && enemy.defense === expected.defense) };
  }, level);
  assert.ok(roster.count > 0 && roster.objective && roster.matches, `MME Lv ${level}: ${JSON.stringify(roster)}`);
  return roster;
}
const assertCanvasLabel = async (pattern, location) => {
  assert.ok((await canvasLabels()).some(label => pattern.test(label)), `Floor label missing from ${location}`);
};
const beginMugen = async (seed, observeLoading = false) => {
  const started = performance.now();
  const attempt = await page.evaluate(async ({ seed, observeLoading }) => {
    const d = window.__yuDebug;
    const firstRequest = d.state.generationUi.requestId;
    const evidence = { stages: [], firstAdmission: null };
    const watch = ['MOD・Runtime確認中', 'ワールド抽選中', 'ワールド生成中', '描画準備中'];
    const canvas = CanvasRenderingContext2D.prototype;
    const fillText = canvas.fillText;
    const { Mod3Runtime } = observeLoading ? await import('/src/mods3/runtime.js') : {};
    const admission = Mod3Runtime?.prototype.assertActivePackIdentitySupported;
    if (observeLoading) {
      canvas.fillText = function (value, ...args) {
        if (watch.includes(value) && !evidence.stages.includes(value)) evidence.stages.push(value);
        return fillText.call(this, value, ...args);
      };
      Mod3Runtime.prototype.assertActivePackIdentitySupported = function (...args) {
        const { requestId, paintReadyAt, loadingFirstRenderedAt, mugenStage } = d.state.generationUi;
        evidence.firstAdmission ??= { screen: d.state.screen, requestId, paintReadyAt, loadingFirstRenderedAt,
          mugenStage, observedAt: performance.now() };
        return admission.apply(this, args);
      };
    }
    const start = performance.now();
    let accepted;
    try { accepted = await d.startMugenHybrid({ seed }); } finally {
      if (observeLoading) {
        canvas.fillText = fillText;
        Mod3Runtime.prototype.assertActivePackIdentitySupported = admission;
      }
    }
    const generation = d.state.generationUi;
    return { accepted, untilGenerationMs: generation.requestId === firstRequest + 1
      ? generation.loadingRenderRequestedAt - start : null, evidence };
  }, { seed, observeLoading });
  assert.equal(attempt.accepted, true, JSON.stringify(await read()));
  const elapsedMs = performance.now() - started;
  const row = await read();
  assert.equal(row.screen, 'playing', JSON.stringify(row));
  assert.equal(row.ready, true);
  assert.equal(row.faultCount, 0);
  if (observeLoading) {
    const { stages, firstAdmission } = attempt.evidence;
    assert.deepEqual(stages, ['MOD・Runtime確認中', 'ワールド抽選中', 'ワールド生成中', '描画準備中']);
    assert.equal(firstAdmission.screen, 'generation');
    assert.equal(firstAdmission.mugenStage, 'eligibility');
    assert.ok(firstAdmission.loadingFirstRenderedAt <= firstAdmission.paintReadyAt
      && firstAdmission.paintReadyAt <= firstAdmission.observedAt && firstAdmission.paintReadyAt > 0);
    assert.ok(Number.isFinite(attempt.untilGenerationMs), 'Mugen entered loading more than once');
  }
  return { ...row, elapsedMs, untilGenerationMs: attempt.untilGenerationMs,
    ...(observeLoading ? { loading: attempt.evidence } : {}) };
};

async function verifyFloorSurfaces({ outerFloor, innerFloor, totalFloors, toast }) {
  const floorText = new RegExp(`ムゲンジゲン ${outerFloor}F`);
  assert.match(toast, floorText);
  if (innerFloor !== null) assert.match(toast, new RegExp(`${innerFloor}F/${totalFloors}F`));
  await page.evaluate(() => { window.__yuDebug.state.toastTimer = 0; });
  await assertCanvasLabel(floorText, 'HUD');
  await press('m');
  await waitForScreen('map');
  await assertCanvasLabel(floorText, 'full map');
  await press('x');
  await assertCanvasLabel(floorText, 'full map details');
  await press('Escape');
  await waitForScreen('playing');
  await page.evaluate(() => window.__yuDebug.pause());
  await waitForScreen('pause');
  await assertCanvasLabel(floorText, 'pause');
  await page.evaluate(() => window.__yuDebug.resume());
  await waitForScreen('playing');
}

async function walkToTerminal(test) {
  const started = performance.now();
  const accepted = await page.evaluate(() => {
    const d = window.__yuDebug, s = d.state;
    if (!s.stairs.active) d.defeatAll();
    return d.navigateToPoint({ x: s.stairs.x, y: s.stairs.y });
  });
  assert.equal(accepted, true, 'Active stairs must admit normal navigation');
  for (let attempt = 0; attempt < 1000; attempt++) {
    await page.evaluate(() => {
      const s = window.__yuDebug.state;
      for (let tick = 0; tick < 3 && s.screen === 'playing'; tick++) window.advanceTime(100);
    });
    const row = await read();
    if (test(row)) return { ...row, navigationAndClearMs: performance.now() - started };
    assert.notEqual(row.screen, 'diagnostic-safe');
    await page.waitForTimeout(8);
  }
  throw Error(`CLEAR did not settle: ${JSON.stringify(await read())}`);
}

try {
  context = await chromium.launchPersistentContext(profile, { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true, viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', args: ['--no-sandbox', '--disable-dev-shm-usage',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  page = context.pages()[0] || await context.newPage();
  page.on('pageerror', error => report.pageErrors.push(String(error.stack || error)));
  page.on('crash', () => { report.pageErrors.push('Chromium renderer crashed'); void page.close().catch(() => {}); });
  page.on('dialog', dialog => dialog.accept());
  await page.goto(url, { waitUntil: 'commit', timeout: 180000 });
  await ready();
  report.chromium = context.browser()?.version();
  report.runtime = await page.evaluate(() => {
    const { buildId, loadGeneration, modSetHash, packs } = window.__yuDebug.getPlayableRuntime();
    return { buildId, loadGeneration, modSetHash, packs };
  });
  if (arg('runtime-build-id')) assert.equal(report.runtime.buildId, arg('runtime-build-id'));
  assert.equal(report.runtime.packs.length, Number(arg('packs') ?? 68));
  await write();

  const plan = await page.evaluate(async legacyOnly => {
    const d = window.__yuDebug;
    const { buildCurrentPoolCandidates, drawCurrentPlayable } = await import('/src/mme-current-pool.js');
    const { CURRENT_HYBRID_SCHEMA } = await import('/src/mme-current-hybrid.js');
    const { mugenFloorGameplay } = await import('/src/mugen-gameplay.js');
    const { loadGeneration, modSetHash, packs } = d.getPlayableRuntime();
    const snapshot = { loadGeneration, modSetHash, packs };
    const candidates = buildCurrentPoolCandidates({ gameplayCatalog: d.state.gameplayGenerationCatalog });
    const plans = {};
    const standardGenerators = new Set(d.state.gameplayGenerationCatalog
      .filter(entry => entry.kind === 'generator' && entry.sourceSystem !== 'worldgen45' && !entry.internalOnly)
      .map(entry => entry.key));
    const unavailable = new Set(d.state.mmeCurrentCatalog.filter(row => row.state === 'UNAVAILABLE')
      .map(row => `mme:${row.logicalWorldId}`));
    // Planning uses only draw metadata. Actual Host admission and generation
    // are required and separately asserted for every selected group below.
    for (let rootSeed = 0; rootSeed < 512 && Object.keys(plans).length < (legacyOnly ? 2 : 4); rootSeed++) {
      const result = await drawCurrentPlayable({ candidates, snapshot, rootSeed, drawIndex: 0,
        resolveCurrentPlayable: intent => unavailable.has(intent.candidateId) ? { ok: false } : intent });
      if (!result.ok || (result.selected.sourceGroup === 'LEGACY' && !standardGenerators.has(result.selected.candidateId))) continue;
      const sourceGroup = result.selected.sourceGroup;
      if (legacyOnly && sourceGroup !== 'LEGACY') continue;
      const gameplay = mugenFloorGameplay({ schemaVersion: CURRENT_HYBRID_SCHEMA, phase: 'DRAFT', outerFloor: 1,
        current: { floor: 1, sourceGroup, worldSeed: result.selected.seed } });
      const key = sourceGroup === 'LEGACY' && gameplay.explorationMode ? 'LEGACY_EMPTY' : sourceGroup;
      const entry = d.state.gameplayGenerationCatalog.find(entry => entry.key === result.selected.candidateId);
      plans[key] ??= { rootSeed, candidateId: result.selected.candidateId, seed: result.selected.seed,
        generationType: entry ? { kind: entry.kind, id: entry.id } : null };
    }
    return plans;
  }, legacyOnly);
  assert.deepEqual(Object.keys(plan).sort(), legacyOnly ? ['LEGACY', 'LEGACY_EMPTY'] : ['LEGACY', 'LEGACY_EMPTY', 'MME', 'WG45']);
  report.plan = plan;

  await loadSlots();
  const standard = await beginMugen(plan.LEGACY.rootSeed, true);
  assert.equal(standard.sourceGroup, 'LEGACY');
  assert.deepEqual(standard.type, plan.LEGACY.generationType);
  assert.equal(standard.titleExploration, true);
  assert.equal(standard.stairsOpen, false);
  assert.ok(standard.enemyLevels.length > 0 && standard.enemyLevels.length <= 50);
  assert.ok(standard.enemyLevels.every(level => level === standard.outerFloor));
  assert.equal(standard.bosses, 0);
  assert.ok(Object.values(standard.bounds).every(size => size >= 15 && size <= 50));
  await verifyFloorSurfaces({ ...standard.progress, toast: standard.toast });
  await waitForFloorSave();
  await page.evaluate(() => window.__yuDebug.mex118InjectStorageFault('abort-before-complete', { reason: 'hybrid-clear-commit' }));
  const stopped = await walkToTerminal(row => row.phase === 'CLEARED' && row.diagnostics.at(-1)?.code === 'E_HYBRID_DURABILITY');
  assert.equal(stopped.drawIndex, 0);
  assert.equal(stopped.completedWorlds, 1);
  assert.equal((await savedSlots()).currentMugen.phase, 'ACTIVE');
  const replay = await page.evaluate(() => window.__yuDebug.mex118ReplayClearCommit());
  assert.equal(replay.historyUnchanged, true);
  const retried = await beginMugen(plan.LEGACY.rootSeed);
  assert.equal(retried.drawIndex, 1);
  assert.equal(retried.previousClearReceiptId, stopped.clearReceipt.receiptId);
  assert.equal(retried.clearHistory.filter(row => row.receiptId === stopped.clearReceipt.receiptId).length, 1);
  assert.ok(stopped.stats.totalExp > 0);
  assert.equal(stopped.stats.kills, standard.enemyLevels.length);
  assert.deepEqual(retried.stats, stopped.stats);
  assert.deepEqual(retried.player, stopped.player);
  const prior = await page.evaluate(async () => {
    const d = window.__yuDebug;
    const hp = d.hurtPlayer(3).hp;
    await d.finishRun('manual');
    return { hp };
  });
  await page.reload({ waitUntil: 'commit', timeout: 180000 });
  await ready();
  const reopened = await beginMugen();
  assert.equal(reopened.runId, retried.runId);
  assert.equal(reopened.outerFloor, retried.outerFloor);
  assert.deepEqual(reopened.stats, stopped.stats);
  assert.deepEqual(reopened.player, { ...retried.player, hp: prior.hp });
  await checkpoint('legacy combat with title exploration ON, Floor displays, durable CLEAR retry and adventure continuity', { standard, stopped, replay, retried, reopened });

  await loadSlots(null, { exploration: false });
  const empty = await beginMugen(plan.LEGACY_EMPTY.rootSeed);
  assert.equal(empty.sourceGroup, 'LEGACY');
  assert.equal(empty.titleExploration, false);
  assert.equal(empty.stairsOpen, true);
  assert.deepEqual(empty.enemyLevels, []);
  await waitForFloorSave();
  const primary = (await savedSlots()).currentMugen;
  await checkpoint('legacy empty Floor with title exploration OFF', { empty });

  if (!legacyOnly) {
    await loadSlots();
    const wg45 = await beginMugen(plan.WG45.rootSeed);
    assert.equal(wg45.sourceGroup, 'WG45');
    assert.equal(wg45.sourceSystem, 'worldgen45');
    assert.equal(wg45.floor, 1);
    await waitForFloorSave();
    await page.reload({ waitUntil: 'commit', timeout: 180000 });
    await ready();
    const resumed = await beginMugen(plan.WG45.rootSeed);
    assert.equal(resumed.runId, wg45.runId);
    assert.equal(resumed.seed, wg45.seed);
    assert.deepEqual(resumed.type, wg45.type);
    const wg45Next = await walkToTerminal(row => row.ready && row.screen === 'playing' && row.drawIndex === 1);
    assert.equal(wg45Next.completedWorlds, 1);
    assert.equal(wg45Next.clearHistory.filter(row => row.runId === wg45.runId && row.terminalFloor === 1).length, 1);
    await checkpoint('WG4.5 1F save, reload and CLEAR draw', { wg45, resumed, wg45Next });
  }

  // The older progress record predates generator pinning. A broken old Hybrid
  // is intentionally retained in the same profile to witness a real refusal.
  const legacy = { floor: 37, seed: plan.LEGACY.rootSeed };
  const invalidHybrid = { schemaVersion: 'unsupported-historical-fixture', outerFloor: 400 };
  await loadSlots(legacy, { currentMugen: primary, mmeHybrid: invalidHybrid });
  await page.reload({ waitUntil: 'commit', timeout: 180000 });
  await ready();
  await page.evaluate(() => window.__yuDebug.openSpecialDungeonMenu());
  await press('Enter');
  await waitForScreen('mugen-resume');
  await assertCanvasLabel(/現行・統合.*ムゲンジゲン 1F/, 'current save option');
  await assertCanvasLabel(/旧MME Hybrid.*ムゲンジゲン 400F/, 'old Hybrid save option');
  await assertCanvasLabel(/旧特殊ダンジョン.*ムゲンジゲン 37F/, 'old special save option');
  const threeSlots = await savedSlots();
  await press('ArrowDown');
  await press('Enter');
  await page.waitForFunction(() => window.__yuDebug.state.toast.includes('Unsupported hybrid save version'));
  assert.deepEqual(await savedSlots(), threeSlots);

  await page.evaluate(() => window.__yuDebug.openSpecialDungeonMenu());
  await press('Enter');
  await press('ArrowDown');
  await page.waitForFunction(() => window.__yuDebug.state.mugenResumeFocus === 1);
  await press('ArrowDown');
  await page.waitForFunction(() => window.__yuDebug.state.mugenResumeFocus === 2);
  await press('Enter');
  await waitForScreen('playing');
  const restored = await read();
  assert.equal(restored.entryMode, 'special');
  assert.equal(restored.floor, legacy.floor);
  assert.equal(restored.seed, legacy.seed + legacy.floor * 101);
  assert.ok(restored.type?.id);
  await verifyFloorSurfaces({ ...restored.progress, toast: restored.toast });
  const migrated = await walkToTerminal(row => row.ready && row.screen === 'playing' && row.migration?.sourceSlot === 'special:mugen');
  assert.equal(migrated.outerFloor, legacy.floor + 1);
  assert.equal(migrated.drawIndex, 0);
  if (migrated.sourceGroup === 'LEGACY') {
    assert.ok(migrated.enemyLevels.every(level => level === migrated.outerFloor));
    assert.equal(migrated.bosses, 0);
  }
  assert.deepEqual(migrated.specialMugen, { ...legacy, generationType: restored.type });
  assert.equal(migrated.clearHistory.filter(row => row.receiptId === migrated.migration.clearReceiptId && row.terminalFloor === legacy.floor).length, 1);
  await waitForFloorSave();
  const migratedSlots = await savedSlots();
  assert.deepEqual(migratedSlots.currentMugen, threeSlots.currentMugen);
  assert.deepEqual(migratedSlots.mmeHybrid, threeSlots.mmeHybrid);
  assert.equal(migratedSlots.mugenBranches.legacySpecial.outerFloor, legacy.floor + 1);
  await checkpoint('keyboard save selection retains other slots and migrates the chosen legacy Floor after CLEAR', { fixture: legacy, restored, migrated });

  if (!legacyOnly) {
    await loadSlots();
    const beforeRejection = await savedSlots();
    await page.evaluate(async () => {
      const d = window.__yuDebug;
      const { Mod3Runtime } = await import('/src/mods3/runtime.js');
      const original = Mod3Runtime.prototype.createWorldGeographyContinuationDescriptor;
      Mod3Runtime.prototype.createWorldGeographyContinuationDescriptor = function () {
        Mod3Runtime.prototype.createWorldGeographyContinuationDescriptor = original;
        throw Object.assign(new Error('injected continuation rejection'), { code: 'E_TEST_GEOGRAPHY_CONTINUATION' });
      };
      d.startSpecialDungeon('mme');
    });
    await page.locator('#mme-entry-seed').fill('104729');
    await page.locator('#mme-direct-world').selectOption('mme-01-01');
    await page.locator('#mme-direct-start').click();
    await page.waitForFunction(() => document.querySelector('#mme-entry-status').textContent.includes('injected continuation rejection'));
    const rejectedDirect = await read();
    assert.equal(rejectedDirect.screen, 'mme-hub');
    assert.equal(rejectedDirect.failure.code, 'E_TEST_GEOGRAPHY_CONTINUATION');
    assert.equal(rejectedDirect.failure.stage, 'world-geography-continuation');
    assert.equal(rejectedDirect.failure.logicalWorldId, 'mme-01-01');
    assert.equal(rejectedDirect.failure.seed, 104729);
    assert.equal(rejectedDirect.failure.floor, 1);
    assert.deepEqual(await savedSlots(), beforeRejection);
    await checkpoint('direct continuation failure returns to the visible picker with its cause', { rejectedDirect });

    // Construct only the earlier CLEAR boundary. The following MME draw,
    // transitions, saves and reloads go through the live Host.
    await loadSlots(null, { clearedLegacy: { rootSeed: plan.MME.rootSeed, outerFloor: 37 } });
    await page.evaluate(async () => {
      const { state } = window.__yuDebug;
      state.world = 'D';
      state.dungeon = 5;
      const { Mod3Runtime } = await import('/src/mods3/runtime.js');
      const original = Mod3Runtime.prototype.createGameplayWorld;
      Mod3Runtime.prototype.createGameplayWorld = function (...args) {
        if (window.__yuDebug.state.generationUi.status === 'running' && args[1]?.mmeProfile) {
          Mod3Runtime.prototype.createGameplayWorld = original;
          throw Object.assign(new Error('injected rejection of one Mugen draft'), { code: 'E_TEST_MUGEN_GENERATION' });
        }
        return original.apply(this, args);
      };
      window.__yuDebug.openSpecialDungeonMenu();
    });
    const recovered = await beginMugen(plan.MME.rootSeed);
    const rejection = recovered.diagnostics.at(-1);
    assert.equal(rejection.code, 'E_MUGEN_DRAFT_GENERATION');
    assert.equal(rejection.causeCode, 'E_TEST_MUGEN_GENERATION');
    assert.equal(rejection.logicalWorldId, plan.MME.candidateId.slice(4));
    assert.equal(rejection.seed, plan.MME.seed);
    assert.equal(rejection.floor, 1);
    assert.notEqual(recovered.worldId, rejection.logicalWorldId);
    assert.equal(recovered.drawIndex, 0);
    assert.equal(recovered.completedWorlds, 0);
    assert.equal(recovered.sourceGroup, 'MME');
    assert.equal(recovered.floor, 1);
    assert.equal(recovered.outerFloor, 38);
    assert.deepEqual(recovered.normalSelection, { world: 'D', dungeon: 5 });
    const firstRoster = await assertMMEEnemies(38);
    await verifyFloorSurfaces({ ...recovered.progress, toast: recovered.toast });
    const firstFloorSave = await waitForFloorSave();
    const experience = await page.evaluate(async () => {
      const { CONFIG, expForEnemy } = await import('/src/math.js');
      const d = window.__yuDebug, { player, enemies } = d.state;
      d.setLevel(38);
      let { level, exp } = player;
      let expected = 0;
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const earned = expForEnemy(level, 38);
        expected += earned;
        exp += earned;
        level += Math.floor(exp / CONFIG.expPerLevel);
        exp %= CONFIG.expPerLevel;
      }
      const before = d.getRunStats().totalExp;
      d.defeatAll();
      return { expected, actual: d.getRunStats().totalExp - before };
    });
    assert.ok(experience.expected > 0);
    assert.equal(experience.actual, experience.expected);
    const inner = await walkToTerminal(row => row.ready && row.screen === 'playing' && row.drawIndex === 0 && row.floor === 2);
    assert.equal(inner.runId, recovered.runId);
    assert.equal(inner.worldId, recovered.worldId);
    assert.equal(inner.outerFloor, recovered.outerFloor + 1);
    assert.equal(inner.titleExploration, true);
    const secondRoster = await assertMMEEnemies(39);
    await waitForFloorSave(firstFloorSave);
    const savedSecond = (await savedSlots()).mugenBranches.legacySpecial;
    assert.equal(savedSecond.current.floor, 2);
    assert.equal(savedSecond.outerFloor, 39);
    await page.reload({ waitUntil: 'commit', timeout: 180000 });
    await ready();
    const resumedInner = await beginMugen();
    assert.equal(resumedInner.runId, inner.runId);
    assert.equal(resumedInner.floor, 2);
    assert.equal(resumedInner.outerFloor, inner.outerFloor);
    assert.equal(resumedInner.seed, inner.seed);
    assert.deepEqual(resumedInner.enemyLevels, inner.enemyLevels);
    assert.deepEqual(await assertMMEEnemies(39), secondRoster);
    const third = await walkToTerminal(row => row.ready && row.screen === 'playing' && row.drawIndex === 0 && row.floor === 3);
    assert.equal(third.runId, recovered.runId);
    assert.equal(third.worldId, recovered.worldId);
    assert.equal(third.outerFloor, 40);
    const thirdRoster = await assertMMEEnemies(40);
    await checkpoint('MME internal Floors 1–3 at cumulative 38–40 keep their Objective, enemy stats, EXP and reload', {
      recovered, inner, resumedInner, third, firstRoster, secondRoster, thirdRoster, experience,
      savedSecond: { floor: savedSecond.current.floor, outerFloor: savedSecond.outerFloor, integrity: savedSecond.integrity }
    });
  }

  const inert = report.runtime.packs.find(pack => pack.id.startsWith('r6x-audit-inert-'));
  if (inert) {
    await loadSlots();
    const freshness = await page.evaluate(async ({ id, version }) => {
      const d = window.__yuDebug;
      const stale = d.preparePlayableSelection('generator:rooms', 104729);
      const managed = d.getMod3Packages().packages.find(pack => !pack.enabled && pack.id.startsWith('r6x-audit-inert-'));
      await d.setMod3Enabled(managed?.key ?? `${id}@${version}`, Boolean(managed));
      const fresh = d.preparePlayableSelection('generator:rooms', 104729);
      const refused = !await d.startPlayableSelection(stale);
      return { refused, toast: d.state.toast, before: stale.snapshot.loadGeneration, after: fresh.snapshot.loadGeneration,
        oldPackCount: stale.snapshot.packs.length, newPackCount: fresh.snapshot.packs.length, delta: managed ? 1 : -1 };
    }, inert);
    assert.equal(freshness.refused, true);
    assert.match(freshness.toast, /E_PLAYABLE_STALE/);
    assert.ok(freshness.after > freshness.before);
    assert.equal(freshness.newPackCount, freshness.oldPackCount + freshness.delta);
    await checkpoint('Runtime change invalidates prepared admission', { freshness });
  }
  assert.deepEqual(report.pageErrors, []);
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.failure = String(error.stack || error);
  report.failureState = page ? await read().catch(() => null) : null;
  process.exitCode = 1;
  console.error(report.failure);
} finally {
  await context?.close();
  await write();
}
