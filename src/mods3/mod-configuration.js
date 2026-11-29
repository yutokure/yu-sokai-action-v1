import { sha256Hex, stableStringify } from "./hash.js";
import { MAX_ACTIVE_MOD3_PACKS } from "./pack-identity.js";

export const MOD_STARTUP_ACTIONS = Object.freeze(["all", "vanilla"]);

export function normalizeModProfile(value) {
  const revision = Number.isSafeInteger(value?.revision) && value.revision >= 0 ? value.revision : 0;
  const request = value?.pendingStartup;
  // Historical `startup` values described a recurring preference or an
  // already applied vanilla configuration. They cannot authorize a change.
  const pendingStartup = request?.version === 1 && revision > 0 && request.revision === revision
    && MOD_STARTUP_ACTIONS.includes(request.action) && ["approved", "review"].includes(request.status)
    ? { version: 1, revision, action: request.action, status: request.status } : null;
  return {
    revision,
    v2Enabled: value?.v2Enabled !== false,
    pendingStartup
  };
}

export async function archiveContentIdentity(archive) {
  const entries = archive.list().slice().sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const files = [];
  for (const entry of entries) {
    const hash = entry.sha256 ?? await sha256Hex(await archive.read(entry.name));
    files.push([entry.name, hash]);
  }
  return sha256Hex(new TextEncoder().encode(stableStringify(files)));
}

const contentIdentities = new WeakMap();

function packContentIdentity(pack) {
  if (!contentIdentities.has(pack.archive)) {
    const identity = archiveContentIdentity(pack.archive).catch(error => {
      contentIdentities.delete(pack.archive);
      throw error;
    });
    contentIdentities.set(pack.archive, identity);
  }
  return contentIdentities.get(pack.archive);
}

export async function sameMod3Content(left, right) {
  return left.key === right.key && (left.integrity === right.integrity
    || await packContentIdentity(left) === await packContentIdentity(right));
}

export function normalizeModConfiguration(value) {
  if (value?.version !== 1 || !Array.isArray(value.packs) || value.packs.length > MAX_ACTIVE_MOD3_PACKS + 8) throw new Error("保存されたMOD構成の形式が不正です");
  const keys = new Set();
  const packs = value.packs.map(row => {
    const { api, id, version, content } = row ?? {};
    if (![2, 3].includes(api) || typeof id !== "string" || !id || typeof version !== "string" || !version
      || typeof content !== "string" || !/^[a-f0-9]{64}$/u.test(content) || keys.has(api + ":" + id)) {
      throw new Error("保存されたMOD構成の項目が不正です");
    }
    keys.add(api + ":" + id);
    return { api, id, version, content };
  });
  packs.sort((a, b) => a.api - b.api || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { version: 1, packs };
}

export async function effectiveModConfiguration(resolved, v2Packs) {
  const packs = [...v2Packs];
  for (const pack of resolved?.order ?? []) {
    packs.push({ api: 3, id: pack.id, version: pack.version, content: await packContentIdentity(pack) });
  }
  return normalizeModConfiguration({ version: 1, packs });
}

export function compareModConfiguration(saved, current, legacyKeys, legacyPins) {
  if (saved != null) {
    return stableStringify(normalizeModConfiguration(saved)) === stableStringify(current) ? "unchanged" : "changed";
  }
  if (Array.isArray(legacyKeys) && legacyKeys.every(key => typeof key === "string")) {
    const actual = current.packs.filter(row => row.api === 3).map(row => row.id + "@" + row.version).sort();
    if (JSON.stringify([...legacyKeys].sort()) !== JSON.stringify(actual)) return "changed";
  }
  if (Array.isArray(legacyPins) && legacyPins.some(pin => typeof pin?.id === "string" && typeof pin.version === "string"
    && !current.packs.some(row => row.api === 3 && row.id === pin.id && row.version === pin.version))) return "changed";
  return "unknown";
}
