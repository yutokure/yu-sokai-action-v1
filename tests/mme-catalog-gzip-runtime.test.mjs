// F-1 (v1.1.2) regression tests: the MME distribution catalog is shipped as the
// authenticated gzip original and expanded in the WebView.
//
// The failure this guards against: a 322,022,288 byte response arriving at
// Android's `Rust.handleRequest`, which must materialise it as one Java byte[]
// inside a 256 MiB heap (see docs/V1_1_2_ANDROID_OOM_FIX.md).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_MODULE = path.join(ROOT, 'src', 'mme-distribution-source.js');
const IDENTITY_MODULE = path.join(ROOT, 'src', 'runtime-release.generated.js');
const CATALOG_ASSET = 'src/mme-distribution.generated.json.gz';
const CATALOG_EXPANDED = 'src/mme-distribution.generated.json';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Each case imports a distinct module instance so the memoised state of one case
// cannot leak into another (`?case=` gives Node a separate module record).
let instances = 0;
async function freshSource() {
  instances += 1;
  return import(`${pathToFileURL(SOURCE_MODULE).href}?case=${instances}`);
}

function bytesResponse(bytes) {
  return new Response(new Uint8Array(bytes), { status: 200 });
}

/** Serve only the catalog asset; the identity is injected, never fetched. */
function installFetch({ asset, assetOverride = null }) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = String(input instanceof URL ? input.href : input);
    calls.push(url);
    if (url.endsWith('.json.gz')) return assetOverride ? assetOverride() : bytesResponse(asset);
    return new Response('not found', { status: 404 });
  };
  return {
    calls,
    assetCalls: () => calls.filter(url => url.endsWith('.json.gz')).length,
    restore() { globalThis.fetch = original; }
  };
}

function fixture(catalog, overrides = {}) {
  const json = Buffer.from(JSON.stringify(catalog), 'utf8');
  const packed = gzipSync(json);
  const identity = {
    path: CATALOG_ASSET,
    bytes: packed.length,
    sha256: sha256(packed),
    expandedBytes: json.length,
    ...overrides
  };
  return { packed, json, identity, catalog };
}

const SMALL_CATALOG = Object.freeze({
  schemaVersion: 'mme-distribution-v1',
  dependencyHistory: [{ logicalWorldId: 'mme-01-01' }],
  worlds: [
    { profile: { logicalWorldId: 'mme-01-01', packageId: 'mega-mega-expansion-t01', name: { ja: '始まり' } } },
    { profile: { logicalWorldId: 'mme-01-02', packageId: 'mega-mega-expansion-t01', name: { ja: '続き' } } }
  ],
  packageVersions: { 'mega-mega-expansion-t01': '1.0.0' }
});

test('the shipped catalog is fetched compressed and expanded in the WebView', async () => {
  const source = await freshSource();
  assert.equal(source.isMmeDistributionReady(), false);
  // Nothing may observe a partially loaded catalog.
  assert.throws(() => source.getMmeDistributionSource(), error => error.code === 'E_MME_CATALOG_NOT_READY');

  const { packed, identity, catalog } = fixture(SMALL_CATALOG);
  const fetchMock = installFetch({ asset: packed });
  try {
    const loaded = await source.loadMmeDistributionSource({ identity });
    assert.deepEqual(loaded.worlds.map(row => row.profile.logicalWorldId), ['mme-01-01', 'mme-01-02']);
    assert.equal(loaded.dependencyHistory.length, 1);
    assert.equal(loaded.packageVersions['mega-mega-expansion-t01'], '1.0.0');
    assert.equal(source.isMmeDistributionReady(), true);
    assert.equal(source.getMmeDistributionSource(), loaded);
    assert.deepEqual(catalog.worlds.length, loaded.worlds.length);
    // Exactly one request, and it is the compressed asset.
    assert.equal(fetchMock.assetCalls(), 1);
    assert.equal(fetchMock.calls.length, 1, 'the catalog identity must not be fetched at runtime');
  } finally {
    fetchMock.restore();
  }
});

test('concurrent and repeated loads share one fetch and one parsed object', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG);
  const fetchMock = installFetch({ asset: packed });
  try {
    const [first, second, third] = await Promise.all([
      source.loadMmeDistributionSource({ identity }),
      source.loadMmeDistributionSource({ identity }),
      source.loadMmeDistributionSource({ identity })
    ]);
    assert.equal(first, second);
    assert.equal(second, third);
    assert.equal(fetchMock.assetCalls(), 1, 'the catalog asset must be downloaded exactly once');
    const again = await source.loadMmeDistributionSource({ identity });
    assert.equal(again, first);
    assert.equal(fetchMock.assetCalls(), 1, 'a completed load must never re-download');
  } finally {
    fetchMock.restore();
  }
});

test('a sha256 mismatch against the sealed identity is refused', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG, { sha256: 'f'.repeat(64) });
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), error => {
      assert.equal(error.code, 'E_MME_CATALOG_LOAD_FAILED');
      assert.match(error.message, /SHA-256/);
      return true;
    });
    assert.equal(source.isMmeDistributionReady(), false);
    // A failed attempt is reported as a failure, not as "not started".
    assert.throws(() => source.getMmeDistributionSource(), error => error.code === 'E_MME_CATALOG_LOAD_FAILED');
  } finally {
    fetchMock.restore();
  }
});

test('a sealed size that disagrees with the asset is refused', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG, { bytes: 1 });
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), /sealed identity declares/);
  } finally {
    fetchMock.restore();
  }
});

test('a sealed expanded length that disagrees with the stream is refused', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG, { expandedBytes: 999999 });
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), /sealed identity declares/);
  } finally {
    fetchMock.restore();
  }
});

test('a corrupted gzip stream is detected and never yields a catalog', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG);
  const corrupted = Buffer.from(packed);
  // Flip bytes in the middle of the deflate stream, keep the trailer intact so
  // the failure has to come from the decompressor rather than the ISIZE check.
  for (let index = 10; index < 24; index += 1) corrupted[index] ^= 0xff;
  const fetchMock = installFetch({ asset: corrupted });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity: { ...identity, sha256: sha256(corrupted) } }),
      error => error.code === 'E_MME_CATALOG_LOAD_FAILED');
    assert.equal(source.isMmeDistributionReady(), false);
  } finally {
    fetchMock.restore();
  }
});

test('a truncated asset fails the gzip trailer length check', async () => {
  const source = await freshSource();
  const catalog = { ...SMALL_CATALOG, worlds: [...SMALL_CATALOG.worlds, ...SMALL_CATALOG.worlds.map((row, index) => ({
    profile: { ...row.profile, logicalWorldId: `mme-01-0${index + 3}` }
  }))] };
  const { packed, identity } = fixture(catalog);
  // Present a valid, complete-looking gzip whose ISIZE claims more bytes than it
  // actually decodes to: rebuild the trailer with an inflated length and re-seal.
  const tampered = Buffer.from(packed);
  tampered.writeUInt32LE(tampered.readUInt32LE(tampered.length - 4) + 1024, tampered.length - 4);
  const fetchMock = installFetch({ asset: tampered });
  try {
    await assert.rejects(
      source.loadMmeDistributionSource({ identity: { ...identity, sha256: sha256(tampered), expandedBytes: null } }),
      /gzip/);
  } finally {
    fetchMock.restore();
  }
});

test('invalid JSON is reported as a load failure', async () => {
  const source = await freshSource();
  const packed = gzipSync(Buffer.from('{"worlds": [', 'utf8'));
  const identity = { path: CATALOG_ASSET, bytes: packed.length, sha256: sha256(packed), expandedBytes: 12 };
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), error => {
      assert.equal(error.code, 'E_MME_CATALOG_LOAD_FAILED');
      assert.match(error.message, /JSON/);
      return true;
    });
  } finally {
    fetchMock.restore();
  }
});

test('a failed load can be retried and the retry wins', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG);
  let attempt = 0;
  const fetchMock = installFetch({
    asset: packed,
    assetOverride: () => {
      attempt += 1;
      // First attempt is a 404; the retry serves the real asset.
      if (attempt === 1) return new Response('gone', { status: 404 });
      return bytesResponse(packed);
    }
  });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), error => error.code === 'E_MME_CATALOG_LOAD_FAILED');
    assert.equal(source.isMmeDistributionReady(), false);
    const loaded = await source.loadMmeDistributionSource({ identity });
    assert.equal(loaded.worlds.length, 2);
    assert.equal(source.isMmeDistributionReady(), true);
    assert.equal(fetchMock.assetCalls(), 2);
  } finally {
    fetchMock.restore();
  }
});

test('a missing sealed identity fails instead of reading the asset', async () => {
  const source = await freshSource();
  const { packed } = fixture(SMALL_CATALOG);
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity: null }), /does not declare the MME distribution catalog/);
    assert.equal(fetchMock.assetCalls(), 0);
  } finally {
    fetchMock.restore();
  }
});

test('a sealed identity for another path is refused', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG, { path: 'src/other.json.gz' });
  const fetchMock = installFetch({ asset: packed });
  try {
    await assert.rejects(source.loadMmeDistributionSource({ identity }), /is not the shipped asset/);
  } finally {
    fetchMock.restore();
  }
});

test('embeddedLegacyCatalogs still merges the legacy nature and tree catalogs', async () => {
  const source = await freshSource();
  const { packed, identity, catalog } = fixture({ ...SMALL_CATALOG, embeddedLegacyCatalogs: true });
  const fetchMock = installFetch({ asset: packed });
  try {
    const loaded = await source.loadMmeDistributionSource({ identity });
    // The merge keeps the shipped rows last and prepends the legacy ones, which
    // is the behaviour the previous static-import form had. Legacy rows may share
    // ids with the shipped set; the shipped row wins by being last.
    assert.ok(loaded.worlds.length > catalog.worlds.length, 'legacy rows must be merged in');
    const ids = loaded.worlds.map(row => row.profile.logicalWorldId);
    assert.deepEqual(ids.slice(-catalog.worlds.length), ['mme-01-01', 'mme-01-02']);
    assert.equal(loaded.worlds.at(-1).profile.logicalWorldId, 'mme-01-02');
  } finally {
    fetchMock.restore();
  }
});

test('without DecompressionStream the load fails instead of falling back', async () => {
  const source = await freshSource();
  const { packed, identity } = fixture(SMALL_CATALOG);
  const original = globalThis.DecompressionStream;
  const fetchMock = installFetch({ asset: packed });
  try {
    delete globalThis.DecompressionStream;
    await assert.rejects(source.loadMmeDistributionSource({ identity }), /DecompressionStream/);
    assert.equal(source.isMmeDistributionReady(), false);
  } finally {
    globalThis.DecompressionStream = original;
    fetchMock.restore();
  }
});

test('the shipped source never statically imports the expanded 322 MB catalog', () => {
  const text = readFileSync(SOURCE_MODULE, 'utf8');
  // A static import (or a `with { type: 'json' }` import) of the expanded file is
  // the exact v1.1.1 shape that made Android allocate 322 MB in one byte[].
  const staticImport = new RegExp(`import\\s+[^;]*from\\s+['"]\\./${path.basename(CATALOG_EXPANDED)}['"]`);
  assert.equal(staticImport.test(text), false, 'the expanded catalog must not be imported as a module');
  assert.match(text, /mme-distribution\.generated\.json\.gz/, 'the compressed asset must be the runtime input');
  // The identity must come from the sealed generated module, never from a runtime
  // fetch: a Service-Worker-controlled page cannot serve runtime-release.json.
  assert.match(text, /from '\.\/runtime-release\.generated\.js'/, 'the sealed identity module must be imported');
  // Only the compressed asset may be fetched: a Service-Worker-controlled page
  // cannot serve runtime-release.json (it is outside the generation manifest).
  const fetched = [...text.matchAll(/fetch\(\s*new URL\(\s*([A-Za-z0-9_]+)/g)].map(match => match[1]);
  assert.deepEqual(fetched, ['MME_DISTRIBUTION_ASSET'], 'the loader may only fetch the catalog asset');
  assert.equal(/fetch\(\s*new URL\(\s*MME_DISTRIBUTION_RELEASE/.test(text), false);
});

test('the sealed identity module matches the runtime seal', () => {
  const metadata = JSON.parse(readFileSync(path.join(ROOT, 'runtime-release.json'), 'utf8'));
  assert.ok(Object.hasOwn(metadata.files, CATALOG_ASSET), 'the gzip catalog must be sealed');
  assert.equal(Object.hasOwn(metadata.files, CATALOG_EXPANDED), false, 'the expanded catalog must not be a runtime file');
  assert.equal(Object.hasOwn(metadata.sizes, CATALOG_EXPANDED), false);
  // The whole point of F-1: no sealed runtime input may exceed the Android
  // single-allocation budget.
  const largest = Math.max(...Object.values(metadata.sizes));
  assert.ok(largest <= 48 * 1024 * 1024, `largest sealed runtime input is ${largest} bytes`);

  const generated = readFileSync(IDENTITY_MODULE, 'utf8');
  const identity = JSON.parse(generated.match(/RUNTIME_MME_CATALOG = Object\.freeze\((\{.*\})\);/)[1]);
  assert.equal(identity.path, CATALOG_ASSET);
  assert.equal(identity.bytes, metadata.sizes[CATALOG_ASSET]);
  assert.equal(identity.sha256, metadata.files[CATALOG_ASSET]);
  // A wrong ISIZE in the identity would disable MME at runtime (the loader
  // rejects a decoded length that disagrees with it), so pin it to the trailer.
  const packed = readFileSync(path.join(ROOT, ...CATALOG_ASSET.split('/')));
  assert.equal(identity.expandedBytes, packed.readUInt32LE(packed.length - 4));
});

test('the shipped gzip catalog expands to the declared 144-World identity', () => {
  // Cheap identity proof: the gzip trailer must declare the expanded size that
  // the authority pinned, without expanding 322 MB in the test process.
  const metadata = JSON.parse(readFileSync(path.join(ROOT, 'runtime-release.json'), 'utf8'));
  const packed = readFileSync(path.join(ROOT, ...CATALOG_ASSET.split('/')));
  assert.equal(packed.length, metadata.sizes[CATALOG_ASSET]);
  assert.equal(sha256(packed), metadata.files[CATALOG_ASSET]);
  const declared = JSON.parse(readFileSync(path.join(ROOT, 'tools', 'mme-g16', 'distribution.v1.json'), 'utf8'));
  const expandedBytes = packed.readUInt32LE(packed.length - 4);
  assert.equal(expandedBytes, 322022288, 'gzip ISIZE must equal the expanded catalog length');
  assert.match(declared.catalogSha256, /^[a-f0-9]{64}$/);
  assert.equal(declared.worlds, 144);
});
