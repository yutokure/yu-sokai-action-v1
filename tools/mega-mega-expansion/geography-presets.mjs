import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ENVIRONMENTAL_FIELD_DEFAULT_SCALES, ENVIRONMENTAL_FIELD_KINDS, MACRO_LANDMASS_KINDS, MACRO_LANDMASS_SEED_POLICIES } from "../../src/mods3/constants.js";
import { normalizeMacroLandmassParameters } from "../../src/worldgen45/macro-landmass.js";
import { normalizeNoiseABI } from '../../src/worldgen45/procedural-noise.js';
import { hash } from "./metric-utils.mjs";
import { validateStructure } from "./structure-contract.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const GEOGRAPHY_PRESET_LIBRARY_PATH = "authoring/mme/geography/geography-presets.v1.json";
export const GEOGRAPHY_PRESET_SCHEMA = "mme-geography-preset-library-v1";
export const PRESET_IDS = Object.freeze(Array.from({ length: 36 }, (_, index) => `G${String(index + 1).padStart(2, "0")}`));
export const GATE_PRESET_RANGES = Object.freeze({ D0: ["G01", "G12"], D1: ["G13", "G24"], D2: ["G25", "G36"] });
const LAYER_BY_GATE = Object.freeze({ D0: "landmass", D1: "physical", D2: "structural" });
const ALLOWED_SIZES = Object.freeze([64, 96, 128, 192]);
export const SIGNATURE_METRICS = Object.freeze([
  "landFraction", "componentCount", "majorComponents", "largestComponentShare", "enclosedWaterFraction",
  "centerLandFraction", "anisotropy", "maxInteriorDistanceRatio", "coastRatio", "reliefPeakRadius", "waterBodyCount",
  "riverCount", "riverMouthCount", "riverMergeCount", "longestRiverRatio", "riverCellFraction", "majorWatershedCount",
  "largestWatershedShare", "ridgeCellFraction", "ridgeComponentCount", "longestRidgeExtentRatio", "ridgeNearCoastRatio",
  "valleyCellFraction", "longestValleyExtentRatio", "flatLandFraction", "terraceLevels", "temperatureMean", "moistureMean", "endorheicShare", "ridgeSpanRatio",
  "entranceOnLand", "coreOnLand", "entranceCoreDistanceRatio", "routeCells", "routeBridgeCells", "routeDirectness", "routeGateCells",
  "wallsCrossedByRoute", "coreEnclosure", "wallComponents", "zoneCategoryCount", "zoneRegionCount", "entranceCoreZoneChange", "tortuosity",
  "elevationPeakRadius", "routeLandComponents"
]);
const PRESET_KEYS = new Set(["presetId", "gate", "layer", "name", "basePreset", "landmass", "scale", "fieldScales", "fields", "k1", "structure", "focus", "design", "signature", "signatureMean"]);
const DESIGN_KEYS = ["grammar", "walk", "landmarks", "centerPeriphery", "waterRelation", "useCases"];

function fail(pathValue, message) {
  throw new Error(`${pathValue}: ${message}`);
}

function plainObject(value, pathValue) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(pathValue, "object is required");
  return value;
}

function closedKeys(value, allowed, pathValue) {
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${pathValue}.${key}`, "unknown field");
}

function nonEmptyString(value, pathValue) {
  if (typeof value !== "string" || !value.trim()) fail(pathValue, "non-empty string is required");
  return value;
}

function range(value, pathValue) {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite) || value[0] > value[1]) fail(pathValue, "[min,max] is required");
  return value;
}

function presetIndex(id) {
  return Number(id.slice(1));
}

export function presetInGate(presetId, gate) {
  const [from, to] = GATE_PRESET_RANGES[gate];
  const index = presetIndex(presetId);
  return index >= presetIndex(from) && index <= presetIndex(to);
}

function validateDesign(design, pathValue) {
  plainObject(design, pathValue);
  closedKeys(design, new Set(DESIGN_KEYS), pathValue);
  for (const key of DESIGN_KEYS.slice(0, 5)) nonEmptyString(design[key], `${pathValue}.${key}`);
  if (!Array.isArray(design.useCases) || !design.useCases.length) fail(`${pathValue}.useCases`, "at least one use case is required");
  for (const [index, entry] of design.useCases.entries()) nonEmptyString(entry, `${pathValue}.useCases[${index}]`);
}

function validateLandmass(landmass, pathValue) {
  plainObject(landmass, pathValue);
  closedKeys(landmass, new Set(["kind", "seedPolicy", "params"]), pathValue);
  if (!MACRO_LANDMASS_KINDS.includes(landmass.kind)) fail(`${pathValue}.kind`, `not an existing macroLandmass kind: ${landmass.kind}`);
  if (!MACRO_LANDMASS_SEED_POLICIES.includes(landmass.seedPolicy)) fail(`${pathValue}.seedPolicy`, `not an existing seed policy: ${landmass.seedPolicy}`);
  // Host-owned parameter specification is the only authority for ranges.
  normalizeMacroLandmassParameters(landmass.kind, landmass.params || {}, `${pathValue}.params`);
}

function validateFieldScales(value, pathValue) {
  plainObject(value, pathValue);
  for (const [kind, scale] of Object.entries(value)) {
    if (!ENVIRONMENTAL_FIELD_KINDS.includes(kind)) fail(`${pathValue}.${kind}`, "unknown Environmental Field kind");
    if (!(Number.isFinite(scale) && scale > 0)) fail(`${pathValue}.${kind}`, "positive finite scale is required");
    const ratio = scale / ENVIRONMENTAL_FIELD_DEFAULT_SCALES[kind];
    if (ratio < 0.0625 || ratio > 64) fail(`${pathValue}.${kind}`, "scale ratio exceeds the host clamp; refusing silent clamping");
  }
}

export function validateGeographyPresetLibrary(library, { gates = ["D0"] } = {}) {
  plainObject(library, "$library");
  if (library.schemaVersion !== GEOGRAPHY_PRESET_SCHEMA) fail("$library.schemaVersion", "unsupported schema");
  if (!Array.isArray(library.presets)) fail("$library.presets", "array is required");
  const byId = new Map();
  for (const [index, preset] of library.presets.entries()) {
    const pathValue = `$library.presets[${index}]`;
    plainObject(preset, pathValue);
    closedKeys(preset, PRESET_KEYS, pathValue);
    if (!PRESET_IDS.includes(preset.presetId)) fail(`${pathValue}.presetId`, "must be G01..G36");
    if (byId.has(preset.presetId)) fail(`${pathValue}.presetId`, `duplicate preset ${preset.presetId}`);
    if (!GATE_PRESET_RANGES[preset.gate] || !presetInGate(preset.presetId, preset.gate)) fail(`${pathValue}.gate`, "preset/gate ownership mismatch");
    if (preset.layer !== LAYER_BY_GATE[preset.gate]) fail(`${pathValue}.layer`, `${preset.gate} owns layer ${LAYER_BY_GATE[preset.gate]}`);
    plainObject(preset.name, `${pathValue}.name`);
    nonEmptyString(preset.name.ja, `${pathValue}.name.ja`);
    nonEmptyString(preset.name.en, `${pathValue}.name.en`);
    if (preset.gate === "D0") {
      if (preset.basePreset !== undefined) fail(`${pathValue}.basePreset`, "D0 presets are the base grammar and cannot inherit");
      validateLandmass(preset.landmass, `${pathValue}.landmass`);
    } else {
      if (typeof preset.basePreset !== "string") fail(`${pathValue}.basePreset`, `${preset.gate} presets must inherit an earlier preset`);
      if (preset.landmass !== undefined) {
        plainObject(preset.landmass, `${pathValue}.landmass`);
        closedKeys(preset.landmass, new Set(["kind", "seedPolicy", "params"]), `${pathValue}.landmass`);
      }
    }
    if (preset.gate === "D1") validatePhysicalPreset(preset, pathValue);
    else if (preset.gate === "D2") {
      if (preset.fields !== undefined) validateFieldRecipe(preset.fields, `${pathValue}.fields`);
      if (preset.k1 !== undefined) validateK1(preset.k1, `${pathValue}.k1`);
      if (preset.structure === undefined) fail(`${pathValue}.structure`, "structural presets declare their skeleton");
    }
    if (preset.gate !== "D2" && preset.structure !== undefined) fail(`${pathValue}.structure`, "only D2 presets carry a structural skeleton");
    else if (preset.gate === "D0" && (preset.fields !== undefined || preset.k1 !== undefined)) fail(pathValue, "D0 presets are Landmass grammar only");
    plainObject(preset.scale, `${pathValue}.scale`);
    closedKeys(preset.scale, new Set(["defaultSize", "sizes"]), `${pathValue}.scale`);
    if (!Array.isArray(preset.scale.sizes) || !preset.scale.sizes.length || preset.scale.sizes.some(size => !ALLOWED_SIZES.includes(size))) {
      fail(`${pathValue}.scale.sizes`, `sizes must be drawn from ${ALLOWED_SIZES.join("/")}`);
    }
    if (!preset.scale.sizes.includes(preset.scale.defaultSize)) fail(`${pathValue}.scale.defaultSize`, "must be one of sizes");
    validateFieldScales(preset.fieldScales ?? {}, `${pathValue}.fieldScales`);
    plainObject(preset.focus, `${pathValue}.focus`);
    closedKeys(preset.focus, new Set(["u", "v"]), `${pathValue}.focus`);
    for (const axis of ["u", "v"]) if (!(Number.isFinite(preset.focus[axis]) && Math.abs(preset.focus[axis]) <= 0.8)) fail(`${pathValue}.focus.${axis}`, "must be within [-0.8,0.8]");
    validateDesign(preset.design, `${pathValue}.design`);
    plainObject(preset.signature, `${pathValue}.signature`);
    if (!Object.keys(preset.signature).length) fail(`${pathValue}.signature`, "at least one measurable intent is required");
    for (const [metric, bounds] of Object.entries(preset.signature)) {
      if (!SIGNATURE_METRICS.includes(metric)) fail(`${pathValue}.signature.${metric}`, "unknown metric");
      range(bounds, `${pathValue}.signature.${metric}`);
    }
    // signatureMean: bands on the 8-seed mean, for structure that is
    // stochastic per seed but must hold on average (declared, never implied).
    for (const [metric, bounds] of Object.entries(preset.signatureMean ?? {})) {
      if (!SIGNATURE_METRICS.includes(metric)) fail(`${pathValue}.signatureMean.${metric}`, "unknown metric");
      range(bounds, `${pathValue}.signatureMean.${metric}`);
    }
    byId.set(preset.presetId, preset);
  }
  for (const gate of gates) {
    const [from, to] = GATE_PRESET_RANGES[gate];
    for (let index = presetIndex(from); index <= presetIndex(to); index++) {
      const id = `G${String(index).padStart(2, "0")}`;
      if (!byId.has(id)) fail("$library.presets", `missing ${gate} preset ${id}`);
    }
  }
  for (const preset of byId.values()) {
    if (preset.gate === "D2") {
      const kinds = resolvePresetK1(byId, preset.presetId).map(entry => entry.kind);
      if (new Set(kinds).size !== kinds.length || kinds.length > 2) fail(`$library.presets.${preset.presetId}.k1`, "structural presets keep at most two unique K1 producers (composite budget)");
      validateStructure(preset.structure, `$library.presets.${preset.presetId}.structure`, kinds);
    }
    if (preset.basePreset !== undefined) {
      const base = byId.get(preset.basePreset);
      if (!base) fail(`$library.presets.${preset.presetId}.basePreset`, `unresolved base ${preset.basePreset}`);
      if (presetIndex(base.presetId) >= presetIndex(preset.presetId)) fail(`$library.presets.${preset.presetId}.basePreset`, "base must precede the inheriting preset");
    }
  }
  return byId;
}

export async function loadGeographyPresetLibrary({ file = GEOGRAPHY_PRESET_LIBRARY_PATH, gates } = {}) {
  const library = JSON.parse(await readFile(path.join(ROOT, file), "utf8"));
  const byId = validateGeographyPresetLibrary(library, { gates });
  return { library, byId, file };
}

export function resolvePresetLandmass(byId, presetId) {
  const preset = byId.get(presetId);
  if (!preset) fail("$preset", `unknown preset ${presetId}`);
  if (preset.gate === "D0") return preset.landmass;
  const base = resolvePresetLandmass(byId, preset.basePreset);
  const override = preset.landmass || {};
  const kind = override.kind ?? base.kind;
  const params = override.kind && override.kind !== base.kind ? (override.params || {}) : { ...base.params, ...(override.params || {}) };
  const landmass = { kind, seedPolicy: override.seedPolicy ?? base.seedPolicy, params };
  validateLandmass(landmass, `$preset.${presetId}.resolvedLandmass`);
  return landmass;
}

export function resolvePresetFieldScales(byId, presetId) {
  const preset = byId.get(presetId);
  const base = preset.basePreset ? resolvePresetFieldScales(byId, preset.basePreset) : {};
  return { ...base, ...(preset.fieldScales || {}) };
}

export function resolvePresetFieldRecipe(byId, presetId) {
  const preset = byId.get(presetId);
  const base = preset.basePreset ? resolvePresetFieldRecipe(byId, preset.basePreset) : { auxiliary: [], override: {} };
  const auxiliary = new Map(base.auxiliary.map(entry => [entry.name, entry]));
  for (const entry of expandRecipeMacros(preset.fields ?? {}).auxiliary ?? []) {
    // An inherited auxiliary Field is never silently redefined.
    if (auxiliary.has(entry.name)) fail(`$preset.${presetId}.fields.auxiliary`, `${entry.name} is already defined by a base preset`);
    auxiliary.set(entry.name, entry);
  }
  return { auxiliary: [...auxiliary.values()], override: { ...base.override, ...(preset.fields?.override ?? {}) } };
}

export function resolvePresetK1(byId, presetId) {
  const preset = byId.get(presetId);
  if (preset.k1) return preset.k1;
  return preset.basePreset ? resolvePresetK1(byId, preset.basePreset) : [];
}

export function presetBounds(preset, { size = preset.scale.defaultSize, offsetX = 0, offsetY = 0 } = {}) {
  if (!preset.scale.sizes.includes(size)) fail(`$preset.${preset.presetId}.size`, `size ${size} is not declared`);
  return Object.freeze({ x: -size / 2 + offsetX, y: -size / 2 + offsetY, width: size, height: size });
}

// K1 records its algorithm reference as provenance metadata only; the host
// K1 producer is the executor. The reference is the existing research kernel.
export const K1_ALGORITHM_REFERENCE = "worldgen-research-algorithms:fractal-brownian-motion-kernel";

const BUILTIN_DEPENDENCIES = Object.freeze({
  elevation: { fields: [], macro: true },
  temperature: { fields: ["elevation"], macro: false },
  continentality: { fields: [], macro: true },
  roughness: { fields: ["elevation"], macro: false },
  geology: { fields: ["elevation", "continentality"], macro: false },
  moisture: { fields: ["elevation", "temperature", "continentality"], macro: true },
  rainfall: { fields: ["moisture", "temperature", "elevation", "continentality"], macro: false },
  "water-table": { fields: ["moisture", "rainfall", "continentality"], macro: true },
  disturbance: { fields: ["roughness", "geology", "moisture", "temperature"], macro: false },
  fertility: { fields: ["temperature", "moisture", "rainfall", "water-table", "geology", "roughness", "disturbance"], macro: false }
});

const OPERATOR_INPUTS = Object.freeze({
  noise: [0, 0], constant: [0, 0], add: [2, 8], subtract: [2, 2], multiply: [2, 8], min: [2, 8], max: [2, 8],
  blend: [2, 2], remap: [1, 1], clamp: [1, 1], invert: [1, 1]
});
const K1_KINDS = Object.freeze(["river", "watershed", "ridge", "valley", "coast"]);
// Host contract (world-geography-plan.js): these Biome strategies need a
// unique K1 producer of each listed kind. Derived, never authored.
export const K1_STRATEGY_REQUIREMENTS = Object.freeze({
  "watershed-mosaic": Object.freeze(["watershed"]),
  "coast-gradient": Object.freeze(["coast"]),
  "river-corridor": Object.freeze(["river"]),
  "ridge-valley": Object.freeze(["ridge", "valley"])
});
const K1_PARAM_KEYS = new Set(["maxFeatures", "maxRiverSources", "maxPathLength", "riverSourceThreshold", "minRiverLength", "ridgeThreshold", "valleyConcavityThreshold"]);
const AUX_NAME = /^[a-z][a-z0-9-]{0,23}$/;

function validateSampler(sampler, pathValue, names) {
  plainObject(sampler, pathValue);
  closedKeys(sampler, new Set(["kind", "params", "inputs"]), pathValue);
  const arity = OPERATOR_INPUTS[sampler.kind];
  if (!arity) fail(`${pathValue}.kind`, `only explicit operators are allowed in recipes: ${sampler.kind}`);
  const inputs = sampler.inputs ?? [];
  if (!Array.isArray(inputs) || inputs.length < arity[0] || inputs.length > arity[1]) fail(`${pathValue}.inputs`, `${sampler.kind} takes ${arity.join("..")} inputs`);
  for (const [index, input] of inputs.entries()) {
    if (!names.has(input)) fail(`${pathValue}.inputs[${index}]`, `unresolved field reference ${input}; recipes never fall back to an implicit Field`);
  }
  if (sampler.params !== undefined) plainObject(sampler.params, `${pathValue}.params`);
}

// Compile-time authoring macros expand into existing operators only.
// tent(input, center, width): 1 on the input's `center` contour, falling
// linearly to 0 at center±width. It is min(remap(lo), invert(remap(hi))).
export function expandRecipeMacros(recipe) {
  if (!recipe?.auxiliary) return recipe;
  const auxiliary = [];
  for (const entry of recipe.auxiliary) {
    if (entry.macro === undefined) { auxiliary.push(entry); continue; }
    if (entry.macro !== "tent") fail(`$fields.auxiliary.${entry.name}.macro`, `unknown macro ${entry.macro}`);
    const { name, kind, role, input, center, width } = entry;
    for (const [key, value] of Object.entries({ center, width })) if (!Number.isFinite(value)) fail(`$fields.auxiliary.${name}.${key}`, "finite number required");
    if (!(width > 0) || center - width < 0 || center + width > 1) fail(`$fields.auxiliary.${name}`, "tent must stay inside [0,1]");
    for (const key of Object.keys(entry)) if (!["name", "kind", "role", "macro", "input", "center", "width"].includes(key)) fail(`$fields.auxiliary.${name}.${key}`, "unknown tent field");
    auxiliary.push(
      { name: `${name}-lo`, kind, role: `${role} (rising flank)`, sampler: { kind: "remap", inputs: [input], params: { inMin: center - width, inMax: center, outMin: 0, outMax: 1 } } },
      { name: `${name}-hr`, kind, role: `${role} (falling flank)`, sampler: { kind: "remap", inputs: [input], params: { inMin: center, inMax: center + width, outMin: 0, outMax: 1 } } },
      { name: `${name}-hi`, kind, role: `${role} (falling flank inverted)`, sampler: { kind: "invert", inputs: [`${name}-hr`] } },
      { name, kind, role, sampler: { kind: "min", inputs: [`${name}-lo`, `${name}-hi`] } }
    );
  }
  return { ...recipe, auxiliary };
}

// fields = { auxiliary: [{ name, kind, scale?, sampler }], override: { <standard kind>: { sampler } } }
// Auxiliary Fields carry an honest non-elevation kind; the bundle always has
// exactly one elevation-kind Field so K1 and C0 resolve relief unambiguously.
function validateFieldRecipe(rawRecipe, pathValue) {
  plainObject(rawRecipe, pathValue);
  const recipe = expandRecipeMacros(rawRecipe);
  closedKeys(recipe, new Set(["auxiliary", "override"]), pathValue);
  const names = new Set(ENVIRONMENTAL_FIELD_KINDS);
  for (const [index, entry] of (recipe.auxiliary ?? []).entries()) {
    const entryPath = `${pathValue}.auxiliary[${index}]`;
    plainObject(entry, entryPath);
    closedKeys(entry, new Set(["name", "kind", "scale", "sampler", "role"]), entryPath);
    if (!AUX_NAME.test(entry.name || "") || names.has(entry.name)) fail(`${entryPath}.name`, "unique lowercase auxiliary name is required");
    if (!ENVIRONMENTAL_FIELD_KINDS.includes(entry.kind)) fail(`${entryPath}.kind`, "unknown Environmental Field kind");
    if (entry.kind === "elevation") fail(`${entryPath}.kind`, "auxiliary Fields cannot be elevation; the bundle owns exactly one elevation Field");
    nonEmptyString(entry.role, `${entryPath}.role`);
    names.add(entry.name);
  }
  for (const [index, entry] of (recipe.auxiliary ?? []).entries()) validateSampler(entry.sampler, `${pathValue}.auxiliary[${index}].sampler`, names);
  for (const [kind, entry] of Object.entries(recipe.override ?? {})) {
    if (!ENVIRONMENTAL_FIELD_KINDS.includes(kind)) fail(`${pathValue}.override.${kind}`, "unknown Environmental Field kind");
    plainObject(entry, `${pathValue}.override.${kind}`);
    closedKeys(entry, new Set(["sampler", "role"]), `${pathValue}.override.${kind}`);
    nonEmptyString(entry.role, `${pathValue}.override.${kind}.role`);
    validateSampler(entry.sampler, `${pathValue}.override.${kind}.sampler`, names);
  }
  // Static cycle check over names (the host re-checks on load).
  const edges = new Map();
  for (const entry of recipe.auxiliary ?? []) edges.set(entry.name, entry.sampler.inputs ?? []);
  for (const [kind, entry] of Object.entries(recipe.override ?? {})) edges.set(kind, entry.sampler.inputs ?? []);
  const state = new Map();
  const visit = (name, stack) => {
    if (state.get(name) === "done") return;
    if (state.get(name) === "visiting") fail(pathValue, `field recipe cycle: ${[...stack, name].join(" -> ")}`);
    state.set(name, "visiting");
    for (const next of edges.get(name) || BUILTIN_DEPENDENCIES[name]?.fields || []) visit(next, [...stack, name]);
    state.set(name, "done");
  };
  for (const name of names) visit(name, []);
}

function validateK1(k1, pathValue) {
  if (!Array.isArray(k1) || !k1.length) fail(pathValue, "physical presets declare at least one K1 producer");
  const kinds = new Set();
  for (const [index, entry] of k1.entries()) {
    const entryPath = `${pathValue}[${index}]`;
    plainObject(entry, entryPath);
    closedKeys(entry, new Set(["kind", "role", "params"]), entryPath);
    if (!K1_KINDS.includes(entry.kind)) fail(`${entryPath}.kind`, "not a formal K1 kind");
    // One producer per kind keeps K1-dependent Biome strategies uniquely resolvable.
    if (kinds.has(entry.kind)) fail(`${entryPath}.kind`, `duplicate K1 producer ${entry.kind}`);
    kinds.add(entry.kind);
    nonEmptyString(entry.role, `${entryPath}.role`);
    for (const key of Object.keys(entry.params ?? {})) if (!K1_PARAM_KEYS.has(key)) fail(`${entryPath}.params.${key}`, "not a K1 constraint key");
  }
}

export function validatePhysicalPreset(preset, pathValue) {
  if (preset.fields !== undefined) validateFieldRecipe(preset.fields, `${pathValue}.fields`);
  validateK1(preset.k1, `${pathValue}.k1`);
}

export function localResourceId(prefix, suffix) {
  return `${prefix}-${suffix}`.toLowerCase();
}

// Compile one preset into existing WorldGen 4.5 resource definitions. The
// output is data-only and is validated again by the real MOD3 loader in the
// geography lab; nothing here interprets geography at runtime.
export function compileGeographyPreset(byId, presetId, { size, offsetX = 0, offsetY = 0, idPrefix, noiseABI } = {}) {
  normalizeNoiseABI(noiseABI);
  const preset = byId.get(presetId);
  if (!preset) fail("$compile", `unknown preset ${presetId}`);
  const bounds = presetBounds(preset, { size: size ?? preset.scale.defaultSize, offsetX, offsetY });
  const prefix = idPrefix || `${presetId.toLowerCase()}-s${bounds.width}${offsetX || offsetY ? `-o${offsetX}_${offsetY}`.replaceAll("-", "m") : ""}`;
  const landmass = resolvePresetLandmass(byId, presetId);
  const landmassId = localResourceId(prefix, "landmass");
  const macroLandmass = {
    id: landmassId,
    name: `${preset.name.en} landmass`,
    kind: landmass.kind,
    bounds,
    seedPolicy: landmass.seedPolicy,
    params: { ...landmass.params }
  };
  const fieldScales = resolvePresetFieldScales(byId, presetId);
  const recipe = resolvePresetFieldRecipe(byId, presetId);
  const auxiliaryNames = new Set(recipe.auxiliary.map(entry => entry.name));
  const fieldId = name => localResourceId(prefix, auxiliaryNames.has(name) ? `x-${name}` : name);
  const operatorDefinition = (id, kind, entry, scale) => ({
    id,
    name: `${preset.name.en} ${entry.role || kind}`,
    kind,
    bounds,
    // Only scale-aware operators may differ from the kind default; the host
    // rejects any other declared scale.
    scale: entry.sampler.kind === "noise" && scale !== undefined ? scale : ENVIRONMENTAL_FIELD_DEFAULT_SCALES[kind],
    sampler: {
      kind: entry.sampler.kind,
      ...(entry.sampler.params ? { params: { ...entry.sampler.params } } : {}),
      ...((entry.sampler.inputs ?? []).length ? { inputs: entry.sampler.inputs.map(name => ({ type: "environmentalField", resource: fieldId(name) })) } : {})
    }
  });
  const environmentalFields = [
    ...ENVIRONMENTAL_FIELD_KINDS.map(kind => {
      const override = recipe.override[kind];
      // A preset may not declare a scale its own operator override cannot use;
      // an inherited builtin scale simply stops applying once the kind is overridden.
      if (override && override.sampler.kind !== "noise" && preset.fieldScales?.[kind] !== undefined) fail(`$preset.${presetId}.fieldScales.${kind}`, `the ${override.sampler.kind} override of ${kind} has no scale`);
      if (override) return operatorDefinition(fieldId(kind), kind, override, fieldScales[kind]);
      const dependency = BUILTIN_DEPENDENCIES[kind];
      return {
        id: fieldId(kind),
        name: `${preset.name.en} ${kind}`,
        kind,
        bounds,
        scale: fieldScales[kind] ?? ENVIRONMENTAL_FIELD_DEFAULT_SCALES[kind],
        sampler: {
          kind: "builtin",
          inputs: [
            ...dependency.fields.map(resource => ({ type: "environmentalField", resource: fieldId(resource) })),
            ...(dependency.macro ? [{ type: "macroLandmass", resource: landmassId }] : [])
          ]
        }
      };
    }),
    ...recipe.auxiliary.map(entry => operatorDefinition(fieldId(entry.name), entry.kind, entry, entry.scale))
  ];
  if (environmentalFields.filter(entry => entry.kind === "elevation").length !== 1) fail(`$compile.${presetId}`, "exactly one elevation Field is required");
  if (noiseABI !== undefined) {
    macroLandmass.noiseABI = noiseABI;
    for (const field of environmentalFields) field.noiseABI = noiseABI;
  }
  const networks = resolvePresetK1(byId, presetId).map(entry => ({
    id: localResourceId(prefix, `k1-${entry.kind}`),
    name: `${preset.name.en} ${entry.kind}`,
    description: entry.role,
    stage: "primary",
    kind: entry.kind,
    sources: [
      { type: "macroLandmass", resource: landmassId },
      { type: "environmentalField", resource: fieldId("elevation") },
      { type: "environmentalField", resource: fieldId("roughness") }
    ],
    algorithm: { type: "algorithmKernel", resource: K1_ALGORITHM_REFERENCE },
    constraints: { ...(entry.params || {}), landWater: "land-only" },
    protectedConnectors: []
  }));
  const focus = {
    x: Math.round(bounds.x + (bounds.width - 1) / 2 + preset.focus.u * bounds.width / 2),
    y: Math.round(bounds.y + (bounds.height - 1) / 2 + preset.focus.v * bounds.height / 2)
  };
  const compiled = {
    presetId,
    gate: preset.gate,
    layer: preset.layer,
    prefix,
    bounds,
    focus,
    macroLandmass,
    environmentalFields,
    fieldIds: Object.fromEntries([...ENVIRONMENTAL_FIELD_KINDS, ...auxiliaryNames].map(name => [name, fieldId(name)])),
    networks,
    settlementIntent: null,
    architecture: "worldgen-biomes:continental"
  };
  const k1Kinds = networks.map(network => network.kind);
  compiled.k1Kinds = k1Kinds;
  compiled.k1Strategies = Object.entries(K1_STRATEGY_REQUIREMENTS)
    .filter(([, kinds]) => kinds.every(kind => k1Kinds.includes(kind))).map(([strategy]) => strategy);
  compiled.compileHash = hash({ presetId, bounds, macroLandmass, environmentalFields, networks });
  return compiled;
}
