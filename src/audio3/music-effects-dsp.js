import {
  calculateAutoHeadroom,
  calculateBiquadCoefficients,
  clampFiniteNumber,
  DE_ESSER_LIMITS,
  normalizeFilterType
} from "./music-effects-config.js";
import { createKWeightingFilters, dbToLinear } from "./loudness-analyzer.js";

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function clamp(value, minimum, maximum, fallback = minimum) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

function copyChannels(channels) {
  return (channels || []).map(channel => Float64Array.from(channel || []));
}

function assertLevelerChannelLayout(channels) {
  if (!channels.length) return;
  if (channels.length > 2 || !channels.length) {
    const error = new Error(`Loudness Leveler supports mono or stereo input; received ${channels.length} channels`);
    error.name = "UnsupportedMusicLevelerLayoutError";
    error.code = "music-leveler-unsupported-layout";
    error.retryable = false;
    error.channelCount = channels.length;
    error.supportedLayouts = ["mono", "stereo"];
    throw error;
  }
  const frameCount = Number(channels[0]?.length) || 0;
  if (channels.some(channel => channel.length !== frameCount)) {
    const error = new Error("Loudness Leveler requires equal frame counts for stereo input");
    error.name = "UnsupportedMusicLevelerLayoutError";
    error.code = "music-leveler-unsupported-layout";
    error.retryable = false;
    error.channelCount = channels.length;
    error.supportedLayouts = ["mono", "stereo"];
    error.reason = "unequal-channel-frame-count";
    throw error;
  }
}

function runBiquad(input, state, coefficients) {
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

function bandpassCoefficients(frequency, q, sampleRate) {
  const safeFrequency = clamp(frequency, 20, sampleRate / 2 - 1, 1000);
  const omega = 2 * Math.PI * safeFrequency / sampleRate;
  const cosine = Math.cos(omega);
  const alpha = Math.sin(omega) / (2 * Math.max(.1, Number(q) || 1));
  const a0 = 1 + alpha;
  return { b0: alpha / a0, b1: 0, b2: -alpha / a0, a1: -2 * cosine / a0, a2: (1 - alpha) / a0 };
}

function peakingCoefficients(frequency, q, gainDb, sampleRate) {
  const safeFrequency = clamp(frequency, 20, sampleRate / 2 - 1, 1000);
  const omega = 2 * Math.PI * safeFrequency / sampleRate;
  const cosine = Math.cos(omega);
  const alpha = Math.sin(omega) / (2 * Math.max(.1, Number(q) || 1));
  const amplitude = Math.pow(10, finite(gainDb) / 40);
  const a0 = 1 + alpha / amplitude;
  return {
    b0: (1 + alpha * amplitude) / a0,
    b1: -2 * cosine / a0,
    b2: (1 - alpha * amplitude) / a0,
    a1: -2 * cosine / a0,
    a2: (1 - alpha / amplitude) / a0
  };
}

export function applyEqDsp(channels, eq = {}, sampleRate = 48000) {
  const output = copyChannels(channels);
  if (!eq?.enabled || eq?.bypass) return output;
  const headroom = calculateAutoHeadroom(eq, sampleRate);
  const preamp = dbToLinear(headroom.effectivePreampDb);
  const bands = eq.bands || [];
  const stages = bands.map(band => {
    if (!band?.enabled) return null;
    const type = normalizeFilterType(band.type);
    const active = ["highpass", "lowpass", "notch"].includes(type) || Math.abs(finite(band.gainDb)) > 1e-5;
    return active ? calculateBiquadCoefficients({ ...band, type }, sampleRate) : null;
  });
  for (const channel of output) {
    for (let index = 0; index < channel.length; index++) channel[index] *= preamp;
    for (const coefficients of stages) {
      if (!coefficients) continue;
      const state = { x1: 0, x2: 0, y1: 0, y2: 0 };
      for (let index = 0; index < channel.length; index++) channel[index] = runBiquad(channel[index], state, coefficients);
    }
  }
  return output;
}

export function applyDeEsserDsp(channels, value = {}, sampleRate = 48000) {
  const output = copyChannels(channels);
  if (!value?.enabled || value?.bypass || !output.length) return { channels: output, reductionDb: 0 };
  const source = copyChannels(output);
  const detectorStates = output.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
  const eqStates = output.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
  const frequency = clampFiniteNumber(value.frequencyHz, DE_ESSER_LIMITS.frequencyHz.min, DE_ESSER_LIMITS.frequencyHz.max, DE_ESSER_LIMITS.frequencyHz.default);
  const q = clampFiniteNumber(value.q, DE_ESSER_LIMITS.q.min, DE_ESSER_LIMITS.q.max, DE_ESSER_LIMITS.q.default);
  const threshold = clampFiniteNumber(value.thresholdDb, DE_ESSER_LIMITS.thresholdDb.min, DE_ESSER_LIMITS.thresholdDb.max, DE_ESSER_LIMITS.thresholdDb.default);
  const ratio = clampFiniteNumber(value.ratio, DE_ESSER_LIMITS.ratio.min, DE_ESSER_LIMITS.ratio.max, DE_ESSER_LIMITS.ratio.default);
  const range = clampFiniteNumber(value.rangeDb, DE_ESSER_LIMITS.rangeDb.min, DE_ESSER_LIMITS.rangeDb.max, DE_ESSER_LIMITS.rangeDb.default);
  const bandGainDb = clampFiniteNumber(value.bandGainDb, DE_ESSER_LIMITS.bandGainDb.min, DE_ESSER_LIMITS.bandGainDb.max, DE_ESSER_LIMITS.bandGainDb.default);
  const mix = clampFiniteNumber(value.mix, DE_ESSER_LIMITS.mix.min, DE_ESSER_LIMITS.mix.max, DE_ESSER_LIMITS.mix.default);
  const detector = bandpassCoefficients(frequency, q, sampleRate);
  let envelope = 0;
  let reductionDb = 0;
  let coefficients = peakingCoefficients(frequency, q, bandGainDb, sampleRate);
  const attackMs = clampFiniteNumber(value.attackMs, DE_ESSER_LIMITS.attackMs.min, DE_ESSER_LIMITS.attackMs.max, DE_ESSER_LIMITS.attackMs.default);
  const releaseMs = clampFiniteNumber(value.releaseMs, DE_ESSER_LIMITS.releaseMs.min, DE_ESSER_LIMITS.releaseMs.max, DE_ESSER_LIMITS.releaseMs.default);
  const attack = 1 - Math.exp(-1 / (Math.max(.0002, attackMs / 1000) * sampleRate));
  const release = 1 - Math.exp(-1 / (Math.max(.02, releaseMs / 1000) * sampleRate));
  const frameLength = Math.max(0, ...output.map(channel => channel.length));
  for (let index = 0; index < frameLength; index++) {
    let detectorLevel = 0;
    for (let channel = 0; channel < output.length; channel++) {
      const sample = finite(source[channel]?.[index]);
      detectorLevel = Math.max(detectorLevel, Math.abs(runBiquad(sample, detectorStates[channel], detector)));
    }
    const detectorSmoothing = detectorLevel > envelope ? attack : release;
    envelope += (detectorLevel - envelope) * detectorSmoothing;
    const levelDb = 20 * Math.log10(Math.max(1e-7, envelope));
    const requested = Math.min(range, Math.max(0, levelDb - threshold) * (1 - 1 / ratio));
    const target = -requested;
    const reductionSmoothing = target < reductionDb ? attack : release;
    reductionDb += (target - reductionDb) * reductionSmoothing;
    reductionDb = Math.max(-range, Math.min(0, reductionDb));
    // Keep the gain envelope sample-continuous while updating biquad
    // coefficients at a bounded 16-sample quantum.
    if (index % 16 === 0) coefficients = peakingCoefficients(frequency, q, bandGainDb + reductionDb, sampleRate);
    for (let channel = 0; channel < output.length; channel++) {
      const sample = finite(source[channel]?.[index]);
      const processed = runBiquad(sample, eqStates[channel], coefficients);
      output[channel][index] = sample + (processed - sample) * mix;
    }
  }
  return { channels: output, reductionDb };
}

export function applyLoudnessLevelerDsp(channels, value = {}, sampleRate = 48000) {
  assertLevelerChannelLayout(channels || []);
  const output = copyChannels(channels);
  const meter = { currentLufs: -120, gainDb: 0, maxGainDb: 0, minGainDb: 0 };
  if (!value?.enabled || finite(value.strength, 1) <= 0 || !output.length) return { channels: output, meter };
  const filters = createKWeightingFilters(sampleRate);
  const detectorStates = output.map(() => filters.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 })));
  let detectorEnergy = 0;
  let gainDb = 0;
  const target = finite(value.targetLufs, -18);
  const gate = finite(value.gateLufs, -50);
  const strength = clamp(value.strength, 0, 1, 1);
  const maxBoost = Math.max(0, finite(value.maxBoostDb, 6));
  const maxCut = Math.min(0, finite(value.maxCutDb, -12));
  const detectorAttack = 1 - Math.exp(-1 / (.05 * sampleRate));
  const detectorRelease = 1 - Math.exp(-1 / (.4 * sampleRate));
  const correctionAttack = 1 - Math.exp(-1 / (Math.max(.02, finite(value.attackMs, 200) / 1000) * sampleRate));
  const correctionRelease = 1 - Math.exp(-1 / (Math.max(.1, finite(value.releaseMs, 1200) / 1000) * sampleRate));
  const frameLength = Math.max(0, ...output.map(channel => channel.length));
  for (let index = 0; index < frameLength; index++) {
    let energy = 0;
    for (let channel = 0; channel < output.length; channel++) {
      let weighted = finite(channels[channel]?.[index]);
      for (const [stage, filter] of filters.entries()) weighted = runBiquad(weighted, detectorStates[channel][stage], filter);
      energy += weighted * weighted;
    }
    const targetEnergy = Math.max(0, energy);
    detectorEnergy += (targetEnergy - detectorEnergy) * (targetEnergy > detectorEnergy ? detectorAttack : detectorRelease);
    const currentLufs = detectorEnergy > 1e-15 ? -0.691 + 10 * Math.log10(detectorEnergy) : -120;
    meter.currentLufs = Number.isFinite(currentLufs) ? currentLufs : -120;
    const desired = meter.currentLufs > gate
      ? Math.max(maxCut, Math.min(maxBoost, (target - meter.currentLufs) * strength))
      : 0;
    gainDb += (desired - gainDb) * (desired < gainDb ? correctionAttack : correctionRelease);
    if (!Number.isFinite(gainDb)) gainDb = 0;
    const gain = dbToLinear(gainDb);
    for (const channel of output) channel[index] *= gain;
    meter.gainDb = gainDb;
    meter.maxGainDb = Math.max(meter.maxGainDb, gainDb);
    meter.minGainDb = Math.min(meter.minGainDb, gainDb);
  }
  return { channels: output, meter };
}

export function applySafetyLimiterDsp(channels, value = {}, sampleRate = 48000) {
  const output = copyChannels(channels);
  if (!value?.enabled || !output.length) return { channels: output, reductionDb: 0, peak: peakOfChannels(output) };
  const threshold = dbToLinear(finite(value.thresholdDb, -1));
  const attack = 1 - Math.exp(-1 / (Math.max(.0002, finite(value.attackMs, 3) / 1000) * sampleRate));
  const release = 1 - Math.exp(-1 / (Math.max(.02, finite(value.releaseMs, 100) / 1000) * sampleRate));
  let gain = 1;
  let reductionDb = 0;
  for (let index = 0; index < Math.max(0, ...output.map(channel => channel.length)); index++) {
    let peak = 0;
    for (const channel of output) peak = Math.max(peak, Math.abs(finite(channel[index])));
    const requestedGain = peak > threshold ? threshold / peak : 1;
    gain += (requestedGain - gain) * (requestedGain < gain ? attack : release);
    // The final clamp is the accident-prevention guarantee; gain smoothing
    // still exposes attack/release behavior without permitting overshoot.
    for (const channel of output) {
      const sample = finite(channel[index]);
      channel[index] = Math.sign(sample) * Math.min(Math.abs(sample * gain), threshold);
    }
    reductionDb = Math.min(reductionDb, 20 * Math.log10(Math.max(1e-8, gain)));
  }
  return { channels: output, reductionDb, peak: peakOfChannels(output) };
}

export function peakOfChannels(channels) {
  let peak = 0;
  for (const channel of channels || []) for (const sample of channel || []) peak = Math.max(peak, Math.abs(finite(sample)));
  return peak;
}

export function processMusicEffectsDsp(channels, {
  sampleRate = 48000,
  normalizationGainDb = 0,
  eq = {},
  deEsser = {},
  leveler = {},
  limiter = {}
} = {}) {
  let current = copyChannels(channels);
  const normalization = dbToLinear(normalizationGainDb);
  current = current.map(channel => Float64Array.from(channel, sample => sample * normalization));
  current = applyEqDsp(current, eq, sampleRate);
  const deEsserResult = applyDeEsserDsp(current, deEsser, sampleRate);
  current = deEsserResult.channels;
  const levelerResult = applyLoudnessLevelerDsp(current, leveler, sampleRate);
  current = levelerResult.channels;
  const effectiveLimiter = leveler?.enabled ? { ...limiter, enabled: true } : limiter;
  const limiterResult = applySafetyLimiterDsp(current, effectiveLimiter, sampleRate);
  return {
    channels: limiterResult.channels,
    deEsserReductionDb: deEsserResult.reductionDb,
    levelerMeter: levelerResult.meter,
    limiterReductionDb: limiterResult.reductionDb,
    peak: limiterResult.peak
  };
}
