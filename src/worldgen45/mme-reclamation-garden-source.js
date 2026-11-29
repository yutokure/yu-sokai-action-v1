// T24's own actual PL27 build pool. The canonical four-step shape validator
// is reused; the T10 hauling/cut-face producer is never called here.
import { GARDEN_POOL_ID, GARDEN_SOURCE_SHA256, GARDEN_POOL_SHA256, GARDEN_TEMPLATES } from './mme-reclamation-garden-library.generated.js';
import { validateQuarryTemplate, quarryDigest } from './mme-quarry-source.js';
export const gardenDigest = quarryDigest;
const fail = message => { const e = new TypeError(`T24 garden source: ${message}`); e.code = 'E_RECLAMATION_CONTENT'; throw e; };
let poolVerified = false;
export function validateGardenSource(source) {
  const keys = ['kind', 'pipelineId', 'file', 'fileSha256', 'projectionRevision', 'poolId', 'poolSha256'];
  if (!source || Object.keys(source).length !== keys.length || keys.some(k => !Object.hasOwn(source, k))
    || source.kind !== 'sealed-build-time' || source.pipelineId !== 'PL27'
    || source.file !== 'authoring/mme/content/sources/t24-garden-pl27.v1.json'
    || source.fileSha256 !== GARDEN_SOURCE_SHA256 || source.projectionRevision !== 'pl27-stone-island-garden-v1'
    || source.poolId !== GARDEN_POOL_ID || source.poolSha256 !== GARDEN_POOL_SHA256) fail('exact sealed PL27 garden source required');
  if (!poolVerified) {
    if (GARDEN_TEMPLATES.length !== 12 || gardenDigest(GARDEN_TEMPLATES) !== GARDEN_POOL_SHA256) fail('actual pool bytes differ');
    poolVerified = true; // The generated pool is recursively frozen.
  }
  return source;
}
export function gardenTemplates(source) { validateGardenSource(source); return GARDEN_TEMPLATES; }
export function validateGardenTemplate(template) {
  // This checks the original Raw root/node context, exact grammar leaf lineage,
  // input/output digests, and finite original work/memory. It does not invoke
  // the separate T10 source-pool or its spatial interpretation.
  try { validateQuarryTemplate(template); } catch (e) { fail(e.message); }
  return template;
}
export function gardenSourceReceipt(template, slot) {
  validateGardenTemplate(template);
  return { pipelineId: 'PL27', execution: 'build-time', runtimeExecution: false,
    generationIdentityVersion: 'mme-generation-v2', poolId: GARDEN_POOL_ID, poolSha256: GARDEN_POOL_SHA256,
    templateIndex: slot, templateId: template.id, sourceSeed: template.seed, bounds: template.bounds,
    rootContextSha256: gardenDigest(template.receipt.context), nodeContextSha256: gardenDigest(template.receipt.actualNodes),
    rawSha256: template.receipt.rawSha256, nodeOrder: template.receipt.nodeOrder,
    trace: template.receipt.trace, work: template.receipt.budget.usage, limits: template.receipt.budget.limits,
    fixedBoundsGeometrySeedNeutral: true, projectionRevision: 'pl27-stone-island-garden-v1' };
}
