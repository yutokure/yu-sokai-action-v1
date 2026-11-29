import { t } from "./localization/index.js";
import "./localization/ja-save-flow.js";

// The index contains only metadata. Payloads keep their IndexedDB structured
// clone form and are read individually for export or restoration.
export const SAVE_QUARANTINE_INDEX = "mmeSaveQuarantineIndex";
export const quarantineSaveKey = id => ["mmeSaveQuarantine", id];
const FORMAT = "yu-sokai-mme-quarantine-v1";
const MAGIC = new TextEncoder().encode("YUSAVEQ2");
const HEADER_SIZE = MAGIC.length + 4;
const UNKNOWN_SCHEMA = "不明";
const viewTypes = new Map([
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array",
  "Float16Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array", "DataView"
].filter(name => typeof globalThis[name] === "function").map(name => [name, globalThis[name]]));
class NeedsBinaryBackup extends Error {}
const isPlain = value => Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null;
const unsupported = () => new Error(t("save-flow.quarantine-unsupported-data"));
const malformed = cause => new Error(t("save-flow.quarantine-malformed-backup"), { cause });

export function quarantineSchemaLabel(schema) {
  return schema === UNKNOWN_SCHEMA ? t("save-flow.quarantine-unknown-schema") : schema;
}

export function createQuarantineEntry(slot, document, basis, owner = "mme") {
  const checkpoint = document?.checkpoint ?? document;
  const identity = checkpoint?.mmeIdentity;
  const sourceTime = document?.savedAt ?? checkpoint?.savedAt ?? document?.updatedAt;
  const schema = document?.schemaVersion ?? checkpoint?.checkpointVersion;
  return {
    id: `${basis.ordinal + 1}-${slot}`, slot, owner,
    schema: typeof schema === "string" || Number.isFinite(schema) ? String(schema) : UNKNOWN_SCHEMA,
    logicalWorldId: typeof (document?.pin?.logicalWorldId ?? identity?.logicalWorldId) === "string"
      ? document?.pin?.logicalWorldId ?? identity.logicalWorldId : null,
    savedAt: typeof sourceTime === "string" || Number.isFinite(sourceTime) ? sourceTime : null,
    sourceCommitAt: basis.committedAt ?? null, quarantinedAt: new Date().toISOString(), document
  };
}

export function quarantineMetadata({ document, ...metadata }) {
  return metadata;
}

export function serializeQuarantinedSaves(entries) {
  const seen = new WeakSet();
  return JSON.stringify({ format: FORMAT, entries }, function (key, value) {
    const original = this[key];
    if (typeof value === "number" && (!Number.isFinite(value) || Object.is(value, -0))
      || ["undefined", "function", "symbol", "bigint"].includes(typeof value)) throw new NeedsBinaryBackup();
    if (original && typeof original === "object") {
      if (seen.has(original) || (Array.isArray(original) ? Object.keys(original).length !== original.length
        : Object.getPrototypeOf(original) !== Object.prototype)) throw new NeedsBinaryBackup();
      seen.add(original);
    }
    return value;
  }, 2);
}

function checkedEntries(entries) {
  if (!Array.isArray(entries) || !entries.length) throw malformed();
  for (const entry of entries) {
    if (!entry || !["currentPlayable", "continueCheckpoint"].includes(entry.slot) || entry.document == null
      || ![undefined, "mme", "unknown"].includes(entry.owner)
      || entry.owner === "unknown" && entry.slot !== "continueCheckpoint") throw malformed();
  }
  return entries;
}

export function parseQuarantinedSaves(text) {
  const { format, entries } = parseBackupJson(text);
  if (format !== FORMAT) throw malformed();
  return checkedEntries(entries);
}

function parseBackupJson(text) {
  try { return JSON.parse(text) ?? {}; }
  catch (error) { throw malformed(error); }
}

// V2 keeps the type graph in a small UTF-8 manifest. Blob and buffer bytes
// follow it in node order, so export needs neither base64 nor a ZIP builder.
export function createQuarantineBackup(entries) {
  checkedEntries(entries);
  try {
    return { blob: new Blob([serializeQuarantinedSaves(entries)], { type: "application/json" }), extension: "json" };
  } catch (error) {
    if (!(error instanceof NeedsBinaryBackup)) throw error;
  }
  const nodes = [], parts = [], seen = new WeakMap();
  const encode = value => {
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number") {
      if (Object.is(value, -0)) return ["number", "-0"];
      return Number.isFinite(value) ? value : ["number", String(value)];
    }
    if (value === undefined) return ["undefined"];
    if (typeof value === "bigint") return ["bigint", String(value)];
    if (typeof value !== "object") throw unsupported();
    if (seen.has(value)) return ["ref", seen.get(value)];
    const index = nodes.length;
    seen.set(value, index);
    nodes.push(null);
    let node;
    if (Array.isArray(value)) node = ["array", value.length, Object.entries(value).map(([key, item]) => [key, encode(item)])];
    else if (isPlain(value)) node = ["object", Object.entries(value).map(([key, item]) => [key, encode(item)]), Object.getPrototypeOf(value) === null];
    else if (value instanceof Date) node = ["date", Number.isFinite(value.getTime()) ? value.getTime() : null];
    else if (value instanceof Map) node = ["map", [...value].map(([key, item]) => [encode(key), encode(item)])];
    else if (value instanceof Set) node = ["set", [...value].map(encode)];
    else if (typeof File !== "undefined" && value instanceof File) {
      parts.push(value);
      node = ["file", value.size, value.type, value.name, value.lastModified];
    } else if (value instanceof Blob) {
      parts.push(value);
      node = ["blob", value.size, value.type];
    } else if (value instanceof ArrayBuffer && !value.resizable) {
      parts.push(value);
      node = ["buffer", value.byteLength];
    } else if (ArrayBuffer.isView(value) && viewTypes.get(value.constructor.name) === value.constructor) {
      node = ["view", value.constructor.name, encode(value.buffer), value.byteOffset,
        value instanceof DataView ? value.byteLength : value.length];
    } else throw unsupported();
    nodes[index] = node;
    return ["ref", index];
  };
  const root = encode(entries);
  const manifest = new TextEncoder().encode(JSON.stringify({ root, nodes }));
  if (manifest.byteLength > 0xffffffff) throw unsupported();
  const header = new Uint8Array(HEADER_SIZE);
  header.set(MAGIC);
  new DataView(header.buffer).setUint32(MAGIC.length, manifest.byteLength, true);
  return { blob: new Blob([header, manifest, ...parts], { type: "application/octet-stream" }), extension: "yuq" };
}

export async function readQuarantineBackup(file) {
  const header = new Uint8Array(await file.slice(0, HEADER_SIZE).arrayBuffer());
  if (!MAGIC.every((byte, index) => header[index] === byte)) return parseQuarantinedSaves(await file.text());
  if (header.length !== HEADER_SIZE) throw malformed();
  let offset = HEADER_SIZE + new DataView(header.buffer).getUint32(MAGIC.length, true);
  if (offset > file.size) throw malformed();
  const manifest = await file.slice(HEADER_SIZE, offset).arrayBuffer();
  let manifestText;
  try { manifestText = new TextDecoder("utf-8", { fatal: true }).decode(manifest); }
  catch (error) { throw malformed(error); }
  const { root, nodes } = parseBackupJson(manifestText);
  if (!Array.isArray(nodes)) throw malformed();

  const values = new Array(nodes.length);
  const read = item => {
    if (item === null || ["string", "boolean", "number"].includes(typeof item)) return item;
    if (!Array.isArray(item)) throw malformed();
    const [kind, value] = item;
    if (kind === "ref" && Number.isInteger(value) && value >= 0 && value < values.length && Object.hasOwn(values, value)) return values[value];
    if (kind === "undefined") return undefined;
    if (kind === "bigint" && typeof value === "string" && /^-?\d+$/u.test(value)) return BigInt(value);
    if (kind === "number" && ["-0", "NaN", "Infinity", "-Infinity"].includes(value)) return Number(value);
    throw malformed();
  };
  // Allocate containers and buffers before reading edges, including cycles
  // and several views into a shared buffer.
  for (const [index, node] of nodes.entries()) {
    if (!Array.isArray(node)) throw malformed();
    const [kind, size, type, name, lastModified] = node;
    switch (kind) {
      case "object": values[index] = type ? Object.create(null) : {}; break;
      case "array":
        if (!Number.isInteger(size) || size < 0 || size > 0xffffffff) throw malformed();
        values[index] = new Array(size);
        break;
      case "map": values[index] = new Map(); break;
      case "set": values[index] = new Set(); break;
      case "date":
        if (size !== null && !Number.isFinite(size)) throw malformed();
        values[index] = new Date(size ?? NaN);
        break;
      case "view": break;
      case "buffer":
      case "blob":
      case "file": {
        if (!Number.isSafeInteger(size) || size < 0 || size > file.size - offset) throw malformed();
        if (kind !== "buffer" && typeof type !== "string") throw malformed();
        const chunk = file.slice(offset, offset + size, type);
        offset += size;
        if (kind === "file" && (typeof name !== "string" || !Number.isFinite(lastModified))) throw malformed();
        values[index] = kind === "buffer" ? await chunk.arrayBuffer()
          : kind === "file" ? new File([chunk], name, { type, lastModified }) : chunk;
        break;
      }
      default: throw malformed();
    }
  }
  if (offset !== file.size) throw malformed();
  for (const [index, [kind, type, ref, byteOffset, length]] of nodes.entries()) {
    if (kind !== "view") continue;
    const View = viewTypes.get(type), buffer = read(ref);
    if (!View || !(buffer instanceof ArrayBuffer) || !Number.isSafeInteger(byteOffset) || byteOffset < 0
      || !Number.isSafeInteger(length) || length < 0) throw malformed();
    values[index] = new View(buffer, byteOffset, length);
  }
  for (const [index, [kind, data, arrayData]] of nodes.entries()) {
    const value = values[index];
    if (kind === "object" || kind === "array") {
      for (const [key, item] of (kind === "array" ? arrayData : data)) {
        if (typeof key !== "string" || Object.hasOwn(value, key)) throw malformed();
        Object.defineProperty(value, key, { value: read(item), enumerable: true, writable: true, configurable: true });
      }
      if (kind === "array" && value.length !== data) throw malformed();
    } else if (kind === "map") {
      for (const [key, item] of data) value.set(read(key), read(item));
    } else if (kind === "set") {
      for (const item of data) value.add(read(item));
    }
  }
  return checkedEntries(read(root));
}
