import { initializeWorkletMeter, postWorkletMeter } from "./music-meter.js";
import { clampFiniteNumber, DE_ESSER_LIMITS } from "./music-effects-config.js";

/* global AudioWorkletProcessor, registerProcessor, sampleRate */

const UNIT_INTERVAL = Object.freeze({ min: 0, max: 1, default: 0 });
const ENABLED_PARAMETER = Object.freeze({ min: 0, max: 1, default: 1 });

// Optional high-quality path for browsers with AudioWorklet support. The
// manager always has a Web-Audio-node fallback, so a worklet load failure
// cannot stop music playback.
class DynamicDeEsserProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "enabled", defaultValue: 1, minValue: 0, maxValue: 1, automationRate: "k-rate" },
      { name: "frequency", defaultValue: DE_ESSER_LIMITS.frequencyHz.default, minValue: DE_ESSER_LIMITS.frequencyHz.min, maxValue: DE_ESSER_LIMITS.frequencyHz.max, automationRate: "k-rate" },
      { name: "q", defaultValue: DE_ESSER_LIMITS.q.default, minValue: DE_ESSER_LIMITS.q.min, maxValue: DE_ESSER_LIMITS.q.max, automationRate: "k-rate" },
      { name: "bandGainDb", defaultValue: DE_ESSER_LIMITS.bandGainDb.default, minValue: DE_ESSER_LIMITS.bandGainDb.min, maxValue: DE_ESSER_LIMITS.bandGainDb.max, automationRate: "k-rate" },
      { name: "thresholdDb", defaultValue: DE_ESSER_LIMITS.thresholdDb.default, minValue: DE_ESSER_LIMITS.thresholdDb.min, maxValue: DE_ESSER_LIMITS.thresholdDb.max, automationRate: "k-rate" },
      { name: "ratio", defaultValue: DE_ESSER_LIMITS.ratio.default, minValue: DE_ESSER_LIMITS.ratio.min, maxValue: DE_ESSER_LIMITS.ratio.max, automationRate: "k-rate" },
      { name: "rangeDb", defaultValue: DE_ESSER_LIMITS.rangeDb.default, minValue: DE_ESSER_LIMITS.rangeDb.min, maxValue: DE_ESSER_LIMITS.rangeDb.max, automationRate: "k-rate" },
      { name: "attackMs", defaultValue: DE_ESSER_LIMITS.attackMs.default, minValue: DE_ESSER_LIMITS.attackMs.min, maxValue: DE_ESSER_LIMITS.attackMs.max, automationRate: "k-rate" },
      { name: "releaseMs", defaultValue: DE_ESSER_LIMITS.releaseMs.default, minValue: DE_ESSER_LIMITS.releaseMs.min, maxValue: DE_ESSER_LIMITS.releaseMs.max, automationRate: "k-rate" },
      { name: "mix", defaultValue: DE_ESSER_LIMITS.mix.default, minValue: DE_ESSER_LIMITS.mix.min, maxValue: DE_ESSER_LIMITS.mix.max, automationRate: "k-rate" },
      { name: "detectorListen", defaultValue: 0, minValue: 0, maxValue: 1, automationRate: "k-rate" }
    ];
  }

  constructor() {
    super();
    initializeWorkletMeter(this);
    this.detectorState = Array.from({ length: 2 }, () => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
    this.eqState = Array.from({ length: 2 }, () => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
    this.detectorCoefficients = {};
    this.detectorFrequency = NaN;
    this.detectorQ = NaN;
    this.coefficients = {};
    this.detectorEnvelope = 0;
    this.detectorReductionDb = 0;
    this.detectorValues = new Float32Array(2);
    this.frame = 0;
    this.reductionDb = 0;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input?.length || !output?.length) return true;
    const frames = output[0].length;
    // All exposed parameters are k-rate, so reading them once per render
    // quantum avoids repeated array access and envelope-coefficient math.
    const enabled = parameterAt(parameters.enabled, 0, ENABLED_PARAMETER) > 0.5;
    const frequency = parameterAt(parameters.frequency, 0, DE_ESSER_LIMITS.frequencyHz);
    const q = parameterAt(parameters.q, 0, DE_ESSER_LIMITS.q);
    const bandGainDb = parameterAt(parameters.bandGainDb, 0, DE_ESSER_LIMITS.bandGainDb);
    const thresholdDb = parameterAt(parameters.thresholdDb, 0, DE_ESSER_LIMITS.thresholdDb);
    const ratio = parameterAt(parameters.ratio, 0, DE_ESSER_LIMITS.ratio);
    const rangeDb = parameterAt(parameters.rangeDb, 0, DE_ESSER_LIMITS.rangeDb);
    const attackMs = parameterAt(parameters.attackMs, 0, DE_ESSER_LIMITS.attackMs);
    const releaseMs = parameterAt(parameters.releaseMs, 0, DE_ESSER_LIMITS.releaseMs);
    const mix = parameterAt(parameters.mix, 0, DE_ESSER_LIMITS.mix);
    const detectorListen = parameterAt(parameters.detectorListen, 0, UNIT_INTERVAL) > 0.5;
    if (frequency !== this.detectorFrequency || q !== this.detectorQ) {
      setBandpassCoefficients(this.detectorCoefficients, frequency, q);
      this.detectorFrequency = frequency;
      this.detectorQ = q;
    }
    const envelopeAttack = 1 - Math.exp(-1 / (Math.max(0.0002, attackMs / 1000) * sampleRate));
    const envelopeRelease = 1 - Math.exp(-1 / (Math.max(0.02, releaseMs / 1000) * sampleRate));
    let frameReduction = 0;
    for (let index = 0; index < frames; index++) {
      // Analyze all source channels first, then derive one reduction value.
      // This stereo link prevents a loud sibilant on one side from moving the
      // stereo image independently of the other side.
      let detectorLevel = 0;
      const detectorChannels = Math.max(1, input.length);
      for (let channel = 0; channel < detectorChannels; channel++) {
        const source = input[channel] || input[0];
        const raw = Number(source?.[index]);
        const x = Number.isFinite(raw) ? raw : 0;
        this.meterSignal ||= x !== 0;
        const detector = this.detectorState[channel] || this.detectorState[0];
        const detectorSample = runBiquad(x, detector, this.detectorCoefficients);
        this.detectorValues[channel] = detectorSample;
        detectorLevel = Math.max(detectorLevel, Math.abs(detectorSample));
      }
      const smoothing = detectorLevel > this.detectorEnvelope ? envelopeAttack : envelopeRelease;
      this.detectorEnvelope += (detectorLevel - this.detectorEnvelope) * smoothing;
      const levelDb = 20 * Math.log10(Math.max(1e-7, this.detectorEnvelope));
      const over = Math.max(0, levelDb - thresholdDb);
      const requestedReduction = enabled ? Math.min(rangeDb, over * (1 - 1 / ratio)) : 0;
      const targetReduction = -requestedReduction;
      const reductionSmoothing = targetReduction < this.detectorReductionDb ? envelopeAttack : envelopeRelease;
      this.detectorReductionDb += (targetReduction - this.detectorReductionDb) * reductionSmoothing;
      this.detectorReductionDb = Math.max(-rangeDb, Math.min(0, this.detectorReductionDb));
      frameReduction = Math.min(frameReduction, this.detectorReductionDb);

      // The filter coefficients are updated at a bounded rate. The gain
      // envelope remains sample-continuous; a short 16-sample coefficient
      // quantum avoids 48kHz * channel trigonometric recalculation.
      if (index % 16 === 0) setPeakingCoefficients(this.coefficients, frequency, q, bandGainDb + this.detectorReductionDb);
      for (let channel = 0; channel < output.length; channel++) {
        const source = input[channel] || input[0];
        const raw = Number(source?.[index]);
        const x = Number.isFinite(raw) ? raw : 0;
        let processed = x;
        if (enabled) {
          if (!detectorListen) processed = runBiquad(x, this.eqState[channel] || this.eqState[0], this.coefficients);
          else processed = this.detectorValues[channel] || this.detectorValues[0] || 0;
        }
        const mixed = detectorListen ? processed : x + (processed - x) * mix;
        if (output[channel]) output[channel][index] = enabled ? mixed : x;
      }
    }
    this.reductionDb = Number.isFinite(frameReduction) ? frameReduction : 0;
    this.frame += frames;
    const meterInterval = Math.max(256, Math.floor(sampleRate / 20));
    if (this.frame >= meterInterval) {
      this.frame %= meterInterval;
      postWorkletMeter(this, { type: "meter", reductionDb: this.reductionDb });
    }
    return true;
  }
}

function parameterAt(values, index, limits) {
  const raw = values?.length ? values[values.length === 1 ? 0 : index] : limits.default;
  return clampFiniteNumber(raw, limits.min, limits.max, limits.default);
}

function runBiquad(input, state, coefficients) {
  if (!coefficients) return input;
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

function setBandpassCoefficients(target, frequency, q) {
  const safeFrequency = clampFiniteNumber(frequency, DE_ESSER_LIMITS.frequencyHz.min, Math.min(DE_ESSER_LIMITS.frequencyHz.max, sampleRate / 2 - 1), DE_ESSER_LIMITS.frequencyHz.default);
  const safeQ = clampFiniteNumber(q, DE_ESSER_LIMITS.q.min, DE_ESSER_LIMITS.q.max, DE_ESSER_LIMITS.q.default);
  const omega = 2 * Math.PI * safeFrequency / sampleRate;
  const cosine = Math.cos(omega);
  const sine = Math.sin(omega);
  const alpha = sine / (2 * safeQ);
  const a0 = 1 + alpha;
  target.b0 = alpha / a0;
  target.b1 = 0;
  target.b2 = -alpha / a0;
  target.a1 = -2 * cosine / a0;
  target.a2 = (1 - alpha) / a0;
}

function setPeakingCoefficients(target, frequency, q, gainDb) {
  const safeFrequency = clampFiniteNumber(frequency, DE_ESSER_LIMITS.frequencyHz.min, Math.min(DE_ESSER_LIMITS.frequencyHz.max, sampleRate / 2 - 1), DE_ESSER_LIMITS.frequencyHz.default);
  const safeQ = clampFiniteNumber(q, DE_ESSER_LIMITS.q.min, DE_ESSER_LIMITS.q.max, DE_ESSER_LIMITS.q.default);
  const safeGainDb = clampFiniteNumber(
    gainDb,
    DE_ESSER_LIMITS.bandGainDb.min - DE_ESSER_LIMITS.rangeDb.max,
    DE_ESSER_LIMITS.bandGainDb.max,
    DE_ESSER_LIMITS.bandGainDb.default
  );
  const omega = 2 * Math.PI * safeFrequency / sampleRate;
  const cosine = Math.cos(omega);
  const sine = Math.sin(omega);
  const alpha = sine / (2 * safeQ);
  const amplitude = Math.pow(10, safeGainDb / 40);
  const a0 = 1 + alpha / amplitude;
  target.b0 = (1 + alpha * amplitude) / a0;
  target.b1 = -2 * cosine / a0;
  target.b2 = (1 - alpha * amplitude) / a0;
  target.a1 = -2 * cosine / a0;
  target.a2 = (1 - alpha / amplitude) / a0;
}

registerProcessor("yu-dynamic-de-esser", DynamicDeEsserProcessor);

export { DynamicDeEsserProcessor };
