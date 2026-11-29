// WG45-PGI — explicit Pipeline gameplay projection contract.
//
// Before WG45-PGI a Pipeline reached gameplay only when one of its tile-map
// outputs ended in a kernel declared raw=true and playable=true (the maze
// kernels).  Its tile values were read through the converter ABI "value > 0 is
// floor".  Field, cave, network and room Pipelines end in binary-mask or
// non-playable tile-map outputs and had no gameplay route.
//
// A Pipeline may now declare `gameplayProjection`: one named output, its exact
// typed kind and a complete value → collision-role table.  Only such an
// explicit, validated policy gives a non-playable output gameplay meaning.  The
// projection turns the typed output into the same floor/wall raster that the
// existing converter (fragmentFromRaster → MapFragment → Gate U semantic
// projection) already consumes, so no second fragment system exists.
//
// Nothing is implied: a binary-mask or tile-map output without this policy is
// still not playable, an output value missing from the table rejects the
// whole patch, and the policy is part of the Pipeline definition, so it is
// covered by the definition hash and provenance.

export const WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION = "worldgen45-pipeline-gameplay-projection-v1";
export const WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS = Object.freeze(["binary-mask", "tile-map"]);
export const WORLDGEN45_PIPELINE_GAMEPLAY_ROLES = Object.freeze(["floor", "wall"]);
export const WORLDGEN45_PIPELINE_GAMEPLAY_BOUNDS_AUTHORITIES = Object.freeze(["execution-bounds"]);
export const WORLDGEN45_PIPELINE_GAMEPLAY_MATERIAL_BINDINGS = Object.freeze(["host-semantic-projection"]);
export const WORLDGEN45_PIPELINE_GAMEPLAY_MAX_TILE_VALUES = 16;
const TILE_VALUE_MIN = -128;
const TILE_VALUE_MAX = 255;
const POLICY_KEYS = Object.freeze(["version", "output", "kind", "values", "boundsAuthority", "materialBinding"]);
const ROLE_RASTER = Object.freeze({ floor: 1, wall: 0 });

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(message, path) {
  throw new TypeError(`${path}: ${message}`);
}

function enumValue(value, allowed, path) {
  if (!allowed.includes(value)) fail(`must be one of ${allowed.join(", ")}`, path);
  return value;
}

function tileKey(key, path) {
  if (!/^-?(0|[1-9][0-9]{0,2})$/.test(key)) fail(`value key "${key}" must be a canonical integer`, path);
  const value = Number(key);
  if (value < TILE_VALUE_MIN || value > TILE_VALUE_MAX) fail(`value key ${key} is outside ${TILE_VALUE_MIN}..${TILE_VALUE_MAX}`, path);
  return value;
}

// Static shape check (MOD3 validation and the compiler both use it).  Output
// existence and type agreement need the compiled graph and are checked in
// resolvePipelineGameplayEndpoint.
export function normalizePipelineGameplayProjection(policy, path = "$algorithmPipeline.gameplayProjection") {
  if (!isPlainObject(policy)) fail("must be an object", path);
  for (const key of Object.keys(policy)) if (!POLICY_KEYS.includes(key)) fail(`unsupported field ${key}`, `${path}.${key}`);
  for (const key of POLICY_KEYS) if (!Object.hasOwn(policy, key)) fail("is required", `${path}.${key}`);
  enumValue(policy.version, [WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION], `${path}.version`);
  if (typeof policy.output !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(policy.output)) fail("must be a pipeline output name", `${path}.output`);
  const kind = enumValue(policy.kind, WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS, `${path}.kind`);
  enumValue(policy.boundsAuthority, WORLDGEN45_PIPELINE_GAMEPLAY_BOUNDS_AUTHORITIES, `${path}.boundsAuthority`);
  enumValue(policy.materialBinding, WORLDGEN45_PIPELINE_GAMEPLAY_MATERIAL_BINDINGS, `${path}.materialBinding`);
  if (!isPlainObject(policy.values)) fail("must be an object mapping every output value to a role", `${path}.values`);
  const entries = Object.entries(policy.values);
  if (entries.length < 2 || entries.length > WORLDGEN45_PIPELINE_GAMEPLAY_MAX_TILE_VALUES) {
    fail(`must map 2..${WORLDGEN45_PIPELINE_GAMEPLAY_MAX_TILE_VALUES} values`, `${path}.values`);
  }
  const values = entries.map(([key, role]) => [tileKey(key, `${path}.values`), enumValue(role, WORLDGEN45_PIPELINE_GAMEPLAY_ROLES, `${path}.values.${key}`)])
    .sort(([left], [right]) => left - right);
  if (kind === "binary-mask" && (values.length !== 2 || values[0][0] !== 0 || values[1][0] !== 1)) {
    fail("binary-mask projection must map exactly the values 0 and 1", `${path}.values`);
  }
  const roles = new Set(values.map(([, role]) => role));
  for (const role of WORLDGEN45_PIPELINE_GAMEPLAY_ROLES) if (!roles.has(role)) fail(`must assign at least one value to ${role}`, `${path}.values`);
  return Object.freeze({
    version: policy.version,
    output: policy.output,
    kind,
    values: Object.freeze(Object.fromEntries(values.map(([value, role]) => [String(value), role]))),
    boundsAuthority: policy.boundsAuthority,
    materialBinding: policy.materialBinding
  });
}

function legacyPlayableEndpoint(compiled) {
  for (const [outputName, output] of Object.entries(compiled?.outputs || {}).sort(([left], [right]) => left.localeCompare(right))) {
    if (output.port?.type !== "tile-map") continue;
    const node = compiled.nodes.find(candidate => candidate.id === output.endpoint?.node);
    if (node?.kind === "kernel" && node.definition?.raw === true && node.definition?.playable === true) {
      return Object.freeze({ outputName, node, projection: null });
    }
  }
  return null;
}

// The single endpoint rule for every gameplay consumer (Gate W catalog,
// gameplay execution, MME B1 compiler and MME B2 local sources).
//
//   * gameplayProjection declared → that output, validated against the graph;
//     any disagreement throws (fail closed, never falls back to the legacy rule).
//   * no policy → the unchanged pre-PGI rule (playable tile-map kernel).
//   * neither → null (not playable).
export function resolvePipelineGameplayEndpoint(definition, compiled, path = "$algorithmPipeline.gameplayProjection") {
  if (definition?.gameplayProjection === undefined || definition?.gameplayProjection === null) {
    return legacyPlayableEndpoint(compiled);
  }
  const projection = normalizePipelineGameplayProjection(definition.gameplayProjection, path);
  const output = compiled?.outputs?.[projection.output];
  if (!output) fail(`names an output the Pipeline does not have: ${projection.output}`, `${path}.output`);
  if (output.port?.type !== projection.kind) fail(`kind ${projection.kind} does not match output type ${output.port?.type}`, `${path}.kind`);
  const node = compiled.nodes.find(candidate => candidate.id === output.endpoint?.node);
  if (!node) fail("output endpoint node is missing", `${path}.output`);
  return Object.freeze({ outputName: projection.output, node, projection });
}

// Projects one executed typed output to the floor/wall raster the existing
// converter consumes (1 = floor, 0 = wall).  Every cell value must be in the
// policy table; bounds must equal the execution bounds exactly.
export function projectPipelineGameplayOutput(projection, output, executionBounds, path = "$algorithmPipeline.gameplayProjection") {
  if (!projection) throw new TypeError(`${path}: projection policy is required`);
  if (!isPlainObject(output) || output.type !== projection.kind || !isPlainObject(output.value)) {
    fail(`output must be a ${projection.kind} typed value`, path);
  }
  const payload = output.value;
  const bounds = payload.bounds;
  if (!isPlainObject(bounds) || ["x", "y", "width", "height"].some(key => bounds[key] !== executionBounds[key])) {
    fail("output bounds must equal the execution bounds (boundsAuthority execution-bounds)", path);
  }
  const width = payload.width ?? bounds.width;
  const height = payload.height ?? bounds.height;
  if (width !== bounds.width || height !== bounds.height) fail("output width/height must equal its bounds", path);
  const data = payload.data;
  if (!data || typeof data.length !== "number" || data.length !== width * height) fail("output data length must equal its bounds", path);
  const table = new Map(Object.entries(projection.values).map(([value, role]) => [Number(value), ROLE_RASTER[role]]));
  const raster = new Uint8Array(data.length);
  const counts = { floor: 0, wall: 0 };
  for (let index = 0; index < data.length; index++) {
    const value = Number(data[index]);
    const mapped = table.get(value);
    if (mapped === undefined) fail(`output value ${String(data[index])} at cell ${index} has no projection role`, path);
    raster[index] = mapped;
    counts[mapped ? "floor" : "wall"]++;
  }
  return Object.freeze({
    raster: Object.freeze({ bounds: Object.freeze({ x: bounds.x, y: bounds.y, width, height }), width, height, data: raster }),
    evidence: Object.freeze({
      version: projection.version,
      output: projection.output,
      kind: projection.kind,
      floorCells: counts.floor,
      wallCells: counts.wall
    })
  });
}
