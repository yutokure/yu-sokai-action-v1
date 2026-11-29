import { analyzeLoudnessChannels } from "./loudness-analyzer.js";

async function analyze({ channels, sampleRate }, send) {
  let lastPhase = null;
  let lastReport = -Infinity;
  try {
    const result = await analyzeLoudnessChannels(channels, sampleRate, {
      yieldWork: false,
      onProgress(progress) {
        if (progress.phase === "complete") return;
        const now = performance.now();
        if (progress.phase === lastPhase && now - lastReport < 150 && progress.processedFrames !== progress.totalFrames) return;
        lastPhase = progress.phase;
        lastReport = now;
        send({ type: "progress", progress });
      }
    });
    send({ type: "result", result });
  } catch (error) {
    send({ type: "error", code: error?.code, message: error?.message });
  }
}

if (globalThis.process?.versions?.node) {
  const { parentPort } = await import("node:worker_threads");
  parentPort.once("message", message => analyze(message, data => parentPort.postMessage(data)));
} else {
  globalThis.addEventListener("message", event => analyze(event.data, data => globalThis.postMessage(data)), { once: true });
}
