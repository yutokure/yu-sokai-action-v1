import { FRAGMENT_OPERATIONS } from "../mods3/constants.js";
import { BINDING_LIMITS, normalizeBindingTable, stableBindingKey } from "../core-visuals/bindings.js";
import { stableStringify } from "../core-visuals/appearance.js";
import { neutralTerrainAsset } from "../core-visuals/neutral-assets.js";

// Gate A composition accounting.  These counters are observations for the
// MapFragment algebra tests and for the Gate M cross-system performance audit;
// they never influence fragment content.
const compositionMetrics = { fragmentCopies: 0, typedArrayCopies: 0, canonicalMetadataKeys: 0, metadataIndexRebuilds: 0 };

export function fragmentCompositionMetrics() {
  return Object.freeze({ ...compositionMetrics });
}

export function resetFragmentCompositionMetrics() {
  for (const key of Object.keys(compositionMetrics)) compositionMetrics[key] = 0;
}

const CELL_ARRAY_FIELDS = Object.freeze([
  "floorMask", "wallMask", "biomeMap", "floorMaterialMap", "wallMaterialMap",
  "objectMap", "decorationMap", "objectCollisionMask", "protectedRouteMask"
]);

// Per-cell selection produced by the operation predicate.  Exactly one predicate
// decides both the collision effect and the applied content (MF-PREDICATE-1).
const SELECT_NONE = 0;
const SELECT_FLOOR = 1;
const SELECT_WALL = 2;
const SELECT_MERGE = 3;
const SELECT_RECORD_KEEP = 4;

// Operations that merge the source global metadata M2 (MF-METADATA-1).
const ADDITIVE_OPERATIONS = Object.freeze(["base", "replace", "overlay", "visual", "carve", "fill", "union", "decorate"]);

function boundsOf(value) {
  const bounds = value?.bounds || value;
  const normalized = {
    x: Math.floor(Number(bounds?.x) || 0),
    y: Math.floor(Number(bounds?.y) || 0),
    width: Math.floor(Number(bounds?.width) || 0),
    height: Math.floor(Number(bounds?.height) || 0)
  };
  if (normalized.width < 1 || normalized.height < 1) throw new Error("MapFragment boundsは正の幅と高さが必要です");
  if (normalized.width * normalized.height > 1_048_576) throw new Error("MapFragmentは1,048,576セル以下にしてください");
  return Object.freeze(normalized);
}

function typed(source, Type, size) {
  if (source === undefined || source === null) return new Type(size);
  if (source.length !== size) throw new Error("MapFragment配列長がboundsと一致しません");
  compositionMetrics.typedArrayCopies += 1;
  return source instanceof Type ? source.slice() : new Type(source);
}

export function createMapFragment(bounds, source = {}) {
  const normalized = boundsOf(bounds);
  const size = normalized.width * normalized.height;
  compositionMetrics.fragmentCopies += 1;
  return {
    bounds: normalized,
    floorMask: typed(source.floorMask, Uint8Array, size),
    wallMask: typed(source.wallMask, Uint8Array, size),
    biomeMap: typed(source.biomeMap, Uint16Array, size),
    floorMaterialMap: typed(source.floorMaterialMap, Uint16Array, size),
    wallMaterialMap: typed(source.wallMaterialMap, Uint16Array, size),
    objectMap: typed(source.objectMap, Uint16Array, size),
    decorationMap: typed(source.decorationMap, Uint16Array, size),
    objectCollisionMask: typed(source.objectCollisionMask, Uint8Array, size),
    protectedRouteMask: typed(source.protectedRouteMask, Uint8Array, size),
    floorBindings: Array.isArray(source.floorBindings) ? source.floorBindings.slice() : [],
    wallBindings: Array.isArray(source.wallBindings) ? source.wallBindings.slice() : [],
    objectBindings: Array.isArray(source.objectBindings) ? source.objectBindings.slice() : [null],
    decorationBindings: Array.isArray(source.decorationBindings) ? source.decorationBindings.slice() : [null],
    decorationCandidates: Array.isArray(source.decorationCandidates) ? source.decorationCandidates.map(value => ({ ...value })) : [],
    backgroundHints: Array.isArray(source.backgroundHints) ? [...source.backgroundHints] : [],
    visualTags: new Set(source.visualTags || []),
    ...(source.compatibility ? { compatibility: { ...source.compatibility } } : {})
  };
}

export function fragmentIndex(fragment, worldX, worldY) {
  const x = Math.floor(worldX) - fragment.bounds.x;
  const y = Math.floor(worldY) - fragment.bounds.y;
  if (x < 0 || y < 0 || x >= fragment.bounds.width || y >= fragment.bounds.height) return -1;
  return y * fragment.bounds.width + x;
}

export function fragmentCollision(fragment, worldX, worldY) {
  const index = fragmentIndex(fragment, worldX, worldY);
  if (index < 0) return null;
  if (fragment.floorMask[index] && fragment.wallMask[index]) throw new Error("MapFragmentの床・壁が競合しています: " + worldX + "," + worldY);
  if (fragment.objectCollisionMask[index]) return 1;
  if (fragment.floorMask[index]) return 0;
  if (fragment.wallMask[index]) return 1;
  return null;
}

export function setFragmentCollision(fragment, worldX, worldY, collision) {
  const index = fragmentIndex(fragment, worldX, worldY);
  if (index < 0) return false;
  fragment.floorMask[index] = collision === 0 ? 1 : 0;
  fragment.wallMask[index] = collision === 1 ? 1 : 0;
  return true;
}

// ---------------------------------------------------------------------------
// Declared content predicate (MF-CLAIM-1 / MF-PREDICATE-1)
// ---------------------------------------------------------------------------

function declaresTerrain(fragment, index) {
  return Boolean(fragment.floorMask[index] || fragment.wallMask[index]);
}

// Design contract section 5.1 item 1 takes a terrain material from the source only
// where the wall came from the source, which is exactly a source wall claim at that
// cell.  A subtract operand selects the target floor cells it converts to wall, so it
// never claims a wall there, and its wallMaterialMap slot must not resolve through the
// operand table: the slot holds 0 on a floor cell, but index 0 is a legal floor/wall
// binding (section 4.3, legacy adapter / terrain modifier / mod binding shapes), so
// resolving it would donate operand content the removal never applied (MF-BINDING-1).
// The apply pass and the capacity preflight share this one predicate: once they
// disagree the preflight stops being a superset of the imports the apply pass
// performs, and a cell write can fail half-way through (MF-FAIL-1).
function declaresWall(fragment, index) {
  return index >= 0 && Boolean(fragment.wallMask[index]);
}

function declaresAppearance(fragment, index) {
  return Boolean(fragment.floorMaterialMap[index] || fragment.wallMaterialMap[index]);
}

function declaresObject(fragment, index) {
  return Boolean(fragment.objectMap[index] || fragment.objectCollisionMask[index]);
}

function declaresDecoration(fragment, index) {
  return Boolean(fragment.decorationMap[index]);
}

function declaresRoute(fragment, index) {
  return Boolean(fragment.protectedRouteMask[index]);
}

function declaresCell(fragment, index) {
  return declaresTerrain(fragment, index) || declaresAppearance(fragment, index) || declaresObject(fragment, index)
    || declaresDecoration(fragment, index) || declaresRoute(fragment, index);
}

// ---------------------------------------------------------------------------
// Binding namespace (MF-BINDING-1 / MF-MATERIAL-1)
// ---------------------------------------------------------------------------

function countDeclared(table) {
  if (!Array.isArray(table)) return 0;
  let count = 0;
  for (let index = 0; index < table.length; index++) if (table[index]) count += 1;
  return count;
}

// A fragment owns its terrain materials as soon as it declares a floor or wall
// binding of its own.  A fragment that declares no terrain binding at all keeps
// its numeric material indices untouched: those indices are owned by an external
// material namespace (Legacy numeric material set / scene material set), and
// injecting Core neutral bindings there would silently replace that appearance.
function fragmentOwnsTerrainMaterials(fragment) {
  return countDeclared(fragment.floorBindings) + countDeclared(fragment.wallBindings) > 0;
}

function freeBindingSlots(table, limit) {
  let free = 0;
  for (let index = table.length; index < limit; index++) if (!table[index]) free += 1;
  return free;
}

// Fast, sound over-approximation: appends consume the free index slots of a table
// in increasing order, so when every declared source binding fits, every subset of
// them fits as well.  An operation that imports nothing therefore never needs the
// per-cell scan below (MF-PERF-1).
function allDeclaredBindingsFit(target, source) {
  for (const kind of ["floor", "wall", "object", "decoration"]) {
    const targetTable = target[kind + "Bindings"];
    const sourceTable = source[kind + "Bindings"];
    const limit = BINDING_LIMITS[kind];
    if (targetTable.length > limit) throw new Error(kind + " binding merge exceeds " + limit);
    const keys = new Set();
    for (let index = 0; index < targetTable.length; index++) if (targetTable[index]) keys.add(stableBindingKey(kind, targetTable[index]));
    // createBindingNamespace.append() allocates from the current array length,
    // so declaration count is insufficient for sparse tables with a high last
    // index.  Simulate that exact index-space allocation before any cell write.
    let nextIndex = targetTable.length;
    for (let index = 0; index < sourceTable.length; index++) {
      const binding = sourceTable[index];
      if (!binding) continue;
      const key = stableBindingKey(kind, binding);
      if (keys.has(key)) continue;
      keys.add(key);
      while (nextIndex < limit && targetTable[nextIndex]) nextIndex += 1;
      if (nextIndex >= limit) return false;
      nextIndex += 1;
    }
  }
  return true;
}

// One table's remaining index space, simulating exactly what
// createBindingNamespace.append() allocates.
function bindingReservation(target, kind, resolves) {
  const table = target[kind + "Bindings"];
  const limit = BINDING_LIMITS[kind];
  const keys = new Set();
  for (let index = 0; index < table.length; index++) if (table[index]) keys.add(stableBindingKey(kind, table[index]));
  let nextIndex = table.length;
  return {
    // A source reference without a declared source binding is not imported: the
    // apply pass resolves it from the target table instead (material already
    // applied, lowest declared binding, explicit neutral registration).
    importReference(sourceTable, sourceIndex) {
      const binding = sourceTable ? sourceTable[sourceIndex] : null;
      if (!binding) {
        if (resolves) resolves[kind] = true;
        return;
      }
      const key = stableBindingKey(kind, binding);
      if (keys.has(key)) return;
      while (nextIndex < limit && table[nextIndex]) nextIndex += 1;
      if (nextIndex >= limit) throw new Error(kind + " binding merge exceeds " + limit);
      keys.add(key);
      nextIndex += 1;
    }
  };
}

// Effect-aware preflight for the case where the source declares more bindings
// than the target table can hold.  Only bindings an applied cell can reference
// are reserved, so a zero-effect or partially applying operation never fails on a
// declared source binding that no selected cell imports (MF-CLAIM-1, MF-NOOP-1,
// MF-BINDING-1).  The reserved set is a superset of the imports the apply pass
// performs, so a passing preflight still guarantees that no cell write can fail
// half-way through (MF-FAIL-1).
function reserveBindingImports(target, source, operation, region, { targetReset = false } = {}) {
  // decorate is metadata-only: it applies no cell and imports no binding.
  if (operation === "decorate") return;
  const resolves = { floor: false, wall: false };
  const floor = bindingReservation(target, "floor", resolves);
  const wall = bindingReservation(target, "wall", resolves);
  const object = bindingReservation(target, "object", null);
  const decoration = bindingReservation(target, "decoration", null);

  // The groups a record application reads for the terrain it produces; mirrors
  // applyFloorRecord, applyWallRecord and mergeDeclaredGroups.
  function reserveFloorRecord(sourceIndex) {
    floor.importReference(source.floorBindings, source.floorMaterialMap[sourceIndex]);
    object.importReference(source.objectBindings, source.objectMap[sourceIndex]);
    decoration.importReference(source.decorationBindings, source.decorationMap[sourceIndex]);
  }
  function reserveWallRecord(sourceIndex, sourceWallMaterial) {
    if (sourceWallMaterial) wall.importReference(source.wallBindings, source.wallMaterialMap[sourceIndex]);
  }
  function reserveSelection(targetIndex, sourceIndex, selection) {
    if (selection === SELECT_FLOOR) { reserveFloorRecord(sourceIndex); return; }
    // The wall record imports the operand wall material only where the operand claims
    // the wall (5.1 item 1): subtract wallifies with the target own material.
    if (selection === SELECT_WALL) { reserveWallRecord(sourceIndex, declaresWall(source, sourceIndex)); return; }
    const terrain = targetReset ? 0 : target.floorMask[targetIndex] ? 1 : target.wallMask[targetIndex] ? 2 : 0;
    if (terrain === 1) reserveFloorRecord(sourceIndex);
    // mergeDeclaredGroups() remaps the operand material for a wall target cell without
    // a terrain claim of its own, so that branch reserves unconditionally.
    else if (terrain === 2) reserveWallRecord(sourceIndex, true);
  }

  if (operation === "intersect") {
    // Mirrors the intersect loop: only the wall material the source declares at a
    // wallified cell is imported (precedence 5.1).
    const { x, y, width, height } = target.bounds;
    for (let worldY = y; worldY < y + height; worldY++) {
      for (let worldX = x; worldX < x + width; worldX++) {
        const targetIndex = fragmentIndex(target, worldX, worldY);
        if (!target.floorMask[targetIndex]) continue;
        const sourceIndex = fragmentIndex(source, worldX, worldY);
        if (sourceIndex < 0 || source.floorMask[sourceIndex]) continue;
        reserveWallRecord(sourceIndex, Boolean(source.wallMask[sourceIndex]));
      }
    }
  } else {
    for (let worldY = region.minY; worldY < region.maxY; worldY++) {
      for (let worldX = region.minX; worldX < region.maxX; worldX++) {
        const targetIndex = fragmentIndex(target, worldX, worldY);
        const sourceIndex = fragmentIndex(source, worldX, worldY);
        const selection = selectCell(operation, target, targetIndex, source, sourceIndex);
        if (selection === SELECT_NONE) continue;
        reserveSelection(targetIndex, sourceIndex, selection);
      }
    }
  }

  // A terrain cell without a declared source material is resolved through the
  // target table, which may register one explicit neutral binding per kind
  // (MF-MATERIAL-1).  That registration needs a slot of its own.
  for (const kind of ["floor", "wall"]) {
    if (!resolves[kind]) continue;
    const table = target[kind + "Bindings"];
    if (countDeclared(table) > 0) continue;
    if (!fragmentOwnsTerrainMaterials(target)) continue;
    if (freeBindingSlots(table, BINDING_LIMITS[kind]) === 0) throw new Error(kind + " binding merge exceeds " + BINDING_LIMITS[kind]);
  }
}

function planBindingCapacity(target, source, operation, region, options) {
  if (allDeclaredBindingsFit(target, source)) return;
  reserveBindingImports(target, source, operation, region, options);
}

// Translates source appearance references into the target namespace through the
// stable binding key.  Only bindings an applied cell actually references are
// imported, and an undeclared source index is never written into the target.
function createBindingNamespace(fragment, kind, sourceTable = null) {
  const targetTable = fragment[kind + "Bindings"];
  const resolved = new Map();
  let byKey = null;
  let lowestDeclared = -1;

  function keyIndex() {
    if (byKey) return byKey;
    byKey = new Map();
    for (let position = 0; position < targetTable.length; position++) {
      const binding = targetTable[position];
      if (binding) byKey.set(stableBindingKey(kind, binding), position);
    }
    return byKey;
  }

  function append(binding) {
    let position = targetTable.length;
    while (targetTable[position]) position += 1;
    if (position >= BINDING_LIMITS[kind]) throw new Error(kind + " binding merge exceeds " + BINDING_LIMITS[kind]);
    targetTable[position] = binding;
    return position;
  }

  return Object.freeze({
    declared(index) {
      return Boolean(targetTable[index]);
    },
    remap(sourceIndex) {
      const cached = resolved.get(sourceIndex);
      if (cached !== undefined) return cached;
      const binding = sourceTable?.[sourceIndex];
      let targetIndex = -1;
      if (binding) {
        const map = keyIndex();
        const key = stableBindingKey(kind, binding);
        targetIndex = map.get(key);
        if (targetIndex === undefined) {
          targetIndex = append(binding);
          map.set(key, targetIndex);
        }
      }
      resolved.set(sourceIndex, targetIndex);
      return targetIndex;
    },
    // Wall/floor material precedence (contract section 5.1): the material declared
    // at the cell, then the lowest declared binding of the kind, then an explicitly
    // declared neutral terrain binding.  Never a silent resolver neutral for a
    // fragment that owns terrain bindings.  Contract section 4.3 defines a material
    // reference as declared iff its binding table entry is truthy, and index 0 is an
    // ordinary binding index for floor and wall tables (the Legacy migration adapter
    // declares the profile base material there), so the cell own slot is tested
    // against the table rather than against its numeric value, and the lowest
    // declared search covers index 0 like any other index.
    resolveMaterial(prior) {
      if (prior >= 0 && targetTable[prior]) return prior;
      if (lowestDeclared >= 0 && targetTable[lowestDeclared]) return lowestDeclared;
      for (let position = 0; position < targetTable.length; position++) {
        if (targetTable[position]) { lowestDeclared = position; return position; }
      }
      if (!fragmentOwnsTerrainMaterials(fragment)) return prior;
      const neutralTable = normalizeBindingTable(kind, { 1: { asset: neutralTerrainAsset(kind) } });
      const binding = neutralTable[1];
      const map = keyIndex();
      const key = stableBindingKey(kind, binding);
      const existing = map.get(key);
      const position = existing === undefined ? append(binding) : existing;
      map.set(key, position);
      lowestDeclared = position;
      return position;
    }
  });
}

// ---------------------------------------------------------------------------
// Operation predicates (design contract section 5)
// ---------------------------------------------------------------------------

function selectCell(operation, target, targetIndex, source, sourceIndex) {
  const sourceFloor = source.floorMask[sourceIndex] ? 1 : 0;
  const sourceWall = source.wallMask[sourceIndex] ? 1 : 0;
  switch (operation) {
    case "carve":
      // Dig by source floor only: a source wall never changes collision or visuals.
      return sourceFloor ? SELECT_FLOOR : SELECT_NONE;
    case "fill":
      if (declaresTerrain(target, targetIndex)) return SELECT_NONE;
      if (!sourceFloor && !sourceWall) return SELECT_NONE;
      return sourceFloor ? SELECT_FLOOR : SELECT_WALL;
    case "union":
      if (sourceFloor) return SELECT_FLOOR;
      if (sourceWall && !declaresTerrain(target, targetIndex)) return SELECT_WALL;
      return SELECT_NONE;
    case "subtract":
      return sourceFloor ? SELECT_WALL : SELECT_NONE;
    case "visual":
      if (!declaresCell(source, sourceIndex)) return SELECT_NONE;
      if (!sourceFloor && !sourceWall) return SELECT_MERGE;
      if ((sourceFloor && target.floorMask[targetIndex]) || (sourceWall && target.wallMask[targetIndex])) return SELECT_RECORD_KEEP;
      return SELECT_NONE;
    default:
      // base / replace / overlay
      if (sourceFloor || sourceWall) return sourceFloor ? SELECT_FLOOR : SELECT_WALL;
      return declaresCell(source, sourceIndex) ? SELECT_MERGE : SELECT_NONE;
  }
}

// ---------------------------------------------------------------------------
// Cell application
// ---------------------------------------------------------------------------

function applyObjectRecord(target, targetIndex, source, sourceIndex, namespaces) {
  const sourceObject = source.objectMap[sourceIndex];
  const objectIndex = namespaces.object.remap(sourceObject);
  if (objectIndex >= 0) {
    target.objectMap[targetIndex] = objectIndex;
    target.objectCollisionMask[targetIndex] = source.objectCollisionMask[sourceIndex] ? 1 : 0;
    return;
  }
  target.objectMap[targetIndex] = 0;
  target.objectCollisionMask[targetIndex] = sourceObject ? 0 : (source.objectCollisionMask[sourceIndex] ? 1 : 0);
}

// MF-COHERENCE-1: a protected route is a passable corridor, so a route cell keeps
// no object collision.  Applied wherever a route claim or an object record can
// reach a floor cell, including finalize.
function clearRouteObjectCollision(target, targetIndex) {
  if (target.protectedRouteMask[targetIndex]) target.objectCollisionMask[targetIndex] = 0;
}

// Terrain material of a cell the operation applied (MF-BINDING-1 / MF-MATERIAL-1).
// A source reference whose binding the source declares is re-keyed into the target
// namespace through its stable binding key.  A source numeric slot without a declared
// binding is only transferable while both operands keep their terrain materials in
// the same external namespace (Legacy numeric material set / scene material set):
// there the slot itself is the appearance the resolver resolves, so an applied cell
// copies it instead of resolving through a local table neither fragment owns - which
// would keep the target prior and silently omit the declared visual effect
// (MF-NOOP-1).  Every other pair keeps the target own decision: the binding the cell
// already declares, the lowest declared binding, or one explicit neutral binding.
// The external case is decided once per operation, never per cell, because an
// external source declares no terrain binding at all: no write of the pass can turn
// the target fragment-owned while that holds, and a mixed pair never writes a raw
// source index into a fragment-owned namespace (MF-BINDING-1).
function terrainMaterialIndex(namespaces, kind, sourceMaterialIndex, prior) {
  const namespace = namespaces[kind];
  const remapped = namespace.remap(sourceMaterialIndex);
  if (remapped >= 0) return remapped;
  if (namespaces.externalTerrainSlots) return sourceMaterialIndex;
  return namespace.resolveMaterial(prior);
}

function applyFloorRecord(target, targetIndex, source, sourceIndex, namespaces, importRoute) {
  target.floorMask[targetIndex] = 1;
  target.wallMask[targetIndex] = 0;
  target.wallMaterialMap[targetIndex] = 0;
  target.floorMaterialMap[targetIndex] = terrainMaterialIndex(namespaces, "floor", source.floorMaterialMap[sourceIndex], target.floorMaterialMap[targetIndex]);
  applyObjectRecord(target, targetIndex, source, sourceIndex, namespaces);
  const decorationIndex = namespaces.decoration.remap(source.decorationMap[sourceIndex]);
  target.decorationMap[targetIndex] = decorationIndex >= 0 ? decorationIndex : 0;
  if (importRoute) target.protectedRouteMask[targetIndex] = source.protectedRouteMask[sourceIndex] ? 1 : 0;
  if (sourceIndex >= 0) target.biomeMap[targetIndex] = source.biomeMap[sourceIndex];
  clearRouteObjectCollision(target, targetIndex);
}

function applyWallRecord(target, targetIndex, source, sourceIndex, namespaces, { sourceWallMaterial, importBiome = true }) {
  target.floorMask[targetIndex] = 0;
  target.wallMask[targetIndex] = 1;
  target.floorMaterialMap[targetIndex] = 0;
  target.objectMap[targetIndex] = 0;
  target.objectCollisionMask[targetIndex] = 0;
  target.decorationMap[targetIndex] = 0;
  target.protectedRouteMask[targetIndex] = 0;
  // A removal operand claims no wall at the cell it wallifies, so its wall slot must
  // not be donated; only a wall the source itself claims transfers the source wall
  // material (MF-BINDING-1).
  const priorWallMaterial = target.wallMaterialMap[targetIndex];
  target.wallMaterialMap[targetIndex] = sourceWallMaterial
    ? terrainMaterialIndex(namespaces, "wall", source.wallMaterialMap[sourceIndex], priorWallMaterial)
    : namespaces.wall.resolveMaterial(priorWallMaterial);
  if (importBiome && sourceIndex >= 0) target.biomeMap[targetIndex] = source.biomeMap[sourceIndex];
}

// M mode: only the groups the source declares at that cell are merged, and only
// when the resulting terrain admits them.
function mergeDeclaredGroups(target, targetIndex, source, sourceIndex, namespaces, importRoute) {
  if (target.floorMask[targetIndex]) {
    const floorIndex = namespaces.floor.remap(source.floorMaterialMap[sourceIndex]);
    if (floorIndex >= 0) target.floorMaterialMap[targetIndex] = floorIndex;
    if (source.objectMap[sourceIndex]) applyObjectRecord(target, targetIndex, source, sourceIndex, namespaces);
    else if (source.objectCollisionMask[sourceIndex]) target.objectCollisionMask[targetIndex] = 1;
    const decorationIndex = namespaces.decoration.remap(source.decorationMap[sourceIndex]);
    if (decorationIndex >= 0) target.decorationMap[targetIndex] = decorationIndex;
    if (importRoute && source.protectedRouteMask[sourceIndex]) target.protectedRouteMask[targetIndex] = 1;
    clearRouteObjectCollision(target, targetIndex);
  } else if (target.wallMask[targetIndex]) {
    const wallIndex = namespaces.wall.remap(source.wallMaterialMap[sourceIndex]);
    if (wallIndex >= 0) target.wallMaterialMap[targetIndex] = wallIndex;
  }
  if (sourceIndex >= 0) target.biomeMap[targetIndex] = source.biomeMap[sourceIndex];
}

function applySelection(target, targetIndex, source, sourceIndex, selection, namespaces, importRoute, importBiome) {
  switch (selection) {
    case SELECT_FLOOR:
      applyFloorRecord(target, targetIndex, source, sourceIndex, namespaces, importRoute);
      return;
    case SELECT_WALL:
      applyWallRecord(target, targetIndex, source, sourceIndex, namespaces, { sourceWallMaterial: declaresWall(source, sourceIndex), importBiome });
      return;
    case SELECT_MERGE:
      mergeDeclaredGroups(target, targetIndex, source, sourceIndex, namespaces, importRoute);
      return;
    case SELECT_RECORD_KEEP:
      if (target.floorMask[targetIndex]) applyFloorRecord(target, targetIndex, source, sourceIndex, namespaces, importRoute);
      else applyWallRecord(target, targetIndex, source, sourceIndex, namespaces, { sourceWallMaterial: declaresWall(source, sourceIndex), importBiome });
      return;
    default:
  }
}

// ---------------------------------------------------------------------------
// Metadata policy (MF-METADATA-1)
// ---------------------------------------------------------------------------

const metadataIndexes = new WeakMap();

function metadataKey(value) {
  compositionMetrics.canonicalMetadataKeys += 1;
  return typeof value === "string" ? value : stableStringify(value);
}

function metadataSlot(fragment, field) {
  let entry = metadataIndexes.get(fragment);
  if (!entry) {
    entry = new Map();
    metadataIndexes.set(fragment, entry);
  }
  const list = fragment[field];
  let slot = entry.get(field);
  if (!slot || slot.list !== list || slot.length !== list.length) {
    const keys = new Map();
    for (let position = 0; position < list.length; position++) keys.set(metadataKey(list[position]), position);
    compositionMetrics.metadataIndexRebuilds += 1;
    slot = { list, keys, length: list.length };
    entry.set(field, slot);
  }
  return slot;
}

// Incremental canonical dedupe: the cost of a merge call is proportional to the
// incoming items and to newly added items, never to the accumulated target list.
// First-occurrence order is preserved so the fragment hash stays deterministic.
function mergeMetadataList(fragment, field, values, accept = null) {
  if (!values || values.length === 0) return;
  const slot = metadataSlot(fragment, field);
  const list = fragment[field];
  for (const value of values) {
    if (accept && !accept(value)) continue;
    const key = metadataKey(value);
    if (slot.keys.has(key)) continue;
    slot.keys.set(key, list.length);
    list.push(typeof value === "object" && value !== null ? { ...value } : value);
    slot.length = list.length;
  }
}

function resetFragmentState(fragment) {
  fragment.floorMask.fill(0);
  fragment.wallMask.fill(0);
  fragment.biomeMap.fill(0);
  fragment.floorMaterialMap.fill(0);
  fragment.wallMaterialMap.fill(0);
  fragment.objectMap.fill(0);
  fragment.decorationMap.fill(0);
  fragment.objectCollisionMask.fill(0);
  fragment.protectedRouteMask.fill(0);
  fragment.decorationCandidates = [];
  fragment.backgroundHints = [];
  fragment.visualTags = new Set();
}

function candidateAnchorIndex(fragment, candidate) {
  if (!candidate || typeof candidate !== "object") return -1;
  const index = fragmentIndex(fragment, candidate.x, candidate.y);
  return Number.isInteger(index) ? index : -1;
}

// A decoration is floor content, so a wallified anchor cell invalidates its
// candidate (MF-METADATA-1).
function pruneDecorationCandidates(fragment) {
  const list = fragment.decorationCandidates;
  if (!list.length) return;
  let write = 0;
  for (let read = 0; read < list.length; read++) {
    const index = candidateAnchorIndex(fragment, list[read]);
    if (index >= 0 && fragment.wallMask[index]) continue;
    list[write] = list[read];
    write += 1;
  }
  if (write !== list.length) list.length = write;
}

// MF-METADATA-1: a source candidate is merged only for a cell the operation actually
// applied, and only while that cell ends as floor - a decoration is floor content, so
// a wallified anchor invalidates its candidate.  The applied selections come from the
// pass itself; re-evaluating selectCell() here would invert the effect of every
// predicate that reads target terrain (fill reports SELECT_NONE for exactly the cells
// it has just filled) and merge no candidate at all (MF-NOOP-1).  An operation that
// applied no cell therefore still merges no candidate (MF-CLAIM-1).
function mergeSourceMetadata(operation, target, source, appliedSelections) {
  if (operation === "decorate") {
    mergeMetadataList(target, "decorationCandidates", source.decorationCandidates);
  } else if (operation !== "subtract" && operation !== "intersect") {
    mergeMetadataList(target, "decorationCandidates", source.decorationCandidates, candidate => {
      const targetIndex = candidateAnchorIndex(target, candidate);
      if (targetIndex < 0) return false;
      const selection = appliedSelections.get(targetIndex);
      if (selection === undefined) return false;
      if (selection === SELECT_FLOOR) return true;
      if (selection === SELECT_MERGE || selection === SELECT_RECORD_KEEP) return Boolean(target.floorMask[targetIndex]);
      return false;
    });
  }
  if (ADDITIVE_OPERATIONS.includes(operation)) {
    mergeMetadataList(target, "backgroundHints", source.backgroundHints);
    for (const tag of source.visualTags) target.visualTags.add(tag);
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validateFragmentArrays(fragment, label) {
  const bounds = fragment?.bounds;
  if (!bounds) throw new Error(label + "のboundsがありません");
  const size = bounds.width * bounds.height;
  for (const field of CELL_ARRAY_FIELDS) {
    const array = fragment[field];
    if (!array || typeof array.length !== "number" || array.length !== size) throw new Error(label + "の" + field + "がboundsと一致しません");
  }
}

function validateTerrainExclusivity(fragment, minX, minY, maxX, maxY) {
  const { x, y, width } = fragment.bounds;
  for (let worldY = minY; worldY < maxY; worldY++) {
    const row = (worldY - y) * width - x;
    for (let worldX = minX; worldX < maxX; worldX++) {
      const index = row + worldX;
      if (fragment.floorMask[index] && fragment.wallMask[index]) throw new Error("MapFragmentの床・壁が競合しています: " + worldX + "," + worldY);
    }
  }
}

export function applyMapFragment(target, source, operation = "overlay") {
  if (!FRAGMENT_OPERATIONS.includes(operation)) throw new Error("未対応のMapFragment合成操作です: " + operation);
  if (operation === "modify") throw new Error("modify操作はMap Recipeのmodifier passとして実行してください");
  validateFragmentArrays(target, "MapFragment target");
  validateFragmentArrays(source, "MapFragment source");
  const targetBounds = target.bounds;
  const sourceBounds = source.bounds;
  const minX = Math.max(targetBounds.x, sourceBounds.x);
  const minY = Math.max(targetBounds.y, sourceBounds.y);
  const maxX = Math.min(targetBounds.x + targetBounds.width, sourceBounds.x + sourceBounds.width);
  const maxY = Math.min(targetBounds.y + targetBounds.height, sourceBounds.y + sourceBounds.height);
  validateTerrainExclusivity(source, minX, minY, maxX, maxY);
  // Capacity is planned against the state the apply pass will see, so base is
  // planned as an already reset target (MF-BASE-1).
  planBindingCapacity(target, source, operation, { minX, minY, maxX, maxY }, { targetReset: operation === "base" });
  if (operation === "base") resetFragmentState(target);
  if (operation === "decorate") {
    mergeSourceMetadata(operation, target, source);
    return target;
  }

  const namespaces = {
    floor: createBindingNamespace(target, "floor", source.floorBindings),
    wall: createBindingNamespace(target, "wall", source.wallBindings),
    object: createBindingNamespace(target, "object", source.objectBindings),
    decoration: createBindingNamespace(target, "decoration", source.decorationBindings),
    // MF-BINDING-1: while neither operand declares a terrain binding, both address
    // one external material namespace, so an applied cell transfers the source
    // numeric slot itself instead of resolving it through a local table (see
    // terrainMaterialIndex).
    externalTerrainSlots: !fragmentOwnsTerrainMaterials(target) && !fragmentOwnsTerrainMaterials(source)
  };
  // A protected route is a gameplay semantic: a visual pass must not create,
  // move or remove one.
  const importRoute = operation !== "visual";
  const importBiome = !["subtract", "intersect"].includes(operation);
  // MF-METADATA-1: a decoration candidate becomes invalid only when the operation
  // actually creates a wall at its anchor.  Gating the prune by operation name made
  // a zero-effect operation change target metadata, which MF-CLAIM-1 forbids: an
  // operation whose predicate selects no cell must stay a fragment-level identity,
  // metadata and binding tables included.
  let wallCreated = false;
  // The applied cells of this pass, recorded for the decoration candidate merge.  The
  // record is only built when the source carries candidates and the operation merges
  // them, so an operation without candidates pays nothing (MF-PERF-1).
  const appliedSelections = source.decorationCandidates.length > 0 && operation !== "subtract" && operation !== "intersect"
    ? new Map()
    : null;

  if (operation === "intersect") {
    // Only cells that are floor in both operands stay floor (MOD 3.0 spec).  A
    // target floor the source does not cover with floor is wallified with the
    // shared cleanup, keeping the source wall material when the source has one.
    for (let worldY = targetBounds.y; worldY < targetBounds.y + targetBounds.height; worldY++) {
      for (let worldX = targetBounds.x; worldX < targetBounds.x + targetBounds.width; worldX++) {
        const targetIndex = fragmentIndex(target, worldX, worldY);
        if (!target.floorMask[targetIndex]) continue;
        const sourceIndex = fragmentIndex(source, worldX, worldY);
        if (sourceIndex >= 0 && source.floorMask[sourceIndex]) continue;
        if (!target.wallMask[targetIndex]) wallCreated = true;
        applyWallRecord(target, targetIndex, source, sourceIndex, namespaces, {
          sourceWallMaterial: declaresWall(source, sourceIndex),
          importBiome: false
        });
      }
    }
  } else {
    for (let worldY = minY; worldY < maxY; worldY++) {
      for (let worldX = minX; worldX < maxX; worldX++) {
        const targetIndex = fragmentIndex(target, worldX, worldY);
        const sourceIndex = fragmentIndex(source, worldX, worldY);
        const selection = selectCell(operation, target, targetIndex, source, sourceIndex);
        if (selection === SELECT_NONE) continue;
        if (appliedSelections) appliedSelections.set(targetIndex, selection);
        if (selection === SELECT_WALL && !target.wallMask[targetIndex]) wallCreated = true;
        applySelection(target, targetIndex, source, sourceIndex, selection, namespaces, importRoute, importBiome);
      }
    }
  }

  if (wallCreated) pruneDecorationCandidates(target);
  mergeSourceMetadata(operation, target, source, appliedSelections);
  return target;
}

export function finalizeMapFragment(fragment, { unspecifiedCollision = 1, forceFixedBorder = false } = {}) {
  if (unspecifiedCollision !== 0 && unspecifiedCollision !== 1) {
    throw new Error("unspecifiedCollisionには0または1を指定してください: " + unspecifiedCollision);
  }
  validateFragmentArrays(fragment, "MapFragment");
  const result = createMapFragment(fragment.bounds, fragment);
  const namespaces = {
    floor: createBindingNamespace(result, "floor"),
    wall: createBindingNamespace(result, "wall")
  };
  const { width, height } = result.bounds;
  for (let index = 0; index < result.floorMask.length; index++) {
    if (result.floorMask[index] && result.wallMask[index]) throw new Error("MapFragmentセル" + index + "で床と壁が競合しています");
    if (forceFixedBorder && isBorderCell(index, width, height)) {
      wallifyCell(result, index, namespaces);
      continue;
    }
    if (!declaresTerrain(result, index)) {
      if (unspecifiedCollision === 1) wallifyCell(result, index, namespaces);
      else floorifyCell(result, index, namespaces);
      continue;
    }
    if (result.wallMask[index]) wallifyCell(result, index, namespaces);
    else floorifyCell(result, index, namespaces);
  }
  pruneFinalizedCandidates(result);
  return result;
}

function isBorderCell(index, width, height) {
  const x = index % width;
  const y = (index - x) / width;
  return x === 0 || y === 0 || x === width - 1 || y === height - 1;
}

// A finalized fragment only carries decoration candidates anchored on floor cells:
// wallified, reset and border cells must not keep content they can no longer show.
function pruneFinalizedCandidates(fragment) {
  const list = fragment.decorationCandidates;
  if (!list.length) return;
  let write = 0;
  for (let read = 0; read < list.length; read++) {
    const index = candidateAnchorIndex(fragment, list[read]);
    if (index >= 0 && !fragment.floorMask[index]) continue;
    list[write] = list[read];
    write += 1;
  }
  if (write !== list.length) list.length = write;
}

// Shared wallification cleanup: a cell that becomes or stays a wall keeps no
// floor-only semantic state and always references a declared wall material.
function wallifyCell(fragment, index, namespaces) {
  fragment.floorMask[index] = 0;
  fragment.wallMask[index] = 1;
  fragment.floorMaterialMap[index] = 0;
  fragment.objectMap[index] = 0;
  fragment.objectCollisionMask[index] = 0;
  fragment.decorationMap[index] = 0;
  fragment.protectedRouteMask[index] = 0;
  fragment.wallMaterialMap[index] = namespaces.wall.resolveMaterial(fragment.wallMaterialMap[index]);
}

// Mirror rule: a floor cell keeps no wall material and always references a
// declared floor material.
function floorifyCell(fragment, index, namespaces) {
  fragment.floorMask[index] = 1;
  fragment.wallMask[index] = 0;
  fragment.wallMaterialMap[index] = 0;
  fragment.floorMaterialMap[index] = namespaces.floor.resolveMaterial(fragment.floorMaterialMap[index]);
  clearRouteObjectCollision(fragment, index);
}

export function setFragmentBindings(fragment, kind, bindings, options = {}) {
  if (!fragment || !["floor", "wall", "object", "decoration"].includes(kind)) throw new Error("unknown fragment binding kind: " + kind);
  const key = kind + "Bindings";
  fragment[key] = normalizeBindingTable(kind, bindings, options);
  return fragment[key];
}

export function fragmentHashInput(fragment) {
  return JSON.stringify({
    bounds: fragment.bounds,
    floorMask: [...fragment.floorMask],
    wallMask: [...fragment.wallMask],
    biomeMap: [...fragment.biomeMap],
    floorMaterialMap: [...fragment.floorMaterialMap],
    wallMaterialMap: [...fragment.wallMaterialMap],
    objectMap: [...fragment.objectMap],
    decorationMap: [...fragment.decorationMap],
    objectCollisionMask: [...fragment.objectCollisionMask],
    protectedRouteMask: [...fragment.protectedRouteMask],
    floorBindings: fragment.floorBindings,
    wallBindings: fragment.wallBindings,
    objectBindings: fragment.objectBindings,
    decorationBindings: fragment.decorationBindings,
    decorationCandidates: fragment.decorationCandidates,
    backgroundHints: fragment.backgroundHints,
    visualTags: [...fragment.visualTags].sort()
  });
}
