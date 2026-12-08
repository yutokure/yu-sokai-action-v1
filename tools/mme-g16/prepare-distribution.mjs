// Managed originals, immutable expanded release, and activated runtime are
// separate authorities. Normal startup never writes a tracked product file.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { loadCollectionRelease } from '../mega-mega-expansion/collection-build.mjs';
import { sha256 } from '../mme-foundation-batch2/regression-signature.mjs';
import { generateRuntimeRelease, assertRuntimeReleaseFresh, assertRuntimeReleaseTree } from '../runtime-release.mjs';
import { PRODUCT_CATALOG_GZIP_PATH } from './distribution-authority.mjs';

const execute = promisify(execFile);
const MODULE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CONFIG = 'tools/mme-g16/distribution.v1.json';
const CACHE = 'work/g16-managed-runtime';
// F-1 (v1.1.2): the runtime tree carries the compressed authenticated original,
// not the expanded 322 MB catalog.
const CATALOG = PRODUCT_CATALOG_GZIP_PATH;
const bytes = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const digest = value => sha256(bytes(value));
const hashPattern = /^[a-f0-9]{64}$/;

function inside(root, relative) {
  assert.equal(typeof relative, 'string');
  assert.ok(relative && !relative.includes('\\') && !relative.includes(':') && !relative.includes('\0')
    && !relative.split('/').some(part => !part || part === '.' || part === '..'), 'Unsafe managed path');
  const absolute = path.resolve(root, relative), tail = path.relative(root, absolute);
  assert.ok(tail && !tail.startsWith('..') && !path.isAbsolute(tail), 'Managed path escapes root');
  return absolute;
}

export { readManagedFile } from '../managed-file.mjs';
import { readManagedFile } from '../managed-file.mjs';

async function exists(file) {
  try { await fs.lstat(file); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

async function syncDirectory(directory) {
  let handle;
  try { handle = await fs.open(directory, 'r'); await handle.sync(); }
  catch (error) {
    // Windows does not support opening/flushing directory handles through Node.
    if (!['EINVAL', 'ENOTSUP', 'EISDIR', 'EPERM', 'EACCES'].includes(error.code)) throw error;
  } finally { await handle?.close(); }
}

async function writeFlushed(file, content) {
  const handle = await fs.open(file, 'wx');
  try { await handle.writeFile(content); await handle.sync(); }
  finally { await handle.close(); }
}

async function switchPointer(cache, pointer) {
  const temporary = path.join(cache, `.current-${process.pid}-${Date.now()}.tmp`);
  try {
    await writeFlushed(temporary, bytes(pointer));
    // Never unlink current.json first. Windows sharing/antivirus errors leave
    // the complete old pointer intact and are reported as activation failures.
    await fs.rename(temporary, path.join(cache, 'current.json'));
    await syncDirectory(cache);
  } finally { await fs.rm(temporary, { force: true }); }
}

async function verifyExpanded(directory, manifest, config) {
  for (const row of manifest.files) {
    const raw = await readManagedFile(directory, row.path);
    assert.equal(raw.length, row.bytes, `Cached release size changed: ${row.path}`);
    assert.equal(sha256(raw), row.sha256, `Cached release changed: ${row.path}`);
  }
  const release = await loadCollectionRelease(directory);
  try {
    assert.equal(release.index.releaseId, config.releaseId);
    assert.equal(release.catalog.worlds.length, config.worlds);
    assert.equal(sha256(release.files.get('catalog.json')), config.catalogSha256);
    assert.deepEqual(release.catalog.worlds.map(row => row.profile.logicalWorldId).sort(), config.logicalWorldIds);
    assert.equal(release.catalog.worlds.find(row => row.profile.logicalWorldId === 'mme-14-06').artifact.provenance.foundation.generationIdentity, config.acceptedW06Generation);
    if (config.historyRecords !== undefined) assert.equal(release.catalog.dependencyHistory.length, config.historyRecords);
    for (const pin of config.packages) assert.equal(release.index.packages.find(row => row.id === pin.id)?.sha256, pin.sha256);
  } finally { release.dispose(); }
}

async function verifyGeneration(directory, identity, manifest, config) {
  const receipt = JSON.parse(await readManagedFile(directory, 'generation.json'));
  assert.deepEqual(receipt, identity, 'Cache generation identity changed');
  await verifyExpanded(path.join(directory, 'release'), manifest, config);
  const runtime = path.join(directory, 'runtime');
  const metadata = JSON.parse(await readManagedFile(runtime, 'runtime-release.json'));
  for (const file of [...Object.keys(metadata.files || {}), 'sw.js', 'src/runtime-release.generated.js']) await readManagedFile(runtime, file);
  await assertRuntimeReleaseTree({ root: runtime, expectedBuildId: identity.runtimeBuildId });
  await assertRuntimeReleaseFresh({ root: runtime });
  const catalogRow = manifest.files.find(row => row.path === 'catalog.json');
  assert.ok(catalogRow?.source?.sha256, 'Authenticated catalog gzip original declaration required');
  assert.equal(sha256(await readManagedFile(runtime, CATALOG)), catalogRow.source.sha256,
    'Runtime catalog asset differs from the authenticated gzip original');
}

/**
 * Return an explicitly pinned Node/browser runtime root. Node callers import
 * modules from runtimeDirectory (including its relative JSON input), rather
 * than importing the historical source catalog or following current mid-run.
 * checkpoint is an in-process failure injector for the serial regression
 * runner; the CLI offers no bypass of any authentication or verification.
 */
export async function prepareManagedDistribution({ root = MODULE_ROOT, checkpoint = async () => {} } = {}) {
  root = await fs.realpath(root);
  const configBytes = await readManagedFile(root, CONFIG), config = JSON.parse(configBytes);
  const head = (await execute('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim();
  for (const [file, expected] of [[CONFIG, sha256(configBytes)], [config.manifest, config.manifestSha256]]) {
    const committed = await execute('git', ['show', `${head}:${file}`], { cwd: root, encoding: 'buffer', maxBuffer: 4 * 1024 * 1024 });
    assert.equal(sha256(committed.stdout), expected, 'Committed authentic distribution configuration/manifest required');
  }
  const manifestBytes = await readManagedFile(root, config.manifest), manifest = JSON.parse(manifestBytes);
  assert.equal(sha256(manifestBytes), config.manifestSha256);
  assert.equal(manifest.releaseId, config.releaseId);
  assert.ok(hashPattern.test(config.runtimeBuildId), 'Pinned runtime build ID required');
  assert.ok(Array.isArray(manifest.files) && manifest.files.length);
  assert.equal(new Set(manifest.files.map(row => row.path)).size, manifest.files.length);

  // Every invocation authenticates compressed originals, including cache hits.
  // Old generations are neither trusted as originals nor modified during update.
  let catalogBytes;
  for (const row of manifest.files) {
    inside(root, row.path);
    assert.equal(row.source.format, 'gzip');
    const packed = await readManagedFile(root, row.source.file);
    assert.equal(sha256(packed), row.source.sha256, 'Compressed original changed or missing');
    if (row.path === 'catalog.json') {
      catalogBytes = gunzipSync(packed);
      assert.equal(catalogBytes.length, row.bytes);
      assert.equal(sha256(catalogBytes), config.catalogSha256);
      assert.equal(row.sha256, config.catalogSha256);
    }
  }
  assert.ok(catalogBytes, 'Authenticated catalog original required');
  const runtime = await generateRuntimeRelease({ root });
  assert.equal(runtime.buildId, config.runtimeBuildId, 'Runtime sources do not match the submitted managed build');
  const identity = {
    schemaVersion: 'mme-managed-runtime-generation-v1',
    releaseId: config.releaseId, manifestSha256: config.manifestSha256,
    catalogSha256: config.catalogSha256,
    archives: config.packages.map(row => ({ id: row.id, sha256: row.sha256 })),
    runtimeBuildId: runtime.buildId
  };
  const generationId = digest(identity), cache = inside(root, CACHE);
  // Check each existing component before descending or creating beneath it.
  // In particular, mkdir({recursive:true}) must not follow an existing work
  // symlink before we have rejected it.
  for (const relative of ['work', CACHE, `${CACHE}/generations`]) {
    try { await fs.mkdir(inside(root, relative)); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    const info = await fs.lstat(inside(root, relative));
    assert.ok(info.isDirectory() && !info.isSymbolicLink(), 'Managed cache directory must not be a symlink');
  }
  const lock = path.join(cache, 'prepare.lock');
  try { await fs.mkdir(lock); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('Managed distribution preparation is locked; wait for its owner, or verify that the recorded process has stopped before removing prepare.lock');
    throw error;
  }
  let staging;
  try {
    await writeFlushed(path.join(lock, 'owner.json'), bytes({ pid: process.pid, head, generationId, startedAt: new Date().toISOString() }));
    const pointerFile = path.join(cache, 'current.json');
    let previous = null;
    if (await exists(pointerFile)) {
      previous = JSON.parse(await readManagedFile(cache, 'current.json'));
      assert.equal(previous.schemaVersion, 'mme-managed-runtime-pointer-v1');
      assert.ok(hashPattern.test(previous.generationId), 'Invalid active generation pointer');
      assert.equal(previous.generationId, digest(previous.identity), 'Active pointer identity changed');
    }
    await checkpoint('inputs-authenticated');
    const destination = path.join(cache, 'generations', generationId);
    const cached = await exists(destination);
    if (cached) {
      // Current-generation corruption is evidence, not a cache miss. Fail closed
      // and preserve it for diagnosis; explicit safe reconstruction is separate.
      assert.ok((await fs.lstat(destination)).isDirectory() && !(await fs.lstat(destination)).isSymbolicLink());
      await verifyGeneration(destination, identity, manifest, config);
    } else {
      staging = await fs.mkdtemp(path.join(cache, '.staging-'));
      const release = path.join(staging, 'release'), runtimeDirectory = path.join(staging, 'runtime');
      await fs.mkdir(release); await fs.mkdir(runtimeDirectory);
      for (const row of manifest.files) {
        const packed = await readManagedFile(root, row.source.file);
        assert.equal(sha256(packed), row.source.sha256);
        const raw = gunzipSync(packed);
        assert.equal(raw.length, row.bytes); assert.equal(sha256(raw), row.sha256);
        const target = inside(release, row.path);
        await fs.mkdir(path.dirname(target), { recursive: true }); await writeFlushed(target, raw);
      }
      await verifyExpanded(release, manifest, config);
      await checkpoint('release-verified');
      // Copy only fingerprinted regular runtime inputs. No work/reports/.git,
      // package source trees, user files, hardlinks, or symlinks enter the view.
      // F-1 (v1.1.2): the catalog row IS the compressed runtime artifact, so it is
      // read like every other input; the expanded bytes are never substituted for
      // it (that would put 322 MB back into the served runtime tree).
      for (const row of runtime.files) {
        const raw = await readManagedFile(root, row.path);
        assert.equal(raw.length, row.bytes); assert.equal(sha256(raw), row.sha256, 'Runtime input changed during preparation');
        const target = inside(runtimeDirectory, row.path);
        await fs.mkdir(path.dirname(target), { recursive: true }); await writeFlushed(target, raw);
      }
      for (const [file, content] of runtime.outputs) {
        const target = inside(runtimeDirectory, file);
        await fs.mkdir(path.dirname(target), { recursive: true }); await writeFlushed(target, content);
      }
      await writeFlushed(path.join(staging, 'generation.json'), bytes(identity));
      await verifyGeneration(staging, identity, manifest, config);
      await checkpoint('runtime-verified');
      await fs.rename(staging, destination); staging = null;
      await syncDirectory(path.join(cache, 'generations'));
    }
    await checkpoint('before-activation');
    const pointer = { schemaVersion: 'mme-managed-runtime-pointer-v1', generationId, identity };
    // Reuse does not rewrite the pointer. A failed new activation leaves the
    // prior runtime available to an already-running, pinned server.
    if (previous?.generationId !== generationId) await switchPointer(cache, pointer);
    return {
      status: 'AUTHENTIC_MANAGED_DISTRIBUTION_STRICT_PREPARED', head,
      generationId, ...identity, worlds: config.worlds, historyRecords: config.historyRecords,
      cached, previousGenerationId: previous?.generationId || null,
      releaseDirectory: path.join(destination, 'release'), runtimeDirectory: path.join(destination, 'runtime'),
      allManagedCompressedInputsVerified: true, allCachedRawInputsVerified: true,
      trackedFilesWritten: [], oldSaveMigration: false, readerOrFormatChanges: false
    };
  } finally {
    if (staging) await fs.rm(staging, { recursive: true, force: true });
    await fs.rm(lock, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await prepareManagedDistribution())); }
  catch (error) { console.error(error.stack || error); process.exitCode = 1; }
}
