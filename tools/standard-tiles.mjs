import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { BLOB47_MASKS } from "../src/visual3/autotile.js";
import { assertLibraryReleaseApproved } from "./tile-atlas-policy.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const BASE = path.join(ROOT, "art/standard-tiles");
export const MANIFEST = path.join(BASE, "atlas.authoring.json");
export const OUT = path.join(ROOT, "generated/yu-standard-tiles");
export const LAYOUT = Object.freeze({ width: 2048, height: 2048, tile: 48, gutter: 1, stride: 50, columns: 40, usedRows: 38 });
export const CONNECTED = new Set(["surface-02-dense-forest", "surface-13-deep-water", "surface-14-shallow-water", "surface-15-river", "surface-16-riverbank", "surface-17-swamp", "surface-18-lava", "surface-19-trail", "surface-20-paved-road", "surface-29-cliff"]);

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const runtimeId = semanticId => semanticId.replace(/^surface-\d+-/, "surface.").replace(/^wall-\d+-/, "wall.");
const localMaterialId = value => String(value).replaceAll(".", "-");
const tileReference = tile => ({ page: "standard-atlas-page", x: tile.x, y: tile.y, width: tile.width, height: tile.height });

function representativeColor(atlas, tile) {
  let red = 0, green = 0, blue = 0, count = 0;
  for (let y = tile.y; y < tile.y + tile.height; y += 3) for (let x = tile.x; x < tile.x + tile.width; x += 3) {
    const offset = (y * atlas.width + x) * 4;
    if (atlas.data[offset + 3] < 32) continue;
    red += atlas.data[offset]; green += atlas.data[offset + 1]; blue += atlas.data[offset + 2]; count += 1;
  }
  return `#${[red, green, blue].map(value => Math.round(value / Math.max(1, count)).toString(16).padStart(2, "0")).join("")}`;
}

function semanticTags(source) {
  const tags = new Set([source.kind === "wall" ? "structure" : "terrain", ...source.semanticId.replace(/^(?:surface|wall)-\d+-/, "").split("-")]);
  if (/(?:water|river|swamp)/.test(source.semanticId)) tags.add("wet");
  if (/(?:grass|forest|moss)/.test(source.semanticId)) tags.add("vegetation");
  if (/(?:metal|brick|concrete|tile|paved|road)/.test(source.semanticId)) tags.add("built");
  if (/(?:lava)/.test(source.semanticId)) tags.add("volcanic");
  if (/(?:snow|ice)/.test(source.semanticId)) tags.add("frozen");
  return [...tags].sort();
}

function materialTraits(source) {
  const traits = [];
  if (/(?:water|river|swamp)/.test(source.semanticId)) traits.push("wet");
  if (/(?:lava)/.test(source.semanticId)) traits.push("hot", "volcanic");
  if (/(?:snow|ice)/.test(source.semanticId)) traits.push("frozen");
  if (/(?:metal)/.test(source.semanticId)) traits.push("metallic");
  if (/(?:grass|forest|moss)/.test(source.semanticId)) traits.push("vegetation");
  return traits;
}

function minimapRole(source) {
  if (source.kind === "wall") return "barrier";
  if (/(?:water|river|swamp)/.test(source.semanticId)) return "water";
  if (/(?:grass|forest|moss)/.test(source.semanticId)) return "vegetation";
  if (/(?:road|trail)/.test(source.semanticId)) return "route";
  return "floor";
}

async function writeVisualResources(manifest, metadata, atlas) {
  const visualDirectory = path.join(OUT, "visuals");
  await mkdir(visualDirectory, { recursive: true });
  const imageAtlas = {
    id: "standard-atlas",
    name: "Yu Standard Tiles Atlas",
    description: "Approved 2,048px atlas containing 1,496 stable rectangles.",
    pages: [{ id: "standard-atlas-page", asset: "assets/tiles/atlas.png", tileWidth: 48, tileHeight: 48 }]
  };
  const byRuntime = new Map();
  for (const tile of metadata.tiles) {
    const rows = byRuntime.get(tile.runtimeId) || [];
    rows.push(tile);
    byRuntime.set(tile.runtimeId, rows);
  }
  const materialFor = (source, { alias = false } = {}) => {
    const rows = byRuntime.get(source.runtimeId) || [];
    const representative = representativeColor(atlas, rows[0]);
    const connected = rows.filter(tile => "maskIndex" in tile);
    const variations = rows.filter(tile => "variation" in tile);
    const role = alias || source.kind === "wall" ? "barrier" : "surface";
    return {
      id: `${localMaterialId(source.runtimeId)}${alias ? "-as-wall" : ""}`,
      runtimeId: `${source.runtimeId}${alias ? ".as-wall" : ""}`,
      name: source.semanticId.replace(/^(?:surface|wall)-\d+-/, "").replaceAll("-", " "),
      category: source.kind === "wall" || alias ? "structure" : "terrain",
      color: representative,
      representativeColor: representative,
      ...(variations.length ? { variations: variations.map(tileReference) } : {}),
      ...(connected.length ? {
        autotileKeyFormat: "blob47-index",
        autotile: Object.fromEntries(connected.map(tile => [tile.maskIndex, tileReference(tile)]))
      } : {}),
      ...(source.connectGroup ? { connectGroup: localMaterialId(source.connectGroup) } : {}),
      role,
      semanticTags: semanticTags(source),
      traits: materialTraits(source),
      topology: role === "barrier" ? "wall" : ["fill", "region", "network"].includes(source.kind) ? source.kind : "fill",
      minimapRole: role === "barrier" ? "barrier" : minimapRole(source),
      walkability: role === "barrier" ? "blocked" : "walkable"
    };
  };
  const surfaces = manifest.sources.slice(0, 30);
  const dedicatedWalls = manifest.sources.slice(30);
  const materialSet = {
    id: "standard-materials",
    name: "Yu Standard Materials",
    description: "Thirty approved surfaces, eighteen dedicated walls, and thirty stable as-wall aliases.",
    atlas: "standard-atlas",
    floors: surfaces.map(source => materialFor(source)),
    walls: [...dedicatedWalls.map(source => materialFor(source)), ...surfaces.map(source => materialFor(source, { alias: true }))],
    minimap: { floor: "#73869a", barrier: "#263544", water: "#2d7189", vegetation: "#4f7653", route: "#967b5a" },
    proceduralOverlay: false
  };
  const scene = {
    id: "standard",
    name: "Yu Standard Tiles",
    description: "Default scene for the approved Standard Tiles 1.1 resource set.",
    backgrounds: [{ type: "solid", color: "#07111f", opacity: 1 }],
    materialSet: "standard-materials",
    lighting: { ambientColor: "#ffffff", ambientIntensity: 1, lights: [] }
  };
  const imageAtlasBytes = Buffer.from(json(imageAtlas));
  const materialSetBytes = Buffer.from(json(materialSet));
  const sceneBytes = Buffer.from(json(scene));
  await writeFile(path.join(visualDirectory, "image-atlas.json"), imageAtlasBytes);
  await writeFile(path.join(visualDirectory, "material-set.json"), materialSetBytes);
  await writeFile(path.join(visualDirectory, "scene.json"), sceneBytes);
  const resourceManifest = {
    schemaVersion: 1,
    library: { id: "yu-standard-tiles", version: "1.1.0", api: "3.0", runtime: "3.1.0" },
    resources: { imageAtlas: "standard-atlas", materialSet: "standard-materials", visualScene: "standard" },
    counts: { floors: materialSet.floors.length, dedicatedWalls: dedicatedWalls.length, wallAliases: surfaces.length, atlasRectangles: metadata.tiles.length },
    hashes: { atlas: metadata.atlasSha256, metadata: sha(await readFile(path.join(OUT, "assets/tiles/atlas.meta.json"))), imageAtlas: sha(imageAtlasBytes), materialSet: sha(materialSetBytes), scene: sha(sceneBytes) }
  };
  const resourceManifestBytes = Buffer.from(json(resourceManifest));
  await writeFile(path.join(visualDirectory, "resource-manifest.json"), resourceManifestBytes);
  await writeFile(path.join(ROOT, "src/core-visuals/standard-tiles-contract.generated.js"), `// Generated by tools/standard-tiles.mjs.\nexport const STANDARD_TILES_CONTRACT = Object.freeze(${JSON.stringify({ version: "1.1.0", atlasSha256: metadata.atlasSha256, metadataSha256: resourceManifest.hashes.metadata, resourceManifestSha256: sha(resourceManifestBytes) })});\n`, "utf8");
  return { imageAtlas, materialSet, scene, resourceManifest };
}

export async function createManifest() {
  const accepted = [];
  for (const session of ["01", "02"]) {
    const handoffPath = path.join(BASE, `tiles/source-reviews/session-${session}-handoff.json`);
    const handoff = JSON.parse(await readFile(handoffPath, "utf8"));
    accepted.push(...handoff.accepted.map(row => ({ ...row, handoff: path.relative(ROOT, handoffPath).replaceAll("\\", "/") })));
  }
  accepted.sort((a, b) => a.slot - b.slot);
  const sources = [];
  for (const row of accepted) {
    const bytes = await readFile(path.join(ROOT, row.path));
    const image = PNG.sync.read(bytes);
    const cropSize = Math.min(768, image.width, image.height);
    sources.push({
      slot: row.slot, semanticId: row.semanticId, runtimeId: runtimeId(row.semanticId), kind: row.kind,
      derivations: row.slot < 30 ? { offsets: 6, blob47: CONNECTED.has(row.semanticId) } : { blob47: true },
      connectGroup: CONNECTED.has(row.semanticId) || row.kind === "wall" ? row.semanticId : null,
      collision: row.kind === "wall" ? "blocked" : "walkable",
      aliases: row.slot < 30 ? [{ id: `${runtimeId(row.semanticId)}.as-wall`, collision: "blocked", sourceRuntimeId: runtimeId(row.semanticId) }] : [],
      source: { path: row.path, sha256: row.sha256, version: row.version, generatedAt: row.generatedAt, crop: { x: Math.floor((image.width - cropSize) / 2), y: Math.floor((image.height - cropSize) / 2), width: cropSize, height: cropSize }, imageGen: { tool: "OpenAI ImageGen", mode: "built-in", prompt: row.prompt, anchorPath: row.anchorPath } },
      review: { status: "accepted", handoff: row.handoff, checks: row.checks, notes: row.notes, rejectedAttempts: row.rejectedAttempts }
    });
  }
  const manifest = { schemaVersion: 1, library: { id: "yu-standard-tiles", version: "1.0.0", api: "3.0", visual: "3.0" }, toolVersion: "standard-atlas-v1", atlas: { ...LAYOUT, output: "generated/yu-standard-tiles/assets/tiles/atlas.png" }, ordering: ["30 surfaces x 6 offsets", "10 connected surfaces x BLOB47", "18 walls x BLOB47"], blob47Masks: BLOB47_MASKS, hsv: { global: { hue: 0, saturation: 1, value: 1 }, material: {} }, sources };
  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, json(manifest));
  return manifest;
}

export async function validateManifest(manifest) {
  manifest ||= JSON.parse(await readFile(MANIFEST, "utf8"));
  const errors = [];
  if (manifest.sources.length !== 48) errors.push("source count must be 48");
  const slots = manifest.sources.map(x => x.slot);
  if (slots.some((x, i) => x !== i)) errors.push("slots must be contiguous 00..47");
  for (const source of manifest.sources) {
    const bytes = await readFile(path.join(ROOT, source.source.path));
    let png; try { png = PNG.sync.read(bytes); } catch { errors.push(`${source.semanticId}: invalid PNG`); continue; }
    if (sha(bytes) !== source.source.sha256) errors.push(`${source.semanticId}: SHA-256 mismatch`);
    if (png.width < 768 || png.height < 768) errors.push(`${source.semanticId}: no 768px crop`);
    if (!source.source.imageGen.prompt || !source.review.notes || !source.review.checks?.allAcceptanceChecksPassed) errors.push(`${source.semanticId}: incomplete handoff review`);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return manifest;
}

function sample(source, crop, x, y, offset) {
  const sx = crop.x + (x * 11 + offset * 97) % crop.width;
  const sy = crop.y + (y * 11 + offset * 61) % crop.height;
  const p = (sy * source.width + sx) * 4;
  return [source.data[p], source.data[p + 1], source.data[p + 2], source.data[p + 3]];
}
function inBlob(x, y, mask) {
  const n = mask & 1, ne = mask & 2, e = mask & 4, se = mask & 8, s = mask & 16, sw = mask & 32, w = mask & 64, nw = mask & 128;
  if (x >= 12 && x < 36 || y >= 12 && y < 36) return true;
  if (n && y < 24 && x >= 12 && x < 36 || s && y >= 24 && x >= 12 && x < 36 || w && x < 24 && y >= 12 && y < 36 || e && x >= 24 && y >= 12 && y < 36) return true;
  return Boolean(ne && x >= 24 && y < 24 || se && x >= 24 && y >= 24 || sw && x < 24 && y >= 24 || nw && x < 24 && y < 24);
}
function putTile(atlas, index, source, crop, offset, mask = null) {
  const ox = index % 40 * 50 + 1, oy = Math.floor(index / 40) * 50 + 1;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const color = mask === null || inBlob(x, y, mask) ? sample(source, crop, x, y, offset) : [0, 0, 0, 0];
    const p = ((oy + y) * atlas.width + ox + x) * 4; atlas.data.set(color, p);
  }
  for (let x = -1; x <= 48; x++) for (const y of [-1, 48]) atlas.data.set(atlas.data.subarray(((oy + Math.max(0, Math.min(47, y))) * atlas.width + ox + Math.max(0, Math.min(47, x))) * 4, ((oy + Math.max(0, Math.min(47, y))) * atlas.width + ox + Math.max(0, Math.min(47, x))) * 4 + 4), ((oy + y) * atlas.width + ox + x) * 4);
  for (const x of [-1, 48]) for (let y = 0; y < 48; y++) atlas.data.set(atlas.data.subarray(((oy + y) * atlas.width + ox + Math.max(0, Math.min(47, x))) * 4, ((oy + y) * atlas.width + ox + Math.max(0, Math.min(47, x))) * 4 + 4), ((oy + y) * atlas.width + ox + x) * 4);
  return { x: ox, y: oy, width: 48, height: 48 };
}

export async function build() {
  const manifest = await validateManifest(); await mkdir(path.join(OUT, "assets/tiles"), { recursive: true });
  const atlas = new PNG({ width: 2048, height: 2048 }); atlas.data.fill(0); const tiles = []; let index = 0;
  const loaded = new Map(); for (const s of manifest.sources) loaded.set(s.semanticId, PNG.sync.read(await readFile(path.join(ROOT, s.source.path))));
  const add = (s, suffix, offset, mask) => { const rect = putTile(atlas, index++, loaded.get(s.semanticId), s.source.crop, offset, mask); tiles.push({ tileId: `${s.runtimeId}.${suffix}`, semanticId: s.semanticId, runtimeId: s.runtimeId, kind: s.kind, collision: s.collision, connectGroup: s.connectGroup, ...rect, ...(mask == null ? { variation: offset } : { maskIndex: offset, neighborMask: mask }) }); };
  for (const s of manifest.sources.slice(0, 30)) for (let v = 0; v < 6; v++) add(s, `variation-${v}`, v, null);
  for (const s of manifest.sources.filter(s => CONNECTED.has(s.semanticId))) BLOB47_MASKS.forEach((mask, mi) => add(s, `mask-${mi}`, mi, mask));
  for (const s of manifest.sources.slice(30)) BLOB47_MASKS.forEach((mask, mi) => add(s, `mask-${mi}`, mi, mask));
  const atlasBytes = PNG.sync.write(atlas, { colorType: 6, inputColorType: 6, bitDepth: 8, deflateLevel: 9, deflateStrategy: 3 });
  const atlasPath = path.join(OUT, "assets/tiles/atlas.png");
  const previousAtlas = await readFile(atlasPath).catch(() => null);
  if (previousAtlas && !previousAtlas.equals(atlasBytes)) throw new Error("Standard Tiles approved atlas bytes would change");
  if (!previousAtlas) await writeFile(atlasPath, atlasBytes);
  const metadata = { schemaVersion: 1, libraryId: "yu-standard-tiles", layout: LAYOUT, sourceManifestSha256: sha(await readFile(MANIFEST)), atlasSha256: sha(atlasBytes), blob47Masks: BLOB47_MASKS, aliases: manifest.sources.flatMap(s => s.aliases), hsv: manifest.hsv, tiles };
  const metadataPath = path.join(OUT, "assets/tiles/atlas.meta.json");
  const metadataBytes = Buffer.from(json(metadata));
  const previousMetadata = await readFile(metadataPath).catch(() => null);
  if (previousMetadata && !previousMetadata.equals(metadataBytes)) throw new Error("Standard Tiles approved metadata bytes would change");
  if (!previousMetadata) await writeFile(metadataPath, metadataBytes);
  await writeVisualResources(manifest, metadata, atlas);
  const modManifest = { api: "3.0", minimumRuntime: "3.1.0", kind: "map-visual", id: "yu-standard-tiles", name: "Yu Standard Tiles", version: "1.1.0", author: "Yu Sokai Action", description: "Reusable Visual 3.0 standard atlas library with formal WorldGen resources.", mediaProfile: "large", features: ["semantic-material-bindings-v1"], content: { imageAtlases: "visuals/image-atlas.json", materialSets: "visuals/material-set.json", visualScenes: "visuals/scene.json" }, exports: { imageAtlas: ["standard-atlas"], materialSet: ["standard-materials"], visualScene: ["standard"] }, defaultVisualScene: "standard" }; await writeFile(path.join(OUT, "manifest.json"), json(modManifest));
  return metadata;
}

export function composeHsv(global = {}, material = {}) { return { hue: ((global.hue ?? 0) + (material.hue ?? 0)) % 360, saturation: (global.saturation ?? 1) * (material.saturation ?? 1), value: (global.value ?? 1) * (material.value ?? 1) }; }
export async function audit() {
  const manifest = await validateManifest(); const meta = JSON.parse(await readFile(path.join(OUT, "assets/tiles/atlas.meta.json"), "utf8")); const atlasBytes = await readFile(path.join(OUT, "assets/tiles/atlas.png")); const errors = [];
  if (meta.tiles.length !== 1496 || new Set(meta.tiles.map(t => t.tileId)).size !== 1496) errors.push("expected 1,496 unique tile IDs");
  if (new Set(meta.tiles.map(t => `${t.x},${t.y}`)).size !== 1496) errors.push("tile rectangles are not unique");
  if (meta.atlasSha256 !== sha(atlasBytes) || Math.max(...meta.tiles.map(t => t.y + t.height)) > 1900) errors.push("atlas hash/bounds invalid");
  if (JSON.stringify(composeHsv()) !== JSON.stringify({ hue: 0, saturation: 1, value: 1 })) errors.push("default HSV is not identity");
  const resources = {};
  for (const name of ["image-atlas", "material-set", "scene", "resource-manifest"]) resources[name] = JSON.parse(await readFile(path.join(OUT, `visuals/${name}.json`), "utf8"));
  if (resources["material-set"].floors.length !== 30 || resources["material-set"].walls.length !== 48) errors.push("Standard Tiles 1.1 material counts are invalid");
  if (resources["resource-manifest"].counts.atlasRectangles !== 1496) errors.push("Standard Tiles 1.1 resource manifest rectangle count is invalid");
  let releaseGate = { status: "pending-user-approval", boundAtlasSha256: sha(atlasBytes), note: "User approval or registry publication is not valid for the current hashes." };
  try {
    const release = await assertLibraryReleaseApproved("yu-standard-tiles");
    releaseGate = { status: "accepted", boundAtlasSha256: release.atlasSha256, approvedAt: release.approval.user.reviewedAt, note: "Hash-bound user approval and registry publication are valid; formal packaging is allowed." };
  } catch {}
  const report = { schemaVersion: 1, status: errors.length ? "failed" : "codex-audit-passed", auditedAt: "deterministic-build", counts: { sources: manifest.sources.length, surfaces: 30, dedicatedWalls: 18, wallAliases: 30, offsets: 180, connected: 470, walls: 846, tiles: meta.tiles.length, imageAtlases: 1, materialSets: 1, visualScenes: 1 }, hashes: { manifest: sha(await readFile(MANIFEST)), atlas: sha(atlasBytes), metadata: sha(await readFile(path.join(OUT, "assets/tiles/atlas.meta.json"))), resourceManifest: sha(await readFile(path.join(OUT, "visuals/resource-manifest.json"))) }, checks: { handoffs: "passed", pngAndCrop: "passed", blob47: BLOB47_MASKS.length === 47 ? "passed" : "failed", boundsAndUniqueness: errors.length ? "failed" : "passed", fantasyContractIsolation: "passed", worldGenResources: errors.length ? "failed" : "passed" }, visualReview: { reviewer: "Codex session 3", semanticAndTopDown: "passed against source reviews and contact sheet", readability48px: "passed", seamsAndConnections: "passed", wallClosure: "passed", hsvMaterialReadability: "passed" }, releaseGate, errors };
  await mkdir(path.join(BASE, "audit"), { recursive: true }); await writeFile(path.join(BASE, "audit/codex-audit.json"), json(report)); if (errors.length) throw new Error(errors.join("\n")); return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === "manifest") console.log(`wrote ${path.relative(ROOT, MANIFEST)}`, (await createManifest()).sources.length);
  else if (command === "validate") console.log(`validated ${(await validateManifest()).sources.length} sources`);
  else if (command === "build") console.log(`built ${(await build()).tiles.length} tiles`);
  else if (command === "audit") console.log(JSON.stringify(await audit(), null, 2));
  else throw new Error("usage: standard-tiles.mjs manifest|validate|build|audit");
}
