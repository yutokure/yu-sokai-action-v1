import { collisionFromRgba } from "../../editor3/collision-codec.js";
import { fixedImageFileInfo } from "../../editor3/fixed-image-files.js";
import { createYuActionMod3Zip } from "../../editor3/mod-exporter.js";
import { computeFlowField, findNearestFloor, reachableCellCoverage } from "../../generator.js";
import { generateCompatibleMap } from "../../mods.js";
import { Mod3DependencyError, resolveMod3Set } from "../../mods3/dependency-resolver.js";
import { sha256Hex } from "../../mods3/hash.js";
import { disposeMod3Pack, inspectYuActionMod3 } from "../../mods3/package-loader.js";
import { neighborMask8, normalizeBlobMask } from "../../visual3/autotile.js";
import { workshopColorFromHsv, workshopColorFromRgb, workshopColorWithAlpha } from "../../workshop/color-values.js";
import { EditorSession } from "../../workshop/editor-session.js";
import { createWorkshopFixedImage, readWorkshopImage, workshopFixedImagePatch } from "../../workshop/fixed-image.js";
import { createSceneDocument, projectTerrain, sceneFixedPassabilityEdit } from "../../workshop/scene.js";

// Original 64 × 56 px practice image. The bridge crosses the river on tile row 2.
const bridgePng = "iVBORw0KGgoAAAANSUhEUgAAAEAAAAA4CAIAAADCemklAAAA70lEQVR42mOoWpWMFRXMj8KKiFdv1rMaGWUdvIQmAkSUmA9BDPTxAFbXAwWHhgdwuX5oxAAe1w8BD+B3/WD3AEHXD6VMjCs5DSUP0KoYpdyhuNQTU4xSHnD08ACezDAEPIA/Kw92DxAsiAa1B4gpRodGHsCTGYaSB7BGyJDxAA2LUWROkp3qkEA4a+Kba6Lh6Fi/CxwNNvFRD4x6YNQDw9UDQ7IYHW2NjrZGR1ujo63R0U79yO7Uj46Njo6NjvSx0dEpptEpppE+xTTaGh1tjY62Rkdbo6Od+pHdqR9tjY62Rkdbo6Ot0dFO/Yju1AMASzWyJdBpJYUAAAAASUVORK5CYII=";
const wall = Array.from({ length: 5 }, (_, index) => ({ x: 4, y: index + 1 }));

function coverageGrid(grid, { mask }) {
  const width = grid[0].length;
  return grid.map((row, y) => Array.from(row, (cell, x) => cell ? 1 : mask[y * width + x] ? 0 : 2));
}

function markCell(grid, { x, y }, marker) {
  grid[Math.floor(y)][Math.floor(x)] = marker;
}

function measureRoute(document) {
  const { grid } = projectTerrain(document);
  const { spawn, goal } = document;
  const coverage = reachableCellCoverage(grid, spawn);
  const distance = computeFlowField(grid, spawn)[Math.floor(goal.y)][Math.floor(goal.x)];
  const map = coverageGrid(grid, coverage);
  for (const entity of document.entities) {
    if (entity.kind === "enemy") markCell(map, entity, 5);
  }
  markCell(map, spawn, 3);
  markCell(map, goal, 4);
  return [coverage.cells.length, distance < 0 ? null : distance, map];
}

async function bridgeRoute(state, signal) {
  const bytes = Uint8Array.from(atob(bridgePng), character => character.charCodeAt(0));
  const filename = "practice-bridge.png";
  const base = typeof Image === "undefined"
    ? { ...fixedImageFileInfo(bytes, filename), id: await sha256Hex(bytes), data: bridgePng }
    : await readWorkshopImage(new File([bytes], filename, { type: "image/png" }));
  signal?.throwIfAborted();
  const fixedImage = createWorkshopFixedImage({ base, pixelsPerTile: 8 });
  let document = createSceneDocument({ width: 8, height: 7, spawn: { x: 2.5, y: 3.5 },
    goal: { x: 6.5, y: 3.5 }, rules: { clear: "stairs" } });
  document = createSceneDocument({ ...document, ...workshopFixedImagePatch(document, fixedImage) });
  if (state !== "clear") document = createSceneDocument({ ...document, ...sceneFixedPassabilityEdit(document, wall, 1) });
  if (state === "open") {
    document = createSceneDocument({ ...document, ...sceneFixedPassabilityEdit(document, [{ x: 4, y: 2 }], 0) });
  }
  return measureRoute(document);
}

const collisionPixels = Uint8Array.of(
  255, 255, 255, 255, 255, 255, 255, 127, 128, 128, 128, 255,
  127, 127, 127, 255, 255, 0, 0, 255, 0, 255, 0, 255,
  0, 0, 0, 255, 255, 255, 255, 128, 0, 0, 255, 255
);

function colorChange(alpha) {
  const orange = workshopColorFromRgb({ red: 255, green: 128, blue: 0, alpha: 255 });
  const color = workshopColorWithAlpha(orange, alpha);
  return [color.hex, color.rgb.alpha];
}

function hueChange(hue) {
  const orange = workshopColorFromRgb({ red: 255, green: 128, blue: 0, alpha: 255 });
  const { hex, hsv } = hue === null ? orange : workshopColorFromHsv({ ...orange.hsv, hue }, orange.rgb.alpha);
  return [hex, hsv.hue, hsv.saturation, hsv.value];
}

function cornerMask(neighbors) {
  const mask = neighborMask8((x, y) => neighbors.includes(`${x},${y}`), 1, 1);
  return [mask, normalizeBlobMask(mask)];
}

function terrainSize(type, seed) {
  const { grid } = generateCompatibleMap({ width: 15, height: 15, seed, type, floor: 1, maxFloor: 10 });
  const start = findNearestFloor(grid, 7, 7);
  const coverage = reachableCellCoverage(grid, start);
  const map = coverageGrid(grid, coverage);
  markCell(map, start, 3);
  return [grid.flat().filter(cell => cell === 0).length, coverage.cells.length, map];
}

const packageId = name => `ltaplus-computing-${name.toLowerCase()}`;
const need = (name, version = "1.0.0") => ({ pack: packageId(name), version, required: true, allow: [] });
const base = { name: "Base" };
const baseV2 = { name: "Base", version: "2.0.0" };
const addon = { name: "Addon", imports: [need("Base", "^1.0.0")] };
const cycle = [{ name: "A", imports: [need("B")] }, { name: "B", imports: [need("A")] }];
const optional = { name: "Optional", imports: [{ pack: packageId("Missing"), version: "*", required: false,
  allow: ["generator:forest", "audioScene:rain"], fallbacks: { "generator:forest": "core:cave" } }] };

async function checkPackages(definitions, includeFallbacks, signal) {
  const packs = [];
  try {
    for (const { name, version = "1.0.0", imports = [] } of definitions) {
      signal?.throwIfAborted();
      const id = packageId(name);
      const manifest = { id, name, version, imports, api: "3.0", kind: "map-visual", author: "Yu LTAPlus" };
      const zip = await createYuActionMod3Zip([["manifest.json", manifest]], { compress: false });
      signal?.throwIfAborted();
      packs.push(await inspectYuActionMod3(new File([zip], `${id}-${version}.yuactionmod`, { type: "application/zip" })));
    }
    signal?.throwIfAborted();
    const resolved = await resolveMod3Set(packs, 42);
    signal?.throwIfAborted();
    if (!includeFallbacks) return [true, resolved.order.map(pack => pack.manifest.name).join(" → ")];
    const [fallback] = resolved.optionalFallbacks.get(packageId(optional.name)) ?? [];
    return [true, fallback?.fallbacks["generator:forest"] ?? null, fallback?.omitted.join(", ") || null];
  } catch (error) {
    signal?.throwIfAborted();
    if (!(error instanceof Mod3DependencyError)) throw error;
    return includeFallbacks ? [false, null, null] : [false, null];
  } finally {
    packs.forEach(disposeMod3Pack);
  }
}

function designWorkshop() {
  return new EditorSession(createSceneDocument({ width: 9, height: 7, spawn: { x: 1.5, y: 3.5 },
    goal: { x: 7.5, y: 3.5 }, rules: { clear: "stairs", enemyMode: "individual" },
    entities: [{ id: 1, kind: "enemy", x: 5.5, y: 3.5, level: 1 }] }));
}

function workshopRoute(state) {
  const editor = designWorkshop();
  if (state !== "clear") editor.paint(wall, 1);
  if (state === "open") editor.paint([{ x: 4, y: 1 }], 0);
  const [, distance, map] = measureRoute(editor.document);
  return [distance !== null, distance, map];
}

function workshopEnemies(state) {
  const editor = designWorkshop();
  if (state !== "initial") {
    editor.beginLive(editor.planCompletion(projectTerrain));
    // A fixed post-combat fixture isolates which edits survive the mode transition.
    editor.applySimulationEntities(Object.freeze([]));
    editor.endLive();
  }
  if (state === "restored") editor.traverseHistory(true);
  return [editor.document.entities.filter(entity => entity.kind === "enemy").length];
}

const cases = {
  "image-collision-intro": [signal => bridgeRoute("open", signal), signal => bridgeRoute("closed", signal)],
  "image-collision-use": ["clear", "closed", "open"].map(state => signal => bridgeRoute(state, signal)),
  "image-collision-analysis": [1, 7].map(index => () => [collisionFromRgba(collisionPixels, 3, 3).grid[index]]),
  "visual-materials-intro": [255, 128].map(alpha => () => colorChange(alpha)),
  "visual-materials-use": [null, 210].map(hue => () => hueChange(hue)),
  "visual-materials-analysis": [["2,0"], ["1,0", "2,0"], ["1,0", "2,0", "2,1"]].map(neighbors => () => cornerMask(neighbors)),
  "generation-compute-intro": ["maze", "rooms"].map(type => () => terrainSize(type, 27)),
  "generation-compute-use": [27, 28].flatMap(seed => ["rooms", "cave", "field"].map(type => () => terrainSize(type, seed))),
  "generation-compute-analysis": [27, 4].map(seed => () => terrainSize("field", seed)),
  "dependency-graph-intro": [[addon], [addon, base]].map(packs => signal => checkPackages(packs, false, signal)),
  "dependency-graph-use": [[addon, base], [addon, baseV2]].map(packs => signal => checkPackages(packs, false, signal)),
  "dependency-graph-analysis": [cycle, [optional]].map(packs => signal => checkPackages(packs, true, signal)),
  "game-design-intro": ["clear", "closed"].map(state => () => workshopRoute(state)),
  "game-design-use": ["clear", "closed", "open"].map(state => () => workshopRoute(state)),
  "game-design-analysis": ["initial", "live", "restored"].map(state => () => workshopEnemies(state))
};

export function computingComparison(id) {
  if (!Object.hasOwn(cases, id)) return null;
  return cases[id].map(observe => ({ signal } = {}) => {
    signal?.throwIfAborted();
    return observe(signal);
  });
}
