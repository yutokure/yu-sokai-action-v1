export const GOLD_HAIR_PALETTE = Object.freeze([
  Object.freeze([76, 43, 6]),
  Object.freeze([121, 73, 7]),
  Object.freeze([174, 111, 9]),
  Object.freeze([218, 157, 17]),
  Object.freeze([246, 198, 43]),
  Object.freeze([255, 231, 116])
]);

export function colorKey(red, green, blue) {
  return `${red},${green},${blue}`;
}

export const GOLD_HAIR_PALETTE_KEYS = new Set(
  GOLD_HAIR_PALETTE.map(([red, green, blue]) => colorKey(red, green, blue))
);

export function goldHairDifferenceStats(normal, gold) {
  if (normal.width !== gold.width || normal.height !== gold.height) {
    throw new Error("Normal and gold frames must have identical dimensions");
  }
  const usedColors = new Set();
  const unexpectedColors = new Set();
  let changedPixels = 0;
  let luminanceTotal = 0;
  for (let offset = 0; offset < normal.data.length; offset += 4) {
    const changed = normal.data[offset] !== gold.data[offset]
      || normal.data[offset + 1] !== gold.data[offset + 1]
      || normal.data[offset + 2] !== gold.data[offset + 2];
    if (!changed) continue;
    changedPixels += 1;
    const red = gold.data[offset];
    const green = gold.data[offset + 1];
    const blue = gold.data[offset + 2];
    const key = colorKey(red, green, blue);
    usedColors.add(key);
    if (!GOLD_HAIR_PALETTE_KEYS.has(key)) unexpectedColors.add(key);
    luminanceTotal += red * 0.2126 + green * 0.7152 + blue * 0.0722;
  }
  return {
    changedPixels,
    usedColors: [...usedColors].sort(),
    unexpectedColors: [...unexpectedColors].sort(),
    averageLuminance: changedPixels ? luminanceTotal / changedPixels : 0
  };
}
