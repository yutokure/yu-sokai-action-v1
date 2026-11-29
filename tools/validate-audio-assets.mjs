// Validates every audio file referenced by the core audio mapping.
// Usage: node tools/validate-audio-assets.mjs
import { readdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { CORE_AUDIO_FILES } from "../src/audio3/core-audio-assets.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AUDIO_ROOT = join(ROOT, "assets", "audio");
const BGM_LIMIT = 12 * 1024 * 1024;
const SE_LIMIT = 1024 * 1024;

async function walk(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await walk(full));
    else result.push(full);
  }
  return result;
}

const errors = [];
const warnings = [];

for (const referenced of CORE_AUDIO_FILES) {
  const absolute = join(ROOT, referenced);
  const extension = referenced.slice(referenced.lastIndexOf(".")).toLowerCase();
  try {
    const info = await stat(absolute);
    const isSe = referenced.startsWith("assets/audio/se/");
    const limit = isSe ? SE_LIMIT : BGM_LIMIT;
    if (![".ogg", ".wav"].includes(extension)) {
      errors.push(`${referenced}: 未対応の拡張子 ${extension}`);
    }
    if (info.size > limit) {
      errors.push(`${referenced}: ${info.size} bytes が上限 ${limit} bytes を超過`);
    }
  } catch {
    errors.push(`${referenced}: ファイルが見つかりません`);
  }
}

const onDisk = (await walk(AUDIO_ROOT)).map(path => relative(ROOT, path).replace(/\\/g, "/"));
for (const file of onDisk) {
  if (!CORE_AUDIO_FILES.includes(file)) {
    warnings.push(`${file}: マッピングから未参照`);
  }
}
for (const referenced of CORE_AUDIO_FILES) {
  if (!onDisk.includes(referenced)) {
    errors.push(`${referenced}: assets/audio 配下に見つかりません`);
  }
}

const totalBytes = (await Promise.all(onDisk.map(async path => (await stat(join(ROOT, path))).size)))
  .reduce((sum, size) => sum + size, 0);

console.log(`audio assets: ${onDisk.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`referenced: ${CORE_AUDIO_FILES.length} files`);
if (warnings.length) console.log(`warnings (${warnings.length}):\n${warnings.map(item => `  - ${item}`).join("\n")}`);
if (errors.length) {
  console.error(`errors (${errors.length}):\n${errors.map(item => `  - ${item}`).join("\n")}`);
  process.exit(1);
}
console.log("audio assets OK");
