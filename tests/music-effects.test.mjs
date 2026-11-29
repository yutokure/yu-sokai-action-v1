import test from "node:test";
import assert from "node:assert/strict";
import { ModAudioManager3 } from "../src/audio3/audio-manager.js";
import { applyDeEsserDsp } from "../src/audio3/music-effects-dsp.js";
import {
  DE_ESSER_LIMITS,
  clampFiniteNumber,
  EFFECT_PARAMETER_STEPS,
  EQ_FILTER_TYPES,
  EQ_LIMITS,
  GRAPHIC_EQ_FREQUENCIES,
  LEVELER_LIMITS,
  LIMITER_LIMITS,
  MUSIC_EFFECTS_SCHEMA_VERSION,
  NORMALIZATION_LIMITS,
  bandTypeSupportsGain,
  buildEqFrequencyResponse,
  calculateAutoHeadroom,
  calculateDynamicReductionDb,
  calculateEqResponseDb,
  computeTrackNormalizationGainDb,
  createDefaultGraphicEqBands,
  createDefaultMusicEffects,
  eqHasAudibleProcessing,
  finiteNumber,
  normalizeLoudnessSettings,
  normalizeFilterType,
  normalizeMusicEffects,
  resetMusicEffects,
  serializeMusicEffects,
  adjustLogFrequency,
  adjustSteppedValue
} from "../src/audio3/music-effects-config.js";

test("Music Effects defaults provide a neutral 15-band graphic EQ", () => {
  const effects = normalizeMusicEffects();
  assert.equal(effects.effectsVersion, MUSIC_EFFECTS_SCHEMA_VERSION);
  assert.deepEqual(effects.eq.bands.map(band => band.frequencyHz), GRAPHIC_EQ_FREQUENCIES);
  assert.equal(effects.eq.bands.length, 15);
  assert.ok(effects.eq.bands.every(band => band.gainDb === 0 && band.q > 0));
  assert.equal(effects.eq.gains.length, 15);
  assert.equal(effects.eq.graphic.bands.length, 15);
  assert.equal(effects.eq.parametric.bands.length, 16);
  assert.equal(effects.limiter.kneeDb, 0);
  assert.equal(effects.normalization.enabled, false);
  assert.equal(effects.leveler.enabled, false);
  assert.equal(eqHasAudibleProcessing(effects.eq), false);
  assert.ok(buildEqFrequencyResponse(effects.eq, { count: 64 }).values.every(value => value === 0));
  assert.equal(calculateEqResponseDb(effects.eq, 1000), 0);

  const defaults = createDefaultMusicEffects();
  defaults.eq.bands[0].gainDb = 3;
  assert.equal(defaults.eq.graphic.bands[0].gainDb, 3);
  assert.equal(defaults.eq.parametric.bands.length, 16);
  assert.notStrictEqual(defaults.eq.graphic.bands, defaults.eq.parametric.bands);
});

test("EQ bypass and auto headroom are reflected by the same response model", () => {
  const bands = createDefaultGraphicEqBands();
  bands[8].gainDb = 8;
  const effects = normalizeMusicEffects({
    effectsVersion: MUSIC_EFFECTS_SCHEMA_VERSION,
    eq: { enabled: true, autoHeadroom: true, safetyMarginDb: 1, bands }
  });
  assert.equal(eqHasAudibleProcessing(effects.eq), true);
  const headroom = calculateAutoHeadroom(effects.eq);
  assert.ok(headroom.maxBoostDb > 7.8 && headroom.maxBoostDb < 8.2);
  assert.ok(Math.abs(headroom.effectivePreampDb + 9) < 0.2);
  bands[8].gainDb = 24;
  bands[8].q = 18;
  const narrowHeadroom = calculateAutoHeadroom(normalizeMusicEffects({ eq: { enabled: true, autoHeadroom: true, safetyMarginDb: 1, bands } }).eq);
  assert.ok(narrowHeadroom.maxBoostDb > 23.5);
  assert.ok(narrowHeadroom.effectivePreampDb < -24);
  const bypassed = { ...effects.eq, bypass: true };
  assert.equal(eqHasAudibleProcessing(bypassed), false);
  assert.ok(buildEqFrequencyResponse(bypassed, { count: 32 }).values.every(value => value === 0));
  assert.equal(calculateEqResponseDb(bypassed, 1000), 0);
  assert.equal(calculateAutoHeadroom({ ...effects.eq, enabled: false, preampDb: 12 }).effectivePreampDb, 0);
  assert.equal(calculateAutoHeadroom({ ...effects.eq, bypass: true, preampDb: 12 }).effectivePreampDb, 0);
});

test("EQ filter type and parameter normalization are bounded", () => {
  assert.deepEqual(EQ_FILTER_TYPES, ["peaking", "lowshelf", "highshelf", "highpass", "lowpass", "notch"]);
  assert.equal(normalizeFilterType("low-pass"), "lowpass");
  assert.equal(normalizeFilterType("HIGH_SHELF"), "highshelf");
  assert.equal(normalizeFilterType("unknown", "notch"), "notch");
  assert.equal(bandTypeSupportsGain("highpass"), false);
  assert.equal(bandTypeSupportsGain("peaking"), true);

  const effects = normalizeMusicEffects({
    effectsVersion: MUSIC_EFFECTS_SCHEMA_VERSION,
    eq: {
      enabled: true,
      preampDb: 999,
      safetyMarginDb: -10,
      bands: [{ type: "low-pass", frequencyHz: 999999, gainDb: -999, q: 999 }]
    },
    deEsser: {
      enabled: true,
      frequencyHz: 1,
      bandGainDb: 999,
      q: 999,
      thresholdDb: -999,
      ratio: 999,
      rangeDb: 999,
      attackMs: 0,
      releaseMs: 9999,
      mix: 9
    }
  });
  assert.equal(effects.eq.bands.length, 15);
  assert.equal(effects.eq.preampDb, EQ_LIMITS.preampDb.max);
  assert.equal(effects.eq.safetyMarginDb, EQ_LIMITS.safetyMarginDb.min);
  assert.equal(effects.eq.bands[0].type, "lowpass");
  assert.equal(effects.eq.bands[0].frequencyHz, EQ_LIMITS.frequencyHz.max);
  assert.equal(effects.eq.bands[0].gainDb, EQ_LIMITS.gainDb.min);
  assert.equal(effects.eq.bands[0].q, EQ_LIMITS.q.max);
  assert.equal(effects.deEsser.frequencyHz, DE_ESSER_LIMITS.frequencyHz.min);
  assert.equal(effects.deEsser.bandGainDb, DE_ESSER_LIMITS.bandGainDb.max);
  assert.equal(effects.deEsser.q, DE_ESSER_LIMITS.q.max);
  assert.equal(effects.deEsser.thresholdDb, DE_ESSER_LIMITS.thresholdDb.min);
  assert.equal(effects.deEsser.ratio, DE_ESSER_LIMITS.ratio.max);
  assert.equal(effects.deEsser.rangeDb, DE_ESSER_LIMITS.rangeDb.max);
  assert.equal(effects.deEsser.attackMs, DE_ESSER_LIMITS.attackMs.min);
  assert.equal(effects.deEsser.releaseMs, DE_ESSER_LIMITS.releaseMs.max);
  assert.equal(effects.deEsser.mix, DE_ESSER_LIMITS.mix.max);
  const clampedLimiter = normalizeMusicEffects({ limiter: { enabled: true, thresholdDb: -999, ratio: 999, attackMs: 0, releaseMs: 9999 } }).limiter;
  assert.equal(clampedLimiter.thresholdDb, LIMITER_LIMITS.thresholdDb.min);
  assert.equal(clampedLimiter.ratio, LIMITER_LIMITS.ratio.max);
  assert.equal(clampedLimiter.attackMs, LIMITER_LIMITS.attackMs.min);
  assert.equal(clampedLimiter.releaseMs, LIMITER_LIMITS.releaseMs.max);
  assert.equal(clampedLimiter.kneeDb, 0);
  const clampedLoudness = normalizeMusicEffects({
    normalization: { enabled: true, targetLufs: -999, truePeakCeilingDbtp: 99, maxBoostDb: 99 },
    leveler: { enabled: true, targetLufs: 99, attackMs: 0, releaseMs: 99999, maxBoostDb: 99, maxCutDb: -99, gateLufs: 99, strength: 9 }
  });
  assert.equal(clampedLoudness.normalization.targetLufs, NORMALIZATION_LIMITS.targetLufs.min);
  assert.equal(clampedLoudness.normalization.truePeakCeilingDbtp, NORMALIZATION_LIMITS.truePeakCeilingDbtp.max);
  assert.equal(clampedLoudness.normalization.maxBoostDb, NORMALIZATION_LIMITS.maxBoostDb.max);
  assert.equal(clampedLoudness.leveler.targetLufs, LEVELER_LIMITS.targetLufs.max);
  assert.equal(clampedLoudness.leveler.attackMs, LEVELER_LIMITS.attackMs.min);
  assert.equal(clampedLoudness.leveler.releaseMs, LEVELER_LIMITS.releaseMs.max);
  assert.equal(clampedLoudness.leveler.maxCutDb, LEVELER_LIMITS.maxCutDb.min);
  assert.equal(clampedLoudness.leveler.gateLufs, LEVELER_LIMITS.gateLufs.max);
  assert.equal(clampedLoudness.leveler.strength, LEVELER_LIMITS.strength.max);
});

test("parameter controls expose separate fine, normal, coarse, and logarithmic steps", () => {
  assert.equal(adjustSteppedValue(0, 1, "gainDb", "fine", EQ_LIMITS.gainDb), EFFECT_PARAMETER_STEPS.gainDb.fine);
  assert.equal(adjustSteppedValue(0, 1, "gainDb", "normal", EQ_LIMITS.gainDb), EFFECT_PARAMETER_STEPS.gainDb.normal);
  assert.equal(adjustSteppedValue(0, 1, "gainDb", "coarse", EQ_LIMITS.gainDb), EFFECT_PARAMETER_STEPS.gainDb.coarse);
  const fineFrequency = adjustLogFrequency(1000, 1, "fine", EQ_LIMITS.frequencyHz);
  const normalFrequency = adjustLogFrequency(1000, 1, "normal", EQ_LIMITS.frequencyHz);
  const coarseFrequency = adjustLogFrequency(1000, 1, "coarse", EQ_LIMITS.frequencyHz);
  assert.ok(fineFrequency < normalFrequency && normalFrequency < coarseFrequency);
  assert.equal(adjustLogFrequency(20000, 1, "coarse", EQ_LIMITS.frequencyHz), EQ_LIMITS.frequencyHz.max);
});

test("missing or malformed effect settings safely fall back to defaults", () => {
  assert.doesNotThrow(() => normalizeMusicEffects(null));
  assert.doesNotThrow(() => normalizeMusicEffects({ eq: null, deEsser: "bad", limiter: [] }));
  const fallback = normalizeMusicEffects({ eq: null, deEsser: "bad", limiter: [] });
  assert.equal(fallback.eq.bands.length, 15);
  assert.equal(fallback.deEsser.enabled, false);
  assert.equal(fallback.limiter.enabled, false);
  const malformedLegacy = normalizeMusicEffects({ effectsVersion: "unknown", eq: { enabled: true, gains: [2] } });
  assert.equal(malformedLegacy.limiter.enabled, true);
});

test("dynamic de-esser reduction starts at threshold and is capped by range", () => {
  const deEsser = { enabled: true, thresholdDb: -24, ratio: 4, rangeDb: 6 };
  assert.equal(calculateDynamicReductionDb(-25, deEsser), 0);
  assert.equal(calculateDynamicReductionDb(-24, deEsser), 0);
  assert.equal(calculateDynamicReductionDb(0, deEsser), -6);
  assert.equal(calculateDynamicReductionDb(0, { ...deEsser, rangeDb: 24 }), -18);
  assert.equal(calculateDynamicReductionDb(0, { ...deEsser, bypass: true }), 0);
  assert.equal(calculateDynamicReductionDb(0, { ...deEsser, enabled: false }), 0);
});

test("De-Esser numeric primitives preserve valid zero and fall back only for invalid numbers", () => {
  assert.equal(finiteNumber(0, 6), 0);
  assert.equal(clampFiniteNumber(0, 0, 24, 6), 0);
  assert.equal(finiteNumber(NaN, 6), 6);
  assert.equal(finiteNumber(Infinity, 6), 6);
  assert.equal(finiteNumber("0", 6), 6);
  assert.equal(clampFiniteNumber(-1, 0, 24, 6), 0);

  const zero = normalizeMusicEffects({ deEsser: { enabled: true, bandGainDb: 0, rangeDb: 0 } }).deEsser;
  assert.equal(zero.bandGainDb, 0);
  assert.equal(zero.rangeDb, 0);
  const invalid = normalizeMusicEffects({
    deEsser: { enabled: true, bandGainDb: NaN, rangeDb: Infinity, frequencyHz: NaN }
  }).deEsser;
  assert.equal(invalid.bandGainDb, DE_ESSER_LIMITS.bandGainDb.default);
  assert.equal(invalid.rangeDb, DE_ESSER_LIMITS.rangeDb.default);
  assert.equal(invalid.frequencyHz, DE_ESSER_LIMITS.frequencyHz.default);
  assert.equal(calculateDynamicReductionDb(0, { enabled: true, rangeDb: 0 }), 0);
});

test("static de-esser band gain does not alter the independent reduction calculation", () => {
  const active = { enabled: true, thresholdDb: -24, ratio: 4, rangeDb: 6, bandGainDb: -2 };
  assert.equal(calculateDynamicReductionDb(0, active), -6);
  assert.equal(calculateDynamicReductionDb(0, { ...active, bandGainDb: 8 }), -6);
});

function rmsDb(samples, start = 0, end = samples.length) {
  let sum = 0;
  let count = 0;
  for (let index = start; index < end; index++) {
    sum += samples[index] ** 2;
    count += 1;
  }
  return 20 * Math.log10(Math.max(1e-7, Math.sqrt(sum / Math.max(1, count))));
}

function makeToneChannels({ frames = 48000, sampleRate = 48000, frequency = 6500, amplitudes = [.4] } = {}) {
  return amplitudes.map(amplitude => Float32Array.from(
    { length: frames },
    (_, index) => amplitude * Math.sin(2 * Math.PI * frequency * index / sampleRate)
  ));
}

function renderDeEsserProcessor(processor, inputChannels, values) {
  const outputChannels = inputChannels.map(channel => new Float32Array(channel.length));
  const parameterArrays = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, new Float32Array([value])]));
  const blockSize = 128;
  for (let offset = 0; offset < inputChannels[0].length; offset += blockSize) {
    const end = Math.min(inputChannels[0].length, offset + blockSize);
    const inputBlock = inputChannels.map(channel => channel.subarray(offset, end));
    const outputBlock = outputChannels.map(() => new Float32Array(end - offset));
    processor.process([inputBlock], [outputBlock], parameterArrays);
    outputBlock.forEach((channel, index) => outputChannels[index].set(channel, offset));
  }
  return outputChannels;
}

function assertRmsWithinDb(reference, actual, toleranceDb = .01) {
  const differenceDb = rmsDb(actual) - rmsDb(reference);
  assert.ok(Math.abs(differenceDb) <= toleranceDb, `RMS delta ${differenceDb.toFixed(6)} dB exceeds ${toleranceDb} dB`);
}

test("production De-Esser AudioWorklet preserves unity at zero and reports applied reduction", async () => {
  const previousAudioWorkletProcessor = globalThis.AudioWorkletProcessor;
  const previousRegisterProcessor = globalThis.registerProcessor;
  const previousSampleRate = globalThis.sampleRate;
  const registered = new Map();
  globalThis.AudioWorkletProcessor = class {
    constructor() {
      this.port = { messages: [], postMessage(message) { this.messages.push(message); } };
    }
  };
  globalThis.registerProcessor = (name, constructor) => registered.set(name, constructor);
  globalThis.sampleRate = 48000;

  try {
    const { DynamicDeEsserProcessor } = await import("../src/audio3/de-esser-worklet.js?mh01-production-processor");
    assert.equal(registered.get("yu-dynamic-de-esser"), DynamicDeEsserProcessor);
    const parameters = {
      enabled: 1,
      frequency: 6500,
      q: 2.5,
      bandGainDb: 0,
      thresholdDb: -24,
      ratio: 4,
      rangeDb: 6,
      attackMs: 5,
      releaseMs: 120,
      mix: 1,
      detectorListen: 0
    };

    for (const channels of [makeToneChannels(), makeToneChannels({ amplitudes: [.4, .15] })]) {
      const loud = channels.map(channel => Float32Array.from(channel));
      const rangeZero = renderDeEsserProcessor(new DynamicDeEsserProcessor(), loud, { ...parameters, rangeDb: 0 });
      rangeZero.forEach((channel, index) => {
        assert.ok([...channel].every(Number.isFinite), "Range=0 output must remain finite");
        assertRmsWithinDb(loud[index], channel);
      });

      const quiet = makeToneChannels({ frames: 24000, amplitudes: channels.map(() => .001) });
      const quietProcessor = new DynamicDeEsserProcessor();
      const quietOutput = renderDeEsserProcessor(quietProcessor, quiet, parameters);
      quietOutput.forEach((channel, index) => assertRmsWithinDb(quiet[index], channel));
      assert.equal(quietProcessor.reductionDb, 0, "quiet 6.5kHz signal should not trigger reduction");

      const activeProcessor = new DynamicDeEsserProcessor();
      const activeOutput = renderDeEsserProcessor(activeProcessor, loud, parameters);
      const meterMessages = activeProcessor.port.messages.filter(message => message.type === "meter");
      assert.ok(meterMessages.length > 0, "production processor should emit reduction meter data");
      const reportedReductionDb = meterMessages.at(-1).reductionDb;
      assert.ok(reportedReductionDb < -5.5 && reportedReductionDb >= -6.01, `unexpected meter reduction ${reportedReductionDb} dB`);
      for (let channel = 0; channel < activeOutput.length; channel++) {
        assert.ok([...activeOutput[channel]].every(Number.isFinite), "active output must remain finite");
        const measuredAttenuationDb = rmsDb(activeOutput[channel], 24000) - rmsDb(loud[channel], 24000);
        assert.ok(Math.abs(measuredAttenuationDb - reportedReductionDb) <= .25,
          `meter ${reportedReductionDb.toFixed(3)} dB differs from applied ${measuredAttenuationDb.toFixed(3)} dB`);
      }
    }

    const invalidParameters = {
      ...parameters,
      frequency: Infinity,
      q: NaN,
      bandGainDb: NaN,
      thresholdDb: NaN,
      ratio: Infinity,
      rangeDb: Infinity,
      attackMs: NaN,
      releaseMs: Infinity,
      mix: NaN
    };
    const invalidInput = makeToneChannels({ frames: 12000 });
    const invalidOutput = renderDeEsserProcessor(new DynamicDeEsserProcessor(), invalidInput, invalidParameters);
    const defaultOutput = renderDeEsserProcessor(new DynamicDeEsserProcessor(), invalidInput, parameters);
    assertRmsWithinDb(defaultOutput[0], invalidOutput[0], .01);
    assert.ok([...invalidOutput[0]].every(Number.isFinite), "invalid parameters must not produce non-finite output");

    const helperInput = makeToneChannels({ frames: 24000 });
    const helperZeroRange = applyDeEsserDsp(helperInput, { enabled: true, bandGainDb: 0, rangeDb: 0 }, 48000);
    assert.equal(helperZeroRange.reductionDb, 0);
    assertRmsWithinDb(helperInput[0], helperZeroRange.channels[0]);
  } finally {
    if (previousAudioWorkletProcessor === undefined) delete globalThis.AudioWorkletProcessor;
    else globalThis.AudioWorkletProcessor = previousAudioWorkletProcessor;
    if (previousRegisterProcessor === undefined) delete globalThis.registerProcessor;
    else globalThis.registerProcessor = previousRegisterProcessor;
    if (previousSampleRate === undefined) delete globalThis.sampleRate;
    else globalThis.sampleRate = previousSampleRate;
  }
});

test("synthetic 8kHz burst stays neutral below threshold and respects de-esser range", () => {
  const sampleRate = 48000;
  const samples = new Float32Array(sampleRate / 2);
  const burstStart = Math.floor(sampleRate * .2);
  const burstEnd = Math.floor(sampleRate * .3);
  for (let index = 0; index < samples.length; index++) {
    const amplitude = index >= burstStart && index < burstEnd ? 1 : .01;
    samples[index] = amplitude * Math.sin(2 * Math.PI * 8000 * index / sampleRate);
  }
  const quietDb = rmsDb(samples, 0, burstStart);
  const burstDb = rmsDb(samples, burstStart, burstEnd);
  const deEsser = { enabled: true, thresholdDb: -24, ratio: 4, rangeDb: 6 };
  assert.ok(quietDb < deEsser.thresholdDb);
  assert.ok(burstDb > deEsser.thresholdDb);
  assert.equal(calculateDynamicReductionDb(quietDb, deEsser), 0);
  assert.equal(calculateDynamicReductionDb(burstDb, deEsser), -6);
  const processedBurstDb = burstDb + calculateDynamicReductionDb(burstDb, deEsser);
  assert.ok(processedBurstDb < burstDb);
  assert.ok(burstDb - processedBurstDb <= deEsser.rangeDb);
});

test("legacy ten-band settings migrate once and retain their audible intent", () => {
  const migrated = normalizeMusicEffects({
    effectsVersion: 1,
    eq: { enabled: true, preampDb: 20, gains: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    deEsser: { enabled: true, frequencyHz: 12000, thresholdDb: -30, ratio: 8, attackMs: 10, releaseMs: 300 }
  });
  assert.equal(migrated.effectsVersion, 3);
  assert.equal(migrated.eq.bands.length, 15);
  assert.equal(migrated.eq.autoHeadroom, true);
  assert.equal(migrated.eq.preampDb, EQ_LIMITS.preampDb.max);
  assert.deepEqual(migrated.eq.bands.map(band => band.gainDb), [0, 1, 2, 3, 0, 4, 5, 0, 6, 0, 7, 8, 0, 9, 10]);
  assert.equal(migrated.eq.bands[14].gainDb, 10);
  assert.equal(migrated.deEsser.bandGainDb, 0);
  assert.equal(migrated.deEsser.q, 2.5);
  assert.equal(migrated.deEsser.rangeDb, 6);
  assert.equal(migrated.deEsser.mix, 1);
  assert.equal(migrated.limiter.enabled, true);

  const intermediate = normalizeMusicEffects({
    effectsVersion: 2,
    eq: { enabled: true, gains: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }
  });
  assert.deepEqual(intermediate.eq.bands.map(band => band.gainDb), [0, 0, 1, 2, 0, 3, 4, 0, 5, 0, 6, 7, 0, 8, 9]);
  assert.equal(intermediate.eq.autoHeadroom, true);
});

test("v3 persistence is canonical, reload-safe, and repairs independent band surfaces", () => {
  const raw = {
    effectsVersion: 2,
    eq: {
      enabled: true,
      mode: "graphic",
      bands: [{ id: "bass", enabled: true, type: "lowshelf", frequencyHz: 80, gainDb: 4, q: 0.8 }]
    },
    deEsser: { enabled: true, frequencyHz: 7000, bandGainDb: -2, q: 3, rangeDb: 9, mix: .75 },
    limiter: { enabled: true, thresholdDb: -2 }
  };
  const normalized = normalizeMusicEffects(raw);
  const serialized = serializeMusicEffects(normalized);
  assert.equal(serialized.effectsVersion, 3);
  assert.equal("gains" in serialized.eq, false);
  assert.equal("bands" in serialized.eq, false);
  assert.equal(serialized.eq.graphic.bands.length, 15);
  assert.equal(serialized.eq.graphic.bands[3].gainDb, 4);
  assert.equal(serialized.eq.parametric.bands.length, 16);
  assert.notEqual(serialized.eq.graphic.bands[3].gainDb, serialized.eq.parametric.bands[3].gainDb);
  assert.deepEqual(serializeMusicEffects(serialized), serialized);
  assert.deepEqual(normalizeMusicEffects(serialized), normalized);

  const sixteenBands = [...createDefaultGraphicEqBands(), { ...createDefaultGraphicEqBands()[0], id: "band-16", frequencyHz: 18000 }];
  assert.equal(normalizeMusicEffects({ effectsVersion: 2, eq: { mode: "graphic", bands: sixteenBands } }).eq.bands.length, 15);
  assert.equal(normalizeMusicEffects({ effectsVersion: 2, eq: { mode: "parametric", bands: sixteenBands } }).eq.bands.length, 16);
});

test("reset scopes return neutral, versioned effect values", () => {
  const all = resetMusicEffects();
  assert.equal(all.effectsVersion, 3);
  assert.equal(all.eq.bands.length, 15);
  assert.equal(all.eq.enabled, false);
  assert.equal(resetMusicEffects("eq").bands.length, 15);
  assert.equal(resetMusicEffects("deEsser").enabled, false);
  assert.equal(resetMusicEffects("limiter").enabled, false);
  assert.equal(resetMusicEffects("normalization").enabled, false);
  assert.equal(resetMusicEffects("leveler").enabled, false);
});

test("normalization gain obeys loudness target, true-peak ceiling, max boost, and silence safety", () => {
  const settings = normalizeLoudnessSettings({
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  }).normalization;
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -24, truePeakDbtp: -12, isSilent: false }, { ...settings, enabled: false }), 0);
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -30, truePeakDbtp: -20, isSilent: false }, settings), 12);
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -16, truePeakDbtp: -1, isSilent: false }, settings), -2);
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -30, truePeakDbtp: -0.25, isSilent: false }, settings), -0.75);
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -30, truePeakDbtp: -20, isSilent: true }, settings), 0);
  assert.equal(computeTrackNormalizationGainDb({ integratedLufs: -30, truePeakDbtp: NaN, isSilent: false }, settings), 0);
  assert.equal(computeTrackNormalizationGainDb({ status: "ERROR", integratedLufs: -30, truePeakDbtp: -20, isSilent: false }, settings), 0);
});

class FakeAudioParam {
  constructor(value = 0) {
    this.value = value;
    this.events = [];
  }

  cancelScheduledValues() {}
  setValueAtTime(value) { this.value = value; this.events.push(["set", value]); }
  setTargetAtTime(value) { this.value = value; this.events.push(["target", value]); }
  linearRampToValueAtTime(value) { this.value = value; this.events.push(["ramp", value]); }
}

class FakeAudioNode {
  constructor(context, kind) {
    this.context = context;
    this.kind = kind;
    this.connections = [];
    this.disconnected = false;
    this.gain = new FakeAudioParam(1);
    this.frequency = new FakeAudioParam(1000);
    this.Q = new FakeAudioParam(1);
    this.threshold = new FakeAudioParam(-24);
    this.knee = new FakeAudioParam(0);
    this.ratio = new FakeAudioParam(4);
    this.attack = new FakeAudioParam(.005);
    this.release = new FakeAudioParam(.12);
    this.delayTime = new FakeAudioParam(.005);
    this.curve = null;
    this.oversample = "none";
    this.reduction = 0;
    this.type = kind === "BiquadFilter" ? "peaking" : kind;
  }

  connect(target) {
    if (!target) throw new Error("missing target");
    this.connections.push(target);
    return target;
  }

  disconnect(target = null) {
    this.disconnected = true;
    if (target) this.connections = this.connections.filter(value => value !== target);
    else this.connections.length = 0;
  }

  addEventListener() {}
  removeEventListener() {}
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = "running";
    this.nodes = [];
    this.workletModules = [];
    this.audioWorklet = {
      addModule: async url => { this.workletModules.push(String(url)); }
    };
    this.destination = new FakeAudioNode(this, "Destination");
  }

  node(kind) {
    const value = new FakeAudioNode(this, kind);
    this.nodes.push(value);
    return value;
  }

  createGain() { return this.node("Gain"); }
  createDelay() { return this.node("Delay"); }
  createWaveShaper() { return this.node("WaveShaper"); }
  createBiquadFilter() { return this.node("BiquadFilter"); }
  createDynamicsCompressor() { return this.node("DynamicsCompressor"); }
  createMediaElementSource() { return this.node("MediaElementSource"); }
  createStereoPanner() { return this.node("StereoPanner"); }
  createBufferSource() { return this.node("BufferSource"); }
  addEventListener() {}
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
  async close() { this.state = "closed"; }
}

class FakeAudioWorkletNode extends FakeAudioNode {
  constructor(context, name) {
    super(context, "AudioWorkletNode");
    this.name = name;
    this.parameters = new Map([
      ["enabled", new FakeAudioParam(1)],
      ["ceiling", new FakeAudioParam(.891250938)],
      ["frequency", new FakeAudioParam(6500)],
      ["q", new FakeAudioParam(2.5)],
      ["bandGainDb", new FakeAudioParam(0)],
      ["thresholdDb", new FakeAudioParam(-24)],
      ["ratio", new FakeAudioParam(4)],
      ["rangeDb", new FakeAudioParam(6)],
      ["attackMs", new FakeAudioParam(5)],
      ["releaseMs", new FakeAudioParam(120)],
      ["mix", new FakeAudioParam(1)],
      ["detectorListen", new FakeAudioParam(0)]
    ]);
    this.port = { closed: false, onmessage: null, close: () => { this.port.closed = true; } };
  }
}

class FakeMediaElement extends EventTarget {
  constructor() {
    super();
    this.paused = true;
    this.currentTime = 0;
    this.duration = 10;
    this._src = "";
  }

  set src(value) {
    this._src = String(value);
    queueMicrotask(() => this.dispatchEvent(new Event("loadstart")));
  }

  get src() { return this._src; }
  play() {
    this.paused = false;
    this.dispatchEvent(new Event("playing"));
    return Promise.resolve();
  }
  pause() { this.paused = true; }
  removeAttribute(name) { if (name === "src") this._src = ""; }
  load() {}
}

test("AudioManager exposes media loading phases for opt-in performance diagnostics", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudio = globalThis.Audio;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.Audio = FakeMediaElement;
  const manager = new ModAudioManager3();
  const events = [];
  try {
    await manager.play("yu-music://localhost/track/test/song", { bus: "user-music", onEvent: event => events.push(event) });
    assert.equal(events[0], "Audio element created");
    assert.ok(events.indexOf("src assigned") < events.indexOf("loadstart"));
    assert.ok(events.indexOf("src assigned") < events.indexOf("element.play() called"));
    assert.ok(events.indexOf("element.play() called") < events.indexOf("playing"));
    assert.ok(events.indexOf("playing") < events.indexOf("element.play() resolved"));
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("AudioManager applies the configured fade-in and fade-out ramps", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudio = globalThis.Audio;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.Audio = FakeMediaElement;
  const manager = new ModAudioManager3();
  try {
    const handle = await manager.play("memory:fade", { bus: "user-music", fadeIn: .05, fadeOut: .05 });
    assert.deepEqual(handle.gain.gain.events[0], ["ramp", 1]);
    await manager.stop(handle);
    assert.deepEqual(handle.gain.gain.events.at(-1), ["ramp", 0]);
    assert.equal(handle.disposed, true);
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("AudioManager applies live Normalization gain on its dedicated node without restarting media", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudio = globalThis.Audio;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.Audio = FakeMediaElement;
  const manager = new ModAudioManager3();
  try {
    const handle = await manager.play("memory:normalization", {
      bus: "user-music",
      volume: .4,
      trackNormalizationGainDb: 0
    });
    const element = handle.element;
    const playsBefore = element.playCalls || 0;
    manager.setTrackNormalizationGain(handle, 6);
    assert.equal(handle.trackNormalizationGainDb, 6);
    assert.deepEqual(handle.normalizationGain.gain.events.at(-1), ["ramp", Math.pow(10, 6 / 20)]);
    assert.equal(handle.element, element);
    assert.equal(element.playCalls || 0, playsBefore);
    assert.equal(handle.disposed, false);
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("AudioManager production graph keeps one shared final guard after effect branch mixing", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudioWorkletNode = globalThis.AudioWorkletNode;
  globalThis.AudioContext = FakeAudioContext;
  delete globalThis.AudioWorkletNode;
  const manager = new ModAudioManager3();
  try {
    manager.ensureContext();
    const input = manager.buses.get("user-music");
    const initial = manager.musicGraph;
    const pipeline = manager.musicOutputPipeline;
    assert.ok(initial);
    assert.equal(initial.bypassed, true);
    assert.deepEqual(input.connections, [initial.preamp]);
    assert.equal(pipeline.fallbackDelay.delayTime.value, .005);
    assert.deepEqual(pipeline.fallbackDelay.connections, [pipeline.fallbackGain]);
    assert.deepEqual(pipeline.limiterStageSum.connections, [pipeline.guard]);
    assert.deepEqual(pipeline.guard.connections, [pipeline.userVolume]);
    assert.deepEqual(pipeline.userVolume.connections, [manager.master]);
    assert.equal(pipeline.guard.curve, null);
    assert.equal(manager.metrics().limiterCapability.status, "bypassed");

    const eqEffects = createDefaultMusicEffects();
    eqEffects.eq.enabled = true;
    eqEffects.eq.graphic.bands[8].gainDb = 8;
    manager.configureUserMusicEffects(eqEffects);
    const eqGraph = manager.musicGraph;
    assert.equal(eqGraph.eqFilters.length, 15);
    assert.equal(eqGraph.eqFilters.filter(row => row.filter.gain.value === 0).length, 14);
    assert.deepEqual(eqGraph.outputGain.connections, [pipeline.mixer]);
    const oldEqNodes = [...eqGraph.nodes];
    manager.configureUserMusicEffects({
      ...eqEffects,
      eq: {
        ...eqEffects.eq,
        graphic: { ...eqEffects.eq.graphic, bands: eqEffects.eq.graphic.bands.map((band, index) => index === 8 ? { ...band, gainDb: 5 } : band) }
      }
    });
    assert.equal(manager.musicGraph, eqGraph);
    assert.equal(eqGraph.eqFilters[8].filter.gain.value, 5);
    manager.setBusGain("user-music", .25);
    assert.equal(input.gain.value, 1);
    assert.equal(pipeline.userVolume.gain.value, .25);

    manager.configureUserMusicEffects(createDefaultMusicEffects());
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.ok(oldEqNodes.every(node => node.disconnected));
    assert.equal(manager.musicGraphs.size, 1);
    assert.deepEqual(input.connections, [manager.musicGraph.preamp]);
    assert.equal(pipeline.guard.curve, null);
    assert.equal(pipeline.fallbackDelay.delayTime.value, .005);

    const deEsserEffects = createDefaultMusicEffects();
    deEsserEffects.deEsser.enabled = true;
    manager.configureUserMusicEffects(deEsserEffects);
    const deEsserGraph = manager.musicGraph;
    assert.equal(deEsserGraph.deEsser.kind, "fallback-static-band");
    assert.equal(deEsserGraph.deEsser.directDry.gain.value, 1);
    assert.equal(deEsserGraph.deEsser.effectWet.gain.value, 1);
    manager.configureUserMusicEffects({ ...deEsserEffects, deEsser: { ...deEsserEffects.deEsser, bypass: true } });
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.ok(deEsserGraph.nodes.every(node => node.disconnected));
    assert.equal(manager.musicGraphs.size, 1);
    assert.deepEqual(input.connections, [manager.musicGraph.preamp]);

    const limiterEffects = createDefaultMusicEffects();
    limiterEffects.limiter.enabled = true;
    manager.configureUserMusicEffects(limiterEffects);
    assert.ok(manager.musicGraph.limiter);
    assert.equal(manager.musicGraph.limiter.ratio.value, 20);
    assert.equal(pipeline.guard.curve.length, 4097);
    assert.equal(pipeline.guard.oversample, "none");
    const ceiling = Math.pow(10, limiterEffects.limiter.thresholdDb / 20);
    assert.ok(Math.max(...pipeline.guard.curve) <= ceiling + 1e-7);
    assert.equal(manager.metrics().limiterCapability.status, "fallback-guarded");
    await manager.context.suspend();
    assert.equal(await manager.unlock(), true);
    assert.equal(manager.metrics().contextState, "running");
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudioWorkletNode === undefined) delete globalThis.AudioWorkletNode;
    else globalThis.AudioWorkletNode = previousAudioWorkletNode;
  }
});

test("AudioManager production branch keeps Leveler and compressor before its shared protected output", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudioWorkletNode = globalThis.AudioWorkletNode;
  globalThis.AudioContext = FakeAudioContext;
  delete globalThis.AudioWorkletNode;
  const manager = new ModAudioManager3();
  try {
    manager.ensureContext();
    const effects = createDefaultMusicEffects();
    effects.leveler.enabled = true;
    effects.limiter.enabled = true;
    manager.configureUserMusicEffects(effects);
    const graph = manager.musicGraph;
    const pipeline = manager.musicOutputPipeline;
    assert.equal(graph.leveler.kind, "fallback-bypass-leveler");
    assert.ok(graph.nodes.indexOf(graph.leveler.passThrough) < graph.nodes.indexOf(graph.limiter));
    assert.equal(graph.limiter.ratio.value, 20);
    assert.equal(pipeline.guard.curve.length, 4097);
    assert.ok(graph.nodes.includes(graph.outputGain));
    assert.deepEqual(graph.outputGain.connections, [pipeline.mixer]);
    const lastThreshold = graph.limiter.threshold.value;
    assert.ok(Number.isFinite(lastThreshold));

    for (let cycle = 0; cycle < 8; cycle++) {
      const previous = manager.musicGraph;
      const changed = createDefaultMusicEffects();
      changed.leveler.enabled = true;
      changed.limiter.enabled = true;
      changed.eq.enabled = cycle % 2 === 0;
      manager.configureUserMusicEffects(changed);
      await new Promise(resolve => setTimeout(resolve, 25));
      assert.ok(previous.retired);
      assert.equal(manager.musicGraphs.size, 1);
      assert.deepEqual(manager.buses.get("user-music").connections, [manager.musicGraph.preamp]);
      assert.equal(manager.musicOutputPipeline.guard.curve.length, 4097);
    }
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudioWorkletNode === undefined) delete globalThis.AudioWorkletNode;
    else globalThis.AudioWorkletNode = previousAudioWorkletNode;
  }
});

test("AudioManager upgrades the fallback to AudioWorklet and closes it on rebuild", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudioWorkletNode = globalThis.AudioWorkletNode;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.AudioWorkletNode = FakeAudioWorkletNode;
  const manager = new ModAudioManager3();
  try {
    manager.ensureContext();
    const effects = createDefaultMusicEffects();
    effects.deEsser.enabled = true;
    effects.deEsser.bandGainDb = 0;
    effects.deEsser.rangeDb = 0;
    manager.configureUserMusicEffects(effects);
    await manager.ensureDeEsserWorklet();
    assert.equal(manager.deEsserWorkletReady, true);
    await manager.ensureMusicLimiterWorklet();
    assert.equal(manager.context.workletModules.length, 2);
    assert.equal(manager.musicGraph.deEsser.kind, "worklet-dynamic-eq");
    assert.equal(manager.musicGraph.worklet.parameters.get("bandGainDb").value, 0);
    assert.equal(manager.musicGraph.worklet.parameters.get("rangeDb").value, 0);
    const worklet = manager.musicGraph.worklet;
    manager.configureUserMusicEffects(createDefaultMusicEffects());
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(manager.musicGraphs.size, 1);
    assert.notEqual(manager.musicGraph, null);
    assert.equal(worklet.port.closed, true);
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudioWorkletNode === undefined) delete globalThis.AudioWorkletNode;
    else globalThis.AudioWorkletNode = previousAudioWorkletNode;
  }
});

test("AudioManager production limiter fences processorerror and stale graph callbacks while keeping the guard", async () => {
  const previousAudioContext = globalThis.AudioContext;
  const previousAudioWorkletNode = globalThis.AudioWorkletNode;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.AudioWorkletNode = FakeAudioWorkletNode;
  const manager = new ModAudioManager3();
  try {
    manager.ensureContext();
    await manager.ensureMusicLimiterWorklet();
    const effects = createDefaultMusicEffects();
    effects.limiter.enabled = true;
    manager.configureUserMusicEffects(effects);
    const pipeline = manager.musicOutputPipeline;
    const failedNode = pipeline.limiterNode;
    const contextGeneration = manager.musicContextGeneration;
    const pipelineGeneration = pipeline.generation;
    assert.equal(manager.limiterCapability.status, "primary-active");
    assert.equal(pipeline.guard.curve.length, 4097);
    assert.equal(failedNode.parameters.get("enabled").value, 1);
    assert.equal(failedNode.parameters.get("ceiling").value, Math.pow(10, effects.limiter.thresholdDb / 20));

    manager.musicLimiterReductionDb = -8;
    assert.equal(manager.handleMusicLimiterProcessorError(failedNode, pipeline, contextGeneration, pipelineGeneration), true);
    assert.equal(manager.musicLimiterReductionDb, 0);
    assert.equal(manager.limiterCapability.status, "fallback-guarded");
    assert.equal(manager.limiterCapability.reason, "processorerror");
    assert.equal(pipeline.guard.curve.length, 4097);
    assert.equal(pipeline.fallbackGain.gain.value, 1);
    assert.equal(manager.handleMusicLimiterProcessorError(failedNode, pipeline, contextGeneration, pipelineGeneration), false);

    assert.equal(await manager.retryMusicLimiterWorklet(), true);
    const replacement = pipeline.limiterNode;
    assert.ok(replacement);
    assert.notEqual(replacement, failedNode);
    assert.equal(manager.limiterCapability.status, "primary-active");
    assert.equal(manager.handleMusicLimiterProcessorError(failedNode, pipeline, contextGeneration, pipelineGeneration), false);
    assert.equal(manager.limiterCapability.status, "primary-active");
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(pipeline.guard.curve.length, 4097);
    assert.equal(manager.musicGraphs.size, 1);
  } finally {
    await manager.dispose();
    if (previousAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousAudioContext;
    if (previousAudioWorkletNode === undefined) delete globalThis.AudioWorkletNode;
    else globalThis.AudioWorkletNode = previousAudioWorkletNode;
  }
});
