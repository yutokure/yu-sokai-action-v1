import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { readMod3Zip } from "../../src/mods3/zip-reader.js";
import { deterministicStoredZip } from "./build-packages.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SNAPSHOT = JSON.parse(gunzipSync(readFileSync(new URL("./bundled-v1-snapshot.json.gz", import.meta.url))));
const RECIPES = JSON.parse(gunzipSync(readFileSync(new URL("./bundled-recipe-predecessors.json.gz", import.meta.url))));
const PREDECESSORS = [...SNAPSHOT.realms, ...RECIPES];
export const FANTASY_BUNDLED_PREDECESSORS = Object.freeze(PREDECESSORS.map(row => Object.freeze({
  id: row.id, version: row.version, bytes: row.bytes, sha256: row.sha256,
  file: `dist/fantasy-realms/compatibility/${row.id}-${row.version}.yuactionmod`
})));

// The 1.2 archive and its predecessor share all media and authored resources
// except the manifest and generator graph. Validate the reconstructed archive
// against the original published size and identity before making it available.
export async function buildFantasyBundledCompatibility({ root = ROOT } = {}) {
  for (const [index, row] of FANTASY_BUNDLED_PREDECESSORS.entries()) {
    const packagePath = path.join(root, "dist", "fantasy-realms", `${row.id}.yuactionmod`);
    const current = await readFile(packagePath);
    const archive = await readMod3Zip(new File([current], path.basename(packagePath)));
    const overrides = PREDECESSORS[index].files;
    let files;
    try {
      files = [];
      for (const { name } of archive.list()) {
        files.push([name, Object.hasOwn(overrides, name)
          ? Buffer.from(overrides[name], "utf8")
          : await archive.read(name, { cache: false })]);
      }
    } finally {
      archive.dispose();
    }
    const artifact = deterministicStoredZip(files);
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (artifact.length !== row.bytes || hash !== row.sha256) {
      throw new Error(`Published Fantasy Realms predecessor differs: ${row.id}@${row.version}`);
    }
    const target = path.join(root, row.file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, artifact);
  }
  return FANTASY_BUNDLED_PREDECESSORS;
}
