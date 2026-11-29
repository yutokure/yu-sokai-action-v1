// Explicit selection of genuine predecessor catalog roots. This module never
// creates compatibility pins or relaxes runtime admission; the existing
// dependencyHistoryRecord factory and direct resource verifier remain authority.
import { EXECUTION_HISTORY_CONTRACT } from '../../src/worldgen45/mme-history-execution-policy.js';
const WORLD = /^mme-(?:0[1-9]|1[0-9]|2[0-4])-0[1-6]$/;
export function normalizeCollectionPredecessor(input) {
  if (typeof input === 'string' && input.trim()) return { directory: input, worlds: null };
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || ![2,3].includes(Object.keys(input).length) || Object.keys(input).some(key => !['directory','worlds','historyContract'].includes(key))
    || Object.hasOwn(input, 'historyContract') && input.historyContract !== EXECUTION_HISTORY_CONTRACT
    || !Object.hasOwn(input, 'directory') || !Object.hasOwn(input, 'worlds')
    || typeof input.directory !== 'string' || !input.directory.trim()
    || !Array.isArray(input.worlds) || !input.worlds.length || input.worlds.length > 144
    || input.worlds.some(id => typeof id !== 'string' || !WORLD.test(id))
    || new Set(input.worlds).size !== input.worlds.length) throw new Error('Invalid explicit predecessor World scope');
  return { directory: input.directory, worlds: [...input.worlds].sort(), ...(Object.hasOwn(input, 'historyContract') ? { historyContract: input.historyContract } : {}) };
}

export function selectCollectionPredecessor(catalog, worlds) {
  if (!worlds) return { rows: catalog.worlds, inherited: catalog.dependencyHistory || [], omitted: [] };
  const selected = new Set(worlds), rows = catalog.worlds.filter(row => selected.has(row.profile.logicalWorldId));
  if (rows.length !== selected.size || rows.some(row => row.artifact.descriptor.logicalWorldId !== row.profile.logicalWorldId)) {
    throw new Error('Explicit predecessor scope names an absent or inconsistent catalog World');
  }
  const inherited = [], omitted = [];
  for (const record of catalog.dependencyHistory || []) {
    if (!Array.isArray(record.artifacts) || !record.artifacts.length
      || record.artifacts.some(pin => !WORLD.test(pin.logicalWorldId))) throw new Error('Malformed inherited predecessor artifact scope');
    const ids = [...new Set(record.artifacts.map(pin => pin.logicalWorldId))].sort();
    // Keep each original record intact. Never trim pins, replace its archive
    // setTemplate, or turn a wider record into a forged union/subset record.
    if (ids.every(id => selected.has(id))) inherited.push(record);
    else omitted.push({ record, worlds: ids, reason: 'outside-explicit-predecessor-World-scope' });
  }
  return { rows, inherited, omitted };
}
