import { fixedMap200Lookup } from "./fixed-map-200-catalog.js";
import { officialGenerationName } from "./generation-display-data.js";
import { applicationLocalization, SOURCE_LOCALE, t } from "./localization/index.js";
import { BUILTIN_GENERATOR_DESCRIPTION } from "./localization/ja-generation-display.js";
import { fixedMapName } from "./localization/ja-official-worlds.js";
import { legacyGenerationCaption } from "./localization/legacy-generation-captions/index.js";
import { mmeWorldNameVariants } from "./localization/mme-world-names.js";
import { isOfficialMmeFloorIdentity, mmeFloorChapterNameVariants } from "./localization/mme-floor-chapter-names.js";
import { modDisplayTranslation } from "./mods3/display-translations.js";

// Display values may come from localized catalog records or older saves. Keep
// identity and generation inputs intact and only resolve strings at the UI edge.
function labelText(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  return text === '[object Object]' ? '' : text;
}

export function playerLabel(...candidates) {
  for (const candidate of candidates) {
    const label = candidate && typeof candidate === 'object' && !Array.isArray(candidate)
      ? labelText(candidate.ja) || labelText(candidate.en)
      : labelText(candidate);
    if (label) return label;
  }
  return '';
}

const japaneseScript = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const unsafeLabelCharacters = /[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu;
const displayKindPrefix = /^(?:generator|fixed-map|catalog-recipe|world-composition|biome|mme):/u;
const worldgen45Prefix = /^worldgen45:(algorithmKernel|algorithmPipeline|worldGeography):/u;
const displayGroups = new Set([
  "generator", "fixed-map", "catalog-recipe", "world-composition", "worldgen45-showcase",
  "worldgen45-world", "worldgen45-pipeline", "worldgen45-algorithm"
]);
const generationResourceTypes = Object.freeze({
  generator: "generator", "fixed-map": "fixedMap", "catalog-recipe": "catalogRecipe",
  "world-composition": "worldComposition", biome: "biome"
});
let packLookup;

function sanitizedLabel(value) {
  return labelText(value).replace(unsafeLabelCharacters, " ").replace(/\s+/gu, " ").trim().slice(0, 160);
}

function preferredLabel(...values) {
  for (const locale of applicationLocalization.fallbackLocales) {
    if (locale === SOURCE_LOCALE) return "";
    for (const value of values) {
      if (!value || typeof value !== "object" || Array.isArray(value) || !Object.hasOwn(value, locale)) continue;
      const text = sanitizedLabel(value[locale]);
      if (text) return text;
    }
  }
  return "";
}

export function localizedPlayerLabel(...candidates) {
  return preferredLabel(...candidates) || playerLabel(...candidates);
}

export function setModDisplayPackLookup(lookup) {
  packLookup = lookup;
}

function modResourceText(reference, type, field) {
  const raw = labelText(reference);
  const candidate = raw.split(":").length > 2 ? raw.replace(displayKindPrefix, "") : raw;
  const resolvedType = worldgen45Prefix.exec(candidate)?.[1] || type;
  const segments = candidate.replace(worldgen45Prefix, "").split(":");
  if (!packLookup || !resolvedType || segments.length !== 2) return "";
  const [owner, localId] = segments;
  const translation = modDisplayTranslation(packLookup(owner), `${resolvedType}.${localId}.${field}`);
  return field === "name" ? sanitizedLabel(translation) : labelText(translation);
}

function labelVariants(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? [sanitizedLabel(value.ja), sanitizedLabel(value.en)]
    : [sanitizedLabel(value)];
}

function japaneseLabel(...values) {
  return values.flatMap(labelVariants).find(value => japaneseScript.test(value)) || "";
}

function referenceId(reference) {
  return labelText(reference).replace(displayKindPrefix, "").replace(worldgen45Prefix, "");
}

function generationReference(entry) {
  if (typeof entry === "string") return referenceId(entry);
  return referenceId(entry?.logicalWorldId || entry?.mmeIdentity?.logicalWorldId || entry?.resourceId
    || entry?.id || entry?.generationType?.id || entry?.key || entry?.type);
}

function generationModField(entry, field) {
  const reference = typeof entry === "string" ? entry
    : entry?.resourceId || entry?.id || entry?.generationType?.id || entry?.key || entry?.type;
  const kind = entry?.kind || entry?.generationType?.kind;
  const type = entry?.resourceKind || (Object.hasOwn(generationResourceTypes, kind) ? generationResourceTypes[kind] : undefined);
  return modResourceText(reference, type, field);
}

function knownGenerationName(id) {
  if (!id) return "";
  const fixed = fixedMap200Lookup({ kind: "fixed-map", id });
  return preferredLabel(mmeWorldNameVariants(id)) || japaneseLabel(mmeWorldNameVariants(id))
    || (fixed ? fixedMapName(fixed.map) : "")
    || officialGenerationName(id);
}

export function generationDisplayGroup(entry) {
  if (entry?.logicalWorldId || entry?.worldKind === "mme" || entry?.mmeIdentity?.logicalWorldId) return t("generation-display.mme");
  if (entry?.biomeRef || entry?.kind === "biome") return t("generation-display.biome");
  if (displayGroups.has(entry?.gameplayGroup)) return t(`generation-display.${entry.gameplayGroup}`);
  if (entry?.sourceSystem === "worldgen45") return t("generation-display.worldgen45-world");
  if (displayGroups.has(entry?.kind)) return t(`generation-display.${entry.kind}`);
  return t("generation-display.generation-type");
}

export function generationDisplayName(entry, ...fallbacks) {
  const id = generationReference(entry);
  const biomeId = referenceId(entry?.biomeRef || entry?.mugenBiomeRef);
  if (biomeId) {
    const biomeName = modResourceText(biomeId, "biome", "name") || preferredLabel(entry.biomeName)
      || japaneseLabel(entry.biomeName) || knownGenerationName(biomeId);
    if (biomeName) return biomeName;
  }
  const names = [entry?.displayName, entry?.name, entry?.nameJa, entry?.generationName, entry?.generatorName];
  const fixed = applicationLocalization.locale !== SOURCE_LOCALE ? fixedMap200Lookup({ kind: "fixed-map", id }) : null;
  const authored = generationModField(entry, "name") || preferredLabel(...names, mmeWorldNameVariants(id))
    || (fixed ? fixedMapName(fixed.map) : "") || japaneseLabel(...names);
  if (authored) return authored;
  const known = knownGenerationName(id) || knownGenerationName(referenceId(entry?.legacyId));
  if (known) return known;
  const savedLabel = japaneseLabel(...fallbacks);
  if (savedLabel) return savedLabel;
  const biomeAliases = biomeId ? [entry.biomeName] : [];
  const english = [...biomeAliases, ...names, ...fallbacks].flatMap(labelVariants)
    .find(value => value && referenceId(value) !== id && referenceId(value) !== biomeId);
  if (!id && !english) return "";
  const group = generationDisplayGroup(entry);
  return english ? t("generation-display.external-name", { group, name: english })
    : t("generation-display.external-type", { group });
}

export function generationDisplayDescription(entry) {
  if (entry?.source === "builtin" && entry.description === BUILTIN_GENERATOR_DESCRIPTION) {
    return t("generation-display.standard-description");
  }
  if (entry?.source === "legacy-v1") {
    const owner = entry.compatibilityProvider || entry.addonId || entry.generatorMeta?.addonId;
    const original = playerLabel(entry.description);
    const caption = legacyGenerationCaption(owner, generationReference(entry), original, applicationLocalization.locale);
    if (caption !== undefined) return caption;
  }
  return generationModField(entry, "description") || localizedPlayerLabel(entry?.description);
}

export function generationDisplayAliases(entry) {
  const id = generationReference(entry);
  const aliases = [generationDisplayName(entry), generationDisplayGroup(entry), id, entry?.key, entry?.biomeRef,
    entry?.id, entry?.resourceId, entry?.logicalWorldId, entry?.legacyId,
    ...labelVariants(entry?.displayName), ...labelVariants(entry?.name), ...labelVariants(entry?.biomeName),
    ...labelVariants(mmeWorldNameVariants(id))];
  return [...new Set(aliases.filter(Boolean))];
}

export function visibleWorldName(world, fallbackId) {
  const id = generationReference(world) || referenceId(fallbackId);
  const candidates = [playerLabel(world?.displayName), playerLabel(world?.name)];
  return modResourceText(world?.worldGeographyRef, "worldGeography", "name")
    || preferredLabel(world?.displayName, world?.name, mmeWorldNameVariants(id))
    || candidates.find(value => japaneseScript.test(value)) || japaneseLabel(mmeWorldNameVariants(id))
    || playerLabel(...candidates, world?.logicalWorldId, fallbackId) || t("generation-display.unknown-world");
}

// Each descriptor binds its thematic chapter list under its content family.
// Preserve the established order for descriptors containing multiple bindings.
const chapterFamilies = [
  'digital', 'megastructure', 'artMedium', 'abstract', 'planet', 'infrastructure',
  'underground', 'history', 'facility', 'urban', 'regional', 'japanese', 'worldTree',
  'nature', 'dream'
];
const officialChapterFamilies = [
  ...chapterFamilies, 'myth', 'fairyTale', 'ocean', 'sky', 'extreme', 'weather',
  'decay', 'microscopic', 'reclamation'
];

export function floorChapterLabel(bindings, floor, milestone, identity) {
  const official = isOfficialMmeFloorIdentity(identity);
  for (const family of official ? officialChapterFamilies : chapterFamilies) {
    const chapter = bindings?.[`${family}Content`]?.chapters?.[floor - 1];
    const candidates = [chapter?.displayName, chapter?.name, chapter?.title, chapter];
    const sourceLabel = playerLabel(...candidates);
    const variants = official
      ? mmeFloorChapterNameVariants(identity.logicalWorldId, floor, sourceLabel)
      : undefined;
    const label = preferredLabel(...candidates, variants) || variants?.ja || sourceLabel;
    if (label) return label;
  }
  return localizedPlayerLabel(milestone) || t("generation-display.floor");
}
