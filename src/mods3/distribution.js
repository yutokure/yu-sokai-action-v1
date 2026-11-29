import { MOD3_PACK_ID_PATTERN, MOD3_PACK_VERSION_PATTERN } from "./pack-identity.js";
import { compareSemver, parseSemver } from "./validation.js";

const sha256 = /^[a-f0-9]{64}$/u;

export async function readModDistribution({ bundled, provenance, tauri, fetchImpl = globalThis.fetch, signal }) {
  const rows = [...bundled].filter(entry => !entry.restoreOnly).map(entry => ({
    ...entry, source: "bundled", prerequisites: entry.dependencies.filter(dep => dep.required !== false).map(dep => dep.pack)
  }));
  if (!tauri && provenance?.distributionAvailable !== false) {
    // Static deployments have no management endpoint. A network failure cannot
    // establish that the HTTP distribution is absent.
    if (!provenance?.serverRuntimeBuildId && provenance?.serverMetadataStatus !== 404) {
      throw new Error("現在の配布元を確認できません。接続を確認して再試行してください");
    }
    if (provenance.serverRuntimeBuildId) {
      const response = await fetchImpl("./__distribution", { cache: "no-store", credentials: "same-origin", signal });
      if (!response.ok) throw new Error(`MME配布一覧を取得できません（HTTP ${response.status}）`);
      const distribution = await response.json();
      if (distribution?.schemaVersion !== "mme-browser-distribution-v1"
        || distribution.runtimeBuildId !== provenance.runtimeBuildId || !Array.isArray(distribution.packages)) {
        throw new Error("ゲームとMOD配布の世代が異なります。ゲームを開き直してください");
      }
      const ids = new Set();
      for (const row of distribution.packages) {
        const { id, version, path, bytes, dependencies, sha256: integrity } = row ?? {};
        if (!MOD3_PACK_ID_PATTERN.test(id ?? "") || !MOD3_PACK_VERSION_PATTERN.test(version ?? "")
          || !sha256.test(integrity ?? "") || typeof path !== "string" || !path.endsWith(".yuactionmod") && !path.endsWith(".zip")
          || !Number.isSafeInteger(bytes) || bytes <= 0 || ids.has(id)
          || !Array.isArray(dependencies) || !dependencies.every(dep => MOD3_PACK_ID_PATTERN.test(dep))) {
          throw new Error("MME配布一覧のパッケージ情報が不正です");
        }
        ids.add(id);
        rows.push({ id, version, key: id + "@" + version, integrity, source: "mme", prerequisites: dependencies,
          async fetchFile() {
            const archive = await fetchImpl("./__distribution/" + encodeURIComponent(path),
              { cache: "no-store", credentials: "same-origin", signal });
            if (!archive.ok) throw new Error(`${id} を取得できません（HTTP ${archive.status}）`);
            const buffer = await archive.arrayBuffer();
            if (buffer.byteLength !== bytes) throw new Error(`${id} の配布サイズが一致しません`);
            return { name: id + "-" + version + ".yuactionmod", size: bytes, arrayBuffer: async () => buffer };
          }
        });
      }
    }
  }
  const byId = new Map();
  for (const row of rows) {
    const old = byId.get(row.id);
    const comparison = old ? compareSemver(parseSemver(row.version), parseSemver(old.version)) : 1;
    if (comparison === 0 && (row.key !== old.key || row.integrity !== old.integrity)) {
      throw new Error(`${row.id} の配布元間で現行版が一致しません`);
    }
    if (comparison > 0) byId.set(row.id, row);
  }
  return byId;
}

export function distributionLoadOrder(rows) {
  const remaining = new Map(rows.map(row => [row.id, row]));
  const ordered = [];
  while (remaining.size) {
    const ready = [...remaining.values()].filter(row => row.prerequisites.every(id => !remaining.has(id)));
    if (!ready.length) throw new Error("配布MODの取得順を解決できません。依存関係を確認してください");
    for (const row of ready) {
      remaining.delete(row.id);
      ordered.push(row);
    }
  }
  return ordered;
}
