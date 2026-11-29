import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import { createMapFragment, fragmentCollision, fragmentIndex, setFragmentCollision } from "./map-fragment.js";

function macroKey(x, y) {
  return `${x},${y}`;
}

function nearestFloor(fragment, target) {
  let best = null;
  let bestDistance = Infinity;
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) {
    for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
      if (fragmentCollision(fragment, x, y) !== 0) continue;
      const distance = Math.abs(x - target.x) + Math.abs(y - target.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x, y };
      }
    }
  }
  return best;
}

function carveConnection(fragment, port) {
  const target = nearestFloor(fragment, port) || {
    x: fragment.bounds.x + Math.floor(fragment.bounds.width / 2),
    y: fragment.bounds.y + Math.floor(fragment.bounds.height / 2)
  };
  let x = port.x;
  let y = port.y;
  setFragmentCollision(fragment, x, y, 0);
  while (x !== target.x) {
    x += Math.sign(target.x - x);
    setFragmentCollision(fragment, x, y, 0);
  }
  while (y !== target.y) {
    y += Math.sign(target.y - y);
    setFragmentCollision(fragment, x, y, 0);
  }
}

function macroPorts(worldSeed, generatorId, macroX, macroY, size) {
  const inset = Math.max(4, Math.floor(size * .12));
  const span = size - inset * 2;
  const verticalOffset = boundaryX => inset + combineSeed(worldSeed, generatorId, "vertical", boundaryX, macroY) % span;
  const horizontalOffset = boundaryY => inset + combineSeed(worldSeed, generatorId, "horizontal", macroX, boundaryY) % span;
  const x = macroX * size;
  const y = macroY * size;
  return [
    { x, y: y + verticalOffset(macroX) },
    { x: x + size - 1, y: y + verticalOffset(macroX + 1) },
    { x: x + horizontalOffset(macroY), y },
    { x: x + horizontalOffset(macroY + 1), y: y + size - 1 }
  ];
}

function sliceFragment(source, bounds) {
  const result = createMapFragment(bounds);
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      const sourceIndex = fragmentIndex(source, x, y);
      const targetIndex = fragmentIndex(result, x, y);
      if (sourceIndex < 0) continue;
      result.floorMask[targetIndex] = source.floorMask[sourceIndex];
      result.wallMask[targetIndex] = source.wallMask[sourceIndex];
      result.biomeMap[targetIndex] = source.biomeMap[sourceIndex];
      result.floorMaterialMap[targetIndex] = source.floorMaterialMap[sourceIndex];
      result.wallMaterialMap[targetIndex] = source.wallMaterialMap[sourceIndex];
    }
  }
  result.decorationCandidates = source.decorationCandidates.filter(candidate => candidate.x >= bounds.x && candidate.y >= bounds.y && candidate.x < bounds.x + bounds.width && candidate.y < bounds.y + bounds.height);
  result.backgroundHints = [...source.backgroundHints];
  result.visualTags = new Set(source.visualTags);
  return result;
}

export function createMacroRegionGenerator(wholeMapGenerator, { generatorId = "macro", chunkSize = 32, macroChunks = MOD3_LIMITS.macroRegionChunks, cacheLimit = 8 } = {}) {
  if (typeof wholeMapGenerator !== "function") throw new Error("Macro RegionにはWhole Map Generatorが必要です");
  const macroSize = chunkSize * macroChunks;
  const cache = new Map();
  return context => {
    const macroX = Math.floor(context.chunkX / macroChunks);
    const macroY = Math.floor(context.chunkY / macroChunks);
    const key = macroKey(macroX, macroY);
    let macro = cache.get(key);
    if (!macro) {
      const bounds = { x: macroX * macroSize, y: macroY * macroSize, width: macroSize, height: macroSize };
      macro = wholeMapGenerator({ ...context, macroX, macroY, bounds, seed: combineSeed(context.worldSeed, generatorId, macroX, macroY, "macro") });
      if (!macro?.bounds || macro.bounds.x !== bounds.x || macro.bounds.y !== bounds.y || macro.bounds.width !== bounds.width || macro.bounds.height !== bounds.height) {
        throw new Error(`Whole Map GeneratorのMacro Region boundsが不正です: ${key}`);
      }
      for (const port of macroPorts(context.worldSeed, generatorId, macroX, macroY, macroSize)) carveConnection(macro, port);
      cache.set(key, macro);
      while (cache.size > cacheLimit) cache.delete(cache.keys().next().value);
    } else {
      cache.delete(key);
      cache.set(key, macro);
    }
    return sliceFragment(macro, context.bounds);
  };
}
