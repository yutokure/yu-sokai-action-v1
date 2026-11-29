import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  activeMod3RenderSettings,
  mod3CommittedRenderQuality,
  mod3EnvironmentSourceCacheKey,
  mod3VisualTransactionSnapshot,
  snapshotMod3RenderSettings
} from "../src/visual3/mod3-render-settings.js";
import {
  beginMod3VisualTransaction,
  commitMod3VisualTransaction,
  failMod3VisualTransaction
} from "../src/visual3/mod3-visual-transaction.js";
import { resolveDecorationPlacements } from "../src/visual3/visual-recipes.js";

const MAIN_SOURCE = await readFile(new URL("../src/main.js", import.meta.url), "utf8");

test("MOD3 render settings are a normalized immutable copy of desired preferences", () => {
  const preferences = {
    environmentVisualQuality: "high",
    modEnvironmentDensity: "low",
    effects: "low",
    reduceModDarkness: 1,
    reduceModFlashing: 0,
    reduceModGlow: false,
    reduceModScreenEffects: false
  };
  const snapshot = snapshotMod3RenderSettings(preferences);
  preferences.environmentVisualQuality = "off";
  preferences.modEnvironmentDensity = "hidden";
  preferences.effects = "high";
  preferences.reduceModDarkness = false;

  assert.deepEqual(snapshot, {
    modEnvironmentFxEnabled: true,
    environmentVisualQuality: "high",
    environmentDensity: "low",
    reduceDarkness: true,
    reduceFlashing: false,
    reduceGlow: true,
    reduceScreenEffects: true,
    lowEffects: true
  });
  assert.equal(Object.isFrozen(snapshot), true);
});

test("MOD3 transaction telemetry and active settings ignore pending candidate semantics", () => {
  const activeSettings = snapshotMod3RenderSettings({ environmentVisualQuality: "standard" });
  const pendingSettings = snapshotMod3RenderSettings({ environmentVisualQuality: "high" });
  const active = { prepareGeneration: 11, ready: true, renderSettings: activeSettings };
  const pending = { prepareGeneration: 12, ready: false, renderSettings: pendingSettings };
  const map = { mod3Visual: active, mod3VisualPending: pending };
  const desired = {
    environmentVisualQuality: "off",
    modEnvironmentDensity: "high",
    reduceModFlashing: false
  };

  assert.equal(activeMod3RenderSettings(map), activeSettings);
  assert.deepEqual(mod3VisualTransactionSnapshot(map, desired), {
    active: { generation: 11, identity: 11, quality: "standard", ready: true },
    pending: { generation: 12, identity: 12, quality: "high", ready: false },
    desired: {
      quality: "off",
      renderSettings: {
        modEnvironmentFxEnabled: true,
        environmentVisualQuality: "off",
        environmentDensity: "high",
        reduceDarkness: false,
        reduceFlashing: false,
        reduceGlow: false,
        reduceScreenEffects: false,
        lowEffects: false
      }
    }
  });
  assert.equal(activeMod3RenderSettings({ mod3VisualPending: pending }), null);
  assert.equal(activeSettings.environmentVisualQuality, "standard");
});

test("delayed candidate keeps active decoration semantics until the synchronous commit", async () => {
  const preferences = { environmentVisualQuality: "standard" };
  const active = {
    prepareGeneration: 1,
    ready: true,
    disposed: false,
    renderSettings: snapshotMod3RenderSettings(preferences),
    resolver: { disposed: false }
  };
  const map = {
    mod3Visual: active,
    mod3VisualPending: null,
    mod3VisualPrepareGeneration: 1,
    renderChunks: new Map([['A', {}]])
  };
  const candidate = {
    prepareGeneration: null,
    ready: false,
    disposed: false,
    runtimeGeneration: 4,
    renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "high" }),
    resolver: { disposed: false }
  };
  const disposed = [];
  const disposeVisual = visual => {
    disposed.push(visual.prepareGeneration);
    visual.disposed = true;
  };
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  let releasePreparation;
  const preparationGate = new Promise(resolve => { releasePreparation = resolve; });
  const preparation = (async () => {
    await preparationGate;
    candidate.ready = true;
    return commitMod3VisualTransaction(map, candidate, generation, {
      renderChunks: new Map([['B', {}]])
    }, {
      isCurrentMap: current => current === map,
      isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
      disposeVisual
    });
  })();
  const highOnlyDecoration = {
    id: "test:high-only",
    placement: { mode: "random", density: 1 },
    entries: [{ id: "lamp", tint: "#ffffff", minimumQuality: "high" }]
  };
  const placementsForActive = () => resolveDecorationPlacements({
    sets: [highOnlyDecoration],
    tile: { collision: 0 },
    worldSeed: 7,
    x: 3,
    y: 5,
    quality: mod3CommittedRenderQuality(map.mod3Visual)
  });

  preferences.environmentVisualQuality = "high";
  const telemetry = mod3VisualTransactionSnapshot(map, preferences);
  assert.equal(telemetry.desired.quality, "high");
  assert.equal(telemetry.active.quality, "standard");
  assert.equal(telemetry.pending.quality, "high");
  assert.equal(telemetry.pending.ready, false);
  assert.equal(map.mod3Visual, active);
  assert.equal(placementsForActive().length, 0, "the ACTIVE standard resolver excludes high-only decorations");
  const pendingFrameSemantics = [placementsForActive(), placementsForActive()];
  assert.deepEqual(pendingFrameSemantics.map(rows => rows.length), [0, 0]);
  assert.equal(candidate.renderSettings.environmentVisualQuality, "high", "candidate settings survive later preference mutation");

  releasePreparation();
  assert.equal(await preparation, true);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(mod3CommittedRenderQuality(map.mod3Visual), "high");
  assert.equal(placementsForActive().length, 1, "the decoration appears only after the candidate commits");
  assert.deepEqual(disposed, [1]);
});

test("superseded candidate snapshots stay distinct and only off candidate commits", () => {
  const active = {
    prepareGeneration: 1,
    ready: true,
    disposed: false,
    renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "standard" }),
    resolver: { disposed: false }
  };
  const map = { mod3Visual: active, mod3VisualPending: null, mod3VisualPrepareGeneration: 1 };
  const disposed = [];
  const disposeVisual = visual => { visual.disposed = true; disposed.push(visual); };
  const candidateB = {
    ready: false,
    disposed: false,
    runtimeGeneration: 4,
    renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "high" }),
    resolver: { disposed: false }
  };
  const generationB = beginMod3VisualTransaction(map, candidateB, { disposeVisual });
  const candidateC = {
    ready: false,
    disposed: false,
    runtimeGeneration: 4,
    renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "off" }),
    resolver: { disposed: false }
  };
  const generationC = beginMod3VisualTransaction(map, candidateC, { disposeVisual });

  assert.equal(candidateB.renderSettings.environmentVisualQuality, "high");
  assert.equal(candidateC.renderSettings.environmentVisualQuality, "off");
  assert.equal(candidateB.disposed, true);
  assert.equal(activeMod3RenderSettings(map), active.renderSettings);
  assert.equal(mod3CommittedRenderQuality(map.mod3Visual), "standard");
  assert.equal(failMod3VisualTransaction(map, candidateB, generationB, { disposeVisual }), false);
  assert.equal(disposed.filter(visual => visual === candidateB).length, 1);

  candidateC.ready = true;
  assert.equal(commitMod3VisualTransaction(map, candidateC, generationC, {}, {
    isCurrentMap: current => current === map,
    isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
    disposeVisual
  }), true);
  assert.equal(map.mod3Visual, candidateC);
  assert.equal(mod3CommittedRenderQuality(map.mod3Visual), "off");
  assert.notEqual(map.mod3Visual, candidateB, "superseded B never becomes ACTIVE");
});

test("environment source cache key follows ACTIVE snapshot while a candidate is pending", () => {
  const active = { renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "standard" }) };
  const pending = { renderSettings: snapshotMod3RenderSettings({ environmentVisualQuality: "high" }) };
  const bounds = { minX: 1, minY: 2, maxX: 8, maxY: 9, spaces: new Set(["prop", "tile"]) };
  const activeKey = mod3EnvironmentSourceCacheKey(active, bounds);
  const desiredQuality = "high";

  assert.equal(desiredQuality, pending.renderSettings.environmentVisualQuality);
  assert.equal(mod3EnvironmentSourceCacheKey(active, bounds), activeKey);
  assert.match(activeKey, /:standard$/);
  assert.notEqual(mod3EnvironmentSourceCacheKey(pending, bounds), activeKey);
});

test("MOD3 rendering passes committed quality to its environment cache and decoration resolvers", () => {
  const bodyOf = name => {
    const start = MAIN_SOURCE.indexOf(`function ${name}(`);
    assert.notEqual(start, -1, `missing ${name}`);
    const next = MAIN_SOURCE.indexOf("\nfunction ", start + 1);
    return MAIN_SOURCE.slice(start, next < 0 ? undefined : next);
  };
  const environmentSources = bodyOf("mod3EnvironmentSources");
  const decorationCache = bodyOf("cachedMod3DecorationRows");
  const chunkedDecorationCache = bodyOf("cachedMod3DecorationChunks");
  const decorationRows = bodyOf("computeMod3DecorationRows");
  const terrainResolution = bodyOf("resolveVisualRecipeTerrain");

  assert.match(environmentSources, /mod3EnvironmentSourceCacheKey\(visual,/);
  assert.match(environmentSources, /quality: mod3CommittedRenderQuality\(visual\)/);
  assert.match(decorationCache, /quality: mod3CommittedRenderQuality\(visual\)/);
  assert.match(chunkedDecorationCache, /const quality = mod3CommittedRenderQuality\(visual\)/);
  assert.match(decorationRows, /const quality = mod3CommittedRenderQuality\(visual\)/);
  assert.match(terrainResolution, /renderQualityForMap\(map\)/);
  assert.doesNotMatch(environmentSources, /state\.settings\.environmentVisualQuality/);
  assert.doesNotMatch(decorationCache, /state\.settings\.environmentVisualQuality/);
  assert.doesNotMatch(chunkedDecorationCache, /state\.settings\.environmentVisualQuality/);
  assert.doesNotMatch(decorationRows, /state\.settings\.environmentVisualQuality/);
});

test("candidate rollback catch ends before post-commit map state and fault-scope work", () => {
  const start = MAIN_SOURCE.indexOf("async function prepareMod3Visuals(");
  const end = MAIN_SOURCE.indexOf("\nfunction startMod3VisualPreparation(", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const preparation = MAIN_SOURCE.slice(start, end);
  const catchStart = preparation.indexOf("} catch (error)");
  const postCommitStart = preparation.indexOf("  if (state.map === map) for (const [stage, action] of [", catchStart);

  assert.ok(catchStart >= 0);
  assert.ok(postCommitStart > catchStart);
  assert.match(preparation.slice(catchStart, postCommitStart), /failMod3VisualTransaction\(map, visual/);
  assert.match(preparation.slice(postCommitStart), /clear-visual-error/);
  assert.match(preparation.slice(postCommitStart), /clear-legacy-ambient/);
  assert.match(preparation.slice(postCommitStart), /begin-frame-fault-scope/);
  assert.doesNotMatch(preparation.slice(postCommitStart), /failMod3VisualTransaction\(/);
});

test("published visual remains eligible for audio and floor readiness after cleanup diagnostics", async () => {
  const preparationStart = MAIN_SOURCE.indexOf("async function prepareMod3Visuals(");
  const preparationEnd = MAIN_SOURCE.indexOf("\nfunction reportMod3VisualPostCommitDiagnostic(", preparationStart);
  const preparation = MAIN_SOURCE.slice(preparationStart, preparationEnd);
  const rebuildStart = MAIN_SOURCE.indexOf("function rebuildCurrentMapVisuals(");
  const rebuildEnd = MAIN_SOURCE.indexOf("\nfunction ", rebuildStart + 1);
  const rebuild = MAIN_SOURCE.slice(rebuildStart, rebuildEnd);
  const floorStart = MAIN_SOURCE.indexOf("function startFloorGeneration(");
  const floorEnd = MAIN_SOURCE.indexOf("\nfunction ", floorStart + 1);
  const floorGeneration = MAIN_SOURCE.slice(floorStart, floorEnd);

  assert.match(preparation, /onCleanupError: \(error, \{ owner \} = \{\}\) => reportMod3VisualPostCommitDiagnostic/);
  assert.match(preparation, /\["clear-visual-error"[\s\S]*\["clear-legacy-ambient"[\s\S]*\["begin-frame-fault-scope"/);
  assert.match(preparation, /catch \(error\) \{ reportMod3VisualPostCommitDiagnostic\(map, stage, error\); \}/);
  assert.match(preparation, /return visual;/);
  assert.ok(rebuild.indexOf("declareMod3MapAudio(visualMap)") >= 0);
  assert.ok(rebuild.indexOf("declareMod3MapAudio(visualMap)") < rebuild.indexOf("startMod3VisualPreparation(visualMap"));
  assert.match(rebuild, /visualReadyPromise\s*\.then\(visual => \{/);
  assert.match(rebuild, /if \(!isCommitted\) return null;[\s\S]*return prepareMod3Audio\(visualMap, visual\);/);
  assert.ok(floorGeneration.indexOf("await awaitMod3VisualReadiness(generatedMap)")
    < floorGeneration.indexOf('state.screen = "playing"'));
  assert.match(MAIN_SOURCE, /async function prepareMod3Audio\(map,[^\n]*\n[^\n]*\n\s*if \(map === state.map && state.screen === "generation"\) return null;/);
  assert.match(floorGeneration, /state.screen = "playing";[\s\S]*if \(generatedMap.mod3Visual\?\.ready\) \{\s*prepareMod3Audio\(generatedMap\)/);
});

test("each MOD3 visual setting routes through one mutually exclusive rebuild dispatch", () => {
  const toggle = /^function toggleSetting\([^\n]*\) \{\n([\s\S]*?)^\}/m.exec(MAIN_SOURCE)?.[1];
  assert.ok(toggle, "the real settings input handler is available");
  const mod3Indices = [0, 13, 16, 17, 18, 19, 20];

  assert.equal((toggle.match(/rebuildCurrentMapVisuals\(\);/g) || []).length, 2,
    "one MOD3 dispatch and one legacy dispatch remain");
  assert.equal((toggle.match(/if \(state\.map\?\.mod3 && mod3VisualSettingChanged\) rebuildCurrentMapVisuals\(\);/g) || []).length, 1);
  assert.match(toggle, /const mod3VisualSettingChanged = \[0, 13, 16, 17, 18, 19, 20\]\.includes\(index\);/);
  assert.match(toggle, /else if \(state\.map && \([\s\S]*\|\| index === 13[\s\S]*\)\) rebuildCurrentMapVisuals\(\);/);
  const settingBranches = toggle.slice(0, toggle.indexOf("const mod3VisualSettingChanged"));
  assert.doesNotMatch(settingBranches, /rebuildCurrentMapVisuals\(/, "settings all use the shared dispatch");
  for (const index of mod3Indices) {
    assert.ok(settingBranches.includes(`if (index === ${index})`), `missing setting branch ${index}`);
  }
  assert.match(MAIN_SOURCE, /toggleSetting\(index\) \{ toggleSetting\(Number\(index\)\); return state\.settings; \}/,
    "the browser diagnostic hook invokes the same setting path as the UI");
});
