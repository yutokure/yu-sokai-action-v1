import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deterministicStoredZip } from "./fantasy-realms/build-packages.mjs";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { readMod3Zip } from "../src/mods3/zip-reader.js";
import { assertLibraryReleaseApproved } from "./tile-atlas-policy.mjs";
import { audit, build, OUT } from "./standard-tiles.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist", "yu-standard-tiles");
const VERSION = "1.1.0";
const PACKAGE_NAME = `Yu-Standard-Tiles-${VERSION}.yuactionmod`;
const PACKAGE_PATH = path.join(DIST, PACKAGE_NAME);
const PACKAGE_FILES = Object.freeze([
  "manifest.json",
  "assets/tiles/atlas.meta.json",
  "assets/tiles/atlas.png",
  "visuals/image-atlas.json",
  "visuals/material-set.json",
  "visuals/scene.json",
  "visuals/resource-manifest.json"
]);

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const modFile = bytes => ({
  name: PACKAGE_NAME,
  size: bytes.length,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
});

export async function buildStandardTilesDistribution() {
  const release = await assertLibraryReleaseApproved("yu-standard-tiles");
  const entries = [];
  for (const name of PACKAGE_FILES) entries.push([name, await readFile(path.join(OUT, ...name.split("/")))]);
  const bytes = deterministicStoredZip(entries);
  await mkdir(DIST, { recursive: true });
  await writeFile(PACKAGE_PATH, bytes);
  const pack = await inspectYuActionMod3(modFile(bytes), { allowLarge: true, deviceSupportsLargeImages: true });
  try {
    if (pack.id !== "yu-standard-tiles" || pack.version !== VERSION) throw new Error("built package identity does not match the approved library");
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const report = {
    schemaVersion: 1,
    product: "Yu Standard Tiles",
    version: VERSION,
    output: path.relative(ROOT, PACKAGE_PATH).replaceAll("\\", "/"),
    bytes: bytes.length,
    entries: entries.length,
    sha256: sha256(bytes),
    approval: {
      manifestSha256: release.manifestSha256,
      atlasSha256: release.atlasSha256,
      metadataSha256: release.metadataSha256,
      userReviewedAt: release.approval.user.reviewedAt
    }
  };
  await writeFile(path.join(DIST, "distribution-build.json"), json(report));
  return report;
}

export async function auditStandardTilesDistribution({ root = ROOT, writeReport = true } = {}) {
  root = path.resolve(root);
  const packagePath = path.join(root, "dist", "yu-standard-tiles", PACKAGE_NAME);
  const generatedRoot = path.join(root, "generated", "yu-standard-tiles");
  const reportPath = path.join(root, "dist", "yu-standard-tiles", "distribution-audit.json");
  const release = await assertLibraryReleaseApproved("yu-standard-tiles");
  const bytes = await readFile(packagePath);
  const archive = await readMod3Zip(modFile(bytes));
  const errors = [];
  try {
    const actualNames = archive.list().map(entry => entry.name).sort();
    if (JSON.stringify(actualNames) !== JSON.stringify([...PACKAGE_FILES].sort())) errors.push("package entry catalog differs from the approved Standard Tiles 1.1 library");
    for (const name of PACKAGE_FILES) {
      const embedded = await archive.read(name, { cache: false });
      const local = await readFile(path.join(generatedRoot, ...name.split("/")));
      if (!Buffer.from(embedded).equals(local)) errors.push(`${name}: embedded bytes differ from the approved generated file`);
    }
  } finally {
    archive.dispose();
  }
  const pack = await inspectYuActionMod3(modFile(bytes), { allowLarge: true, deviceSupportsLargeImages: true });
  try {
    if (pack.id !== "yu-standard-tiles" || pack.version !== VERSION) errors.push("strict MOD 3 loader returned an unexpected package identity");
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const report = {
    schemaVersion: 1,
    ok: errors.length === 0,
    archive: path.relative(root, packagePath).replaceAll("\\", "/"),
    bytes: bytes.length,
    sha256: sha256(bytes),
    entries: PACKAGE_FILES.length,
    strictMod3Load: errors.length === 0 ? "passed" : "failed",
    approvedHashes: {
      manifest: release.manifestSha256,
      atlas: release.atlasSha256,
      metadata: release.metadataSha256
    },
    errors
  };
  if (writeReport) await writeFile(reportPath, json(report));
  if (errors.length) throw new Error(errors.join("\n"));
  return report;
}

export async function releaseStandardTiles() {
  await build();
  await audit();
  const distribution = await buildStandardTilesDistribution();
  const distributionAudit = await auditStandardTilesDistribution();
  return { distribution, distributionAudit };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  if (command === "build") console.log(json(await buildStandardTilesDistribution()));
  else if (command === "audit") console.log(json(await auditStandardTilesDistribution()));
  else if (command === "release") console.log(json(await releaseStandardTiles()));
  else throw new Error("usage: standard-tiles-distribution.mjs build|audit|release");
}
