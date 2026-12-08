import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readManagedFile } from './managed-file.mjs';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function dependencyOrder(rows) {
  const byId = new Map(rows.map(row => [row.id, row]));
  assert.equal(byId.size, rows.length, 'Duplicate distribution pack IDs');
  const done = new Set(), ordered = [];
  while (done.size < rows.length) {
    const ready = rows.filter(row => !done.has(row.id) && row.dependencies.every(id => done.has(id))).sort((a, b) => a.id.localeCompare(b.id));
    assert.ok(ready.length, 'Distribution has missing or cyclic dependencies');
    for (const row of ready) { ordered.push(row); done.add(row.id); }
  }
  return ordered;
}

// The caller supplies an explicit pinned config, never a loose directory.
// The sealed runtime and collection must agree before opening any HTTP port.
export async function openDistributionHttp({ directory, config }, { runtimeRoot, runtimeBuildId }) {
  assert.equal(config.runtimeBuildId, runtimeBuildId, 'Distribution runtime identity differs');
  // F-1 (v1.1.2): the sealed runtime carries the authenticated gzip original, so
  // the identity check expands it and still compares the authoritative expanded
  // SHA-256 that the managed declaration pins.
  assert.equal(sha(gunzipSync(await readManagedFile(runtimeRoot, 'src/mme-distribution.generated.json.gz'))), config.catalogSha256, 'Distribution catalog differs from sealed runtime');
  const index = JSON.parse(await readManagedFile(directory, 'index.json'));
  assert.equal(index.releaseId, config.releaseId, 'Distribution release identity differs');
  const pins = new Map(config.packages.map(row => [row.id, row.sha256]));
  assert.equal(pins.size, config.packages.length);
  assert.equal(index.packages.length, pins.size, 'Distribution pack count differs');
  const { readMod3Zip } = await import(pathToFileURL(path.join(runtimeRoot, 'src/mods3/zip-reader.js')));
  const paths = new Set(), rows = [];
  for (const row of index.packages) {
    assert.equal(row.sha256, pins.get(row.id), 'Distribution pack pin differs');
    assert.ok(!paths.has(row.path), 'Duplicate distribution archive path'); paths.add(row.path);
    const raw = await readManagedFile(directory, row.path);
    assert.equal(sha(raw), row.sha256, 'Distribution archive changed');
    const zip = await readMod3Zip({ size: raw.length, arrayBuffer: async () => raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) });
    try {
      const manifest = await zip.readJson('manifest.json');
      assert.equal(manifest.id, row.id); assert.equal(manifest.version, row.version);
      rows.push({ id: row.id, version: row.version, path: row.path, sha256: row.sha256, bytes: raw.length,
        dependencies: [...new Set((manifest.imports || []).filter(item => item.required !== false).map(item => item.pack))] });
    } finally { zip.dispose(); }
  }
  const packages = dependencyOrder(rows);
  const document = { schemaVersion: 'mme-browser-distribution-v1', runtimeBuildId, releaseId: config.releaseId,
    catalogSha256: config.catalogSha256, packages };
  const archives = new Map(packages.map(row => [`/__distribution/${encodeURIComponent(row.path)}`, row]));
  return { document, async archive(pathname) {
    const row = archives.get(pathname); if (!row) return null;
    const body = await readManagedFile(directory, row.path);
    assert.equal(body.length, row.bytes); assert.equal(sha(body), row.sha256, 'Distribution archive changed after startup');
    return body;
  } };
}
