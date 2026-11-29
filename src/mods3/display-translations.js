import { applicationLocalization, defineMessages, localeFallbackChain, LOCALES, t } from "../localization/index.js";
import { officialModPackName, officialModResourceText } from "../localization/official-mod-display.js";
import { assertSafeDeclarative } from "./validation.js";

const localeDirectory = /^locales\/([a-zA-Z0-9-]{1,63})\.json$/u;
const registeredLocales = new Set(LOCALES.map(locale => locale.id));
const resourceKey = /^([a-zA-Z]+)\.([a-z0-9][a-z0-9_-]{0,63})\.(name|description)$/u;
const forbidden = new Set(["__proto__", "prototype", "constructor"]);
const prohibitedCharacters = /[<>{}\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u;
const fileLimit = 32 * 1024;
const totalLimit = 256 * 1024;
const rowLimit = 1024;

defineMessages("mod-display", [
  ["invalid-translations", "MODの翻訳データを読み込めませんでした"]
]);

export function modTranslationLocale(path) {
  return localeDirectory.exec(path)?.[1] ?? null;
}

function compileTranslations(entries, packId, resources) {
  if (!Array.isArray(entries) || entries.length > rowLimit) throw new TypeError("Invalid localization entries");
  const messages = Object.create(null);
  for (const row of entries) {
    if (!Array.isArray(row) || row.length !== 2) throw new TypeError("Invalid localization row");
    const [key, message] = row;
    if (typeof key !== "string" || key.length > 110 || Object.hasOwn(messages, key)
      || key.split(".").some(part => forbidden.has(part))) throw new TypeError("Invalid or duplicate localization key");
    if (key !== "pack.name" && key !== "pack.description") {
      const resource = resourceKey.exec(key);
      if (!resource || !resources.get(resource[1])?.has(`${packId}:${resource[2]}`)) {
        throw new TypeError("Localization key has no resource owned by this pack");
      }
    }
    const limit = key.endsWith(".name") ? 120 : 2000;
    if (typeof message !== "string" || message.length > limit || !message.trim()
      || prohibitedCharacters.test(message) || (limit === 120 && /[\n\t]/u.test(message))) {
      throw new TypeError("Invalid localization text");
    }
    assertSafeDeclarative(message);
    messages[key] = message;
  }
  return Object.freeze(messages);
}

export async function readModDisplayTranslations(source, packId, resources, entries) {
  const translations = Object.create(null);
  let invalid = false;
  let total = 0;
  for (const entry of entries) {
    const locale = modTranslationLocale(entry.name);
    if (!locale) continue;
    const size = entry.uncompressedSize;
    if (!registeredLocales.has(locale) || !Number.isSafeInteger(size) || size <= 0 || size > fileLimit || total + size > totalLimit) {
      invalid = true;
      continue;
    }
    total += size;
    try {
      translations[locale] = compileTranslations(await source.readJson(entry.name), packId, resources);
    } catch {
      invalid = true;
    }
  }
  return {
    translations: Object.freeze(translations),
    warnings: invalid ? [t("mod-display.invalid-translations")] : []
  };
}

export function modDisplayTranslation(pack, key, locale = applicationLocalization.locale) {
  if (!pack) return undefined;
  const locales = locale === applicationLocalization.locale
    ? applicationLocalization.fallbackLocales
    : localeFallbackChain(locale);
  for (const candidate of locales) {
    const text = pack.displayTranslations?.[candidate]?.[key];
    if (text !== undefined) return text;
  }
  return key === "pack.name" ? officialModPackName(pack, locales[0]) : officialModResourceText(pack, key, locales[0]);
}
