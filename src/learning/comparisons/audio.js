import { ModAudioManager3 } from "../../audio3/audio-manager.js";
import { analyzeLoudnessChannels, linearToDb } from "../../audio3/loudness-analyzer.js";
import { computeTrackNormalizationGainDb, createDefaultMusicEffects } from "../../audio3/music-effects-config.js";
import { createMusicHostAdapter } from "../../audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../../audio3/music-library.js";
import { MusicPlayerRuntime } from "../../audio3/music-player.js";
import { TRACK_ADVANCE_POLICIES } from "../../audio3/music-navigation-policy.js";

const sampleRate = 48_000;
const previewGain = 0.2;
const startOffset = 0.05;
const sine = (frequency, t, phase = 0) => Math.sin(2 * Math.PI * frequency * t + phase);
const fade = (start, end, ramp, t) => Math.max(0, Math.min(1, (t - start) / ramp, (end - t) / ramp));

function pcm(seconds, getSample, ramp = 0.02) {
  const frames = Math.round(seconds * sampleRate);
  return Float32Array.from({ length: frames }, (_, frame) => {
    const t = frame / sampleRate;
    return fade(0, (frames - 1) / sampleRate, ramp, t) * getSample(t);
  });
}

function tone(frequency, amplitude, phase = 0) {
  return pcm(1, t => amplitude * sine(frequency, t, phase));
}

function peak(samples) {
  return samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
}

function component(samples, frequency, start = 0.25, end = 0.75) {
  let real = 0;
  let imaginary = 0;
  const first = Math.round(start * sampleRate);
  const last = Math.round(end * sampleRate);
  for (let index = first; index < last; index++) {
    const angle = 2 * Math.PI * frequency * index / sampleRate;
    real += samples[index] * Math.cos(angle);
    imaginary += samples[index] * Math.sin(angle);
  }
  return 2 * Math.hypot(real, imaginary) / (last - first);
}

function sourceFor(context, manager, samples) {
  const buffer = context.createBuffer(1, samples.length, sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(manager.buses.get("user-music"));
  return source;
}

function experimentManager(context, settings) {
  const manager = new ModAudioManager3({ audioContextFactory: () => context });
  manager.setBusGain("user-music", previewGain, { smoothingSeconds: 0 });
  manager.configureUserMusicEffects(settings);
  manager.ensureContext();
  return manager;
}

async function prepareEffects(manager, settings) {
  if (settings.deEsser.enabled) {
    await manager.ensureDeEsserWorklet();
    if (manager.musicGraph?.deEsser?.kind !== "worklet-dynamic-eq") throw new Error("Dynamic de-esser is unavailable");
  }
  if (settings.leveler.enabled) {
    await manager.ensureLoudnessLevelerWorklet();
    if (!manager.musicGraph?.levelerWorklet) throw new Error("Real-time leveler is unavailable");
  }
  await manager.ensureMusicLimiterWorklet();
}

async function render(samples, settings, signal) {
  signal?.throwIfAborted();
  const context = new OfflineAudioContext(2, samples.length + sampleRate / 5, sampleRate);
  const manager = experimentManager(context, settings);
  const source = sourceFor(context, manager, samples);
  const discard = () => source.disconnect();
  signal?.addEventListener("abort", discard, { once: true });
  try {
    await prepareEffects(manager, settings);
    signal?.throwIfAborted();
    source.start(startOffset);
    const result = await context.startRendering();
    signal?.throwIfAborted();
    return result.getChannelData(0);
  } finally {
    signal?.removeEventListener("abort", discard);
    discard();
    await manager.dispose();
  }
}

function audition(samples, settings, onStop, onError) {
  const context = new AudioContext({ sampleRate });
  const manager = experimentManager(context, settings);
  const source = sourceFor(context, manager, samples);
  let stopped = false;
  let started = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    source.onended = null;
    if (started) source.stop();
    source.disconnect();
    manager.dispose().catch(() => {});
    onStop?.();
  };
  source.onended = () => {
    started = false;
    stop();
  };
  context.resume().then(async () => {
    if (stopped) return;
    await prepareEffects(manager, settings);
    if (!stopped) {
      source.start(context.currentTime + startOffset);
      started = true;
    }
  }).catch(() => {
    if (stopped) return;
    onError?.();
    stop();
  });
  return stop;
}

function audible(measure, samples, effects = createDefaultMusicEffects) {
  measure.play = (onStop, onError) => audition(samples(), effects(), onStop, onError);
  return measure;
}

const pitches = [500, 1000];
const harmonics = [500, 1000, 1500];

function dominant(samples, frequencies, start, end) {
  return frequencies.reduce((best, candidate) =>
    component(samples, candidate, start, end) > component(samples, best, start, end) ? candidate : best);
}

function waveParts(withHarmonics) {
  return pcm(1, t => 0.04 * sine(500, t) + (withHarmonics ? 0.02 * sine(1000, t) + 0.01 * sine(1500, t) : 0));
}

function waveAlias(frequency) {
  const samples = Array.from({ length: 192 }, (_, i) => sine(frequency, i / sampleRate));
  const other = frequency === 30_000 ? 18_000 : 30_000;
  const folded = dominant(samples, [6000, 18000, 24000], 0, samples.length / sampleRate);
  const maximumError = samples.reduce((max, sample, i) => Math.max(max, Math.abs(sample + sine(other, i / sampleRate))), 0);
  const sampleIntervals = 8;
  const drawStepsPerInterval = 32;
  const values = Array.from({ length: sampleIntervals * drawStepsPerInterval + 1 }, (_, i) =>
    sine(frequency, i / (drawStepsPerInterval * sampleRate)));
  const dots = Array.from({ length: sampleIntervals + 1 }, (_, i) => {
    const point = i * drawStepsPerInterval;
    values[point] = samples[i];
    return point;
  });
  return [folded, maximumError, { kind: "wave", values, dots }];
}

function comparisonWave(samples) {
  const first = sampleRate / 4;
  const last = first + 257;
  const amplitudeScale = 0.12;
  return { kind: "wave", values: Array.from(samples.subarray(first, last), sample => sample / amplitudeScale), dots: [] };
}

function loudnessTone(amplitude) {
  return tone(1000, amplitude);
}

function clippedTone(clipped) {
  const samples = loudnessTone(0.12);
  if (clipped) {
    for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-0.1, Math.min(0.1, samples[i]));
  }
  const measured = peak(samples);
  return [measured, linearToDb(measured), comparisonWave(samples)];
}

function deEsserSamples(long, short) {
  return pcm(1.2, t => {
    const lower = 0.04 * sine(650, t);
    const upper = 0.16 * sine(6500, t) *
      ((long ? fade(0.45, 0.75, 0.01, t) : 0) + (short ? fade(0.96, 0.97, 0.002, t) : 0));
    return lower + upper;
  });
}

function deEsserSettings(enabled, thresholdDb = -27) {
  const settings = createDefaultMusicEffects();
  Object.assign(settings.deEsser, { enabled, thresholdDb, frequencyHz: 6500, q: 2.5 });
  return settings;
}

async function compareDeEsser(enabled, signal, thresholdDb) {
  const samples = deEsserSamples(true, true);
  const reference = await render(samples, deEsserSettings(false), signal);
  const result = enabled ? await render(samples, deEsserSettings(true, thresholdDb), signal) : reference;
  return [650, 6500].map(frequency =>
    linearToDb(component(result, frequency, 0.61, 0.71) / component(reference, frequency, 0.61, 0.71)));
}

function deEsserDurationCondition(long) {
  const samples = () => deEsserSamples(long, !long);
  const bypass = () => deEsserSettings(false);
  const enabled = () => deEsserSettings(true);
  const [start, end] = long ? [0.61, 0.71] : [1.016, 1.024];
  const measure = async ({ signal } = {}) => {
    const input = samples();
    const before = await render(input, bypass(), signal);
    const after = await render(input, enabled(), signal);
    const initial = component(before, 6500, start, end);
    const final = component(after, 6500, start, end);
    return [initial, final, linearToDb(final / initial)];
  };
  measure.playBefore = (onStop, onError) => audition(samples(), bypass(), onStop, onError);
  return audible(measure, samples, enabled);
}

function dynamicsSignal() {
  return pcm(3, t => {
    const balance = Math.max(0, Math.min(1, (t - 1.49) / 0.02));
    return (0.025 + 0.075 * balance) * sine(1000, t);
  });
}

async function limiterExample(signal) {
  const samples = pcm(1, t => t >= 0.5 && t < 0.51 ? 0.2 * sine(1000, t) : 0);
  const settings = createDefaultMusicEffects();
  settings.limiter.enabled = true;
  settings.limiter.thresholdDb = -18;
  const result = await render(samples, settings, signal);
  return [peak(samples), peak(result) / previewGain];
}

async function levelerExample(dynamic, signal) {
  const samples = dynamicsSignal();
  const settings = createDefaultMusicEffects();
  if (!dynamic) {
    settings.normalization.enabled = true;
    const analysis = await analyzeLoudnessChannels([samples], sampleRate, { signal });
    const gain = computeTrackNormalizationGainDb(analysis, settings.normalization);
    return [gain, gain];
  }
  Object.assign(settings.leveler, { enabled: true, targetLufs: -27 });
  const result = await render(samples, settings, signal);
  return [[0.7, 1.1], [2.6, 3.0]].map(([begin, end], index) =>
    linearToDb(component(result, 1000, begin, end) / (previewGain * (index === 0 ? 0.025 : 0.10))));
}

async function comparePeaks(truePeak, signal) {
  const analysis = await analyzeLoudnessChannels([tone(12_000, 0.08, Math.PI / 4)], sampleRate, { signal });
  return [truePeak ? analysis.truePeakDbtp : analysis.samplePeakDbfs];
}

function playbackTone(track) {
  return tone(track === "A" ? 500 : 700, 0.04);
}

function wav(samples) {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const data = new DataView(bytes);
  data.setUint32(0, 0x52494646);
  data.setUint32(4, bytes.byteLength - 8, true);
  data.setUint32(8, 0x57415645);
  data.setUint32(12, 0x666d7420);
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, sampleRate, true);
  data.setUint32(28, sampleRate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  data.setUint32(36, 0x64617461);
  data.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) data.setInt16(44 + 2 * i, Math.round(samples[i] * 32767), true);
  return new Blob([bytes], { type: "audio/wav" });
}

async function waitForPlayback(test, signal) {
  const deadline = performance.now() + 4_000;
  while (performance.now() < deadline) {
    signal?.throwIfAborted();
    if (test()) return;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  signal?.throwIfAborted();
  throw new Error("Playback state was not reached");
}

async function inspectPlayback(policy, signal, observe) {
  signal?.throwIfAborted();
  const repository = new MemoryMusicLibraryRepository();
  const manager = new ModAudioManager3();
  manager.setBusGain("user-music", 0, { smoothingSeconds: 0 });
  const player = new MusicPlayerRuntime({ backend: manager, repository });
  const host = createMusicHostAdapter({ runtime: player });
  const stop = () => { player.stopAll().catch(() => {}); };
  signal?.addEventListener("abort", stop, { once: true });
  try {
    // Resume during the explicit player gesture. Every later media handle is muted.
    if (!await manager.unlock(signal)) throw new Error("Audio playback is unavailable");
    const tracks = ["A", "B"].map((id, order) => {
      const blob = wav(playbackTone(id));
      const name = id + ".wav";
      return { id, name, relativePath: name, blob, size: blob.size, duration: 1, order, sourceRevision: 0, cacheEpoch: 0 };
    });
    await repository.addTracks(tracks);
    await repository.saveSettings({ enabled: true, currentTrackId: "A", trackAdvance: policy, volume: 0 });
    await player.initialize({ signal });
    signal?.throwIfAborted();
    const runEpoch = host.beginRun();
    await host.floorCommitted("practice:1", { floor: 1, runEpoch, source: "launch" });
    await waitForPlayback(() => player.playing && player.activeTrackId === "A", signal);
    return await observe(player, host);
  } finally {
    signal?.removeEventListener("abort", stop);
    try {
      await host.enterTerminal("title");
      await player.dispose();
    } finally {
      await manager.dispose();
    }
  }
}

function nextFloor(host) {
  return host.proposeFloorTransition({ floorKey: "practice:2", floor: 2 });
}

async function commitNextFloor(host, proposal) {
  host.prefetchFloorTransition(proposal.transitionId, { floorKey: "practice:2", floor: 2 });
  return host.commitFloorTransition(proposal.transitionId, { floorKey: "practice:2", floor: 2 });
}

function inspectTransport(track, signal) {
  return inspectPlayback("floor-only", signal, async player => {
    if (track !== player.activeTrackId) await player.select(track, { modal: false });
    await waitForPlayback(() => player.playing && player.activeTrackId === track, signal);
    const started = player.playing && !player.handle.element.paused;
    await player.togglePlayback();
    const paused = player.handle.element.paused;
    await player.togglePlayback();
    await waitForPlayback(() => player.playing && !player.handle.element.paused, signal);
    const resumed = player.playing && !player.handle.element.paused;
    await player.stopAll();
    await waitForPlayback(() => !player.activeTrackId && !player.playing, signal);
    return [track, started, paused, resumed, !player.playing && !player.activeTrackId];
  });
}

function compareTrackAdvance(policy, signal) {
  return inspectPlayback(policy, signal, async (player, host) => {
    const originalHandle = player.handle;
    await waitForPlayback(() => player.playing && player.handle !== originalHandle, signal);
    const afterEnd = player.activeTrackId;
    if (afterEnd !== "A") await player.select("A", { modal: false });
    await waitForPlayback(() => player.playing && player.activeTrackId === "A", signal);
    await commitNextFloor(host, nextFloor(host));
    await player.pendingPlayback?.promise;
    await waitForPlayback(() => player.playing && Boolean(player.activeTrackId), signal);
    return [afterEnd, player.activeTrackId];
  });
}

function inspectFloorCommit(committed, signal) {
  return inspectPlayback("floor-only", signal, async (player, host) => {
    const historyCount = player.history.length;
    const proposal = nextFloor(host);
    if (committed) {
      await commitNextFloor(host, proposal);
      await player.pendingPlayback?.promise;
    } else host.abortFloorTransition(proposal.transitionId);
    await waitForPlayback(() => player.playing && Boolean(player.activeTrackId), signal);
    return [proposal.candidateId, player.activeTrackId, player.history.length - historyCount];
  });
}

function deEsserCondition(enabled, thresholdDb) {
  return audible(
    ({ signal } = {}) => compareDeEsser(enabled, signal, thresholdDb),
    () => deEsserSamples(true, true),
    () => deEsserSettings(enabled, thresholdDb)
  );
}

const cases = {
  "audio-wave-intro": pitches.map(frequency => audible(() => {
    const samples = tone(frequency, 0.04);
    const measured = dominant(samples, pitches);
    return [measured, 1000 / measured, comparisonWave(samples)];
  }, () => tone(frequency, 0.04))),
  "audio-wave-use": [false, true].map(added => audible(() => {
    const samples = waveParts(added);
    return [dominant(samples, harmonics), ...harmonics.map(hz => component(samples, hz)), comparisonWave(samples)];
  }, () => waveParts(added))),
  "audio-wave-analysis": [30_000, 18_000].map(frequency => () => waveAlias(frequency)),
  "audio-level-intro": [0.05, 0.10].map(amplitude => audible(() => {
    const samples = loudnessTone(amplitude);
    return [1000, peak(samples), comparisonWave(samples)];
  }, () => loudnessTone(amplitude))),
  "audio-level-use": [0.05, 0.10].map(amplitude => audible(() => {
    const samples = loudnessTone(amplitude);
    const value = peak(samples);
    return [value, linearToDb(value / peak(loudnessTone(0.05))), comparisonWave(samples)];
  }, () => loudnessTone(amplitude))),
  "audio-level-analysis": [false, true].map(clipped => () => clippedTone(clipped)),
  "audio-deesser-intro": [false, true].map(enabled => deEsserCondition(enabled)),
  "audio-deesser-use": [-27, -20].map(thresholdDb => deEsserCondition(true, thresholdDb)),
  "audio-deesser-analysis": [true, false].map(deEsserDurationCondition),
  "audio-dynamics-intro": [
    () => [peak(loudnessTone(0.05)), peak(loudnessTone(0.10))],
    () => {
      const samples = dynamicsSignal();
      return [peak(samples.subarray(0, sampleRate)), peak(samples.subarray(2 * sampleRate))];
    },
    ({ signal } = {}) => limiterExample(signal)
  ],
  "audio-dynamics-use": [false, true].map(dynamic => ({ signal } = {}) => levelerExample(dynamic, signal)),
  "audio-dynamics-analysis": [false, true].map(truePeak => ({ signal } = {}) => comparePeaks(truePeak, signal)),
  "audio-playback-intro": ["A", "B"].map(track => audible(
    ({ signal } = {}) => inspectTransport(track, signal), () => playbackTone(track)
  )),
  "audio-playback-use": TRACK_ADVANCE_POLICIES.map(policy => ({ signal } = {}) => compareTrackAdvance(policy, signal)),
  "audio-playback-analysis": [false, true].map(committed => ({ signal } = {}) => inspectFloorCommit(committed, signal))
};

export function audioComparison(id) {
  return Object.hasOwn(cases, id) ? cases[id] : null;
}
