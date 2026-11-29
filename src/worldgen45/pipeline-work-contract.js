import { MOD3_LIMITS } from '../mods3/constants.js';
import { BUDGET_KEYS } from './execution-context.js';
import { estimateValueItems } from './types.js';

export const PIPELINE_WORK_CONTRACT = 'pipeline-work-contract-v1';
function fail(code, message) { const error = new RangeError(message); error.code = code; throw error; }
const rangeError = message => fail('E_PIPELINE_WORK_RANGE', message);

export function validatePipelineWorkContract(contract) {
  if (!contract || Object.keys(contract).sort().join(',') !== 'maxHeight,maxRegions,maxWidth,schemaVersion'
    || contract.schemaVersion !== PIPELINE_WORK_CONTRACT) rangeError('Unknown work accounting contract');
  for (const key of ['maxWidth', 'maxHeight', 'maxRegions']) if (!Number.isSafeInteger(contract[key]) || contract[key] < 1) rangeError(`Invalid ${key}`);
  if (contract.maxWidth * contract.maxHeight > 4096 || contract.maxRegions > 64) rangeError('Work range exceeds supported 4096 cells / 64 region points');
  return contract;
}

// Counter semantics match executeAlgorithmPipeline: one node per invocation;
// child "nodes" counters are intentionally not added, other work is summed.
// v1 covers the CA/regions/centroids/Delaunay/path family, not arbitrary kernels.
export function derivePipelineWorkPlan(compiled, contract, { hostBudget = {}, generationIdentityVersion } = {}) {
  const geometryV2 = generationIdentityVersion === 'mme-generation-v2';
  validatePipelineWorkContract(contract);
  const area = contract.maxWidth * contract.maxHeight;
  const shapes = new Map(), nodes = [];
  const required = Object.fromEntries(BUDGET_KEYS.map(key => [key, 0]));
  const input = (node, port) => {
    const edge = compiled.incoming[node.id]?.find(edge => edge.port === port);
    const shape = edge && shapes.get(`${edge.source.node}.${edge.source.port}`);
    if (!edge) {
      const type = node.definition.inputs[port]?.type;
      if (['binary-mask', 'tile-domain'].includes(type)) return { cells: area };
      if (['point-set', 'region-set'].includes(type)) return { items: contract.maxRegions };
    }
    if (!shape) rangeError(`Unbounded or unsupported input ${node.id}.${port}`);
    return shape;
  };
  for (const node of compiled.order) {
    const kind = node.definition.kind;
    const work = { cells: 0, iterations: 0, evaluations: 0 };
    let outputs;
    if (node.kind === 'adapter' && kind === 'bounds-to-tile-domain') {
      outputs = { domain: { cells: area } }; work.cells = area;
    } else if (node.kind === 'kernel' && kind === 'cave-cellular-automata') {
      const source = input(node, 'domain'), params = { ...node.definition.params, ...node.params };
      const iterations = params.iterations ?? 4;
      if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 32) rangeError('Unsupported CA iteration range');
      if (source.cells * iterations > (params.maxCellUpdates ?? 4_000_000)) rangeError('CA cell-update ceiling exceeded');
      outputs = { mask: source }; work.cells = source.cells * (iterations + 1); work.iterations = iterations;
    } else if (node.kind === 'adapter' && kind === 'mask-to-regions') {
      const source = input(node, 'mask');
      const items = Math.min(Math.ceil(source.cells / 2), contract.maxRegions);
      outputs = { regions: { items } }; work.cells = items;
    } else if (node.kind === 'adapter' && kind === 'regions-to-centroids') {
      const source = input(node, 'regions'); outputs = { points: source }; work.cells = source.items;
    } else if (node.kind === 'kernel' && kind === 'delaunay') {
      const n = input(node, 'points').items, edges = n * (n - 1) / 2;
      // Before insertion k the planar triangulation, including the enclosing
      // triangle, has at most 2k+1 triangles: sum(2k+1) = n^2 tests.
      outputs = { graph: { items: Math.max(n, edges, 2 * n), edges } };
      work.cells = outputs.graph.items; work.iterations = geometryV2 ? n : n >= 3 ? n : 0;
      // v2 counts orientation and incircle predicates, including exact fallbacks
      // as one predicate. At insertion k: triangles<=2k, hull<=k, cavity edge
      // candidates<=3*triangles+hull<=7k, so <=10k predicates. Initial chain
      // orientation adds <=n. This conservative bound is independent of cavity
      // topology; old n^2 supertriangle accounting remains byte-identical.
      work.evaluations = geometryV2 ? 5 * n * n + 2 * n : n >= 3 ? n * n : 0;
    } else if (node.kind === 'adapter' && kind === 'graph-to-paths') {
      const source = input(node, 'graph'); outputs = { paths: { items: source.edges } }; work.cells = source.edges;
    } else if (node.kind === 'adapter' && kind === 'paths-to-mask-v2') {
      input(node, 'paths'); outputs = { mask: { cells: area } }; work.cells = area;
    } else rangeError(`No work accounting rule for ${kind}`);
    for (const [port, shape] of Object.entries(outputs)) shapes.set(`${node.id}.${port}`, shape);
    for (const [key, value] of Object.entries(work)) {
      if (!Number.isSafeInteger(value) || value < 0) rangeError('Non-finite work estimate');
      if (node.definition.budget?.[key] !== undefined && value > node.definition.budget[key]) fail('E_PIPELINE_NODE_BUDGET', `${node.id} needs ${key} ${value} > ${node.definition.budget[key]}`);
      required[key] += value;
    }
    required.nodes++;
    nodes.push(Object.freeze({ id: node.id, kind, work: Object.freeze(work), outputs: Object.freeze(outputs) }));
  }
  for (const [key, value] of Object.entries(required)) {
    const ceiling = Math.min(hostBudget[key] ?? MOD3_LIMITS.worldgen45.budgetValue, MOD3_LIMITS.worldgen45.budgetValue);
    if (value > ceiling) fail('E_PIPELINE_HOST_BUDGET', `Input requires ${key} ${value} > Host ${ceiling}; redesign input or algorithm`);
    if (value > 0 && (compiled.budget[key] === undefined || value > compiled.budget[key])) fail('E_PIPELINE_DECLARED_BUDGET', `Declared ${key} ${compiled.budget[key] ?? 'missing'} < required ${value}`);
  }
  return Object.freeze({ schemaVersion: PIPELINE_WORK_CONTRACT, inputRange: Object.freeze({ ...contract }),
    accounting: geometryV2 ? 'pipeline-node-once; sum-child-counters-except-nodes; output-items-max-v1; exact-geometry-v2'
      : 'pipeline-node-once; sum-child-counters-except-nodes; output-items-max-v1',
    required: Object.freeze(required), declared: compiled.budget, nodes: Object.freeze(nodes) });
}

export function validatePipelineWorkBounds(plan, bounds) {
  if (!bounds || !Number.isSafeInteger(bounds.width) || !Number.isSafeInteger(bounds.height)
    || bounds.width < 1 || bounds.height < 1 || bounds.width > plan.inputRange.maxWidth || bounds.height > plan.inputRange.maxHeight) rangeError('Execution bounds exceed certified input range');
}

export function validatePipelineWorkOutputs(plan, nodeId, outputs) {
  const node = plan.nodes.find(row => row.id === nodeId);
  for (const [port, value] of Object.entries(outputs)) {
    const shape = node.outputs[port];
    if (!shape || estimateValueItems(value) > (shape.cells ?? shape.items)) rangeError(`${nodeId}.${port} exceeds certified output range`);
  }
}

export function validatePipelineWorkInputs(plan, inputs) {
  for (const value of Object.values(inputs)) {
    if (['point-set', 'region-set'].includes(value.type) && estimateValueItems(value) > plan.inputRange.maxRegions) rangeError('Input exceeds certified region/point range');
    const bounds = value.type === 'region-bounds' ? value.value : value.value?.bounds;
    if (bounds) validatePipelineWorkBounds(plan, bounds);
  }
}
