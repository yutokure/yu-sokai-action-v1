export function fittedTextSize(value, {
  maxWidth,
  baseSize,
  minimumSize,
  measureText
} = {}) {
  if (typeof measureText !== "function") {
    return { size: 0, width: Infinity, fits: false };
  }
  const textValue = String(value);
  const normalizedBaseSize = Number(baseSize);
  const normalizedMinimumSize = Number(minimumSize);
  const base = Number.isFinite(normalizedBaseSize) ? Math.max(0, Math.floor(normalizedBaseSize)) : 0;
  const minimum = Number.isFinite(normalizedMinimumSize)
    ? Math.max(0, Math.min(base, Math.floor(normalizedMinimumSize)))
    : 0;
  const widthLimit = Number(maxWidth);
  let width = Infinity;
  for (let size = base; size >= minimum; size -= 1) {
    width = Number(measureText(textValue, size));
    if (Number.isFinite(width) && width <= widthLimit) return { size, width, fits: true };
  }
  return { size: minimum, width, fits: false };
}

export function canFitText(value, options = {}) {
  return fittedTextSize(value, options).fits;
}
