export const SOURCE_LOCALE = "ja";

export const LOCALE_AVAILABILITY = Object.freeze({
  REGISTERED: "registered",
  PREVIEW: "preview",
  PUBLISHED: "published"
});

const { REGISTERED, PUBLISHED } = LOCALE_AVAILABILITY;
const latinFonts = '"Yu Gothic UI", system-ui, sans-serif';
const japaneseFonts = '"Yu Gothic UI", "Noto Sans JP", system-ui, sans-serif';

export const LOCALES = Object.freeze([
  ["ja", "日本語", "Jpan", japaneseFonts, PUBLISHED],
  ["en", "English", "Latn", latinFonts, PUBLISHED],
  ["ko", "한국어", "Kore", '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", system-ui, sans-serif', PUBLISHED],
  ["zh-Hans", "简体中文", "Hans", '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", system-ui, sans-serif', PUBLISHED],
  ["fr", "Français", "Latn", latinFonts, PUBLISHED],
  ["es", "Español", "Latn", latinFonts, PUBLISHED],
  ["de", "Deutsch", "Latn", latinFonts, PUBLISHED],
  ["pt-BR", "Português (Brasil)", "Latn", latinFonts, PUBLISHED],
  ["ru", "Русский", "Cyrl", latinFonts, PUBLISHED],
  ["it", "Italiano", "Latn", latinFonts, PUBLISHED]
].map(([id, nativeName, script, fontFamily, availability = REGISTERED]) => Object.freeze({
  id, nativeName, script, fontFamily, availability, translationStatus: id === SOURCE_LOCALE ? "source" : "in-progress"
})));

export const PUBLISHED_LOCALES = Object.freeze(LOCALES.filter(locale => locale.availability === PUBLISHED));
const byId = new Map(LOCALES.map(locale => [locale.id, locale]));
const aliases = new Map([["zh-CN", "zh-Hans"], ["zh-SG", "zh-Hans"]]);

export function localeProfile(id) {
  return byId.get(id) ?? byId.get(SOURCE_LOCALE);
}

export function localeFallbackChain(locale) {
  if (typeof locale !== "string" || locale.length > 128) return [SOURCE_LOCALE];
  let request;
  try {
    request = new Intl.Locale(locale);
  } catch {
    return [SOURCE_LOCALE];
  }
  if (request.region === "XA" || request.region === "XB") return [SOURCE_LOCALE];
  const exact = byId.get(request.baseName);
  const alias = aliases.get(request.baseName);
  const scripted = byId.get(`${request.language}-${request.script}`);
  const regional = request.region && byId.get(`${request.language}-${request.region}`);
  const generic = byId.get(request.language);
  return [...new Set([
    exact?.id, alias, scripted?.id,
    regional && (!request.script || request.script === regional.script) ? regional.id : undefined,
    generic && (!request.script || request.script === generic.script) ? generic.id : undefined,
    SOURCE_LOCALE
  ].filter(Boolean))];
}

export function resolvePublishedLocale(requested) {
  return localeFallbackChain(requested).find(id => byId.get(id).availability === PUBLISHED) ?? SOURCE_LOCALE;
}
