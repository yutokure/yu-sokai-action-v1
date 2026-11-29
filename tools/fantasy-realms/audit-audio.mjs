import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";
import { buildFantasyDefinitions } from "./build-content.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const GENERATED = path.join(ROOT, "generated", "fantasy-realms");
const REPORT = path.join(ROOT, "reports", "fantasy-realms", "audio-audit.json");
const LEDGER = path.join(ROOT, "art", "fantasy-realms", "audio-source-ledger.json");

function sha256(bytes) { return createHash("sha256").update(bytes).digest("hex"); }

function parseWav(bytes, label) {
  if (bytes.length < 46 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") throw new Error(`${label}: invalid RIFF/WAVE`);
  const format = bytes.readUInt16LE(20);
  const channels = bytes.readUInt16LE(22);
  const sampleRate = bytes.readUInt32LE(24);
  const bits = bytes.readUInt16LE(34);
  const dataSize = bytes.readUInt32LE(40);
  if (format !== 1 || channels !== 1 || sampleRate !== 22050 || bits !== 16) throw new Error(`${label}: expected mono PCM16 22050Hz`);
  if (44 + dataSize !== bytes.length || dataSize % 2) throw new Error(`${label}: inconsistent data chunk`);
  const samples = dataSize / 2;
  let peak = 0;
  let sumSquares = 0;
  for (let offset = 44; offset < bytes.length; offset += 2) {
    const value = bytes.readInt16LE(offset) / 32768;
    peak = Math.max(peak, Math.abs(value));
    sumSquares += value * value;
  }
  const first = bytes.readInt16LE(44);
  const last = bytes.readInt16LE(bytes.length - 2);
  return { channels, sampleRate, bits, duration: samples / sampleRate, peak, rms: Math.sqrt(sumSquares / samples), seamDelta: Math.abs(first - last) / 32768 };
}

function expectedFiles() {
  return [
    ...["quiet-cycle", "wonder-cycle"].map(value => `assets/audio/bgm/${value}.wav`),
    ...Array.from({ length: 8 }, (_, index) => `assets/audio/loops/loop-${String(index + 1).padStart(2, "0")}.wav`),
    ...Array.from({ length: 16 }, (_, index) => `assets/audio/oneshots/one-shot-${String(index + 1).padStart(2, "0")}.wav`),
    ...Array.from({ length: 4 }, (_, index) => `assets/audio/positional/positional-${index + 1}.wav`)
  ];
}

function collectSceneAssets(scene) {
  return [scene.bgm, ...(scene.ambientLoops || []), ...(scene.biomeLoops || []), ...(scene.intermittent || []), ...(scene.positional || [])]
    .filter(Boolean).map(value => value.asset);
}

export async function auditFantasyAudio() {
  const definitions = buildFantasyDefinitions();
  const ledger = JSON.parse(await readFile(LEDGER, "utf8"));
  const ledgerByRealm = new Map(ledger.realms.map(value => [value.realm, value]));
  const expected = expectedFiles();
  const globalHashes = new Map();
  const realms = [];
  const errors = [];
  for (const realm of REALMS) {
    const pack = definitions.realms.find(value => value.realm.id === realm.id);
    const license = ledgerByRealm.get(realm.id);
    const licenseByPath = new Map((license?.assets || []).map(value => [value.path, value]));
    const sceneAssets = new Set(pack.content.audioScenes.flatMap(collectSceneAssets));
    const realmReport = { realm: realm.id, scenes: pack.content.audioScenes.length, files: 0, bgm: 0, loops: 0, oneShots: 0, positional: 0, errors: [] };
    const fail = message => { realmReport.errors.push(message); errors.push(`${realm.id}: ${message}`); };
    if (realmReport.scenes !== 16) fail(`expected 16 audio scenes, got ${realmReport.scenes}`);
    if (!license || license.license !== "CC0-1.0") fail("missing CC0-1.0 realm ledger");
    for (const relative of expected) {
      const file = path.join(GENERATED, `fantasy-${realm.id}`, ...relative.split("/"));
      try {
        const bytes = await readFile(file);
        const info = parseWav(bytes, `${realm.id}/${relative}`);
        const hash = sha256(bytes);
        realmReport.files += 1;
        if (relative.includes("/bgm/")) realmReport.bgm += 1;
        else if (relative.includes("/loops/")) realmReport.loops += 1;
        else if (relative.includes("/oneshots/")) realmReport.oneShots += 1;
        else realmReport.positional += 1;
        if (info.peak < .08 || info.rms < .004) fail(`${relative} is effectively silent`);
        if (!relative.includes("/oneshots/") && info.seamDelta > .0001) fail(`${relative} loop seam delta ${info.seamDelta}`);
        if (!sceneAssets.has(relative)) fail(`${relative} is not referenced by an audio scene`);
        if (licenseByPath.get(relative)?.sha256 !== hash) fail(`${relative} ledger hash mismatch`);
        const existing = globalHashes.get(hash);
        if (existing) fail(`${relative} duplicates ${existing}`);
        else globalHashes.set(hash, `${realm.id}/${relative}`);
      } catch (error) { fail(`${relative}: ${error.message}`); }
    }
    if (realmReport.bgm !== 2 || realmReport.loops !== 8 || realmReport.oneShots !== 16 || realmReport.positional !== 4) fail("category counts do not match 2/8/16/4");
    realms.push(realmReport);
  }
  if (ledger.policy?.thirdPartySamples !== false || ledger.policy?.license !== "CC0-1.0") errors.push("global audio license policy is incomplete");
  const report = { ok: errors.length === 0, generatedAt: new Date().toISOString(), totals: { realms: realms.length, scenes: realms.reduce((sum, value) => sum + value.scenes, 0), files: realms.reduce((sum, value) => sum + value.files, 0), uniqueHashes: globalHashes.size }, realms, errors };
  await mkdir(path.dirname(REPORT), { recursive: true });
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  if (!report.ok) throw new Error(`Fantasy audio audit failed (${errors.length}):\n${errors.slice(0, 20).join("\n")}`);
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await auditFantasyAudio();
  console.log(JSON.stringify({ ok: report.ok, totals: report.totals, realms: report.realms.map(value => ({ realm: value.realm, files: value.files, errors: value.errors.length })) }, null, 2));
}
