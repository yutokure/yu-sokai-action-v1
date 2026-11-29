import { seedFromBlockSelection } from "./mods.js";
import { playerLabel } from "./ui-display-names.js";
import { t } from "./localization/index.js";
import "./localization/ja-blockdim.js";

const SLOTS = [
  ["dimensions", "dimensionIndex", "dimensionId"],
  ["blocks1", "block1Index", "block1Id"],
  ["blocks2", "block2Index", "block2Id"],
  ["blocks3", "block3Index", "block3Id"]
];
const LIMITS = Object.freeze({ history: 200, bookmarks: 100 });

function validNested(nested) {
  return Number.isInteger(nested) && nested >= 1 && nested <= 99_999_999;
}

function nonemptyId(id) {
  return typeof id === "string" && id.trim().length > 0;
}

function validSource(source) {
  return source === null || nonemptyId(source);
}

function validSources(sources) {
  return Array.isArray(sources) && sources.length === SLOTS.length && SLOTS.every((_, i) => validSource(sources[i]));
}

// The catalog's addonId identifies the provider. The source string identifies
// the loader (e.g. legacy-v1) and is shared by many unrelated addons.
export function blockDimSourceId(entry) {
  if (!entry) return undefined;
  if (nonemptyId(entry.addonId)) return entry.addonId;
  if (entry.addonId == null && (entry.source === "builtin" || (entry.addonId === null && entry.source == null))) return null;
  return undefined;
}

// getBlockCatalog emits base:<slot>:<key> for standard entries and
// registerDungeonAddon emits <addonId>:<slot>:<key> for MODs. Custom base IDs
// can collide with either. A source-less save needs both an unambiguous ID in
// this catalog and a provider encoded in that ID matching the actual entry.
function matchesLegacyNamespace(entry, provider) {
  if (!SLOTS.some(([slot]) => slot === entry.slot) || !nonemptyId(entry.key)) return false;
  const marker = `:${entry.slot}:`;
  const boundary = entry.id.indexOf(marker);
  if (boundary <= 0 || boundary !== entry.id.lastIndexOf(marker) || entry.id.endsWith(marker)) return false;
  const prefix = entry.id.slice(0, boundary);
  const key = entry.id.slice(boundary + marker.length);
  if (prefix === "base") return provider === null && entry.key === key;
  if (prefix !== provider) return false;
  if (entry.key === key) return true;
  // Duplicate keys within one addon receive :2, :3, ... from its registrar.
  const suffix = key.slice(entry.key.length + 1);
  return key.startsWith(`${entry.key}:`) && /^[1-9]\d*$/.test(suffix) && Number(suffix) >= 2;
}

export function resolveBlockDimIndex(entries, id, sourceId) {
  if (!Array.isArray(entries) || !nonemptyId(id) || (sourceId !== undefined && !validSource(sourceId))) return -1;
  let match = -1;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry?.id !== id) continue;
    const provider = blockDimSourceId(entry);
    if (sourceId === undefined) {
      if (!matchesLegacyNamespace(entry, provider)) return -1;
    } else if (provider !== sourceId) continue;
    if (match !== -1) return -1;
    match = i;
  }
  return match;
}

function validSelection(record) {
  return validNested(record?.nested) && SLOTS.every(([, , field]) => nonemptyId(record[field]));
}

function recordKey(record) {
  // An unqualified legacy row may match different providers in different
  // installations. Only complete identities can safely supersede one another.
  if (!validSelection(record) || !validSources(record.sourceIds)) return null;
  return JSON.stringify([record.nested, ...SLOTS.map(([, , field], i) => [record[field], record.sourceIds[i]])]);
}

export function makeBlockDimRecord(catalog, selection, spec, seed) {
  if (!spec || !validNested(selection?.nested)) return null;
  const entries = SLOTS.map(([slot, index]) => catalog?.[slot]?.[selection[index]]);
  const sourceIds = entries.map(blockDimSourceId);
  if (!validSources(sourceIds) || SLOTS.some(([slot, key], i) =>
    resolveBlockDimIndex(catalog[slot], entries[i].id, sourceIds[i]) !== selection[key])) return null;
  const ids = Object.fromEntries(SLOTS.map(([, , field], i) => [field, entries[i].id]));
  return {
    nested: selection.nested,
    ...ids,
    sourceIds,
    seed: seed ?? seedFromBlockSelection(...entries.map(entry => entry.seedKey || entry.key || entry.id)),
    level: spec.level,
    type: spec.type,
    depth: spec.depth,
    labels: entries.map(entry => playerLabel(entry.displayName, entry.name, entry.nameJa, entry.id))
  };
}

export function readBlockDimRecords(value, kind) {
  const limit = LIMITS[kind];
  if (typeof limit !== "number") throw new TypeError(`Unknown BlockDim record list: ${kind}`);
  const result = [];
  const seen = new Set();
  for (const record of Array.isArray(value) ? value : []) {
    // Keep unknown legacy rows and records for removed mods available for display/export.
    const key = recordKey(record);
    if (key !== null && seen.has(key)) continue;
    if (key !== null) seen.add(key);
    result.push(record);
    if (result.length === limit) break;
  }
  return result;
}

export function addBlockDimRecord(value, record, kind) {
  const rows = Array.isArray(value) ? value : [];
  return readBlockDimRecords(recordKey(record) === null ? rows : [record, ...rows], kind);
}

export function resolveBlockDimRecord(catalog, record) {
  if (!validSelection(record)) return { ok: false, reason: t("blockdim.records.legacy-unavailable") };
  if (Object.hasOwn(record, "sourceIds") && !validSources(record.sourceIds)) {
    return { ok: false, reason: t("blockdim.records.invalid-mod") };
  }
  const selection = { nested: record.nested };
  for (const [i, [slot, index, field]] of SLOTS.entries()) {
    const source = record.sourceIds?.[i];
    const position = resolveBlockDimIndex(catalog?.[slot], record[field], source);
    if (position < 0) {
      const label = playerLabel(record.labels?.[i], record[field]);
      const provider = source === undefined ? t("blockdim.records.unknown-source")
        : source === null ? t("blockdim.records.standard-source") : t("blockdim.records.mod-source", { source });
      return { ok: false, reason: t("blockdim.records.unavailable", { label, provider }) };
    }
    selection[index] = position;
  }
  return { ok: true, selection };
}
