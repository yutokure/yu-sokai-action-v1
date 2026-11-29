// MME F3 audio measurement helpers (pure JavaScript, deterministic, no
// decoder dependency). Reads 16-bit PCM WAV (the only format the F3 asset
// pool uses — Fantasy Realms CC0 sources) and measures:
//   - integrated loudness (ITU-R BS.1770-4 K-weighting, 400 ms blocks with
//     75 % overlap, absolute -70 LUFS and relative -10 LU gates),
//   - sample peak (dBFS) and RMS (dBFS),
//   - loop seam continuity (first / last sample step against the median
//     sample-to-sample step, plus head / tail RMS ratio).
// The K-weighting biquads are designed for the file's own sample rate with
// the same RBJ shelf / high-pass parameters as pyloudnorm, so 22.05 kHz
// sources are measured correctly. audit-f3.mjs cross-checks the result
// against ffmpeg's ebur128 filter when ffmpeg is available.

export function parseWav(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") throw new Error("not a RIFF/WAVE file");
  let offset = 12, format = null, data = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") format = { audioFormat: buffer.readUInt16LE(body), channels: buffer.readUInt16LE(body + 2), sampleRate: buffer.readUInt32LE(body + 4), bitsPerSample: buffer.readUInt16LE(body + 14) };
    if (id === "data") data = { offset: body, size: Math.min(size, buffer.length - body) };
    offset = body + size + (size % 2);
  }
  if (!format || !data) throw new Error("WAV is missing fmt or data chunk");
  if (format.audioFormat !== 1 || format.bitsPerSample !== 16) throw new Error(`unsupported WAV encoding ${format.audioFormat}/${format.bitsPerSample}`);
  const frames = Math.floor(data.size / (2 * format.channels));
  const channels = Array.from({ length: format.channels }, () => new Float32Array(frames));
  for (let frame = 0; frame < frames; frame++) for (let channel = 0; channel < format.channels; channel++) {
    channels[channel][frame] = buffer.readInt16LE(data.offset + (frame * format.channels + channel) * 2) / 32768;
  }
  return { sampleRate: format.sampleRate, channels, frames, durationSeconds: frames / format.sampleRate };
}

function biquad(samples, [b0, b1, b2, a0, a1, a2]) {
  const out = new Float64Array(samples.length);
  const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let index = 0; index < samples.length; index++) {
    const x = samples[index];
    const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[index] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
  }
  return out;
}

export function kWeightingCoefficients(sampleRate) {
  const shelf = (() => {
    const gain = 4.0, q = 1 / Math.sqrt(2), fc = 1500.0;
    const A = 10 ** (gain / 40), w0 = 2 * Math.PI * fc / sampleRate, alpha = Math.sin(w0) / (2 * q), cos = Math.cos(w0), root = 2 * Math.sqrt(A) * alpha;
    return [A * ((A + 1) + (A - 1) * cos + root), -2 * A * ((A - 1) + (A + 1) * cos), A * ((A + 1) + (A - 1) * cos - root), (A + 1) - (A - 1) * cos + root, 2 * ((A - 1) - (A + 1) * cos), (A + 1) - (A - 1) * cos - root];
  })();
  const highPass = (() => {
    const q = 0.5, fc = 38.0;
    const w0 = 2 * Math.PI * fc / sampleRate, alpha = Math.sin(w0) / (2 * q), cos = Math.cos(w0);
    return [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  })();
  return { shelf, highPass };
}

export function integratedLoudness({ channels, sampleRate }) {
  const { shelf, highPass } = kWeightingCoefficients(sampleRate);
  const weighted = channels.map(channel => biquad(biquad(channel, shelf), highPass));
  const block = Math.round(0.4 * sampleRate), step = Math.round(0.1 * sampleRate);
  const powers = [];
  const length = weighted[0].length;
  if (length < block) {
    let sum = 0;
    for (const channel of weighted) for (const value of channel) sum += value * value;
    powers.push(sum / Math.max(1, length));
  } else {
    for (let start = 0; start + block <= length; start += step) {
      let sum = 0;
      for (const channel of weighted) for (let index = start; index < start + block; index++) sum += channel[index] * channel[index];
      powers.push(sum / block);
    }
  }
  const lufs = power => -0.691 + 10 * Math.log10(Math.max(power, 1e-20));
  const absolute = powers.filter(power => lufs(power) > -70);
  if (!absolute.length) return -Infinity;
  const relativeGate = lufs(absolute.reduce((sum, power) => sum + power, 0) / absolute.length) - 10;
  const gated = absolute.filter(power => lufs(power) > relativeGate);
  return lufs(gated.reduce((sum, power) => sum + power, 0) / gated.length);
}

export function levelStats({ channels }) {
  let peak = 0, sum = 0, count = 0;
  for (const channel of channels) for (const value of channel) { peak = Math.max(peak, Math.abs(value)); sum += value * value; count++; }
  return { peakDbfs: 20 * Math.log10(Math.max(peak, 1e-9)), rmsDbfs: 10 * Math.log10(Math.max(sum / Math.max(1, count), 1e-18)) };
}

// Loop seam: a seamless loop's wrap step (last -> first sample) should look
// like an ordinary sample-to-sample step, and the head / tail energy should
// match (recorded for review only: Fantasy Realms loops are crossfaded at
// build time, so the two 50 ms windows legitimately differ for swelling hums).
// Pass criterion: the wrap step is within the file's 99th-percentile step and
// no step within 64 samples of the loop point is larger than the largest step
// anywhere else in the file (the loop point is not a discontinuity).
export function loopSeam({ channels, sampleRate }) {
  const samples = channels[0];
  const steps = [];
  for (let index = 1; index < samples.length; index += 7) steps.push(Math.abs(samples[index] - samples[index - 1]));
  steps.sort((a, b) => a - b);
  const p99 = steps[Math.floor(steps.length * 0.99)] || 0;
  let interiorMax = 0;
  for (let index = 65; index < samples.length - 64; index++) interiorMax = Math.max(interiorMax, Math.abs(samples[index] - samples[index - 1]));
  const n = samples.length;
  const wrapStep = Math.abs(samples[0] - samples[n - 1]);
  // Largest step among the last and first 64 samples around the loop point.
  let edgeStep = 0;
  for (let index = Math.max(1, n - 64); index < n; index++) edgeStep = Math.max(edgeStep, Math.abs(samples[index] - samples[index - 1]));
  for (let index = 1; index < Math.min(64, n); index++) edgeStep = Math.max(edgeStep, Math.abs(samples[index] - samples[index - 1]));
  const window = Math.min(Math.round(0.05 * sampleRate), Math.floor(samples.length / 4));
  const rms = (from, to) => { let s = 0; for (let index = from; index < to; index++) s += samples[index] * samples[index]; return Math.sqrt(s / Math.max(1, to - from)); };
  const head = rms(0, window), tail = rms(samples.length - window, samples.length);
  return { wrapStep, edgeStep, p99Step: p99, interiorMaxStep: interiorMax, seamless: wrapStep <= Math.max(p99, 1e-4) && edgeStep <= Math.max(interiorMax, 1e-4), headTailRatio: head && tail ? Math.max(head, tail) / Math.min(head, tail) : 1 };
}

// Fantasy Realms loops are built by build-audio.mjs seamless(), which writes
// the SAME crossfade sequence into the first and the last `count` samples.
// Played as a plain loop the wrap therefore jumps from the end of that
// sequence back to its start — an audible click once per cycle (measured on
// every pool loop: e.g. sylvan loop-03 jumps 0.68 full scale at the wrap).
// Dropping the duplicated tail restores the original continuity: the last kept
// sample is followed by sample N-count, which equals sample 0.
export function duplicatedTailFrames(samples) {
  const n = samples.length;
  for (let count = Math.floor(n / 4); count >= 8; count--) {
    if (samples[n - count] !== samples[0] || samples[n - count + 1] !== samples[1]) continue;
    // seamless() also overwrites the very last sample with sample 0, so the
    // duplicated run covers count - 1 samples plus that final copy.
    let equal = samples[n - 1] === samples[0];
    for (let index = 0; equal && index < count - 1; index++) if (samples[n - count + index] !== samples[index]) equal = false;
    if (equal) return count;
  }
  return 0;
}

export function trimLoopWav(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const wav = parseWav(buffer);
  if (wav.channels.length !== 1) throw new Error("loop trim supports mono WAV only");
  const count = duplicatedTailFrames(wav.channels[0]);
  if (!count) return { bytes: buffer, removedFrames: 0 };
  const frames = wav.frames - count;
  const out = Buffer.alloc(44 + frames * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + frames * 2, 4); out.write("WAVE", 8);
  out.write("fmt ", 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(wav.sampleRate, 24); out.writeUInt32LE(wav.sampleRate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write("data", 36); out.writeUInt32LE(frames * 2, 40);
  // Copy the original 16-bit words verbatim (no re-quantisation).
  let dataOffset = 12;
  while (dataOffset + 8 <= buffer.length && buffer.toString("ascii", dataOffset, dataOffset + 4) !== "data") dataOffset += 8 + buffer.readUInt32LE(dataOffset + 4);
  buffer.copy(out, 44, dataOffset + 8, dataOffset + 8 + frames * 2);
  return { bytes: out, removedFrames: count };
}

export function measureWav(bytes) {
  const wav = parseWav(bytes);
  const loudness = integratedLoudness(wav);
  const levels = levelStats(wav);
  const seam = loopSeam(wav);
  const round = (value, digits = 2) => Number(value.toFixed(digits));
  return {
    sampleRate: wav.sampleRate,
    channels: wav.channels.length,
    durationSeconds: round(wav.durationSeconds, 3),
    integratedLufs: round(loudness),
    peakDbfs: round(levels.peakDbfs),
    rmsDbfs: round(levels.rmsDbfs),
    seam: { seamless: seam.seamless, wrapStep: round(seam.wrapStep, 5), edgeStep: round(seam.edgeStep, 5), p99Step: round(seam.p99Step, 5), interiorMaxStep: round(seam.interiorMaxStep, 5), headTailRatio: round(seam.headTailRatio, 3) }
  };
}

// Effective loudness of a layer played at linear gain `volume`.
export const effectiveLufs = (lufs, volume) => volume > 0 ? lufs + 20 * Math.log10(volume) : -Infinity;
// Power sum of several loudness values (uncorrelated layers).
export const sumLufs = values => {
  const power = values.filter(Number.isFinite).reduce((sum, value) => sum + 10 ** (value / 10), 0);
  return power > 0 ? 10 * Math.log10(power) : -Infinity;
};
