import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "../server.mjs";

const option = name => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const generation = option("generation");
const output = option("output");
const mugenOutput = option("mugen-output");
const baseline = process.argv.includes("--baseline");
const audioDependencyBaseline = process.argv.includes("--audio-dependency-baseline");
assert.ok(generation && output, "Pass --generation=<authenticated managed generation directory> and --output=<report.json>");
const runtime = path.join(generation, "runtime");
const release = path.join(generation, "release");
const metadata = JSON.parse(await readFile(path.join(runtime, "runtime-release.json")));
const managed = JSON.parse(await readFile(path.join(release, "index.json"))).packages;
const bundled = JSON.parse(await readFile(path.join(runtime, "assets/bundled-mods-index.json"))).packs;
const hostPacks = [
  "yu-standard-tiles", "worldgen-biomes", "worldgen-research-algorithms", "worldgen45-showcase",
  "mega-mega-expansion-core", "mega-mega-expansion-t01"
];
const fantasyPacks = baseline || audioDependencyBaseline ? ["fantasy-realms-core", "fantasy-sylvan"] :
  ["fantasy-realms-core", "fantasy-sylvan", "fantasy-deepforge"];
const packages = new Map();
for (const id of [...(baseline || audioDependencyBaseline ? [] : hostPacks), ...fantasyPacks]) {
  const entry = managed.find(pack => pack.id === id);
  const pack = entry || bundled.find(pack => pack.id === id && !pack.restoreOnly);
  const file = entry ? path.join(release, pack.path) : path.resolve(pack.file);
  const sha256 = createHash("sha256").update(await readFile(file)).digest("hex");
  assert.equal(sha256, pack.sha256);
  packages.set(id, { file, sha256 });
}

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await startServer({ root: runtime, managed: false, port: 0 });
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(path.join(tmpdir(), "yu-playability-smoke-"));
const report = { buildId: metadata.buildId, baseline, audioDependencyBaseline, chromium: null, packages: [], cases: [], pageErrors: [] };
let context, page;
const ready = () => page.waitForFunction(() => {
  const state = window.__yuDebug?.state;
  return state?.modulesReady && state.saveReady && state.gameplayGenerationCatalogReady;
});
const observation = () => page.evaluate(() => {
  const debug = window.__yuDebug;
  const ownership = debug.audioSceneOwnership;
  return {
    floor: debug.state.floor,
    mapBackend: debug.state.map?.worldMap?.mode || null,
    core: debug.audio.bgmUrl,
    paused: debug.audio.paused,
    declared: debug.gameBgmOwnership || null,
    scene: ownership.activeOwner?.sceneId || null,
    modBgm: ownership.backendHandles.filter(handle => handle.bus === "mod-bgm" && !handle.ended && !handle.disposed).length,
    environmentLoops: ownership.backendHandles.filter(handle => handle.bus === "environment-loop" && !handle.ended && !handle.disposed).length,
    audioUrlReferences: ownership.activeSceneUrlReferences,
    quality: debug.state.settings.environmentVisualQuality,
    selectedTheme: JSON.parse(window.render_game_to_text()).map?.gameplayTheme || null,
    starts: structuredClone(window.audioStarts)
  };
});
const waitForModBgm = () => page.waitForFunction(() => window.__yuDebug.audioSceneOwnership.backendHandles
  .some(handle => handle.bus === "mod-bgm" && !handle.ended && !handle.disposed));
const waitForCoreBgm = () => page.waitForFunction(() => Boolean(window.__yuDebug.audio.bgmUrl));
const terrainIdentity = () => page.evaluate(async () => {
  const { map, floor } = window.__yuDebug.state;
  const cells = new Uint8Array(map.width * map.height);
  map.grid.forEach((row, index) => cells.set(row, index * map.width));
  const digest = await crypto.subtle.digest("SHA-256", cells);
  return { floor, seed: map.seed, terrain: Array.from(new Uint8Array(digest)) };
});
const decorationIdentity = () => page.evaluate(async () => {
  const debug = window.__yuDebug;
  const x = Math.floor(debug.state.player.x), y = Math.floor(debug.state.player.y);
  const { cached, equal } = debug.compareDecorationPlacementCache({ minX: x - 8, minY: y - 8, maxX: x + 8, maxY: y + 8 });
  const rows = cached.map(({ x, y, instanceId, hash }) => ({ x, y, instanceId, hash }));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(rows)));
  return { equal, rows: rows.length, sha256: Array.from(new Uint8Array(digest)) };
});
const leave = () => page.evaluate(async () => {
  const debug = window.__yuDebug;
  await debug.finishRun("manual");
  await debug.dismissResult();
});
const play = (candidate, { hold = false, holdBgm = false, fail = false, exploration = false, seed = 104729 } = {}) => page.evaluate(
  async ({ candidate, hold, holdBgm, fail, exploration, seed }) => {
    const debug = window.__yuDebug;
    window.audioStarts.length = 0;
    window.holdSceneAudio = hold;
    window.holdBgmTransport = holdBgm;
    window.releaseBgmTransport = null;
    window.failSceneBgm = fail;
    debug.setExplorationMode(exploration);
    debug.setAutoBattle(false);
    if (candidate.startsWith("generator:")) {
      if (debug.selectGenerationType("generator", candidate.slice(10)) < 0) throw new Error(`Missing ${candidate}`);
      await debug.start({ seed });
    } else {
      await debug.startPlayableSelection(debug.preparePlayableSelection(candidate, seed));
    }
    if (debug.state.screen !== "playing" || !debug.state.map?.floorGenerationReady) throw new Error(debug.state.toast);
  }, { candidate, hold, holdBgm, fail, exploration, seed }
);
const note = (name, data) => {
  report.cases.push({ name, ...data });
  console.log(name);
};
const attachAudioProbe = () => page.evaluate(async () => {
  const { AudioSceneRuntime3 } = await import("/src/audio3/audio-scene.js");
  const { ModAudioManager3 } = await import("/src/audio3/audio-manager.js");
  const enter = AudioSceneRuntime3.prototype.enter;
  const play = ModAudioManager3.prototype.play;
  const unlock = ModAudioManager3.prototype.unlock;
  window.audioStarts = [];
  async function holdAudioPreparation() {
    window.holdSceneAudio = false;
    await new Promise(resolve => { window.releaseSceneAudio = resolve; });
  }
  // The previous Runtime unlocked at the start of this preparation, before
  // clearing Core. The candidate starts transport inside the AudioScene.
  ModAudioManager3.prototype.unlock = async function (...args) {
    if (window.holdSceneAudio && new Error().stack.includes("prepareMod3AudioForMap")) await holdAudioPreparation();
    return unlock.apply(this, args);
  };
  AudioSceneRuntime3.prototype.enter = async function (scene, ...args) {
    if (scene.bgm && window.holdSceneAudio) await holdAudioPreparation();
    return enter.call(this, scene, ...args);
  };
  ModAudioManager3.prototype.play = async function (url, options) {
    if (options?.bus === "bgm" || options?.bus === "mod-bgm" || options?.bus === "environment-loop") {
      const attempt = { bus: options.bus, url, started: false, screen: window.__yuDebug.state.screen };
      window.audioStarts.push(attempt);
      if (options.bus === "mod-bgm" && window.failSceneBgm) return null;
      if (options.bus === "mod-bgm" && window.holdBgmTransport) {
        window.holdBgmTransport = false;
        await new Promise(resolve => { window.releaseBgmTransport = resolve; });
      }
      const handle = await play.call(this, url, options);
      attempt.started = Boolean(handle);
      return handle;
    }
    return play.call(this, url, options);
  };
});

async function observeDelayedBgmDependency() {
  await play("generator:fantasy-sylvan:ancient-canopy", { holdBgm: true });
  await page.waitForFunction(() => typeof window.releaseBgmTransport === "function");
  if (audioDependencyBaseline) {
    await page.waitForTimeout(750);
  } else {
    await page.waitForFunction(() => window.audioStarts.some(attempt =>
      attempt.bus === "environment-loop" && attempt.started), null, { timeout: 5000 });
  }
  const waiting = await observation();
  assert.equal(waiting.modBgm, 0);
  assert.equal(waiting.core, null);
  if (audioDependencyBaseline) {
    assert.equal(waiting.environmentLoops, 0);
  } else {
    assert.ok(waiting.environmentLoops > 0);
    assert.ok(waiting.starts.every(attempt => attempt.screen === "playing"));
  }
  await page.evaluate(() => window.releaseBgmTransport());
  await waitForModBgm();
  await page.waitForFunction(() => window.audioStarts.some(attempt =>
    attempt.bus === "environment-loop" && attempt.started), null, { timeout: 5000 });
  const settled = await observation();
  assert.ok(settled.starts.every(attempt => attempt.bus !== "bgm"));
  note("Fantasy ambient loops while custom BGM transport is pending", { waiting, settled });
  await leave();
}

// Capture the same live World at both backing scales before continuing the
// existing reload, cache and audio checks in this Chromium session.
async function observeCanvasDensity() {
  const session = await context.newCDPSession(page);
  const viewport = page.viewportSize();
  const frames = [];
  try {
    for (const scale of [2, 1]) {
      await session.send("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: scale, mobile: false });
      await page.evaluate(() => window.dispatchEvent(new Event("resize")));
      await page.waitForFunction(({ scale, width, height }) => {
        const canvas = document.getElementById("game");
        return window.devicePixelRatio === scale && canvas.width === width * scale && canvas.height === height * scale;
      }, { ...viewport, scale });
      const frame = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const game = document.getElementById("game"), sample = document.createElement("canvas");
        sample.width = 64;
        sample.height = 36;
        const pixels = sample.getContext("2d");
        pixels.drawImage(game, 0, 0, sample.width, sample.height);
        const { data } = pixels.getImageData(0, 0, sample.width, sample.height);
        const rgba = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
        return { scale: window.devicePixelRatio, width: game.width, height: game.height,
          colors: new Set(rgba).size, visibleSamples: data.filter((alpha, i) => i % 4 === 3 && alpha > 0).length };
      });
      assert.ok(frame.colors > 1 && frame.visibleSamples > 0);
      frames.push(frame);
    }
  } finally {
    await session.detach();
  }
  note("Fantasy gameplay Canvas RGBA samples at DPR 2 and 1", frames);
}

async function runSmoke() {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true, serviceWorkers: "block", viewport: { width: 1280, height: 720 },
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"]
  });
  report.chromium = context.browser()?.version();
  page = context.pages()[0];
  page.setDefaultTimeout(90_000);
  page.on("pageerror", error => report.pageErrors.push(String(error.stack || error)));
  page.on("dialog", dialog => dialog.accept());
  await page.route(`${origin}/__smoke-pack/*`, route => {
    const id = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({ path: packages.get(id).file, contentType: "application/zip" });
  });
  await page.goto(origin);
  await ready();
  assert.equal(await page.evaluate(() => window.__yuDebug.runtimeBuildId), metadata.buildId);
  for (const [id, { sha256 }] of packages) {
    const message = await page.evaluate(async id => {
      const response = await fetch(`/__smoke-pack/${id}`);
      return window.__yuDebug.importModFile(new File([await response.blob()], `${id}.yuactionmod`));
    }, id);
    assert.match(message, /有効化しました/);
    report.packages.push({ id, sha256 });
  }
  await attachAudioProbe();
  if (!baseline) await observeDelayedBgmDependency();
  if (audioDependencyBaseline) return;
  await play("generator:fantasy-sylvan:ancient-canopy", { hold: true, seed: baseline ? 104729 : 4163951960 });
  await page.waitForFunction(() => typeof window.releaseSceneAudio === "function");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  if (baseline) await waitForCoreBgm();
  const pending = await observation();
  await page.evaluate(() => window.releaseSceneAudio());
  await waitForModBgm();
  const sylvan = await observation();
  if (baseline) {
    assert.ok(pending.starts.some(attempt => attempt.bus === "bgm" && attempt.started), JSON.stringify(pending));
    assert.equal(sylvan.core, null);
  } else {
    assert.equal(pending.declared?.owner, "mod");
    assert.equal(pending.core, null);
    assert.ok(sylvan.starts.every(attempt => attempt.bus !== "bgm"), JSON.stringify({ pending, sylvan }));
    assert.equal(sylvan.modBgm, 1);
    assert.equal(sylvan.selectedTheme?.enemyThemeId, "verdant");
    assert.ok(sylvan.starts.every(attempt => attempt.screen === "playing"));
  }
  note("Fantasy Sylvan with delayed custom BGM", { pending, settled: sylvan });
  if (process.argv.includes("--canvas-dpr")) await observeCanvasDensity();

  if (!baseline) {
    await page.evaluate(() => {
      const debug = window.__yuDebug;
      debug.pause();
      for (let attempt = 0; attempt < 5 && debug.state.settings.environmentVisualQuality !== "off"; attempt++) debug.toggleSetting(13);
      debug.resume();
    });
    await waitForModBgm();
    const off = await observation();
    assert.equal(off.paused, false);
    assert.equal(off.quality, "off");
    assert.deepEqual(off.selectedTheme, sylvan.selectedTheme);
    assert.equal(off.modBgm, 1);
    assert.ok(off.starts.every(attempt => attempt.bus !== "bgm"));
    note("Pause, FX quality off, resume", off);

    await page.evaluate(() => window.__yuDebug.setEnvironmentVisualQuality("standard"));
    await page.waitForFunction(() => window.__yuDebug.state.map?.mod3Visual?.renderSettings?.environmentVisualQuality === "standard");
    const terrain = await terrainIdentity();
    const decorations = await decorationIdentity();
    assert.ok(decorations.equal && decorations.rows > 0);
    await leave();
    assert.ok(await page.evaluate(() => window.__yuDebug.saveNow()));
    await page.reload();
    await ready();
    await attachAudioProbe();
    await page.evaluate(() => window.__yuDebug.continueFromCheckpoint());
    await waitForModBgm();
    const resumed = await observation();
    assert.deepEqual(await terrainIdentity(), terrain);
    assert.deepEqual(await decorationIdentity(), decorations);
    assert.deepEqual(resumed.selectedTheme, sylvan.selectedTheme);
    assert.ok(resumed.starts.every(attempt => attempt.bus !== "bgm"));
    note("Fantasy checkpoint reload preserves terrain, restored decoration, theme, and audio owner", { terrain, decorations, resumed });

    await leave();
    await play("generator:fantasy-deepforge:abandoned-mines", { fail: true });
    await waitForCoreBgm();
    const fallback = await observation();
    assert.ok(fallback.starts.some(attempt => attempt.bus === "mod-bgm" && !attempt.started));
    assert.equal(fallback.modBgm, 0);
    assert.equal(fallback.selectedTheme?.enemyThemeId, "factory");
    note("Fantasy Deepforge falls back after custom BGM transport failure", fallback);

    await leave();
    await play("generator:fantasy-sylvan:ancient-canopy", { holdBgm: true });
    await page.waitForFunction(() => typeof window.releaseBgmTransport === "function" && window.audioStarts.some(attempt =>
      attempt.bus === "environment-loop" && attempt.started));
    const beforeRetiring = await observation();
    await page.evaluate(() => { window.releaseRetiredBgm = window.releaseBgmTransport; });
    await leave();
    await play("generator:rooms");
    await waitForCoreBgm();
    await page.evaluate(async () => {
      window.releaseRetiredBgm();
      await window.__yuDebug.waitForAudioSceneTeardown();
    });
    const rooms = await observation();
    assert.equal(rooms.modBgm, 0);
    assert.equal(rooms.environmentLoops, 0);
    assert.equal(rooms.audioUrlReferences, 0);
    assert.ok(rooms.starts.every(attempt => attempt.bus !== "mod-bgm"));
    assert.equal(rooms.selectedTheme?.enemyThemeId, "castle");
    await page.evaluate(() => window.__yuDebug.defeatAll());
    await page.waitForFunction(previous => window.__yuDebug.audio.bgmUrl && window.__yuDebug.audio.bgmUrl !== previous, rooms.core);
    note("Retire Fantasy ambience during BGM load, then legacy battle and clear BGM", {
      beforeRetiring, battle: rooms, cleared: await observation()
    });

    for (const [id, seed] of [["world-01-climate-grid", 104729], ["world-17-climate-grid-chunked", 240725]]) {
      await leave();
      await page.evaluate(() => window.__yuDebug.setEnvironmentVisualQuality("standard"));
      await play(`world-composition:worldgen45:worldGeography:worldgen45-showcase:${id}`, { exploration: true, seed });
      await waitForCoreBgm();
      const continent = await observation();
      assert.equal(continent.modBgm, 0);
      assert.equal(continent.selectedTheme?.sceneId, "worldgen-biomes:forest");
      assert.equal(continent.selectedTheme?.enemyThemeId, "verdant");
      assert.equal(continent.selectedTheme?.musicProfile, "VF");
      assert.match(continent.core, /bgm-(exploration-grasslands|calm-summer-memories)\.ogg$/);
      await page.evaluate(() => window.__yuDebug.setEnvironmentVisualQuality("off"));
      await page.waitForFunction(() => window.__yuDebug.state.map?.mod3Visual?.renderSettings?.environmentVisualQuality === "off");
      const continentOff = await observation();
      assert.deepEqual(continentOff.selectedTheme, continent.selectedTheme);
      assert.equal(continentOff.core, continent.core);
      note(`WG4.5 ${id} starts with forest theme and BGM`, { standard: continent, off: continentOff });
    }

    await leave();
    await play("mme:mme-01-01");
    await waitForModBgm();
    const mme = await observation();
    assert.equal(mme.modBgm, 1);
    assert.ok(mme.starts.every(attempt => attempt.bus !== "bgm"), JSON.stringify(mme));
    assert.ok(mme.selectedTheme?.sceneId);
    note("MME world audio and resolved theme", mme);
  }
}

try {
  await runSmoke();
  assert.deepEqual(report.pageErrors, []);
  if (mugenOutput && !baseline && !audioDependencyBaseline) {
    await leave();
    await context.close();
    context = null;
    const smoke = fileURLToPath(new URL("./mme-r6x/mugen-recovery-smoke.mjs", import.meta.url));
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [
        smoke, `--url=${origin}`, `--profile=${profile}`, `--output=${mugenOutput}`,
        `--packs=${packages.size}`, `--runtime-build-id=${metadata.buildId}`
      ], { stdio: "inherit" });
      child.once("error", reject);
      child.once("exit", code => code === 0 ? resolve() : reject(Error(`Mugen smoke exited with code ${code}`)));
    });
  }
  report.status = baseline || audioDependencyBaseline ? "REPRODUCED" : "PASS";
} catch (error) {
  report.status = "FAIL";
  report.error = String(error.stack || error);
  if (context && page) report.lastObservation = await observation().catch(() => null);
  console.error(report.error);
  process.exitCode = 1;
} finally {
  await context?.close();
  await new Promise(resolve => server.close(resolve));
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  await rm(profile, { force: true, recursive: true });
}
