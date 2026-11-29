import { formatInteger, formatMantissaExponent, levelMultiplierLog10 } from "./math.js";

export const BASE_POWER_LOG10 = Math.log10(100);
export const COMBAT_POWER_UNIT = "J";

export const COMBAT_POWER_DISPLAY_FORMATS = Object.freeze([
  Object.freeze({ id: "scientific", label: "科学表記" }),
  Object.freeze({ id: "comma", label: "通常・カンマ区切り" }),
  Object.freeze({ id: "kmbt", label: "K/M/B/T" }),
  Object.freeze({ id: "smartphone", label: "スマホゲーム風" }),
  Object.freeze({ id: "tetrational", label: "テトレーション" }),
  Object.freeze({ id: "manoku", label: "日本語巨大数" }),
  Object.freeze({ id: "log", label: "対数表記" }),
  Object.freeze({ id: "arrow", label: "矢印表記" })
]);

const COMBAT_POWER_FORMAT_IDS = new Set(COMBAT_POWER_DISPLAY_FORMATS.map(format => format.id));
const LOG10_TWO = Math.log10(2);
const LOG2_10 = Math.LOG2_10 || Math.log(10) / Math.log(2);
const MAX_EXPANDED_COMMA_DIGITS = 512;
const JAPANESE_UNITS = Object.freeze([
  "", "万", "億", "兆", "京", "垓", "秭", "穣", "溝", "澗",
  "正", "載", "極", "恒河沙", "阿僧祇", "那由他", "不可思議", "無量大数"
]);
const KMBT_SUFFIXES = Object.freeze(["", "k"]);
const ILLION_BASES = Object.freeze(["", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No"]);
const ILLION_UNIT_PREFIXES = Object.freeze(["", "U", "D", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No"]);
const ILLION_TENS_PREFIXES = Object.freeze(["", "d", "vg", "tg", "qag", "qig", "sxg", "spg", "ocg", "nog"]);
const ILLION_HUNDREDS_PREFIXES = Object.freeze(["", "Ce", "DuCe", "TrCe", "QaCe", "QiCe", "SxCe", "SpCe", "OcCe", "NoCe"]);

export function normalizeCombatPowerDisplayFormat(value, fallback = "scientific") {
  const safeFallback = COMBAT_POWER_FORMAT_IDS.has(fallback) ? fallback : "scientific";
  return COMBAT_POWER_FORMAT_IDS.has(value) ? value : safeFallback;
}

export function calculateCombatPower(level) {
  const numeric = Number(level);
  const safeLevel = Number.isFinite(numeric) ? Math.max(1, Math.floor(numeric)) : 1;
  const levelDifference = safeLevel - 1;
  const log10 = BASE_POWER_LOG10 + levelMultiplierLog10(levelDifference);
  return {
    level: safeLevel,
    levelDifference,
    log10: Number.isFinite(log10) ? log10 : BASE_POWER_LOG10
  };
}

function trimTrailingZeros(value) {
  return value.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
}

function formatFixed(value, decimalPlaces) {
  if (!Number.isFinite(value)) return "0";
  return trimTrailingZeros(value.toFixed(Math.max(0, decimalPlaces)));
}

function formatSmallNumber(value, maximumFractionDigits = 4) {
  if (!Number.isFinite(value)) return "0";
  try {
    return value.toLocaleString("en-US", { maximumFractionDigits, minimumFractionDigits: 0 });
  } catch {
    return String(value);
  }
}

function addCommas(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function safeExponentText(value) {
  if (!Number.isFinite(value)) return "0";
  return Number.isSafeInteger(value) ? formatInteger(value) : String(value);
}

function logParts(log10Value) {
  const safeLog10 = Number.isFinite(log10Value) ? Number(log10Value) : 0;
  const exponent = Math.floor(safeLog10);
  const mantissa = 10 ** (safeLog10 - exponent);
  return {
    log10: safeLog10,
    exponent,
    mantissa: Number.isFinite(mantissa) ? mantissa : 1
  };
}

function buildIntegerString(log10Value, significantDigits = 15) {
  const parts = logParts(log10Value);
  let exponent = parts.exponent;
  let scaled = Math.round(parts.mantissa * 10 ** (significantDigits - 1));
  let digits = String(scaled);
  if (digits.length > significantDigits) {
    exponent += 1;
    digits = "1".padEnd(significantDigits, "0");
  } else {
    digits = digits.padStart(significantDigits, "0");
  }
  const decimalIndex = exponent + 1;
  if (decimalIndex >= significantDigits) return digits + "0".repeat(decimalIndex - significantDigits);
  if (decimalIndex <= 0) return "0";
  return digits.slice(0, decimalIndex);
}

export function formatScientific(log10Value) {
  if (log10Value === Infinity) return "Infinity";
  if (!Number.isFinite(log10Value)) return "0";
  const parts = logParts(log10Value);
  let exponent = parts.exponent;
  let mantissa = Number(parts.mantissa.toFixed(2));
  if (mantissa >= 10) {
    mantissa = 1;
    exponent += 1;
  }
  return formatMantissaExponent(mantissa.toFixed(2), exponent);
}

export function formatComma(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  const parts = logParts(log10Value);
  if (parts.log10 < 0) return formatSmallNumber(10 ** parts.log10, 12);
  // Up to this range Number can still be rendered as a useful integer. Above
  // it, retain a bounded compact fallback instead of allocating huge strings.
  if (parts.log10 < 15) return formatInteger(Math.round(10 ** parts.log10));
  if (parts.exponent + 1 > MAX_EXPANDED_COMMA_DIGITS) return formatCopyNotation(parts.log10);
  return addCommas(buildIntegerString(parts.log10));
}

export function formatCopyNotation(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  const parts = logParts(log10Value);
  const digits = parts.exponent + 1;
  const repeatCount = Math.max(1, digits - 1);
  return `${formatFixed(parts.mantissa, 2)}×9[${safeExponentText(repeatCount)}]`;
}

function capitalizeFirst(value) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function buildIllionPrefix(index) {
  const value = Math.floor(index);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value < 10) return ILLION_UNIT_PREFIXES[value] || null;
  if (value < 20) {
    if (value === 10) return "d";
    const unitPrefix = ILLION_UNIT_PREFIXES[value - 10];
    return unitPrefix ? `${unitPrefix}d` : null;
  }
  if (value < 100) {
    const units = value % 10;
    const tens = Math.floor(value / 10);
    const unitPrefix = units ? ILLION_UNIT_PREFIXES[units] : "";
    let tensPrefix = ILLION_TENS_PREFIXES[tens] || "";
    if (!unitPrefix && tensPrefix) tensPrefix = capitalizeFirst(tensPrefix);
    return unitPrefix || tensPrefix ? `${unitPrefix}${tensPrefix}` : null;
  }
  if (value < 1000) {
    const units = value % 10;
    const tens = Math.floor(value / 10) % 10;
    const hundreds = Math.floor(value / 100) % 10;
    const hundredPrefix = ILLION_HUNDREDS_PREFIXES[hundreds] || "";
    const tensPrefix = tens ? ILLION_TENS_PREFIXES[tens] : "";
    const unitPrefix = units ? ILLION_UNIT_PREFIXES[units] : "";
    return `${hundredPrefix}${tensPrefix}${unitPrefix}` || null;
  }
  return null;
}

function buildMilliaAbbrev(value) {
  const groups = [];
  let remaining = Math.floor(value);
  let guard = 0;
  while (remaining > 0 && guard < 256) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
    guard += 1;
  }
  if (remaining > 0) return null;
  let result = "";
  for (let index = groups.length - 1; index >= 1; index -= 1) {
    const groupValue = groups[index];
    const prefix = groupValue === 0 ? "" : (groupValue === 1 ? "" : buildIllionPrefix(groupValue));
    if (prefix === null) return null;
    result += `${prefix}m`;
  }
  const remainder = groups[0] || 0;
  if (remainder > 0) {
    const remainderPrefix = buildIllionPrefix(remainder);
    if (remainderPrefix === null) return null;
    result += remainderPrefix;
  }
  return result || null;
}

function buildMyriaAbbrev(value) {
  if (value < 10000 || value >= 100000) return null;
  const tensOfThousands = Math.floor(value / 10000);
  const myPrefix = tensOfThousands === 1 ? "" : (ILLION_UNIT_PREFIXES[tensOfThousands] || null);
  if (myPrefix === null) return null;
  const remainder = value % 10000;
  const base = `${myPrefix}my`;
  if (remainder === 0) return base;
  const remainderSuffix = buildMilliaAbbrev(remainder);
  return remainderSuffix ? `${base}${remainderSuffix}` : null;
}

function buildIllionAbbrev(index) {
  const value = Math.floor(index);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value < ILLION_BASES.length) return ILLION_BASES[value];
  if (value === 10) return "Dc";
  if (value < 1000) return buildIllionPrefix(value);
  if (value < 10000) return buildMilliaAbbrev(value);
  if (value < 100000) return buildMyriaAbbrev(value);
  return buildMilliaAbbrev(value);
}

function resolveKmbtSuffix(group) {
  if (group <= 1) return KMBT_SUFFIXES[group] || null;
  return buildIllionAbbrev(group - 1);
}

function alphabetSuffix(index, minimumLength = 2) {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  let remaining = Math.max(0, Math.floor(index));
  let result = "";
  let guard = 0;
  do {
    result = letters[remaining % 26] + result;
    remaining = Math.floor(remaining / 26);
    guard += 1;
  } while (remaining > 0 && guard < 128);
  while (result.length < minimumLength) result = `a${result}`;
  return result;
}

export function formatKmbt(log10Value, suffixResolver = resolveKmbtSuffix) {
  if (!Number.isFinite(log10Value)) return "0";
  if (log10Value < 3) return formatSmallNumber(10 ** log10Value, 4);
  const group = Math.floor(log10Value / 3);
  const suffix = suffixResolver(group);
  if (!suffix || suffix.length > 256) return formatScientific(log10Value);
  const mantissa = 10 ** (log10Value - group * 3);
  return `${formatFixed(mantissa, 2)}${suffix}`;
}

export function formatSmartphone(log10Value) {
  return formatKmbt(log10Value, group => group <= 4 ? resolveKmbtSuffix(group) : alphabetSuffix(group - 5, 2));
}

export function calculateSuperLog2(log2Value) {
  if (!Number.isFinite(log2Value)) return null;
  if (log2Value <= 1) return 2 ** log2Value - 1;
  let height = 0;
  let current = log2Value;
  let guard = 0;
  while (current > 1 && guard < 10000) {
    current = Math.log2(current);
    height += 1;
    guard += 1;
  }
  if (guard >= 10000 || !Number.isFinite(current)) return null;
  return height + (2 ** current - 1);
}

export function formatTetrational(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  const log2Value = log10Value * LOG2_10;
  const height = calculateSuperLog2(log2Value);
  if (!Number.isFinite(height)) return "0";
  return `2↑↑${formatFixed(height, 4)}`;
}

export function formatJapaneseGroup(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  if (log10Value < 4) return formatSmallNumber(10 ** log10Value, 6);
  const group = Math.floor(log10Value / 4);
  const unit = JAPANESE_UNITS[group] || null;
  if (!unit) return formatScientific(log10Value);
  const mantissa = 10 ** (log10Value - group * 4);
  return `${formatFixed(mantissa, 2)}${unit}`;
}

export function formatManOkuCho(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  if (log10Value < 4) return formatSmallNumber(10 ** log10Value, 4);
  if (log10Value >= 100) return `${formatJapaneseGroup(log10Value - 100)}グーゴル`;
  if (log10Value >= 68) return `${formatJapaneseGroup(log10Value - 68)}無量大数`;
  return formatJapaneseGroup(log10Value);
}

export function formatLogarithm(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  return `e${formatFixed(log10Value, 3)}`;
}

export function formatArrow(log10Value) {
  if (!Number.isFinite(log10Value)) return "0";
  return `10↑${formatFixed(log10Value, 2)}`;
}

export function formatPower(log10Value, format = "scientific") {
  const normalized = normalizeCombatPowerDisplayFormat(format);
  switch (normalized) {
    case "scientific":
      return log10Value < 9 ? formatComma(log10Value) : formatScientific(log10Value);
    case "comma":
      return formatComma(log10Value);
    case "kmbt":
      return formatKmbt(log10Value);
    case "smartphone":
      return formatSmartphone(log10Value);
    case "tetrational":
      return formatTetrational(log10Value);
    case "manoku":
      return formatManOkuCho(log10Value);
    case "log":
      return formatLogarithm(log10Value);
    case "arrow":
      return formatArrow(log10Value);
    default:
      return formatComma(log10Value);
  }
}

export function formatCombatPower(log10Value, format = "scientific") {
  return `${formatPower(log10Value, format)} ${COMBAT_POWER_UNIT}`;
}
