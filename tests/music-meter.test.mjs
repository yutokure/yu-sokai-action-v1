import test from "node:test";
import assert from "node:assert/strict";
import { ModAudioManager3 } from "../src/audio3/audio-manager.js";
import { MUSIC_METER_TIMEOUT_MS, meterNumber, meterStateText } from "../src/audio3/music-meter.js";

function meterFixture() {
  const manager = new ModAudioManager3();
  const context = { currentTime: 5, state: "running" };
  const messages = [];
  const node = () => ({ context, port: { postMessage: message => messages.push(message) } });
  const deEsser = node(), leveler = node(), limiter = node();
  const handle = { musicTrackId: "A", musicHandleGeneration: 3, element: { paused: false } };
  manager.context = context;
  manager.musicGraph = {
    deEsser: { worklet: deEsser }, worklet: deEsser, leveler: { worklet: leveler }, levelerWorklet: leveler
  };
  manager.musicOutputPipeline = { limiterNode: limiter };
  manager.musicEffects = { deEsser: { enabled: true }, leveler: { enabled: true }, limiter: { enabled: true } };
  manager.limiterCapability = { status: "primary-active" };
  manager.setMusicMeterOwner(handle);
  const sample = (effect, node, payload) => manager.receiveMusicMeter(effect, node, {
    type: "meter", epoch: manager.meterEpoch, renderedAt: context.currentTime, signal: true, ...payload
  });
  return { manager, context, messages, handle, deEsser, leveler, limiter, sample };
}

test("live signed attenuation, zero, LUFS, silence and missing reports have distinct readouts", () => {
  const { manager, deEsser, leveler, limiter, sample } = meterFixture();
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "NOT_RECEIVED");
  assert.equal(manager.musicMeterSnapshot().deEsserReductionDb, null);
  sample("deEsser", deEsser, { reductionDb: -6 });
  sample("leveler", leveler, { currentLufs: -17.3, gainDb: 1.2 });
  sample("limiter", limiter, { reductionDb: 0 });
  const meter = manager.musicMeterSnapshot();
  assert.equal(meter.deEsserReductionDb, 6);
  assert.equal(meter.limiterReductionDb, 0);
  assert.equal(meter.leveler.measurementState, "ACTIVE");
  assert.equal(meter.currentLufs, -17.3);
  assert.equal(meter.gainDb, 1.2);
  sample("deEsser", deEsser, { reductionDb: 0, signal: false });
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "NO_SIGNAL");
  assert.equal(meterNumber(manager.musicMeterSnapshot().deEsserReductionDb), "--");
  assert.equal(meterNumber(meter.limiterReductionDb), "0.0");
  const stale = manager.musicMeterSnapshot(performance.now() + MUSIC_METER_TIMEOUT_MS);
  assert.equal(stale.leveler.measurementState, "STALE");
  assert.equal(stale.currentLufs, null);
  sample("limiter", limiter, { reductionDb: -2, renderedAt: 1 });
  assert.equal(manager.musicMeterSnapshot().limiter.measurementState, "STALE", "backlogged notifications age on the render clock");
});

test("old graph, context, paused input and replaced handle epochs cannot publish meter data", () => {
  const { manager, context, handle, deEsser, messages, sample } = meterFixture();
  const oldEpoch = messages.at(-1).epoch;
  const nextNode = { ...deEsser };
  manager.musicGraph.worklet = manager.musicGraph.deEsser.worklet = nextNode;
  manager.invalidateMusicMeters();
  sample("deEsser", deEsser, { reductionDb: -7 });
  sample("deEsser", nextNode, { reductionDb: -7, epoch: oldEpoch });
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "NOT_RECEIVED");
  sample("deEsser", nextNode, { reductionDb: 0 });
  assert.equal(manager.musicMeterSnapshot().deEsserReductionDb, 0);
  const oldTrackEpoch = manager.meterEpoch;
  handle.musicTrackId = "B";
  handle.musicHandleGeneration++;
  manager.setMusicMeterOwner(handle);
  sample("deEsser", nextNode, { reductionDb: -9, epoch: oldTrackEpoch });
  assert.equal(manager.musicMeterSnapshot().deEsserReductionDb, null);
  handle.element.paused = true;
  sample("deEsser", nextNode, { reductionDb: -3 });
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "INACTIVE");
  handle.element.paused = false;
  manager.context = { ...context };
  sample("deEsser", nextNode, { reductionDb: -3 });
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "NOT_RECEIVED");
  manager.setMusicMeterOwner(null);
  assert.equal(manager.musicMeterSnapshot().deEsser.measurementState, "INACTIVE");
});

test("static De-Esser, bypassed Leveler, safety fallback and unsupported layouts report their actual path", () => {
  const { manager, leveler, sample } = meterFixture();
  sample("leveler", leveler, { type: "error", code: "music-leveler-unsupported-layout", channelCount: 6 });
  assert.equal(manager.musicMeterSnapshot().layoutError.channelCount, 6);
  assert.equal(manager.musicMeterSnapshot().leveler.processingState, "bypass");
  sample("leveler", leveler, { currentLufs: -12, gainDb: -2 });
  assert.equal(manager.musicMeterSnapshot().layoutError, null);
  assert.equal(manager.musicMeterSnapshot().leveler.processingState, "dynamic");
  manager.musicGraph = { deEsser: { kind: "fallback-static-band" }, leveler: { kind: "fallback-bypass-leveler" } };
  manager.limiterCapability = { status: "fallback-guarded" };
  const meter = manager.musicMeterSnapshot();
  assert.equal(meterStateText(meter.deEsser), "静的帯域補正・計測不可");
  assert.deepEqual(meter.leveler, { processingState: "bypass", measurementState: "UNAVAILABLE" });
  assert.deepEqual(meter.limiter, { processingState: "guarded", measurementState: "UNAVAILABLE" });
  assert.equal(meter.gainDb, null);
  assert.equal(meter.limiterReductionDb, null);
});
