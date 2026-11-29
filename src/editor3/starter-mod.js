import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import { createYuActionMod3Zip } from "./mod-exporter.js";
import { disposeMod3Pack, inspectYuActionMod3 } from "../mods3/package-loader.js";

export const STARTER_PACKS = Object.freeze({
  world: { get name() { return t("mod-manager.starter-name.world"); }, id: "my-world" },
  fixed: { get name() { return t("mod-manager.starter-name.fixed"); }, id: "my-courtyard" },
  shared: { get name() { return t("mod-manager.starter-name.shared"); }, id: "my-caves" }
});

function courtyard(name) {
  const width = 12, height = 10;
  const terrain = Array.from({ length: width * height }, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    return x === 0 || x === width - 1 || y === 0 || y === height - 1 ? 2 : 1;
  });
  return {
    id: "courtyard", name, kind: "fixed-tile", space: { mode: "fixed", width, height },
    tileMap: {
      format: "dense-v1",
      bindings: {
        floor: [null, { asset: "core:floor-checker" }], wall: [null, { asset: "core:wall-polygon-wall" }],
        object: [null], decoration: [null, { asset: "core:decor-flower" }]
      },
      terrain,
      floor: terrain.map(cell => Number(cell === 1)), wall: terrain.map(cell => Number(cell === 2)),
      object: terrain.map(() => 0), decoration: terrain.map((cell, i) => Number(cell === 1 && i % 13 === 0))
    }
  };
}

export async function createStarterMod({ template, id, name, author, color, scene }) {
  if (!Object.hasOwn(STARTER_PACKS, template)) throw new Error(t("mod-manager.starter-template-required"));
  if (!name?.trim() || !author?.trim()) throw new Error(t("mod-manager.starter-required-fields"));
  const manifest = { api: "3.0", kind: "map-visual", id, name, version: "1.0.0", author };
  if (template === "fixed") {
    manifest.features = ["core-procedural-assets-v1"];
    manifest.fixedMaps = [courtyard(name)];
  } else {
    const generator = { id: "rooms", name, kind: "rooms", class: "classic",
      space: { mode: "fixed", width: 31, height: 31 }, visualScene: "dawn" };
    if (template === "world") {
      manifest.visualScenes = [{ id: "dawn", backgrounds: [{ type: "solid", color }] }];
      manifest.exports = { visualScene: ["dawn"] };
    } else {
      if (!scene || scene.pack === id) throw new Error(t("mod-manager.starter-scene-required"));
      manifest.imports = [{ pack: scene.pack, version: scene.version, required: true, allow: [`visualScene:${scene.localId}`] }];
      Object.assign(generator, { id: "caves", kind: "cave", visualScene: `${scene.pack}:${scene.localId}` });
    }
    manifest.generators = [generator];
  }
  const archive = await createYuActionMod3Zip([["manifest.json", manifest]]);
  const file = new File([archive], `${id}.yuactionmod`, { type: archive.type });
  const inspected = await inspectYuActionMod3(file);
  disposeMod3Pack(inspected);
  return file;
}

export function exportedScenes(resolved) {
  return (resolved?.order || []).flatMap(pack => (pack.manifest.exports?.visualScene || []).map(localId =>
    ({ pack: pack.id, version: pack.version, localId })));
}
