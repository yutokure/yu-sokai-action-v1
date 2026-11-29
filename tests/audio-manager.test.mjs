import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { apeV2Tag } from "./helpers/apev2-fixture.mjs";
import {
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_INPUT_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES,
  ModAudioManager3
} from "../src/audio3/audio-manager.js";
import {
  audioAnalysisPredecodeMemoryForInput,
  audioAnalysisPredecodeMemoryForSource,
  inspectAudioAnalysisSource
} from "../src/audio3/audio-analysis-budget.js";

test("an individually paused sound stays held through AudioScene pause and resume", () => {
  const manager = new ModAudioManager3();
  const handle = () => ({ ownerToken: "workshop", element: {
    paused: false,
    pause() { this.paused = true; },
    async play() { this.paused = false; }
  } });
  const held = handle();
  const other = handle();
  manager.handles.add(held);
  manager.handles.add(other);
  manager.setHandlePaused(held, true);
  assert.deepEqual([held.element.paused, other.element.paused], [true, false]);
  manager.setOwnerPaused("workshop", true);
  assert.deepEqual([held.element.paused, other.element.paused], [true, true]);
  manager.setOwnerPaused("workshop", false);
  assert.deepEqual([held.element.paused, other.element.paused], [true, false]);
  manager.setHandlePaused(held, false);
  assert.deepEqual([held.element.paused, other.element.paused], [false, false]);
});

function pcmWavBytes({ channels = 2, sampleRate = 44100, sampleFrames = sampleRate } = {}) {
  const blockAlign = channels * 2;
  const dataBytes = blockAlign * sampleFrames;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const writeText = (offset, value) => [...value].forEach((character, index) => { bytes[offset + index] = character.charCodeAt(0); });
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);
  return bytes;
}

function flacStreamInfoBytes({ highNibble = 0, lower = 1000 } = {}) {
  const bytes = new Uint8Array(4 + 4 + 34);
  const view = new DataView(bytes.buffer);
  bytes.set([..."fLaC"].map(character => character.charCodeAt(0)), 0);
  bytes[4] = 0x80; // last metadata block, STREAMINFO
  bytes[7] = 34;
  view.setUint16(8, 4096, false);
  view.setUint16(10, 4096, false);
  bytes[18] = 0x0b;
  bytes[19] = 0xb8;
  bytes[20] = 0x22; // stereo, 16-bit sample depth, high sample-rate nibble 0
  bytes[21] = highNibble & 0x0f;
  bytes[22] = (lower >>> 24) & 0xff;
  bytes[23] = (lower >>> 16) & 0xff;
  bytes[24] = (lower >>> 8) & 0xff;
  bytes[25] = lower & 0xff;
  return bytes;
}

function extensibleWavBytes({ subtype = 1, channels = 2, sampleRate = 44100, sampleFrames = sampleRate, bitsPerSample = 16, validBitsPerSample = bitsPerSample } = {}) {
  const blockAlign = channels * (bitsPerSample / 8);
  const dataBytes = blockAlign * sampleFrames;
  const bytes = new Uint8Array(68 + dataBytes);
  const view = new DataView(bytes.buffer);
  const writeText = (offset, value) => [...value].forEach((character, index) => { bytes[offset + index] = character.charCodeAt(0); });
  writeText(0, "RIFF");
  view.setUint32(4, bytes.byteLength - 8, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 40, true);
  view.setUint16(20, 0xfffe, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  view.setUint16(36, 22, true);
  view.setUint16(38, validBitsPerSample, true);
  view.setUint32(40, channels === 2 ? 0x3 : 0, true);
  view.setUint32(44, subtype, true);
  view.setUint16(48, 0, true);
  view.setUint16(50, 0x0010, true);
  bytes.set([0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71], 52);
  writeText(60, "data");
  view.setUint32(64, dataBytes, true);
  return bytes;
}

function mp4AudioBytes({ sampleEntry = "mp4a", channels = 2, sampleRate = 44100, durationSeconds = 60 } = {}) {
  const join = (...parts) => {
    const bytes = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
    return bytes;
  };
  const box = (kind, payload) => {
    const bytes = new Uint8Array(8 + payload.byteLength);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, bytes.byteLength, false);
    [...kind].forEach((character, index) => { bytes[4 + index] = character.charCodeAt(0); });
    bytes.set(payload, 8);
    return bytes;
  };
  const ftyp = new Uint8Array(8);
  [..."M4A "].forEach((character, index) => { ftyp[index] = character.charCodeAt(0); });
  const mvhd = new Uint8Array(20);
  const mvhdView = new DataView(mvhd.buffer);
  mvhdView.setUint32(12, 1000, false);
  mvhdView.setUint32(16, Math.round(durationSeconds * 1000), false);
  const stsd = new Uint8Array(44);
  const stsdView = new DataView(stsd.buffer);
  stsdView.setUint32(4, 1, false);
  stsdView.setUint32(8, 36, false);
  [...sampleEntry].forEach((character, index) => { stsd[12 + index] = character.charCodeAt(0); });
  stsdView.setUint16(32, channels, false);
  stsdView.setUint32(40, sampleRate * 65536, false);
  return join(
    box("ftyp", ftyp),
    box("moov", join(box("mvhd", mvhd), box("stsd", stsd))),
    box("mdat", new Uint8Array(0))
  );
}

function lowBitrateMp3Bytes(frameCount = 25000) {
  const frameLength = 208; // MPEG-1 Layer III, 64 kbps at 44.1 kHz, no padding.
  const bytes = new Uint8Array(frameLength * frameCount);
  for (let frame = 0; frame < frameCount; frame++) {
    const offset = frame * frameLength;
    bytes[offset] = 0xff;
    bytes[offset + 1] = 0xfb;
    bytes[offset + 2] = 0x50;
    bytes[offset + 3] = 0x00;
  }
  return bytes;
}

test("file loudness reads cancel the Blob stream when analysis is aborted", async () => {
  const manager = new ModAudioManager3();
  manager.context = { decodeAudioData: async () => ({}) };
  let releaseRead;
  let cancelCalls = 0;
  const reader = {
    read() {
      return new Promise(resolve => { releaseRead = resolve; });
    },
    cancel() {
      cancelCalls += 1;
      releaseRead?.({ done: true, value: undefined });
      return Promise.resolve();
    },
    releaseLock() {}
  };
  const file = { stream: () => ({ getReader: () => reader }) };
  const controller = new AbortController();
  const pending = manager.decodeAudioSource({ file }, controller.signal);
  while (!releaseRead) await new Promise(resolve => setTimeout(resolve, 0));
  controller.abort();
  await assert.rejects(pending, error => error?.name === "AbortError");
  assert.ok(cancelCalls >= 1);
});

test("file loudness abort waits for the reader cancellation boundary", async () => {
  const manager = new ModAudioManager3();
  manager.context = { decodeAudioData: async () => ({}) };
  let cancelCalls = 0;
  let releaseCancel;
  let releaseCalls = 0;
  const reader = {
    read() { return new Promise(() => {}); },
    cancel() {
      cancelCalls += 1;
      return new Promise(resolve => { releaseCancel = resolve; });
    },
    releaseLock() { releaseCalls += 1; }
  };
  const controller = new AbortController();
  const pending = manager.decodeAudioSource({ file: { stream: () => ({ getReader: () => reader }) } }, controller.signal);
  await new Promise(resolve => setTimeout(resolve, 0));
  controller.abort();
  let settled = false;
  const observed = pending.finally(() => { settled = true; });
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(settled, false);
  assert.equal(releaseCalls, 0);
  releaseCancel();
  await assert.rejects(observed, error => error?.name === "AbortError");
  assert.ok(cancelCalls >= 1);
  assert.equal(releaseCalls, 1);
});

test("a stalled response-body cancellation keeps the body owner until it settles", async () => {
  const previousFetch = globalThis.fetch;
  let releaseCancel;
  let cancelCalls = 0;
  const body = {
    cancel() {
      cancelCalls += 1;
      return new Promise(resolve => { releaseCancel = resolve; });
    },
    getReader() { throw new Error("reader must not start"); }
  };
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    body
  });
  try {
    const pending = new ModAudioManager3().decodeAudioSource({ url: "yu-music://cancel-stall" });
    let settled = false;
    const observed = pending.finally(() => { settled = true; });
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.equal(settled, false);
    assert.equal(cancelCalls, 1);
    releaseCancel();
    await assert.rejects(observed, error => /音源を読み込めません/.test(error?.message));
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});

test("predecode memory requires decoded shape instead of an encoded-size ratio", () => {
  const ordinaryStereoWavBytes = pcmWavBytes({ sampleFrames: 44100 * 60 });
  const source = inspectAudioAnalysisSource(ordinaryStereoWavBytes);
  assert.equal(source?.format, "wav");
  assert.equal(audioAnalysisPredecodeMemoryForSource(ordinaryStereoWavBytes).withinBudget, true);
  assert.equal(audioAnalysisPredecodeMemoryForInput(ordinaryStereoWavBytes.byteLength).withinBudget, false);
  const lowBitrate = lowBitrateMp3Bytes();
  const lowBitrateSource = inspectAudioAnalysisSource(lowBitrate);
  assert.equal(lowBitrateSource?.format, "mp3");
  assert.equal(audioAnalysisPredecodeMemoryForSource(lowBitrate).withinBudget, false);
});

test("MP3 predecode derives the same frame count with trailing and leading APEv2 metadata", () => {
  const audio = lowBitrateMp3Bytes(3);
  const id3 = Buffer.alloc(128);
  id3.write("TAG", 0, "ascii");
  const plain = inspectAudioAnalysisSource(audio);
  assert.ok(plain);
  for (const bytes of [
    Buffer.concat([audio, apeV2Tag()]),
    Buffer.concat([audio, apeV2Tag({ header: true }), id3]),
    Buffer.concat([apeV2Tag({ header: true, footer: false }), audio]),
    Buffer.concat([apeV2Tag({ header: true }), audio, id3])
  ]) {
    assert.deepEqual(inspectAudioAnalysisSource(bytes), plain);
    assert.equal(audioAnalysisPredecodeMemoryForSource(bytes).withinBudget, true);
  }
  const hugeTag = apeV2Tag();
  hugeTag.writeUInt32LE(0xffffffff, hugeTag.length - 32 + 12);
  const malformedItems = apeV2Tag();
  malformedItems.writeUInt32LE(0xffffffff);
  for (const tag of [hugeTag, malformedItems]) {
    assert.equal(audioAnalysisPredecodeMemoryForSource(Buffer.concat([audio, tag])).reason, "audio-metadata-invalid");
  }
  const cutFrame = audio.subarray(0, audio.length - 2);
  assert.equal(audioAnalysisPredecodeMemoryForSource(cutFrame).reason, "audio-format-invalid");
});

test("FLAC STREAMINFO reads every total_samples high nibble and rejects huge decoded budgets", () => {
  const expected = [0, 1, 2, 15].map(highNibble => {
    const source = inspectAudioAnalysisSource(flacStreamInfoBytes({ highNibble }));
    assert.ok(source);
    assert.equal(source.sampleFrames, highNibble * 0x100000000 + 1000);
    return audioAnalysisPredecodeMemoryForSource(flacStreamInfoBytes({ highNibble }));
  });
  assert.equal(expected[0].withinBudget, true);
  assert.equal(expected[1].withinBudget, false);
  assert.equal(expected[2].withinBudget, false);
  assert.equal(expected[3].withinBudget, false);
  assert.equal(expected[3].reason, "decoded-size-limit");
});

test("WAVE_FORMAT_EXTENSIBLE PCM and IEEE float sources retain bounded analysis budgets", () => {
  for (const { subtype, bitsPerSample } of [{ subtype: 1, bitsPerSample: 16 }, { subtype: 3, bitsPerSample: 32 }]) {
    const bytes = extensibleWavBytes({ subtype, bitsPerSample, sampleFrames: 44100 });
    const source = inspectAudioAnalysisSource(bytes);
    assert.equal(source?.format, "wav");
    assert.equal(source?.channelCount, 2);
    assert.equal(source?.sampleRate, 44100);
    assert.equal(source?.sampleFrames, 44100);
    assert.equal(audioAnalysisPredecodeMemoryForSource(bytes).withinBudget, true);
  }
});

test("WAVE_FORMAT_EXTENSIBLE rejects unknown subtypes and inconsistent sample metadata", () => {
  assert.equal(inspectAudioAnalysisSource(extensibleWavBytes({ subtype: 2 })), null);
  assert.equal(inspectAudioAnalysisSource(extensibleWavBytes({ validBitsPerSample: 24 })), null);
});

test("ordinary MP4 audio sample entries, including ALAC, retain bounded analysis budgets", () => {
  for (const sampleEntry of ["mp4a", "alac"]) {
    const bytes = mp4AudioBytes({ sampleEntry });
    const source = inspectAudioAnalysisSource(bytes);
    assert.equal(source?.format, "mp4");
    assert.equal(source?.channelCount, 2);
    assert.equal(source?.sampleRate, 44100);
    assert.equal(source?.durationSeconds, 60);
    assert.equal(audioAnalysisPredecodeMemoryForSource(bytes).withinBudget, true);
  }
  assert.equal(inspectAudioAnalysisSource(mp4AudioBytes({ sampleEntry: "zzzz" })), null);
});

test("unknown compressed input is skipped before an isolated native decoder starts", async () => {
  const bytes = new Uint8Array(1024);
  const manager = new ModAudioManager3();
  let streamCalls = 0;
  const file = {
    size: bytes.byteLength,
    stream() {
      streamCalls += 1;
      return new Blob([bytes]).stream();
    }
  };
  await assert.rejects(
    manager.decodeAudioSource({ file }),
    error => error?.code === "analysis-unrecognized-format" && error.phase === "predecode-budget"
  );
  assert.equal(streamCalls, 1);
});

test("analysis separates invalid, unsupported, and true decoded budget failures", async () => {
  const manager = new ModAudioManager3();
  for (const [bytes, code] of [
    [pcmWavBytes().slice(0, 36), "analysis-invalid-format"],
    [mp4AudioBytes({ sampleEntry: "zzzz" }), "analysis-unsupported-format"],
    [flacStreamInfoBytes({ highNibble: 15 }), "audio-decode-size-limit"]
  ]) {
    await assert.rejects(manager.decodeAudioSource({ file: new Blob([bytes]) }), error => error?.code === code);
  }
});

test("analysis names missing permission, missing files, and read failures separately", async () => {
  const manager = new ModAudioManager3();
  for (const [failure, code] of [
    [new DOMException("denied", "NotAllowedError"), "analysis-source-permission"],
    [new DOMException("removed", "NotFoundError"), "analysis-source-missing"],
    [new Error("read failed"), "analysis-read-failed"]
  ]) {
    const file = { stream: () => ({ getReader: () => ({
      read: async () => { throw failure; }, cancel() {}, releaseLock() {}
    }) }) };
    await assert.rejects(manager.decodeAudioSource({ file }), error => error?.code === code && error.retryable === true);
  }
});

test("file loudness read timeout cancels a stalled reader before decoder startup", async () => {
  const manager = new ModAudioManager3();
  let decodeCalls = 0;
  manager.context = { decodeAudioData: async () => { decodeCalls += 1; return {}; } };
  let cancelCalls = 0;
  const reader = {
    read() { return new Promise(() => {}); },
    cancel() { cancelCalls += 1; return Promise.resolve(); },
    releaseLock() {}
  };
  await assert.rejects(
    manager.decodeAudioSource({ file: { stream: () => ({ getReader: () => reader }) }, timeoutMs: 5 }),
    error => error?.code === "audio-decode-timeout"
  );
  assert.equal(cancelCalls, 1);
  assert.equal(decodeCalls, 0);
});

test("URL loudness read timeout cancels a stalled fetch body", async () => {
  const previousFetch = globalThis.fetch;
  const manager = new ModAudioManager3();
  manager.context = { decodeAudioData: async () => ({}) };
  let fetchSignal = null;
  let cancelCalls = 0;
  const reader = {
    read() { return new Promise(() => {}); },
    cancel() { cancelCalls += 1; return Promise.resolve(); },
    releaseLock() {}
  };
  globalThis.fetch = async (_url, options) => {
    fetchSignal = options.signal;
    return { ok: true, status: 200, body: { getReader: () => reader } };
  };
  try {
    await assert.rejects(
      manager.decodeAudioSource({ url: "yu-music://stalled", timeoutMs: 5 }),
      error => error?.code === "audio-decode-timeout"
    );
    assert.equal(fetchSignal?.aborted, true);
    assert.equal(cancelCalls, 1);
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});

test("loudness input size budget rejects an oversized file before opening its stream", async () => {
  const manager = new ModAudioManager3();
  let streamCalls = 0;
  const file = {
    size: AUDIO_ANALYSIS_MAX_INPUT_BYTES + 1,
    stream() {
      streamCalls += 1;
      return { getReader: () => ({ read: async () => ({ done: true }), cancel() {} }) };
    }
  };
  await assert.rejects(
    manager.decodeAudioSource({ file }),
    error => error?.code === "audio-decode-size-limit"
  );
  assert.equal(streamCalls, 0);
});

test("loudness URL size budget rejects from Content-Length without starting a body reader", async () => {
  const previousFetch = globalThis.fetch;
  let readerCalls = 0;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => String(AUDIO_ANALYSIS_MAX_INPUT_BYTES + 1) },
    body: { getReader: () => { readerCalls += 1; return null; } }
  });
  try {
    await assert.rejects(
      new ModAudioManager3().decodeAudioSource({ url: "yu-music://oversized" }),
      error => error?.code === "audio-decode-size-limit"
    );
    assert.equal(readerCalls, 0);
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});

test("loudness URL analysis treats an absent Content-Length as unknown", async () => {
  const previousFetch = globalThis.fetch;
  const previousDocument = globalThis.document;
  let readCalls = 0;
  let releaseCalls = 0;
  const chunks = [new Uint8Array([1, 2]), new Uint8Array([3])];
  const reader = {
    async read() {
      const value = chunks[readCalls++];
      return value ? { done: false, value } : { done: true, value: undefined };
    },
    cancel() { releaseCalls += 1; return Promise.resolve(); },
    releaseLock() { releaseCalls += 1; }
  };
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    body: { getReader: () => reader }
  });
  try {
    delete globalThis.document;
    await assert.rejects(
      new ModAudioManager3().decodeAudioSource({ url: "https://example.test/chunked-audio" }),
      error => error?.code === "analysis-unrecognized-format"
    );
    assert.equal(readCalls, 3);
    assert.equal(releaseCalls, 1);
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("loudness URL size budget cancels an oversized response body", async () => {
  const previousFetch = globalThis.fetch;
  let cancelCalls = 0;
  let readerCalls = 0;
  const body = {
    cancel() { cancelCalls += 1; return Promise.resolve(); },
    getReader() { readerCalls += 1; return null; }
  };
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => String(AUDIO_ANALYSIS_MAX_INPUT_BYTES + 1) },
    body
  });
  try {
    await assert.rejects(
      new ModAudioManager3().decodeAudioSource({ url: "yu-music://oversized-body" }),
      error => error?.code === "audio-decode-size-limit"
    );
    assert.equal(cancelCalls, 1);
    assert.equal(readerCalls, 0);
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});

test("analysis does not fall back to an uncancellable response.arrayBuffer read", async () => {
  const previousFetch = globalThis.fetch;
  let arrayBufferCalls = 0;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    body: null,
    arrayBuffer: async () => {
      arrayBufferCalls += 1;
      return new ArrayBuffer(1);
    }
  });
  try {
    await assert.rejects(
      new ModAudioManager3().decodeAudioSource({ url: "yu-music://no-body" }),
      error => /取消可能なresponse body reader/.test(error?.message)
    );
    assert.equal(arrayBufferCalls, 0);
  } finally {
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});

test("playback abort after unlock does not allocate an Audio element", async () => {
  const previousAudio = globalThis.Audio;
  let audioConstructors = 0;
  let releaseResume;
  globalThis.Audio = class { constructor() { audioConstructors += 1; } };
  const manager = new ModAudioManager3();
  manager.context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: () => new Promise(resolve => { releaseResume = resolve; })
  };
  const controller = new AbortController();
  const pending = manager.play("asset://late-play", { signal: controller.signal });
  while (!releaseResume) await new Promise(resolve => setTimeout(resolve, 0));
  controller.abort();
  let settled = false;
  const observed = pending.finally(() => { settled = true; });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, false);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(settled, false);
  assert.equal(manager.pendingOperationOwners.size, 1);
  releaseResume();
  try {
    await assert.rejects(observed, error => error?.name === "AbortError");
    assert.equal(audioConstructors, 0);
    assert.equal(manager.pendingOperationOwners.size, 0);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("dispose uses AudioContext close as the hard boundary for a pending native owner", async () => {
  const manager = new ModAudioManager3();
  let closeCalls = 0;
  manager.context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: () => new Promise(() => {}),
    close: async () => { closeCalls += 1; }
  };
  const unlocking = manager.unlock();
  while (!manager.pendingOperationOwners.size) await new Promise(resolve => setTimeout(resolve, 0));
  const disposing = manager.dispose();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(closeCalls, 1);
  assert.equal(manager.pendingOperationOwners.size, 0);
  await Promise.all([unlocking, disposing]);
  assert.equal(manager.context, null);
});

test("playback abort from the element-created event stops before graph allocation", async () => {
  const previousAudio = globalThis.Audio;
  let audioConstructors = 0;
  let sourceCalls = 0;
  let gainCalls = 0;
  let srcAssignments = 0;
  let playCalls = 0;
  globalThis.Audio = class {
    constructor() {
      audioConstructors += 1;
      this.currentTime = 0;
      this.buffered = { length: 0 };
      this._src = "";
    }
    set src(value) { srcAssignments += 1; this._src = String(value); }
    get src() { return this._src; }
    addEventListener() {}
    removeEventListener() {}
    play() { playCalls += 1; return Promise.resolve(); }
  };
  const manager = new ModAudioManager3();
  manager.context = {
    state: "running",
    currentTime: 0,
    destination: {},
    createMediaElementSource() { sourceCalls += 1; return { connect() {}, disconnect() {} }; },
    createGain() { gainCalls += 1; return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
  };
  const controller = new AbortController();
  const events = [];
  try {
    await assert.rejects(
      manager.play("asset://created-abort", {
        signal: controller.signal,
        onEvent: event => {
          events.push(event);
          if (event === "Audio element created") controller.abort();
        }
      }),
      error => error?.name === "AbortError"
    );
    assert.deepEqual(events, ["Audio element created"]);
    assert.equal(audioConstructors, 1);
    assert.equal(sourceCalls, 0);
    assert.equal(gainCalls, 0);
    assert.equal(srcAssignments, 0);
    assert.equal(playCalls, 0);
    assert.equal(manager.handles.size, 0);
    assert.equal(manager.pendingOperationOwners.size, 0);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("playback abort from the src event stops before media play", async () => {
  const previousAudio = globalThis.Audio;
  let srcAssignments = 0;
  let playCalls = 0;
  let releaseCalls = 0;
  globalThis.Audio = class {
    constructor() { this.currentTime = 0; this.buffered = { length: 0 }; }
    set src(value) { srcAssignments += 1; this._src = String(value); }
    get src() { return this._src || ""; }
    addEventListener() {}
    removeEventListener() {}
    removeAttribute(name) { if (name === "src") this._src = ""; releaseCalls += 1; }
    load() { releaseCalls += 1; }
    pause() {}
    play() { playCalls += 1; return Promise.resolve(); }
  };
  const node = () => ({ connect() {}, disconnect() {} });
  const manager = new ModAudioManager3();
  manager.context = {
    state: "running",
    currentTime: 0,
    destination: {},
    createMediaElementSource: node,
    createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() {} })
  };
  const controller = new AbortController();
  const events = [];
  try {
    await assert.rejects(
      manager.play("asset://src-abort", {
        signal: controller.signal,
        onEvent: event => {
          events.push(event);
          if (event === "src assigned") controller.abort();
        }
      }),
      error => error?.name === "AbortError"
    );
    assert.deepEqual(events, ["Audio element created", "src assigned"]);
    assert.equal(srcAssignments, 1);
    assert.equal(playCalls, 0);
    assert.equal(releaseCalls, 2);
    assert.equal(manager.handles.size, 0);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("AudioManager observes error and ended events fired during src assignment", async () => {
  const previousAudio = globalThis.Audio;
  let currentTerminal = "error";
  let listenersReadyAtSrc = false;
  globalThis.Audio = class {
    constructor() {
      this.listeners = new Map();
      this.buffered = { length: 0 };
      this.duration = 10;
      this.currentTime = 0;
      this.error = new Error("early media error");
    }
    addEventListener(type, callback, options) {
      const listeners = this.listeners.get(type) || [];
      listeners.push({ callback, once: Boolean(options?.once) });
      this.listeners.set(type, listeners);
    }
    removeEventListener(type, callback) {
      this.listeners.set(type, (this.listeners.get(type) || []).filter(listener => listener.callback !== callback));
    }
    dispatch(type) {
      for (const listener of [...(this.listeners.get(type) || [])]) {
        listener.callback({ type });
        if (listener.once) this.removeEventListener(type, listener.callback);
      }
    }
    set src(value) {
      this._src = String(value);
      listenersReadyAtSrc = (this.listeners.get("error") || []).length === 1
        && (this.listeners.get("ended") || []).length === 1;
      this.dispatch(currentTerminal);
    }
    get src() { return this._src || ""; }
    play() { return Promise.resolve(); }
    pause() {}
    removeAttribute() { this._src = ""; }
    load() {}
  };
  try {
    for (const terminal of ["error", "ended"]) {
      currentTerminal = terminal;
      listenersReadyAtSrc = false;
      const manager = new ModAudioManager3();
      manager.context = {
        state: "running",
        currentTime: 0,
        destination: {},
        createMediaElementSource: () => ({ connect() {}, disconnect() {} }),
        createGain: () => ({ gain: { value: 1, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} })
      };
      const handleEvents = [];
      const options = {
        bus: "user-music",
        onHandleCreated: handle => handleEvents.push(["created", handle]),
        onEnded: handle => handleEvents.push(["ended", handle]),
        onError: handle => handleEvents.push(["error", handle]),
        onLost: (_handle, reason) => handleEvents.push(["lost", reason])
      };
      await assert.rejects(manager.play(`asset://early-${terminal}`, options), error => error?.name === "AbortError");
      assert.equal(listenersReadyAtSrc, true, `${terminal} listener must be registered before src assignment`);
      assert.equal(handleEvents.filter(([kind]) => kind === "created").length, 1);
      assert.equal(handleEvents.filter(([kind]) => kind === terminal).length, 1);
      assert.equal(handleEvents.filter(([kind]) => kind === "lost").length, 1);
      assert.equal(handleEvents.find(([kind]) => kind === "lost")[1], terminal);
      assert.equal(manager.handles.size, 0);
    }
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("immediate stop preempts a pending fade and settles the shared stop once", async () => {
  const previousSetTimeout = globalThis.setTimeout;
  const previousClearTimeout = globalThis.clearTimeout;
  const timers = new Map();
  let timerSequence = 0;
  let clearCalls = 0;
  globalThis.setTimeout = (callback, delay) => {
    const id = ++timerSequence;
    timers.set(id, { callback, delay });
    return id;
  };
  globalThis.clearTimeout = id => {
    clearCalls += 1;
    timers.delete(id);
  };
  try {
    const manager = new ModAudioManager3();
    manager.context = { currentTime: 4 };
    const automation = [];
    let stopCalls = 0;
    let pauseCalls = 0;
    const lost = [];
    const handle = {
      alive: true,
      ended: false,
      failed: false,
      disposed: false,
      fadeOut: 5,
      buffered: false,
      listeners: [],
      lifecycleListeners: new Set(),
      onLost: (_handle, reason) => lost.push(reason),
      source: { stop() { stopCalls += 1; }, disconnect() {} },
      element: {
        pause() { pauseCalls += 1; throw new Error("media pause failed during teardown"); },
        removeAttribute() {},
        load() {}
      },
      gain: {
        gain: {
          value: 1,
          cancelScheduledValues: time => automation.push(["cancel", time]),
          setValueAtTime: (value, time) => { automation.push(["set", value, time]); handle.gain.gain.value = value; },
          linearRampToValueAtTime: (value, time) => automation.push(["ramp", value, time])
        },
        disconnect() {}
      }
    };
    manager.handles.add(handle);

    const fade = manager.stop(handle, { fadeOut: 5 });
    const scheduled = [...timers.entries()][0];
    assert.ok(scheduled, "fade stop must schedule its natural completion");
    const originalTimerCallback = scheduled[1].callback;
    const immediate = manager.stop(handle, { immediate: true });
    assert.equal(immediate, fade, "the existing stop owner settles the shared promise");
    assert.equal(timers.size, 0, "immediate stop cancels the fade timer");
    assert.equal(clearCalls, 1);
    assert.equal(handle.gain.gain.value, 0);
    assert.deepEqual(automation.slice(-2), [["cancel", 4], ["set", 0, 4]]);
    assert.equal(stopCalls, 1);
    assert.equal(pauseCalls, 1);
    assert.equal(handle.disposed, true);
    assert.deepEqual(lost, ["disposed"]);

    originalTimerCallback();
    await fade;
    assert.equal(stopCalls, 1, "a stale fade callback cannot tear down twice");
    assert.equal(pauseCalls, 1);
    assert.deepEqual(lost, ["disposed"]);
  } finally {
    globalThis.setTimeout = previousSetTimeout;
    globalThis.clearTimeout = previousClearTimeout;
  }
});

test("a synchronous abort from media play still releases the handle", async () => {
  const previousAudio = globalThis.Audio;
  let audioConstructors = 0;
  let ownerController;
  globalThis.Audio = class {
    constructor() { audioConstructors += 1; this.duration = 0; }
    addEventListener() {}
    removeEventListener() {}
    removeAttribute() {}
    load() {}
    pause() {}
    play() {
      ownerController.abort();
      return new Promise(() => {});
    }
  };
  const node = () => ({ connect() {}, disconnect() {} });
  try {
    const manager = new ModAudioManager3();
    manager.context = {
      state: "running",
      currentTime: 0,
      destination: {},
      createMediaElementSource: node,
      createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() {} })
    };
    ownerController = new AbortController();
    await assert.rejects(
      manager.play("asset://sync-abort", { signal: ownerController.signal }),
      error => error?.name === "AbortError"
    );
    assert.equal(audioConstructors, 1);
    assert.equal(manager.handles.size, 0);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("isolated WAVE_FORMAT_EXTENSIBLE decoding starts and tears down its frame on playback abort", async () => {
  const previousDocument = globalThis.document;
  const previousAddEventListener = globalThis.addEventListener;
  const previousRemoveEventListener = globalThis.removeEventListener;
  const previousLocation = globalThis.location;
  const messages = [];
  let onMessage = null;
  let removed = false;
  const frame = {
    contentWindow: {
      postMessage(message) { messages.push(message); }
    },
    hidden: false,
    setAttribute() {},
    addEventListener(type, listener) {
      if (type === "load") queueMicrotask(listener);
    },
    remove() { removed = true; }
  };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = (type, listener) => { if (type === "message") onMessage = listener; };
  globalThis.removeEventListener = () => { onMessage = null; };
  globalThis.location = { origin: "http://127.0.0.1:4173" };
  try {
    const manager = new ModAudioManager3();
    manager.context = { decodeAudioData: async () => { throw new Error("main context must not decode"); } };
    const controller = new AbortController();
    const pending = manager.decodeAudioSource({ file: new Blob([extensibleWavBytes({ sampleFrames: 1 })]) }, controller.signal);
    while (!messages.length) await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(messages[0].type, "decode");
    controller.abort();
    await assert.rejects(pending, error => error?.name === "AbortError");
    assert.equal(messages.at(-1).type, "cancel");
    assert.equal(removed, true);
    assert.equal(onMessage, null);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousAddEventListener === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = previousAddEventListener;
    if (previousRemoveEventListener === undefined) delete globalThis.removeEventListener;
    else globalThis.removeEventListener = previousRemoveEventListener;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("ordinary ALAC M4A reaches the isolated native decoder before analysis budgeting rejects it", async () => {
  const previousDocument = globalThis.document;
  const previousAddEventListener = globalThis.addEventListener;
  const previousRemoveEventListener = globalThis.removeEventListener;
  const previousLocation = globalThis.location;
  const messages = [];
  let onMessage = null;
  let removed = false;
  const frame = {
    contentWindow: {
      postMessage(message) { messages.push(message); }
    },
    setAttribute() {},
    addEventListener(type, listener) {
      if (type === "load") queueMicrotask(listener);
    },
    remove() { removed = true; }
  };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = (type, listener) => { if (type === "message") onMessage = listener; };
  globalThis.removeEventListener = () => { onMessage = null; };
  globalThis.location = { origin: "http://127.0.0.1:4173" };
  try {
    const manager = new ModAudioManager3();
    manager.context = { decodeAudioData: async () => { throw new Error("main context must not decode"); } };
    const controller = new AbortController();
    const pending = manager.decodeAudioSource({ file: new Blob([mp4AudioBytes({ sampleEntry: "alac" })]) }, controller.signal);
    while (!messages.length) await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(messages[0].type, "decode");
    controller.abort();
    await assert.rejects(pending, error => error?.name === "AbortError");
    assert.equal(messages.at(-1).type, "cancel");
    assert.equal(removed, true);
    assert.equal(onMessage, null);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousAddEventListener === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = previousAddEventListener;
    if (previousRemoveEventListener === undefined) delete globalThis.removeEventListener;
    else globalThis.removeEventListener = previousRemoveEventListener;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("a delayed iframe load after abort cannot launch a decode", async () => {
  const previousDocument = globalThis.document;
  const previousAddEventListener = globalThis.addEventListener;
  const previousRemoveEventListener = globalThis.removeEventListener;
  const previousLocation = globalThis.location;
  const messages = [];
  let load = null;
  let onMessage = null;
  let removed = false;
  const frame = {
    contentWindow: { postMessage(message) { messages.push(message); } },
    setAttribute() {},
    addEventListener(type, listener) { if (type === "load") load = listener; },
    removeEventListener() {},
    remove() { removed = true; }
  };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = (type, listener) => { if (type === "message") onMessage = listener; };
  globalThis.removeEventListener = () => { onMessage = null; };
  globalThis.location = { origin: "http://127.0.0.1:4173" };
  try {
    const manager = new ModAudioManager3();
    manager.context = { decodeAudioData: async () => { throw new Error("main context must not decode"); } };
    const controller = new AbortController();
    const pending = manager.decodeAudioSource({ file: new Blob([pcmWavBytes({ sampleFrames: 1 })]) }, controller.signal);
    while (!load) await new Promise(resolve => setTimeout(resolve, 0));
    controller.abort();
    load();
    await assert.rejects(pending, error => error?.name === "AbortError");
    assert.deepEqual(messages.map(message => message.type), ["cancel"]);
    assert.equal(removed, true);
    assert.equal(onMessage, null);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousAddEventListener === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = previousAddEventListener;
    if (previousRemoveEventListener === undefined) delete globalThis.removeEventListener;
    else globalThis.removeEventListener = previousRemoveEventListener;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("repeated isolated decoder cancellation releases every frame and listener", async () => {
  const previousDocument = globalThis.document;
  const previousAddEventListener = globalThis.addEventListener;
  const previousRemoveEventListener = globalThis.removeEventListener;
  const previousLocation = globalThis.location;
  let load = null;
  let removedFrames = 0;
  let messageListeners = 0;
  const messages = [];
  const frame = {
    contentWindow: { postMessage(message) { messages.push(message); } },
    setAttribute() {},
    addEventListener(type, listener) { if (type === "load") load = listener; },
    removeEventListener() {},
    remove() { removedFrames += 1; }
  };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = (type) => { if (type === "message") messageListeners += 1; };
  globalThis.removeEventListener = (type) => { if (type === "message") messageListeners -= 1; };
  globalThis.location = { origin: "http://127.0.0.1:4173" };
  try {
    const manager = new ModAudioManager3();
    manager.context = { decodeAudioData: async () => { throw new Error("main context must not decode"); } };
    for (let index = 0; index < 10; index++) {
      load = null;
      const controller = new AbortController();
      const pending = manager.decodeAudioSource({ file: new Blob([pcmWavBytes({ sampleFrames: 1 })]) }, controller.signal);
      while (!load) await new Promise(resolve => setTimeout(resolve, 0));
      controller.abort();
      load();
      await assert.rejects(pending, error => error?.name === "AbortError");
    }
    assert.equal(removedFrames, 10);
    assert.equal(messageListeners, 0);
    assert.equal(messages.filter(message => message.type === "decode").length, 0);
    assert.equal(messages.filter(message => message.type === "cancel").length, 10);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousAddEventListener === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = previousAddEventListener;
    if (previousRemoveEventListener === undefined) delete globalThis.removeEventListener;
    else globalThis.removeEventListener = previousRemoveEventListener;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("an isolated decoder that never responds is bounded and cleaned up", async () => {
  const previousDocument = globalThis.document;
  const previousAddEventListener = globalThis.addEventListener;
  const previousRemoveEventListener = globalThis.removeEventListener;
  const previousLocation = globalThis.location;
  const messages = [];
  let onMessage = null;
  let removed = false;
  const frame = {
    contentWindow: { postMessage(message) { messages.push(message); } },
    setAttribute() {},
    addEventListener(type, listener) { if (type === "load") queueMicrotask(listener); },
    removeEventListener() {},
    remove() { removed = true; }
  };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = (type, listener) => { if (type === "message") onMessage = listener; };
  globalThis.removeEventListener = () => { onMessage = null; };
  globalThis.location = { origin: "http://127.0.0.1:4173" };
  try {
    const manager = new ModAudioManager3();
    manager.context = { decodeAudioData: async () => { throw new Error("main context must not decode"); } };
    await assert.rejects(
      manager.decodeAudioSource({ file: new Blob([pcmWavBytes({ sampleFrames: 1 })]), timeoutMs: 5 }),
      error => error?.code === "audio-decode-timeout"
    );
    assert.deepEqual(messages.map(message => message.type), ["decode", "cancel"]);
    assert.equal(removed, true);
    assert.equal(onMessage, null);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousAddEventListener === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = previousAddEventListener;
    if (previousRemoveEventListener === undefined) delete globalThis.removeEventListener;
    else globalThis.removeEventListener = previousRemoveEventListener;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("an isolated decoder without close does not falsely acknowledge cancellation", async () => {
  const source = await readFile(new URL("../src/audio3/music-decode-frame.js", import.meta.url), "utf8");
  const messages = [];
  let onMessage = null;
  let decodeStarted = false;
  let releaseDecode = null;
  const parent = { postMessage(message) { messages.push(message); } };
  const sandbox = {
    parent,
    addEventListener(type, listener) {
      if (type === "message") onMessage = listener;
    }
  };
  runInNewContext(source, sandbox);
  assert.equal(typeof onMessage, "function");
  // Install a constructor that exposes no close method so the test can
  // control the in-flight decode through the iframe's hard owner boundary.
  sandbox.OfflineAudioContext = class {
    decodeAudioData() {
      decodeStarted = true;
      return new Promise(resolve => { releaseDecode = resolve; });
    }
  };
  onMessage({
    source: parent,
    data: {
      type: "decode",
      id: "no-close",
      bytes: runInNewContext("new ArrayBuffer(1)", sandbox),
      predecode: { estimatedDecodedBytes: 4, estimatedWorkingBytes: 12, transientBytes: 9 }
    }
  });
  assert.equal(decodeStarted, true);
  onMessage({ source: parent, data: { type: "cancel", id: "no-close" } });
  await Promise.resolve();
  assert.deepEqual(messages, []);
  releaseDecode?.({ numberOfChannels: 0 });
  await new Promise(resolve => setImmediate(resolve));
});

test("isolated decoder rejects oversized PCM output before copying channel data", async () => {
  const source = await readFile(new URL("../src/audio3/music-decode-frame.js", import.meta.url), "utf8");
  const messages = [];
  let onMessage = null;
  let channelReads = 0;
  const parent = { postMessage(message) { messages.push(message); } };
  const sandbox = {
    parent,
    addEventListener(type, listener) {
      if (type === "message") onMessage = listener;
    }
  };
  runInNewContext(source, sandbox);
  sandbox.OfflineAudioContext = class {
    decodeAudioData() {
      return Promise.resolve({
        numberOfChannels: 2,
        length: Math.floor(AUDIO_ANALYSIS_MAX_DECODED_BYTES / 4) + 1,
        sampleRate: 48000,
        getChannelData() {
          channelReads += 1;
          return new Float32Array(1);
        }
      });
    }
  };
  onMessage({
    source: parent,
    data: {
      type: "decode",
      id: "oversized-pcm",
      bytes: runInNewContext("new ArrayBuffer(1)", sandbox),
      maxDecodedBytes: AUDIO_ANALYSIS_MAX_DECODED_BYTES,
      maxWorkingBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES,
      maxChannels: 32,
      predecode: { estimatedDecodedBytes: 4, estimatedWorkingBytes: 12, transientBytes: 9 }
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages[0]?.type, "error");
  assert.equal(messages[0]?.code, "audio-decode-size-limit");
  assert.equal(channelReads, 0);
});

test("isolated decoder admits an ordinary stereo WAV-sized input before native decode", async () => {
  const source = await readFile(new URL("../src/audio3/music-decode-frame.js", import.meta.url), "utf8");
  const messages = [];
  let onMessage = null;
  let decodeCalls = 0;
  const parent = { postMessage(message) { messages.push(message); } };
  const sandbox = {
    parent,
    addEventListener(type, listener) {
      if (type === "message") onMessage = listener;
    }
  };
  runInNewContext(source, sandbox);
  const ordinaryBytes = 44 + (44100 * 60 * 2 * 2);
  sandbox.OfflineAudioContext = class {
    decodeAudioData() {
      decodeCalls += 1;
      return Promise.resolve({
        numberOfChannels: 2,
        length: 44100 * 60,
        sampleRate: 44100,
        getChannelData: () => new Float32Array(1)
      });
    }
  };
  onMessage({
    source: parent,
    data: {
      type: "decode",
      id: "ordinary-wav",
      bytes: runInNewContext(`new ArrayBuffer(${ordinaryBytes})`, sandbox),
      maxInputBytes: AUDIO_ANALYSIS_MAX_INPUT_BYTES,
      maxDecodedBytes: AUDIO_ANALYSIS_MAX_DECODED_BYTES,
      maxWorkingBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES,
      maxChannels: 32,
      predecode: {
        estimatedDecodedBytes: 2 * (44100 * 60) * 4,
        estimatedWorkingBytes: 2 * (44100 * 60) * 4 + (44100 * 60 * 8),
        transientBytes: ordinaryBytes + (2 * (44100 * 60) * 4 * 2)
      }
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages[0]?.type, "decoded");
  assert.equal(decodeCalls, 1);
});

test("isolated decoder rejects a clearly oversized pre-decode input before native decode", async () => {
  const source = await readFile(new URL("../src/audio3/music-decode-frame.js", import.meta.url), "utf8");
  const messages = [];
  let onMessage = null;
  let decodeCalls = 0;
  const parent = { postMessage(message) { messages.push(message); } };
  const sandbox = {
    parent,
    addEventListener(type, listener) {
      if (type === "message") onMessage = listener;
    }
  };
  runInNewContext(source, sandbox);
  sandbox.OfflineAudioContext = class {
    decodeAudioData() {
      decodeCalls += 1;
      return Promise.resolve({ numberOfChannels: 1, length: 1, sampleRate: 48000, getChannelData: () => new Float32Array(1) });
    }
  };
  const encodedBytes = 1024;
  onMessage({
    source: parent,
    data: {
      type: "decode",
      id: "predecode-budget",
      bytes: runInNewContext(`new ArrayBuffer(${encodedBytes})`, sandbox),
      maxInputBytes: AUDIO_ANALYSIS_MAX_INPUT_BYTES,
      maxDecodedBytes: AUDIO_ANALYSIS_MAX_DECODED_BYTES,
      maxWorkingBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES,
      maxChannels: 32,
      predecode: {
        estimatedDecodedBytes: AUDIO_ANALYSIS_MAX_DECODED_BYTES,
        estimatedWorkingBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES + 1,
        transientBytes: AUDIO_ANALYSIS_MAX_WORKING_BYTES + 1
      }
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages[0]?.type, "error");
  assert.equal(messages[0]?.code, "audio-decode-size-limit");
  assert.equal(decodeCalls, 0);
});

test("analysis refuses an unavailable isolated decoder instead of borrowing playback", async () => {
  const previousDocument = globalThis.document;
  let playbackDecodeCalls = 0;
  try {
    delete globalThis.document;
    const manager = new ModAudioManager3();
    manager.context = {
      decodeAudioData: async () => {
        playbackDecodeCalls += 1;
        return new ArrayBuffer(0);
      }
    };
    await assert.rejects(
      manager.decodeAudioSource({ file: new Blob([pcmWavBytes({ sampleFrames: 1 })]) }),
      error => /独立した音源デコーダー/.test(error?.message)
    );
    assert.equal(playbackDecodeCalls, 0);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("analysis refuses an uncancellable file reader before starting arrayBuffer", async () => {
  const manager = new ModAudioManager3();
  let arrayBufferCalls = 0;
  const file = {
    arrayBuffer: async () => {
      arrayBufferCalls += 1;
      return new ArrayBuffer(1);
    }
  };
  await assert.rejects(
    manager.decodeAudioSource({ file }),
    error => /取消可能なstream reader/.test(error?.message)
  );
  assert.equal(arrayBufferCalls, 0);
});

test("analysis refuses a stream reader without a cancellation boundary", async () => {
  const manager = new ModAudioManager3();
  let readCalls = 0;
  let releaseCalls = 0;
  const reader = {
    read: async () => {
      readCalls += 1;
      return { done: true, value: undefined };
    },
    releaseLock() { releaseCalls += 1; }
  };
  await assert.rejects(
    manager.decodeAudioSource({ file: { stream: () => ({ getReader: () => reader }) } }),
    error => /取消可能なstream reader/.test(error?.message)
  );
  assert.equal(readCalls, 0);
  assert.equal(releaseCalls, 1);
});

test("production safety Limiter Worklet delays by 5ms and links the stereo ceiling with preallocated state", async t => {
  let Processor = null;
  class AudioWorkletProcessorHarness {
    constructor() {
      this.messages = [];
      this.port = { postMessage: message => this.messages.push(message) };
    }
  }
  const scope = {
    AudioWorkletProcessor: AudioWorkletProcessorHarness,
    registerProcessor(name, value) {
      assert.equal(name, "yu-music-safety-limiter");
      Processor = value;
    },
    sampleRate: 48000
  };
  for (const [key, value] of Object.entries(scope)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : Reflect.deleteProperty(globalThis, key));
  }
  await import("../src/audio3/music-limiter-worklet.js?production-safety");
  assert.equal(typeof Processor, "function");

  const delayOnly = new Processor();
  const left = new Float32Array(2048);
  const right = new Float32Array(2048);
  for (let index = 0; index < left.length; index++) {
    left[index] = index / left.length;
    right[index] = -left[index];
  }
  const delayFrames = Math.ceil(48000 * .005);
  const delayOutput = [new Float32Array(left.length), new Float32Array(right.length)];
  delayOnly.process([[left, right]], [delayOutput], { enabled: new Float32Array([0]), ceiling: new Float32Array([.5]) });
  assert.equal(delayFrames, 240);
  assert.ok(delayOutput[0].subarray(0, delayFrames).every(value => value === 0));
  assert.ok(delayOutput[0].subarray(delayFrames).every((value, index) => value === left[index]));
  assert.ok(delayOutput[1].subarray(delayFrames).every((value, index) => value === right[index]));

  const limiter = new Processor();
  const stereoLeft = new Float32Array(2048).fill(.25);
  const stereoRight = new Float32Array(2048);
  stereoRight[1000] = .9;
  const output = [new Float32Array(stereoLeft.length), new Float32Array(stereoRight.length)];
  const queue = limiter.peakValues;
  const leftDelay = limiter.delayLeft;
  limiter.process([[stereoLeft, stereoRight]], [output], { enabled: new Float32Array([1]), ceiling: new Float32Array([.5]) });
  const maxOutput = Math.max(...output[0].map(value => Math.abs(value)), ...output[1].map(value => Math.abs(value)));
  assert.ok(maxOutput <= .5 + 1e-7);
  assert.ok(output[0][1000] < .25, "a right-channel lookahead peak should reduce the delayed left channel");
  assert.equal(limiter.peakValues, queue);
  assert.equal(limiter.delayLeft, leftDelay);
});
