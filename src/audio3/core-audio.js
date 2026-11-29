import {
  BGM_BATTLE,
  BGM_FALLBACK,
  BGM_POOLS,
  SFX_FILES,
  SFX_PLAYBACK_RATES
} from "./core-audio-assets.js";
import { createSfxGate, isGatedCue, releaseSfxGate, requestSfx } from "./sfx-burst-gate.js";

const CLEAR_CUE_START_TIMEOUT_MS = 2500;
// The shipped cue is 2.89 seconds. Bound a missing ended event separately from decoding.
const CLEAR_CUE_END_TIMEOUT_MS = 3500;

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function pickFromPool(pool, seed) {
  const values = pool && pool.length ? pool : [BGM_FALLBACK];
  return values[Math.abs(Math.floor(Number(seed) || 0)) % values.length];
}

// 戦闘 cue のバースト制御（GF-F）は sfx-burst-gate.js。cue 単位ではなくグループ単位で
// 短くずらし、時間窓で同時発音数を制限する（キューは常に有界）。
export { SFX_STAGGER_MS, SFX_STAGGER_MAX_PENDING } from "./sfx-burst-gate.js";

/**
 * src/audio.js の cue 契約を実装するコア音声プロバイダ。
 * バックエンド（ModAudioManager3）と AudioContext・バスを共有する。
 * アセットは音源側で音量調整済みのため、再生音量は常に 1.0 で再生する。
 * 音量を変えるのは、ユーザー設定（setBgmVolume / setModBgmVolume / setSfxVolume /
 * バックエンドの master・環境バス）と、レベルアップダッキング・ポーズduck のみ。
 */
export class CoreAudioProvider {
  constructor(backend = null) {
    this.backend = backend;
    this.bgmBus = "bgm";
    this.modBgmBus = "mod-bgm";
    this.userMusicBus = "user-music";
    this.bgmHandle = null;
    this.bgmStart = null;
    this.bgmUrl = null;
    this.bgmRequestGeneration = 0;
    this.bgmSuppressed = false;
    this.bgmHandoffGain = 1;
    this.baseBgm = 1;
    this.baseModBgm = 1;
    this.baseSfx = 1;
    this.hostDuckFactor = 1;
    this.onHostDuckChange = null;
    this.duckReasons = new Map();
    this.duckTimers = new Map();
    this.duckGenerations = new Map();
    this.pauseMode = "duck";
    this.paused = false;
    this.lastFootstepAt = 0;
    this.sfxGate = createSfxGate();
    this.clearSequence = null;
  }

  async unlock() {
    return Boolean(this.backend?.unlock ? await this.backend.unlock() : true);
  }

  setBgmVolume(value) {
    this.baseBgm = clamp(value);
    this.applyBgmBusGains();
  }

  setModBgmVolume(value) {
    this.baseModBgm = clamp(value);
    this.applyBgmBusGains();
  }

  setSfxVolume(value) {
    this.baseSfx = clamp(value);
    this.backend?.setBusGain?.("sfx", this.baseSfx);
  }

  setUserMusicVolume(value) {
    // Compatibility only. MusicPlayerRuntime is the sole user-music bus writer.
    return clamp(value);
  }

  setBgmSuppressed(suppressed, { deferStop = false } = {}) {
    const desired = Boolean(suppressed);
    if (this.bgmSuppressed !== desired) {
      this.bgmSuppressed = desired;
      this.cancelBgmStart();
    }
    if (this.bgmSuppressed && !deferStop) this.stopBgm({ restoreDuck: false, keepClearCue: true });
    return this.bgmSuppressed;
  }

  setHandoffGain(value) {
    this.bgmHandoffGain = clamp(value);
    this.applyBgmBusGains({ notifyHostDuck: false, smoothingSeconds: 0 });
    return this.bgmHandoffGain;
  }

  finishBgmHandoff() {
    if (!this.bgmSuppressed) return false;
    this.stopBgm({ restoreDuck: false, fadeOut: 0, keepClearCue: true });
    return true;
  }

  resolveBgmUrl(cue, options = {}) {
    if (options.battle || cue === "bgm.boss") return BGM_BATTLE;
    const profile = String(options.profile || "");
    const theme = String(options.theme || "");
    const pool = BGM_POOLS[profile] || BGM_POOLS[theme] || null;
    return pickFromPool(pool, options.seed);
  }

  stopHandle(handle, fadeOut = 0.4) {
    if (!handle || !this.backend) return;
    handle.fadeOut = Math.max(0, Math.min(30, Number(fadeOut) || 0));
    const result = this.backend.stop(handle, { immediate: fadeOut <= 0, fadeOut: Math.max(0, Number(fadeOut) || 0) });
    if (result && typeof result.catch === "function") result.catch(() => {});
  }

  cancelBgmStart() {
    this.bgmRequestGeneration += 1;
    const start = this.bgmStart;
    this.bgmStart = null;
    start?.controller.abort();
  }

  async playBgm(cue, options = {}) {
    if (!this.backend || this.bgmSuppressed) return false;
    const url = this.resolveBgmUrl(cue, options);
    if (this.clearSequenceControlsBgm) this.cancelClearSequence();
    if (this.bgmUrl === url && this.bgmHandle && !this.backend.ended?.(this.bgmHandle)) return true;
    if (this.bgmStart?.url === url) return this.bgmStart.promise;
    this.cancelBgmStart();
    this.stopHandle(this.bgmHandle, 0);
    this.bgmHandle = null;
    this.bgmUrl = null;
    const start = { url, controller: new AbortController(), promise: null };
    this.bgmStart = start;
    start.promise = Promise.resolve().then(async () => {
      const { signal } = start.controller;
      if (signal.aborted) return false;
      if (typeof this.backend.unlock === "function") await this.backend.unlock(signal).catch(() => false);
      if (signal.aborted) return false;
      const handle = await this.backend.play(url, { bus: this.bgmBus, loop: true, volume: 1, fadeIn: 0, fadeOut: 0, signal });
      if (this.bgmStart !== start) {
        this.stopHandle(handle, 0);
        return false;
      }
      this.bgmHandle = handle || null;
      this.bgmUrl = handle ? url : null;
      return Boolean(handle);
    }).catch(() => false).finally(() => {
      if (this.bgmStart === start) this.bgmStart = null;
    });
    return start.promise;
  }

  stopBgm({ restoreDuck = true, fadeOut = 0.4, keepClearCue = false } = {}) {
    this.cancelBgmStart();
    if (!keepClearCue) this.cancelClearSequence();
    if (restoreDuck) this.restoreBgmDuck();
    this.stopHandle(this.bgmHandle, fadeOut);
    this.bgmHandle = null;
    this.bgmUrl = null;
    return true;
  }

  async playSfx(cue) {
    const url = SFX_FILES[cue];
    if (!url || !this.backend) return false;
    if (cue === "movement.footstep") {
      const now = performance.now();
      if (this.lastFootstepAt > 0 && now - this.lastFootstepAt < 250) return false;
      this.lastFootstepAt = now;
    }
    if (isGatedCue(cue)) {
      return this.playGatedSfx(cue, url);
    }
    return this.playOneShotSfx(cue, url);
  }

  playGatedSfx(cue, url) {
    const decision = requestSfx(this.sfxGate, cue, performance.now());
    if (decision.action === "drop") return false;
    if (decision.action === "delay") {
      setTimeout(() => {
        releaseSfxGate(this.sfxGate, decision.group);
        if (this.paused) return;
        this.playOneShotSfx(cue, url).catch(() => {});
      }, decision.delay);
      return true;
    }
    this.playOneShotSfx(cue, url).catch(() => {});
    return true;
  }

  async playOneShotSfx(cue, url) {
    const playbackRate = SFX_PLAYBACK_RATES[cue] || 1;
    const handle = typeof this.backend.playBuffered === "function"
      ? await this.backend.playBuffered(url, { bus: "sfx", volume: 1, playbackRate })
      : await this.backend.play(url, { bus: "sfx", loop: false, volume: 1 });
    if (handle?.element && playbackRate !== 1) handle.element.playbackRate = playbackRate;
    return Boolean(handle);
  }

  // 環境音アセットは未提供のため no-op（環境音量は MOD 環境音バスにのみ適用）。
  playAmbient() {
    return false;
  }

  stopAmbient() {
    return true;
  }

  pause(paused, mode = "duck") {
    this.paused = Boolean(paused);
    this.pauseMode = mode === "pause" ? "pause" : "duck";
    this.applyBgmBusGains();
  }

  duckBgm({ factor = 0.25, durationMs = 0, reason = "legacy" } = {}) {
    const key = String(reason || "legacy");
    const previousTimer = this.duckTimers.get(key);
    if (previousTimer) clearTimeout(previousTimer);
    this.duckTimers.delete(key);
    const generation = (this.duckGenerations.get(key) || 0) + 1;
    this.duckGenerations.set(key, generation);
    this.duckReasons.set(key, clamp(factor));
    this.applyBgmBusGains();
    if (Number(durationMs) > 0) {
      const timer = setTimeout(() => {
        if (this.duckGenerations.get(key) !== generation) return;
        this.clearBgmDuck(key);
      }, Number(durationMs));
      this.duckTimers.set(key, timer);
    }
    return generation;
  }

  clearBgmDuck(reason) {
    const key = String(reason || "legacy");
    const timer = this.duckTimers.get(key);
    if (timer) clearTimeout(timer);
    this.duckTimers.delete(key);
    this.duckGenerations.set(key, (this.duckGenerations.get(key) || 0) + 1);
    if (!this.duckReasons.delete(key)) return;
    this.applyBgmBusGains();
  }

  restoreBgmDuck(reason = null) {
    if (reason != null) {
      this.clearBgmDuck(reason);
      return;
    }
    for (const timer of this.duckTimers.values()) clearTimeout(timer);
    this.duckTimers.clear();
    this.duckReasons.clear();
    this.applyBgmBusGains();
  }

  applyBgmBusGains({ notifyHostDuck = true, smoothingSeconds = .05 } = {}) {
    if (!this.backend || typeof this.backend.setBusGain !== "function") return;
    const duck = this.duckReasons.size ? Math.min(...this.duckReasons.values()) : 1;
    this.hostDuckFactor = duck;
    const pauseFactor = this.paused ? (this.pauseMode === "pause" ? 0 : 0.3) : 1;
    const gainOptions = { smoothingSeconds };
    this.backend.setBusGain(this.bgmBus, this.baseBgm * duck * pauseFactor * this.bgmHandoffGain, gainOptions);
    this.backend.setBusGain(this.modBgmBus, this.baseModBgm * duck * this.bgmHandoffGain, gainOptions);
    if (notifyHostDuck) {
      try { this.onHostDuckChange?.(duck); } catch { /* policy observers are advisory */ }
    }
  }

  /**
   * 敵全滅シーケンス：戦闘曲を停止 → 敵全滅SE → SE終了（または安全
   * タイムアウト）後にテーマ曲を開始する。bgmOptions が null の場合は SE のみ
   * （MOD BGM が階を支配している場合など）。guard が偽ならテーマ曲は開始しない。
   */
  playClearSequence(bgmOptions = null, guard = null) {
    if (this.clearSequencePending || !this.backend) return false;
    if (bgmOptions) this.stopBgm({ restoreDuck: false, fadeOut: 0 });
    const sequence = { controller: new AbortController(), bgmOptions, handle: null, timer: null };
    this.clearSequence = sequence;
    const startTheme = () => {
      if (this.clearSequence !== sequence) return;
      this.cancelClearSequence();
      if (!bgmOptions || (guard && !guard())) return;
      this.playBgm("bgm.dungeon", bgmOptions).catch?.(() => {});
    };
    const url = SFX_FILES["combat.enemy-clear"];
    const playbackOptions = { bus: "sfx", volume: 1, signal: sequence.controller.signal };
    const playClear = typeof this.backend.playBuffered === "function"
      ? this.backend.playBuffered(url, playbackOptions)
      : this.backend.play(url, playbackOptions);
    playClear
      .then(handle => {
        if (this.clearSequence !== sequence) {
          this.stopHandle(handle, 0);
          return;
        }
        sequence.handle = handle;
        const target = handle?.element || handle?.source;
        if (target?.addEventListener && !handle.ended) {
          clearTimeout(sequence.timer);
          sequence.timer = setTimeout(startTheme, CLEAR_CUE_END_TIMEOUT_MS);
          const options = { once: true, signal: sequence.controller.signal };
          target.addEventListener("ended", startTheme, options);
          target.addEventListener("error", startTheme, options);
        } else {
          startTheme();
        }
      })
      .catch(startTheme);
    sequence.timer = setTimeout(startTheme, CLEAR_CUE_START_TIMEOUT_MS);
    return true;
  }

  get clearSequencePending() { return this.clearSequence !== null; }

  get clearSequenceControlsBgm() { return Boolean(this.clearSequence?.bgmOptions); }

  cancelClearSequence() {
    const sequence = this.clearSequence;
    if (!sequence) return;
    this.clearSequence = null;
    clearTimeout(sequence.timer);
    sequence.controller.abort();
    if (sequence.handle && !this.backend.ended?.(sequence.handle) && !sequence.handle.ended) this.stopHandle(sequence.handle, 0);
  }

  metrics() {
    return {
      bgmUrl: this.bgmUrl,
      bgmSuppressed: this.bgmSuppressed,
      bgmRequestGeneration: this.bgmRequestGeneration,
      ducked: this.duckReasons.size > 0,
      duckReasons: Object.fromEntries(this.duckReasons),
      paused: this.paused,
      clearSequencePending: this.clearSequencePending,
      sfxVolume: this.baseSfx,
      bgmVolume: this.baseBgm,
      userMusicVolumeWriter: "music-player-runtime",
      hostDuckFactor: this.hostDuckFactor
    };
  }
}
