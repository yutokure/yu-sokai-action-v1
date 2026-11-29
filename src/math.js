export const CONFIG = Object.freeze({
  expPerLevel: 1000,
  enemyDamageToHero: 0.25,
  heroHitInvulnerability: 0.5,
  attackInterval: 0.3,
  swordMultiplier: 2,
  swordRange: 1.5,
  swordArcRadians: Math.PI * 2 / 3,
  gunRange: 10,
  comboPlayerTimeout: 0.75,
  comboEnemyTimeout: 1.0,
  nestedMax: 99_999_999
});

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function playerStats(level) {
  const l = Math.max(1, Math.floor(Number(level) || 1));
  return {
    level: l,
    maxHp: 100 + 5 * (l - 1),
    attack: 10 + (l - 1),
    defense: 10 + (l - 1)
  };
}

export function enemyStats(level, boss = false) {
  const l = Math.max(1, Math.floor(Number(level) || 1));
  return {
    level: l,
    maxHp: boss ? 1500 + 50 * (l - 1) : 75 + 5 * (l - 1),
    attack: 5 + (l - 1),
    defense: 5 + (l - 1)
  };
}

export function levelMultiplierLog10(levelDifference) {
  const diff = Number(levelDifference) || 0;
  const abs = Math.abs(diff);
  if (abs === 0) return 0;
  if (abs <= 4) {
    const multiplier = diff > 0 ? 1 + abs * 0.25 : 1 - abs * 0.125;
    return Math.log10(multiplier);
  }
  const logTwo = Math.log10(2);
  let highLog;
  if (abs <= 10) {
    highLog = logTwo + (1 - logTwo) * ((abs - 5) / 5);
  } else if (abs <= 20) {
    highLog = 1 + (abs - 10) / 10;
  } else {
    highLog = 2 + (abs - 20) / 10;
  }
  return diff > 0 ? highLog : -highLog;
}

export function gunDistanceMultiplier(distance) {
  const d = Math.max(0, Number(distance) || 0);
  if (d <= 1) return 1;
  if (d > CONFIG.gunRange) return 0;
  return Math.max(0.1, 1 - 0.1 * (d - 1));
}

function scientificFromLog(log10) {
  if (!Number.isFinite(log10)) return { mantissa: 0, exponent: 0 };
  const exponent = Math.floor(log10);
  return { mantissa: 10 ** (log10 - exponent), exponent };
}

export function calculateDamage({
  attacker,
  defender,
  weapon = "body",
  distance = 1,
  randomFactor = 1,
  defenderIsHero = false
}) {
  const base = Math.max(0, Number(attacker.attack) - Number(defender.defense) / 2);
  if (base <= 0) return { value: 0, log10: -Infinity, applied: 0, isHuge: false };
  const levelLog = levelMultiplierLog10(Number(attacker.level) - Number(defender.level));
  const weaponMultiplier = weapon === "sword" ? CONFIG.swordMultiplier : 1;
  const distanceMultiplier = weapon === "gun" ? gunDistanceMultiplier(distance) : 1;
  const heroMultiplier = defenderIsHero ? CONFIG.enemyDamageToHero : 1;
  const safeRandom = clamp(Number(randomFactor) || 1, 0.8, 1.2);
  const scalar = weaponMultiplier * distanceMultiplier * heroMultiplier * safeRandom;
  if (scalar <= 0) return { value: 0, log10: -Infinity, applied: 0, isHuge: false };
  const log10 = Math.log10(base) + levelLog + Math.log10(scalar);
  if (log10 < 0) return { value: 0, log10, applied: 0, isHuge: false };
  if (log10 < 15) {
    const value = Math.floor(10 ** log10);
    return { value, log10: value > 0 ? Math.log10(value) : -Infinity, applied: value, isHuge: false };
  }
  return { value: Infinity, log10, applied: Infinity, isHuge: true, scientific: scientificFromLog(log10) };
}

export function damageRange({ attacker, defender, weapon = "body", distance = 1, defenderIsHero = false }) {
  return {
    min: calculateDamage({ attacker, defender, weapon, distance, randomFactor: 0.8, defenderIsHero }),
    center: calculateDamage({ attacker, defender, weapon, distance, randomFactor: 1, defenderIsHero }),
    max: calculateDamage({ attacker, defender, weapon, distance, randomFactor: 1.2, defenderIsHero })
  };
}

export function expForEnemy(playerLevel, enemyLevel, boss = false) {
  const diff = Math.floor(enemyLevel) - Math.floor(playerLevel);
  let value;
  if (diff >= 7) value = 1200;
  else if (diff >= 5) value = 600;
  else if (diff >= 1) value = 300;
  else if (diff === 0) value = 150;
  else if (diff === -1) value = 100;
  else if (diff === -2) value = 70;
  else if (diff === -3) value = 50;
  else if (diff === -4) value = 25;
  else if (diff === -5) value = 10;
  else value = 1;
  return boss ? value * 2 : value;
}

export function formatInteger(value) {
  return Math.max(0, Math.floor(Number(value) || 0)).toLocaleString("en-US");
}

function superscript(value) {
  const table = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  return String(value).split("").map(char => table[char] || char).join("");
}

// Exponents up to this magnitude keep the compact "×10ⁿ" form. Beyond it the
// glyph run gets unreadably small (and font-dependent), so fall back to ASCII.
export const MAX_SUPERSCRIPT_EXPONENT = 999;

// Shared exponent formatter: "1.23×10⁹" in the ordinary range, "1.23e+1000"
// once the exponent no longer fits a short superscript run. ASCII only.
export function formatMantissaExponent(mantissaText, exponent) {
  const value = Math.trunc(Number(exponent));
  if (!Number.isFinite(value)) return "0";
  if (Math.abs(value) <= MAX_SUPERSCRIPT_EXPONENT) return `${mantissaText}×10${superscript(value)}`;
  const sign = value < 0 ? "-" : "+";
  const magnitude = Math.abs(value);
  const text = Number.isSafeInteger(magnitude) ? String(magnitude) : `(${magnitude.toExponential(2)})`;
  return `${mantissaText}e${sign}${text}`;
}

export function formatScientific(log10, digits = 3) {
  if (log10 === Infinity) return "Infinity";
  if (!Number.isFinite(log10)) return "0";
  let exponent = Math.floor(log10);
  let mantissa = 10 ** (log10 - exponent);
  const places = Math.max(0, digits - 1);
  if (Number(mantissa.toFixed(places)) >= 10) {
    mantissa = 1;
    exponent += 1;
  }
  return formatMantissaExponent(mantissa.toFixed(places), exponent);
}

// This ceiling is for the short popup label only. Combat still applies its full damage.
export const DAMAGE_POPUP_MAXIMUM = Object.freeze({ value: 1_000_000_000, log10: 9 });
const DAMAGE_POPUP_MAX_LABEL = `${formatInteger(DAMAGE_POPUP_MAXIMUM.value - 1)}+`;

export function formatDamagePopup(damage) {
  if (!damage || damage.log10 < 0) return "0";
  if (damage.isHuge || damage.value >= DAMAGE_POPUP_MAXIMUM.value) return DAMAGE_POPUP_MAX_LABEL;
  return formatInteger(damage.value);
}

export function createTotalAccumulator() {
  return { exact: 0, log10: -Infinity };
}

export function addToAccumulator(accumulator, damage) {
  if (!damage || damage.log10 < 0) return accumulator;
  if (Number.isFinite(accumulator.exact) && !damage.isHuge && accumulator.exact + damage.value <= Number.MAX_SAFE_INTEGER) {
    accumulator.exact += damage.value;
    accumulator.log10 = accumulator.exact > 0 ? Math.log10(accumulator.exact) : -Infinity;
    return accumulator;
  }
  const a = accumulator.log10;
  const b = damage.log10;
  if (!Number.isFinite(a)) accumulator.log10 = b;
  else {
    const high = Math.max(a, b);
    const low = Math.min(a, b);
    accumulator.log10 = high + Math.log10(1 + 10 ** (low - high));
  }
  accumulator.exact = Infinity;
  return accumulator;
}

export function formatTotal(accumulator) {
  if (!accumulator || !Number.isFinite(accumulator.log10)) return "0";
  if (Number.isFinite(accumulator.exact) && accumulator.exact <= 1_000_000_000) {
    return formatInteger(accumulator.exact);
  }
  return formatScientific(accumulator.log10, 3);
}

export function worldStartLevel(world, dungeonIndex = 0) {
  if (world === "X") return 1001;
  const offset = Math.max(0, "ABCDEFGHIJ".indexOf(world)) * 100;
  return 1 + offset + Math.max(0, Math.min(9, dungeonIndex)) * 10;
}

export function floorEnemyLevelRange(startLevel, floor) {
  const min = Math.max(1, Math.floor(startLevel));
  return { min, max: min + Math.max(1, Math.floor(floor)) - 1 };
}

export function bossLevel(startLevel, floor) {
  return Math.max(1, Math.floor(startLevel)) + Math.max(1, Math.floor(floor)) + 4;
}
