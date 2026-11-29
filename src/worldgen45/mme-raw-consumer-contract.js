import { validatePipelineExecutionContract } from './pipeline-execution-contract.js';

export const MME_RAW_CONSUMER_CONTRACT_VERSION = 'mme-raw-consumer-contract-v1';

// These are registrations of existing proposed G21 consumers, not generic Raw
// playability. Each caller must still validate its content and compiled graph.
const consumers = Object.freeze({
  't21-glass-w03-v1': Object.freeze({ logicalWorldId: 'mme-21-03', bindingId: 'w03-glass-partition', reference: 'mega-mega-expansion-t21:pl42-glass-partition' }),
  't21-blueprint-w04-v1': Object.freeze({ logicalWorldId: 'mme-21-04', bindingId: 'w04-blueprint-hierarchy', reference: 'mega-mega-expansion-t21:pl25-blueprint-hierarchy' })
});
const plain = value => value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const empty = value => plain(value) && Object.keys(value).length === 0;

export function admitsClosedMMERawConsumerBinding(consumerId, logicalWorldId, reference, bindings) {
  const consumer = Object.hasOwn(consumers, consumerId) ? consumers[consumerId] : null;
  if (!consumer || logicalWorldId !== consumer.logicalWorldId || reference !== consumer.reference || !Array.isArray(bindings) || bindings.length !== 1) return false;
  const binding = bindings[0];
  if (!plain(binding) || binding.bindingId !== consumer.bindingId || binding.sourceType !== 'algorithmPipeline'
    || binding.sourceRef !== reference || !empty(binding.scope) || !empty(binding.patchPolicy)) return false;
  try { validatePipelineExecutionContract(binding.executionContract); } catch { return false; }
  return binding.executionContract.purpose === 'preserve-raw';
}
