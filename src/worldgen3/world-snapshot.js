// Snapshot contract for the WorldMap access API (Gate B, Design Contract section 6).
//
// The ensure step returns exactly one of two documented shapes:
//   - a MapFragment (fixed worlds: the whole world is already one fragment), or
//   - a frozen array of chunk fragments in row-major order (chunkY then chunkX),
//     carrying a non-enumerable `chunkGrid` descriptor
//     ({ chunkX, chunkY, columns, rows, chunkSize }).
//
// Every read-only resolution goes through this module so no consumer has to
// guess which shape it received, and so "the snapshot does not cover the
// requested domain" is a single, explicit answer instead of a partial result.

import { fragmentCollision, fragmentIndex } from "./map-fragment.js";

export function createChunkSnapshot(fragments, { chunkX, chunkY, columns, rows, chunkSize }) {
  Object.defineProperty(fragments, "chunkGrid", {
    value: Object.freeze({ chunkX, chunkY, columns, rows, chunkSize }),
    enumerable: false,
    writable: false,
    configurable: false
  });
  return Object.freeze(fragments);
}

export function snapshotChunkGrid(snapshot) {
  if (!Array.isArray(snapshot)) return null;
  const grid = snapshot.chunkGrid;
  if (!grid || !Number.isInteger(grid.columns) || !Number.isInteger(grid.rows) || !Number.isInteger(grid.chunkSize)) return null;
  return grid;
}

function fragmentContainsCell(fragment, x, y) {
  return Boolean(fragment) && fragmentIndex(fragment, x, y) >= 0;
}

function chunkCoordinatesFor(x, y, chunkSize) {
  return { chunkX: Math.floor(x / chunkSize), chunkY: Math.floor(y / chunkSize) };
}

export function snapshotFragmentAt(snapshot, x, y) {
  if (!snapshot) return null;
  if (Array.isArray(snapshot)) {
    const grid = snapshotChunkGrid(snapshot);
    if (!grid) return null;
    const { chunkX, chunkY } = chunkCoordinatesFor(x, y, grid.chunkSize);
    const column = chunkX - grid.chunkX;
    const row = chunkY - grid.chunkY;
    if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) return null;
    const fragment = snapshot[row * grid.columns + column];
    return fragmentContainsCell(fragment, x, y) ? fragment : null;
  }
  return fragmentContainsCell(snapshot, x, y) ? snapshot : null;
}

export function snapshotCollisionAt(snapshot, x, y) {
  const fragment = snapshotFragmentAt(snapshot, x, y);
  return fragment ? fragmentCollision(fragment, x, y) : null;
}

// Truth reads fail explicitly instead of reading an unresolved cell as world
// content (GB-ACCESS-3, Gate C C-CONN-3).
export function snapshotRequiredCollision(snapshot, x, y) {
  const collision = snapshotCollisionAt(snapshot, x, y);
  if (collision === null) throw new Error(`snapshotがセルを解決できません: ${x},${y}`);
  return collision;
}

export function snapshotCoversBounds(snapshot, bounds) {
  if (!snapshot) return false;
  const maxX = bounds.x + bounds.width - 1;
  const maxY = bounds.y + bounds.height - 1;
  if (Array.isArray(snapshot)) {
    const grid = snapshotChunkGrid(snapshot);
    if (!grid) return false;
    const first = chunkCoordinatesFor(bounds.x, bounds.y, grid.chunkSize);
    const last = chunkCoordinatesFor(maxX, maxY, grid.chunkSize);
    return first.chunkX >= grid.chunkX && last.chunkX < grid.chunkX + grid.columns
      && first.chunkY >= grid.chunkY && last.chunkY < grid.chunkY + grid.rows;
  }
  return fragmentContainsCell(snapshot, bounds.x, bounds.y) && fragmentContainsCell(snapshot, maxX, maxY);
}

// The fragments of a snapshot that intersect the requested bounds, in the
// snapshot's own order.  Used by candidate rows and grid materialization so a
// snapshot read never has to search the whole snapshot per cell.
export function snapshotCoveringFragments(snapshot, bounds) {
  if (!snapshot) return [];
  if (!Array.isArray(snapshot)) return fragmentContainsCell(snapshot, bounds.x, bounds.y) ? [snapshot] : [];
  const grid = snapshotChunkGrid(snapshot);
  if (!grid) return [];
  const first = chunkCoordinatesFor(bounds.x, bounds.y, grid.chunkSize);
  const last = chunkCoordinatesFor(bounds.x + bounds.width - 1, bounds.y + bounds.height - 1, grid.chunkSize);
  const minColumn = Math.max(0, first.chunkX - grid.chunkX);
  const maxColumn = Math.min(grid.columns - 1, last.chunkX - grid.chunkX);
  const minRow = Math.max(0, first.chunkY - grid.chunkY);
  const maxRow = Math.min(grid.rows - 1, last.chunkY - grid.chunkY);
  const fragments = [];
  for (let row = minRow; row <= maxRow; row++) {
    for (let column = minColumn; column <= maxColumn; column++) {
      const fragment = snapshot[row * grid.columns + column];
      if (fragment) fragments.push(fragment);
    }
  }
  return fragments;
}
