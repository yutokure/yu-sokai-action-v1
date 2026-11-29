import {
  AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  AUDIO_ANALYSIS_MAX_WORKING_BYTES,
  audioAnalysisMemoryForShape,
  audioAnalysisSizeLimitError
} from "./audio-analysis-budget.js";
import { unsupportedLoudnessLayoutError } from "./loudness-analyzer.js";

function workerError(code, message) {
  return Object.assign(new Error(message), { code, retryable: true });
}

function analysisAbortError(signal) {
  return signal?.reason instanceof Error ? signal.reason : new DOMException("音源解析を中止しました", "AbortError");
}

export async function analyzeInLoudnessWorker(audioBuffer, { signal, onProgress } = {}) {
  if (signal?.aborted) throw analysisAbortError(signal);
  const count = Number(audioBuffer?.numberOfChannels);
  if (count !== 1 && count !== 2) throw unsupportedLoudnessLayoutError(count);
  const channels = Array.from({ length: count }, (_, index) => audioBuffer.getChannelData(index));
  const frames = channels[0].length;
  if (channels.some(channel => !(channel instanceof Float32Array) || channel.length !== frames)) {
    throw workerError("analysis-invalid-pcm", "音源のチャンネルデータが不正です");
  }
  const memory = audioAnalysisMemoryForShape(count, frames);
  if (memory.decodedBytes > AUDIO_ANALYSIS_MAX_DECODED_BYTES || memory.workingBytes > AUDIO_ANALYSIS_MAX_WORKING_BYTES) {
    throw audioAnalysisSizeLimitError();
  }
  // The isolated decoder already transfers independent PCM buffers into this
  // realm. Forward ownership directly so the calculation creates no PCM copy.
  const transfer = [...new Set(channels.map(channel => channel.buffer))];
  const sampleRate = audioBuffer.sampleRate;
  const url = new URL("./music-loudness-worker.js", import.meta.url);
  let worker;
  try {
    if (typeof globalThis.Worker === "function") worker = new Worker(url, { type: "module" });
    else if (globalThis.process?.versions?.node) {
      const { Worker } = await import("node:worker_threads");
      if (signal?.aborted) throw analysisAbortError(signal);
      worker = new Worker(url, { execArgv: [] });
    }
  } catch (error) {
    if (signal?.aborted) throw analysisAbortError(signal);
    throw workerError("analysis-worker-unavailable", String(error?.message || "音量解析Workerを開始できません"));
  }
  if (!worker) throw workerError("analysis-worker-unavailable", "この環境では音量解析Workerを利用できません");
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", abort);
      // Worker termination is the physical cancellation boundary. Node also
      // reports asynchronous termination, which the analysis owner awaits.
      Promise.resolve(worker.terminate()).then(() => callback(value), reject);
    };
    const abort = () => finish(reject, analysisAbortError(signal));
    const fail = error => finish(reject, workerError("analysis-worker-failed", error?.message || "音量解析Workerが終了しました"));
    const receive = data => {
      if (settled) return;
      if (data?.type === "progress") onProgress?.(data.progress);
      else if (data?.type === "result") finish(resolve, data.result);
      else if (data?.type === "error") finish(reject, Object.assign(new Error(data.message), { code: data.code }));
      else fail(null);
    };
    if (typeof worker.addEventListener === "function") {
      worker.addEventListener("message", event => receive(event.data));
      worker.addEventListener("error", fail);
      worker.addEventListener("messageerror", fail);
    } else {
      worker.on("message", receive);
      worker.on("error", fail);
      worker.on("messageerror", fail);
      worker.on("exit", () => fail(null));
    }
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) return abort();
    try { worker.postMessage({ channels, sampleRate }, transfer); }
    catch (error) { fail(error); }
  });
}
