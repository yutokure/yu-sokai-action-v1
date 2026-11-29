import { defineMessages } from "./runtime.js";

export const BUILTIN_GENERATOR_DESCRIPTION = "標準生成方式";

defineMessages("generation-display", [
  ["generator", "地形生成"],
  ["fixed-map", "固定マップ"],
  ["catalog-recipe", "生成レシピ"],
  ["world-composition", "複合ワールド"],
  ["worldgen45-showcase", "WG4.5 地形見本"],
  ["worldgen45-world", "WG4.5 ワールド"],
  ["worldgen45-pipeline", "WG4.5 複合生成"],
  ["worldgen45-algorithm", "WG4.5 生成アルゴリズム"],
  ["mme", "メガメガ拡張"],
  ["biome", "バイオーム"],
  ["generation-type", "生成タイプ"],
  ["standard-description", BUILTIN_GENERATOR_DESCRIPTION],
  ["external-name", "追加MODの{group}「{name}」"],
  ["external-type", "追加MODの{group}"],
  ["unknown-world", "名称未設定"],
  ["description-unavailable", "説明はありません。"],
  ["floor", "フロア"]
]);
