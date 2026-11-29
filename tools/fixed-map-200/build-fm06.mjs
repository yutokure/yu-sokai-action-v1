// FM-06 Three-Style Vertical Slice package builder.
//
//   node tools/fixed-map-200/build-fm06.mjs           write packs
//   node tools/fixed-map-200/build-fm06.mjs --check   fail if packs are stale
//
// Reads examples/fixed-map-200-fm06-vertical-slice/authoring/*.layout.json and
// writes one non-shipping MOD 3.0 package directory per map. Each map is checked
// with the production fixed-tile validator/compiler and the authoring-side
// Review Anchor / Protected Route analysis before anything is written.
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateResource3 } from "../../src/mods3/validation.js";
import { compileFixedTileDescriptor } from "../../src/mods3/fixed-tile-compiler.js";
import { compileLayout, derivedCollision } from "./layout-compiler.mjs";
import { analyzeReview } from "./map-qa.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SLICE_ROOT = path.join(ROOT, "examples", "fixed-map-200-fm06-vertical-slice");
const AUTHORING = path.join(SLICE_ROOT, "authoring");
const PACKS = path.join(SLICE_ROOT, "packs");

const json = value => `${JSON.stringify(value, null, 2)}\n`;
// Checkouts with core.autocrlf may hold CRLF copies of the LF build output.
export const sameText = (current, expected) => current !== null && current.replace(/\r\n/g, "\n") === expected.replace(/\r\n/g, "\n");
// Dense arrays stay one row per map row so the generated JSON remains diffable.
function mapJson(resource) {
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

export async function loadLayouts() {
  const files = (await readdir(AUTHORING)).filter(name => name.endsWith(".layout.json")).sort();
  return Promise.all(files.map(async name => ({ file: path.join(AUTHORING, name), source: JSON.parse(await readFile(path.join(AUTHORING, name), "utf8")) })));
}

export function manifestFor(source) {
  const pkg = source.package;
  return {
    api: "3.0",
    kind: "map-visual",
    id: pkg.id,
    name: pkg.name,
    version: pkg.version,
    author: pkg.author,
    description: pkg.description,
    mediaProfile: "normal",
    ...(pkg.features ? { features: pkg.features } : {}),
    usePolicy: pkg.imports?.length ? "allow-list" : "self-only",
    ...(pkg.imports?.length ? { imports: pkg.imports } : {}),
    content: {
      fixedMaps: [`maps/${source.id}.json`],
      ...(source.scene ? { visualScenes: "visuals/scenes.json" } : {})
    },
    exports: {
      fixedMap: [source.id],
      ...(source.scene ? { visualScene: [source.scene.id] } : {})
    }
  };
}

export function buildMap(source) {
  const resource = compileLayout(source);
  validateResource3("fixedMap", structuredClone(resource), `$${source.id}`, { ownerPackId: source.package.id });
  if (source.scene) validateResource3("visualScene", structuredClone(source.scene), `$${source.scene.id}`, { ownerPackId: source.package.id });
  const descriptor = compileFixedTileDescriptor(structuredClone(resource), { ownerPackId: source.package.id });
  const collision = derivedCollision(resource);
  const blockedAt = (x, y) => collision.blocked[y * collision.width + x] === 1;
  const review = analyzeReview(collision.width, collision.height, blockedAt, source.review);
  if (!review.pass) throw new Error(`${source.canonicalId}: review analysis failed\n- ${review.findings.join("\n- ")}`);
  return { resource, descriptor, review };
}

export async function packFiles(source) {
  const { resource } = buildMap(source);
  const files = new Map([
    ["manifest.json", json(manifestFor(source))],
    [`maps/${source.id}.json`, mapJson(resource)]
  ]);
  if (source.scene) files.set("visuals/scenes.json", json([source.scene]));
  return files;
}

async function main() {
  const check = process.argv.includes("--check");
  const stale = [];
  for (const { source } of await loadLayouts()) {
    const directory = path.join(PACKS, source.package.id);
    for (const [relative, text] of await packFiles(source)) {
      const target = path.join(directory, relative);
      const current = await readFile(target, "utf8").catch(() => null);
      if (sameText(current, text)) continue;
      if (check) { stale.push(path.relative(ROOT, target)); continue; }
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, text, "utf8");
      console.log(`wrote ${path.relative(ROOT, target)}`);
    }
  }
  if (stale.length) {
    console.error(`stale FM-06 packs:\n${stale.join("\n")}`);
    process.exitCode = 1;
  } else if (check) console.log("FM-06 packs are current");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
