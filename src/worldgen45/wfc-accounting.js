const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

export function safeAdd(label, ...values) {
  let total = 0;
  for (const value of values) {
    if (!Number.isSafeInteger(value) || value < 0 || total > MAX_SAFE_INTEGER - value) {
      throw new Error(`${label}の加算結果がsafe integer範囲を超えています`);
    }
    total += value;
  }
  return total;
}
export function safeMultiply(label, ...values) {
  let product = 1;
  for (const value of values) {
    if (!Number.isSafeInteger(value) || value < 0 || (value !== 0 && product > Math.floor(MAX_SAFE_INTEGER / value))) {
      throw new Error(`${label}の乗算結果がsafe integer範囲を超えています`);
    }
    product *= value;
  }
  return product;
}

export function weightedShannonEntropy(count, totalWeight, sumWeightLogWeight) {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("weighted entropyの候補数が不正です");
  if (count === 0) return Number.NEGATIVE_INFINITY;
  if (count === 1) return 0;
  const entropy = Math.log(totalWeight) - sumWeightLogWeight / totalWeight;
  if (!Number.isFinite(entropy)) throw new Error("weighted entropyがfiniteではありません");
  return entropy;
}

export function weightedMaskEntropy(mask, weights) {
  let count = 0;
  let totalWeight = 0;
  let sumWeightLogWeight = 0;
  let remaining = mask >>> 0;
  while (remaining) {
    const bit = remaining & -remaining;
    const candidate = 31 - Math.clz32(bit);
    const weight = weights[candidate];
    totalWeight += weight;
    sumWeightLogWeight += weight * Math.log(weight);
    count += 1;
    remaining = (remaining ^ bit) >>> 0;
  }
  return Object.freeze({
    count,
    entropy: weightedShannonEntropy(count, totalWeight, sumWeightLogWeight),
    wordEvaluations: 1,
    candidateEvaluations: count,
    evaluations: safeAdd("weighted mask entropy evaluations", 1, count)
  });
}

export function weightedCandidateOrderingUpperBound(candidateCount, words = 0) {
  if (!Number.isSafeInteger(candidateCount) || candidateCount < 0) {
    throw new Error("weighted candidate orderingの候補数が不正です");
  }
  if (!Number.isSafeInteger(words) || words < 0) throw new Error("weighted candidate orderingのword数が不正です");
  let weightScans = 0;
  let selectionScans = 0;
  let removalMoves = 0;
  for (let remaining = candidateCount; remaining > 0; remaining -= 1) {
    weightScans = safeAdd("weighted candidate ordering weight scans", weightScans, remaining);
    selectionScans = safeAdd("weighted candidate ordering selection scans", selectionScans, remaining);
    removalMoves = safeAdd("weighted candidate ordering removal moves", removalMoves, remaining - 1);
  }
  const weightedEvaluations = safeAdd(
    "weighted candidate ordering evaluations",
    weightScans,
    selectionScans,
    removalMoves
  );
  return Object.freeze({
    domainWordEvaluations: words,
    weightScans,
    selectionScans,
    removalMoves,
    weightedEvaluations,
    evaluations: safeAdd("weighted candidate ordering total evaluations", words, weightedEvaluations)
  });
}
