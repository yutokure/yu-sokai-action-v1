// MEX-11.7 PSC structural source (mme-psc-structure-v1). Data-only contract
// shared by the Category Builder (genuine build-time Pipeline execution), the
// strict Compiler and the Gameplay Bridge / CSC verifier.
//
// A build-time Pipeline such as PL31 emits typed Raw tile values (0 wall,
// 1 floor, 2..5 directional doors). The PSC artifact keeps only the projected
// floor / wall raster, so the door direction would be lost by the projection.
// The semantic door sidecar keeps the Raw cells, binds them to the artifact
// content hash and lists every boundary entrance with its cardinal normal. It
// is re-derived (never trusted) wherever it is read: an artifact whose Raw does
// not project to its cells, or a sidecar whose entrance list differs from its
// own Raw, is a door identity failure.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { typedTileMapOutputHash } from './mme-typed-output-hash.js';

export const PSC_STRUCTURE_VERSION = 'mme-psc-structure-v1';
export const PSC_SIDECAR_VERSION = 'mme-psc-door-sidecar-v1';
export const PSC_BUILD_RECEIPT_VERSION = 'mme-psc-build-receipt-v1';
export const PSC_BUILD_WINDOW_POLICY = 'mme-psc-whole-build-v1';
export const PSC_DOOR_BINDING_POLICY = 'mme-psc-door-binding-v1';
export const PSC_PROVENANCE_VERSION = 'mme-psc-provenance-v1';

// Finite build recipes. Each names the only Pipeline, kernel, authored input
// constructor and Raw value roles it admits; nothing else can be "executed".
export const PSC_BUILD_RECIPES = Object.freeze({
  'pl31-boundary-conditioned-wfc-v1': Object.freeze({
    pipelineId: 'PL31',
    qualifiedPipelineId: 'mme-etrack-pipeline-lab:pl31-pipeline',
    kernelKinds: Object.freeze(['wfc-boundary-conditioned']),
    authoredInput: 'bounds-tile-domain-model',
    outputType: 'tile-map',
    maxDimension: 14,
    wallValues: Object.freeze([0]),
    floorValues: Object.freeze([1]),
    doorValues: Object.freeze({ 2: 'north', 3: 'south', 4: 'west', 5: 'east' })
  })
});
const NORMALS = Object.freeze({ north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] });
const HEX = /^[0-9a-f]+$/;
const HASH = /^[a-f0-9]{64}$/;

export function pscFail(code, message, details = null) {
  const error = new TypeError(`MME PSC: ${message}`); error.code = code;
  if (details) error.details = details;
  throw error;
}
export const pscSha256 = value => mmeSha256Hex(canonicalMMESerialize(value));
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
function exact(value, keys, label, code) {
  if (!plain(value)) pscFail(code, `${label} must be an object`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) pscFail(code, `${label}.${key} is unknown`);
  for (const key of keys) if (!Object.hasOwn(value, key)) pscFail(code, `${label}.${key} is required`);
}

export function pscRecipe(id, code = 'E_PSC_BUILD') {
  const recipe = PSC_BUILD_RECIPES[id];
  if (!recipe) pscFail(code, `unknown build recipe ${String(id)}`);
  return recipe;
}

// The side a boundary cell lies on, or null for corners and inner cells.
function sideOf(x, y, width, height) {
  const sides = [y === 0 && 'north', y === height - 1 && 'south', x === 0 && 'west', x === width - 1 && 'east'].filter(Boolean);
  return sides.length === 1 ? sides[0] : null;
}

// Raw (hex rows) -> { floor raster, entrances, apertures }. A door value is an
// entrance only on the boundary side its normal names; elsewhere it is an
// interior aperture (walkable). Any other value is outside the recipe.
export function pscDecodeRaw(rawCells, width, height, recipe, code = 'E_CSC_DOOR_IDENTITY') {
  if (!Array.isArray(rawCells) || rawCells.length !== height || rawCells.some(row => typeof row !== 'string' || row.length !== width || !HEX.test(row))) {
    pscFail(code, `Raw cells must be ${height} hex rows of ${width}`);
  }
  const data = new Uint8Array(width * height), floor = new Uint8Array(width * height), entrances = [];
  let apertures = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x, value = Number.parseInt(rawCells[y][x], 16), normal = recipe.doorValues[value] ?? null;
    data[index] = value;
    if (recipe.wallValues.includes(value)) continue;
    if (!recipe.floorValues.includes(value) && !normal) pscFail(code, `Raw value ${value} at ${x},${y} is outside recipe`);
    floor[index] = 1;
    if (!normal) continue;
    if (sideOf(x, y, width, height) === normal) {
      const along = normal === 'north' || normal === 'south' ? x : y;
      entrances.push(Object.freeze({ id: `${normal}-${along}`, x, y, normal, rawValue: value }));
    } else if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
      pscFail(code, `door value ${value} at boundary ${x},${y} does not face its normal ${normal}`);
    } else apertures++;
  }
  entrances.sort((a, b) => a.y - b.y || a.x - b.x);
  return { data, floor, entrances, apertures };
}

function hashDecodedRaw(artifact, decoded, recipe, code) {
  const { width, height } = artifact || {};
  const bounds = artifact?.sourceBounds;
  if (artifact?.provenance?.sourceOutputType !== recipe.outputType || !plain(bounds)
    || bounds.x !== 0 || bounds.y !== 0 || bounds.width !== width || bounds.height !== height
    || !Number.isSafeInteger(width) || !Number.isSafeInteger(height)) {
    pscFail(code, `Raw ${recipe.outputType} type or execution bounds do not match artifact ${artifact?.artifactId}`);
  }
  return typedTileMapOutputHash({ type: recipe.outputType, value: { bounds: { ...bounds }, width, height, data: decoded.data } });
}

// Recreate the exact tile-map value consumed by typedOutputHash() in the
// build-time Pipeline library from the bounded rows-hex-v1 receipt data.
// `sourceBounds` is the execution bounds passed to the Pipeline (PL31 is
// admitted only at local 0,0 bounds); all shape/type mismatches fail closed.
export function pscRawOutputHash(artifact, rawCells, recipeId, code = 'E_CSC_DOOR_IDENTITY') {
  const recipe = pscRecipe(recipeId, code), { width, height } = artifact || {};
  return hashDecodedRaw(artifact, pscDecodeRaw(rawCells, width, height, recipe, code), recipe, code);
}

// Builder-side derivation (also the verifier's reference). `artifact` is the
// PSC artifact whose floor/wall cells must equal the projection of the Raw.
export function derivePSCDoorSidecar({ artifact, rawCells, rawOutputHash, recipeId }) {
  const recipe = pscRecipe(recipeId, 'E_CSC_DOOR_IDENTITY');
  const { width, height } = artifact;
  const decoded = pscDecodeRaw(rawCells, width, height, recipe);
  const computedRawOutputHash = hashDecodedRaw(artifact, decoded, recipe, 'E_CSC_DOOR_IDENTITY');
  if (!HASH.test(rawOutputHash ?? '') || rawOutputHash !== computedRawOutputHash || artifact.provenance?.rawOutputHash !== computedRawOutputHash) {
    pscFail('E_CSC_DOOR_IDENTITY', `Raw tile-map hash or execution bounds do not match artifact ${artifact.artifactId}`);
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const role = artifact.semanticValues[artifact.cells[y][x]];
    if ((role === 'floor') !== Boolean(decoded.floor[y * width + x])) pscFail('E_CSC_DOOR_IDENTITY', `artifact cell ${x},${y} is not the projection of its Raw`);
  }
  return Object.freeze({
    schemaVersion: PSC_SIDECAR_VERSION,
    artifactId: artifact.artifactId,
    artifactContentHash: artifact.contentHash,
    sourcePipelineId: artifact.sourcePipelineId,
    sourcePipelineDefinitionHash: artifact.sourcePipelineDefinitionHash,
    buildRecipe: recipeId,
    rawOutputHash,
    width, height,
    rawEncoding: 'rows-hex-v1',
    rawCells: Object.freeze([...rawCells]),
    valueRoles: Object.freeze({ wall: [...recipe.wallValues], floor: [...recipe.floorValues], door: { ...recipe.doorValues } }),
    entrances: Object.freeze(decoded.entrances),
    interiorApertureCells: decoded.apertures
  });
}

const SIDECAR_KEYS = ['schemaVersion', 'artifactId', 'artifactContentHash', 'sourcePipelineId', 'sourcePipelineDefinitionHash', 'buildRecipe', 'rawOutputHash',
  'width', 'height', 'rawEncoding', 'rawCells', 'valueRoles', 'entrances', 'interiorApertureCells'];
// Reader-side: the sidecar must be exactly its own re-derivation against the
// artifact it names. Returns the frozen entrance list.
export function validatePSCDoorSidecar(sidecar, artifact) {
  if (!plain(sidecar)) pscFail('E_CSC_DOOR_IDENTITY', `semantic door sidecar of ${artifact?.artifactId} is missing`);
  exact(sidecar, SIDECAR_KEYS, 'semanticSidecar', 'E_CSC_DOOR_IDENTITY');
  if (sidecar.schemaVersion !== PSC_SIDECAR_VERSION || sidecar.artifactId !== artifact.artifactId || sidecar.artifactContentHash !== artifact.contentHash
    || sidecar.sourcePipelineDefinitionHash !== artifact.sourcePipelineDefinitionHash || sidecar.sourcePipelineId !== artifact.sourcePipelineId
    || sidecar.width !== artifact.width || sidecar.height !== artifact.height || !HASH.test(sidecar.rawOutputHash ?? '')) {
    pscFail('E_CSC_DOOR_IDENTITY', `semantic door sidecar does not name artifact ${artifact.artifactId}`);
  }
  const expected = derivePSCDoorSidecar({ artifact, rawCells: sidecar.rawCells, rawOutputHash: sidecar.rawOutputHash, recipeId: sidecar.buildRecipe });
  if (canonicalMMESerialize(expected) !== canonicalMMESerialize(sidecar)) pscFail('E_CSC_DOOR_IDENTITY', `semantic door sidecar of ${artifact.artifactId} differs from its Raw re-derivation`);
  if (!expected.entrances.length) pscFail('E_CSC_DOOR_IDENTITY', `artifact ${artifact.artifactId} has no boundary entrance`);
  return expected.entrances;
}

const RECEIPT_KEYS = ['schemaVersion', 'artifactId', 'stampId', 'pipelineId', 'qualifiedPipelineId', 'buildRecipe', 'kernelKinds', 'authoredInput', 'route', 'hostRuntime',
  'sourceTemplate', 'sourceTemplateSha256', 'sourcePipelineDefinitionHash', 'resourceHash', 'buildSeed', 'sourceBounds', 'outputType', 'rawOutputHash',
  'rawFidelity', 'budgetUsage', 'artifactContentHash', 'semanticSidecarSha256'];
// Build receipt: what was executed (recipe, Pipeline, kernel, template pin,
// seed, bounds), the typed Raw hash and the outputs it produced.
export function validatePSCBuildReceipt(receipt, { artifact, sidecar }, code = 'E_PROVENANCE_PL') {
  exact(receipt, RECEIPT_KEYS, 'pscBuildReceipt', code);
  const recipe = pscRecipe(receipt.buildRecipe, code);
  if (receipt.schemaVersion !== PSC_BUILD_RECEIPT_VERSION || receipt.pipelineId !== recipe.pipelineId || receipt.qualifiedPipelineId !== recipe.qualifiedPipelineId
    || canonicalMMESerialize(receipt.kernelKinds) !== canonicalMMESerialize(recipe.kernelKinds) || receipt.authoredInput !== recipe.authoredInput
    || receipt.outputType !== recipe.outputType || receipt.route !== 'MOD3 lab pack → Mod3Runtime.executeWorldgen45Pipeline (algorithmMode raw)') {
    pscFail(code, `build receipt of ${receipt.artifactId} is not a ${receipt.buildRecipe} execution`);
  }
  if (receipt.artifactId !== artifact.artifactId || receipt.artifactContentHash !== artifact.contentHash || receipt.sourcePipelineDefinitionHash !== artifact.sourcePipelineDefinitionHash
    || receipt.pipelineId !== artifact.sourcePipelineId || receipt.sourceTemplateSha256 !== artifact.sourceArtifactHash || receipt.buildSeed !== artifact.sourceSeed
    || receipt.stampId !== artifact.sourceStampId || canonicalMMESerialize(receipt.sourceBounds) !== canonicalMMESerialize(artifact.sourceBounds)
    || canonicalMMESerialize(artifact.sourceWindow) !== canonicalMMESerialize({ x: 0, y: 0, width: artifact.sourceBounds.width, height: artifact.sourceBounds.height })
    || artifact.provenance?.windowPolicy !== PSC_BUILD_WINDOW_POLICY) {
    pscFail(code, `build receipt does not describe artifact ${artifact.artifactId} (whole, uncropped build output)`);
  }
  if (receipt.sourceBounds.width > recipe.maxDimension || receipt.sourceBounds.height > recipe.maxDimension) pscFail(code, `build bounds exceed ${recipe.maxDimension}`);
  if (!sidecar || receipt.rawOutputHash !== sidecar.rawOutputHash || receipt.semanticSidecarSha256 !== pscSha256(sidecar) || sidecar.buildRecipe !== receipt.buildRecipe) {
    pscFail(code, `build receipt of ${receipt.artifactId} does not bind its Raw sidecar`);
  }
  const computedRawOutputHash = pscRawOutputHash(artifact, sidecar.rawCells, receipt.buildRecipe, code);
  if (receipt.outputType !== recipe.outputType || receipt.rawOutputHash !== computedRawOutputHash
    || sidecar.rawOutputHash !== computedRawOutputHash || artifact.provenance?.rawOutputHash !== computedRawOutputHash) {
    pscFail(code, `build receipt of ${receipt.artifactId} does not match its Raw tile-map hash`);
  }
  if (!plain(receipt.rawFidelity) || receipt.rawFidelity.faithful !== true) pscFail(code, `build receipt of ${receipt.artifactId} has no faithful Raw`);
  return receipt;
}

const STAMP_BUILD_KEYS = ["artifactId", "pipelineId", "stampId", "sourceBounds", "inputRecipe", "sourceTemplate", "sourceTemplateSha256", "buildSeed", "outputRule"];
const STAMP_DECLARATION_KEYS = ["artifactId", "pipelineId", "stampId", "window", "projection"];

function closed(value, keys, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) pscFail("E_PSC_BUILD", `${label} must be an object`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) pscFail("E_PSC_BUILD", `${label}.${key} is unknown`);
  for (const key of keys) if (!Object.hasOwn(value, key)) pscFail("E_PSC_BUILD", `${label}.${key} is required`);
}

// Declarative admission (no execution): the build and its stamp declaration
// agree, the recipe is finite and the output is the whole build (no crop).
export function validatePSCStampBuild(build, stamp, label = "$content.stampBuilds") {
  closed(build, STAMP_BUILD_KEYS, label);
  const recipe = pscRecipe(build.inputRecipe);
  if (build.pipelineId !== recipe.pipelineId) pscFail("E_PSC_BUILD", `${label}: recipe ${build.inputRecipe} executes ${recipe.pipelineId}, not ${build.pipelineId}`);
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(build.artifactId) || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(build.stampId)) pscFail("E_PSC_BUILD", `${label}: canonical ids required`);
  const b = build.sourceBounds;
  closed(b, ["x", "y", "width", "height"], `${label}.sourceBounds`);
  if (b.x !== 0 || b.y !== 0 || !Number.isSafeInteger(b.width) || !Number.isSafeInteger(b.height) || b.width < 5 || b.height < 5
    || b.width > recipe.maxDimension || b.height > recipe.maxDimension) pscFail("E_PSC_BUILD", `${label}: build bounds must be local 5..${recipe.maxDimension} cells`);
  if (!Number.isSafeInteger(build.buildSeed)) pscFail("E_PSC_BUILD", `${label}: buildSeed must be a safe integer`);
  if (!/^[a-f0-9]{64}$/.test(build.sourceTemplateSha256)) pscFail("E_PSC_PIN", `${label}: sourceTemplateSha256 must be a SHA-256 digest`);
  if (typeof build.outputRule !== "string" || !build.outputRule.length || build.outputRule.length > 512) pscFail("E_PSC_BUILD", `${label}: outputRule text required`);
  if (!stamp) pscFail("E_PSC_BUILD", `${label}: artifact ${build.artifactId} has no $content.stamps declaration`);
  closed(stamp, STAMP_DECLARATION_KEYS, "$content.stamps[]");
  if (stamp.pipelineId !== build.pipelineId || stamp.stampId !== build.stampId) pscFail("E_PSC_BUILD", `${label}: stamp declaration names another build`);
  if (canonicalMMESerialize(stamp.window) !== canonicalMMESerialize({ x: 0, y: 0, width: b.width, height: b.height })) {
    pscFail("E_PSC_BUILD", `${label}: a built structure stamp is the whole build output; window ${JSON.stringify(stamp.window)} would crop it`);
  }
  return recipe;
}

// ------------------------------------------------------------ layout

// One PSC room: the stamp's inner passable cells are the interior, every wall
// cell is a wall role, every boundary entrance is a typed opening. Declared
// CSC doors bind to entrances of their normal, nearest the corridor peer
// (contract-only geometry, independent of seed and geography).
export function pscStructureLayout({ structure, room, doors, bounds, anchor, artifact, sidecar, peerCentre }) {
  const entrances = validatePSCDoorSidecar(sidecar, artifact);
  const { width, height } = artifact, at = (x, y) => ({ x: anchor.x + x, y: anchor.y + y });
  if (anchor.x < bounds.x || anchor.y < bounds.y || anchor.x + width > bounds.x + bounds.width || anchor.y + height > bounds.y + bounds.height) {
    pscFail('E_CSC_ROOM', `stamp ${artifact.artifactId} does not fit its patch`);
  }
  const floorAt = (x, y) => artifact.semanticValues[artifact.cells[y][x]] === 'floor';
  const interior = [], walls = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const ring = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    if (!floorAt(x, y)) walls.push(at(x, y));
    else if (!ring) interior.push(at(x, y));
  }
  const used = new Set(), declared = [];
  for (const door of [...doors].sort((a, b) => a.id.localeCompare(b.id))) {
    if (door.widthCells !== 1) pscFail('E_CSC_DOOR', `door ${door.id}: a PSC entrance is one cell wide`);
    const horizontal = door.normal === 'north' || door.normal === 'south';
    const target = peerCentre ? (horizontal ? peerCentre.x - anchor.x : peerCentre.y - anchor.y) : ((horizontal ? width : height) - 1) / 2;
    const candidates = entrances.filter(e => e.normal === door.normal && !used.has(e.id))
      .sort((a, b) => Math.abs((horizontal ? a.x : a.y) - target) - Math.abs((horizontal ? b.x : b.y) - target) || (horizontal ? a.x - b.x : a.y - b.y));
    if (!candidates.length) pscFail('E_CSC_DOOR_IDENTITY', `door ${door.id} (${door.normal}) has no ${door.normal} entrance in the semantic sidecar of ${artifact.artifactId}`);
    const e = candidates[0], [nx, ny] = NORMALS[e.normal];
    used.add(e.id);
    declared.push({ id: door.id, roomId: room.id, normal: e.normal, widthCells: 1, entranceId: e.id,
      threshold: [at(e.x, e.y)], approach: [at(e.x + nx, e.y + ny)], inside: [at(e.x - nx, e.y - ny)] });
  }
  const auxiliary = entrances.filter(e => !used.has(e.id)).map(e => {
    const [nx, ny] = NORMALS[e.normal];
    return { entranceId: e.id, roomId: room.id, normal: e.normal, threshold: at(e.x, e.y), approach: at(e.x + nx, e.y + ny), inside: at(e.x - nx, e.y - ny) };
  });
  return Object.freeze({ structureId: structure.id, roomId: room.id, kind: structure.kind, purpose: room.purpose, patchId: structure.patchId, source: 'materializedStamp',
    artifactId: artifact.artifactId, bounds: { ...bounds }, offset: { dx: 0, dy: 0 }, anchor: { ...anchor }, interior, walls,
    doors: declared, auxiliaryEntrances: auxiliary, doorBindingPolicy: PSC_DOOR_BINDING_POLICY });
}
