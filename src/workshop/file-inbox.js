import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { MOD3_LIMITS } from "../mods3/constants.js";

const INBOX_DIRECTORY = "workshop-inbox";
const FIXED_COLLISION_BYTES = 10 + Math.ceil(MOD3_LIMITS.normal.fixedMapDimension ** 2 / 8);
const INBOX_TYPES = {
  project: { name: /^[^/\\:\u0000-\u001f]+\.json$/iu, type: "application/json", sizeErrorKey: "workshop-operation.project-file-limit" },
  mod: { name: /^[^/\\:\u0000-\u001f]+\.yuactionmod$/iu, type: "application/zip", sizeErrorKey: "workshop-operation.inbox-mod-limit",
    limit: MOD3_LIMITS.hardArchiveBytes },
  "fixed-image": { name: /^[^/\\:\u0000-\u001f]+\.(png|webp|jpe?g)$/iu, type: "application/octet-stream",
    limit: MOD3_LIMITS.normal.imageBytes, sizeErrorKey: "workshop-operation.inbox-image-limit", readOnly: true },
  "fixed-collision": { name: /^[^/\\:\u0000-\u001f]+\.(json|png|bin)$/iu, type: "application/octet-stream",
    limit: name => /\.json$/iu.test(name) ? MOD3_LIMITS.jsonBytes : /\.bin$/iu.test(name) ? FIXED_COLLISION_BYTES : MOD3_LIMITS.normal.imageBytes,
    sizeErrorKey: "workshop-operation.inbox-collision-limit", readOnly: true },
  "fixed-region": { name: /^[^/\\:\u0000-\u001f]+\.png$/iu, type: "image/png",
    limit: MOD3_LIMITS.normal.imageBytes, sizeErrorKey: "workshop-operation.inbox-region-limit", readOnly: true }
};

function validInboxFileName(name, contract) {
  return typeof name === "string" && name.length <= 240 && contract.name.test(name);
}

function assertInboxFileSize(size, { limit, sizeErrorKey }, name) {
  if (size > (typeof limit === "function" ? limit(name) : limit)) throw new Error(t(sizeErrorKey));
}

export function assertWorkshopInboxFile(file, kind) {
  const contract = INBOX_TYPES[kind];
  if (!contract || !validInboxFileName(file.name, contract)) throw new Error(t("workshop-operation.inbox-format"));
  assertInboxFileSize(file.size, contract, file.name);
}

function directoryInbox(directory, contract) {
  return {
    label: directory.name,
    async list() {
      const result = [];
      for await (const entry of directory.values()) {
        if (entry.kind === "file" && validInboxFileName(entry.name, contract)) {
          result.push({ name: entry.name, async load() {
            const file = await entry.getFile();
            assertInboxFileSize(file.size, contract, entry.name);
            return file;
          } });
        }
      }
      return result;
    },
    async put(name, blob) {
      if (contract.readOnly) throw new Error(t("workshop-operation.inbox-read-only"));
      if (!validInboxFileName(name, contract)) throw new Error(t("workshop-operation.inbox-invalid-file-name"));
      assertInboxFileSize(blob.size, contract, name);
      const file = await directory.getFileHandle(name, { create: true });
      const writer = await file.createWritable();
      try {
        await writer.write(blob);
        await writer.close();
      } catch (error) {
        await writer.abort().catch(() => {});
        throw error;
      }
    }
  };
}

export async function nativeWorkshopInboxPath(tauri = globalThis.__TAURI__) {
  if (!tauri?.fs || !tauri.path?.appLocalDataDir) return null;
  const { path } = tauri;
  return path.join(await path.appLocalDataDir(), INBOX_DIRECTORY);
}

async function nativeInbox(tauri, contract) {
  const { fs, path } = tauri;
  const folder = await nativeWorkshopInboxPath(tauri);
  await fs.mkdir(folder, { recursive: true });
  return {
    label: folder,
    async list() {
      const entries = await fs.readDir(folder);
      return entries.filter(entry => entry.isFile && !entry.isSymlink && validInboxFileName(entry.name, contract)).map(({ name }) => ({
        name,
        async load() {
          const file = await path.join(folder, name);
          const stat = await fs.lstat(file);
          if (!stat.isFile || stat.isSymlink) throw new Error(t("workshop-operation.inbox-outside-folder"));
          assertInboxFileSize(stat.size, contract, name);
          const bytes = await fs.readFile(file);
          assertInboxFileSize(bytes.byteLength, contract, name);
          return new File([bytes], name, { type: contract.type });
        }
      }));
    },
    async put(name, blob) {
      if (contract.readOnly) throw new Error(t("workshop-operation.inbox-read-only"));
      if (!validInboxFileName(name, contract)) throw new Error(t("workshop-operation.inbox-invalid-file-name"));
      assertInboxFileSize(blob.size, contract, name);
      await fs.writeFile(await path.join(folder, name), new Uint8Array(await blob.arrayBuffer()), { createNew: true });
    }
  };
}

export async function openWorkshopInbox({ host = globalThis, limit, kind = "project" } = {}) {
  const fileType = INBOX_TYPES[kind];
  if (!fileType) return null;
  const contract = { ...fileType, limit: limit ?? fileType.limit };
  const tauri = host.__TAURI__;
  if (tauri?.fs && tauri.path?.appLocalDataDir) return nativeInbox(tauri, contract);
  const storage = host.navigator?.storage;
  if (!storage?.getDirectory) return null;
  const directory = await (await storage.getDirectory()).getDirectoryHandle(INBOX_DIRECTORY, { create: true });
  return directoryInbox(directory, contract);
}

export async function selectWorkshopInboxFolder(host = globalThis, kind = "project") {
  if (typeof host.showDirectoryPicker !== "function") return null;
  const contract = INBOX_TYPES[kind];
  if (!contract) return null;
  const directory = await host.showDirectoryPicker({ id: "workshop-files", mode: "read" });
  return directoryInbox(directory, contract);
}
