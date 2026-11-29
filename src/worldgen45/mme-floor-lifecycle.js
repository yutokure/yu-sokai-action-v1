// MEX-11.8 bounded MME Floor lifecycle: Category floorStages/runLifecycle
// lowering, the Floor recipe registry, the terminal rule, the adjacent-Floor
// physical verifier, the one-publication transaction and Floor/clear receipt
// admission. Shared by the official Builder, the Gameplay Bridge and the Host;
// it owns no generation and no global state.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';

export const RUN_LIFECYCLE_SCHEMA = 'mme-run-lifecycle-v1';
export const FLOOR_STAGE_SCHEMA = 'mme-floor-stage-v1';
export const FLOOR_RECEIPT_SCHEMA = 'mme-floor-receipt-v1';
export const CLEAR_RECEIPT_SCHEMA = 'mme-clear-receipt-v1';
export const FLOOR_TRANSACTION_SCHEMA = 'mme-floor-transaction-v1';
export const FLOOR_PHYSICAL_VERIFIER = 'mex118.floor-physical.v1';
export const W05_FLOOR_PHYSICAL_VERIFIER = 'mex119.w05-semantic-floor-physical.v1';
const STAGE_KEYS = ['floorIndex', 'stageId', 'geographyPreset', 'generatorVariant', 'physicalPredicate', 'sceneRef'];
const LIFECYCLE_KEYS = ['schemaVersion', 'firstFloor', 'lastFloor', 'onTerminal', 'unsupportedFloor'];
const ID = /^[a-z][a-z0-9-]{0,63}$/, QUALIFIED = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;

export function lifecycleError(code, message) { const error = new Error(message); error.code = code; return error; }
function fail(code, message) { throw lifecycleError(code, message); }
const plain = v => v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));

// Floor recipe registry v1 (owner: MEX-11.8, reports/mme/mex/mex-11.2/
// fixture-parameters.json `recipeRegistryOwner`). The signed design data is
// transcribed unchanged; the Builder lowers a recipe into the existing C20
// Stage table and the Gameplay Bridge consumes `stageOffsetCells` as a real
// Generator-patch sampling offset (see gameplay-bridge sourcePatchFragment).
const signedRecipe = (world, staticKind) => [1, 2, 3].map(floor => Object.freeze({
  recipeId: `${world}-physical-${floor}`, world: world.toUpperCase(), floor, windowCells: Object.freeze([64, 64]),
  basePatchCellsMax: 256, minimumPhysicalChangeCells: 8,
  parameters: Object.freeze({ approachEdgesMin: 24, stageOffsetCells: (floor - 1) * 2, roomInteriorCellsMin: 16, staticKind })
}));
export const FLOOR_RECIPES = Object.freeze(new Map([
  ...signedRecipe('w01', 'clearing-and-sentinel'), ...signedRecipe('w02', 'canonical-source-bank-approach'),
  ...signedRecipe('w03', 'scar-pioneer-forest'), ...signedRecipe('w04', 'cave-chamber'),
  ...signedRecipe('w06', 'screened-refuge')
].map(recipe => [recipe.recipeId, recipe])));
// W05's producer-defined recipe is separately versioned by the MEX-11.2
// fungal contract. Keep the CLOSED 11.8 generic registry byte-for-byte stable.
export const W05_FLOOR_RECIPES = Object.freeze(new Map([1, 2, 3].map(floor => {
  const recipe = Object.freeze({ recipeId: `w05-physical-${floor}`, world: 'W05', floor,
    windowCells: Object.freeze([64, 64]), basePatchCellsMax: 256, minimumPhysicalChangeCells: 8,
    stageOffsetCells: 0, parameters: Object.freeze({ producerContract: 'w05-producer.json',
      recipeId: 'bounded-fungal-v2', floorIndex: floor, variantCount: 2 }) });
  return [recipe.recipeId, recipe];
})));
// T02 recipes are a separate registry; the closed G01 registry/hash stay intact.
export const WORLD_TREE_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor => {
  const recipe = Object.freeze({recipeId:`t02-${world.toLowerCase()}-physical-${floor}`,world:`T02-${world}`,floor,windowCells:Object.freeze([64,64]),
    minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t02-world-tree-content-v1'})});
  return [recipe.recipeId,recipe];
})));
export const EXTREME_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t14-${world.toLowerCase()}-physical-${floor}`,world:`T14-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t14-extreme-content-v1'})});return [recipe.recipeId,recipe];})));
export const SKY_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t13-${world.toLowerCase()}-physical-${floor}`,world:`T13-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t13-sky-content-v1'})});return [recipe.recipeId,recipe];})));
export const REGIONAL_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t06-${world.toLowerCase()}-physical-${floor}`,world:`T06-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t06-regional-content-v1'})});return [recipe.recipeId,recipe];})));
export const HISTORY_FLOOR_RECIPES = new Map(["W01","W02","W03","W04","W05","W06"].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t07-${world.toLowerCase()}-physical-${floor}`,world:`T07-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:"t07-history-content-v1"})});return [recipe.recipeId,recipe];})));
// T03 content recipes are opt-in; signed G01/T02 registry bytes remain unchanged.
export const MYTH_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{
  const recipe=Object.freeze({recipeId:`t03-${world.toLowerCase()}-physical-${floor}`,world:`T03-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t03-myth-content-v1'})});
  return [recipe.recipeId,recipe];
})));
export const FAIRY_TALE_FLOOR_RECIPES = new Map(['W01', 'W02', 'W03', 'W04', 'W05', 'W06'].flatMap(world => [1, 2, 3].map(floor => {
  const recipe = Object.freeze({ recipeId: `t04-${world.toLowerCase()}-physical-${floor}`, world: `T04-${world}`, floor, windowCells: Object.freeze([64, 64]),
    minimumPhysicalChangeCells: 8, stageOffsetCells: 0, parameters: Object.freeze({ producerContract: 't04-fairy-tale-content-v1' }) });
  return [recipe.recipeId, recipe];
})));
// T05 content is opt-in; the closed predecessor registries and hash remain unchanged.
export const JAPANESE_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{
 const recipe=Object.freeze({recipeId:`t05-${world.toLowerCase()}-physical-${floor}`,world:`T05-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t05-japanese-content-v1'})});
 return [recipe.recipeId,recipe];
})));
// Authored T11 W01/W02/W03/W04/W05 are implemented at this checkpoint. Later World owners
// extend this registry after completing their own producer and validation.
export const OCEAN_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t11-${world.toLowerCase()}-physical-${floor}`,world:`T11-${world}`,floor,windowCells:Object.freeze(world==='W05'?[58,58]:[64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t11-ocean-content-v1'})});return [recipe.recipeId,recipe];})));
export const UNDERGROUND_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t12-${world.toLowerCase()}-physical-${floor}`,world:`T12-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:"t12-underground-content-v1"})});return [recipe.recipeId,recipe];})));
export const FACILITY_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{
 const recipe=Object.freeze({recipeId:`t09-${world.toLowerCase()}-physical-${floor}`,world:`T09-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t09-facility-content-v1'})});
 return [recipe.recipeId,recipe];
})));
export const URBAN_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t08-${world.toLowerCase()}-physical-${floor}`,world:`T08-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:"t08-urban-content-v1"})});return [recipe.recipeId,recipe];})));
// Only the implemented T10 World is registered; later Worlds are not previews.
export const INFRASTRUCTURE_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{
 const recipe=Object.freeze({recipeId:`t10-${world.toLowerCase()}-physical-${floor}`,world:`T10-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t10-infrastructure-content-v1'})});
 return [recipe.recipeId,recipe];
})));
export const DECAY_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t16-${world.toLowerCase()}-physical-${floor}`,world:`T16-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t16-decay-content-v1'})});return [recipe.recipeId,recipe];})));
export const WEATHER_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t15-${world.toLowerCase()}-physical-${floor}`,world:`T15-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t15-weather-content-v1'})});return [recipe.recipeId,recipe];})));
export const PLANET_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t17-${world.toLowerCase()}-physical-${floor}`,world:`T17-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t17-planet-content-v1'})});return [recipe.recipeId,recipe];})));
export const DIGITAL_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t19-${world.toLowerCase()}-physical-${floor}`,world:`T19-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t19-digital-content-v1'})});return [recipe.recipeId,recipe];})));
export const MEGASTRUCTURE_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t18-${world.toLowerCase()}-physical-${floor}`,world:`T18-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t18-megastructure-content-v1'})});return[recipe.recipeId,recipe];})));
export const DREAM_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t20-${world.toLowerCase()}-physical-${floor}`,world:`T20-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t20-dream-content-v1'})});return [recipe.recipeId,recipe];})));
export const ART_MEDIUM_FLOOR_RECIPES=new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t21-${world.toLowerCase()}-physical-${floor}`,world:`T21-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t21-art-medium-content-v1'})});return[recipe.recipeId,recipe];})));
export const MICROSCOPIC_FLOOR_RECIPES = new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t22-${world.toLowerCase()}-physical-${floor}`,world:`T22-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t22-microscopic-content-v1'})});return [recipe.recipeId,recipe];})));
export const ABSTRACT_FLOOR_RECIPES=new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t23-${world.toLowerCase()}-physical-${floor}`,world:`T23-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:world==='W01'?'t23-abstract-content-v1':world==='W02'?'t23-directional-content-v1':world==='W03'?'t23-recursive-content-v1':world==='W04'?'t23-graph-content-v1':world==='W05'?'t23-spiral-content-v1':'t23-concentric-content-v1'})});return[recipe.recipeId,recipe];})));
export const RECLAMATION_FLOOR_RECIPES=new Map(['W01','W02','W03','W04','W05','W06'].flatMap(world=>[1,2,3].map(floor=>{const recipe=Object.freeze({recipeId:`t24-${world.toLowerCase()}-physical-${floor}`,world:`T24-${world}`,floor,windowCells:Object.freeze([64,64]),minimumPhysicalChangeCells:8,stageOffsetCells:0,parameters:Object.freeze({producerContract:'t24-reclamation-content-v1'})});return [recipe.recipeId,recipe];})));
const floorRecipe = recipeId => RECLAMATION_FLOOR_RECIPES.get(recipeId) ?? ABSTRACT_FLOOR_RECIPES.get(recipeId) ?? DIGITAL_FLOOR_RECIPES.get(recipeId) ?? MEGASTRUCTURE_FLOOR_RECIPES.get(recipeId) ?? DREAM_FLOOR_RECIPES.get(recipeId) ?? ART_MEDIUM_FLOOR_RECIPES.get(recipeId) ?? MICROSCOPIC_FLOOR_RECIPES.get(recipeId) ?? PLANET_FLOOR_RECIPES.get(recipeId) ?? DECAY_FLOOR_RECIPES.get(recipeId) ?? WEATHER_FLOOR_RECIPES.get(recipeId) ?? EXTREME_FLOOR_RECIPES.get(recipeId) ?? OCEAN_FLOOR_RECIPES.get(recipeId) ?? SKY_FLOOR_RECIPES.get(recipeId) ?? UNDERGROUND_FLOOR_RECIPES.get(recipeId) ?? INFRASTRUCTURE_FLOOR_RECIPES.get(recipeId) ?? FACILITY_FLOOR_RECIPES.get(recipeId) ?? URBAN_FLOOR_RECIPES.get(recipeId) ?? REGIONAL_FLOOR_RECIPES.get(recipeId) ?? HISTORY_FLOOR_RECIPES.get(recipeId) ?? MYTH_FLOOR_RECIPES.get(recipeId) ?? FAIRY_TALE_FLOOR_RECIPES.get(recipeId) ?? JAPANESE_FLOOR_RECIPES.get(recipeId) ?? WORLD_TREE_FLOOR_RECIPES.get(recipeId) ?? FLOOR_RECIPES.get(recipeId) ?? W05_FLOOR_RECIPES.get(recipeId) ?? null;
export const FLOOR_RECIPE_REGISTRY_SHA256 = hash([...FLOOR_RECIPES.values()]);
const PREDICATES = new Set(['T24-W01','T24-W02','T24-W03','T24-W04','T24-W05','T24-W06','T23-W01','T23-W02','T23-W03','T23-W04','T23-W05','T23-W06','T22-W01','T22-W02','T22-W03','T22-W04','T22-W05','T22-W06','T21-W01','T21-W02','T21-W03','T21-W04','T21-W05','T21-W06','T20-W01','T20-W02','T20-W03','T20-W04','T20-W05','T20-W06','T19-W01','T19-W02','T19-W03','T19-W04','T19-W05','T19-W06','T18-W01','T18-W02','T18-W03','T18-W04','T18-W05','T18-W06','T17-W01','T17-W02','T17-W03','T17-W04','T17-W05','T17-W06','T16-W01','T16-W02','T16-W03','T16-W04','T16-W05','T16-W06','T15-W01','T15-W02','T15-W03','T15-W04','T15-W05','T15-W06','T11-W01','T11-W02','T11-W03','T11-W04','T11-W05','T11-W06','T14-W01','T14-W02','T14-W03','T14-W04','T14-W05','T14-W06','T13-W01','T13-W02','T13-W03','T13-W04','T13-W05','T13-W06','T10-W01','T10-W02','T10-W03','T10-W04','T10-W05','T10-W06','T12-W01', 'T12-W02', 'T12-W03', 'T12-W04', 'T12-W05', 'T12-W06', 'T09-W01', 'T09-W02', 'T09-W03', 'T09-W04', 'T09-W05', 'T09-W06', 'T06-W01', 'T06-W02', 'T06-W03', 'T06-W04', 'T06-W05', 'T06-W06', 'T07-W01', 'T07-W02', 'T07-W03', 'T07-W04', 'T07-W05', 'T07-W06', 'T08-W01', 'T08-W02', 'T08-W03', 'T08-W04', 'T08-W05', 'T08-W06', 'T05-W01', 'T05-W02', 'T05-W03', 'T05-W04', 'T05-W05', 'T05-W06', 'T03-W01', 'T03-W02', 'T03-W03', 'T03-W04', 'T03-W05', 'T03-W06', 'T04-W01', 'T04-W02', 'T04-W03', 'T04-W04', 'T04-W05', 'T04-W06', 'T02-W01', 'T02-W02', 'T02-W03', 'T02-W04', 'T02-W05', 'T02-W06', 'W01', 'W02', 'W03', 'W04', 'W05', 'W06'].map(w => `${w}-ADJACENT-v1`));

export function validateRunLifecycle(value, { floorCount } = {}) {
  if (!plain(value) || Object.keys(value).length !== LIFECYCLE_KEYS.length || LIFECYCLE_KEYS.some(k => !Object.hasOwn(value, k))) {
    fail('E_TERMINAL_PROFILE', 'runLifecycle requires exactly schemaVersion/firstFloor/lastFloor/onTerminal/unsupportedFloor');
  }
  if (value.schemaVersion !== RUN_LIFECYCLE_SCHEMA || value.firstFloor !== 1 || !Number.isSafeInteger(value.lastFloor)
    || value.onTerminal !== 'existing-clear-behavior' || value.unsupportedFloor !== 'reject') fail('E_TERMINAL_PROFILE', 'unsupported runLifecycle terminal profile');
  if (!Number.isSafeInteger(floorCount) || value.lastFloor !== floorCount) {
    fail('E_TERMINAL_PROFILE', `runLifecycle.lastFloor ${value.lastFloor} must equal the ${floorCount} authored Depth/Stage Floors`);
  }
  return value;
}

// Category floorStages -> C20 thematic profile v2. Only supported selectors are
// emitted: one Stage per Floor, one variant, the World's own Geography, a
// Visual Scene and a typed physical recipe. Any Pipeline/Stamp/Geography swap
// is a forbidden Stage override (E_STAGE_OVERRIDE).
export function lowerFloorStages(world, { worldGeographyRef, audioSceneRef, depthProfile, visualSceneRefs = null }) {
  const stages = world.floorStages, floors = depthProfile?.floorProgression;
  if (!Array.isArray(stages) || !stages.length) fail('E_REQUIRED_CAPABILITY', 'floorStages requires one Stage per Floor');
  if (!Array.isArray(floors) || stages.length !== floors.length) fail('E_TERMINAL_PROFILE', 'floorStages must cover every Depth Floor exactly once');
  const family = world.slug?.match(/-(w0[1-6])$/)?.[1] ?? null;
  const seen = new Set();
  const lowered = stages.map((stage, index) => {
    if (!plain(stage)) fail('E_STAGE_OVERRIDE', `floorStages[${index}] must be an object`);
    const extra = Object.keys(stage).filter(key => !STAGE_KEYS.includes(key));
    if (extra.length) fail('E_STAGE_OVERRIDE', `floorStages[${index}] declares unsupported Stage override ${extra.join(',')}; only Geography/Generator recipe/Scene selectors are supported`);
    for (const key of STAGE_KEYS) if (!Object.hasOwn(stage, key)) fail('E_REQUIRED_CAPABILITY', `floorStages[${index}].${key} is required`);
    if (stage.floorIndex !== index + 1) fail('E_TERMINAL_PROFILE', `floorStages[${index}].floorIndex must be ${index + 1}`);
    if (!ID.test(stage.stageId) || seen.has(stage.stageId)) fail('E_REQUIRED_CAPABILITY', `floorStages[${index}].stageId must be a unique Stage ID`);
    seen.add(stage.stageId);
    if (stage.geographyPreset !== world.geography?.preset) fail('E_STAGE_OVERRIDE', `floorStages[${index}] cannot swap the World Geography (${stage.geographyPreset} != ${world.geography?.preset})`);
    const recipe = floorRecipe(stage.generatorVariant);
    if(stage.generatorVariant.startsWith('t14-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.extremeContent?.world)||world.logicalWorldId!==`mme-14-${world.extremeContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t14-${world.extremeContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T14 recipe requires its own implemented World');
    if(stage.generatorVariant.startsWith('t24-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.reclamationContent?.world)||world.logicalWorldId!==`mme-24-${world.reclamationContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t24-${world.reclamationContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T24 recipe requires own implemented content');
    if(stage.generatorVariant.startsWith('t15-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.weatherContent?.world)||world.logicalWorldId!==`mme-15-${world.weatherContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t15-${world.weatherContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T15 recipe requires its own implemented World');
    if(stage.generatorVariant.startsWith('t13-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.skyContent?.world)||world.logicalWorldId!==`mme-13-${world.skyContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t13-${world.skyContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T13 recipe requires its own implemented World');
    if(stage.generatorVariant.startsWith('t12-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.undergroundContent?.world)||world.logicalWorldId!==`mme-12-${world.undergroundContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t12-${world.undergroundContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T12 recipe requires its own content');
    if (stage.generatorVariant.startsWith('t10-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.infrastructureContent?.world) || world.logicalWorldId !== `mme-10-${world.infrastructureContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t10-${world.infrastructureContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T10 recipe requires its own implemented content contract');
    if (stage.generatorVariant.startsWith('t08-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.urbanContent?.world)||world.logicalWorldId!==`mme-08-${world.urbanContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t08-${world.urbanContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE','T08 recipe requires its own content contract');
    if(stage.generatorVariant.startsWith('t07-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.historyContent?.world) || world.logicalWorldId!==`mme-07-${world.historyContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t07-${world.historyContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T07 recipe requires its own content contract');
    if (stage.generatorVariant.startsWith('t05-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.japaneseContent?.world) || world.logicalWorldId!==`mme-05-${world.japaneseContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t05-${world.japaneseContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T05 recipe requires its own content contract');
    if(stage.generatorVariant.startsWith('t19-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.digitalContent?.world)||world.logicalWorldId!==`mme-19-${world.digitalContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t19-${world.digitalContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T19 recipe requires its own completed content');
    if(stage.generatorVariant.startsWith('t18-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.megastructureContent?.world)||world.logicalWorldId!==`mme-18-${world.megastructureContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t18-${world.megastructureContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T18 recipe requires its own completed World');
    if(stage.generatorVariant.startsWith('t20-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.dreamContent?.world)||world.logicalWorldId!==`mme-20-${world.dreamContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t20-${world.dreamContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T20 recipe requires its own completed content');
    if(stage.generatorVariant.startsWith('t21-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.artMediumContent?.world)||world.logicalWorldId!==`mme-21-${world.artMediumContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t21-${world.artMediumContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T21 recipe requires its own implemented World');
    if(stage.generatorVariant.startsWith('t22-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.microscopicContent?.world)||world.logicalWorldId!==`mme-22-${world.microscopicContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t22-${world.microscopicContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T22 recipe requires its own implemented World');
    if(stage.generatorVariant.startsWith('t23-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.abstractContent?.world)||world.logicalWorldId!==`mme-23-${world.abstractContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t23-${world.abstractContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T23 recipe requires its own implemented content');
    if(stage.generatorVariant.startsWith('t17-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.planetContent?.world)||world.logicalWorldId!==`mme-17-${world.planetContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t17-${world.planetContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T17 recipe requires its own completed content');
    if(stage.generatorVariant.startsWith('t16-')&&(!['W01','W02','W03','W04','W05','W06'].includes(world.decayContent?.world)||world.logicalWorldId!==`mme-16-${world.decayContent.world.slice(1)}`||!stage.generatorVariant.startsWith(`t16-${world.decayContent.world.toLowerCase()}-`)))fail('E_STAGE_OVERRIDE','T16 recipe requires its own content');
    if (stage.generatorVariant.startsWith('t09-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.facilityContent?.world) || world.logicalWorldId!==`mme-09-${world.facilityContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t09-${world.facilityContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T09 recipe requires its own content contract');
    if (stage.generatorVariant.startsWith('t03-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.mythContent?.world) || world.logicalWorldId!==`mme-03-${world.mythContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t03-${world.mythContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE','T03 recipe requires its own myth content contract');
    if (stage.generatorVariant.startsWith('t02-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.worldTreeContent?.world) || world.logicalWorldId!==`mme-02-${world.worldTreeContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t02-${world.worldTreeContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T02 root recipe requires its own World content contract');
    if (stage.generatorVariant.startsWith('t11-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.oceanContent?.world) || world.logicalWorldId!==`mme-11-${world.oceanContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t11-${world.oceanContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE','T11 recipe requires its own implemented World');
    if (stage.generatorVariant.startsWith('t06-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.regionalContent?.world) || world.logicalWorldId !== `mme-06-${world.regionalContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t06-${world.regionalContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T06 recipe requires its own implemented World');
    if (stage.generatorVariant.startsWith('t04-') && (!['W01','W02','W03','W04','W05','W06'].includes(world.fairyTaleContent?.world) || world.logicalWorldId !== `mme-04-${world.fairyTaleContent.world.slice(1)}` || !stage.generatorVariant.startsWith(`t04-${world.fairyTaleContent.world.toLowerCase()}-`))) fail('E_STAGE_OVERRIDE', 'T04 recipe requires its own fairy-tale content contract');
    if (!recipe || recipe.floor !== stage.floorIndex || (family && !stage.generatorVariant.startsWith(`${family}-`) && !stage.generatorVariant.startsWith(`t02-${family}-`) && !stage.generatorVariant.startsWith(`t03-${family}-`) && !stage.generatorVariant.startsWith(`t04-${family}-`) && !stage.generatorVariant.startsWith(`t05-${family}-`) && !stage.generatorVariant.startsWith(`t06-${family}-`) && !stage.generatorVariant.startsWith(`t07-${family}-`) && !stage.generatorVariant.startsWith(`t09-${family}-`) && !stage.generatorVariant.startsWith(`t08-${family}-`) && !stage.generatorVariant.startsWith(`t10-${family}-`) && !stage.generatorVariant.startsWith(`t12-${family}-`) && !stage.generatorVariant.startsWith(`t13-${family}-`) && !stage.generatorVariant.startsWith(`t11-${family}-`) && !stage.generatorVariant.startsWith(`t19-${family}-`) && !stage.generatorVariant.startsWith(`t18-${family}-`) && !stage.generatorVariant.startsWith(`t20-${family}-`) && !stage.generatorVariant.startsWith(`t21-${family}-`) && !stage.generatorVariant.startsWith(`t22-${family}-`) && !stage.generatorVariant.startsWith(`t23-${family}-`) && !stage.generatorVariant.startsWith(`t24-${family}-`) && !stage.generatorVariant.startsWith(`t17-${family}-`) && !stage.generatorVariant.startsWith(`t16-${family}-`) && !stage.generatorVariant.startsWith(`t15-${family}-`) && !stage.generatorVariant.startsWith(`t14-${family}-`))) {
      fail('E_STAGE_OVERRIDE', `floorStages[${index}].generatorVariant ${stage.generatorVariant} is not a registered Floor ${stage.floorIndex} recipe for this World`);
    }
    if (!PREDICATES.has(stage.physicalPredicate) || !stage.physicalPredicate.startsWith(recipe.world)) fail('E_REQUIRED_CAPABILITY', `floorStages[${index}].physicalPredicate is not the recipe's adjacent-Floor predicate`);
    if (!QUALIFIED.test(stage.sceneRef) || (visualSceneRefs && !visualSceneRefs.has(stage.sceneRef))) fail('E_REQUIRED_CAPABILITY', `floorStages[${index}].sceneRef is not a declared Visual Scene`);
    return {
      id: stage.stageId, order: index, afterStageId: index ? stages[index - 1].stageId : null,
      variants: [{ id: stage.generatorVariant, worldGeographyRef, sourceRefs: [], visualSceneRef: stage.sceneRef, atmosphereRef: null, audioSceneRef,
        landmarkPolicy: null, physicalRecipe: { recipeId: recipe.recipeId, stageOffsetCells: recipe.stageOffsetCells ?? recipe.parameters.stageOffsetCells,
          physicalPredicate: stage.physicalPredicate, minimumPhysicalChangeCells: recipe.minimumPhysicalChangeCells } }],
      regionStages: [], routeStages: []
    };
  });
  return {
    schemaVersion: 'mme-thematic-stage-profile-v2', profileId: `${world.slug}-floor-stages`,
    budget: { maxVariants: lowered.length, maxTableBytes: 262144 }, stages: lowered,
    floors: stages.map((stage, index) => ({ floorIndex: index + 1, routeMilestoneId: floors[index].routeMilestoneId, stageId: stage.stageId }))
  };
}

// Leaf binding written by thematicEffectiveProfile for a v2 Stage variant.
export function floorStageBinding(profile, stage, variant) {
  const floor = profile.floors.find(row => row.stageId === stage.id);
  return { schemaVersion: FLOOR_STAGE_SCHEMA, profileId: profile.profileId, stageId: stage.id, variantId: variant.id, floorIndex: floor.floorIndex,
    ...structuredClone(variant.physicalRecipe) };
}

export function validateFloorStageBinding(value) {
  const keys = ['schemaVersion', 'profileId', 'stageId', 'variantId', 'floorIndex', 'recipeId', 'stageOffsetCells', 'physicalPredicate', 'minimumPhysicalChangeCells'];
  if (!plain(value) || Object.keys(value).length !== keys.length || keys.some(k => !Object.hasOwn(value, k)) || value.schemaVersion !== FLOOR_STAGE_SCHEMA) fail('E_STAGE_REQUIRED', 'invalid compiled Floor Stage binding');
  const recipe = floorRecipe(value.recipeId);
  if (!recipe || recipe.floor !== value.floorIndex || (recipe.stageOffsetCells ?? recipe.parameters.stageOffsetCells) !== value.stageOffsetCells
    || recipe.minimumPhysicalChangeCells !== value.minimumPhysicalChangeCells || !PREDICATES.has(value.physicalPredicate)) fail('E_STAGE_REQUIRED', 'compiled Floor Stage binding does not match the registered recipe');
  return value;
}

// Runtime admission for a lifecycle World: a missing Stage export is never
// replaced by an implicit per-seed variation.
export function requireLifecycleStageTable(descriptor) {
  const lifecycle = descriptor?.bindings?.runLifecycle;
  if (!lifecycle) return null;
  const table = descriptor.bindings.thematicStageProfile;
  if (!table || table.profile?.schemaVersion !== 'mme-thematic-stage-profile-v2') fail('E_STAGE_REQUIRED', 'lifecycle World requires its compiled Floor Stage table');
  validateRunLifecycle(lifecycle, { floorCount: descriptor.bindings.depthProfile?.floorProgression?.length });
  if (table.profile.floors.length !== lifecycle.lastFloor) fail('E_STAGE_REQUIRED', 'Stage table does not cover the lifecycle Floors');
  return lifecycle;
}

// The terminal rule. Evaluated before any next-Floor music or generation.
export function assertLifecycleFloor(lifecycle, floor) {
  if (!lifecycle) return floor;
  if (!Number.isSafeInteger(floor) || floor < lifecycle.firstFloor || floor > lifecycle.lastFloor) {
    fail('E_TERMINAL_FLOOR4', `Floor ${floor} is outside the ${lifecycle.firstFloor}..${lifecycle.lastFloor} run lifecycle; it is never generated`);
  }
  return floor;
}

export function planStairTransition(lifecycle, floor) {
  if (!lifecycle) return null;
  assertLifecycleFloor(lifecycle, floor);
  return floor >= lifecycle.lastFloor ? Object.freeze({ kind: 'CLEAR_COMMIT', fromFloor: floor, toFloor: null })
    : Object.freeze({ kind: 'FLOOR_COMMIT', fromFloor: floor, toFloor: floor + 1 });
}

// Adjacent-Floor physical verifier (signed W0x-ADJACENT-v1, >=8 cells). Roles
// are the final collision classes: object-blocked / wall / floor / empty.
// Material, palette, decoration and biome-tint changes are not physical.
export function physicalRoleSignature(fragment, index) {
  if (fragment.objectCollisionMask[index]) return 3;
  if (fragment.wallMask[index]) return 2;
  if (fragment.floorMask[index]) return 1;
  return 0;
}

const bindingKeys = new WeakMap();
function bindingKey(table, index) {
  const value = table?.[index] ?? null;
  if (value === null || typeof value !== 'object') return String(value);
  if (!bindingKeys.has(value)) bindingKeys.set(value, canonicalMMESerialize(value));
  return bindingKeys.get(value);
}

export function verifyAdjacentFloorPhysical(previous, next, { minimumCells = 8, predicate = null, semanticRoleAt = null } = {}) {
  const a = previous?.fragment ?? previous, b = next?.fragment ?? next;
  if (!a?.bounds || !b?.bounds || canonicalMMESerialize(a.bounds) !== canonicalMMESerialize(b.bounds)) fail('E_FLOOR_PHYSICAL', 'adjacent Floors must be compared on the same canonical window');
  if (semanticRoleAt !== null && typeof semanticRoleAt !== 'function') fail('E_FLOOR_PHYSICAL', 'semanticRoleAt must be a verified role reader');
  let changedCells = 0, physicalChangedCells = 0, semanticRoleChangedCells = 0, materialOnlyCells = 0;
  const n = a.floorMask.length;
  for (let i = 0; i < n; i++) {
    if (physicalRoleSignature(a, i) !== physicalRoleSignature(b, i)) { changedCells++; physicalChangedCells++; }
    else {
      const roleA = semanticRoleAt?.(a, i) ?? null, roleB = semanticRoleAt?.(b, i) ?? null;
      if (roleA !== roleB && (roleA !== null || roleB !== null)) { changedCells++; semanticRoleChangedCells++; }
      else if (bindingKey(a.floorBindings, a.floorMaterialMap[i]) !== bindingKey(b.floorBindings, b.floorMaterialMap[i])
        || bindingKey(a.wallBindings, a.wallMaterialMap[i]) !== bindingKey(b.wallBindings, b.wallMaterialMap[i])
        || bindingKey(a.objectBindings, a.objectMap[i]) !== bindingKey(b.objectBindings, b.objectMap[i])) materialOnlyCells++;
    }
  }
  const receipt = Object.freeze({ verifierId: semanticRoleAt ? W05_FLOOR_PHYSICAL_VERIFIER : FLOOR_PHYSICAL_VERIFIER, predicate, minimumCells, changedCells,
    ...(semanticRoleAt ? { physicalChangedCells, semanticRoleChangedCells } : {}), materialOnlyCells, cells: n });
  if (changedCells < minimumCells) {
    const kind = semanticRoleAt ? 'physical or authenticated semantic-role' : 'physical role';
    const error = lifecycleError('E_FLOOR_PHYSICAL', `adjacent Floors differ in ${changedCells} ${kind} cells (< ${minimumCells}); ${materialOnlyCells} palette/material-only cells do not count`);
    error.receipt = receipt; throw error;
  }
  return receipt;
}

export function physicalChannelsSha256(fragment) {
  const roles = new Uint8Array(fragment.floorMask.length);
  for (let i = 0; i < roles.length; i++) roles[i] = physicalRoleSignature(fragment, i);
  return hash({ bounds: fragment.bounds, roles: Array.from(roles) });
}

// C.PUBLISH_ONCE(FLOOR_COMMIT | CLEAR_COMMIT). The Host owns one coordinator
// per run. A transaction is bound to (runId, map identity, Floor); exactly one
// publish or abort settles it and any replay of a settled or foreign
// transaction is rejected before it can touch run state.
export function createFloorTransactionCoordinator(runId) {
  let serial = 0, active = null;
  const settled = new Map();
  const identity = tx => `${tx.runId}:${tx.serial}:${tx.kind}:${tx.fromFloor}`;
  return {
    get runId() { return runId; },
    get active() { return active; },
    open({ kind, fromFloor, toFloor, mapToken }) {
      if (active) return null;
      if (!['FLOOR_COMMIT', 'CLEAR_COMMIT', 'VISIT_COMPLETE'].includes(kind)) fail('E_TRANSITION_IDENTITY', `unsupported transaction kind ${kind}`);
      active = { schemaVersion: FLOOR_TRANSACTION_SCHEMA, runId, serial: ++serial, kind, fromFloor, toFloor, mapToken, state: 'OPEN' };
      active.transactionId = identity(active);
      return active;
    },
    assertCurrent(tx, { floor, mapToken }) {
      if (!tx || tx !== active || tx.state !== 'OPEN' || tx.runId !== runId || tx.fromFloor !== floor || tx.mapToken !== mapToken) {
        fail('E_TRANSITION_IDENTITY', `stale or foreign Floor transition ${tx?.transactionId ?? '<none>'} cannot publish on run ${runId} Floor ${floor}`);
      }
      return tx;
    },
    publish(tx, receipt) {
      if (!tx || tx !== active || tx.state !== 'OPEN') fail('E_TRANSITION_IDENTITY', `Floor transition ${tx?.transactionId ?? '<none>'} was already settled`);
      tx.state = 'PUBLISHED'; tx.receipt = receipt; active = null; settled.set(tx.transactionId, 'PUBLISHED');
      return tx;
    },
    abort(tx, reason) {
      if (!tx || tx !== active || tx.state !== 'OPEN') return false;
      tx.state = 'ABORTED'; tx.reason = reason; active = null; settled.set(tx.transactionId, 'ABORTED');
      return true;
    },
    replay(transactionId) {
      fail('E_TRANSITION_IDENTITY', `Floor transition ${transactionId} is ${settled.get(transactionId) ?? 'unknown'} and cannot be replayed`);
    },
    settledCount: () => settled.size
  };
}

// Production receipt admission (mex112.provenance.v1, Floor scope): every
// Floor receipt of a run must carry that run's native session and package.
export function floorReceiptIdentity(receipt) {
  return { runId: receipt.runId, nativeRunId: receipt.nativeRunId, packageSha256: receipt.packageSha256, compiledDescriptorSha256: receipt.compiledDescriptorSha256,
    logicalWorldId: receipt.logicalWorldId, rootSeed: receipt.rootSeed, mode: receipt.mode };
}

export function admitFloorReceipt(lineage, receipt) {
  if (!plain(receipt) || receipt.schemaVersion !== FLOOR_RECEIPT_SCHEMA) fail('E_PROVENANCE_RECEIPT', 'unsupported Floor receipt');
  if (receipt.packageSha256 !== lineage.packageSha256 || receipt.compiledDescriptorSha256 !== lineage.compiledDescriptorSha256 || receipt.logicalWorldId !== lineage.logicalWorldId) {
    fail('E_PROVENANCE_PACKAGE', `Floor ${receipt.floor} receipt package ${receipt.packageSha256?.slice(0, 12)} is not the run package ${lineage.packageSha256?.slice(0, 12)}`);
  }
  if (receipt.nativeRunId !== lineage.nativeRunId || receipt.runId !== lineage.runId) fail('E_PROVENANCE_SESSION', `Floor ${receipt.floor} receipt belongs to session ${receipt.nativeRunId}, not ${lineage.nativeRunId}`);
  if (receipt.rootSeed !== lineage.rootSeed || receipt.mode !== lineage.mode) fail('E_PROVENANCE_SEED', 'Floor receipt seed/mode is not the run root');
  const last = lineage.floors.at(-1);
  if (last && !(receipt.floor === last.floor + 1 || (receipt.restore === true && receipt.floor === last.floor))) fail('E_TRANSITION_IDENTITY', `Floor ${receipt.floor} receipt does not continue Floor ${last.floor}`);
  if (lineage.visit && (receipt.floor !== lineage.visit.floor || receipt.visitId !== lineage.visit.id)) {
    fail('E_TRANSITION_IDENTITY', 'Floor receipt does not match the admitted visit');
  }
  if (!last && receipt.floor !== (lineage.visit?.floor ?? 1) && receipt.restore !== true) {
    fail('E_TRANSITION_IDENTITY', 'first Floor receipt must match the run entry or a witnessed restore');
  }
  return receipt;
}

export function verifyJourneyReceipts(journey) {
  const lineage = { ...floorReceiptIdentity(journey), visit: journey.visit, floors: [] };
  for (const receipt of journey.floors) { admitFloorReceipt(lineage, receipt); lineage.floors.push(receipt); }
  return lineage;
}

export function createClearReceipt(lineage, { floor, stageIdentity = null, finalMapSha256 = null, clearBehavior, now }) {
  const body = { schemaVersion: CLEAR_RECEIPT_SCHEMA, runId: lineage.runId, nativeRunId: lineage.nativeRunId, runSerial: lineage.runSerial,
    logicalWorldId: lineage.logicalWorldId ?? null, compiledDescriptorSha256: lineage.compiledDescriptorSha256 ?? null, packageSha256: lineage.packageSha256 ?? null,
    rootSeed: lineage.rootSeed, mode: lineage.mode, world: lineage.world, dungeon: lineage.dungeon, terminalFloor: floor,
    floorsCleared: lineage.floors?.length ?? null, stageIdentitySha256: stageIdentity ? hash(stageIdentity) : null, finalMapSha256, clearBehavior,
    runtimeCommittedAt: now };
  return Object.freeze({ ...body, receiptId: hash(body) });
}
