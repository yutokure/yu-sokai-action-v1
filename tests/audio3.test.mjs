import test from "node:test";
import assert from "node:assert/strict";
import { AudioSceneRuntime3, mapBgmOwner, normalizeAudioScene, POSITIONAL_AUDIO_VOICES, selectMapBgm } from "../src/audio3/audio-scene.js";
import { ModAudioManager3 } from "../src/audio3/audio-manager.js";
import { CoreAudioProvider, SFX_STAGGER_MAX_PENDING } from "../src/audio3/core-audio.js";
import { BGM_BATTLE, BGM_FALLBACK, BGM_POOLS, SFX_FILES } from "../src/audio3/core-audio-assets.js";
import { gameplayBiomeWeights, prepareGameplayAudioScene } from "../src/mods3/gameplay-scene-binding.js";
import { validateResource3 } from "../src/mods3/validation.js";

async function waitFor(predicate, timeoutMs = 2000) {
  const start = performance.now();
  while (!predicate()) {
    if (performance.now() - start > timeoutMs) throw new Error("waitFor timeout");
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

class FakeBackend {
  constructor() {
    this.plays = [];
    this.stops = [];
    this.sceneGains = [];
    this.ownerGains = new Map();
    this.ownerPaused = new Map();
    this.handles = new Set();
    this.stopCalls = [];
  }

  async play(url, options) {
    const handle = { url, options: { ...options }, owner: options.owner, ownerToken: options.ownerToken, gain: options.volume, pan: 0, ended: false, disposed: false, element: new EventTarget() };
    this.plays.push(handle);
    this.handles.add(handle);
    return handle;
  }

  setGain(handle, value) { handle.gain = value; }
  setPan(handle, value) { handle.pan = value; }
  setSceneGain(value) { this.sceneGains.push(value); }
  setOwnerGain(owner, value) { this.ownerGains.set(owner, value); }
  setOwnerPaused(owner, value) { this.ownerPaused.set(owner, Boolean(value)); }
  releaseOwner(owner) { this.ownerGains.delete(owner); this.ownerPaused.delete(owner); return true; }
  setBusGain(bus, value) {
    this.busGains = this.busGains || new Map();
    this.busGains.set(bus, value);
  }
  setPaused(value) { this.paused = value; }
  stop(handle, options = {}) {
    this.stops.push(handle);
    this.stopCalls.push({ handle, options: { ...options } });
    if (handle.ended || handle.disposed) return Promise.resolve();
    const finish = () => {
      if (handle.stopTimer) clearTimeout(handle.stopTimer);
      handle.stopTimer = null;
      handle.ended = true;
      handle.disposed = true;
      this.handles.delete(handle);
      handle.stopResolve?.();
    };
    if (handle.stopPromise) {
      if (options.immediate) finish();
      return handle.stopPromise;
    }
    const fadeOut = options.fadeOut ?? handle.options.fadeOut ?? 0;
    if (!options.immediate && fadeOut > 0) {
      handle.stopPromise = new Promise(resolve => { handle.stopResolve = resolve; });
      handle.stopTimer = setTimeout(finish, fadeOut * 1000);
      return handle.stopPromise;
    }
    finish();
    return Promise.resolve();
  }
  disposeHandle(handle) {
    handle.ended = true;
    handle.disposed = true;
    this.handles.delete(handle);
    handle.stopResolve?.();
  }
  isAlive(handle) { return !handle.ended && !handle.failed && !handle.disposed; }
  ended(handle) { return handle.ended; }
}

class FakeAssets {
  constructor() { this.requested = []; this.revoked = []; this.references = new Map(); }
  async url(path) {
    this.requested.push(path);
    this.references.set(path, (this.references.get(path) || 0) + 1);
    return `blob:${path}`;
  }
  revoke(path) {
    this.revoked.push(path);
    const count = this.references.get(path) || 0;
    if (count <= 1) this.references.delete(path);
    else this.references.set(path, count - 1);
    return count > 0;
  }
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function asset(name, extra = {}) {
  return { asset: `assets/audio/${name}.ogg`, volume: .5, ...extra };
}

test("a Workshop positional one-shot starts on entering range and waits for world and target holds", async () => {
  const backend = new FakeBackend();
  const runtime = new AudioSceneRuntime3({ backend });
  const workshopPositional = [{ ...asset("bell", { loop: false }), source: "bell", radius: 4 }];
  await runtime.enter({}, { workshopPositional, workshopSources: [{ id: "bell", x: 3, y: 2, workshopEntityId: 9 }] });
  runtime.updatePositions({ x: 10, y: 2 });
  runtime.syncWorkshopSoundHolds(new Set([9]), true);
  runtime.updatePositions({ x: 3, y: 2 });
  runtime.syncWorkshopSoundHolds(new Set(), true);
  runtime.updatePositions({ x: 3, y: 2 });
  assert.equal(backend.plays.length, 0);
  runtime.syncWorkshopSoundHolds(new Set(), false);
  runtime.updatePositions({ x: 3, y: 2 });
  await waitFor(() => runtime.positional[0]?.handle);
  const [first] = backend.plays;
  assert.equal(first.options.loop, false);
  assert.equal(first.gain, .5);
  backend.disposeHandle(first);
  runtime.updatePositions({ x: 3, y: 2 });
  assert.equal(backend.plays.length, 1);
  runtime.updatePositions({ x: 10, y: 2 });
  await waitFor(() => runtime.positional.length === 0);
  runtime.updatePositions({ x: 3, y: 2 });
  await waitFor(() => backend.plays.length === 2);
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
});

test("Workshop shares eight positional voices with inherited audio and plays later placements as the listener moves", async () => {
  const assets = new FakeAssets();
  const backend = new FakeBackend();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  const workshopPositional = Array.from({ length: 9 }, (_, index) => ({
    ...asset(`workshop-${index + 1}`), source: `sound:${index + 1}`, radius: 6
  }));
  const workshopSources = workshopPositional.map(({ source }, index) => ({
    id: source, x: index < 8 ? index * .5 + .5 : 30, y: 10, workshopEntityId: index + 1
  }));
  const player = { x: 0, y: 10 };
  await runtime.enter({ positional: [{ ...asset("stream"), source: "stream", radius: 7 }] }, {
    positionalSources: [{ id: "stream", x: 0, y: 10 }], workshopPositional, workshopSources
  });
  runtime.updatePositions(player);
  await waitFor(() => runtime.positional.length === POSITIONAL_AUDIO_VOICES);
  assert.equal(backend.handles.size, POSITIONAL_AUDIO_VOICES);
  assert.equal(assets.references.size, POSITIONAL_AUDIO_VOICES);
  assert.ok(runtime.positional.some(row => row.source.id === "stream"));
  assert.ok(!runtime.positional.some(row => row.source.workshopEntityId >= 8));

  // Position objects are shared with the listener projection. An attachment
  // move can make a different sound audible without restarting the scene.
  workshopSources[7].x = 30;
  player.x = 30;
  runtime.updatePositions(player);
  await waitFor(() => runtime.positional.length === 0);
  runtime.updatePositions(player);
  await waitFor(() => runtime.positional.length === 2);
  assert.deepEqual(runtime.positional.map(row => row.source.workshopEntityId), [8, 9]);
  assert.equal(runtime.stopRequests.size, 0);
  assert.deepEqual([...assets.references.keys()], [workshopPositional[7].asset, workshopPositional[8].asset]);

  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
  assert.equal(assets.references.size, 0);
});

test("Workshop gives running sounds priority over paused voices and keeps paused handles in the remaining slots", async () => {
  const backend = new FakeBackend();
  backend.setHandlePaused = (handle, paused) => { handle.locallyPaused = paused; };
  const runtime = new AudioSceneRuntime3({ backend });
  const workshopPositional = Array.from({ length: 9 }, (_, index) => ({
    ...asset(`workshop-${index + 1}`), source: `sound:${index + 1}`, radius: 6
  }));
  const workshopSources = workshopPositional.map(({ source }, index) => ({
    id: source, x: index < 8 ? 0 : 4, y: 10, workshopEntityId: index + 1
  }));
  await runtime.enter({ positional: [{ ...asset("stream", { volume: .1 }), source: "stream", radius: 6 }] }, {
    positionalSources: [{ id: "stream", x: 4, y: 10 }], workshopPositional, workshopSources
  });
  const updateUntil = predicate => waitFor(() => {
    runtime.updatePositions({ x: 0, y: 10 });
    return predicate();
  });
  const placed = row => row.source.workshopEntityId;
  const laterSound = row => placed(row) === 9;
  const inherited = row => row.source.id === "stream";
  const full = () => runtime.positional.length === POSITIONAL_AUDIO_VOICES;

  await updateUntil(full);
  assert.ok(runtime.positional.every(row => placed(row) >= 1 && placed(row) <= 8));
  const originalHandles = new Set(runtime.positional.map(row => row.handle));

  runtime.syncWorkshopSoundHolds(new Set([1, 2, 3, 4, 5, 6, 7, 8]));
  await updateUntil(() => full() && runtime.positional.some(laterSound) && runtime.positional.some(inherited));
  assert.equal(backend.handles.size, POSITIONAL_AUDIO_VOICES);
  assert.ok(runtime.positional.filter(row => laterSound(row) || inherited(row)).every(row => !row.handle.locallyPaused));
  const retained = runtime.positional.filter(row => originalHandles.has(row.handle));
  assert.equal(retained.length, POSITIONAL_AUDIO_VOICES - 2);
  assert.ok(retained.every(row => row.handle.locallyPaused));

  runtime.syncWorkshopSoundHolds(null);
  await updateUntil(() => full() && !runtime.positional.some(inherited) && !runtime.positional.some(laterSound));
  runtime.syncWorkshopSoundHolds(null, true);
  await updateUntil(() => full() && runtime.positional.some(inherited));
  assert.equal(runtime.positional.find(inherited).handle.locallyPaused, undefined);
  assert.ok(runtime.positional.filter(placed).every(row => row.handle.locallyPaused));
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
});

test("Workshop cancels a late out-of-range voice and stages an in-range voice with current time holds", async () => {
  const backend = new FakeBackend();
  const play = backend.play.bind(backend);
  backend.play = async (url, options) => {
    const handle = await play(url, options);
    options.onHandleCreated?.(handle);
    return handle;
  };
  backend.setHandlePaused = (handle, paused) => { handle.locallyPaused = Boolean(paused); };
  const assets = new FakeAssets();
  const load = deferred();
  const resume = deferred();
  const url = assets.url.bind(assets);
  assets.url = async path => {
    if (path === "assets/audio/slow.ogg") await load.promise;
    return url(path);
  };
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets, beforePlaybackCommit: () => resume.promise });
  const workshopPositional = [{ ...asset("slow"), source: "first" }, { ...asset("nearby"), source: "second" }];
  await runtime.enter({}, { workshopPositional, workshopSources: [
    { id: "first", x: 2, y: 2, workshopEntityId: 1 },
    { id: "second", x: 32, y: 2, workshopEntityId: 2 }
  ] });
  runtime.updatePositions({ x: 2, y: 2 });
  await new Promise(resolve => setImmediate(resolve));
  runtime.syncWorkshopSoundHolds(new Set([2]));
  runtime.updatePositions({ x: 32, y: 2 });
  await waitFor(() => backend.handles.size === 1);
  assert.equal(runtime.positional.length, 0);
  const [handle] = backend.handles;
  assert.equal(handle.locallyPaused, true);
  runtime.syncWorkshopSoundHolds(new Set(), true);
  load.resolve();
  resume.resolve();
  await waitFor(() => runtime.positional.length === 1 && assets.revoked.includes(workshopPositional[0].asset));
  assert.equal(handle.locallyPaused, true);
  runtime.syncWorkshopSoundHolds(null);
  assert.equal(handle.locallyPaused, false);
  assert.deepEqual(backend.plays, [handle]);
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
  assert.equal(assets.references.size, 0);
});

test("Workshop keeps unfinished asset reads within its positional budget during listener moves", async () => {
  const assets = new FakeAssets();
  const loads = new Map();
  const url = assets.url.bind(assets);
  assets.url = async path => {
    const gate = deferred();
    loads.set(path, gate);
    await gate.promise;
    return url(path);
  };
  const runtime = new AudioSceneRuntime3({ backend: new FakeBackend(), assetRegistry: assets });
  const workshopPositional = Array.from({ length: 9 }, (_, index) => ({ ...asset(`read-${index}`), source: `${index}` }));
  const workshopSources = workshopPositional.map(({ source }, index) => ({
    id: source, x: index < 8 ? 4 : 30, y: 4, workshopEntityId: index + 1
  }));
  await runtime.enter({}, { workshopPositional, workshopSources });
  runtime.updatePositions({ x: 4, y: 4 });
  await waitFor(() => loads.size === POSITIONAL_AUDIO_VOICES);
  runtime.updatePositions({ x: 30, y: 4 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(loads.has(workshopPositional.at(-1).asset), false);

  const first = workshopPositional[0].asset;
  loads.get(first).resolve();
  await waitFor(() => assets.revoked.includes(first));
  runtime.updatePositions({ x: 30, y: 4 });
  await waitFor(() => loads.has(workshopPositional.at(-1).asset));
  for (const gate of loads.values()) gate.resolve();
  await waitFor(() => runtime.positional.some(row => row.source.workshopEntityId === 9));
  assert.equal(runtime.positional.length, 1);
  await runtime.dispose();
  assert.equal(assets.references.size, 0);
});

test("BGM priority is generator, visual scene, pack default, then core", () => {
  const generator = { bgm: asset("generator") };
  const visual = { bgm: asset("visual") };
  const packDefault = { bgm: asset("pack") };
  assert.equal(selectMapBgm(generator, visual, packDefault).source, generator);
  assert.equal(selectMapBgm(null, visual, packDefault).source, visual);
  assert.equal(selectMapBgm(null, null, packDefault).source, packDefault);
  assert.equal(selectMapBgm().owner, "core");
  assert.equal(selectMapBgm({ bgmPolicy: "silent" }, visual, packDefault).owner, "silent");
  assert.equal(selectMapBgm({ bgmPolicy: "core" }, visual, packDefault).owner, "core");
});

test("map declares BGM from a referenced VisualScene AudioScene before playback", () => {
  const definition = { packId: "terrain", audioScene: "effects" };
  const visualDefinition = { packId: "visual", audioScene: "music" };
  const effects = { packId: "terrain", ambientLoops: [asset("wind")] };
  const music = { packId: "visual", bgm: asset("world") };
  const scenes = new Map([["terrain:effects", effects], ["visual:music", music]]);
  const runtime = { resource: (type, id) => type === "audioScene" ? scenes.get(id) : null, packForResource: () => null };
  const map = { mod3: { definition } };
  map.mod3AudioSelection = prepareGameplayAudioScene(map, runtime, { visualDefinition });
  assert.equal(map.mod3AudioSelection.selectedScene, effects);
  assert.equal(map.mod3AudioSelection.bgmSource, music);
  assert.equal(map.mod3AudioSelection.bgm, music.bgm);
  assert.equal(mapBgmOwner(map), "mod");
  assert.equal(mapBgmOwner({}), "core");
  map.mod3BgmFallback = "failed to decode";
  assert.equal(mapBgmOwner(map), "core");

  assert.equal(prepareGameplayAudioScene(map, runtime).bgmOwner, "core");
  scenes.set("terrain:effects", { ...effects, bgmPolicy: "silent" });
  assert.equal(prepareGameplayAudioScene(map, runtime, { visualDefinition }).bgmOwner, "silent");
  assert.equal(prepareGameplayAudioScene(map, runtime, { visualDefinition }).bgm, null);
});

test("AudioScene accepts explicit Core or silent BGM policy and rejects ambiguous cues", () => {
  const scene = { id: "world", ambientLoops: [asset("wind")] };
  for (const bgmPolicy of ["core", "silent"]) {
    assert.doesNotThrow(() => validateResource3("audioScene", { ...scene, bgmPolicy }));
    assert.throws(() => validateResource3("audioScene", { ...scene, bgmPolicy, bgm: asset("track") }), /mutually exclusive/);
  }
  assert.throws(() => validateResource3("audioScene", { ...scene, bgmPolicy: "none" }), /bgmPolicy/);
});

test("Audio Scene clamps the 1 + 4 + 4 + 8 voice definitions", () => {
  const scene = normalizeAudioScene({
    id: "test:busy",
    bgm: asset("bgm"),
    ambientLoops: Array.from({ length: 8 }, (_, index) => asset(`ambient-${index}`)),
    biomeLoops: Array.from({ length: 8 }, (_, index) => ({ ...asset(`biome-${index}`), biome: `b${index}` })),
    positional: Array.from({ length: 16 }, (_, index) => ({ ...asset(`pos-${index}`), source: `p${index}`, radius: 8 }))
  });
  assert.ok(scene.bgm);
  assert.equal(scene.ambientLoops.length, 4);
  assert.equal(scene.biomeLoops.length, 4);
  assert.equal(scene.positional.length, 8);
});

test("Audio Scene crossfades biomes, spatializes positions, ducks pause, and releases assets", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets, seed: 12 });
  await runtime.enter({
    id: "test:rain",
    bgm: asset("bgm", { fadeIn: .2, fadeOut: .4 }),
    ambientLoops: [asset("rain")],
    biomeLoops: [{ ...asset("forest", { volume: .8 }), biome: "forest" }],
    positional: [{ ...asset("fountain", { volume: .6 }), source: "prop:fountain", radius: 10 }]
  }, { positionalSources: [{ id: "prop:fountain", x: 8, y: 0 }] });
  assert.deepEqual(runtime.metrics(), { bgm: 1, bgmSuppressed: false, ambientLoops: 1, biomeLoops: 1, positionalLoops: 1, intermittentActive: 0, handles: 4 });
  const [bgm] = backend.plays.filter(handle => handle.options.bus === "mod-bgm");
  assert.equal(bgm.options.fadeIn, .2);
  assert.equal(bgm.options.fadeOut, .4);
  runtime.update(.25, { player: { x: 0, y: 0 }, biomeWeights: { forest: .75 } });
  assert.ok(runtime.biome[0].handle.gain > 0 && runtime.biome[0].handle.gain <= .6);
  assert.ok(Math.abs(runtime.positional[0].handle.gain - .12) < 1e-9);
  assert.equal(runtime.positional[0].handle.pan, .8);
  runtime.pause(true);
  assert.equal(backend.ownerGains.get(runtime.ownerToken), 0.3);
  assert.equal(backend.ownerPaused.get(runtime.ownerToken), false);
  runtime.pause(false);
  assert.equal(backend.ownerGains.get(runtime.ownerToken), 1);
  assert.equal(backend.ownerPaused.get(runtime.ownerToken), false);
  await runtime.leave();
  assert.equal(backend.stops.length, 4);
  assert.deepEqual([...new Set(assets.revoked)].sort(), [...new Set(assets.requested)].sort());
});

test("named Biome loops follow the AudioScene owner and qualified foreign Biome without a renderer", async () => {
  const runtime = new AudioSceneRuntime3({ backend: new FakeBackend(), assetRegistry: new FakeAssets() });
  const scene = { packId: "rain", biomeLoops: [
    { ...asset("local-leaves", { volume: 1 }), biome: "forest" }, { ...asset("foreign-rain", { volume: 1 }), biome: "wet:forest" }
  ] };
  const world = { packId: "rain", biomeTable: ["forest", "wet:forest"] };
  try {
    await runtime.enter(scene);
    runtime.update(.25, { biomeWeights: gameplayBiomeWeights(world, { 1: 1 }, scene.packId) });
    assert.deepEqual(runtime.biome.map(row => row.handle.gain), [0, .5]);
    runtime.update(.25, { biomeWeights: gameplayBiomeWeights(world, { 0: .75, 1: .25 }, scene.packId) });
    assert.deepEqual(runtime.biome.map(row => row.handle.gain), [.375, .375]);
  } finally {
    await runtime.leave();
  }
});

test("hard MOD audio disposal immediately detaches every handle and scene URL lease", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  await runtime.enter({
    bgm: asset("title-bgm", { fadeOut: 8 }),
    ambientLoops: Array.from({ length: 4 }, (_, index) => asset(`ambient-${index}`, { fadeOut: 8 })),
    biomeLoops: Array.from({ length: 2 }, (_, index) => ({ ...asset(`biome-${index}`, { fadeOut: 8 }), biome: `b${index}` }))
  });
  assert.equal(backend.handles.size, 7);
  assert.equal(runtime.usedAssets.size, 7);
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
  assert.equal(runtime.handles.length, 0);
  assert.equal(runtime.usedAssets.size, 0);
  assert.equal(runtime.pendingStarts.size, 0);
  assert.equal(backend.ownerGains.has(runtime.ownerToken), false);
  assert.equal(backend.ownerPaused.has(runtime.ownerToken), false);
  assert.equal(assets.references.size, 0);
  assert.ok(backend.stopCalls.every(call => call.options.immediate === true && call.options.fadeOut === 0));
  assert.equal(runtime.disposed, true);
});

test("multiple scene handles share one package URL lease for the same asset", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  const shared = asset("shared-scene-audio");
  await runtime.enter({ bgm: shared, ambientLoops: [shared] });
  assert.equal(runtime.handles.length, 2);
  assert.equal(assets.requested.length, 1);
  assert.equal(assets.references.get(shared.asset), 1);
  await runtime.dispose();
  assert.equal(assets.references.size, 0);
  assert.equal(assets.revoked.length, 1);
});

test("scene ambience and BGM resolve the same local path in their respective packs", async () => {
  const backend = new FakeBackend();
  const assetRegistry = new FakeAssets();
  const bgmAssetRegistry = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry, bgmAssetRegistry });
  const shared = asset("pack-relative-audio");
  await runtime.enter({ bgm: shared, ambientLoops: [shared] });
  assert.deepEqual(assetRegistry.requested, [shared.asset]);
  assert.deepEqual(bgmAssetRegistry.requested, [shared.asset]);
  await runtime.dispose();
  assert.deepEqual(assetRegistry.revoked, [shared.asset]);
  assert.deepEqual(bgmAssetRegistry.revoked, [shared.asset]);
});

test("a delayed initial MOD BGM is cancelled by policy and cannot replace a fresh start", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const originalPlay = backend.play.bind(backend);
  const first = deferred();
  let bgmStarts = 0;
  backend.play = (url, options) => {
    const pending = originalPlay(url, options);
    return options.bus === "mod-bgm" && ++bgmStarts === 1 ? pending.then(handle => first.promise.then(() => handle)) : pending;
  };
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  const worldBgm = asset("slow-world");
  const entering = runtime.enter({ bgm: worldBgm, ambientLoops: [asset("wind")] });
  await waitFor(() => bgmStarts === 1 && runtime.ambient.length === 1);
  const old = backend.plays.find(handle => handle.options.bus === "mod-bgm");
  const ambience = runtime.ambient[0].handle;
  await runtime.setBgmSuppressed(true);
  assert.equal(old.options.signal.aborted, true);
  assert.equal(ambience.options.signal.aborted, false);
  const current = await runtime.setBgmSuppressed(false);
  assert.notEqual(current, old);
  first.resolve();
  await entering;
  await waitFor(() => !backend.handles.has(old));
  assert.equal(runtime.bgm, current);
  assert.deepEqual(backend.handles, new Set([ambience, current]));
  assert.equal(assets.requested.filter(path => path === worldBgm.asset).length, 1);
  await runtime.dispose();
  assert.equal(assets.references.size, 0);
});

test("Workshop publishes finished audio only after its owner resumes", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const backend = new FakeBackend();
  const play = backend.play.bind(backend);
  backend.setHandlePaused = (handle, paused) => { handle.locallyPaused = Boolean(paused); };
  backend.play = async (url, options) => {
    const handle = await play(url, options);
    options.onHandleCreated?.(handle);
    return handle;
  };
  const resume = deferred();
  const runtime = new AudioSceneRuntime3({ backend, beforePlaybackCommit: () => resume.promise });
  runtime.syncWorkshopSoundHolds(new Set([7]));
  const entered = runtime.enter({ bgm: asset("music") }, {
    workshopPositional: [{ ...asset("water"), source: "spring" }],
    workshopSources: [{ id: "spring", x: 4, y: 5, workshopEntityId: 7 }]
  });
  await new Promise(resolve => setImmediate(resolve));
  runtime.updatePositions({ x: 4, y: 5 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(backend.handles.size, 2);
  assert.equal(runtime.handles.length, 0);
  assert.equal(runtime.positional.length, 0);
  assert.equal(runtime.bgm, null);
  assert.equal(backend.plays.find(handle => handle.options.bus === "positional-environment").locallyPaused, true);
  t.mock.timers.tick(15_000);
  resume.resolve();
  await entered;
  await waitFor(() => runtime.positional.length === 1);
  assert.equal(runtime.handles.length, 2);
  assert.equal(runtime.positional[0].handle.locallyPaused, true);
  assert.ok(runtime.bgm);
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
});

test("Workshop reports a BGM handle lost while waiting to publish after complete play", async () => {
  const backend = new FakeBackend();
  const failures = [];
  const resume = deferred();
  const runtime = new AudioSceneRuntime3({ backend, beforePlaybackCommit: () => resume.promise,
    onBgmFailure: failure => failures.push(failure.message) });
  const entered = runtime.enter({ bgm: asset("music") });
  await new Promise(resolve => setImmediate(resolve));
  const [handle] = backend.plays;
  assert.ok(handle);
  backend.disposeHandle(handle);
  handle.options.onLost(handle, "test-media-ended");
  assert.deepEqual(failures, []);
  resume.resolve();
  await entered;
  assert.deepEqual(failures, ["MOD BGM stopped: test-media-ended"]);
  assert.equal(runtime.bgm, null);
  assert.deepEqual(runtime.handles, []);
  assert.equal(backend.handles.size, 0);
  await runtime.dispose();
});

test("the full BGM timeout does not delay environmental playback, updates or pause", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const settleMedia = () => new Promise(resolve => setImmediate(resolve));
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const originalPlay = backend.play.bind(backend);
  const stalled = deferred();
  let bgmSignal;
  backend.play = (url, options) => {
    if (options.bus !== "mod-bgm") return originalPlay(url, options);
    bgmSignal = options.signal;
    return stalled.promise;
  };
  const failures = [];
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets, onBgmFailure: error => failures.push(error.message) });
  const entered = runtime.enter({
    bgm: asset("stall"),
    ambientLoops: [asset("wind")],
    biomeLoops: [{ ...asset("forest"), biome: "forest" }],
    positional: [{ ...asset("fountain"), source: "prop:fountain", radius: 8 }],
    intermittent: [{ ...asset("drops"), interval: { min: 0.1, max: 0.1 } }]
  }, { positionalSources: [{ id: "prop:fountain", x: 2, y: 0 }] });
  await settleMedia();
  assert.equal(bgmSignal.aborted, false);
  assert.equal(runtime.bgm, null);
  assert.equal(runtime.ambient.length, 1);
  assert.equal(runtime.biome.length, 1);
  assert.equal(runtime.positional.length, 1);
  runtime.update(.25, { player: { x: 0, y: 0 }, biomeWeights: { forest: 1 } });
  await settleMedia();
  assert.ok(runtime.biome[0].handle.gain > 0);
  assert.ok(runtime.positional[0].handle.gain > 0);
  assert.equal(runtime.metrics().intermittentActive, 1);
  runtime.pause(true, "pause");
  assert.equal(backend.ownerGains.get(runtime.ownerToken), 0);
  assert.equal(backend.ownerPaused.get(runtime.ownerToken), true);
  runtime.pause(false);
  assert.equal(backend.ownerGains.get(runtime.ownerToken), 1);
  assert.equal(backend.ownerPaused.get(runtime.ownerToken), false);
  const environmentHandles = [...backend.handles];
  t.mock.timers.tick(9999);
  await settleMedia();
  assert.deepEqual(failures, []);
  assert.equal(bgmSignal.aborted, false);
  t.mock.timers.tick(1);
  await entered;
  assert.deepEqual(failures, ["MOD BGM loading timed out"]);
  assert.equal(bgmSignal.aborted, true);
  assert.deepEqual([...backend.handles], environmentHandles);
  const stale = await originalPlay("blob:stall", { bus: "mod-bgm" });
  stalled.resolve(stale);
  await settleMedia();
  assert.deepEqual([...backend.handles], environmentHandles);
  assert.equal(runtime.bgm, null);
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
  assert.equal(assets.references.size, 0);
});

test("hard disposal stops a BGM handle that resolves after teardown begins", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  await runtime.enter({ bgm: asset("late-bgm") }, { suppressBgm: true });
  const pendingPlay = deferred();
  backend.play = (url, options) => {
    const handle = { url, options: { ...options }, ended: false, disposed: false };
    backend.plays.push(handle);
    backend.handles.add(handle);
    return pendingPlay.promise;
  };
  const bgmStart = runtime.setBgmSuppressed(false);
  await waitFor(() => backend.plays.length === 1);
  const cleanup = runtime.dispose();
  await Promise.resolve();
  const lateHandle = backend.plays[0];
  pendingPlay.resolve(lateHandle);
  assert.equal(await bgmStart, null);
  await cleanup;
  assert.equal(runtime.bgm, null);
  assert.equal(runtime.handles.length, 0);
  assert.equal(runtime.pendingStarts.size, 0);
  assert.equal(backend.handles.size, 0);
  assert.equal(backend.stopCalls.at(-1).handle, lateHandle);
  assert.equal(backend.stopCalls.at(-1).options.immediate, true);
  assert.equal(assets.references.size, 0);
});

test("hard disposal does not adopt a late intermittent one-shot", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  await runtime.enter({ intermittent: [{ ...asset("late-drop"), interval: { min: .1, max: .1 } }] });
  const row = runtime.intermittent[0];
  const pendingPlay = deferred();
  backend.play = (url, options) => {
    const handle = { url, options: { ...options }, ended: false, disposed: false };
    backend.plays.push(handle);
    backend.handles.add(handle);
    return pendingPlay.promise;
  };
  runtime.update(.2);
  await waitFor(() => backend.plays.length === 1);
  const cleanup = runtime.dispose();
  await Promise.resolve();
  const lateHandle = backend.plays[0];
  pendingPlay.resolve(lateHandle);
  await cleanup;
  assert.equal(row.active.length, 0);
  assert.equal(runtime.intermittent.length, 0);
  assert.equal(runtime.handles.length, 0);
  assert.equal(backend.handles.size, 0);
  assert.equal(backend.stopCalls.at(-1).handle, lateHandle);
  assert.equal(backend.stopCalls.at(-1).options.immediate, true);
  assert.equal(assets.references.size, 0);
});

test("hard teardown bounds a stuck backend stop and releases its asset URL lease", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets, stopTimeoutMs: 5 });
  await runtime.enter({ ambientLoops: [asset("stop-timeout")] });
  backend.stop = () => new Promise(() => {});
  await runtime.dispose();
  assert.equal(backend.handles.size, 0);
  assert.equal(runtime.handles.length, 0);
  assert.equal(assets.references.size, 0);
  assert.ok(runtime.teardownErrors.some(error => error.operation === "backend-stop-timeout"));
});

test("a timed-out pending start is detached and a later handle is still stopped", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets, pendingStartTimeoutMs: 5 });
  await runtime.enter({ bgm: asset("start-timeout") }, { suppressBgm: true });
  const pendingPlay = deferred();
  backend.play = () => pendingPlay.promise;
  const starting = runtime.setBgmSuppressed(false);
  await waitFor(() => assets.requested.length === 1);
  await runtime.dispose();
  assert.equal(runtime.pendingStarts.size, 0);
  assert.equal(runtime.usedAssets.size, 0);
  assert.equal(assets.references.size, 0);
  assert.ok(runtime.teardownErrors.some(error => error.operation === "pending-start-timeout"));
  const lateHandle = { url: `blob:${assets.requested[0]}`, options: { bus: "mod-bgm" }, ended: false, disposed: false };
  pendingPlay.resolve(lateHandle);
  assert.equal(await starting, null);
  await waitFor(() => backend.stopCalls.some(({ handle }) => handle === lateHandle));
  assert.equal(backend.stopCalls.at(-1).handle, lateHandle);
  assert.equal(backend.stopCalls.at(-1).options.immediate, true);
  assert.equal(backend.handles.size, 0);
});

test("a late Map A stop only detaches Map A handles while Map B stays alive", async () => {
  const backend = new FakeBackend();
  const assetsA = new FakeAssets();
  const assetsB = new FakeAssets();
  const mapA = new AudioSceneRuntime3({ backend, assetRegistry: assetsA });
  const mapB = new AudioSceneRuntime3({ backend, assetRegistry: assetsB });
  await mapA.enter({ ambientLoops: [asset("map-a-loop")] });
  const handleA = mapA.handles[0];
  const delayedStop = deferred();
  const regularStop = backend.stop.bind(backend);
  backend.stop = (handle, options = {}) => {
    if (handle === handleA) {
      backend.stopCalls.push({ handle, options: { ...options } });
      return delayedStop.promise.then(() => {
        handle.ended = true;
        handle.disposed = true;
        backend.handles.delete(handle);
      });
    }
    return regularStop(handle, options);
  };
  const mapACleanup = mapA.dispose();
  await Promise.resolve();
  await mapB.enter({ ambientLoops: [asset("map-b-loop")] });
  const handleB = mapB.handles[0];
  mapB.pause(true, "pause");
  delayedStop.resolve();
  await mapACleanup;
  assert.equal(backend.handles.has(handleA), false);
  assert.equal(backend.handles.has(handleB), true);
  assert.equal(backend.ownerGains.get(mapB.ownerToken), 0);
  assert.equal(backend.ownerPaused.get(mapB.ownerToken), true);
  assert.equal(backend.ownerGains.has(mapA.ownerToken), false);
  assert.deepEqual([...assetsA.references], []);
  assert.equal(assetsB.references.get("assets/audio/map-b-loop.ogg"), 1);
  await mapB.dispose();
});

test("scene teardown is idempotent and hard disposal upgrades a graceful leave", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  await runtime.enter({ bgm: asset("idempotent", { fadeOut: 10 }) });
  const first = runtime.leave();
  const second = runtime.leave();
  const disposed = runtime.dispose();
  assert.equal(second, first);
  assert.equal(disposed, first);
  await Promise.all([first, second, disposed]);
  assert.equal(backend.handles.size, 0);
  assert.equal(assets.references.size, 0);
  assert.equal(assets.revoked.filter(path => path === "assets/audio/idempotent.ogg").length, 1);
  assert.ok(backend.stopCalls.some(call => call.options.immediate === true));
});

test("graceful scene leave preserves the authored fade behavior", async () => {
  const backend = new FakeBackend();
  const runtime = new AudioSceneRuntime3({ backend });
  await runtime.enter({ bgm: asset("graceful", { fadeOut: .01 }) });
  await runtime.leave();
  assert.equal(backend.stopCalls.at(-1).options.immediate, undefined);
  assert.equal(backend.stopCalls.at(-1).options.fadeOut, undefined);
  assert.equal(backend.handles.size, 0);
});

test("failed scene playback still releases its acquired URL lease on close", async () => {
  const backend = new FakeBackend();
  const assets = new FakeAssets();
  backend.play = async () => { throw new Error("play failed"); };
  const runtime = new AudioSceneRuntime3({ backend, assetRegistry: assets });
  await assert.rejects(runtime.enter({ bgm: asset("failed-play") }), /play failed/);
  await runtime.dispose();
  assert.equal(runtime.usedAssets.size, 0);
  assert.equal(runtime.pendingStarts.size, 0);
  assert.equal(assets.references.size, 0);
  assert.equal(assets.revoked.length, 1);
});

test("intermittent environment audio never exceeds four concurrent starts or one-shots", async () => {
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  const starting = deferred();
  let attempts = 0;
  backend.play = (url, options) => {
    attempts += 1;
    return starting.promise.then(() => originalPlay(url, options));
  };
  const runtime = new AudioSceneRuntime3({ backend, seed: 4 });
  await runtime.enter({
    id: "test:drops",
    intermittent: Array.from({ length: 12 }, (_, index) => ({ ...asset(`drop-${index}`), interval: { min: .1, max: .1 } }))
  });
  runtime.update(.2);
  await waitFor(() => attempts === 4);
  runtime.update(.2);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 4);
  starting.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(runtime.metrics().intermittentActive, 4);
  runtime.update(.2);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 4);
  await runtime.leave();
});

test("browser audio manager remains a safe virtual no-op when Web Audio is unavailable", async () => {
  const manager = new ModAudioManager3();
  const handle = await manager.play("blob:test", { volume: .4 });
  assert.equal(handle.virtual, true);
  manager.setGain(handle, .2);
  manager.setPan(handle, -.5);
  assert.equal(handle.volume, .2);
  assert.equal(handle.pan, -.5);
  manager.setUserGain(.25);
  manager.setSceneGain(.3);
  assert.equal(manager.applyMasterGain(), .075);
  assert.equal(manager.handles.has(handle), true);
  await manager.stop(handle, { immediate: true, fadeOut: 0 });
  assert.equal(manager.handles.has(handle), false);
  assert.equal(handle.ended, true);
  assert.equal(handle.disposed, true);
  await manager.dispose();
});

test("CoreAudioProvider plays every SFX cue at volume 1 on the sfx bus and throttles footsteps", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  for (const [cue, url] of Object.entries(SFX_FILES)) {
    if (cue === "movement.footstep") continue;
    const before = backend.plays.length;
    await provider.playSfx(cue);
    await waitFor(() => backend.plays.length > before);
    // Combat cues share a rolling voice window; let it pass so each cue is checked on its own.
    await new Promise(resolve => setTimeout(resolve, 110));
    assert.equal(backend.plays[before].url, url);
    assert.equal(backend.plays[before].options.bus, "sfx");
    assert.equal(backend.plays[before].options.volume, 1);
  }
  const before = backend.plays.length;
  await provider.playSfx("movement.footstep");
  assert.equal(backend.plays.length, before + 1);
  assert.equal(backend.plays[before].options.volume, 1);
  assert.equal(await provider.playSfx("movement.footstep"), false);
  assert.equal(backend.plays.length, before + 1);
});

test("CoreAudioProvider bounds a burst of hit SFX: first is immediate, the rest are few, short and capped", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  for (let index = 0; index < 20; index++) provider.playSfx("combat.enemy-hit");
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(backend.plays.length, 1);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(backend.plays.length, 1 + SFX_STAGGER_MAX_PENDING);
  assert.ok(backend.plays.every(play => play.options.volume === 1 && play.options.bus === "sfx"));
});

test("CoreAudioProvider never delays a swing behind queued impacts", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  for (let index = 0; index < 5; index++) provider.playSfx("combat.enemy-hit");
  const before = backend.plays.length;
  provider.playSfx("attack.sword");
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(backend.plays.length, before + 1);
  assert.equal(backend.plays[before].url, SFX_FILES["attack.sword"]);
});

test("CoreAudioProvider keeps a ten-thousand-request burst within the pending cap", t => {
  t.mock.method(performance, "now", () => 0);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  for (let index = 0; index < 10000; index++) provider.playSfx("combat.enemy-defeat");
  assert.equal(backend.plays.length, 1);
  t.mock.timers.tick(300);
  assert.equal(backend.plays.length, 1 + SFX_STAGGER_MAX_PENDING);
});

test("CoreAudioProvider resolves battle, theme, profile, and fallback BGM", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  await provider.playBgm("bgm.dungeon", { battle: true, theme: "castle", seed: 0 });
  assert.equal(provider.bgmUrl, BGM_BATTLE);
  await provider.playBgm("bgm.boss", { theme: "neon", seed: 1 });
  assert.equal(provider.bgmUrl, BGM_BATTLE);
  await provider.playBgm("bgm.dungeon", { theme: "castle", profile: null, battle: false, seed: 0 });
  assert.equal(provider.bgmUrl, BGM_POOLS.castle[0]);
  await provider.playBgm("bgm.dungeon", { theme: "castle", profile: "AG", battle: false, seed: 0 });
  assert.equal(provider.bgmUrl, BGM_POOLS.AG[0]);
  await provider.playBgm("bgm.dungeon", { theme: "unknown", profile: null, battle: false, seed: 0 });
  assert.equal(provider.bgmUrl, BGM_FALLBACK);
  assert.ok(backend.plays.every(play => play.options.volume === 1 && play.options.bus === "bgm" && play.options.loop === true));
});

test("CoreAudioProvider does not resurrect a BGM request after suppression", async () => {
  const backend = new FakeBackend();
  let unlock;
  backend.unlock = () => new Promise(resolve => { unlock = resolve; });
  const provider = new CoreAudioProvider(backend);
  const pending = provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 });
  await waitFor(() => unlock);
  provider.setBgmSuppressed(true);
  unlock(true);
  assert.equal(await pending, false);
  assert.equal(backend.plays.length, 0);
  assert.equal(provider.bgmUrl, null);
  backend.unlock = async () => true;
  provider.setBgmSuppressed(false);
  assert.equal(await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 }), true);
  assert.equal(provider.bgmUrl, BGM_POOLS.castle[0]);
});

test("Core BGM deduplicates repeated requests while its media is starting", async () => {
  const backend = new FakeBackend();
  const unlock = deferred();
  backend.unlock = () => unlock.promise;
  const provider = new CoreAudioProvider(backend);
  const starts = Array.from({ length: 3 }, () => provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 }));
  unlock.resolve(true);
  assert.deepEqual(await Promise.all(starts), [true, true, true]);
  assert.equal(backend.plays.length, 1);
});

test("BGM suppression leaves unrelated duck reasons intact", () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  provider.duckBgm({ reason: "level-up", factor: .25 });
  provider.setBgmSuppressed(true);
  assert.equal(provider.metrics().duckReasons["level-up"], .25);
  assert.equal(provider.metrics().hostDuckFactor, .25);
  assert.equal(backend.busGains.get("bgm"), .25);
  assert.equal(backend.busGains.has("user-music"), false, "CoreAudioProvider must not write the user-music bus");
  provider.setBgmSuppressed(false);
  assert.equal(provider.metrics().duckReasons["level-up"], .25);
  provider.restoreBgmDuck();
});

test("CoreAudioProvider ducks BGM bus gains and restores idempotently", () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  provider.setBgmVolume(1);
  provider.setModBgmVolume(.8);
  provider.setSfxVolume(.5);
  assert.equal(backend.busGains.get("bgm"), 1);
  assert.equal(backend.busGains.get("mod-bgm"), .8);
  assert.equal(backend.busGains.get("sfx"), .5);
  provider.duckBgm({ factor: .25, durationMs: 0 });
  assert.equal(backend.busGains.get("bgm"), .25);
  assert.equal(backend.busGains.get("mod-bgm"), .2);
  provider.restoreBgmDuck();
  assert.equal(backend.busGains.get("bgm"), 1);
  provider.restoreBgmDuck();
  assert.equal(backend.busGains.get("bgm"), 1);
});

test("CoreAudioProvider applies the shared handoff gain once to BGM buses", () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  let hostDuckNotifications = 0;
  provider.onHostDuckChange = () => { hostDuckNotifications += 1; };
  provider.setBgmVolume(.8);
  provider.setModBgmVolume(.5);
  provider.duckBgm({ reason: "host", factor: .5, durationMs: 0 });
  const notificationsBeforeHandoff = hostDuckNotifications;

  provider.setHandoffGain(.5);

  assert.equal(backend.busGains.get("bgm"), .2, "base volume × host duck × shared handoff gain");
  assert.equal(backend.busGains.get("mod-bgm"), .125, "MOD BGM receives the same single handoff factor");
  assert.equal(backend.busGains.has("user-music"), false, "CoreAudioProvider does not own the user-music bus");
  assert.equal(hostDuckNotifications, notificationsBeforeHandoff, "handoff updates do not feed back into host duck policy");
  provider.restoreBgmDuck();
});

test("CoreAudioProvider keeps independent duck reasons and ignores stale timers", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  provider.setBgmVolume(1);
  provider.duckBgm({ reason: "level-up", factor: .25, durationMs: 15 });
  provider.duckBgm({ reason: "dialog", factor: .5, durationMs: 0 });
  provider.duckBgm({ reason: "level-up", factor: .3, durationMs: 60 });
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(backend.busGains.get("bgm"), .3);
  provider.clearBgmDuck("dialog");
  assert.equal(backend.busGains.get("bgm"), .3);
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(backend.busGains.get("bgm"), 1);
});

test("Audio Scene can suppress and restore only its BGM", async () => {
  const backend = new FakeBackend();
  const runtime = new AudioSceneRuntime3({ backend });
  await runtime.enter({ bgm: asset("bgm"), ambientLoops: [asset("rain")] });
  assert.equal(runtime.metrics().bgm, 1);
  await runtime.setBgmSuppressed(true);
  assert.equal(runtime.metrics().bgm, 0);
  assert.equal(runtime.metrics().ambientLoops, 1);
  await runtime.setBgmSuppressed(false);
  assert.equal(runtime.metrics().bgm, 1);
});

test("Audio Scene BGM joins the arbiter ramp without layering its authored fade", async () => {
  const backend = new FakeBackend();
  const runtime = new AudioSceneRuntime3({ backend });
  await runtime.enter({ bgm: asset("bgm", { fadeIn: .2, fadeOut: .4 }) }, { suppressBgm: true });
  assert.equal(runtime.metrics().bgm, 0);
  await runtime.setBgmSuppressed(false, { handoff: true });
  assert.equal(runtime.metrics().bgm, 1);
  assert.equal(backend.plays[0].options.fadeIn, 0);
  assert.equal(backend.plays[0].options.fadeOut, 0);
});

test("CoreAudioProvider pause mode ducks to 30% or stops core BGM", () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  provider.setBgmVolume(1);
  provider.pause(true, "duck");
  assert.equal(backend.busGains.get("bgm"), .3);
  provider.pause(true, "pause");
  assert.equal(backend.busGains.get("bgm"), 0);
  provider.pause(false, "pause");
  assert.equal(backend.busGains.get("bgm"), 1);
});

test("CoreAudioProvider clear sequence stops battle, plays SE, then starts theme after ended", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  await provider.playBgm("bgm.dungeon", { battle: true, theme: "castle", seed: 0 });
  const playsBefore = backend.plays.length;
  provider.playClearSequence({ theme: "castle", profile: null, battle: false, seed: 0 }, () => true);
  assert.equal(backend.stops.length, 1);
  assert.equal(provider.bgmUrl, null);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.plays.length, playsBefore + 1);
  const seHandle = backend.plays[playsBefore];
  assert.equal(seHandle.url, SFX_FILES["combat.enemy-clear"]);
  assert.equal(seHandle.options.bus, "sfx");
  seHandle.element.dispatchEvent(new Event("ended"));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(provider.bgmUrl, BGM_POOLS.castle[0]);
});

test("CoreAudioProvider clear sequence skips theme when guard fails or options are null", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  const playsBefore = backend.plays.length;
  provider.playClearSequence({ theme: "castle", battle: false, seed: 0 }, () => false);
  await new Promise(resolve => setTimeout(resolve, 0));
  backend.plays[playsBefore].element.dispatchEvent(new Event("ended"));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.plays.length, playsBefore + 1);
  provider.playClearSequence(null, () => true);
  await new Promise(resolve => setTimeout(resolve, 0));
  backend.plays[playsBefore + 1].element.dispatchEvent(new Event("ended"));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.plays.length, playsBefore + 2);
});

test("a clear cue without core music leaves the current track running", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 });
  const existingBgm = provider.bgmHandle;
  assert.equal(provider.playClearSequence(), true);
  assert.equal(provider.playClearSequence(), false);
  await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 });
  assert.equal(provider.bgmHandle, existingBgm);
  assert.deepEqual(backend.stops, []);
  provider.cancelClearSequence();
  assert.deepEqual(backend.stops, [backend.plays[1]]);
});

test("leaving an encounter aborts a late clear cue and fences its theme", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  let releaseCue;
  const ready = new Promise(resolve => { releaseCue = resolve; });
  const play = backend.play.bind(backend);
  backend.playBuffered = async (url, options) => {
    await ready;
    assert.equal(options.signal.aborted, true);
    return play(url, options);
  };
  assert.equal(provider.playClearSequence({ theme: "castle", seed: 0 }), true);
  provider.cancelClearSequence();
  await provider.playBgm("bgm.dungeon", { theme: "desert", seed: 0 });
  releaseCue();
  await waitFor(() => backend.stops.length === 1);
  const oldCue = backend.stops[0];
  oldCue.element.dispatchEvent(new Event("ended"));
  assert.equal(oldCue.url, SFX_FILES["combat.enemy-clear"]);
  assert.equal(oldCue.disposed, true);
  assert.equal(provider.bgmUrl, BGM_POOLS.desert[0]);
});

test("the buffered backend does not allocate a voice after the cue was cancelled during decode", async () => {
  const manager = new ModAudioManager3();
  let allocated = 0;
  manager.ensureContext = () => ({ createBufferSource() { allocated += 1; } });
  manager.unlock = async () => true;
  let completeDecode;
  manager.decodedBuffer = () => new Promise(resolve => { completeDecode = resolve; });
  const controller = new AbortController();
  const cue = manager.playBuffered(SFX_FILES["combat.enemy-clear"], { signal: controller.signal });
  await waitFor(() => completeDecode);
  controller.abort();
  completeDecode({});
  assert.equal(await cue, null);
  assert.equal(allocated, 0);
});

test("CoreAudioProvider ambient is a no-op and playBgm restarts only on track change", async () => {
  const backend = new FakeBackend();
  const provider = new CoreAudioProvider(backend);
  assert.equal(provider.playAmbient("legacy.castle"), false);
  assert.equal(provider.stopAmbient("legacy.castle"), true);
  await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 });
  const plays = backend.plays.length;
  await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 0 });
  assert.equal(backend.plays.length, plays);
  await provider.playBgm("bgm.dungeon", { theme: "castle", seed: 1 });
  assert.equal(backend.plays.length, plays + 1);
  assert.equal(backend.stops.length, 1);
});
