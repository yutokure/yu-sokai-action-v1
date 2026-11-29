import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';

export const MME_COOPERATIVE_PLACEMENT_VERSION = 'mme-cooperative-placement-v2';
const RIGID_TRANSLATION = 'owner-safe-rigid-translation-v1';
const FLOOR_UNDERLAY_TRANSLATION = 'owner-safe-rigid-translation-v2-floor-underlay';
const POLICY_KEYS = ['schemaVersion', 'strategy', 'groupId', 'placementRole', 'originRegion',
  'minimumGroupSeparationX', 'maxTranslationManhattan', 'maxSearchVisits'];
const REGION_KEYS = ['x', 'y', 'width', 'height'];
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));
const clone = value => ArrayBuffer.isView(value) ? new value.constructor(value)
  : Array.isArray(value) ? value.slice() : value;

function fail(code, message, details = null) {
  const error = new TypeError(message);
  error.code = code;
  if (details) error.details = details;
  throw error;
}

export function validateMMECooperativePlacement(policy, binding = null) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)
      || Object.keys(policy).length !== POLICY_KEYS.length || POLICY_KEYS.some(key => !Object.hasOwn(policy, key))) {
    fail('E_MME_COOPERATIVE_CONTRACT', 'cooperativePlacement requires the exact v2 rigid-translation contract fields');
  }
  const region = policy.originRegion;
  if (!region || typeof region !== 'object' || Array.isArray(region)
      || Object.keys(region).length !== REGION_KEYS.length || REGION_KEYS.some(key => !Object.hasOwn(region, key))) {
    fail('E_MME_COOPERATIVE_CONTRACT', 'cooperativePlacement.originRegion requires exact x, y, width, and height fields');
  }
  if (policy.schemaVersion !== MME_COOPERATIVE_PLACEMENT_VERSION
      || ![RIGID_TRANSLATION, FLOOR_UNDERLAY_TRANSLATION].includes(policy.strategy)
      || typeof policy.groupId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(policy.groupId)
      || !['west', 'east', 'unconstrained'].includes(policy.placementRole)
      || !REGION_KEYS.slice(0, 2).every(key => Number.isSafeInteger(region[key]))
      || !Number.isSafeInteger(region.width) || !Number.isSafeInteger(region.height)
      || region.width < 1 || region.height < 1 || region.width * region.height > 4096
      || !Number.isSafeInteger(policy.minimumGroupSeparationX) || policy.minimumGroupSeparationX < 0 || policy.minimumGroupSeparationX > 256
      || !Number.isSafeInteger(policy.maxTranslationManhattan) || policy.maxTranslationManhattan < 0 || policy.maxTranslationManhattan > 64
      || !Number.isSafeInteger(policy.maxSearchVisits) || policy.maxSearchVisits < 1 || policy.maxSearchVisits > 100000) {
    fail('E_MME_COOPERATIVE_CONTRACT', 'cooperativePlacement uses an unsupported strategy or exceeds bounded placement/search limits');
  }
  if (binding && (binding.sourceType !== 'generator' || binding.patchPolicy?.collisionAuthority !== 'local-source'
      || binding.patchPolicy?.editMask || binding.scope?.bounds?.width * binding.scope?.bounds?.height > 256)) {
    fail('E_MME_COOPERATIVE_CONTRACT', 'cooperative placement requires one bounded, non-sparse local Generator collision source');
  }
  return policy;
}

function indexAt(fragment, x, y) {
  const { x: ox, y: oy, width, height } = fragment.bounds;
  const lx = x - ox, ly = y - oy;
  return lx < 0 || ly < 0 || lx >= width || ly >= height ? -1 : ly * width + lx;
}

function neighbors(index, bounds) {
  const x = index % bounds.width, y = Math.floor(index / bounds.width);
  return [y > 0 ? index - bounds.width : -1, x > 0 ? index - 1 : -1,
    x + 1 < bounds.width ? index + 1 : -1, y + 1 < bounds.height ? index + bounds.width : -1].filter(n => n >= 0);
}

function componentGroups(mask, bounds) {
  const seen = new Uint8Array(mask.length), groups = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head], bounds)) {
      if (!mask[next] || seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
    groups.push(queue);
  }
  return groups;
}

function bindingBounds(entry) {
  return entry.spec?.bounds ?? entry.binding.scope?.bounds ?? entry.fragment.bounds;
}

function outputCells(source) {
  const bounds = source.bounds, area = bounds.width * bounds.height, cells = [];
  for (let index = 0; index < area; index++) {
    const channels = {
      floor: Number(source.floorMask?.[index] ?? 0), wall: Number(source.wallMask?.[index] ?? 0),
      objectCollision: Number(source.objectCollisionMask?.[index] ?? 0), object: Number(source.objectMap?.[index] ?? 0),
      decoration: Number(source.decorationMap?.[index] ?? 0)
    };
    if (!Object.values(channels).some(Boolean)) continue;
    cells.push({ index, x: index % bounds.width, y: Math.floor(index / bounds.width), channels,
      floorAsset: source.floorBindings?.[source.floorMaterialMap?.[index]]?.asset ?? null,
      wallAsset: source.wallBindings?.[source.wallMaterialMap?.[index]]?.asset ?? null,
      objectAsset: source.objectBindings?.[source.objectMap?.[index]]?.asset ?? null,
      decorationAsset: source.decorationBindings?.[source.decorationMap?.[index]]?.asset ?? null });
  }
  return cells;
}

function ownerState(fragment, index) {
  return {
    floor: fragment.floorMask[index], wall: fragment.wallMask[index], object: fragment.objectMap[index],
    objectCollision: fragment.objectCollisionMask[index], decoration: fragment.decorationMap[index],
    floorAsset: fragment.floorBindings?.[fragment.floorMaterialMap[index]]?.asset ?? null,
    wallAsset: fragment.wallBindings?.[fragment.wallMaterialMap[index]]?.asset ?? null,
    decorationAsset: fragment.decorationBindings?.[fragment.decorationMap[index]]?.asset ?? null
  };
}

function same(left, right) {
  return canonicalMMESerialize(left) === canonicalMMESerialize(right);
}

function ownerCoreState(state) {
  const { decoration, decorationAsset, ...core } = state;
  return core;
}

function verifyOwnerSnapshot(fragment, snapshot, sourceDecorationAssets) {
  const after = ownerState(fragment, snapshot.targetIndex);
  if (!same(ownerCoreState(after), ownerCoreState(snapshot.ownerState))) {
    fail('E_MME_COOPERATIVE_OWNER_MUTATION', 'final Gameplay changed a protected Geography/route collision or material owner cell', {
      x: snapshot.x, y: snapshot.y, semanticOwner: snapshot.semanticOwner ?? null,
      protectedRoute: snapshot.protectedRoute ?? null,
      expectedBeforeMME: snapshot.ownerState, actualFinalMap: after
    });
  }
  const beforeDecoration = snapshot.ownerState.decorationAsset;
  if ((beforeDecoration && after.decorationAsset !== beforeDecoration)
      || (after.decorationAsset && sourceDecorationAssets.includes(after.decorationAsset))) {
    fail('E_MME_COOPERATIVE_OWNER_DECORATION', 'final Gameplay replaced a protected natural decoration or applied a PL20 decoration over its owner', {
      x: snapshot.x, y: snapshot.y, expectedDecoration: beforeDecoration,
      actualDecoration: after.decorationAsset, sourceDecorationAssets
    });
  }
  return beforeDecoration === after.decorationAsset ? null : {
    x: snapshot.x, y: snapshot.y, before: beforeDecoration, after: after.decorationAsset,
    allowedBy: 'nonblocking final owner decoration overlay; collision/material owner unchanged'
  };
}

function rectanglesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y;
}

function candidateAllowed(entry, origin, context, occupiedPatchCells, sourceOutput, rejections) {
  const source = entry.fragment, sourceBounds = source.bounds, targetBounds = { ...sourceBounds, x: origin.x, y: origin.y };
  const { fragment, formalLandMask, semanticOwnershipMask, protectedRouteMask, canonicalBounds } = context;
  const scope = bindingBounds(entry);
  const distance = Math.abs(origin.x - scope.x) + Math.abs(origin.y - scope.y);
  const policy = entry.binding.patchPolicy.cooperativePlacement;
  const reject = reason => { rejections[reason] = (rejections[reason] ?? 0) + 1; return null; };
  if (distance > policy.maxTranslationManhattan) return reject('translation-limit');
  if (targetBounds.x <= fragment.bounds.x || targetBounds.y <= fragment.bounds.y
      || targetBounds.x + targetBounds.width - 1 >= fragment.bounds.x + fragment.bounds.width - 1
      || targetBounds.y + targetBounds.height - 1 >= fragment.bounds.y + fragment.bounds.height - 1
      || targetBounds.x <= canonicalBounds.x || targetBounds.y <= canonicalBounds.y
      || targetBounds.x + targetBounds.width - 1 >= canonicalBounds.x + canonicalBounds.width - 1
      || targetBounds.y + targetBounds.height - 1 >= canonicalBounds.y + canonicalBounds.height - 1) return reject('window-seam');
  const targets = [], omitted = [];
  for (const cell of sourceOutput) {
    if (cell.x === 0 || cell.y === 0 || cell.x === sourceBounds.width - 1 || cell.y === sourceBounds.height - 1) continue;
    const x = origin.x + cell.x, y = origin.y + cell.y, target = indexAt(fragment, x, y);
    let blockedBy = null;
    if (target < 0) blockedBy = 'outside-gameplay';
    else if (!formalLandMask[target]) blockedBy = 'non-land';
    else if (semanticOwnershipMask[target]) blockedBy = 'geography-owner';
    else if (protectedRouteMask[target] || fragment.protectedRouteMask?.[target]) blockedBy = 'protected-route';
    const priorOutputs = occupiedPatchCells.get(`${x},${y}`) ?? [];
    const underlayProducers = priorOutputs.filter(output => output.sourceType === 'generator'
      && output.sourceRef?.startsWith('worldgen-biomes:')
      && output.channels.floor && !output.channels.wall && !output.channels.objectCollision
      && !output.channels.object && !output.channels.decoration);
    const mayOverlayNaturalFloor = policy.strategy === FLOOR_UNDERLAY_TRANSLATION
      && cell.channels.wall && priorOutputs.length > 0 && underlayProducers.length === priorOutputs.length;
    if (!blockedBy && priorOutputs.length && !mayOverlayNaturalFloor) blockedBy = 'other-producer-output';
    else if (fragment.wallMask[target]) blockedBy = 'existing-wall';
    else if (fragment.objectCollisionMask[target]) blockedBy = 'existing-object-collision';
    else if (fragment.objectMap[target]) blockedBy = 'existing-object';
    else if (fragment.decorationMap[target]) blockedBy = 'existing-decoration';
    else if ((cell.channels.object || cell.channels.decoration)
        && (fragment.wallMask[target] || (!fragment.floorMask[target] && !cell.channels.floor))) blockedBy = 'incompatible-object-surface';
    if (!blockedBy && (x === fragment.bounds.x || y === fragment.bounds.y
        || x === fragment.bounds.x + fragment.bounds.width - 1 || y === fragment.bounds.y + fragment.bounds.height - 1
        || x === canonicalBounds.x || y === canonicalBounds.y
        || x === canonicalBounds.x + canonicalBounds.width - 1 || y === canonicalBounds.y + canonicalBounds.height - 1)) blockedBy = 'cell-seam';
    const critical = Boolean(cell.channels.wall || cell.channels.object || cell.channels.objectCollision);
    if (blockedBy && critical) return reject(`required-${blockedBy}`);
    if (blockedBy) omitted.push({ ...cell, x, y, targetIndex: target, reason: blockedBy });
    else targets.push({ ...cell, x, y, targetIndex: target,
      ...(mayOverlayNaturalFloor ? { underlayProducerIds: underlayProducers.map(row => row.bindingId).sort() } : {}) });
  }
  return { bounds: targetBounds, distance, targets, omitted };
}

function candidateRows(entry, context, occupiedPatchCells) {
  const policy = entry.binding.patchPolicy.cooperativePlacement, source = entry.fragment;
  const sourceOutput = outputCells(source);
  if (!sourceOutput.length || source.wallMask?.length !== source.bounds.width * source.bounds.height) {
    fail('E_MME_COOPERATIVE_SOURCE', `${entry.binding.bindingId}: source has no bounded wall/body output`);
  }
  for (let index = 0; index < source.wallMask.length; index++) if (source.wallMask[index]) {
    const x = index % source.bounds.width, y = Math.floor(index / source.bounds.width);
    if (x === 0 || y === 0 || x === source.bounds.width - 1 || y === source.bounds.height - 1) {
      fail('E_MME_COOPERATIVE_SOURCE', `${entry.binding.bindingId}: rigidly translated wall body touches the Producer seam`);
    }
  }
  for (const cell of sourceOutput) {
    if (cell.channels.objectCollision && !cell.channels.object) {
      fail('E_MME_COOPERATIVE_SOURCE', `${entry.binding.bindingId}: source emits object collision without its Producer object owner`);
    }
    if ((cell.channels.object || cell.channels.decoration) && cell.channels.wall) {
      fail('E_MME_COOPERATIVE_SOURCE', `${entry.binding.bindingId}: source object/decor output overlaps a wall cell that the final writer cannot preserve`);
    }
    if (cell.channels.decoration && (cell.channels.objectCollision || cell.channels.object && cell.channels.objectCollision)) {
      fail('E_MME_COOPERATIVE_SOURCE', `${entry.binding.bindingId}: source decoration overlaps a colliding object output`);
    }
  }
  const region = policy.originRegion, scope = bindingBounds(entry), candidates = [], rejections = {};
  for (let y = region.y; y < region.y + region.height; y++) for (let x = region.x; x < region.x + region.width; x++) {
    const candidate = candidateAllowed(entry, { x, y }, context, occupiedPatchCells, sourceOutput, rejections);
    if (candidate) candidates.push(candidate);
  }
  candidates.sort((a, b) => a.omitted.length - b.omitted.length || a.distance - b.distance || a.bounds.y - b.bounds.y || a.bounds.x - b.bounds.x);
  if (!candidates.length) fail('E_MME_COOPERATIVE_PLACEMENT', `${entry.binding.bindingId}: no full-shape PL20 placement preserves Geography owners and source cells inside the signed region`, {
    bindingId: entry.binding.bindingId, sourceBounds: scope, originRegion: region, outputCellCount: sourceOutput.length,
    maxTranslationManhattan: policy.maxTranslationManhattan,
    sourceChannels: Object.fromEntries(['floor', 'wall', 'objectCollision', 'object', 'decoration'].map(key =>
      [key, sourceOutput.reduce((sum, row) => sum + Number(Boolean(row.channels[key])), 0)])),
    candidateRejections: rejections
  });
  return candidates;
}

function groupPlacementCompatible(current, candidate, previous, prior) {
  const gap = current.binding.patchPolicy.cooperativePlacement.minimumGroupSeparationX;
  const role = current.binding.patchPolicy.cooperativePlacement.placementRole;
  const priorRole = previous.entry.binding.patchPolicy.cooperativePlacement.placementRole;
  if (role === 'west' && priorRole === 'east') return candidate.bounds.x + candidate.bounds.width + gap <= previous.bounds.x;
  if (role === 'east' && priorRole === 'west') return prior.bounds.x + prior.bounds.width + gap <= candidate.bounds.x;
  return !rectanglesOverlap(candidate.bounds, previous.bounds);
}

function selectGroupPlacement(entries, candidateLists, visitLimit) {
  const order = entries.map((entry, index) => ({ entry, index, candidates: candidateLists[index] }))
    .sort((a, b) => a.candidates.length - b.candidates.length || a.entry.binding.bindingId.localeCompare(b.entry.binding.bindingId, 'en'));
  const chosen = new Map();
  let visits = 0;
  const search = depth => {
    if (depth === order.length) return true;
    const current = order[depth];
    for (const candidate of current.candidates) {
      if (++visits > visitLimit) return false;
      const compatible = [...chosen.values()].every(previous => groupPlacementCompatible(current.entry, candidate, previous, previous));
      if (!compatible) continue;
      chosen.set(current.index, { ...candidate, entry: current.entry });
      if (search(depth + 1)) return true;
      chosen.delete(current.index);
      if (visits > visitLimit) return false;
    }
    return false;
  };
  const found = search(0);
  return { selected: found ? chosen : null, visits };
}

export function coordinateMMECooperativeSources(patches, context) {
  const enabled = patches.filter(entry => entry.binding.patchPolicy?.cooperativePlacement);
  if (!enabled.length) return { patches, receipt: null };
  enabled.forEach(entry => validateMMECooperativePlacement(entry.binding.patchPolicy.cooperativePlacement, entry.binding));

  const groups = new Map();
  for (const entry of enabled) {
    const id = entry.binding.patchPolicy.cooperativePlacement.groupId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(entry);
  }
  const planned = new Map(), receipts = [];
  for (const [groupId, rawEntries] of [...groups].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const entries = rawEntries.slice().sort((a, b) => a.binding.bindingId.localeCompare(b.binding.bindingId, 'en'));
    const policy = entries[0].binding.patchPolicy.cooperativePlacement;
    const commonPolicy = ({ originRegion, placementRole, ...rest }) => rest;
    if (entries.some(entry => !same(commonPolicy(entry.binding.patchPolicy.cooperativePlacement), commonPolicy(policy)))) {
      fail('E_MME_COOPERATIVE_CONTRACT', `${groupId}: all members of a cooperative placement group must use the same signed search policy`);
    }
    const memberIds = new Set(entries.map(entry => entry.binding.bindingId));
    const occupiedPatchCells = new Map();
    for (const entry of patches.filter(candidate => !memberIds.has(candidate.binding.bindingId))) {
      const bounds = entry.fragment.bounds;
      for (const cell of outputCells(entry.fragment)) {
        if (cell.x === 0 || cell.y === 0 || cell.x === bounds.width - 1 || cell.y === bounds.height - 1) continue;
        const key = `${bounds.x + cell.x},${bounds.y + cell.y}`;
        if (!occupiedPatchCells.has(key)) occupiedPatchCells.set(key, []);
        occupiedPatchCells.get(key).push({ bindingId: entry.binding.bindingId,
          sourceType: entry.binding.sourceType, sourceRef: entry.binding.sourceRef, channels: cell.channels });
      }
    }
    const candidateLists = entries.map(entry => candidateRows(entry, context, occupiedPatchCells));
    const search = selectGroupPlacement(entries, candidateLists, policy.maxSearchVisits);
    if (!search.selected) fail('E_MME_COOPERATIVE_PLACEMENT', `${groupId}: no non-overlapping full-shape placement exists within the signed candidate/search bounds`, {
      groupId, bindingIds: entries.map(entry => entry.binding.bindingId), candidateCounts: candidateLists.map(rows => rows.length),
      searchVisits: search.visits, searchBudget: policy.maxSearchVisits
    });

    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index], selected = search.selected.get(index), source = entry.fragment;
      const originalBounds = { ...source.bounds }, targetBounds = { ...selected.bounds };
      const protectedCells = [];
      const sourceOutput = outputCells(source);
      const sourceDecorationAssets = [...new Set(sourceOutput.map(cell => cell.decorationAsset).filter(Boolean))].sort();
      for (const cell of sourceOutput) {
        const x = originalBounds.x + cell.x, y = originalBounds.y + cell.y, target = indexAt(context.fragment, x, y);
        if (target >= 0 && (context.semanticOwnershipMask[target] || context.protectedRouteMask[target] || context.fragment.protectedRouteMask?.[target])) {
          protectedCells.push({ x, y, targetIndex: target, ownerState: ownerState(context.fragment, target),
            sourceDecorationAssets,
            semanticOwner: Boolean(context.semanticOwnershipMask[target]), protectedRoute: Boolean(context.protectedRouteMask[target] || context.fragment.protectedRouteMask?.[target]) });
        }
      }
      const bodyGroups = componentGroups(source.wallMask, source.bounds);
      const componentByIndex = new Int16Array(source.wallMask.length).fill(-1);
      bodyGroups.forEach((group, componentId) => group.forEach(cellIndex => { componentByIndex[cellIndex] = componentId; }));
      const bodyCells = [];
      for (let sourceIndex = 0; sourceIndex < source.wallMask.length; sourceIndex++) if (source.wallMask[sourceIndex]) {
        bodyCells.push({ x: targetBounds.x + sourceIndex % source.bounds.width,
          y: targetBounds.y + Math.floor(sourceIndex / source.bounds.width),
          componentId: componentByIndex[sourceIndex],
          wallAsset: source.wallBindings?.[source.wallMaterialMap?.[sourceIndex]]?.asset ?? null });
      }
      const targetCells = selected.targets.map(cell => ({ x: cell.x, y: cell.y, channels: cell.channels,
        floorAsset: cell.floorAsset, wallAsset: cell.wallAsset, objectAsset: cell.objectAsset,
        decorationAsset: cell.decorationAsset, underlayProducerIds: cell.underlayProducerIds ?? [],
        decorationApplied: Boolean(cell.channels.decoration && !cell.channels.wall && !cell.channels.objectCollision) }));
      const ignoredSeamOutputCellCount = outputCells(source).filter(cell => cell.x === 0 || cell.y === 0
        || cell.x === source.bounds.width - 1 || cell.y === source.bounds.height - 1).length;
      const omittedCells = selected.omitted.map(cell => ({ x: cell.x, y: cell.y, sourceX: cell.x - targetBounds.x,
        sourceY: cell.y - targetBounds.y, reason: cell.reason,
        targetIndex: cell.targetIndex,
        ownerState: cell.targetIndex >= 0 ? ownerState(context.fragment, cell.targetIndex) : null,
        sourceDecorationAssets }));
      const receipt = { bindingId: entry.binding.bindingId, groupId, status: 'RIGIDLY_PRECOORDINATED',
        originalBounds, targetBounds, manhattanTranslation: selected.distance,
        sourceOutputCellCount: outputCells(source).length,
        writerEligibleCellCount: selected.targets.length + selected.omitted.length,
        ignoredSeamOutputCellCount,
        outputCellCount: selected.targets.length, omittedSupportCellCount: selected.omitted.length, bodyCellCount: bodyCells.length,
        underlayOverlayCellCount: targetCells.filter(cell => cell.underlayProducerIds.length).length,
        underlayOverlayProducers: [...new Set(targetCells.flatMap(cell => cell.underlayProducerIds))].sort(),
        sourceComponentSizes: bodyGroups.map(group => group.length),
        sourceMaskSha256: hash({ bounds: { width: source.bounds.width, height: source.bounds.height }, floorMask: Array.from(source.floorMask), wallMask: Array.from(source.wallMask) }),
        targetCells, omittedCells, bodyCells, protectedCells, searchVisits: search.visits,
        searchBudget: policy.maxSearchVisits };
      receipts.push(receipt);
      const movedSource = { ...source, bounds: targetBounds };
      if (selected.omitted.length) {
        if (source.floorMask) movedSource.floorMask = new source.floorMask.constructor(source.floorMask);
        if (source.decorationMap) movedSource.decorationMap = new source.decorationMap.constructor(source.decorationMap);
        for (const cell of selected.omitted) {
          if (cell.channels.floor && movedSource.floorMask) movedSource.floorMask[cell.index] = 0;
          if (cell.channels.decoration && movedSource.decorationMap) movedSource.decorationMap[cell.index] = 0;
        }
      }
      planned.set(entry.binding.bindingId, { ...entry, fragment: movedSource });
    }
  }

  const strategies = [...new Set(enabled.map(entry => entry.binding.patchPolicy.cooperativePlacement.strategy))].sort();
  return { patches: patches.map(entry => planned.get(entry.binding.bindingId) ?? entry),
    receipt: Object.freeze({ schemaVersion: MME_COOPERATIVE_PLACEMENT_VERSION,
      strategy: strategies.length === 1 ? strategies[0] : 'multiple-cooperative-strategies-v2', receipts: Object.freeze(receipts) }) };
}

export function verifyMMECooperativeFinalMap(fragment, receipt) {
  if (!receipt || receipt.schemaVersion !== MME_COOPERATIVE_PLACEMENT_VERSION) return null;
  const verified = receipt.receipts.map(row => {
    const bodyComponentCounts = new Int32Array(row.sourceComponentSizes.length);
    const bodyMap = new Set(row.bodyCells.map(cell => `${cell.x},${cell.y}`));
    for (const cell of row.bodyCells) {
      const index = indexAt(fragment, cell.x, cell.y);
      if (index < 0 || !fragment.wallMask[index] || fragment.floorMask[index]) {
        fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: a rigidly translated PL20 body cell is absent from final Gameplay`, { cell });
      }
      const wallAsset = fragment.wallBindings?.[fragment.wallMaterialMap[index]]?.asset ?? null;
      if (cell.wallAsset && wallAsset !== cell.wallAsset) fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: a translated body cell lost its source wall material`, { cell, wallAsset });
      bodyComponentCounts[cell.componentId]++;
    }
    if (bodyComponentCounts.some((count, componentId) => count !== row.sourceComponentSizes[componentId])) {
      fail('E_MME_COOPERATIVE_COMPONENT_SHAPE', `${row.bindingId}: final Gameplay changed the source body's four-neighbour component sizes`);
    }
    for (const cell of row.targetCells) {
      const index = indexAt(fragment, cell.x, cell.y);
      if (index < 0) fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: translated Producer output lies outside final Gameplay`, { cell });
      if (cell.channels.floor && !cell.channels.wall && (!fragment.floorMask[index]
          || (cell.floorAsset && fragment.floorBindings?.[fragment.floorMaterialMap[index]]?.asset !== cell.floorAsset))) {
        fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: translated web/floor output is absent or has the wrong material`, { cell });
      }
      if (cell.channels.wall && !bodyMap.has(`${cell.x},${cell.y}`)) {
        fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: source wall output is missing from the authenticated body receipt`, { cell });
      }
      if (cell.channels.object) {
        const asset = fragment.objectBindings?.[fragment.objectMap[index]]?.asset ?? null;
        if (!fragment.objectMap[index] || (cell.objectAsset && asset !== cell.objectAsset)
            || fragment.objectCollisionMask[index] !== cell.channels.objectCollision) {
          fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: translated Producer object/collision output is absent or changed`, { cell, asset });
        }
      }
      if (cell.decorationApplied) {
        const asset = fragment.decorationBindings?.[fragment.decorationMap[index]]?.asset ?? null;
        if (!fragment.decorationMap[index] || (cell.decorationAsset && asset !== cell.decorationAsset)) {
          fail('E_MME_COOPERATIVE_FINAL_MAP', `${row.bindingId}: translated Producer decoration output is absent or changed`, { cell, asset });
        }
      }
    }
    const allowedDecorationOverlays = [];
    for (const cell of row.protectedCells) {
      const overlay = verifyOwnerSnapshot(fragment, cell, cell.sourceDecorationAssets);
      if (overlay) allowedDecorationOverlays.push(overlay);
    }
    for (const cell of row.omittedCells) {
      const index = indexAt(fragment, cell.x, cell.y);
      if (cell.ownerState) {
        if (index < 0) fail('E_MME_COOPERATIVE_OWNER_MUTATION', `${row.bindingId}: a cell skipped for owner protection left the final Gameplay window`, { x: cell.x, y: cell.y });
        const overlay = verifyOwnerSnapshot(fragment, { ...cell, targetIndex: index }, cell.sourceDecorationAssets);
        if (overlay) allowedDecorationOverlays.push(overlay);
      }
    }
    return { bindingId: row.bindingId, status: 'PASS', groupId: row.groupId,
      targetBounds: row.targetBounds, bodyCellCount: row.bodyCellCount,
      componentSizes: [...row.sourceComponentSizes], protectedOwnerCellsPreserved: row.protectedCells.length + row.omittedCells.length,
      omittedSupportCellCount: row.omittedSupportCellCount, allowedOwnerDecorationOverlays: allowedDecorationOverlays };
  });
  return { status: 'PASS', rows: verified };
}
