const PERF_MARKS = Object.freeze([
  "select",
  "persist settings start",
  "persist settings end",
  "resolveTrackSource start",
  "resolveTrackSource end",
  "convertFileSrc complete",
  "backend.play start",
  "transport fallback",
  "Audio element created",
  "src assigned",
  "loadstart",
  "loadedmetadata",
  "loadeddata",
  "canplay",
  "canplaythrough",
  "element.play() called",
  "element.play() resolved",
  "commitPlayback",
  "playing"
]);

function clockNow() {
  return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
}

export function isMusicPerformanceDebugEnabled(scope = globalThis) {
  if (scope?.__YU_MUSIC_PERF__ === true) return true;
  try {
    if (scope?.localStorage?.getItem("yu.musicPerformance") === "1") return true;
  } catch {}
  try {
    const search = String(scope?.location?.search || "");
    return new URLSearchParams(search).get("musicPerf") === "1";
  } catch {
    return false;
  }
}

function cloneTrace(trace) {
  if (!trace) return null;
  return {
    id: trace.id,
    source: trace.source,
    trackId: trace.trackId,
    transport: trace.transport || null,
    requireCommit: Boolean(trace.requireCommit),
    requirePersistEnd: Boolean(trace.requirePersistEnd),
    startedAt: trace.startedAt,
    marks: { ...trace.marks },
    total: trace.total ?? null,
    rebufferCount: trace.rebufferCount || 0,
    rebufferTotalDuration: Number((trace.rebufferTotalDuration || 0).toFixed(3)),
    bufferedSecondsAhead: Number.isFinite(trace.bufferedSecondsAhead) ? Number(trace.bufferedSecondsAhead.toFixed(3)) : null,
    completed: Boolean(trace.completed),
    cancelled: Boolean(trace.cancelled)
  };
}

export class MusicPerformanceDiagnostics {
  constructor({ enabled = isMusicPerformanceDebugEnabled, now = clockNow, logger = console.info } = {}) {
    this.enabled = enabled;
    this.now = now;
    this.logger = logger;
    this.override = null;
    this.sequence = 0;
    this.active = null;
    this.last = null;
  }

  isEnabled() {
    if (this.override != null) return this.override;
    return typeof this.enabled === "function" ? Boolean(this.enabled()) : Boolean(this.enabled);
  }

  setEnabled(value = true) {
    this.override = Boolean(value);
    return this.isEnabled();
  }

  begin({ source = "unknown", trackId = null, requireCommit = false, requirePersistEnd = false } = {}) {
    if (!this.isEnabled()) return null;
    // A new user action supersedes any trace whose media events can still
    // arrive. Keeping it active would let an old handle overwrite the
    // current diagnostic result.
    this.cancel(this.active);
    const trace = {
      id: ++this.sequence,
      source: String(source || "unknown"),
      trackId: trackId == null ? null : String(trackId),
      transport: null,
      requireCommit: Boolean(requireCommit),
      requirePersistEnd: Boolean(requirePersistEnd),
      startedAt: this.now(),
      marks: Object.create(null),
      rebufferCount: 0,
      rebufferTotalDuration: 0,
      bufferedSecondsAhead: null,
      rebuffering: false,
      rebufferStartedAt: null,
      total: null,
      completed: false,
      cancelled: false,
      finishQueued: false
    };
    this.active = trace;
    this.mark(trace, "select");
    return trace;
  }

  mark(trace, label, at = this.now()) {
    if (!trace || trace.cancelled || !PERF_MARKS.includes(label) || Object.hasOwn(trace.marks, label)) return null;
    // The click-to-playing total is complete at the actual media event. A
    // persistence tail may finish afterward and is still recorded for
    // diagnosis, but it must not extend the latency measurement.
    if (trace.completed && label !== "persist settings end") return null;
    const elapsed = Math.max(0, Number(at) - Number(trace.startedAt));
    trace.marks[label] = Number(elapsed.toFixed(3));
    if (trace.completed) {
      if (this.last?.id === trace.id) this.last = cloneTrace(trace);
      if (label === "persist settings end") this.logTrace(trace);
      return trace.marks[label];
    }
    if (label === "playing" || label === "commitPlayback") this.finishWhenReady(trace);
    return trace.marks[label];
  }

  setTransport(trace, transport) {
    if (!trace || trace.cancelled || !transport) return null;
    trace.transport = String(transport);
    if (this.last?.id === trace.id) this.last = cloneTrace(trace);
    return trace.transport;
  }

  recordPlayback(trace, event, { bufferedSecondsAhead = null, at = this.now() } = {}) {
    if (!trace || trace.cancelled) return null;
    if (Number.isFinite(Number(bufferedSecondsAhead))) trace.bufferedSecondsAhead = Math.max(0, Number(bufferedSecondsAhead));
    const label = String(event || "");
    if (label === "waiting" || label === "stalled") {
      if (!trace.rebuffering) {
        trace.rebuffering = true;
        trace.rebufferCount += 1;
        trace.rebufferStartedAt = at;
      }
    } else if (label === "playing" || label === "playing after waiting" || label === "error") {
      if (trace.rebuffering) {
        trace.rebufferTotalDuration += Math.max(0, Number(at) - Number(trace.rebufferStartedAt || at));
        trace.rebuffering = false;
        trace.rebufferStartedAt = null;
      }
    }
    if (this.last?.id === trace.id) this.last = cloneTrace(trace);
    return cloneTrace(trace);
  }

  finishWhenReady(trace) {
    if (!trace || trace.completed || trace.cancelled || trace.finishQueued || !Object.hasOwn(trace.marks, "playing")) return;
    if (trace.requireCommit && !Object.hasOwn(trace.marks, "commitPlayback")) return;
    trace.finishQueued = true;
    const finish = () => {
      trace.finishQueued = false;
      if (trace.completed || trace.cancelled) return;
      trace.completed = true;
      trace.total = trace.marks.playing ?? null;
      this.last = cloneTrace(trace);
      if (this.active === trace) this.active = null;
      this.logTrace(trace);
    };
    if (typeof queueMicrotask === "function") queueMicrotask(finish);
    else Promise.resolve().then(finish);
  }

  logTrace(trace) {
    const lines = ["[MusicPerf]"];
    lines.push(`track ${trace.trackId || "?"} (${trace.source})`);
    for (const label of PERF_MARKS) {
      if (Object.hasOwn(trace.marks, label)) lines.push(`${label.padEnd(23)} ${trace.marks[label].toFixed(1)}ms`);
    }
    lines.push(`TOTAL${" ".repeat(18)} ${(trace.total ?? 0).toFixed(1)}ms`);
    lines.push(`transport${" ".repeat(15)} ${trace.transport || "unknown"}`);
    lines.push(`rebuffer count${" ".repeat(10)} ${trace.rebufferCount || 0}`);
    lines.push(`rebuffer total${" ".repeat(9)} ${(trace.rebufferTotalDuration || 0).toFixed(1)}ms`);
    if (Number.isFinite(trace.bufferedSecondsAhead)) lines.push(`buffered ahead${" ".repeat(8)} ${trace.bufferedSecondsAhead.toFixed(1)}s`);
    try { this.logger(lines.join("\n")); } catch {}
  }

  cancel(trace) {
    if (!trace || trace.completed) return;
    trace.cancelled = true;
    if (this.active === trace) this.active = null;
  }

  snapshot() {
    return {
      enabled: this.isEnabled(),
      active: cloneTrace(this.active),
      last: cloneTrace(this.last)
    };
  }
}

export const MUSIC_PERFORMANCE_MARKS = PERF_MARKS;
