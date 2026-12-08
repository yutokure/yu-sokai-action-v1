// F-5 (v1.1.2) tests: the maximum single-response asset audit.
//
// The audit must fail on the exact v1.1.1 shape (a 322 MB frontend JSON that
// becomes one Java byte[] on Android) while still passing the F-1 shape (a
// ~41 MB authenticated gzip original that the WebView expands itself).
// Thresholds are exercised as parameters so no multi-hundred-megabyte fixture
// is ever written to disk.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import {
  ASSET_RESPONSE_FAIL_BYTES,
  ASSET_RESPONSE_WARN_BYTES,
  auditAssetResponseSizes,
  gzipExpandedBytes
} from '../tools/asset-response-size-audit.mjs';

const CATALOG_GZIP = 'src/mme-distribution.generated.json.gz';
const CATALOG_EXPANDED = 'src/mme-distribution.generated.json';

async function fixtureRoot(t, { sizes = {}, tree = null, catalog = null } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'ysa-asset-audit-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'runtime-release.json'), JSON.stringify({
    schemaVersion: 1,
    buildId: 'b'.repeat(64),
    files: Object.fromEntries(Object.keys(sizes).map(key => [key, 'c'.repeat(64)])),
    sizes
  }));
  if (tree) {
    const treeRoot = path.join(root, 'tauri-dist');
    await mkdir(treeRoot, { recursive: true });
    for (const [relative, bytes] of Object.entries(tree)) {
      const target = path.join(treeRoot, ...relative.split('/'));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, bytes);
    }
  }
  if (catalog !== null) {
    const target = path.join(root, 'tauri-dist', ...CATALOG_GZIP.split('/'));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, gzipSync(catalog));
  }
  return root;
}

test('a compressed catalog with a small payload passes', async t => {
  const catalog = Buffer.from(JSON.stringify({ worlds: [{ logicalWorldId: 'mme-01-01' }] }));
  const packed = gzipSync(catalog);
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: packed.length, 'src/main.js': 1024 },
    tree: { 'index.html': Buffer.alloc(2048), 'src/main.js': Buffer.alloc(1024) },
    catalog
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'] });
  assert.equal(report.ok, true, report.errors.join('; '));
  assert.equal(report.errors.length, 0);
  assert.equal(report.staged['tauri-dist'].catalog.bytes, packed.length);
  assert.equal(report.staged['tauri-dist'].catalog.expandedBytes, catalog.length);
  assert.equal(report.source.maxBytes, Math.max(packed.length, 1024));
  assert.equal(report.source.sealedFiles, 2);
});

test('the v1.1.1 shape fails: a 322 MB frontend JSON literal', async t => {
  const catalog = Buffer.from(JSON.stringify({ worlds: [] }));
  const root = await fixtureRoot(t, {
    // Only the declared size is used for the source layer, so no huge file is written.
    sizes: { [CATALOG_EXPANDED]: 322022288 },
    tree: { [CATALOG_EXPANDED]: Buffer.alloc(4096) },
    catalog
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'] });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /expanded MME catalog must not be shipped/);
  assert.match(report.errors.join('\n'), /single-response limit/);
});

test('a staged file above the fail threshold is refused', async t => {
  const catalog = Buffer.from('{"worlds":[]}');
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: gzipSync(catalog).length },
    tree: { 'bundled-mods/big.bin': Buffer.alloc(4096) },
    catalog
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'], warnBytes: 1024, failBytes: 2048 });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /bundled-mods\/big\.bin is .* single-response limit/);
});

test('a staged file between the warn and fail thresholds only warns', async t => {
  const catalog = Buffer.from('{"worlds":[]}');
  const packed = gzipSync(catalog);
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: packed.length },
    tree: { 'bundled-mods/medium.bin': Buffer.alloc(1536) },
    catalog
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'], warnBytes: 1024, failBytes: 4096 });
  assert.equal(report.ok, true, report.errors.join('; '));
  assert.equal(report.warnings.filter(entry => entry.includes('medium.bin')).length, 1);
  assert.equal(report.findings.length, 1);
});

test('a frontend tree without the gzip catalog fails', async t => {
  const root = await fixtureRoot(t, {
    sizes: { 'src/main.js': 16 },
    tree: { 'src/main.js': Buffer.alloc(16) }
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'] });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /is missing; the frontend cannot load the MME catalog offline/);
});

test('a missing runtime seal fails instead of silently passing', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'ysa-asset-audit-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'] });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /runtime-release\.json is missing/);
  assert.equal(report.staged['tauri-dist'].status, 'skipped');
});

test('an oversized JSON literal under another name is refused', async t => {
  const catalog = Buffer.from('{"worlds":[]}');
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: gzipSync(catalog).length },
    tree: { 'src/catalog-copy.json': Buffer.alloc(4096) },
    catalog
  });
  const report = await auditAssetResponseSizes({ root, trees: ['tauri-dist'], warnBytes: 1024, failBytes: 8192 });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /catalog-copy\.json/);
});

test('gzipExpandedBytes reads the trailer without expanding the stream', async t => {
  const payload = Buffer.from(JSON.stringify({ worlds: new Array(64).fill({ a: 1 }) }));
  const root = await mkdtemp(path.join(tmpdir(), 'ysa-asset-audit-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'catalog.json.gz');
  await writeFile(file, gzipSync(payload));
  assert.equal(await gzipExpandedBytes(file), payload.length);
});

test('the default thresholds are the documented 64 MiB warn / 128 MiB fail', () => {
  assert.equal(ASSET_RESPONSE_WARN_BYTES, 64 * 1024 * 1024);
  assert.equal(ASSET_RESPONSE_FAIL_BYTES, 128 * 1024 * 1024);
  // The Android app heap growth limit observed on the crash device was 256 MiB.
  assert.ok(ASSET_RESPONSE_FAIL_BYTES * 2 <= 256 * 1024 * 1024,
    'the fail threshold must leave at least half of a 256 MiB heap for everything else');
});

test('a missing frontend tree fails unless it is explicitly allowed', async t => {
  const catalog = Buffer.from('{"worlds":[]}');
  const packed = gzipSync(catalog);
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: packed.length },
    tree: { 'src/main.js': Buffer.alloc(16) },
    catalog
  });
  const strict = await auditAssetResponseSizes({ root, trees: ['tauri-dist', 'tauri-dist-windows'] });
  assert.equal(strict.ok, false);
  assert.match(strict.errors.join('\n'), /tauri-dist-windows is not staged/);
  assert.equal(strict.staged['tauri-dist-windows'].status, 'skipped');

  const lenient = await auditAssetResponseSizes({ root, trees: ['tauri-dist'], allowMissingTrees: true });
  assert.equal(lenient.ok, true, lenient.errors.join('; '));
});

test('a bundle resource tree is size-audited and can fail the gate', async t => {
  const catalog = Buffer.from('{"worlds":[]}');
  const root = await fixtureRoot(t, {
    sizes: { [CATALOG_GZIP]: gzipSync(catalog).length },
    tree: {},
    catalog
  });
  // Android ships bundle.resources through the same custom-protocol handler.
  await mkdir(path.join(root, 'tauri-resources', 'bundled-mods'), { recursive: true });
  await writeFile(path.join(root, 'tauri-resources', 'bundled-mods', 'huge.bin'), Buffer.alloc(4096));

  const report = await auditAssetResponseSizes({
    root, trees: ['tauri-dist'], warnBytes: 1024, failBytes: 2048
  });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /tauri-resources: bundled-mods\/huge\.bin is .* single-response limit/);
  assert.equal(report.resources['tauri-resources'].status, 'audited');
  assert.equal(report.resources['tauri-resources'].maxFile, 'bundled-mods/huge.bin');
});
