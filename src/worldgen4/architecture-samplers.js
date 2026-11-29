import { combineSeed } from "../mods3/hash.js";
import { WORLD_ARCHITECTURE_TYPES } from "../mods3/constants.js";
import { buildWeightTable, weightedIndexFromTable } from "./weighting.js";
import { architectureParamKeys, architectureSemantics, isStructuralKind } from "./architecture-semantics.js";

function positiveModulo(value, divisor) {
  return ((Math.floor(value) % divisor) + divisor) % divisor;
}

function unitHash(seed, ...values) {
  return combineSeed(seed, ...values) / 4294967296;
}

function smoothstep(value) {
  return value * value * (3 - 2 * value);
}

function valueNoise(seed, x, y, scale = 8) {
  const safeScale = Math.max(1, Number(scale) || 1);
  const gx = Math.floor(x / safeScale), gy = Math.floor(y / safeScale);
  const tx = smoothstep((x / safeScale) - gx), ty = smoothstep((y / safeScale) - gy);
  const a = unitHash(seed, "value", gx, gy), b = unitHash(seed, "value", gx + 1, gy);
  const c = unitHash(seed, "value", gx, gy + 1), d = unitHash(seed, "value", gx + 1, gy + 1);
  const top = a + (b - a) * tx, bottom = c + (d - c) * tx;
  return top + (bottom - top) * ty;
}

function stableIdCompare(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

// Weighted selection is canonicalized by semantic Region ID. The sampler
// still returns an index into the caller's source array for compatibility, but
// its internal table is always built in this stable order. This keeps the
// numeric sampler ABI separate from the semantic Region identity.
function canonicalRegionOrder(kind, regions, declaredIds) {
  const order = regions.map((_region, index) => index);
  if (isStructuralKind(kind)) return order;
  if (declaredIds.some(id => typeof id !== "string" || !id)) {
    throw new Error(kind + " samplerにはweighted Region Archetypeの安定したidが必要です");
  }
  order.sort((left, right) => stableIdCompare(declaredIds[left], declaredIds[right]) || left - right);
  return order;
}

// Weighted selection over the enabled entries only. The table is built once
// per sampler (WG4-PERF-02); the result is translated from canonical table
// order back to the source-array index, never used as a semantic Region ID.
function weightedDeclaredIndex(weightTable, unitValue, canonicalOrder) {
  return canonicalOrder[weightedIndexFromTable(weightTable, unitValue)];
}

function voronoiIndex(seed, x, y, weightTable, cellSize, salt, canonicalOrder) {
  const gx = Math.floor(x / cellSize), gy = Math.floor(y / cellSize);
  let nearest = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = gx + dx, cy = gy + dy;
    const px = (cx + unitHash(seed, salt, "x", cx, cy)) * cellSize;
    const py = (cy + unitHash(seed, salt, "y", cx, cy)) * cellSize;
    const distance = (px - x) ** 2 + (py - y) ** 2;
    if (!nearest || distance < nearest.distance) nearest = { distance, cx, cy };
  }
  return weightedDeclaredIndex(weightTable, unitHash(seed, salt, "region", nearest.cx, nearest.cy), canonicalOrder);
}

// Structural placement walks the enabled entries only: a weight-0 archetype
// is never placed by any kind, and the mapping stays identity when every
// entry is enabled (WG4-WEIGHT-02).
// Gate G (Finding 70): structural positions walk an explicit structural order
// (an array of declared indices). Without params.regionOrder it equals the
// enabled order; with regionOrder it follows the declared stable Region IDs.
function structuralIndex(value, order) {
  return order[positiveModulo(value, order.length)];
}

export function createArchitectureSampler(architecture, { seed = 1, regions } = {}) {
  const kind = String(architecture?.kind || "");
  if (!WORLD_ARCHITECTURE_TYPES.includes(kind)) throw new Error(`未対応のWorld Architectureです: ${kind || "(empty)"}`);
  if (!Array.isArray(regions) || regions.length < 2 || regions.length > 8) throw new Error("World Architecture samplerには2〜8件のRegion Archetypeが必要です");
  // Gate G (Finding 71): duplicate Region Archetype IDs fail fast here so an
  // explicit structural binding (regionOrder) can never resolve ambiguously.
  // Entries without a string id are left for the plan-level check, which owns
  // the id-required contract.
  const declaredIds = regions.map(region => (region && typeof region.id === "string" ? region.id : null));
  for (let index = 0; index < declaredIds.length; index++) {
    const id = declaredIds[index];
    if (id === null) continue;
    if (declaredIds.indexOf(id) !== index) throw new Error(`Region Archetype IDが重複しています: ${id} (${kind} samplerには一意なIDが必要です)`);
  }
  const canonicalOrder = canonicalRegionOrder(kind, regions, declaredIds);
  const canonicalRegions = canonicalOrder.map(index => regions[index]);
  // Gate G (Finding 72): architecture params are a closed set per kind.
  // Anything unread is a typo or a stale key, never silently ignored.
  const rawParams = architecture.params;
  if (rawParams !== undefined && (typeof rawParams !== "object" || rawParams === null || Array.isArray(rawParams))) {
    throw new Error(`World Architecture paramsはobjectが必要です: ${kind}`);
  }
  const params = rawParams || {};
  const allowedKeys = architectureParamKeys(kind);
  // A known-but-inapplicable key gets its own diagnostic before the generic
  // unknown-key check, so weighted-kind authors learn why regionOrder cannot
  // apply instead of only seeing the allowed-key list.
  if (params.regionOrder !== undefined && !isStructuralKind(kind)) throw new Error(`params.regionOrderは${kind}では未対応です (順序依存のstructural種別でのみ利用可能です)`);
  for (const key of Object.keys(params)) {
    if (!allowedKeys.includes(key)) throw new Error(`未対応のWorld Architecture paramsです: ${kind}.${key} (利用可能: ${allowedKeys.join(", ")})`);
  }
  let scale = 8;
  if (params.scale !== undefined) {
    if (typeof params.scale !== "number" || !Number.isFinite(params.scale)) throw new Error(`World Architecture params.scaleは有限の数値が必要です: ${kind}`);
    scale = Math.max(2, Math.floor(params.scale));
  }
  const worldSeed = Number(seed) >>> 0;

  // Built once per sampler: explicit 0 disables an entry in every kind,
  // and an all-disabled set fails here instead of silently rescaling.
  const weightTable = buildWeightTable(canonicalRegions, "Region Archetype weight");
  const enabledCount = weightTable.enabled.length;
  // Gate G (Finding 67): twin means two. Any other enabled count fails fast
  // here instead of degrading into the old left/right stripe layout.
  if (kind === "twin" && enabledCount !== 2) {
    throw new Error(`twinは有効なRegion Archetypeがちょうど2件必要です (enabled=${enabledCount}): 3件以上にはring/nested/grid-provincesを使用してください`);
  }
  // Gate G (Finding 70): without regionOrder the structural order is the
  // enabled-entries order (a documented default: reordering the regions array
  // reorders structural geography). With regionOrder the geography binds to
  // stable Region IDs, so array order no longer matters; the value must then
  // list exactly the enabled IDs, keeping weight-0 entries unplaced
  // (WG4-WEIGHT-02).
  let structuralOrder = weightTable.enabled.slice();
  let resolvedRegionOrder = null;
  if (params.regionOrder !== undefined) {
    if (!Array.isArray(params.regionOrder)) throw new Error(`params.regionOrderはRegion IDの配列が必要です: ${kind}`);
    const wanted = params.regionOrder;
    const enabledIds = weightTable.enabled.map(index => declaredIds[index]);
    for (const id of wanted) {
      if (typeof id !== "string" || !id) throw new Error(`params.regionOrderには空でないRegion IDが必要です: ${kind}`);
      if (wanted.indexOf(id) !== wanted.lastIndexOf(id)) throw new Error(`params.regionOrderが重複しています: ${kind} -> ${id}`);
      if (!enabledIds.includes(id)) {
        if (declaredIds.includes(id)) throw new Error(`params.regionOrderに無効化されたRegionが含まれています: ${kind} -> ${id} (weight 0のArchetypeは配置されません)`);
        throw new Error(`params.regionOrderに未対応のRegion IDがあります: ${kind} -> ${id}`);
      }
    }
    for (const id of enabledIds) {
      if (!wanted.includes(id)) throw new Error(`params.regionOrderは有効なRegionをすべて含める必要があります: ${kind} (不足: ${id})`);
    }
    structuralOrder = wanted.map(id => declaredIds.indexOf(id));
    resolvedRegionOrder = Object.freeze(wanted.slice());
  }

  const samplers = {
    continental: (x, y) => weightedDeclaredIndex(weightTable, valueNoise(worldSeed, x, y, scale * 2), canonicalOrder),
    archipelago: (x, y) => voronoiIndex(worldSeed, x, y, weightTable, scale, "archipelago", canonicalOrder),
    ring: (x, y) => structuralIndex(Math.floor(Math.hypot(x, y) / scale), structuralOrder),
    radial: (x, y) => structuralIndex(Math.floor(((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * structuralOrder.length), structuralOrder),
    watershed: (x, y) => structuralIndex(Math.floor((y + (valueNoise(worldSeed, x, 0, scale) - .5) * scale * 3) / scale), structuralOrder),
    "linear-journey": (x, y) => structuralIndex(Math.floor((x + y * .25) / scale), structuralOrder),
    "hub-and-spoke": (x, y) => {
      const radius = Math.hypot(x, y);
      // Gate G: the central disc belongs to the first region in structural
      // order (params.regionOrder[0] when declared, else the first enabled
      // entry); the outer sectors walk the remaining order positions.
      if (radius < scale) return structuralOrder[0];
      return structuralOrder[positiveModulo(1 + Math.floor(((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * Math.max(1, structuralOrder.length - 1)), structuralOrder.length)];
    },
    nested: (x, y) => structuralIndex(Math.floor(Math.max(Math.abs(x), Math.abs(y)) / scale), structuralOrder),
    fractured: (x, y) => weightedDeclaredIndex(weightTable, (valueNoise(worldSeed, x, y, Math.max(2, scale / 2)) + unitHash(worldSeed, "fracture", x - y)) % 1, canonicalOrder),
    twin: (x, y) => {
      const divider = x + (valueNoise(worldSeed, 0, y, scale) - .5) * scale * 4;
      // Gate G (Finding 67): exactly two enabled archetypes (enforced above),
      // so the divider always separates one half from the other.
      return divider < 0 ? structuralOrder[0] : structuralOrder[1];
    },
    spiral: (x, y) => structuralIndex(Math.floor((Math.hypot(x, y) + Math.atan2(y, x) * scale * 1.5) / scale), structuralOrder),
    "grid-provinces": (x, y) => structuralIndex(Math.floor(x / scale) + Math.floor(y / scale) * Math.ceil(Math.sqrt(regions.length)), structuralOrder),
    "voronoi-provinces": (x, y) => voronoiIndex(worldSeed, x, y, weightTable, scale * 2, "provinces", canonicalOrder),
    "mountain-spine": (x, y) => structuralIndex(Math.floor(Math.abs(x - (valueNoise(worldSeed, 0, y, scale) - .5) * scale * 4) / scale), structuralOrder),
    coastline: (x, y) => structuralIndex(Math.floor((x - (valueNoise(worldSeed, 0, y, scale) - .5) * scale * 5) / scale), structuralOrder),
    "crater-world": (x, y) => {
      const period = scale * 6;
      const localX = positiveModulo(x + period / 2, period) - period / 2;
      const localY = positiveModulo(y + period / 2, period) - period / 2;
      return structuralIndex(Math.floor(Math.hypot(localX, localY) / scale), structuralOrder);
    }
  };
  const sample = samplers[kind];
  // Gate G (Findings 62-70): every sampler carries its semantic contract and
  // its resolved structural binding, so callers can read what a name owns
  // without reverse-engineering the sampler source.
  return Object.freeze(Object.assign((macroX, macroY) => sample(Math.floor(macroX), Math.floor(macroY)), {
    kind,
    costClass: architecture.costClass || (kind === "fractured" || kind === "voronoi-provinces" ? "bounded" : "constant"),
    semantics: architectureSemantics(kind),
    regionOrder: resolvedRegionOrder,
    // Source-order IDs let Macro World Plan translate sampler indexes back to
    // the composition's semantic Region identity when the two arrays differ.
    regionIds: declaredIds.every(id => typeof id === "string" && id) ? Object.freeze(declaredIds.slice()) : null,
    canonicalRegionIds: Object.freeze(canonicalOrder.map(index => declaredIds[index]))
  }));
}

export const ARCHITECTURE_SAMPLER_KINDS = WORLD_ARCHITECTURE_TYPES;
