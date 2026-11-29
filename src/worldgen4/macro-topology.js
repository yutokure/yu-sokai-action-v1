// Canonical macro-edge traversal declarations (Gate F, WG4-CONN-01).
//
// Which macro adjacencies are traversable is a pure symmetric function of
// the canonical edge identity (orientation + min macro coords) and the
// architecture kind. The existence of connector geometry on a shared edge
// never claims traversal: carve follows the declared traversal set exactly,
// so no architecture silently degrades to an unconditional N/E/S/W grid.
//
// Orientation vocabulary follows canonicalConnector in macro-world-plan.js:
// orientation "vertical" is the shared edge between east-west neighbours,
// orientation "horizontal" is the shared edge between north-south neighbours.
// Policy ids prefixed with "ew" constrain vertical edges, ids prefixed
// with "ns" constrain horizontal edges. Every kind below keeps the macro
// cell graph connected: either both axes are open, or one axis is fully open
// and the other opens on a periodic row/column pattern that always links
// adjacent lines (WG4-REPAIR-03: playability is a topology guarantee, not a
// repair side effect).

import { WORLD_ARCHITECTURE_TYPES } from '../mods3/constants.js';

function positiveModulo(value, divisor) {
  return ((Math.floor(value) % divisor) + divisor) % divisor;
}

const EDGE_POLICIES = {
  all: () => true,
  evenY: (x, y) => positiveModulo(y, 2) === 0,
  oddY: (x, y) => positiveModulo(y, 2) !== 0,
  evenX: (x, y) => positiveModulo(x, 2) === 0,
  oddX: (x, y) => positiveModulo(x, 2) !== 0,
  checker: (x, y) => positiveModulo(x + y, 2) === 0,
  checkerOdd: (x, y) => positiveModulo(x + y, 2) !== 0,
  diag: (x, y) => positiveModulo(x - y, 2) === 0,
  diagOdd: (x, y) => positiveModulo(x - y, 2) !== 0,
  thirdY: (x, y) => positiveModulo(y, 3) !== 2,
  thirdX: (x, y) => positiveModulo(x, 3) !== 2,
  shed: (x, y) => positiveModulo(2 * x + y, 2) === 0,
};

export const TOPOLOGY_POLICY_IDS = Object.freeze(Object.keys(EDGE_POLICIES));

// Host-side kind defaults. Only the two grid-like kinds declare a full grid;
// every other kind constrains one axis. The per-kind meaning of these
// declarations (whether a name matches its world shape) is Gate G scope;
// Gate F fixes the representation: declared, symmetric, never an implicit
// four-direction dig (Findings 51/52).
const KIND_TOPOLOGY = {
  'continental': { ew: 'all', ns: 'all' },
  'grid-provinces': { ew: 'all', ns: 'all' },
  'fractured': { ew: 'checker', ns: 'all' },
  'archipelago': { ew: 'diagOdd', ns: 'all' },
  'ring': { ew: 'evenY', ns: 'all' },
  'mountain-spine': { ew: 'oddY', ns: 'all' },
  'coastline': { ew: 'checkerOdd', ns: 'all' },
  'spiral': { ew: 'diag', ns: 'all' },
  'crater-world': { ew: 'thirdY', ns: 'all' },
  'watershed': { ew: 'shed', ns: 'all' },
  'voronoi-provinces': { ew: 'all', ns: 'checkerOdd' },
  'radial': { ew: 'all', ns: 'evenX' },
  'hub-and-spoke': { ew: 'all', ns: 'oddX' },
  'linear-journey': { ew: 'all', ns: 'checker' },
  'twin': { ew: 'all', ns: 'diag' },
  'nested': { ew: 'all', ns: 'thirdX' },
};

export const ARCHITECTURE_TOPOLOGY = Object.freeze(
  Object.fromEntries(
    Object.entries(KIND_TOPOLOGY).map(([kind, policies]) => [kind, Object.freeze({ ...policies })])
  )
);

function policyFor(id, what) {
  const policy = EDGE_POLICIES[id];
  if (typeof policy !== 'function') throw new Error('macro topology policyが不正です: ' + what);
  return policy;
}

// Optional per-architecture override (backward compatible): an architecture
// resource may declare { topology: { ew, ns } } with policy ids from
// TOPOLOGY_POLICY_IDS. Invalid overrides fail fast; absent overrides fall
// back to the host-side kind default above.
export function resolveMacroTopology(architecture) {
  const kind = String(architecture?.kind || '');
  if (!WORLD_ARCHITECTURE_TYPES.includes(kind)) throw new Error('未対応のWorld Architectureです: ' + (kind || '(empty)'));
  const fallback = KIND_TOPOLOGY[kind];
  const override = architecture?.topology;
  if (override === undefined || override === null) {
    return Object.freeze({ kind, ew: fallback.ew, ns: fallback.ns, fullGrid: fallback.ew === 'all' && fallback.ns === 'all' });
  }
  if (typeof override !== 'object') throw new Error('macro topology overrideはobjectが必要です: ' + kind);
  const ew = override.ew !== undefined ? override.ew : fallback.ew;
  const ns = override.ns !== undefined ? override.ns : fallback.ns;
  policyFor(ew, kind + '.topology.ew');
  policyFor(ns, kind + '.topology.ns');
  return Object.freeze({ kind, ew, ns, fullGrid: ew === 'all' && ns === 'all' });
}

// Canonical edge traversal: symmetric by construction because it depends
// only on the shared-edge identity, never on which side asks.
export function macroTraversal(topology, orientation, minX, minY) {
  const x = Math.floor(Number(minX));
  const y = Math.floor(Number(minY));
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('macro traversalには有限の辺座標が必要です');
  if (orientation === 'vertical') return policyFor(topology.ew, 'topology.ew')(x, y);
  if (orientation === 'horizontal') return policyFor(topology.ns, 'topology.ns')(x, y);
  throw new Error('macro orientationはvertical/horizontalです: ' + String(orientation));
}

// Direction-level query used by the plan: direction is one of the four
// cardinal ids from the asking macro cell.
export function macroTraversalForDirection(topology, macroX, macroY, direction) {
  const x = Math.floor(Number(macroX));
  const y = Math.floor(Number(macroY));
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('macro traversalには有限のmacro座標が必要です');
  if (direction === 'east') return macroTraversal(topology, 'vertical', x, y);
  if (direction === 'west') return macroTraversal(topology, 'vertical', x - 1, y);
  if (direction === 'south') return macroTraversal(topology, 'horizontal', x, y);
  if (direction === 'north') return macroTraversal(topology, 'horizontal', x, y - 1);
  throw new Error('macro directionはnorth/east/south/westです: ' + String(direction));
}
