import { canonicalMMESerialize, mmeSha256Hex, selectionKeySha256 } from "./mme-contract.js";
import { k1BindingForDescriptor } from "./mme-objective-contract.js";

export const MME_K1_TERMINAL_BINDING_SCHEMA = "mme-k1-terminal-binding-v1";
export const MME_K1_TERMINAL_PROJECTION_SCHEMA = "mme-k1-terminal-projection-v1";
export const MME_K1_TERMINAL_CONSUMER_ID = "mme-canonical-terminal-resolver-v1";

const BINDING_KEYS = Object.freeze([
  "schemaVersion",
  "feature",
  "selector",
  "targetTerminal",
  "entryMinimumDownstreamPathEdges",
  "requireTrueSource",
  "bankSelection",
  "maxWindowCells"
]);
const CARDINAL = Object.freeze([[0, -1], [-1, 0], [1, 0], [0, 1]]);
const plain = value => value && typeof value === "object" && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const valueHash = value => mmeSha256Hex(canonicalMMESerialize(value));
const sameBounds = (left, right) => plain(left) && plain(right)
  && left.x === right.x && left.y === right.y
  && left.width === right.width && left.height === right.height;
const inBounds = (bounds, point) => point.x >= bounds.x && point.y >= bounds.y
  && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;
const pointKey = point => `${point.x},${point.y}`;
const comparePoint = (left, right) => left.y - right.y || left.x - right.x;
const compareText = (left, right) => left < right ? -1 : left > right ? 1 : 0;

function fail(code, message, details = null) {
  const error = new TypeError(message);
  error.code = code;
  if (details) error.details = details;
  throw error;
}

export function validateK1TerminalBinding(value) {
  if (!plain(value) || Object.keys(value).length !== BINDING_KEYS.length
    || BINDING_KEYS.some(key => !Object.hasOwn(value, key))) {
    fail("E_K1_TERMINAL_BINDING", "k1TerminalBinding must contain the exact v1 field set");
  }
  if (value.schemaVersion !== MME_K1_TERMINAL_BINDING_SCHEMA
    || value.feature !== "river"
    || value.selector !== "longest-river-then-canonical-id"
    || value.targetTerminal !== "source"
    || value.entryMinimumDownstreamPathEdges !== 24
    || value.requireTrueSource !== true
    || value.bankSelection !== "nearest-cardinal-passable-then-y-x"
    || value.maxWindowCells !== 4096) {
    fail("E_K1_TERMINAL_BINDING", "k1TerminalBinding does not match the signed K1 terminal contract");
  }
  return value;
}

function normalizeBounds(value, label) {
  if (!plain(value) || !Number.isSafeInteger(value.x) || !Number.isSafeInteger(value.y)
    || !Number.isSafeInteger(value.width) || !Number.isSafeInteger(value.height)
    || value.width <= 0 || value.height <= 0) {
    fail("E_GOAL_IDENTITY", `${label} is not a canonical integer bounds object`);
  }
  return { x: value.x, y: value.y, width: value.width, height: value.height };
}

function terrainPassable(fragment, point) {
  const bounds = fragment.bounds;
  if (!inBounds(bounds, point)) return false;
  const index = (point.y - bounds.y) * bounds.width + point.x - bounds.x;
  return Boolean(fragment.floorMask?.[index])
    && !fragment.wallMask?.[index]
    && !fragment.objectCollisionMask?.[index];
}

export function canonicalRiverRecords(view, plan, preferredFeatureId = null) {
  const records = [];
  const features = view?.primaryNaturalFeatures;
  if (!plain(features)) fail("E_GOAL_IDENTITY", "canonical Gameplay view has no K1 primaryNaturalFeatures collection");
  const riverProducers = (plan?.primaryNetworks || []).filter(record => record.kind === "river");
  if (!riverProducers.length) fail("E_GOAL_CANDIDATE", "official Geography plan has no primary river producer");
  const orderedProducers = preferredFeatureId
    ? riverProducers.map((producer, index) => ({ producer, index,
      preferred: features[producer.resourceId]?.value?.riverItems?.some(river => river?.canonicalFeatureId === preferredFeatureId) === true
    })).sort((left, right) => Number(right.preferred) - Number(left.preferred) || left.index - right.index).map(row => row.producer)
    : riverProducers;
  for (const producer of orderedProducers) {
    const resourceId = producer.resourceId;
    const typed = features[resourceId];
    const payload = typed?.value;
    if (typed?.type !== "scalar-field" || payload?.fieldKind !== "primary-natural-feature-envelope") {
      fail("E_GOAL_IDENTITY", `official river producer ${resourceId} has no canonical K1 envelope`);
    }
    if (!Array.isArray(payload.riverItems)) fail("E_GOAL_IDENTITY", `canonical K1 envelope ${resourceId} has no riverItems`);
    const orderedRivers = preferredFeatureId
      ? [...payload.riverItems].sort((left, right) => Number(right?.canonicalFeatureId === preferredFeatureId)
        - Number(left?.canonicalFeatureId === preferredFeatureId))
      : payload.riverItems;
    for (const river of orderedRivers) {
      if (!plain(river) || !Array.isArray(river.points) || !river.points.length) {
        fail("E_GOAL_IDENTITY", `canonical K1 envelope ${resourceId} contains an invalid river`);
      }
      const canonicalNetworkPath = Array.isArray(payload.riverNetwork?.paths)
        ? payload.riverNetwork.paths.find(item => item?.id === river.id
          && item?.canonicalFeatureId === river.canonicalFeatureId
          && item?.canonicalFeatureHash === river.canonicalFeatureHash)
        : null;
      const envelopePartial = payload.partial === true || payload.riverNetwork?.partial === true;
      const riverPartial = river.partial === true || canonicalNetworkPath?.partial === true;
      if (riverPartial || envelopePartial) {
        const payloadBounds = normalizeBounds(payload.bounds, `canonical K1 envelope ${resourceId} bounds`);
        const sourceBounds = normalizeBounds(payload.sourceBounds || payload.bounds, `canonical K1 envelope ${resourceId} sourceBounds`);
        const requestedBounds = plain(payload.requestedBounds) ? normalizeBounds(payload.requestedBounds, "canonical K1 crop requestedBounds") : null;
        const riverSourceBounds = plain(river.sourceBounds) ? normalizeBounds(river.sourceBounds, "canonical K1 cropped river sourceBounds") : null;
        const riverRequestedBoundsValue = river.requestedBounds || canonicalNetworkPath?.requestedBounds;
        const riverRequestedBounds = plain(riverRequestedBoundsValue)
          ? normalizeBounds(riverRequestedBoundsValue, "canonical K1 crop requestedBounds") : null;
        if (envelopePartial && (!payload.partial || !payload.riverNetwork?.partial
          || !Array.isArray(payload.riverNetwork?.paths)
          || !payload.riverNetwork.paths.some(item => item?.partial === true))) {
          fail("E_GOAL_IDENTITY", `canonical K1 envelope ${resourceId} has inconsistent partial markers`);
        }
        if (!riverPartial && envelopePartial) {
          if (!canonicalNetworkPath) fail("E_GOAL_IDENTITY", `partial canonical K1 envelope ${resourceId} has no exact river-network record for ${river.id}`);
          continue;
        }
        const cropEvidenceChecks = {
          riverPartial: river.partial === true,
          networkPathPartial: canonicalNetworkPath?.partial === true,
          payloadPartial: payload.partial === true,
          networkPartial: payload.riverNetwork?.partial === true,
          cropBoundsDifferFromSourceBounds: !sameBounds(payloadBounds, sourceBounds),
          requestedBoundsMatchPayload: sameBounds(requestedBounds, payloadBounds),
          riverRequestedBoundsMatchPayload: sameBounds(riverRequestedBounds, payloadBounds),
          riverSourceBoundsMatchPayloadSourceBounds: sameBounds(riverSourceBounds, sourceBounds),
          partialIndexValid: Number.isInteger(river.partialIndex ?? canonicalNetworkPath?.partialIndex)
            && (river.partialIndex ?? canonicalNetworkPath?.partialIndex) > 0,
          partialCountValid: Number.isInteger(river.partialCount ?? canonicalNetworkPath?.partialCount)
            && (river.partialCount ?? canonicalNetworkPath?.partialCount) >= (river.partialIndex ?? canonicalNetworkPath?.partialIndex),
          networkContainsExactRiver: Boolean(canonicalNetworkPath)
        };
        const authenticCrop = Object.values(cropEvidenceChecks).every(Boolean);
        if (authenticCrop) fail("E_GOAL_PARTIAL", `canonical K1 river ${river.canonicalFeatureId ?? river.id} is an authenticated cropped producer feature`, {
          cropBounds: payloadBounds,
          sourceBounds,
          requestedBounds,
          riverId: river.id,
          canonicalFeatureId: river.canonicalFeatureId,
          canonicalFeatureHash: river.canonicalFeatureHash,
          cropEvidenceChecks
        });
        fail("E_GOAL_IDENTITY", `canonical K1 river ${river.canonicalFeatureId ?? river.id} has a partial marker without matching crop evidence`, {
          riverId: river.id,
          canonicalFeatureId: river.canonicalFeatureId,
          cropEvidenceChecks
        });
      }
      if (typeof river.canonicalFeatureId !== "string" || !river.canonicalFeatureId
        || typeof river.canonicalFeatureHash !== "string" || !river.canonicalFeatureHash
        || !plain(river.source) || !plain(river.mouth)) {
        fail("E_GOAL_IDENTITY", `canonical K1 river ${river.id ?? "<unknown>"} lacks its signed identity/source/mouth fields`);
      }
      records.push({ resourceId, payload, river });
    }
  }
  return records;
}

export function selectCanonicalRiver(records) {
  if (!records.length) fail("E_GOAL_CANDIDATE", "K1 terminal selector found zero canonical river candidates");
  // "Longest" must use the same declared K1-ARC4 geometry metric as the
  // downstream threshold. Counting sampled vertices can prefer a shorter,
  // diagonally sparse line (and then reject it at 24 even though another
  // canonical river has a valid downstream bank). ARC4 measures +1 cardinal,
  // +2 diagonal over the producer's real ordered points.
  const measured = records.map(record => ({ record, arc4Length: arc4PathWitness(record.river.points).edges }));
  const ordered = measured.sort((left, right) => right.arc4Length - left.arc4Length
    || compareText(left.record.river.canonicalFeatureId, right.record.river.canonicalFeatureId)
    || compareText(left.record.resourceId ?? '', right.record.resourceId ?? '')
  );
  const selected = ordered[0].record;
  if (ordered.slice(1).some(row => row.record.river.canonicalFeatureId === selected.river.canonicalFeatureId)) {
    fail("E_GOAL_IDENTITY", `canonical K1 identity ${selected.river.canonicalFeatureId} is ambiguous across producers`);
  }
  return selected;
}

export function canonicalWindow(source, bank, canonicalBounds, maxCells) {
  canonicalBounds = normalizeBounds(canonicalBounds, "canonical K1 bounds");
  if (!Number.isSafeInteger(canonicalBounds.x + canonicalBounds.width)
    || !Number.isSafeInteger(canonicalBounds.y + canonicalBounds.height)) {
    fail("E_GOAL_WINDOW", "canonical K1 bounds exceed safe integer coordinate limits");
  }
  if (!plain(source) || !plain(bank)
    || !Number.isSafeInteger(source.x) || !Number.isSafeInteger(source.y)
    || !Number.isSafeInteger(bank.x) || !Number.isSafeInteger(bank.y)) {
    fail("E_GOAL_WINDOW", "K1 source and bank coordinates must be safe integer cells");
  }
  if (!inBounds(canonicalBounds, source) || !inBounds(canonicalBounds, bank)) {
    fail("E_GOAL_WINDOW", "K1 source and bank must both lie inside canonical bounds");
  }
  if (!Number.isSafeInteger(maxCells) || maxCells <= 0) fail("E_GOAL_WINDOW", "K1 maxWindowCells must be a positive safe integer");
  const width = Math.min(64, canonicalBounds.width);
  const height = Math.min(64, canonicalBounds.height);
  if (width * height > maxCells) fail("E_GOAL_WINDOW", "K1 terminal window exceeds maxWindowCells");
  const constrainedStart = (a, b, origin, extent, span) => {
    const lower = Math.max(origin, Math.max(a, b) - span + 1);
    const upper = Math.min(origin + extent - span, Math.min(a, b));
    if (lower > upper) fail("E_GOAL_WINDOW", "true source and downstream bank cannot fit in one canonical K1 window");
    const preferred = Math.floor((a + b) / 2) - Math.floor(span / 2);
    return Math.min(upper, Math.max(lower, preferred));
  };
  const x = constrainedStart(source.x, bank.x, canonicalBounds.x, canonicalBounds.width, width);
  const y = constrainedStart(source.y, bank.y, canonicalBounds.y, canonicalBounds.height, height);
  const result = { x, y, width, height };
  if (!inBounds(result, source) || !inBounds(result, bank)
    || result.x < canonicalBounds.x || result.y < canonicalBounds.y
    || result.x + result.width > canonicalBounds.x + canonicalBounds.width
    || result.y + result.height > canonicalBounds.y + canonicalBounds.height
    || result.width * result.height > maxCells) {
    fail("E_GOAL_WINDOW", "computed K1 window failed its final containment or area check");
  }
  return result;
}

function landAt(payload, bounds, point) {
  if (!inBounds(bounds, point) || !payload.land) return false;
  const index = (point.y - bounds.y) * bounds.width + point.x - bounds.x;
  return payload.land[index] === 1;
}

function orthogonalPathTable(points) {
  if (!Array.isArray(points) || points.length === 0) fail("E_GOAL_IDENTITY", "canonical K1 river path must contain points");
  const seen = new Set();
  for (const [index, value] of points.entries()) {
    if (!plain(value) || !Number.isSafeInteger(value.x) || !Number.isSafeInteger(value.y)) {
      fail("E_GOAL_IDENTITY", `canonical K1 river point ${index} is not an integer cell`);
    }
    const key = pointKey(value);
    if (seen.has(key)) fail("E_GOAL_IDENTITY", `canonical K1 river repeats cell ${key}; cycles cannot increase downstream distance`);
    seen.add(key);
  }
  const distances = new Array(points.length).fill(null);
  const previous = new Array(points.length).fill(-1);
  const indexByCell = new Map(points.map((point, index) => [pointKey(point), index]));
  distances[0] = 0;
  // The producer's D8 point order defines downstream direction, while only
  // actual same-feature cardinal neighbors define witness edges. Increasing
  // indices make this graph acyclic; a diagonal never creates a virtual cell.
  for (let index = 0; index < points.length; index++) {
    if (distances[index] === null) continue;
    for (const [dx, dy] of CARDINAL) {
      const next = indexByCell.get(`${points[index].x + dx},${points[index].y + dy}`);
      if (next === undefined || next <= index) continue;
      const candidate = distances[index] + 1;
      if (distances[next] === null || candidate > distances[next]
        || (candidate === distances[next] && index < previous[next])) {
        distances[next] = candidate;
        previous[next] = index;
      }
    }
  }
  const at = index => {
    if (!Number.isInteger(index) || index < 0 || index >= points.length) fail("E_GOAL_IDENTITY", "canonical K1 river witness index is invalid");
    if (distances[index] === null) return null;
    const indexes = [];
    for (let current = index; current >= 0; current = previous[current]) {
      indexes.push(current);
      if (current === 0) break;
    }
    if (indexes.at(-1) !== 0) return null;
    indexes.reverse();
    return {
      edges: distances[index],
      pointIndexes: indexes,
      points: indexes.map(pointIndex => ({ x: points[pointIndex].x, y: points[pointIndex].y }))
    };
  };
  return { distances, at };
}

export function orthogonalPathWitness(points, endIndex = points.length - 1) {
  return orthogonalPathTable(points).at(endIndex);
}

export function orthogonalPathWitnesses(points) {
  const table = orthogonalPathTable(points);
  return points.map((_, index) => table.at(index));
}

// K1-D1 amendment v1.1: distance along genuine, ordered D8 Producer points.
// These units never assert a physical cardinal path or insert intermediate cells.
function arc4PathTable(points) {
  if (!Array.isArray(points) || !points.length || points.length > 4096) {
    fail("E_GOAL_IDENTITY", "K1 ARC4 requires a bounded genuine Producer point sequence");
  }
  const seen = new Set();
  let units = 0;
  const distances = points.map((point, index) => {
    if (!plain(point) || !Number.isSafeInteger(point.x) || !Number.isSafeInteger(point.y)
      || seen.has(pointKey(point))) fail("E_GOAL_IDENTITY", "K1 ARC4 points must be distinct safe integer cells");
    seen.add(pointKey(point));
    if (index) {
      const dx = Math.abs(point.x - points[index - 1].x);
      const dy = Math.abs(point.y - points[index - 1].y);
      if (dx > 1 || dy > 1 || dx + dy === 0) fail("E_GOAL_IDENTITY", "K1 ARC4 requires actual unit D8 links");
      units += dx + dy;
    }
    return units;
  });
  return { distances, at: index => ({ metric: "K1-ARC4", edges: distances[index],
    pointIndexes: Array.from({ length: index + 1 }, (_, i) => i),
    points: points.slice(0, index + 1).map(p => ({ x: p.x, y: p.y })) }) };
}

export function arc4PathWitness(points, endIndex = points.length - 1) {
  const table = arc4PathTable(points);
  if (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= points.length) fail("E_GOAL_IDENTITY", "invalid K1 ARC4 endpoint");
  return table.at(endIndex);
}

export function downstreamBankCandidate(selected, fragment, canonicalBounds, minEdges) {
  const { river, payload } = selected;
  const points = river.points;
  if (!samePoint(points[0], river.source)) {
    fail("E_GOAL_SOURCE", `canonical K1 river ${river.canonicalFeatureId} does not begin at its true source`);
  }
  if (!landAt(payload, normalizeBounds(payload.bounds, "K1 envelope bounds"), river.source)) {
    fail("E_GOAL_SOURCE", `canonical K1 source ${pointKey(river.source)} is not in canonical land`);
  }
  const pathTable = arc4PathTable(points);
  const riverCells = new Set(points.map(pointKey));
  for (let index = 0; index < points.length; index++) {
    const pathEdges = pathTable.distances[index];
    if (pathEdges < minEdges) continue;
    const entry = points[index];
    if (!inBounds(fragment.bounds, entry)) continue;
    for (const [dx, dy] of CARDINAL) {
      const bank = { x: entry.x + dx, y: entry.y + dy };
      if (!inBounds(fragment.bounds, bank) || riverCells.has(pointKey(bank))) continue;
      if (!landAt(payload, normalizeBounds(payload.bounds, "K1 envelope bounds"), bank)) continue;
      if (!terrainPassable(fragment, bank)) continue;
      // Strictly increasing ARC4 distances and CARDINAL's y/x ordering make
      // this the first eligible real Entry/Bank. No later candidate sort,
      // alternate river or preferred Bank can supersede it.
      return { entry: { x: entry.x, y: entry.y }, bank, pathEdges, pointIndex: index, pathWitness: pathTable.at(index) };
    }
  }
  {
    let maximumIndex = 0;
    for (let index = 1; index < pathTable.distances.length; index++) {
      if ((pathTable.distances[index] ?? -1) > (pathTable.distances[maximumIndex] ?? -1)) maximumIndex = index;
    }
    const legacyD8ManhattanDistance = points.slice(1).reduce((sum, point, index) => (
      sum + Math.abs(point.x - points[index].x) + Math.abs(point.y - points[index].y)
    ), 0);
    fail("E_GOAL_CANDIDATE", `canonical river ${river.canonicalFeatureId} has no real passable downstream bank at ${minEdges}+ K1-ARC4 units`, {
    canonicalFeatureId: river.canonicalFeatureId,
    canonicalFeatureHash: river.canonicalFeatureHash,
    canonicalPointCount: points.length,
    availableDownstreamPathEdges: Math.max(0, ...pathTable.distances.filter(Number.isInteger)),
    maximumPathPointIndex: maximumIndex,
    maximumPathWitness: pathTable.at(maximumIndex),
    legacyD8ManhattanDistance,
    requiredDownstreamPathEdges: minEdges,
    candidateCount: 0
  });
  }
}

function samePoint(left, right) {
  return plain(left) && plain(right) && left.x === right.x && left.y === right.y;
}

export function assertSameOfficialMMEProfileExecution({ descriptor, artifact, selectionPlan, result }) {
  const executedProfile = result?.mmeAdmittedProfile || result?.mmeProfile;
  const executedDescriptor = executedProfile?.artifact?.descriptor;
  const expectedDescriptorSha256 = artifact?.provenance?.compiledDescriptorSha256 ?? null;
  const observedDescriptorSha256 = executedProfile?.artifact?.provenance?.compiledDescriptorSha256 ?? null;
  const selectionPlanMatches = plain(selectionPlan) && plain(executedProfile?.selectionPlan)
    && canonicalMMESerialize(executedProfile.selectionPlan) === canonicalMMESerialize(selectionPlan);
  const descriptorMatches = plain(executedDescriptor)
    && canonicalMMESerialize(executedDescriptor) === canonicalMMESerialize(descriptor);
  if (!plain(executedProfile?.artifact) || !descriptorMatches
    || observedDescriptorSha256 !== expectedDescriptorSha256 || !selectionPlanMatches) {
    fail("E_GOAL_IDENTITY", "official Gameplay did not consume the same compiled MME Profile, descriptor, package, seed, and selection plan as the K1 resolver", {
      requirement: "SAME_OFFICIAL_MME_PROFILE_EXECUTION",
      hostProfilePresent: Boolean(executedProfile),
      descriptorMatches,
      descriptorSha256Matches: observedDescriptorSha256 === expectedDescriptorSha256,
      packageIdMatches: executedDescriptor?.packageId === descriptor?.packageId,
      geographyRefMatches: executedDescriptor?.worldGeographyRef === descriptor?.worldGeographyRef,
      geographyDefinitionHashMatches: executedDescriptor?.provenance?.worldGeographyDefinitionHash
        === descriptor?.provenance?.worldGeographyDefinitionHash,
      selectionPlanMatches,
      seedMatches: executedProfile?.selectionPlan?.seed === selectionPlan?.seed,
      expectedDescriptorSha256,
      observedDescriptorSha256,
      expectedSelectionKey: selectionPlan?.selectionKey ?? null,
      observedSelectionKey: executedProfile?.selectionPlan?.selectionKey ?? null
    });
  }
  return true;
}

export function verifyFinalTerrainWitness({ window, bank, fragment }) {
  if (!plain(fragment) || !sameBounds(window, fragment.bounds) || !terrainPassable(fragment, bank)) {
    fail("E_GOAL_WINDOW", "K1 terminal bank does not survive the final Gameplay terrain/window");
  }
  return true;
}

function canonicalResultContext({ binding, descriptor, selectionPlan, result, runtime, artifact, expectedSeed, projectionOverride = null }) {
  validateK1TerminalBinding(binding);
  if (!plain(descriptor) || descriptor.schemaVersion !== "mme-compiled-world-v2"
    || !k1BindingForDescriptor(descriptor)
    || canonicalMMESerialize(k1BindingForDescriptor(descriptor)) !== canonicalMMESerialize(binding)) {
    fail("E_GOAL_IDENTITY", "runtime K1 binding does not match the strict compiled descriptor");
  }
  const descriptorHash = valueHash(descriptor);
  if (!plain(selectionPlan) || selectionPlan.seed !== (Number(expectedSeed) >>> 0)
    || !plain(selectionPlan.bounds) || selectionPlan.logicalWorldId !== descriptor.logicalWorldId
    || selectionPlan.worldGeographyRef !== descriptor.worldGeographyRef
    || selectionPlan.worldGeographyDefinitionHash !== descriptor.provenance?.worldGeographyDefinitionHash
    || selectionKeySha256(selectionPlan) !== selectionPlan.selectionKey) {
    fail("E_GOAL_IDENTITY", "K1 selection plan does not preserve the compiled descriptor seed/window");
  }
  if (!result?.world?.fragment || !result?.geographyPlan || !result?.geographyBackend
    || typeof result.geographyBackend.get !== "function") {
    fail("E_GOAL_IDENTITY", "K1 consumer requires an actual WorldGen 4.5 Gameplay result and canonical Geography backend");
  }
  if (!runtime || !artifact || artifact.descriptor !== descriptor
    || artifact.provenance?.compiledDescriptorSha256 !== descriptorHash
    || runtime.resource("worldGeography", descriptor.worldGeographyRef) !== result.definition
    || artifact.resolved?.worldGeography !== result.definition) {
    fail("E_GOAL_IDENTITY", "actual Gameplay resource does not match the official compiled Category artifact");
  }
  const catalogEntry = runtime.gameplayGenerationCatalog().find(entry => entry.sourceSystem === "worldgen45"
    && entry.resourceKind === "worldGeography" && entry.resourceId === descriptor.worldGeographyRef);
  if (!catalogEntry || catalogEntry.definitionHash !== descriptor.provenance.worldGeographyDefinitionHash) {
    fail("E_GOAL_IDENTITY", "actual Gameplay Geography definition hash differs from the compiled Category descriptor");
  }
  const plan = result.geographyPlan;
  const canonicalBounds = normalizeBounds(plan.canonicalBounds, "Gameplay canonicalBounds");
  const fragmentBounds = normalizeBounds(result.world.fragment.bounds, "final Gameplay terrain bounds");
  const requestedBounds = normalizeBounds(result.geographyAttempt?.requestedBounds, "Gameplay requestedBounds");
  const selectionBounds = normalizeBounds(selectionPlan.bounds, "MME selectionPlan.bounds");
  if (!sameBounds(fragmentBounds, requestedBounds) || !sameBounds(fragmentBounds, selectionBounds)
    || fragmentBounds.width * fragmentBounds.height > binding.maxWindowCells) {
    fail("E_GOAL_WINDOW", "K1 selection, Gameplay terrain, and descriptor window differ or exceed 4096 cells");
  }
  if (!Number.isInteger(result.geographyAttempt?.playerSeed)
    || (result.geographyAttempt.playerSeed >>> 0) !== (selectionPlan.seed >>> 0)
    || !Number.isInteger(result.geographyAttempt?.generationSeed)) {
    fail("E_GOAL_IDENTITY", "K1 runtime seed identity does not match the actual Gameplay attempt");
  }
  let canonicalView;
  try {
    canonicalView = result.geographyBackend.get(canonicalBounds);
  } catch (error) {
    fail("E_GOAL_IDENTITY", `canonical K1 Geography view could not be read: ${error?.message || error}`);
  }
  const records = canonicalRiverRecords(canonicalView, plan, projectionOverride?.canonicalFeatureId ?? null);
  const selected = selectCanonicalRiver(records);
  const envelopeBounds = normalizeBounds(selected.payload.bounds, "canonical K1 envelope bounds");
  const sourceBounds = normalizeBounds(selected.river.sourceBounds, "canonical river sourceBounds");
  if (!sameBounds(envelopeBounds, canonicalBounds) || !sameBounds(sourceBounds, canonicalBounds)
    || !sameBounds(selected.payload.provenance?.canonicalBounds, canonicalBounds)) {
    fail("E_GOAL_IDENTITY", `canonical river ${selected.river.canonicalFeatureId} bounds do not match its producer scope`);
  }
  if (selected.river.canonicalFeatureHash !== selected.payload.featureHashes?.river) {
    fail("E_GOAL_IDENTITY", `canonical river ${selected.river.canonicalFeatureId} hash is not the official producer river hash`);
  }
  if ((selected.payload.provenance?.worldSeed >>> 0) !== (result.geographyAttempt.generationSeed >>> 0)
    || (plan.worldSeed >>> 0) !== (result.geographyAttempt.generationSeed >>> 0)) {
    fail("E_GOAL_IDENTITY", "canonical K1 producer root seed differs from the actual Gameplay generation seed");
  }
  if (selected.river.points.some(point => !inBounds(canonicalBounds, point))) {
    fail("E_GOAL_IDENTITY", `canonical K1 river ${selected.river.canonicalFeatureId} contains points outside its canonical producer bounds`);
  }
  if (!inBounds(canonicalBounds, selected.river.source)
    || !inBounds(canonicalBounds, selected.river.mouth)) {
    fail("E_GOAL_IDENTITY", "canonical K1 source or mouth falls outside the producer bounds");
  }
  const candidate = downstreamBankCandidate(selected, result.world.fragment, canonicalBounds, binding.entryMinimumDownstreamPathEdges);
  const computedWindow = canonicalWindow(selected.river.source, candidate.bank, canonicalBounds, binding.maxWindowCells);
  if (!sameBounds(fragmentBounds, computedWindow)) {
    fail("E_GOAL_WINDOW", "actual Gameplay window is not the canonical source/bank-centered K1 window");
  }
  assertSameOfficialMMEProfileExecution({ descriptor, artifact, selectionPlan, result });
  return {
    binding,
    descriptor,
    descriptorHash,
    selectionPlan,
    result,
    canonicalBounds,
    fragmentBounds,
    selected,
    records,
    candidate,
    rootSeed: selected.payload.provenance.worldSeed >>> 0
  };
}

function projectionFromContext(context) {
  const { selected, candidate } = context;
  return {
    schemaVersion: MME_K1_TERMINAL_PROJECTION_SCHEMA,
    canonicalFeatureId: selected.river.canonicalFeatureId,
    canonicalFeatureHash: selected.river.canonicalFeatureHash,
    sourceBounds: { ...selected.river.sourceBounds },
    partial: selected.river.partial === true,
    rootSeed: context.rootSeed,
    selectionSeed: context.selectionPlan.seed >>> 0,
    source: { ...selected.river.source },
    mouth: { ...selected.river.mouth },
    entry: { ...candidate.entry },
    bank: { ...candidate.bank },
    downstreamPathEdges: candidate.pathEdges,
    window: { ...context.fragmentBounds },
    logicalWorldId: context.descriptor.logicalWorldId,
    descriptorSha256: context.descriptorHash,
    selectionKey: context.selectionPlan.selectionKey
  };
}

function verifyProjection(context, projection) {
  const { binding, selected, candidate } = context;
  if (!plain(projection) || projection.schemaVersion !== MME_K1_TERMINAL_PROJECTION_SCHEMA) {
    fail("E_GOAL_IDENTITY", "K1 terminal projection has an invalid schema");
  }
  if (projection.partial === true || selected.river.partial === true) {
    fail("E_GOAL_PARTIAL", "K1 terminal projection came from a clipped/partial river");
  }
  const projectedRecord = context.records.find(record => record.river.canonicalFeatureId === projection.canonicalFeatureId);
  if (!projectedRecord || projection.canonicalFeatureId !== selected.river.canonicalFeatureId
    || projection.canonicalFeatureHash !== selected.river.canonicalFeatureHash
    || !sameBounds(projection.sourceBounds, context.canonicalBounds)
    || (projection.rootSeed >>> 0) !== context.rootSeed
    || projection.logicalWorldId !== context.descriptor.logicalWorldId
    || projection.descriptorSha256 !== context.descriptorHash
    || projection.selectionKey !== context.selectionPlan.selectionKey) {
    fail("E_GOAL_IDENTITY", "K1 terminal projection lost the selected canonical river/descriptor/seed identity");
  }
  if (!samePoint(projection.source, selected.river.source)
    || !samePoint(projection.mouth, selected.river.mouth)) {
    fail("E_GOAL_SOURCE", "K1 terminal projection source/mouth differs from the canonical producer");
  }
  if (!samePoint(projection.entry, candidate.entry)
    || !samePoint(projection.bank, candidate.bank)
    || projection.downstreamPathEdges !== candidate.pathEdges
    || projection.downstreamPathEdges < binding.entryMinimumDownstreamPathEdges) {
    fail("E_GOAL_BANK", "K1 entry/bank is not the first canonical downstream passable bank");
  }
  verifyFinalTerrainWitness({ window: projection.window, bank: projection.bank, fragment: context.result.world.fragment });
  return projection;
}

/**
 * Consume the signed K1 binding from a real Gameplay result. The caller must
 * pass the actual compiled descriptor, B1 selection plan, and WorldGen 4.5
 * Gameplay return value; this adapter never synthesizes geography or terrain.
 * `projectionOverride` is reserved for deterministic post-write negative tests.
 */
export function consumeMMEK1TerminalBinding({ binding, descriptor, selectionPlan, result, runtime, artifact, expectedSeed, projectionOverride = null }) {
  if (projectionOverride?.partial === true) {
    fail("E_GOAL_PARTIAL", "K1 terminal projection partial flag is not accepted as producer crop evidence");
  }
  const context = canonicalResultContext({ binding, descriptor, selectionPlan, result, runtime, artifact, expectedSeed, projectionOverride });
  const projection = verifyProjection(context, projectionOverride || projectionFromContext(context));
  return Object.freeze({
    consumerId: MME_K1_TERMINAL_CONSUMER_ID,
    bindingId: descriptor.bindings.k1TerminalBinding ? "k1TerminalBinding" : "goalBinding",
    status: "CONSUMED",
    descriptorSha256: context.descriptorHash,
    selectionKey: selectionPlan.selectionKey,
    canonicalFeatureId: context.selected.river.canonicalFeatureId,
    canonicalFeatureHash: context.selected.river.canonicalFeatureHash,
    sourceBounds: Object.freeze({ ...context.selected.river.sourceBounds }),
    partial: false,
    rootSeed: context.rootSeed,
    source: Object.freeze({ ...context.selected.river.source }),
    mouth: Object.freeze({ ...context.selected.river.mouth }),
    entry: Object.freeze({ ...projection.entry }),
    bank: Object.freeze({ ...projection.bank }),
    downstreamPathEdges: projection.downstreamPathEdges,
    arc4PathWitness: Object.freeze({
      metric: "K1-ARC4",
      edges: context.candidate.pathWitness.edges,
      pointIndexes: Object.freeze([...context.candidate.pathWitness.pointIndexes]),
      points: Object.freeze(context.candidate.pathWitness.points.map(point => Object.freeze({ ...point }))),
      sha256: valueHash(context.candidate.pathWitness.points)
    }),
    window: Object.freeze({ ...context.fragmentBounds }),
    projection: Object.freeze(structuredClone(projection))
  });
}

export function k1TerminalProjectionSha256(value) {
  return valueHash(value);
}
