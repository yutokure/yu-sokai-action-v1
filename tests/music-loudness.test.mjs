import test from "node:test";
import assert from "node:assert/strict";
import {
  LOUDNESS_ANALYSIS_ALGORITHM,
  LOUDNESS_ANALYSIS_VERSION,
  LOUDNESS_CHANNEL_WEIGHTING,
  LOUDNESS_MOMENTARY_WINDOW_SECONDS,
  LOUDNESS_SHORT_TERM_WINDOW_SECONDS,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES,
  LOUDNESS_SILENCE_FLOOR_DB,
  analyzeChannelsForTest,
  computeTruePeakDbtp,
  isLoudnessAnalysisFresh
} from "../src/audio3/loudness-analyzer.js";
import {
  applyEqDsp,
  applyDeEsserDsp,
  applyLoudnessLevelerDsp,
  applySafetyLimiterDsp,
  peakOfChannels,
  processMusicEffectsDsp
} from "../src/audio3/music-effects-dsp.js";
import {
  createDefaultGraphicEqBands,
  normalizeMusicEffects
} from "../src/audio3/music-effects-config.js";

function sine(length, sampleRate, frequency, amplitude) {
  return Float32Array.from({ length }, (_, index) => amplitude * Math.sin(2 * Math.PI * frequency * index / sampleRate));
}

function rms(channel) {
  let sum = 0;
  for (const sample of channel) sum += sample * sample;
  return Math.sqrt(sum / Math.max(1, channel.length));
}

function independentReferenceTruePeak16x64(samples, { startFrame = 0, endFrame = samples.length } = {}) {
  const oversample = 16;
  const halfWidth = 64;
  const taps = halfWidth * 2 + 1;
  const phaseWeights = Array.from({ length: oversample }, (_, phase) => {
    if (phase === 0) return null;
    const fraction = phase / oversample;
    const weights = new Float64Array(taps);
    let normalization = 0;
    for (let tap = 0; tap < taps; tap++) {
      const distance = tap - halfWidth - fraction;
      const absolute = Math.abs(distance);
      const sinc = absolute < 1e-12 ? 1 : Math.sin(Math.PI * distance) / (Math.PI * distance);
      const window = absolute <= halfWidth ? .5 + .5 * Math.cos(Math.PI * absolute / halfWidth) : 0;
      weights[tap] = sinc * window;
      normalization += weights[tap];
    }
    for (let tap = 0; tap < taps; tap++) weights[tap] /= normalization;
    return weights;
  });
  let peak = 0;
  for (let frame = startFrame; frame < endFrame; frame++) {
    peak = Math.max(peak, Math.abs(Number(samples[frame]) || 0));
    for (let phase = 1; phase < oversample; phase++) {
      const weights = phaseWeights[phase];
      let sample = 0;
      for (let tap = 0; tap < taps; tap++) {
        const sourceIndex = frame + tap - halfWidth;
        if (sourceIndex >= 0 && sourceIndex < samples.length) sample += (Number(samples[sourceIndex]) || 0) * weights[tap];
      }
      peak = Math.max(peak, Math.abs(sample));
    }
  }
  return peak > 0 ? 20 * Math.log10(peak) : LOUDNESS_SILENCE_FLOOR_DB;
}

test("EQ waveform DSP has unity bypass/flat paths and measured filter response", () => {
  const sampleRate = 48000;
  const source = sine(sampleRate, sampleRate, 1000, .25);
  const bypass = applyEqDsp([source], { enabled: false }, sampleRate);
  assert.deepEqual([...bypass[0]], [...source]);
  const flat = applyEqDsp([source], {
    enabled: true,
    autoHeadroom: false,
    preampDb: 0,
    bands: [{ enabled: true, type: "peaking", frequencyHz: 1000, gainDb: 0, q: 1.4 }]
  }, sampleRate);
  assert.ok(Math.abs(20 * Math.log10(rms(flat[0].slice(sampleRate / 4)) / rms(source.slice(sampleRate / 4)))) < .02);
  const boosted = applyEqDsp([source], {
    enabled: true,
    autoHeadroom: false,
    bands: [{ enabled: true, type: "peaking", frequencyHz: 1000, gainDb: 6, q: 1.4 }]
  }, sampleRate);
  const cut = applyEqDsp([source], {
    enabled: true,
    autoHeadroom: false,
    bands: [{ enabled: true, type: "peaking", frequencyHz: 1000, gainDb: -6, q: 1.4 }]
  }, sampleRate);
  assert.ok(Math.abs(20 * Math.log10(rms(boosted[0].slice(sampleRate / 4)) / rms(source.slice(sampleRate / 4))) - 6) < .2);
  assert.ok(Math.abs(20 * Math.log10(rms(cut[0].slice(sampleRate / 4)) / rms(source.slice(sampleRate / 4))) + 6) < .2);

  const highpass = applyEqDsp([sine(sampleRate, sampleRate, 100, .25)], {
    enabled: true,
    autoHeadroom: false,
    bands: [{ enabled: true, type: "highpass", frequencyHz: 1000, q: .7, gainDb: 0 }]
  }, sampleRate);
  const lowpass = applyEqDsp([sine(sampleRate, sampleRate, 10000, .25)], {
    enabled: true,
    autoHeadroom: false,
    bands: [{ enabled: true, type: "lowpass", frequencyHz: 1000, q: .7, gainDb: 0 }]
  }, sampleRate);
  assert.ok(rms(highpass[0].slice(sampleRate / 2)) < .03);
  assert.ok(rms(lowpass[0].slice(sampleRate / 2)) < .03);

  const headroom = applyEqDsp([sine(sampleRate, sampleRate, 1000, .8)], {
    enabled: true,
    autoHeadroom: true,
    safetyMarginDb: 1,
    bands: [{ enabled: true, type: "peaking", frequencyHz: 1000, gainDb: 6, q: 1.4 }]
  }, sampleRate);
  assert.ok(peakOfChannels(headroom) < .9);
  assert.ok(headroom[0].every(Number.isFinite));
});

test("loudness analysis returns gated integrated LUFS, separate peaks, and stable cache metadata", async () => {
  const sampleRate = 48000;
  const tone = sine(sampleRate, sampleRate, 1000, .1);
  const result = await analyzeChannelsForTest([tone, tone], sampleRate);
  assert.equal(result.version, LOUDNESS_ANALYSIS_VERSION);
  assert.equal(result.algorithm, LOUDNESS_ANALYSIS_ALGORITHM);
  assert.ok(Number.isFinite(result.integratedLufs));
  assert.ok(result.integratedLufs < 0);
  assert.ok(Number.isFinite(result.samplePeakDbfs));
  assert.ok(Number.isFinite(result.truePeakDbtp));
  assert.ok(result.channels === 2);
  assert.equal(result.channelLayout, "stereo");
  assert.equal(result.channelWeighting, LOUDNESS_CHANNEL_WEIGHTING);
  assert.equal(result.integratedBlockSeconds, .4);
  assert.equal(result.integratedHopSeconds, .1);
  assert.equal(result.momentaryWindowSeconds, LOUDNESS_MOMENTARY_WINDOW_SECONDS);
  assert.equal(result.momentaryWindowUsedSeconds, .4);
  assert.equal(result.shortTermWindowSeconds, LOUDNESS_SHORT_TERM_WINDOW_SECONDS);
  assert.equal(result.shortTermWindowUsedSeconds, 1);
  assert.ok(result.gatedBlocks > 0);
  assert.equal(result.isSilent, false);
  assert.ok(Math.abs(computeTruePeakDbtp([tone]) - result.truePeakDbtp) < .01);
  const louderTone = sine(sampleRate, sampleRate, 1000, .2);
  const louder = await analyzeChannelsForTest([louderTone, louderTone], sampleRate);
  assert.ok(Math.abs(louder.integratedLufs - result.integratedLufs - 6) < .08);
  const gatedSignal = new Float32Array(sampleRate * 2);
  gatedSignal.set(sine(sampleRate / 2, sampleRate, 1000, .1), sampleRate / 2);
  const gated = await analyzeChannelsForTest([gatedSignal], sampleRate);
  assert.equal(gated.isSilent, false);
  assert.ok(gated.gatedBlocks > 0);

  const silent = await analyzeChannelsForTest([new Float32Array(sampleRate)], sampleRate);
  assert.equal(silent.integratedLufs, LOUDNESS_SILENCE_FLOOR_DB);
  assert.equal(silent.truePeakDbtp, LOUDNESS_SILENCE_FLOOR_DB);
  assert.equal(silent.isSilent, true);

  const track = { id: "track-1", size: 123, lastModified: 456 };
  const record = {
    ...result,
    trackId: track.id,
    sourceSize: track.size,
    sourceLastModified: track.lastModified,
    status: "DONE"
  };
  assert.equal(isLoudnessAnalysisFresh(track, record), true);
  assert.equal(isLoudnessAnalysisFresh(track, { ...record, version: LOUDNESS_ANALYSIS_VERSION - 1 }), false);
  assert.equal(isLoudnessAnalysisFresh({ ...track, size: 124 }, record), false);
  assert.equal(isLoudnessAnalysisFresh(track, { ...record, algorithm: "old" }), false);
  assert.equal(isLoudnessAnalysisFresh(track, { ...record, trackId: "other" }), false);
  assert.equal(isLoudnessAnalysisFresh(
    { id: "unknown", size: 0, lastModified: 0 },
    { ...record, trackId: "unknown", sourceSize: 0, sourceLastModified: 0 }
  ), false);
  assert.equal(isLoudnessAnalysisFresh(
    { ...track, sourceIdentity: null },
    record
  ), false);
  assert.equal(isLoudnessAnalysisFresh(
    { id: "empty", sourceIdentity: { known: true, size: 0, lastModified: 123 } },
    {
      ...record,
      trackId: "empty",
      sourceIdentity: { known: true, size: 0, lastModified: 123 }
    }
  ), true);
});

test("production True Peak detects the 48 kHz 12 kHz phase-pi/4 ISP against an independent 16x reference", async t => {
  const sampleRate = 48000;
  const tone = Float64Array.from({ length: 4096 }, (_, index) => Math.sin(2 * Math.PI * 12000 * index / sampleRate + Math.PI / 4));
  const result = await analyzeChannelsForTest([tone], sampleRate, { yieldWork: false });
  const referenceDbtp = independentReferenceTruePeak16x64(tone);
  const samplePeakDbfs = 20 * Math.log10(Math.max(...tone.map(sample => Math.abs(sample))));
  const errorDb = Math.abs(result.truePeakDbtp - referenceDbtp);
  t.diagnostic(`production ${result.truePeakDbtp.toFixed(5)} dBTP; sample ${samplePeakDbfs.toFixed(5)} dBFS; independent reference ${referenceDbtp.toFixed(5)} dBTP; absolute error ${errorDb.toFixed(5)} dB`);
  assert.ok(Math.abs(samplePeakDbfs + 3.0102999566) < 1e-6, `sample peak ${samplePeakDbfs.toFixed(6)} dBFS`);
  assert.ok(Math.abs(referenceDbtp) < 0.1, `independent interpolated sine peak ${referenceDbtp.toFixed(5)} dBTP`);
  assert.ok(result.truePeakDbtp > samplePeakDbfs + 2.8, `production ${result.truePeakDbtp.toFixed(4)} dBTP vs sample ${samplePeakDbfs.toFixed(4)} dBFS`);
  assert.ok(errorDb <= 0.3, `production ${result.truePeakDbtp.toFixed(5)} dBTP, independent ${referenceDbtp.toFixed(5)} dBTP, error ${errorDb.toFixed(5)} dB`);
  assert.equal(computeTruePeakDbtp([tone]), result.truePeakDbtp);
});

test("8x production True Peak stays within 0.3 dB of the independent reference across the required corpus", async t => {
  const frequencies = [1000, 12000, 20000];
  const phases = [0, Math.PI / 4, Math.PI / 2];
  const layouts = [1, 2];
  const errors = [];
  let tested = 0;
  for (const sampleRate of [44100, 48000]) {
    for (const frequency of frequencies) {
      for (const phase of phases) {
        const source = Float64Array.from({ length: 2048 }, (_, index) => .8 * Math.sin(2 * Math.PI * frequency * index / sampleRate + phase));
        const referenceDbtp = independentReferenceTruePeak16x64(source);
        for (const channelCount of layouts) {
          const channels = channelCount === 1 ? [source] : [source, source];
          const analysis = await analyzeChannelsForTest(channels, sampleRate, { yieldWork: false });
          const errorDb = Math.abs(analysis.truePeakDbtp - referenceDbtp);
          errors.push(errorDb);
          tested += 1;
          assert.ok(errorDb <= .3,
            `${sampleRate} Hz/${channelCount}ch/${frequency} Hz/phase ${phase.toFixed(4)}: production ${analysis.truePeakDbtp.toFixed(5)} dBTP, reference ${referenceDbtp.toFixed(5)} dBTP, error ${errorDb.toFixed(5)} dB`);
          assert.equal(analysis.channelLayout, channelCount === 1 ? "mono" : "stereo");
          if (channelCount === 2) {
            const mono = await analyzeChannelsForTest([source], sampleRate, { yieldWork: false });
            assert.ok(Math.abs(analysis.integratedLufs - mono.integratedLufs - 10 * Math.log10(2)) < 1e-8,
              `duplicated stereo integrated energy differs by ${analysis.integratedLufs - mono.integratedLufs} dB`);
            assert.equal(analysis.truePeakDbtp, mono.truePeakDbtp);
          }
        }
      }
    }
  }
  t.diagnostic(`required corpus entries ${tested}; maximum independent-reference error ${Math.max(...errors).toFixed(5)} dB; rates 44.1/48 kHz, mono/stereo, 1/12/20 kHz, phases 0/π/4/π/2`);
  const impulse = new Float64Array(257);
  impulse[0] = 1;
  assert.equal(computeTruePeakDbtp([impulse]), 0, "sample-phase peak is included exactly");
  const shortClip = Float64Array.from([.4, -.6, .2, -.1]);
  assert.ok(Math.abs(computeTruePeakDbtp([shortClip]) - independentReferenceTruePeak16x64(shortClip)) <= .3);
  const shortTone = Float64Array.from({ length: 128 }, (_, index) => Math.sin(2 * Math.PI * 12000 * index / 48000 + Math.PI / 4));
  const regions = [
    { name: "leading transient", startFrame: 0, endFrame: 32 },
    { name: "center steady region", startFrame: 32, endFrame: 96 },
    { name: "trailing transient", startFrame: 96, endFrame: 128 }
  ];
  const regionReport = [];
  for (const region of regions) {
    const productDbtp = computeTruePeakDbtp([shortTone], region);
    const referenceDbtp = independentReferenceTruePeak16x64(shortTone, region);
    const errorDb = Math.abs(productDbtp - referenceDbtp);
    assert.ok(errorDb <= .3, `${region.name}: product ${productDbtp.toFixed(5)} dBTP, reference ${referenceDbtp.toFixed(5)} dBTP, error ${errorDb.toFixed(5)} dB`);
    regionReport.push(`${region.name} product ${productDbtp.toFixed(4)} dBTP / reference ${referenceDbtp.toFixed(4)} dBTP / error ${errorDb.toFixed(4)} dB`);
  }
  t.diagnostic(`short 12 kHz / 48 kHz tone edge/center measurements: ${regionReport.join("; ")}`);
  const silent = await analyzeChannelsForTest([new Float64Array(0)], 44100, { yieldWork: false });
  assert.equal(silent.truePeakDbtp, LOUDNESS_SILENCE_FLOOR_DB);
  assert.equal(silent.isSilent, true);
});

test("analysis reports typed unsupported layouts and aborts during async True Peak work", async () => {
  const short = new Float32Array(64);
  await assert.rejects(
    analyzeChannelsForTest([short, short, short], 48000, { yieldWork: false }),
    error => error?.code === "audio-analysis-unsupported-layout" && error.retryable === false
      && error.channelCount === 3 && error.supportedLayouts.join(",") === "mono,stereo"
  );
  await assert.rejects(
    analyzeChannelsForTest([short, new Float32Array(63)], 48000, { yieldWork: false }),
    error => error?.code === "audio-analysis-unsupported-layout" && error.reason === "unequal-channel-frame-count"
  );
  const controller = new AbortController();
  let truePeakProgress = 0;
  await assert.rejects(
    analyzeChannelsForTest([new Float32Array(2048)], 48000, {
      signal: controller.signal,
      yieldWork: false,
      onProgress: progress => {
        if (progress.phase === "true-peak") {
          truePeakProgress += 1;
          controller.abort();
        }
      }
    }),
    error => error?.name === "AbortError"
  );
  assert.equal(truePeakProgress, 1);
});

test("loudness analyzer aborts and sanitizes non-finite source samples", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    analyzeChannelsForTest([new Float32Array(4096)], 48000, { signal: controller.signal }),
    error => error.name === "AbortError"
  );
  const noisy = Float32Array.from([NaN, Infinity, -Infinity, .1, -.1]);
  const result = await analyzeChannelsForTest([noisy], 48000, { yieldWork: false });
  assert.ok(Number.isFinite(result.integratedLufs));
  assert.ok(Number.isFinite(result.truePeakDbtp));
  assert.ok(Number.isFinite(result.samplePeakDbfs));
});

test("loudness analysis rejects an oversized decoded working set before allocating energy", async () => {
  let sampleReads = 0;
  const oversized = {
    length: Math.floor(AUDIO_ANALYSIS_MAX_WORKING_BYTES / 8) + 1,
    get 0() {
      sampleReads += 1;
      return 0;
    }
  };
  await assert.rejects(
    analyzeChannelsForTest([oversized], 48000, { yieldWork: false }),
    error => error?.code === "audio-decode-size-limit"
  );
  assert.equal(sampleReads, 0);
});

test("de-esser DSP links the detector across stereo and never exceeds its range", () => {
  const sampleRate = 48000;
  const left = sine(sampleRate / 2, sampleRate, 8000, .9);
  const right = sine(sampleRate / 2, sampleRate, 8000, .06);
  const result = applyDeEsserDsp([left, right], {
    enabled: true,
    frequencyHz: 8000,
    bandGainDb: 0,
    q: 2.5,
    thresholdDb: -45,
    ratio: 20,
    rangeDb: 4,
    attackMs: 2,
    releaseMs: 80,
    mix: 1
  }, sampleRate);
  assert.ok(result.reductionDb <= 0);
  assert.ok(result.reductionDb >= -4);
  assert.ok(result.channels.every(channel => channel.every(Number.isFinite)));
  assert.ok(rms(result.channels[1]) < rms(right) * 1.05);
  const quiet = applyDeEsserDsp([sine(sampleRate / 2, sampleRate, 8000, .001)], {
    enabled: true,
    frequencyHz: 8000,
    thresholdDb: -24,
    ratio: 20,
    rangeDb: 3,
    mix: 1
  }, sampleRate);
  assert.ok(quiet.reductionDb > -.1);
  const wide = applyDeEsserDsp([left], {
    enabled: true,
    frequencyHz: 8000,
    thresholdDb: -45,
    ratio: 20,
    rangeDb: 12,
    mix: 1
  }, sampleRate);
  assert.ok(wide.reductionDb >= -12);
  const oneKhz = sine(sampleRate / 2, sampleRate, 1000, .5);
  const bypass = applyDeEsserDsp([oneKhz], {
    enabled: true,
    bypass: true,
    frequencyHz: 8000,
    thresholdDb: -45,
    rangeDb: 12
  }, sampleRate);
  assert.deepEqual([...bypass.channels[0]], [...oneKhz]);
  const outOfBand = applyDeEsserDsp([oneKhz], {
    enabled: true,
    frequencyHz: 8000,
    thresholdDb: -45,
    rangeDb: 12,
    mix: 1
  }, sampleRate);
  assert.ok(Math.abs(20 * Math.log10(rms(outOfBand.channels[0]) / rms(oneKhz))) < .25);
});

test("leveler gates silence, applies one stereo-linked rider, and supports bypass", () => {
  const sampleRate = 48000;
  const settings = {
    enabled: true,
    targetLufs: -18,
    attackMs: 40,
    releaseMs: 300,
    maxBoostDb: 6,
    maxCutDb: -12,
    gateLufs: -50,
    strength: 1
  };
  const silent = applyLoudnessLevelerDsp([
    new Float64Array(sampleRate / 2),
    new Float64Array(sampleRate / 2)
  ], settings, sampleRate);
  assert.equal(silent.meter.gainDb, 0);
  assert.equal(peakOfChannels(silent.channels), 0);

  const left = sine(sampleRate, sampleRate, 1000, .1);
  const right = sine(sampleRate, sampleRate, 1000, .05);
  const leveled = applyLoudnessLevelerDsp([left, right], settings, sampleRate);
  assert.ok(leveled.meter.gainDb > 0);
  assert.ok(leveled.meter.maxGainDb <= 6.001);
  assert.ok(Math.abs(rms(leveled.channels[0]) / rms(leveled.channels[1]) - 2) < .08);
  const steadyTone = sine(sampleRate * 3, sampleRate, 1000, .1);
  const monoLeveled = applyLoudnessLevelerDsp([steadyTone], settings, sampleRate);
  const duplicatedStereo = applyLoudnessLevelerDsp([steadyTone, steadyTone], settings, sampleRate);
  assert.ok(Math.abs(duplicatedStereo.meter.currentLufs - monoLeveled.meter.currentLufs - 10 * Math.log10(2)) < 1e-8,
    "Leveler uses the same sum-of-channel-energy baseline as Integrated analysis");
  assert.ok(Math.abs((duplicatedStereo.meter.gainDb - monoLeveled.meter.gainDb) + 10 * Math.log10(2)) < 1e-6,
    `after 3 seconds of steady tone, rider delta is ${(duplicatedStereo.meter.gainDb - monoLeveled.meter.gainDb).toFixed(8)} dB`);

  const loud = applyLoudnessLevelerDsp([
    sine(sampleRate, sampleRate, 1000, .8),
    sine(sampleRate, sampleRate, 1000, .6)
  ], settings, sampleRate);
  assert.ok(loud.meter.minGainDb < 0);
  const bypass = applyLoudnessLevelerDsp([left, right], { ...settings, strength: 0 }, sampleRate);
  assert.deepEqual([...bypass.channels[0]], [...left]);
  assert.deepEqual([...bypass.channels[1]], [...right]);
  assert.throws(
    () => applyLoudnessLevelerDsp([left, right, left], settings, sampleRate),
    error => error?.code === "music-leveler-unsupported-layout" && error.supportedLayouts.join(",") === "mono,stereo"
  );
});

test("production AudioWorklet Leveler shares the channel-energy sum and types unsupported multichannel input", async t => {
  const globalKeys = ["AudioWorkletProcessor", "registerProcessor", "sampleRate"];
  const previous = new Map(globalKeys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const registrations = new Map();
  class WorkletHarnessBase {
    constructor() {
      this.port = {
        messages: [],
        postMessage(message) { this.messages.push(message); }
      };
    }
  }
  Object.defineProperty(globalThis, "AudioWorkletProcessor", { configurable: true, value: WorkletHarnessBase });
  Object.defineProperty(globalThis, "registerProcessor", {
    configurable: true,
    value: (name, Processor) => registrations.set(name, Processor)
  });
  Object.defineProperty(globalThis, "sampleRate", { configurable: true, value: 48000 });
  try {
    await import(`../src/audio3/loudness-leveler-worklet.js?mh07=${Date.now()}`);
    const Processor = registrations.get("yu-loudness-leveler");
    assert.equal(typeof Processor, "function");
    const parameters = {
      enabled: Float32Array.of(1),
      targetLufs: Float32Array.of(-18),
      attackMs: Float32Array.of(40),
      releaseMs: Float32Array.of(300),
      maxBoostDb: Float32Array.of(6),
      maxCutDb: Float32Array.of(-12),
      gateLufs: Float32Array.of(-50),
      strength: Float32Array.of(1)
    };
    const input = sine(48000 * 3, 48000, 1000, .1);
    const runSteady = channelCount => {
      const processor = new Processor();
      let lastOutputs = [];
      for (let start = 0; start < input.length; start += 128) {
        const end = Math.min(input.length, start + 128);
        const sources = Array.from({ length: channelCount }, () => input.subarray(start, end));
        lastOutputs = Array.from({ length: Math.min(2, channelCount) }, () => new Float32Array(end - start));
        processor.process([sources], [lastOutputs], parameters);
      }
      return { processor, outputs: lastOutputs };
    };
    const mono = runSteady(1).processor;
    const stereo = runSteady(2).processor;
    assert.ok(Math.abs(stereo.currentLufs - mono.currentLufs - 10 * Math.log10(2)) < 1e-8,
      "production Worklet detector sums channel energy like Integrated analysis");
    const gainDelta = stereo.gainDb - mono.gainDb;
    const gainDeltaError = Math.abs(gainDelta + 10 * Math.log10(2));
    assert.ok(gainDeltaError < 1e-6,
      `after 3 seconds of steady tone, Worklet rider delta is ${gainDelta.toFixed(8)} dB`);
    t.diagnostic(`steady 48 kHz/1 kHz input measured at 3 s after 2 s envelope warm-up: mono ${mono.currentLufs.toFixed(5)} LUFS, duplicated stereo ${stereo.currentLufs.toFixed(5)} LUFS (delta ${(stereo.currentLufs - mono.currentLufs).toFixed(5)} dB); gain delta ${gainDelta.toFixed(8)} dB, error ${gainDeltaError.toExponential(2)} dB`);

    const unsupportedProcessor = new Processor();
    const unsupportedInput = input.subarray(0, 128);
    const unsupportedOutputs = [new Float32Array(128), new Float32Array(128)];
    unsupportedProcessor.process([[unsupportedInput, unsupportedInput, unsupportedInput]], [unsupportedOutputs], parameters);
    const unsupported = { processor: unsupportedProcessor, outputs: unsupportedOutputs };
    const error = unsupported.processor.port.messages.find(message => message.type === "error");
    assert.equal(error?.code, "music-leveler-unsupported-layout");
    assert.equal(error?.channelCount, 3);
    assert.deepEqual(error?.supportedLayouts, ["mono", "stereo"]);
    assert.deepEqual([...unsupported.outputs[0]], [...input.subarray(0, 128)], "unsupported layout safely passes through at unity");
  } finally {
    for (const key of globalKeys) {
      const descriptor = previous.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test("safety limiter and combined effects keep finite waveform output under the ceiling", () => {
  const sampleRate = 48000;
  const input = [
    Float64Array.from({ length: 2048 }, (_, index) => 2 * Math.sin(index / 7)),
    Float64Array.from({ length: 2048 }, (_, index) => -1.5 * Math.sin(index / 7))
  ];
  const limiter = applySafetyLimiterDsp(input, {
    enabled: true,
    thresholdDb: -1,
    attackMs: 3,
    releaseMs: 100
  }, sampleRate);
  const ceiling = 10 ** (-1 / 20);
  assert.ok(limiter.peak <= ceiling + 1e-9);
  assert.ok(limiter.reductionDb < 0);

  const bands = createDefaultGraphicEqBands();
  bands[8] = { ...bands[8], gainDb: 6, enabled: true };
  const effects = normalizeMusicEffects({
    effectsVersion: 3,
    eq: { enabled: true, mode: "graphic", graphic: { bands } },
    deEsser: { enabled: true, thresholdDb: -35, rangeDb: 5 },
    normalization: { enabled: true },
    leveler: { enabled: true },
    limiter: { enabled: true, thresholdDb: -1, kneeDb: 0 }
  });
  const combined = processMusicEffectsDsp(input, {
    sampleRate,
    normalizationGainDb: 3,
    eq: effects.eq,
    deEsser: effects.deEsser,
    leveler: effects.leveler,
    limiter: effects.limiter
  });
  assert.ok(combined.channels.every(channel => channel.every(Number.isFinite)));
  assert.ok(combined.peak <= ceiling + 1e-9);
  assert.ok(Number.isFinite(combined.deEsserReductionDb));
  assert.ok(Number.isFinite(combined.levelerMeter.gainDb));

  const levelerSafety = processMusicEffectsDsp(input, {
    sampleRate,
    leveler: effects.leveler,
    limiter: { enabled: false }
  });
  assert.ok(levelerSafety.peak <= ceiling + 1e-9);
});
