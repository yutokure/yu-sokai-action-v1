export const AUDIO_ANALYSIS_MAX_INPUT_BYTES = 64 * 1024 * 1024;
export const AUDIO_ANALYSIS_MAX_DECODED_BYTES = 256 * 1024 * 1024;
export const AUDIO_ANALYSIS_MAX_WORKING_BYTES = 384 * 1024 * 1024;
export const AUDIO_ANALYSIS_MAX_CHANNELS = 32;
// The isolated decoder uses an OfflineAudioContext at 44.1 kHz when it is
// available. Keep a conservative 48 kHz upper bound for resampling when
// deriving decoded frames from a container duration.
export const AUDIO_ANALYSIS_MAX_OUTPUT_SAMPLE_RATE = 48_000;

const PCM_BYTES_PER_SAMPLE = 4;
const ENERGY_BYTES_PER_SAMPLE = 8;
const WAVE_FORMAT_EXTENSIBLE = 0xfffe;
const WAVE_EXTENSIBLE_GUID_TAIL = Object.freeze([
  0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71
]);

function asBytes(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}

function text(bytes, offset, length) {
  if (!bytes || offset < 0 || length < 0 || offset + length > bytes.length) return "";
  let value = "";
  for (let index = 0; index < length; index++) value += String.fromCharCode(bytes[offset + index]);
  return value;
}

function u16le(bytes, offset) {
  if (offset < 0 || offset + 2 > bytes.length) return null;
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function u16be(bytes, offset) {
  if (offset < 0 || offset + 2 > bytes.length) return null;
  return (bytes[offset] * 256) + bytes[offset + 1];
}

function u32le(bytes, offset) {
  if (offset < 0 || offset + 4 > bytes.length) return null;
  return (bytes[offset]
    | (bytes[offset + 1] << 8)
    | (bytes[offset + 2] << 16)
    | (bytes[offset + 3] * 0x1000000)) >>> 0;
}

function u32be(bytes, offset) {
  if (offset < 0 || offset + 4 > bytes.length) return null;
  return ((bytes[offset] * 0x1000000)
    + (bytes[offset + 1] << 16)
    + (bytes[offset + 2] << 8)
    + bytes[offset + 3]) >>> 0;
}

function u64be(bytes, offset) {
  if (offset < 0 || offset + 8 > bytes.length) return null;
  const high = u32be(bytes, offset);
  const low = u32be(bytes, offset + 4);
  const value = high * 0x100000000 + low;
  return Number.isSafeInteger(value) ? value : Number.POSITIVE_INFINITY;
}

function descriptor(format, channelCount, sampleRate, sampleFrames, durationSeconds = 0) {
  return { format, channelCount, sampleRate, sampleFrames, durationSeconds };
}

function rejectedFormat(format, reason = "audio-format-invalid") {
  return { format, reason };
}

function parseWavExtensibleSubtype(bytes, payloadOffset, chunkSize) {
  const bitsPerSample = u16le(bytes, payloadOffset + 14);
  const extraBytes = u16le(bytes, payloadOffset + 16);
  const validBitsPerSample = u16le(bytes, payloadOffset + 18);
  const channelMask = u32le(bytes, payloadOffset + 20);
  if (
    chunkSize < 40
    || !Number.isSafeInteger(bitsPerSample)
    || bitsPerSample < 1
    || !Number.isSafeInteger(extraBytes)
    || extraBytes < 22
    || extraBytes + 18 > chunkSize
    || !Number.isSafeInteger(validBitsPerSample)
    || validBitsPerSample < 1
    || validBitsPerSample > bitsPerSample
    || !Number.isSafeInteger(channelMask)
  ) return null;

  const subtypeCode = u32le(bytes, payloadOffset + 24);
  if (![1, 3].includes(subtypeCode) || u16le(bytes, payloadOffset + 28) !== 0 || u16le(bytes, payloadOffset + 30) !== 0x0010) return null;
  for (let index = 0; index < WAVE_EXTENSIBLE_GUID_TAIL.length; index++) {
    if (bytes[payloadOffset + 28 + index] !== WAVE_EXTENSIBLE_GUID_TAIL[index]) return null;
  }
  return { code: subtypeCode, bitsPerSample, validBitsPerSample, channelMask };
}

function parseWav(bytes) {
  if (text(bytes, 0, 4) !== "RIFF" || text(bytes, 8, 4) !== "WAVE") return null;
  let offset = 12;
  let format = null;
  let dataBytes = 0;
  while (offset + 8 <= bytes.length) {
    const chunkSize = u32le(bytes, offset + 4);
    if (!Number.isSafeInteger(chunkSize)) return null;
    const end = offset + 8 + chunkSize;
    if (end > bytes.length) return null;
    const kind = text(bytes, offset, 4);
    if (kind === "fmt " && chunkSize >= 16 && !format) {
      const payloadOffset = offset + 8;
      format = {
        code: u16le(bytes, payloadOffset),
        channels: u16le(bytes, payloadOffset + 2),
        sampleRate: u32le(bytes, payloadOffset + 4),
        blockAlign: u16le(bytes, payloadOffset + 12)
      };
      if (format.code === WAVE_FORMAT_EXTENSIBLE) {
        const subtype = parseWavExtensibleSubtype(bytes, payloadOffset, chunkSize);
        if (subtype) format = { ...format, ...subtype };
      }
    } else if (kind === "data") {
      dataBytes += chunkSize;
      if (!Number.isSafeInteger(dataBytes)) return null;
    }
    offset = end + (chunkSize & 1);
  }
  if (format && ![1, 3, WAVE_FORMAT_EXTENSIBLE].includes(format.code)) return rejectedFormat("wav", "audio-format-unsupported");
  if (
    !format
    || ![1, 3].includes(format.code)
    || !Number.isSafeInteger(format.channels)
    || format.channels < 1
    || !Number.isSafeInteger(format.sampleRate)
    || format.sampleRate < 1
    || !Number.isSafeInteger(format.blockAlign)
    || format.blockAlign < 1
    || dataBytes < format.blockAlign
  ) return null;
  const sampleFrames = Math.floor(dataBytes / format.blockAlign);
  return descriptor("wav", format.channels, format.sampleRate, sampleFrames, sampleFrames / format.sampleRate);
}

function parseFlac(bytes) {
  if (text(bytes, 0, 4) !== "fLaC") return null;
  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const blockType = header & 0x7f;
    const blockSize = (bytes[offset + 1] * 0x10000) + (bytes[offset + 2] << 8) + bytes[offset + 3];
    const blockEnd = offset + 4 + blockSize;
    if (blockEnd > bytes.length) return null;
    if (blockType === 0 && blockSize >= 34) {
      const sampleRate = bytes[offset + 14] * 4096 + (bytes[offset + 15] << 4) + (bytes[offset + 16] >> 4);
      const channels = ((bytes[offset + 16] & 0x0e) >> 1) + 1;
      // STREAMINFO stores total_samples as a 36-bit big-endian integer. The
      // high nibble is the low four bits of relative byte 17; masking only
      // bit 0 underestimates long FLACs by up to 15 * 2^32 frames.
      const sampleFrames = (bytes[offset + 17] & 0x0f) * 0x100000000
        + bytes[offset + 18] * 0x1000000
        + (bytes[offset + 19] << 16)
        + (bytes[offset + 20] << 8)
        + bytes[offset + 21];
      if (sampleRate > 0 && Number.isSafeInteger(sampleFrames) && sampleFrames > 0) {
        return descriptor("flac", channels, sampleRate, sampleFrames, sampleFrames / sampleRate);
      }
      return null;
    }
    offset = blockEnd;
    if (header & 0x80) break;
  }
  return null;
}

const MP3_SAMPLE_RATES = Object.freeze({
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000]
});
const MP3_BITRATES_MPEG1 = Object.freeze([0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]);
const MP3_BITRATES_MPEG2 = Object.freeze([0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0]);

function mp3FrameHeader(bytes, offset) {
  if (offset + 4 > bytes.length || bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) return null;
  const version = (bytes[offset + 1] >> 3) & 3;
  const layer = (bytes[offset + 1] >> 1) & 3;
  const bitrateIndex = (bytes[offset + 2] >> 4) & 0x0f;
  const sampleRateIndex = (bytes[offset + 2] >> 2) & 3;
  const padding = (bytes[offset + 2] >> 1) & 1;
  if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null;
  const sampleRate = MP3_SAMPLE_RATES[version]?.[sampleRateIndex];
  const bitrate = (version === 3 ? MP3_BITRATES_MPEG1 : MP3_BITRATES_MPEG2)[bitrateIndex];
  if (!sampleRate || !bitrate) return null;
  const frameLength = Math.floor((version === 3 ? 144 : 72) * bitrate * 1000 / sampleRate) + padding;
  if (frameLength < 4) return null;
  return {
    version,
    sampleRate,
    channels: ((bytes[offset + 3] >> 6) & 3) === 3 ? 1 : 2,
    frameLength,
    sampleFrames: version === 3 ? 1152 : 576
  };
}

function skipId3v2(bytes) {
  if (text(bytes, 0, 3) !== "ID3" || bytes.length < 10) return 0;
  const size = (bytes[6] & 0x7f) * 0x200000
    + (bytes[7] & 0x7f) * 0x4000
    + (bytes[8] & 0x7f) * 0x80
    + (bytes[9] & 0x7f);
  const end = 10 + size + ((bytes[5] & 0x10) ? 10 : 0);
  return end <= bytes.length ? end : -1;
}

const APEV2_BLOCK_BYTES = 32;
const APEV2_HAS_HEADER = 0x80000000;
const APEV2_NO_FOOTER = 0x40000000;
const APEV2_IS_HEADER = 0x20000000;

function apeV2Block(bytes, offset) {
  if (offset < 0 || offset + APEV2_BLOCK_BYTES > bytes.length || text(bytes, offset, 8) !== "APETAGEX"
    || u32le(bytes, offset + 8) !== 2000) return null;
  const size = u32le(bytes, offset + 12);
  const count = u32le(bytes, offset + 16);
  const flags = u32le(bytes, offset + 20);
  if (size < APEV2_BLOCK_BYTES || count > (size - APEV2_BLOCK_BYTES) / 11) return null;
  return { size, count, flags };
}

function apeV2ItemsFit(bytes, offset, end, count) {
  for (let index = 0; index < count; index++) {
    if (end - offset < 11) return false;
    const valueBytes = u32le(bytes, offset);
    const keyStart = offset + 8;
    let keyEnd = keyStart;
    while (keyEnd < end && keyEnd - keyStart < 256 && bytes[keyEnd] >= 0x20 && bytes[keyEnd] <= 0x7e) keyEnd += 1;
    const keyLength = keyEnd - keyStart;
    if (keyLength < 2 || keyLength > 255 || keyEnd >= end || bytes[keyEnd] !== 0
      || valueBytes > end - keyEnd - 1) return false;
    offset = keyEnd + 1 + valueBytes;
  }
  return offset === end;
}

function matchingApeV2Blocks(header, footer) {
  return header && footer && header.size === footer.size && header.count === footer.count
    && (header.flags >>> 0) === ((footer.flags | APEV2_IS_HEADER) >>> 0);
}

function mp3PayloadBounds(bytes, initialOffset) {
  let start = initialOffset;
  let end = bytes.length;
  if (end - start >= 128 && text(bytes, end - 128, 3) === "TAG") end -= 128;
  if (text(bytes, end - APEV2_BLOCK_BYTES, 8) === "APETAGEX") {
    const footerOffset = end - APEV2_BLOCK_BYTES;
    const footer = apeV2Block(bytes, footerOffset);
    if (!footer || (footer.flags & (APEV2_IS_HEADER | APEV2_NO_FOOTER))) return null;
    const itemsStart = end - footer.size;
    const headerOffset = (footer.flags & APEV2_HAS_HEADER) ? itemsStart - APEV2_BLOCK_BYTES : itemsStart;
    if (headerOffset < start || !apeV2ItemsFit(bytes, itemsStart, footerOffset, footer.count)) return null;
    if (headerOffset !== itemsStart && !matchingApeV2Blocks(apeV2Block(bytes, headerOffset), footer)) return null;
    end = headerOffset;
  }
  if (text(bytes, start, 8) === "APETAGEX") {
    const header = apeV2Block(bytes, start);
    if (!header || !(header.flags & APEV2_IS_HEADER) || !(header.flags & APEV2_HAS_HEADER)) return null;
    const itemsStart = start + APEV2_BLOCK_BYTES;
    const itemsEnd = start + header.size;
    const hasFooter = !(header.flags & APEV2_NO_FOOTER);
    const nextStart = itemsEnd + (hasFooter ? APEV2_BLOCK_BYTES : 0);
    if (nextStart > end || !apeV2ItemsFit(bytes, itemsStart, itemsEnd, header.count)
      || (hasFooter && !matchingApeV2Blocks(header, apeV2Block(bytes, itemsEnd)))) return null;
    start = nextStart;
  }
  return { start, end };
}

function parseMp3(bytes) {
  const initialOffset = skipId3v2(bytes);
  if (initialOffset < 0) return rejectedFormat("mp3", "audio-metadata-invalid");
  const bounds = mp3PayloadBounds(bytes, initialOffset);
  if (!bounds) return rejectedFormat("mp3", "audio-metadata-invalid");
  let offset = bounds.start;
  let first = null;
  let sampleFrames = 0;
  let frameCount = 0;
  while (offset + 4 <= bounds.end) {
    let header = mp3FrameHeader(bytes, offset);
    if (!header && !frameCount) {
      const scanEnd = Math.min(bounds.end - 4, offset + 4096);
      while (offset < scanEnd && !(header = mp3FrameHeader(bytes, offset))) offset += 1;
    }
    if (!header) return frameCount ? rejectedFormat("mp3") : null;
    if (offset + header.frameLength > bounds.end) return rejectedFormat("mp3");
    if (!first) first = header;
    if (header.sampleRate !== first.sampleRate || header.channels !== first.channels) return rejectedFormat("mp3", "audio-format-unsupported");
    sampleFrames += header.sampleFrames;
    if (!Number.isSafeInteger(sampleFrames)) return null;
    frameCount += 1;
    offset += header.frameLength;
  }
  if (!first || frameCount < 1) return null;
  if (offset !== bounds.end) return rejectedFormat("mp3");
  return descriptor("mp3", first.channels, first.sampleRate, sampleFrames, sampleFrames / first.sampleRate);
}

const AAC_SAMPLE_RATES = Object.freeze([96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350]);

function parseAdts(bytes) {
  let offset = 0;
  let first = null;
  let sampleFrames = 0;
  let frameCount = 0;
  while (offset + 7 <= bytes.length) {
    if (bytes[offset] !== 0xff || (bytes[offset + 1] & 0xf6) !== 0xf0) return null;
    const profile = ((bytes[offset + 2] >> 6) & 3) + 1;
    const sampleRate = AAC_SAMPLE_RATES[(bytes[offset + 2] >> 2) & 0x0f];
    const channelConfig = ((bytes[offset + 2] & 1) << 2) | (bytes[offset + 3] >> 6);
    const frameLength = ((bytes[offset + 3] & 3) << 11) | (bytes[offset + 4] << 3) | (bytes[offset + 5] >> 5);
    const channels = [0, 1, 2, 3, 4, 5, 6, 8][channelConfig];
    const rawDataBlocks = bytes[offset + 6] & 3;
    if (profile > 4 || !sampleRate || !channels || rawDataBlocks || frameLength < 7 || offset + frameLength > bytes.length) return null;
    if (!first) first = { sampleRate, channels };
    if (sampleRate !== first.sampleRate || channels !== first.channels) return null;
    sampleFrames += 1024;
    if (!Number.isSafeInteger(sampleFrames)) return null;
    frameCount += 1;
    offset += frameLength;
  }
  if (!first || frameCount < 1 || offset !== bytes.length) return null;
  return descriptor("aac", first.channels, first.sampleRate, sampleFrames, sampleFrames / first.sampleRate);
}

function parseOgg(bytes) {
  if (text(bytes, 0, 4) !== "OggS") return null;
  let offset = 0;
  let serial = null;
  let packet = [];
  let header = null;
  let maxGranule = 0;
  let sawEnd = false;
  while (offset + 27 <= bytes.length) {
    if (text(bytes, offset, 4) !== "OggS" || bytes[offset + 4] !== 0) return null;
    const granuleLow = u32le(bytes, offset + 6);
    const granuleHigh = u32le(bytes, offset + 10);
    const granule = (granuleHigh & 0x80000000) ? -1 : granuleLow + granuleHigh * 0x100000000;
    const currentSerial = u32le(bytes, offset + 14);
    const segmentCount = bytes[offset + 26];
    const segmentTableEnd = offset + 27 + segmentCount;
    if (segmentTableEnd > bytes.length) return null;
    if (serial == null) serial = currentSerial;
    if (serial !== currentSerial) return null;
    let payloadOffset = segmentTableEnd;
    for (let index = 0; index < segmentCount; index++) {
      const segmentLength = bytes[offset + 27 + index];
      if (payloadOffset + segmentLength > bytes.length) return null;
      if (!header) {
        if (packet.length + segmentLength > 4096) return null;
        for (let byte = 0; byte < segmentLength; byte++) packet.push(bytes[payloadOffset + byte]);
      }
      payloadOffset += segmentLength;
      if (segmentLength < 255 && !header) {
        const first = new Uint8Array(packet);
        if (text(first, 0, 8) === "OpusHead") {
          header = { format: "opus", channels: first[9], sampleRate: 48000 };
        } else if (first[0] === 1 && text(first, 1, 6) === "vorbis") {
          header = { format: "vorbis", channels: first[11], sampleRate: u32le(first, 12) };
        }
        if (!header) return rejectedFormat("ogg", "audio-format-unsupported");
        if (!header.channels || !header.sampleRate) return null;
        packet = [];
      } else if (segmentLength < 255) packet = [];
    }
    if (granule >= 0) maxGranule = Math.max(maxGranule, granule);
    if (bytes[offset + 5] & 4) sawEnd = true;
    offset = payloadOffset;
  }
  if (!header || !sawEnd || offset !== bytes.length || !maxGranule || !Number.isSafeInteger(maxGranule)) return null;
  return descriptor(header.format, header.channels, header.sampleRate, maxGranule, maxGranule / header.sampleRate);
}

function mp4Box(bytes, start, end, wanted, depth = 0) {
  if (depth > 8) return null;
  let offset = start;
  while (offset + 8 <= end) {
    let size = u32be(bytes, offset);
    const kind = text(bytes, offset + 4, 4);
    let headerSize = 8;
    if (size === 1) {
      size = u64be(bytes, offset + 8);
      headerSize = 16;
    } else if (size === 0) size = end - offset;
    if (!Number.isSafeInteger(size) || size < headerSize || offset + size > end) return null;
    const box = { start: offset, payload: offset + headerSize, end: offset + size, kind };
    if (kind === wanted) return box;
    if (["moov", "trak", "mdia", "minf", "stbl", "udta", "meta"].includes(kind)) {
      const nestedStart = kind === "meta" ? Math.min(box.payload + 4, box.end) : box.payload;
      const nested = mp4Box(bytes, nestedStart, box.end, wanted, depth + 1);
      if (nested) return nested;
    }
    offset += size;
  }
  return null;
}

function parseMp4(bytes) {
  const moov = mp4Box(bytes, 0, bytes.length, "moov");
  if (!moov) return null;
  const mvhd = mp4Box(bytes, moov.payload, moov.end, "mvhd");
  const stsd = mp4Box(bytes, moov.payload, moov.end, "stsd");
  if (!mvhd || !stsd || mvhd.payload + 20 > mvhd.end || stsd.payload + 16 > stsd.end) return null;
  const version = bytes[mvhd.payload];
  const timescaleOffset = version === 1 ? mvhd.payload + 20 : mvhd.payload + 12;
  const durationOffset = version === 1 ? mvhd.payload + 24 : mvhd.payload + 16;
  const timescale = u32be(bytes, timescaleOffset);
  const duration = version === 1 ? u64be(bytes, durationOffset) : u32be(bytes, durationOffset);
  const entryCount = u32be(bytes, stsd.payload + 4);
  const entry = stsd.payload + 8;
  if (!timescale || !duration || !entryCount || entry + 36 > stsd.end) return null;
  const entryKind = text(bytes, entry + 4, 4);
  if (!["mp4a", "alac", "ac-3", "ec-3", "Opus", "fLaC"].includes(entryKind)) return rejectedFormat("mp4", "audio-format-unsupported");
  const channels = u16be(bytes, entry + 24);
  const sampleRateFixed = u32be(bytes, entry + 32);
  const sampleRate = sampleRateFixed ? sampleRateFixed / 65536 : 0;
  const durationSeconds = duration / timescale;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || !channels) return null;
  return descriptor("mp4", channels, sampleRate, sampleRate > 0 ? Math.ceil(durationSeconds * sampleRate) : 0, durationSeconds);
}

function describeAudioAnalysisSource(bytes) {
  if (!bytes?.byteLength) return rejectedFormat(null);
  const signature = text(bytes, 0, 4);
  if (signature === "RIFF" && text(bytes, 8, 4) === "WAVE") return parseWav(bytes) || rejectedFormat("wav");
  if (signature === "fLaC") return parseFlac(bytes) || rejectedFormat("flac");
  if (signature === "OggS") return parseOgg(bytes) || rejectedFormat("ogg");
  if (signature === "MAC " || signature === "FORM" || signature === "caff" || signature === "RF64") {
    return rejectedFormat(signature.trim(), "audio-format-unsupported");
  }
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return parseAdts(bytes) || rejectedFormat("aac");
  const mp4 = parseMp4(bytes);
  if (mp4) return mp4;
  if (text(bytes, 4, 4) === "ftyp") return rejectedFormat("mp4");
  const mp3 = parseMp3(bytes);
  if (mp3) return mp3;
  if (signature.startsWith("ID3")) return rejectedFormat("mp3");
  return rejectedFormat(null, "audio-format-unknown");
}

export function inspectAudioAnalysisSource(bytes) {
  const data = asBytes(bytes);
  const source = describeAudioAnalysisSource(data);
  return source.reason ? null : source;
}

export function audioAnalysisMemoryForShape(channelCount, sampleFrames) {
  const channels = Number(channelCount);
  const length = Number(sampleFrames);
  if (
    !Number.isSafeInteger(channels)
    || channels < 1
    || channels > AUDIO_ANALYSIS_MAX_CHANNELS
    || !Number.isSafeInteger(length)
    || length < 0
  ) {
    return { decodedBytes: Number.POSITIVE_INFINITY, workingBytes: Number.POSITIVE_INFINITY };
  }
  const decodedBytes = channels * length * PCM_BYTES_PER_SAMPLE;
  const energyBytes = length * ENERGY_BYTES_PER_SAMPLE;
  const workingBytes = decodedBytes + energyBytes;
  if (!Number.isSafeInteger(decodedBytes) || !Number.isSafeInteger(workingBytes)) {
    return { decodedBytes: Number.POSITIVE_INFINITY, workingBytes: Number.POSITIVE_INFINITY };
  }
  return { decodedBytes, workingBytes };
}

function rejectedPredecode(encodedBytes, reason = "audio-format-unknown") {
  return {
    encodedBytes,
    estimatedDecodedBytes: Number.POSITIVE_INFINITY,
    estimatedWorkingBytes: Number.POSITIVE_INFINITY,
    transientBytes: Number.POSITIVE_INFINITY,
    withinBudget: false,
    reason
  };
}

/**
 * Calculate a decoded-memory upper bound only from trusted source shape
 * metadata. Encoded byte size alone is deliberately insufficient for a
 * compressed format with an arbitrarily long duration.
 */
export function audioAnalysisPredecodeMemoryForInput(encodedBytes, {
  channelCount = null,
  sampleRate = null,
  sampleFrames = null,
  durationSeconds = null,
  maxInputBytes = AUDIO_ANALYSIS_MAX_INPUT_BYTES,
  maxDecodedBytes = AUDIO_ANALYSIS_MAX_DECODED_BYTES,
  maxWorkingBytes = AUDIO_ANALYSIS_MAX_WORKING_BYTES
} = {}) {
  const input = Number(encodedBytes);
  const inputLimit = Number.isSafeInteger(Number(maxInputBytes)) ? Number(maxInputBytes) : AUDIO_ANALYSIS_MAX_INPUT_BYTES;
  const decodedLimit = Number.isSafeInteger(Number(maxDecodedBytes)) ? Number(maxDecodedBytes) : AUDIO_ANALYSIS_MAX_DECODED_BYTES;
  const workingLimit = Number.isSafeInteger(Number(maxWorkingBytes)) ? Number(maxWorkingBytes) : AUDIO_ANALYSIS_MAX_WORKING_BYTES;
  const channels = Number(channelCount);
  const frames = Number(sampleFrames);
  const rate = Number(sampleRate);
  const duration = Number(durationSeconds);
  if (
    !Number.isSafeInteger(input)
    || input < 0
    || input > inputLimit
    || !Number.isSafeInteger(channels)
    || channels < 1
    || channels > AUDIO_ANALYSIS_MAX_CHANNELS
  ) return rejectedPredecode(input, input > inputLimit ? "encoded-size-limit"
    : channels > AUDIO_ANALYSIS_MAX_CHANNELS ? "decoded-size-limit" : "decoded-shape-unknown");
  const durationFrames = Number.isFinite(duration) && duration > 0
    ? Math.ceil(duration * AUDIO_ANALYSIS_MAX_OUTPUT_SAMPLE_RATE)
    : 0;
  const sourceFrames = Number.isSafeInteger(frames) && frames > 0 ? frames : 0;
  const boundedFrames = Math.max(sourceFrames, durationFrames);
  if (!Number.isSafeInteger(boundedFrames) || boundedFrames < 1) return rejectedPredecode(input, "decoded-shape-unknown");
  const memory = audioAnalysisMemoryForShape(channels, boundedFrames);
  const transientBytes = input + (memory.decodedBytes * 2);
  const withinBudget = memory.decodedBytes <= decodedLimit
    && Math.max(memory.workingBytes, transientBytes) <= workingLimit;
  return {
    encodedBytes: input,
    channelCount: channels,
    sampleRate: Number.isFinite(rate) ? rate : 0,
    sampleFrames: boundedFrames,
    estimatedDecodedBytes: memory.decodedBytes,
    estimatedWorkingBytes: memory.workingBytes,
    transientBytes,
    withinBudget,
    reason: withinBudget ? null : "decoded-size-limit"
  };
}

export function audioAnalysisPredecodeMemoryForSource(bytes, { durationSeconds = null } = {}) {
  const data = asBytes(bytes);
  if (!data) return rejectedPredecode(Number.NaN, "audio-format-invalid");
  if (data.byteLength > AUDIO_ANALYSIS_MAX_INPUT_BYTES) return rejectedPredecode(data.byteLength, "encoded-size-limit");
  const source = describeAudioAnalysisSource(data);
  if (source.reason) return { ...rejectedPredecode(data.byteLength, source.reason), format: source.format };
  return {
    ...audioAnalysisPredecodeMemoryForInput(data.byteLength, {
      ...source,
      durationSeconds: Math.max(Number(source.durationSeconds) || 0, Number(durationSeconds) || 0)
    }),
    format: source.format
  };
}

export function audioAnalysisPredecodeError(reason) {
  switch (reason) {
    case "encoded-size-limit":
    case "decoded-size-limit":
      return audioAnalysisSizeLimitError();
    case "audio-metadata-invalid":
      return Object.assign(new Error("音源のタグ情報が壊れています"), { code: "analysis-invalid-metadata" });
    case "audio-format-invalid":
      return Object.assign(new Error("音声ファイルが壊れているか、最後まで読み込めません"), { code: "analysis-invalid-format" });
    case "audio-format-unsupported":
    case "decoded-shape-unknown":
      return Object.assign(new Error("この音声形式は解析に対応していません"), { code: "analysis-unsupported-format" });
    default:
      return Object.assign(new Error("音声ファイルの形式を認識できません"), { code: "analysis-unrecognized-format" });
  }
}

export function audioAnalysisSizeLimitError() {
  const error = new Error("音源分析のメモリ予算を超えました");
  error.code = "audio-decode-size-limit";
  return error;
}
