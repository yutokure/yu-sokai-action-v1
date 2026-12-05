import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { assertRuntimeReleaseFresh } from './tools/runtime-release.mjs';
import { readManagedFile } from './tools/managed-file.mjs';
import { openDistributionHttp } from './tools/distribution-http.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg'
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');


function candidateLaunchPage(buildId) {
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><title>Yuソーカイアクション</title>
<p id="status" role="status">候補の Runtime を確認しています。少しお待ちください。</p>
<script type="module">
const expected = ${JSON.stringify(buildId)};
const status = document.getElementById('status');
const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
void registration.update().catch(() => {});
function workerBuild(worker) {
  if (!worker) return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = value => { clearTimeout(timer); channel.port1.close(); resolve(value); };
    const timer = setTimeout(() => finish(null), 1000);
    channel.port1.onmessage = event => finish(event.data?.buildId);
    try { worker.postMessage({ type: 'GET_RUNTIME_BUILD_ID' }, [channel.port2]); }
    catch { finish(null); }
  });
}
async function check() {
  if (await workerBuild(registration.active) === expected) {
    location.replace('/');
    return;
  }
  if (await workerBuild(registration.waiting) === expected) {
    status.textContent = '別のゲームタブが開いている場合は閉じてください。確認後に自動で起動します。';
    registration.waiting?.postMessage({ type: 'ACTIVATE_LOCAL_CANDIDATE' });
  }
  setTimeout(check, 600);
}
void check();
</script></html>`;
}

export async function startServer({ root = ROOT, port = Number(process.env.PORT || 4173), host = '127.0.0.1', managed = resolve(root) === resolve(ROOT), distribution = null, candidateLaunch = false, bundledRuntime = null } = {}) {
  const sourceRoot = resolve(root);
  if (bundledRuntime !== null && typeof bundledRuntime !== 'function') throw new Error('Explicit bundled runtime must be a reader function');
  // Pin once for this server's lifetime. Later activations and source checkouts
  // cannot mix its catalog, ESM identity, assets, or worker with another view.
  const prepared = managed ? await (await import('./tools/mme-g16/prepare-distribution.mjs')).prepareManagedDistribution({ root: sourceRoot }) : null;
  if (prepared && distribution) throw new Error('Choose managed preparation or an explicit frozen distribution');
  if (prepared && bundledRuntime) throw new Error('Choose managed preparation or an explicit bundled runtime');
  const servingRoot = prepared?.runtimeDirectory || sourceRoot;
  let runtimeBuildId;
  try { ({ buildId: runtimeBuildId } = await assertRuntimeReleaseFresh({ root: servingRoot })); }
  catch (error) {
    throw new Error(`Runtime release metadata is stale.\nRun node tools/runtime-release.mjs --write for an explicit source/build tree.\n${error.message}`, { cause: error });
  }
  const metadata = JSON.parse(await readFile(resolve(servingRoot, 'runtime-release.json')));
  const allowed = new Map(Object.entries(metadata.files).filter(([file]) => file !== 'sw.template.js'));
  for (const [file, hash] of Object.entries(metadata.generated)) allowed.set(file, hash);
  const metadataBytes = await readManagedFile(servingRoot, 'runtime-release.json');
  allowed.set('runtime-release.json', sha256(metadataBytes));
  const distributionConfig = prepared ? JSON.parse(await readManagedFile(sourceRoot, 'tools/mme-g16/distribution.v1.json')) : distribution?.config;
  const distributionView = prepared || distribution ? await openDistributionHttp(
    { directory: prepared?.releaseDirectory || distribution.directory, config: distributionConfig },
    { runtimeRoot: servingRoot, runtimeBuildId }) : null;
  const packages = new Map();
  const bundledIndexBytes = await readManagedFile(servingRoot, 'assets/bundled-mods-index.json');
  const index = JSON.parse(bundledIndexBytes);
  // prepared mode always builds its own frozen runtime; `bundledRuntime` is the
  // explicit fixture injection point so a small root can start the real HTTP
  // server without the heavy managed preparation.
  const readBundle = bundledRuntime || (prepared && index.packs.length
    ? await (await import('./tools/browser-bundled-runtime.mjs')).prepareBrowserBundledRuntime({
      sourceRoot, indexBytes: bundledIndexBytes,
      buildMissingArtifacts: async () => (await import('./tools/prepare-tauri-build.mjs')).buildModPackages()
    }) : null);
  for (const pack of index.packs) packages.set(pack.file, pack.sha256 || pack.integrity);

  // The directly servable package path: keep the request-time hash check, but
  // when a pinned archive is missing or changed and the prepared bundled runtime
  // can recover it from its authenticated original, restore and re-verify.
  // Anything unrecoverable stays a 404 (never unverified bytes).
  async function readPinnedPackage(relative, expectedHash) {
    try {
      const body = await readManagedFile(sourceRoot, relative);
      if (sha256(body) === expectedHash) return body;
    } catch { /* recovery below */ }
    if (typeof readBundle?.restoreArtifact === 'function') {
      const restored = await readBundle.restoreArtifact(relative).catch(() => false);
      if (restored) {
        const body = await readManagedFile(sourceRoot, relative);
        if (sha256(body) === expectedHash) return body;
      }
    }
    throw new Error('Runtime resource changed since activation');
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      if (candidateLaunch && request.method === 'GET' && url.pathname === '/__runtime'
        && url.searchParams.get('launch') === runtimeBuildId
        && (request.headers['sec-fetch-mode'] === 'navigate' || /(?:^|,)\s*text\/html(?:[;,]|$)/i.test(request.headers.accept || ''))) {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(candidateLaunchPage(runtimeBuildId));
        return;
      }
      if (request.method === 'GET' && url.pathname === '/__runtime') {
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Pragma: 'no-cache', Expires: '0' });
        response.end(JSON.stringify({ schemaVersion: 1, buildId: runtimeBuildId, distributionAvailable: Boolean(distributionView) }) + '\n');
        return;
      }
      if (!['GET', 'HEAD'].includes(request.method)) throw new Error('Unsupported method');
      if (distributionView && url.pathname === '/__distribution') {
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : JSON.stringify(distributionView.document) + '\n');
        return;
      }
      if (distributionView && url.pathname.startsWith('/__distribution/')) {
        const archive = await distributionView.archive(url.pathname);
        if (!archive) throw new Error('Unknown distribution archive');
        response.writeHead(200, { 'Content-Type': 'application/zip', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : archive);
        return;
      }
      const decoded = decodeURIComponent(url.pathname);
      if (decoded.includes('\\') || decoded.includes('\0') || decoded.includes(':')) throw new Error('Unsafe request');
      const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\//, '');
      if (relative.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('Unsafe request');
      if (readBundle && relative.startsWith('bundled-mods/')) {
        const body = await readBundle(relative);
        if (!body) throw new Error('Unknown bundled resource');
        response.writeHead(200, { 'Content-Type': types[extname(relative).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        response.end(request.method === 'HEAD' ? undefined : body);
        return;
      }
      const hash = allowed.get(relative) || packages.get(relative);
      if (!hash) throw new Error('Not a runtime resource');
      // The only source-tree fallback is a package path explicitly pinned by
      // the sealed bundled index. Arbitrary work/.git/reports are unreachable.
      const body = allowed.has(relative)
        ? await readManagedFile(servingRoot, relative)
        : await readPinnedPackage(relative, hash);
      if (sha256(body) !== hash) throw new Error('Runtime resource changed since activation');
      response.writeHead(200, { 'Content-Type': types[extname(relative).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
    }
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(port, host, () => { server.off('error', rejectListen); resolveListen(); });
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  await startServer({ port });
  console.log(`Yuソーカイアクション: http://127.0.0.1:${port}`);
}
