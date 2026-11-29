// Pure geometry and discovery traversal helpers for the full map.
// Runtime state, rendering, and world generation stay in main.js.

export const FULL_MAP_PAN_SPEED_PX_PER_SECOND = 320;

const MIN_SCALE = 0.0001;
const MAX_CHUNK_SIZE = 64;
const MAX_FINITE_MAP_DIMENSION = 1024;
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
const MIN_SAFE_INTEGER = -MAX_SAFE_INTEGER;

function finiteNumber(value, fallback) {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  } catch {
    return fallback;
  }
}

function finiteInteger(value, fallback = 0) {
  const number = finiteNumber(value, fallback);
  const integer = Math.floor(number);
  return Number.isSafeInteger(integer) ? integer : fallback;
}

function positiveDimension(value, fallback = 1) {
  return Math.max(1, finiteNumber(value, fallback));
}

function normalizedBounds(bounds) {
  const x = finiteNumber(bounds?.x, 0);
  const y = finiteNumber(bounds?.y, 0);
  return {
    x,
    y,
    width: positiveDimension(bounds?.width, 1),
    height: positiveDimension(bounds?.height, 1)
  };
}

function normalizedViewport(viewport) {
  return {
    x: finiteNumber(viewport?.x, 0),
    y: finiteNumber(viewport?.y, 0),
    width: positiveDimension(viewport?.width, 1),
    height: positiveDimension(viewport?.height, 1)
  };
}

function normalizedZoom(zoom, fallback = 1) {
  return Math.max(MIN_SCALE, finiteNumber(zoom, fallback));
}

/**
 * Return the complete map transform used by drawing and every map input.
 * mapView.x/y are the world coordinate at the viewport center.
 */
export function getFullMapViewMetrics({ viewport, bounds, mapView, zoom, screenCenterX, screenCenterY } = {}) {
  const safeViewport = normalizedViewport(viewport);
  const safeBounds = normalizedBounds(bounds);
  const mapZoom = normalizedZoom(zoom ?? mapView?.zoom, 1);
  const baseScale = Math.min(
    safeViewport.width / safeBounds.width,
    safeViewport.height / safeBounds.height
  );
  const scale = Math.max(MIN_SCALE, baseScale * mapZoom);
  const centerX = finiteNumber(screenCenterX, safeViewport.x + safeViewport.width / 2);
  const centerY = finiteNumber(screenCenterY, safeViewport.y + safeViewport.height / 2);
  const viewX = finiteNumber(mapView?.x, safeBounds.x + safeBounds.width / 2);
  const viewY = finiteNumber(mapView?.y, safeBounds.y + safeBounds.height / 2);
  return {
    viewport: safeViewport,
    bounds: safeBounds,
    baseScale,
    zoom: mapZoom,
    scale,
    centerX,
    centerY,
    viewX,
    viewY,
    originX: centerX - viewX * scale,
    originY: centerY - viewY * scale
  };
}

/** Return the inclusive cell range which can intersect the viewport. */
export function getVisibleMapCellRange(metrics, padding = 1) {
  const safeMetrics = metrics || getFullMapViewMetrics();
  const scale = Math.max(MIN_SCALE, finiteNumber(safeMetrics.scale, 1));
  const viewport = normalizedViewport(safeMetrics.viewport);
  const paddingCells = Math.max(0, Math.ceil(finiteNumber(padding, 1)));
  const centerX = finiteNumber(safeMetrics.centerX, viewport.x + viewport.width / 2);
  const centerY = finiteNumber(safeMetrics.centerY, viewport.y + viewport.height / 2);
  const viewX = finiteNumber(safeMetrics.viewX, 0);
  const viewY = finiteNumber(safeMetrics.viewY, 0);
  const worldMinX = viewX + (viewport.x - centerX) / scale;
  const worldMaxX = viewX + (viewport.x + viewport.width - centerX) / scale;
  const worldMinY = viewY + (viewport.y - centerY) / scale;
  const worldMaxY = viewY + (viewport.y + viewport.height - centerY) / scale;
  return {
    minX: Math.floor(worldMinX) - paddingCells,
    maxX: Math.ceil(worldMaxX) - 1 + paddingCells,
    minY: Math.floor(worldMinY) - paddingCells,
    maxY: Math.ceil(worldMaxY) - 1 + paddingCells
  };
}

export const visibleMapCellRange = getVisibleMapCellRange;

/** Convert a screen-space input vector into a world-space delta. */
export function screenPanDelta(inputX, inputY, dt, metrics, speedPxPerSecond = FULL_MAP_PAN_SPEED_PX_PER_SECOND) {
  const x = finiteNumber(inputX, 0);
  const y = finiteNumber(inputY, 0);
  const length = Math.hypot(x, y);
  const normalizedLength = Math.min(1, length);
  const safeDt = Math.max(0, finiteNumber(dt, 0));
  const speed = Math.max(0, finiteNumber(speedPxPerSecond, FULL_MAP_PAN_SPEED_PX_PER_SECOND));
  const scale = Math.max(MIN_SCALE, finiteNumber(metrics?.scale, 1));
  const pixels = speed * safeDt * normalizedLength;
  if (!length || !pixels) return { x: 0, y: 0, screenX: 0, screenY: 0 };
  return {
    x: x / length * pixels / scale,
    y: y / length * pixels / scale,
    screenX: x / length * pixels,
    screenY: y / length * pixels
  };
}

export function mapViewClampRange(bounds, metrics) {
  const safeBounds = normalizedBounds(bounds);
  const viewport = normalizedViewport(metrics?.viewport);
  const scale = Math.max(MIN_SCALE, finiteNumber(metrics?.scale, 1));
  const visibleWidth = viewport.width / scale;
  const visibleHeight = viewport.height / scale;
  const centerX = finiteNumber(metrics?.centerX, viewport.x + viewport.width / 2);
  const centerY = finiteNumber(metrics?.centerY, viewport.y + viewport.height / 2);
  const horizontal = clampAxis(
    safeBounds.x,
    safeBounds.width,
    viewport.x,
    viewport.width,
    centerX,
    scale,
    visibleWidth
  );
  const vertical = clampAxis(
    safeBounds.y,
    safeBounds.height,
    viewport.y,
    viewport.height,
    centerY,
    scale,
    visibleHeight
  );
  return {
    minX: horizontal.min,
    maxX: horizontal.max,
    minY: vertical.min,
    maxY: vertical.max
  };
}

function clampAxis(boundsStart, boundsSize, viewportStart, viewportSize, screenCenter, scale, visibleSpan) {
  const min = boundsStart + (screenCenter - viewportStart) / scale;
  const max = boundsStart + boundsSize - (viewportStart + viewportSize - screenCenter) / scale;
  if (approximatelyEqualSpan(visibleSpan, boundsSize)) return { min, max: min };
  if (visibleSpan > boundsSize) {
    const center = boundsStart + boundsSize / 2;
    return { min: center, max: center };
  }
  return { min, max };
}

function approximatelyEqualSpan(left, right) {
  const tolerance = Number.EPSILON * 16 * Math.max(1, Math.abs(left), Math.abs(right));
  return Math.abs(left - right) <= tolerance;
}

export function clampMapView(mapView, bounds, metrics) {
  if (!mapView) return mapView;
  const range = mapViewClampRange(bounds, metrics);
  mapView.x = Math.max(range.minX, Math.min(range.maxX, finiteNumber(mapView.x, range.minX)));
  mapView.y = Math.max(range.minY, Math.min(range.maxY, finiteNumber(mapView.y, range.minY)));
  return mapView;
}

export function mapViewForScreenAnchor(anchorWorld, screenPoint, metrics) {
  const scale = Math.max(MIN_SCALE, finiteNumber(metrics?.scale, 1));
  return {
    x: finiteNumber(anchorWorld?.x, 0) - (finiteNumber(screenPoint?.x, metrics?.centerX || 0) - finiteNumber(metrics?.centerX, 0)) / scale,
    y: finiteNumber(anchorWorld?.y, 0) - (finiteNumber(screenPoint?.y, metrics?.centerY || 0) - finiteNumber(metrics?.centerY, 0)) / scale
  };
}

export function applyScreenPan(mapView, screenDeltaX, screenDeltaY, metrics, bounds) {
  if (!mapView) return mapView;
  const scale = Math.max(MIN_SCALE, finiteNumber(metrics?.scale, 1));
  mapView.x = finiteNumber(mapView.x, 0) - finiteNumber(screenDeltaX, 0) / scale;
  mapView.y = finiteNumber(mapView.y, 0) - finiteNumber(screenDeltaY, 0) / scale;
  return clampMapView(mapView, bounds, metrics);
}

function mapOriginX(map) {
  return mapOriginCoordinate(map, "originX");
}

function mapOriginY(map) {
  return mapOriginCoordinate(map, "originY");
}

function mapOriginCoordinate(map, property) {
  let value;
  try {
    value = map?.[property];
  } catch {
    return null;
  }
  if (value === undefined) return 0;
  try {
    const number = Number(value);
    return Number.isSafeInteger(number) ? number : null;
  } catch {
    return null;
  }
}

function mapDimensions(map) {
  return {
    width: mapDimension(map?.width),
    height: mapDimension(map?.height)
  };
}

// Full Map receives dimensions from the legacy generator (maximum 160) and
// fixed-size MOD maps (maximum 1024). Values outside that safe-integer input
// contract are unsupported; retaining the defensive default keeps finite
// traversal bounded instead of attempting an unfinishable scan.
function mapDimension(value) {
  const integer = finiteInteger(value, 1);
  return integer >= 1 && integer <= MAX_FINITE_MAP_DIMENSION ? integer : 1;
}

function normalizeRangeEndpoint(value, fallback, side) {
  if (value === undefined) return { kind: "value", value: fallback };
  let number;
  try {
    number = Number(value);
  } catch {
    return { kind: side === "min" ? "below" : "above" };
  }
  if (Number.isNaN(number)) return { kind: side === "min" ? "below" : "above" };
  if (number > MAX_SAFE_INTEGER) return { kind: "above" };
  if (number < MIN_SAFE_INTEGER) return { kind: "below" };
  return { kind: "value", value: Math.floor(number) };
}

function saturatingSafeIntegerAdd(value, offset) {
  const result = value + offset;
  if (result >= MAX_SAFE_INTEGER) return MAX_SAFE_INTEGER;
  if (result <= MIN_SAFE_INTEGER) return MIN_SAFE_INTEGER;
  return result;
}

function normalizedPadding(padding) {
  return Math.max(0, Math.ceil(finiteNumber(padding, 0)));
}

function normalizeSafeAxisRange(minimum, maximum, minFallback, maxFallback, padding) {
  const minEndpoint = normalizeRangeEndpoint(minimum, minFallback, "min");
  const maxEndpoint = normalizeRangeEndpoint(maximum, maxFallback, "max");
  if (minEndpoint.kind === "above" || maxEndpoint.kind === "below") return null;

  const min = minEndpoint.kind === "below" ? MIN_SAFE_INTEGER : minEndpoint.value;
  const max = maxEndpoint.kind === "above" ? MAX_SAFE_INTEGER : maxEndpoint.value;
  if (min > max) return null;

  return {
    min: saturatingSafeIntegerAdd(min, -padding),
    max: saturatingSafeIntegerAdd(max, padding)
  };
}

function emptyCellRange() {
  return { minX: 1, maxX: 0, minY: 1, maxY: 0 };
}

function normalizeCellRange(range, map, { padding = 0, finite = !map?.infiniteScenery } = {}) {
  const dimensions = mapDimensions(map);
  const source = range || {
    minX: finite ? 0 : -dimensions.width,
    maxX: finite ? dimensions.width - 1 : dimensions.width,
    minY: finite ? 0 : -dimensions.height,
    maxY: finite ? dimensions.height - 1 : dimensions.height
  };
  const paddingCells = normalizedPadding(padding);
  const xRange = normalizeSafeAxisRange(source.minX, source.maxX, 0, dimensions.width - 1, paddingCells);
  const yRange = normalizeSafeAxisRange(source.minY, source.maxY, 0, dimensions.height - 1, paddingCells);
  if (!xRange || !yRange) return emptyCellRange();
  let minX = xRange.min;
  let maxX = xRange.max;
  let minY = yRange.min;
  let maxY = yRange.max;
  if (finite) {
    minX = Math.max(0, minX);
    maxX = Math.min(dimensions.width - 1, maxX);
    minY = Math.max(0, minY);
    maxY = Math.min(dimensions.height - 1, maxY);
  }
  if (minX > maxX || minY > maxY) return emptyCellRange();
  return { minX, maxX, minY, maxY };
}

function isMapCellDiscovered(map, x, y) {
  if (map?.infiniteScenery && map.worldMap?.isDiscovered) {
    const world = safeWorldMapCellCoordinates(map, x, y);
    if (!world) return false;
    return Boolean(map.worldMap.isDiscovered(world.x, world.y));
  }
  return Boolean(map?.discovered?.[y * mapWidth(map) + x]);
}

function isMapCellBlocked(map, x, y) {
  if (map?.infiniteScenery && map.worldMap?.peekCollisionAt) {
    const world = safeWorldMapCellCoordinates(map, x, y);
    if (!world) return true;
    const collision = map.worldMap.peekCollisionAt(world.x, world.y);
    // Appearance-only boundary pass: a cell whose chunk is not materialized
    // makes no boundary claim ("blocked here" means "no outline drawn") instead
    // of a wall claim, and it never generates the chunk (GB-ACCESS-3, GB-WINDOW-2(a)).
    return collision === null ? true : Boolean(collision);
  }
  // Deprecated compat adapter for foreign map objects without the peek class.
  if (map?.infiniteScenery && map.worldMap?.collisionAt) {
    const world = safeWorldMapCellCoordinates(map, x, y);
    if (!world) return true;
    return Boolean(map.worldMap.collisionAt(world.x, world.y));
  }
  const width = mapWidth(map);
  const height = mapHeight(map);
  if (x < 0 || y < 0 || x >= width || y >= height) return true;
  return Boolean(map?.grid?.[y]?.[x]);
}

function mapWidth(map) {
  return mapDimension(map?.width);
}

function mapHeight(map) {
  return mapDimension(map?.height);
}

function mapChunkSize(map) {
  let chunkSize;
  try {
    chunkSize = Number(map?.worldMap?.chunkSize);
  } catch {
    return null;
  }
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0 || chunkSize > MAX_CHUNK_SIZE) return null;
  return chunkSize;
}

// Discovery access (GB-DISC-1..4).  A world built by this code base exposes its
// history through a documented, synchronous store with numeric chunk coordinates
// and packed records; the legacy Map-of-Uint8Array container is still accepted
// as a deprecated adapter for foreign map objects (fixtures, importers), never
// read from a world that provides the store.
// The adapter is memoized per (map, source) so a bounds-cache entry can compare
// the container it was built from: the comparison must prove "same history
// source", not "same wrapper object".
const discoveryContainerCache = new WeakMap();

function discoveryContainer(map) {
  const store = map?.worldMap?.discovery;
  if (store && typeof store.forEachRecord === "function" && typeof store.chunkRecord === "function") {
    const size = Number(store.chunkCount);
    if (!Number.isSafeInteger(size) || size < 0) return null;
    const cached = discoveryContainerCache.get(map);
    if (cached?.source === store) return cached.container;
    const container = {
      kind: "store",
      revision: () => store.revision,
      size: () => Number(store.chunkCount),
      get: (chunkX, chunkY) => store.chunkRecord(chunkX, chunkY),
      forEach: callback => {
        try {
          store.forEachRecord((chunkX, chunkY, record) => callback(chunkX, chunkY, record));
          return true;
        } catch {
          return false;
        }
      }
    };
    discoveryContainerCache.set(map, { source: store, container });
    return container;
  }
  const chunks = legacyDiscoveredChunks(map);
  if (!chunks) return null;
  const cached = discoveryContainerCache.get(map);
  if (cached?.source === chunks) return cached.container;
  const container = {
    kind: "legacy-map",
    revision: () => null,
    size: () => {
      try {
        const size = chunks.size;
        return Number.isSafeInteger(size) && size >= 0 ? size : 0;
      } catch {
        return 0;
      }
    },
    get: (chunkX, chunkY) => {
      try {
        return chunks.get(chunkKey(chunkX, chunkY));
      } catch {
        return undefined;
      }
    },
    forEach: callback => {
      let iterator;
      try {
        iterator = chunks[Symbol.iterator]();
      } catch {
        return false;
      }
      while (true) {
        let entry;
        try {
          const step = iterator.next();
          if (!step || step.done) return true;
          entry = step.value;
          if (!Array.isArray(entry) || entry.length < 2) return false;
        } catch {
          return false;
        }
        const parsed = parseChunkKey(entry[0]);
        if (!parsed || !entry[1]) continue;
        if (callback(parsed.chunkX, parsed.chunkY, entry[1]) === false) return true;
      }
    }
  };
  discoveryContainerCache.set(map, { source: chunks, container });
  return container;
}

function legacyDiscoveredChunks(map) {
  try {
    const chunks = map?.worldMap?.discoveredChunks;
    if (!(chunks instanceof Map)) return null;
    if (typeof chunks.get !== "function" || typeof chunks[Symbol.iterator] !== "function") return null;
    Map.prototype.get.call(chunks, undefined);
    Map.prototype.entries.call(chunks);
    return chunks;
  } catch {
    return null;
  }
}

function chunkKey(chunkX, chunkY) {
  return `${chunkX},${chunkY}`;
}

function parseChunkKey(key) {
  if (typeof key !== "string") return null;
  const separator = key.indexOf(",");
  if (separator < 1 || separator === key.length - 1 || key.indexOf(",", separator + 1) >= 0) return null;
  const xText = key.slice(0, separator);
  const yText = key.slice(separator + 1);
  if (!/^-?(?:0|[1-9]\d*)$/.test(xText) || !/^-?(?:0|[1-9]\d*)$/.test(yText)) return null;
  const chunkX = Number(xText);
  const chunkY = Number(yText);
  if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)) return null;
  if (chunkKey(chunkX, chunkY) !== key) return null;
  return { chunkX, chunkY };
}

function discoveryLengthResult(discovery) {
  let length;
  try {
    length = Number(discovery?.length);
  } catch {
    return { length: 0, failed: true };
  }
  return {
    length: Number.isSafeInteger(length) && length > 0 ? length : 0,
    failed: false
  };
}

function discoveredValueResult(discovery, index) {
  try {
    return { value: Boolean(discovery[index]), failed: false };
  } catch {
    return { value: false, failed: true };
  }
}

function discoveredValue(discovery, index) {
  return discoveredValueResult(discovery, index).value;
}

// Normalizes the two documented record shapes for a cell query: a packed
// discovery record (isSet / cellCount, one bit per cell) and the legacy
// per-cell Uint8Array.  Bounds of the requested local range are the caller's.
function discoveryCellReader(record, chunkSize) {
  if (record && typeof record.isSet === "function" && Number.isSafeInteger(record.cellCount)) {
    return {
      cellCount: Math.min(Math.max(0, record.cellCount), chunkSize * chunkSize),
      failed: false,
      isSetResult: index => {
        try {
          return { value: Boolean(record.isSet(index)), failed: false };
        } catch {
          return { value: false, failed: true };
        }
      }
    };
  }
  const lengthResult = discoveryLengthResult(record);
  return {
    cellCount: Math.min(lengthResult.length, chunkSize * chunkSize),
    failed: lengthResult.failed,
    isSetResult: index => discoveredValueResult(record, index)
  };
}

function hasDiscoveredCellInRange(reader, chunkSize, minX, maxX, minY, maxY) {
  if (reader.failed) return { found: false, failed: true };
  const discoveryLength = reader.cellCount;
  if (!discoveryLength || minX > maxX || minY > maxY) return { found: false, failed: false };
  const maxDiscoveryY = Math.min(maxY, Math.floor((discoveryLength - 1) / chunkSize));
  for (let localY = minY; localY <= maxDiscoveryY; localY += 1) {
    const rowStart = localY * chunkSize;
    const rowMaxX = Math.min(maxX, discoveryLength - rowStart - 1);
    for (let localX = minX; localX <= rowMaxX; localX += 1) {
      const result = reader.isSetResult(rowStart + localX);
      if (result.failed) return { found: false, failed: true };
      if (result.value) return { found: true, failed: false };
    }
  }
  return { found: false, failed: false };
}

function forEachSafeInteger(min, max, callback) {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) return;
  for (let value = min; value <= max;) {
    callback(value);
    const next = value + 1;
    if (!Number.isSafeInteger(next) || next <= value) return;
    value = next;
  }
}

const MAX_SAFE_INTEGER_BIGINT = BigInt(MAX_SAFE_INTEGER);
const MIN_SAFE_INTEGER_BIGINT = BigInt(MIN_SAFE_INTEGER);

function safeBigIntToNumber(value) {
  if (value < MIN_SAFE_INTEGER_BIGINT || value > MAX_SAFE_INTEGER_BIGINT) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function chunkStartBigInt(chunkCoordinate, chunkSize) {
  return BigInt(chunkCoordinate) * BigInt(chunkSize);
}

function floorDivideBigInt(value, divisor) {
  const quotient = value / divisor;
  const remainder = value % divisor;
  return remainder < 0n ? quotient - 1n : quotient;
}

function safeMapCellCoordinate(chunkStart, localCoordinate, origin) {
  return safeBigIntToNumber(chunkStart + BigInt(localCoordinate) - origin);
}

function safeChunkLocalRange(chunkStart, origin, chunkSize) {
  const localStart = chunkStart - BigInt(origin);
  const localEnd = localStart + BigInt(chunkSize);
  const min = localStart > MIN_SAFE_INTEGER_BIGINT ? localStart : MIN_SAFE_INTEGER_BIGINT;
  const max = localEnd < MAX_SAFE_INTEGER_BIGINT + 1n ? localEnd : MAX_SAFE_INTEGER_BIGINT + 1n;
  if (min >= max) return null;
  const minIndex = safeBigIntToNumber(min - localStart);
  const maxIndex = safeBigIntToNumber(max - 1n - localStart);
  if (minIndex === null || maxIndex === null) return null;
  return { min, max, minIndex, maxIndex };
}

export function safeWorldMapCellCoordinates(map, x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
  const originX = mapOriginX(map);
  const originY = mapOriginY(map);
  if (originX === null || originY === null) return null;
  const worldX = safeBigIntToNumber(BigInt(x) + BigInt(originX));
  const worldY = safeBigIntToNumber(BigInt(y) + BigInt(originY));
  return worldX === null || worldY === null ? null : { x: worldX, y: worldY };
}

function visitDiscoveredChunkCells(
  callback,
  reader,
  chunkX,
  chunkY,
  chunkSize,
  worldMinX,
  worldMaxX,
  worldMinY,
  worldMaxY,
  originX,
  originY
) {
  const discoveryLength = reader.cellCount;
  if (!discoveryLength) return;
  const chunkMinX = chunkStartBigInt(chunkX, chunkSize);
  const chunkMinY = chunkStartBigInt(chunkY, chunkSize);
  const originXBigInt = BigInt(originX);
  const originYBigInt = BigInt(originY);
  const localMinX = worldMinX > chunkMinX ? worldMinX - chunkMinX : 0n;
  const localMinY = worldMinY > chunkMinY ? worldMinY - chunkMinY : 0n;
  const localMaxX = worldMaxX - chunkMinX < BigInt(chunkSize - 1)
    ? worldMaxX - chunkMinX
    : BigInt(chunkSize - 1);
  const localMaxY = worldMaxY - chunkMinY < BigInt(chunkSize - 1)
    ? worldMaxY - chunkMinY
    : BigInt(chunkSize - 1);
  const maxDiscoveryY = Math.min(chunkSize - 1, Math.floor((discoveryLength - 1) / chunkSize));
  if (localMinX > localMaxX || localMinY > localMaxY) return;
  const localMinXNumber = safeBigIntToNumber(localMinX);
  const localMaxXNumber = safeBigIntToNumber(localMaxX);
  const localMinYNumber = safeBigIntToNumber(localMinY);
  const localMaxYNumber = safeBigIntToNumber(localMaxY);
  if (localMinXNumber === null || localMaxXNumber === null || localMinYNumber === null || localMaxYNumber === null) return;
  forEachSafeInteger(localMinYNumber, Math.min(localMaxYNumber, maxDiscoveryY), localY => {
    const rowStart = localY * chunkSize;
    const rowMaxX = Math.min(localMaxXNumber, discoveryLength - rowStart - 1);
    forEachSafeInteger(localMinXNumber, rowMaxX, localX => {
      if (!reader.isSetResult(rowStart + localX).value) return;
      const x = safeMapCellCoordinate(chunkMinX, localX, originXBigInt);
      const y = safeMapCellCoordinate(chunkMinY, localY, originYBigInt);
      if (x !== null && y !== null) callback(x, y);
    });
  });
}

/** Iterate only discovered cells which can intersect the supplied local-map range. */
export function forEachDiscoveredMapCell(map, callback, range = null) {
  if (!map || typeof callback !== "function") return;
  const discoveredChunks = discoveryContainer(map);
  if (!map.infiniteScenery) {
    const visible = normalizeCellRange(range, map, { finite: true });
    for (let y = visible.minY; y <= visible.maxY;) {
      for (let x = visible.minX; x <= visible.maxX;) {
        if (isMapCellDiscovered(map, x, y)) callback(x, y);
        const nextX = x + 1;
        if (!Number.isSafeInteger(nextX) || nextX <= x) break;
        x = nextX;
      }
      const nextY = y + 1;
      if (!Number.isSafeInteger(nextY) || nextY <= y) break;
      y = nextY;
    }
    return;
  }
  if (!discoveredChunks) return;
  const originX = mapOriginX(map);
  const originY = mapOriginY(map);
  if (originX === null || originY === null) return;
  if (range === null || range === undefined) {
    const originXBigInt = BigInt(originX);
    const originYBigInt = BigInt(originY);
    const chunkSize = mapChunkSize(map);
    if (chunkSize === null) return;
    discoveredChunks.forEach((chunkX, chunkY, record) => {
      const reader = discoveryCellReader(record, chunkSize);
      const chunkMinX = chunkStartBigInt(chunkX, chunkSize);
      const chunkMinY = chunkStartBigInt(chunkY, chunkSize);
      forEachSafeInteger(0, reader.cellCount - 1, index => {
        if (!reader.isSetResult(index).value) return;
        const x = safeMapCellCoordinate(chunkMinX, index % chunkSize, originXBigInt);
        const y = safeMapCellCoordinate(chunkMinY, Math.floor(index / chunkSize), originYBigInt);
        if (x !== null && y !== null) callback(x, y);
      });
    });
    return;
  }
  const visible = normalizeCellRange(range, map, { finite: false });
  const chunkSize = mapChunkSize(map);
  if (chunkSize === null) return;
  const emitVisibleCell = (x, y) => {
    if (x >= visible.minX && x <= visible.maxX && y >= visible.minY && y <= visible.maxY) callback(x, y);
  };
  const worldMinX = BigInt(visible.minX) + BigInt(originX);
  const worldMaxX = BigInt(visible.maxX) + BigInt(originX);
  const worldMinY = BigInt(visible.minY) + BigInt(originY);
  const worldMaxY = BigInt(visible.maxY) + BigInt(originY);
  const chunkSizeBigInt = BigInt(chunkSize);
  const minChunkX = floorDivideBigInt(worldMinX, chunkSizeBigInt);
  const maxChunkX = floorDivideBigInt(worldMaxX, chunkSizeBigInt);
  const minChunkY = floorDivideBigInt(worldMinY, chunkSizeBigInt);
  const maxChunkY = floorDivideBigInt(worldMaxY, chunkSizeBigInt);
  const chunkWidth = maxChunkX - minChunkX + 1n;
  const chunkHeight = maxChunkY - minChunkY + 1n;
  const visibleChunkArea = chunkWidth > 0n && chunkHeight > 0n ? chunkWidth * chunkHeight : 0n;
  const canScanChunkGrid = [minChunkX, maxChunkX, minChunkY, maxChunkY]
    .every(value => value >= MIN_SAFE_INTEGER_BIGINT && value <= MAX_SAFE_INTEGER_BIGINT);
  if (canScanChunkGrid && visibleChunkArea <= BigInt(discoveredChunks.size())) {
    const minChunkXNumber = Number(minChunkX);
    const maxChunkXNumber = Number(maxChunkX);
    const minChunkYNumber = Number(minChunkY);
    const maxChunkYNumber = Number(maxChunkY);
    forEachSafeInteger(minChunkYNumber, maxChunkYNumber, chunkY => {
      forEachSafeInteger(minChunkXNumber, maxChunkXNumber, chunkX => {
        visitDiscoveredChunkCells(
          emitVisibleCell,
          discoveryCellReader(discoveredChunks.get(chunkX, chunkY), chunkSize),
          chunkX,
          chunkY,
          chunkSize,
          worldMinX,
          worldMaxX,
          worldMinY,
          worldMaxY,
          originX,
          originY
        );
      });
    });
    return;
  }
  discoveredChunks.forEach((chunkX, chunkY, record) => {
    if (BigInt(chunkX) < minChunkX || BigInt(chunkX) > maxChunkX || BigInt(chunkY) < minChunkY || BigInt(chunkY) > maxChunkY) return;
    visitDiscoveredChunkCells(
      emitVisibleCell,
      discoveryCellReader(record, chunkSize),
      chunkX,
      chunkY,
      chunkSize,
      worldMinX,
      worldMaxX,
      worldMinY,
      worldMaxY,
      originX,
      originY
    );
  });
}

const discoveredBoundsCache = new WeakMap();

// A revision token lets the owner make in-place discovery mutations visible
// without rescanning every array each frame. Plain external objects have no
// reliable mutation signal, so they must use invalidateDiscoveredMapBounds
// after in-place edits; the cache intentionally does not fingerprint arrays.
function discoveryRevision(map) {
  try {
    return map?.discoveryRevision ?? map?.worldMap?.discoveryRevision;
  } catch {
    return undefined;
  }
}

export function invalidateDiscoveredMapBounds(map) {
  if (map && (typeof map === "object" || typeof map === "function")) discoveredBoundsCache.delete(map);
}

export function discoveredMapBounds(map) {
  const discoveredChunks = discoveryContainer(map);
  if (!map?.infiniteScenery || !discoveredChunks) {
    const dimensions = mapDimensions(map);
    return { x: 0, y: 0, width: dimensions.width, height: dimensions.height };
  }
  const cached = discoveredBoundsCache.get(map);
  const revision = discoveryRevision(map);
  if (
    cached?.chunks === discoveredChunks
    && cached.chunkCount === discoveredChunks.size()
    && cached.revision === revision
  ) return cached.bounds;
  const dimensions = mapDimensions(map);
  const originX = mapOriginX(map);
  const originY = mapOriginY(map);
  const chunkSize = mapChunkSize(map);
  if (originX === null || originY === null || chunkSize === null) {
    return { x: 0, y: 0, width: dimensions.width, height: dimensions.height };
  }
  let minX = 0n;
  let minY = 0n;
  let maxX = BigInt(dimensions.width);
  let maxY = BigInt(dimensions.height);
  let scanFailed = false;
  const scanCompleted = discoveredChunks.forEach((chunkX, chunkY, record) => {
    const chunkStartX = chunkStartBigInt(chunkX, chunkSize);
    const chunkStartY = chunkStartBigInt(chunkY, chunkSize);
    const safeLocalX = safeChunkLocalRange(chunkStartX, originX, chunkSize);
    const safeLocalY = safeChunkLocalRange(chunkStartY, originY, chunkSize);
    if (!safeLocalX || !safeLocalY) return;
    const scan = hasDiscoveredCellInRange(
      discoveryCellReader(record, chunkSize),
      chunkSize,
      safeLocalX.minIndex,
      safeLocalX.maxIndex,
      safeLocalY.minIndex,
      safeLocalY.maxIndex
    );
    if (scan.failed) {
      scanFailed = true;
      return false;
    }
    if (!scan.found) return;
    minX = minX < safeLocalX.min ? minX : safeLocalX.min;
    minY = minY < safeLocalY.min ? minY : safeLocalY.min;
    maxX = maxX > safeLocalX.max ? maxX : safeLocalX.max;
    maxY = maxY > safeLocalY.max ? maxY : safeLocalY.max;
  });
  if (!scanCompleted || scanFailed) {
    return { x: 0, y: 0, width: dimensions.width, height: dimensions.height };
  }
  const result = Object.freeze({
    x: Number(minX),
    y: Number(minY),
    width: Math.max(1, Number(maxX - minX)),
    height: Math.max(1, Number(maxY - minY))
  });
  discoveredBoundsCache.set(map, {
    bounds: result,
    chunks: discoveredChunks,
    chunkCount: discoveredChunks.size(),
    revision
  });
  return result;
}

function visitDiscoveryBoundaryNeighbor(map, callback, x, y, nx, ny, direction, width, height) {
  if (![x, y, nx, ny].every(Number.isSafeInteger)) return;
  if (!map.infiniteScenery && (nx < 0 || ny < 0 || nx >= width || ny >= height)) return;
  if (isMapCellBlocked(map, nx, ny) || isMapCellDiscovered(map, nx, ny)) return;
  const xPlusOne = safeAdjacentCoordinate(x, 1);
  const yPlusOne = safeAdjacentCoordinate(y, 1);
  if (direction === "right") {
    if (yPlusOne === null) return;
    callback(nx, y, nx, yPlusOne);
  } else if (direction === "left") {
    if (yPlusOne === null) return;
    callback(x, y, x, yPlusOne);
  } else if (direction === "down") {
    if (xPlusOne === null) return;
    callback(x, ny, xPlusOne, ny);
  } else {
    if (xPlusOne === null) return;
    callback(x, y, xPlusOne, y);
  }
}

function safeAdjacentCoordinate(value, offset) {
  const adjacent = value + offset;
  return Number.isSafeInteger(adjacent) ? adjacent : null;
}

/**
 * Iterate boundaries originating from visible discovered floor cells. A one-cell
 * source margin keeps boundaries at the viewport edge while avoiding a global
 * scan of an infinite discovery map.
 */
export function forEachDiscoveryBoundary(map, callback, range = null) {
  if (!map || typeof callback !== "function") return;
  const visible = range === null || range === undefined
    ? null
    : normalizeCellRange(range, map, { padding: 1, finite: !map.infiniteScenery });
  const width = mapWidth(map);
  const height = mapHeight(map);
  forEachDiscoveredMapCell(map, (x, y) => {
    if (isMapCellBlocked(map, x, y)) return;
    visitDiscoveryBoundaryNeighbor(map, callback, x, y, safeAdjacentCoordinate(x, 1), y, "right", width, height);
    visitDiscoveryBoundaryNeighbor(map, callback, x, y, safeAdjacentCoordinate(x, -1), y, "left", width, height);
    visitDiscoveryBoundaryNeighbor(map, callback, x, y, x, safeAdjacentCoordinate(y, 1), "down", width, height);
    visitDiscoveryBoundaryNeighbor(map, callback, x, y, x, safeAdjacentCoordinate(y, -1), "up", width, height);
  }, visible);
}
