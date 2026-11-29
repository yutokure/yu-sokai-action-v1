const NESTED_LEVEL_SPAN = 2600;
const DIMENSION_LEVEL_SPAN = 100;

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function safeRandom(rng) {
  const value = Number(rng?.());
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(0.9999999999999999, value));
}

function groupByLevel(entries) {
  const groups = new Map();
  entries.forEach((entry, index) => {
    const level = Number(entry?.level || 0);
    const key = Number.isFinite(level) ? level : 0;
    const group = groups.get(key) || [];
    group.push({ entry, index });
    groups.set(key, group);
  });
  return groups;
}

function chooseWeighted(items, weightOf, rng) {
  const total = items.reduce((sum, item) => sum + Math.max(0, weightOf(item)), 0);
  if (!(total > 0)) return items[0] || null;
  let roll = safeRandom(rng) * total;
  for (const item of items) {
    roll -= Math.max(0, weightOf(item));
    if (roll < 0) return item;
  }
  return items[items.length - 1] || null;
}

function nearestPairSums(sortedSums, target) {
  let low = 0;
  let high = sortedSums.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sortedSums[middle] < target) low = middle + 1;
    else high = middle;
  }
  const result = [];
  if (low < sortedSums.length) result.push(sortedSums[low]);
  if (low > 0) result.push(sortedSums[low - 1]);
  return result;
}

export function matchBlockDimLevel({
  playerLevel,
  dimensions,
  blocks1,
  blocks2,
  blocks3,
  nestedMax = 99_999_999,
  rng = Math.random
} = {}) {
  if (
    !Array.isArray(dimensions) || !dimensions.length
    || !Array.isArray(blocks1) || !blocks1.length
    || !Array.isArray(blocks2) || !blocks2.length
    || !Array.isArray(blocks3) || !blocks3.length
  ) return null;

  const level = Math.max(1, Math.floor(Number(playerLevel) || 1));
  const nested = clamp(Math.floor((level - 1) / NESTED_LEVEL_SPAN) + 1, 1, nestedMax);
  const nestedOffset = NESTED_LEVEL_SPAN * (nested - 1);
  const localLevel = Math.max(1, level - nestedOffset);
  const dimensionIndex = clamp(
    Math.floor((localLevel - 1) / DIMENSION_LEVEL_SPAN),
    0,
    dimensions.length - 1
  );
  const dimension = dimensions[dimensionIndex];
  const targetBlockLevel = level - nestedOffset - Number(dimension?.baseLevel || 1);

  const groups1 = groupByLevel(blocks1);
  const groups2 = groupByLevel(blocks2);
  const groups3 = groupByLevel(blocks3);
  const pairGroups = new Map();
  for (const [level2, entries2] of groups2) {
    for (const [level3, entries3] of groups3) {
      const sum = level2 + level3;
      const group = pairGroups.get(sum) || { weight: 0, pairs: [] };
      const weight = entries2.length * entries3.length;
      group.weight += weight;
      group.pairs.push({ level2, level3, weight });
      pairGroups.set(sum, group);
    }
  }

  const pairSums = [...pairGroups.keys()].sort((left, right) => left - right);
  if (!pairSums.length) return null;
  let bestDifference = Infinity;
  let best = [];
  for (const [level1, entries1] of groups1) {
    for (const pairSum of nearestPairSums(pairSums, targetBlockLevel - level1)) {
      const difference = Math.abs(level1 + pairSum - targetBlockLevel);
      const candidate = {
        level1,
        pairSum,
        weight: entries1.length * pairGroups.get(pairSum).weight
      };
      if (difference < bestDifference) {
        bestDifference = difference;
        best = [candidate];
      } else if (difference === bestDifference) {
        best.push(candidate);
      }
    }
  }
  if (!best.length) return null;

  const selectedLevels = chooseWeighted(best, candidate => candidate.weight, rng);
  const selectedPair = chooseWeighted(
    pairGroups.get(selectedLevels.pairSum).pairs,
    pair => pair.weight,
    rng
  );
  const selected1 = groups1.get(selectedLevels.level1)[
    Math.floor(safeRandom(rng) * groups1.get(selectedLevels.level1).length)
  ];
  const selected2 = groups2.get(selectedPair.level2)[
    Math.floor(safeRandom(rng) * groups2.get(selectedPair.level2).length)
  ];
  const selected3 = groups3.get(selectedPair.level3)[
    Math.floor(safeRandom(rng) * groups3.get(selectedPair.level3).length)
  ];
  const matchedLevel = Math.max(
    1,
    Number(dimension?.baseLevel || 1)
      + selectedLevels.level1
      + selectedPair.level2
      + selectedPair.level3
      + nestedOffset
  );

  return {
    playerLevel: level,
    matchedLevel,
    difference: matchedLevel - level,
    nested,
    dimensionIndex,
    block1Index: selected1.index,
    block2Index: selected2.index,
    block3Index: selected3.index,
    dimension,
    block1: selected1.entry,
    block2: selected2.entry,
    block3: selected3.entry
  };
}

export const BLOCKDIM_LEVEL_SPANS = Object.freeze({
  nested: NESTED_LEVEL_SPAN,
  dimension: DIMENSION_LEVEL_SPAN
});
