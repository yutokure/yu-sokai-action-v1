import { ChunkedWorldMap } from "../worldgen3/world-map.js";
import { fragmentIndex, setFragmentCollision } from "../worldgen3/map-fragment.js";
import { encodeBiomeMapValue } from "./biome-encoding.js";
import { macroTraversalForDirection } from "./macro-topology.js";
import { LEGACY_BINDING_SLOTS } from "../mods3/palette-slots.js";

// WG4-CONN-04: connectorWidth is an exact corridor width in cells (1..3,
// default 1). The realized corridor is exactly connectorWidth cells wide and
// never widens into neighbouring cells. This matches the Gate D exact-cells
// routeWidth contract.
const CONNECTOR_WIDTH_MIN = 1;
const CONNECTOR_WIDTH_MAX = 3;

// WG4-REPAIR-01: repair overlays stay minimal (a single-cell corridor).
const REPAIR_OVERLAY_WIDTH = 1;

const REPAIR_PASS_MIGRATION = "repairPassによる十字carveは廃止されました: deficiency駆動のrepairOverlayを使用してください (createWorldCompositionの有界repair)。";

function exactWidth(value, label) {
  const width = Math.floor(Number(value));
  if (!Number.isInteger(width) || width < CONNECTOR_WIDTH_MIN || width > CONNECTOR_WIDTH_MAX) {
    throw new Error(label + "は1〜3の整数です");
  }
  return width;
}

// WG4-CONN-03: connector material resolves through the recipe-declared
// semantic role (the floor-channel slot "path", else "floor"), never by
// binding position, and applies uniformly to every connector cell of the
// chunk (overwrite, never terrain-dependent). Legacy ABI slots are consulted
// only for their declared semantic roles. The returned role is recorded on
// the fragment as worldgen4:connector-role:<role>; a neutral fallback also
// receives an explicit diagnostic tag.
export function resolveConnectorFloorRole(materialized, fragment) {
  const floorSlots = materialized?.bindingSlots?.floor || null;
  const bindings = fragment?.floorBindings || [];
  const roleOf = index => {
    const declared = floorSlots ? floorSlots[String(index)] : undefined;
    if (typeof declared === "string" && declared) return declared;
    return LEGACY_BINDING_SLOTS.floor?.[String(index)] || null;
  };
  let pathIndex = -1;
  let floorIndex = -1;
  for (let index = 0; index < bindings.length; index++) {
    if (!bindings[index]) continue;
    const role = roleOf(index);
    if (role === "path" && pathIndex < 0) pathIndex = index;
    if (role === "floor" && floorIndex < 0) floorIndex = index;
  }
  if (pathIndex >= 0) return { floorIndex: pathIndex, role: "path" };
  if (floorIndex >= 0) return { floorIndex, role: "floor" };
  // Index 0 is the canonical neutral terrain slot. It is deterministic even
  // when the table is sparse, and is never selected by searching for a first
  // populated entry. A diagnostic tag is added by the caller below.
  return {
    floorIndex: 0,
    role: bindings[0] ? "floor" : "neutral",
    diagnostic: "canonical-neutral-floor"
  };
}

function tagConnectorResolution(fragment, role) {
  fragment.visualTags.add("worldgen4:connector-role:" + role.role);
  if (role.diagnostic) fragment.visualTags.add("worldgen4:connector-diagnostic:" + role.diagnostic);
}

function carveCellUniform(fragment, x, y, floorIndex) {
  const index = fragmentIndex(fragment, x, y);
  if (index < 0) return false;
  setFragmentCollision(fragment, x, y, 0);
  fragment.floorMaterialMap[index] = floorIndex;
  fragment.wallMaterialMap[index] = 0;
  fragment.objectMap[index] = 0;
  fragment.decorationMap[index] = 0;
  fragment.objectCollisionMask[index] = 0;
  fragment.protectedRouteMask[index] = 1;
  return true;
}

// WG4-PERF-01: the segment walk is clipped to the fragment bounds first, so
// per-chunk scan cost never depends on macroScale.
function carveAxisSegment(fragment, segment, width, floorIndex) {
  const bounds = fragment.bounds;
  const minBoundX = bounds.x, maxBoundX = bounds.x + bounds.width - 1;
  const minBoundY = bounds.y, maxBoundY = bounds.y + bounds.height - 1;
  const startOffset = -Math.floor(width / 2);
  const endOffset = Math.floor((width - 1) / 2);
  let carved = 0;
  if (segment.x1 === segment.x2) {
    const top = Math.max(Math.min(segment.y1, segment.y2), minBoundY);
    const bottom = Math.min(Math.max(segment.y1, segment.y2), maxBoundY);
    if (bottom < top) return 0;
    for (let across = startOffset; across <= endOffset; across++) {
      const x = segment.x1 + across;
      if (x < minBoundX || x > maxBoundX) continue;
      for (let y = top; y <= bottom; y++) if (carveCellUniform(fragment, x, y, floorIndex)) carved++;
    }
    return carved;
  }
  if (segment.y1 === segment.y2) {
    const left = Math.max(Math.min(segment.x1, segment.x2), minBoundX);
    const right = Math.min(Math.max(segment.x1, segment.x2), maxBoundX);
    if (right < left) return 0;
    for (let across = startOffset; across <= endOffset; across++) {
      const y = segment.y1 + across;
      if (y < minBoundY || y > maxBoundY) continue;
      for (let x = left; x <= right; x++) if (carveCellUniform(fragment, x, y, floorIndex)) carved++;
    }
    return carved;
  }
  throw new Error("connector segmentは軸平行が必要です");
}

function macroRange(bounds, macroScale) {
  return {
    minX: Math.floor(bounds.x / macroScale),
    minY: Math.floor(bounds.y / macroScale),
    maxX: Math.floor((bounds.x + bounds.width - 1) / macroScale),
    maxY: Math.floor((bounds.y + bounds.height - 1) / macroScale)
  };
}

// Corridor geometry for one macro cell, traversal edges only (WG4-CONN-01 /
// WG4-CONN-02). Each corridor runs from the cell center to the shared-edge
// portal and stops at the cell boundary; the neighbour chunk carves its own
// half up to the same canonical portal, so the seam is continuous with no
// gap and no spill into any third cell.
function corridorSegmentsForCell(plan, macroX, macroY) {
  const sample = plan.sampleMacro(macroX, macroY);
  const minX = macroX * plan.macroScale, minY = macroY * plan.macroScale;
  const maxX = minX + plan.macroScale - 1, maxY = minY + plan.macroScale - 1;
  const centerX = minX + Math.floor(plan.macroScale / 2), centerY = minY + Math.floor(plan.macroScale / 2);
  const segments = [];
  const directions = ["north", "east", "south", "west"];
  for (let d = 0; d < directions.length; d++) {
    const direction = directions[d];
    if (!sample.traversal[direction]) continue;
    const portal = sample.connectors[direction].world;
    if (direction === "east" || direction === "west") {
      const portalX = direction === "east" ? maxX : minX;
      segments.push({ x1: centerX, y1: centerY, x2: centerX, y2: portal.y });
      segments.push({ x1: centerX, y1: portal.y, x2: portalX, y2: portal.y });
    } else {
      const portalY = direction === "south" ? maxY : minY;
      segments.push({ x1: centerX, y1: centerY, x2: portal.x, y2: centerY });
      segments.push({ x1: portal.x, y1: centerY, x2: portal.x, y2: portalY });
    }
  }
  return segments;
}

export function carveMacroConnectors(fragment, plan, { width = 1, recipe = null } = {}) {
  const cells = exactWidth(width, "connectorWidth");
  const role = resolveConnectorFloorRole(recipe, fragment);
  const range = macroRange(fragment.bounds, plan.macroScale);
  for (let macroY = range.minY; macroY <= range.maxY; macroY++) {
    for (let macroX = range.minX; macroX <= range.maxX; macroX++) {
      const segments = corridorSegmentsForCell(plan, macroX, macroY);
      for (let s = 0; s < segments.length; s++) carveAxisSegment(fragment, segments[s], cells, role.floorIndex);
    }
  }
  fragment.visualTags.add("worldgen4:macro-connectors");
  tagConnectorResolution(fragment, role);
  return fragment;
}

function assertRepairOverlay(overlay) {
  if (!overlay || typeof overlay !== "object") throw new Error("repairOverlayはobjectが必要です");
  if (!Array.isArray(overlay.segments)) throw new Error("repairOverlay.segmentsは配列が必要です");
  const width = Math.floor(Number(overlay.width));
  if (!Number.isInteger(width) || width < 1 || width > CONNECTOR_WIDTH_MAX) {
    throw new Error("repairOverlay.widthは1〜3の整数です");
  }
  for (let index = 0; index < overlay.segments.length; index++) {
    const segment = overlay.segments[index];
    const coords = [segment?.x1, segment?.y1, segment?.x2, segment?.y2].map(value => Math.floor(Number(value)));
    if (coords.some(value => !Number.isInteger(value))) throw new Error("repairOverlay segmentは整数座標が必要です");
    if (segment.x1 !== segment.x2 && segment.y1 !== segment.y2) {
      throw new Error("repairOverlay segmentは軸平行が必要です");
    }
  }
  return overlay;
}

// Deficiency-driven local repair overlay (WG4-REPAIR-01). World-space axis
// segments applied per chunk by clipping, so chunks outside the footprint
// are byte-identical with or without repair (WG4-REPAIR-02).
export function describeRepairOverlay({ reason, segments, width = REPAIR_OVERLAY_WIDTH, attempt = 0, anchor = null, observed = null, domain = null }) {
  if (typeof reason !== "string" || !reason) throw new Error("repairOverlayにはreasonが必要です");
  const overlay = Object.freeze({
    reason,
    segments: Object.freeze((segments || []).map(segment => Object.freeze({
      x1: Math.floor(Number(segment.x1)),
      y1: Math.floor(Number(segment.y1)),
      x2: Math.floor(Number(segment.x2)),
      y2: Math.floor(Number(segment.y2))
    }))),
    width: Math.floor(Number(width)),
    attempt: Math.floor(Number(attempt)),
    anchor: anchor ? Object.freeze({ x: anchor.x, y: anchor.y }) : null,
    observed: observed === null || observed === undefined ? null : Math.floor(Number(observed)),
    domain: domain ? Object.freeze({ x: domain.x, y: domain.y, width: domain.width, height: domain.height }) : null
  });
  return assertRepairOverlay(overlay);
}

export function repairOverlayFootprint(overlay) {
  assertRepairOverlay(overlay);
  let cells = 0;
  for (const segment of overlay.segments) {
    const length = segment.x1 === segment.x2
      ? Math.abs(segment.y2 - segment.y1)
      : Math.abs(segment.x2 - segment.x1);
    cells += (length + 1) * overlay.width;
  }
  return cells;
}

// WG4-CONN-02: the two world cells straddling a canonical portal (asker side
// first) for the first traversal edge of a macro cell. Both cells must read
// as traversable floor once both neighbour chunks are generated. Seam checks
// must use this helper and skip non-traversal edges instead of asserting the
// legacy unconditional east seam.
export function traversalSeam(plan, macroX, macroY, preferred = ["east", "south", "west", "north"]) {
  const x = Math.floor(Number(macroX)), y = Math.floor(Number(macroY));
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("traversalSeamには有限のmacro座標が必要です");
  const wanted = Array.isArray(preferred) && preferred.length ? preferred : ["east", "south", "west", "north"];
  for (const direction of wanted) {
    if (!macroTraversalForDirection(plan.topology, x, y, direction)) continue;
    const sample = plan.sampleMacro(x, y);
    const portal = sample.connectors[direction]?.world;
    if (!portal) throw new Error("traversal edgeにcanonical geometryがありません: " + direction);
    if (direction === "east") {
      return { direction, asker: { x: portal.x - 1, y: portal.y }, neighbour: { x: portal.x, y: portal.y } };
    }
    if (direction === "west") {
      return { direction, asker: { x: portal.x, y: portal.y }, neighbour: { x: portal.x - 1, y: portal.y } };
    }
    if (direction === "south") {
      return { direction, asker: { x: portal.x, y: portal.y - 1 }, neighbour: { x: portal.x, y: portal.y } };
    }
    return { direction, asker: { x: portal.x, y: portal.y }, neighbour: { x: portal.x, y: portal.y - 1 } };
  }
  throw new Error("traversal edgeがありません: " + plan.id + "@" + x + "," + y);
}

export function applyRepairOverlay(fragment, overlay, { recipe = null } = {}) {
  assertRepairOverlay(overlay);
  const role = resolveConnectorFloorRole(recipe, fragment);
  let carved = 0;
  for (const segment of overlay.segments) carved += carveAxisSegment(fragment, segment, overlay.width, role.floorIndex);
  if (carved > 0) fragment.visualTags.add("worldgen4:local-repair");
  return carved;
}

function chunkCellId(plan, worldX, worldY, scale) {
  return { cx: Math.floor(worldX / scale), cy: Math.floor(worldY / scale) };
}

export function createMacroChunkGenerator({ plan, generateBiomeFragment, connectorWidth = 1, repairOverlay = null, repairPass } = {}) {
  if (!plan || typeof plan.sampleMacro !== "function" || typeof plan.sampleBiome !== "function") throw new Error("Chunked Macro backendにはMacro World Planが必要です");
  if (typeof generateBiomeFragment !== "function") throw new Error("Chunked Macro backendにはRegion Recipe generatorが必要です");
  if (repairPass !== undefined && repairPass !== 0) throw new Error(REPAIR_PASS_MIGRATION);
  const cells = exactWidth(connectorWidth, "connectorWidth");
  if (repairOverlay !== null && repairOverlay !== undefined) assertRepairOverlay(repairOverlay);
  return context => {
    const bounds = context?.bounds;
    if (!bounds || Math.floor(Number(bounds.width)) < 1 || Math.floor(Number(bounds.height)) < 1) {
      throw new Error("Chunked Macro generatorには正のboundsが必要です");
    }
    // WG4-SCALE-02: the chunk must sit inside one macro cell and one biome
    // cell. The representative point below is therefore strict, never an
    // approximation from a centre sample (Findings 45/47).
    const corners = [
      [bounds.x, bounds.y],
      [bounds.x + bounds.width - 1, bounds.y],
      [bounds.x, bounds.y + bounds.height - 1],
      [bounds.x + bounds.width - 1, bounds.y + bounds.height - 1]
    ];
    const macroOrigin = chunkCellId(plan, bounds.x, bounds.y, plan.macroScale);
    const biomeOrigin = chunkCellId(plan, bounds.x, bounds.y, plan.biomeScale);
    for (const [cornerX, cornerY] of corners) {
      const macro = chunkCellId(plan, cornerX, cornerY, plan.macroScale);
      const biome = chunkCellId(plan, cornerX, cornerY, plan.biomeScale);
      if (macro.cx !== macroOrigin.cx || macro.cy !== macroOrigin.cy) {
        throw new Error("Chunkが単一macro cellに包含されません: " + plan.id);
      }
      if (biome.cx !== biomeOrigin.cx || biome.cy !== biomeOrigin.cy) {
        throw new Error("Chunkが単一biome cellに包含されません: " + plan.id);
      }
    }
    const sampled = plan.sampleBiome(bounds.x, bounds.y);
    if (!sampled.biome?.recipe) throw new Error(`Macro biomeにmaterialized Region Recipeがありません: ${sampled.archetypeId}/${sampled.biomeIndex}`);
    const fragment = generateBiomeFragment(sampled.biome.recipe, Object.freeze({ ...context, macroSample: sampled }));
    if (!fragment?.bounds || fragment.bounds.x !== context.bounds.x || fragment.bounds.y !== context.bounds.y
      || fragment.bounds.width !== context.bounds.width || fragment.bounds.height !== context.bounds.height) {
      throw new Error(`Region Recipe generatorのboundsがChunked Macro要求と一致しません: ${sampled.biome.recipe.id}`);
    }
    // WG4-BIOME-01: the single canonical encoding writes the whole chunk,
    // which is legitimate only because containment above guarantees one
    // biome for every cell (WG4-SCALE-02/03, same sample as the content).
    fragment.biomeMap.fill(encodeBiomeMapValue(sampled.archetypeIndex, sampled.biomeIndex));
    fragment.visualTags.add(`worldgen4:composition:${plan.id}`);
    fragment.visualTags.add(`worldgen4:region-instance:${sampled.regionInstanceId}`);
    carveMacroConnectors(fragment, plan, { width: cells, recipe: sampled.biome.recipe });
    if (repairOverlay) applyRepairOverlay(fragment, repairOverlay, { recipe: sampled.biome.recipe });
    return fragment;
  };
}

export function createMacroComposedWorldMap({
  plan,
  worldSeed = plan?.seed || 1,
  chunkSize = 32,
  cacheLimit = 96,
  objectiveSize = 31,
  connectorWidth = 1,
  repairPass,
  repairOverlay = null,
  generateBiomeFragment
}) {
  if (!plan || typeof plan.sampleMacro !== "function" || typeof plan.sampleBiome !== "function") {
    throw new Error("Chunked Macro backendにはMacro World Planが必要です");
  }
  if (repairPass !== undefined && repairPass !== 0) throw new Error(REPAIR_PASS_MIGRATION);
  const size = Math.floor(Number(chunkSize));
  if (!Number.isInteger(size) || ![16, 32, 64].includes(size)) {
    throw new Error(`chunkSizeは16・32・64です: ${plan.id}`);
  }
  // WG4-SCALE-01: the chunk grid must subdivide the macro and biome grids.
  // Anything else fails here, before a single chunk is generated.
  if (plan.macroScale % size !== 0 || plan.biomeScale % size !== 0) {
    throw new Error(`Chunk gridがMacro/Biome gridを細分しません: ${plan.id} (macroScale=${plan.macroScale} biomeScale=${plan.biomeScale} chunkSize=${size})`);
  }
  const generator = createMacroChunkGenerator({ plan, generateBiomeFragment, connectorWidth, repairOverlay });
  const world = new ChunkedWorldMap({
    worldSeed,
    generatorId: plan.id,
    chunkSize: size,
    cacheLimit,
    objectiveSize,
    generationPass: 0,
    generator,
  });
  world.macroPlan = plan;
  world.macroRepairOverlay = repairOverlay;
  return world;
}
