import { measuredEffect } from "./music-meter.js";
import {
  EQ_LIMITS,
  GRAPHIC_EQ_FREQUENCIES,
  MAX_EQ_BANDS,
  buildEqFrequencyResponse,
  calculateAutoHeadroom,
  eqBandIsActive,
  normalizeMusicEffects,
  normalizeFilterType
} from "./music-effects-config.js";
import { awaitWithAbort } from "./abortable.js";
import { analysisSourceIoError } from "./music-recovery.js";
import {
  AUDIO_ANALYSIS_MAX_CHANNELS,
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_INPUT_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES,
  audioAnalysisMemoryForShape,
  audioAnalysisPredecodeError,
  audioAnalysisPredecodeMemoryForSource,
  audioAnalysisSizeLimitError
} from "./audio-analysis-budget.js";

export {
  AUDIO_ANALYSIS_MAX_CHANNELS,
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_INPUT_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES
} from "./audio-analysis-budget.js";

export const USER_MUSIC_EQ_FREQUENCIES = GRAPHIC_EQ_FREQUENCIES;
export const MAX_CORE_SFX_VOICES = 24;

const BUS_NAMES = Object.freeze([
  "bgm",
  "mod-bgm",
  "user-music",
  "environment-loop",
  "environment-one-shot",
  "positional-environment",
  "sfx"
]);

const AUDIO_DECODE_FRAME_URL = new URL("./music-decode-frame.html", import.meta.url).href;
const AUDIO_DECODE_TIMEOUT_MS = 15000;
const AUDIO_DECODE_CANCEL_GRACE_MS = 100;
const TRACK_NORMALIZATION_RAMP_SECONDS = .15;
const MUSIC_LIMITER_LOOKAHEAD_SECONDS = .005;
const MUSIC_LIMITER_RELEASE_MS = 50;
const MUSIC_LIMITER_CURVE_POINTS = 4097;
const MUSIC_GRAPH_SWAP_SECONDS = .01;
const MUSIC_GRAPH_SWAP_PRE_ROLL_SECONDS = MUSIC_LIMITER_LOOKAHEAD_SECONDS;
const MUSIC_LIMITER_WORKLET_NAME = "yu-music-safety-limiter";
const MUSIC_LIMITER_WORKLET_URL = new URL("./music-limiter-worklet.js", import.meta.url);
// Web Audio decodeAudioData needs one contiguous input buffer. Bound the
// compressed input before collecting it so optional analysis cannot consume
// unbounded memory or compete with foreground playback.
let audioDecodeFrameSequence = 0;

function reportAnalysisDiagnostic(diagnostics, phase, details = {}) {
  if (!diagnostics) return;
  const payload = { phase, ...details };
  try {
    if (typeof diagnostics === "function") diagnostics(payload);
    else Object.assign(diagnostics, payload);
  } catch {
    // Diagnostics must never affect the optional analysis operation.
  }
}

function annotateAnalysisError(error, { phase = null, transport = null, trackId = null } = {}) {
  const result = error instanceof Error ? error : new Error(String(error || "音源解析に失敗しました"));
  if (phase && !result.phase) result.phase = phase;
  if (transport && !result.transport) result.transport = transport;
  if (trackId != null && result.trackId == null) result.trackId = String(trackId);
  return result;
}

function createAudioContext() {
  const Constructor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Constructor) return null;
  try { return new Constructor(); }
  catch { return null; }
}

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function audioAbortError() {
  const error = new Error("Loudness analysis aborted");
  error.name = "AbortError";
  return error;
}

function audioDecodeTimeoutError() {
  const error = new Error("音源デコーダーが応答しませんでした");
  error.code = "audio-decode-timeout";
  return error;
}

function audioDecodeSizeLimitError() {
  return audioAnalysisSizeLimitError();
}

function awaitCancellation(operation) {
  // A cancellation request is not a teardown acknowledgement. Keep the
  // reader/body owner until the platform settles the cancel promise, even if
  // that takes longer than the decoder's cancellation grace period.
  return Promise.resolve(operation).then(() => {}, () => {});
}

function parseOptionalContentLength(headers) {
  const raw = headers?.get?.("content-length");
  if (raw == null) return null;
  const value = String(raw).trim();
  if (!/^\d+$/.test(value)) return null;
  const contentLength = Number(value);
  return Number.isFinite(contentLength) ? contentLength : Number.POSITIVE_INFINITY;
}

function normalizedAudioDecodeTimeout(timeoutMs) {
  return Math.max(1, Number(timeoutMs) || AUDIO_DECODE_TIMEOUT_MS);
}

function createAudioReadBudget(signal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, normalizedAudioDecodeTimeout(timeoutMs));
  timer.unref?.();
  if (signal?.aborted) onAbort();
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    dispose() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  };
}

async function readFileBytesForDecode(file, signal = null, maxBytes = AUDIO_ANALYSIS_MAX_INPUT_BYTES, onProgress = null) {
  if (signal?.aborted) throw audioAbortError();
  const size = Number(file?.size);
  if (Number.isFinite(size) && size > maxBytes) throw audioDecodeSizeLimitError();
  const stream = typeof file?.stream === "function" ? file.stream() : null;
  const reader = stream?.getReader?.();
  if (!reader) {
    // arrayBuffer() has no portable cancellation boundary once started. Do
    // not begin an uncancellable full-file read that can outlive foreground
    // playback; analysis is optional and will be retried for a streamable
    // source later.
    throw new Error("音源分析には取消可能なstream readerが必要です");
  }
  const expectedBytes = Number.isSafeInteger(size) && size >= 0 && size <= maxBytes ? size : null;
  return readStreamBytes(reader, signal, maxBytes, expectedBytes, onProgress);
}

function cancelAudioReader(reader) {
  try { return awaitCancellation(reader.cancel?.()); }
  catch { return Promise.resolve(); /* the stream is already closed */ }
}

function releaseAudioReader(reader) {
  try { reader?.releaseLock?.(); } catch { /* the stream is already released */ }
}

function cancelAudioBody(body) {
  try { return awaitCancellation(body?.cancel?.()); }
  catch { return Promise.resolve(); /* the response is already closed */ }
}

function isCancellableAudioReader(reader) {
  return Boolean(reader && typeof reader.read === "function" && typeof reader.cancel === "function");
}

function readStreamChunk(reader, signal, cancelReader = () => cancelAudioReader(reader)) {
  if (!signal) return reader.read();
  if (signal.aborted) return Promise.reject(audioAbortError());
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => signal.removeEventListener("abort", abort);
    const abort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      Promise.resolve(cancelReader()).then(() => reject(audioAbortError()), () => reject(audioAbortError()));
    };
    signal.addEventListener("abort", abort, { once: true });
    let operation;
    try { operation = reader.read(); }
    catch (error) {
      settled = true;
      cleanup();
      reject(error);
      return;
    }
    Promise.resolve(operation).then(
      value => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      },
      error => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      }
    );
  });
}

async function readStreamBytes(reader, signal = null, maxBytes = AUDIO_ANALYSIS_MAX_INPUT_BYTES, expectedBytes = null, onProgress = null) {
  if (!isCancellableAudioReader(reader)) {
    releaseAudioReader(reader);
    throw new Error("音源分析には取消可能なstream readerが必要です");
  }
  const limit = Math.max(1, Number(maxBytes) || AUDIO_ANALYSIS_MAX_INPUT_BYTES);
  const expected = Number.isSafeInteger(expectedBytes) && expectedBytes >= 0 && expectedBytes <= limit ? expectedBytes : null;
  const target = expected == null ? null : new Uint8Array(expected);
  const chunks = target ? null : [];
  let totalBytes = 0;
  let readerCancellation = null;
  const cancelReader = () => {
    if (!readerCancellation) readerCancellation = cancelAudioReader(reader);
    return readerCancellation;
  };
  try {
    while (true) {
      if (signal?.aborted) throw audioAbortError();
      const { done, value } = await readStreamChunk(reader, signal, cancelReader);
      if (done) break;
      if (signal?.aborted) throw audioAbortError();
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      if (chunk.byteLength > limit - totalBytes) throw audioDecodeSizeLimitError();
      if (expected != null && chunk.byteLength > expected - totalBytes) {
        throw Object.assign(new Error("音源の読取サイズが想定と一致しません。音源を確認して再試行してください"), {
          code: "analysis-read-failed", retryable: true
        });
      }
      if (target) target.set(chunk, totalBytes);
      else chunks.push(chunk);
      totalBytes += chunk.byteLength;
      onProgress?.(totalBytes, expected);
    }
    if (signal?.aborted) throw audioAbortError();
    if (target) {
      // A truthful size header/file size lets the decoder take ownership of
      // the one contiguous buffer without retaining a second chunk array.
      if (totalBytes === expected) return target.buffer;
      const bytes = target.slice(0, totalBytes);
      return bytes.buffer;
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    chunks.length = 0;
    return bytes.buffer;
  } catch (error) {
    await cancelReader();
    if (chunks) chunks.length = 0;
    if (signal?.aborted) throw audioAbortError();
    throw error;
  } finally { releaseAudioReader(reader); }
}

function decodedAudioBufferFromFrame(message) {
  const encodedChannels = Array.isArray(message?.channels) ? message.channels : [];
  if (!encodedChannels.length) throw new Error("音源デコーダーがチャンネルを返しませんでした");
  let totalBytes = 0;
  let sampleFrames = 0;
  for (const bytes of encodedChannels) {
    const byteLength = Number(bytes?.byteLength);
    if (!Number.isSafeInteger(byteLength) || byteLength < 0 || byteLength % 4 !== 0) {
      throw new Error("音源デコーダーのチャンネルが不正です");
    }
    totalBytes += byteLength;
    sampleFrames = Math.max(sampleFrames, byteLength / 4);
  }
  const memory = audioAnalysisMemoryForShape(encodedChannels.length, sampleFrames);
  if (
    memory.decodedBytes > AUDIO_ANALYSIS_MAX_DECODED_BYTES
    || memory.workingBytes > AUDIO_ANALYSIS_MAX_WORKING_BYTES
    || totalBytes > AUDIO_ANALYSIS_MAX_DECODED_BYTES
  ) throw audioDecodeSizeLimitError();
  const channels = encodedChannels.map(bytes => new Float32Array(bytes));
  return {
    sampleRate: Number(message.sampleRate) || 48000,
    numberOfChannels: channels.length,
    getChannelData(channel) {
      const data = channels[channel];
      if (!data) throw new Error("音源デコーダーのチャンネルが不正です");
      return data;
    }
  };
}

function decodeBytesInIsolatedFrame(bytes, signal = null, timeoutMs = AUDIO_DECODE_TIMEOUT_MS, sourceOptions = {}) {
  if (signal?.aborted) return Promise.reject(audioAbortError());
  const diagnostics = sourceOptions?.diagnostics || sourceOptions?.onDiagnostic;
  const diagnosticContext = {
    diagnostics,
    transport: sourceOptions?.transport || null,
    trackId: sourceOptions?.trackId ?? null
  };
  reportAnalysisDiagnostic(diagnostics, "predecode-budget", {
    transport: diagnosticContext.transport,
    trackId: diagnosticContext.trackId
  });
  const predecode = audioAnalysisPredecodeMemoryForSource(bytes, sourceOptions);
  if (!predecode.withinBudget) {
    const error = annotateAnalysisError(audioAnalysisPredecodeError(predecode.reason), {
      ...diagnosticContext, phase: "predecode-budget"
    });
    return Promise.reject(error);
  }
  const document = globalThis.document;
  if (!document?.createElement || typeof globalThis.addEventListener !== "function") return null;
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute?.("aria-hidden", "true");
  frame.src = AUDIO_DECODE_FRAME_URL;
  const id = `audio-decode-${++audioDecodeFrameSequence}`;
  const currentOrigin = globalThis.location?.origin;
  const targetOrigin = currentOrigin && currentOrigin !== "null" ? currentOrigin : "*";
  reportAnalysisDiagnostic(diagnostics, "iframe-create", {
    transport: diagnosticContext.transport,
    trackId: diagnosticContext.trackId
  });

  return new Promise((resolve, reject) => {
    let pendingBytes = bytes;
    let settled = false;
    let state = "starting";
    let timer = null;
    let cancelTimer = null;
    let cancelRequested = false;
    let cancellationError = null;
    let frameRemoved = false;
    const removeFrame = () => {
      if (frameRemoved) return;
      frameRemoved = true;
      try { frame.remove?.(); } catch { /* frame already detached */ }
    };
    const forceDestroyFrame = () => {
      state = "destroying";
      try { frame.contentWindow?.stop?.(); } catch { /* frame is already gone */ }
      try { frame.src = "about:blank"; } catch { /* frame is already detached */ }
      // Removing the iframe is the hard owner boundary. The child has its own
      // cancellation acknowledgement path; this fallback is used only when a
      // renderer never services that message.
      removeFrame();
    };
    const requestCancellation = error => {
      if (settled || cancelRequested) return;
      cancelRequested = true;
      cancellationError = error;
      state = "cancel-requested";
      try { frame.contentWindow?.postMessage({ type: "cancel", id }, targetOrigin); } catch { /* frame is already gone */ }
      cancelTimer = setTimeout(() => {
        if (settled) return;
        forceDestroyFrame();
        finish("cancelled", reject, error);
      }, AUDIO_DECODE_CANCEL_GRACE_MS);
      cancelTimer.unref?.();
    };
    const finish = (nextState, callback, value) => {
      if (settled) return;
      settled = true;
      state = nextState;
      pendingBytes = null;
      clearTimeout(timer);
      clearTimeout(cancelTimer);
      signal?.removeEventListener("abort", abort);
      globalThis.removeEventListener?.("message", onMessage);
      frame.removeEventListener?.("load", onLoad);
      frame.removeEventListener?.("error", onError);
      removeFrame();
      callback(value);
    };
    const abort = () => requestCancellation(audioAbortError());
    const onMessage = event => {
      if (settled) return;
      if (event.source !== frame.contentWindow) return;
      if (targetOrigin !== "*" && event.origin !== targetOrigin) return;
      const message = event.data;
      if (!message || message.id !== id) return;
      if (message.type === "cancelled") {
        if (state === "cancel-requested") finish("cancelled", reject, cancellationError || audioAbortError());
        return;
      }
      if (state === "cancel-requested" || state === "destroying") return;
      if (message.type === "decoded") {
        reportAnalysisDiagnostic(diagnostics, "decode-audio-data", {
          transport: diagnosticContext.transport,
          trackId: diagnosticContext.trackId
        });
        try {
          reportAnalysisDiagnostic(diagnostics, "decoded-budget", {
            transport: diagnosticContext.transport,
            trackId: diagnosticContext.trackId
          });
          const decoded = decodedAudioBufferFromFrame(message);
          reportAnalysisDiagnostic(diagnostics, "channel-transfer", {
            transport: diagnosticContext.transport,
            trackId: diagnosticContext.trackId
          });
          finish("completed", resolve, decoded);
        } catch (error) {
          finish("failed", reject, annotateAnalysisError(error, {
            ...diagnosticContext,
            phase: "decoded-budget"
          }));
        }
      } else if (message.type === "error") {
        const error = new Error(String(message.message || "音源のデコードに失敗しました"));
        if (message.code) error.code = String(message.code);
        finish("failed", reject, annotateAnalysisError(error, {
          ...diagnosticContext,
          phase: "decode-audio-data"
        }));
      }
    };
    const onLoad = () => {
      // A load event can already be queued when abort() removes the iframe.
      // Only the starting state may launch the one and only decode message.
      if (settled || state !== "starting" || signal?.aborted) return;
      state = "decoding";
      reportAnalysisDiagnostic(diagnostics, "iframe-load", {
        transport: diagnosticContext.transport,
        trackId: diagnosticContext.trackId
      });
      try {
        const transferred = pendingBytes;
        pendingBytes = null;
        if (!(transferred instanceof ArrayBuffer)) throw new Error("音源デコーダーへの入力が解放されています");
        reportAnalysisDiagnostic(diagnostics, "decoder-start", {
          transport: diagnosticContext.transport,
          trackId: diagnosticContext.trackId
        });
        frame.contentWindow?.postMessage({
          type: "decode",
          id,
          bytes: transferred,
          maxInputBytes: AUDIO_ANALYSIS_MAX_INPUT_BYTES,
          maxDecodedBytes: AUDIO_ANALYSIS_MAX_DECODED_BYTES,
          maxWorkingBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES,
          maxChannels: AUDIO_ANALYSIS_MAX_CHANNELS,
          predecode: {
            estimatedDecodedBytes: predecode.estimatedDecodedBytes,
            estimatedWorkingBytes: predecode.estimatedWorkingBytes,
            transientBytes: predecode.transientBytes
          }
        }, targetOrigin, [transferred]);
      } catch (error) {
        finish("failed", reject, annotateAnalysisError(error, {
          ...diagnosticContext,
          phase: "decoder-start"
        }));
      }
    };
    const onError = () => {
      if (state === "cancel-requested" || state === "destroying") return;
      const error = new Error("音源デコーダーを起動できませんでした");
      error.code = "audio-decoder-unavailable";
      finish("failed", reject, annotateAnalysisError(error, {
        ...diagnosticContext,
        phase: "iframe-load"
      }));
    };
    try {
      globalThis.addEventListener("message", onMessage);
      signal?.addEventListener("abort", abort, { once: true });
      frame.addEventListener?.("load", onLoad, { once: true });
      frame.addEventListener?.("error", onError, { once: true });
      timer = setTimeout(() => {
        if (settled) return;
        requestCancellation(audioDecodeTimeoutError());
      }, Math.max(1, Number(timeoutMs) || AUDIO_DECODE_TIMEOUT_MS));
      timer.unref?.();
      const host = document.body || document.documentElement;
      if (!host?.append) throw new Error("音源デコーダーを起動するDocumentがありません");
      host.append(frame);
      if (signal?.aborted) abort();
    } catch (error) {
      finish("failed", reject, annotateAnalysisError(error, {
        ...diagnosticContext,
        phase: "iframe-create"
      }));
    }
  });
}

function dbToGain(value) {
  return Math.pow(10, (Number(value) || 0) / 20);
}

function createMusicLimiterCurve(ceiling) {
  const curve = new Float32Array(MUSIC_LIMITER_CURVE_POINTS);
  const cap = clamp(ceiling, 0, 1);
  const scale = 2 / (curve.length - 1);
  for (let index = 0; index < curve.length; index++) {
    const input = -1 + index * scale;
    curve[index] = Math.max(-cap, Math.min(cap, input));
  }
  return curve;
}

function setLinearRamp(param, target, context, durationSeconds) {
  if (!param || !context) return;
  const now = Number(context.currentTime) || 0;
  const end = now + Math.max(0, Number(durationSeconds) || 0);
  try {
    if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
    else {
      param.cancelScheduledValues?.(now);
      param.setValueAtTime?.(Number(param.value) || 0, now);
    }
    param.linearRampToValueAtTime?.(target, end);
    if (typeof param.linearRampToValueAtTime !== "function") param.value = target;
  } catch {
    try { param.value = target; } catch { /* partial Web Audio implementations */ }
  }
}

function setParam(param, value, context, smoothing = .05) {
  if (!param) return;
  const now = context?.currentTime || 0;
  const target = Number(value);
  if (!Number.isFinite(target)) return;
  try {
    param.cancelScheduledValues?.(now);
    if (param.setValueAtTime) param.setValueAtTime(Number(param.value) || 0, now);
    if (smoothing > 0 && param.setTargetAtTime) param.setTargetAtTime(target, now, smoothing);
    else if (param.setValueAtTime) param.setValueAtTime(target, now);
    else param.value = target;
  } catch {
    try { param.value = target; } catch { /* a partially implemented test node */ }
  }
}

function setWorkletParam(node, name, value, context, smoothing = .035) {
  setParam(node?.parameters?.get?.(name), value, context, smoothing);
}

function audioNodeDisconnect(node) {
  try { node?.disconnect?.(); } catch { /* already disconnected */ }
}

function audioNodeDisconnectTo(source, target) {
  try { source?.disconnect?.(target); } catch { /* already disconnected or unsupported target overload */ }
}

function bufferedSecondsAhead(element) {
  const current = Number(element?.currentTime);
  const ranges = element?.buffered;
  if (!Number.isFinite(current) || !ranges || typeof ranges.length !== "number") return null;
  for (let index = 0; index < ranges.length; index++) {
    try {
      const start = Number(ranges.start(index));
      const end = Number(ranges.end(index));
      if (current >= start && current <= end) return Math.max(0, end - current);
    } catch { return null; }
  }
  return 0;
}

function safeConnect(source, target) {
  try {
    source?.connect?.(target);
    return true;
  } catch {
    return false;
  }
}

function eqBandIsActiveForGraph(band) {
  return Boolean(band?.enabled && (eqBandIsActive(band) || band.type === "highpass" || band.type === "lowpass" || band.type === "notch"));
}

function bandTypeSupportsGainForGraph(band) {
  return ["peaking", "lowshelf", "highshelf"].includes(normalizeFilterType(band?.type));
}

export class ModAudioManager3 {
  constructor({ audioContextFactory = createAudioContext } = {}) {
    this.audioContextFactory = typeof audioContextFactory === "function" ? audioContextFactory : createAudioContext;
    this.musicContextRequired = true;
    this.context = null;
    this.master = null;
    this.buses = new Map();
    this.busGains = new Map();
    this.handles = new Set();
    this.ownerGains = new Map();
    this.ownerPaused = new Map();
    this.sceneGain = 1;
    this.userGain = 1;
    this.bufferCache = new Map();
    this.sfxHandles = new Set();
    this.musicEffects = normalizeMusicEffects();
    this.musicGraph = null;
    this.musicGraphSignature = "";
    this.musicGraphGeneration = 0;
    this.musicContextGeneration = 0;
    this.musicContextResumeOperation = null;
    this.musicGraphs = new Set();
    this.musicOutputPipeline = null;
    this.musicLimiterModuleReady = false;
    this.musicLimiterWorkletReady = false;
    this.musicLimiterWorkletLoadPromise = null;
    this.musicLimiterWorkletLoadFailed = false;
    this.musicLimiterLoadAttempt = 0;
    this.musicLimiterReductionDb = 0;
    this.limiterCapability = { status: "unavailable", enabled: false, path: "none", reason: "no-audio-context" };
    this.onLimiterCapabilityChange = null;
    this.meterEpoch = 0;
    this.meterHandle = null;
    this.meterHandleGeneration = null;
    this.meterTrackId = null;
    this.meterSamples = {};
    this.deEsserWorkletReady = false;
    this.deEsserWorkletLoadPromise = null;
    this.deEsserWorkletLoadFailed = false;
    this.levelerWorkletReady = false;
    this.levelerWorkletLoadPromise = null;
    this.levelerWorkletLoadFailed = false;
    this.contextInterrupted = false;
    this.pendingOperationOwners = new Set();
    this.onContextStateChange = null;
  }

  ensureContext() {
    if (this.context && this.context.state !== "closed") return this.context;
    if (this.context) this.resetClosedMusicContext();
    try { this.context = this.audioContextFactory(); }
    catch { this.context = null; }
    if (!this.context) return null;
    this.musicContextGeneration++;
    this.musicLimiterModuleReady = false;
    this.musicLimiterWorkletReady = false;
    this.musicLimiterWorkletLoadPromise = null;
    this.musicLimiterWorkletLoadFailed = false;
    this.musicLimiterLoadAttempt++;
    this.musicLimiterReductionDb = 0;
    this.limiterCapability = { status: "bypass", enabled: false, path: "delay", reason: "initializing" };
    this.master = this.context.createGain();
    this.master.connect(this.context.destination);
    for (const name of BUS_NAMES) {
      const gain = this.context.createGain();
      gain.gain.value = this.busGains.get(name) ?? 1;
      if (name !== "user-music") gain.connect(this.master);
      this.buses.set(name, gain);
    }
    const context = this.context;
    const contextGeneration = this.musicContextGeneration;
    context.addEventListener?.("statechange", () => {
      if (this.context !== context || this.musicContextGeneration !== contextGeneration) return;
      this.contextInterrupted = ["suspended", "interrupted", "closed"].includes(context.state);
      this.invalidateMusicMeters();
      if (context.state === "closed") {
        this.musicLimiterReductionDb = 0;
        this.setLimiterCapability("unavailable", "none", "audio-context-closed");
      }
      try { this.onContextStateChange?.(context.state || "unknown"); } catch { /* host observation cannot affect audio */ }
    });
    try { this.onContextStateChange?.(context.state || "unknown"); } catch { /* host observation cannot affect audio */ }
    this.applyMasterGain();
    this.configureUserMusicEffects(this.musicEffects);
    return this.context;
  }

  resetClosedMusicContext() {
    this.disposeMusicGraph({ reconnectBypass: false });
    for (const handle of [...this.handles]) this.disposeHandle(handle, { releaseMedia: Boolean(handle.element) });
    for (const bus of this.buses.values()) audioNodeDisconnect(bus);
    this.buses.clear();
    audioNodeDisconnect(this.master);
    this.master = null;
    this.context = null;
    this.contextInterrupted = true;
    this.deEsserWorkletReady = this.deEsserWorkletLoadFailed = false;
    this.levelerWorkletReady = this.levelerWorkletLoadFailed = false;
    this.deEsserWorkletLoadPromise = this.levelerWorkletLoadPromise = null;
  }

  musicTopology(effects = this.musicEffects) {
    // Keep the EQ topology stable while it is enabled. A neutral band is a
    // neutral Biquad node, not a reason to disconnect and rebuild the graph.
    const eqActive = Boolean(effects.eq?.enabled && !effects.eq?.bypass);
    const deEsserActive = Boolean(effects.deEsser?.enabled && !effects.deEsser?.bypass);
    const levelerActive = Boolean(effects.leveler?.enabled);
    const limiterActive = Boolean(effects.limiter?.enabled);
    return {
      active: eqActive || deEsserActive || levelerActive || limiterActive,
      eqActive,
      eqMode: effects.eq?.mode === "parametric" ? "parametric" : "graphic",
      eqBandCount: effects.eq?.mode === "parametric" ? MAX_EQ_BANDS : GRAPHIC_EQ_FREQUENCIES.length,
      deEsserActive,
      deEsserWorklet: Boolean(this.deEsserWorkletReady),
      levelerActive,
      levelerWorklet: Boolean(this.levelerWorkletReady),
      limiterActive,
      deEsserPath: deEsserActive ? { worklet: Boolean(this.deEsserWorkletReady) } : null,
      levelerPath: levelerActive ? { worklet: Boolean(this.levelerWorkletReady) } : null
    };
  }

  topologySignature(topology) {
    return JSON.stringify(topology);
  }

  setLimiterCapability(status, path, reason = null) {
    const capability = {
      status,
      enabled: Boolean(this.musicEffects?.limiter?.enabled),
      path,
      reason: reason || null,
      contextGeneration: this.musicContextGeneration,
      pipelineGeneration: this.musicOutputPipeline?.generation ?? null
    };
    if (JSON.stringify(capability) === JSON.stringify(this.limiterCapability)) return capability;
    this.limiterCapability = capability;
    try { this.onLimiterCapabilityChange?.({ ...capability }); } catch { /* capability observers cannot affect audio */ }
    return capability;
  }

  syncLimiterCapability(reason = null) {
    const pipeline = this.musicOutputPipeline;
    const enabled = Boolean(this.musicEffects?.limiter?.enabled);
    if (!this.context || !pipeline?.guard) return this.setLimiterCapability("unavailable", "none", reason || "final-guard-unavailable");
    if (!enabled) {
      const path = pipeline.limiterNode ? "worklet-delay" : pipeline.fallbackDelay ? "delay" : "no-delay";
      return this.setLimiterCapability("bypassed", path, reason || "limiter-disabled");
    }
    if (pipeline.limiterNode && this.musicLimiterWorkletReady) return this.setLimiterCapability("primary-active", "worklet+wave-shaper", null);
    return this.setLimiterCapability("fallback-guarded", "delay+wave-shaper", reason || (this.musicLimiterWorkletLoadFailed ? "worklet-unavailable" : "worklet-loading"));
  }

  ensureMusicOutputPipeline() {
    const context = this.context;
    const input = this.buses.get("user-music");
    if (!context || !input) return null;
    if (this.musicOutputPipeline?.context === context && this.musicOutputPipeline.generation === this.musicContextGeneration) return this.musicOutputPipeline;
    try {
      const mixer = context.createGain();
      const limiterStageSum = context.createGain();
      const guard = context.createWaveShaper();
      const userVolume = context.createGain();
      let fallbackDelay = null;
      if (typeof context.createDelay === "function") {
        fallbackDelay = context.createDelay(.1);
        fallbackDelay.delayTime.value = MUSIC_LIMITER_LOOKAHEAD_SECONDS;
      }
      if (!fallbackDelay) throw new Error("Web Audio DelayNode is unavailable");
      const fallbackGain = context.createGain();
      mixer.gain.value = 1;
      limiterStageSum.gain.value = 1;
      fallbackGain.gain.value = 1;
      guard.curve = null;
      guard.oversample = "none";
      userVolume.gain.value = clamp(this.busGains.get("user-music") ?? 1);
      if (!safeConnect(mixer, fallbackDelay)
        || !safeConnect(fallbackDelay, fallbackGain)
        || !safeConnect(fallbackGain, limiterStageSum)
        || !safeConnect(limiterStageSum, guard)
        || !safeConnect(guard, userVolume)
        || !safeConnect(userVolume, this.master)) {
        throw new Error("Web Audio final protection pipeline connection failed");
      }
      const pipeline = {
        context,
        generation: this.musicContextGeneration,
        mixer,
        limiterStageSum,
        fallbackDelay,
        fallbackGain,
        limiterNode: null,
        limiterGain: null,
        guard,
        userVolume,
        nodes: [mixer, fallbackDelay, fallbackGain, limiterStageSum, guard, userVolume],
        guardSignature: "",
        disposed: false
      };
      audioNodeDisconnect(input);
      setParam(input.gain, 1, context, 0);
      this.musicOutputPipeline = pipeline;
      this.updateMusicLimiterProtection();
      return pipeline;
    } catch (error) {
      audioNodeDisconnect(input);
      this.musicOutputPipeline = null;
      this.musicLimiterReductionDb = 0;
      this.setLimiterCapability("unavailable", "none", error?.message || "final-guard-create-failed");
      return null;
    }
  }

  destroyMusicOutputPipeline() {
    const pipeline = this.musicOutputPipeline;
    if (!pipeline) return;
    pipeline.disposed = true;
    if (pipeline.limiterNode) {
      pipeline.limiterNode.port?.close?.();
      audioNodeDisconnect(pipeline.limiterNode);
    }
    for (const node of pipeline.nodes || []) audioNodeDisconnect(node);
    this.musicOutputPipeline = null;
    this.musicLimiterModuleReady = false;
    this.musicLimiterWorkletReady = false;
    this.musicLimiterWorkletLoadPromise = null;
    this.musicLimiterWorkletLoadFailed = false;
    this.musicLimiterLoadAttempt++;
    this.musicLimiterReductionDb = 0;
  }

  retireMusicGraph(graph) {
    if (!graph || graph.retired) return false;
    graph.retired = true;
    if (graph.retirementTimer != null) clearTimeout(graph.retirementTimer);
    graph.retirementTimer = null;
    audioNodeDisconnectTo(graph.input, graph.preamp);
    for (const node of graph.nodes || []) audioNodeDisconnect(node);
    graph.worklet?.port?.close?.();
    graph.levelerWorklet?.port?.close?.();
    this.musicGraphs.delete(graph);
    if (this.musicGraph === graph) this.musicGraph = null;
    return true;
  }

  disposeMusicGraph({ reconnectBypass = false } = {}) {
    for (const graph of [...this.musicGraphs]) this.retireMusicGraph(graph);
    this.musicGraph = null;
    this.invalidateMusicMeters();
    this.musicGraphSignature = "";
    audioNodeDisconnect(this.buses.get("user-music"));
    this.destroyMusicOutputPipeline();
    if (reconnectBypass && !this.musicEffects?.limiter?.enabled && this.buses.get("user-music") && this.master) {
      safeConnect(this.buses.get("user-music"), this.master);
    }
  }

  scheduleLimiterPathSwitch(nextGain, previousGain, { preroll = false } = {}) {
    const context = this.context;
    const pipeline = this.musicOutputPipeline;
    if (!context || !pipeline || !nextGain?.gain) return;
    const now = Number(context.currentTime) || 0;
    const startAt = now + (preroll ? MUSIC_GRAPH_SWAP_PRE_ROLL_SECONDS : 0);
    const endAt = startAt + MUSIC_GRAPH_SWAP_SECONDS;
    try {
      nextGain.gain.cancelScheduledValues?.(now);
      nextGain.gain.setValueAtTime?.(Number(nextGain.gain.value) || 0, now);
      if (startAt > now) nextGain.gain.setValueAtTime?.(Number(nextGain.gain.value) || 0, startAt);
      nextGain.gain.linearRampToValueAtTime?.(1, endAt);
      if (previousGain?.gain) {
        previousGain.gain.cancelScheduledValues?.(now);
        previousGain.gain.setValueAtTime?.(Number(previousGain.gain.value) || 0, now);
        if (startAt > now) previousGain.gain.setValueAtTime?.(Number(previousGain.gain.value) || 0, startAt);
        previousGain.gain.linearRampToValueAtTime?.(0, endAt);
      }
    } catch {
      try { nextGain.gain.value = 1; } catch { /* partial Web Audio implementations */ }
      try { if (previousGain?.gain) previousGain.gain.value = 0; } catch { /* partial Web Audio implementations */ }
    }
  }

  installMusicLimiterWorklet(pipeline = this.musicOutputPipeline) {
    const context = this.context;
    if (!context || !pipeline || pipeline !== this.musicOutputPipeline || pipeline.disposed) return false;
    if (pipeline.limiterNode) return true;
    const Constructor = globalThis.AudioWorkletNode;
    if (typeof Constructor !== "function") {
      this.musicLimiterWorkletLoadFailed = true;
      this.musicLimiterWorkletReady = false;
      this.syncLimiterCapability("audio-worklet-unsupported");
      return false;
    }
    try {
      const ceiling = dbToGain(this.musicEffects.limiter.thresholdDb);
      const node = new Constructor(context, MUSIC_LIMITER_WORKLET_NAME, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: "explicit",
        parameterData: { enabled: this.musicEffects.limiter.enabled ? 1 : 0, ceiling }
      });
      const outputGain = context.createGain();
      outputGain.gain.value = 0;
      if (!safeConnect(pipeline.mixer, node)
        || !safeConnect(node, outputGain)
        || !safeConnect(outputGain, pipeline.limiterStageSum)) {
        throw new Error("Limiter Worklet connection failed");
      }
      const contextGeneration = this.musicContextGeneration;
      const pipelineGeneration = pipeline.generation;
      node.port.onmessage = event => {
        if (this.context !== context || this.musicContextGeneration !== contextGeneration
          || this.musicOutputPipeline !== pipeline || pipeline.generation !== pipelineGeneration
          || pipeline.limiterNode !== node) return;
        this.receiveMusicMeter("limiter", node, event.data);
      };
      const onProcessorError = () => this.handleMusicLimiterProcessorError(node, pipeline, contextGeneration, pipelineGeneration);
      node.addEventListener?.("processorerror", onProcessorError);
      if (!node.addEventListener) node.onprocessorerror = onProcessorError;
      pipeline.nodes.push(node, outputGain);
      const previousGain = pipeline.limiterGain || pipeline.fallbackGain;
      pipeline.limiterNode = node;
      this.invalidateMusicMeters();
      pipeline.limiterGain = outputGain;
      this.musicLimiterModuleReady = true;
      this.musicLimiterWorkletReady = true;
      this.musicLimiterWorkletLoadFailed = false;
      this.musicLimiterReductionDb = 0;
      this.updateMusicLimiterProtection();
      this.scheduleLimiterPathSwitch(outputGain, previousGain, { preroll: true });
      this.syncLimiterCapability(null);
      return true;
    } catch (error) {
      this.musicLimiterWorkletReady = false;
      this.musicLimiterWorkletLoadFailed = true;
      this.musicLimiterReductionDb = 0;
      this.syncLimiterCapability(error?.message || "limiter-worklet-create-failed");
      return false;
    }
  }

  handleMusicLimiterProcessorError(node, pipeline, contextGeneration, pipelineGeneration) {
    if (this.context !== pipeline.context || this.musicContextGeneration !== contextGeneration
      || this.musicOutputPipeline !== pipeline || pipeline.generation !== pipelineGeneration
      || pipeline.limiterNode !== node) return false;
    const failedGain = pipeline.limiterGain;
    pipeline.limiterNode = null;
    pipeline.limiterGain = null;
    this.musicLimiterWorkletReady = false;
    this.musicLimiterReductionDb = 0;
    this.syncLimiterCapability("processorerror");
    this.scheduleLimiterPathSwitch(pipeline.fallbackGain, failedGain);
    setTimeout(() => {
      if (pipeline.limiterNode === node) return;
      node.port?.close?.();
      audioNodeDisconnect(node);
      audioNodeDisconnect(failedGain);
      pipeline.nodes = pipeline.nodes.filter(value => value !== node && value !== failedGain);
    }, Math.ceil(MUSIC_GRAPH_SWAP_SECONDS * 1000) + 8);
    return true;
  }

  ensureMusicLimiterWorklet({ retry = false } = {}) {
    const context = this.context;
    const pipeline = this.musicOutputPipeline;
    if (!context || !pipeline || pipeline !== this.musicOutputPipeline) return Promise.resolve(false);
    if (this.musicLimiterWorkletReady && pipeline.limiterNode) return Promise.resolve(true);
    if (retry) {
      this.musicLimiterLoadAttempt++;
      this.musicLimiterWorkletLoadPromise = null;
      this.musicLimiterWorkletLoadFailed = false;
    }
    if (this.musicLimiterWorkletLoadPromise) return this.musicLimiterWorkletLoadPromise;
    if (this.musicLimiterWorkletLoadFailed && !retry) {
      this.syncLimiterCapability("worklet-load-failed");
      return Promise.resolve(false);
    }
    if (typeof globalThis.AudioWorkletNode !== "function" || !context.audioWorklet?.addModule) {
      this.musicLimiterWorkletLoadFailed = true;
      this.musicLimiterWorkletReady = false;
      this.syncLimiterCapability("audio-worklet-unsupported");
      return Promise.resolve(false);
    }
    if (this.musicLimiterModuleReady) return Promise.resolve(this.installMusicLimiterWorklet(pipeline));
    const attempt = ++this.musicLimiterLoadAttempt;
    const contextGeneration = this.musicContextGeneration;
    const pipelineGeneration = pipeline.generation;
    const load = Promise.resolve()
      .then(() => context.audioWorklet.addModule(MUSIC_LIMITER_WORKLET_URL))
      .then(() => {
        if (this.context !== context || this.musicContextGeneration !== contextGeneration
          || this.musicOutputPipeline !== pipeline || pipeline.generation !== pipelineGeneration
          || this.musicLimiterLoadAttempt !== attempt || pipeline.disposed) return false;
        this.musicLimiterModuleReady = true;
        this.musicLimiterWorkletLoadFailed = false;
        return this.installMusicLimiterWorklet(pipeline);
      })
      .catch(error => {
        if (this.context !== context || this.musicContextGeneration !== contextGeneration
          || this.musicOutputPipeline !== pipeline || pipeline.generation !== pipelineGeneration
          || this.musicLimiterLoadAttempt !== attempt) return false;
        this.musicLimiterWorkletLoadFailed = true;
        this.musicLimiterWorkletReady = false;
        this.musicLimiterReductionDb = 0;
        this.syncLimiterCapability(error?.message || "worklet-load-failed");
        return false;
      })
      .finally(() => {
        if (this.musicLimiterWorkletLoadPromise === load) this.musicLimiterWorkletLoadPromise = null;
      });
    this.musicLimiterWorkletLoadPromise = load;
    this.syncLimiterCapability("worklet-loading");
    return load;
  }

  retryMusicLimiterWorklet() {
    return this.ensureMusicLimiterWorklet({ retry: true });
  }

  updateMusicLimiterProtection() {
    const pipeline = this.musicOutputPipeline;
    const context = this.context;
    if (!pipeline?.guard || !context) return false;
    const limiter = this.musicEffects.limiter;
    const enabled = Boolean(limiter.enabled);
    const thresholdDb = Number.isFinite(Number(limiter.thresholdDb)) ? Number(limiter.thresholdDb) : -1;
    const ceiling = dbToGain(thresholdDb);
    const signature = `${enabled ? 1 : 0}:${ceiling}`;
    if (signature !== pipeline.guardSignature) {
      pipeline.guard.curve = enabled ? createMusicLimiterCurve(ceiling) : null;
      pipeline.guard.oversample = "none";
      pipeline.guardSignature = signature;
    }
    if (pipeline.limiterNode) {
      setWorkletParam(pipeline.limiterNode, "enabled", enabled ? 1 : 0, context, 0);
      setWorkletParam(pipeline.limiterNode, "ceiling", ceiling, context, 0);
    }
    this.syncLimiterCapability(null);
    return true;
  }

  createMusicGraph(topology = this.musicTopology()) {
    const context = this.context;
    const input = this.buses.get("user-music");
    const pipeline = this.ensureMusicOutputPipeline();
    if (!context || !input || !pipeline) return null;
    const effects = this.musicEffects;
    const nodes = [];
    const preamp = context.createGain();
    preamp.gain.value = dbToGain(topology.eqActive
      ? calculateAutoHeadroom(effects.eq, context.sampleRate).effectivePreampDb
      : 0);
    nodes.push(preamp);
    let tail = preamp;
    const eqFilters = [];
    if (topology.eqActive) {
      for (let index = 0; index < topology.eqBandCount; index++) {
        const band = effects.eq.bands[index];
        if (!band) continue;
        const filter = context.createBiquadFilter();
        const active = eqBandIsActiveForGraph(band);
        filter.type = active ? normalizeFilterType(band.type) : "peaking";
        filter.frequency.value = active ? Number(band.frequencyHz) || 1000 : 1000;
        filter.Q.value = active ? Number(band.q) || 1 : 1;
        if ("gain" in filter) filter.gain.value = active && bandTypeSupportsGainForGraph(band) ? Number(band.gainDb) || 0 : 0;
        safeConnect(tail, filter);
        tail = filter;
        eqFilters.push({ index, filter });
        nodes.push(filter);
      }
    }

    let deEsser = null;
    if (topology.deEsserActive) {
      deEsser = topology.deEsserPath.worklet
        ? this.createWorkletDeEsser(tail, effects.deEsser, nodes)
        : this.createFallbackDeEsser(tail, effects.deEsser, nodes);
      if (deEsser?.output) tail = deEsser.output;
    }

    let leveler = null;
    if (topology.levelerActive) {
      leveler = topology.levelerPath.worklet
        ? this.createWorkletLeveler(tail, nodes)
        : this.createFallbackLeveler(tail, nodes);
      if (leveler?.output) tail = leveler.output;
    }

    let limiter = null;
    if (topology.limiterActive) {
      limiter = context.createDynamicsCompressor();
      limiter.knee.value = Number(effects.limiter.kneeDb) || 0;
      limiter.threshold.value = effects.limiter.thresholdDb;
      limiter.ratio.value = Number(effects.limiter.ratio) || 20;
      limiter.attack.value = (Number(effects.limiter.attackMs) || 3) / 1000;
      limiter.release.value = (Number(effects.limiter.releaseMs) || 100) / 1000;
      nodes.push(limiter);
      safeConnect(tail, limiter);
      tail = limiter;
    }
    const outputGain = context.createGain();
    outputGain.gain.value = this.musicGraph ? 0 : 1;
    nodes.push(outputGain);
    safeConnect(tail, outputGain);
    if (!safeConnect(outputGain, pipeline.mixer) || !safeConnect(input, preamp)) {
      for (const node of nodes) audioNodeDisconnect(node);
      throw new Error("Music effects graph connection failed");
    }
    const previous = this.musicGraph;
    const generation = ++this.musicGraphGeneration;
    const graph = {
      generation,
      input,
      preamp,
      eqFilters,
      deEsser,
      leveler,
      levelerWorklet: leveler?.worklet || null,
      limiter,
      userVolume: pipeline.userVolume,
      outputGain,
      worklet: deEsser?.worklet || null,
      nodes,
      bypassed: !topology.active,
      topology,
      retired: false,
      retirementTimer: null
    };
    this.musicGraphs.add(graph);
    this.musicGraph = graph;
    this.invalidateMusicMeters();
    this.musicGraphSignature = this.topologySignature(topology);
    this.updateMusicGraphParameters(graph);
    if (previous && previous !== graph) {
      for (const stale of [...this.musicGraphs]) if (stale !== previous && stale !== graph) this.retireMusicGraph(stale);
      setLinearRamp(previous.outputGain?.gain, 0, context, MUSIC_GRAPH_SWAP_SECONDS);
      setLinearRamp(outputGain.gain, 1, context, MUSIC_GRAPH_SWAP_SECONDS);
      const retiredGeneration = previous.generation;
      graph.retirementTimer = setTimeout(() => {
        if (previous.generation !== retiredGeneration) return;
        this.retireMusicGraph(previous);
      }, Math.ceil(MUSIC_GRAPH_SWAP_SECONDS * 1000) + 12);
    }
    return graph;
  }

  createFallbackDeEsser(input, value, nodes) {
    const context = this.context;
    const directDry = context.createGain();
    const originalBand = context.createBiquadFilter();
    const processedBand = context.createBiquadFilter();
    const cancellation = context.createGain();
    const staticBandGain = context.createGain();
    const effectSum = context.createGain();
    const effectWet = context.createGain();
    const output = context.createGain();
    const detectorBand = context.createBiquadFilter();
    const detectorGain = context.createGain();
    const fallbackNodes = [directDry, originalBand, processedBand, detectorBand, cancellation, staticBandGain, effectSum, effectWet, output, detectorGain];
    nodes.push(...fallbackNodes);
    for (const filter of [originalBand, processedBand, detectorBand]) {
      filter.type = "bandpass";
      filter.Q.value = value.q;
      filter.frequency.value = value.frequencyHz;
    }
    cancellation.gain.value = -1;
    // A native DynamicsCompressor cannot expose a hard maximum reduction. A
    // supposedly dynamic fallback would therefore make Range unreliable.
    // Use a safe static band-only fallback instead: it preserves the full dry
    // signal and Band Gain, while dynamic reduction is simply unavailable.
    directDry.gain.value = value.detectorListen ? 0 : 1;
    effectWet.gain.value = value.detectorListen ? 0 : value.mix;
    detectorGain.gain.value = value.detectorListen ? 2 : 0;
    safeConnect(input, directDry);
    safeConnect(directDry, output);
    safeConnect(input, originalBand);
    safeConnect(originalBand, cancellation);
    safeConnect(cancellation, effectSum);
    safeConnect(input, processedBand);
    safeConnect(processedBand, staticBandGain);
    safeConnect(staticBandGain, effectSum);
    safeConnect(effectSum, effectWet);
    safeConnect(effectWet, output);
    // Detector Listen replaces the effect mix at graph-build time. Keeping it
    // as a separate branch makes the normal path fully silent when disabled.
    safeConnect(input, detectorBand);
    safeConnect(detectorBand, detectorGain);
    safeConnect(detectorGain, output);
    return {
      kind: "fallback-static-band",
      output,
      directDry,
      originalBand,
      processedBand,
      detectorBand,
      detectorGain,
      staticBandGain,
      effectWet,
      effectSum,
      value
    };
  }

  createWorkletDeEsser(input, value, nodes) {
    const Constructor = globalThis.AudioWorkletNode;
    if (typeof Constructor !== "function") {
      this.deEsserWorkletReady = false;
      return this.createFallbackDeEsser(input, value, nodes);
    }
    try {
      const worklet = new Constructor(this.context, "yu-dynamic-de-esser", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      worklet.port.onmessage = event => {
        this.receiveMusicMeter("deEsser", worklet, event.data);
      };
      worklet.onprocessorerror = () => {
        if (this.musicGraph?.deEsser?.worklet !== worklet) return;
        this.deEsserWorkletReady = false;
        this.deEsserWorkletLoadFailed = true;
        this.configureUserMusicEffects(this.musicEffects);
      };
      safeConnect(input, worklet);
      nodes.push(worklet);
      return { kind: "worklet-dynamic-eq", output: worklet, worklet };
    } catch {
      this.deEsserWorkletReady = false;
      this.deEsserWorkletLoadFailed = true;
      return this.createFallbackDeEsser(input, value, nodes);
    }
  }

  createWorkletLeveler(input, nodes) {
    const Constructor = globalThis.AudioWorkletNode;
    if (typeof Constructor !== "function") return this.createFallbackLeveler(input, nodes);
    try {
      const worklet = new Constructor(this.context, "yu-loudness-leveler", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      });
      worklet.port.onmessage = ({ data }) => this.receiveMusicMeter("leveler", worklet, data);
      worklet.onprocessorerror = () => {
        if (this.musicGraph?.leveler?.worklet !== worklet) return;
        this.levelerWorkletReady = false;
        this.levelerWorkletLoadFailed = true;
        this.configureUserMusicEffects(this.musicEffects);
      };
      safeConnect(input, worklet);
      nodes.push(worklet);
      return { kind: "worklet-loudness-leveler", output: worklet, worklet };
    } catch {
      this.levelerWorkletReady = false;
      this.levelerWorkletLoadFailed = true;
      return this.createFallbackLeveler(input, nodes);
    }
  }

  createFallbackLeveler(input, nodes) {
    const passThrough = this.context.createGain();
    passThrough.gain.value = 1;
    safeConnect(input, passThrough);
    nodes.push(passThrough);
    return { kind: "fallback-bypass-leveler", output: passThrough, passThrough };
  }

  ensureDeEsserWorklet() {
    const context = this.context;
    if (
      this.deEsserWorkletReady
      || this.deEsserWorkletLoadPromise
      || this.deEsserWorkletLoadFailed
      || !context?.audioWorklet?.addModule
      || typeof globalThis.AudioWorkletNode !== "function"
    ) return this.deEsserWorkletLoadPromise;
    const moduleUrl = new URL("./de-esser-worklet.js", import.meta.url);
    this.deEsserWorkletLoadPromise = Promise.resolve()
      .then(() => context.audioWorklet.addModule(moduleUrl))
      .then(() => {
        if (this.context !== context) return false;
        this.deEsserWorkletReady = true;
        const topology = this.musicTopology();
        const signature = this.topologySignature(topology);
        if (topology.deEsserActive && signature !== this.musicGraphSignature) this.createMusicGraph(topology);
        return true;
      })
      .catch(() => {
        if (this.context !== context) return false;
        this.deEsserWorkletReady = false;
        this.deEsserWorkletLoadFailed = true;
        const topology = this.musicTopology();
        const signature = this.topologySignature(topology);
        if (topology.deEsserActive && (!this.musicGraph || signature !== this.musicGraphSignature)) {
          try { this.createMusicGraph(topology); }
          catch { this.disposeMusicGraph({ reconnectBypass: true }); }
        }
        return false;
      })
      .finally(() => { if (this.context === context) this.deEsserWorkletLoadPromise = null; });
    return this.deEsserWorkletLoadPromise;
  }

  ensureLoudnessLevelerWorklet() {
    const context = this.context;
    if (
      this.levelerWorkletReady
      || this.levelerWorkletLoadPromise
      || this.levelerWorkletLoadFailed
      || !context?.audioWorklet?.addModule
      || typeof globalThis.AudioWorkletNode !== "function"
    ) return this.levelerWorkletLoadPromise;
    const moduleUrl = new URL("./loudness-leveler-worklet.js", import.meta.url);
    this.levelerWorkletLoadPromise = Promise.resolve()
      .then(() => context.audioWorklet.addModule(moduleUrl))
      .then(() => {
        if (this.context !== context) return false;
        this.levelerWorkletReady = true;
        const topology = this.musicTopology();
        const signature = this.topologySignature(topology);
        if (topology.levelerActive && signature !== this.musicGraphSignature) this.createMusicGraph(topology);
        return true;
      })
      .catch(() => {
        if (this.context !== context) return false;
        this.levelerWorkletReady = false;
        this.levelerWorkletLoadFailed = true;
        const topology = this.musicTopology();
        const signature = this.topologySignature(topology);
        if (topology.levelerActive && (!this.musicGraph || signature !== this.musicGraphSignature)) {
          try { this.createMusicGraph(topology); }
          catch { this.disposeMusicGraph({ reconnectBypass: true }); }
        }
        return false;
      })
      .finally(() => { if (this.context === context) this.levelerWorkletLoadPromise = null; });
    return this.levelerWorkletLoadPromise;
  }

  configureUserMusicEffects(raw = {}) {
    this.musicEffects = normalizeMusicEffects(raw);
    const context = this.context;
    if (!context) return this.musicEffects;
    const pipeline = this.ensureMusicOutputPipeline();
    if (!pipeline) return this.musicEffects;
    const topology = this.musicTopology(this.musicEffects);
    const signature = this.topologySignature(topology);
    try {
      if (!this.musicGraph || signature !== this.musicGraphSignature) this.createMusicGraph(topology);
      else this.updateMusicGraphParameters(this.musicGraph);
      this.updateMusicLimiterProtection();
    } catch (error) {
      this.musicLimiterReductionDb = 0;
      audioNodeDisconnect(this.buses.get("user-music"));
      this.setLimiterCapability("unavailable", "none", error?.message || "music-graph-create-failed");
    }
    if (topology.deEsserActive && !this.deEsserWorkletReady) this.ensureDeEsserWorklet();
    if (topology.levelerActive && !this.levelerWorkletReady) this.ensureLoudnessLevelerWorklet();
    if (!this.musicLimiterWorkletReady && !this.musicLimiterWorkletLoadFailed) this.ensureMusicLimiterWorklet();
    return this.musicEffects;
  }

  updateMusicGraphParameters(graph = this.musicGraph) {
    const effects = this.musicEffects;
    if (!graph || !this.context) return;
    const headroom = calculateAutoHeadroom(effects.eq, this.context.sampleRate);
    setParam(graph.preamp?.gain, dbToGain(headroom.effectivePreampDb), this.context, .04);
    for (const row of graph.eqFilters || []) {
      const band = effects.eq.bands[row.index];
      if (!band) continue;
      const active = eqBandIsActiveForGraph(band);
      // Disabled filters remain in the graph with neutral parameters. This
      // prevents clicks caused by node removal/reinsertion at 0 dB.
      try { row.filter.type = active ? normalizeFilterType(band.type) : "peaking"; } catch { /* partial test node */ }
      setParam(row.filter.frequency, active ? band.frequencyHz : 1000, this.context, .035);
      setParam(row.filter.Q, active ? band.q : 1, this.context, .035);
      setParam(row.filter.gain, active && bandTypeSupportsGainForGraph(band) ? band.gainDb : 0, this.context, .035);
    }
    const deEsser = graph.deEsser;
    const value = effects.deEsser;
    if (deEsser?.kind === "worklet-dynamic-eq") {
      setWorkletParam(graph.worklet, "enabled", value.enabled && !value.bypass ? 1 : 0, this.context);
      setWorkletParam(graph.worklet, "frequency", value.frequencyHz, this.context);
      setWorkletParam(graph.worklet, "q", value.q, this.context);
      setWorkletParam(graph.worklet, "bandGainDb", value.bandGainDb, this.context);
      setWorkletParam(graph.worklet, "thresholdDb", value.thresholdDb, this.context);
      setWorkletParam(graph.worklet, "ratio", value.ratio, this.context);
      setWorkletParam(graph.worklet, "rangeDb", value.rangeDb, this.context);
      setWorkletParam(graph.worklet, "attackMs", value.attackMs, this.context);
      setWorkletParam(graph.worklet, "releaseMs", value.releaseMs, this.context);
      setWorkletParam(graph.worklet, "mix", value.mix, this.context);
      setWorkletParam(graph.worklet, "detectorListen", value.detectorListen ? 1 : 0, this.context);
    } else if (deEsser?.kind === "fallback-static-band") {
      for (const filter of [deEsser.originalBand, deEsser.processedBand, deEsser.detectorBand]) {
        setParam(filter.frequency, value.frequencyHz, this.context, .035);
        setParam(filter.Q, value.q, this.context, .035);
      }
      setParam(deEsser.staticBandGain.gain, dbToGain(value.bandGainDb), this.context, .035);
      // Keep the complete dry signal. The wet branch is a band-only static
      // delta, so Range can never be exceeded by an unavailable compressor.
      setParam(deEsser.directDry.gain, value.detectorListen ? 0 : 1, this.context, .025);
      setParam(deEsser.effectWet.gain, value.detectorListen ? 0 : value.mix, this.context, .025);
      setParam(deEsser.detectorGain.gain, value.detectorListen ? 2 : 0, this.context, .025);
    }
    if (graph.leveler?.kind === "worklet-loudness-leveler") {
      const leveler = effects.leveler;
      setWorkletParam(graph.levelerWorklet, "enabled", leveler.enabled ? 1 : 0, this.context);
      setWorkletParam(graph.levelerWorklet, "targetLufs", leveler.targetLufs, this.context);
      setWorkletParam(graph.levelerWorklet, "attackMs", leveler.attackMs, this.context);
      setWorkletParam(graph.levelerWorklet, "releaseMs", leveler.releaseMs, this.context);
      setWorkletParam(graph.levelerWorklet, "maxBoostDb", leveler.maxBoostDb, this.context);
      setWorkletParam(graph.levelerWorklet, "maxCutDb", leveler.maxCutDb, this.context);
      setWorkletParam(graph.levelerWorklet, "gateLufs", leveler.gateLufs, this.context);
      setWorkletParam(graph.levelerWorklet, "strength", leveler.strength, this.context);
    }
    if (graph.limiter) {
      const limiter = effects.limiter;
      setParam(graph.limiter.threshold, limiter.thresholdDb, this.context, .035);
      setParam(graph.limiter.knee, limiter.kneeDb, this.context, .035);
      setParam(graph.limiter.ratio, limiter.ratio, this.context, .035);
      setParam(graph.limiter.attack, limiter.attackMs / 1000, this.context, .025);
      setParam(graph.limiter.release, limiter.releaseMs / 1000, this.context, .05);
    }
    if (graph.userVolume) setParam(graph.userVolume.gain, this.busGains.get("user-music") ?? 1, this.context, .035);
  }

  setMusicMeterOwner(handle) {
    const generation = handle?.musicHandleGeneration ?? null;
    const trackId = handle?.musicTrackId ?? null;
    if (handle === this.meterHandle && generation === this.meterHandleGeneration && trackId === this.meterTrackId) return;
    this.meterHandle = handle;
    this.meterHandleGeneration = generation;
    this.meterTrackId = trackId;
    this.invalidateMusicMeters();
  }

  invalidateMusicMeters() {
    this.meterEpoch++;
    this.meterSamples = {};
    this.musicLimiterReductionDb = 0;
    const owner = { type: "meter-owner", epoch: this.meterEpoch };
    for (const node of [this.musicGraph?.worklet, this.musicGraph?.levelerWorklet, this.musicOutputPipeline?.limiterNode]) {
      node?.port?.postMessage?.(owner);
    }
  }

  meterIsPlaying() {
    const handle = this.meterHandle;
    return Boolean(handle && !handle.ended && !handle.disposed && !handle.failed && !handle.element?.paused
      && this.context?.state === "running");
  }

  receiveMusicMeter(effect, node, data) {
    const activeNode = effect === "limiter" ? this.musicOutputPipeline?.limiterNode : this.musicGraph?.[effect]?.worklet;
    if (!this.meterIsPlaying() || node !== activeNode || node.context !== this.context || data?.epoch !== this.meterEpoch) return;
    if (effect === "leveler" && data.type === "error" && data.code === "music-leveler-unsupported-layout") {
      this.meterSamples.leveler = { layoutError: { code: data.code, channelCount: data.channelCount, supportedLayouts: ["mono", "stereo"] } };
      return;
    }
    if (data.type !== "meter" || typeof data.signal !== "boolean" || !Number.isFinite(data.renderedAt)) return;
    // Age includes time in the MessagePort queue before delivery.
    const delay = Math.max(0, this.context.currentTime - data.renderedAt) * 1000;
    const at = performance.now() - delay;
    if (effect === "leveler") {
      if (Number.isFinite(data.currentLufs) && Number.isFinite(data.gainDb)) {
        this.meterSamples.leveler = { at, signal: data.signal, currentLufs: data.currentLufs, gainDb: data.gainDb };
      }
    } else if (Number.isFinite(data.reductionDb) && data.reductionDb <= 0) {
      this.meterSamples[effect] = { at, signal: data.signal, reductionDb: Math.max(0, -data.reductionDb) };
      if (effect === "limiter") this.musicLimiterReductionDb = data.reductionDb;
    }
  }

  musicMeterSnapshot(now = performance.now()) {
    const graph = this.musicGraph;
    const { deEsser, leveler, limiter } = this.musicEffects;
    const samples = this.meterSamples;
    const playing = this.meterIsPlaying();
    const deEsserState = !deEsser.enabled || deEsser.bypass ? "off" : graph?.worklet ? "dynamic"
      : graph?.deEsser?.kind === "fallback-static-band" ? "static" : "unavailable";
    const levelerState = !leveler.enabled ? "off" : graph?.levelerWorklet && !samples.leveler?.layoutError ? "dynamic"
      : graph?.leveler ? "bypass" : "unavailable";
    const limiterState = !limiter.enabled ? "off" : this.limiterCapability?.status === "primary-active" ? "dynamic"
      : this.limiterCapability?.status === "fallback-guarded" ? "guarded" : "unavailable";
    const deEsserInfo = measuredEffect(deEsserState, samples.deEsser, playing, now);
    const levelerInfo = measuredEffect(levelerState, samples.leveler, playing, now);
    const limiterInfo = measuredEffect(limiterState, samples.limiter, playing, now);
    return {
      deEsser: deEsserInfo, leveler: levelerInfo, limiter: limiterInfo,
      deEsserReductionDb: deEsserInfo.measurementState === "ACTIVE" ? samples.deEsser.reductionDb : null,
      limiterReductionDb: limiterInfo.measurementState === "ACTIVE" ? samples.limiter.reductionDb : null,
      currentLufs: levelerInfo.measurementState === "ACTIVE" ? samples.leveler.currentLufs : null,
      gainDb: levelerInfo.measurementState === "ACTIVE" ? samples.leveler.gainDb : null,
      layoutError: samples.leveler?.layoutError ? { ...samples.leveler.layoutError } : null
    };
  }

  deEsserReduction() {
    return -(this.musicMeterSnapshot().deEsserReductionDb || 0);
  }

  getMusicEqFrequencyResponse({ count = 160, sampleRate = 48000 } = {}) {
    const graph = this.musicGraph;
    const filters = graph?.eqFilters || [];
    if (!filters.length || typeof filters[0].filter?.getFrequencyResponse !== "function") {
      return buildEqFrequencyResponse(this.musicEffects.eq, { count, sampleRate });
    }
    const size = Math.max(16, Math.min(512, Math.floor(Number(count) || 160)));
    const frequencies = new Float32Array(size);
    const values = new Float32Array(size);
    const magnitude = new Float32Array(size);
    const phase = new Float32Array(size);
    const minimumFrequency = EQ_LIMITS.frequencyHz.min;
    const maximumFrequency = EQ_LIMITS.frequencyHz.max;
    const ratio = maximumFrequency / minimumFrequency;
    for (let index = 0; index < size; index++) frequencies[index] = minimumFrequency * Math.pow(ratio, index / (size - 1));
    magnitude.fill(1);
    for (const row of filters) {
      const rowMagnitude = new Float32Array(size);
      const rowPhase = new Float32Array(size);
      try {
        row.filter.getFrequencyResponse(frequencies, rowMagnitude, rowPhase);
        for (let index = 0; index < size; index++) {
          const filterMagnitude = Number(rowMagnitude[index]);
          magnitude[index] *= Number.isFinite(filterMagnitude) ? Math.max(0, filterMagnitude) : 1;
        }
      } catch {
        return buildEqFrequencyResponse(this.musicEffects.eq, { count, sampleRate });
      }
    }
    const preamp = dbToGain(calculateAutoHeadroom(this.musicEffects.eq, sampleRate).effectivePreampDb);
    for (let index = 0; index < size; index++) values[index] = 20 * Math.log10(Math.max(1e-8, magnitude[index] * preamp));
    void phase;
    return { frequencies, values };
  }

  applyMasterGain() {
    const value = this.sceneGain * this.userGain;
    if (this.master && this.context) setParam(this.master.gain, value, this.context);
    return value;
  }

  trackPendingOperation(operation) {
    let settled = false;
    let resolveOwner;
    const owner = new Promise(resolve => { resolveOwner = resolve; });
    const finish = () => {
      if (settled) return;
      settled = true;
      this.pendingOperationOwners.delete(owner);
      resolveOwner();
    };
    // A caller abort only changes who is awaiting the operation. It does not
    // prove that the native promise has stopped. The explicit hard-teardown
    // hook is used only after its owning resource has actually been destroyed.
    owner.hardTeardown = finish;
    this.pendingOperationOwners.add(owner);
    Promise.resolve(operation).then(finish, finish);
    return owner;
  }

  async unlock(signal = null) {
    if (signal?.aborted) throw audioAbortError();
    const context = this.ensureContext();
    if (!context) return false;
    if (["suspended", "interrupted"].includes(context.state)) {
      if (signal?.aborted) throw audioAbortError();
      const generation = this.musicContextGeneration;
      let resumeOwner = this.musicContextResumeOperation;
      if (!resumeOwner || resumeOwner.context !== context || resumeOwner.generation !== generation) {
        // Start resume synchronously from the trusted event stack. Other UI
        // and host listeners that run for this same gesture join this exact
        // physical operation instead of issuing a second context.resume().
        const operation = context.resume();
        const physicalOwner = this.trackPendingOperation(operation);
        const promise = Promise.resolve(operation);
        resumeOwner = { context, generation, promise, physicalOwner };
        this.musicContextResumeOperation = resumeOwner;
        promise.finally(() => {
          if (this.musicContextResumeOperation === resumeOwner) this.musicContextResumeOperation = null;
        }).catch(() => {});
      }
      if (signal) {
        await awaitWithAbort(() => resumeOwner.promise, signal, null, audioAbortError).catch(error => {
          if (signal.aborted) return Promise.resolve(resumeOwner.physicalOwner).then(() => { throw error; });
          throw error;
        });
      } else {
        // The owning context may not settle resume() when it is closed. The
        // tracked physical owner resolves on either Promise settlement or the
        // context-close hard boundary, matching the pre-coalescing teardown
        // behavior for callers without their own AbortSignal.
        await resumeOwner.physicalOwner;
      }
      if (signal?.aborted) throw audioAbortError();
    }
    this.contextInterrupted = context.state !== "running";
    try { this.onContextStateChange?.(context.state || "unknown"); } catch { /* host observation cannot affect audio */ }
    return context.state === "running";
  }

  async play(url, { bus = "environment-loop", owner = null, ownerToken = null, loop = false, volume = 1, trackNormalizationGainDb = 0, normalizationLease = null, playbackGeneration = null, loopStart = 0, loopEnd = null, fadeIn = 0, fadeOut = 0, signal = null, onEvent = null, onEnded = null, onError = null, onLost = null, onHandleCreated = null } = {}) {
    if (signal?.aborted) throw new DOMException("Playback aborted", "AbortError");
    const context = this.ensureContext();
    const ownerType = String(owner || (bus === "user-music" ? "user-music" : bus === "bgm" || bus === "sfx" ? "core" : "mod-scene"));
    const ownerName = String(ownerToken || ownerType);
    if (!context || typeof Audio !== "function") {
      const ownerGain = this.ownerGains.get(ownerName) ?? 1;
      const handle = { ended: false, failed: false, disposed: false, alive: true, virtual: true, volume, baseVolume: clamp(volume), owner: ownerType, ownerToken: ownerName, ownerGain, pan: 0, bus, onLost };
      this.handles.add(handle);
      if (bus === "sfx") this.sfxHandles.add(handle);
      handle.normalizationGainAck = this.normalizationGainAck(handle, trackNormalizationGainDb, normalizationLease, playbackGeneration);
      try { onHandleCreated?.(handle); } catch { /* lifecycle observers cannot affect playback creation */ }
      return handle;
    }
    await this.unlock(signal).catch(error => {
      if (signal?.aborted) throw error;
      return false;
    });
    if (signal?.aborted) throw new DOMException("Playback aborted", "AbortError");
    const ownerGain = this.ownerGains.get(ownerName) ?? 1;
    const element = new Audio();
    let waitingForData = false;
    const report = event => {
      try { onEvent?.(event, { element, url, bufferedSecondsAhead: bufferedSecondsAhead(element) }); } catch { /* diagnostics never affect playback */ }
    };
    report("Audio element created");
    if (signal?.aborted) throw new DOMException("Playback aborted", "AbortError");
    // Tauri serves convertFileSrc() URLs from a separate asset origin on
    // Windows. Enable CORS before assigning src so the media source remains
    // audible through Web Audio.
    element.crossOrigin = "anonymous";
    element.preload = "auto";
    element.loop = Boolean(loop && !loopEnd);
    const source = context.createMediaElementSource(element);
    const gain = context.createGain();
    const normalizationGain = bus === "user-music" ? context.createGain() : null;
    const panner = typeof context.createStereoPanner === "function" ? context.createStereoPanner() : null;
    if (normalizationGain) {
      source.connect(normalizationGain);
      normalizationGain.connect(gain);
    } else source.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(this.buses.get(bus) || this.master);
    } else gain.connect(this.buses.get(bus) || this.master);
    const targetVolume = clamp(volume);
    const normalizationTarget = dbToGain(Number(trackNormalizationGainDb) || 0);
    const fadeSeconds = clamp(fadeIn, 0, 30);
    gain.gain.value = fadeSeconds > 0 ? 0 : targetVolume * ownerGain;
    if (fadeSeconds > 0) gain.gain.linearRampToValueAtTime(targetVolume * ownerGain, context.currentTime + fadeSeconds);
    if (normalizationGain) normalizationGain.gain.value = normalizationTarget;
    const handle = {
      element, source, gain, normalizationGain, panner, ended: false, failed: false, disposed: false, bus,
      owner: ownerType, ownerToken: ownerName, ownerGain, baseVolume: targetVolume,
      loopStart: Math.max(0, Number(loopStart) || 0),
      loopEnd: Number(loopEnd) || null,
      trackNormalizationGainDb: Number(trackNormalizationGainDb) || 0,
      normalizationGainAck: null,
      fadeOut: clamp(fadeOut, 0, 30),
      stopPromise: null,
      stopOwner: null,
      listeners: [],
      alive: true,
      terminalNotified: false,
      onEnded: typeof onEnded === "function" ? onEnded : null,
      onError: typeof onError === "function" ? onError : null,
      onLost: typeof onLost === "function" ? onLost : null,
      lifecycleListeners: new Set()
    };
    handle.normalizationGainAck = this.normalizationGainAck(handle, trackNormalizationGainDb, normalizationLease, playbackGeneration);
    try { onHandleCreated?.(handle); } catch { /* lifecycle observers cannot affect playback creation */ }
    const listen = (type, listener, options) => {
      element.addEventListener(type, listener, options);
      handle.listeners.push([type, listener, options]);
    };
    for (const type of ["loadstart", "loadedmetadata", "loadeddata", "canplay", "canplaythrough"]) {
      listen(type, () => report(type), { once: true });
    }
    for (const type of ["playing", "waiting", "stalled", "progress", "seeking", "seeked"]) {
      listen(type, () => {
        if (type === "waiting" || type === "stalled") waitingForData = true;
        if (type === "playing" && waitingForData) {
          report("playing after waiting");
          waitingForData = false;
        }
        report(type);
      });
    }
    listen("ended", () => {
      const callback = handle.onEnded;
      handle.ended = true;
      this.notifyHandleLost(handle, "ended");
      this.disposeHandle(handle, { releaseMedia: true });
      callback?.(handle);
    }, { once: true });
    listen("error", () => {
      const callback = handle.onError;
      report("error");
      handle.failed = true;
      handle.ended = true;
      handle.error = element.error || Object.assign(new Error("音源の再生に失敗しました"), { code: "music-track-error" });
      this.notifyHandleLost(handle, "error");
      this.disposeHandle(handle, { releaseMedia: true });
      callback?.(handle);
    }, { once: true });
    if (handle.loopEnd) listen("timeupdate", () => {
      if (element.currentTime >= handle.loopEnd) element.currentTime = handle.loopStart;
    });
    const abort = () => {
      if (handle.disposed) return;
      handle.failed = true;
      handle.ended = true;
      this.notifyHandleLost(handle, "aborted");
      this.disposeHandle(handle, { releaseMedia: true });
    };
    if (signal) {
      signal.addEventListener("abort", abort, { once: true });
      handle.abortSignal = signal;
      handle.abortListener = abort;
    }
    this.handles.add(handle);
    element.src = url;
    report("src assigned");
    if (signal?.aborted || handle.disposed) throw new DOMException("Playback aborted", "AbortError");
    const localPauseEpoch = handle.localPauseEpoch;
    try {
      report("element.play() called");
      if (signal?.aborted || handle.disposed) throw new DOMException("Playback aborted", "AbortError");
      if (this.ownerPaused.get(ownerName) || handle.localPaused) {
        report("owner paused before play");
        return handle;
      }
      const playPromise = Promise.resolve(element.play());
      const playOwner = this.trackPendingOperation(playPromise);
      handle.playOwner = playOwner;
      // play() may synchronously abort the owner before it returns. In that
      // case disposeHandle already performed the media hard teardown; connect
      // the late-created owner to that completed teardown now.
      if (handle.disposed) playOwner.hardTeardown?.();
      // A media implementation may synchronously trigger the owner abort
      // from inside play(). An already-aborted signal does not replay its
      // event, so check it before installing the abort race.
      if (signal?.aborted) {
        await playOwner;
        throw new DOMException("Playback aborted", "AbortError");
      }
      if (signal) {
        let rejectAbort;
        const rejectOnAbort = () => rejectAbort?.(new DOMException("Playback aborted", "AbortError"));
        await Promise.race([
          playPromise,
          new Promise((_, reject) => {
            rejectAbort = reject;
            signal.addEventListener("abort", rejectOnAbort, { once: true });
            if (signal.aborted) rejectOnAbort();
          })
        ]).catch(async error => {
          if (signal.aborted) await playOwner;
          throw error;
        }).finally(() => signal.removeEventListener("abort", rejectOnAbort));
      } else await playPromise;
      report("element.play() resolved");
    } catch (error) {
      const locallyInterrupted = error?.name === "AbortError" && handle.localPauseEpoch !== localPauseEpoch
        && !signal?.aborted && !handle.disposed;
      if (!locallyInterrupted) {
        handle.failed = true;
        handle.ended = true;
        this.disposeHandle(handle, { releaseMedia: true });
        throw error;
      }
    }
    if (signal?.aborted || handle.disposed) throw new DOMException("Playback aborted", "AbortError");
    if (handle.localPaused) this.syncHandlePause(handle);
    return handle;
  }

  async decodedBuffer(url) {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url);
    const promise = fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`音源を読み込めません: ${response.status}`);
        return response.arrayBuffer();
      })
      .then(bytes => this.context.decodeAudioData(bytes.slice(0)));
    this.bufferCache.set(url, promise);
    try { return await promise; }
    catch (error) { this.bufferCache.delete(url); throw error; }
  }

  async decodeAudioSource({
    url = null,
    file = null,
    durationSeconds = null,
    timeoutMs = AUDIO_DECODE_TIMEOUT_MS,
    transport = null,
    trackId = null,
    diagnostics = null,
    onDiagnostic = null
  } = {}, signal = null) {
    const diagnosticSink = diagnostics || onDiagnostic;
    const diagnosticContext = { transport, trackId };
    const reportReadProgress = (processedBytes, totalBytes) => reportAnalysisDiagnostic(diagnosticSink, "read-stream", {
      ...diagnosticContext, processedBytes, totalBytes
    });
    if (signal?.aborted) {
      const error = new Error("Loudness analysis aborted");
      error.name = "AbortError";
      throw error;
    }
    let bytes;
    let readPhase = file ? "read-stream" : "fetch-start";
    const readBudget = createAudioReadBudget(signal, timeoutMs);
    try {
      if (file) {
        reportAnalysisDiagnostic(diagnosticSink, "read-stream", diagnosticContext);
        bytes = await readFileBytesForDecode(file, readBudget.signal, AUDIO_ANALYSIS_MAX_INPUT_BYTES, reportReadProgress);
      }
      else {
        if (!url) throw new Error("解析する音源URLがありません");
        readPhase = "fetch-start";
        reportAnalysisDiagnostic(diagnosticSink, "fetch-start", diagnosticContext);
        const response = await fetch(url, { signal: readBudget.signal });
        reportAnalysisDiagnostic(diagnosticSink, "fetch-response", {
          ...diagnosticContext,
          status: Number(response?.status) || 0
        });
        if (!response.ok) {
          await cancelAudioBody(response.body);
          const error = new Error(`音源を読み込めません: ${response.status}`);
          error.code = `analysis-http-${Number(response.status) || "error"}`;
          throw annotateAnalysisError(error, { ...diagnosticContext, phase: "fetch-response" });
        }
        if (readBudget.signal.aborted) throw audioAbortError();
        const contentLength = parseOptionalContentLength(response.headers);
        if (contentLength != null && contentLength > AUDIO_ANALYSIS_MAX_INPUT_BYTES) {
          await cancelAudioBody(response.body);
          throw audioDecodeSizeLimitError();
        }
        const reader = response.body?.getReader?.();
        if (!reader) {
          await cancelAudioBody(response.body);
          throw new Error("音源分析には取消可能なresponse body readerが必要です");
        }
        const expectedBytes = Number.isSafeInteger(contentLength)
          && contentLength >= 0
          && contentLength <= AUDIO_ANALYSIS_MAX_INPUT_BYTES
          ? contentLength
          : null;
        try {
          readPhase = "read-stream";
          reportAnalysisDiagnostic(diagnosticSink, "read-stream", diagnosticContext);
          bytes = await readStreamBytes(reader, readBudget.signal, AUDIO_ANALYSIS_MAX_INPUT_BYTES, expectedBytes, reportReadProgress);
        } catch (error) {
          // A custom response may expose a reader whose cancel path does not
          // fully close the body. Ask the response owner to release it too;
          // native streams simply reject the duplicate cancel harmlessly.
          await cancelAudioBody(response.body);
          throw error;
        }
      }
      if (signal?.aborted) throw audioAbortError();
      if (readBudget.timedOut()) throw annotateAnalysisError(audioDecodeTimeoutError(), {
        phase: "read-stream",
        transport,
        trackId
      });
    } catch (error) {
      if (signal?.aborted) throw audioAbortError();
      if (readBudget.timedOut()) throw annotateAnalysisError(audioDecodeTimeoutError(), {
        phase: "read-stream",
        transport,
        trackId
      });
      throw annotateAnalysisError(analysisSourceIoError(error, readPhase === "fetch-start" ? "analysis-fetch-failed" : "analysis-read-failed"), {
        ...diagnosticContext, phase: error?.phase || readPhase
      });
    } finally {
      readBudget.dispose();
    }
    let isolatedDecode;
    try {
      isolatedDecode = decodeBytesInIsolatedFrame(bytes, signal, timeoutMs, {
        durationSeconds,
        transport,
        trackId,
        diagnostics: diagnosticSink
      });
    }
    finally { bytes = null; }
    if (!isolatedDecode) {
      // Never fall back to the playback context. An uncancellable native
      // decode must not be allowed to compete with foreground playback just
      // because an isolated decoder owner is unavailable.
      const error = new Error("独立した音源デコーダーを利用できません");
      error.code = "audio-decoder-unavailable";
      throw annotateAnalysisError(error, { ...diagnosticContext, phase: "iframe-create" });
    }
    return isolatedDecode;
  }

  async playBuffered(url, { bus = "sfx", volume = 1, playbackRate = 1, signal = null } = {}) {
    if (signal?.aborted) return null;
    const context = this.ensureContext();
    if (!context || typeof context.createBufferSource !== "function") return this.play(url, { bus, volume, signal });
    if (this.sfxHandles.size >= MAX_CORE_SFX_VOICES) return null;
    await this.unlock(signal).catch(() => false);
    if (signal?.aborted) return null;
    let buffer;
    try { buffer = await this.decodedBuffer(url); }
    catch { return null; }
    if (signal?.aborted || this.sfxHandles.size >= MAX_CORE_SFX_VOICES) return null;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = clamp(playbackRate, .25, 4);
    gain.gain.value = clamp(volume);
    source.connect(gain);
    gain.connect(this.buses.get(bus) || this.master);
    const handle = { source, gain, ended: false, failed: false, disposed: false, bus, buffered: true, stopPromise: null };
    const ended = () => {
      const callback = handle.onEnded;
      handle.ended = true;
      this.disposeHandle(handle);
      callback?.(handle);
    };
    source.addEventListener?.("ended", ended, { once: true });
    handle.bufferEndedListener = ended;
    this.handles.add(handle);
    this.sfxHandles.add(handle);
    try { source.start(); }
    catch { handle.failed = true; handle.ended = true; this.disposeHandle(handle); return null; }
    return handle;
  }

  setGain(handle, value) {
    const baseVolume = clamp(value);
    const ownerToken = handle?.ownerToken || handle?.owner;
    const gain = baseVolume * (this.ownerGains.get(ownerToken) ?? handle?.ownerGain ?? 1);
    if (handle) {
      handle.baseVolume = baseVolume;
      handle.ownerGain = this.ownerGains.get(ownerToken) ?? handle.ownerGain ?? 1;
    }
    if (handle?.gain?.gain && this.context) setParam(handle.gain.gain, gain, this.context);
    else if (handle) handle.volume = gain;
  }

  setOwnerGain(owner, value) {
    const ownerName = String(owner || "");
    if (!ownerName) return false;
    const factor = clamp(value);
    this.ownerGains.set(ownerName, factor);
    for (const handle of this.handles) {
      if ((handle.ownerToken || handle.owner) !== ownerName) continue;
      handle.ownerGain = factor;
      const gain = clamp(handle.baseVolume) * factor;
      if (handle.gain?.gain && this.context) setParam(handle.gain.gain, gain, this.context);
      else handle.volume = gain;
    }
    return true;
  }

  setOwnerPaused(owner, paused) {
    const ownerName = String(owner || "");
    if (!ownerName) return false;
    this.ownerPaused.set(ownerName, Boolean(paused));
    for (const handle of this.handles) {
      if ((handle.ownerToken || handle.owner) === ownerName) this.syncHandlePause(handle);
    }
    return true;
  }

  setHandlePaused(handle, paused) {
    const value = Boolean(paused);
    if (Boolean(handle.localPaused) === value) return;
    handle.localPaused = value;
    if (value) handle.localPauseEpoch = (handle.localPauseEpoch ?? 0) + 1;
    this.syncHandlePause(handle);
  }

  syncHandlePause(handle) {
    if (!handle.element || !this.isAlive(handle)) return;
    const owner = handle.ownerToken || handle.owner;
    const isPaused = () => this.ownerPaused.get(owner) || handle.localPaused;
    if (isPaused() && !handle.element.paused) {
      handle.expectedPauseEvents = Math.max(0, Number(handle.expectedPauseEvents) || 0) + 1;
      handle.element.pause();
    } else if (!isPaused() && handle.element.paused) {
      handle.element.play().catch(error => {
        if (isPaused() || !this.isAlive(handle)) return;
        handle.error = error;
        handle.failed = true;
        handle.ended = true;
        this.disposeHandle(handle, { releaseMedia: true });
      });
    }
  }

  releaseOwner(owner) {
    const ownerName = String(owner || "");
    if (!ownerName) return false;
    for (const handle of this.handles) {
      if ((handle.ownerToken || handle.owner) === ownerName) return false;
    }
    this.ownerGains.delete(ownerName);
    this.ownerPaused.delete(ownerName);
    return true;
  }

  onMediaPause(handle, callback) {
    if (!handle || typeof callback !== "function" || !handle.element) return () => {};
    handle.onMediaPause = callback;
    if (handle.mediaPauseListener) return () => {};
    const listener = () => {
      if (handle.disposed || !handle.element?.paused) return;
      try { handle.onMediaPause?.(handle); } catch { /* owner observer cannot interrupt media teardown */ }
    };
    handle.mediaPauseListener = listener;
    handle.element.addEventListener("pause", listener);
    handle.listeners?.push(["pause", listener]);
    return () => {
      handle.element?.removeEventListener?.("pause", listener);
      handle.listeners = (handle.listeners || []).filter(entry => entry[1] !== listener);
      handle.mediaPauseListener = null;
    };
  }

  setTrackNormalizationGain(handle, gainDb, {
    rampSeconds = TRACK_NORMALIZATION_RAMP_SECONDS,
    lease = null,
    playbackGeneration = null
  } = {}) {
    if (!handle || !this.handles.has(handle) || !this.isAlive(handle)) return { accepted: false, handle };
    const normalizedGainDb = Number.isFinite(Number(gainDb)) ? Number(gainDb) : 0;
    const duration = Math.max(.1, Math.min(.25, Number(rampSeconds) || TRACK_NORMALIZATION_RAMP_SECONDS));
    const param = handle.normalizationGain?.gain;
    if (!param || !this.context) {
      handle.trackNormalizationGainDb = normalizedGainDb;
      return this.normalizationGainAck(handle, normalizedGainDb, lease, playbackGeneration);
    }
    const now = this.context.currentTime || 0;
    const target = dbToGain(normalizedGainDb);
    try {
      param.cancelScheduledValues?.(now);
      param.setValueAtTime?.(Number(param.value) || 0, now);
      if (param.linearRampToValueAtTime) param.linearRampToValueAtTime(target, now + duration);
      else if (param.setValueAtTime) param.setValueAtTime(target, now + duration);
      else param.value = target;
    } catch {
      try { param.value = target; } catch { return { accepted: false, handle }; }
    }
    handle.trackNormalizationGainDb = normalizedGainDb;
    return this.normalizationGainAck(handle, normalizedGainDb, lease, playbackGeneration);
  }

  normalizationGainAck(handle, gainDb, lease = null, playbackGeneration = null) {
    return {
      accepted: Boolean(handle && this.handles.has(handle) && this.isAlive(handle)),
      handle,
      openOwner: lease?.openOwner ?? null,
      trackId: lease?.trackId ?? null,
      sourceRevision: lease?.sourceRevision ?? null,
      cacheEpoch: lease?.cacheEpoch ?? null,
      playbackGeneration,
      gainDb: Number.isFinite(Number(gainDb)) ? Number(gainDb) : 0
    };
  }

  setPan(handle, value) {
    const pan = clamp(value, -1, 1);
    if (handle?.panner?.pan && this.context) setParam(handle.panner.pan, pan, this.context);
    else if (handle) handle.pan = pan;
  }

  setSceneGain(value) { this.sceneGain = clamp(value); this.applyMasterGain(); }
  setUserGain(value) { this.userGain = clamp(value); this.applyMasterGain(); }

  setBusGain(bus, value, { smoothingSeconds = .05 } = {}) {
    const gain = clamp(value);
    this.busGains.set(bus, gain);
    const node = this.buses.get(bus);
    if (bus === "user-music" && (this.musicOutputPipeline?.userVolume || this.musicGraph?.userVolume)) {
      setParam(node?.gain, 1, this.context, 0);
      setParam((this.musicOutputPipeline?.userVolume || this.musicGraph.userVolume).gain, gain, this.context, smoothingSeconds);
      return;
    }
    if (node && this.context) setParam(node.gain, gain, this.context, smoothingSeconds);
  }

  setPaused(paused) {
    for (const handle of this.handles) {
      if (!handle.element) continue;
      if (paused) handle.element.pause();
      else handle.element.play().catch(() => { handle.failed = true; handle.ended = true; this.disposeHandle(handle, { releaseMedia: true }); });
    }
  }

  isAlive(handle) { return Boolean(handle?.alive !== false && !handle?.ended && !handle?.failed && !handle?.disposed); }

  ended(handle) { return !this.isAlive(handle); }

  notifyHandleLost(handle, reason = "disposed") {
    if (!handle || handle.terminalNotified) return false;
    handle.terminalNotified = true;
    handle.alive = false;
    handle.terminalReason = reason;
    try { handle.onLost?.(handle, reason); } catch { /* owner notifications cannot affect teardown */ }
    for (const listener of [...(handle.lifecycleListeners || [])]) {
      try { listener(handle, reason); } catch { /* owner notifications cannot affect teardown */ }
    }
    handle.lifecycleListeners?.clear?.();
    return true;
  }

  onLost(handle, callback) {
    if (!handle || typeof callback !== "function") return () => {};
    if (handle.terminalNotified || !this.isAlive(handle)) {
      callback(handle, handle.terminalReason || "already-dead");
      return () => {};
    }
    handle.lifecycleListeners ||= new Set();
    handle.lifecycleListeners.add(callback);
    return () => handle.lifecycleListeners.delete(callback);
  }

  onEnded(handle, callback, onError = callback) {
    if (!handle) return false;
    handle.onEnded = typeof callback === "function" ? callback : null;
    handle.onError = typeof onError === "function" ? onError : null;
    return true;
  }

  stop(handle, { immediate = false, fadeOut = null } = {}) {
    if (!handle) return Promise.resolve();
    if (handle.stopOwner) {
      if (immediate && !handle.stopOwner.settled) {
        const owner = handle.stopOwner;
        if (owner.timer !== null) clearTimeout(owner.timer);
        owner.timer = null;
        const now = this.context?.currentTime || 0;
        try {
          handle.gain?.gain?.cancelScheduledValues?.(now);
          handle.gain?.gain?.setValueAtTime?.(0, now);
          if (handle.gain?.gain && "value" in handle.gain.gain) handle.gain.gain.value = 0;
        } catch { /* immediate teardown is authoritative even if automation fails */ }
        owner.finish();
      }
      return handle.stopOwner.promise;
    }
    if (handle.disposed) return Promise.resolve();
    const fadeSeconds = fadeOut == null ? handle.fadeOut : clamp(fadeOut, 0, 30);
    const finish = () => {
      if (handle.stopOwner?.settled) return;
      if (handle.stopOwner) handle.stopOwner.settled = true;
      if (handle.stopOwner && handle.stopOwner.timer !== null) clearTimeout(handle.stopOwner.timer);
      if (handle.stopOwner) handle.stopOwner.timer = null;
      try { handle.source?.stop?.(); } catch { /* already stopped */ }
      try { handle.element?.pause?.(); } catch { /* teardown must still settle if media pause fails */ }
      handle.ended = true;
      try { this.disposeHandle(handle, { releaseMedia: true }); }
      finally { handle.stopOwner?.resolve?.(); }
    };
    if (immediate || handle.buffered || !handle.element || !handle.gain?.gain || !this.context || fadeSeconds <= 0) {
      finish();
      return Promise.resolve();
    }
    const now = this.context.currentTime;
    handle.gain.gain.cancelScheduledValues(now);
    handle.gain.gain.setValueAtTime(handle.gain.gain.value, now);
    handle.gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    const owner = { promise, resolve, timer: null, settled: false, finish };
    handle.stopOwner = owner;
    handle.stopPromise = promise;
    owner.timer = setTimeout(finish, fadeSeconds * 1000);
    return handle.stopPromise;
  }

  disposeHandle(handle, { releaseMedia = false } = {}) {
    if (!handle || handle.disposed) return;
    this.notifyHandleLost(handle, handle.terminalReason || "disposed");
    const stopOwner = handle.stopOwner;
    if (stopOwner && !stopOwner.settled) {
      stopOwner.settled = true;
      if (stopOwner.timer !== null) clearTimeout(stopOwner.timer);
      stopOwner.timer = null;
      stopOwner.resolve?.();
    }
    handle.disposed = true;
    this.handles.delete(handle);
    this.sfxHandles.delete(handle);
    if (handle.abortSignal && handle.abortListener) {
      handle.abortSignal.removeEventListener("abort", handle.abortListener);
      handle.abortSignal = null;
      handle.abortListener = null;
    }
    if (handle.element && handle.listeners) {
      for (const [type, listener, options] of handle.listeners) handle.element.removeEventListener(type, listener, options);
      handle.listeners.length = 0;
    }
    if (handle.source && handle.bufferEndedListener) handle.source.removeEventListener?.("ended", handle.bufferEndedListener);
    for (const node of [handle.source, handle.normalizationGain, handle.gain, handle.panner]) audioNodeDisconnect(node);
    if (releaseMedia && handle.element) {
      try { handle.element.removeAttribute("src"); handle.element.load(); } catch { /* already released */ }
      handle.playOwner?.hardTeardown?.();
    }
  }

  metrics() {
    const handlesByBus = {};
    for (const handle of this.handles) handlesByBus[handle.bus || "unknown"] = (handlesByBus[handle.bus || "unknown"] || 0) + 1;
    const meter = this.musicMeterSnapshot();
    return {
      contextState: this.context?.state || "unavailable",
      contextInterrupted: this.contextInterrupted,
      handles: this.handles.size,
      handlesByBus,
      sfxVoices: this.sfxHandles.size,
      decodedSfx: this.bufferCache.size,
      busGains: Object.fromEntries(this.busGains),
      musicGraphBypassed: !this.musicGraph || Boolean(this.musicGraph.bypassed),
      musicGraphNodes: this.musicGraph?.nodes?.length || 0,
      musicGraphKind: this.musicGraph?.leveler?.kind || this.musicGraph?.deEsser?.kind || (this.musicGraph?.bypassed ? "direct" : this.musicGraph ? "eq-or-limiter" : "direct"),
      musicDeEsserKind: this.musicGraph?.deEsser?.kind || null,
      musicLevelerKind: this.musicGraph?.leveler?.kind || null,
      deEsserWorkletReady: this.deEsserWorkletReady,
      deEsserReduction: this.deEsserReduction(),
      levelerWorkletReady: this.levelerWorkletReady,
      levelerCurrentLufs: meter.currentLufs,
      levelerGainDb: meter.gainDb,
      levelerLayoutError: meter.layoutError,
      limiterReductionDb: this.musicLimiterWorkletReady
        ? Number(this.musicLimiterReductionDb) || 0
        : Number(this.musicGraph?.limiter?.reduction) || 0,
      limiterCapability: { ...this.limiterCapability },
      musicGraphGeneration: this.musicGraphGeneration,
      musicContextGeneration: this.musicContextGeneration,
      musicGraphsOwned: this.musicGraphs.size
    };
  }

  async dispose() {
    await Promise.all([...this.handles].map(handle => this.stop(handle, { immediate: true })));
    this.disposeMusicGraph({ reconnectBypass: false });
    for (const node of this.buses.values()) audioNodeDisconnect(node);
    this.buses.clear();
    audioNodeDisconnect(this.master);
    if (this.context && this.context.state !== "closed" && typeof this.context.close === "function") await this.context.close();
    // Closing the AudioContext is the hard owner boundary for operations such
    // as resume() that have no individual cancellation API. Only after that
    // boundary is crossed may their owner be released without Promise
    // settlement.
    const pendingOwners = [...this.pendingOperationOwners];
    for (const owner of pendingOwners) owner.hardTeardown?.();
    await Promise.all(pendingOwners);
    this.context = null;
    this.master = null;
    this.musicGraph = null;
    this.bufferCache.clear();
    this.sfxHandles.clear();
    this.deEsserWorkletReady = false;
    this.deEsserWorkletLoadPromise = null;
    this.deEsserWorkletLoadFailed = false;
    this.setMusicMeterOwner(null);
    this.levelerWorkletReady = false;
    this.levelerWorkletLoadPromise = null;
    this.levelerWorkletLoadFailed = false;
  }
}
