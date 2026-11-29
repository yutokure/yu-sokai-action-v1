// FM-11 JRPG Castle & Authority pack builder (FM-11-owned).
//
//   node art/fixed-map-200/fm11-jrpg-castle-authority/design.mjs [--check]   layouts   <- design scripts
//   node art/fixed-map-200/fm11-jrpg-castle-authority/build.mjs  [--check]   package   <- layouts
//
// Layout sources live next to this file (fm11-NN/fm11-NN.layout.json) in the
// shared "fixed-map-200-layout-v1" format. The package is written to
// generated/fixed-map-200/fixed-map-200-fm11/. The shared FM-06 layout compiler
// and review analysis are imported read-only; every map is validated with the
// production MOD 3.0 validator and fixed-tile compiler before anything is written.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateResource3 } from "../../../src/mods3/validation.js";
import { compileFixedTileDescriptor } from "../../../src/mods3/fixed-tile-compiler.js";
import { compileLayout, derivedCollision } from "../../../tools/fixed-map-200/layout-compiler.mjs";
import { analyzeReview } from "../../../tools/fixed-map-200/map-qa.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const ART = path.join(ROOT, "art", "fixed-map-200", "fm11-jrpg-castle-authority");
export const PACK_ID = "fixed-map-200-fm11";
export const PACK_DIR = path.join(ROOT, "generated", "fixed-map-200", PACK_ID);
export const REPORT_DIR = path.join(ROOT, "reports", "fixed-map-200", "fm11");
export const MAP_IDS = Object.freeze(Array.from({ length: 10 }, (_, index) => `fm11-${String(index + 1).padStart(2, "0")}`));
export const STANDARD_TILES_IMPORT = Object.freeze({ pack: "yu-standard-tiles", version: "^1.1.0", required: true, allow: ["materialSet:standard-materials"] });

export const json = value => `${JSON.stringify(value, null, 2)}\n`;
export const sameText = (current, expected) => current !== null && current.replace(/\r\n/g, "\n") === expected.replace(/\r\n/g, "\n");
export const layoutPath = id => path.join(ART, id, `${id}.layout.json`);

export async function loadLayout(id) {
  return JSON.parse(await readFile(layoutPath(id), "utf8"));
}
export async function loadLayouts(ids = MAP_IDS) {
  return Promise.all(ids.map(loadLayout));
}

// Dense arrays stay one row per map row so the generated JSON remains diffable.
export function mapJson(resource) {
  const { width } = resource.space;
  const text = JSON.stringify(resource, null, 2);
  return text.replace(/"(terrain|floor|wall|object|decoration)": \[\n([\s\S]*?)\n\s*\]/g, (match, key, body) => {
    if (!/^\s*-?\d+,?$/m.test(body.split("\n")[0])) return match;
    const values = body.split(",").map(value => value.trim()).filter(Boolean);
    const rows = [];
    for (let index = 0; index < values.length; index += width) rows.push(`        ${values.slice(index, index + width).join(",")}`);
    return `"${key}": [\n${rows.join(",\n")}\n      ]`;
  }) + "\n";
}

export const PACK_INFO = Object.freeze({
  name: "Fixed Map 200 FM11 — JRPG Castle & Authority",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "Fixed Map 200 Production Gate FM-11: ten hand-authored fixed-tile JRPG castle, court, knightly and sacred-authority maps (王城正門 … 廃れた旧王宮). Shared Standard Tiles materials and Core procedural objects / decorations are referenced, never copied."
});

export function manifestFor(sources) {
  return {
    api: "3.0",
    kind: "map-visual",
    id: PACK_ID,
    name: PACK_INFO.name,
    version: PACK_INFO.version,
    author: PACK_INFO.author,
    description: PACK_INFO.description,
    mediaProfile: "normal",
    features: ["core-procedural-assets-v1"],
    usePolicy: "allow-list",
    imports: [{ ...STANDARD_TILES_IMPORT, allow: [...STANDARD_TILES_IMPORT.allow] }],
    content: {
      fixedMaps: sources.map(source => `maps/${source.id}.json`),
      visualScenes: "visuals/scenes.json"
    },
    exports: {
      fixedMap: sources.map(source => source.id),
      visualScene: sources.map(source => source.scene.id)
    }
  };
}

export function buildMap(source) {
  const resource = compileLayout(source);
  validateResource3("fixedMap", structuredClone(resource), `$${source.id}`, { ownerPackId: PACK_ID });
  validateResource3("visualScene", structuredClone(source.scene), `$${source.scene.id}`, { ownerPackId: PACK_ID });
  const descriptor = compileFixedTileDescriptor(structuredClone(resource), { ownerPackId: PACK_ID });
  const collision = derivedCollision(resource);
  const blockedAt = (x, y) => collision.blocked[y * collision.width + x] === 1;
  const review = analyzeReview(collision.width, collision.height, blockedAt, source.review);
  if (!review.pass) throw new Error(`${source.canonicalId}: review analysis failed\n- ${review.findings.join("\n- ")}`);
  return { resource, descriptor, review, collision };
}

export async function packFiles(sources) {
  const files = new Map();
  files.set("manifest.json", json(manifestFor(sources)));
  for (const source of sources) files.set(`maps/${source.id}.json`, mapJson(buildMap(source).resource));
  files.set("visuals/scenes.json", json(sources.map(source => source.scene)));
  return files;
}
