import { advanceExperience } from "./combat-rewards.js";
import { SOURCE_LOCALE } from "./localization/locales.js";
import { readStoredLocale } from "./settings.js";

export const APP_DATABASE_NAME = "yu-sokai-action";
// v4 clients can replace the whole save and erase fields they do not own.
// An IndexedDB version change keeps those clients out of the shared save.
export const APP_DATABASE_VERSION = 5;

export function upgradeAppDatabase(database, { oldVersion = 0, transaction = null } = {}) {
  if (!database.objectStoreNames.contains("data")) database.createObjectStore("data");
  if (!database.objectStoreNames.contains("mod3Packages")) {
    database.createObjectStore("mod3Packages", { keyPath: "key" });
  }
  if (!database.objectStoreNames.contains("musicTracks")) {
    database.createObjectStore("musicTracks", { keyPath: "id" });
  }
  if (!database.objectStoreNames.contains("musicFolders")) {
    database.createObjectStore("musicFolders", { keyPath: "id" });
  }

  // Keep existing track rows and IDs across schema upgrades. Older releases
  // stored additional source fields (including Blob values); the linked-file
  // repository can ignore those fields until a user explicitly removes them.
  // A version change alone must never discard a catalog or its settings refs.
  void oldVersion;
  void transaction;
}

export function openAppDatabase({ indexedDb = globalThis.indexedDB, databaseName = APP_DATABASE_NAME, onBlocked } = {}) {
  return new Promise((resolve, reject) => {
    if (!indexedDb) {
      reject(new Error("IndexedDBを利用できません"));
      return;
    }
    const request = indexedDb.open(databaseName, APP_DATABASE_VERSION);
    request.onupgradeneeded = event => upgradeAppDatabase(request.result, {
      oldVersion: Number(event.oldVersion) || 0,
      transaction: request.transaction
    });
    request.onblocked = () => onBlocked?.();
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error("IndexedDBを開けません"));
  });
}

// MEX-11.8 durable save commit. One readwrite transaction over the data store
// writes the save, the preferences, the append-only clear history and the
// storage meta (global commit ordinal + last writer). It resolves only on the
// transaction's `complete` event (durable commit), never on request success.
// IndexedDB serializes overlapping readwrite transactions across tabs, so the
// ordinal read-increment-write is globally monotonic. A writer whose basis is
// older than another writer's committed ordinal is stale: its save and
// preferences are not written (the newer tab's run is kept) while its clear
// receipts are still merged, and the caller learns it is a secondary writer.
export const MOD_PROFILE_KEY = "modProfile";
export const STORAGE_META_KEY = "storageMeta";
export const CLEAR_RECEIPTS_KEY = "clearReceipts";

const INITIAL_CHALLENGE_GROWTH = Object.freeze({ epoch: 0, experience: 0, kills: 0 });
const CHALLENGE_GROWTH_WRITER = "challenge-growth";

export function readChallengeGrowth(meta) {
  return meta?.challengeGrowth ?? INITIAL_CHALLENGE_GROWTH;
}

export function readNormalProfileBasis(meta) {
  const ordinal = meta?.profileOrdinal ?? meta?.ordinal ?? 0;
  const writerId = meta?.lastWriterId ?? null;
  const normalOrdinal = meta?.normalProfileOrdinal;
  if (normalOrdinal != null && (writerId === CHALLENGE_GROWTH_WRITER || normalOrdinal >= ordinal)) {
    return { ordinal: normalOrdinal, writerId: meta.lastNormalWriterId };
  }
  return { ordinal, writerId };
}

export function challengeGrowthSince(current, basis) {
  if (current.epoch !== basis.epoch) return null;
  const experience = current.experience - basis.experience;
  const kills = current.kills - basis.kills;
  if (![experience, kills].every(value => Number.isSafeInteger(value) && value >= 0)) return null;
  return { experience, kills };
}

export function growSavedPlayer(player, { experience, kills }) {
  const { level, exp } = experience ? advanceExperience(player?.level, player?.exp, experience)
    : { level: player?.level ?? 1, exp: player?.exp ?? 0 };
  return { ...player, level, exp, kills: Math.min(Number.MAX_SAFE_INTEGER, (player?.kills ?? 0) + kills) };
}

function preserveAdventureSaves(save, storedSave, owners) {
  const stored = storedSave?.adventureSaves;
  if (stored != null && (typeof stored !== "object" || Array.isArray(stored))) return { ...save, adventureSaves: stored };
  const adventureSaves = { ...save?.adventureSaves };
  for (const owner of owners) {
    if (stored && Object.hasOwn(stored, owner)) adventureSaves[owner] = stored[owner];
    else delete adventureSaves[owner];
  }
  return Object.keys(adventureSaves).length || Object.hasOwn(save, "adventureSaves") ? { ...save, adventureSaves } : save;
}

export function commitSaveTransaction(db, { save, preferences, clearReceipts = [], writerId, basisOrdinal = 0, secondary = false,
  mergeReceipts, fault = null, detailBookmarks = null, expectedModRevision, expectedSaveOrdinal,
  preserveAdventureSaveOwners = [], updateAdventureSave = null,
  challengeGrowthBasis = null, challengeGrowthDelta = null, replaceProfile = false, preserveLocale = false,
  verifyImportedLocale = null }) {
  const detailBookmarksOnly = detailBookmarks !== null;
  const requiresUnchangedSave = expectedSaveOrdinal !== undefined;
  if (requiresUnchangedSave && (!Number.isSafeInteger(expectedSaveOrdinal) || expectedSaveOrdinal < 0)) {
    return Promise.reject(new TypeError("Invalid confirmed save ordinal"));
  }
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction("data", "readwrite"); } catch (error) { reject(error); return; }
    const store = tx.objectStore("data");
    const outcome = { ordinal: null, stale: false, storedOrdinal: null, lastWriterId: null, clearReceiptCount: 0 };
    let failure = null;
    tx.oncomplete = () => resolve(outcome);
    tx.onabort = () => reject(failure || tx.error || new Error("IndexedDB transaction aborted"));
    // Let IndexedDB abort and roll back all writes on a request error.
    tx.onerror = event => { failure ??= event.target.error; };
    const readSave = apply => {
      const request = store.get("save");
      request.onsuccess = () => apply(request.result);
    };
    const abort = error => {
      failure = error;
      tx.abort();
    };
    const readBasis = () => {
      const metaRequest = store.get(STORAGE_META_KEY);
      metaRequest.onsuccess = () => commitAtBasis(metaRequest.result);
    };
    const commitAtBasis = result => {
      const meta = result && typeof result === "object" ? result : { ordinal: 0, lastWriterId: null };
      outcome.storedOrdinal = meta.ordinal || 0;
      outcome.lastWriterId = meta.lastWriterId || null;
      const normalProfile = readNormalProfileBasis(meta);
      const challengeGrowth = readChallengeGrowth(meta);
      const extraGrowth = challengeGrowthBasis ? challengeGrowthSince(challengeGrowth, challengeGrowthBasis) : null;
      outcome.stale = !updateAdventureSave && (secondary
        || Boolean(normalProfile.writerId && normalProfile.writerId !== writerId && normalProfile.ordinal > basisOrdinal));
      if (!updateAdventureSave && challengeGrowthBasis && !extraGrowth && !replaceProfile) outcome.stale = true;
      // Whole-profile replacement is confirmed against all save owners. A
      // failed confirmation has no write to any store, including receipts.
      if (requiresUnchangedSave && (outcome.storedOrdinal !== expectedSaveOrdinal || outcome.stale)) {
        abort(Object.assign(new Error("The confirmed save has changed"), { code: "E_SAVE_ORDINAL_CONFLICT" }));
        return;
      }
      const writeMeta = changes => store.put({ ...meta, ...changes, ordinal: outcome.ordinal,
        committedAt: new Date().toISOString() }, STORAGE_META_KEY);
      if (updateAdventureSave) {
        // Ordinary saves use their own writer basis and merge the hero delta.
        readSave(stored => {
          try {
            if (challengeGrowthDelta && challengeGrowthDelta.epoch !== challengeGrowth.epoch) return;
            const updated = updateAdventureSave(stored ?? {});
            if (updated == null) return;
            outcome.ordinal = outcome.storedOrdinal + 1;
            const changes = {};
            if (challengeGrowthDelta) {
              const { experience, kills } = challengeGrowthDelta;
              const growth = { epoch: challengeGrowth.epoch, experience: challengeGrowth.experience + experience, kills: challengeGrowth.kills + kills };
              if (![experience, kills, growth.experience, growth.kills].every(value => Number.isSafeInteger(value) && value >= 0)) {
                throw new RangeError("Invalid shared hero growth delta");
              }
              if (experience || kills) {
                updated.player = growSavedPlayer(stored?.player, challengeGrowthDelta);
                Object.assign(changes, { challengeGrowth: growth, profileOrdinal: outcome.ordinal, lastWriterId: CHALLENGE_GROWTH_WRITER,
                  normalProfileOrdinal: normalProfile.ordinal, lastNormalWriterId: normalProfile.writerId });
              }
              outcome.player = updated.player;
              outcome.challengeGrowth = growth;
            }
            store.put(updated, "save");
            writeMeta(changes);
            if (fault === "abort-before-complete") abort(new Error(`injected storage fault: ${fault}`));
          } catch (error) { abort(error); }
        });
        return;
      }
      const preferencesRequest = (preserveLocale || verifyImportedLocale) && !outcome.stale && !detailBookmarksOnly
        ? store.get("preferences") : null;
      const receiptsRequest = store.get(CLEAR_RECEIPTS_KEY);
      const commit = storedSave => {
        try {
          const merged = mergeReceipts(receiptsRequest.result, clearReceipts);
          outcome.clearReceiptCount = merged.length;
          outcome.ordinal = (meta.ordinal || 0) + 1;
          store.put(merged, CLEAR_RECEIPTS_KEY);
          if (!outcome.stale) {
            if (detailBookmarksOnly) {
              // With no saved profile, the loader supplies defaults for the missing fields.
              const detailDraft = { ...storedSave?.detailDraft, bookmarks: detailBookmarks };
              store.put({ ...storedSave, detailDraft }, "save");
            } else {
              let mergedSave = preserveAdventureSaveOwners.length
                ? preserveAdventureSaves(save, storedSave, preserveAdventureSaveOwners) : save;
              if (!replaceProfile && (extraGrowth?.experience || extraGrowth?.kills)) mergedSave.player = growSavedPlayer(save.player, extraGrowth);
              let mergedPreferences = preferences;
              if (preserveLocale || (verifyImportedLocale && !verifyImportedLocale())) {
                // The locale-only commit has its own authority and no save ordinal.
                const locale = readStoredLocale(preferencesRequest.result, storedSave?.settings) ?? SOURCE_LOCALE;
                if (mergedSave.settings) mergedSave = { ...mergedSave, settings: { ...mergedSave.settings, locale } };
                mergedPreferences = { ...preferences, settings: { ...preferences.settings, locale } };
              }
              store.put(mergedSave, "save");
              store.put(mergedPreferences, "preferences");
              outcome.challengeGrowth = replaceProfile
                ? { ...INITIAL_CHALLENGE_GROWTH, epoch: outcome.ordinal } : challengeGrowth;
            }
          }
          writeMeta(outcome.stale ? {} : { lastWriterId: writerId, profileOrdinal: outcome.ordinal,
            ...(meta.normalProfileOrdinal != null && { normalProfileOrdinal: outcome.ordinal, lastNormalWriterId: writerId }),
            ...(replaceProfile && { challengeGrowth: outcome.challengeGrowth }) });
        } catch (error) {
          abort(error);
          return;
        }
        if (fault === "abort-before-complete") {
          abort(new Error(`injected storage fault: ${fault}`));
        }
      };
      receiptsRequest.onsuccess = () => {
        if (!outcome.stale && (detailBookmarksOnly || preserveAdventureSaveOwners.length || preferencesRequest)) readSave(commit);
        else commit();
      };
    };
    if (expectedModRevision === undefined) readBasis();
    else {
      const profile = store.get(MOD_PROFILE_KEY);
      profile.onsuccess = () => {
        if ((profile.result?.revision ?? 0) === expectedModRevision) readBasis();
        else {
          abort(new Error("別の画面でMOD構成が変わりました。ゲームを開き直してください"));
        }
      };
    }
  });
}

// `updateAdventureSave` receives the newest save inside the transaction. A
// null result leaves the document and storage ordinal untouched.
export async function commitAdventureSaveUpdate(db, updateAdventureSave, { expectedModRevision, challengeGrowthDelta, fault } = {}) {
  const { ordinal, storedOrdinal, challengeGrowth, player } = await commitSaveTransaction(db, {
    updateAdventureSave, expectedModRevision, challengeGrowthDelta, fault
  });
  return ordinal === null ? null : { ordinal, previousOrdinal: storedOrdinal,
    ...(challengeGrowth && { challengeGrowth, player }) };
}

export function readStorageMeta(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction("data", "readonly").objectStore("data").get(STORAGE_META_KEY);
    request.onsuccess = () => resolve(request.result || { ordinal: 0, lastWriterId: null });
    request.onerror = () => reject(request.error);
  });
}

// Read the document and its generations from one IndexedDB snapshot.
export function readSaveSnapshot(db, extraKeys = []) {
  const store = db.transaction("data", "readonly").objectStore("data");
  const keys = ["save", STORAGE_META_KEY, MOD_PROFILE_KEY, ...extraKeys];
  return Promise.all(keys.map(key => new Promise((resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve([key, request.result]);
    request.onerror = () => reject(request.error);
  }))).then(Object.fromEntries);
}
