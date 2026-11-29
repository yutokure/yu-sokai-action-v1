import { stableStringify } from '../mods3/hash.js';

export const PIPELINE_EXECUTION_CONTRACT = 'pipeline-execution-contract-v1';
const fail = message => { const error = new TypeError(message); error.code = 'E_PIPELINE_EXECUTION_CONTRACT'; throw error; };

export function validatePipelineExecutionContract(contract) {
  if (!contract || Object.keys(contract).sort().join(',') !== 'purpose,schemaVersion'
    || contract.schemaVersion !== PIPELINE_EXECUTION_CONTRACT
    || !['preserve-raw', 'allow-playable', 'legacy'].includes(contract.purpose)) fail('Unknown Pipeline execution contract');
  return contract;
}

// The consumer chooses intent. A node's capability is not permission to
// replace an explicitly requested original Raw result with a Playable variant.
export function compilePipelineExecutionPlan(compiled, contract, { endpointNodeId = null, projected = false } = {}) {
  validatePipelineExecutionContract(contract);
  const nodes = compiled.order.map(node => {
    const mode = contract.purpose === 'preserve-raw' ? 'raw'
      : (!projected && node.id === endpointNodeId) || node.definition.playable === true ? 'playable' : 'raw';
    if (mode === 'raw' && (node.definition.playableOnly || node.kind === 'kernel' && node.definition.raw !== true)) fail(`Node ${node.id} cannot preserve Raw`);
    if (mode === 'playable' && node.kind === 'kernel' && node.definition.playable !== true) fail(`Node ${node.id} has no Playable variant`);
    return Object.freeze({ id: node.id, mode });
  });
  return Object.freeze({ schemaVersion: PIPELINE_EXECUTION_CONTRACT, purpose: contract.purpose,
    endpointNodeId, projected, nodes: Object.freeze(nodes) });
}

export function verifyPipelineExecutionPlan(compiled, plan) {
  const expected = compilePipelineExecutionPlan(compiled, { schemaVersion: plan?.schemaVersion, purpose: plan?.purpose }, plan || {});
  if (stableStringify(expected) !== stableStringify(plan)) fail('Compiled Pipeline mode plan changed');
  return expected;
}
