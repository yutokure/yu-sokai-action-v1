/**
 * Music Effects 3.0 の唯一の設定定義。
 *
 * Player/UI/AudioManager は、ここで正規化された値だけを扱います。
 * 旧バージョンの設定はこのモジュールで一度だけ移行し、保存時には
 * effectsVersion 3 の形式へ書き戻します。
 */

export const MUSIC_EFFECTS_SCHEMA_VERSION = 3;
export const MUSIC_EFFECTS_VERSION = MUSIC_EFFECTS_SCHEMA_VERSION;

export const LEGACY_GRAPHIC_EQ_FREQUENCIES = Object.freeze([
  32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000
]);

export const GRAPHIC_EQ_FREQUENCIES = Object.freeze([
  25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600,
  2500, 4000, 6300, 10000, 16000
]);

export const USER_MUSIC_EQ_FREQUENCIES = GRAPHIC_EQ_FREQUENCIES;
export const MAX_EQ_BANDS = 16;

export const EQ_FILTER_TYPES = Object.freeze([
  "peaking", "lowshelf", "highshelf", "highpass", "lowpass", "notch"
]);

export const EQ_LIMITS = Object.freeze({
  frequencyHz: Object.freeze({ min: 20, max: 20000, default: 1000 }),
  gainDb: Object.freeze({ min: -24, max: 24, default: 0 }),
  q: Object.freeze({ min: 0.1, max: 18, default: 1.4 }),
  preampDb: Object.freeze({ min: -36, max: 12, default: 0 }),
  safetyMarginDb: Object.freeze({ min: 0, max: 6, default: 1 })
});

export const DE_ESSER_LIMITS = Object.freeze({
  frequencyHz: Object.freeze({ min: 2500, max: 16000, default: 6500 }),
  bandGainDb: Object.freeze({ min: -12, max: 12, default: 0 }),
  q: Object.freeze({ min: 0.3, max: 12, default: 2.5 }),
  thresholdDb: Object.freeze({ min: -60, max: 0, default: -24 }),
  ratio: Object.freeze({ min: 1, max: 20, default: 4 }),
  rangeDb: Object.freeze({ min: 0, max: 24, default: 6 }),
  attackMs: Object.freeze({ min: 0.2, max: 50, default: 5 }),
  releaseMs: Object.freeze({ min: 20, max: 800, default: 120 }),
  mix: Object.freeze({ min: 0, max: 1, default: 1 })
});

export const LIMITER_LIMITS = Object.freeze({
  thresholdDb: Object.freeze({ min: -24, max: 0, default: -1 }),
  ratio: Object.freeze({ min: 1, max: 20, default: 20 }),
  attackMs: Object.freeze({ min: 0.2, max: 100, default: 3 }),
  releaseMs: Object.freeze({ min: 20, max: 1000, default: 100 }),
  // Safety Limiter is intentionally hard-knee. Keep the value in the schema
  // so the DSP contract is explicit even though the only supported value is 0.
  kneeDb: Object.freeze({ min: 0, max: 0, default: 0 })
});

export const NORMALIZATION_LIMITS = Object.freeze({
  targetLufs: Object.freeze({ min: -30, max: -10, default: -18 }),
  truePeakCeilingDbtp: Object.freeze({ min: -3, max: 0, default: -1 }),
  maxBoostDb: Object.freeze({ min: 0, max: 18, default: 12 })
});

export const LEVELER_LIMITS = Object.freeze({
  targetLufs: Object.freeze({ min: -30, max: -10, default: -18 }),
  attackMs: Object.freeze({ min: 20, max: 2000, default: 200 }),
  releaseMs: Object.freeze({ min: 100, max: 5000, default: 1200 }),
  maxBoostDb: Object.freeze({ min: 0, max: 12, default: 6 }),
  maxCutDb: Object.freeze({ min: -24, max: 0, default: -12 }),
  gateLufs: Object.freeze({ min: -70, max: -30, default: -50 }),
  strength: Object.freeze({ min: 0, max: 1, default: 1 })
});

export const EFFECT_PARAMETER_STEPS = Object.freeze({
  gainDb: Object.freeze({ fine: 0.1, normal: 0.5, coarse: 1 }),
  preampDb: Object.freeze({ fine: 0.1, normal: 0.5, coarse: 1 }),
  q: Object.freeze({ fine: 0.05, normal: 0.1, coarse: 0.5 }),
  frequencyMultiplier: Object.freeze({ fine: 1.005, normal: 1.03, coarse: 1.12 }),
  thresholdDb: Object.freeze({ fine: 0.1, normal: 1, coarse: 2 }),
  ratio: Object.freeze({ fine: 0.1, normal: 0.5, coarse: 1 }),
  rangeDb: Object.freeze({ fine: 0.1, normal: 0.5, coarse: 1 }),
  attackMs: Object.freeze({ fine: 0.1, normal: 1, coarse: 5 }),
  releaseMs: Object.freeze({ fine: 1, normal: 10, coarse: 25 }),
  mix: Object.freeze({ fine: 0.01, normal: 0.05, coarse: 0.1 })
});

const DEFAULT_LIMITER = Object.freeze({
  enabled: false,
  thresholdDb: LIMITER_LIMITS.thresholdDb.default,
  ratio: LIMITER_LIMITS.ratio.default,
  attackMs: LIMITER_LIMITS.attackMs.default,
  releaseMs: LIMITER_LIMITS.releaseMs.default,
  kneeDb: LIMITER_LIMITS.kneeDb.default
});

const DEFAULT_NORMALIZATION = Object.freeze({
  enabled: false,
  targetLufs: NORMALIZATION_LIMITS.targetLufs.default,
  truePeakCeilingDbtp: NORMALIZATION_LIMITS.truePeakCeilingDbtp.default,
  maxBoostDb: NORMALIZATION_LIMITS.maxBoostDb.default
});

const DEFAULT_LEVELER = Object.freeze({
  enabled: false,
  targetLufs: LEVELER_LIMITS.targetLufs.default,
  attackMs: LEVELER_LIMITS.attackMs.default,
  releaseMs: LEVELER_LIMITS.releaseMs.default,
  maxBoostDb: LEVELER_LIMITS.maxBoostDb.default,
  maxCutDb: LEVELER_LIMITS.maxCutDb.default,
  gateLufs: LEVELER_LIMITS.gateLufs.default,
  strength: LEVELER_LIMITS.strength.default
});

const DEFAULT_DE_ESSER = Object.freeze({
  enabled: false,
  bypass: false,
  frequencyHz: DE_ESSER_LIMITS.frequencyHz.default,
  bandGainDb: DE_ESSER_LIMITS.bandGainDb.default,
  q: DE_ESSER_LIMITS.q.default,
  thresholdDb: DE_ESSER_LIMITS.thresholdDb.default,
  ratio: DE_ESSER_LIMITS.ratio.default,
  rangeDb: DE_ESSER_LIMITS.rangeDb.default,
  attackMs: DE_ESSER_LIMITS.attackMs.default,
  releaseMs: DE_ESSER_LIMITS.releaseMs.default,
  mix: DE_ESSER_LIMITS.mix.default,
  detectorListen: false
});

/** Return a finite numeric primitive, preserving 0 and using the supplied fallback for invalid values. */
export function finiteNumber(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Clamp a finite numeric primitive without treating 0 as missing. */
export function clampFiniteNumber(value, minimum, maximum, fallback) {
  const safeFallback = finiteNumber(fallback, finiteNumber(minimum, 0));
  const numeric = finiteNumber(value, safeFallback);
  return Math.max(minimum, Math.min(maximum, numeric));
}

function clampNumber(value, minimum, maximum, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

function booleanValue(value, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function clone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function nearestGraphicBandIndex(frequencyHz) {
  let bestIndex = 0;
  let bestDistance = Infinity;
  GRAPHIC_EQ_FREQUENCIES.forEach((frequency, index) => {
    const distance = Math.abs(Math.log(Math.max(1, Number(frequencyHz) || frequency) / frequency));
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });
  return bestIndex;
}

function legacyGainsToGraphicBands(gains) {
  const result = GRAPHIC_EQ_FREQUENCIES.map((frequency, index) => createDefaultEqBand(frequency, index));
  const occupied = new Set();
  for (let index = 0; index < LEGACY_GRAPHIC_EQ_FREQUENCIES.length; index++) {
    const gain = gains?.[index];
    if (!Number.isFinite(Number(gain))) continue;
    const target = nearestGraphicBandIndex(LEGACY_GRAPHIC_EQ_FREQUENCIES[index]);
    // Keep the first legacy band in a collision. The source values are the
    // important part of migration; newly inserted ISO bands remain flat.
    if (occupied.has(target)) continue;
    occupied.add(target);
    result[target].gainDb = Number(gain);
  }
  return result;
}

function legacyBandsToGraphicBands(bands) {
  const result = createDefaultGraphicEqBands();
  const occupied = new Set();
  for (let index = 0; index < Math.min(MAX_EQ_BANDS, bands.length); index++) {
    const source = bands[index];
    if (!source || typeof source !== "object") continue;
    const sourceFrequency = source.frequencyHz ?? source.frequency ?? LEGACY_GRAPHIC_EQ_FREQUENCIES[index] ?? GRAPHIC_EQ_FREQUENCIES[index];
    const target = nearestGraphicBandIndex(sourceFrequency);
    if (occupied.has(target)) continue;
    occupied.add(target);
    result[target] = { ...result[target], ...source, frequencyHz: sourceFrequency };
  }
  return result;
}

export function normalizeFilterType(value, fallback = "peaking") {
  const normalized = String(value || "").toLowerCase().replaceAll("_", "-");
  const aliases = {
    peak: "peaking",
    peaking: "peaking",
    "low-shelf": "lowshelf",
    lowshelf: "lowshelf",
    "high-shelf": "highshelf",
    highshelf: "highshelf",
    "high-pass": "highpass",
    highpass: "highpass",
    "low-pass": "lowpass",
    lowpass: "lowpass",
    notch: "notch"
  };
  return aliases[normalized] || (EQ_FILTER_TYPES.includes(fallback) ? fallback : "peaking");
}

export function bandTypeSupportsGain(type) {
  return ["peaking", "lowshelf", "highshelf"].includes(normalizeFilterType(type));
}

export function createDefaultEqBand(frequencyHz = 1000, index = 0) {
  return {
    id: `band-${index + 1}`,
    enabled: true,
    type: "peaking",
    frequencyHz: clampNumber(frequencyHz, EQ_LIMITS.frequencyHz.min, EQ_LIMITS.frequencyHz.max, 1000),
    gainDb: EQ_LIMITS.gainDb.default,
    q: EQ_LIMITS.q.default
  };
}

export function createDefaultGraphicEqBands() {
  return GRAPHIC_EQ_FREQUENCIES.map((frequency, index) => createDefaultEqBand(frequency, index));
}

export function createDefaultParametricEqBands() {
  return [
    ...createDefaultGraphicEqBands(),
    // The sixteenth parametric slot is intentionally neutral. Its frequency
    // is only a stable starting point; users can place it anywhere in range.
    createDefaultEqBand(16000, MAX_EQ_BANDS - 1)
  ];
}

export function createDefaultMusicEffects() {
  const graphicBands = createDefaultGraphicEqBands();
  const parametricBands = createDefaultParametricEqBands();
  return {
    effectsVersion: MUSIC_EFFECTS_SCHEMA_VERSION,
    eq: {
      enabled: false,
      bypass: false,
      mode: "graphic",
      preampDb: EQ_LIMITS.preampDb.default,
      autoHeadroom: true,
      safetyMarginDb: EQ_LIMITS.safetyMarginDb.default,
      // Graphic and parametric surfaces are independent. `bands` is kept as
      // a read-compatibility alias and is replaced by normalizeMusicEffects
      // with the currently selected surface.
      graphic: { bands: graphicBands },
      parametric: { bands: parametricBands },
      bands: graphicBands
    },
    deEsser: clone(DEFAULT_DE_ESSER),
    limiter: clone(DEFAULT_LIMITER),
    normalization: clone(DEFAULT_NORMALIZATION),
    leveler: clone(DEFAULT_LEVELER)
  };
}

/**
 * Convert the old ten-band settings without throwing away any source gain.
 * The nearest ISO band receives each old value; inserted bands start at 0dB.
 */
export function migrateMusicEffects(raw = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  const parsedVersion = Number(source.effectsVersion ?? source.version ?? 0);
  const version = Number.isFinite(parsedVersion) ? parsedVersion : 0;
  const oldEq = source.eq && typeof source.eq === "object" ? source.eq : {};
  const oldDeEsser = source.deEsser && typeof source.deEsser === "object" ? source.deEsser : {};
  const hasEffectData = Boolean(
    source.eq
    || source.deEsser
    || source.limiter
    || source.normalization
    || source.leveler
    || source.eqGains
    || source.effectsVersion != null
    || source.version != null
  );
  const legacy = version < MUSIC_EFFECTS_SCHEMA_VERSION && hasEffectData;
  const oldGains = Array.isArray(oldEq.gains)
    ? oldEq.gains
    : Array.isArray(source.eqGains) ? source.eqGains : null;
  const oldBands = Array.isArray(oldEq.bands) ? oldEq.bands : null;
  const legacyGraphicBands = oldBands?.length
    ? (oldBands.length >= GRAPHIC_EQ_FREQUENCIES.length ? oldBands.slice(0, MAX_EQ_BANDS) : legacyBandsToGraphicBands(oldBands))
    : oldGains ? legacyGainsToGraphicBands(oldGains) : createDefaultGraphicEqBands();
  const explicitGraphicBands = oldEq.graphic && typeof oldEq.graphic === "object" && Array.isArray(oldEq.graphic.bands)
    ? oldEq.graphic.bands.slice(0, GRAPHIC_EQ_FREQUENCIES.length)
    : null;
  const explicitParametricBands = oldEq.parametric && typeof oldEq.parametric === "object" && Array.isArray(oldEq.parametric.bands)
    ? oldEq.parametric.bands.slice(0, MAX_EQ_BANDS)
    : null;
  const mode = oldEq.mode === "parametric" ? "parametric" : "graphic";
  const graphicBands = explicitGraphicBands
    || (version >= MUSIC_EFFECTS_SCHEMA_VERSION ? (mode === "graphic" && oldBands?.length ? oldBands.slice(0, GRAPHIC_EQ_FREQUENCIES.length) : createDefaultGraphicEqBands()) : legacyGraphicBands);
  const parametricBands = explicitParametricBands
    || (version >= MUSIC_EFFECTS_SCHEMA_VERSION ? (mode === "parametric" && oldBands?.length ? oldBands.slice(0, MAX_EQ_BANDS) : createDefaultParametricEqBands()) : (mode === "parametric" && oldBands?.length ? oldBands.slice(0, MAX_EQ_BANDS) : createDefaultParametricEqBands()));
  const hasPositiveEqGain = [oldEq.preampDb, ...(oldBands || []), ...(oldGains || [])]
    .some(value => (typeof value === "object" ? Number(value.gainDb ?? value.gain) : Number(value)) > 0);
  const legacyProtection = legacy && hasPositiveEqGain;
  const migratedLimiter = {
    ...(source.limiter && typeof source.limiter === "object" ? source.limiter : {}),
    ...(legacyProtection ? { enabled: true } : {})
  };

  return {
    effectsVersion: MUSIC_EFFECTS_SCHEMA_VERSION,
    sourceVersion: version,
    legacyProtection,
    eq: {
      enabled: oldEq.enabled,
      bypass: oldEq.bypass,
      mode: oldEq.mode,
      preampDb: oldEq.preampDb,
      // v1/v2 could have relied on an always-present limiter. A positive
      // legacy gain must therefore migrate to a protected gain stage rather
      // than suddenly becoming an unclipped, limiter-free boost.
      autoHeadroom: legacyProtection ? true : (oldEq.autoHeadroom ?? true),
      safetyMarginDb: oldEq.safetyMarginDb,
      graphic: { bands: graphicBands },
      parametric: { bands: parametricBands },
      bands: mode === "parametric" ? parametricBands : graphicBands,
      legacyProtection
    },
    deEsser: {
      ...oldDeEsser,
      // Old de-esser had no static band gain/Q/range. Neutral values preserve
      // its stored intent while exposing the new controls.
      bandGainDb: oldDeEsser.bandGainDb ?? oldDeEsser.bandGain ?? 0,
      q: oldDeEsser.q ?? 2.5,
      rangeDb: oldDeEsser.rangeDb ?? 6,
      mix: oldDeEsser.mix ?? 1,
      bypass: oldDeEsser.bypass ?? false,
      detectorListen: oldDeEsser.detectorListen ?? false
    },
    limiter: migratedLimiter,
    normalization: source.normalization,
    leveler: source.leveler
  };
}

export function normalizeEqBand(raw = {}, fallback = createDefaultEqBand()) {
  const source = raw && typeof raw === "object" ? raw : {};
  const type = normalizeFilterType(source.type, fallback.type);
  return {
    id: typeof source.id === "string" ? source.id : fallback.id,
    enabled: booleanValue(source.enabled, fallback.enabled),
    type,
    frequencyHz: clampNumber(
      source.frequencyHz ?? source.frequency ?? fallback.frequencyHz,
      EQ_LIMITS.frequencyHz.min,
      EQ_LIMITS.frequencyHz.max,
      fallback.frequencyHz
    ),
    gainDb: clampNumber(
      source.gainDb ?? source.gain ?? fallback.gainDb,
      EQ_LIMITS.gainDb.min,
      EQ_LIMITS.gainDb.max,
      fallback.gainDb
    ),
    q: clampNumber(source.q ?? source.Q ?? fallback.q, EQ_LIMITS.q.min, EQ_LIMITS.q.max, fallback.q)
  };
}

function normalizeEq(raw, migrated) {
  const source = raw && typeof raw === "object" ? raw : {};
  const migratedEq = migrated.eq || {};
  const mode = source.mode === "parametric" || migratedEq.mode === "parametric" ? "parametric" : "graphic";
  const graphicDefaults = createDefaultGraphicEqBands();
  const parametricDefaults = createDefaultParametricEqBands();
  const migratedGraphic = migratedEq.graphic?.bands || migratedEq.bands;
  const migratedParametric = migratedEq.parametric?.bands || migratedEq.bands;
  // Explicit nested surfaces win in v3. A v2/v1 compatibility `bands` field
  // is accepted only when the corresponding nested surface is absent.
  const graphicSource = Array.isArray(source.graphic?.bands)
    ? source.graphic.bands
    : migrated.sourceVersion >= MUSIC_EFFECTS_SCHEMA_VERSION && source.mode !== "parametric" && Array.isArray(source.bands) ? source.bands : migratedGraphic;
  const parametricSource = Array.isArray(source.parametric?.bands)
    ? source.parametric.bands
    : migrated.sourceVersion >= MUSIC_EFFECTS_SCHEMA_VERSION && source.mode === "parametric" && Array.isArray(source.bands) ? source.bands : migratedParametric;
  const normalizeSurface = (sourceBands, defaults, maximum) => {
    const bands = (sourceBands?.length ? sourceBands : defaults)
      .slice(0, maximum)
      .map((band, index) => normalizeEqBand(band, defaults[index] || createDefaultEqBand(1000, index)));
    for (let index = bands.length; index < maximum; index++) {
      bands.push(normalizeEqBand(defaults[index] || createDefaultEqBand(1000, index), defaults[index] || createDefaultEqBand(1000, index)));
    }
    return bands;
  };
  const graphic = normalizeSurface(graphicSource, graphicDefaults, GRAPHIC_EQ_FREQUENCIES.length);
  const parametric = normalizeSurface(parametricSource, parametricDefaults, MAX_EQ_BANDS);
  const bands = mode === "parametric" ? parametric : graphic;
  return {
    enabled: booleanValue(source.enabled, booleanValue(migratedEq.enabled, false)),
    bypass: booleanValue(source.bypass, booleanValue(migratedEq.bypass, false)),
    mode,
    preampDb: clampNumber(
      source.preampDb ?? migratedEq.preampDb,
      EQ_LIMITS.preampDb.min,
      EQ_LIMITS.preampDb.max,
      EQ_LIMITS.preampDb.default
    ),
    autoHeadroom: migratedEq.legacyProtection
      ? true
      : booleanValue(source.autoHeadroom, booleanValue(migratedEq.autoHeadroom, true)),
    safetyMarginDb: clampNumber(
      source.safetyMarginDb ?? migratedEq.safetyMarginDb,
      EQ_LIMITS.safetyMarginDb.min,
      EQ_LIMITS.safetyMarginDb.max,
      EQ_LIMITS.safetyMarginDb.default
    ),
    graphic: { bands: graphic },
    parametric: { bands: parametric },
    bands
  };
}

function normalizeDeEsser(raw, migrated) {
  const source = raw && typeof raw === "object" ? raw : {};
  const migratedValue = migrated.deEsser || {};
  const value = {
    ...DEFAULT_DE_ESSER,
    ...migratedValue,
    ...source
  };
  return {
    enabled: booleanValue(value.enabled, false),
    bypass: booleanValue(value.bypass, false),
    frequencyHz: clampFiniteNumber(value.frequencyHz ?? value.frequency, DE_ESSER_LIMITS.frequencyHz.min, DE_ESSER_LIMITS.frequencyHz.max, DE_ESSER_LIMITS.frequencyHz.default),
    bandGainDb: clampFiniteNumber(value.bandGainDb ?? value.bandGain, DE_ESSER_LIMITS.bandGainDb.min, DE_ESSER_LIMITS.bandGainDb.max, DE_ESSER_LIMITS.bandGainDb.default),
    q: clampFiniteNumber(value.q ?? value.Q, DE_ESSER_LIMITS.q.min, DE_ESSER_LIMITS.q.max, DE_ESSER_LIMITS.q.default),
    thresholdDb: clampFiniteNumber(value.thresholdDb ?? value.threshold, DE_ESSER_LIMITS.thresholdDb.min, DE_ESSER_LIMITS.thresholdDb.max, DE_ESSER_LIMITS.thresholdDb.default),
    ratio: clampFiniteNumber(value.ratio, DE_ESSER_LIMITS.ratio.min, DE_ESSER_LIMITS.ratio.max, DE_ESSER_LIMITS.ratio.default),
    rangeDb: clampFiniteNumber(value.rangeDb ?? value.range, DE_ESSER_LIMITS.rangeDb.min, DE_ESSER_LIMITS.rangeDb.max, DE_ESSER_LIMITS.rangeDb.default),
    attackMs: clampFiniteNumber(value.attackMs ?? value.attack, DE_ESSER_LIMITS.attackMs.min, DE_ESSER_LIMITS.attackMs.max, DE_ESSER_LIMITS.attackMs.default),
    releaseMs: clampFiniteNumber(value.releaseMs ?? value.release, DE_ESSER_LIMITS.releaseMs.min, DE_ESSER_LIMITS.releaseMs.max, DE_ESSER_LIMITS.releaseMs.default),
    mix: clampFiniteNumber(value.mix, DE_ESSER_LIMITS.mix.min, DE_ESSER_LIMITS.mix.max, DE_ESSER_LIMITS.mix.default),
    detectorListen: booleanValue(value.detectorListen, false)
  };
}

function normalizeLimiter(raw, migrated) {
  const value = { ...DEFAULT_LIMITER, ...(migrated.limiter || {}), ...(raw || {}) };
  return {
    enabled: migrated.legacyProtection ? true : booleanValue(value.enabled, false),
    thresholdDb: clampNumber(value.thresholdDb, LIMITER_LIMITS.thresholdDb.min, LIMITER_LIMITS.thresholdDb.max, LIMITER_LIMITS.thresholdDb.default),
    ratio: clampNumber(value.ratio, LIMITER_LIMITS.ratio.min, LIMITER_LIMITS.ratio.max, LIMITER_LIMITS.ratio.default),
    attackMs: clampNumber(value.attackMs, LIMITER_LIMITS.attackMs.min, LIMITER_LIMITS.attackMs.max, LIMITER_LIMITS.attackMs.default),
    releaseMs: clampNumber(value.releaseMs, LIMITER_LIMITS.releaseMs.min, LIMITER_LIMITS.releaseMs.max, LIMITER_LIMITS.releaseMs.default),
    kneeDb: clampNumber(value.kneeDb ?? value.knee, LIMITER_LIMITS.kneeDb.min, LIMITER_LIMITS.kneeDb.max, LIMITER_LIMITS.kneeDb.default)
  };
}

function normalizeNormalization(raw, migrated) {
  const value = { ...DEFAULT_NORMALIZATION, ...(migrated.normalization || {}), ...(raw || {}) };
  return {
    enabled: booleanValue(value.enabled, false),
    targetLufs: clampNumber(value.targetLufs, NORMALIZATION_LIMITS.targetLufs.min, NORMALIZATION_LIMITS.targetLufs.max, NORMALIZATION_LIMITS.targetLufs.default),
    truePeakCeilingDbtp: clampNumber(value.truePeakCeilingDbtp ?? value.truePeakCeiling, NORMALIZATION_LIMITS.truePeakCeilingDbtp.min, NORMALIZATION_LIMITS.truePeakCeilingDbtp.max, NORMALIZATION_LIMITS.truePeakCeilingDbtp.default),
    maxBoostDb: clampNumber(value.maxBoostDb ?? value.maxBoost, NORMALIZATION_LIMITS.maxBoostDb.min, NORMALIZATION_LIMITS.maxBoostDb.max, NORMALIZATION_LIMITS.maxBoostDb.default)
  };
}

function normalizeLeveler(raw, migrated) {
  const value = { ...DEFAULT_LEVELER, ...(migrated.leveler || {}), ...(raw || {}) };
  return {
    enabled: booleanValue(value.enabled, false),
    targetLufs: clampNumber(value.targetLufs, LEVELER_LIMITS.targetLufs.min, LEVELER_LIMITS.targetLufs.max, LEVELER_LIMITS.targetLufs.default),
    attackMs: clampNumber(value.attackMs, LEVELER_LIMITS.attackMs.min, LEVELER_LIMITS.attackMs.max, LEVELER_LIMITS.attackMs.default),
    releaseMs: clampNumber(value.releaseMs, LEVELER_LIMITS.releaseMs.min, LEVELER_LIMITS.releaseMs.max, LEVELER_LIMITS.releaseMs.default),
    maxBoostDb: clampNumber(value.maxBoostDb, LEVELER_LIMITS.maxBoostDb.min, LEVELER_LIMITS.maxBoostDb.max, LEVELER_LIMITS.maxBoostDb.default),
    maxCutDb: clampNumber(value.maxCutDb, LEVELER_LIMITS.maxCutDb.min, LEVELER_LIMITS.maxCutDb.max, LEVELER_LIMITS.maxCutDb.default),
    gateLufs: clampNumber(value.gateLufs ?? value.gate, LEVELER_LIMITS.gateLufs.min, LEVELER_LIMITS.gateLufs.max, LEVELER_LIMITS.gateLufs.default),
    strength: clampNumber(value.strength, LEVELER_LIMITS.strength.min, LEVELER_LIMITS.strength.max, LEVELER_LIMITS.strength.default)
  };
}

/** Return the fully normalized, serializable effects object. */
export function normalizeMusicEffects(raw = {}) {
  const migrated = migrateMusicEffects(raw);
  const source = raw && typeof raw === "object" ? raw : {};
  const normalized = {
    effectsVersion: MUSIC_EFFECTS_SCHEMA_VERSION,
    eq: normalizeEq(source.eq, migrated),
    deEsser: normalizeDeEsser(source.deEsser, migrated),
    limiter: normalizeLimiter(source.limiter, migrated),
    normalization: normalizeNormalization(source.normalization, migrated),
    leveler: normalizeLeveler(source.leveler, migrated)
  };
  // Read compatibility only. New code must use eq.bands; old integrations
  // can still inspect the ten/graphic gain array without changing the schema.
  normalized.eq.gains = normalized.eq.bands.map(band => band.gainDb);
  return normalized;
}

export function serializeMusicEffects(raw = {}) {
  const normalized = normalizeMusicEffects(raw);
  const serialized = clone(normalized);
  delete serialized.eq.gains;
  delete serialized.eq.bands;
  return serialized;
}

export function resetMusicEffects(scope = "all") {
  const defaults = createDefaultMusicEffects();
  if (scope === "eq") return { ...defaults.eq, gains: defaults.eq.bands.map(band => band.gainDb) };
  if (scope === "deEsser") return defaults.deEsser;
  if (scope === "limiter") return defaults.limiter;
  if (scope === "normalization") return defaults.normalization;
  if (scope === "leveler") return defaults.leveler;
  return defaults;
}

export function eqBandIsActive(band) {
  if (!band?.enabled) return false;
  const type = normalizeFilterType(band.type);
  return !bandTypeSupportsGain(type) || Math.abs(Number(band.gainDb) || 0) > 0.0001;
}

export function eqHasAudibleProcessing(eq = {}) {
  if (!eq?.enabled || eq?.bypass) return false;
  if (Math.abs(Number(eq.preampDb) || 0) > 0.0001) return true;
  return (eq.bands || []).some(eqBandIsActive);
}

export function normalizeLoudnessSettings(raw = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    normalization: normalizeNormalization(source.normalization, { normalization: {} }),
    leveler: normalizeLeveler(source.leveler, { leveler: {} })
  };
}

/**
 * Calculate a fixed per-track gain. This function deliberately returns 0 for
 * silent or incomplete analysis: an unknown track must never become an AGC
 * source of a maximum boost.
 */
export function computeTrackNormalizationGainDb(analysis, settings = DEFAULT_NORMALIZATION) {
  if (settings?.enabled === false) return 0;
  if (analysis?.status != null && analysis.status !== "DONE") return 0;
  if (analysis?.error) return 0;
  const integrated = Number(analysis?.integratedLufs);
  if (analysis?.isSilent || !Number.isFinite(integrated)) return 0;
  const peak = Number(analysis?.truePeakDbtp);
  if (!Number.isFinite(peak)) return 0;
  const target = clampNumber(settings?.targetLufs, NORMALIZATION_LIMITS.targetLufs.min, NORMALIZATION_LIMITS.targetLufs.max, NORMALIZATION_LIMITS.targetLufs.default);
  const ceiling = clampNumber(settings?.truePeakCeilingDbtp ?? settings?.truePeakCeiling, NORMALIZATION_LIMITS.truePeakCeilingDbtp.min, NORMALIZATION_LIMITS.truePeakCeilingDbtp.max, NORMALIZATION_LIMITS.truePeakCeilingDbtp.default);
  const maxBoost = clampNumber(settings?.maxBoostDb ?? settings?.maxBoost, NORMALIZATION_LIMITS.maxBoostDb.min, NORMALIZATION_LIMITS.maxBoostDb.max, NORMALIZATION_LIMITS.maxBoostDb.default);
  const desired = target - integrated;
  const allowed = ceiling - peak;
  const gain = Math.min(desired, allowed, maxBoost);
  return Number.isFinite(gain) ? Math.max(-60, Math.min(maxBoost, gain)) : 0;
}

export function calculateEqResponseDb(eq, frequencyHz, sampleRate = 48000, precomputedHeadroom = null) {
  if (!eq?.enabled || eq?.bypass) return 0;
  let response = Number((precomputedHeadroom || calculateAutoHeadroom(eq)).effectivePreampDb) || 0;
  for (const band of eq.bands || []) {
    if (!eqBandIsActive(band)) continue;
    response += calculateFilterResponseDb(band, frequencyHz, sampleRate);
  }
  return response;
}

export function buildEqFrequencyResponse(eq, { count = 160, sampleRate = 48000 } = {}) {
  const size = Math.max(16, Math.min(512, Math.floor(Number(count) || 160)));
  const frequencies = new Array(size);
  const values = new Array(size);
  const minimumFrequency = EQ_LIMITS.frequencyHz.min;
  const maximumFrequency = EQ_LIMITS.frequencyHz.max;
  const ratio = maximumFrequency / minimumFrequency;
  const headroom = calculateAutoHeadroom(eq, sampleRate);
  for (let index = 0; index < size; index++) {
    const frequency = minimumFrequency * Math.pow(ratio, index / (size - 1));
    frequencies[index] = frequency;
    values[index] = calculateEqResponseDb(eq, frequency, sampleRate, headroom);
  }
  return { frequencies, values };
}

export function calculateAutoHeadroom(eq = {}, sampleRate = 48000) {
  if (!eq?.enabled || eq?.bypass) {
    // Preamp belongs to the EQ path. A disabled/bypassed EQ must not leak
    // its stored preamp into a De-Esser-only or limiter-only graph.
    return { maxBoostDb: 0, headroomDb: 0, effectivePreampDb: 0 };
  }
  if (!eq?.autoHeadroom) {
    return { maxBoostDb: 0, headroomDb: 0, effectivePreampDb: Number(eq?.preampDb) || 0 };
  }
  const basePreamp = Number(eq.preampDb) || 0;
  const responseEq = { ...eq, autoHeadroom: false };
  const safeSampleRate = Number.isFinite(Number(sampleRate)) && Number(sampleRate) > 0 ? Number(sampleRate) : 48000;
  const response = buildEqFrequencyResponse(responseEq, { count: 512, sampleRate: safeSampleRate });
  let maxResponse = Math.max(0, ...response.values);
  // A narrow high-Q peak can fall between logarithmic display samples. Check
  // every active band center as an additional safety sample for gain staging.
  for (const band of eq.bands || []) {
    if (!eqBandIsActive(band)) continue;
    maxResponse = Math.max(maxResponse, calculateEqResponseDb(responseEq, band.frequencyHz, safeSampleRate));
  }
  const safety = clampNumber(eq.safetyMarginDb, EQ_LIMITS.safetyMarginDb.min, EQ_LIMITS.safetyMarginDb.max, EQ_LIMITS.safetyMarginDb.default);
  const headroomDb = maxResponse > 0 ? -(maxResponse + safety) : 0;
  return {
    maxBoostDb: maxResponse,
    headroomDb,
    effectivePreampDb: basePreamp + headroomDb
  };
}

export function calculateDynamicReductionDb(levelDb, deEsser = {}) {
  if (deEsser?.enabled === false || deEsser?.bypass) return 0;
  const threshold = clampFiniteNumber(deEsser.thresholdDb, DE_ESSER_LIMITS.thresholdDb.min, DE_ESSER_LIMITS.thresholdDb.max, DE_ESSER_LIMITS.thresholdDb.default);
  const ratio = clampFiniteNumber(deEsser.ratio, DE_ESSER_LIMITS.ratio.min, DE_ESSER_LIMITS.ratio.max, DE_ESSER_LIMITS.ratio.default);
  const range = clampFiniteNumber(deEsser.rangeDb, DE_ESSER_LIMITS.rangeDb.min, DE_ESSER_LIMITS.rangeDb.max, DE_ESSER_LIMITS.rangeDb.default);
  const level = Number(levelDb);
  const over = Math.max(0, (Number.isFinite(level) ? level : -Infinity) - threshold);
  const reduction = over > 0 ? Math.min(range, over * (1 - 1 / ratio)) : 0;
  return reduction > 0 ? -reduction : 0;
}

export function adjustLogFrequency(value, direction, mode = "normal", limits = EQ_LIMITS.frequencyHz) {
  const multiplier = EFFECT_PARAMETER_STEPS.frequencyMultiplier[mode] || EFFECT_PARAMETER_STEPS.frequencyMultiplier.normal;
  const factor = Math.pow(multiplier, Math.sign(Number(direction) || 0));
  return clampNumber((Number(value) || limits.default) * factor, limits.min, limits.max, limits.default);
}

export function adjustSteppedValue(value, direction, parameter, mode = "normal", limits) {
  const step = EFFECT_PARAMETER_STEPS[parameter]?.[mode] ?? EFFECT_PARAMETER_STEPS[parameter]?.normal ?? 1;
  const next = (Number(value) || 0) + Math.sign(Number(direction) || 0) * step;
  return limits ? clampNumber(next, limits.min, limits.max, limits.default) : next;
}

export function calculateFilterResponseDb(band, frequencyHz, sampleRate = 48000) {
  const coefficients = biquadCoefficients(band, sampleRate);
  if (!coefficients) return 0;
  const omega = 2 * Math.PI * Math.max(1, Number(frequencyHz) || 1) / sampleRate;
  const cos = Math.cos(omega);
  const sin = Math.sin(omega);
  const numerator = complexMagnitude(
    coefficients.b0 + coefficients.b1 * cos + coefficients.b2 * Math.cos(2 * omega),
    -coefficients.b1 * sin - coefficients.b2 * Math.sin(2 * omega)
  );
  const denominator = complexMagnitude(
    coefficients.a0 + coefficients.a1 * cos + coefficients.a2 * Math.cos(2 * omega),
    -coefficients.a1 * sin - coefficients.a2 * Math.sin(2 * omega)
  );
  if (!denominator || !Number.isFinite(numerator / denominator)) return 0;
  return 20 * Math.log10(Math.max(1e-8, numerator / denominator));
}

function complexMagnitude(real, imaginary) {
  return Math.hypot(real, imaginary);
}

function biquadCoefficients(band, sampleRate) {
  const type = normalizeFilterType(band?.type);
  const maximumFrequency = Math.min(EQ_LIMITS.frequencyHz.max, sampleRate / 2 - 1);
  const frequency = clampNumber(band?.frequencyHz, EQ_LIMITS.frequencyHz.min, maximumFrequency, EQ_LIMITS.frequencyHz.default);
  const gain = clampNumber(band?.gainDb, -24, 24, 0);
  const q = clampNumber(band?.q, 0.1, 18, 1.4);
  const omega = 2 * Math.PI * frequency / sampleRate;
  const cos = Math.cos(omega);
  const sin = Math.sin(omega);
  const alpha = sin / (2 * q);
  const A = Math.pow(10, gain / 40);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === "peaking") {
    b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
  } else if (type === "notch") {
    b0 = 1; b1 = -2 * cos; b2 = 1;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "bandpass") {
    b0 = alpha; b1 = 0; b2 = -alpha;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "lowpass") {
    b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "highpass") {
    b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "lowshelf" || type === "highshelf") {
    const slope = 1;
    const shelfAlpha = sin / 2 * Math.sqrt((A + 1 / A) * (1 / slope - 1) + 2);
    const twoRootAAlpha = 2 * Math.sqrt(A) * shelfAlpha;
    if (type === "lowshelf") {
      b0 = A * ((A + 1) - (A - 1) * cos + twoRootAAlpha);
      b1 = 2 * A * ((A - 1) - (A + 1) * cos);
      b2 = A * ((A + 1) - (A - 1) * cos - twoRootAAlpha);
      a0 = (A + 1) + (A - 1) * cos + twoRootAAlpha;
      a1 = -2 * ((A - 1) + (A + 1) * cos);
      a2 = (A + 1) + (A - 1) * cos - twoRootAAlpha;
    } else {
      b0 = A * ((A + 1) + (A - 1) * cos + twoRootAAlpha);
      b1 = -2 * A * ((A - 1) + (A + 1) * cos);
      b2 = A * ((A + 1) + (A - 1) * cos - twoRootAAlpha);
      a0 = (A + 1) - (A - 1) * cos + twoRootAAlpha;
      a1 = 2 * ((A - 1) - (A + 1) * cos);
      a2 = (A + 1) - (A - 1) * cos - twoRootAAlpha;
    }
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a0: 1, a1: a1 / a0, a2: a2 / a0 };
}

export function calculateBiquadCoefficients(band, sampleRate = 48000) {
  return biquadCoefficients(band, sampleRate);
}
