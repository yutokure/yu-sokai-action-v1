// Stored MOD 3 record normalization (Manual Batch root fix, Gate R-C:
// migration / storage / compatibility).
//
// IndexedDB is not a trusted source. A row can be absent, half-written, or
// written by an older or foreign build, so package-store.js never reads a raw
// stored row: every row passes through normalizeStoredPackageRecord() first.
//
// The function is total - it never throws - and returns one of three
// decisions:
//
//   package  a MOD 3 package row that may take part in the runtime active set
//   history  a preserved but inactive row (a user copy the bundled resource
//            replaced); it keeps its archive bytes but never reaches the
//            active set, snapshots or dependency resolution
//   drop     a row without usable identity; it stays in storage untouched and
//            is only excluded from the active set
//
// Every field the runtime or the UI later reads (key/id/version/name/
// filename/source/integrity/enabled/installedAt/updatedAt) is normalized to
// its declared type here, so sorting, localeCompare, snapshot and resolve can
// never throw on a malformed row. Normalization never invents identity: a row
// whose id/version cannot be determined is dropped, and a row whose stored
// integrity or archive is unusable is marked with an explicit reason instead
// of being silently activated.
//
// Two stored fields carry meaning beyond their value:
//
//   enabled        the effective enabled state
//   enabledSource  who decided it: "user" (a real user decision, including
//                  every legacy row that stored a boolean enabled without the
//                  field) or "catalog" (derived from the bundled catalog
//                  default and recomputed on every boot)
//
// Keeping that distinction in storage is what lets a derived disable - the
// same-id version dedup, a dependency failure, a quarantine - stay derived
// instead of hardening into a preference the user never expressed.

export const QUARANTINE_KEY_PREFIX = "quarantined:";
export const STORED_RECORD_PACKAGE = "package";
export const STORED_RECORD_HISTORY = "history";
export const STORED_RECORD_DROP = "drop";
export const ARCHIVE_MISSING_REASON = "保存されたアーカイブ本体がありません";
export const INTEGRITY_UNUSABLE_REASON = "保存された整合性情報が不正です（64桁のsha256が必要）";

// A canonical pack key is "<id>@<version>"; the id/version grammars never
// contain "@" or whitespace, and no manifest id can start with the quarantine
// prefix (manifest ids are [a-z0-9][a-z0-9_-]*, so a colon can never appear).
const PACK_KEY = /^([^@\s]+)@([^@\s]+)$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;

export function quarantineStorageKey(packKey) {
  return QUARANTINE_KEY_PREFIX + String(packKey || "");
}

export function isQuarantineStorageKey(key) {
  return typeof key === "string" && key.startsWith(QUARANTINE_KEY_PREFIX);
}

// The only removability and media-profile authority: the resident
// .yuactionmod bytes. A row without them is either a bundled metadata row or
// an unreadable user row, and neither may be treated as a removable archive.
export function storedArchiveBytes(record) {
  const bytes = record?.bytes;
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return null;
}

export function hasStoredArchiveBytes(record) {
  return storedArchiveBytes(record) !== null;
}

// Boot rule for a bundled pack key (Gate R-C.6): only a user decision is a
// stored override. Everything else - first discovery, a catalog default
// change, a dedup or dependency disable - is recomputed from the catalog, so
// a fresh bundled pack is defaultEnabled and a derived disable never becomes
// permanent.
export function bundledEnabledState(previous, entry) {
  if (!previous) return entry.defaultEnabled === true;
  if (previous.enabledSource === "catalog") return entry.defaultEnabled === true;
  return previous.enabled === true;
}

// The source that has to be stored back with the recomputed enabled state: a
// user override stays a user override, everything else is catalog-derived.
export function bundledEnabledSource(previous) {
  return previous && previous.enabledSource === "user" ? "user" : "catalog";
}

function text(value) {
  return typeof value === "string" ? value : "";
}

function finite(value) {
  return Number.isFinite(value) ? Number(value) : 0;
}

function decision(disposition, { storageKey = "", packKey = "", source = "user", row = null, reason = "", normalized = [] } = {}) {
  return Object.freeze({
    disposition,
    storageKey,
    packKey,
    source,
    row,
    reason,
    normalized: Object.freeze([...normalized])
  });
}

export function normalizeStoredPackageRecord(raw, { rowIndex = 0 } = {}) {
  if (raw === null || raw === undefined) return decision(STORED_RECORD_DROP, { reason: "保存行がありません" });
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return decision(STORED_RECORD_DROP, { reason: `保存行がオブジェクトではありません: ${Array.isArray(raw) ? "array" : typeof raw}` });
  }

  const normalized = [];
  const row = { ...raw };
  const rawStorageKey = text(row.key);

  // Rows the manager itself parked under the quarantine namespace are history,
  // never packages: they are read back only for the snapshot's copy list.
  if (isQuarantineStorageKey(rawStorageKey)) {
    const packKey = text(row.packKey) || rawStorageKey.slice(QUARANTINE_KEY_PREFIX.length);
    return decision(STORED_RECORD_HISTORY, {
      storageKey: rawStorageKey,
      packKey,
      source: "user",
      reason: text(row.quarantinedReason) || "同梱版に置き換えられた保存コピー",
      row: { ...row, key: rawStorageKey, packKey, source: "user" }
    });
  }

  let id = text(row.id);
  let version = text(row.version);
  let storageKey = rawStorageKey;
  let derivedStorageKey = false;
  let packKey = "";
  const keyMatch = rawStorageKey.match(PACK_KEY);
  if (keyMatch) {
    // The storage key is the pack identity; a disagreeing id/version field is
    // repaired from the key (the inspected manifest remains the authority for
    // whether the row is really that pack).
    packKey = rawStorageKey;
    if (id !== keyMatch[1]) { id = keyMatch[1]; normalized.push("id"); }
    if (version !== keyMatch[2]) { version = keyMatch[2]; normalized.push("version"); }
  } else if (rawStorageKey) {
    // Non-canonical key: keep it as the storage identity and stay displayable.
    // The identity check in the manager then has to agree with the inspected
    // archive or the row stays quarantined.
    packKey = rawStorageKey;
    if (!id) { id = rawStorageKey; normalized.push("id"); }
    if (typeof row.version !== "string") { version = ""; normalized.push("version"); }
  } else if (id && version) {
    packKey = id + "@" + version;
    storageKey = packKey;
    derivedStorageKey = true;
    normalized.push("key");
  } else {
    return decision(STORED_RECORD_DROP, { reason: "保存行にkey/id/versionがないため識別できません" });
  }

  const source = row.source === "bundled" ? "bundled" : "user";
  if (row.source !== undefined && row.source !== null && row.source !== "" && row.source !== "user" && row.source !== "bundled") {
    normalized.push("source");
  }
  if (row.enabled !== undefined && typeof row.enabled !== "boolean") normalized.push("enabled");
  const enabled = row.enabled === true;

  const integrity = text(row.integrity);
  const integrityUsable = SHA256_HEX.test(integrity.toLowerCase());
  if (!integrityUsable) normalized.push("integrity");

  const bytes = storedArchiveBytes(row);
  const filename = text(row.filename);
  if (!filename) normalized.push("filename");
  const name = text(row.name);
  if (!name) normalized.push("name");
  if (!Number.isFinite(row.installedAt)) normalized.push("installedAt");
  if (!Number.isFinite(row.updatedAt)) normalized.push("updatedAt");

  const record = {
    ...row,
    key: storageKey,
    id,
    name: name || id || storageKey,
    version,
    filename: filename || `${id || "pack"}-${version || "0.0.0"}.yuactionmod`,
    source,
    enabled,
    integrity: integrityUsable ? integrity.toLowerCase() : integrity,
    integrityUsable,
    installedAt: finite(row.installedAt),
    updatedAt: finite(row.updatedAt),
    mediaProfile: row.mediaProfile === "large" ? "large" : "normal",
    warnings: Array.isArray(row.warnings) ? [...row.warnings] : [],
    quarantinedReason: text(row.quarantinedReason) || null,
    activationError: text(row.activationError) || null,
    unusableReason: integrityUsable ? null : INTEGRITY_UNUSABLE_REASON,
    normalized
  };
  if (bytes) record.bytes = bytes;
  else {
    delete record.bytes;
    if (source === "user" && !record.unusableReason) record.unusableReason = ARCHIVE_MISSING_REASON;
  }
  if (source === "bundled") {
    // A bundled row is metadata/preferences only (R-C.6): the archive field
    // never carries content here, whatever a foreign write put in it.
    if ("bytes" in record) normalized.push("bytes");
    delete record.bytes;
    record.unusableReason = null;
    record.enabledSource = row.enabledSource === "catalog" || row.enabledSource === "user"
      ? row.enabledSource
      : (typeof row.enabled === "boolean" ? "user" : "catalog");
  } else {
    delete record.enabledSource;
  }
  return decision(STORED_RECORD_PACKAGE, {
    storageKey,
    packKey,
    source,
    row: { ...record, derivedStorageKey },
    reason: record.unusableReason || "",
    normalized
  });
}
