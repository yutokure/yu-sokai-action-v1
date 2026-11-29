import { t } from "./localization/index.js";
import "./localization/ja-blockdim.js";

// Yu Roguelike weightedRandomizeBdimBlocks, 465c38e74a9cd9450c31bc2f9a09e75082e7ff6f.
// The target is the sum of the three block modifiers, independent of dimension and NESTED.
const SLOTS = ["blocks1", "blocks2", "blocks3"];

function pickWeighted(group, target, preferredType, rng) {
  const weights = group.map(({ entry }) => {
    const distance = entry.level - target;
    const preference = preferredType && entry.type === preferredType ? 2 : 1;
    return Math.max(1e-6, Math.exp(-(distance ** 2) / (2 * 3.5 ** 2)) * preference);
  });
  let ticket = rng() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < group.length; i++) {
    ticket -= weights[i];
    if (ticket <= 0) return group[i];
  }
  return group[group.length - 1];
}

function resultFor([first, second, third], targetSum) {
  const sum = first.entry.level + second.entry.level + third.entry.level;
  return {
    ok: true,
    block1Index: first.index,
    block2Index: second.index,
    block3Index: third.index,
    sum,
    targetSum,
    difference: targetSum === null ? null : sum - targetSum
  };
}

export function drawBlockDimBlocks(catalog, { targetSum = null, preferredType = "", rng = Math.random } = {}) {
  const groups = [];
  for (const [index, slot] of SLOTS.entries()) {
    const list = catalog?.[slot];
    if (!Array.isArray(list) || !list.length) return { ok: false, reason: t("blockdim.draw-no-candidate", { slot: String(index + 1) }) };
    const group = list.map((entry, index) => ({ entry, index })).filter(({ entry }) => Number.isFinite(entry?.level));
    if (!group.length) return { ok: false, reason: t("blockdim.draw-invalid-modifier", { slot: String(index + 1) }) };
    groups.push(group);
  }
  if (targetSum === null) {
    const choices = groups.map(group => group[Math.floor(rng() * group.length)]);
    return resultFor(choices, null);
  }
  if ((typeof targetSum !== "number" && typeof targetSum !== "string") || String(targetSum).trim() === "" || !Number.isFinite(Number(targetSum))) {
    return { ok: false, reason: t("blockdim.draw-invalid-target") };
  }
  const target = Math.max(-10, Math.min(102, Math.trunc(Number(targetSum))));
  const type = typeof preferredType === "string" ? preferredType.trim() : "";
  if (type && !groups.some(group => group.some(({ entry }) => entry.type === type))) {
    return { ok: false, reason: t("blockdim.draw-no-preferred-type", { type }) };
  }
  const [firsts, seconds, thirds] = groups;
  let best = null;
  for (let attempt = 0; attempt < 64; attempt++) {
    const first = pickWeighted(firsts, Math.round(target / 3), type, rng);
    const second = pickWeighted(seconds, Math.round((target - first.entry.level) / 2), type, rng);
    const remaining = target - first.entry.level - second.entry.level;
    const third = thirds.find(({ entry }) => entry.level === remaining) ?? pickWeighted(thirds, remaining, type, rng);
    const result = resultFor([first, second, third], target);
    if (!best || Math.abs(result.difference) < Math.abs(best.difference)) best = result;
    if (best.difference === 0) break;
  }
  return best;
}
