import { LOCALE_AVAILABILITY, localeFallbackChain, localeProfile, resolvePublishedLocale, SOURCE_LOCALE } from "./locales.js";
import { readPublishedDictionary } from "./published-dictionaries.js";

const sourceMessages = new Map();
const translatedMessages = new Map();
const domainPattern = /^[a-z][a-z0-9-]*$/u;
const messagePattern = /^[a-z][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*$/u;
const variablePattern = /^[a-zA-Z][a-zA-Z0-9]*$/u;
const placeholderPattern = /\{([a-zA-Z][a-zA-Z0-9]*)\}/gu;
const pluralCategories = new Set(["zero", "one", "two", "few", "many", "other"]);
const unavailable = "—";
const numberOptions = Object.freeze({
  integer: Object.freeze({ maximumFractionDigits: 0 }),
  number: Object.freeze({ maximumFractionDigits: 12 }),
  percent: Object.freeze({ style: "percent", maximumFractionDigits: 2 })
});

function plainRecord(value) {
  return value !== null && typeof value === "object"
    && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

function compileString(key, value) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`Invalid message: ${key}`);
  const names = new Set();
  const parts = [];
  let previous = 0;
  for (const match of value.matchAll(placeholderPattern)) {
    const literal = value.slice(previous, match.index);
    if (/[{}]/u.test(literal)) throw new TypeError(`Invalid placeholder: ${key}`);
    parts.push({ literal, name: match[1] });
    names.add(match[1]);
    previous = match.index + match[0].length;
  }
  const literal = value.slice(previous);
  if (/[{}]/u.test(literal)) throw new TypeError(`Invalid placeholder: ${key}`);
  return { parts, literal, names, template: value };
}

function compileMessage(key, content, declared, sourceTypes, provisional = false) {
  const plural = plainRecord(content) ? content.plural : null;
  let forms;
  if (plural !== null) {
    if (typeof plural !== "string" || !variablePattern.test(plural) || !plainRecord(content.forms) || !Object.hasOwn(content.forms, "other")
      || Object.keys(content).some(name => name !== "plural" && name !== "forms")) {
      throw new TypeError(`Invalid plural message: ${key}`);
    }
    forms = new Map(Object.entries(content.forms).map(([category, text]) => {
      if (!pluralCategories.has(category)) throw new TypeError(`Invalid plural category: ${key}`);
      return [category, compileString(key, text)];
    }));
  } else {
    forms = new Map([["other", compileString(key, content)]]);
  }
  const variables = forms.get("other").names;
  const types = sourceTypes ?? new Map([...variables].map(name => [name, "text"]));
  if (declared !== undefined) {
    if (!plainRecord(declared)) throw new TypeError(`Invalid variable declarations: ${key}`);
    for (const [name, type] of Object.entries(declared)) {
      if (!types.has(name) || (type !== "text" && !Object.hasOwn(numberOptions, type))) {
        throw new TypeError(`Invalid variable declaration: ${key}.${name}`);
      }
      types.set(name, type);
    }
  }
  for (const { names } of forms.values()) {
    if (names.size !== types.size || [...names].some(name => !types.has(name))) {
      throw new TypeError(`Variable mismatch: ${key}`);
    }
  }
  if (plural && !["integer", "number"].includes(types.get(plural))) {
    throw new TypeError(`Plural variable must be numeric: ${key}.${plural}`);
  }
  return { types, forms, plural, provisional };
}

export function defineMessages(domain, entries) {
  if (typeof domain !== "string" || !domainPattern.test(domain) || !Array.isArray(entries)) {
    throw new TypeError("Invalid message namespace");
  }
  const messages = new Map();
  for (const [id, content, declared, metadata] of entries) {
    const key = `${domain}.${id}`;
    if (typeof id !== "string" || !messagePattern.test(id) || sourceMessages.has(key) || messages.has(key)) {
      throw new TypeError(`Invalid or duplicate message: ${key}`);
    }
    messages.set(key, compileMessage(key, content, declared, undefined, metadata?.provisional === true));
  }
  for (const [key, message] of messages) sourceMessages.set(key, message);
}

export function sourceMessageCoverage() {
  return [...sourceMessages].map(([key, { provisional, types }]) => ({
    key, provisional, variables: Object.fromEntries(types)
  }));
}

export function sourceMessageTemplates() {
  return [...sourceMessages].map(([key, { plural, forms }]) => [key, plural
    ? { plural, forms: Object.fromEntries([...forms].map(([id, form]) => [id, form.template])) }
    : forms.get("other").template]);
}

function compileTranslation(entries) {
  const messages = new Map();
  for (const [key, content] of entries) {
    const original = sourceMessages.get(key);
    if (!original || messages.has(key)) throw new TypeError(`Unknown or duplicate message: ${key}`);
    messages.set(key, compileMessage(key, content, undefined, original.types));
  }
  return messages;
}

export function defineTranslations(locale, entries) {
  if (locale === SOURCE_LOCALE || localeProfile(locale).id !== locale) {
    throw new TypeError(`Invalid translation locale: ${locale}`);
  }
  const compiled = compileTranslation(entries);
  const existing = translatedMessages.get(locale) ?? new Map();
  for (const key of compiled.keys()) {
    if (existing.has(key)) throw new TypeError(`Duplicate ${locale} translation: ${key}`);
  }
  for (const [key, message] of compiled) existing.set(key, message);
  translatedMessages.set(locale, existing);
}

export function createLocalization({ preview = false, strict = false, allowNativeReview = () => false } = {}) {
  const publishedDictionaries = new Map();
  const pendingDictionaries = new Map();
  const reviewDictionaries = new Map();
  const numberFormats = new Map();
  const pluralRules = new Map();
  const listeners = new Set();
  let currentLocale = SOURCE_LOCALE;
  let fallbackChain = Object.freeze([SOURCE_LOCALE]);
  let reviewLocale = false;

  function formatValue(value, type, locale = currentLocale) {
    if (type === "text" && typeof value === "string") return value;
    if (type === "text" || !(Number.isFinite(value) || typeof value === "bigint")
      || (type === "integer" && !(typeof value === "bigint" || Number.isSafeInteger(value)))
      || (type === "percent" && typeof value === "bigint")) {
      throw new TypeError(`Invalid ${type} variable`);
    }
    const key = `${locale}.${type}`;
    if (!numberFormats.has(key)) numberFormats.set(key, new Intl.NumberFormat(locale, numberOptions[type]));
    return numberFormats.get(key).format(value);
  }

  function renderMessage(message, values, dictionaryLocale) {
    const { types, forms, plural } = message;
    let form = forms.get("other");
    if (plural) {
      if (!pluralRules.has(dictionaryLocale)) pluralRules.set(dictionaryLocale, new Intl.PluralRules(dictionaryLocale));
      const count = values?.[plural];
      if (typeof count === "number" && Number.isFinite(count)) {
        form = forms.get(pluralRules.get(dictionaryLocale).select(count)) ?? form;
      }
    }
    if (!types.size) return form.literal;
    let result = "";
    for (const { literal, name } of form.parts) {
      const value = values && Object.hasOwn(values, name) ? values[name] : undefined;
      result += literal + formatValue(value, types.get(name));
    }
    return result + form.literal;
  }

  function translate(key, values) {
    for (const dictionaryLocale of fallbackChain) {
      const message = dictionaryLocale === SOURCE_LOCALE
        ? sourceMessages.get(key)
        : reviewLocale
          ? reviewDictionaries.get(dictionaryLocale)?.get(key) ?? translatedMessages.get(dictionaryLocale)?.get(key)
          : publishedDictionaries.get(dictionaryLocale)?.get(key);
      if (!message) continue;
      try {
        return renderMessage(message, values, dictionaryLocale);
      } catch (error) {
        if (strict) throw error;
      }
    }
    if (strict) throw new TypeError(`Missing source message: ${key}`);
    return unavailable;
  }

  function loadPublishedLocale(requested) {
    const locale = resolvePublishedLocale(requested);
    if (locale === SOURCE_LOCALE || publishedDictionaries.has(locale)) return Promise.resolve(locale);
    if (!pendingDictionaries.has(locale)) {
      const pending = readPublishedDictionary(locale).then(entries => {
        publishedDictionaries.set(locale, compileTranslation(entries));
        return locale;
      }).finally(() => pendingDictionaries.delete(locale));
      pendingDictionaries.set(locale, pending);
    }
    return pendingDictionaries.get(locale);
  }

  function setLocale(requested, options = {}) {
    const review = preview || options.nativeReview === true && allowNativeReview();
    if (!review && (options.entries !== undefined || options.nativeReview === true)) return false;
    const resolved = review ? localeFallbackChain(requested)[0] : resolvePublishedLocale(requested);
    if (resolved !== SOURCE_LOCALE) {
      if (review && options.entries !== undefined) {
        try {
          reviewDictionaries.set(resolved, compileTranslation(options.entries));
        } catch (error) {
          if (strict) throw error;
          return false;
        }
      }
      if (review
        ? !reviewDictionaries.has(resolved) && !translatedMessages.has(resolved)
        : !publishedDictionaries.has(resolved)) return false;
    }
    const changed = resolved !== currentLocale || review !== reviewLocale
      || (resolved !== SOURCE_LOCALE && options.entries !== undefined);
    reviewLocale = review;
    if (changed) {
      currentLocale = resolved;
      fallbackChain = Object.freeze(localeFallbackChain(currentLocale));
      // A failing surface must not prevent the others from refreshing on rollback.
      let failure;
      for (const listener of listeners) {
        try { listener(currentLocale); }
        catch (error) { failure ??= { error }; }
      }
      if (failure) throw failure.error;
    }
    return true;
  }

  return Object.freeze({
    get locale() { return currentLocale; },
    get fallbackLocales() { return fallbackChain; },
    get profile() {
      const profile = localeProfile(currentLocale);
      return reviewLocale && currentLocale !== SOURCE_LOCALE
        ? Object.freeze({ ...profile, availability: LOCALE_AVAILABILITY.PREVIEW })
        : profile;
    },
    formatNumber(value, type = "number") {
      if (typeof value === "string") return value;
      if (!Object.hasOwn(numberOptions, type)) throw new TypeError("Invalid number format");
      return formatValue(value, type);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    loadPublishedLocale,
    setLocale,
    t: translate
  });
}

let nativeReviewVerified = false;

export async function verifyNativeLocaleReview() {
  const invoke = globalThis.__TAURI__?.core?.invoke;
  if (typeof invoke !== "function") return false;
  try {
    const build = await invoke("bundled_build_info");
    nativeReviewVerified = build?.localeReview === true;
  } catch {
    nativeReviewVerified = false;
  }
  return nativeReviewVerified;
}

export const applicationLocalization = createLocalization({ allowNativeReview: () => nativeReviewVerified });
export const t = applicationLocalization.t;
