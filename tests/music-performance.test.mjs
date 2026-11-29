import test from "node:test";
import assert from "node:assert/strict";
import {
  isMusicPerformanceDebugEnabled,
  MusicPerformanceDiagnostics
} from "../src/audio3/music-performance.js";

test("music performance diagnostics records the click-to-playing phases and logs only when enabled", async () => {
  let now = 100;
  const logs = [];
  const diagnostics = new MusicPerformanceDiagnostics({
    enabled: false,
    now: () => now,
    logger: message => logs.push(message)
  });
  assert.equal(diagnostics.begin({ source: "manual-select", trackId: "song" }), null);
  diagnostics.setEnabled(true);
  const trace = diagnostics.begin({ source: "manual-select", trackId: "song" });
  now = 102;
  diagnostics.mark(trace, "resolveTrackSource start");
  now = 104;
  diagnostics.mark(trace, "resolveTrackSource end");
  now = 106;
  diagnostics.mark(trace, "backend.play start");
  now = 120;
  diagnostics.mark(trace, "loadedmetadata");
  now = 150;
  diagnostics.mark(trace, "playing");
  await Promise.resolve();

  const snapshot = diagnostics.snapshot();
  assert.equal(snapshot.active, null);
  assert.equal(snapshot.last.trackId, "song");
  assert.equal(snapshot.last.marks.select, 0);
  assert.equal(snapshot.last.marks.playing, 50);
  assert.match(logs[0], /\[MusicPerf\]/);
  assert.match(logs[0], /TOTAL/);
});

test("music performance debug flag accepts an explicit global or query switch", () => {
  assert.equal(isMusicPerformanceDebugEnabled({ __YU_MUSIC_PERF__: true }), true);
  assert.equal(isMusicPerformanceDebugEnabled({ location: { search: "?musicPerf=1" } }), true);
  assert.equal(isMusicPerformanceDebugEnabled({ location: { search: "?musicPerf=0" } }), false);
});

test("click-to-playing total closes at playing while persistence can finish afterward", async () => {
  let now = 0;
  const logs = [];
  const diagnostics = new MusicPerformanceDiagnostics({ enabled: true, now: () => now, logger: message => logs.push(message) });
  const trace = diagnostics.begin({ source: "manual-select", trackId: "song", requireCommit: true, requirePersistEnd: true });
  now = 10;
  diagnostics.mark(trace, "commitPlayback");
  now = 40;
  diagnostics.mark(trace, "playing");
  await Promise.resolve();
  assert.equal(diagnostics.snapshot().active, null);
  assert.equal(diagnostics.snapshot().last.total, 40);

  now = 90;
  diagnostics.mark(trace, "persist settings end");
  assert.equal(diagnostics.snapshot().last.total, 40);
  assert.equal(diagnostics.snapshot().last.marks["persist settings end"], 90);
  assert.match(logs.at(-1), /persist settings end/);
});

test("starting a newer trace invalidates late events from the previous action", async () => {
  const diagnostics = new MusicPerformanceDiagnostics({ enabled: true, logger: () => {} });
  const first = diagnostics.begin({ source: "manual-select", trackId: "a" });
  const second = diagnostics.begin({ source: "manual-select", trackId: "b" });
  diagnostics.mark(first, "playing");
  diagnostics.mark(second, "playing");
  await Promise.resolve();
  assert.equal(diagnostics.snapshot().last.trackId, "b");
});

test("playback diagnostics records rebuffer episodes and buffered-ahead time", async () => {
  let now = 0;
  const diagnostics = new MusicPerformanceDiagnostics({ enabled: true, now: () => now, logger: () => {} });
  const trace = diagnostics.begin({ source: "manual-select", trackId: "song", requireCommit: true });
  diagnostics.mark(trace, "commitPlayback");
  now = 10;
  diagnostics.mark(trace, "playing");
  await Promise.resolve();
  now = 100;
  diagnostics.recordPlayback(trace, "waiting");
  now = 120;
  diagnostics.recordPlayback(trace, "progress", { bufferedSecondsAhead: 1.75 });
  now = 260;
  diagnostics.recordPlayback(trace, "playing after waiting", { bufferedSecondsAhead: 4.5 });
  const snapshot = diagnostics.snapshot().last;
  assert.equal(snapshot.rebufferCount, 1);
  assert.equal(snapshot.rebufferTotalDuration, 160);
  assert.equal(snapshot.bufferedSecondsAhead, 4.5);
});
