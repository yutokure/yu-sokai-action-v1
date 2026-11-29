import { combineSeed, createDeterministicRng } from "../mods3/hash.js";
import { awaitWithAbort } from "./abortable.js";

let nextAudioSceneOwnerId = 0;
export const POSITIONAL_AUDIO_VOICES = 8;

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function normalizedAsset(raw, defaults = {}) {
  if (!raw?.asset) return null;
  return Object.freeze({
    ...defaults,
    ...raw,
    asset: String(raw.asset),
    volume: clamp(raw.volume ?? defaults.volume ?? 1),
    fadeIn: clamp(raw.fadeIn, 0, 30),
    fadeOut: clamp(raw.fadeOut, 0, 30)
  });
}

function normalizedPosition(value) {
  const normalized = normalizedAsset(value, { loop: true });
  return normalized && Object.freeze({ ...normalized, source: String(value.source || ""),
    radius: Math.max(.1, Math.min(128, Number(value.radius) || 8)), spatial: value.spatial !== false });
}

function matchesPosition(source, id) {
  return source.id === id || source.type === id || source.aliases?.includes(id);
}

export function normalizeAudioScene(scene = {}) {
  return Object.freeze({
    id: String(scene.id || "core:default-audio"),
    bgm: normalizedAsset(scene.bgm, { loop: true }),
    ambientLoops: Object.freeze((scene.ambientLoops || []).map(value => normalizedAsset(value, { loop: true })).filter(Boolean).slice(0, 4)),
    biomeLoops: Object.freeze((scene.biomeLoops || []).map(value => {
      const normalized = normalizedAsset(value, { loop: true });
      return normalized ? Object.freeze({ ...normalized, biome: String(value.biome || "") }) : null;
    }).filter(Boolean).slice(0, 4)),
    intermittent: Object.freeze((scene.intermittent || []).map(value => {
      const normalized = normalizedAsset(value, { loop: false });
      if (!normalized) return null;
      const minimum = Math.max(.1, Number(value.interval?.min) || 12);
      const maximum = Math.max(minimum, Number(value.interval?.max) || minimum);
      return Object.freeze({ ...normalized, interval: Object.freeze({ min: minimum, max: maximum }), volumeRange: value.volume, panRange: value.pan });
    }).filter(Boolean).slice(0, 64)),
    positional: Object.freeze((scene.positional || []).map(normalizedPosition).filter(Boolean).slice(0, POSITIONAL_AUDIO_VOICES))
  });
}

export function selectMapBgm(...sources) {
  const source = sources.find(value => value?.bgm?.asset || ["core", "silent"].includes(value?.bgmPolicy));
  const owner = source?.bgmPolicy || (source ? "mod" : "core");
  return { owner, bgm: owner === "mod" ? source.bgm : null, source };
}

export function mapBgmOwner(map) {
  return map?.mod3BgmFallback ? "core" : map?.mod3AudioSelection?.bgmOwner || "core";
}

function randomRange(value, rng, fallback) {
  if (value && typeof value === "object") {
    const minimum = Number(value.min) || 0;
    const maximum = Number(value.max) || minimum;
    return minimum + (maximum - minimum) * rng();
  }
  return Number(value ?? fallback) || 0;
}

export class AudioSceneRuntime3 {
  constructor({ backend, assetRegistry = null, bgmAssetRegistry = assetRegistry, assetRegistryFor = null, onBgmFailure = null, seed = 1,
    beforePlaybackCommit = null, bgmStartTimeoutMs = 10000, pendingStartTimeoutMs = 1000, stopTimeoutMs = 1000 } = {}) {
    if (!backend) throw new Error("Audio Scene backendが必要です");
    this.backend = backend;
    this.assetRegistry = assetRegistry;
    this.bgmAssetRegistry = bgmAssetRegistry;
    this.assetRegistryFor = assetRegistryFor;
    this.onBgmFailure = onBgmFailure;
    this.beforePlaybackCommit = beforePlaybackCommit;
    this.bgmStartTimeoutMs = bgmStartTimeoutMs;
    this.seed = Number(seed) >>> 0;
    this.ownerToken = `mod-scene:${++nextAudioSceneOwnerId}`;
    this.pendingStartTimeoutMs = Math.max(0, Number(pendingStartTimeoutMs) || 0);
    this.stopTimeoutMs = Math.max(0, Number(stopTimeoutMs) || 0);
    this.scene = null;
    this.handles = [];
    this.bgm = null;
    this.ambient = [];
    this.biome = [];
    this.positional = [];
    this.workshopSoundHolds = null;
    this.workshopSoundWorldStopped = false;
    this.workshopPositions = null;
    this.workshopVoices = new Map();
    this.intermittent = [];
    this.elapsed = 0;
    this.biomeTimer = 0;
    this.assetUrlRecords = new Map();
    this.bgmSuppressed = false;
    this.bgmStart = null;
    this.sceneGeneration = 0;
    this.enterRequestGeneration = 0;
    this.closing = false;
    this.disposed = false;
    this.closePromise = null;
    this.closeMode = null;
    this.closingHandles = new Set();
    this.pendingStarts = new Set();
    this.stopRequests = new Map();
    this.teardownErrors = [];
  }

  isCurrentGeneration(generation) {
    return !this.disposed && !this.closing && this.sceneGeneration === generation;
  }

  isPlaybackHandleAlive(handle) {
    return Boolean(handle && !handle.ended && !handle.failed && !handle.disposed
      && this.backend.isAlive?.(handle) !== false && this.backend.ended?.(handle) !== true);
  }

  recordTeardownError(operation, error) {
    this.teardownErrors.push({ operation, message: String(error?.message || error) });
  }

  get usedAssets() {
    const assets = new Set();
    for (const record of this.assetUrlRecords.values()) {
      if (record.url != null) assets.add(record.asset);
    }
    for (const [row, voice] of this.workshopVoices) {
      if (voice.lease.release) assets.add(row.definition.asset);
    }
    return assets;
  }

  releaseAssetUrl(key, record) {
    if (this.assetUrlRecords.get(key) === record) this.assetUrlRecords.delete(key);
    if (!record?.hasLease || record.url == null) return;
    const url = record.url;
    record.url = null;
    try { record.registry.revoke?.(record.asset); }
    catch (error) { this.recordTeardownError("asset-url-revoke", error); }
    return url;
  }

  async assetUrl(asset) {
    return this.resolveAssetUrl(asset, this.sceneGeneration);
  }

  async resolveAssetUrl(asset, generation, registry = this.assetRegistry, assetOwner = null) {
    if (!this.isCurrentGeneration(generation)) return null;
    const key = assetOwner ? `pack:${assetOwner}:${asset}` : registry === this.assetRegistry ? asset : `bgm:${asset}`;
    let record = this.assetUrlRecords.get(key);
    if (!record) {
      record = {
        asset,
        registry,
        hasLease: typeof registry?.url === "function",
        url: null,
        promise: null
      };
      record.promise = Promise.resolve()
        .then(() => record.hasLease ? registry.url(asset) : asset)
        .then(url => {
          record.url = url;
          if (!this.isCurrentGeneration(generation)) {
            this.releaseAssetUrl(key, record);
            return null;
          }
          return url;
        })
        .catch(error => {
          if (this.assetUrlRecords.get(key) === record) this.assetUrlRecords.delete(key);
          throw error;
        });
      this.assetUrlRecords.set(key, record);
    }
    return record.promise;
  }

  play(definition, bus, options = {}) {
    const generation = this.sceneGeneration;
    if (!this.isCurrentGeneration(generation)) return Promise.resolve(null);
    const start = { generation, controller: options.controller || new AbortController(), handle: null, promise: null, abandoned: false };
    const starting = this.playInGeneration(definition, bus, options, start);
    start.promise = starting;
    this.pendingStarts.add(start);
    starting.then(
      () => this.pendingStarts.delete(start),
      () => this.pendingStarts.delete(start)
    );
    return starting;
  }

  async playInGeneration(definition, bus, options, start) {
    const { generation, controller } = start;
    const isCurrent = () => this.isCurrentGeneration(generation) && !controller.signal.aborted;
    if (!isCurrent()) return null;
    const owner = this.assetRegistryFor ? definition.workshopAssetOwner : null;
    const registry = owner ? this.assetRegistryFor(owner) : bus === "mod-bgm" ? this.bgmAssetRegistry : this.assetRegistry;
    if (owner && !registry) return null;
    const url = options.scopedLease
      ? await this.resolveScopedAssetUrl(definition.asset, registry, controller.signal, options.scopedLease)
      : await this.resolveAssetUrl(definition.asset, generation, registry, owner);
    if (url == null || !isCurrent()) return null;
    const handle = await this.backend.play(url, {
      bus,
      owner: "mod-scene",
      ownerToken: this.ownerToken,
      loop: options.loop ?? definition.loop ?? false,
      volume: options.volume ?? definition.volume,
      fadeIn: bus === "mod-bgm" && options.handoff ? 0 : definition.fadeIn,
      fadeOut: bus === "mod-bgm" && options.handoff ? 0 : definition.fadeOut,
      loopStart: definition.loopStart,
      loopEnd: definition.loopEnd,
      signal: controller.signal,
      onLost: options.onLost,
      onHandleCreated: value => {
        start.handle = value;
        if (isCurrent()) options.onHandleCreated?.(value);
        else {
          Promise.resolve().then(() => this.requestHandleStop(value, true)).catch(() => {});
        }
      }
    });
    if (!handle) return null;
    const held = !options.deferPublication && isCurrent() && this.beforePlaybackCommit?.();
    if (held) {
      try { await awaitWithAbort(() => held, controller.signal); }
      catch (error) {
        await this.requestHandleStop(handle, true);
        throw error;
      }
    }
    if (!isCurrent() || held && !this.isPlaybackHandleAlive(handle)) {
      await this.requestHandleStop(handle, true);
      return null;
    }
    if (!options.deferPublication) this.handles.push(handle);
    return handle;
  }

  async resolveScopedAssetUrl(asset, registry, signal, lease) {
    if (!registry?.url) return asset;
    const revoke = () => {
      try { registry.revoke?.(asset); }
      catch (error) { this.recordTeardownError("asset-url-revoke", error); }
    };
    const url = await awaitWithAbort(() => {
      const loading = Promise.resolve(registry.url(asset));
      // The registry read cannot be aborted. Keep its voice reserved until the
      // pending read and any late lease cleanup settle.
      lease.loading = loading.catch(() => {});
      return loading;
    }, signal, revoke);
    lease.release = () => {
      lease.release = null;
      revoke();
    };
    return url;
  }

  async requestHandleStop(handle, immediate) {
    const previous = this.stopRequests.get(handle);
    if (previous) {
      if (immediate && !previous.immediate) {
        previous.immediate = true;
        previous.escalate?.();
        previous.upgrade = this.performHandleStop(handle, true, previous);
        await previous.upgrade;
      } else {
        await (previous.upgrade || previous.promise);
      }
      return;
    }
    let escalate;
    const request = {
      immediate,
      promise: null,
      upgrade: null,
      escalationPromise: new Promise(resolve => { escalate = resolve; }),
      escalate: () => escalate?.()
    };
    this.stopRequests.set(handle, request);
    request.promise = this.performHandleStop(handle, immediate, request);
    await request.promise;
  }

  async waitForBackendStop(stop, { immediate, request, timeoutMs }) {
    let timeoutId = null;
    const outcomes = [
      Promise.resolve().then(stop).then(
        () => ({ kind: "resolved" }),
        error => ({ kind: "rejected", error })
      ),
      new Promise(resolve => {
        timeoutId = setTimeout(() => resolve({ kind: "timeout" }), timeoutMs);
      })
    ];
    if (!immediate && request?.escalationPromise) {
      outcomes.push(request.escalationPromise.then(() => ({ kind: "escalated" })));
    }
    const outcome = await Promise.race(outcomes);
    if (timeoutId !== null) clearTimeout(timeoutId);
    return outcome;
  }

  async detachFailedHandle(handle) {
    try {
      this.backend.disposeHandle?.(handle, { releaseMedia: true });
    } catch (error) {
      this.recordTeardownError("backend-handle-detach", error);
    }
  }

  async performHandleStop(handle, immediate, request) {
    const stopOptions = immediate ? { immediate: true, fadeOut: 0 } : undefined;
    const fadeSeconds = immediate ? 0 : Math.max(0, Number(handle.fadeOut ?? handle.options?.fadeOut) || 0);
    const timeoutMs = immediate ? this.stopTimeoutMs : Math.max(this.stopTimeoutMs, fadeSeconds * 1000 + 250);
    let outcome = await this.waitForBackendStop(
      () => this.backend.stop?.(handle, stopOptions),
      { immediate, request, timeoutMs }
    );
    if (outcome.kind === "resolved" || outcome.kind === "escalated") return;
    if (outcome.kind === "timeout") this.recordTeardownError("backend-stop-timeout", new Error("Audio backend stop did not settle within its bound"));
    else this.recordTeardownError("backend-stop", outcome.error);
    if (!immediate) {
      outcome = await this.waitForBackendStop(
        () => this.backend.stop?.(handle, { immediate: true, fadeOut: 0 }),
        { immediate: true, request, timeoutMs: this.stopTimeoutMs }
      );
      if (outcome.kind === "resolved") return;
      if (outcome.kind === "timeout") this.recordTeardownError("backend-hard-stop-timeout", new Error("Immediate audio backend stop did not settle within its bound"));
      else if (outcome.kind === "rejected") this.recordTeardownError("backend-hard-stop", outcome.error);
    }
    await this.detachFailedHandle(handle);
  }

  async cancelPendingStarts(starts) {
    const pending = starts.filter(start => this.pendingStarts.has(start));
    for (const start of pending) {
      try { start.controller.abort(); }
      catch (error) { this.recordTeardownError("pending-start-abort", error); }
      if (start.handle) await this.requestHandleStop(start.handle, true);
    }
    if (!pending.length) return;
    let timeoutId = null;
    const settled = Promise.allSettled(pending.map(start => start.promise)).then(() => true);
    const timeout = new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(false), this.pendingStartTimeoutMs);
    });
    const completed = await Promise.race([settled, timeout]);
    if (timeoutId !== null) clearTimeout(timeoutId);
    if (!completed) {
      for (const start of pending) {
        if (!this.pendingStarts.has(start)) continue;
        start.abandoned = true;
        this.pendingStarts.delete(start);
      }
      this.recordTeardownError("pending-start-timeout", new Error(`${pending.length} audio start(s) did not settle after cancellation`));
    }
  }

  async enter(sceneDefinition, { positionalSources = [], workshopPositional = [], workshopSources = [], suppressBgm = false } = {}) {
    if (this.disposed) throw new Error("破棄済みAudio Sceneは再入場できません");
    const enterRequest = ++this.enterRequestGeneration;
    await this.leave();
    if (this.disposed || enterRequest !== this.enterRequestGeneration) return null;
    this.sceneGeneration += 1;
    const generation = this.sceneGeneration;
    this.closing = false;
    const scene = normalizeAudioScene(sceneDefinition);
    this.scene = scene;
    if (workshopPositional.length) {
      const sources = new Map(workshopSources.map(source => [source.id, source]));
      this.workshopPositions = [];
      for (const value of workshopPositional) {
        const definition = normalizedPosition(value);
        const source = sources.get(definition?.source);
        if (source) this.workshopPositions.push({ definition, source, oneShot: definition.loop === false, armed: true });
      }
      for (const definition of scene.positional) {
        for (const source of positionalSources) {
          if (matchesPosition(source, definition.source)) this.workshopPositions.push({ definition, source });
        }
      }
    }
    this.bgmSuppressed = typeof suppressBgm === "function" ? Boolean(suppressBgm()) : Boolean(suppressBgm);
    this.elapsed = 0;
    const rng = createDeterministicRng(combineSeed(this.seed, scene.id));
    this.intermittent = scene.intermittent.map(definition => ({
      definition, rng, nextAt: randomRange(definition.interval, rng, 12), active: [], pending: 0
    }));
    // A pending music transport leaves the scene's environmental cues runnable.
    const bgmStart = scene.bgm && !this.bgmSuppressed ? this.setBgmSuppressed(false) : null;
    await Promise.all([bgmStart, this.startEnvironment(scene, positionalSources, generation)]);
    return this.isCurrentGeneration(generation) ? scene : null;
  }

  async startEnvironment(scene, positionalSources, generation) {
    const playEnvironment = (definition, bus, options) => this.play(definition, bus, options).catch(error => {
      if (this.isCurrentGeneration(generation)) this.recordTeardownError("environment-start", error);
      return null;
    });
    for (const definition of scene.ambientLoops) {
      if (!this.isCurrentGeneration(generation)) break;
      const handle = await playEnvironment(definition, "environment-loop", { loop: true });
      if (handle && this.isCurrentGeneration(generation)) this.ambient.push({ definition, handle });
    }
    for (const definition of scene.biomeLoops) {
      if (!this.isCurrentGeneration(generation)) break;
      const handle = await playEnvironment(definition, "environment-loop", { loop: true, volume: 0 });
      if (handle && this.isCurrentGeneration(generation)) this.biome.push({ definition, handle, gain: 0 });
    }
    if (this.workshopPositions) return;
    for (const definition of scene.positional) {
      if (!this.isCurrentGeneration(generation)) break;
      const sources = positionalSources.filter(source => matchesPosition(source, definition.source))
        .slice(0, POSITIONAL_AUDIO_VOICES - this.positional.length);
      for (const source of sources) {
        if (!this.isCurrentGeneration(generation)) break;
        const handle = await playEnvironment(definition, "positional-environment", { loop: true, volume: 0 });
        if (handle && this.isCurrentGeneration(generation)) this.positional.push({ definition, source, handle });
      }
      if (this.positional.length >= POSITIONAL_AUDIO_VOICES) break;
    }
  }

  update(delta, { player = null, biomeWeights = {}, positionalPreview = null } = {}) {
    if (!this.scene || this.closing || this.disposed) return;
    const generation = this.sceneGeneration;
    const dt = Math.max(0, Math.min(1, Number(delta) || 0));
    this.elapsed += dt;
    this.handles = this.handles.filter(handle => !this.backend.ended?.(handle));
    this.biomeTimer -= dt;
    if (this.biomeTimer <= 0) {
      this.biomeTimer = .25;
      for (const row of this.biome) {
        const target = clamp(biomeWeights[row.definition.biome] || 0) * row.definition.volume;
        row.gain += (target - row.gain) * .5;
        this.backend.setGain?.(row.handle, row.gain);
      }
    }
    if (player) this.updatePositions(player, positionalPreview);
    let activeOneShots = 0;
    for (const row of this.intermittent) {
      row.active = row.active.filter(handle => !this.backend.ended?.(handle));
      activeOneShots += row.active.length + row.pending;
    }
    for (const row of this.intermittent) {
      if (this.elapsed < row.nextAt || activeOneShots >= 4) continue;
      row.nextAt = this.elapsed + randomRange(row.definition.interval, row.rng, 12);
      const volume = clamp(randomRange(row.definition.volumeRange, row.rng, row.definition.volume));
      const pan = clamp(randomRange(row.definition.panRange, row.rng, 0), -1, 1);
      row.pending += 1;
      this.play(row.definition, "environment-one-shot", { loop: false, volume }).then(handle => {
        if (!handle || !this.isCurrentGeneration(generation) || !this.intermittent.includes(row)) return;
        row.active.push(handle);
        this.backend.setPan?.(handle, pan);
      }).catch(error => {
        if (this.isCurrentGeneration(generation)) this.recordTeardownError("intermittent-play", error);
      }).finally(() => { row.pending -= 1; });
      activeOneShots += 1;
    }
  }

  updatePositions(player, preview = null) {
    if (!this.scene || this.closing || this.disposed) return;
    if (this.workshopPositions) {
      this.updateWorkshopPositions(player, preview);
      return;
    }
    for (const { definition, source, handle } of this.positional) {
      const dx = Number(source.x) - Number(player.x);
      const distance = Math.hypot(dx, Number(source.y) - Number(player.y));
      const gain = clamp(1 - distance / definition.radius) * definition.volume;
      const pan = definition.spatial ? clamp(dx / definition.radius, -1, 1) : 0;
      this.backend.setGain?.(handle, gain);
      this.backend.setPan?.(handle, pan);
    }
  }

  updateWorkshopPositions(player, preview) {
    const selected = [];
    for (const row of this.workshopPositions) {
      const id = row.source.workshopEntityId;
      const paused = id != null && this.workshopSoundPaused(id);
      const draft = id != null && preview?.id === id ? preview : null;
      const radius = draft?.field === "range" ? draft.value : row.definition.radius;
      const volume = draft?.field === "volume" ? draft.value : row.definition.volume;
      const dx = row.source.x - player.x;
      const distance = Math.hypot(dx, row.source.y - player.y);
      if (distance >= radius) {
        row.armed = true;
        row.failed = false;
      }
      row.gain = clamp(1 - distance / radius) * volume;
      row.pan = row.definition.spatial ? clamp(dx / radius, -1, 1) : 0;
      const voice = this.workshopVoices.get(row);
      if (row.gain <= 0 || row.failed || row.oneShot && !voice && (!row.armed || paused)) continue;
      // Give audible, running sounds the available voices first. Among paused
      // sounds, keep existing voices before loading others so they can resume.
      row.priorityGroup = paused ? Number(Boolean(voice && !voice.stopping)) : 2;
      // Retain a playing voice when audibility is almost equal to avoid restarting
      // nearby loops on minor listener movements.
      row.priority = row.gain + (voice?.handle && !voice.stopping ? .01 : 0);
      const index = selected.findIndex(other => other.priorityGroup < row.priorityGroup
        || other.priorityGroup === row.priorityGroup && other.priority < row.priority);
      if (index >= 0) selected.splice(index, 0, row);
      else if (selected.length < POSITIONAL_AUDIO_VOICES) selected.push(row);
      if (selected.length > POSITIONAL_AUDIO_VOICES) selected.pop();
    }
    for (const [row, voice] of this.workshopVoices) {
      const handle = voice.handle ?? voice.pendingHandle;
      if (!selected.includes(row) || voice.handle && !this.isPlaybackHandleAlive(voice.handle)) {
        this.retireWorkshopVoice(row, voice);
      } else if (handle && !voice.stopping) {
        this.backend.setGain?.(handle, row.gain);
        this.backend.setPan?.(handle, row.pan);
      }
    }
    for (const row of selected) {
      if (this.workshopVoices.size >= POSITIONAL_AUDIO_VOICES) break;
      if (!this.workshopVoices.has(row)) this.startWorkshopVoice(row);
    }
  }

  startWorkshopVoice(row) {
    const generation = this.sceneGeneration;
    const id = row.source.workshopEntityId;
    const voice = { controller: new AbortController(), lease: {}, handle: null, stopping: false };
    this.workshopVoices.set(row, voice);
    const update = handle => {
      this.backend.setGain?.(handle, row.gain);
      this.backend.setPan?.(handle, row.pan);
      if (id != null) this.backend.setHandlePaused?.(handle, this.workshopSoundPaused(id));
    };
    this.play(row.definition, "positional-environment", {
      controller: voice.controller, scopedLease: voice.lease, loop: !row.oneShot, volume: row.gain,
      onHandleCreated: handle => {
        voice.pendingHandle = handle;
        update(handle);
      }
    }).then(async handle => {
      if (!handle) {
        if (!voice.stopping) row.failed = true;
        return;
      }
      if (voice.stopping || !this.isCurrentGeneration(generation)) {
        await this.requestHandleStop(handle, true);
        this.handles = this.handles.filter(value => value !== handle);
        this.stopRequests.delete(handle);
        return;
      }
      voice.handle = handle;
      row.handle = handle;
      if (row.oneShot) row.armed = false;
      this.positional.push(row);
      update(handle);
    }).catch(error => {
      if (!voice.stopping && this.isCurrentGeneration(generation)) {
        row.failed = true;
        this.recordTeardownError("environment-start", error);
      }
    }).finally(async () => {
      voice.pendingHandle = null;
      if (!voice.handle) {
        await voice.lease.loading;
        voice.lease.release?.();
        this.workshopVoices.delete(row);
      }
    });
  }

  retireWorkshopVoice(row, voice) {
    if (voice.stopping) return;
    voice.stopping = true;
    if (!voice.handle) {
      voice.controller.abort();
      return;
    }
    const { handle } = voice;
    this.requestHandleStop(handle, true).finally(() => {
      this.handles = this.handles.filter(value => value !== handle);
      this.positional = this.positional.filter(value => value !== row);
      row.handle = null;
      this.stopRequests.delete(handle);
      voice.lease.release?.();
      this.workshopVoices.delete(row);
    });
  }

  pause(paused, mode = "duck") {
    const gain = paused ? mode === "pause" ? 0 : .3 : 1;
    this.backend.setOwnerGain?.(this.ownerToken, gain);
    this.backend.setOwnerPaused?.(this.ownerToken, Boolean(paused && mode === "pause"));
  }

  workshopSoundPaused(id) {
    return this.workshopSoundWorldStopped || this.workshopSoundHolds?.has(id) === true;
  }

  syncWorkshopSoundHolds(held, worldStopped = false) {
    this.workshopSoundHolds = held;
    this.workshopSoundWorldStopped = worldStopped;
    for (const [row, voice] of this.workshopVoices) {
      const id = row.source.workshopEntityId;
      const handle = voice.handle ?? voice.pendingHandle;
      if (handle && id != null && !voice.stopping) this.backend.setHandlePaused?.(handle, this.workshopSoundPaused(id));
    }
  }

  get workshopSoundPreviewActive() {
    const preview = this.workshopSoundPreview;
    return Boolean(preview && (preview.pending || this.isPlaybackHandleAlive(preview.handle)));
  }

  async previewWorkshopSound(definition, volume) {
    this.stopWorkshopSoundPreview();
    const preview = { controller: new AbortController(), handle: null, pending: true };
    this.workshopSoundPreview = preview;
    try {
      const handle = await this.play({ ...definition, workshopAssetOwner: definition.packId }, "environment-one-shot", {
        controller: preview.controller, loop: false, volume,
        onHandleCreated: value => { preview.handle = value; }
      });
      if (this.workshopSoundPreview !== preview) return false;
      preview.pending = false;
      preview.handle = handle;
      if (!handle) this.workshopSoundPreview = null;
      return Boolean(handle);
    } catch (error) {
      if (this.workshopSoundPreview === preview) this.workshopSoundPreview = null;
      if (!preview.controller.signal.aborted) throw error;
      return false;
    }
  }

  stopWorkshopSoundPreview() {
    const preview = this.workshopSoundPreview;
    if (!preview) return false;
    this.workshopSoundPreview = null;
    preview.controller.abort();
    if (preview.handle) {
      this.handles = this.handles.filter(handle => handle !== preview.handle);
      this.requestHandleStop(preview.handle, true).catch(error => this.recordTeardownError("workshop-preview-stop", error));
    }
    return true;
  }

  cancelBgmStart() {
    const start = this.bgmStart;
    this.bgmStart = null;
    start?.controller.abort();
  }

  async stopBgmHandle(handle) {
    if (!handle) return;
    this.handles = this.handles.filter(value => value !== handle);
    await this.requestHandleStop(handle, true);
  }

  async setBgmSuppressed(suppressed, { deferStop = false, deferStart = false, handoff = false } = {}) {
    if (this.closing || this.disposed || !this.scene) return null;
    const desired = Boolean(suppressed);
    if (this.bgm && !this.isPlaybackHandleAlive(this.bgm)) {
      this.handles = this.handles.filter(handle => handle !== this.bgm);
      this.bgm = null;
    }
    this.bgmSuppressed = desired;
    if (desired) {
      this.cancelBgmStart();
      if (deferStop) return this.bgm;
      const handle = this.bgm;
      this.bgm = null;
      await this.stopBgmHandle(handle);
      return null;
    }
    if (deferStart || !this.scene.bgm || this.bgm) return this.bgm;
    if (this.bgmStart) return this.bgmStart.promise;
    const start = { controller: new AbortController(), promise: null };
    this.bgmStart = start;
    start.promise = this.startBgm(this.scene.bgm, start, handoff);
    return start.promise;
  }

  async startBgm(definition, start, handoff) {
    const { controller } = start;
    const timeout = setTimeout(() => controller.abort(new Error("MOD BGM loading timed out")), this.bgmStartTimeoutMs);
    const deferPublication = Boolean(this.beforePlaybackCommit);
    let stagedHandle;
    let stagedLoss;
    try {
      const handle = await awaitWithAbort(() => this.play(definition, "mod-bgm", {
        loop: true, handoff, controller, deferPublication,
        onLost: (lostHandle, reason) => {
          if (this.closing || this.disposed || this.bgmSuppressed) return;
          const failure = lostHandle.error || new Error(`MOD BGM stopped: ${reason}`);
          if (this.bgm !== lostHandle) {
            if (deferPublication) stagedLoss = failure;
            return;
          }
          this.bgm = null;
          this.onBgmFailure?.(failure);
        }
      }), controller.signal, handle => this.stopBgmHandle(handle), () => controller.signal.reason);
      if (deferPublication) {
        stagedHandle = handle;
        const held = this.beforePlaybackCommit();
        if (held) {
          clearTimeout(timeout);
          await awaitWithAbort(() => held, controller.signal);
        }
      }
      if (this.bgmStart !== start) return null;
      if (!handle) throw new Error("MOD BGM could not start");
      if (deferPublication && (stagedLoss || !this.isPlaybackHandleAlive(handle))) {
        throw stagedLoss || handle.error || new Error("MOD BGM stopped before playback could resume");
      }
      if (deferPublication) this.handles.push(handle);
      this.bgm = handle;
      stagedHandle = null;
      return handle;
    } catch (error) {
      if (this.bgmStart !== start || this.closing || this.disposed) return null;
      if (!this.onBgmFailure) throw error;
      this.onBgmFailure(error);
      return null;
    } finally {
      clearTimeout(timeout);
      if (this.bgmStart === start) this.bgmStart = null;
      if (stagedHandle) await this.stopBgmHandle(stagedHandle);
    }
  }

  async finishBgmHandoff() {
    if (!this.bgmSuppressed) return false;
    this.cancelBgmStart();
    const handle = this.bgm;
    this.bgm = null;
    await this.stopBgmHandle(handle);
    return Boolean(handle);
  }

  leave({ immediate = false, immediateBgm = false } = {}) {
    return this.close({ immediate, immediateBgm, permanent: false });
  }

  dispose() {
    return this.close({ immediate: true, permanent: true });
  }

  close({ immediate = false, immediateBgm = false, permanent = false } = {}) {
    this.workshopSoundPreview?.controller.abort();
    this.workshopSoundPreview = null;
    if (permanent) {
      this.disposed = true;
      this.enterRequestGeneration += 1;
    }
    if (this.closePromise) {
      if (immediate) {
        this.closeMode = "immediate";
        for (const handle of this.closingHandles) this.requestHandleStop(handle, true).catch(() => {});
      }
      return this.closePromise;
    }
    if (!this.scene && !this.handles.length && !this.pendingStarts.size && !this.assetUrlRecords.size) {
      this.closing = Boolean(permanent);
      return Promise.resolve();
    }
    this.closing = true;
    this.sceneGeneration += 1;
    this.cancelBgmStart();
    this.closeMode = immediate ? "immediate" : "graceful";
    this.closingHandles = new Set(this.handles);
    const pendingAtClose = [...this.pendingStarts];
    for (const start of pendingAtClose) if (start.handle) this.closingHandles.add(start.handle);
    if (immediateBgm && this.bgm) this.requestHandleStop(this.bgm, true).catch(() => {});
    const closing = Promise.resolve().then(async () => {
      await Promise.all([...this.closingHandles].map(handle => this.requestHandleStop(handle, this.closeMode === "immediate")));
      await this.cancelPendingStarts(pendingAtClose);
      // A late start cannot be adopted after generation invalidation, but stop
      // any residual owner defensively before returning package URL leases.
      const residual = this.handles.filter(handle => {
        if (typeof this.backend.isAlive === "function") return this.backend.isAlive(handle);
        if (typeof this.backend.ended === "function") return !this.backend.ended(handle);
        return !handle.ended && !handle.failed && !handle.disposed;
      });
      if (residual.length) await Promise.all(residual.map(handle => this.requestHandleStop(handle, true)));
    }).finally(() => {
      for (const [asset, record] of [...this.assetUrlRecords]) this.releaseAssetUrl(asset, record);
      this.handles.length = 0;
      this.bgm = null;
      this.ambient.length = 0;
      this.biome.length = 0;
      this.positional.length = 0;
      this.workshopPositions = null;
      for (const voice of this.workshopVoices.values()) voice.lease.release?.();
      this.workshopVoices.clear();
      this.intermittent.length = 0;
      this.scene = null;
      this.bgmSuppressed = false;
      this.elapsed = 0;
      try { this.backend.setOwnerGain?.(this.ownerToken, 1); }
      catch (error) { this.recordTeardownError("owner-gain-reset", error); }
      try { this.backend.setOwnerPaused?.(this.ownerToken, false); }
      catch (error) { this.recordTeardownError("owner-pause-reset", error); }
      try { this.backend.releaseOwner?.(this.ownerToken); }
      catch (error) { this.recordTeardownError("owner-release", error); }
      this.closingHandles.clear();
      this.stopRequests.clear();
      this.closeMode = null;
      this.closing = false;
      this.closePromise = null;
    });
    this.closePromise = closing;
    // Teardown errors are retained in teardownErrors. Cleanup promises resolve
    // after best-effort backend detachment and URL release.
    closing.catch(error => this.recordTeardownError("close", error));
    return closing;
  }

  metrics() {
    return {
      bgm: this.bgm ? 1 : 0,
      bgmSuppressed: this.bgmSuppressed,
      ambientLoops: this.ambient.length,
      biomeLoops: this.biome.length,
      positionalLoops: this.positional.filter(row => !row.oneShot).length,
      intermittentActive: this.intermittent.reduce((total, row) => total + row.active.length, 0),
      handles: this.handles.length
    };
  }
}
