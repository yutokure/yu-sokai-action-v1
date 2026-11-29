import { RUNTIME_BUILD_ID } from './runtime-release.generated.js';
import { MME_RELEASE_CATALOG } from './mme-selector.js';
import { sha256Hex } from './mods3/hash.js';

export function validateBrowserDistribution(document) {
  const expected = MME_RELEASE_CATALOG.source;
  if (document?.schemaVersion !== 'mme-browser-distribution-v1' || document.runtimeBuildId !== RUNTIME_BUILD_ID
    || document.releaseId !== expected.releaseId || document.catalogSha256 !== expected.catalogSha256) {
    throw new Error('配布物とRuntimeの識別情報が一致しません。起動し直してください');
  }
  if (!Array.isArray(document.packages) || document.packages.length !== 32) throw new Error('実32 packの配布一覧がありません');
  const seen = new Set();
  for (const row of document.packages) {
    if (!row.id || !row.version || !/^[a-f0-9]{64}$/.test(row.sha256) || !Number.isSafeInteger(row.bytes) || row.bytes < 1
      || typeof row.path !== 'string' || !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9._-]+\.yuactionmod$/.test(row.path)
      || seen.has(row.id) || !Array.isArray(row.dependencies) || row.dependencies.some(id => !seen.has(id))) throw new Error('配布packの識別情報・依存順が不正です');
    seen.add(row.id);
  }
  const required = new Set(MME_RELEASE_CATALOG.worlds.flatMap(row => row.requiredPackIds));
  if ([...required].some(id => !seen.has(id))) throw new Error('Worldが必要とするpackがありません');
  return document;
}

// Explicit owner action; the normal importer retains provenance, references,
// strict archive checks and IndexedDB ownership. Each completed pack is durable,
// so a later failure can be retried without overwriting unrelated save data.
export async function installBrowserDistribution({ fetchFile = fetch, install, activePackages, progress = () => {} }) {
  const response = await fetchFile('/__distribution', { cache: 'no-store' });
  if (!response.ok) throw new Error('この起動元には実packがありません。候補パッケージのStart.cmdで起動してください');
  const document = validateBrowserDistribution(await response.json());
  let installed = 0, reused = 0;
  for (const [index, row] of document.packages.entries()) {
    progress(`${index + 1}/${document.packages.length} ${row.id}`);
    const current = activePackages().find(pack => pack.id === row.id && pack.version === row.version && pack.enabled && pack.integrity === row.sha256);
    if (current) { reused++; continue; }
    const download = await fetchFile(`/__distribution/${encodeURIComponent(row.path)}`, { cache: 'no-store' });
    if (!download.ok) throw new Error(`${row.id}を取得できません（HTTP ${download.status}）`);
    const bytes = new Uint8Array(await download.arrayBuffer());
    if (bytes.length !== row.bytes || await sha256Hex(bytes) !== row.sha256) throw new Error(`${row.id}のSHA-256が一致しません`);
    await install(new File([bytes], row.path.split('/').at(-1), { type: 'application/zip' }));
    const saved = activePackages().find(pack => pack.id === row.id && pack.version === row.version && pack.enabled && pack.integrity === row.sha256);
    if (!saved) throw new Error(`${row.id}を有効化できません。既存の出撃・保存が別の版を参照している可能性があります。MOD管理で理由を確認してください`);
    installed++;
  }
  return { releaseId: document.releaseId, runtimeBuildId: document.runtimeBuildId, installed, reused, packs: document.packages.length };
}
