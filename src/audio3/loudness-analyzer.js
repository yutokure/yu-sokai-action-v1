/**
 * User-music loudness analysis.
 *
 * The filter/gating model follows the practical BS.1770 integrated-loudness
 * recipe: K-weight each channel, sum channel energy without channel-count
 * normalization, use 400 ms blocks with 100 ms hops, apply
 * the -70 LUFS absolute gate and the -10 LU relative gate, then integrate the
 * remaining block energies. True peak is an 8x polyphase windowed-sinc
 * inter-sample estimate. It is intentionally named as an estimate rather
 * than claiming a full BS.1770-4/5 conformance implementation.
 */

import {
  AUDIO_ANALYSIS_MAX_CHANNELS,
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES,
  audioAnalysisMemoryForShape,
  audioAnalysisSizeLimitError
} from "./audio-analysis-budget.js";

export {
  AUDIO_ANALYSIS_MAX_CHANNELS,
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES
} from "./audio-analysis-budget.js";

export const LOUDNESS_ANALYSIS_VERSION = 2;
export const LOUDNESS_ANALYSIS_ALGORITHM = "k-weighted-channel-sum-8x-polyphase-sinc-true-peak-v2";
export const LOUDNESS_SILENCE_FLOOR_DB = -120;
export const LOUDNESS_ABSOLUTE_GATE_LUFS = -70;
export const LOUDNESS_RELATIVE_GATE_LU = -10;
export const LOUDNESS_BLOCK_SECONDS = 0.4;
export const LOUDNESS_HOP_SECONDS = 0.1;
export const LOUDNESS_MOMENTARY_WINDOW_SECONDS = 0.4;
export const LOUDNESS_SHORT_TERM_WINDOW_SECONDS = 3;
export const LOUDNESS_CHANNEL_LAYOUTS = Object.freeze(["mono", "stereo"]);
export const LOUDNESS_CHANNEL_WEIGHTING = "unit-weighted-channel-energy-sum";
export const TRUE_PEAK_OVERSAMPLE_FACTOR = 8;
export const TRUE_PEAK_HALF_WIDTH = 32;
const TRUE_PEAK_PHASES = TRUE_PEAK_OVERSAMPLE_FACTOR;
const TRUE_PEAK_TAP_COUNT = TRUE_PEAK_HALF_WIDTH * 2 + 1;
const TRUE_PEAK_SCAN_CHUNK_FRAMES = 1024;

function hasOwn(value, key) {
  return Boolean(value && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, key));
}

/**
 * Normalize the materialized source identity used by analysis persistence.
 * A logical track id or a zero-filled legacy field is not an identity. A
 * positive size is sufficient for legacy browser records; new records carry
 * `known: true` so an empty file can still be represented without conflating
 * it with an unavailable native identity.
 */
export function normalizeLoudnessSourceIdentity(source) {
  if (!source || typeof source !== "object" || source.known === false) return null;
  const candidate = source.sourceIdentity && typeof source.sourceIdentity === "object"
    ? source.sourceIdentity
    : source;
  if (candidate.known === false) return null;
  const sizeValue = candidate.size ?? source.sourceSize;
  const modifiedValue = candidate.lastModified ?? source.sourceLastModified;
  const size = Number(sizeValue);
  // Older browser/test records only carried a positive size. Preserve that
  // compatibility identity while keeping an all-zero, metadata-free source
  // unknown.
  const lastModified = modifiedValue == null && Number.isSafeInteger(size) && size > 0
    ? 0
    : Number(modifiedValue);
  const explicit = candidate.known === true
    || hasOwn(candidate, "size")
    || hasOwn(candidate, "lastModified")
    || hasOwn(source, "sourceSize")
    || hasOwn(source, "sourceLastModified");
  if (!explicit || !Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(lastModified) || lastModified < 0) return null;
  if (candidate.known !== true && size === 0 && lastModified === 0) return null;
  const fingerprint = candidate.fingerprint == null ? null : String(candidate.fingerprint);
  return {
    known: true,
    size,
    lastModified,
    kind: candidate.kind ? String(candidate.kind) : null,
    fingerprint
  };
}

export function loudnessSourceIdentityFor(track, resolved = null) {
  if (resolved && hasOwn(resolved, "sourceIdentity")) {
    return normalizeLoudnessSourceIdentity(resolved.sourceIdentity);
  }
  if (resolved?.file) {
    return normalizeLoudnessSourceIdentity({
      known: true,
      size: Number(resolved.file.size),
      lastModified: Number(resolved.file.lastModified ?? track?.lastModified ?? 0),
      kind: "file"
    });
  }
  return track && hasOwn(track, "sourceIdentity")
    ? normalizeLoudnessSourceIdentity(track.sourceIdentity)
    : normalizeLoudnessSourceIdentity(track);
}

export function loudnessSourceIdentitiesEqual(left, right) {
  const a = normalizeLoudnessSourceIdentity(left);
  const b = normalizeLoudnessSourceIdentity(right);
  return Boolean(a && b && a.size === b.size && a.lastModified === b.lastModified
    && (!a.fingerprint || !b.fingerprint || a.fingerprint === b.fingerprint));
}

const K_WEIGHTING_48K = Object.freeze([
  Object.freeze({ b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 }),
  Object.freeze({ b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.990072250366621 })
]);

function sinc(value) {
  if (Math.abs(value) < 1e-12) return 1;
  const scaled = Math.PI * value;
  return Math.sin(scaled) / scaled;
}

function createTruePeakPhaseCoefficients() {
  const phases = Array.from({ length: TRUE_PEAK_PHASES }, () => null);
  for (let phase = 1; phase < TRUE_PEAK_PHASES; phase++) {
    const fraction = phase / TRUE_PEAK_PHASES;
    const coefficients = new Float64Array(TRUE_PEAK_TAP_COUNT);
    let dcGain = 0;
    for (let tap = 0; tap < TRUE_PEAK_TAP_COUNT; tap++) {
      const offset = tap - TRUE_PEAK_HALF_WIDTH;
      const distance = offset - fraction;
      const magnitude = Math.abs(distance);
      const window = magnitude <= TRUE_PEAK_HALF_WIDTH
        ? 0.5 + 0.5 * Math.cos(Math.PI * magnitude / TRUE_PEAK_HALF_WIDTH)
        : 0;
      const coefficient = sinc(distance) * window;
      coefficients[tap] = coefficient;
      dcGain += coefficient;
    }
    if (Number.isFinite(dcGain) && Math.abs(dcGain) > 1e-15) {
      for (let tap = 0; tap < coefficients.length; tap++) coefficients[tap] /= dcGain;
    }
    phases[phase] = coefficients;
  }
  return Object.freeze(phases);
}

// Shared by the synchronous helper and the async analyzer. Coefficients are
// prepared once; the sample loop performs no trigonometry or allocations.
const TRUE_PEAK_PHASE_COEFFICIENTS = createTruePeakPhaseCoefficients();

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

export function dbToLinear(db) {
  const value = finite(db);
  return Math.pow(10, value / 20);
}

export function linearToDb(linear, floor = LOUDNESS_SILENCE_FLOOR_DB) {
  const value = Math.abs(finite(linear));
  if (value <= 0) return floor;
  return Math.max(floor, 20 * Math.log10(value));
}

function biquadRun(input, state, coefficients) {
  const output = coefficients.b0 * input
    + coefficients.b1 * state.x1
    + coefficients.b2 * state.x2
    - coefficients.a1 * state.y1
    - coefficients.a2 * state.y2;
  state.x2 = state.x1;
  state.x1 = input;
  state.y2 = state.y1;
  state.y1 = Number.isFinite(output) ? output : 0;
  return state.y1;
}

function rbjHighpass(sampleRate, frequency, q) {
  const omega = 2 * Math.PI * frequency / sampleRate;
  const cosine = Math.cos(omega);
  const sine = Math.sin(omega);
  const alpha = sine / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 + cosine) / 2) / a0,
    b1: (-(1 + cosine)) / a0,
    b2: ((1 + cosine) / 2) / a0,
    a1: (-2 * cosine) / a0,
    a2: (1 - alpha) / a0
  };
}

function rbjHighShelf(sampleRate, frequency, gainDb, slope = 1) {
  const amplitude = Math.pow(10, gainDb / 40);
  const omega = 2 * Math.PI * frequency / sampleRate;
  const cosine = Math.cos(omega);
  const sine = Math.sin(omega);
  const alpha = sine / 2 * Math.sqrt((amplitude + 1 / amplitude) * (1 / slope - 1) + 2);
  const twoRootAlpha = 2 * Math.sqrt(amplitude) * alpha;
  const a0 = (amplitude + 1) - (amplitude - 1) * cosine + twoRootAlpha;
  return {
    b0: (amplitude * ((amplitude + 1) + (amplitude - 1) * cosine + twoRootAlpha)) / a0,
    b1: (-2 * amplitude * ((amplitude - 1) + (amplitude + 1) * cosine)) / a0,
    b2: (amplitude * ((amplitude + 1) + (amplitude - 1) * cosine - twoRootAlpha)) / a0,
    a1: (2 * ((amplitude - 1) - (amplitude + 1) * cosine)) / a0,
    a2: ((amplitude + 1) + (amplitude - 1) * cosine - twoRootAlpha) / a0
  };
}

export function createKWeightingFilters(sampleRate = 48000) {
  const rate = Math.max(8000, finite(sampleRate, 48000));
  if (Math.abs(rate - 48000) < 0.5) return K_WEIGHTING_48K.map(filter => ({ ...filter }));
  // These corner frequencies/slope are the standard K-weighting shape. The
  // 48 kHz coefficients above are used where the reference is exact; this
  // cookbook design keeps other browser/Tauri sample rates stable.
  return [
    rbjHighShelf(rate, 1681.974, 4, 1),
    rbjHighpass(rate, 38.1358, 0.5)
  ];
}

function channelDataFromAudioBuffer(audioBuffer) {
  const channelCount = Math.floor(finite(audioBuffer?.numberOfChannels, 0));
  assertSupportedLoudnessChannelCount(channelCount);
  const channels = [];
  for (let channel = 0; channel < channelCount; channel++) {
    const data = audioBuffer?.getChannelData?.(channel);
    if (!data) throw new Error("AudioBufferのチャンネルを読み込めません");
    channels.push(data);
  }
  return channels;
}

export function unsupportedLoudnessLayoutError(channelCount, reason = "unsupported-channel-layout") {
  const error = new Error(`Loudness analysis supports mono or stereo input; received ${Number(channelCount) || 0} channels`);
  error.name = "UnsupportedLoudnessLayoutError";
  error.code = "audio-analysis-unsupported-layout";
  error.retryable = false;
  error.channelCount = Number(channelCount) || 0;
  error.supportedLayouts = [...LOUDNESS_CHANNEL_LAYOUTS];
  error.reason = reason;
  return error;
}

function assertSupportedLoudnessChannelCount(channelCount) {
  if (!Number.isSafeInteger(channelCount) || channelCount < 1 || channelCount > 2) {
    throw unsupportedLoudnessLayoutError(channelCount);
  }
}

function assertSupportedLoudnessChannels(channels) {
  const channelCount = Array.isArray(channels) ? channels.length : 0;
  assertSupportedLoudnessChannelCount(channelCount);
  const firstLength = Number(channels[0]?.length);
  if (!Number.isSafeInteger(firstLength) || firstLength < 0) throw audioAnalysisSizeLimitError();
  for (let index = 1; index < channels.length; index++) {
    const length = Number(channels[index]?.length);
    if (!Number.isSafeInteger(length) || length < 0) throw audioAnalysisSizeLimitError();
    if (length !== firstLength) throw unsupportedLoudnessLayoutError(channelCount, "unequal-channel-frame-count");
  }
  return firstLength;
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    const error = new Error("Loudness analysis aborted");
    error.name = "AbortError";
    throw error;
  }
}

function yieldToMain() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

function blockLoudness(energy, start, end) {
  let sum = 0;
  for (let index = start; index < end; index++) sum += Math.max(0, finite(energy[index]));
  const mean = sum / Math.max(1, end - start);
  if (mean <= 1e-15) return LOUDNESS_SILENCE_FLOOR_DB;
  return Math.max(LOUDNESS_SILENCE_FLOOR_DB, -0.691 + 10 * Math.log10(mean));
}

function meanEnergyForBlocks(blocks) {
  if (!blocks.length) return 0;
  return blocks.reduce((sum, block) => sum + block.energy, 0) / blocks.length;
}

function makeBlocks(energy, sampleRate) {
  const length = energy.length;
  if (!length) return [];
  const blockSize = Math.max(1, Math.round(sampleRate * LOUDNESS_BLOCK_SECONDS));
  const hopSize = Math.max(1, Math.round(sampleRate * LOUDNESS_HOP_SECONDS));
  const blocks = [];
  if (length <= blockSize) {
    let sum = 0;
    for (const value of energy) sum += Math.max(0, finite(value));
    blocks.push({ start: 0, end: length, energy: sum / Math.max(1, length), lufs: blockLoudness(energy, 0, length) });
    return blocks;
  }
  for (let start = 0; start < length; start += hopSize) {
    const end = Math.min(length, start + blockSize);
    if (end - start < Math.max(1, Math.floor(blockSize / 2)) && blocks.length) break;
    let sum = 0;
    for (let index = start; index < end; index++) sum += Math.max(0, finite(energy[index]));
    const blockEnergy = sum / Math.max(1, end - start);
    blocks.push({ start, end, energy: blockEnergy, lufs: blockLoudness(energy, start, end) });
  }
  return blocks;
}

function calculateIntegrated(blocks) {
  const absolute = blocks.filter(block => block.lufs > LOUDNESS_ABSOLUTE_GATE_LUFS);
  if (!absolute.length) return { integratedLufs: LOUDNESS_SILENCE_FLOOR_DB, gatedBlocks: 0, isSilent: true };
  const ungatedEnergy = meanEnergyForBlocks(absolute);
  const ungatedLufs = ungatedEnergy > 0
    ? Math.max(LOUDNESS_SILENCE_FLOOR_DB, -0.691 + 10 * Math.log10(ungatedEnergy))
    : LOUDNESS_SILENCE_FLOOR_DB;
  const relativeThreshold = Math.max(LOUDNESS_ABSOLUTE_GATE_LUFS, ungatedLufs + LOUDNESS_RELATIVE_GATE_LU);
  const gated = absolute.filter(block => block.lufs >= relativeThreshold);
  if (!gated.length) return { integratedLufs: LOUDNESS_SILENCE_FLOOR_DB, gatedBlocks: 0, isSilent: true };
  const integratedEnergy = meanEnergyForBlocks(gated);
  return {
    integratedLufs: integratedEnergy > 0 ? Math.max(LOUDNESS_SILENCE_FLOOR_DB, -0.691 + 10 * Math.log10(integratedEnergy)) : LOUDNESS_SILENCE_FLOOR_DB,
    gatedBlocks: gated.length,
    isSilent: false
  };
}

function truePeakForChannelRange(samples, startFrame, endFrame) {
  let peak = 0;
  for (let frame = startFrame; frame < endFrame; frame++) {
    const original = finite(samples[frame]);
    peak = Math.max(peak, Math.abs(original));
    for (let phase = 1; phase < TRUE_PEAK_PHASES; phase++) {
      const coefficients = TRUE_PEAK_PHASE_COEFFICIENTS[phase];
      let interpolated = 0;
      for (let tap = 0; tap < TRUE_PEAK_TAP_COUNT; tap++) {
        const sampleIndex = frame + tap - TRUE_PEAK_HALF_WIDTH;
        if (sampleIndex < 0 || sampleIndex >= samples.length) continue;
        const sample = Number(samples[sampleIndex]);
        if (Number.isFinite(sample)) interpolated += sample * coefficients[tap];
      }
      peak = Math.max(peak, Math.abs(Number.isFinite(interpolated) ? interpolated : 0));
    }
  }
  return peak;
}

function normalizeTruePeakRange(length, startFrame = 0, endFrame = null) {
  const start = Number(startFrame);
  const end = endFrame == null ? length : Number(endFrame);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end > length) {
    throw new RangeError("True Peak sample range is outside the source");
  }
  return { start, end };
}

function truePeakFromChannels(channels, { startFrame = 0, endFrame = null } = {}) {
  const length = assertSupportedLoudnessChannels(channels);
  const range = normalizeTruePeakRange(length, startFrame, endFrame);
  let peak = 0;
  for (const samples of channels) peak = Math.max(peak, truePeakForChannelRange(samples, range.start, range.end));
  return peak;
}

async function peakForAnalysis(channels, { signal = null, onProgress = null, yieldWork = true } = {}) {
  const length = assertSupportedLoudnessChannels(channels);
  let peak = 0;
  for (let channelIndex = 0; channelIndex < channels.length; channelIndex++) {
    const samples = channels[channelIndex];
    for (let start = 0; start < length; start += TRUE_PEAK_SCAN_CHUNK_FRAMES) {
      throwIfAborted(signal);
      const end = Math.min(length, start + TRUE_PEAK_SCAN_CHUNK_FRAMES);
      peak = Math.max(peak, truePeakForChannelRange(samples, start, end));
      onProgress?.({ phase: "true-peak", processedFrames: channelIndex * length + end, totalFrames: channels.length * length });
      throwIfAborted(signal);
      if (yieldWork) await yieldToMain();
    }
  }
  return peak;
}

export async function analyzeLoudnessChannels(channels, sampleRate, { signal = null, onProgress = null, yieldWork = true } = {}) {
  const rate = Math.max(8000, finite(sampleRate, 48000));
  const channelCount = Array.isArray(channels) ? channels.length : 0;
  const length = assertSupportedLoudnessChannels(channels);
  const memory = audioAnalysisMemoryForShape(channelCount, length);
  if (memory.decodedBytes > AUDIO_ANALYSIS_MAX_DECODED_BYTES || memory.workingBytes > AUDIO_ANALYSIS_MAX_WORKING_BYTES) {
    throw audioAnalysisSizeLimitError();
  }
  const energy = new Float64Array(length);
  const filters = createKWeightingFilters(rate);
  let samplePeak = 0;
  for (let channelIndex = 0; channelIndex < channels.length; channelIndex++) {
    throwIfAborted(signal);
    const samples = channels[channelIndex];
    const states = filters.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
    for (let index = 0; index < samples.length; index++) {
      const input = finite(samples[index]);
      samplePeak = Math.max(samplePeak, Math.abs(input));
      let weighted = input;
      for (let stageIndex = 0; stageIndex < filters.length; stageIndex++) weighted = biquadRun(weighted, states[stageIndex], filters[stageIndex]);
      if (Number.isFinite(weighted)) energy[index] += weighted * weighted;
      if ((index & 0x3fff) === 0) {
        throwIfAborted(signal);
        onProgress?.({ phase: "k-weighting", processedFrames: channelIndex * length + index, totalFrames: channels.length * length });
        if (yieldWork) await yieldToMain();
      }
    }
    onProgress?.({ phase: "k-weighting", processedFrames: (channelIndex + 1) * length, totalFrames: channels.length * length });
  }
  throwIfAborted(signal);
  const blocks = makeBlocks(energy, rate);
  const integrated = calculateIntegrated(blocks);
  const momentaryFrames = Math.max(1, Math.round(rate * LOUDNESS_MOMENTARY_WINDOW_SECONDS));
  const momentaryStart = Math.max(0, length - momentaryFrames);
  const momentaryLufs = blockLoudness(energy, momentaryStart, length);
  const shortFrames = Math.max(1, Math.round(rate * LOUDNESS_SHORT_TERM_WINDOW_SECONDS));
  const shortStart = Math.max(0, length - shortFrames);
  let shortSum = 0;
  for (let index = shortStart; index < length; index++) shortSum += Math.max(0, finite(energy[index]));
  const shortMean = shortSum / Math.max(1, length - shortStart);
  onProgress?.({ phase: "true-peak", processedFrames: 0, totalFrames: channels.length * length });
  const truePeak = await peakForAnalysis(channels, { signal, onProgress, yieldWork });
  const result = {
    version: LOUDNESS_ANALYSIS_VERSION,
    algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
    integratedLufs: Number.isFinite(integrated.integratedLufs) ? integrated.integratedLufs : LOUDNESS_SILENCE_FLOOR_DB,
    truePeakDbtp: linearToDb(truePeak),
    samplePeakDbfs: linearToDb(samplePeak),
    momentaryLufs,
    shortTermLufs: shortMean > 1e-15 ? Math.max(LOUDNESS_SILENCE_FLOOR_DB, -0.691 + 10 * Math.log10(shortMean)) : LOUDNESS_SILENCE_FLOOR_DB,
    integratedBlockSeconds: LOUDNESS_BLOCK_SECONDS,
    integratedHopSeconds: LOUDNESS_HOP_SECONDS,
    momentaryWindowSeconds: LOUDNESS_MOMENTARY_WINDOW_SECONDS,
    momentaryWindowUsedSeconds: Math.min(length, momentaryFrames) / rate,
    shortTermWindowSeconds: LOUDNESS_SHORT_TERM_WINDOW_SECONDS,
    shortTermWindowUsedSeconds: Math.min(length, shortFrames) / rate,
    channelLayout: channelCount === 1 ? "mono" : "stereo",
    channelWeighting: LOUDNESS_CHANNEL_WEIGHTING,
    truePeakMethod: `polyphase-windowed-sinc-${TRUE_PEAK_OVERSAMPLE_FACTOR}x-hann-half-width-${TRUE_PEAK_HALF_WIDTH}`,
    durationSeconds: length / rate,
    sampleRate: rate,
    channels: channels.length,
    gatedBlocks: integrated.gatedBlocks,
    isSilent: Boolean(integrated.isSilent || truePeak <= 1e-8)
  };
  onProgress?.({ phase: "complete", result });
  return result;
}

export async function analyzeAudioBuffer(audioBuffer, options = {}) {
  if (!audioBuffer) throw new Error("解析するAudioBufferがありません");
  const channels = channelDataFromAudioBuffer(audioBuffer);
  return analyzeLoudnessChannels(channels, audioBuffer.sampleRate, options);
}

export async function analyzeChannelsForTest(channels, sampleRate = 48000, options = {}) {
  if (!Array.isArray(channels) || !channels.length) throw new Error("解析するチャンネルがありません");
  return analyzeLoudnessChannels(channels, sampleRate, options);
}

export function computeTruePeakDbtp(channels, options = {}) {
  return linearToDb(truePeakFromChannels(channels || [], options));
}

export function isLoudnessAnalysisAlgorithmCurrent(analysis, algorithm = LOUDNESS_ANALYSIS_ALGORITHM) {
  return Boolean(analysis && analysis.algorithm === algorithm
    && Number(analysis.version) === LOUDNESS_ANALYSIS_VERSION);
}

export function isLoudnessAnalysisFresh(track, analysis, algorithm = LOUDNESS_ANALYSIS_ALGORITHM) {
  if (!track || !isLoudnessAnalysisAlgorithmCurrent(analysis, algorithm)) return false;
  if (String(analysis.trackId) !== String(track.id)) return false;
  const trackIdentity = track && hasOwn(track, "sourceIdentity")
    ? normalizeLoudnessSourceIdentity(track.sourceIdentity)
    : normalizeLoudnessSourceIdentity(track);
  const analysisIdentity = normalizeLoudnessSourceIdentity(analysis.sourceIdentity || analysis);
  return loudnessSourceIdentitiesEqual(trackIdentity, analysisIdentity)
    && analysis.status === "DONE"
    && !analysis.error
    && Number.isFinite(Number(analysis.integratedLufs))
    && Number.isFinite(Number(analysis.truePeakDbtp));
}
