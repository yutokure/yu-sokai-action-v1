import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';

export const MME_CANAL_PRODUCER_VERSION = 'mme-canal-finalmap-producer-v2';
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));
const key = point => `${point.x},${point.y}`;
const passable = (fragment, index) => index >= 0 && fragment.floorMask[index] === 1
  && fragment.wallMask[index] === 0 && fragment.objectCollisionMask[index] === 0;
const directions = Object.freeze([[0,-1],[1,0],[0,1],[-1,0]]);

function fail(code, message) { const error = new Error(message); error.code = code; throw error; }

function indexAt(fragment, point) {
  const { x, y, width, height } = fragment.bounds;
  const lx = point.x, ly = point.y;
  return Number.isSafeInteger(lx) && Number.isSafeInteger(ly) && lx >= 0 && ly >= 0 && lx < width && ly < height
    ? ly * width + lx : -1;
}

function absoluteBoundsToLocal(fragment, bounds) {
  if (!bounds || !Number.isSafeInteger(bounds.x) || !Number.isSafeInteger(bounds.y)) fail('E_NETWORK_GRAPH', 'canal producer has no authenticated Goal bounds');
  return { x: bounds.x - fragment.bounds.x, y: bounds.y - fragment.bounds.y,
    width: bounds.width, height: bounds.height };
}

function insideRect(point, bounds) {
  return point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;
}

function bindingIndex(fragment, layer, material) {
  const table = layer === 'floor' ? fragment.floorBindings : fragment.wallBindings;
  const binding = { materialSet: 'yu-standard-tiles:standard-materials', material };
  const serialized = canonicalMMESerialize(binding);
  const found = table.findIndex(value => value && canonicalMMESerialize(value) === serialized);
  if (found >= 0) return found;
  if (table.length >= 65536) fail('E_NETWORK_GRAPH', `${layer} material binding table is full`);
  table.push(binding);
  return table.length - 1;
}

function canalLayout(fragment, { graph, declarations, goalCertificate }) {
  if (!Array.isArray(graph?.networks) || !Array.isArray(declarations)) fail('E_NETWORK_GRAPH', 'canal Producer requires the typed graph and compiled declarations');
  const goalBounds = absoluteBoundsToLocal(fragment, goalCertificate?.bounds);
  const canalDecls = declarations.filter(row => row?.family === 'canal');
  if (!canalDecls.length) return null;
  const canalGraphs = graph.networks.filter(row => row?.family === 'canal');
  if (canalGraphs.length !== canalDecls.length) fail('E_NETWORK_GRAPH', 'canal graph/declaration count differs');
  const graphNetworks = graph.networks;
  const bridgeCells = new Map();
  for (const crossing of graph.crossings || []) {
    const left = graphNetworks.find(row => row.id === crossing.leftNetwork);
    const right = graphNetworks.find(row => row.id === crossing.rightNetwork);
    if (!left && !right) continue;
    if (crossing.kind !== 'separated-crossing' || crossing.geometry !== 'transverse' || crossing.utilityAdjacency !== false
      || !crossing.cell || !Number.isSafeInteger(crossing.cell.x) || !Number.isSafeInteger(crossing.cell.y)
      || !['horizontal', 'vertical'].includes(crossing.leftIncidence) || !['horizontal', 'vertical'].includes(crossing.rightIncidence)
      || crossing.leftIncidence === crossing.rightIncidence) {
      fail('E_NETWORK_CROSSING', 'canal crossing must be an exact transverse, isolated, declared road-owned bridge');
    }
    const road = left?.family === 'road' ? left : right?.family === 'road' ? right : null;
    const canal = left?.family === 'canal' ? left : right?.family === 'canal' ? right : null;
    if (!road || !canal || crossing.walkableOwner !== road.id) fail('E_NETWORK_CROSSING', 'canal bridge has no walkable road owner');
    const roadEdge = road.edges.find(edge => edge.id === (crossing.leftNetwork === road.id ? crossing.leftEdge : crossing.rightEdge));
    const canalEdge = canal.edges.find(edge => edge.id === (crossing.leftNetwork === canal.id ? crossing.leftEdge : crossing.rightEdge));
    if (!roadEdge?.cells.some(point => point.x === crossing.cell.x && point.y === crossing.cell.y)
      || !canalEdge?.cells.some(point => point.x === crossing.cell.x && point.y === crossing.cell.y)) {
      fail('E_NETWORK_CROSSING', 'bridge cell is detached from its road or canal edge');
    }
    bridgeCells.set(key(crossing.cell), { ...crossing.cell, networkId: canal.id, edgeId: canalEdge.id });
  }
  const waterCells = new Map(), edgeByCell = new Map();
  const banks = new Map();
  for (const network of canalGraphs) {
    const declaration = canalDecls.find(row => row.id === network.id);
    if (!declaration) fail('E_NETWORK_FAMILY', 'canal declaration is missing');
    if (network.nodes.length < 2 || network.edges.length < 1) fail('E_NETWORK_CONTINUITY', 'canal needs connected bank terminals and route edges');
    const connected = new Set([network.nodes[0].id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const edge of network.edges) {
        if (connected.has(edge.from) && !connected.has(edge.to)) { connected.add(edge.to); changed = true; }
        if (connected.has(edge.to) && !connected.has(edge.from)) { connected.add(edge.from); changed = true; }
      }
    }
    if (connected.size !== network.nodes.length) fail('E_NETWORK_CONTINUITY', 'canal edge network is disconnected');
    for (const node of network.nodes) {
      if (!node.cell || indexAt(fragment, node.cell) < 0) fail('E_NETWORK_BANK', 'canal bank terminal is outside the FinalMap');
      banks.set(key(node.cell), node.cell);
    }
    for (const edge of network.edges) {
      const declaredEdge = declaration.edges.find(row => row.id === edge.id);
      if (!declaredEdge || declaredEdge.collisionRole !== 'water-nonwalkable-with-bank') fail('E_NETWORK_FAMILY', 'canal collision role is not water-nonwalkable-with-bank');
      if (!Array.isArray(edge.cells) || edge.cells.length < 3) fail('E_NETWORK_GEOMETRY', 'canal route needs banks on both ends and a water cell');
      for (let i = 0; i < edge.cells.length; i++) {
        const point = edge.cells[i], cellKey = key(point);
        if (indexAt(fragment, point) < 0) fail('E_NETWORK_CONTINUITY', 'canal route leaves the final map');
        if (i > 0 && (Math.abs(point.x - edge.cells[i-1].x) + Math.abs(point.y - edge.cells[i-1].y) !== 1)) {
          fail('E_NETWORK_CONTINUITY', 'canal route has a disconnected cell');
        }
        if (i > 0 && i < edge.cells.length - 1) {
          if (waterCells.has(cellKey) || edgeByCell.has(cellKey)) fail('E_NETWORK_GRAPH', 'canal edges overlap without an authored junction contract');
          edgeByCell.set(cellKey, { network, edge, index: i });
          if (!bridgeCells.has(cellKey)) waterCells.set(cellKey, point);
        }
      }
    }
  }
  if (!waterCells.size) fail('E_NETWORK_WATER', 'canal declaration produces no water cells');
  for (const [cellKey, point] of waterCells) {
    const row = edgeByCell.get(cellKey), path = row.edge.cells, i = row.index;
    const previous = path[i - 1], next = path[i + 1];
    const dx1 = Math.sign(point.x - previous.x), dy1 = Math.sign(point.y - previous.y);
    const dx2 = Math.sign(next.x - point.x), dy2 = Math.sign(next.y - point.y);
    let sideOffsets;
    if (dx1 === dx2 && dy1 === dy2) {
      sideOffsets = dx1 === 0 ? [[-1,0],[1,0]] : [[0,-1],[0,1]];
    } else {
      sideOffsets = [...new Map([[dy1,-dx1],[dy1*-1,dx1],[dy2,-dx2],[dy2*-1,dx2]]
        .map(([x,y]) => [`${x},${y}`,[x,y]])).values()];
    }
    if (sideOffsets.length < 2) fail('E_NETWORK_BANK', 'canal cell does not have two defined bank sides');
    for (const [dx,dy] of sideOffsets) {
      const bank = { x: point.x + dx, y: point.y + dy }, index = indexAt(fragment, bank);
      if (index < 0 || waterCells.has(key(bank))) fail('E_NETWORK_BANK', 'canal bank is outside the map or covered by water');
      banks.set(key(bank), bank);
    }
  }
  const route = new Set((goalCertificate.route || []).map(key));
  const protectedMask = fragment.protectedRouteMask;
  for (const [cellKey, point] of waterCells) {
    const i = indexAt(fragment, point);
    if (insideRect(point, goalBounds) || route.has(cellKey) || protectedMask?.[i] || fragment.objectMap?.[i] || fragment.objectCollisionMask[i]) {
      fail('E_NETWORK_OWNERSHIP', 'water Producer would overwrite a Goal, protected route, or object owner');
    }
  }
  for (const point of bridgeCells.values()) {
    const i = indexAt(fragment, point);
    if (insideRect(point, goalBounds) || fragment.objectMap?.[i] || fragment.objectCollisionMask[i]) {
      fail('E_NETWORK_OWNERSHIP', 'bridge Producer would overwrite a Goal or object owner');
    }
    if (!passable(fragment, i)) fail('E_NETWORK_BRIDGE', 'the authored road crossing is not already a walkable player cell');
  }
  for (const point of banks.values()) {
    if (indexAt(fragment, point) < 0) fail('E_NETWORK_BANK', 'declared canal bank is outside the map');
  }
  return { canalGraphs, bridgeCells: [...bridgeCells.values()].sort((a,b)=>a.y-b.y||a.x-b.x),
    waterCells: [...waterCells.values()].sort((a,b)=>a.y-b.y||a.x-b.x), bankCells: [...banks.values()].sort((a,b)=>a.y-b.y||a.x-b.x) };
}

function writeSet(fragment, layout) {
  return {
    water: layout.waterCells.map(point => { const i = indexAt(fragment, point); return [point.x, point.y,
      fragment.floorMask[i], fragment.wallMask[i], fragment.objectCollisionMask[i],
      fragment.wallBindings?.[fragment.wallMaterialMap[i]]?.material ?? null]; }),
    bridges: layout.bridgeCells.map(point => { const i = indexAt(fragment, point); return [point.x, point.y,
      fragment.floorMask[i], fragment.wallMask[i], fragment.objectCollisionMask[i],
      fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material ?? null]; }),
    banks: layout.bankCells.map(point => { const i = indexAt(fragment, point); return [point.x, point.y,
      fragment.floorMask[i], fragment.wallMask[i], fragment.objectCollisionMask[i]]; })
  };
}

function reachableBanks(fragment, goalCertificate, bankCells) {
  const { width, height } = fragment.bounds, area = width * height;
  if (area > 4096) fail('E_NETWORK_GRAPH', 'canal reachability exceeds the bounded FinalMap');
  const start = goalCertificate?.spawn, startIndex = indexAt(fragment, start || {});
  if (!passable(fragment, startIndex)) fail('E_NETWORK_BANK', 'canal access origin is not a passable player cell');
  const visited = new Uint8Array(area), queue = new Int32Array(area); let head = 0, tail = 0;
  visited[startIndex] = 1; queue[tail++] = startIndex;
  while (head < tail) {
    const at = queue[head++], x = at % width, y = Math.floor(at / width);
    for (const [dx,dy] of directions) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (!visited[next] && passable(fragment, next)) { visited[next] = 1; queue[tail++] = next; }
    }
  }
  for (const bank of bankCells) {
    const at = indexAt(fragment, bank);
    if (!passable(fragment, at) || !visited[at]) fail('E_NETWORK_BANK', 'a declared canal bank is blocked or unreachable from the authored player entry');
  }
}

export function produceCanalFinalMap(fragment, input) {
  const layout = canalLayout(fragment, input);
  if (!layout) return null;
  const wallMaterialIndex = bindingIndex(fragment, 'wall', 'surface-deep-water-as-wall');
  const floorMaterialIndex = bindingIndex(fragment, 'floor', 'surface-wood-floor');
  for (const point of layout.waterCells) {
    const i = indexAt(fragment, point);
    fragment.floorMask[i] = 0; fragment.wallMask[i] = 1; fragment.floorMaterialMap[i] = 0;
    fragment.wallMaterialMap[i] = wallMaterialIndex;
  }
  for (const point of layout.bridgeCells) {
    const i = indexAt(fragment, point);
    fragment.floorMask[i] = 1; fragment.wallMask[i] = 0; fragment.objectCollisionMask[i] = 0;
    fragment.floorMaterialMap[i] = floorMaterialIndex; fragment.wallMaterialMap[i] = 0;
  }
  // Goal, protected K2 routes, and authored map objects were excluded before
  // writes. CSC is verified again by the Gameplay caller after this writer,
  // then the Host grid reader rechecks the same final structure cells.
  reachableBanks(fragment, input.goalCertificate, layout.bankCells);
  const graphSha256 = hash(input.graph), writeSetSha256 = hash(writeSet(fragment, layout));
  return Object.freeze({ schemaVersion: MME_CANAL_PRODUCER_VERSION, status: 'PRODUCED', graphSha256, writeSetSha256,
    waterCellCount: layout.waterCells.length, bridgeCellCount: layout.bridgeCells.length, bankCellCount: layout.bankCells.length,
    waterCells: Object.freeze(layout.waterCells.map(point => Object.freeze({ ...point }))),
    bridgeCells: Object.freeze(layout.bridgeCells.map(point => Object.freeze({ ...point }))),
    bankCells: Object.freeze(layout.bankCells.map(point => Object.freeze({ ...point }))) });
}

export function verifyCanalFinalMap(fragment, input) {
  const layout = canalLayout(fragment, input);
  if (!layout) return null;
  for (const point of layout.waterCells) {
    const i = indexAt(fragment, point);
    if (fragment.floorMask[i] !== 0 || fragment.wallMask[i] !== 1 || fragment.objectCollisionMask[i] !== 0
      || fragment.wallBindings?.[fragment.wallMaterialMap[i]]?.material !== 'surface-deep-water-as-wall') {
      fail('E_NETWORK_WATER', 'canal water cell is missing its blocked FinalMap collision and water terrain binding');
    }
  }
  for (const point of layout.bridgeCells) {
    const i = indexAt(fragment, point);
    if (fragment.floorMask[i] !== 1 || fragment.wallMask[i] !== 0 || fragment.objectCollisionMask[i] !== 0
      || fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material !== 'surface-wood-floor') {
      fail('E_NETWORK_BRIDGE', 'declared canal bridge is not a walkable wood-deck cell in the final collision map');
    }
  }
  reachableBanks(fragment, input.goalCertificate, layout.bankCells);
  const graphSha256 = hash(input.graph), writeSetSha256 = hash(writeSet(fragment, layout));
  if (input.producerReceipt?.schemaVersion !== MME_CANAL_PRODUCER_VERSION || input.producerReceipt.status !== 'PRODUCED'
    || !Array.isArray(input.producerReceipt.waterCells) || !Array.isArray(input.producerReceipt.bridgeCells) || !Array.isArray(input.producerReceipt.bankCells)
    || input.producerReceipt.graphSha256 !== graphSha256 || input.producerReceipt.writeSetSha256 !== writeSetSha256
    || input.producerReceipt.waterCellCount !== layout.waterCells.length || input.producerReceipt.bridgeCellCount !== layout.bridgeCells.length
    || input.producerReceipt.bankCellCount !== layout.bankCells.length
    || hash(input.producerReceipt.waterCells) !== hash(layout.waterCells)
    || hash(input.producerReceipt.bridgeCells) !== hash(layout.bridgeCells)
    || hash(input.producerReceipt.bankCells) !== hash(layout.bankCells)) {
    fail('E_NETWORK_WATER', 'canal Producer receipt does not match the verified final water/bridge write set');
  }
  return Object.freeze({ schemaVersion: 'mme-canal-finalmap-certificate-v2', status: 'POSTWRITE_VERIFIED',
    descriptorSha256: input.goalCertificate.descriptorSha256, finalMapSHA: input.goalCertificate.finalMapSHA,
    graphSha256, writeSetSha256, waterCells: layout.waterCells.length, bridgeCells: layout.bridgeCells.length,
    banks: layout.bankCells.length, allBanksReachable: true, waterBlocked: true, declaredBridgeWalkable: true,
    waterMaterial: 'surface-deep-water-as-wall', bridgeMaterial: 'surface-wood-floor' });
}

export function verifyCanalGridMaterialization(receipt, fragment, graph, grid) {
  if (receipt?.schemaVersion !== MME_CANAL_PRODUCER_VERSION || receipt.status !== 'PRODUCED'
    || !Array.isArray(receipt.waterCells) || !Array.isArray(receipt.bridgeCells) || !Array.isArray(receipt.bankCells)
    || receipt.waterCellCount !== receipt.waterCells.length || receipt.bridgeCellCount !== receipt.bridgeCells.length
    || receipt.bankCellCount !== receipt.bankCells.length || !graph || !Array.isArray(graph.networks) || hash(graph) !== receipt.graphSha256
    || !Array.isArray(grid) || grid.length !== fragment.bounds.height
    || grid.some(row => !Array.isArray(row) || row.length !== fragment.bounds.width)) {
    fail('E_NETWORK_BRIDGE', 'Host grid has no matching canal Producer receipt or bounded dimensions');
  }
  const toIndex = point => indexAt(fragment, point);
  const gridAt = point => {
    const i = toIndex(point);
    return i < 0 ? null : grid[Math.floor(i / fragment.bounds.width)][i % fragment.bounds.width];
  };
  for (const point of receipt.waterCells) {
    const i = toIndex(point);
    if (i < 0 || fragment.floorMask[i] !== 0 || fragment.wallMask[i] !== 1 || fragment.objectCollisionMask[i] !== 0
      || fragment.wallBindings?.[fragment.wallMaterialMap[i]]?.material !== 'surface-deep-water-as-wall' || gridAt(point) !== 1) {
      fail('E_NETWORK_WATER', 'Host collision grid or FinalMap made a declared canal water cell passable or lost its water terrain');
    }
  }
  for (const point of receipt.bridgeCells) {
    const i = toIndex(point);
    if (i < 0 || fragment.floorMask[i] !== 1 || fragment.wallMask[i] !== 0 || fragment.objectCollisionMask[i] !== 0
      || fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material !== 'surface-wood-floor' || gridAt(point) !== 0) {
      fail('E_NETWORK_BRIDGE', 'Host collision grid blocks a declared bridge or the FinalMap lost its walkable deck');
    }
  }
  for (const point of receipt.bankCells) {
    const i = toIndex(point);
    if (i < 0 || fragment.floorMask[i] !== 1 || fragment.wallMask[i] !== 0 || fragment.objectCollisionMask[i] !== 0 || gridAt(point) !== 0) {
      fail('E_NETWORK_BRIDGE', 'Host collision grid blocks a declared walkable bank');
    }
  }
  const road = graph?.networks?.find(network => network.family === 'road');
  const canal = graph?.networks?.find(network => network.family === 'canal');
  const movementPaths = [];
  for (const bridge of receipt.bridgeCells) {
    const edge = road?.edges?.find(candidate => candidate.cells.some(point => key(point) === key(bridge)));
    const waterEdge = canal?.edges?.find(candidate => candidate.id === bridge.edgeId
      && candidate.cells.some(point => key(point) === key(bridge)));
    const crossing = graph?.crossings?.find(row => key(row.cell || {}) === key(bridge));
    if (!edge || !waterEdge || !crossing || crossing.walkableOwner !== road.id || crossing.utilityAdjacency !== false) {
      fail('E_NETWORK_BRIDGE', 'Host bridge cell is not the exact declared road/canal crossing');
    }
    for (const point of edge.cells) {
      if (gridAt(point) !== 0) fail('E_NETWORK_BRIDGE', 'Host collision grid blocks the declared player movement path across the bridge');
    }
    movementPaths.push(edge.cells.length);
  }
  return Object.freeze({schemaVersion: 'mme-canal-host-grid-handoff-v1', status: 'HOST_GRID_VERIFIED',
    waterCells: receipt.waterCells.length, bridgeCells: receipt.bridgeCells.length, bankCells: receipt.bankCells.length,
    roadMovementPathCells: movementPaths, allDeclaredBanksWalkable: true, allDeclaredBridgesWalkable: true,
    allCanalWaterBlocked: true});
}
