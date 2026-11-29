// Each file is derived from the corresponding candidate by the release dictionary generator.
export async function readPublishedDictionary(locale) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(new URL(`./published/${locale}.json`, import.meta.url), { signal: controller.signal });
    if (!response.ok) throw new Error(`Unable to load the ${locale} dictionary: HTTP ${response.status}`);
    const dictionary = await response.json();
    if (dictionary?.locale !== locale || !Array.isArray(dictionary.entries) || dictionary.entries.length === 0
        || dictionary.entries.length !== dictionary.entryCount) {
      throw new TypeError(`Invalid published dictionary for ${locale}`);
    }
    return dictionary.entries;
  } finally {
    clearTimeout(timer);
  }
}
