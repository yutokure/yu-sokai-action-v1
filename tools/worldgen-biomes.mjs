import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { analyzeWorldFloorRegion } from "../src/worldgen3/connectivity-validator.js";
import { modifierEffectMetrics, worldDiversityMetrics } from "../src/worldgen3/diversity-metrics.js";
import { generateFamily } from "../src/worldgen3/generator-families.js";
import { applyTopologyModifierParams, STRUCTURAL_MODIFIER_KINDS } from "../src/worldgen3/terrain-modifiers.js";
import { fragmentHashInput } from "../src/worldgen3/map-fragment.js";
import { selectWorldObjectives } from "../src/worldgen3/objective-placement.js";
import { FixedWorldMap } from "../src/worldgen3/world-map.js";
import { deterministicStoredZip } from "./fantasy-realms/build-packages.mjs";
import { writeWorldgenExpansion } from "./worldgen-biomes-content.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "mods", "worldgen-biomes");
const DIST = path.join(ROOT, "dist", "worldgen-biomes");
const VERSION = "0.3.0";
const PACKAGE_NAME = `WorldGen-Biomes-${VERSION}.yuactionmod`;
const PACKAGE_PATH = path.join(DIST, PACKAGE_NAME);
const PERFORMANCE_BASELINE_PATH = path.join(SOURCE, "performance-baseline.json");
const AUDIT_BOUNDS = Object.freeze({ x: -32, y: -32, width: 64, height: 64 });
const ABSOLUTE_P95_BUDGET_MS = Object.freeze({ light: 100, medium: 350, heavy: 500, meta: 900 });
const RELATIVE_P95_POLICY = Object.freeze({ maximumRatio: 1.4, additiveAllowanceMs: 8 });
const P95_GATE_MINIMUM_SAMPLES = 16;
const MODIFIER_BASE_GENERATORS = Object.freeze({
  frozen: "open-grassland", flooded: "open-grassland", "lava-scarred": "large-chamber-cave", crystallized: "large-chamber-cave",
  ruined: "open-grassland", overgrown: "open-grassland", collapsed: "large-chamber-cave", ashen: "open-grassland",
  darkened: "open-grassland", "corrupted-organic": "forest-glades",
  "more-loops": "crossroads-region", "fewer-loops": "crossroads-region", branching: "crossroads-region",
  fragmented: "island-chain", centralized: "crater-basin", "ring-shaped": "radial-city", radial: "crossroads-region",
  linearized: "island-chain", widened: "organic-medieval-city", narrowed: "organic-medieval-city", "giant-chambers": "island-chain",
  "dense-rooms": "rural-settlement", "sparse-rooms": "rural-settlement", "broken-corridors": "radial-city",
  "extra-shortcuts": "branching-cave", "dead-end-heavy": "crossroads-region"
});
const SOURCE_FILES = Object.freeze([
  "manifest.json",
  "generators/worlds.json",
  "generators/expansion.json",
  "generators/worldgen4.json",
  "generators/modifiers.json",
  "generators/modifier-expansion.json",
  "generators/modifier-worldgen4.json",
  "generators/templates.json",
  "worlds/architectures.json",
  "worlds/compositions.json",
  "realms/standard-palette.json",
  "realms/standard-assets.json",
  "visuals/scenes.json",
  "visuals/theme-decorations.json",
  "visuals/signature-treatments.json"
]);
const MATERIAL_PARAM_KEYS = Object.freeze(["floor", "secondaryFloor", "waterFloor", "wall", "secondaryWall", "waterWall"]);
const EXPECTED_RESOURCE_COUNTS = Object.freeze({
  generator: 336,
  modifier: 78,
  visualScene: 140,
  decorationSet: 8,
  surfaceTreatmentSet: 229,
  generatorTemplate: 27,
  worldArchitecture: 16,
  worldComposition: 20,
  palette: 1,
  assetCollection: 1
});

const sha256 = value => createHash("sha256").update(value).digest("hex");
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const packageFile = bytes => ({
  name: PACKAGE_NAME,
  size: bytes.length,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
});

async function sourceEntries() {
  return Promise.all(SOURCE_FILES.map(async name => [name, await readFile(path.join(SOURCE, ...name.split("/")))]));
}

async function validateSemanticMaterials(pack) {
  const standard = JSON.parse(await readFile(path.join(ROOT, "generated", "yu-standard-tiles", "visuals", "material-set.json"), "utf8"));
  const materialIds = new Set([...standard.floors, ...standard.walls].map(material => material.id));
  const semanticIds = new Set([...standard.floors, ...standard.walls].flatMap(material => [material.id, material.runtimeId]).filter(Boolean));
  const errors = [];
  for (const definition of [...pack.resources.get("generator").values(), ...pack.resources.get("modifier").values()]) {
    for (const key of MATERIAL_PARAM_KEYS) if (definition.params?.[key] && !materialIds.has(definition.params[key])) errors.push(`${definition.id} params.${key}: ${definition.params[key]}`);
    for (const semantic of [...(definition.profile?.requiredSemantics || []), ...(definition.requiredSemantics || [])]) if (!semanticIds.has(semantic)) errors.push(`${definition.id} requiredSemantics: ${semantic}`);
  }
  if (errors.length) throw new Error(`未公開のStandard Tile semantic参照があります:\n${errors.join("\n")}`);
  return { materialIds: materialIds.size, semanticIds: semanticIds.size };
}

export async function buildWorldgenBiomes() {
  await writeWorldgenExpansion();
  const entries = await sourceEntries();
  const bytes = deterministicStoredZip(entries);
  await mkdir(DIST, { recursive: true });
  await writeFile(PACKAGE_PATH, bytes);
  const pack = await inspectYuActionMod3(packageFile(bytes));
  let semanticInventory;
  let resourceCounts;
  try {
    if (pack.id !== "worldgen-biomes" || pack.version !== VERSION) throw new Error("WorldGen Biomes package identityが一致しません");
    resourceCounts = Object.fromEntries(Object.keys(EXPECTED_RESOURCE_COUNTS).map(type => [type, pack.resourceSummary[type]?.length ?? 0]));
    const mismatches = Object.keys(EXPECTED_RESOURCE_COUNTS).filter(type => resourceCounts[type] !== EXPECTED_RESOURCE_COUNTS[type]);
    if (mismatches.length) throw new Error(`WorldGen Biomes resource countが一致しません: ${JSON.stringify({ expected: EXPECTED_RESOURCE_COUNTS, actual: resourceCounts })}`);
    semanticInventory = await validateSemanticMaterials(pack);
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const report = {
    schemaVersion: 1,
    product: "WorldGen 4.0 Biome & World Architecture Library",
    version: VERSION,
    output: path.relative(ROOT, PACKAGE_PATH).replaceAll("\\", "/"),
    entries: entries.length,
    bytes: bytes.length,
    sha256: sha256(bytes),
    resources: {
      generators: resourceCounts.generator,
      modifiers: resourceCounts.modifier,
      generatorTemplates: resourceCounts.generatorTemplate,
      worldArchitectures: resourceCounts.worldArchitecture,
      worldCompositions: resourceCounts.worldComposition,
      palettes: resourceCounts.palette,
      assetCollections: resourceCounts.assetCollection,
      visualScenes: resourceCounts.visualScene,
      decorationSets: resourceCounts.decorationSet,
      surfaceTreatmentSets: resourceCounts.surfaceTreatmentSet
    },
    semanticInventory,
    rasterAssets: 0
  };
  await writeFile(path.join(DIST, "build.json"), json(report));
  return report;
}

function seedAt(index) {
  return (Math.imul(index + 1, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function percentile(values, percentileValue) {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.max(0, Math.ceil(sorted.length * percentileValue) - 1)];
}

function performanceClass(definition) {
  return definition.role === "meta" ? "meta" : definition.profile?.costClass || "medium";
}

function performanceGate(definition, measuredP95, baselineP95 = null, relativeMeasuredP95 = measuredP95) {
  const costClass = performanceClass(definition);
  const absoluteLimitMs = ABSOLUTE_P95_BUDGET_MS[costClass] || ABSOLUTE_P95_BUDGET_MS.medium;
  const absolute = Object.freeze({ limitMs: absoluteLimitMs, passed: measuredP95 <= absoluteLimitMs });
  const relativeLimitMs = baselineP95 === null ? null : baselineP95 * RELATIVE_P95_POLICY.maximumRatio + RELATIVE_P95_POLICY.additiveAllowanceMs;
  const relative = Object.freeze({
    baselineP95Ms: baselineP95,
    measuredP95Ms: relativeMeasuredP95,
    limitMs: relativeLimitMs,
    passed: relativeLimitMs === null || relativeMeasuredP95 <= relativeLimitMs,
    applicable: relativeLimitMs !== null
  });
  return Object.freeze({ costClass, passed: absolute.passed && relative.passed, absolute, relative });
}

function noveltyVector(row, cells = AUDIT_BOUNDS.width * AUDIT_BOUNDS.height) {
  const diversity = row.diversity;
  return [
    diversity.floorRatio,
    diversity.averageOpenness / 8,
    diversity.deadEnds / cells,
    diversity.junctions / cells,
    diversity.cycleRank / cells,
    diversity.materialEntropy / 4,
    diversity.waterRatio,
    diversity.obstacleRatio,
    diversity.chamberDistribution.average / cells,
    diversity.chamberDistribution.count / cells
  ];
}

function auditNovelty(rows, threshold = 0.001) {
  let minimumDistance = Infinity;
  let nearestPair = null;
  for (let left = 0; left < rows.length; left++) for (let right = left + 1; right < rows.length; right++) {
    const a = noveltyVector(rows[left]), b = noveltyVector(rows[right]);
    const distance = Math.hypot(...a.map((value, index) => value - b[index]));
    if (distance < minimumDistance) {
      minimumDistance = distance;
      nearestPair = [rows[left].id, rows[right].id];
    }
  }
  return Object.freeze({ metric: "normalized-10-channel-euclidean", threshold, minimumDistance, nearestPair: Object.freeze(nearestPair || []), passed: minimumDistance >= threshold });
}

async function openedWorldgenRuntime() {
  const build = await buildWorldgenBiomes();
  const bytes = await readFile(PACKAGE_PATH);
  const pack = await inspectYuActionMod3(packageFile(bytes));
  const runtime = new Mod3Runtime();
  runtime.load({ order: [pack], optionalFallbacks: new Map(), worldSeed: 1, modSetHash: build.sha256 });
  return { build, pack, runtime };
}

function auditModifierEffects(runtime, pack, bounds, errors) {
  const rows = [];
  for (const modifier of pack.resources.get("modifier").values()) {
    const localGenerator = MODIFIER_BASE_GENERATORS[modifier.localId] || (modifier.family === "ecology" ? "forest-glades" : "open-grassland");
    const generator = runtime.registry.generator(`worldgen-biomes:${localGenerator}`);
    const seed = 1441;
    const context = { bounds, seed, worldSeed: seed, generationPass: 0, generatorDefinition: generator };
    const base = runtime.generateFragment(generator.id, context);
    const modified = STRUCTURAL_MODIFIER_KINDS.includes(modifier.kind)
      ? generateFamily(generator.kind, context, applyTopologyModifierParams(modifier, generator.params))
      : runtime.registry.applyModifier(modifier.id, base, context);
    const observed = modifierEffectMetrics(base, modified);
    const contract = modifier.effectMetric;
    const passed = observed.effectScore >= contract.minimumScore
      && (contract.maximumScore === undefined || observed.effectScore <= contract.maximumScore);
    if (!passed) errors.push(`${modifier.localId}: Modifier effect ${observed.effectScore.toFixed(6)} does not satisfy its metric contract`);
    rows.push({ id: modifier.localId, family: modifier.family, kind: modifier.kind, contract, observed, passed });
  }
  return rows;
}

export async function recordPerformanceBaseline({ samples = 16 } = {}) {
  const { build, pack, runtime } = await openedWorldgenRuntime();
  const original = JSON.parse(await readFile(path.join(SOURCE, "generators", "worlds.json"), "utf8"));
  const rows = [];
  try {
    for (const sourceDefinition of original) {
      const definition = pack.resources.get("generator").get(`worldgen-biomes:${sourceDefinition.id}`);
      const warmContext = { bounds: AUDIT_BOUNDS, seed: seedAt(0), worldSeed: seedAt(0), generationPass: 0 };
      runtime.generateFragment(definition.id, warmContext);
      const elapsed = [];
      for (let index = 0; index < samples; index++) {
        const seed = seedAt(index + 1);
        const context = { bounds: AUDIT_BOUNDS, seed, worldSeed: seed, generationPass: 0 };
        const started = performance.now();
        runtime.generateFragment(definition.id, context);
        elapsed.push(performance.now() - started);
      }
      rows.push({ id: definition.localId, samples, p95Ms: percentile(elapsed, .95) });
    }
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const baseline = {
    schemaVersion: 1,
    catalogVersion: "0.1.0-compatible",
    recordedWithPackage: build.version,
    bounds: AUDIT_BOUNDS,
    policy: RELATIVE_P95_POLICY,
    generators: rows
  };
  await writeFile(PERFORMANCE_BASELINE_PATH, json(baseline));
  return baseline;
}

export async function auditWorldgenBiomes({ importantSeeds = 64, standardSeeds = 16 } = {}) {
  const { build, pack, runtime } = await openedWorldgenRuntime();
  const baseline = JSON.parse(await readFile(PERFORMANCE_BASELINE_PATH, "utf8"));
  const baselineById = new Map(baseline.generators.map(row => [row.id, row]));
  const errors = [];
  const rows = [];
  const fingerprints = new Map();
  const bounds = AUDIT_BOUNDS;
  try {
    for (const definition of pack.resources.get("generator").values()) {
      const seedCount = definition.tags?.includes("implement-first") || definition.role === "meta" ? importantSeeds : standardSeeds;
        const elapsed = [], floorRatios = [], openness = [], deadEnds = [], junctions = [], cycleRanks = [], entropies = [], waterRatios = [], obstacleRatios = [], chamberCounts = [], chamberAverages = [], connectivity = [];
      runtime.generateFragment(definition.id, { bounds, seed: seedAt(seedCount + 1), worldSeed: seedAt(seedCount + 1), generationPass: 0 });
      for (let index = 0; index < seedCount; index++) {
        // Keep the relative-performance cohort identical to the frozen baseline:
        // seedAt(1)..seedAt(samples). Functional audits may continue beyond it.
        const seed = seedAt(index + 1);
        const context = { bounds, seed, worldSeed: seed, generationPass: 0 };
        const started = performance.now();
        const fragment = runtime.generateFragment(definition.id, context);
        elapsed.push(performance.now() - started);
        const repeat = runtime.generateFragment(definition.id, context);
        const hashInput = fragmentHashInput(fragment);
        if (hashInput !== fragmentHashInput(repeat)) errors.push(`${definition.localId} seed ${seed}: same-seed determinism`);
        if (index === 0) {
          const fingerprint = sha256(hashInput);
          if (fingerprints.has(fingerprint)) errors.push(`${definition.localId}: topology duplicate of ${fingerprints.get(fingerprint)}`);
          fingerprints.set(fingerprint, definition.localId);
        }
        for (let cell = 0; cell < fragment.floorMask.length; cell++) {
          if (fragment.floorMask[cell] + fragment.wallMask[cell] !== 1) errors.push(`${definition.localId} seed ${seed}: invalid collision cell ${cell}`);
          if (fragment.protectedRouteMask[cell] && (!fragment.floorMask[cell] || fragment.objectCollisionMask[cell])) errors.push(`${definition.localId} seed ${seed}: blocked protected route ${cell}`);
        }
        const world = new FixedWorldMap(fragment, { forceBorder: false });
        try {
          const analysis = analyzeWorldFloorRegion(world, bounds);
          connectivity.push({
            regionSize: analysis.cells.length,
            visitedCount: analysis.visitedCount,
            complete: analysis.complete,
            truncated: analysis.truncated,
            limit: analysis.limit,
            effectiveMinimum: analysis.effectiveMinimum,
            minimumSource: analysis.minimumSource,
            minimumSatisfied: analysis.minimumSatisfied
          });
          const objectives = selectWorldObjectives(world, bounds);
          if (!analysis.complete || analysis.truncated || !analysis.minimumSatisfied || objectives.distance < 1) errors.push(`${definition.localId} seed ${seed}: objective connectivity`);
        } catch (error) {
          errors.push(`${definition.localId} seed ${seed}: ${error.message}`);
        }
        const metrics = worldDiversityMetrics(world, bounds);
        floorRatios.push(metrics.floorRatio);
        openness.push(metrics.averageOpenness);
        deadEnds.push(metrics.deadEnds);
        junctions.push(metrics.junctions);
        cycleRanks.push(metrics.cycleRank);
        entropies.push(metrics.materialEntropy);
        waterRatios.push(metrics.waterRatio);
        obstacleRatios.push(metrics.obstacleRatio);
        chamberCounts.push(metrics.chamberDistribution.count);
        chamberAverages.push(metrics.chamberDistribution.average);
      }
      const p95 = percentile(elapsed, .95);
      const baselineRow = seedCount >= P95_GATE_MINIMUM_SAMPLES ? baselineById.get(definition.localId) ?? null : null;
      const relativeP95 = baselineRow ? percentile(elapsed.slice(0, baselineRow.samples), .95) : p95;
      const gate = performanceGate(definition, p95, baselineRow?.p95Ms ?? null, relativeP95);
      if (!gate.absolute.passed) errors.push(`${definition.localId}: p95 ${p95.toFixed(3)}ms exceeds absolute ${gate.absolute.limitMs}ms`);
      if (!gate.relative.passed) errors.push(`${definition.localId}: comparable p95 ${relativeP95.toFixed(3)}ms exceeds relative ${gate.relative.limitMs.toFixed(3)}ms`);
      rows.push({
        id: definition.localId,
        family: definition.family,
        role: definition.role,
        seeds: seedCount,
        timingMs: { average: average(elapsed), p95, maximum: Math.max(...elapsed) },
        performanceGate: gate,
        diversity: {
          floorRatio: average(floorRatios),
          averageOpenness: average(openness),
          deadEnds: average(deadEnds),
          junctions: average(junctions),
          cycleRank: average(cycleRanks),
          materialEntropy: average(entropies),
          waterRatio: average(waterRatios),
          obstacleRatio: average(obstacleRatios),
          chamberDistribution: { count: average(chamberCounts), average: average(chamberAverages) }
        },
        connectivity: {
          samples: connectivity.length,
          minimumRegionSize: connectivity.length ? Math.min(...connectivity.map(row => row.regionSize)) : 0,
          minimumVisitedCount: connectivity.length ? Math.min(...connectivity.map(row => row.visitedCount)) : 0,
          complete: connectivity.length > 0 && connectivity.every(row => row.complete === true),
          truncated: connectivity.some(row => row.truncated === true),
          effectiveMinimum: connectivity[0]?.effectiveMinimum ?? null,
          minimumSource: connectivity[0]?.minimumSource ?? null
        }
      });
    }
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const modifierEffects = auditModifierEffects(runtime, pack, bounds, errors);
  const novelty = auditNovelty(rows);
  if (!novelty.passed) errors.push(`novelty distance ${novelty.minimumDistance} is below ${novelty.threshold}: ${novelty.nearestPair.join(" / ")}`);
  const report = {
    schemaVersion: 2,
    ok: errors.length === 0,
    package: build,
    matrix: { importantSeeds, standardSeeds, generatedWorlds: rows.reduce((sum, row) => sum + row.seeds, 0) },
    performancePolicy: {
      absoluteP95BudgetMs: ABSOLUTE_P95_BUDGET_MS,
      relativeP95: RELATIVE_P95_POLICY,
      minimumSamples: P95_GATE_MINIMUM_SAMPLES,
      relativeBaselineGenerators: baseline.generators.length,
      rule: "both-applicable-gates-must-pass"
    },
    generators: rows,
    modifierEffects,
    novelty,
    uniqueFirstSeedFingerprints: fingerprints.size,
    errors
  };
  await writeFile(path.join(DIST, "generation-audit.json"), json(report));
  if (errors.length) throw new Error(errors.slice(0, 50).join("\n"));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === "build") console.log(json(await buildWorldgenBiomes()));
  else if (command === "baseline") console.log(json(await recordPerformanceBaseline()));
  else if (command === "audit") {
    const quick = process.argv.includes("--quick");
    console.log(json(await auditWorldgenBiomes(quick ? { importantSeeds: 3, standardSeeds: 1 } : {})));
  } else throw new Error("usage: worldgen-biomes.mjs build|baseline|audit [--quick]");
}
