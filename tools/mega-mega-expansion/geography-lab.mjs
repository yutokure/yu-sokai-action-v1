import path from "node:path";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { resolveMod3Set } from "../../src/mods3/dependency-resolver.js";
import { Mod3Runtime } from "../../src/mods3/runtime.js";
import { createResearchAlgorithmKernelRegistry } from "../../src/worldgen45/research-algorithm-pack.js";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { buildGateNPackage, packageFile as showcasePackageFile } from "../worldgen45-gate-n-pack.mjs";
import { directoryPackage } from "../worldgen45-gate-n-fixture.mjs";
import { ROOT, localResourceId } from "./geography-presets.mjs";

// Non-release D Track evaluation pack. It is assembled in memory from compiled
// preset definitions and loaded through the real MOD3 inspector, resolver and
// Mod3Runtime so every resource passes the frozen host validation.
export const LAB_PACK_ID = "mme-dtrack-lab";
export const LAB_FEATURES = Object.freeze([
  "algorithm-kernels-v1", "algorithm-pipelines-v1", "macro-landmass-v1", "environmental-fields-v1",
  "macro-feature-network-v1", "biome-architecture-v1", "ecotone-v1", "world-geography-v1", "fixed-geography-v1"
]);
export const SHOWCASE_BIOMES = Object.freeze([
  "meadow", "forest", "marsh", "desert", "alpine", "riverlands", "snow", "cave", "wildflower",
  "island", "ruins", "crystal", "tundra", "oasis", "ridge", "city", "badlands", "coast"
]);
const ARCHITECTURES = Object.freeze([
  "continental", "archipelago", "ring", "radial", "watershed", "linear-journey", "hub-and-spoke", "nested",
  "fractured", "twin", "spiral", "grid-provinces", "voronoi-provinces", "mountain-spine", "coastline", "crater-world"
]);
export const LAB_K1_KERNEL = "worldgen-research-algorithms:fractal-brownian-motion-kernel";
export const LAB_K2_PIPELINE = "worldgen-research-algorithms:hybrid-geometry-delaunay-mst";

export const biomeRef = id => `worldgen45-showcase:${id}`;
const field = resource => ({ type: "environmentalField", resource });

// D0 evaluates landmass grammar only, so its neutral lab Ecology reads the
// preset's own elevation: low / mid / high. Later Gates pass their own
// Biome Architecture and Ecotone definitions.
export function neutralLabBiomeArchitecture(compiled) {
  return {
    id: localResourceId(compiled.prefix, "lab-altitude"),
    name: `${compiled.presetId} lab altitude bands`,
    strategy: "altitude-bands",
    fields: [field(compiled.fieldIds.elevation)],
    archetypes: [
      { id: "high", biome: biomeRef("alpine"), priority: 2, predicates: [{ field: field(compiled.fieldIds.elevation), operator: "gte", value: 0.62 }] },
      { id: "mid", biome: biomeRef("meadow"), priority: 1, predicates: [{ field: field(compiled.fieldIds.elevation), operator: "between", value: { min: 0.3, max: 0.62 } }] },
      { id: "low", biome: biomeRef("coast"), priority: 0 }
    ]
  };
}

export function labSettlementIntent(compiled, { anchors } = {}) {
  const size = 16;
  const { bounds, focus } = compiled;
  const x = Math.max(bounds.x, Math.min(bounds.x + bounds.width - size, focus.x - size / 2));
  const y = Math.max(bounds.y, Math.min(bounds.y + bounds.height - size, focus.y - size / 2));
  const intentBounds = { x, y, width: size, height: size };
  const resolvedAnchors = anchors || [
    { id: "focus", x: x + 8, y: y + 8, role: "capital", weight: 3 },
    { id: "north", x: x + 2, y: y + 2, role: "village", weight: 1 },
    { id: "east", x: x + 13, y: y + 3, role: "harbor", weight: 1 },
    { id: "south", x: x + 4, y: y + 13, role: "outpost", weight: 1 }
  ];
  return {
    type: "settlement-intent",
    bounds: intentBounds,
    anchors: resolvedAnchors,
    definitionHash: `${compiled.prefix}-intent`,
    settlementIntentHash: `${compiled.prefix}-intent-hash`
  };
}

export function labWorldGeography(compiled, { biomeArchitecture, ecotones = [], networks = compiled.networks, settlementIntent } = {}) {
  return {
    id: localResourceId(compiled.prefix, "world"),
    ...(compiled.coastMaterialPolicy === undefined ? {} : {coastMaterialPolicy:compiled.coastMaterialPolicy}),
    name: `${compiled.presetId} D Track lab geography`,
    description: `Non-release D Track evaluation geography for ${compiled.presetId}.`,
    landmass: compiled.macroLandmass.id,
    fields: compiled.environmentalFields.map(entry => field(entry.id)),
    architecture: compiled.architecture,
    biomeArchitecture: biomeArchitecture.id,
    networks: networks.map(entry => entry.id),
    ecotones: ecotones.map(entry => entry.id),
    backend: { mode: "fixed", cacheLimit: 3 },
    settlementIntent: settlementIntent || compiled.settlementIntent || labSettlementIntent(compiled)
  };
}

function dedupe(entries) {
  const byId = new Map();
  for (const entry of entries) {
    const existing = byId.get(entry.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(entry)) throw new Error(`conflicting lab resource ${entry.id}`);
    byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((left, right) => left.id.localeCompare(right.id));
}

// worlds: [{ compiled, biomeArchitecture, ecotones?, networks?, settlementIntent? }]
export function buildLabPackEntries(worlds) {
  const landmasses = [], fields = [], networks = [], biomes = [], ecotones = [], roots = [];
  for (const world of worlds) {
    const biomeArchitecture = world.biomeArchitecture || neutralLabBiomeArchitecture(world.compiled);
    const worldNetworks = world.networks || world.compiled.networks;
    const worldEcotones = world.ecotones || [];
    landmasses.push(world.compiled.macroLandmass);
    fields.push(...world.compiled.environmentalFields);
    networks.push(...worldNetworks);
    biomes.push(biomeArchitecture);
    ecotones.push(...worldEcotones);
    roots.push(labWorldGeography(world.compiled, { biomeArchitecture, ecotones: worldEcotones, networks: worldNetworks, settlementIntent: world.settlementIntent }));
  }
  const content = {
    macroLandmasses: ["geography/landmasses/lab.json", dedupe(landmasses)],
    environmentalFields: ["geography/fields/lab.json", dedupe(fields)],
    macroFeatureNetworks: ["geography/features/lab.json", dedupe(networks)],
    biomeArchitectures: ["geography/biomes/lab.json", dedupe(biomes)],
    ecotoneProfiles: ["geography/ecotones/lab.json", dedupe(ecotones)],
    worldGeographies: ["worlds/geographies/lab.json", dedupe(roots)]
  };
  const exportsByType = {
    macroLandmass: content.macroLandmasses[1], environmentalField: content.environmentalFields[1],
    macroFeatureNetwork: content.macroFeatureNetworks[1], biomeArchitecture: content.biomeArchitectures[1],
    ecotoneProfile: content.ecotoneProfiles[1], worldGeography: content.worldGeographies[1]
  };
  const manifest = {
    api: "3.0",
    kind: "map-visual",
    id: LAB_PACK_ID,
    name: "MME D Track Geography Lab (non-release)",
    version: "1.0.0",
    author: "Yu Sokai Action",
    description: "Non-release in-memory evaluation pack for MME D Track presets.",
    minimumRuntime: "4.5.0",
    features: [...LAB_FEATURES, ...(landmasses.some(row => row.noiseABI) || fields.some(row => row.noiseABI) ? ['mme-noise-v2'] : []),
      ...(roots.some(row=>row.coastMaterialPolicy) ? ['mme-coast-material-v2'] : [])],
    usePolicy: "allow-list",
    imports: [
      { pack: "worldgen-biomes", version: "^0.3.0", required: true, allow: ARCHITECTURES.map(kind => `worldArchitecture:${kind}`) },
      { pack: "worldgen-research-algorithms", version: "^1.0.0", required: true, allow: ["algorithmKernel:fractal-brownian-motion-kernel", "algorithmPipeline:hybrid-geometry-delaunay-mst"] },
      { pack: "worldgen45-showcase", version: "^1.0.0", required: true, allow: SHOWCASE_BIOMES.map(id => `biome:${id}`) }
    ],
    content: {},
    exports: {}
  };
  const entries = [];
  for (const [collection, [file, values]] of Object.entries(content)) {
    if (!values.length) continue;
    manifest.content[collection] = file;
    entries.push([file, Buffer.from(`${JSON.stringify(values)}\n`)]);
  }
  for (const [type, values] of Object.entries(exportsByType)) if (values.length) manifest.exports[type] = values.map(entry => entry.id);
  entries.push(["manifest.json", Buffer.from(`${JSON.stringify(manifest)}\n`)]);
  return { manifest, entries, roots: content.worldGeographies[1] };
}

function memoryFile(name, bytes) {
  return { name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
}

let sharedSources = null;
async function hostSources() {
  if (!sharedSources) {
    sharedSources = (async () => {
      const showcaseBuild = await buildGateNPackage({ write: false });
      const [standard, biomes, research] = await Promise.all([
        directoryPackage(path.join(ROOT, "generated", "yu-standard-tiles"), { includeAssets: true }),
        directoryPackage(path.join(ROOT, "mods", "worldgen-biomes")),
        directoryPackage(path.join(ROOT, "mods", "worldgen-research-algorithms"))
      ]);
      return { showcase: showcasePackageFile(showcaseBuild.bytes), standard: standard.file, biomes: biomes.file, research: research.file };
    })();
  }
  return sharedSources;
}

export async function loadGeographyLab(worlds, { worldSeed = 4511 } = {}) {
  const sources = await hostSources();
  const { entries, roots, manifest } = buildLabPackEntries(worlds);
  const labBytes = deterministicStoredZip(entries);
  const packs = await Promise.all([
    inspectYuActionMod3(sources.standard, { allowLarge: true }),
    inspectYuActionMod3(sources.biomes),
    inspectYuActionMod3(sources.research),
    inspectYuActionMod3(sources.showcase),
    inspectYuActionMod3(memoryFile(`${LAB_PACK_ID}.yuactionmod`, labBytes))
  ]);
  const labPack = packs.at(-1);
  if (labPack.warnings?.length) throw new Error(`lab pack warnings: ${labPack.warnings.join("; ")}`);
  const resolved = await resolveMod3Set(packs, worldSeed);
  const runtime = new Mod3Runtime({ algorithmKernelRegistry: createResearchAlgorithmKernelRegistry() });
  runtime.load(resolved);
  return {
    runtime,
    manifest,
    roots,
    qualified: id => `${LAB_PACK_ID}:${id}`,
    dispose() {
      for (const pack of packs) {
        pack.assetRegistry?.dispose?.();
        pack.archive?.dispose?.();
      }
    }
  };
}

export function formalGeographySnapshot(lab, compiled, worldSeed) {
  const rootId = lab.qualified(localResourceId(compiled.prefix, "world"));
  const root = lab.runtime.materializeWorldGeography(rootId);
  const plan = lab.runtime.createWorldGeographyPlan(rootId, {
    regionAssignment: { identity: `${compiled.prefix}:region`, bounds: compiled.bounds, architectureId: root.architecture },
    bounds: compiled.bounds,
    worldSeed
  });
  return { plan, snapshot: lab.runtime.materializeWorldGeographyPlan(plan) };
}

// The same host-owned Macro Landmass sampler that the formal stage
// materializer instantiates, resolved from the loaded lab resource.
export function hostLandmassSnapshot(lab, compiled, worldSeed) {
  return lab.runtime.createMacroLandmass(lab.qualified(compiled.macroLandmass.id), { worldSeed }).materialize();
}

export function gameplayEntryId(lab, compiled) {
  return `worldgen45:worldGeography:${lab.qualified(localResourceId(compiled.prefix, "world"))}`;
}

export function createLabGameplayWorld(lab, compiled, { seed, objectiveSize = 48, bounds } = {}) {
  return lab.runtime.createGameplayWorld(
    { kind: "world-composition", id: gameplayEntryId(lab, compiled) },
    bounds ? { seed, bounds } : { seed, objectiveSize }
  );
}
