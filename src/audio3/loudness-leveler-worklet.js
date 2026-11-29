import { initializeWorkletMeter, postWorkletMeter } from "./music-meter.js";
import { LEVELER_LIMITS } from "./music-effects-config.js";

/* global AudioWorkletProcessor, registerProcessor, sampleRate */

const SILENCE_DB = -120;
const K_WEIGHTING_48K = [
  { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 },
  { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.990072250366621 }
];

function rbjHighpass(rate, frequency, q) {
  const omega = 2 * Math.PI * frequency / rate;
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

function rbjHighShelf(rate, frequency, gainDb, slope = 1) {
  const amplitude = Math.pow(10, gainDb / 40);
  const omega = 2 * Math.PI * frequency / rate;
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

function createKWeightingFilters(rate) {
  if (Math.abs(rate - 48000) < 0.5) return K_WEIGHTING_48K;
  return [
    rbjHighShelf(rate, 1681.974, 4, 1),
    rbjHighpass(rate, 38.1358, 0.5)
  ];
}

function valueAt(values, index, fallback = 0) {
  if (!values?.length) return fallback;
  const value = Number(values.length === 1 ? values[0] : values[index]);
  return Number.isFinite(value) ? value : fallback;
}

function runBiquad(input, state, coefficient) {
  const output = coefficient.b0 * input
    + coefficient.b1 * state.x1
    + coefficient.b2 * state.x2
    - coefficient.a1 * state.y1
    - coefficient.a2 * state.y2;
  state.x2 = state.x1;
  state.x1 = input;
  state.y2 = state.y1;
  state.y1 = Number.isFinite(output) ? output : 0;
  return state.y1;
}

function clamp(value, minimum, maximum, fallback = minimum) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

function smoothing(timeMs, fallbackMs) {
  const seconds = Math.max(0.001, clamp(timeMs, 1, 10000, fallbackMs) / 1000);
  return 1 - Math.exp(-1 / (seconds * sampleRate));
}

class LoudnessLevelerProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "enabled", defaultValue: 0, minValue: 0, maxValue: 1, automationRate: "k-rate" },
      { name: "targetLufs", defaultValue: LEVELER_LIMITS.targetLufs.default, minValue: LEVELER_LIMITS.targetLufs.min, maxValue: LEVELER_LIMITS.targetLufs.max, automationRate: "k-rate" },
      { name: "attackMs", defaultValue: LEVELER_LIMITS.attackMs.default, minValue: LEVELER_LIMITS.attackMs.min, maxValue: LEVELER_LIMITS.attackMs.max, automationRate: "k-rate" },
      { name: "releaseMs", defaultValue: LEVELER_LIMITS.releaseMs.default, minValue: LEVELER_LIMITS.releaseMs.min, maxValue: LEVELER_LIMITS.releaseMs.max, automationRate: "k-rate" },
      { name: "maxBoostDb", defaultValue: LEVELER_LIMITS.maxBoostDb.default, minValue: LEVELER_LIMITS.maxBoostDb.min, maxValue: LEVELER_LIMITS.maxBoostDb.max, automationRate: "k-rate" },
      { name: "maxCutDb", defaultValue: LEVELER_LIMITS.maxCutDb.default, minValue: LEVELER_LIMITS.maxCutDb.min, maxValue: LEVELER_LIMITS.maxCutDb.max, automationRate: "k-rate" },
      { name: "gateLufs", defaultValue: LEVELER_LIMITS.gateLufs.default, minValue: LEVELER_LIMITS.gateLufs.min, maxValue: LEVELER_LIMITS.gateLufs.max, automationRate: "k-rate" },
      { name: "strength", defaultValue: LEVELER_LIMITS.strength.default, minValue: LEVELER_LIMITS.strength.min, maxValue: LEVELER_LIMITS.strength.max, automationRate: "k-rate" }
    ];
  }

  constructor() {
    super();
    initializeWorkletMeter(this);
    this.kWeightingFilters = createKWeightingFilters(sampleRate);
    this.detectorStates = [];
    this.detectorEnergy = 0;
    this.gainDb = 0;
    this.currentLufs = SILENCE_DB;
    this.frame = 0;
    this.unsupportedLayoutReported = false;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input?.length || !output?.length) return true;
    const enabled = valueAt(parameters.enabled, 0) > 0.5;
    const target = clamp(valueAt(parameters.targetLufs, 0), LEVELER_LIMITS.targetLufs.min, LEVELER_LIMITS.targetLufs.max, LEVELER_LIMITS.targetLufs.default);
    const attackMs = clamp(valueAt(parameters.attackMs, 0), LEVELER_LIMITS.attackMs.min, LEVELER_LIMITS.attackMs.max, LEVELER_LIMITS.attackMs.default);
    const releaseMs = clamp(valueAt(parameters.releaseMs, 0), LEVELER_LIMITS.releaseMs.min, LEVELER_LIMITS.releaseMs.max, LEVELER_LIMITS.releaseMs.default);
    const maxBoost = clamp(valueAt(parameters.maxBoostDb, 0), LEVELER_LIMITS.maxBoostDb.min, LEVELER_LIMITS.maxBoostDb.max, LEVELER_LIMITS.maxBoostDb.default);
    const maxCut = clamp(valueAt(parameters.maxCutDb, 0), LEVELER_LIMITS.maxCutDb.min, LEVELER_LIMITS.maxCutDb.max, LEVELER_LIMITS.maxCutDb.default);
    const gate = clamp(valueAt(parameters.gateLufs, 0), LEVELER_LIMITS.gateLufs.min, LEVELER_LIMITS.gateLufs.max, LEVELER_LIMITS.gateLufs.default);
    const strength = clamp(valueAt(parameters.strength, 0), LEVELER_LIMITS.strength.min, LEVELER_LIMITS.strength.max, LEVELER_LIMITS.strength.default);
    const channelCount = Math.max(1, input.length);
    if (channelCount > 2) {
      this.gainDb = 0;
      this.currentLufs = SILENCE_DB;
      if (!this.unsupportedLayoutReported) {
        this.unsupportedLayoutReported = true;
        postWorkletMeter(this, {
          type: "error",
          code: "music-leveler-unsupported-layout",
          channelCount,
          supportedLayouts: ["mono", "stereo"]
        });
      }
      for (let channel = 0; channel < output.length; channel++) {
        const source = input[channel] || input[0];
        for (let index = 0; index < output[channel].length; index++) {
          const raw = Number(source?.[index]);
          output[channel][index] = Number.isFinite(raw) ? raw : 0;
        }
      }
      return true;
    }
    this.unsupportedLayoutReported = false;
    while (this.detectorStates.length < channelCount) {
      this.detectorStates.push(this.kWeightingFilters.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 })));
    }
    const detectorAttack = smoothing(50, 50);
    const detectorRelease = smoothing(400, 400);
    const correctionAttack = smoothing(attackMs, LEVELER_LIMITS.attackMs.default);
    const correctionRelease = smoothing(releaseMs, LEVELER_LIMITS.releaseMs.default);
    const frameLength = output[0].length;
    for (let index = 0; index < frameLength; index++) {
      let energy = 0;
      for (let channel = 0; channel < channelCount; channel++) {
        const source = input[channel] || input[0];
        const raw = Number(source?.[index]);
        let weighted = Number.isFinite(raw) ? raw : 0;
        this.meterSignal ||= weighted !== 0;
        const states = this.detectorStates[channel];
        for (let stage = 0; stage < this.kWeightingFilters.length; stage++) weighted = runBiquad(weighted, states[stage], this.kWeightingFilters[stage]);
        const squared = weighted * weighted;
        if (Number.isFinite(squared)) energy += squared;
      }
      const targetEnergy = Math.max(0, energy);
      const smoothingCoefficient = targetEnergy > this.detectorEnergy ? detectorAttack : detectorRelease;
      this.detectorEnergy += (targetEnergy - this.detectorEnergy) * smoothingCoefficient;
      const level = this.detectorEnergy > 1e-15
        ? Math.max(SILENCE_DB, -0.691 + 10 * Math.log10(this.detectorEnergy))
        : SILENCE_DB;
      this.currentLufs = Number.isFinite(level) ? level : SILENCE_DB;
      let desiredGain = 0;
      // Gate first: a quiet/noise-floor input can only return to unity. It is
      // never allowed to request maxBoost from -Infinity.
      if (enabled && strength > 0 && this.currentLufs > gate) {
        desiredGain = Math.max(maxCut, Math.min(maxBoost, (target - this.currentLufs) * strength));
      }
      const gainCoefficient = desiredGain < this.gainDb ? correctionAttack : correctionRelease;
      this.gainDb += (desiredGain - this.gainDb) * gainCoefficient;
      if (!Number.isFinite(this.gainDb)) this.gainDb = 0;
      if (!enabled || strength <= 0) this.gainDb = 0;
      const gain = Math.exp(this.gainDb * Math.LN10 / 20);
      for (let channel = 0; channel < output.length; channel++) {
        const source = input[channel] || input[0];
        const raw = Number(source?.[index]);
        const sample = Number.isFinite(raw) ? raw : 0;
        output[channel][index] = enabled && strength > 0 ? sample * gain : sample;
      }
    }
    this.frame += frameLength;
    const meterInterval = Math.max(128, Math.floor(sampleRate / 15));
    if (this.frame >= meterInterval) {
      this.frame %= meterInterval;
      postWorkletMeter(this, { type: "meter", currentLufs: this.currentLufs, gainDb: this.gainDb });
    }
    return true;
  }
}

registerProcessor("yu-loudness-leveler", LoudnessLevelerProcessor);
