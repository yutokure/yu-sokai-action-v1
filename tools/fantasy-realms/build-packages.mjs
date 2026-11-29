import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, readMod3Zip } from "../../src/mods3/zip-reader.js";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";
import { assertRealmReleaseApproved } from "../tile-atlas-policy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const GENERATED = path.join(ROOT, "generated", "fantasy-realms");
const DIST = path.join(ROOT, "dist", "fantasy-realms");
const PREVIEW_DIST = path.join(ROOT, "work", "fantasy-realms-preview-packages");

function u16(value) {
  const result = Buffer.alloc(2); result.writeUInt16LE(value & 0xffff); return result;
}

function u32(value) {
  const result = Buffer.alloc(4); result.writeUInt32LE(value >>> 0); return result;
}

export function deterministicStoredZip(entries) {
  const locals = [];
  const central = [];
  let localOffset = 0;
  for (const [name, raw] of [...entries].sort((left, right) => left[0].localeCompare(right[0]))) {
    const nameBytes = Buffer.from(String(name).replaceAll("\\", "/"), "utf8");
    const data = Buffer.from(raw);
    const crc = crc32(data);
    const local = Buffer.concat([
      u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes, data
    ]);
    locals.push(local);
    central.push(Buffer.concat([
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(localOffset), nameBytes
    ]));
    localOffset += local.length;
  }
  const localBytes = Buffer.concat(locals);
  const centralBytes = Buffer.concat(central);
  return Buffer.concat([
    localBytes, centralBytes, u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(centralBytes.length), u32(localBytes.length), u16(0)
  ]);
}

export async function folderEntries(root, relative = "") {
  const rows = [];
  for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) rows.push(...await folderEntries(root, child));
    else if (!entry.name.endsWith(".yuactionmod")) rows.push([child.replaceAll("\\", "/"), await readFile(path.join(root, child))]);
  }
  return rows;
}

export async function buildPackage(folderName, outputName = `${folderName}.yuactionmod`, { preview = false } = {}) {
  const folder = path.join(GENERATED, folderName);
  const candidateRealmId = folderName.startsWith("fantasy-") ? folderName.slice("fantasy-".length) : null;
  const realmId = REALMS.some(realm => realm.id === candidateRealmId) ? candidateRealmId : null;
  if (realmId && !preview) await assertRealmReleaseApproved(realmId);
  const entries = await folderEntries(folder);
  if (!entries.some(([name]) => name === "manifest.json")) throw new Error(`${folderName}にmanifest.jsonがありません`);
  const bytes = deterministicStoredZip(entries);
  const destination = preview ? PREVIEW_DIST : DIST;
  await mkdir(destination, { recursive: true });
  const output = path.join(destination, outputName);
  await writeFile(output, bytes);
  const file = { name: outputName, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  const archive = await readMod3Zip(file);
  const listed = archive.list();
  archive.dispose();
  if (listed.length !== entries.length) throw new Error(`${outputName}のZIP entry件数が一致しません`);
  return { folder: folderName, output, bytes: bytes.length, entries: entries.length };
}

export async function buildAvailablePackages({ preview = false, realmIds = null } = {}) {
  const reports = [await buildPackage("fantasy-realms-core", undefined, { preview })];
  const realms = realmIds ? REALMS.filter(realm => realmIds.includes(realm.id)) : REALMS;
  for (const realm of realms) {
    const folder = `fantasy-${realm.id}`;
    try {
      await access(path.join(GENERATED, folder, "assets", "tiles", "atlas.png"));
      reports.push(await buildPackage(folder, undefined, { preview }));
    } catch (error) { if (error?.code !== "ENOENT") throw error; }
  }
  try {
    await access(path.join(GENERATED, "fantasy-realms-golden-recipes", "manifest.json"));
    if (!realmIds) reports.push(await buildPackage("fantasy-realms-golden-recipes", undefined, { preview }));
  } catch (error) { if (error?.code !== "ENOENT") throw error; }
  try {
    await access(path.join(GENERATED, "fantasy-realms-worldgen-compositions", "manifest.json"));
    if (!realmIds) reports.push(await buildPackage("fantasy-realms-worldgen-compositions", undefined, { preview }));
  } catch (error) { if (error?.code !== "ENOENT") throw error; }
  const destination = preview ? PREVIEW_DIST : DIST;
  await writeFile(path.join(destination, "package-build.json"), `${JSON.stringify(reports, null, 2)}\n`);
  return reports;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const preview = process.argv.includes("--preview");
  const requestedRealm = process.argv.find(value => value.startsWith("--realm="))?.split("=")[1] || null;
  if (requestedRealm && !REALMS.some(realm => realm.id === requestedRealm)) throw new Error(`Unknown realm: ${requestedRealm}`);
  console.log(JSON.stringify(await buildAvailablePackages({ preview, realmIds: requestedRealm ? [requestedRealm] : null }), null, 2));
}
