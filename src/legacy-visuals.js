import {
  LEGACY_VISUAL_PROFILE_VERSION,
  LEGACY_VISUAL_PROFILES,
  getLegacyVisualMapping,
  legacyFloorTypeCategory,
  legacyTextureCategory
} from "./legacy-visual-registry.js";
import { isVisualThemeRegistered } from "./visuals.js";
import { normalizeLegacyVisualQuality } from "./settings.js";

export const LEGACY_VISUAL_FEATURES = Object.freeze({
  legacyVisualUpgrade: true,
  legacyVisualFloorTypes: true,
  legacyVisualTextures: true,
  legacyVisualAmbientEffects: true,
  legacyVisualDynamicLighting: true,
  legacyVisualAudio: true
});

export const LEGACY_VISUAL_BUDGETS = Object.freeze({
  off: Object.freeze({ staticDecalsPerChunk: 0, extraPropsPerChunk: 0, screenAnchors: 0, particles: 0, particlesPerType: 0, dynamicsPerChunk: 0, spawnPerFrame: 0, spawnPerSecond: 0, animatedDecals: 0, lights: 0, ambientAudio: 0, particleHz: 0, evaluationHz: 0, cullingMargin: 0, chunkLru: 16 }),
  light: Object.freeze({ staticDecalsPerChunk: 4, extraPropsPerChunk: 1, screenAnchors: 0, particles: 0, particlesPerType: 0, dynamicsPerChunk: 0, spawnPerFrame: 0, spawnPerSecond: 0, animatedDecals: 0, lights: 0, ambientAudio: 1, particleHz: 0, evaluationHz: 0, cullingMargin: 0, chunkLru: 16 }),
  standard: Object.freeze({ staticDecalsPerChunk: 8, extraPropsPerChunk: 2, screenAnchors: 24, particles: 32, particlesPerType: 12, dynamicsPerChunk: 3, spawnPerFrame: 1, spawnPerSecond: 8, animatedDecals: 8, lights: 2, ambientAudio: 2, particleHz: 15, evaluationHz: 10, cullingMargin: 2, chunkLru: 24 }),
  high: Object.freeze({ staticDecalsPerChunk: 12, extraPropsPerChunk: 4, screenAnchors: 64, particles: 96, particlesPerType: 32, dynamicsPerChunk: 8, spawnPerFrame: 2, spawnPerSecond: 20, animatedDecals: 24, lights: 6, ambientAudio: 3, particleHz: 30, evaluationHz: 15, cullingMargin: 3, chunkLru: 32 })
});

function hashString(value, seed = 2166136261) {
  let hash = seed >>> 0;
  for (const character of String(value || "")) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  return hash >>> 0;
}

export function legacyVisualSeed(map, profileCode = "I") {
  const identity = map?.generatorMeta?.stableKey || `${map?.addonId || ""}/${map?.type || ""}`;
  return hashString(`${map?.seed || 1}|${identity}|${profileCode}|${LEGACY_VISUAL_PROFILE_VERSION}`);
}

function addScore(scores, code, amount, reason) {
  const current = scores.get(code) || { score: 0, reasons: [] };
  current.score += amount;
  current.reasons.push(reason);
  scores.set(code, current);
}

const inferenceMatchers = Object.freeze({
  CM: /castle|citadel|medieval|keep|crypt|catacomb|temple|sanctum|palace|royal|fortress|bastion|prison|archive|manor/,
  CE: /shrine|japan|japanese|pagoda|torii|tatami|lantern|dynasty|jade|tea|sakura|bamboo|lotus/,
  VF: /forest|wood|verdant|garden|grove|nature|moss|leaf|jungle|greenhouse|blossom/,
  VS: /swamp|marsh|mire|bog|fungal|spore|wetland|mangrove/,
  DA: /desert|dune|sand|arid|frontier|badland|savanna|mesa|oasis/,
  DV: /lava|volcan|ember|magma|obsidian|cinder|forge|basalt/,
  CW: /water|river|canal|aqueduct|tide|shore|spring|fjord|lagoon|qanat|karst/,
  CR: /coral|reef|surf|anemone/,
  CI: /ice|icy|snow|frost|glacial|blizzard|taiga|aurora/,
  NC: /neon|cyber|city|metro|urban|circuit|holo|arcology|plaza/,
  NS: /space|stellar|astral|orbital|nebula|warp|cosmic|observatory|star/,
  FI: /factory|industrial|foundry|mine|machine|gear|steam|engineering|reactor|dock|armory/,
  FL: /laboratory|\blab\b|facility|research|medical|medbay|school|university|coolant/,
  AD: /dream|festival|fairy|mirage|candy|spectral|floating|carousel|storybook/,
  AG: /crystal|prism|geometric|lattice|glass|radiant|fractal|mandala|glyph/,
  XH: /horror|dark|shadow|haunt|grave|gallow|asylum|phantom|midnight|blood/,
  XC: /void|abyss|singularity|foldspace|black|whorl/,
  XP: /corrupt|poison|toxic|irradiated|necrotic|visceral|hive|organic|cadaver|arterial/
});

function sanitizedWords(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "true" : "";
  if (typeof value === "string" || typeof value === "number") return String(value).toLowerCase();
  if (Array.isArray(value)) return value.slice(0, 32).map(sanitizedWords).join(" ");
  if (typeof value === "object") return Object.entries(value).slice(0, 32).map(([key, entry]) => {
    const child = sanitizedWords(entry);
    return child ? `${key} ${child}` : "";
  }).filter(Boolean).join(" ").toLowerCase();
  return "";
}

function inferLegacyProfile(map) {
  const scores = new Map();
  const meta = map?.generatorMeta || {};
  const tiers = [
    { text: sanitizedWords(meta.tags), weight: 5, reason: "tags" },
    { text: sanitizedWords(meta.visualHints), weight: 4, reason: "meta" },
    { text: sanitizedWords([meta.description, meta.name]), weight: 1, reason: "description" }
  ];
  for (const tier of tiers) {
    for (const [code, matcher] of Object.entries(inferenceMatchers)) if (matcher.test(tier.text)) addScore(scores, code, tier.weight, tier.reason);
  }
  const floorCategories = new Set();
  for (const value of map?.tileMeta?.floorTypes?.values?.() || []) {
    const category = legacyFloorTypeCategory(value);
    if (category) floorCategories.add(category);
  }
  const textureCategories = new Set();
  for (const value of map?.tileMeta?.textures?.values?.() || []) {
    const category = legacyTextureCategory(value);
    if (category) textureCategories.add(category);
  }
  const generated = `${[...floorCategories].join(" ")} ${[...textureCategories].join(" ")}`;
  const generatedCode = { water: "CW", bridge: "CW", ice: "CI", volcanic: "DV", corruption: "XP", portal: "XC", nature: "VF", shrine: "CE", abstract: "AG", reef: "CR", industrial: "FI", glow: "AG" };
  for (const category of generated.split(/\s+/).filter(Boolean)) if (generatedCode[category]) addScore(scores, generatedCode[category], 3, `generated:${category}`);
  const ranked = [...scores.entries()].sort((left, right) => right[1].score - left[1].score);
  if (!ranked.length || ranked[0][1].score < 3 || ranked[0][1].score - (ranked[1]?.[1].score || 0) < 2) return null;
  return { profileCode: ranked[0][0], confidence: "inferred", reason: ranked[0][1].reasons.join(",") };
}

export function resolveLegacyVisualProfile(map, { fallbackTheme = "castle" } = {}) {
  const explicit = String(map?.visualProfile || "");
  if (explicit && isVisualThemeRegistered(explicit)) {
    return Object.freeze({ legacy: false, source: "explicit-v2", baseThemeId: explicit, quality: "off" });
  }
  if (map?.generatorMeta?.source !== "legacy-v1") {
    return Object.freeze({ legacy: false, source: "non-legacy", baseThemeId: fallbackTheme, quality: "off" });
  }
  const exact = getLegacyVisualMapping(map.generatorMeta.addonId, map.generatorMeta.legacyId);
  const inferred = exact || inferLegacyProfile(map);
  const profileCode = inferred?.profileCode || "I";
  const profile = LEGACY_VISUAL_PROFILES[profileCode] || LEGACY_VISUAL_PROFILES.I;
  return Object.freeze({
    legacy: true,
    source: exact ? "legacy-mapping" : inferred ? "legacy-inference" : "legacy-fallback",
    stableKey: map.generatorMeta.stableKey,
    profileCode,
    confidence: inferred?.confidence || "fallback",
    reason: inferred?.reason || "current-world",
    ...profile,
    baseThemeId: profile.baseThemeId && isVisualThemeRegistered(profile.baseThemeId) ? profile.baseThemeId : fallbackTheme
  });
}

export function buildLegacyVisualRenderPlan(map, {
  fallbackTheme = "castle",
  quality = "standard",
  combatEffects = "high",
  safeZones = [],
  features = LEGACY_VISUAL_FEATURES
} = {}) {
  const resolved = resolveLegacyVisualProfile(map, { fallbackTheme });
  if (!resolved.legacy) return Object.freeze({ ...resolved, quality: "off", budgets: LEGACY_VISUAL_BUDGETS.off, features });
  const normalizedQuality = features.legacyVisualUpgrade ? normalizeLegacyVisualQuality(quality) : "off";
  const dynamicQuality = combatEffects === "low" && ["standard", "high"].includes(normalizedQuality) ? "light" : normalizedQuality;
  const budgets = LEGACY_VISUAL_BUDGETS[normalizedQuality];
  const dynamicBudgets = LEGACY_VISUAL_BUDGETS[dynamicQuality];
  const ignoredHints = [];
  const seenIgnored = new Set();
  const addIgnored = value => {
    if (!value || seenIgnored.has(value) || ignoredHints.length >= 64) return;
    seenIgnored.add(value);
    ignoredHints.push(value);
  };
  for (const value of map?.tileMeta?.floorTypes?.values?.() || []) {
    const raw = String(value?.type || value || "").trim().toLowerCase();
    if (raw && !legacyFloorTypeCategory(value)) addIgnored(`floorType:${raw}`);
  }
  for (const value of map?.tileMeta?.textures?.values?.() || []) {
    const raw = String(value?.id || value?.type || value || "").trim().toLowerCase();
    if (raw && !legacyTextureCategory(value)) addIgnored(`texture:${raw}`);
  }
  for (const value of map?.tileMeta?.ambient?.ignored || []) addIgnored(`ambient:${value}`);
  return Object.freeze({
    ...resolved,
    quality: normalizedQuality,
    dynamicQuality,
    baseThemeId: normalizedQuality === "off" ? fallbackTheme : resolved.baseThemeId,
    budgets,
    dynamicBudgets,
    seed: legacyVisualSeed(map, resolved.profileCode),
    profileVersion: LEGACY_VISUAL_PROFILE_VERSION,
    safeZones: Object.freeze(safeZones.slice(0, 400).map(zone => Object.freeze({ x: Number(zone.x) || 0, y: Number(zone.y) || 0, radius: Math.max(0, Number(zone.radius) || 0) }))),
    features: Object.freeze({ ...features }),
    ignoredHints: Object.freeze(ignoredHints)
  });
}
