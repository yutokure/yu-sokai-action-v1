import { t } from "../localization/index.js";
import "../localization/ja-music-runtime.js";
import { APP_DATABASE_VERSION, openAppDatabase } from "../database.js";

export const MUSIC_DATABASE_VERSION = APP_DATABASE_VERSION;
export const MUSIC_TRACK_STORE = "musicTracks";
export const MUSIC_FOLDER_STORE = "musicFolders";
export const MUSIC_SETTINGS_KEY = "musicPlayerSettings";
export const MUSIC_CATALOG_REVISION_KEY = "musicCatalogRevision";
export const MUSIC_LIBRARY_WRITE_TIMEOUT_MS = 5000;
export const SUPPORTED_AUDIO_EXTENSIONS = Object.freeze(["mp3", "m4a", "aac", "wav", "ogg", "flac"]);

function musicLibraryAbortError() {
  const error = new Error(t("music-runtime.library-update-aborted"));
  error.name = "AbortError";
  error.code = "music-aborted";
  return error;
}

function musicLibraryTimeoutError(timeoutMs) {
  const error = new Error(t("music-runtime.library-update-timed-out", { duration: String(Math.max(1, Number(timeoutMs) || 1)) }));
  error.name = "TimeoutError";
  error.code = "music-library-timeout";
  return error;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed"));
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
  });
}

function createCancellableTransactionOwner(transaction, { signal = null, timeoutMs = 0 } = {}) {
  let settled = false;
  let cancellationError = null;
  let cancellationRequested = false;
  let timer = null;
  let resolveDone;
  let rejectDone;
  const cancellationListeners = new Set();
  const done = new Promise((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });
  done.catch(() => {});

  const cleanup = () => {
    clearTimeout(timer);
    timer = null;
    signal?.removeEventListener?.("abort", abort);
    cancellationListeners.clear();
  };
  const notifyCancellation = error => {
    for (const listener of [...cancellationListeners]) {
      try { listener(error); } catch {}
    }
  };
  const finish = (error = null) => {
    if (settled) return;
    settled = true;
    cleanup();
    if (error) rejectDone(error);
    else resolveDone();
  };
  const abort = () => cancel(musicLibraryAbortError());
  const cancel = error => {
    if (settled) return;
    if (!cancellationError) cancellationError = error || musicLibraryAbortError();
    if (cancellationRequested) return;
    cancellationRequested = true;
    notifyCancellation(cancellationError);
    // Request consumers may reject as soon as cancellation is observed, but
    // the transaction owner remains pending until IndexedDB reports its
    // terminal onabort/oncomplete event. Promise rejection is not rollback
    // completion.
    try { transaction.abort?.(); } catch {}
  };

  transaction.oncomplete = () => finish();
  transaction.onerror = () => {
    const error = transaction.error || Object.assign(new Error("IndexedDB transaction failed"), {
      name: "AbortError",
      code: "music-transaction-aborted"
    });
    if (!cancellationError) cancellationError = error;
    notifyCancellation(error);
  };
  transaction.onabort = () => {
    const error = cancellationError || transaction.error || Object.assign(new Error("IndexedDB transaction aborted"), {
      name: "AbortError",
      code: "music-transaction-aborted"
    });
    notifyCancellation(error);
    finish(error);
  };
  signal?.addEventListener?.("abort", abort, { once: true });
  const timeout = Number(timeoutMs);
  if (Number.isFinite(timeout) && timeout > 0) {
    timer = setTimeout(() => cancel(musicLibraryTimeoutError(timeout)), timeout);
    timer.unref?.();
  }
  if (signal?.aborted) abort();

  return {
    done,
    cancel,
    onCancellation(listener) {
      if (cancellationError) {
        try { listener(cancellationError); } catch {}
        return () => {};
      }
      cancellationListeners.add(listener);
      return () => cancellationListeners.delete(listener);
    }
  };
}

function transactionRequest(request, owner) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let unsubscribe = () => {};
    const cleanup = () => {
      unsubscribe();
      request.onsuccess = null;
      request.onerror = null;
    };
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };
    request.onsuccess = () => finish(resolve, request.result);
    request.onerror = () => finish(reject, request.error || new Error("IndexedDB request failed"));
    unsubscribe = owner.onCancellation(error => finish(reject, error));
    if (settled) return;
  });
}

function typedPersistenceError(error, operation) {
  const typed = new Error(String(error?.message || t("music-runtime.library-save-failed")), { cause: error });
  const originalName = String(error?.name || "");
  const originalCode = String(error?.code || "");
  typed.name = originalName === "TimeoutError" ? "TimeoutError"
    : originalName === "AbortError" ? "AbortError" : "MusicPersistenceError";
  typed.operation = operation;
  typed.outcome = originalName === "TimeoutError" || originalCode.includes("timeout") ? "TIMED_OUT"
    : originalName === "AbortError" ? "CANCELLED" : "FAILED";
  typed.code = typed.outcome === "TIMED_OUT" ? "MUSIC_PERSISTENCE_TIMEOUT"
    : originalName === "QuotaExceededError" ? "MUSIC_PERSISTENCE_QUOTA"
      : typed.outcome === "CANCELLED" ? "MUSIC_PERSISTENCE_ABORTED" : "MUSIC_PERSISTENCE_REJECTED";
  typed.durable = false;
  return typed;
}

async function runOwnedReadWriteTransaction(database, storeNames, options, operation, callback) {
  if (options?.signal?.aborted) throw typedPersistenceError(musicLibraryAbortError(), operation);
  const transaction = database.transaction(storeNames, "readwrite");
  const owner = createCancellableTransactionOwner(transaction, {
    signal: options?.signal || null,
    timeoutMs: options?.timeoutMs ?? MUSIC_LIBRARY_WRITE_TIMEOUT_MS
  });
  try {
    const result = await callback(name => transaction.objectStore(name), owner);
    await owner.done;
    return result;
  } catch (error) {
    owner.cancel(error);
    await owner.done.catch(() => {});
    throw typedPersistenceError(error, operation);
  }
}

function orderedTrackRecords(records) {
  return [...records].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || naturalTrackCompare(a, b));
}

function patchSettingsReferences(settings, patch, availableTracks, removedIds = new Set()) {
  const next = settings && typeof settings === "object" ? { ...settings } : {};
  // Settings persistence owns user intent. Catalog availability must never
  // synthesize an enable/disable command.
  for (const [key, value] of Object.entries(patch || {})) {
    if (key === "enabled" || key === "desiredEnabled") continue;
    next[key] = value;
  }
  const ordered = orderedTrackRecords(availableTracks);
  const ids = new Set(ordered.map(track => String(track.id)));
  if (next.currentTrackId != null && (!ids.has(String(next.currentTrackId)) || removedIds.has(String(next.currentTrackId)))) {
    next.currentTrackId = ordered[0]?.id || null;
  }
  if (next.selectedTrackId != null && (!ids.has(String(next.selectedTrackId)) || removedIds.has(String(next.selectedTrackId)))) {
    next.selectedTrackId = next.currentTrackId ?? null;
  }
  for (const key of ["history", "shuffleBag", "historyTrackIds", "shuffleTrackIds"]) {
    if (Array.isArray(next[key])) next[key] = next[key].filter(id => ids.has(String(id)) && !removedIds.has(String(id)));
  }
  return next;
}

function sameSourceIdentity(left, right) {
  try { return JSON.stringify(left ?? null) === JSON.stringify(right ?? null); }
  catch { return false; }
}

export function naturalTrackCompare(left, right) {
  return String(left?.relativePath || left?.name || "").localeCompare(
    String(right?.relativePath || right?.name || ""),
    "ja",
    { numeric: true, sensitivity: "base" }
  );
}

function catalogTrackOrder(left, right) {
  return (Number(left?.order) || 0) - (Number(right?.order) || 0) || naturalTrackCompare(left, right);
}

function orderIntentIds(records) {
  return (Array.isArray(records) ? records : []).map(record =>
    String(record && typeof record === "object" ? record.id ?? "" : record ?? "")
  ).filter(Boolean);
}

function rebaseOrderIds(records, requestedIds) {
  const byId = new Map(records
    .filter(record => record?.deleted !== true && record?.tombstoneAt == null)
    .map(record => [String(record.id), record]));
  const ids = [];
  const seen = new Set();
  for (const id of requestedIds) {
    if (!seen.has(id) && byId.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  for (const record of [...byId.values()].sort(catalogTrackOrder)) {
    const id = String(record.id);
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

async function nextCatalogRevision(dataStore, owner) {
  const current = await transactionRequest(dataStore.get(MUSIC_CATALOG_REVISION_KEY), owner);
  const revision = Math.max(0, Number(current?.revision) || 0) + 1;
  dataStore.put({ revision }, MUSIC_CATALOG_REVISION_KEY);
  return revision;
}

export function audioExtension(name) {
  return String(name || "").split(".").pop()?.toLowerCase() || "";
}

export function isCandidateAudioFile(file) {
  return Boolean(file && SUPPORTED_AUDIO_EXTENSIONS.includes(audioExtension(file.name)));
}

export function isSupportedAudioPath(path) {
  return SUPPORTED_AUDIO_EXTENSIONS.includes(audioExtension(path));
}

function hashText(text, seed = 2166136261) {
  let hash = seed >>> 0;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function trackIdentity(file) {
  const relativePath = String(file.webkitRelativePath || file.relativePath || file.name || "").replaceAll("\\", "/");
  const fingerprint = `${relativePath}\u0000${Number(file.size) || 0}\u0000${Number(file.lastModified) || 0}`;
  return `track-${hashText(fingerprint)}${hashText(fingerprint, 2246822519)}`;
}

export function linkedTrackIdentity({ folderId, relativePath, size, lastModified }) {
  const fp = `${String(folderId || "")}\u0000${String(relativePath || "").replaceAll("\\", "/")}\u0000${Number(size) || 0}\u0000${Number(lastModified) || 0}`;
  return `track-${hashText(fp)}${hashText(fp, 2246822519)}`;
}

/** Reuse a linked root only when the platform gives us a canonical identity. */
export async function resolveLinkedFolderId({
  kind,
  handle = null,
  rootIdentity = null,
  existingFolders = [],
  createId = () => `f-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`
} = {}) {
  for (const folder of existingFolders || []) {
    if (!folder?.id || folder.kind !== kind) continue;
    if (kind === "browser-handle" && handle && folder.handle && typeof handle.isSameEntry === "function") {
      try {
        if (await handle.isSameEntry(folder.handle)) return String(folder.id);
      } catch {
        // An inaccessible or unsupported handle does not prove root identity.
      }
    } else if (kind === "tauri-path" && rootIdentity && folder.rootIdentity === rootIdentity) {
      return String(folder.id);
    }
  }
  return String(createId());
}

export function sourceIdentityFromMetadata({ size = null, lastModified = null, kind = "file", fingerprint = null } = {}) {
  const normalizedSize = size == null ? null : Number(size);
  const normalizedLastModified = lastModified == null ? null : Number(lastModified);
  const normalizedKind = String(kind || "file");
  const normalizedFingerprint = fingerprint == null ? null : String(fingerprint);
  if (!Number.isSafeInteger(normalizedSize) || normalizedSize < 0
    || !Number.isSafeInteger(normalizedLastModified) || normalizedLastModified < 0) {
    return {
      known: false,
      size: Number.isSafeInteger(normalizedSize) && normalizedSize >= 0 ? normalizedSize : null,
      lastModified: null,
      kind: normalizedKind,
      fingerprint: normalizedFingerprint
    };
  }
  return {
    known: true,
    size: normalizedSize,
    lastModified: normalizedLastModified,
    kind: normalizedKind,
    fingerprint: normalizedFingerprint
  };
}

export function createFileSystemAccessSource({
  fileHandle,
  file,
  objectUrl = globalThis.URL,
  assertNotAborted = () => {}
} = {}) {
  const url = objectUrl.createObjectURL(file);
  return {
    url,
    needsRevoke: true,
    file,
    refreshSourceIdentity: async signal => {
      // File objects are snapshots. Re-read the handle so a replacement
      // between decode and persistence cannot inherit the old identity.
      assertNotAborted(signal);
      const currentFile = await fileHandle.getFile();
      assertNotAborted(signal);
      return sourceIdentityFromMetadata({
        size: currentFile?.size,
        lastModified: currentFile?.lastModified,
        kind: "browser-file"
      });
    }
  };
}

// New primary API for linked folders. No Blob is persisted.
export async function prepareLinkedTracks({ folderId, entries, existing = [], probe = async () => ({ duration: 0 }) } = {}) {
  if (!folderId) throw new Error(t("music-runtime.folder-id-required"));
  const list = [...(entries || [])];
  const candidates = list.filter(entry => {
    const name = entry.name || entry.relativePath || "";
    return SUPPORTED_AUDIO_EXTENSIONS.includes(audioExtension(name));
  }).sort((a, b) => naturalTrackCompare({ relativePath: a.relativePath || a.name }, { relativePath: b.relativePath || b.name }));
  const existingByPath = new Map();
  for (const track of existing) {
    if (String(track?.folderId || "") !== String(folderId)) continue;
    const path = String(track.relativePath || "").replaceAll("\\", "/");
    if (!path) continue;
    const matches = existingByPath.get(path) || [];
    matches.push(track);
    existingByPath.set(path, matches);
  }
  const known = new Set(existing.map(track => String(track.id)));
  const seenPaths = new Set();
  const accepted = [];
  const skipped = [];
  for (const entry of candidates) {
    const relativePath = String(entry.relativePath || entry.name).replaceAll("\\", "/");
    const rawSize = entry.size;
    const normalizedSize = rawSize == null ? null : Number(rawSize);
    const size = Number.isSafeInteger(normalizedSize) && normalizedSize >= 0 ? normalizedSize : 0;
    const rawLastModified = entry.lastModified;
    const normalizedLastModified = rawLastModified == null ? null : Number(rawLastModified);
    const lastModified = Number.isSafeInteger(normalizedLastModified) && normalizedLastModified >= 0
      ? normalizedLastModified
      : null;
    if (seenPaths.has(relativePath)) {
      skipped.push({ name: relativePath, reason: "duplicate-in-scan" });
      continue;
    }
    seenPaths.add(relativePath);
    const prior = existingByPath.get(relativePath) || [];
    if (prior.length > 1) {
      skipped.push({ name: relativePath, reason: "ambiguous-existing-link" });
      continue;
    }
    const id = prior.length === 1
      ? String(prior[0].id)
      : linkedTrackIdentity({ folderId, relativePath, size, lastModified: lastModified ?? 0 });
    if (known.has(id) && prior.length === 0) {
      skipped.push({ name: relativePath, reason: "duplicate" });
      continue;
    }
    // NOTE: probe はリンク時には行わない。duration は 0 で即時登録し、
    // 再生時に優先取得＋バックグラウンドで補完する（NAS高速化）。
    // 互換のため probe が渡されても無視する（既存テストは prepareMusicTrackImports 経由のみ probe を使う）。
    void probe;
    known.add(id);
    accepted.push({
      id,
      folderId: String(folderId),
      name: String(entry.name || relativePath.split("/").pop() || "music"),
      relativePath,
      absolutePath: entry.absolutePath ? String(entry.absolutePath).replaceAll("\\", "/") : null,
      mime: String(entry.mime || entry.type || "application/octet-stream"),
      extension: audioExtension(entry.name || relativePath),
      size,
      lastModified,
      sourceIdentity: sourceIdentityFromMetadata({
        size: Number.isSafeInteger(normalizedSize) && normalizedSize >= 0 ? size : null,
        lastModified,
        kind: entry.sourceKind || "linked-file",
        fingerprint: entry.sourceFingerprint
      }),
      duration: 0,
      order: prior[0]?.order ?? existing.length + accepted.length
    });
  }
  return { accepted, skipped, ignored: list.length - candidates.length };
}

// Backwards compat alias: now delegates to linked impl when folderId is provided,
// otherwise treats each file as single-entry link with synthetic folder. Keeps old signature for tests.
export async function prepareMusicTrackImports(files, { existing = [], probe = async () => ({ duration: 0 }), availableBytes = Infinity, folderId = null } = {}) {
  // availableBytes is ignored in linked mode (no quota)
  void availableBytes;
  if (folderId) {
    const entries = [...(files || [])].map(file => ({
      name: file.name,
      relativePath: file.webkitRelativePath || file.relativePath || file.name,
      size: file.size,
      lastModified: file.lastModified,
      type: file.type,
      file
    }));
    return prepareLinkedTracks({ folderId, entries, existing, probe });
  }
  // Legacy path without folderId: synthesize a one-off id via trackIdentity
  const candidates = [...(files || [])].filter(isCandidateAudioFile).sort(naturalTrackCompare);
  const known = new Set(existing.map(track => track.id));
  const accepted = [];
  const skipped = [];
  for (const file of candidates) {
    const id = trackIdentity(file);
    const relativePath = String(file.webkitRelativePath || file.relativePath || file.name).replaceAll("\\", "/");
    if (known.has(id)) {
      skipped.push({ name: relativePath, reason: "duplicate" });
      continue;
    }
    let metadata;
    try { metadata = await probe(file); }
    catch (error) {
      skipped.push({ name: relativePath, reason: String(error?.message || "unsupported") });
      continue;
    }
    known.add(id);
    accepted.push({
      id,
      folderId: null,
      name: String(file.name || relativePath.split("/").pop() || "music"),
      relativePath,
      absolutePath: null,
      mime: String(file.type || "application/octet-stream"),
      extension: audioExtension(file.name),
      size: Number(file.size) || 0,
      lastModified: Number(file.lastModified) || 0,
      sourceIdentity: sourceIdentityFromMetadata({
        size: Number(file.size) || 0,
        lastModified: Number(file.lastModified) || 0,
        kind: "browser-file"
      }),
      duration: Math.max(0, Number(metadata?.duration) || 0),
      order: existing.length + accepted.length
    });
  }
  return { accepted, skipped, ignored: [...(files || [])].length - candidates.length, totalBytes: accepted.reduce((s, t) => s + (t.size || 0), 0) };
}

export class MusicLibraryRepository {
  constructor({ indexedDb = globalThis.indexedDB, databaseName = "yu-sokai-action" } = {}) {
    this.indexedDb = indexedDb;
    this.databaseName = databaseName;
    this.database = null;
    this.settingsWriteTail = Promise.resolve();
  }

  async open() {
    if (this.database) return this.database;
    if (!this.indexedDb) throw new Error(t("music-runtime.indexeddb-unavailable"));
    this.database = await openAppDatabase({ indexedDb: this.indexedDb, databaseName: this.databaseName });
    return this.database;
  }

  async listTracks() {
    const database = await this.open();
    const records = await requestResult(database.transaction(MUSIC_TRACK_STORE, "readonly").objectStore(MUSIC_TRACK_STORE).getAll());
    return records.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || naturalTrackCompare(a, b));
  }

  async catalogSnapshot() {
    const database = await this.open();
    const transaction = database.transaction([MUSIC_TRACK_STORE, "data"], "readonly");
    const [records, metadata] = await Promise.all([
      requestResult(transaction.objectStore(MUSIC_TRACK_STORE).getAll()),
      requestResult(transaction.objectStore("data").get(MUSIC_CATALOG_REVISION_KEY))
    ]);
    await transactionDone(transaction);
    return {
      revision: Math.max(0, Number(metadata?.revision) || 0),
      records: new Map(records.map(record => [String(record.id), record]))
    };
  }

  async addTracks(records, options = {}) {
    if (!records.length) return;
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_TRACK_STORE, MUSIC_FOLDER_STORE, "data"], options, "add-tracks", async (storeFor, owner) => {
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const folderStore = storeFor(MUSIC_FOLDER_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const existingTracks = await transactionRequest(trackStore.getAll(), owner);
      const byId = new Map(existingTracks.map(track => [String(track.id), track]));
      for (const incoming of records) {
        if (!incoming?.id) continue;
        const id = String(incoming.id);
        const current = byId.get(id);
        const sourceChanged = current && !sameSourceIdentity(current.sourceIdentity, incoming.sourceIdentity);
        const next = current
          ? {
              ...current,
              ...incoming,
              id,
              order: current.order ?? incoming.order ?? 0,
              trackRevision: Math.max(0, Number(current.trackRevision) || 0) + 1,
              sourceRevision: Math.max(0, Number(current.sourceRevision) || 0) + (sourceChanged ? 1 : 0),
              catalogRevision
            }
          : { ...incoming, id, trackRevision: 1, sourceRevision: Math.max(0, Number(incoming.sourceRevision) || 0), catalogRevision };
        if (sourceChanged) {
          next.duration = 0;
          next.loudnessAnalysis = null;
          next.cacheEpoch = Math.max(0, Number(current.cacheEpoch) || 0) + 1;
        } else if (current) {
          next.duration = current.duration;
          next.loudnessAnalysis = current.loudnessAnalysis ?? incoming.loudnessAnalysis ?? null;
        }
        trackStore.put(next);
        byId.set(id, next);
      }
      if (options.folder) folderStore.put({ ...options.folder, catalogRevision });
      if (options.settingsPatch || options.selectFirst === true) {
        const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
        const patch = { ...(options.settingsPatch || {}) };
        if (options.selectFirst === true && settings?.currentTrackId == null) {
          patch.currentTrackId = records.find(record => record?.id)?.id ?? null;
        }
        dataStore.put(patchSettingsReferences(settings, patch, [...byId.values()]), MUSIC_SETTINGS_KEY);
      }
      return records.length;
    });
  }

  async saveOrder(records, options = {}) {
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_TRACK_STORE, "data"], options, "save-order", async (storeFor, owner) => {
      const store = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const currentRecords = await transactionRequest(store.getAll(), owner);
      const orderedIds = rebaseOrderIds(currentRecords, orderIntentIds(records));
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const byId = new Map(currentRecords.map(record => [String(record.id), record]));
      const committedRecords = [];
      for (const [order, id] of orderedIds.entries()) {
        const current = byId.get(id);
        if (!current || current.deleted === true || current.tombstoneAt != null) continue;
        const next = Number(current.order) === order
          ? current
          : {
              ...current,
              order,
              trackRevision: Math.max(0, Number(current.trackRevision) || 0) + 1,
              catalogRevision
            };
        if (next !== current) store.put(next);
        committedRecords.push(next);
      }
      return {
        orderRevision: options.orderRevision ?? null,
        catalogRevision,
        records: committedRecords.map(record => ({ ...record }))
      };
    });
  }

  async updateTracks(patchRecords, options = {}) {
    if (!patchRecords?.length) return 0;
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_TRACK_STORE, "data"], options, "update-tracks", async (storeFor, owner) => {
      const store = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      let updated = 0;
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      for (const patch of patchRecords) {
        if (!patch?.id) continue;
        const existing = await transactionRequest(store.get(String(patch.id)), owner);
        if (!existing || existing.deleted === true || existing.tombstoneAt != null) continue;
        if (patch.expectedSourceRevision != null
          && Number(existing.sourceRevision || 0) !== Number(patch.expectedSourceRevision)) continue;
        if (patch.expectedCacheEpoch != null
          && Number(existing.cacheEpoch || 0) !== Number(patch.expectedCacheEpoch)) continue;
        const {
          expectedSourceRevision: _expectedSourceRevision,
          expectedCacheEpoch: _expectedCacheEpoch,
          deleteFields = [],
          ...fields
        } = patch;
        const merged = {
          ...existing,
          ...fields,
          id: String(patch.id),
          trackRevision: Math.max(0, Number(existing.trackRevision) || 0) + 1,
          catalogRevision
        };
        for (const field of deleteFields) delete merged[field];
        store.put(merged);
        updated += 1;
      }
      if (!options.returnSnapshot) return updated;
      const records = await transactionRequest(store.getAll(), owner);
      return {
        updated,
        catalogRevision,
        records: records.filter(record => record.deleted !== true && record.tombstoneAt == null)
          .sort(catalogTrackOrder)
      };
    });
  }

  async removeTrack(id, options = {}) {
    const database = await this.open();
    const key = String(id);
    return runOwnedReadWriteTransaction(database, [MUSIC_TRACK_STORE, MUSIC_FOLDER_STORE, "data"], options, "remove-track", async (storeFor, owner) => {
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const tracks = await transactionRequest(trackStore.getAll(), owner);
      const removed = new Set(tracks.filter(track => String(track.id) === key).map(track => String(track.id)));
      trackStore.delete(key);
      const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
      if (settings) dataStore.put(patchSettingsReferences(settings, options.settingsPatch, tracks.filter(track => !removed.has(String(track.id))), removed), MUSIC_SETTINGS_KEY);
      return { removed: removed.size, catalogRevision };
    });
  }

  async clearTracks(options = {}) {
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_TRACK_STORE, "data"], options, "clear-tracks", async (storeFor, owner) => {
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const tracks = await transactionRequest(trackStore.getAll(), owner);
      trackStore.clear();
      const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
      if (settings) {
        const refs = patchSettingsReferences(settings, { ...options.settingsPatch, currentTrackId: null }, [], new Set(tracks.map(track => String(track.id))));
        dataStore.put(refs, MUSIC_SETTINGS_KEY);
      }
      return { removed: tracks.length, catalogRevision };
    });
  }

  async listFolders() {
    const database = await this.open();
    if (!database.objectStoreNames.contains(MUSIC_FOLDER_STORE)) return [];
    const records = await requestResult(database.transaction(MUSIC_FOLDER_STORE, "readonly").objectStore(MUSIC_FOLDER_STORE).getAll());
    return records.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ja"));
  }

  async putFolder(folder) {
    if (!folder?.id) throw new Error(t("music-runtime.folder-id-required"));
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_FOLDER_STORE, "data"], {}, "put-folder", async (storeFor, owner) => {
      const folders = storeFor(MUSIC_FOLDER_STORE);
      const data = storeFor("data");
      const catalogRevision = await nextCatalogRevision(data, owner);
      folders.put({ ...folder, catalogRevision });
    });
  }

  async upsertFolderAndTracks(folder, records, options = {}) {
    if (!folder?.id) throw new Error(t("music-runtime.folder-id-required"));
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_FOLDER_STORE, MUSIC_TRACK_STORE, "data"], options, "upsert-folder-and-tracks", async (storeFor, owner) => {
      const folderStore = storeFor(MUSIC_FOLDER_STORE);
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const currentTracks = await transactionRequest(trackStore.getAll(), owner);
      const byId = new Map(currentTracks.map(track => [String(track.id), track]));
      for (const incoming of records || []) {
        if (!incoming?.id) continue;
        const id = String(incoming.id);
        const current = byId.get(id);
        const sourceChanged = current && !sameSourceIdentity(current.sourceIdentity, incoming.sourceIdentity);
        const next = current
          ? {
              ...current,
              ...incoming,
              id,
              order: current.order ?? incoming.order ?? 0,
              trackRevision: Math.max(0, Number(current.trackRevision) || 0) + 1,
              sourceRevision: Math.max(0, Number(current.sourceRevision) || 0) + (sourceChanged ? 1 : 0),
              catalogRevision
            }
          : { ...incoming, id, trackRevision: 1, sourceRevision: Math.max(0, Number(incoming.sourceRevision) || 0), catalogRevision };
        if (sourceChanged) {
          next.duration = 0;
          next.loudnessAnalysis = null;
          next.cacheEpoch = Math.max(0, Number(current.cacheEpoch) || 0) + 1;
        } else if (current) {
          next.duration = current.duration;
          next.loudnessAnalysis = current.loudnessAnalysis ?? incoming.loudnessAnalysis ?? null;
        }
        trackStore.put(next);
        byId.set(id, next);
      }
      folderStore.put({ ...folder, count: records?.length ?? folder.count ?? 0, catalogRevision });
      const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
      const patch = { ...(options.settingsPatch || {}) };
      if (options.selectFirst === true && settings?.currentTrackId == null) {
        patch.currentTrackId = records?.find(record => record?.id)?.id ?? null;
      }
      if (settings || Object.keys(patch).length) {
        dataStore.put(patchSettingsReferences(settings, patch, [...byId.values()]), MUSIC_SETTINGS_KEY);
      }
      return { catalogRevision, trackCount: byId.size, linkedTrackCount: records?.length ?? 0 };
    });
  }

  async removeFolder(id, options = {}) {
    const database = await this.open();
    const key = String(id);
    return runOwnedReadWriteTransaction(database, [MUSIC_FOLDER_STORE, MUSIC_TRACK_STORE, "data"], options, "remove-folder", async (storeFor, owner) => {
      const folderStore = storeFor(MUSIC_FOLDER_STORE);
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const tracks = await transactionRequest(trackStore.getAll(), owner);
      const removed = new Set(tracks.filter(track => String(track.folderId) === key).map(track => String(track.id)));
      folderStore.delete(key);
      for (const trackId of removed) trackStore.delete(trackId);
      const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
      if (settings) {
        const remaining = tracks.filter(track => !removed.has(String(track.id)));
        dataStore.put(patchSettingsReferences(settings, options.settingsPatch, remaining, removed), MUSIC_SETTINGS_KEY);
      }
      return { removedTrackIds: [...removed], catalogRevision };
    });
  }

  async clearFolders() {
    const database = await this.open();
    if (!database.objectStoreNames.contains(MUSIC_FOLDER_STORE)) return;
    const transaction = database.transaction(MUSIC_FOLDER_STORE, "readwrite");
    transaction.objectStore(MUSIC_FOLDER_STORE).clear();
    await transactionDone(transaction);
  }

  async clearAllMusic(options = {}) {
    const database = await this.open();
    return runOwnedReadWriteTransaction(database, [MUSIC_FOLDER_STORE, MUSIC_TRACK_STORE, "data"], options, "clear-all-music", async (storeFor, owner) => {
      const folderStore = storeFor(MUSIC_FOLDER_STORE);
      const trackStore = storeFor(MUSIC_TRACK_STORE);
      const dataStore = storeFor("data");
      const catalogRevision = await nextCatalogRevision(dataStore, owner);
      const tracks = await transactionRequest(trackStore.getAll(), owner);
      const folders = await transactionRequest(folderStore.getAll(), owner);
      const settings = await transactionRequest(dataStore.get(MUSIC_SETTINGS_KEY), owner);
      folderStore.clear();
      trackStore.clear();
      if (settings) {
        dataStore.put(patchSettingsReferences(settings, { ...options.settingsPatch, currentTrackId: null }, [], new Set(tracks.map(track => String(track.id)))), MUSIC_SETTINGS_KEY);
      }
      return { removedTrackIds: tracks.map(track => String(track.id)), removedFolderIds: folders.map(folder => String(folder.id)), catalogRevision };
    });
  }

  async loadSettings() {
    const database = await this.open();
    return requestResult(database.transaction("data", "readonly").objectStore("data").get(MUSIC_SETTINGS_KEY));
  }

  async saveSettings(settings, options = {}) {
    const snapshot = structuredClone(settings);
    const operation = this.settingsWriteTail
      .catch(() => {})
      .then(async () => {
        const database = await this.open();
        return runOwnedReadWriteTransaction(database, ["data", MUSIC_TRACK_STORE], options, "save-settings", async (storeFor, owner) => {
          const dataStore = storeFor("data");
          const tracks = await transactionRequest(storeFor(MUSIC_TRACK_STORE).getAll(), owner);
          const validSnapshot = patchSettingsReferences(snapshot, {}, tracks);
          dataStore.put(validSnapshot, MUSIC_SETTINGS_KEY);
          return { durable: true, revision: options.revision ?? null };
        });
      });
    this.settingsWriteTail = operation.catch(() => {});
    return operation;
  }

  close() { this.database?.close(); this.database = null; }
}

export class MemoryMusicLibraryRepository {
  constructor() { this.tracks = []; this.folders = []; this.settings = null; this.catalogRevision = 0; }
  async listTracks() { return this.tracks.map(track => ({ ...track })).sort(catalogTrackOrder); }
  async catalogSnapshot() {
    const records = this.tracks.map(track => ({ ...track })).sort(catalogTrackOrder);
    return { revision: this.catalogRevision, records: new Map(records.map(record => [String(record.id), record])) };
  }
  async addTracks(records, options = {}) {
    const incomingRecords = Array.isArray(records) ? records : [];
    const catalogRevision = incomingRecords.length ? this.catalogRevision + 1 : this.catalogRevision;
    for (const incoming of records || []) {
      const index = this.tracks.findIndex(track => String(track.id) === String(incoming?.id));
      if (index < 0) this.tracks.push({ ...incoming, trackRevision: 1, catalogRevision });
      else {
        const current = this.tracks[index];
        const sourceChanged = !sameSourceIdentity(current.sourceIdentity, incoming.sourceIdentity);
        const next = {
          ...current,
          ...incoming,
          id: String(incoming.id),
          order: current.order ?? incoming.order ?? 0,
          trackRevision: Math.max(0, Number(current.trackRevision) || 0) + 1,
          sourceRevision: Math.max(0, Number(current.sourceRevision) || 0) + (sourceChanged ? 1 : 0),
          catalogRevision
        };
        if (sourceChanged) {
          next.duration = 0;
          next.loudnessAnalysis = null;
          next.cacheEpoch = Math.max(0, Number(current.cacheEpoch) || 0) + 1;
        } else {
          next.duration = current.duration;
          next.loudnessAnalysis = current.loudnessAnalysis ?? incoming.loudnessAnalysis ?? null;
        }
        this.tracks[index] = next;
      }
    }
    if (incomingRecords.length) this.catalogRevision = catalogRevision;
    if (options.folder) await this.upsertFolderAndTracks(options.folder, [], options);
    if (options.settingsPatch || options.selectFirst === true) {
      const patch = { ...(options.settingsPatch || {}) };
      if (options.selectFirst === true && this.settings?.currentTrackId == null) patch.currentTrackId = records?.find(record => record?.id)?.id ?? null;
      this.settings = patchSettingsReferences(this.settings, patch, this.tracks);
    }
  }
  async saveOrder(records, options = {}) {
    const orderedIds = rebaseOrderIds(this.tracks, orderIntentIds(records));
    const catalogRevision = this.catalogRevision + 1;
    const committedRecords = [];
    for (const [order, id] of orderedIds.entries()) {
      const index = this.tracks.findIndex(track => String(track.id) === id);
      if (index < 0 || this.tracks[index].deleted === true || this.tracks[index].tombstoneAt != null) continue;
      const current = this.tracks[index];
      const next = Number(current.order) === order
        ? current
        : {
            ...current,
            order,
            trackRevision: Math.max(0, Number(current.trackRevision) || 0) + 1,
            catalogRevision
          };
      this.tracks[index] = next;
      committedRecords.push({ ...next });
    }
    this.catalogRevision = catalogRevision;
    return {
      orderRevision: options.orderRevision ?? null,
      catalogRevision,
      records: committedRecords
    };
  }
  async updateTracks(patchRecords, options = {}) {
    const signal = options?.signal || null;
    if (signal?.aborted) throw musicLibraryAbortError();
    let count = 0;
    const catalogRevision = this.catalogRevision + 1;
    for (const patch of patchRecords || []) {
      if (signal?.aborted) throw musicLibraryAbortError();
      if (!patch?.id) continue;
      const idx = this.tracks.findIndex(t => String(t.id) === String(patch.id));
      if (idx < 0 || this.tracks[idx].deleted === true || this.tracks[idx].tombstoneAt != null) continue;
      if (patch.expectedSourceRevision != null
        && Number(this.tracks[idx].sourceRevision || 0) !== Number(patch.expectedSourceRevision)) continue;
      if (patch.expectedCacheEpoch != null
        && Number(this.tracks[idx].cacheEpoch || 0) !== Number(patch.expectedCacheEpoch)) continue;
      const { expectedSourceRevision: _expectedSourceRevision, expectedCacheEpoch: _expectedCacheEpoch, deleteFields = [], ...fields } = patch;
      const merged = {
        ...this.tracks[idx], ...fields, id: String(patch.id),
        trackRevision: Math.max(0, Number(this.tracks[idx].trackRevision) || 0) + 1,
        catalogRevision
      };
      for (const field of deleteFields) delete merged[field];
      this.tracks[idx] = merged;
      count += 1;
    }
    if (count) this.catalogRevision = catalogRevision;
    if (options.returnSnapshot) {
      return {
        updated: count,
        catalogRevision: this.catalogRevision,
        records: this.tracks.filter(track => track.deleted !== true && track.tombstoneAt == null)
          .map(track => ({ ...track })).sort(catalogTrackOrder)
      };
    }
    return count;
  }
  async removeTrack(id, options = {}) {
    const removed = new Set([String(id)]);
    this.tracks = this.tracks.filter(track => String(track.id) !== String(id));
    if (this.settings) this.settings = patchSettingsReferences(this.settings, options.settingsPatch, this.tracks, removed);
    this.catalogRevision += 1;
  }
  async clearTracks() { this.tracks = []; this.catalogRevision += 1; }
  async listFolders() { return this.folders.map(folder => ({ ...folder })); }
  async putFolder(folder) {
    const index = this.folders.findIndex(item => item.id === folder.id);
    if (index >= 0) this.folders[index] = { ...folder };
    else this.folders.push({ ...folder });
  }
  async upsertFolderAndTracks(folder, records, options = {}) {
    await this.putFolder(folder);
    await this.addTracks(records || [], { settingsPatch: options.settingsPatch, selectFirst: options.selectFirst });
    return { catalogRevision: this.catalogRevision, linkedTrackCount: records?.length ?? 0 };
  }
  async removeFolder(id, options = {}) {
    const key = String(id);
    const removed = new Set(this.tracks.filter(track => String(track.folderId) === key).map(track => String(track.id)));
    this.folders = this.folders.filter(folder => String(folder.id) !== key);
    const remaining = this.tracks.filter(track => String(track.folderId) !== key);
    this.tracks = remaining;
    if (this.settings) this.settings = patchSettingsReferences(this.settings, options.settingsPatch, remaining, removed);
    this.catalogRevision += 1;
    return { removedTrackIds: [...removed], catalogRevision: this.catalogRevision };
  }
  async clearFolders() { this.folders = []; }
  async clearAllMusic(options = {}) {
    const removedTrackIds = this.tracks.map(track => String(track.id));
    const removedFolderIds = this.folders.map(folder => String(folder.id));
    this.tracks = [];
    this.folders = [];
    if (this.settings) this.settings = patchSettingsReferences(this.settings, { ...options.settingsPatch, currentTrackId: null }, [], new Set(removedTrackIds));
    this.catalogRevision += 1;
    return { removedTrackIds, removedFolderIds, catalogRevision: this.catalogRevision };
  }
  async loadSettings() { return this.settings ? structuredClone(this.settings) : null; }
  async saveSettings(settings) { this.settings = structuredClone(settings); }
}
