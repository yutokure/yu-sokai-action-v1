import { combineSeed } from "../mods3/hash.js";
import { buildWeightTable, weightedIndexFromTable } from "./weighting.js";
import { macroTraversalForDirection, resolveMacroTopology } from "./macro-topology.js";
import { architectureSemantics } from "./architecture-semantics.js";

const DIRECTIONS = Object.freeze([
  Object.freeze({ id: "north", dx: 0, dy: -1 }),
  Object.freeze({ id: "east", dx: 1, dy: 0 }),
  Object.freeze({ id: "south", dx: 0, dy: 1 }),
  Object.freeze({ id: "west", dx: -1, dy: 0 })
]);

function integer(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${label}は有限の数値が必要です`);
  return Math.floor(number);
}

function canonicalConnector(seed, macroScale, ax, ay, bx, by) {
  const horizontal = ay === by;
  const minX = Math.min(ax, bx), minY = Math.min(ay, by);
  const orientation = horizontal ? "vertical" : "horizontal";
  // WG4-CONN-04: the portal sits strictly inside the shared edge, never on a
  // macro corner cell. The formula depends only on the canonical edge
  // identity, so both sides derive the same offset (symmetric by design).
  const interiorSpan = Math.max(1, macroScale - 2);
  const offset = 1 + (combineSeed(seed, "macro-connector", orientation, minX, minY) % interiorSpan);
  const x = horizontal ? Math.max(ax, bx) * macroScale : ax * macroScale + offset;
  const y = horizontal ? ay * macroScale + offset : Math.max(ay, by) * macroScale;
  return Object.freeze({
    id: `${orientation}:${minX},${minY}`,
    orientation,
    offset,
    world: Object.freeze({ x, y })
  });
}

export function createMacroWorldPlan({ id, seed = 1, architecture, regions, sampler, macroScale = 128, biomeScale = 32 }) {
  if (typeof id !== "string" || !id) throw new Error("Macro World Planにはidが必要です");
  if (!architecture || typeof architecture !== "object") throw new Error("Macro World PlanにはWorld Architectureが必要です");
  if (!Array.isArray(regions) || regions.length < 2 || regions.length > 8) throw new Error("Macro World Planには2〜8件のRegion Archetypeが必要です");
  if (typeof sampler !== "function") throw new Error("Macro World Planにはpure samplerが必要です");
  const normalizedMacroScale = integer(macroScale, "macroScale");
  const normalizedBiomeScale = integer(biomeScale, "biomeScale");
  if (normalizedMacroScale < 16 || normalizedBiomeScale < 4 || normalizedBiomeScale > normalizedMacroScale) throw new Error("Macro/Biome scaleが範囲外です");
  const worldSeed = Number(seed) >>> 0;
  // Gate G (Finding 71): duplicate Region Archetype IDs fail fast here as
  // well as in validation and the sampler, so a direct plan construction can
  // never bind two archetypes to one identity.
  const seenRegionIds = [];
  const archetypes = Object.freeze(regions.map((region, index) => {
    if (!region || typeof region.id !== "string" || !region.id) throw new Error(`Region Archetype ${index}のidが必要です`);
    if (seenRegionIds.includes(region.id)) throw new Error(`Region Archetype IDが重複しています: ${region.id} (Macro World Planには一意なIDが必要です)`);
    seenRegionIds.push(region.id);
    if (!Array.isArray(region.biomes) || !region.biomes.length) throw new Error(`Region Archetype ${region.id}にはBiome Compositionが必要です`);
    return Object.freeze({ ...region, biomes: Object.freeze(region.biomes.map(biome => Object.freeze({ ...biome }))) });
  }));
  const regionIndexById = Object.create(null);
  for (let index = 0; index < archetypes.length; index++) regionIndexById[archetypes[index].id] = index;
  const samplerRegionIds = Array.isArray(sampler.regionIds) ? sampler.regionIds : null;
  let samplerIndexToPlanIndex = null;
  if (samplerRegionIds) {
    if (samplerRegionIds.length !== archetypes.length) throw new Error("samplerのRegion ID数がPlanと一致しません");
    samplerIndexToPlanIndex = Object.freeze(samplerRegionIds.map(regionId => {
      const index = regionIndexById[regionId];
      if (!Number.isInteger(index)) throw new Error("samplerのRegion IDがPlanにありません: " + String(regionId));
      return index;
    }));
  }
  // WG4-PERF-03: archetypeAt returns these immutable records directly. The
  // sample hot path never allocates an { index, archetype } wrapper.
  const archetypeRecords = Object.freeze(archetypes.map((archetype, index) => Object.freeze({ index, archetype })));
  // WG4-WEIGHT-02: every archetype keeps at least one enabled biome, and the
  // enabled region count stays inside the architecture-declared range.
  // Tables are derived once here (WG4-PERF-02), never per sample.
  const regionWeightTable = buildWeightTable(archetypes, "Region Archetype weight");
  const minimumArchetypes = Number(architecture.minimumArchetypes);
  if (Number.isFinite(minimumArchetypes) && regionWeightTable.enabled.length < minimumArchetypes) {
    throw new Error(`有効なRegion Archetypeが不足しています: ${id} (enabled=${regionWeightTable.enabled.length} minimum=${minimumArchetypes})`);
  }
  const maximumArchetypes = Number(architecture.maximumArchetypes);
  if (Number.isFinite(maximumArchetypes) && regionWeightTable.enabled.length > maximumArchetypes) {
    throw new Error(`有効なRegion Archetypeが多すぎます: ${id} (enabled=${regionWeightTable.enabled.length} maximum=${maximumArchetypes})`);
  }
  const biomeWeightTables = archetypes.map(archetype => buildWeightTable(archetype.biomes, `Biome weight@${archetype.id}`));
  const topology = resolveMacroTopology(architecture);

  const archetypeAt = (macroX, macroY) => {
    const samplerIndex = integer(sampler(macroX, macroY), "sampler result");
    if (samplerIndex < 0 || samplerIndex >= archetypes.length) throw new Error(`sampler result ${samplerIndex}はRegion Archetype範囲外です`);
    const index = samplerIndexToPlanIndex ? samplerIndexToPlanIndex[samplerIndex] : samplerIndex;
    if (!Number.isInteger(index) || index < 0 || index >= archetypes.length) throw new Error(`sampler Region ID ${samplerIndex}はPlanのRegion Archetype範囲外です`);
    return archetypeRecords[index];
  };

  const sampleMacro = (macroXValue, macroYValue) => {
    const macroX = integer(macroXValue, "macroX"), macroY = integer(macroYValue, "macroY");
    const current = archetypeAt(macroX, macroY);
    const neighbors = {}, connectors = {}, traversal = {};
    for (const direction of DIRECTIONS) {
      const nx = macroX + direction.dx, ny = macroY + direction.dy;
      const neighbor = archetypeAt(nx, ny);
      neighbors[direction.id] = Object.freeze({ macroX: nx, macroY: ny, archetypeIndex: neighbor.index, archetypeId: neighbor.archetype.id });
      connectors[direction.id] = canonicalConnector(worldSeed, normalizedMacroScale, macroX, macroY, nx, ny);
      traversal[direction.id] = macroTraversalForDirection(topology, macroX, macroY, direction.id);
    }
    return Object.freeze({
      macroX,
      macroY,
      instanceId: `${current.archetype.id}@${macroX},${macroY}`,
      archetypeIndex: current.index,
      archetypeId: current.archetype.id,
      archetype: current.archetype,
      neighbors: Object.freeze(neighbors),
      connectors: Object.freeze(connectors),
      traversal: Object.freeze(traversal)
    });
  };

  const sampleBiome = (worldXValue, worldYValue) => {
    const worldX = integer(worldXValue, "worldX"), worldY = integer(worldYValue, "worldY");
    const macroX = Math.floor(worldX / normalizedMacroScale), macroY = Math.floor(worldY / normalizedMacroScale);
    // WG4-PERF-02: biome identity resolves from one archetype lookup plus one
    // precomputed table walk. No neighbor or connector projection is built.
    const current = archetypeAt(macroX, macroY);
    const biomeX = Math.floor(worldX / normalizedBiomeScale), biomeY = Math.floor(worldY / normalizedBiomeScale);
    const unit = combineSeed(worldSeed, "biome", current.archetype.id, biomeX, biomeY) / 4294967296;
    const biomeIndex = weightedIndexFromTable(biomeWeightTables[current.index], unit);
    return Object.freeze({
      worldX,
      worldY,
      biomeX,
      biomeY,
      macroX,
      macroY,
      regionInstanceId: `${current.archetype.id}@${macroX},${macroY}`,
      archetypeId: current.archetype.id,
      archetypeIndex: current.index,
      biomeIndex,
      biome: current.archetype.biomes[biomeIndex]
    });
  };

  return Object.freeze({
    id,
    seed: worldSeed,
    architecture: Object.freeze({ ...architecture }),
    regions: archetypes,
    macroScale: normalizedMacroScale,
    biomeScale: normalizedBiomeScale,
    costClass: sampler.costClass || architecture.costClass || "constant",
    topology,
    // Gate G (Findings 62-70): the plan carries the refined architecture
    // meaning (region-partition contract from architecture-semantics.js) and
    // the resolved structural binding (stable Region IDs when the
    // architecture declares params.regionOrder, else null for the documented
    // array-order default). resolveMacroTopology above already rejects an
    // unknown kind, so the lookup below cannot meet one.
    semantics: sampler.semantics || architectureSemantics(architecture.kind),
    regionOrder: sampler.regionOrder !== undefined ? sampler.regionOrder : null,
    sampleMacro,
    sampleBiome
  });
}
