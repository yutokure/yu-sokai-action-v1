import { LANDMARK_V2, validateLandmarksV2, placeLandmarksV2, finalizeLandmarksV2 } from "./mme-landmark-v2.js";
import { MME_LANDMARK_APPROACH_MINIMUM_ROUTE_EDGES } from "./mme-objective-contract.js";
export const MME_LANDMARK_POLICY_VERSION = "mme-landmark-policy-v1";
export const MME_EXPLORATION_PROFILE_VERSION = "mme-exploration-profile-v1";
export const MME_DEPTH_PROFILE_VERSION = "mme-depth-profile-v1";
export const MME_LANDMARK_EVIDENCE_VERSION = "mme-landmark-route-evidence-v1";

const CARDINAL = Object.freeze([
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 0, y: -1 })
]);
const WALKABLE = (fragment, index) => fragment.floorMask[index] === 1
  && fragment.wallMask[index] === 0
  && fragment.objectCollisionMask[index] === 0;
const LANDMARK_OBJECT = Object.freeze({
  primary: "core:obstacle-standing-stone",
  secondary: "core:obstacle-stone-lantern",
  minor: "core:obstacle-standing-stone"
});

function fail(path, message) {
  throw new TypeError(`${path}: ${message}`);
}

function exactKeys(value, expected, path) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(path, "plain object required");
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index])) {
    fail(path, "unknown or missing fields");
  }
}

function stableId(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9._:-]{0,159}$/.test(value);
}

function assertInteger(value, minimum, maximum, path) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) fail(path, "integer is outside the supported range");
}

function validateLandmarkPolicy(policy, spatialIntent) {
  if (policy?.schemaVersion === LANDMARK_V2) {
    validateLandmarksV2(policy, spatialIntent);
    return validateLandmarkPolicy({ schemaVersion: MME_LANDMARK_POLICY_VERSION, landmarks: policy.landmarks.map(({asset, constraints, ...row}) => ({...row, candidatePolicy: "seeded-reachable"})) });
  }
  exactKeys(policy, ["schemaVersion", "landmarks"], "$mme.landmarkPolicy");
  if (policy.schemaVersion !== MME_LANDMARK_POLICY_VERSION) fail("$mme.landmarkPolicy.schemaVersion", "unsupported version");
  if (!Array.isArray(policy.landmarks) || policy.landmarks.length < 1 || policy.landmarks.length > 72) {
    fail("$mme.landmarkPolicy.landmarks", "one to 72 landmarks required");
  }
  const ids = new Set();
  const evidenceIds = new Set();
  const primary = [];
  for (const [index, landmark] of policy.landmarks.entries()) {
    const path = `$mme.landmarkPolicy.landmarks[${index}]`;
    exactKeys(landmark, [
      "id", "class", "requiredness", "candidatePolicy", "placementPolicy", "approachCellRule",
      "collisionExclusion", "minimumRouteRelation", "evidenceIdentity"
    ], path);
    if (!stableId(landmark.id) || ids.has(landmark.id)) fail(`${path}.id`, "stable unique landmark ID required");
    if (!stableId(landmark.evidenceIdentity) || evidenceIds.has(landmark.evidenceIdentity)) {
      fail(`${path}.evidenceIdentity`, "stable unique evidence identity required");
    }
    ids.add(landmark.id);
    evidenceIds.add(landmark.evidenceIdentity);
    if (!["primary", "secondary", "minor"].includes(landmark.class)) fail(`${path}.class`, "unsupported landmark class");
    if (!["required", "optional"].includes(landmark.requiredness)) fail(`${path}.requiredness`, "required or optional is required");
    if (landmark.class === "primary") {
      primary.push(landmark);
      if (landmark.requiredness !== "required") fail(`${path}.requiredness`, "primary landmark must be required");
    }
    if (!["nearest-reachable", "seeded-reachable", "route-adjacent-reachable"].includes(landmark.candidatePolicy)) {
      fail(`${path}.candidatePolicy`, "unsupported candidate policy");
    }
    if (landmark.placementPolicy !== "passable-object-marker") fail(`${path}.placementPolicy`, "unsupported placement policy");
    if (landmark.approachCellRule !== "cardinal-adjacent-walkable") fail(`${path}.approachCellRule`, "unsupported approach cell rule");
    if (!["spawn-reachable", "approach-on-protected-route", "landmark-adjacent-to-protected-route", "same-spawn-reachable-component"]
      .includes(landmark.minimumRouteRelation)) {
      fail(`${path}.minimumRouteRelation`, "unsupported minimum route relation");
    }
    exactKeys(landmark.collisionExclusion, ["protectedRoute", "blockingObjects", "existingLandmarks", "semanticOwners"], `${path}.collisionExclusion`);
    if (landmark.collisionExclusion.protectedRoute !== true
      || landmark.collisionExclusion.blockingObjects !== true
      || landmark.collisionExclusion.existingLandmarks !== true
      || !Array.isArray(landmark.collisionExclusion.semanticOwners)
      || landmark.collisionExclusion.semanticOwners.length !== 2
      || new Set(landmark.collisionExclusion.semanticOwners).size !== 2
      || !landmark.collisionExclusion.semanticOwners.includes("K1")
      || !landmark.collisionExclusion.semanticOwners.includes("K2")) {
      fail(`${path}.collisionExclusion`, "protected routes, blocking objects, existing landmarks, and both K1/K2 owners must be excluded");
    }
  }
  if (primary.length !== 1) fail("$mme.landmarkPolicy.landmarks", "exactly one required primary landmark is required");
  return ids;
}

function validateExplorationProfile(profile, landmarkIds, policy) {
  exactKeys(profile, ["schemaVersion", "profileId", "archetypeId", "routeRequirements", "requiredLandmarkIds"], "$mme.explorationProfile");
  if (profile.schemaVersion !== MME_EXPLORATION_PROFILE_VERSION) fail("$mme.explorationProfile.schemaVersion", "unsupported version");
  if (!stableId(profile.profileId) || !stableId(profile.archetypeId)) fail("$mme.explorationProfile", "stable profile and archetype IDs required");
  exactKeys(profile.routeRequirements, [
    "minimumReachableProtectedRouteCells", "minimumProtectedRouteComponents", "minimumProtectedRouteBranchPoints"
  ], "$mme.explorationProfile.routeRequirements");
  for (const [key, value] of Object.entries(profile.routeRequirements)) {
    assertInteger(value, 0, 16384, `$mme.explorationProfile.routeRequirements.${key}`);
  }
  if (!Array.isArray(profile.requiredLandmarkIds) || profile.requiredLandmarkIds.length < 1 || profile.requiredLandmarkIds.length > 72) {
    fail("$mme.explorationProfile.requiredLandmarkIds", "one to 72 stable IDs required");
  }
  const required = new Set(profile.requiredLandmarkIds);
  if (required.size !== profile.requiredLandmarkIds.length) fail("$mme.explorationProfile.requiredLandmarkIds", "duplicate ID");
  for (const id of required) if (!landmarkIds.has(id)) fail("$mme.explorationProfile.requiredLandmarkIds", `unknown landmark ${id}`);
  const policyRequired = new Set(policy.landmarks.filter(row => row.requiredness === "required").map(row => row.id));
  if (required.size !== policyRequired.size || [...required].some(id => !policyRequired.has(id))) {
    fail("$mme.explorationProfile.requiredLandmarkIds", "must exactly match landmarks authored as required");
  }
  return required;
}

function validateDepthProfile(profile, landmarkIds) {
  exactKeys(profile, ["schemaVersion", "profileId", "modelId", "floorProgression", "b4Metadata"], "$mme.depthProfile");
  if (profile.schemaVersion !== MME_DEPTH_PROFILE_VERSION) fail("$mme.depthProfile.schemaVersion", "unsupported version");
  if (!stableId(profile.profileId) || !stableId(profile.modelId)) fail("$mme.depthProfile", "stable profile and model IDs required");
  if (!Array.isArray(profile.floorProgression) || profile.floorProgression.length < 1 || profile.floorProgression.length > 16) {
    fail("$mme.depthProfile.floorProgression", "one to 16 ordered floor requirements required");
  }
  for (const [index, step] of profile.floorProgression.entries()) {
    const path = `$mme.depthProfile.floorProgression[${index}]`;
    exactKeys(step, ["floorIndex", "routeMilestoneId", "requiredLandmarkIds"], path);
    if (step.floorIndex !== index + 1) fail(`${path}.floorIndex`, "floor progression must be contiguous and one-based");
    if (!stableId(step.routeMilestoneId)) fail(`${path}.routeMilestoneId`, "stable route milestone ID required");
    if (!Array.isArray(step.requiredLandmarkIds) || new Set(step.requiredLandmarkIds).size !== step.requiredLandmarkIds.length) {
      fail(`${path}.requiredLandmarkIds`, "unique landmark IDs required");
    }
    for (const id of step.requiredLandmarkIds) if (!landmarkIds.has(id)) fail(`${path}.requiredLandmarkIds`, `unknown landmark ${id}`);
  }
  exactKeys(profile.b4Metadata, ["progressionKey", "floorIndexBase", "carriesLandmarkEvidence", "carriesProtectedRouteEvidence"], "$mme.depthProfile.b4Metadata");
  if (!stableId(profile.b4Metadata.progressionKey) || profile.b4Metadata.floorIndexBase !== 1
    || profile.b4Metadata.carriesLandmarkEvidence !== true || profile.b4Metadata.carriesProtectedRouteEvidence !== true) {
    fail("$mme.depthProfile.b4Metadata", "B4 continuation metadata must preserve one-based floors and route/landmark evidence");
  }
}

export function validateMMEB3ProfileBundle(bindings) {
  if (!bindings || typeof bindings !== "object" || Array.isArray(bindings)) fail("$mme.bindings", "plain object required");
  const values = [bindings.landmarkPolicy, bindings.explorationProfile, bindings.depthProfile];
  if (values.every(value => value === null)) return null;
  if (values.some(value => value === null)) fail("$mme.bindings", "landmark, exploration, and depth profiles must be authored together");
  const ids = validateLandmarkPolicy(bindings.landmarkPolicy, bindings.spatialIntent);
  validateExplorationProfile(bindings.explorationProfile, ids, bindings.landmarkPolicy);
  validateDepthProfile(bindings.depthProfile, ids);
  return Object.freeze({
    landmarkPolicy: bindings.landmarkPolicy,
    explorationProfile: bindings.explorationProfile,
    depthProfile: bindings.depthProfile
  });
}

function coordinates(bounds, index) {
  return Object.freeze({ x: bounds.x + index % bounds.width, y: bounds.y + Math.floor(index / bounds.width) });
}

function isInterior(bounds, index) {
  const x = index % bounds.width;
  const y = Math.floor(index / bounds.width);
  return x > 0 && y > 0 && x < bounds.width - 1 && y < bounds.height - 1;
}

function forNeighbors(bounds, index, visit) {
  const x = index % bounds.width;
  const y = Math.floor(index / bounds.width);
  for (const offset of CARDINAL) {
    const nx = x + offset.x;
    const ny = y + offset.y;
    if (nx < 0 || ny < 0 || nx >= bounds.width || ny >= bounds.height) continue;
    visit(ny * bounds.width + nx);
  }
}

function findSpawn(fragment) {
  const { bounds } = fragment;
  const natureSpawn = (fragment.compatibility?.digitalContent ?? fragment.compatibility?.megastructureContent ?? fragment.compatibility?.dreamContent ?? fragment.compatibility?.artMediumContent ?? fragment.compatibility?.microscopicContent ?? fragment.compatibility?.abstractContent ?? fragment.compatibility?.reclamationContent ?? fragment.compatibility?.planetContent ?? fragment.compatibility?.decayContent ?? fragment.compatibility?.weatherContent ?? fragment.compatibility?.extremeContent ?? fragment.compatibility?.oceanContent ?? fragment.compatibility?.skyContent ?? fragment.compatibility?.regionalContent ?? fragment.compatibility?.infrastructureContent ?? fragment.compatibility?.undergroundContent ?? fragment.compatibility?.historyContent ?? fragment.compatibility?.mythContent ?? fragment.compatibility?.fairyTaleContent ?? fragment.compatibility?.facilityContent ?? fragment.compatibility?.urbanContent ?? fragment.compatibility?.japaneseContent ?? fragment.compatibility?.worldTreeContent ?? fragment.compatibility?.natureContent)?.spawnIndex;
  if (Number.isSafeInteger(natureSpawn)) return WALKABLE(fragment, natureSpawn) ? natureSpawn : -1;
  const centerX = Math.min(bounds.width - 1, Math.max(0, Math.floor(bounds.width / 2)));
  const centerY = Math.min(bounds.height - 1, Math.max(0, Math.floor(bounds.height / 2)));
  const start = centerY * bounds.width + centerX;
  const visited = new Uint8Array(fragment.floorMask.length);
  const queue = new Int32Array(fragment.floorMask.length);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  visited[start] = 1;
  while (head < tail) {
    const index = queue[head++];
    if (isInterior(bounds, index) && WALKABLE(fragment, index)) return index;
    forNeighbors(bounds, index, next => {
      if (visited[next]) return;
      visited[next] = 1;
      queue[tail++] = next;
    });
  }
  return -1;
}

function shortestPaths(fragment, start) {
  const length = fragment.floorMask.length;
  const distances = new Int32Array(length);
  const parents = new Int32Array(length);
  distances.fill(-1);
  parents.fill(-1);
  if (start < 0) return { distances, parents };
  const queue = new Int32Array(length);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  distances[start] = 0;
  while (head < tail) {
    const index = queue[head++];
    forNeighbors(fragment.bounds, index, next => {
      if (distances[next] >= 0 || !isInterior(fragment.bounds, next) || !WALKABLE(fragment, next)) return;
      distances[next] = distances[index] + 1;
      parents[next] = index;
      queue[tail++] = next;
    });
  }
  return { distances, parents };
}

function pathTo(index, parents, bounds) {
  if (index < 0 || parents[index] === -2) return null;
  const path = [];
  let current = index;
  while (current >= 0) {
    path.push(coordinates(bounds, current));
    current = parents[current];
  }
  path.reverse();
  return Object.freeze(path);
}

function routeStats(fragment, distances) {
  const { protectedRouteMask, bounds } = fragment;
  const routeCells = [];
  for (let index = 0; index < protectedRouteMask.length; index++) if (protectedRouteMask[index]) routeCells.push(index);
  let reachable = 0;
  let branchPoints = 0;
  const routeSeen = new Uint8Array(protectedRouteMask.length);
  const queue = new Int32Array(protectedRouteMask.length);
  let components = 0;
  let reachableComponents = 0;
  for (const index of routeCells) {
    if (distances[index] >= 0) reachable += 1;
    let degree = 0;
    forNeighbors(bounds, index, next => { if (protectedRouteMask[next] && distances[next] >= 0) degree += 1; });
    if (distances[index] >= 0 && degree >= 3) branchPoints += 1;
    if (routeSeen[index]) continue;
    components += 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = index;
    routeSeen[index] = 1;
    let componentReachable = distances[index] >= 0;
    while (head < tail) {
      const current = queue[head++];
      if (distances[current] >= 0) componentReachable = true;
      forNeighbors(bounds, current, next => {
        if (!protectedRouteMask[next] || routeSeen[next]) return;
        routeSeen[next] = 1;
        queue[tail++] = next;
      });
    }
    if (componentReachable) reachableComponents += 1;
  }
  return Object.freeze({
    protectedRouteCellCount: routeCells.length,
    reachableProtectedRouteCellCount: reachable,
    protectedRouteComponentCount: components,
    reachableProtectedRouteComponentCount: reachableComponents,
    protectedRouteBranchPointCount: branchPoints
  });
}

function routeRelationship(fragment, candidate, approach, distances, reachableRouteCellCount) {
  if (fragment.protectedRouteMask[approach] && distances[approach] >= 0) {
    return Object.freeze({ kind: "approach-on-protected-route", routeCell: coordinates(fragment.bounds, approach) });
  }
  let routeCell = -1;
  forNeighbors(fragment.bounds, candidate, next => {
    if (routeCell < 0 && fragment.protectedRouteMask[next] && distances[next] >= 0) routeCell = next;
  });
  if (routeCell >= 0) {
    return Object.freeze({ kind: "landmark-adjacent-to-protected-route", routeCell: coordinates(fragment.bounds, routeCell) });
  }
  return Object.freeze({
    kind: reachableRouteCellCount > 0 ? "same-spawn-reachable-component" : "none",
    routeCell: null
  });
}

function meetsRouteRelation(requirement, relationship, approachReachable) {
  if (!approachReachable) return false;
  if (requirement === "spawn-reachable") return true;
  if (requirement === "approach-on-protected-route") return relationship.kind === requirement;
  if (requirement === "landmark-adjacent-to-protected-route") return relationship.kind === requirement;
  return relationship.kind === "same-spawn-reachable-component"
    || relationship.kind === "approach-on-protected-route"
    || relationship.kind === "landmark-adjacent-to-protected-route";
}

function hashRank(seed, logicalWorldId, landmarkId, point) {
  const text = `${seed}|${logicalWorldId}|${landmarkId}|${point.x},${point.y}`;
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

function objectBindingIndex(fragment, landmarkClass, asset = null) {
  if (!(fragment.objectMap instanceof Uint16Array) || !Array.isArray(fragment.objectBindings)) {
    throw new TypeError("MME landmark placement requires host MapFragment objectMap/objectBindings");
  }
  const binding = Object.freeze({ asset: asset ?? LANDMARK_OBJECT[landmarkClass], collision: "passable" });
  const found = fragment.objectBindings.findIndex((candidate, index) => index > 0
    && candidate?.asset === binding.asset && candidate?.collision === binding.collision);
  if (found >= 0) return found;
  if (fragment.objectBindings.length > 0xffff) throw new RangeError("MME landmark object binding table is full");
  fragment.objectBindings.push(binding);
  return fragment.objectBindings.length - 1;
}

function placementCandidates(fragment, semanticOwnershipMask, landmark, spawnDistances, route) {
  const { bounds } = fragment;
  const candidates = [];
  const nature = fragment.compatibility?.digitalContent ?? fragment.compatibility?.megastructureContent ?? fragment.compatibility?.dreamContent ?? fragment.compatibility?.artMediumContent ?? fragment.compatibility?.microscopicContent ?? fragment.compatibility?.abstractContent ?? fragment.compatibility?.reclamationContent ?? fragment.compatibility?.planetContent ?? fragment.compatibility?.decayContent ?? fragment.compatibility?.weatherContent ?? fragment.compatibility?.extremeContent ?? fragment.compatibility?.oceanContent ?? fragment.compatibility?.skyContent ?? fragment.compatibility?.regionalContent ?? fragment.compatibility?.infrastructureContent ?? fragment.compatibility?.undergroundContent ?? fragment.compatibility?.historyContent ?? fragment.compatibility?.mythContent ?? fragment.compatibility?.fairyTaleContent ?? fragment.compatibility?.facilityContent ?? fragment.compatibility?.urbanContent ?? fragment.compatibility?.japaneseContent ?? fragment.compatibility?.worldTreeContent ?? fragment.compatibility?.natureContent;
  for (let index = 0; index < fragment.floorMask.length; index++) {
    if (!isInterior(bounds, index) || !WALKABLE(fragment, index)
      || fragment.protectedRouteMask[index] || semanticOwnershipMask[index] || fragment.objectMap[index]) continue;
    if (nature?.landmarkIndices?.[landmark.id] !== undefined && index !== nature.landmarkIndices[landmark.id]) continue;
    if (nature && landmark.id === nature.destinationLandmarkId && index !== nature.destinationIndex) continue;
    let bestApproach = null;
    forNeighbors(bounds, index, approach => {
      if (!isInterior(bounds, approach) || !WALKABLE(fragment, approach) || spawnDistances[approach] < 0) return;
      const relationship = routeRelationship(fragment, index, approach, spawnDistances, route.reachableProtectedRouteCellCount);
      if (!meetsRouteRelation(landmark.minimumRouteRelation, relationship, true)) return;
      const routeRank = relationship.kind === "approach-on-protected-route" ? 0
        : relationship.kind === "landmark-adjacent-to-protected-route" ? 1 : 2;
      const point = coordinates(bounds, approach);
      const choice = { approach, relationship, distance: spawnDistances[approach], routeRank, point };
      if (!bestApproach || choice.distance < bestApproach.distance
        || choice.distance === bestApproach.distance && choice.routeRank < bestApproach.routeRank
        || choice.distance === bestApproach.distance && choice.routeRank === bestApproach.routeRank
          && (point.y < bestApproach.point.y || point.y === bestApproach.point.y && point.x < bestApproach.point.x)) {
        bestApproach = choice;
      }
    });
    if (!bestApproach) continue;
    const point = coordinates(bounds, index);
    const relationship = routeRelationship(fragment, index, bestApproach.approach, spawnDistances, route.reachableProtectedRouteCellCount);
    if (landmark.candidatePolicy === "route-adjacent-reachable"
      && relationship.kind !== "approach-on-protected-route"
      && relationship.kind !== "landmark-adjacent-to-protected-route") continue;
    candidates.push({
      index,
      approach: bestApproach.approach,
      relationship,
      pathLength: bestApproach.distance,
      point,
      rank: landmark.candidatePolicy === "seeded-reachable" ? hashRank(route.seed, route.logicalWorldId, landmark.id, point) : null
    });
  }
  candidates.sort((left, right) => {
    if (landmark.candidatePolicy === "seeded-reachable") return left.rank - right.rank
      || left.point.y - right.point.y || left.point.x - right.point.x;
    return left.pathLength - right.pathLength
      || left.point.y - right.point.y || left.point.x - right.point.x;
  });
  return candidates;
}

export function placeMMELandmarks(fragment, {
  bindings,
  selectionPlan,
  descriptorSha256,
  authoringDefinitionHash,
  semanticOwnershipMask,
  expectedProtectedRouteMask = null,
  floorIndex = 1,
  spatialContext = null,
  compositeContext = null,
  goalStructure = null,
  fixedComposite = null,
  consumerPlacement = null
} = {}) {
  const profiles = validateMMEB3ProfileBundle(bindings);
  if (!profiles) return null;
  const { bounds } = fragment || {};
  const area = bounds?.width * bounds?.height;
  if (!bounds || !Number.isSafeInteger(area) || area <= 0
    || !(fragment.floorMask instanceof Uint8Array) || fragment.floorMask.length !== area
    || !(fragment.wallMask instanceof Uint8Array) || fragment.wallMask.length !== area
    || !(fragment.objectCollisionMask instanceof Uint8Array) || fragment.objectCollisionMask.length !== area
    || !(fragment.protectedRouteMask instanceof Uint8Array) || fragment.protectedRouteMask.length !== area
    || !(fragment.objectMap instanceof Uint16Array) || fragment.objectMap.length !== area
    || !(semanticOwnershipMask instanceof Uint8Array) || semanticOwnershipMask.length !== area) {
    throw new TypeError("MME B3 requires the existing Geography floor/wall/object/protected-route and semantic-owner masks");
  }
  const policy = profiles.landmarkPolicy;
  const exploration = profiles.explorationProfile;
  const depth = profiles.depthProfile;
  const seed = selectionPlan?.seed;
  assertInteger(floorIndex, 1, depth.floorProgression.length, "$mme.depthProfile.activeFloorIndex");
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new TypeError("MME B3 requires the normalized selection seed");
  if (!/^[a-f0-9]{64}$/.test(descriptorSha256 || "")) throw new TypeError("MME B3 requires the compiled descriptor SHA-256");
  if (policy.schemaVersion === LANDMARK_V2) return placeLandmarksV2(fragment, { bindings, selectionPlan, descriptorSha256, authoringDefinitionHash, semanticOwnershipMask, expectedProtectedRouteMask, floorIndex, spatialContext, compositeContext, fixedComposite, consumerPlacement }, landmarkV2Helpers);
  // An authored Goal entry is the real Gameplay spawn. Route-bound landmark
  // placement must use it instead of the generic center-nearest fallback.
  const authoredEntry = goalStructure?.entry;
  let start = findSpawn(fragment);
  if (authoredEntry) {
    const x = authoredEntry.x - bounds.x, y = authoredEntry.y - bounds.y;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) {
      const error = new Error("MME landmark placement received an authored Goal entry outside the active Gameplay window");
      error.code = "E_GOAL_REGION";
      throw error;
    }
    start = y * bounds.width + x;
    if (!WALKABLE(fragment, start)) {
      const error = new Error("MME landmark placement received a blocked authored Goal entry");
      error.code = "E_GOAL_REGION";
      throw error;
    }
  }
  const { distances, parents } = shortestPaths(fragment, start);
  const route = { ...routeStats(fragment, distances), seed, logicalWorldId: selectionPlan.logicalWorldId };
  const originalFloorMask = fragment.floorMask.slice();
  const originalWallMask = fragment.wallMask.slice();
  const originalObjectCollisionMask = fragment.objectCollisionMask.slice();
  const originalProtectedRouteMask = fragment.protectedRouteMask.slice();
  if (expectedProtectedRouteMask !== null
    && (!(expectedProtectedRouteMask instanceof Uint8Array)
      || expectedProtectedRouteMask.length !== area)) {
    throw new TypeError("MME landmark placement requires the pre-repair protected-route mask");
  }
  const originalSemanticOwnershipMask = semanticOwnershipMask.slice();
  const originalObjectMap = fragment.objectMap.slice();
  const requiredIds = new Set(exploration.requiredLandmarkIds);
  const floorRequirements = depth.floorProgression[floorIndex - 1];
  const depthRequiredIds = new Set(floorRequirements?.requiredLandmarkIds || []);
  const occupied = new Set();
  const placements = [];
  const authoredRouteTargetId = bindings.goalBinding?.target?.kind === 'landmark-approach'
    ? bindings.goalBinding.target.landmarkId : null;
  for (const landmark of [...policy.landmarks].sort((left, right) => {
    if (left.id === right.id) return 0;
    if (left.id === authoredRouteTargetId) return -1;
    if (right.id === authoredRouteTargetId) return 1;
    return left.id.localeCompare(right.id);
  })) {
    const required = requiredIds.has(landmark.id) || depthRequiredIds.has(landmark.id);
    const goalTargetBound = Boolean(goalStructure && landmark.id === goalStructure.landmarkId);
    const authoredRouteTargetBound = landmark.id === authoredRouteTargetId;
    const candidates = placementCandidates(fragment, semanticOwnershipMask, landmark, distances, route);
    const eligibleCandidates = candidates.filter(candidate => !occupied.has(candidate.index)
      // Keep an authored Goal landmark target for its named owner. Otherwise an
      // earlier optional landmark (sorted by ID) can consume the cell before the
      // required, reachable target landmark is placed.
      && (!goalStructure || goalTargetBound || candidate.index !== goalStructure.targetIndex)
      && (!goalTargetBound || candidate.index === goalStructure.targetIndex)
      // The zero-write W01 Goal consumes the named landmark after placement.
      // Keep the authored minimum in the candidate set so seeded selection
      // cannot create a FinalMap that the route verifier is required to reject.
      && (!(goalTargetBound || authoredRouteTargetBound)
        || candidate.pathLength >= MME_LANDMARK_APPROACH_MINIMUM_ROUTE_EDGES));
    const chosen = eligibleCandidates[0] || null;
    const goalTargetIndex = goalTargetBound ? goalStructure.targetIndex : -1;
    const goalTargetDiagnostic = goalTargetBound && !chosen ? Object.freeze({
      targetIndex: goalTargetIndex,
      inBounds: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area,
      floor: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? fragment.floorMask[goalTargetIndex] : null,
      wall: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? fragment.wallMask[goalTargetIndex] : null,
      objectCollision: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? fragment.objectCollisionMask[goalTargetIndex] : null,
      protectedRoute: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? fragment.protectedRouteMask[goalTargetIndex] : null,
      semanticOwner: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? semanticOwnershipMask[goalTargetIndex] : null,
      objectBinding: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area ? fragment.objectMap[goalTargetIndex] : null,
      objectBindingRecord: Number.isSafeInteger(goalTargetIndex) && goalTargetIndex >= 0 && goalTargetIndex < area
        ? fragment.objectBindings[fragment.objectMap[goalTargetIndex]] ?? null : null,
      presentInLegalCandidateSet: candidates.some(candidate => candidate.index === goalTargetIndex)
    }) : null;
    if (chosen) {
      occupied.add(chosen.index);
      const objectIndex = objectBindingIndex(fragment, landmark.class, bindings.digitalContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.megastructureContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.dreamContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.artMediumContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.microscopicContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.abstractContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.reclamationContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.planetContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.decayContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.weatherContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.extremeContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.oceanContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.skyContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.regionalContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.infrastructureContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.undergroundContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.historyContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.mythContent?.places.find(p => p.id === landmark.id)?.asset ?? (bindings.fairyTaleContent?.destinationLandmarkId === landmark.id ? bindings.fairyTaleContent.landmarkAsset : null) ?? bindings.facilityContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.urbanContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.japaneseContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.worldTreeContent?.places.find(p => p.id === landmark.id)?.asset ?? (fragment.compatibility?.natureContent?.destinationLandmarkId === landmark.id
        ? fragment.compatibility.natureContent.landmarkAsset : null));
      fragment.objectMap[chosen.index] = objectIndex;
    }
    placements.push(Object.freeze({
      id: landmark.id,
      class: landmark.class,
      expectedAsset: bindings.digitalContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.megastructureContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.dreamContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.artMediumContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.microscopicContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.abstractContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.reclamationContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.planetContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.decayContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.weatherContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.extremeContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.oceanContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.skyContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.regionalContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.infrastructureContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.undergroundContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.historyContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.mythContent?.places.find(p => p.id === landmark.id)?.asset ?? (bindings.fairyTaleContent?.destinationLandmarkId === landmark.id ? bindings.fairyTaleContent.landmarkAsset : null) ?? bindings.facilityContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.urbanContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.japaneseContent?.places.find(p => p.id === landmark.id)?.asset ?? bindings.worldTreeContent?.places.find(p => p.id === landmark.id)?.asset ?? (bindings.natureContent?.destinationLandmarkId === landmark.id ? bindings.natureContent.landmarkAsset : LANDMARK_OBJECT[landmark.class]),
      required,
      evidenceIdentity: landmark.evidenceIdentity,
      runEvidenceIdentity: `${selectionPlan.logicalWorldId}:${descriptorSha256}:${seed}:${landmark.evidenceIdentity}`,
      legalCandidateCount: candidates.length,
      eligibleCandidateCount: eligibleCandidates.length,
      goalTargetDiagnostic,
      landmarkIndex: chosen?.index ?? -1,
      approachIndex: chosen?.approach ?? -1,
      relationship: chosen?.relationship || Object.freeze({ kind: "none", routeCell: null }),
      requiredness: landmark.requiredness,
      policy: landmark
    }));
  }
  for (const [name, actual, expected] of [
    ["floorMask", fragment.floorMask, originalFloorMask],
    ["wallMask", fragment.wallMask, originalWallMask],
    ["objectCollisionMask", fragment.objectCollisionMask, originalObjectCollisionMask],
    ["protectedRouteMask", fragment.protectedRouteMask, originalProtectedRouteMask],
    ["semanticOwnershipMask", semanticOwnershipMask, originalSemanticOwnershipMask]
  ]) {
    for (let index = 0; index < area; index++) {
      if (actual[index] !== expected[index]) throw new Error(`MME landmark placement changed host-owned ${name} at ${bounds.x + index % bounds.width},${bounds.y + Math.floor(index / bounds.width)}`);
    }
  }
  for (const placement of placements) if (placement.landmarkIndex >= 0) {
    const index = placement.landmarkIndex;
    if (semanticOwnershipMask[index] || fragment.protectedRouteMask[index] || fragment.objectCollisionMask[index]
      || originalObjectMap[index] !== 0 || fragment.objectMap[index] === originalObjectMap[index]) {
      throw new Error(`MME landmark placement violated collision/route/semantic exclusion at ${bounds.x + index % bounds.width},${bounds.y + Math.floor(index / bounds.width)}`);
    }
  }
  const requirements = exploration.routeRequirements;
  return Object.freeze({
    profiles,
    selectionPlan,
    descriptorSha256,
    authoringDefinitionHash,
    activeFloorIndex: floorIndex,
    spawnIndex: start,
    playerSpawn: coordinates(bounds, start),
    playerSpawnSource: authoredEntry ? "authenticated-goal-entry" : "host-find-spawn",
    route,
    routeRequirements: requirements,
    floorRequirements,
    placements: Object.freeze(placements),
    semanticOwnershipMask: semanticOwnershipMask.slice(),
    protectedRouteMask: (expectedProtectedRouteMask || originalProtectedRouteMask).slice()
  });
}

// FixedWorldMap always wallifies its outer ring. Snapshot the route contract
// against that deterministic host normalization while retaining every
// interior authored route cell for the post-repair integrity check.
export function fixedBorderProtectedRouteSnapshot(fragment) {
  const bounds = fragment?.bounds;
  const route = fragment?.protectedRouteMask;
  const area = Number(bounds?.width) * Number(bounds?.height);
  if (!Number.isSafeInteger(area) || area < 1 || !(route instanceof Uint8Array) || route.length !== area) {
    throw new TypeError("MME protected-route snapshot requires a valid MapFragment route mask");
  }
  const expected = route.slice();
  for (let y = 0; y < bounds.height; y++) {
    for (let x = 0; x < bounds.width; x++) {
      if (x === 0 || y === 0 || x === bounds.width - 1 || y === bounds.height - 1) {
        expected[y * bounds.width + x] = 0;
      }
    }
  }
  return expected;
}

function repairEvidence(repairMetadata, requestedArea) {
  const gameplay = repairMetadata?.gameplayBridge || repairMetadata || {};
  const raw = Array.isArray(gameplay.repairOperations)
    ? gameplay.repairOperations
    : typeof gameplay.operation === "string" ? [gameplay] : [];
  const operations = raw.map((operation, index) => {
    const changedCellCount = Number(operation.changedCells);
    const maxChangedCellCount = Number(operation.maxChangedCells);
    const capExceeded = !Number.isSafeInteger(maxChangedCellCount) || maxChangedCellCount < 0
      || changedCellCount > maxChangedCellCount;
    if (!Number.isFinite(changedCellCount) || changedCellCount < 0 || !Number.isInteger(changedCellCount)
      || typeof operation.repaired !== "boolean" || capExceeded) {
      throw new RangeError(`MME B3 finite repair cap or evidence failed at operation ${index}`);
    }
    return Object.freeze({
      operation: operation.operation || "unknown",
      repaired: operation.repaired,
      changedCellCount,
      maxChangedCellCount: Number.isFinite(maxChangedCellCount) ? maxChangedCellCount : null,
      reason: operation.reason || "unspecified",
      changedCellRatio: +(changedCellCount / Math.max(1, requestedArea)).toFixed(4)
    });
  });
  const changedCellCount = operations.reduce((sum, row) => sum + row.changedCellCount, 0);
  return Object.freeze({
    repairAttemptCount: operations.length,
    repairCount: operations.filter(row => row.repaired).length,
    changedCellCount,
    reason: operations.filter(row => row.repaired).map(row => row.reason).join("+") || gameplay.reason || "no-repair-required",
    operations: Object.freeze(operations)
  });
}

function unreachableReason(fragment, placement, start, semanticOwnershipMask, approachReachable, validRouteRelation) {
  if (start < 0) return "no-walkable-spawn-cell";
  if (placement.landmarkIndex < 0) return "no-reachable-legal-landmark-cell-and-approach-pair";
  if (placement.landmarkIndex >= fragment.floorMask.length) return "landmark-cell-outside-final-fragment";
  if (semanticOwnershipMask[placement.landmarkIndex]) return "landmark-cell-owned-by-K1-or-K2-semantic-channel";
  if (fragment.protectedRouteMask[placement.landmarkIndex]) return "landmark-cell-is-protected-route";
  if (fragment.objectCollisionMask[placement.landmarkIndex]) return "landmark-cell-has-blocking-object-collision";
  const bindingIndex = fragment.objectMap?.[placement.landmarkIndex] ?? 0;
  const binding = fragment.objectBindings?.[bindingIndex];
  if (bindingIndex <= 0 || binding?.asset !== (placement.expectedAsset ?? LANDMARK_OBJECT[placement.class]) || binding?.collision !== "passable") {
    return "landmark-object-missing-or-binding-mismatch";
  }
  if (placement.approachIndex < 0 || placement.approachIndex >= fragment.floorMask.length) return "approach-cell-outside-final-fragment";
  if (!approachReachable) return "approach-cell-unreachable";
  if (!validRouteRelation) return "minimum-route-relation-not-met";
  if (fragment.wallMask[placement.landmarkIndex] || !fragment.floorMask[placement.landmarkIndex]) {
    return "landmark-cell-is-not-walkable-after-host-repair";
  }
  return "landmark-cell-is-not-walkable-after-host-repair";
}

export function finalizeMMELandmarkEvidence(fragment, placement, repairMetadata = null) {
  if (!placement) return null;
  if (placement.schemaVersion === LANDMARK_V2) return finalizeLandmarksV2(fragment, placement, repairMetadata, landmarkV2Helpers);
  const { bounds } = fragment;
  const area = bounds.width * bounds.height;
  const protectedRouteMaskUnchanged = fragment.protectedRouteMask.length === placement.protectedRouteMask.length
    && fragment.protectedRouteMask.every((value, index) => value === placement.protectedRouteMask[index]);
  const start = Number.isSafeInteger(placement.spawnIndex) ? placement.spawnIndex : findSpawn(fragment);
  const paths = shortestPaths(fragment, start);
  const route = routeStats(fragment, paths.distances);
  const repair = repairEvidence(repairMetadata, area);
  const landmarks = placement.placements.map(row => {
    const landmarkIndexValid = Number.isSafeInteger(row.landmarkIndex)
      && row.landmarkIndex >= 0 && row.landmarkIndex < area;
    const approachIndexValid = Number.isSafeInteger(row.approachIndex)
      && row.approachIndex >= 0 && row.approachIndex < area;
    const approachReachable = approachIndexValid && paths.distances[row.approachIndex] >= 0;
    const path = approachReachable ? pathTo(row.approachIndex, paths.parents, bounds) : null;
    const landmarkBindingIndex = landmarkIndexValid ? fragment.objectMap?.[row.landmarkIndex] ?? 0 : 0;
    const landmarkBinding = landmarkBindingIndex > 0 ? fragment.objectBindings?.[landmarkBindingIndex] : null;
    const objectMatches = landmarkBinding?.asset === (row.expectedAsset ?? LANDMARK_OBJECT[row.class])
      && landmarkBinding?.collision === "passable";
    const approachIsAdjacent = landmarkIndexValid && approachIndexValid
      && Math.abs(row.landmarkIndex % bounds.width - row.approachIndex % bounds.width)
        + Math.abs(Math.floor(row.landmarkIndex / bounds.width) - Math.floor(row.approachIndex / bounds.width)) === 1;
    const actualRelationship = landmarkIndexValid && approachIndexValid
      ? routeRelationship(fragment, row.landmarkIndex, row.approachIndex, paths.distances, route.reachableProtectedRouteCellCount)
      : null;
    const validRouteRelation = Boolean(actualRelationship
      && meetsRouteRelation(row.policy.minimumRouteRelation, actualRelationship, approachReachable));
    const semanticOwnerClear = landmarkIndexValid && placement.semanticOwnershipMask[row.landmarkIndex] === 0;
    const landmarkWalkable = landmarkIndexValid && fragment.floorMask[row.landmarkIndex] === 1
      && fragment.wallMask[row.landmarkIndex] === 0 && fragment.objectCollisionMask[row.landmarkIndex] === 0;
    const reachable = Boolean(path && approachIsAdjacent && validRouteRelation && objectMatches
      && semanticOwnerClear && landmarkWalkable && !fragment.protectedRouteMask[row.landmarkIndex]);
    return Object.freeze({
      id: row.id,
      class: row.class,
      required: row.required,
      evidenceIdentity: row.evidenceIdentity,
      runEvidenceIdentity: row.runEvidenceIdentity,
      legalCandidateCount: row.legalCandidateCount ?? null,
      eligibleCandidateCount: row.eligibleCandidateCount ?? null,
      goalTargetDiagnostic: row.goalTargetDiagnostic ?? null,
      landmarkCell: landmarkIndexValid ? coordinates(bounds, row.landmarkIndex) : null,
      approachCell: approachIndexValid ? coordinates(bounds, row.approachIndex) : null,
      shortestReachablePath: path,
      shortestReachablePathLength: path ? path.length - 1 : null,
      landmarkObjectAsset: landmarkBinding?.asset || null,
      landmarkObjectCollision: landmarkBinding?.collision || null,
      protectedRouteRelationship: actualRelationship || row.relationship,
      unreachableReason: reachable ? null : unreachableReason(
        fragment, row, start, placement.semanticOwnershipMask, approachReachable, validRouteRelation
      ),
      reachable
    });
  });
  const routePass = protectedRouteMaskUnchanged
    && route.reachableProtectedRouteCellCount >= placement.routeRequirements.minimumReachableProtectedRouteCells
    && route.reachableProtectedRouteComponentCount >= placement.routeRequirements.minimumProtectedRouteComponents
    && route.protectedRouteBranchPointCount >= placement.routeRequirements.minimumProtectedRouteBranchPoints;
  const requiredLandmarkPass = landmarks.every(row => !row.required || row.reachable);
  const b4ProgressionMetadata = Object.freeze({
    profileId: placement.profiles.depthProfile.profileId,
    modelId: placement.profiles.depthProfile.modelId,
    progressionKey: placement.profiles.depthProfile.b4Metadata.progressionKey,
    floorIndexBase: placement.profiles.depthProfile.b4Metadata.floorIndexBase,
    carriesLandmarkEvidence: placement.profiles.depthProfile.b4Metadata.carriesLandmarkEvidence,
    carriesProtectedRouteEvidence: placement.profiles.depthProfile.b4Metadata.carriesProtectedRouteEvidence,
    floorProgression: placement.profiles.depthProfile.floorProgression
  });
  return Object.freeze({
    schemaVersion: MME_LANDMARK_EVIDENCE_VERSION,
    logicalWorldId: placement.selectionPlan.logicalWorldId,
    authoringDefinitionHash: placement.authoringDefinitionHash,
    compiledDescriptorSha256: placement.descriptorSha256,
    seed: placement.selectionPlan.seed,
    requestedBounds: placement.selectionPlan.bounds,
    selectedBounds: bounds,
    explorationProfileId: placement.profiles.explorationProfile.profileId,
    depthProfileId: placement.profiles.depthProfile.profileId,
    activeFloorIndex: placement.activeFloorIndex,
    playerSpawn: Number.isSafeInteger(placement.spawnIndex) ? coordinates(bounds, placement.spawnIndex) : null,
    playerSpawnSource: placement.playerSpawnSource || "host-find-spawn",
    route: Object.freeze({ ...route, requirements: placement.routeRequirements, pass: routePass }),
    protectedRouteMaskUnchanged,
    landmarks: Object.freeze(landmarks),
    requiredLandmarkPass,
    pass: routePass && requiredLandmarkPass,
    repairAttemptCount: repair.repairAttemptCount,
    repairCount: repair.repairCount,
    changedCellCount: repair.changedCellCount,
    changedCellRatio: +(repair.changedCellCount / Math.max(1, area)).toFixed(4),
    reason: repair.reason,
    repairReason: repair.reason,
    repairOperations: repair.operations,
    b4ProgressionMetadata
  });
}

export function assertMMELandmarkEvidencePass(evidence) {
  if (evidence?.pass) return evidence;
  const failedDetails = (evidence?.landmarks || []).filter(row => (row.required || evidence?.schemaVersion === "mme-landmark-route-evidence-v2") && !row.reachable)
    .map(row => `${row.id}:${row.unreachableReason || "unreachable"}`);
  const routeFailure = evidence?.protectedRouteMaskUnchanged === false
    ? "protected-route-mask-changed"
    : `protected-route-requirements (${evidence?.route?.reachableProtectedRouteCellCount || 0} reachable route cells)`;
  const error = new Error(`MME required landmark or Exploration route requirement failed: ${failedDetails.join(",")
    || routeFailure}`);
  error.category = "quality-failure";
  error.stage = "mme-landmark-reachability";
  error.retryable = false;
  error.details = Object.freeze({ mmeLandmarkIntegration: evidence });
  throw error;
}

// Shared Host-compatible traversal and route measurement; the v1 path is unchanged.
const landmarkV2Helpers = { coordinates, forNeighbors, findSpawn, shortestPaths, pathTo, routeStats, routeRelationship, meetsRouteRelation, hashRank, repairEvidence };

export const findMMELandmarkSpawn = findSpawn;

// Spawn-reachability of a candidate fragment under the landmark rule (MEX-11.8
// D-13): the spawn and the spawn-distance field used by the landmark placement.
export function landmarkSpawnDistances(fragment) {
  const spawn = findSpawn(fragment);
  return { spawn, distances: shortestPaths(fragment, spawn).distances };
}
