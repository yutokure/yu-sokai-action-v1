const activeDecodes = new Map();
const terminalDecodes = new Set();
const MAX_TERMINAL_DECODES = 128;
const DEFAULT_MAX_INPUT_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_DECODED_BYTES = 256 * 1024 * 1024;
const DEFAULT_MAX_WORKING_BYTES = 384 * 1024 * 1024;
const DEFAULT_MAX_CHANNELS = 32;
function rememberTerminal(id) {
  terminalDecodes.add(id);
  while (terminalDecodes.size > MAX_TERMINAL_DECODES) terminalDecodes.delete(terminalDecodes.values().next().value);
}

function closeContext(context) {
  try {
    return Promise.resolve(context?.close?.()).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}

function notifyParent(message, transfer = []) {
  try { globalThis.parent?.postMessage?.(message, "*", transfer); }
  catch { /* the parent realm is already gone */ }
}

function decoderError(error) {
  return String(error?.message || error || "音源のデコードに失敗しました").slice(0, 240);
}

function decoderErrorCode(error) {
  if (typeof error?.code === "string") return error.code.slice(0, 80);
  if (error?.name === "NotSupportedError") return "analysis-unsupported-format";
  if (error?.name === "EncodingError" || error?.name === "DataError") return "analysis-invalid-format";
  return "audio-decode-error";
}

function audioAnalysisMemoryForShape(channelCount, sampleFrames) {
  const channels = Number(channelCount);
  const length = Number(sampleFrames);
  const maxChannels = DEFAULT_MAX_CHANNELS;
  if (
    !Number.isSafeInteger(channels)
    || channels < 1
    || channels > maxChannels
    || !Number.isSafeInteger(length)
    || length < 0
  ) return { decodedBytes: Number.POSITIVE_INFINITY, workingBytes: Number.POSITIVE_INFINITY };
  const decodedBytes = channels * length * 4;
  const workingBytes = decodedBytes + length * 8;
  if (!Number.isSafeInteger(decodedBytes) || !Number.isSafeInteger(workingBytes)) {
    return { decodedBytes: Number.POSITIVE_INFINITY, workingBytes: Number.POSITIVE_INFINITY };
  }
  return { decodedBytes, workingBytes };
}

function audioAnalysisSizeLimitError() {
  const error = new Error("音源分析のメモリ予算を超えました");
  error.code = "audio-decode-size-limit";
  return error;
}

function predecodeMemoryForInput(encodedBytes, maxInputBytes, maxDecodedBytes, maxWorkingBytes, predecode) {
  const input = Number(encodedBytes);
  const estimatedDecodedBytes = Number(predecode?.estimatedDecodedBytes);
  const estimatedWorkingBytes = Number(predecode?.estimatedWorkingBytes);
  const transientBytes = Number(predecode?.transientBytes);
  return {
    withinBudget: Number.isSafeInteger(input)
      && input >= 0
      && input <= maxInputBytes
      && Number.isSafeInteger(estimatedDecodedBytes)
      && Number.isSafeInteger(estimatedWorkingBytes)
      && Number.isSafeInteger(transientBytes)
      && estimatedDecodedBytes <= maxDecodedBytes
      && estimatedWorkingBytes <= maxWorkingBytes
      && transientBytes <= maxWorkingBytes
  };
}

async function cancelDecode(id) {
  if (terminalDecodes.has(id)) return;
  const entry = activeDecodes.get(id);
  if (!entry) {
    rememberTerminal(id);
    notifyParent({ type: "cancelled", id });
    return;
  }
  entry.state = "cancelling";
  activeDecodes.delete(id);
  rememberTerminal(id);
  // Some OfflineAudioContext implementations expose no close() operation.
  // The iframe is the only force-terminable owner in that case; do not send
  // a cancellation acknowledgement that would claim decodeAudioData has
  // stopped while the renderer may still be executing it. The parent will
  // cross its hard iframe-destroy boundary and settle the request.
  if (typeof entry.context?.close !== "function") return;
  // Do not acknowledge cancellation until the isolated context has completed
  // its own close path. The parent owns a hard iframe teardown timeout for a
  // renderer that never settles this promise.
  await closeContext(entry.context);
  notifyParent({ type: "cancelled", id });
}

function isActiveDecode(id, context) {
  const entry = activeDecodes.get(id);
  return Boolean(entry && entry.context === context && entry.state === "decoding");
}

async function finishDecode(id, context, message, transfer = []) {
  const entry = activeDecodes.get(id);
  if (!entry || entry.context !== context || entry.state !== "decoding") return false;
  entry.state = "finishing";
  await closeContext(context);
  if (activeDecodes.get(id) !== entry || entry.state !== "finishing") return false;
  activeDecodes.delete(id);
  rememberTerminal(id);
  notifyParent(message, transfer);
  return true;
}

async function decodeAudioMessage(message) {
  const id = message.id;
  if (terminalDecodes.has(id) || activeDecodes.has(id)) {
    return;
  }
  const maxInputBytes = Number.isSafeInteger(Number(message.maxInputBytes))
    ? Number(message.maxInputBytes)
    : DEFAULT_MAX_INPUT_BYTES;
  const maxDecodedBytes = Number.isSafeInteger(Number(message.maxDecodedBytes))
    ? Number(message.maxDecodedBytes)
    : DEFAULT_MAX_DECODED_BYTES;
  const maxWorkingBytes = Number.isSafeInteger(Number(message.maxWorkingBytes))
    ? Number(message.maxWorkingBytes)
    : DEFAULT_MAX_WORKING_BYTES;
  const maxChannels = Number.isSafeInteger(Number(message.maxChannels))
    ? Number(message.maxChannels)
    : DEFAULT_MAX_CHANNELS;
  const encodedBytes = Number(message.bytes?.byteLength);
  if (!predecodeMemoryForInput(encodedBytes, maxInputBytes, maxDecodedBytes, maxWorkingBytes, message.predecode).withinBudget) {
    rememberTerminal(id);
    notifyParent({ type: "error", id, message: decoderError(audioAnalysisSizeLimitError()), code: "audio-decode-size-limit" });
    return;
  }
  let context = null;
  try {
    const OfflineConstructor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const LiveConstructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    const Constructor = OfflineConstructor || LiveConstructor;
    if (!Constructor) throw new Error("この環境では音源デコードを利用できません");
    context = OfflineConstructor ? new Constructor(1, 1, 44100) : new Constructor();
    // The predecode budget uses 48 kHz as its conservative resampling bound.
    // Refuse an environment whose live context would exceed that bound before
    // handing bytes to decodeAudioData().
    if (!OfflineConstructor && (!Number.isFinite(Number(context.sampleRate)) || Number(context.sampleRate) > 48000)) {
      throw audioAnalysisSizeLimitError();
    }
    if (terminalDecodes.has(id) || activeDecodes.has(id)) {
      await closeContext(context);
      return;
    }
    activeDecodes.set(id, { context, state: "decoding" });
    const audioBuffer = await context.decodeAudioData(message.bytes);
    if (!isActiveDecode(id, context)) return;
    const channelCount = Number(audioBuffer?.numberOfChannels);
    const sampleFrames = Number(audioBuffer?.length);
    const memory = audioAnalysisMemoryForShape(channelCount, sampleFrames);
    const transientBytes = encodedBytes + (memory.decodedBytes * 2);
    if (
      channelCount < 1
      || channelCount > maxChannels
      || memory.decodedBytes > maxDecodedBytes
      || memory.workingBytes > maxWorkingBytes
      || !Number.isSafeInteger(transientBytes)
      || transientBytes > maxWorkingBytes
    ) throw audioAnalysisSizeLimitError();
    const channels = [];
    const transfer = [];
    for (let channel = 0; channel < channelCount; channel++) {
      const bytes = audioBuffer.getChannelData(channel).slice().buffer;
      channels.push(bytes);
      transfer.push(bytes);
    }
    if (!isActiveDecode(id, context)) return;
    await finishDecode(id, context, {
      type: "decoded",
      id,
      sampleRate: audioBuffer.sampleRate,
      channels
    }, transfer);
  } catch (error) {
    if (isActiveDecode(id, context)) {
      await finishDecode(id, context, { type: "error", id, message: decoderError(error), code: decoderErrorCode(error) });
    } else if (!terminalDecodes.has(id)) {
      await closeContext(context);
      rememberTerminal(id);
      notifyParent({ type: "error", id, message: decoderError(error), code: decoderErrorCode(error) });
    }
  }
}

globalThis.addEventListener("message", event => {
  if (event.source !== globalThis.parent) return;
  const message = event.data;
  if (!message?.id) return;
  if (message.type === "cancel") {
    void cancelDecode(message.id);
    return;
  }
  if (message.type !== "decode" || !(message.bytes instanceof ArrayBuffer)) return;
  if (terminalDecodes.has(message.id) || activeDecodes.has(message.id)) return;
  void decodeAudioMessage(message);
});
