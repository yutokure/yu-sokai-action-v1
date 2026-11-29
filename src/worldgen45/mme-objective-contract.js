// Strict Category/authoring/compiled field validation for the 11.4 local seam.
// This does not implement the FinalMap consumer or certify any gameplay result.
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
// W01's named landmark objective must remain a real, cardinally reachable
// destination at the signed nine-edge minimum. Both placement and FinalMap
// verification consume this single value so generation cannot select a
// target the post-write verifier must reject.
export const MME_LANDMARK_APPROACH_MINIMUM_ROUTE_EDGES = 9;
function fail(code, message) { const error = new TypeError(message); error.code = code; throw error; }
function object(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('E_FIELD_TYPE', `${label} must be an object`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail('E_UNKNOWN_FIELD', `${label}.${key} is unknown`);
  for (const key of keys) if (!Object.hasOwn(value, key)) fail('E_REQUIRED_FIELD', `${label}.${key} is required`);
}
function id(value, label) { if (typeof value !== 'string' || !ID.test(value)) fail('E_FIELD_TYPE', `${label} must be an identifier`); }
function one(value, expected, label) { if (value !== expected) fail('E_CONTRACT', `${label} must be ${expected}`); }

export function validateGoalFields(fields) {
  const { goalBinding: goal, goalRegions: regions, experiencePredicates: experience } = fields;
  if (goal !== undefined) {
    object(goal, ['schemaVersion', 'entry', 'target', 'stairs', 'modePolicy'], 'goalBinding');
    one(goal.schemaVersion, 'mme-goal-binding-v1', 'goalBinding.schemaVersion');
    one(goal.modePolicy, 'existing-exploration-combat-v1', 'goalBinding.modePolicy');
    object(goal.stairs, ['placement', 'maxDistanceCells', 'fallback'], 'goalBinding.stairs');
    one(goal.stairs.placement, 'target-cardinal-approach', 'goalBinding.stairs.placement');
    one(goal.stairs.maxDistanceCells, 1, 'goalBinding.stairs.maxDistanceCells');
    one(goal.stairs.fallback, 'reject', 'goalBinding.stairs.fallback');
    if (goal.entry?.kind === 'k1-bank-path-offset') {
      object(goal.entry, ['kind', 'minimumDownstreamPathEdges', 'canonicalFeatureSelector'], 'goalBinding.entry');
      one(goal.entry.minimumDownstreamPathEdges, 24, 'goalBinding.entry.minimumDownstreamPathEdges');
      one(goal.entry.canonicalFeatureSelector, 'longest-river-then-canonical-id', 'goalBinding.entry.canonicalFeatureSelector');
      object(goal.target, ['kind', 'terminal', 'canonicalFeatureSelector', 'bank', 'requireFullSource'], 'goalBinding.target');
      one(goal.target.kind, 'k1-terminal', 'goalBinding.target.kind');
      one(goal.target.terminal, 'source', 'goalBinding.target.terminal');
      one(goal.target.canonicalFeatureSelector, 'longest-river-then-canonical-id', 'goalBinding.target.canonicalFeatureSelector');
      one(goal.target.bank, 'nearest-cardinal-passable', 'goalBinding.target.bank');
      one(goal.target.requireFullSource, true, 'goalBinding.target.requireFullSource');
    } else {
      object(goal.entry, ['kind', 'regionId', 'selector'], 'goalBinding.entry');
      one(goal.entry.kind, 'region-cell', 'goalBinding.entry.kind');
      one(goal.entry.selector, 'row-major-first-passable', 'goalBinding.entry.selector');
      id(goal.entry.regionId, 'goalBinding.entry.regionId');
      object(goal.target, ['kind', 'regionId', 'landmarkId'], 'goalBinding.target');
      if (!['region-interior', 'refuge', 'landmark-approach'].includes(goal.target.kind)) fail('E_CONTRACT', 'goalBinding.target.kind unsupported');
      id(goal.target.regionId, 'goalBinding.target.regionId');
      const assemblyExit = goal.target.kind === 'refuge' && goal.target.landmarkId === null;
      if (assemblyExit) {
        const region = regions?.find(row => row?.id === goal.target.regionId);
        const fungalSourceBindingId = fields.fungalProducer?.sourceBindingId ?? fields.fungalAssembly?.sourceBindingId;
        if (region?.kind !== 'assembly-exit-approach' || !fields.fungalContract
          || (!fields.fungalProducer && !fields.fungalAssembly) || region.sourceBindingId !== fungalSourceBindingId) {
          fail('E_GOAL_REGION', 'a null refuge Landmark requires the pinned W05 fungal assembly-exit Region');
        }
      } else id(goal.target.landmarkId, 'goalBinding.target.landmarkId');
    }
  }
  if (regions !== undefined) {
    if (!Array.isArray(regions) || regions.length < 1 || regions.length > 16) fail('E_FIELD_TYPE', 'goalRegions must contain 1..16 regions');
    const seen = new Set();
    for (const region of regions) {
      if (region?.kind === 'assembly-exit-approach') {
        object(region, ['id', 'kind', 'sourceBindingId', 'outsideTissue', 'minimumCycleClearanceCells', 'selection', 'requiresReachableFromCoreApproach'], 'goalRegions[]');
        id(region.id, 'goalRegions[].id'); id(region.sourceBindingId, 'goalRegions[].sourceBindingId');
        one(region.kind, 'assembly-exit-approach', 'goalRegions[].kind');
        one(region.outsideTissue, true, 'goalRegions[].outsideTissue');
        one(region.minimumCycleClearanceCells, 2, 'goalRegions[].minimumCycleClearanceCells');
        one(region.selection, 'nearest-final-passable-cell-then-y-x', 'goalRegions[].selection');
        one(region.requiresReachableFromCoreApproach, true, 'goalRegions[].requiresReachableFromCoreApproach');
      } else if (region?.end === 'goal') {
        object(region, ['id', 'kind', 'end', 'interiorRequired'], 'goalRegions[]');
        if (typeof region.interiorRequired !== 'boolean') fail('E_FIELD_TYPE', 'goalRegions[].interiorRequired must be boolean');
      } else object(region, ['id', 'kind', 'end'], 'goalRegions[]');
      if (region?.kind !== 'assembly-exit-approach') {
        id(region.id, 'goalRegions[].id');
        one(region.kind, 'route-end', 'goalRegions[].kind');
        if (!['start', 'goal'].includes(region.end)) fail('E_CONTRACT', 'goalRegions duplicate or invalid end');
      }
      if (seen.has(region.id)) fail('E_CONTRACT', 'goalRegions duplicate or invalid end');
      seen.add(region.id);
    }
    if (goal?.entry?.kind === 'region-cell' && (!seen.has(goal.entry.regionId) || !seen.has(goal.target.regionId))) fail('E_GOAL_REGION', 'goalBinding references missing region');
    if (goal?.target?.kind === 'refuge' && goal.target.landmarkId === null) {
      const exit = regions.find(row => row.id === goal.target.regionId);
      const fungalSourceBindingId = fields.fungalProducer?.sourceBindingId ?? fields.fungalAssembly?.sourceBindingId;
      if (!exit || exit.kind !== 'assembly-exit-approach' || exit.sourceBindingId !== fungalSourceBindingId
        || exit.outsideTissue !== true || exit.minimumCycleClearanceCells !== 2
        || exit.selection !== 'nearest-final-passable-cell-then-y-x' || exit.requiresReachableFromCoreApproach !== true) {
        fail('E_GOAL_REGION', 'W05 exit Region differs from its pinned physical selection contract');
      }
    }
    if (goal?.target?.kind === 'landmark-approach') {
      const target = regions.find(row => row.id === goal.target.regionId);
      if (!target || target.kind !== 'route-end' || target.end !== 'goal' || target.interiorRequired !== false) {
        fail('E_GOAL_REGION', 'landmark-approach requires an explicit non-interior goal Region');
      }
    }
  }
  if (experience !== undefined) {
    // Production successor: retreating burn front over the whole landscape.
    // The old route-score optimizer and its v1 outcomes remain unchanged.
    if (experience.schemaVersion === 'mex11-nature-experience-v1') {
      object(experience, ['schemaVersion','metricProfile'], 'experiencePredicates');
      const productionMetrics = {W03:'W03-recovery-v1',W04:'W04-karst-v1',W06:'W06-hidden-valley-v1'};
      if (productionMetrics[fields.natureContent?.world] !== experience.metricProfile || !Object.hasOwn(productionMetrics, fields.natureContent?.world)
        || !['t01-nature-content-v1','t01-nature-content-v2'].includes(fields.natureContent.schemaVersion) || goal?.target?.kind !== 'landmark-approach') {
        fail('E_GOAL_REGION','production recovery requires its typed landscape and real survivor landmark');
      }
      return;
    }

    // MEX-11.8 FULL fixtures: W03 directed ecology carries its signed
    // succession axis; W01/W03 measure on a region-interior goal and W05 on a
    // refuge (11.9 consumers). W02/W04/W06 pairings are unchanged.
    object(experience, ['schemaVersion', 'metricProfile', ...(experience?.metricProfile === 'W03-v1' && Object.hasOwn(experience, 'succession') ? ['succession'] : [])], 'experiencePredicates');
    one(experience.schemaVersion, 'mex112-experience-v1', 'experiencePredicates.schemaVersion');
    if (typeof experience.metricProfile !== 'string' || !/^W0[1-6]-v1$/.test(experience.metricProfile)) fail('E_CONTRACT', 'experiencePredicates.metricProfile unsupported');
    if (Object.hasOwn(experience, 'succession')) {
      object(experience.succession, ['axis', 'classes', 'floorRecoveryOffsets'], 'experiencePredicates.succession');
      one(experience.succession.axis, 'authored-entry-to-goal-arclength', 'experiencePredicates.succession.axis');
      if (JSON.stringify(experience.succession.classes) !== '["scar","pioneer","forest"]' || JSON.stringify(experience.succession.floorRecoveryOffsets) !== '[0,0.125,0.25]') {
        fail('E_CONTRACT', 'experiencePredicates.succession must be the signed W03 scar->pioneer->forest profile');
      }
    }
    if (goal) {
      const allowed = goal.target.kind === 'k1-terminal' ? ['W02-v1'] : goal.target.kind === 'region-interior' ? ['W04-v1', 'W01-v1', 'W03-v1']
        : goal.target.kind === 'landmark-approach' ? ['W01-v1']
        : goal.target.kind === 'refuge' ? ['W06-v1', 'W05-v1'] : null;
      if (allowed && !allowed.includes(experience.metricProfile)) fail('E_GOAL_REGION', 'experience metric profile does not match goal kind');
    }
  }
}

export function validateLinearNetworks(networks) {
  if (!Array.isArray(networks) || !networks.length || networks.length > 16) fail('E_FIELD_TYPE', 'linearNetworks must be a nonempty bounded array');
  let nodes = 0, edges = 0, crossings = 0;
  const networkIds = new Set(), networksById = new Map();
  for (const network of networks) {
    object(network, ['id', 'family', 'nodes', 'edges', 'crossings'], 'linearNetworks[]');
    id(network.id, 'network.id');
    if (networkIds.has(network.id)) fail('E_NETWORK_GRAPH', 'duplicate network id');
    networkIds.add(network.id);
    networksById.set(network.id, network);
    if (!['road', 'canal', 'rail', 'pipe', 'data'].includes(network.family)) fail('E_NETWORK_FAMILY', 'unknown network family');
    if (['rail', 'pipe'].includes(network.family)) fail('E_NETWORK_FAMILY', 'rail and pipe declarations need a category-specific collision/operation contract');
    if (!Array.isArray(network.nodes) || !Array.isArray(network.edges) || !Array.isArray(network.crossings)) fail('E_FIELD_TYPE', 'network nodes, edges and crossings must be arrays');
    nodes += network.nodes.length; edges += network.edges.length; crossings += network.crossings.length;
    if (nodes > 16 || edges > 24 || crossings > 8) fail('E_NETWORK_GRAPH', 'network declaration exceeds bounded graph limits');
    const canalGeometry = network.family === 'canal' && (network.nodes.some(node => Object.hasOwn(node ?? {}, 'anchor'))
      || network.edges.some(edge => Object.hasOwn(edge ?? {}, 'coordinateFrame') || Object.hasOwn(edge ?? {}, 'routePoints')));
    if (canalGeometry && (network.nodes.length !== 2 || network.edges.length !== 1)) {
      fail('E_NETWORK_GEOMETRY', 'canal geometry v2 is one bounded two-bank route; junctions and branches need a later contract');
    }
    const nodeIds = new Set(), edgeIds = new Set();
    for (const node of network.nodes) {
      object(node, canalGeometry ? ['id', 'terminal', 'anchor'] : ['id', 'terminal'], 'network.nodes[]'); id(node.id, 'node.id'); id(node.terminal, 'node.terminal');
      if (nodeIds.has(node.id)) fail('E_NETWORK_GRAPH', 'duplicate node id');
      nodeIds.add(node.id);
      if (canalGeometry) {
        object(node.anchor, ['coordinateFrame', 'x', 'y'], 'network.nodes[].anchor');
        if (node.anchor.coordinateFrame !== 'goal-bounds-local-v1' || !Number.isSafeInteger(node.anchor.x) || !Number.isSafeInteger(node.anchor.y)
          || node.anchor.x < -16 || node.anchor.x > 32 || node.anchor.y < -16 || node.anchor.y > 32) {
          fail('E_NETWORK_GEOMETRY', 'canal bank anchor must be a bounded goal-bounds-local-v1 cell');
        }
      }
    }
    for (const edge of network.edges) {
      object(edge, canalGeometry ? ['id', 'from', 'to', 'direction', 'collisionRole', 'pathPolicy', 'coordinateFrame', 'routePoints']
        : ['id', 'from', 'to', 'direction', 'collisionRole', 'pathPolicy'], 'network.edges[]');
      id(edge.id, 'edge.id'); id(edge.from, 'edge.from'); id(edge.to, 'edge.to');
      if (edgeIds.has(edge.id) || !nodeIds.has(edge.from) || !nodeIds.has(edge.to) || edge.from === edge.to) fail('E_NETWORK_GRAPH', 'invalid edge endpoint or duplicate edge');
      edgeIds.add(edge.id);
      if (!['both', 'a-to-b'].includes(edge.direction) || !['walkable', 'nonblocking-connection', 'water-nonwalkable-with-bank'].includes(edge.collisionRole) || edge.pathPolicy !== 'bounded-four-neighbor') fail('E_NETWORK_GRAPH', 'unsupported edge policy');
      if ((network.family === 'road' && edge.collisionRole !== 'walkable') || (network.family === 'data' && edge.collisionRole !== 'nonblocking-connection') || (network.family === 'canal' && edge.collisionRole !== 'water-nonwalkable-with-bank')) fail('E_NETWORK_FAMILY', 'edge role does not match family');
      if (canalGeometry) {
        const from = network.nodes.find(node => node.id === edge.from), to = network.nodes.find(node => node.id === edge.to);
        if (network.family !== 'canal' || edge.direction !== 'both' || edge.coordinateFrame !== 'goal-bounds-local-v1'
          || !Array.isArray(edge.routePoints) || edge.routePoints.length < 2 || edge.routePoints.length > 32) {
          fail('E_NETWORK_GEOMETRY', 'canal edge needs a bounded goal-bounds-local-v1 route');
        }
        const points = edge.routePoints;
        for (const point of points) {
          object(point, ['x', 'y'], 'network.edges[].routePoints[]');
          if (!Number.isSafeInteger(point.x) || !Number.isSafeInteger(point.y) || point.x < -16 || point.x > 32 || point.y < -16 || point.y > 32) {
            fail('E_NETWORK_GEOMETRY', 'canal route point is outside its bounded goal-relative frame');
          }
        }
        if (points[0].x !== from.anchor.x || points[0].y !== from.anchor.y || points.at(-1).x !== to.anchor.x || points.at(-1).y !== to.anchor.y) {
          fail('E_NETWORK_TERMINAL', 'canal edge endpoints differ from their authored bank terminals');
        }
        const occupied = new Set([`${points[0].x},${points[0].y}`]);
        let cells = 1;
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i], length = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
          if (!length || (a.x !== b.x && a.y !== b.y)) fail('E_NETWORK_GEOMETRY', 'canal route segments must be nonzero and cardinal');
          cells += length;
          if (cells > 256) fail('E_NETWORK_GRAPH', 'canal route exceeds its bounded cell budget');
          const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
          for (let step = 1; step <= length; step++) {
            const key = `${a.x + dx * step},${a.y + dy * step}`;
            if (occupied.has(key)) fail('E_NETWORK_GRAPH', 'canal route revisits a cell');
            occupied.add(key);
          }
        }
      }
    }
    if (canalGeometry) {
      const reachable = new Set([network.nodes[0].id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const edge of network.edges) {
          if (reachable.has(edge.from) && !reachable.has(edge.to)) { reachable.add(edge.to); changed = true; }
          if (reachable.has(edge.to) && !reachable.has(edge.from)) { reachable.add(edge.from); changed = true; }
        }
      }
      if (reachable.size !== network.nodes.length) fail('E_NETWORK_CONTINUITY', 'canal terminals are disconnected in the authored network');
    }
  }
  for (const network of networks) {
    const crossingIds = new Set();
    for (const crossing of network.crossings) {
      const hasPhysicalCell = network.family === 'canal' && networksById.get(network.id)?.edges.some(edge => edge.coordinateFrame === 'goal-bounds-local-v1');
      object(crossing, hasPhysicalCell
        ? ['id', 'edgeId', 'otherNetworkId', 'otherEdgeId', 'kind', 'walkableOwner', 'utilityAdjacency', 'cell']
        : ['id', 'edgeId', 'otherNetworkId', 'otherEdgeId', 'kind', 'walkableOwner', 'utilityAdjacency'], 'network.crossings[]');
      for (const key of ['id', 'edgeId', 'otherNetworkId', 'otherEdgeId', 'walkableOwner']) id(crossing[key], `crossing.${key}`);
      const other = networksById.get(crossing.otherNetworkId);
      if (crossingIds.has(crossing.id) || !network.edges.some(edge => edge.id === crossing.edgeId)
        || !other || !other.edges.some(edge => edge.id === crossing.otherEdgeId)
        || ![network.id, crossing.otherNetworkId].includes(crossing.walkableOwner)) fail('E_NETWORK_CROSSING', 'crossing references missing or duplicate graph identity');
      crossingIds.add(crossing.id);
      if (hasPhysicalCell) {
        object(crossing.cell, ['coordinateFrame', 'x', 'y'], 'network.crossings[].cell');
        if (crossing.cell.coordinateFrame !== 'goal-bounds-local-v1' || !Number.isSafeInteger(crossing.cell.x)
          || !Number.isSafeInteger(crossing.cell.y) || crossing.cell.x < -16 || crossing.cell.x > 32
          || crossing.cell.y < -16 || crossing.cell.y > 32) {
          fail('E_NETWORK_GEOMETRY', 'canal crossing cell must use a bounded goal-bounds-local-v1 coordinate');
        }
      }
      if (crossing.kind === 'separated-crossing') {
        if (crossing.utilityAdjacency !== false) fail('E_NETWORK_CROSSING', 'separated crossing cannot create utility adjacency');
      } else if (crossing.kind === 'same-family-junction') {
        if (other.family !== network.family || crossing.utilityAdjacency !== true) fail('E_NETWORK_CROSSING', 'junction requires the same family and explicit adjacency');
      } else fail('E_NETWORK_CROSSING', 'unsupported crossing kind');
    }
  }
}

// A signed W02 goal selects the same canonical K1 mechanism as 11.3 without
// altering its compiled descriptor or replacing the authenticated source input.
export function k1BindingForDescriptor(descriptor) {
  const bindings = descriptor?.bindings;
  if (!bindings) return null;
  const goal = bindings.goalBinding;
  if (goal !== undefined) validateGoalFields(bindings);
  if (goal?.entry?.kind !== 'k1-bank-path-offset') return bindings.k1TerminalBinding ?? null;
  const derived = {
    schemaVersion: 'mme-k1-terminal-binding-v1', feature: 'river',
    selector: goal.entry.canonicalFeatureSelector, targetTerminal: goal.target.terminal,
    entryMinimumDownstreamPathEdges: goal.entry.minimumDownstreamPathEdges,
    requireTrueSource: goal.target.requireFullSource,
    bankSelection: 'nearest-cardinal-passable-then-y-x', maxWindowCells: 4096
  };
  if (bindings.k1TerminalBinding && Object.keys(derived).some(key => bindings.k1TerminalBinding[key] !== derived[key])) {
    fail('E_GOAL_IDENTITY', 'K1 and authored goal bindings disagree');
  }
  return derived;
}
