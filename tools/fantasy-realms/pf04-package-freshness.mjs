import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import { readMod3Zip } from "../../src/mods3/zip-reader.js";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";
import { assertLibraryReleaseApproved, assertRealmReleaseApproved } from "../tile-atlas-policy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const STANDARD_TILES_PACKAGE = "dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod";
const STANDARD_TILES_GENERATED = "generated/yu-standard-tiles";
const ATLAS_PATH = "assets/tiles/atlas.png";

function jsonFilesUnder(root) {
  const files = [];
  const visit = directory => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) files.push(absolute);
    }
  };
  visit(root);
  return files.sort((left, right) => left.localeCompare(right));
}

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

export async function compareGeneratedJsonWithPackage({
  generatedRoot,
  generatedLabel = generatedRoot,
  archive
} = {}) {
  if (!generatedRoot || !statSync(generatedRoot).isDirectory()) {
    throw new Error(`generated JSON root is unavailable: ${generatedRoot || "<unset>"}`);
  }
  if (!archive || typeof archive.list !== "function" || typeof archive.read !== "function") {
    throw new TypeError("a readable MOD archive is required for freshness comparison");
  }

  const packageFiles = new Set(archive.list().map(entry => String(entry.name).replaceAll("\\", "/")));
  const generatedFiles = jsonFilesUnder(generatedRoot);
  const generatedPaths = new Set(generatedFiles.map(file => path.relative(generatedRoot, file).replaceAll("\\", "/")));
  const comparedFiles = [];
  const discrepancies = [];
  if (!generatedFiles.length) {
    discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/`, packagePath: "", reason: "no-generated-json" });
  }
  for (const generatedFile of generatedFiles) {
    const relative = path.relative(generatedRoot, generatedFile).replaceAll("\\", "/");
    const generatedBytes = readFileSync(generatedFile);
    const reportRow = {
      generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${relative}`,
      packagePath: relative
    };
    if (!packageFiles.has(relative)) {
      discrepancies.push({ ...reportRow, reason: "missing-from-package" });
      continue;
    }

    let packageBytes;
    let generatedJson;
    let packageJson;
    try {
      packageBytes = await archive.read(relative, { cache: false });
      generatedJson = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(generatedBytes));
      packageJson = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(packageBytes));
    } catch (error) {
      discrepancies.push({ ...reportRow, reason: "unreadable-json", detail: String(error?.message || error) });
      continue;
    }
    comparedFiles.push(relative);
    if (!isDeepStrictEqual(generatedJson, packageJson)) {
      discrepancies.push({
        ...reportRow,
        reason: "content-mismatch",
        generatedSha256: sha256(generatedBytes),
        packageSha256: sha256(packageBytes)
      });
    }
  }
  for (const packagePath of packageFiles) {
    if (packagePath.toLowerCase().endsWith(".json") && !generatedPaths.has(packagePath)) {
      discrepancies.push({
        generatedPath: `${generatedLabel.replaceAll("\\", "/")}/(missing)`,
        packagePath,
        reason: "not-in-generated-source"
      });
    }
  }

  return Object.freeze({
    status: discrepancies.length ? "FAIL" : "PASS",
    generatedFileCount: generatedFiles.length,
    comparedFileCount: comparedFiles.length,
    comparedFiles: Object.freeze(comparedFiles),
    discrepancies: Object.freeze(discrepancies.map(row => Object.freeze(row)))
  });
}

export async function compareGeneratedJsonAndApprovedAtlasWithPackage({
  generatedRoot,
  generatedLabel = generatedRoot,
  archive,
  atlasPath = ATLAS_PATH,
  approvedAtlasSha256
} = {}) {
  const json = await compareGeneratedJsonWithPackage({ generatedRoot, generatedLabel, archive });
  const discrepancies = [...json.discrepancies];
  const atlas = {
    path: String(atlasPath).replaceAll("\\", "/"),
    approvedSha256: String(approvedAtlasSha256 || "").toLowerCase(),
    generatedSha256: null,
    packageSha256: null
  };

  try {
    const generatedBytes = readFileSync(path.join(generatedRoot, ...atlas.path.split("/")));
    atlas.generatedSha256 = sha256(generatedBytes);
    if (!archive.list().some(entry => String(entry.name).replaceAll("\\", "/") === atlas.path)) {
      discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${atlas.path}`, packagePath: atlas.path, reason: "missing-from-package" });
    } else {
      atlas.packageSha256 = sha256(await archive.read(atlas.path, { cache: false }));
    }
    if (!/^[0-9a-f]{64}$/.test(atlas.approvedSha256)) {
      discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${atlas.path}`, packagePath: atlas.path, reason: "approved-atlas-hash-unavailable" });
    } else {
      if (atlas.generatedSha256 !== atlas.approvedSha256) {
        discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${atlas.path}`, packagePath: atlas.path, reason: "generated-atlas-not-approved", generatedSha256: atlas.generatedSha256, approvedSha256: atlas.approvedSha256 });
      }
      if (atlas.packageSha256 !== atlas.approvedSha256) {
        discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${atlas.path}`, packagePath: atlas.path, reason: "package-atlas-not-approved", packageSha256: atlas.packageSha256, approvedSha256: atlas.approvedSha256 });
      }
    }
  } catch (error) {
    discrepancies.push({ generatedPath: `${generatedLabel.replaceAll("\\", "/")}/${atlas.path}`, packagePath: atlas.path, reason: "atlas-unreadable", detail: String(error?.message || error) });
  }

  return Object.freeze({
    status: discrepancies.length ? "FAIL" : "PASS",
    generatedFileCount: json.generatedFileCount,
    comparedFileCount: json.comparedFileCount,
    comparedFiles: json.comparedFiles,
    atlas: Object.freeze(atlas),
    discrepancies: Object.freeze(discrepancies.map(row => Object.freeze(row)))
  });
}

function localArchiveFile(file, bytes) {
  return {
    name: path.basename(file),
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
}

export async function auditOfficialPackageFreshness({ root = ROOT, targets: configuredTargets = null } = {}) {
  if (REALMS.length !== 12) throw new Error(`expected 12 Fantasy Realms, found ${REALMS.length}`);
  const defaultTargets = [
    ...REALMS.map(realm => ({
      key: `fantasy-${realm.id}@1.1.0`,
      generatedRoot: path.join(root, "generated", "fantasy-realms", `fantasy-${realm.id}`),
      packagePath: path.join(root, "dist", "fantasy-realms", `fantasy-${realm.id}.yuactionmod`),
      generatedLabel: `generated/fantasy-realms/fantasy-${realm.id}`,
      approvedAtlas: () => assertRealmReleaseApproved(realm.id)
    })),
    {
      key: "yu-standard-tiles@1.1.0",
      generatedRoot: path.join(root, STANDARD_TILES_GENERATED),
      packagePath: path.join(root, STANDARD_TILES_PACKAGE),
      generatedLabel: STANDARD_TILES_GENERATED,
      approvedAtlas: () => assertLibraryReleaseApproved("yu-standard-tiles")
    }
  ];
  const targets = configuredTargets || defaultTargets;
  const packages = [];
  for (const target of targets) {
    let archive = null;
    const packagePath = path.isAbsolute(target.packagePath) ? target.packagePath : path.join(root, target.packagePath);
    const generatedRoot = path.isAbsolute(target.generatedRoot) ? target.generatedRoot : path.join(root, target.generatedRoot);
    try {
      const approved = await target.approvedAtlas();
      const bytes = readFileSync(packagePath);
      archive = await readMod3Zip(localArchiveFile(packagePath, bytes));
      const comparison = await compareGeneratedJsonAndApprovedAtlasWithPackage({
        generatedRoot,
        generatedLabel: target.generatedLabel || path.relative(root, generatedRoot).replaceAll("\\", "/"),
        archive,
        atlasPath: target.atlasPath || ATLAS_PATH,
        approvedAtlasSha256: approved.atlasSha256
      });
      packages.push(Object.freeze({
        key: target.key,
        packagePath: path.relative(root, packagePath).replaceAll("\\", "/"),
        packageSha256: sha256(bytes),
        status: comparison.status,
        generatedFileCount: comparison.generatedFileCount,
        comparedFileCount: comparison.comparedFileCount,
        atlas: comparison.atlas,
        discrepancies: comparison.discrepancies
      }));
    } catch (error) {
      packages.push(Object.freeze({
        key: target.key,
        packagePath: path.relative(root, packagePath).replaceAll("\\", "/"),
        status: "FAIL",
        generatedFileCount: 0,
        comparedFileCount: 0,
        atlas: null,
        discrepancies: Object.freeze([Object.freeze({ reason: "package-or-approval-unavailable", detail: String(error?.message || error) })])
      }));
    } finally {
      archive?.dispose();
    }
  }
  return Object.freeze({
    status: packages.every(pack => pack.status === "PASS") ? "PASS" : "FAIL",
    targets: packages.length,
    packages: Object.freeze(packages)
  });
}

export async function assertOfficialPackageFreshness(options = {}) {
  const report = await auditOfficialPackageFreshness(options);
  if (report.status !== "PASS") {
    const details = report.packages
      .filter(pack => pack.status !== "PASS")
      .map(pack => `${pack.key}: ${pack.discrepancies.map(row => {
        const location = row.generatedPath || row.packagePath
          ? ` (${row.generatedPath || "generated source"} ↔ package:${row.packagePath || "<missing>"})`
          : "";
        return `${row.reason}${location}${row.detail ? `: ${row.detail}` : ""}`;
      }).join(", ")}`);
    throw new Error(`official MOD package freshness failed: ${details.join("; ")}`);
  }
  return report;
}

export function assertGeneratedJsonMatchesPackage(result) {
  if (!result || result.status !== "PASS") {
    const details = (result?.discrepancies || []).map(row => (
      `${row.generatedPath} != package:${row.packagePath} (${row.reason})`
    ));
    throw new Error(`MOD package freshness check failed${details.length ? `: ${details.join("; ")}` : ""}`);
  }
  return result;
}
