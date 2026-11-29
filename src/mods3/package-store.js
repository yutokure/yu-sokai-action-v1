import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import { Mod3ReferenceLocks } from "./reference-locks.js";
import { resolveMod3Set } from "./dependency-resolver.js";
import { disposeMod3Pack, inspectBundledMod3, inspectYuActionMod3 } from "./package-loader.js";
import { normalizeBundledIndex } from "./bundled-source.js";
import {
  ARCHIVE_MISSING_REASON,
  STORED_RECORD_DROP,
  STORED_RECORD_HISTORY,
  bundledEnabledSource,
  bundledEnabledState,
  hasStoredArchiveBytes,
  normalizeStoredPackageRecord,
  quarantineStorageKey
} from "./stored-records.js";
import { distributionLoadOrder } from "./distribution.js";
import { MOD_STARTUP_ACTIONS, normalizeModProfile, sameMod3Content } from "./mod-configuration.js";
import { assertMod3PackCount } from "./pack-identity.js";
import { APP_DATABASE_NAME, MOD_PROFILE_KEY, STORAGE_META_KEY, openAppDatabase, readSaveSnapshot } from "../database.js";

import { quarantineMetadata, quarantineSaveKey, SAVE_QUARANTINE_INDEX } from "../save-quarantine.js";
import { commitSaveDiscard, inspectDiscardableSaves, withUnownedContinueRescue } from "../adventure-save-discard.js";

const STORE_NAME = "mod3Packages";

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    let failure;
    transaction.onerror = event => { failure ??= event?.target?.error; };
    transaction.onabort = () => reject(failure || transaction.error || new Error("IndexedDB transaction aborted"));
  });
}

export class IndexedDbMod3Repository {
  constructor({ indexedDb = globalThis.indexedDB, databaseName = APP_DATABASE_NAME } = {}) {
    if (!indexedDb) throw new Error(t("mod-storage.idb-unavailable"));
    this.indexedDb = indexedDb;
    this.databaseName = databaseName;
    this.database = null;
  }

  async open() {
    if (this.database) return this.database;
    this.database = await openAppDatabase({ indexedDb: this.indexedDb, databaseName: this.databaseName });
    return this.database;
  }

  async list() {
    const database = await this.open();
    return requestResult(database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
  }

  async put(record) {
    const database = await this.open();
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);
    await transactionDone(transaction);
  }

  async putMany(records) {
    if (!records.length) return;
    const database = await this.open();
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    for (const record of records) store.put(record);
    await transactionDone(transaction);
  }

  async remove(key) {
    const database = await this.open();
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(key);
    await transactionDone(transaction);
  }

  async readSaveBasis() {
    const snapshot = await readSaveSnapshot(await this.open());
    return { save: snapshot.save, ordinal: snapshot.storageMeta?.ordinal || 0, committedAt: snapshot.storageMeta?.committedAt,
      revision: normalizeModProfile(snapshot.modProfile).revision };
  }

  async listQuarantinedSaves() {
    return (await this.readData(SAVE_QUARANTINE_INDEX)) ?? [];
  }

  readQuarantinedSave(id) {
    return this.readData(quarantineSaveKey(id));
  }

  async readData(key) {
    const db = await this.open();
    return requestResult(db.transaction("data", "readonly").objectStore("data").get(key));
  }

  async commitMutation({ putRecords = [], deleteKeys = [], clearContinueCheckpoint = false, profile = null,
    v2Records = null, saveBasis = null, updatedSave, advanceSaveOrdinal = false, validateCommit, quarantine = [] } = {}) {
    if (!putRecords.length && !deleteKeys.length && !clearContinueCheckpoint && !profile && !v2Records
      && updatedSave === undefined && !advanceSaveOrdinal && !quarantine.length) return;
    const database = await this.open();
    const transaction = database.transaction(["data", STORE_NAME], "readwrite");
    const completed = transactionDone(transaction);
    let conflict = null;
    let saveOrdinal = null;
    const guarded = action => () => {
      try { action(); } catch (error) {
        conflict = error;
        try { transaction.abort(); } catch {}
      }
    };
    try {
      const dataStore = transaction.objectStore("data");
      const packageStore = transaction.objectStore(STORE_NAME);
      const commit = (meta, archiveIndex) => {
        validateCommit?.();
        if (quarantine.length) {
          for (const entry of quarantine) dataStore.add(entry, quarantineSaveKey(entry.id));
          dataStore.put([...(archiveIndex ?? []), ...quarantine.map(quarantineMetadata)], SAVE_QUARANTINE_INDEX);
        }
        for (const record of putRecords) packageStore.put(record);
        for (const key of deleteKeys) packageStore.delete(key);
        if (profile) dataStore.put(profile, MOD_PROFILE_KEY);
        if (v2Records) dataStore.put(v2Records, "v2mods");
        if (updatedSave !== undefined) dataStore.put(updatedSave, "save");
        else if (clearContinueCheckpoint) {
          const request = dataStore.get("save");
          request.onsuccess = guarded(() => {
            const saved = request.result;
            if (saved && typeof saved === "object" && !Array.isArray(saved)) {
              dataStore.put({ ...saved, continueCheckpoint: null }, "save");
            }
          });
        }
        if (saveBasis && (advanceSaveOrdinal || updatedSave !== undefined || clearContinueCheckpoint)) {
          saveOrdinal = (meta?.ordinal || 0) + 1;
          const writerId = saveBasis.writerId ?? "mod-management";
          dataStore.put({ ...meta, ordinal: saveOrdinal, profileOrdinal: saveOrdinal, lastWriterId: writerId,
            ...(meta?.normalProfileOrdinal != null && { normalProfileOrdinal: saveOrdinal, lastNormalWriterId: writerId }),
            committedAt: new Date().toISOString() }, STORAGE_META_KEY);
        }
      };
      const write = meta => {
        if (!quarantine.length) return commit(meta);
        const archiveIndex = dataStore.get(SAVE_QUARANTINE_INDEX);
        archiveIndex.onsuccess = guarded(() => commit(meta, archiveIndex.result));
      };
      const checkSave = () => {
        if (!saveBasis) return write(null);
        const request = dataStore.get(STORAGE_META_KEY);
        request.onsuccess = guarded(() => {
          if ((request.result?.ordinal || 0) !== saveBasis.ordinal) {
            throw new Error(t("mod-storage.save-conflict-reopen"));
          }
          write(request.result);
        });
      };
      const expectedRevision = saveBasis?.revision ?? (profile ? profile.revision - 1 : undefined);
      if (expectedRevision !== undefined) {
        const request = dataStore.get(MOD_PROFILE_KEY);
        request.onsuccess = guarded(() => {
          if (normalizeModProfile(request.result).revision !== expectedRevision) {
            throw new Error(t("mod-storage.configuration-conflict-reopen"));
          }
          checkSave();
        });
      } else checkSave();
      await completed;
      return saveOrdinal;
    } catch (error) {
      try { transaction.abort(); } catch {}
      await completed.catch(() => {});
      throw conflict || error;
    }
  }

  async legacyV2Records() {
    const database = await this.open();
    if (!database.objectStoreNames.contains("data")) return [];
    const value = await requestResult(database.transaction("data", "readonly").objectStore("data").get("v2mods"));
    return Array.isArray(value) ? value : [];
  }

  close() {
    this.database?.close();
    this.database = null;
  }
}

export class MemoryMod3Repository {
  constructor(records = []) {
    this.records = new Map(records.map(record => [record.key, structuredClone(record)]));
    this.saveData = null;
    this.saveOrdinal = 0;
    this.quarantinedSaves = new Map();
  }

  async list() {
    return [...this.records.values()].map(record => structuredClone(record));
  }

  async put(record) {
    this.records.set(record.key, structuredClone(record));
  }

  async putMany(records) {
    for (const record of records) await this.put(record);
  }

  async remove(key) {
    this.records.delete(key);
  }

  async readSaveBasis() {
    return { save: structuredClone(this.saveData), ordinal: this.saveOrdinal, revision: normalizeModProfile(this.profile).revision };
  }

  async listQuarantinedSaves() {
    return [...this.quarantinedSaves.values()].map(entry => structuredClone(quarantineMetadata(entry)));
  }

  async readQuarantinedSave(id) {
    return structuredClone(this.quarantinedSaves.get(id));
  }

  async commitMutation({ putRecords = [], deleteKeys = [], clearContinueCheckpoint = false, profile = null,
    v2Records = null, saveBasis = null, updatedSave, advanceSaveOrdinal = false, validateCommit, quarantine = [] } = {}) {
    const expectedRevision = saveBasis?.revision ?? (profile ? profile.revision - 1 : undefined);
    if (expectedRevision !== undefined && normalizeModProfile(this.profile).revision !== expectedRevision) {
      throw new Error(t("mod-storage.configuration-conflict"));
    }
    if (saveBasis && this.saveOrdinal !== saveBasis.ordinal) throw new Error(t("mod-storage.save-conflict"));
    validateCommit?.();
    const nextProfile = profile && structuredClone(profile);
    const nextV2Records = v2Records && structuredClone(v2Records);
    const nextQuarantine = quarantine.map(entry => structuredClone(entry));
    if (nextQuarantine.some(entry => this.quarantinedSaves.has(entry.id))) throw new Error(t("mod-storage.quarantine-conflict"));
    const nextRecords = new Map(this.records);
    for (const key of deleteKeys) nextRecords.delete(key);
    for (const record of putRecords) nextRecords.set(record.key, structuredClone(record));
    const nextSaveData = updatedSave !== undefined ? structuredClone(updatedSave)
      : clearContinueCheckpoint && this.saveData && typeof this.saveData === "object"
      ? { ...structuredClone(this.saveData), continueCheckpoint: null }
      : this.saveData;
    this.records.clear();
    for (const [key, record] of nextRecords) this.records.set(key, record);
    this.saveData = nextSaveData;
    for (const entry of nextQuarantine) this.quarantinedSaves.set(entry.id, entry);
    if (nextProfile) this.profile = nextProfile;
    if (nextV2Records) this.v2Records = nextV2Records;
    return saveBasis && (advanceSaveOrdinal || updatedSave !== undefined || clearContinueCheckpoint) ? ++this.saveOrdinal : null;
  }

  async legacyV2Records() {
    return this.v2Records ?? [];
  }
}

function fileFromRecord(record) {
  const bytes = record.bytes instanceof ArrayBuffer
    ? record.bytes
    : record.bytes?.buffer?.slice(record.bytes.byteOffset, record.bytes.byteOffset + record.bytes.byteLength);
  if (!bytes) throw new Error(ARCHIVE_MISSING_REASON);
  return {
    name: record.filename,
    size: bytes.byteLength,
    // The stored archive is immutable to the ZIP inspector. Returning this
    // backing buffer lets the runtime source share the record's one allocation.
    arrayBuffer: async () => bytes
  };
}

function immutableZipBackingBuffer(pack) {
  const data = pack?.archive?.zip?.data;
  if (!(data instanceof Uint8Array)
    || !(data.buffer instanceof ArrayBuffer)
    || data.byteOffset !== 0
    || data.byteLength !== data.buffer.byteLength) return null;
  // readMod3Zip and Mod3ZipArchive only read this view; disposal replaces the
  // view instead of mutating or detaching the underlying buffer.
  return data.buffer;
}

// Ordering of the package list. Every field is a normalized string here
// (Gate R-C.1), and the key adds a total order so two rows that share an id
// and version can never sort non-deterministically.
function compareStoredPackages(left, right) {
  return String(left.id ?? "").localeCompare(String(right.id ?? ""))
    || String(right.version ?? "").localeCompare(String(left.version ?? ""))
    || String(left.key ?? "").localeCompare(String(right.key ?? ""));
}

// The snapshot view of one active row. Every scalar is coerced to its
// declared type so a foreign row can never break a renderer that slices an
// integrity string or compares two versions.
function publicRecord(record, pack = null, bundledCounterpart = null) {
  return Object.freeze({
    key: String(record.key ?? ""),
    id: String(record.id ?? ""),
    name: String(record.name ?? record.id ?? record.key ?? ""),
    version: String(record.version ?? ""),
    filename: String(record.filename ?? ""),
    source: record.source === "bundled" ? "bundled" : "user",
    enabled: record.enabled === true,
    // Who decided the enabled state: an explicit user decision or the bundled
    // catalog default. The UI and the migration tests both read this instead
    // of guessing from a stored boolean (R-C.6).
    enabledSource: record.source === "bundled" ? (record.enabledSource === "user" ? "user" : "catalog") : "user",
    mediaProfile: record.mediaProfile || "normal",
    integrity: typeof record.integrity === "string" ? record.integrity : "",
    materialJsonSha256s: Object.freeze({ ...(pack?.materialJsonSha256s || {}) }),
    installedAt: Number.isFinite(record.installedAt) ? Number(record.installedAt) : 0,
    updatedAt: Number.isFinite(record.updatedAt) ? Number(record.updatedAt) : 0,
    quarantinedReason: record.quarantinedReason || null,
    activationError: record.activationError || null,
    // Gate R-C.2 provenance: this key used to hold a user archive whose
    // recorded integrity equals the bundled pack, so the bundled resource
    // took ownership and the stored archive bytes were dropped.
    migratedFrom: record.migratedFrom === "user" ? "user" : null,
    migratedAt: Number.isFinite(record.migratedAt) ? Number(record.migratedAt) : null,
    // Gate R-C.3: which bundled entry shares this key and why the user copy is
    // still the active owner (different integrity, or bundled unavailable).
    bundledCounterpart,
    normalized: Object.freeze([...(record.normalized || [])]),
    warnings: Object.freeze([...(pack?.warnings || record.warnings || [])])
  });
}

function dependencyUsers(records, targetId, excludingKey) {
  return records.filter(record => record.key !== excludingKey && record.enabled && (record.manifest?.imports || []).some(dependency => dependency.pack === targetId && dependency.required !== false));
}

export class Mod3PackageManager {
  constructor(repository, { inspect = inspectYuActionMod3, inspectBundled = inspectBundledMod3, worldSeed = 1 } = {}) {
    this.repository = repository;
    this.inspect = inspect;
    this.inspectBundled = inspectBundled;
    this.worldSeed = worldSeed;
    this.records = new Map();
    this.loadedPacks = new Map();
    this.resolved = null;
    this.legacyV2Count = 0;
    this.packLocks = new Mod3ReferenceLocks();
    this.bundledSwitchKeys = new Set();
    this.managementOperation = false;
    this.publicationFailure = null;
    // Gate R-C storage state. `bundledCatalog` is the catalog the current
    // records were reconciled against, `bundledShadowed` records the bundled
    // entries a user copy owns instead, `quarantinedCopies` holds the user
    // copies that left the active set, and `bundledSource` keeps the transport
    // so an import can adopt a bundled pack without writing archive bytes.
    this.bundledCatalog = new Map();
    this.bundledShadowed = new Map();
    this.quarantinedCopies = new Map();
    this.droppedStoredRows = 0;
    this.bundledSource = null;
    this.bundledResourceFailures = new Map();
    this.bundledCheckpointView = null;
    this.profile = null;
    this.requestedKeys = new Set();
  }

  async initialize(options = {}) {
    this.bundledCheckpointView = null;
    this.disposeLoaded();
    this.records.clear();
    this.quarantinedCopies.clear();
    this.bundledCatalog.clear();
    this.bundledShadowed.clear();
    this.bundledSource = null;
    this.droppedStoredRows = 0;
    this.bundledResourceFailures.clear();
    const records = await this.repository.list();
    const storedRows = Array.isArray(records) ? records : [];
    const preserve = options.profile !== undefined;
    this.profile = preserve ? normalizeModProfile(options.profile) : null;
    options = { ...options, preserve, preserveDefaults: preserve && (options.existingSave || options.profile != null || storedRows.length > 0) };
    this.requestedKeys = new Set(storedRows.filter(row => row?.enabled === true && typeof row.key === "string").map(row => row.key));
    for (let rowIndex = 0; rowIndex < storedRows.length; rowIndex++) {
      // Gate R-C.1: a raw stored row never reaches the manager. Normalization
      // is total, so a null/string/empty/partial row is dropped from the
      // active set (and left untouched in storage) instead of reaching a
      // sort, a localeCompare, the snapshot or dependency resolution.
      const stored = normalizeStoredPackageRecord(storedRows[rowIndex], { rowIndex });
      if (stored.disposition === STORED_RECORD_DROP) {
        this.droppedStoredRows++;
        continue;
      }
      if (stored.disposition === STORED_RECORD_HISTORY) {
        // Gate R-C.4 history: a user copy the bundled resource replaced. It is
        // kept for the user, but only as a copy: never active, never resolved.
        this.quarantinedCopies.set(stored.storageKey, stored.row);
        continue;
      }
      const record = stored.row;
      if (stored.derivedStorageKey && this.records.has(record.key)) {
        // Two rows claim the same identity and only one of them has a real
        // storage key: the later one keeps a synthetic invalid key so it can
        // never displace the intact row (Gate M hardening).
        record.key = "__invalid@" + rowIndex + "@" + record.key;
      }
      if (record.source === "bundled") {
        // Bundled override rows carry metadata/preferences only, never archive
        // bytes (Gate R-C.6). Normalization already dropped any foreign bytes
        // and noted the repair, so persisting the row removes them for good.
        this.records.set(record.key, record);
        continue;
      }
      if (record.unusableReason) {
        // No archive, or integrity information that cannot be checked: record
        // the reason instead of hashing and parsing a row we cannot verify.
        record.enabled = false;
        record.quarantinedReason = record.unusableReason;
        record.activationError = null;
        this.records.set(record.key, record);
        continue;
      }
      try {
        const pack = await this.inspect(fileFromRecord(record), {
          allowLarge: options.allowLarge === true || record.mediaProfile !== "large",
          deviceSupportsLargeImages: options.deviceSupportsLargeImages !== false
        });
        if (pack.key !== record.key || pack.integrity !== record.integrity) {
          disposeMod3Pack(pack);
          throw new Error(t("mod-storage.stored-pack-invalid"));
        }
        record.manifest = pack.manifest;
        record.quarantinedReason = null;
        this.loadedPacks.set(record.key, pack);
      } catch (error) {
        record.enabled = false;
        record.quarantinedReason = error.message;
      }
      this.records.set(record.key, record);
    }
    if (options.bundled) {
      options.skipBundledLoad &&= this.requestedKeys.size === 0;
      await this.synchronizeBundled(options.bundled, options);
    } else if (preserve) {
      for (const record of this.records.values()) if (record.source === "bundled") record.enabled = false;
    }
    const enabledById = new Map();
    for (const record of [...this.records.values()].filter(item => item.enabled && typeof item.id === "string" && item.id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))) {
      if (enabledById.has(record.id)) {
        record.enabled = false;
        record.activationError = `同じIDでは${enabledById.get(record.id).version}が有効です`;
      } else {
        enabledById.set(record.id, record);
      }
    }
    this.legacyV2Count = (await this.repository.legacyV2Records?.().catch(() => []) || []).length;
    while (true) {
      try {
        await this.resolve();
        break;
      } catch (error) {
        const offender = [...this.records.values()].find(record => record.enabled && record.id === error.packId);
        if (!offender) throw error;
        offender.enabled = false;
        offender.activationError = `復元時に無効化: ${error.message}`;
      }
    }
    if (!preserve) await this.persistChanged(storedRows);
    const loaded = new Set(this.snapshot().activePackKeys);
    if (preserve && [...this.requestedKeys].every(key => loaded.has(key))) {
      const putRecords = [...this.records.values()].filter(record => record.source === "bundled" && record.enabled
        && !storedRows.some(row => row?.key === record.key && row.enabled && row.integrity === record.integrity));
      if (putRecords.length) {
        const revision = this.profile.revision + 1;
        const pendingStartup = this.profile.pendingStartup && { ...this.profile.pendingStartup, revision };
        // Automatic bundled metadata reconciliation retains the requested
        // configuration. Carry its startup reservation in the same write.
        const profile = { ...this.profile, revision, pendingStartup };
        await this.repository.commitMutation({ putRecords, profile });
        this.profile = profile;
      }
    }
    return this.snapshot();
  }

  // Discover Bundled MODs from the canonical index on every boot: first run,
  // restart, and override paths share this single mechanism. IndexedDB keeps
  // only bundled metadata/preferences. Each pack is opened through its
  // expanded resource root (Gate R-A): the build catalog and the individual
  // resource files are read on demand, no .yuactionmod is fetched and no
  // archive bytes stay resident. Same-id conflicts stay deterministic through
  // the updatedAt ordering in initialize() (fresh bundled rows use updatedAt
  // 0, so user action wins). Every failure is recorded as an explicit
  // quarantine reason, never silently ignored.
  //
  // Gate R-C ownership rules (persistence / migration compatibility):
  //
  //   identical key + identical verified integrity  -> the bundled resource
  //     owns the key, the stored archive is replaced by bundled metadata and
  //     the enabled preference is preserved (R-C.2)
  //   identical key + different integrity           -> different content: the
  //     user override stays active and the bundled entry is recorded as its
  //     counterpart, never deleted or silently overwritten (R-C.3)
  //   identical key + unusable user copy            -> the corrupt copy is
  //     preserved outside the active set and the healthy bundled pack takes
  //     the key back (R-C.4)
  //
  // Only a user decision is stored as an override: a bundled row's enabled
  // state is recomputed from the catalog default unless enabledSource says the
  // user chose it (R-C.6).
  async synchronizeBundled(bundled, options = {}) {
    const entries = normalizeBundledIndex(bundled?.index);
    const openArchive = bundled?.openArchive;
    if (typeof openArchive !== "function") throw new Error("bundled openArchive loader is required");
    this.bundledSource = {
      openArchive,
      allowLarge: options.allowLarge === true,
      deviceSupportsLargeImages: options.deviceSupportsLargeImages !== false
    };
    const now = Date.now();
    const seen = new Set();
    const changed = [];
    const stale = [];
    this.bundledCatalog.clear();
    this.bundledShadowed.clear();
    for (const entry of entries) {
      seen.add(entry.key);
      this.bundledCatalog.set(entry.key, entry);
      const stored = this.records.get(entry.key);
      const userRow = stored && stored.source === "user" ? stored : null;
      const previous = stored && stored.source === "bundled" ? stored : null;
      if (options.preserve && previous && this.requestedKeys.has(entry.key) && previous.integrity !== entry.integrity) {
        this.records.set(entry.key, { ...previous, enabled: false, bundledResourceError: "保存時の同梱MODと内容が異なります" });
        continue;
      }
      const retainRequestedVersion = options.preserve && previous?.enabled && this.requestedKeys.has(entry.key);
      if (entry.restoreOnly && !retainRequestedVersion || options.skipBundledLoad) {
        // Keep the published predecessor indexed for save references. Its
        // definitions and assets are opened only when a matching save resumes.
        if (userRow) continue;
        disposeMod3Pack(this.loadedPacks.get(entry.key));
        this.loadedPacks.delete(entry.key);
        const record = this.bundledRecord(entry, {
          ...entry,
          manifest: previous?.manifest ?? { name: entry.id },
          warnings: previous?.warnings ?? []
        }, { now, enabled: false, enabledSource: "catalog", previous });
        this.records.set(entry.key, record);
        changed.push(record);
        continue;
      }
      // Only a user row whose archive was verified against its stored
      // integrity during initialize() counts as a candidate override.
      const desired = options.preserveDefaults ? previous?.enabled === true : bundledEnabledState(previous, entry);
      if (options.preserve && (desired || userRow?.enabled)) this.requestedKeys.add(entry.key);
      const userPack = userRow && !userRow.quarantinedReason ? this.loadedPacks.get(entry.key) || null : null;
      let pack = null;
      let failure = null;
      try {
        const source = await openArchive(entry);
        pack = await this.inspectBundled(source, entry, {
          allowLarge: options.allowLarge === true || entry.mediaProfile !== "large",
          deviceSupportsLargeImages: options.deviceSupportsLargeImages !== false
        });
      } catch (error) {
        failure = error;
      }

      if (userPack) {
        if (pack && pack.integrity === userPack.integrity) {
          // R-C.2: identical key and identical verified integrity means the two
          // copies are the same content, so the imported row is migrated to
          // bundled ownership: no archive bytes stay in IndexedDB, and the
          // user's enabled preference (and its recency) is carried over.
          const record = this.bundledRecord(entry, pack, {
            now,
            enabled: userRow.enabled === true,
            enabledSource: "user",
            previous: userRow,
            filename: userRow.filename,
            migrated: true
          });
          this.loadedPacks.set(entry.key, pack);
          disposeMod3Pack(userPack);
          this.records.set(entry.key, record);
          changed.push(record);
        } else {
          // R-C.3: same key with different content. The user override keeps the
          // key and the bundled entry is kept identifiable as its counterpart.
          if (pack) disposeMod3Pack(pack);
          this.bundledShadowed.set(entry.key, this.bundledCounterpartShadow(entry, failure));
        }
        continue;
      }

      if (userRow) {
        // R-C.4: an unusable user copy must never shadow a healthy bundled pack.
        if (!pack) {
          this.bundledResourceFailures.set(entry.key, String(failure?.message || failure));
          this.bundledShadowed.set(entry.key, this.bundledCounterpartShadow(entry, failure));
          continue;
        }
        if (options.preserve) {
          disposeMod3Pack(pack);
          this.bundledShadowed.set(entry.key, this.bundledCounterpartShadow(entry, userRow.quarantinedReason));
          continue;
        }
        await this.supersedeQuarantinedUserCopy(userRow, entry);
      }

      if (pack) {
        const record = this.bundledRecord(entry, pack, {
          now,
          enabled: desired,
          enabledSource: bundledEnabledSource(previous),
          previous
        });
        const previousPack = this.loadedPacks.get(entry.key);
        this.records.set(entry.key, record);
        this.loadedPacks.set(entry.key, pack);
        if (previousPack && previousPack !== pack) disposeMod3Pack(previousPack);
        changed.push(record);
      } else {
        this.bundledResourceFailures.set(entry.key, String(failure?.message || failure));
        this.loadedPacks.delete(entry.key);
        const fallback = previous || {
          key: entry.key,
          id: entry.id,
          name: entry.id,
          version: entry.version,
          filename: entry.basename || entry.key,
          integrity: entry.integrity,
          mediaProfile: entry.mediaProfile,
          manifest: null,
          source: "bundled",
          enabledSource: "catalog",
          installedAt: now,
          updatedAt: 0,
          warnings: []
        };
        const record = {
          ...fallback,
          enabled: false,
          quarantinedReason: failure?.message || String(failure),
          activationError: null,
          bundledResourceError: String(failure?.message || failure)
        };
        this.records.set(entry.key, record);
        changed.push(record);
      }
    }
    for (const [key, record] of this.records) {
      if (record.source === "bundled" && !seen.has(key)) {
        disposeMod3Pack(this.loadedPacks.get(key));
        this.loadedPacks.delete(key);
        if (options.preserve) {
          this.records.set(key, { ...record, enabled: false, bundledResourceError: "現在の配布に含まれていません" });
        } else {
          this.records.delete(key);
          stale.push(key);
        }
      }
    }
    if (!options.preserve && changed.length) await this.repository.putMany(changed);
    for (const key of stale) await this.repository.remove?.(key);
    return this.records.size;
  }

  // The persisted shape of a bundled-owned key. Archive bytes, expanded
  // resource bytes and media never belong here: only the catalog metadata and
  // the user's preferences (R-C.6).
  bundledRecord(entry, pack, { now, enabled, enabledSource, previous = null, filename = null, migrated = false, updatedAt = undefined }) {
    return {
      key: pack.key,
      id: pack.id,
      name: pack.manifest.name,
      version: pack.version,
      filename: filename || previous?.filename || entry.basename || entry.key,
      integrity: pack.integrity,
      mediaProfile: pack.mediaProfile,
      manifest: pack.manifest,
      source: "bundled",
      enabled: enabled === true,
      enabledSource: enabledSource === "user" ? "user" : "catalog",
      installedAt: previous?.installedAt || now,
      updatedAt: updatedAt ?? (previous?.updatedAt || 0),
      warnings: [...pack.warnings],
      quarantinedReason: null,
      activationError: null,
      ...(migrated
        ? { migratedFrom: "user", migratedAt: now }
        : previous?.migratedFrom === "user"
          ? { migratedFrom: "user", migratedAt: previous.migratedAt || now }
          : {}),
      normalized: previous?.normalized?.length ? [...previous.normalized] : []
    };
  }

  bundledCounterpartShadow(entry, failure) {
    return Object.freeze({
      id: entry.id,
      version: entry.version,
      integrity: entry.integrity,
      status: failure ? "unavailable" : "integrity-mismatch",
      reason: failure ? String(failure?.message || failure) : null
    });
  }

  // Distribution/resource failures are tracked separately from public enabled
  // state. Explicit user toggles, dependency-driven disables and same-id user
  // overrides are valid content/user states and do not degrade the product.
  bundledResourceHealth() {
    const bundledRecords = [...this.records.values()].filter(record => record.source === "bundled");
    const resourceErrors = [...this.bundledResourceFailures.entries()]
      .map(([key, reason]) => Object.freeze({ key, reason }));
    const quarantined = bundledRecords.filter(record => record.bundledResourceError && record.quarantinedReason).length;
    const activationErrors = bundledRecords.filter(record => record.bundledResourceError && record.activationError).length;
    return Object.freeze({
      expected: this.bundledCatalog.size,
      bundledOwned: bundledRecords.length,
      quarantined,
      activationErrors,
      resourceErrors: Object.freeze(resourceErrors),
      degraded: this.bundledCatalog.size > 0 && (quarantined > 0 || activationErrors > 0 || resourceErrors.length > 0)
    });
  }

  // Which bundled entry shares this row's key, and why the row is still the
  // owner instead of it (R-C.3 / R-C.4). Null for a bundled-owned row.
  bundledCounterpartFor(record) {
    if (!record || record.source !== "user") return null;
    const entry = this.bundledCatalog.get(record.key);
    if (!entry || entry.restoreOnly) return null;
    const shadowed = this.bundledShadowed.get(record.key);
    return Object.freeze({
      id: entry.id,
      version: entry.version,
      integrity: entry.integrity,
      status: shadowed ? shadowed.status : "integrity-mismatch",
      reason: shadowed?.reason || null
    });
  }

  // Open and strictly inspect one bundled entry through the transport the last
  // synchronization recorded. The caller owns the returned pack and must
  // dispose it when the user copy keeps the key.
  async openBundledPack(entry) {
    const source = this.bundledSource;
    if (!source) throw new Error("同梱カタログが読み込まれていません: " + String(entry?.key ?? ""));
    const archive = await source.openArchive(entry);
    return this.inspectBundled(archive, entry, {
      allowLarge: source.allowLarge === true || entry.mediaProfile !== "large",
      deviceSupportsLargeImages: source.deviceSupportsLargeImages !== false
    });
  }

  get referenceLocks() {
    return this.packLocks.byReference;
  }

  get referenceLockRevision() {
    return this.packLocks.revision;
  }

  classifyReferencesFor(packKeys) {
    return this.packLocks.classify(packKeys);
  }

  referenceSignature(plan) {
    const classification = this.classifyReferencesFor(plan.affectedKeys);
    return JSON.stringify({
      affectedKeys: [...plan.affectedKeys].sort(),
      referenceLockRevision: this.referenceLockRevision,
      references: classification.references.map(reference => [reference.id, reference.packKeys])
    });
  }

  assertManagementReferencesClear(classification, allowsMMEDiscard = false) {
    if (classification.activeRun.length) {
      const ids = classification.activeRun.map(reference => reference.id).join(", ");
      throw new Error(t("mod-storage.active-reference", { ids }));
    }
    if (classification.mmeCheckpoint.length && !allowsMMEDiscard) {
      throw new Error(t("mod-storage.checkpoint-mme-reference"));
    }
    if (classification.unknown.length) {
      const ids = classification.unknown.map(reference => reference.id).join(", ");
      throw new Error(t("mod-storage.unknown-reference", { ids }));
    }
  }

  async resolveCandidate(records, packs) {
    const requested = [...records.values()].filter(record => record.enabled);
    assertMod3PackCount(requested.length, "$runtime.mod3PackKeys");
    for (const record of requested) {
      if (!packs.has(record.key)) throw new Error(t("mod-storage.enabled-load", { key: record.key }));
    }
    const active = [...packs]
      .filter(([key]) => records.get(key)?.enabled)
      .map(([, pack]) => ({ ...pack, enabled: true }));
    return resolveMod3Set(active, this.worldSeed);
  }

  async prepareManagementMutation(kind, key, enabled) {
    const record = this.records.get(key);
    if (!record) {
      if (kind === "bundled") throw new Error("切替可能な同梱版との有効な内容競合がありません: " + key);
      throw new Error(t("mod-storage.missing-pack", { key }));
    }
    const records = new Map(this.records);
    const packs = new Map(this.loadedPacks);
    const putRecords = [];
    const deleteKeys = [];
    const affectedKeys = [];
    const now = Date.now();
    let transientPack = null;
    let disposeAfterCommit = [];

    if (kind === "enabled") {
      if (record.quarantinedReason && enabled) throw new Error(t("mod-storage.quarantined-pack", { reason: record.quarantinedReason }));
      const nextRecord = {
        ...record,
        enabled: Boolean(enabled),
        ...(record.source === "bundled" ? { enabledSource: "user" } : {}),
        activationError: null,
        updatedAt: now
      };
      if (enabled && !packs.has(key) && this.bundledCatalog.has(key)) {
        transientPack = await this.openBundledPack(this.bundledCatalog.get(key));
        packs.set(key, transientPack);
        nextRecord.manifest = transientPack.manifest;
      }
      records.set(key, nextRecord);
      putRecords.push(nextRecord);
      if (!enabled) affectedKeys.push(key);
      if (enabled) {
        for (const other of this.records.values()) {
          if (other.id !== record.id || other.key === key || !other.enabled) continue;
          const disabled = {
            ...other,
            enabled: false,
            ...(other.source === "bundled" ? { enabledSource: "user" } : {}),
            updatedAt: now
          };
          records.set(other.key, disabled);
          putRecords.push(disabled);
          affectedKeys.push(other.key);
        }
      }
    } else if (kind === "remove") {
      if (record.source === "bundled" || (this.bundledCatalog.has(key) && !hasStoredArchiveBytes(record))) {
        throw new Error("同梱MODは削除できません: " + key);
      }
      const users = dependencyUsers([...this.records.values()], record.id, key);
      if (users.length) throw new Error(t("mod-storage.pack-dependents", { ids: users.map(user => user.key).join(", ") }));
      records.delete(key);
      packs.delete(key);
      deleteKeys.push(key);
      affectedKeys.push(key);
      disposeAfterCommit = [this.loadedPacks.get(key)].filter(Boolean);
    } else if (kind === "bundled") {
      const entry = this.bundledCatalog.get(key);
      const userPack = this.loadedPacks.get(key);
      if (record.source !== "user" || !entry || entry.restoreOnly || !userPack) {
        throw new Error("切替可能な同梱版との有効な内容競合がありません: " + key);
      }
      if (userPack.integrity !== record.integrity || userPack.integrity === entry.integrity) {
        throw new Error("同梱版と異なる内容のユーザーMODを確認できません: " + key);
      }

      let bundledPack;
      try {
        bundledPack = await this.openBundledPack(entry);
        if (bundledPack.key !== key || bundledPack.integrity !== entry.integrity) {
          throw new Error(t("mod-storage.bundled-integrity"));
        }
      } catch (error) {
        if (bundledPack) disposeMod3Pack(bundledPack);
        this.bundledShadowed.set(key, this.bundledCounterpartShadow(entry, error));
        throw new Error(t("mod-storage.bundled-verification-failed", { reason: String(error?.message || error) }));
      }

      transientPack = bundledPack;
      const nextRecord = this.bundledRecord(entry, bundledPack, {
        now,
        enabled: record.enabled,
        enabledSource: "user",
        previous: null,
        filename: entry.basename || record.filename,
        updatedAt: now
      });
      const historyKey = quarantineStorageKey(`${key}:${record.integrity}`);
      const historyRow = {
        ...record,
        key: historyKey,
        packKey: key,
        source: "user",
        enabled: false,
        enabledBeforeBundledSelection: record.enabled === true,
        quarantinedAt: now,
        supersededBy: key,
        quarantinedReason: "ユーザーが同梱版への切替を選択しました"
      };
      records.set(key, nextRecord);
      packs.set(key, bundledPack);
      putRecords.push(historyRow, nextRecord);
      affectedKeys.push(key);
      disposeAfterCommit = [userPack];
      try {
        const resolved = await this.resolveCandidate(records, packs);
        return {
          kind,
          key,
          records,
          packs,
          resolved,
          putRecords,
          deleteKeys,
          affectedKeys,
          transientPack,
          disposeAfterCommit,
          historyRow
        };
      } catch (error) {
        disposeMod3Pack(bundledPack);
        throw error;
      }
    } else {
      throw new Error("不明なMOD管理操作です: " + kind);
    }

    let resolved;
    try {
      resolved = await this.resolveCandidate(records, packs);
    } catch (error) {
      if (transientPack) disposeMod3Pack(transientPack);
      throw error;
    }
    return {
      kind,
      key,
      records,
      packs,
      resolved,
      putRecords,
      deleteKeys,
      affectedKeys,
      transientPack,
      disposeAfterCommit,
      historyRow: null
    };
  }

  async persistManagementMutation(plan, clearContinueCheckpoint, saveBasis, discard, validateCommit) {
    if (typeof this.repository.commitMutation === "function") {
      const mutation = {
        putRecords: plan.putRecords,
        deleteKeys: plan.deleteKeys,
        clearContinueCheckpoint,
        profile: plan.profile,
        v2Records: plan.v2Records,
        saveBasis, validateCommit
      };
      return discard ? commitSaveDiscard(this.repository, discard, { ...mutation, advanceSaveOrdinal: true })
        : this.repository.commitMutation(mutation);
    }
    if (clearContinueCheckpoint || plan.profile || plan.v2Records || plan.bulk) {
      throw new Error(t("mod-storage.bulk-unavailable"));
    }
    if (plan.putRecords.length) await this.repository.putMany(plan.putRecords);
    for (const key of plan.deleteKeys) await this.repository.remove(key);
  }

  async executeManagementMutation(kind, key, enabled, {
    confirmCheckpointDiscard = null,
    beforeCommit = null,
    onCheckpointDiscarded = null,
    preparePlan = () => this.prepareManagementMutation(kind, key, enabled),
    confirmPlan = null,
    confirmContinueRescue = null,
    stageRuntime = null,
    saveBasis = null, onSavesDiscarded = null, onSaveBasisCommitted = null, validateRuntime = null
  } = {}) {
    if (this.publicationFailure) throw this.publicationFailure;
    if (this.bundledCheckpointView) throw new Error(t("mod-storage.old-configuration-active"));
    if (this.managementOperation) throw new Error(t("mod-storage.operation-in-progress"));
    this.managementOperation = true;
    if (kind === "bundled") this.bundledSwitchKeys.add(key);
    let plan = null;
    let committed = false;
    try {
      plan = await preparePlan();
      if (this.profile && !plan.requestedKeys) {
        plan.requestedKeys = new Set(this.requestedKeys);
        for (const changed of plan.putRecords) {
          if (changed.enabled) plan.requestedKeys.add(changed.key);
          else plan.requestedKeys.delete(changed.key);
        }
        for (const deleted of plan.deleteKeys) plan.requestedKeys.delete(deleted);
      }
      if (this.profile && !plan.settingsOnly) {
        const missing = [...plan.requestedKeys].filter(packKey => !plan.records.get(packKey)?.enabled || !plan.packs.has(packKey));
        if (missing.length) throw new Error(t("mod-storage.required-load", { ids: missing.join(", ") }));
      }
      if (plan.noChanges) return { cancelled: false, snapshot: this.snapshot(), changes: plan.changes };
      const enabledKeys = new Set((plan.resolved?.order ?? []).map(pack => pack.key));
      const reversed = [...(this.resolved?.order ?? [])].reverse();
      const releaseIndex = new Map(reversed.map((pack, index) => [pack.key, index]));
      plan.releases = [
        ...plan.disposeAfterCommit.map(pack => ({ pack, disposeArchive: true })),
        ...reversed.filter(pack => !enabledKeys.has(pack.key) && plan.packs.get(pack.key) === this.loadedPacks.get(pack.key))
          .map(pack => ({ pack, disposeArchive: false }))
      ].sort((a, b) => (releaseIndex.get(a.pack.key) ?? Infinity) - (releaseIndex.get(b.pack.key) ?? Infinity));

      const expectedRevision = this.profile?.revision;
      const staged = plan.settingsOnly ? null : await stageRuntime?.(plan);
      const signature = this.referenceSignature(plan);
      const basis = saveBasis?.();
      const changedKeys = [...plan.affectedKeys, ...(plan.changes ?? []).filter(change => change.operation !== "same").map(change => change.key)];
      let discard = plan.affectsAdventure ? await inspectDiscardableSaves(this.repository, "all", basis, changedKeys) : null;
      if (discard?.unknown.length) throw new Error(t("mod-storage.unknown-saves", { ids: discard.unknown.join("、") }));
      const classification = this.classifyReferencesFor(plan.affectedKeys);
      if (discard && this.referenceLocks.has("active-run")) throw new Error(t("mod-storage.active-adventure"));
      this.assertManagementReferencesClear(classification, discard?.entries.some(entry => entry.kind === "mme"));
      const needsDiscard = discard ? discard.entries.length > 0 || Boolean(discard.unownedContinue) : classification.continueCheckpoint.length > 0;
      const validateCommit = () => {
        validateRuntime?.();
        if (this.referenceSignature(plan) !== signature || this.profile?.revision !== expectedRevision) {
          throw new Error(t("mod-storage.reference-changed"));
        }
      };
      if (needsDiscard || confirmPlan) {
        const confirm = confirmPlan ?? (!discard && confirmCheckpointDiscard);
        if (typeof confirm !== "function") {
          throw new Error(discard
            ? t("mod-storage.discard-adventure-confirm")
            : t("mod-storage.discard-continue-confirm"));
        }
        const approved = await (confirmPlan ? confirm(plan, classification, discard) : confirm(classification));
        if (!approved) return { cancelled: true };
      }
      if (discard?.unownedContinue) {
        if (typeof confirmContinueRescue !== "function") throw new Error(t("mod-storage.unknown-continue-consent"));
        if (!await confirmContinueRescue(discard.unownedContinue)) return { cancelled: true };
        discard = withUnownedContinueRescue(discard);
      }
      validateCommit();
      await beforeCommit?.({ kind, key, affectedKeys: [...plan.affectedKeys] });
      validateCommit();
      if (this.profile) plan.profile = { ...this.profile, pendingStartup: null, ...plan.profileChanges, revision: this.profile.revision + 1 };
      const clearContinueCheckpoint = !discard && needsDiscard;
      const ordinal = await this.persistManagementMutation(plan, clearContinueCheckpoint, basis, discard, validateCommit);
      committed = true;
      if (ordinal != null) onSaveBasisCommitted?.(ordinal);
      if (clearContinueCheckpoint || discard?.entries.some(entry => entry.continueCheckpoint)) this.unlock("continue-checkpoint");
      if (discard?.entries.some(entry => entry.kind === "mme")) this.releaseReferenceLock("mme-checkpoint");
      if (discard?.entries.length) onSavesDiscarded?.(discard.save);
      this.records.clear();
      for (const [recordKey, value] of plan.records) this.records.set(recordKey, value);
      this.loadedPacks.clear();
      for (const [packKey, value] of plan.packs) this.loadedPacks.set(packKey, value);
      this.resolved = plan.resolved;
      if (plan.profile) this.profile = plan.profile;
      if (plan.requestedKeys) this.requestedKeys = plan.requestedKeys;
      for (const changed of plan.putRecords) {
        if (changed.enabled) this.requestedKeys.add(changed.key);
        else this.requestedKeys.delete(changed.key);
      }
      for (const deleted of plan.deleteKeys) this.requestedKeys.delete(deleted);
      for (const row of plan.historyRows ?? []) this.quarantinedCopies.set(row.key, row);
      if (plan.historyRow) {
        this.quarantinedCopies.set(plan.historyRow.key, plan.historyRow);
        this.bundledShadowed.delete(key);
        this.bundledResourceFailures.delete(key);
      }
      if (clearContinueCheckpoint || discard?.entries.some(entry => entry.continueCheckpoint)) onCheckpointDiscarded?.(ordinal);
      staged?.();
      for (const { pack, disposeArchive } of plan.releases) {
        try {
          if (disposeArchive) disposeMod3Pack(pack);
          else pack.assetRegistry?.releaseUrls?.();
        } catch {}
      }
      return { cancelled: false, snapshot: this.snapshot(), clearedContinueCheckpoint: clearContinueCheckpoint,
        ...(plan.record ? { record: publicRecord(plan.record, plan.owner, this.bundledCounterpartFor(plan.record)),
          pack: plan.owner, resolved: this.resolved } : {}),
        ...(plan.settingsOnly ? { pendingStartup: plan.profile.pendingStartup } : {}), changes: plan.changes };
    } catch (error) {
      if (!committed) throw error;
      const message = t("mod-storage.publication-reload");
      this.publicationFailure = Object.assign(new Error(message, { cause: error }), { code: "E_MOD_RUNTIME_PUBLICATION" });
      throw this.publicationFailure;
    } finally {
      if (!committed && plan) this.disposeManagementPlan(plan);
      if (kind === "bundled") this.bundledSwitchKeys.delete(key);
      this.managementOperation = false;
    }
  }

  disposeManagementPlan(plan) {
    for (const pack of plan.transientPacks ?? (plan.transientPack ? [plan.transientPack] : [])) {
      if (this.loadedPacks.get(pack.key) !== pack) disposeMod3Pack(pack);
    }
  }

  async discardContinueCheckpoint() {
    if (this.publicationFailure) throw this.publicationFailure;
    if (this.managementOperation) throw new Error(t("mod-storage.operation-in-progress"));
    if (typeof this.repository.commitMutation !== "function") {
      throw new Error(t("mod-storage.storage-unavailable"));
    }
    this.managementOperation = true;
    try {
      if (typeof this.repository.readSaveBasis === "function") {
        const discard = await inspectDiscardableSaves(this.repository, "continue");
        if (discard.quarantine.length) throw new Error(t("mod-storage.quarantine-bulk-consent"));
        if (discard.entries.length) await commitSaveDiscard(this.repository, discard);
      } else await this.repository.commitMutation({ clearContinueCheckpoint: true });
      this.unlock("continue-checkpoint");
      return true;
    } finally {
      this.managementOperation = false;
    }
  }

  // Explicitly replace a same-key user override with the verified bundled
  // counterpart. The user archive moves to inactive history in the same
  // repository write; its bytes and prior enabled choice remain recorded.
  async useBundledCounterpart(key, options = {}) {
    const result = await this.executeManagementMutation("bundled", key, false, options);
    return result.cancelled ? result : result.snapshot;
  }

  // R-C.4: a user copy that cannot be verified must not hold a key the bundled
  // resource can serve. The copy is preserved under the quarantine namespace -
  // archive bytes included, so a later recovery is still possible - and leaves
  // the runtime active set; the canonical key is then free for the packaged
  // MOD. Writing before removing keeps an interrupted migration idempotent: a
  // restart reconstructs the same history row and frees the key again.
  async supersedeQuarantinedUserCopy(record, entry) {
    const storageKey = quarantineStorageKey(record.key);
    const historyRow = {
      ...record,
      key: storageKey,
      packKey: record.key,
      source: "user",
      enabled: false,
      quarantinedAt: Date.now(),
      supersededBy: entry.key,
      quarantinedReason: record.quarantinedReason || ARCHIVE_MISSING_REASON
    };
    delete historyRow.unusableReason;
    await this.repository.putMany([historyRow]);
    await this.repository.remove?.(record.key);
    this.quarantinedCopies.set(storageKey, historyRow);
    this.records.delete(record.key);
    this.loadedPacks.delete(record.key);
    return historyRow;
  }

  async persistChanged(originalRows) {
    // Gate M migration persistence (requirement sections 5/6):
    // - Rows removed by bundled synchronization (stale catalog entries)
    //   are already deleted; never write them back.
    // - Bundled dedup/resolve changes made after synchronizeBundled must be
    //   persisted even for first-migration keys absent from the original
    //   list; otherwise the repo keeps a stale enabled=true.
    // - User archive bytes must not be rewritten when nothing changed;
    //   compare material fields only so restarts do not re-copy.
    // - Synthetic __invalid@ rows stay in-memory only and are never written.
    //
    // Gate R-C.1 adds: a row that normalization repaired is written back once,
    // and a stored row keeps its identity even when a corruption prevented it
    // from loading - the rules below only ever write rows the manager owns.
    const originalByKey = new Map();
    for (const row of originalRows || []) {
      if (row && typeof row === "object" && typeof row.key === "string" && row.key) originalByKey.set(row.key, row);
    }
    const toWrite = [];
    for (const [key, current] of this.records) {
      if (!current || typeof current !== "object") continue;
      if (typeof key !== "string" || !key) continue;
      if (key.startsWith("__invalid@")) continue;
      const original = originalByKey.get(key);
      const repaired = (current.normalized?.length || 0) > 0 && String(original?.normalized || "") !== String(current.normalized);
      if (current.source === "bundled") {
        if (!original) {
          toWrite.push(current);
          continue;
        }
        if (current.source !== original.source ||
          current.enabled !== original.enabled ||
          current.enabledSource !== original.enabledSource ||
          current.quarantinedReason !== original.quarantinedReason ||
          current.activationError !== original.activationError ||
          current.integrity !== original.integrity ||
          current.version !== original.version ||
          current.updatedAt !== original.updatedAt ||
          ("bytes" in current) !== ("bytes" in original) ||
          repaired) {
          toWrite.push(current);
        }
      } else {
        if (!original) continue;
        if (current.source !== original.source ||
          current.enabled !== original.enabled ||
          current.quarantinedReason !== original.quarantinedReason ||
          current.activationError !== original.activationError ||
          current.updatedAt !== original.updatedAt ||
          current.integrity !== original.integrity ||
          repaired) {
          toWrite.push(current);
        }
      }
    }
    if (!toWrite.length) return;
    await this.repository.putMany(toWrite);
  }

  // Checkpoint-only substitutions are ephemeral. They never change installed
  // archives or the user's active-version preferences in IndexedDB.
  bundledCheckpointSubstitutions(checkpoint) {
    if (!checkpoint?.modSetHash || !Array.isArray(checkpoint.mod3PackKeys) || !this.resolved || this.bundledCheckpointView) return [];
    const wanted = new Set(checkpoint.mod3PackKeys);
    const active = this.resolved.order;
    if (wanted.size !== active.length) return [];
    const changes = [];
    for (const from of active) {
      if (wanted.has(from.key)) continue;
      const entry = [...this.bundledCatalog.values()].find(row => row.restoreOnly && row.id === from.id && wanted.has(row.key));
      const current = this.bundledCatalog.get(from.key);
      const previous = entry && this.records.get(entry.key);
      if (!previous || previous.integrity !== entry.integrity || !current?.defaultEnabled
        || this.records.get(from.key)?.source !== "bundled"
        || (previous.source !== "bundled" && this.loadedPacks.get(entry.key)?.integrity !== entry.integrity)) return [];
      changes.push([from.key, previous.key]);
    }
    return changes;
  }

  async activateBundledCheckpoint(checkpoint, { isCurrent = () => true } = {}) {
    const changes = this.bundledCheckpointSubstitutions(checkpoint);
    if (!changes.length || this.managementOperation || this.referenceLocks.has("active-run")) return false;
    const before = this.resolved;
    const replacements = new Map(changes);
    const staged = new Map();
    const canActivate = () => isCurrent() && this.resolved === before
      && !this.bundledCheckpointView && !this.managementOperation && !this.referenceLocks.has("active-run");
    let activated = false;
    try {
      for (const key of replacements.values()) {
        if (!canActivate()) return false;
        if (!this.loadedPacks.has(key)) staged.set(key, await this.openBundledPack(this.bundledCatalog.get(key)));
      }
      if (!canActivate()) return false;
      const active = before.order.map(pack => {
        const key = replacements.get(pack.key) ?? pack.key;
        return { ...(staged.get(key) ?? this.loadedPacks.get(key)), enabled: true };
      });
      const resolved = await resolveMod3Set(active, this.worldSeed);
      const saved = checkpoint.modSetHash;
      const hash = resolved.modSetHash;
      if ((saved !== hash && !saved.startsWith(hash + ".")) || !canActivate()) return false;
      const previousEnabled = new Map();
      for (const [from, to] of changes) {
        for (const [key, enabled] of [[from, false], [to, true]]) {
          const record = this.records.get(key);
          previousEnabled.set(key, record.enabled);
          record.enabled = enabled;
        }
      }
      for (const [key, pack] of staged) this.loadedPacks.set(key, pack);
      this.bundledCheckpointView = { resolved: before, previousEnabled, temporaryPacks: staged };
      this.resolved = resolved;
      activated = true;
      return true;
    } finally {
      if (!activated) for (const pack of staged.values()) disposeMod3Pack(pack);
    }
  }

  releaseBundledCheckpoint() {
    const view = this.bundledCheckpointView;
    if (!view) return false;
    for (const [key, enabled] of view.previousEnabled) this.records.get(key).enabled = enabled;
    for (const [key, pack] of view.temporaryPacks) {
      this.loadedPacks.delete(key);
      disposeMod3Pack(pack);
    }
    this.resolved = view.resolved;
    this.bundledCheckpointView = null;
    return true;
  }

  async resolve(worldSeed = this.worldSeed) {
    this.worldSeed = Number(worldSeed) >>> 0;
    this.resolved = await this.resolveCandidate(this.records, this.loadedPacks);
    return this.resolved;
  }

  async install(file, options = {}) {
    return this.executeManagementMutation("install", null, false, {
      ...options, preparePlan: () => this.prepareInstall(file, options)
    });
  }

  async prepareInstall(file, { enable = true, allowLarge = false, deviceSupportsLargeImages = true } = {}) {
    const pack = await this.inspect(file, { allowLarge, deviceSupportsLargeImages });
    const transientPacks = [pack];
    try {
      const { key } = pack;
      const entry = this.bundledCatalog.get(key);
      const previous = this.records.get(key);
      const oldPack = this.loadedPacks.get(key);
      const adopted = entry?.integrity === pack.integrity
        ? await this.openBundledPack(entry).catch(() => null) : null;
      const repack = !adopted && oldPack && oldPack.integrity !== pack.integrity && await sameMod3Content(oldPack, pack);
      const owner = adopted ?? (repack ? oldPack : pack);
      if (adopted) transientPacks.push(adopted);
      const records = new Map(this.records);
      const packs = new Map(this.loadedPacks);
      const affectedKeys = [];
      const putRecords = [];
      const now = Date.now();
      if (entry?.restoreOnly && adopted) enable = false;
      const otherActive = [...records.values()].find(row => row.id === pack.id && row.key !== key && row.enabled);
      let activationError = null;
      // Preserve the established pending-install behavior for a new version
      // while a checkpoint is using the enabled version.
      if (enable && otherActive && this.referencesFor(otherActive.key).length) {
        enable = false;
        activationError = `有効化待ち: ${otherActive.key}を出撃またはチェックポイントが参照中です`;
      }
      const record = adopted
        ? this.bundledRecord(entry, adopted, { now, enabled: enable, enabledSource: "user", previous,
          filename: file.name, migrated: true, updatedAt: now })
        : repack ? this.withEnabledPreference(previous, enable, now)
          : this.userRecord(pack, file.name, immutableZipBackingBuffer(pack) || await file.arrayBuffer(), previous, enable, now);
      record.activationError = activationError;
      if (previous && (previous.integrity !== owner.integrity || previous.enabled && !enable)) affectedKeys.push(key);
      records.set(key, record);
      packs.set(key, owner);
      if (enable && otherActive) {
        const disabled = this.withEnabledPreference(otherActive, false, now);
        records.set(disabled.key, disabled);
        putRecords.push(disabled);
        affectedKeys.push(disabled.key);
      }
      let resolved;
      try {
        resolved = await this.resolveCandidate(records, packs);
      } catch (error) {
        // A new archive can be retained for later installation of dependencies.
        // An active replacement must leave the original configuration intact.
        if (!enable || previous?.enabled || otherActive?.enabled) throw error;
        record.enabled = false;
        record.activationError = `有効化待ち: ${error.message}`;
        resolved = await this.resolveCandidate(records, packs);
      }
      putRecords.push(record);
      return { key, records, packs, resolved, affectedKeys, putRecords, deleteKeys: [], transientPacks,
        disposeAfterCommit: [oldPack !== owner && oldPack, pack !== owner && pack].filter(Boolean), record, owner };
    } catch (error) {
      this.disposeManagementPlan({ transientPacks });
      throw error;
    }
  }

  userRecord(pack, filename, bytes, previous, enabled, now) {
    return { key: pack.key, id: pack.id, name: pack.manifest.name, source: "user", version: pack.version,
      filename, bytes, integrity: pack.integrity, mediaProfile: pack.mediaProfile, manifest: pack.manifest, enabled,
      installedAt: previous?.installedAt || now, updatedAt: now, warnings: [...pack.warnings],
      quarantinedReason: null, activationError: null };
  }

  withEnabledPreference(record, enabled, now) {
    return { ...record, enabled, ...(record.source === "bundled" ? { enabledSource: "user" } : {}),
      updatedAt: now, activationError: null };
  }

  configurationAvailable() {
    const active = new Set(this.snapshot().activePackKeys);
    return !this.publicationFailure && this.resolved !== null && [...this.requestedKeys].every(key => active.has(key));
  }

  configure(action, options = {}) {
    return this.executeManagementMutation("configuration", null, false, {
      ...options, preparePlan: () => this.planConfiguration(action, options)
    });
  }

  async planConfiguration(action, { distribution = new Map(), startupAction, startupRequest, v2Records, v2AffectedKeys = [],
    onProgress = () => {}, signal, nextV2Packs, deviceSupportsLargeImages = true } = {}) {
    const settingsOnly = action === "settings";
    if (startupRequest && (startupRequest !== this.profile?.pendingStartup || startupRequest.revision !== this.profile.revision
      || startupRequest.status !== (settingsOnly ? "approved" : "review")
      || !settingsOnly && action !== startupRequest.action)) {
      throw new Error(t("mod-storage.startup-request-changed"));
    }
    const records = new Map(this.records);
    const packs = new Map(this.loadedPacks);
    const requestedKeys = new Set(this.requestedKeys);
    const putRecords = [];
    const affectedKeys = [...v2AffectedKeys];
    const transientPacks = [];
    const disposeAfterCommit = [];
    const historyRows = [];
    const changes = [];
    const profileChanges = { ...(action === "vanilla" ? { v2Enabled: false } : {}),
      ...(action === "v2-import" ? { v2Enabled: true } : {}) };
    if (settingsOnly) {
      const requestedAction = startupRequest?.action ?? startupAction;
      if (!this.profile || requestedAction !== null && !MOD_STARTUP_ACTIONS.includes(requestedAction)) {
        throw new Error(t("mod-storage.startup-request-changed"));
      }
      profileChanges.pendingStartup = requestedAction && {
        version: 1, revision: this.profile.revision + 1, action: requestedAction,
        status: startupRequest ? "review" : "approved"
      };
    }
    const now = Date.now();
    const selected = action === "all" ? [...distribution.values()]
      : action === "update" ? [...distribution.values()].filter(entry =>
        [...requestedKeys].some(key => key.startsWith(entry.id + "@"))) : [];
    const targets = new Map(selected.map(entry => [entry.id, entry.key]));
    try {
      for (const [key, record] of records) {
        if (action !== "vanilla" && (!targets.has(record.id) || key === targets.get(record.id))) continue;
        const wasRequested = requestedKeys.delete(key);
        if (!record.enabled && !wasRequested) continue;
        const disabled = this.withEnabledPreference(record, false, now);
        records.set(key, disabled);
        putRecords.push(disabled);
        affectedKeys.push(key);
        changes.push({ id: record.id, key, operation: "disable" });
      }
      if (action === "vanilla") {
        affectedKeys.push(...requestedKeys);
        requestedKeys.clear();
      }
      const ordered = distributionLoadOrder(selected);
      let completed = 0;
      for (const entry of ordered) {
        signal?.throwIfAborted();
        const { key, id } = entry;
        const previous = records.get(key);
        let pack = packs.get(key);
        requestedKeys.add(key);
        onProgress("acquire", completed++, ordered.length, id);
        if ((pack?.integrity === entry.integrity || pack && previous.verifiedDistributionIntegrity === entry.integrity) && previous.enabled) {
          changes.push({ id, key, operation: "same" });
          continue;
        }
        let record;
        if (pack?.integrity !== entry.integrity) {
          const file = entry.source === "mme" ? await entry.fetchFile() : null;
          const staged = file ? await this.inspect(file, { allowLarge: true, deviceSupportsLargeImages }) : await this.openBundledPack(entry);
          transientPacks.push(staged);
          if (staged.key !== key || staged.integrity !== entry.integrity) throw new Error(t("mod-storage.distribution-integrity", { key }));
          if (pack && await sameMod3Content(pack, staged)) {
            transientPacks.pop();
            disposeMod3Pack(staged);
            record = { ...this.withEnabledPreference(previous, true, now), verifiedDistributionIntegrity: entry.integrity };
            records.set(key, record);
            putRecords.push(record);
            changes.push({ id, key, operation: previous.enabled ? "same" : "enable" });
            continue;
          }
          if (previous?.source === "user" && previous.integrity !== staged.integrity) {
            const history = { ...previous, key: quarantineStorageKey(`${key}:${previous.integrity}`), packKey: key,
              enabled: false, supersededBy: key, quarantinedAt: now, quarantinedReason: "現行配布版への切替" };
            historyRows.push(history);
          }
          if (previous && previous.integrity !== staged.integrity) affectedKeys.push(key);
          if (pack) disposeAfterCommit.push(pack);
          pack = staged;
          packs.set(key, pack);
          record = file ? this.userRecord(pack, file.name, immutableZipBackingBuffer(pack) || await file.arrayBuffer(), previous, true, now)
            : this.bundledRecord(entry, pack, { now, enabled: true, enabledSource: "user", updatedAt: now });
        } else {
          record = this.withEnabledPreference(previous, true, now);
        }
        records.set(key, record);
        putRecords.push(record);
        changes.push({ id, key, operation: previous?.integrity === record.integrity ? "enable"
          : previous ? "rebuild" : [...this.records.values()].some(row => row.id === id) ? "update" : "install" });
      }
      onProgress("resolve", ordered.length, ordered.length);
      signal?.throwIfAborted();
      const resolved = settingsOnly ? this.resolved : await this.resolveCandidate(records, packs);
      const activationOrder = new Map((resolved?.order ?? []).map((pack, index) => [pack.key, index]));
      putRecords.sort((a, b) => (activationOrder.get(a.key) ?? -1) - (activationOrder.get(b.key) ?? -1));
      return { bulk: true, records, packs, putRecords: [...historyRows, ...putRecords], affectedKeys, deleteKeys: [],
        resolved, transientPacks, disposeAfterCommit, requestedKeys, profileChanges, v2Records, nextV2Packs, historyRows, changes,
        settingsOnly,
        affectsAdventure: ["all", "update", "vanilla"].includes(action)
          && (changes.some(change => change.operation !== "same") || action === "vanilla" && affectedKeys.length > 0),
        noChanges: !startupRequest && ["all", "update"].includes(action) && putRecords.length === 0 };
    } catch (error) {
      this.disposeManagementPlan({ transientPacks });
      throw error;
    }
  }

  async setEnabled(key, enabled, options = {}) {
    if (enabled && this.bundledCatalog.get(key)?.restoreOnly && this.records.get(key)?.source === "bundled") {
      throw new Error(t("mod-storage.bundled-continue-only"));
    }
    const result = await this.executeManagementMutation("enabled", key, Boolean(enabled), options);
    return result.cancelled ? result : result.snapshot;
  }

  async remove(key, options = {}) {
    if (!this.records.has(key)) return false;
    const result = await this.executeManagementMutation("remove", key, false, options);
    return result.cancelled ? result : true;
  }

  snapshot({ includeRestoreOnly = true } = {}) {
    return Object.freeze({
      packages: Object.freeze([...this.records.values()]
        .filter(record => includeRestoreOnly || record.source !== "bundled" || !this.bundledCatalog.get(record.key)?.restoreOnly || record.enabled)
        .sort(compareStoredPackages)
        .map(record => publicRecord(record, this.loadedPacks.get(record.key), this.bundledCounterpartFor(record)))),
      activePackKeys: Object.freeze(this.resolved?.packs.map(pack => `${pack.id}@${pack.version}`) || []),
      modSetHash: this.resolved?.modSetHash || null,
      legacyV2Count: this.legacyV2Count,
      referenceLocks: Object.freeze([...this.referenceLocks].map(([id, keys]) => Object.freeze({ id, packKeys: Object.freeze([...keys]) }))),
      // Gate R-C.4: user copies preserved outside the runtime active set. They
      // keep their archive bytes in storage, carry no runtime authority, and
      // are reported by identity only.
      quarantinedCopies: Object.freeze([...this.quarantinedCopies.values()].map(row => Object.freeze({
        key: String(row.key ?? ""),
        packKey: String(row.packKey ?? ""),
        filename: String(row.filename ?? ""),
        integrity: typeof row.integrity === "string" ? row.integrity : "",
        enabledBeforeBundledSelection: row.enabledBeforeBundledSelection === true,
        reason: row.quarantinedReason || "",
        quarantinedAt: Number.isFinite(row.quarantinedAt) ? Number(row.quarantinedAt) : null
      }))),
      // Stored rows without usable identity (null / string / no key+id+version).
      // They stay in storage untouched and only leave the active set.
      droppedStoredRows: this.droppedStoredRows
    });
  }

  lockPackKeys(referenceId, packKeys) {
    const id = String(referenceId || "");
    if (!id) throw new Error("参照ロックIDが必要です");
    const keys = new Set((packKeys || []).map(String));
    for (const key of keys) if (!this.records.has(key)) throw new Error(t("mod-storage.reference-pack-missing", { key }));
    return this.packLocks.replace(id, keys);
  }

  lockSavedPackKeys(referenceId, packKeys) {
    return this.packLocks.replace(referenceId, new Set(packKeys.map(String)));
  }

  lockContinueCheckpointPackKeys(packKeys) {
    return this.lockSavedPackKeys("continue-checkpoint", packKeys || []);
  }

  lockResolvedSet(referenceId, resolved = this.resolved) {
    return this.lockPackKeys(referenceId, (resolved?.packs || []).map(pack => `${pack.id}@${pack.version}`));
  }

  // The reference owner may release its own lock regardless of the ID domain.
  // MOD management still classifies references before mutation and rejects
  // unknown IDs instead of using this owner API to clear them implicitly.
  releaseReferenceLock(referenceId) {
    const id = String(referenceId || "");
    if (!id) return false;
    return this.packLocks.release(id);
  }

  // Keep the legacy runtime lifecycle API constrained to references owned by
  // the application. External owners should use releaseReferenceLock().
  unlock(referenceId) {
    const id = String(referenceId || "");
    if (id !== "active-run" && id !== "continue-checkpoint") return false;
    return this.releaseReferenceLock(id);
  }

  referencesFor(key) {
    return this.packLocks.referencesFor(key);
  }

  disposeLoaded() {
    for (const pack of this.loadedPacks.values()) disposeMod3Pack(pack);
    this.loadedPacks.clear();
  }

  close() {
    this.disposeLoaded();
    this.repository.close?.();
  }
}
