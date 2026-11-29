function parseColor(value) {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  const hex = text.match(/^#([\da-f]{3,8})$/i)?.[1];
  if (hex) {
    const expanded = hex.length === 3 || hex.length === 4
      ? [...hex].map(channel => channel + channel).join("")
      : hex;
    if (expanded.length !== 6 && expanded.length !== 8) return null;
    const channels = [0, 2, 4, 6].slice(0, expanded.length / 2).map(index => Number.parseInt(expanded.slice(index, index + 2), 16));
    return channels.length === 3 ? [...channels, 255] : channels;
  }
  const channels = text.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (!channels) return null;
  return [Number(channels[1]), Number(channels[2]), Number(channels[3]), channels[4] === undefined ? 255 : Math.round(Number(channels[4]) * 255)];
}

export const MAX_VISUAL_DIAG_NEIGHBORHOOD_RADIUS = 2;

export function visualDiagnosisNeighborhood(centerCell, radius = 1) {
  const x = Number(Array.isArray(centerCell) ? centerCell[0] : centerCell?.x);
  const y = Number(Array.isArray(centerCell) ? centerCell[1] : centerCell?.y);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
    throw new TypeError("Visual diagnosis center must use safe integer gameplay-local coordinates");
  }
  if (!Number.isSafeInteger(radius) || radius < 0 || radius > MAX_VISUAL_DIAG_NEIGHBORHOOD_RADIUS) {
    throw new RangeError(`Visual diagnosis neighborhood radius must be between 0 and ${MAX_VISUAL_DIAG_NEIGHBORHOOD_RADIUS}`);
  }
  const cells = [];
  for (let row = y - radius; row <= y + radius; row += 1) {
    for (let column = x - radius; column <= x + radius; column += 1) cells.push({ x: column, y: row });
  }
  return { center: { x, y }, radius, cells };
}

export function summarizeRgbaPixels(pixels, width, height, { maximumColors = 8 } = {}) {
  if (!pixels || !Number.isSafeInteger(width) || !Number.isSafeInteger(height)
    || width < 1 || height < 1 || pixels.length !== width * height * 4) return null;
  const colors = new Map();
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const key = `${pixels[offset]},${pixels[offset + 1]},${pixels[offset + 2]},${pixels[offset + 3]}`;
    colors.set(key, (colors.get(key) || 0) + 1);
  }
  const totalPixels = width * height;
  const dominantColors = [...colors.entries()]
    .map(([key, pixelCount]) => ({
      rgba: key.split(",").map(Number),
      pixelCount,
      fraction: pixelCount / totalPixels
    }))
    .sort((left, right) => right.pixelCount - left.pixelCount || left.rgba.join(",").localeCompare(right.rgba.join(",")))
    .slice(0, Math.max(1, maximumColors));
  return {
    width,
    height,
    totalPixels,
    uniqueColorCount: colors.size,
    flat: colors.size === 1,
    dominantColors
  };
}

export function compareRgbaPixels(cacheEnabledPixels, cacheDisabledPixels) {
  if (!cacheEnabledPixels || !cacheDisabledPixels || cacheEnabledPixels.length !== cacheDisabledPixels.length
    || cacheEnabledPixels.length % 4 !== 0) return { comparable: false };
  let differingPixels = 0;
  let channelDifferenceTotal = 0;
  let maximumChannelDifference = 0;
  for (let offset = 0; offset < cacheEnabledPixels.length; offset += 4) {
    let pixelDiffers = false;
    for (let channel = 0; channel < 4; channel += 1) {
      const difference = Math.abs(cacheEnabledPixels[offset + channel] - cacheDisabledPixels[offset + channel]);
      if (difference) pixelDiffers = true;
      channelDifferenceTotal += difference;
      maximumChannelDifference = Math.max(maximumChannelDifference, difference);
    }
    if (pixelDiffers) differingPixels += 1;
  }
  const totalPixels = cacheEnabledPixels.length / 4;
  return {
    comparable: true,
    equal: differingPixels === 0,
    totalPixels,
    differingPixels,
    meanAbsoluteChannelDifference: channelDifferenceTotal / (totalPixels * 4),
    maximumChannelDifference
  };
}

function compareVisualLayers(left, right) {
  if (!left?.pixels || !right?.pixels
    || !Number.isSafeInteger(left.width) || !Number.isSafeInteger(left.height)
    || left.width !== right.width || left.height !== right.height
    || left.pixels.length !== left.width * left.height * 4
    || right.pixels.length !== right.width * right.height * 4) return { comparable: false };
  return compareRgbaPixels(left.pixels, right.pixels);
}

/** Compare the diagnostic's independently captured stages without treating a
 * missing or differently sized image as a successful match. */
export function compareVisualRenderLayers({ source = null, terrainUnderlay = null, direct = null, cached = null, finalCanvas = null } = {}) {
  return {
    sourceToDirect: compareVisualLayers(source, direct),
    underlayToDirect: compareVisualLayers(terrainUnderlay, direct),
    directToCached: compareVisualLayers(direct, cached),
    cachedToFinalCanvas: compareVisualLayers(cached, finalCanvas),
    directToFinalCanvas: compareVisualLayers(direct, finalCanvas)
  };
}

export function matchingPixelColorLayers(rgba, candidates, { tolerance = 2 } = {}) {
  if (!Array.isArray(rgba) || rgba.length < 3) return [];
  const actual = rgba.length > 3 ? rgba.slice(0, 4) : [...rgba, 255];
  return (Array.isArray(candidates) ? candidates : []).flatMap(candidate => {
    const expected = parseColor(candidate?.color);
    if (!expected || expected.length !== actual.length) return [];
    const differences = actual.map((channel, index) => Math.abs(channel - expected[index]));
    if (differences.some(difference => difference > tolerance)) return [];
    return [{ layer: String(candidate.layer || "unknown"), color: candidate.color, details: candidate.details || null }];
  });
}
