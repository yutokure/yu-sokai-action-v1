import { readFile } from "node:fs/promises";

export async function loadStandardTiles(metadataUrl = new URL("../../generated/yu-standard-tiles/assets/tiles/atlas.meta.json", import.meta.url)) {
  const metadata = JSON.parse(await readFile(metadataUrl, "utf8"));
  const visualRoot = new URL("../../generated/yu-standard-tiles/visuals/", import.meta.url);
  const [imageAtlas, materialSet, visualScene, resourceManifest] = await Promise.all([
    "image-atlas.json", "material-set.json", "scene.json", "resource-manifest.json"
  ].map(name => readFile(new URL(name, visualRoot), "utf8").then(JSON.parse)));
  const byTileId = new Map(metadata.tiles.map(tile => [tile.tileId, tile]));
  const byRuntimeId = new Map();
  for (const tile of metadata.tiles) {
    const list = byRuntimeId.get(tile.runtimeId) || []; list.push(tile); byRuntimeId.set(tile.runtimeId, list);
  }
  return { metadata, resources: { imageAtlas, materialSet, visualScene, resourceManifest }, tile: id => byTileId.get(id), material: id => byRuntimeId.get(id) || [], alias: id => metadata.aliases.find(alias => alias.id === id) };
}

export function composeHsv(global = {}, material = {}) {
  return { hue: ((global.hue ?? 0) + (material.hue ?? 0)) % 360, saturation: (global.saturation ?? 1) * (material.saturation ?? 1), value: (global.value ?? 1) * (material.value ?? 1) };
}
