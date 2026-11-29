import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';

function fail(message) { const error = new TypeError(message); error.code = 'E_REQUIRED_REGION'; throw error; }

// Capture the actual upstream cells before optional generation. This immutable
// witness authorizes retention, never creation of a replacement candidate.
export function captureRequiredRegion(fragment, { id, minimumCandidates, select, channels, allowedChanges = [] }) {
  if (!id || !Number.isSafeInteger(minimumCandidates) || minimumCandidates < 1 || typeof select !== 'function'
    || !Array.isArray(channels) || !channels.length || channels.some(c => !fragment[c] || allowedChanges.includes(c))) fail('Invalid required Region contract');
  const area = fragment.bounds.width * fragment.bounds.height;
  const candidates = [];
  for (let index = 0; index < area; index++) if (select(index, fragment)) {
    candidates.push(Object.freeze({ index, values: Object.freeze(Object.fromEntries(channels.map(c => [c, fragment[c][index]]))) }));
  }
  if (candidates.length < minimumCandidates) fail(`Insufficient genuine upstream candidates for ${id}: ${candidates.length} < ${minimumCandidates}`);
  const payload = { id, minimumCandidates, channels: [...channels], allowedChanges: [...allowedChanges], candidates };
  const indices = new Set(candidates.map(c => c.index));
  return Object.freeze({ ...payload, upstreamSha256: mmeSha256Hex(canonicalMMESerialize(payload)),
    contains: index => indices.has(index) });
}

export function requiredRegionAllowsOptionalEdit(witness, index, channel, value) {
  if (!witness.contains(index)) return true;
  if (witness.allowedChanges.includes(channel)) return true;
  const candidate = witness.candidates.find(c => c.index === index);
  return Object.hasOwn(candidate.values, channel) && candidate.values[channel] === value;
}

export function verifyRequiredRegion(fragment, witness) {
  const retained = witness.candidates.filter(candidate => Object.entries(candidate.values).every(([channel, value]) => fragment[channel]?.[candidate.index] === value));
  if (retained.length < witness.minimumCandidates) fail(`Required Region ${witness.id} disappeared: ${retained.length} < ${witness.minimumCandidates}`);
  return Object.freeze({ id: witness.id, upstreamSha256: witness.upstreamSha256, candidates: witness.candidates.length, retained: retained.length, minimumCandidates: witness.minimumCandidates });
}
