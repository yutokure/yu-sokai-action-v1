// MME F Track Visual Scene library: authoring loader, static validator,
// MOD API 3.0 compiler, structural signatures and the non-release lab pack.
//
// Authoring (authoring/mme/visuals/*.json) is data only. Every scene is built
// from existing host vocabulary — Core Visual procedural assets, Standard
// Tiles materials, existing worldgen-biomes surface treatments, lighting, fog,
// colour grading, backgrounds and particles. The compiler emits ordinary
// visualScene / decorationSet / surfaceTreatmentSet / particleEmitter
// resources; nothing here adds a renderer, a resource type or a raster asset.
// F0 covers T01-T08, F1 T09-T16, F2 T17-T24; each Gate adds its own source file
// to visual-library.v1.json and reuses every function below.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { validateResource3 } from "../../src/mods3/validation.js";
import { knownScenePaletteRole } from "../../src/core-visuals/palette-contract.js";
import { canonical, hash } from "./metric-utils.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const VISUAL_LIBRARY_INDEX_PATH = "authoring/mme/visuals/visual-library.v1.json";
export const VISUAL_SOURCE_SCHEMA = "mme-visual-scene-authoring-v1";
export const VISUAL_INDEX_SCHEMA = "mme-visual-scene-library-index-v1";
export const COMPILED_SCHEMA = "mme-visual-scene-compiled-v1";
export const LAB_PACK_ID = "mme-ftrack-lab";
export const STANDARD_MATERIAL_SET = "yu-standard-tiles:standard-materials";
export const SCENES_PER_CATEGORY = 3;
export const SCENE_LETTERS = Object.freeze(["A", "B", "C"]);
export const ROLE_NAMES = Object.freeze(["floor", "wall", "primary", "props", "negativeSpace"]);
export const AXIS_NAMES = Object.freeze(["openness", "density", "register", "mood", "scale", "light"]);
export const GATE_CATEGORY_RANGES = Object.freeze({
  F0: Object.freeze(["T01", "T02", "T03", "T04", "T05", "T06", "T07", "T08"]),
  F1: Object.freeze(["T09", "T10", "T11", "T12", "T13", "T14", "T15", "T16"]),
  F2: Object.freeze(["T17", "T18", "T19", "T20", "T21", "T22", "T23", "T24"])
});
export const compiledPathForGate = gate => `authoring/mme/visuals/compiled/${gate.toLowerCase()}-visual-resources.v1.json`;

const SLUG = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const LOCAL_SET_ID = { decorationSet: /^ds-t(\d\d)-[a-z0-9-]+$/, surfaceTreatmentSet: /^st-t(\d\d)-[a-z0-9-]+$/, particleEmitter: /^pe-t(\d\d)-[a-z0-9-]+$/ };
const COLOR = /^#[0-9a-f]{6}$/i;
const PLACEMENT_ROLE = Object.freeze({ primary: "contextual-detail", props: "ground-scatter" });
const SALIENCE = Object.freeze({ primary: "medium", props: "low" });

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const readJson = async file => JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));
const unique = values => [...new Set(values)];
const sceneLetter = sceneId => sceneId.slice(-1);
export const sceneResourceId = sceneId => sceneId.toLowerCase();
export const categoryPackageId = categoryId => `mega-mega-expansion-${categoryId.toLowerCase()}`;
export const plannedSceneRef = sceneId => `${categoryPackageId(sceneId.slice(3, 6))}:${sceneResourceId(sceneId)}`;
export const labRef = localId => `${LAB_PACK_ID}:${localId}`;
export const isQualified = reference => String(reference).includes(":");

export async function loadVisualLibrary({ gates = ["F0"], index: suppliedIndex = null } = {}) {
  const index = suppliedIndex || await readJson(VISUAL_LIBRARY_INDEX_PATH);
  if (index.schemaVersion !== VISUAL_INDEX_SCHEMA) throw new Error(`visual library index schema must be ${VISUAL_INDEX_SCHEMA}`);
  const sources = [];
  for (const gate of gates) {
    const entry = index.gateSources?.[gate];
    if (!entry) throw new Error(`visual library has no source for gate ${gate}`);
    const source = await readJson(entry.file);
    sources.push({ gate, file: entry.file, declaredCategories: entry.categories, source });
  }
  const categories = sources.flatMap(row => row.source.categories.map(category => ({ ...category, gate: row.gate })));
  return { index, sources, categories, importedTreatments: await loadImportedTreatments(categories) };
}

// Imported surface treatment sets are read from the host pack source so the
// static audit (references, registers, floor opacity) sees their entries.
export async function loadImportedTreatments(categories) {
  const wanted = new Set(categories.flatMap(category => category.scenes.flatMap(scene => [...scene.roles.floor.treatments, ...scene.roles.wall.treatments])).filter(isQualified));
  const result = new Map();
  if (!wanted.size) return result;
  const manifest = await readJson("mods/worldgen-biomes/manifest.json");
  const files = [manifest.content.surfaceTreatmentSets].flat();
  for (const file of files) for (const set of await readJson(path.join("mods/worldgen-biomes", file))) {
    const id = `worldgen-biomes:${set.id}`;
    if (wanted.has(id) && manifest.exports.surfaceTreatmentSet.includes(set.id)) result.set(id, set);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Static validation against the real Core catalog and the authoring contract.

export function coreAssetIndex(catalog) {
  return new Map(catalog.assets.map(asset => [asset.id, asset]));
}

function symbolRegisterOf(index, asset) {
  return Object.entries(index.symbolLexicon).filter(([, assets]) => assets.includes(asset)).map(([register]) => register);
}

export function sceneSetsByRole(category, scene) {
  const roles = scene.roles;
  const decorationIds = [...roles.primary.decorationSets, ...roles.props.decorationSets];
  const treatmentIds = [...roles.floor.treatments, ...roles.wall.treatments];
  return { decorationIds, treatmentIds };
}

export function sceneAssets(category, scene, importedTreatments = new Map()) {
  const decorations = new Map(category.decorationSets.map(set => [set.id, set]));
  const treatments = new Map(category.surfaceTreatmentSets.map(set => [set.id, set]));
  const { decorationIds, treatmentIds } = sceneSetsByRole(category, scene);
  const decorAssets = decorationIds.flatMap(id => (decorations.get(id)?.entries || []).map(entry => entry.asset));
  const treatmentAssets = treatmentIds.flatMap(id => isQualified(id)
    ? (importedTreatments.get(id)?.entries || []).filter(entry => entry.proceduralAsset).map(entry => entry.proceduralAsset)
    : (treatments.get(id)?.entries || []).filter(entry => entry.asset).map(entry => entry.asset));
  return { decorAssets: unique(decorAssets), treatmentAssets: unique(treatmentAssets) };
}

export function validateVisualLibrary(library, { coreCatalog } = {}) {
  const importedTreatmentIds = new Set(library.importedTreatments?.keys() || []);
  const errors = [];
  const fail = (message, where) => errors.push(`${where}: ${message}`);
  const { index } = library;
  const assets = coreAssetIndex(coreCatalog);
  const themes = new Set(coreCatalog.themes.map(theme => theme.id));
  const limits = index.limits;
  const allSceneIds = new Set();
  const allSetIds = new Set();
  for (const { gate, declaredCategories, source, file } of library.sources) {
    if (source.schemaVersion !== VISUAL_SOURCE_SCHEMA) fail(`schema must be ${VISUAL_SOURCE_SCHEMA}`, file);
    if (source.gate !== gate) fail(`gate must be ${gate}`, file);
    const ids = source.categories.map(category => category.categoryId);
    if (JSON.stringify(ids) !== JSON.stringify(declaredCategories)) fail(`categories ${ids} differ from index ${declaredCategories}`, file);
    if (GATE_CATEGORY_RANGES[gate] && JSON.stringify(ids) !== JSON.stringify(GATE_CATEGORY_RANGES[gate])) fail(`gate ${gate} must cover ${GATE_CATEGORY_RANGES[gate]}`, file);
  }
  for (const category of library.categories) {
    const where = category.categoryId;
    const number = where.slice(1);
    const policy = index.categoryRegisterPolicy?.[where];
    if (!policy) fail("missing categoryRegisterPolicy", where);
    for (const key of ["world", "silhouette", "rhythm", "places", "separation"]) if (!category.design?.[key]) fail(`design.${key} missing`, where);
    if (Object.keys(category.design?.separation || {}).length < 2) fail("design.separation must name at least two neighbouring categories", where);
    const setIndex = new Map();
    for (const [type, list] of [["decorationSet", category.decorationSets], ["surfaceTreatmentSet", category.surfaceTreatmentSets], ["particleEmitter", category.particleEmitters]]) {
      for (const set of list || []) {
        const match = LOCAL_SET_ID[type].exec(set.id || "");
        if (!match || match[1] !== number) fail(`${type} id ${set.id} must follow ${LOCAL_SET_ID[type]} for ${where}`, where);
        if (allSetIds.has(set.id)) fail(`duplicate set id ${set.id}`, where);
        allSetIds.add(set.id);
        setIndex.set(set.id, { type, set });
        if (type === "particleEmitter") {
          if ((set.rate || 0) > limits.maxParticleRate) fail(`${set.id} rate exceeds ${limits.maxParticleRate}`, where);
          if ((set.maxAlive || 0) > limits.maxParticleMaxAlive) fail(`${set.id} maxAlive exceeds ${limits.maxParticleMaxAlive}`, where);
          continue;
        }
        if (type === "decorationSet" && !["primary", "props"].includes(set.role)) fail(`${set.id} role must be primary|props`, where);
        if (type === "surfaceTreatmentSet" && !["floor", "wall"].includes(set.role)) fail(`${set.id} role must be floor|wall`, where);
        for (const [entryIndex, entry] of (set.entries || []).entries()) {
          const entryWhere = `${set.id}.entries[${entryIndex}]`;
          if (entry.asset) {
            const asset = assets.get(entry.asset);
            if (!asset) fail(`unknown Core asset ${entry.asset}`, entryWhere);
            else if (type === "decorationSet" && asset.kind !== "decoration") fail(`${entry.asset} is not a Core decoration`, entryWhere);
            else if (type === "surfaceTreatmentSet" && !["floor", "wall", "decoration"].includes(asset.kind)) fail(`${entry.asset} cannot be a surface treatment`, entryWhere);
          } else if (type === "decorationSet" || !entry.tint) fail("entry needs asset (or tint for a treatment)", entryWhere);
          if (entry.tint && !COLOR.test(entry.tint)) fail(`tint ${entry.tint} must be #rrggbb`, entryWhere);
          if (entry.light) {
            if ((entry.light.intensity ?? 0.5) > limits.maxDecorationLightIntensity) fail("decoration light too strong", entryWhere);
            if ((entry.light.flicker ?? 0) > limits.maxLightFlicker) fail("decoration light flicker too strong", entryWhere);
          }
          if (type === "surfaceTreatmentSet" && set.role === "floor" && entry.asset && /^core:floor-/.test(entry.asset) && (entry.opacity ?? 0.12) > limits.maxFloorPatternOpacity) fail("full-cell floor pattern opacity above cap", entryWhere);
        }
      }
    }
    const scenes = category.scenes || [];
    if (scenes.length !== SCENES_PER_CATEGORY) fail(`must have exactly ${SCENES_PER_CATEGORY} scenes`, where);
    const usedSets = new Set();
    for (const [sceneIndex, scene] of scenes.entries()) {
      const sw = scene.sceneId || `${where}.scenes[${sceneIndex}]`;
      if (scene.sceneId !== `VS-${where}-${SCENE_LETTERS[sceneIndex]}`) fail(`sceneId must be VS-${where}-${SCENE_LETTERS[sceneIndex]}`, sw);
      if (allSceneIds.has(scene.sceneId)) fail("duplicate sceneId", sw);
      allSceneIds.add(scene.sceneId);
      for (const key of ["nameJa", "nameEn", "placeType", "contrastRole", "memorable"]) if (!scene[key] || String(scene[key]).length < 3) fail(`${key} missing`, sw);
      for (const axis of AXIS_NAMES) if (!scene.axes?.[axis]) fail(`axes.${axis} missing`, sw);
      for (const role of ROLE_NAMES) if (!scene.roles?.[role]?.intent) fail(`roles.${role}.intent missing`, sw);
      if (!scene.roles) continue;
      if (!scene.roles.floor.treatments?.length) fail("floor role needs at least one treatment", sw);
      if (!scene.roles.wall.treatments?.length) fail("wall role needs at least one treatment", sw);
      if (!scene.roles.primary.decorationSets?.length) fail("primary role needs a decoration set", sw);
      if (!scene.roles.props.decorationSets?.length) fail("props role needs a decoration set", sw);
      const share = scene.roles.negativeSpace.maxDecoratedFloorShare;
      if (!(share > 0 && share <= limits.maxDecoratedFloorShare)) fail(`negativeSpace.maxDecoratedFloorShare must be in (0, ${limits.maxDecoratedFloorShare}]`, sw);
      for (const [role, key, wantType] of [["floor", "treatments", "surfaceTreatmentSet"], ["wall", "treatments", "surfaceTreatmentSet"], ["primary", "decorationSets", "decorationSet"], ["props", "decorationSets", "decorationSet"]]) {
        for (const id of scene.roles[role][key]) {
          if (isQualified(id)) {
            if (role !== "floor" && role !== "wall") fail(`${id}: only surface treatments may be imported`, sw);
            else if (!/^(?:worldgen-biomes|core):/.test(id)) fail(`${id}: imports are limited to worldgen-biomes / core treatment sets`, sw);
            else if (!importedTreatmentIds.has(id)) fail(`${id}: imported treatment set is not an exported host resource`, sw);
            else if (library.importedTreatments.get(id).target !== role) fail(`${id}: imported target ${library.importedTreatments.get(id).target} used as ${role}`, sw);
            continue;
          }
          const found = setIndex.get(id);
          if (!found || found.type !== wantType) { fail(`${id} is not a ${wantType} of ${where}`, sw); continue; }
          usedSets.add(id);
          if (found.set.role !== role) fail(`${id} has role ${found.set.role}, used as ${role}`, sw);
        }
      }
      for (const id of scene.particleEmitters || []) {
        const found = setIndex.get(id);
        if (!found || found.type !== "particleEmitter") fail(`${id} is not a particleEmitter of ${where}`, sw);
        else usedSets.add(id);
      }
      if ((scene.particleEmitters || []).length > limits.maxParticleEmitters) fail("too many particle emitters", sw);
      if (!themes.has(scene.style?.theme)) fail(`unknown core theme ${scene.style?.theme}`, sw);
      if (Object.keys(scene.style?.palette || {}).length > 16) fail("palette has more than 16 slots", sw);
      for (const [slot, color] of Object.entries(scene.style?.palette || {})) {
        if (!knownScenePaletteRole(slot)) fail(`unknown render palette slot ${slot}`, sw);
        if (!COLOR.test(color)) fail(`palette.${slot} must be #rrggbb`, sw);
      }
      if ((scene.lighting?.ambientIntensity ?? 1) < limits.minAmbientIntensity) fail("ambient light below readability floor", sw);
      const fogOverlay = (scene.fog?.opacity || 0) + (scene.screenOverlay?.opacity || 0);
      if (fogOverlay > limits.maxFogOverlayOpacity) fail("fog + overlay opacity above cap", sw);
      const filters = (scene.colorGrading || []).filter(effect => index.filterSnapshotEffects.includes(effect.type)).length;
      if (filters > limits.maxFilterSnapshotEffects) fail("too many snapshot-filter grading effects", sw);
      if (scene.foreground) fail("foreground images are not used by F scenes (new raster forbidden)", sw);
      for (const background of scene.backgrounds || []) if (background.type === "image") fail("image backgrounds need raster assets (forbidden)", sw);
      if (!/^worldgen-biomes:[a-z0-9-]+$/.test(scene.fixture?.baseGenerator || "")) fail("fixture.baseGenerator must be a worldgen-biomes generator", sw);
      // Floor readability: summed floor treatment opacity of a cell is bounded.
      let floorOpacity = 0;
      for (const id of scene.roles.floor.treatments) {
        const set = isQualified(id) ? library.importedTreatments?.get(id) : setIndex.get(id)?.set;
        if (!set) continue;
        const entries = set.entries || [];
        floorOpacity += set.selectionMode === "all" ? entries.reduce((sum, entry) => sum + (entry.opacity ?? 0.12), 0) : Math.max(...entries.map(entry => entry.opacity ?? 0.12));
      }
      if (floorOpacity > limits.maxFloorTreatmentOpacitySum) fail(`floor treatment opacity sum ${floorOpacity.toFixed(2)} above ${limits.maxFloorTreatmentOpacitySum}`, sw);
      // Decoration lights are bounded per scene (emissive overload).
      const lightSets = scene.roles.primary.decorationSets.concat(scene.roles.props.decorationSets).filter(id => (setIndex.get(id)?.set.entries || []).some(entry => entry.light));
      if (lightSets.length > limits.maxDecorationLights) fail("too many lit decoration sets", sw);
    }
    for (const id of setIndex.keys()) if (!usedSets.has(id)) fail(`${id} is authored but unused`, where);
    for (const guidance of category.worldGuidance || []) {
      if (!scenes.some(scene => scene.sceneId === guidance.recommendedScene)) fail(`world guidance ${guidance.logicalWorldId} recommends unknown ${guidance.recommendedScene}`, where);
      if (guidance.alternateScene && !scenes.some(scene => scene.sceneId === guidance.alternateScene)) fail(`world guidance ${guidance.logicalWorldId} alternate unknown`, where);
    }
    if ((category.worldGuidance || []).length !== 6) fail("worldGuidance must cover the 6 catalog Worlds", where);
    for (const scene of scenes) if (!(category.worldGuidance || []).some(row => row.recommendedScene === scene.sceneId)) fail(`${scene.sceneId} is not recommended for any World`, where);
  }
  errors.push(...registerAudit(library, { coreCatalog }).violations);
  return errors;
}

// 文化的な記号混在: every symbol-bearing Core asset belongs to a register; a
// scene may use only registers its category allows and that it declares, and
// never an incompatible pair.
export function registerAudit(library, { coreCatalog } = {}) {
  const { index } = library;
  const violations = [];
  const rows = [];
  const incompatible = index.incompatibleRegisterPairs.map(pair => pair.slice().sort().join("|"));
  for (const category of library.categories) {
    const allowed = new Set(index.categoryRegisterPolicy[category.categoryId]?.allowed || []);
    for (const scene of category.scenes || []) {
      const { decorAssets, treatmentAssets } = sceneAssets(category, scene, library.importedTreatments);
      const used = new Map();
      for (const asset of [...decorAssets, ...treatmentAssets]) for (const register of symbolRegisterOf(index, asset)) {
        if (!used.has(register)) used.set(register, []);
        used.get(register).push(asset);
      }
      const declared = new Set(scene.symbolRegisters || []);
      for (const [register, examples] of used) {
        if (!allowed.has(register)) violations.push(`${scene.sceneId}: register ${register} (${examples.join(", ")}) is not allowed in ${category.categoryId}`);
        if (!declared.has(register)) violations.push(`${scene.sceneId}: register ${register} used but not declared`);
      }
      for (const register of declared) {
        if (!allowed.has(register)) violations.push(`${scene.sceneId}: declared register ${register} not allowed in ${category.categoryId}`);
        if (!used.has(register)) violations.push(`${scene.sceneId}: declared register ${register} is never used`);
      }
      const registers = [...used.keys()].sort();
      for (let i = 0; i < registers.length; i++) for (let j = i + 1; j < registers.length; j++) {
        if (incompatible.includes(`${registers[i]}|${registers[j]}`)) violations.push(`${scene.sceneId}: incompatible registers ${registers[i]} + ${registers[j]}`);
      }
      rows.push({ sceneId: scene.sceneId, categoryId: category.categoryId, registers, symbolAssets: Object.fromEntries([...used].map(([key, value]) => [key, value.sort()])) });
    }
  }
  return { violations, rows };
}

// ---------------------------------------------------------------------------
// Compiler.

function compileDecorationSet(categoryId, set) {
  const resource = {
    id: set.id,
    name: `${categoryId} ${set.role} ${set.id}`,
    tags: ["mme", "f-track", categoryId.toLowerCase(), `role-${set.role}`],
    selectionMode: set.selectionMode || "one-of",
    placement: set.placement,
    criticalCellExclusion: true,
    entries: set.entries.map(entry => {
      const compiled = {
        id: entry.id || entry.asset.replace(/^core:decor-/, ""),
        proceduralAsset: entry.asset,
        renderLayer: entry.layer || "lower-decoration",
        placementRole: entry.light ? "accent/effect" : PLACEMENT_ROLE[set.role],
        salience: entry.salience || SALIENCE[set.role],
        visualFamily: `mme-${set.id}`,
        allowedLayers: ["floor"],
        randomAmbientEligible: false,
        passable: true,
        blocking: false
      };
      if (entry.weight !== undefined) compiled.selectionWeight = entry.weight;
      if (entry.light) compiled.light = { ...entry.light };
      return compiled;
    })
  };
  if (set.filters) resource.filters = set.filters;
  return resource;
}

function compileTreatmentSet(categoryId, set) {
  const resource = {
    id: set.id,
    name: `${categoryId} ${set.role} ${set.id}`,
    tags: ["mme", "f-track", categoryId.toLowerCase(), `role-${set.role}`],
    selectionMode: set.selectionMode || "one-of",
    target: set.role,
    placement: set.placement,
    criticalCellExclusion: true,
    entries: set.entries.map((entry, index) => {
      const compiled = { id: entry.id || (entry.asset ? entry.asset.replace(/^core:(?:decor|floor|wall)-/, "") : `tint-${index}`) };
      if (entry.asset) compiled.proceduralAsset = entry.asset;
      else compiled.tint = entry.tint.toLowerCase();
      compiled.opacity = entry.opacity ?? 0.12;
      if (entry.blend) compiled.blend = entry.blend;
      compiled.minimumQuality = "light";
      return compiled;
    })
  };
  if (set.filters) resource.filters = set.filters;
  if (set.decorationDensity !== undefined) resource.decorationDensity = set.decorationDensity;
  return resource;
}

function compileParticleEmitter(categoryId, emitter) {
  const { id, ...rest } = emitter;
  return { id, name: `${categoryId} particles ${id}`, tags: ["mme", "f-track", categoryId.toLowerCase()], blendMode: "source-over", ...rest };
}

export function compileScene(category, scene) {
  const resource = {
    id: sceneResourceId(scene.sceneId),
    name: `${scene.nameJa} / ${scene.nameEn}`,
    description: `${scene.sceneId} ${scene.placeType}. ${scene.memorable}`,
    tags: ["mme", "f-track", category.categoryId.toLowerCase(), scene.sceneId.toLowerCase(), ...AXIS_NAMES.map(axis => `${axis}-${String(scene.axes[axis]).toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`)],
    materialSet: STANDARD_MATERIAL_SET,
    coreStyle: { theme: scene.style.theme, palette: { ...scene.style.palette }, decorationDensity: scene.style.decorationDensity },
    surfaceTreatmentSets: [...scene.roles.floor.treatments, ...scene.roles.wall.treatments],
    decorationSets: [...scene.roles.primary.decorationSets, ...scene.roles.props.decorationSets],
    lighting: { ambientColor: scene.lighting.ambientColor, ambientIntensity: scene.lighting.ambientIntensity }
  };
  if (scene.particleEmitters?.length) resource.particleEmitters = [...scene.particleEmitters];
  if (scene.fog) resource.fog = { ...scene.fog };
  if (scene.colorGrading?.length) resource.colorGrading = scene.colorGrading.map(effect => ({ ...effect }));
  if (scene.backgrounds?.length) resource.backgrounds = scene.backgrounds.map(background => ({ ...background }));
  if (scene.screenOverlay) resource.screenOverlay = { ...scene.screenOverlay };
  return resource;
}

export function compileCategoryBundle(category) {
  const resources = {
    visualScenes: category.scenes.map(scene => compileScene(category, scene)),
    decorationSets: category.decorationSets.map(set => compileDecorationSet(category.categoryId, set)),
    surfaceTreatmentSets: category.surfaceTreatmentSets.map(set => compileTreatmentSet(category.categoryId, set)),
    particleEmitters: (category.particleEmitters || []).map(emitter => compileParticleEmitter(category.categoryId, emitter))
  };
  const imported = unique(category.scenes.flatMap(scene => [...scene.roles.floor.treatments, ...scene.roles.wall.treatments]).filter(isQualified)).sort();
  const features = ["core-procedural-assets-v1", "visual-recipes-v1"];
  if (resources.decorationSets.some(set => set.filters)) features.push("filtered-decorations-v1");
  return {
    categoryId: category.categoryId,
    packageId: categoryPackageId(category.categoryId),
    requiredFeatures: features,
    requiredImports: [
      { pack: "yu-standard-tiles", version: "^1.1.0", allow: ["materialSet:standard-materials"] },
      ...(imported.some(id => id.startsWith("worldgen-biomes:")) ? [{ pack: "worldgen-biomes", version: "^0.3.0", allow: imported.filter(id => id.startsWith("worldgen-biomes:")).map(id => `surfaceTreatmentSet:${id.split(":")[1]}`) }] : [])
    ],
    importedSurfaceTreatmentSets: imported,
    resources
  };
}

export function compileVisualLibrary(library, { gate = library.sources.map(row => row.gate).join("+") } = {}) {
  const bundles = library.categories.map(category => compileCategoryBundle(category));
  const scenes = library.categories.flatMap(category => category.scenes.map(scene => ({
    sceneId: scene.sceneId,
    categoryId: category.categoryId,
    resourceId: sceneResourceId(scene.sceneId),
    plannedRef: plannedSceneRef(scene.sceneId),
    labRef: labRef(sceneResourceId(scene.sceneId)),
    nameJa: scene.nameJa,
    nameEn: scene.nameEn,
    contrastRole: scene.contrastRole,
    atmosphere: { light: scene.axes.light, ambientIntensity: scene.lighting.ambientIntensity, fog: scene.fog?.mode || null, particles: scene.particleEmitters || [] },
    labFixture: scene.fixture.baseGenerator
  })));
  const worldGuidance = library.categories.flatMap(category => category.worldGuidance.map(row => ({ categoryId: category.categoryId, ...row, recommendedRef: plannedSceneRef(row.recommendedScene), binding: "non-binding authoring guidance; catalog visualSceneRef stays null until a G Gate binds it" })));
  const body = { schemaVersion: COMPILED_SCHEMA, gate, scenes, worldGuidance, bundles };
  return { ...body, compiledHash: hash(body) };
}

export function validateCompiledResources(compiled) {
  const errors = [];
  for (const bundle of compiled.bundles) for (const [collection, type] of [["visualScenes", "visualScene"], ["decorationSets", "decorationSet"], ["surfaceTreatmentSets", "surfaceTreatmentSet"], ["particleEmitters", "particleEmitter"]]) {
    for (const resource of bundle.resources[collection]) {
      try { validateResource3(type, resource, `${bundle.packageId}.${collection}.${resource.id}`, { ownerPackId: bundle.packageId }); } catch (error) { errors.push(error.message); }
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Structural signatures: palette is deliberately excluded so two scenes that
// differ only by colour have distance 0.

const jaccard = (left, right) => {
  const a = new Set(left), b = new Set(right);
  const union = new Set([...a, ...b]);
  if (!union.size) return 1;
  let common = 0;
  for (const value of a) if (b.has(value)) common++;
  return common / union.size;
};

function placementToken(placement) {
  if (!placement) return "random";
  if (placement.mode === "repeated-line") return `repeated-line:${placement.axis}:${placement.period}`;
  if (placement.mode === "jittered-grid" || placement.mode === "grid") return `${placement.mode}:${placement.minSpacing}`;
  return placement.mode;
}

const lightClass = scene => {
  const intensity = scene.lighting?.ambientIntensity ?? 1;
  return intensity >= 0.95 ? "full" : intensity >= 0.82 ? "soft" : intensity >= 0.68 ? "dim" : "dark";
};

const particleClass = emitter => {
  const vx = (emitter.velocity?.x || [0, 0]).reduce((sum, value) => sum + value, 0) / 2;
  const vy = (emitter.velocity?.y || [0, 0]).reduce((sum, value) => sum + value, 0) / 2;
  if (vy > 2.5) return "rain";
  if (vy > 0.2) return "falling";
  if (vy < -0.2) return "rising";
  if (Math.abs(vx) > 0.6) return "drifting";
  return "floating";
};

export function sceneSignature(category, scene, importedTreatments = new Map()) {
  const decorations = new Map(category.decorationSets.map(set => [set.id, set]));
  const treatments = new Map(category.surfaceTreatmentSets.map(set => [set.id, set]));
  const emitters = new Map((category.particleEmitters || []).map(emitter => [emitter.id, emitter]));
  const { decorAssets, treatmentAssets } = sceneAssets(category, scene, importedTreatments);
  const treatmentTokens = [...scene.roles.floor.treatments, ...scene.roles.wall.treatments].flatMap(id => {
    if (isQualified(id)) return [`import:${id}`];
    const set = treatments.get(id);
    return set ? [`${set.role}:${placementToken(set.placement)}:${set.entries.some(entry => entry.asset) ? "asset" : "tint"}`] : [];
  });
  const decorTokens = [...scene.roles.primary.decorationSets, ...scene.roles.props.decorationSets].map(id => {
    const set = decorations.get(id);
    return set ? `${set.role}:${placementToken(set.placement)}${set.entries.some(entry => entry.light) ? ":lit" : ""}` : id;
  });
  const primaryAssets = scene.roles.primary.decorationSets.flatMap(id => (decorations.get(id)?.entries || []).map(entry => entry.asset));
  return {
    sceneId: scene.sceneId,
    categoryId: category.categoryId,
    theme: scene.style.theme,
    decorAssets: decorAssets.sort(),
    primaryAssets: unique(primaryAssets).sort(),
    treatmentAssets: treatmentAssets.sort(),
    placement: unique([...treatmentTokens, ...decorTokens]).sort(),
    light: lightClass(scene),
    fog: scene.fog?.mode || "none",
    grading: unique((scene.colorGrading || []).map(effect => effect.type).filter(type => type !== "color-tint")).sort(),
    particles: unique((scene.particleEmitters || []).map(id => particleClass(emitters.get(id) || {}))).sort(),
    background: unique((scene.backgrounds || []).map(background => background.type)).sort()
  };
}

export const SIGNATURE_WEIGHTS = Object.freeze({ decorAssets: 0.26, treatmentAssets: 0.18, placement: 0.2, theme: 0.08, light: 0.08, fog: 0.08, grading: 0.04, particles: 0.05, background: 0.03 });

export function signatureDistance(left, right) {
  const parts = {
    decorAssets: 1 - jaccard(left.decorAssets, right.decorAssets),
    treatmentAssets: 1 - jaccard(left.treatmentAssets, right.treatmentAssets),
    placement: 1 - jaccard(left.placement, right.placement),
    theme: left.theme === right.theme ? 0 : 1,
    light: left.light === right.light ? 0 : 1,
    fog: left.fog === right.fog ? 0 : 1,
    grading: 1 - jaccard(left.grading, right.grading),
    particles: 1 - jaccard(left.particles, right.particles),
    background: 1 - jaccard(left.background, right.background)
  };
  const distance = Object.entries(SIGNATURE_WEIGHTS).reduce((sum, [key, weight]) => sum + weight * parts[key], 0);
  const axesDiffering = ["decorAssets", "treatmentAssets", "placement", "theme", "light", "fog", "particles"].filter(key => parts[key] > 0.34).length;
  return { distance: Number(distance.toFixed(4)), parts: Object.fromEntries(Object.entries(parts).map(([key, value]) => [key, Number(value.toFixed(4))])), axesDiffering, decorJaccard: Number(jaccard(left.decorAssets, right.decorAssets).toFixed(4)) };
}

export const DISTINCTNESS_THRESHOLDS = Object.freeze({ withinMinDistance: 0.45, withinMinAxes: 4, withinMaxDecorJaccard: 0.34, crossMinDistance: 0.5, crossMaxDecorJaccard: 0.34, neighbourMinDistance: 0.6 });
export const NEIGHBOUR_PAIRS = Object.freeze([
  ["T01", "T02"], ["T05", "T06"], ["T05", "T07"], ["T05", "T08"], ["T06", "T07"], ["T07", "T08"], ["T03", "T04"],
  // F1 high-risk neighbours (within F1 and against F0).
  ["T09", "T10"], ["T08", "T09"], ["T07", "T10"], ["T11", "T12"], ["T05", "T11"], ["T02", "T13"], ["T03", "T13"], ["T13", "T14"],
  ["T14", "T15"], ["T01", "T15"], ["T07", "T16"], ["T08", "T16"],
  // F2 high-risk neighbours (within F2 and against F0 / F1).
  ["T09", "T18"], ["T10", "T18"], ["T08", "T19"], ["T09", "T19"], ["T09", "T20"], ["T13", "T17"], ["T14", "T17"], ["T11", "T22"],
  ["T16", "T24"], ["T19", "T23"], ["T18", "T19"], ["T18", "T23"], ["T21", "T23"], ["T04", "T21"], ["T01", "T22"], ["T12", "T22"],
  ["T17", "T22"], ["T01", "T24"], ["T08", "T24"], ["T18", "T24"], ["T08", "T20"], ["T16", "T20"]
]);

export function distinctnessAudit(library) {
  const signatures = library.categories.flatMap(category => category.scenes.map(scene => sceneSignature(category, scene, library.importedTreatments)));
  const within = [], cross = [], failures = [];
  const neighbours = new Set(NEIGHBOUR_PAIRS.map(pair => pair.slice().sort().join("|")));
  for (let i = 0; i < signatures.length; i++) for (let j = i + 1; j < signatures.length; j++) {
    const left = signatures[i], right = signatures[j];
    const result = { left: left.sceneId, right: right.sceneId, ...signatureDistance(left, right) };
    if (left.categoryId === right.categoryId) {
      within.push(result);
      if (result.distance < DISTINCTNESS_THRESHOLDS.withinMinDistance) failures.push(`${left.sceneId}~${right.sceneId}: within-category distance ${result.distance}`);
      if (result.axesDiffering < DISTINCTNESS_THRESHOLDS.withinMinAxes) failures.push(`${left.sceneId}~${right.sceneId}: only ${result.axesDiffering} structural axes differ`);
      if (result.decorJaccard > DISTINCTNESS_THRESHOLDS.withinMaxDecorJaccard) failures.push(`${left.sceneId}~${right.sceneId}: decor sets overlap ${result.decorJaccard}`);
    } else {
      const neighbour = neighbours.has([left.categoryId, right.categoryId].sort().join("|"));
      cross.push({ ...result, neighbour });
      if (result.distance < DISTINCTNESS_THRESHOLDS.crossMinDistance) failures.push(`${left.sceneId}~${right.sceneId}: cross-category distance ${result.distance}`);
      if (neighbour && result.distance < DISTINCTNESS_THRESHOLDS.neighbourMinDistance) failures.push(`${left.sceneId}~${right.sceneId}: neighbour distance ${result.distance}`);
      if (result.decorJaccard > DISTINCTNESS_THRESHOLDS.crossMaxDecorJaccard) failures.push(`${left.sceneId}~${right.sceneId}: cross decor overlap ${result.decorJaccard}`);
    }
  }
  // A category's primary motif set may never be contained in another category's.
  const primaryByCategory = new Map();
  for (const signature of signatures) {
    if (!primaryByCategory.has(signature.categoryId)) primaryByCategory.set(signature.categoryId, new Set());
    for (const asset of signature.primaryAssets) primaryByCategory.get(signature.categoryId).add(asset);
  }
  for (const [left, leftAssets] of primaryByCategory) for (const [right, rightAssets] of primaryByCategory) {
    if (left === right) continue;
    if ([...leftAssets].every(asset => rightAssets.has(asset))) failures.push(`${left} primary motifs are a subset of ${right}`);
  }
  const summary = values => values.length ? { min: Math.min(...values), mean: Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(4)) } : null;
  return {
    thresholds: DISTINCTNESS_THRESHOLDS,
    weights: SIGNATURE_WEIGHTS,
    signatures,
    within: within.sort((a, b) => a.distance - b.distance),
    crossClosest: cross.sort((a, b) => a.distance - b.distance).slice(0, 12),
    summary: {
      within: summary(within.map(row => row.distance)),
      cross: summary(cross.map(row => row.distance)),
      neighbour: summary(cross.filter(row => row.neighbour).map(row => row.distance)),
      maxCrossDecorJaccard: Math.max(0, ...cross.map(row => row.decorJaccard))
    },
    failures
  };
}

// ---------------------------------------------------------------------------
// Visual safety profile (F2: 発光過多 / 点滅 / 線の密度). Static, palette-free
// and deterministic; the real-game render (visual-scene-browser.mjs) measures
// the same three risks in pixels (glow ratio, flash transitions, edge density).

const coverageOf = (set, isAsset) => {
  const placement = set.placement || { mode: "random", density: 1 };
  const density = placement.density ?? 1;
  if (placement.mode === "repeated-line") return Math.min(1, (placement.width || 1) / placement.period / (placement.minSpacing || 1));
  if (placement.mode === "grid") return 1 / (placement.minSpacing || 2) ** 2;
  if (placement.mode === "jittered-grid") return density / (placement.minSpacing || 2) ** 2;
  if (placement.mode === "floor-edge" || placement.mode === "wall-edge") return 0.3 * density;
  // Uniform random tints carry no line structure; random pattern assets do.
  return isAsset ? Math.min(1, density * (set.decorationDensity ?? 1) * 0.6) : 0;
};

export function sceneSafetyProfile(category, scene, { coreCatalog, importedTreatments = new Map() } = {}) {
  const assets = coreAssetIndex(coreCatalog);
  const decorations = new Map(category.decorationSets.map(set => [set.id, set]));
  const treatments = new Map(category.surfaceTreatmentSets.map(set => [set.id, set]));
  const { decorAssets, treatmentAssets } = sceneAssets(category, scene, importedTreatments);
  const flicker = unique([...decorAssets, ...treatmentAssets]).map(id => assets.get(id)).filter(asset => asset?.motion?.type === "flicker");
  const decorSets = [...scene.roles.primary.decorationSets, ...scene.roles.props.decorationSets].map(id => decorations.get(id)).filter(Boolean);
  const lights = decorSets.flatMap(set => set.entries.filter(entry => entry.light).map(entry => entry.light));
  let floorLineLoad = 0, additiveFloorOpacity = 0;
  for (const id of scene.roles.floor.treatments) {
    const set = isQualified(id) ? importedTreatments.get(id) : treatments.get(id);
    if (!set) continue;
    const entries = set.entries || [];
    const lineEntries = entries.filter(entry => entry.asset || entry.proceduralAsset || ["repeated-line", "grid"].includes(set.placement?.mode));
    if (lineEntries.length) floorLineLoad += Math.max(...lineEntries.map(entry => entry.opacity ?? 0.12)) * coverageOf(set, lineEntries.some(entry => entry.asset || entry.proceduralAsset));
    const additive = entries.filter(entry => ["screen", "lighter"].includes(entry.blend || entry.blendMode));
    if (additive.length) additiveFloorOpacity += Math.max(...additive.map(entry => entry.opacity ?? 0.12)) * Math.max(coverageOf(set, false), set.placement?.mode === "random" || !set.placement ? 1 : 0);
  }
  const bloom = (scene.colorGrading || []).filter(effect => effect.type === "light-bloom").reduce((sum, effect) => sum + (effect.strength ?? 0.25), 0);
  return {
    sceneId: scene.sceneId,
    litDecorationSets: decorSets.filter(set => set.entries.some(entry => entry.light)).length,
    maxDecorationLightIntensity: Math.max(0, ...lights.map(light => light.intensity ?? 0.5)),
    maxDecorationLightFlicker: Math.max(0, ...lights.map(light => light.flicker ?? 0)),
    flickerMotionAssets: flicker.map(asset => asset.id).sort(),
    maxCoreFlickerHz: Math.max(0, ...flicker.map(asset => asset.motion.maximumHz ?? 0)),
    maxCoreFlickerAmplitude: Math.max(0, ...flicker.map(asset => asset.motion.amplitude ?? 0)),
    bloomStrength: Number(bloom.toFixed(3)),
    additiveFloorOpacity: Number(additiveFloorOpacity.toFixed(3)),
    floorLineLoad: Number(floorLineLoad.toFixed(3)),
    particleEmitters: (scene.particleEmitters || []).length
  };
}

export function visualSafetyAudit(library, { coreCatalog } = {}) {
  const limits = library.index.safetyLimits;
  const rows = [], failures = [];
  for (const category of library.categories) for (const scene of category.scenes) {
    const row = sceneSafetyProfile(category, scene, { coreCatalog, importedTreatments: library.importedTreatments });
    rows.push(row);
    if (!limits) continue;
    const fail = message => failures.push(`${scene.sceneId}: ${message}`);
    if (row.flickerMotionAssets.length > limits.maxFlickerMotionAssets) fail(`${row.flickerMotionAssets.length} flicker-motion assets`);
    if (row.maxCoreFlickerHz > limits.maxCoreFlickerHz) fail(`flicker ${row.maxCoreFlickerHz} Hz`);
    if (row.maxCoreFlickerAmplitude > limits.maxCoreFlickerAmplitude) fail(`flicker amplitude ${row.maxCoreFlickerAmplitude}`);
    if (row.bloomStrength > limits.maxBloomStrength) fail(`bloom ${row.bloomStrength}`);
    if (row.additiveFloorOpacity > limits.maxAdditiveFloorOpacity) fail(`additive floor light ${row.additiveFloorOpacity}`);
    if (row.floorLineLoad > limits.maxFloorLineLoad) fail(`floor line load ${row.floorLineLoad}`);
    if (row.litDecorationSets && row.maxDecorationLightIntensity * row.litDecorationSets > limits.maxLitIntensitySum) fail("decoration light sum");
  }
  return { limits, rows, failures };
}

// ---------------------------------------------------------------------------
// Host baseline (atlas不変) and A1 package skeleton.

export async function hostBaselineAudit(index) {
  const rows = [];
  for (const [file, expected] of Object.entries(index.hostBaseline.sha256)) {
    const actual = sha256(await fs.readFile(path.join(ROOT, file)));
    rows.push({ file, expected, actual, unchanged: actual === expected });
  }
  return { rows, unchanged: rows.every(row => row.unchanged) };
}

export async function a1SkeletonAudit() {
  const base = path.join(ROOT, "mods", "mega-mega-expansion", "categories");
  const rows = [];
  for (const name of (await fs.readdir(base)).sort()) {
    const manifest = JSON.parse(await fs.readFile(path.join(base, name, "manifest.json"), "utf8"));
    const files = await fs.readdir(path.join(base, name));
    rows.push({ id: manifest.id, contentUndefined: manifest.content === undefined, exportsEmpty: JSON.stringify(manifest.exports) === "{}", files });
  }
  return { rows, untouched: rows.every(row => row.contentUndefined && row.exportsEmpty && row.files.length === 1) };
}

export function stableJson(value) {
  return `${JSON.stringify(canonical(value), null, 2)}\n`;
}
