// 特殊ダンジョンの定義と階層計画の純粋ロジック。
// ゲーム本体（main.js）からはこのモジュールの関数だけを利用し、
// 階層ごとのルールはシード由来のRNGだけで決まるため、同じ進捗から
// 再入場・リスタートしたときに同じ階が再現される。

import { normalizeGenerationType, pickRandomGameplayGeneration } from "./generation-types.js";

export const SPECIAL_DUNGEON_MIN_SIZE = 15;
export const SPECIAL_DUNGEON_MAX_SIZE = 50;
export const SPECIAL_DUNGEON_MIN_ENEMIES = 15;
export const SPECIAL_DUNGEON_MAX_ENEMIES = 50;
export const SPECIAL_DUNGEON_EMPTY_FLOOR_RATIO = 1 / 3;
export const SPECIAL_DUNGEON_FLOOR_SEED_STEP = 101;

const registry = [
  { id: "mugen", name: "ムゲンジゲン" }
];

export function registerSpecialDungeon(definition) {
  if (!definition || typeof definition !== "object") return false;
  const id = typeof definition.id === "string" ? definition.id : "";
  if (!id) return false;
  if (registry.some(entry => entry.id === id)) return false;
  registry.push({ id, name: typeof definition.name === "string" && definition.name ? definition.name : id });
  return true;
}

export function specialDungeonById(id) {
  return registry.find(entry => entry.id === id) || null;
}

export function specialDungeonEntries() {
  return registry.map(entry => ({ ...entry }));
}

function randomIntegerFromRng(rng, minimum, maximum) {
  const min = Math.ceil(Math.min(minimum, maximum));
  const max = Math.floor(Math.max(minimum, maximum));
  return min + Math.floor(rng() * (max - min + 1));
}

// 階層ごとの計画を返す。rngはシード由来の決定論的な関数を渡すこと。
// 幅・高さはそれぞれ15〜50の範囲で独立に決まる（縦横比もランダム）。
// 生成タイプはkind比率つきで抽選し、1/3の確率で敵ゼロの空階層。
// 抽選が消費する乱数は従来と同じ1回なので、その後のフロア規則を乱さない。
export function planSpecialFloor(rng, floor, catalog) {
  const entries = Array.isArray(catalog)
    ? catalog.filter(entry => entry && typeof entry.id === "string").map(entry => ({ kind: entry.kind || "generator", ...entry }))
    : [];
  const selected = pickRandomGameplayGeneration(rng, entries)
    || { kind: "generator", id: "rooms", name: "部屋連結" };
  const generationType = normalizeGenerationType(selected);
  return { ...rollSpecialFloorGameplay(rng), type: selected.id || "rooms", generationType };
}

// The caller owns any RNG roll used to select the generation type.
export function rollSpecialFloorGameplay(rng) {
  const emptyFloor = rng() < SPECIAL_DUNGEON_EMPTY_FLOOR_RATIO;
  return {
    width: randomIntegerFromRng(rng, SPECIAL_DUNGEON_MIN_SIZE, SPECIAL_DUNGEON_MAX_SIZE),
    height: randomIntegerFromRng(rng, SPECIAL_DUNGEON_MIN_SIZE, SPECIAL_DUNGEON_MAX_SIZE),
    emptyFloor,
    enemyCount: emptyFloor
      ? 0
      : randomIntegerFromRng(rng, SPECIAL_DUNGEON_MIN_ENEMIES, SPECIAL_DUNGEON_MAX_ENEMIES)
  };
}

// 保存された進捗 { floor, seed } を安全な整数へ正規化する。
// 不正な値は null を返し、呼び出し側は「進捗なし（1Fから）」として扱う。
export function sanitizeSpecialDungeonProgress(raw) {
  const record = raw && typeof raw === "object" ? raw : {};
  const floor = Math.max(1, Math.floor(Number(record.floor) || 1));
  const seed = Math.floor(Number(record.seed));
  if (!Number.isFinite(seed)) return null;
  const generationType = normalizeGenerationType(record.generationType);
  return { floor, seed, ...(generationType ? { generationType } : {}) };
}

// ダンジョンIDごとの進捗マップを、登録済みダンジョンのみに絞って正規化する。
export function sanitizeSpecialDungeonProgressMap(raw, definitions = registry) {
  const source = raw && typeof raw === "object" ? raw : {};
  const result = {};
  for (const definition of definitions) {
    const sanitized = sanitizeSpecialDungeonProgress(source[definition.id]);
    if (sanitized) result[definition.id] = sanitized;
  }
  return result;
}

// 「ムゲンジゲン（37Fから）」のようなボタン表示用ラベル。
export function specialDungeonLabel(definition, progress) {
  const name = definition?.name || definition?.id || "特殊ダンジョン";
  const floor = Math.max(1, Math.floor(Number(progress?.floor) || 1));
  return `${name}（${floor}Fから）`;
}
