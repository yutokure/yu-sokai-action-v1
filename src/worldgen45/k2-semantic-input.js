// Explicit successor of K2's observation-sensitive typed input identity.
// Only K1 work.observed is projected; its original envelope is never changed.
export const K2_SEMANTIC_INPUT_IDENTITY_V2 = 'k2-semantic-input-v2';

export function validateK2SemanticInputIdentityVersion(value) {
  if (value !== undefined && value !== K2_SEMANTIC_INPUT_IDENTITY_V2) throw new TypeError('Unsupported K2 semantic input identity version');
  return value;
}

export function projectK1SemanticInputPayload(payload) {
  const work = payload?.work;
  if (!work || typeof work !== 'object' || !Object.hasOwn(work, 'observed')) throw new TypeError('K2 semantic input v2 requires actual K1 observed work and model');
  const plain = value => value && [Object.prototype, null].includes(Object.getPrototypeOf(value));
  if (!plain(work) || !plain(work.observed) || !plain(work.upperBound)) throw new TypeError('K1 work requires plain observed/model records');
  const keys = Object.keys(work.observed);
  if (keys.length > 256 || keys.sort().join(',') !== Object.keys(work.upperBound).sort().join(',')) throw new TypeError('K1 observed/model counters disagree');
  let total = 0;
  for (const key of keys) {
    const count = work.observed[key], bound = work.upperBound[key];
    if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(bound) || bound < count) throw new TypeError('K1 actual counter exceeds its unchanged model bound');
    if (key !== 'total') total += count;
  }
  if (!Number.isSafeInteger(total) || total !== work.observed.total || total > work.upperBound.total) throw new TypeError('K1 observed total/model mismatch');
  const projectedWork = { ...work };
  delete projectedWork.observed;
  return { ...payload, work: projectedWork };
}
