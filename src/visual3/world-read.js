// Appearance-side world reads (Gate B GB-ACCESS-2 / GB-WINDOW-2).
//
// Drawing, autotile and atmosphere sampling never generate. When given the
// current map view, they read the stream phase's ensured snapshot first, so an
// LRU eviction during a large bounded window cannot turn materialized cells
// into appearance fallbacks. Outside that snapshot they retain resident-only
// peek behavior.
//
// The legacy branch below only serves foreign world-like objects that expose the
// generating read and nothing else (test stubs, importers).  Every world created
// by this code base exposes the peek class, so no runtime read phase reaches it;
// the static call-site audit lists it as a compat adapter with its reason.

import { fragmentIndex } from "../worldgen3/map-fragment.js";
import { snapshotCollisionAt, snapshotCoversBounds, snapshotFragmentAt } from "../worldgen3/world-snapshot.js";
import { snapshotTileAt } from "../worldgen3/world-map.js";

function worldMapView(source) {
  return source?.worldMap && typeof source.worldMap === "object" ? source : null;
}

function countSnapshotRead(view, field) {
  const phase = view?.readPhase;
  if (phase) phase[field] = (phase[field] || 0) + 1;
}

export function readSnapshotMatchesWindow(snapshot, previousWindow, requestedWindow) {
  if (!snapshot || !previousWindow || !requestedWindow) return false;
  return previousWindow.x === requestedWindow.x
    && previousWindow.y === requestedWindow.y
    && previousWindow.width === requestedWindow.width
    && previousWindow.height === requestedWindow.height
    && snapshotCoversBounds(snapshot, requestedWindow);
}

// Return the backing fragment and cell slot without materializing another region.
export function residentFragmentCell(source, x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
  const view = worldMapView(source);
  const world = view?.worldMap || source;
  let fragment = snapshotFragmentAt(view?.readSnapshot, x, y);
  if (!fragment && world?.mode === "fixed") fragment = world.fragment;
  if (!fragment && world?.mode === "chunked" && world.chunks instanceof Map) {
    const size = Number(world.chunkSize);
    if (Number.isSafeInteger(size) && size > 0) fragment = world.chunks.get(`${Math.floor(x / size)},${Math.floor(y / size)}`);
  }
  const index = fragment?.bounds ? fragmentIndex(fragment, x, y) : -1;
  return index >= 0 ? { fragment, index } : null;
}

export function peekWorldTile(world, x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
  const view = worldMapView(world);
  const source = view?.worldMap || world;
  if (view?.readSnapshot) {
    const tile = snapshotTileAt(view.readSnapshot, x, y);
    if (tile) {
      countSnapshotRead(view, "snapshotTileReads");
      return tile;
    }
  }
  if (typeof source?.peekTileAt === "function") return source.peekTileAt(x, y) || null;
  // Read-only boundary (GI-READ-01): never call a generating compat read.
  // Only foreign fixed-like worlds without chunk machinery may use tileAt.
  const hasChunkMachinery = source && (typeof source.getChunk === "function" || typeof source.ensureRegion === "function" || typeof source.ensureChunk === "function" || source.chunks instanceof Map);
  if (hasChunkMachinery) return null;
  return typeof source?.tileAt === "function" ? source.tileAt(x, y) || null : null;
}

export function peekWorldCollision(world, x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
  const view = worldMapView(world);
  const source = view?.worldMap || world;
  if (view?.readSnapshot) {
    const collision = snapshotCollisionAt(view.readSnapshot, x, y);
    if (collision !== null) {
      countSnapshotRead(view, "snapshotCollisionReads");
      return collision;
    }
  }
  return typeof source?.peekCollisionAt === "function" ? source.peekCollisionAt(x, y) : null;
}
