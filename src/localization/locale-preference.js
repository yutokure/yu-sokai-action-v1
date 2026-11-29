import { createPreferences, readStoredLocale, settingsFromStorage } from "../settings.js";
import { SOURCE_LOCALE } from "./locales.js";

export function writeLocalePreference(database, locale, settings, signal, verifyDisplay) {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("data", "readwrite");
    const store = transaction.objectStore("data");
    let failure;
    const abort = () => {
      try { transaction.abort(); } catch (error) {
        if (error.name !== "InvalidStateError") throw error;
      }
    };
    signal.addEventListener("abort", abort, { once: true });
    transaction.oncomplete = () => {
      signal.removeEventListener("abort", abort);
      resolve(true);
    };
    transaction.onabort = () => {
      signal.removeEventListener("abort", abort);
      if (signal.aborted) resolve(false);
      else reject(failure ?? transaction.error ?? new Error("Could not save the language setting"));
    };
    const write = preferences => {
      if (signal.aborted) return;
      try {
        verifyDisplay?.();
        if (!signal.aborted) store.put({ ...preferences, settings: { ...preferences.settings, locale } }, "preferences");
      } catch (error) {
        failure = error;
        if (!signal.aborted) abort();
      }
    };
    const request = store.get("preferences");
    request.onsuccess = () => {
      const stored = request.result;
      if (stored?.schemaVersion >= 2 && stored.settings) write(stored);
      else {
        const save = store.get("save");
        save.onsuccess = () => write(createPreferences(settingsFromStorage(stored, save.result?.settings, settings)));
      }
    };
  });
}

export function writeNonLocalePreferences(database, preferences) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("data", "readwrite");
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
    const store = transaction.objectStore("data");
    const save = store.get("save");
    const stored = store.get("preferences");
    stored.onsuccess = () => {
      const locale = readStoredLocale(stored.result, save.result?.settings) ?? SOURCE_LOCALE;
      store.put({ ...preferences, settings: { ...preferences.settings, locale } }, "preferences");
    };
  });
}
