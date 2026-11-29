// Build-time C0/C1 contract. The historical v1 normalization is the default.
export const PRESENTATION_COMPARISON_V1 = 'mme-visual-presentation-v1';
export const PRESENTATION_COMPARISON_V2 = 'mme-visual-presentation-v2';
const excluded = new Set(['id', 'worldId', 'logicalWorldId', 'displayName', 'name', 'description', 'tags', 'provenance', 'definitionHash', 'packVersion',
  'localId', 'packId', 'sourcePackId', 'usage', 'reuseScope', 'realm', 'shareGroup', 'semanticRoles', 'traits']);
// A finite reviewed execution-only list. Unknown and visual features remain
// observable; do not classify a future capability by its name or silently drop it.
const executionOnly = new Set(['pipeline-runtime-envelope-v1']);
export function comparisonPresentation(value, version = PRESENTATION_COMPARISON_V1) {
  if (![PRESENTATION_COMPARISON_V1, PRESENTATION_COMPARISON_V2].includes(version)) throw new Error('Unknown visual presentation contract');
  const visit = input => {
    if (input === null || typeof input !== 'object') return input;
    if (Array.isArray(input)) return input.map(visit);
    return Object.fromEntries(Object.entries(input).filter(([key]) => !excluded.has(key)).map(([key, item]) => [key,
      version === PRESENTATION_COMPARISON_V2 && key === 'packFeatures' && Array.isArray(item)
        ? item.filter(feature => !executionOnly.has(feature)).map(visit) : visit(item)]));
  };
  return visit(value);
}
