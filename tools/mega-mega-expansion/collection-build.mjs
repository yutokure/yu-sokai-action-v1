import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT, sha256, CORE_PACKAGE_ID as corePackageId } from './category-content.mjs';
import { stableStringify } from '../../src/mods3/hash.js';
import { inspectYuActionMod3 } from '../../src/mods3/package-loader.js';
import { resolveMod3Set } from '../../src/mods3/dependency-resolver.js';
import { Mod3Runtime } from '../../src/mods3/runtime.js';
import { createResearchAlgorithmKernelRegistry } from '../../src/worldgen45/research-algorithm-pack.js';
import { hydrateMMEArtifact } from '../../src/worldgen45/gameplay-bridge.js';
import { verifyDependencyHistoryRecord } from '../../src/worldgen45/mme-dependency-compatibility.js';
import { authorizeCompiledArtifact, setTrustedDependencyHistory } from '../../src/worldgen45/mme-dependency-authority.js';
import { dependencyHistoryRecord } from './dependency-history.mjs';
import { buildCategory, categoryZip, packageFileName } from './build-category-package.mjs';
import { buildCoreModel, buildCoreZip } from './core-pack.mjs';
import { HOST_PACKAGES } from './g-gate-runtime.mjs';
import { compileRows } from './g-gate-lib.mjs';
import { createLocalSourceSelectionPlan } from './compiler.mjs';
import { normalizeCollectionPredecessor, selectCollectionPredecessor } from './collection-predecessor.mjs';
import { normalizeRetainedWorlds, retainCollectionWorld } from './collection-retention.mjs';

const canonicalBytes = value => Buffer.from(stableStringify(value) + '\n');
const safePath = value => {
  if (typeof value !== 'string' || path.isAbsolute(value) || value.split(/[\\/]/).some(part => part === '..') || value.includes('\\')) throw new Error(`Unsafe collection path: ${value}`);
  return value;
};
const read = relative => fs.readFile(path.join(ROOT, safePath(relative)));
const pinned = async row => { const bytes = await read(row.path); if (sha256(bytes) !== row.sha256) throw new Error(`Locked input changed: ${row.path}`); return bytes; };

async function toolchainInputs() {
  const names = execFileSync('git', ['ls-files', '-c', '-o', '--exclude-standard', '--', 'src', 'tools/mega-mega-expansion', 'schemas', 'authoring/mme', 'mods/mega-mega-expansion/core/manifest.json'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
  // Locks cannot require their own digest. Category content is pinned below;
  // generated runtime build metadata is a receipt, not a compiler input.
  return [...new Set(names)].filter(name => name && !name.startsWith('authoring/mme/content/')
    && !name.startsWith('authoring/mme/collections/') && !name.endsWith('.lock.json')
    && name !== 'src/runtime-release.generated.js' && name !== 'src/mme-distribution.generated.json').sort();
}
export async function createCollectionLock(categories, { coreVersion = '1.1.0', worldSeed = 240725, coreSceneSources = [], retainedWorlds = [] } = {}) {
  const inputs = [];
  for (const inputPath of await toolchainInputs()) inputs.push({ path: inputPath, sha256: sha256(await read(inputPath)) });
  const rows = [];
  for (const category of categories) {
    const bytes = await read(category.contentPath), doc = JSON.parse(bytes);
    rows.push({ categoryId: category.categoryId || doc.categoryId, contentPath: category.contentPath,
      contentSha256: sha256(bytes), gates: [...new Set(category.gates || doc.activeGates)].sort() });
  }
  const hostArchives = await Promise.all(HOST_PACKAGES.map(async archive => ({ path: archive, sha256: sha256(await read(archive)) })));
  const sources = await Promise.all(coreSceneSources.map(async source => ({ path: source, sha256: sha256(await read(source)) })));
  return normalizeCollectionLock({ schemaVersion: 'mme-collection-lock-v1', builderContract: 'mme-collection-builder-v1', coreVersion, worldSeed,
    categories: rows, hostArchives, inputs, coreSceneSources: sources,
    ...(retainedWorlds.length ? { retainedWorlds: normalizeRetainedWorlds(retainedWorlds) } : {}) });
}
export function normalizeCollectionLock(lock) {
  if (lock?.schemaVersion !== 'mme-collection-lock-v1' || lock.builderContract !== 'mme-collection-builder-v1'
    || !Array.isArray(lock.categories) || !lock.categories.length || lock.categories.length > 24
    || !Number.isSafeInteger(lock.worldSeed) || lock.worldSeed < 0 || lock.worldSeed > 0xffffffff) throw new Error('Invalid collection lock');
  const categories = lock.categories.map(row => ({ ...row, gates: [...new Set(row.gates)].sort() })).sort((a,b) => a.categoryId.localeCompare(b.categoryId));
  if (new Set(categories.map(row => row.categoryId)).size !== categories.length) throw new Error('Duplicate category ID in collection');
  for (const row of categories) if (!/^T(?:0[1-9]|1[0-9]|2[0-4])$/.test(row.categoryId) || !row.gates.length) throw new Error('Invalid selected category/Gate set');
  for (const list of [lock.hostArchives, lock.inputs, lock.coreSceneSources || []]) {
    if (!Array.isArray(list) || new Set(list.map(row => row.path)).size !== list.length) throw new Error('Duplicate or missing locked inputs');
    for (const row of list) if (!/^[a-f0-9]{64}$/.test(row.sha256)) throw new Error('Locked SHA256 required');
  }
  return { ...lock, categories, hostArchives: [...lock.hostArchives].sort((a,b) => a.path.localeCompare(b.path)), inputs: [...lock.inputs].sort((a,b) => a.path.localeCompare(b.path)),
    coreSceneSources: [...(lock.coreSceneSources || [])].sort((a,b) => a.path.localeCompare(b.path)),
    ...(Object.hasOwn(lock, 'retainedWorlds') ? { retainedWorlds: normalizeRetainedWorlds(lock.retainedWorlds) } : {}) };
}

const memoryFile = (name, bytes) => ({ name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
async function loadFiles(packages, files, worldSeed) {
  const packs = [];
  const dispose = () => { for (const pack of packs) { pack.assetRegistry?.dispose(); pack.archive?.dispose(); } };
  try {
    for (const row of packages) {
      const bytes = files.get(row.path);
      if (!bytes || sha256(bytes) !== row.sha256) throw new Error(`Distribution archive changed: ${row.path}`);
      const pack = await inspectYuActionMod3(memoryFile(path.basename(row.path), bytes), { allowLarge: true });
      if (pack.id !== row.id || pack.version !== row.version || pack.integrity !== row.sha256) throw new Error('Distribution package identity mismatch');
      packs.push(pack);
    }
    const resolved = await resolveMod3Set(packs, worldSeed), runtime = new Mod3Runtime({ algorithmKernelRegistry: createResearchAlgorithmKernelRegistry() });
    runtime.load(resolved);
    return { runtime, dispose };
  } catch (error) { dispose(); throw error; }
}

export async function buildCollection(rawLock, { predecessor = null } = {}) {
  const lock = normalizeCollectionLock(rawLock);
  for (const row of lock.inputs) await pinned(row);
  const expectedInputs = await toolchainInputs();
  if (stableStringify(expectedInputs.sort()) !== stableStringify(lock.inputs.map(row => row.path).sort())) throw new Error('Toolchain input set changed; refresh the explicit lock');
  const files = new Map(), packages = [], models = [];
  const addArchive = async (relative, bytes, role, categoryId = null) => {
    const pack = await inspectYuActionMod3(memoryFile(path.basename(relative), bytes), { allowLarge: true });
    try { packages.push({ path: relative, id: pack.id, version: pack.version, sha256: pack.integrity, role, ...(categoryId ? { categoryId } : {}) }); }
    finally { pack.assetRegistry.dispose(); pack.archive.dispose(); }
    files.set(relative, bytes);
  };
  for (const row of lock.hostArchives) await addArchive(`host/${path.basename(row.path)}`, await pinned(row), 'host');
  for (const row of lock.categories) {
    const input = await read(row.contentPath);
    if (sha256(input) !== row.contentSha256) throw new Error(`Locked category changed: ${row.contentPath}`);
    const built = await buildCategory({ categoryId: row.categoryId, contentPath: row.contentPath, gates: row.gates });
    models.push(built);
    await addArchive(packageFileName(row.categoryId, built.doc.version), await categoryZip(built.model), 'category', row.categoryId);
  }
  const sceneSources = [];
  for (const source of lock.coreSceneSources) sceneSources.push(JSON.parse(await pinned(source)));
  const sceneIds = [...new Set(models.flatMap(b => b.model.manifest.imports.filter(row => row.pack === corePackageId)
    .flatMap(row => row.allow.filter(ref => ref.startsWith('audioScene:')).map(ref => ref.slice('audioScene:'.length)))))].sort();
  const core = await buildCoreModel(lock.categories.map(row => row.categoryId), { sceneIds, sceneSources, version: lock.coreVersion });
  await addArchive(`Mega-Mega-Expansion-Core-${core.manifest.version}.yuactionmod`, (await buildCoreZip(core)).bytes, 'core');
  packages.sort((a,b) => a.id.localeCompare(b.id));
  const loaded = await loadFiles(packages, files, lock.worldSeed);
  try {
    let dependencyHistory = [];
    const retained = new Map(), retention = lock.retainedWorlds || [];
    for (const input of predecessor ? (Array.isArray(predecessor) ? predecessor : [predecessor]) : []) {
      const { directory: predecessorDirectory, worlds: scope, historyContract } = normalizeCollectionPredecessor(input);
      const before = await loadCollectionRelease(predecessorDirectory);
      try {
        const selected = selectCollectionPredecessor(before.catalog, scope);
        const record = dependencyHistoryRecord(before.runtime, selected.rows.map(row => row.artifact), {
          method: scope ? 'strict actual predecessor distribution with explicit World scope' : 'strict actual predecessor distribution',
          releaseId: before.index.releaseId,
          indexSha256: sha256(await fs.readFile(path.join(predecessorDirectory, 'index.json'))),
          ...(historyContract ? { historyContract } : {}),
          ...(scope ? { worlds: scope, inheritedHistoryPolicy: 'retain-original-records-wholly-within-explicit-scope',
            omittedHistory: selected.omitted.map(row => ({ sha256: sha256(canonicalBytes(row.record)), worlds: row.worlds, reason: row.reason })) } : {}) }, { historyContract });
        if (!verifyDependencyHistoryRecord(loaded.runtime, record)) throw new Error('Predecessor resources, assets or execution policies were not preserved');
        dependencyHistory = [...new Map([...dependencyHistory, ...selected.inherited, record].map(row => [sha256(canonicalBytes(row)), row])).values()];
        // Every inherited A closure is tested against C directly. No A→B→C
        // transitivity claim is inferred from the new B→C record.
        if (dependencyHistory.some(record => !verifyDependencyHistoryRecord(loaded.runtime, record))) throw new Error('Earlier predecessor dependencies were not preserved directly');
        setTrustedDependencyHistory(loaded.runtime, dependencyHistory);
        for (const requested of retention.filter(row => row.predecessorReleaseId === before.index.releaseId)) {
          const original = selected.rows.find(row => row.profile.logicalWorldId === requested.logicalWorldId);
          if (!original) throw new Error(`Retained World absent from selected actual predecessor: ${requested.logicalWorldId}`);
          retained.set(requested.logicalWorldId, structuredClone(original));
        }
      } finally { before.dispose(); }
    }
    if (retained.size !== retention.length) throw new Error('Retained World requires its exact actual predecessor release');
    const worlds = [];
    for (const b of models) {
      for (const current of b.model.rows.filter(row => retained.has(row.logicalWorldId))) {
        worlds.push(retainCollectionWorld({ current, original: retained.get(current.logicalWorldId), runtime: loaded.runtime,
          history: dependencyHistory, seed: lock.worldSeed, bounds: b.doc.worlds.find(row => row.logicalWorldId === current.logicalWorldId).window }));
      }
      for (const { profile, artifact } of compileRows(b.model.rows.filter(row => !retained.has(row.logicalWorldId)), loaded.runtime, { stamps: b.stamps }).values()) {
      worlds.push({ profile, artifact: { descriptor: artifact.descriptor, serializedDescriptor: artifact.serializedDescriptor, provenance: artifact.provenance },
        selectionPlan: createLocalSourceSelectionPlan(artifact, { seed: lock.worldSeed, bounds: b.doc.worlds.find(w => w.logicalWorldId === profile.logicalWorldId).window }) });
      }
    }
    if (retention.some(row => !worlds.some(world => world.profile.logicalWorldId === row.logicalWorldId))) throw new Error('Retained World absent from current selected category inputs');
    worlds.sort((a,b) => a.profile.logicalWorldId.localeCompare(b.profile.logicalWorldId));
    if (new Set(worlds.map(row => row.profile.logicalWorldId)).size !== worlds.length) throw new Error('Distribution logical World ID collision');
    const catalog = { schemaVersion: 'mme-distribution-catalog-v1', dependencyHistory, packageVersions: Object.fromEntries(packages.filter(row => row.role === 'category').map(row => [row.id, row.version])), worlds };
    files.set('catalog.json', canonicalBytes(catalog)); files.set('lock.json', canonicalBytes(lock));
    const index = { schemaVersion: 'mme-distribution-index-v1', builderContract: lock.builderContract, coreVersion: lock.coreVersion, worldSeed: lock.worldSeed,
      packages, installationOrder: loaded.runtime.resolved.order.map(pack => pack.id), catalog: { path: 'catalog.json', sha256: sha256(files.get('catalog.json')) }, lock: { path: 'lock.json', sha256: sha256(files.get('lock.json')) } };
    const releaseId = sha256(canonicalBytes(index));
    files.set('index.json', canonicalBytes({ ...index, releaseId }));
    return { lock, index: { ...index, releaseId }, releaseId, files, catalog, models, core, ...loaded };
  } catch (error) { loaded.dispose(); throw error; }
}

export async function loadCollectionRelease(directory) {
  const index = JSON.parse(await fs.readFile(path.join(directory, 'index.json')));
  if (index.schemaVersion !== 'mme-distribution-index-v1') throw new Error('Invalid distribution index');
  const { releaseId, ...payload } = index;
  if (sha256(canonicalBytes(payload)) !== releaseId) throw new Error('Distribution index content identity changed');
  const files = new Map();
  for (const row of [...index.packages, index.catalog, index.lock]) {
    const bytes = await fs.readFile(path.join(directory, safePath(row.path)));
    if (sha256(bytes) !== row.sha256) throw new Error(`Distribution content changed: ${row.path}`);
    files.set(row.path, bytes);
  }
  const loaded = await loadFiles(index.packages, files, index.worldSeed);
  try {
    const catalog = JSON.parse(files.get(index.catalog.path));
    setTrustedDependencyHistory(loaded.runtime, catalog.dependencyHistory || []);
    for (const row of catalog.worlds) authorizeCompiledArtifact(loaded.runtime, row.artifact);
    for (const row of catalog.worlds) {
      const entry = loaded.runtime.gameplayGenerationCatalog().find(entry => entry.resourceId === row.profile.worldGeographyRef);
      if (!entry) throw new Error('Compiled catalog root resource missing');
      hydrateMMEArtifact(loaded.runtime, entry, row.artifact);
    }
    return { ...loaded, catalog, index, files };
  } catch (error) { loaded.dispose(); throw error; }
}

// A release directory is immutable. The only switch is a single local pointer
// rename after ZIPs, catalog and full file hashes have been reloaded together.
export async function writeCollectionRelease(built, outputDirectory, { failBeforeSwitch = false } = {}) {
  const output = path.resolve(outputDirectory), releases = path.join(output, 'releases');
  await fs.mkdir(releases, { recursive: true });
  const staging = await fs.mkdtemp(path.join(output, '.staging-'));
  let moved = false;
  try {
    for (const [relative, bytes] of built.files) { const file = path.join(staging, safePath(relative)); await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, bytes); }
    const checked = await loadCollectionRelease(staging); checked.dispose();
    const destination = path.join(releases, built.releaseId);
    try { await fs.access(destination); const existing = await loadCollectionRelease(destination); existing.dispose(); }
    catch (error) { if (error.code !== 'ENOENT') throw error; await fs.rename(staging, destination); moved = true; }
    if (failBeforeSwitch) throw new Error('Injected failure before coherent distribution switch');
    const pointer = { schemaVersion: 'mme-distribution-pointer-v1', releaseId: built.releaseId, index: `releases/${built.releaseId}/index.json`, indexSha256: sha256(built.files.get('index.json')) };
    const temporary = path.join(output, `.current-${built.releaseId}.json`);
    await fs.writeFile(temporary, canonicalBytes(pointer)); await fs.rename(temporary, path.join(output, 'current.json'));
    return pointer;
  } finally { if (!moved) await fs.rm(staging, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, '').split('=')));
  if (!args.lock) throw new Error('--lock=<explicit collection lock.json> is required');
  const built = await buildCollection(JSON.parse(await fs.readFile(args.lock)), { predecessor: args.predecessor || null });
  try { if (args.write) await writeCollectionRelease(built, args.output || path.join(ROOT, 'dist/mme-collections')); if (args['stage-product-catalog']) { if (!args.write) throw new Error('Stage a catalog only after validating a written collection'); await fs.writeFile(path.join(ROOT, 'src/mme-distribution.generated.json'), built.files.get('catalog.json')); } console.log(JSON.stringify({ releaseId: built.releaseId, packages: built.index.packages, worlds: built.catalog.worlds.map(row => row.profile.logicalWorldId) }, null, 2)); }
  finally { built.dispose(); }
}
