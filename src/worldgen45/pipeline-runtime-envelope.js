import { MOD3_LIMITS } from '../mods3/constants.js';

export const PIPELINE_RUNTIME_ENVELOPE = 'pipeline-runtime-envelope-v1';
function fail(message) { const error = new RangeError(message); error.code = 'E_PIPELINE_RUNTIME_ENVELOPE'; throw error; }
export function normalizePipelineRuntimeEnvelope(value) {
  if (!value || Object.keys(value).sort().join(',') !== 'maxMemoryBytes,maxOutputCells,schemaVersion'
    || value.schemaVersion !== PIPELINE_RUNTIME_ENVELOPE) fail('Pipeline runtime envelope requires its explicit version and both limits');
  for (const key of ['maxOutputCells', 'maxMemoryBytes']) {
    if (!Number.isSafeInteger(value[key]) || value[key] < 1 || value[key] > MOD3_LIMITS.worldgen45[key]) fail(`Pipeline envelope ${key} exceeds the shared finite ceiling`);
  }
  return Object.freeze({ schemaVersion: PIPELINE_RUNTIME_ENVELOPE, maxOutputCells: value.maxOutputCells, maxMemoryBytes: value.maxMemoryBytes });
}

export function effectivePipelineRuntimeEnvelope(declared, options) {
  if (!declared) return null; // Historical pipelines retain their exact defaults.
  const envelope = normalizePipelineRuntimeEnvelope(declared), effective = {};
  for (const key of ['maxOutputCells', 'maxMemoryBytes']) {
    for (const supplied of [options[key], options.context?.[key]]) {
      if (supplied !== undefined && (!Number.isSafeInteger(supplied) || supplied < 1 || supplied > envelope[key])) fail(`Caller ${key} cannot widen the authenticated Pipeline envelope`);
    }
    if (options.context?.mode && options.context[key] === undefined) fail(`Supplied Context omitted ${key}`);
    effective[key] = Math.min(envelope[key], options[key] ?? envelope[key], options.context?.[key] ?? envelope[key]);
  }
  return Object.freeze(effective);
}

// Count actual retained typed storage separately from work.cells. Views of the
// same buffer are charged once. Kernel scratch/metadata plans use the remaining
// memory envelope before the next node is invoked. This is not a JS heap metric.
export function retainedPipelineRasterBytes(values) {
  const objects = new WeakSet(), buffers = new WeakSet(); let bytes = 0;
  const visit = value => {
    if (!value || typeof value !== 'object' || objects.has(value)) return;
    objects.add(value);
    if (ArrayBuffer.isView(value)) {
      if (!buffers.has(value.buffer)) { buffers.add(value.buffer); bytes += value.buffer.byteLength; }
    } else if (Array.isArray(value)) for (const item of value) visit(item);
    else for (const item of Object.values(value)) visit(item);
  };
  for (const value of values) visit(value);
  return bytes;
}
