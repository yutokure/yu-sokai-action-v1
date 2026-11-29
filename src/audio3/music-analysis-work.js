import { t } from "../localization/index.js";
import "../localization/ja-music.js";

export const ANALYSIS_PHASE_LABELS = Object.freeze({
  get source() { return t("music.analysis.phase.source"); },
  get read() { return t("music.analysis.phase.read"); },
  get decode() { return t("music.analysis.phase.decode"); },
  get loudness() { return t("music.analysis.phase.loudness"); },
  get peak() { return t("music.analysis.phase.peak"); },
  get verify() { return t("music.analysis.phase.verify"); },
  get save() { return t("music.analysis.phase.save"); }
});

const STAGE_STALL_MS = Object.freeze({
  waiting: 15000, source: 15000, read: 15000, decode: 20000, loudness: 15000, peak: 15000, verify: 15000, save: 10000
});

const STAGE_MAX_MS = Object.freeze({ read: 60000, decode: 25000 });

const PHASES = Object.freeze({
  resolve: "source", "fetch-start": "read", "fetch-response": "read", "read-stream": "read",
  "predecode-budget": "decode", "iframe-create": "decode", "iframe-load": "decode", "decoder-start": "decode",
  "decode-audio-data": "decode", "decoded-budget": "decode", "channel-transfer": "decode",
  "source-persist": "source", analyze: "loudness", "k-weighting": "loudness", "true-peak": "peak", verify: "verify", persist: "save"
});

export function musicAnalysisTimedOut(error) {
  return error?.code === "analysis-deadline" || error?.code === "audio-decode-timeout"
    || error?.name === "TimeoutError" || /timeout/i.test(String(error?.code || ""));
}

export function createMusicAnalysisWork(controller, { now, setTimer, clearTimer }, onProgress) {
  const startedAt = now();
  let phaseStartedAt = startedAt;
  let lastProgressAt = startedAt;
  let lastPublishedAt = -Infinity;
  let timer;
  let phase = "waiting";
  let progressed = 0;
  let total = 0;
  let absoluteLimit = STAGE_STALL_MS.waiting;

  function publish(current) {
    lastPublishedAt = current;
    onProgress();
  }

  function checkDeadline() {
    clearTimer(timer);
    if (controller.signal.aborted) return;
    const current = now();
    const remaining = Math.min(absoluteLimit - (current - phaseStartedAt), STAGE_STALL_MS[phase] - (current - lastProgressAt));
    if (remaining <= 0) {
      const error = Object.assign(new Error("音源解析の処理期限を超えました"), { code: "analysis-deadline", phase });
      controller.abort(error);
      return;
    }
    if (current - lastPublishedAt >= 200) publish(current);
    timer = setTimer(checkDeadline, Math.min(200, remaining));
    timer?.unref?.();
  }

  function report(event) {
    const nextPhase = PHASES[event.phase];
    if (!nextPhase || controller.signal.aborted) return;
    const changed = nextPhase !== phase;
    const current = now();
    if (changed) {
      phase = nextPhase;
      phaseStartedAt = current;
      lastProgressAt = current;
      progressed = 0;
      total = 0;
      absoluteLimit = STAGE_MAX_MS[phase] ?? STAGE_STALL_MS[phase];
    }
    const completedUnits = Number(event.processedFrames ?? event.processedBytes) || 0;
    const totalUnits = Number(event.totalFrames ?? event.totalBytes) || 0;
    if (completedUnits > progressed) {
      progressed = completedUnits;
      lastProgressAt = current;
    }
    total = Math.max(total, totalUnits);
    if (phase === "loudness" || phase === "peak") {
      // The worker reports channel frames at the decode sample rate. Keep a
      // scalable hard limit as well as the shorter no-progress deadline.
      absoluteLimit = Math.max(45000, 30000 + 1500 * total / 44100);
    }
    if (changed || current - lastPublishedAt >= 150) {
      publish(current);
    }
    checkDeadline();
  }

  checkDeadline();
  return {
    report,
    close: () => clearTimer(timer),
    snapshot: () => ({ phase, progressed, total, elapsedMs: Math.max(0, now() - startedAt) })
  };
}

export function waitForMusicAnalysis(operation, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason ?? new DOMException("音源解析を中止しました", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    operation.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    if (signal.aborted) abort();
  });
}
