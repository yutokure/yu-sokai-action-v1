import generated from './mme-distribution.generated.json' with { type: 'json' };
import nature from './mme-nature.generated.json' with { type: 'json' };
import tree from './mme-world-tree.generated.json' with { type: 'json' };
// Reuse the accepted bytes in place; a staged collection replaces this data
// source without requiring a category-specific reader or another copy of it.
export const MME_DISTRIBUTION_SOURCE = generated.embeddedLegacyCatalogs ? { ...generated,
  worlds: [...[nature, tree].flatMap(source => source.worlds), ...(generated.worlds || [])],
  packageVersions: { ...Object.fromEntries([nature, tree].flatMap(source => source.worlds.map(row => [row.profile.packageId, source.packageVersion]))),
    ...(generated.packageVersions || {}) } } : generated;
