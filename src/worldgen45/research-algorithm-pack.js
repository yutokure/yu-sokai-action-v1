import { WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { createAlgorithmKernelRegistry } from "./algorithm-kernel-registry.js";
import {
  CONSTRUCTIVE_ALGORITHM_DEFINITIONS,
  CONSTRUCTIVE_ALGORITHM_KINDS,
  registerConstructiveAlgorithmKernels
} from "./constructive-algorithms.js";
import {
  CELLULAR_ALGORITHM_DEFINITIONS,
  CELLULAR_ALGORITHM_KINDS,
  registerCellularAlgorithmKernels
} from "./cellular-algorithms.js";
import {
  E6_ALGORITHM_DEFINITIONS,
  E6_ALGORITHM_KINDS,
  registerGrammarConstraintAlgorithmKernels
} from "./grammar-constraint-algorithms.js";
import {
  E7_ALGORITHM_DEFINITIONS,
  E7_ALGORITHM_KINDS,
  registerWfcAlgorithmKernels
} from "./wfc-algorithms.js";
import {
  E8_ALGORITHM_DEFINITIONS,
  E8_ALGORITHM_KINDS,
  registerSearchEvolutionAlgorithmKernels
} from "./search-evolution-algorithms.js";
import {
  E9_ALGORITHM_DEFINITIONS,
  E9_ALGORITHM_KINDS,
  registerQualityDiversityAlgorithmKernels
} from "./quality-diversity-algorithms.js";
import {
  E10_ALGORITHM_DEFINITIONS,
  E10_ALGORITHM_KINDS,
  registerLearnedExperimentalAlgorithmKernels
} from "./learned-experimental-algorithms.js";
import {
  FIELD_TERRAIN_ALGORITHM_DEFINITIONS,
  FIELD_TERRAIN_ALGORITHM_KINDS,
  registerFieldTerrainAlgorithmKernels
} from "./field-terrain-algorithms.js";
import {
  GEOMETRY_ALGORITHM_DEFINITIONS,
  GEOMETRY_ALGORITHM_KINDS,
  registerGeometryAlgorithmKernels
} from "./geometry-network-algorithms.js";
import {
  MAZE_ALGORITHM_DEFINITIONS,
  MAZE_ALGORITHM_KINDS,
  registerMazeAlgorithmKernels
} from "./maze-algorithms.js";

const FAMILY_SPECS = Object.freeze([
  Object.freeze({ id: "maze", kinds: MAZE_ALGORITHM_KINDS, definitions: MAZE_ALGORITHM_DEFINITIONS, register: registerMazeAlgorithmKernels }),
  Object.freeze({ id: "constructive", kinds: CONSTRUCTIVE_ALGORITHM_KINDS, definitions: CONSTRUCTIVE_ALGORITHM_DEFINITIONS, register: registerConstructiveAlgorithmKernels }),
  Object.freeze({ id: "cellular", kinds: CELLULAR_ALGORITHM_KINDS, definitions: CELLULAR_ALGORITHM_DEFINITIONS, register: registerCellularAlgorithmKernels }),
  Object.freeze({ id: "geometry", kinds: GEOMETRY_ALGORITHM_KINDS, definitions: GEOMETRY_ALGORITHM_DEFINITIONS, register: registerGeometryAlgorithmKernels }),
  Object.freeze({ id: "field", kinds: FIELD_TERRAIN_ALGORITHM_KINDS, definitions: FIELD_TERRAIN_ALGORITHM_DEFINITIONS, register: registerFieldTerrainAlgorithmKernels }),
  Object.freeze({ id: "grammar", kinds: E6_ALGORITHM_KINDS, definitions: E6_ALGORITHM_DEFINITIONS, register: registerGrammarConstraintAlgorithmKernels }),
  Object.freeze({ id: "wfc", kinds: E7_ALGORITHM_KINDS, definitions: E7_ALGORITHM_DEFINITIONS, register: registerWfcAlgorithmKernels }),
  Object.freeze({ id: "search", kinds: E8_ALGORITHM_KINDS, definitions: E8_ALGORITHM_DEFINITIONS, register: registerSearchEvolutionAlgorithmKernels }),
  Object.freeze({ id: "quality-diversity", kinds: E9_ALGORITHM_KINDS, definitions: E9_ALGORITHM_DEFINITIONS, register: registerQualityDiversityAlgorithmKernels }),
  Object.freeze({ id: "learned", kinds: E10_ALGORITHM_KINDS, definitions: E10_ALGORITHM_DEFINITIONS, register: registerLearnedExperimentalAlgorithmKernels })
]);

const familyByKind = new Map();
const definitions = {};
const kinds = [];
for (const family of FAMILY_SPECS) {
  for (const kind of family.kinds) {
    if (familyByKind.has(kind) || definitions[kind]) throw new Error(`Research Algorithm kindが重複しています: ${kind}`);
    familyByKind.set(kind, family.id);
    definitions[kind] = family.definitions[kind];
    kinds.push(kind);
  }
}

if (kinds.length !== WORLDGEN45_ALGORITHM_KINDS.length
  || new Set(kinds).size !== WORLDGEN45_ALGORITHM_KINDS.length
  || WORLDGEN45_ALGORITHM_KINDS.some(kind => !familyByKind.has(kind))) {
  throw new Error("Research Algorithm registryのkind集合がcanonical 80種と一致しません");
}

export const RESEARCH_ALGORITHM_FAMILIES = Object.freeze(FAMILY_SPECS.map(family => family.id));
export const RESEARCH_ALGORITHM_KINDS = Object.freeze([...WORLDGEN45_ALGORITHM_KINDS]);
export const RESEARCH_ALGORITHM_DEFINITIONS = Object.freeze({ ...definitions });
export const RESEARCH_ALGORITHM_FAMILY_BY_KIND = Object.freeze(Object.fromEntries(familyByKind));

export function registerResearchAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const family of FAMILY_SPECS) family.register(registry);
  const registeredKinds = registry.list().map(entry => entry.kind).sort();
  const expectedKinds = [...RESEARCH_ALGORITHM_KINDS].sort();
  if (JSON.stringify(registeredKinds) !== JSON.stringify(expectedKinds)) {
    throw new Error("Research Algorithm registryがE1-E10のcanonical 80種を満たしていません");
  }
  return registry;
}

export function createResearchAlgorithmKernelRegistry() {
  return registerResearchAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export function isResearchAlgorithmKind(kind) {
  return typeof kind === "string" && familyByKind.has(kind);
}

export function researchAlgorithmDefinition(kind) {
  return RESEARCH_ALGORITHM_DEFINITIONS[kind];
}

export function researchAlgorithmFamily(kind) {
  return RESEARCH_ALGORITHM_FAMILY_BY_KIND[kind] || null;
}

export function researchAlgorithmKindCount() {
  return RESEARCH_ALGORITHM_KINDS.length;
}

export function researchAlgorithmCatalogSubset() {
  return Object.freeze(RESEARCH_ALGORITHM_KINDS.map(kind => Object.freeze({
    kind,
    family: RESEARCH_ALGORITHM_FAMILY_BY_KIND[kind],
    definition: RESEARCH_ALGORITHM_DEFINITIONS[kind]
  })));
}
