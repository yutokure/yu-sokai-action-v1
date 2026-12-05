import { t } from "../localization/index.js";
import "../localization/ja-music.js";
import "../localization/ja-support-screens.js";
import {
  DE_ESSER_LIMITS, EFFECT_PARAMETER_STEPS, EQ_FILTER_TYPES, EQ_LIMITS, GRAPHIC_EQ_FREQUENCIES, LEVELER_LIMITS,
  LIMITER_LIMITS, NORMALIZATION_LIMITS, adjustLogFrequency, adjustSteppedValue,
  bandTypeSupportsGain, createDefaultEqBand, resetMusicEffects
} from "./music-effects-config.js";

const fields = (section, names) => Object.entries(names).map(([field, key]) => ({
  id: section + "." + field, section, field, get label() { return t("music-effects.field." + key); }
}));
const action = (id, key) => ({ id, get label() { return t("music-effects.action." + key); } });
const limiter = fields("limiter", { enabled: "limiter.enabled", thresholdDb: "limiter.threshold-db" });
const normalization = fields("normalization", {
  enabled: "normalization.enabled", targetLufs: "normalization.target-lufs", truePeakCeilingDbtp: "normalization.true-peak-ceiling-dbtp", maxBoostDb: "normalization.max-boost-db"
});
const leveler = fields("leveler", {
  enabled: "leveler.enabled", targetLufs: "leveler.target-lufs", attackMs: "leveler.attack-ms",
  releaseMs: "leveler.release-ms", maxBoostDb: "leveler.max-boost-db", maxCutDb: "leveler.max-cut-db", gateLufs: "leveler.gate-lufs", strength: "leveler.strength"
});
const rows = {
  "music-eq": [
    ...fields("eq", { enabled: "eq.enabled", bypass: "eq.bypass", mode: "eq.mode", preampDb: "eq.preamp-db", autoHeadroom: "eq.auto-headroom", safetyMarginDb: "eq.safety-margin-db" }),
    ...limiter, action("band", "band"),
    ...fields("band", { enabled: "band.enabled", type: "band.type", frequencyHz: "band.frequency-hz", gainDb: "band.gain-db", q: "band.q" }),
    action("resetBand", "reset-band"), action("resetEq", "reset-eq"), action("resetAll", "reset-all")
  ],
  "music-deesser": [
    ...fields("deEsser", { enabled: "deesser.enabled", bypass: "deesser.bypass", rangeDb: "deesser.range-db", thresholdDb: "deesser.threshold-db",
      frequencyHz: "deesser.frequency-hz", bandGainDb: "deesser.band-gain-db", q: "deesser.q", ratio: "deesser.ratio", attackMs: "deesser.attack-ms",
      releaseMs: "deesser.release-ms", mix: "deesser.mix", detectorListen: "deesser.detector-listen" }),
    action("resetDeEsser", "reset-deesser")
  ],
  "music-loudness": [
    ...normalization, action("analyzeCurrent", "analyze-current"), action("analyzeMissing", "analyze-missing"),
    action("analyzeAll", "analyze-all"), action("cancelAnalysis", "cancel-analysis"),
    ...leveler, ...limiter, ...fields("limiter", { ratio: "limiter.ratio", attackMs: "limiter.attack-ms", releaseMs: "limiter.release-ms" }),
    action("resetLoudness", "reset-loudness"), action("clearAnalysisCache", "clear-analysis-cache")
  ]
};

const limits = { eq: EQ_LIMITS, band: EQ_LIMITS, deEsser: DE_ESSER_LIMITS, normalization: NORMALIZATION_LIMITS, leveler: LEVELER_LIMITS, limiter: LIMITER_LIMITS };
const stepParameter = {
  bandGainDb: "gainDb", safetyMarginDb: "gainDb", targetLufs: "thresholdDb", truePeakCeilingDbtp: "thresholdDb",
  maxBoostDb: "gainDb", maxCutDb: "gainDb", gateLufs: "thresholdDb", strength: "mix"
};
const units = { frequencyHz: "Hz", ratio: ":1", mix: "%", strength: "%", truePeakCeilingDbtp: "dBTP" };
const basicRows = {
  "music-eq": ["eq.enabled", "eq.mode", "band", "band.gainDb"],
  "music-deesser": ["deEsser.enabled", "deEsser.rangeDb", "deEsser.thresholdDb"],
  "music-loudness": ["normalization.enabled", "normalization.targetLufs", "leveler.enabled", "leveler.strength", "limiter.enabled"]
};

export function effectMenuRows(page, detailed = false) {
  const items = detailed ? rows[page] : basicRows[page].map(id => rows[page].find(row => row.id === id));
  return [
    ...items, action("detail", detailed ? "basic-settings" : "detailed-settings"),
    action("apply", "apply"), action("cancel", "cancel")
  ];
}

function effectUnit(field) {
  return units[field] ?? (/Lufs$/.test(field) ? "LUFS" : /Db$/.test(field) ? "dB" : /Ms$/.test(field) ? "ms" : "");
}

export function effectRowValue(row, effects, bandIndex) {
  if (row.id === "band") return t("music-effects.band-index", { index: String(bandIndex + 1), count: String(effects.eq.bands.length) });
  if (!row.section) return "";
  const target = row.section === "band" ? effects.eq.bands[bandIndex] : effects[row.section];
  const value = target?.[row.field];
  if (row.field === "mode") return value === "graphic" ? t("music-effects.graphic") : t("music-effects.parametric", { count: String(effects.eq.bands.length) });
  if (typeof value === "boolean") return t(value ? "settings.value.on" : "settings.value.off");
  if (typeof value !== "number") return String(value ?? "—");
  if (row.id === "band.gainDb" && !bandTypeSupportsGain(target.type)) return t("music-effects.unsupported-value");
  const unit = effectUnit(row.field);
  const number = unit === "%" ? Math.round(value * 100) : Number(value.toFixed(2));
  return unit ? t("music-effects.unit-value", { value: String(number), unit }) : String(number);
}

function effectBandIndex(settings, bandIndex) {
  return Math.min(settings.eq.bands.length - 1, Math.max(0, bandIndex));
}

function replaceEffectBand(settings, index, band) {
  return { eq: { bands: settings.eq.bands.map((item, i) => i === index ? band : item) } };
}

function effectValuePatch(row, settings, index, value) {
  if (row.section !== "band") return { [row.section]: { [row.field]: value } };
  const patch = replaceEffectBand(settings, index, { ...settings.eq.bands[index], [row.field]: value });
  patch.eq.enabled = true;
  return patch;
}

function shiftDecimal(value, shift) {
  // Shift the decimal string so that 0.29 is edited as 29, without adding
  // floating-point noise or dropping persisted digits.
  const [coefficient, exponent = "0"] = String(value).split("e");
  return Number(coefficient + "e" + (Number(exponent) + shift));
}

export function effectNumericField(row, settings, bandIndex = 0) {
  const range = limits[row?.section]?.[row.field];
  if (!range || range.min === range.max) return null;
  const index = effectBandIndex(settings, bandIndex);
  const target = row.section === "band" ? settings.eq.bands[index] : settings[row.section];
  const stored = target?.[row.field];
  if (!Number.isFinite(stored) || (row.id === "band.gainDb" && !bandTypeSupportsGain(target.type))) return null;

  const unit = effectUnit(row.field);
  const toDisplay = value => unit === "%" ? shiftDecimal(value, 2) : value;
  const toInternal = value => unit === "%" ? shiftDecimal(value, -2) : value;
  const value = toDisplay(stored);
  const minimum = toDisplay(range.min);
  const maximum = toDisplay(range.max);
  const logarithmic = row.field === "frequencyHz";
  const parameter = stepParameter[row.field] || row.field;
  const stepSize = mode => logarithmic
    ? stored * (EFFECT_PARAMETER_STEPS.frequencyMultiplier[mode] - 1)
    : toDisplay(EFFECT_PARAMETER_STEPS[parameter]?.[mode] ?? 1);

  return {
    label: row.label,
    value, minimum, maximum, unit,
    allowDecimal: true,
    step: stepSize("normal"),
    fineStep: stepSize("fine"),
    coarseStep: stepSize("coarse"),
    adjust(display, direction, mode = "normal") {
      const input = toInternal(display);
      const next = logarithmic ? adjustLogFrequency(input, direction, mode, range)
        : adjustSteppedValue(input, direction, parameter, mode, range);
      return toDisplay(next);
    },
    patch(display) {
      if (!Number.isFinite(display) || display < minimum || display > maximum || display === value) return null;
      return effectValuePatch(row, settings, index, toInternal(display));
    }
  };
}

export function effectRowPatch(row, settings, bandIndex, direction, mode) {
  const index = effectBandIndex(settings, bandIndex);
  const band = settings.eq.bands[index];
  switch (row.id) {
    case "resetBand": return replaceEffectBand(settings, index, {
      ...createDefaultEqBand(GRAPHIC_EQ_FREQUENCIES[index] || band.frequencyHz, index), id: band.id
    });
    case "resetEq": return { eq: resetMusicEffects("eq") };
    case "resetAll": return resetMusicEffects();
    case "resetDeEsser": return { deEsser: resetMusicEffects("deEsser") };
    case "resetLoudness": return { normalization: resetMusicEffects("normalization"), leveler: resetMusicEffects("leveler") };
  }
  if (!row.section) return null;
  const target = row.section === "band" ? band : settings[row.section];
  const value = target[row.field];
  let next;
  if (typeof value === "boolean") next = !value;
  else if (row.field === "mode") next = value === "graphic" ? "parametric" : "graphic";
  else if (row.field === "type") next = EQ_FILTER_TYPES[(EQ_FILTER_TYPES.indexOf(value) + Math.sign(direction) + EQ_FILTER_TYPES.length) % EQ_FILTER_TYPES.length];
  else {
    const field = effectNumericField(row, settings, index);
    if (!field) return null;
    return field.patch(field.adjust(field.value, direction, mode)) ?? effectValuePatch(row, settings, index, value);
  }
  return effectValuePatch(row, settings, index, next);
}

function effectMenuTop(page) {
  return page === "music-eq" ? 341 : page === "music-loudness" ? 204 : 178;
}

function effectMenuRowHeight(page, cssHeight) {
  const available = 571 - effectMenuTop(page);
  const target = Math.max(52, Math.ceil(44 * 720 / Math.max(1, cssHeight)));
  return Math.min(available, target);
}

/**
 * First item index of the visible page for a focus row. The guide placement cache
 * keys on this derived value instead of the raw focus: moving the focus inside one
 * page draws the same rectangles, so it must not re-search the placement.
 */
export function effectMenuPageStart(page, focus, cssHeight) {
  const available = 571 - effectMenuTop(page);
  const pageSize = Math.max(1, Math.floor((available + 5) / (effectMenuRowHeight(page, cssHeight) + 5)));
  return Math.floor(focus / pageSize) * pageSize;
}

export function effectMenuLayout(page, items, focus, cssHeight) {
  const top = effectMenuTop(page);
  const available = 571 - top;
  const height = effectMenuRowHeight(page, cssHeight);
  const pageSize = Math.max(1, Math.floor((available + 5) / (height + 5)));
  const start = effectMenuPageStart(page, focus, cssHeight);
  const visible = items.slice(start, start + pageSize).map((row, i) => ({
    ...row, index: start + i, x: 105, y: top + i * (height + 5), w: 1070, h: height
  }));
  return { start, pageSize, visible, previous: { x: 105, y: 575, w: 235, h: 62 }, next: { x: 940, y: 575, w: 235, h: 62 } };
}
