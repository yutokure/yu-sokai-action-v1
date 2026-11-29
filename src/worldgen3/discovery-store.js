// Discovery history for chunked worlds (Gate B / GB-DISC-1..4).
//
// The history is monotone for the lifetime of the world: once a cell is marked
// discovered it answers discovered forever, regardless of residency, travel
// distance or cache pressure.  Reads never create, modify or remove a record.
//
// Cost model (GB-DISC-2 option (b)): one bit per discovered cell
// (ceil(chunkSize^2 / 8) bytes per discovered chunk) plus one index entry per
// discovered chunk.  The previous representation kept one byte per discovered
// cell plus a per-chunk Map entry, i.e. eight times the cell cost for the same
// history.  Nothing is demoted and nothing is spilled here, so `demotions` and
// `spills` are reported as zero; they exist so a future durable store is
// visible to the audits instead of being indistinguishable from "not measured".
//
// Access is synchronous and allocation bounded: a cell query performs two
// numeric Map lookups and a bit read, with no per-call key string and no I/O.

import { WORLD_ACCESS_LIMITS } from "./world-access-limits.js";

export const DISCOVERY_STATE = Object.freeze({
  DISCOVERED: "discovered",
  UNDISCOVERED: "undiscovered",
  // The cell's history exists but is not synchronously available (only possible
  // with an attached durable store).  It is never reported as "undiscovered".
  UNAVAILABLE: "unavailable"
});

function requireChunkSize(chunkSize) {
  const size = Number(chunkSize);
  if (!WORLD_ACCESS_LIMITS.chunkSizes.includes(size)) throw new Error("chunkSizeは16・32・64です");
  return size;
}

function requireSafeInteger(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error(`${label}は安全な整数が必要です: ${String(value)}`);
  return number;
}

// One chunk of discovery history: a packed bit per cell plus the count of set
// cells.  The record owns its own bytes, so a demoted/spilled future
// representation could replace it without changing the query contract.
export class DiscoveryChunkRecord {
  constructor(chunkX, chunkY, cellCount) {
    this.chunkX = chunkX;
    this.chunkY = chunkY;
    this.cellCount = cellCount;
    this.bytes = new Uint8Array(Math.ceil(cellCount / 8));
    this.setCount = 0;
  }

  isSet(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.cellCount) return false;
    return (this.bytes[index >> 3] & 1 << (index & 7)) !== 0;
  }

  set(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.cellCount) return false;
    const byte = index >> 3;
    const bit = 1 << (index & 7);
    if (this.bytes[byte] & bit) return false;
    this.bytes[byte] |= bit;
    this.setCount += 1;
    return true;
  }
}

export class ChunkDiscoveryStore {
  constructor({ chunkSize, durable = null } = {}) {
    this.chunkSize = requireChunkSize(chunkSize);
    this.cellCount = this.chunkSize * this.chunkSize;
    // chunkX -> chunkY -> record.  Two integer-keyed lookups, no key string.
    this.chunks = new Map();
    this.durable = durable || null;
    this.revision = 0;
    this.historyCells = 0;
    this.records = 0;
  }

  get chunkCount() {
    return this.records;
  }

  get bytesPerChunk() {
    return Math.ceil(this.cellCount / 8);
  }

  chunkRecord(chunkX, chunkY) {
    if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)) return null;
    const column = this.chunks.get(chunkX);
    return column ? column.get(chunkY) || null : null;
  }

  localIndexFor(x, y) {
    const chunkX = Math.floor(x / this.chunkSize);
    const chunkY = Math.floor(y / this.chunkSize);
    return {
      chunkX,
      chunkY,
      local: (y - chunkY * this.chunkSize) * this.chunkSize + (x - chunkX * this.chunkSize)
    };
  }

  // Write path.  Creates the record on first use and is idempotent.
  markDiscovered(x, y) {
    const cellX = requireSafeInteger(x, "x");
    const cellY = requireSafeInteger(y, "y");
    const { chunkX, chunkY, local } = this.localIndexFor(cellX, cellY);
    let column = this.chunks.get(chunkX);
    if (!column) {
      column = new Map();
      this.chunks.set(chunkX, column);
    }
    let record = column.get(chunkY);
    if (!record) {
      record = new DiscoveryChunkRecord(chunkX, chunkY, this.cellCount);
      column.set(chunkY, record);
      this.records += 1;
    }
    if (!record.set(local)) return false;
    this.historyCells += 1;
    this.revision += 1;
    return true;
  }

  // Read path.  Never creates a record.
  isDiscovered(x, y) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return false;
    const { chunkX, chunkY, local } = this.localIndexFor(x, y);
    return Boolean(this.chunkRecord(chunkX, chunkY)?.isSet(local));
  }

  // Read path with the explicit not-available state of GB-DISC-3.
  state(x, y) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return DISCOVERY_STATE.UNDISCOVERED;
    const { chunkX, chunkY, local } = this.localIndexFor(x, y);
    const record = this.chunkRecord(chunkX, chunkY);
    if (record) return record.isSet(local) ? DISCOVERY_STATE.DISCOVERED : DISCOVERY_STATE.UNDISCOVERED;
    return this.durable ? DISCOVERY_STATE.UNAVAILABLE : DISCOVERY_STATE.UNDISCOVERED;
  }

  // Enumeration stays synchronous and iterator based; the callback receives
  // numeric chunk coordinates so consumers never have to parse a key string.
  forEachRecord(callback) {
    for (const [chunkX, column] of this.chunks) {
      for (const [chunkY, record] of column) if (callback(chunkX, chunkY, record) === false) return false;
    }
    return true;
  }

  forEachRecordInRange(minChunkX, maxChunkX, minChunkY, maxChunkY, callback) {
    if (![minChunkX, maxChunkX, minChunkY, maxChunkY].every(Number.isSafeInteger)) return false;
    for (const [chunkX, column] of this.chunks) {
      if (chunkX < minChunkX || chunkX > maxChunkX) continue;
      for (const [chunkY, record] of column) {
        if (chunkY < minChunkY || chunkY > maxChunkY) continue;
        if (callback(chunkX, chunkY, record) === false) return false;
      }
    }
    return true;
  }

  stats() {
    const model = WORLD_ACCESS_LIMITS.discovery;
    return Object.freeze({
      chunkSize: this.chunkSize,
      chunks: this.records,
      historyCells: this.historyCells,
      residentBytes: this.records * this.bytesPerChunk,
      indexEntries: this.records,
      bytesPerChunk: this.bytesPerChunk,
      bitsPerCell: this.cellCount ? this.bytesPerChunk * 8 / this.cellCount : 0,
      declaredBitsPerCellTarget: model.bitsPerCell,
      declaredIndexOverheadBytesPerChunk: model.indexOverheadBytesPerChunk,
      demotions: 0,
      spills: 0,
      durable: Boolean(this.durable),
      revision: this.revision
    });
  }
}
