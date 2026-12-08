import overlayCatalog from '../mme-current-overlays.generated.json' with { type: 'json' };
import { getMmeDistributionSource } from '../mme-distribution-source.js';
import { MME_RELEASE_CATALOG } from '../mme-selector.js';
import { stableStringify } from '../mods3/hash.js';
import { MOD3_RUNTIME_VERSION, WORLDGEN45_FEATURES, WORLDGEN45_RUNTIME_VERSION } from '../mods3/constants.js';
import { satisfiesSemver } from '../mods3/validation.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { artifactProvenanceHash } from './mme-dependency-authority.js';
import { buildContentClosure, digest, FOUNDATION_VERSION, GENERATION_VERSION, GENERATION_VERSION_V2 } from './mme-foundation-identity.js';

const activeAdmissions = new WeakMap();

export function currentPlayableError(code, detail) {
  return Object.assign(new TypeError(detail), { code });
}

function fail(code, detail) {
  throw currentPlayableError(code, detail);
}

function artifactDetails(artifact) {
  const { descriptor, provenance, serializedDescriptor } = artifact || {};
  if (!descriptor?.identity || !provenance || typeof serializedDescriptor !== 'string') {
    fail('NO_COMPATIBLE_COMPILED_ARTIFACT', 'The compiled descriptor or its build provenance is missing');
  }
  const compiledDescriptorSha256 = mmeSha256Hex(serializedDescriptor);
  if (serializedDescriptor !== canonicalMMESerialize(descriptor)
    || compiledDescriptorSha256 !== provenance.compiledDescriptorSha256
    || descriptor.identity?.authoringDefinitionHash !== provenance.authoringDefinitionSha256
    || descriptor.logicalWorldId !== descriptor.identity.logicalWorldId) {
    fail('NO_COMPATIBLE_COMPILED_ARTIFACT', 'The authorized descriptor or its build provenance is inconsistent');
  }
  return { compiledDescriptorSha256, provenanceSha256: artifactProvenanceHash(artifact) };
}

export function buildDetachedPlayableClosure(runtime, artifact) {
  return buildContentClosure(runtime, artifact.descriptor, GENERATION_VERSION);
}

export function verifyLocalArtifact(runtime, artifact, detachedClosure = null) {
  const details = artifactDetails(artifact);
  let foundation = artifact.provenance.foundation;
  if (!foundation && detachedClosure && artifact.descriptor.identity.generationIdentity === undefined) {
    const contentClosureDigest = digest(detachedClosure);
    const generationBasis = { schemaVersion: GENERATION_VERSION, profile: { logicalWorldId: artifact.descriptor.logicalWorldId },
      ...details, contentClosureDigest };
    foundation = { schemaVersion: FOUNDATION_VERSION, generationBasis, generationIdentity: digest(generationBasis),
      contentClosureDigest, closure: detachedClosure };
  }
  const generationVersion = foundation?.generationBasis?.schemaVersion;
  if (![GENERATION_VERSION, GENERATION_VERSION_V2].includes(generationVersion)) {
    fail('NO_COMPATIBLE_COMPILED_ARTIFACT',
      `World ${artifact.descriptor.logicalWorldId} has no supported local resource and execution proof. A verified current artifact is required.`);
  }
  if (foundation.schemaVersion !== FOUNDATION_VERSION
    || foundation.generationBasis.profile?.logicalWorldId !== artifact.descriptor.logicalWorldId
    || (!detachedClosure && foundation.generationIdentity !== artifact.descriptor.identity.generationIdentity)
    || digest(foundation.generationBasis) !== foundation.generationIdentity
    || digest(foundation.closure) !== foundation.contentClosureDigest) {
    fail('NO_COMPATIBLE_COMPILED_ARTIFACT', 'The local generation proof is inconsistent');
  }
  const recorded = foundation.closure;
  if (recorded.runtimeVersion !== WORLDGEN45_RUNTIME_VERSION || recorded.generatorVersion !== runtime.resolved.generatorVersion) {
    fail('INCOMPATIBLE_RUNTIME', 'The World requires a different WorldGen execution ABI');
  }
  let current;
  try {
    current = buildContentClosure(runtime, artifact.descriptor, generationVersion);
  } catch (error) {
    if (error.code !== 'E_MME_DEPENDENCY_CLOSURE') throw error;
    const code = /Missing|Unresolved|unavailable|digest missing|export missing/i.test(error.message)
      ? 'MISSING_RESOURCE' : 'NO_COMPATIBLE_COMPILED_ARTIFACT';
    throw currentPlayableError(code, error.message);
  }
  if (stableStringify(current) !== stableStringify(recorded)) {
    fail('NO_COMPATIBLE_COMPILED_ARTIFACT', 'The active resources, assets, execution bounds or dependency policies differ from the local compiled proof');
  }
  return { details, foundation };
}

function packIdentity(pack) {
  if (!/^[a-f0-9]{64}$/.test(pack.integrity || '')) fail('INCOMPATIBLE_RUNTIME', `No verified integrity for active pack ${pack.id}`);
  return Object.freeze({ id: pack.id, version: pack.version, integrity: pack.integrity });
}

function activePackClosure(runtime, packageId) {
  const active = new Map((runtime.resolved?.order || []).map(pack => [pack.id, pack]));
  const required = new Set();
  function requirePack(id) {
    const pack = active.get(id);
    if (!pack) fail('MISSING_DEPENDENCY', `Required active pack ${id} is unavailable`);
    if (required.has(id)) return pack;
    required.add(id);
    const usesWorldgen45 = pack.manifest.features?.some(feature => WORLDGEN45_FEATURES.includes(feature));
    const supportedRuntime = usesWorldgen45 ? WORLDGEN45_RUNTIME_VERSION : MOD3_RUNTIME_VERSION;
    if (pack.manifest.minimumRuntime && !satisfiesSemver(supportedRuntime, `>=${pack.manifest.minimumRuntime}`)) {
      fail('INCOMPATIBLE_RUNTIME', `Pack ${id} requires Runtime ${pack.manifest.minimumRuntime}`);
    }
    for (const dependency of pack.manifest.imports || []) {
      if (dependency.required === false) continue;
      const dep = requirePack(dependency.pack);
      if (!satisfiesSemver(dep.version, dependency.version || '*')) {
        fail('INCOMPATIBLE_RUNTIME', `Pack ${id} requires ${dep.id} ${dependency.version}, active version is ${dep.version}`);
      }
    }
    return pack;
  }
  requirePack(packageId);
  return { active, required };
}

export function buildCurrentDistributionPreflight(runtime) {
  // F-1 (v1.1.2): the catalog is loaded asynchronously at boot. This list is
  // rebuilt on every refreshModStats(), so a catalog that is still loading (or
  // that failed) must degrade to "no MME entries yet" instead of throwing out of
  // the boot sequence. MME entry points still surface the typed error when the
  // user actually asks for a World.
  let source;
  try {
    source = getMmeDistributionSource();
  } catch (error) {
    if (error?.code !== 'E_MME_CATALOG_NOT_READY' && error?.code !== 'E_MME_CATALOG_LOAD_FAILED') throw error;
    return Object.freeze([]);
  }
  return Object.freeze(source.worlds.map(row => {
    const { logicalWorldId, name, packageId, worldGeographyRef } = row.profile;
    const metadata = { logicalWorldId, displayName: name?.ja || name?.en || (typeof name === 'string' ? name : logicalWorldId) };
    try {
      activePackClosure(runtime, packageId);
      if (!runtime.resource('worldGeography', worldGeographyRef)) fail('MISSING_RESOURCE', `WorldGeography ${worldGeographyRef} is unavailable`);
      if (!row.artifact.provenance.foundation && !Object.hasOwn(overlayCatalog.artifacts, logicalWorldId)) {
        fail('NO_COMPATIBLE_COMPILED_ARTIFACT', overlayCatalog.unavailable?.[logicalWorldId]?.reason || 'No current artifact with a verified local foundation is available');
      }
      return Object.freeze({ ...metadata, state: 'UNKNOWN', code: null, reason: null });
    } catch (error) {
      if (!error.code) throw error;
      return Object.freeze({ ...metadata, state: 'UNAVAILABLE', code: error.code, reason: error.message });
    }
  }));
}

export function verifyCurrentPlayableArtifact(runtime, id, hydrate) {
  const sourceRow = getMmeDistributionSource().worlds.find(item => item.profile.logicalWorldId === id);
  if (!sourceRow) fail('UNSUPPORTED_WORLD', `Logical World ${id} is absent from this distribution`);
  const releaseId = MME_RELEASE_CATALOG.source.releaseId;
  let row = sourceRow;
  let artifactSource = { kind: 'distribution', releaseId };
  let detachedClosures;
  if (!sourceRow.artifact.provenance.foundation && Object.hasOwn(overlayCatalog.artifacts, id)) {
    const overlay = overlayCatalog.artifacts[id];
    if (overlayCatalog.schemaVersion !== 'mme-current-overlays-v1' || overlayCatalog.releaseId !== releaseId
      || overlay.sourceCompiledSha256 !== sourceRow.artifact.provenance.compiledDescriptorSha256
      || overlay.sourceAuthoringSha256 !== sourceRow.artifact.provenance.authoringDefinitionSha256
      || overlay.sha256 !== digest(overlay.row)) {
      fail('NO_COMPATIBLE_COMPILED_ARTIFACT', `Trusted current overlay integrity mismatch for ${id}`);
    }
    row = overlay.row;
    detachedClosures = row.detachedClosures;
    artifactSource = { kind: 'overlay', releaseId, sha256: overlay.sha256 };
  }
  const artifact = structuredClone(row.artifact);
  const { descriptor } = artifact;
  if (descriptor.logicalWorldId !== row.profile.logicalWorldId
    || descriptor.packageId !== row.profile.packageId || descriptor.worldGeographyRef !== row.profile.worldGeographyRef) {
    fail('UNSUPPORTED_WORLD', 'The distributed World identity and compiled descriptor do not match');
  }
  const { active, required } = activePackClosure(runtime, descriptor.packageId);
  if (!runtime.resource('worldGeography', descriptor.worldGeographyRef)) {
    fail('MISSING_RESOURCE', `WorldGeography ${descriptor.worldGeographyRef} is unavailable`);
  }
  const entry = runtime.gameplayGenerationCatalog().find(item => item.sourceSystem === 'worldgen45'
    && item.resourceKind === 'worldGeography' && item.resourceId === descriptor.worldGeographyRef);
  if (!entry || entry.playable !== true || entry.catalogEligibility?.pass !== true
    || entry.definitionHash !== artifact.provenance.worldGeographyDefinitionHash) {
    fail('INCOMPATIBLE_RUNTIME', `The active WorldGeography ${descriptor.worldGeographyRef} does not match the compiled Host identity`);
  }
  const verify = value => verifyLocalArtifact(runtime, value, detachedClosures?.[value.provenance.compiledDescriptorSha256]);
  const { foundation, details } = verify(artifact);
  // A pack's defaults are local to its own resources and are part of the
  // recorded closure where those resources are used. Open federation would
  // invalidate the closed proof by allowing arbitrary active packs to act.
  for (const pack of active.values()) {
    if (pack.manifest.usePolicy === 'all-enabled') {
      fail('INCOMPATIBLE_RUNTIME', `The all-enabled policy of active pack ${pack.id} is outside the World’s closed execution proof`);
    }
  }
  for (const { packId } of foundation.closure.policies) {
    if (!required.has(packId)) fail('INCOMPATIBLE_RUNTIME', `Pack ${packId} is used outside the World’s required dependency graph`);
  }
  const pin = Object.freeze({
    schemaVersion: 'current-playable-v1',
    logicalWorldId: descriptor.logicalWorldId,
    ...details,
    artifactSource: Object.freeze(artifactSource),
    abi: Object.freeze({ generationVersion: foundation.generationBasis.schemaVersion, runtimeVersion: WORLDGEN45_RUNTIME_VERSION, generatorVersion: runtime.resolved.generatorVersion }),
    packs: Object.freeze([...required].sort().map(id => packIdentity(active.get(id))))
  });
  const artifacts = [artifact, ...(descriptor.bindings.thematicStageProfile?.variants || []).map(variant => variant.artifact)];
  const proofs = new Map(artifacts.map(value => {
    const verified = value === artifact ? { details, foundation } : verify(value);
    return [JSON.stringify(verified.details), verified.foundation];
  }));
  const scope = Object.freeze({});
  const lookup = value => proofs.get(JSON.stringify(artifactDetails(value)));
  const hydrated = hydrate(artifact, entry, foundation);
  activeAdmissions.set(scope, { runtime, resolved: runtime.resolved, loadGeneration: runtime.loadGeneration, lookup });
  return { artifact: hydrated, profile: row.profile, selectionPlan: row.selectionPlan, pin, scope };
}

export function currentPlayableArtifactAdmission(runtime, artifact, scope) {
  const attempt = activeAdmissions.get(scope);
  if (!attempt || attempt.runtime !== runtime || attempt.resolved !== runtime.resolved || attempt.loadGeneration !== runtime.loadGeneration) {
    fail('INCOMPATIBLE_RUNTIME', 'The current-playable admission expired after the active Runtime changed');
  }
  const foundation = attempt.lookup(artifact);
  if (!foundation) fail('NO_COMPATIBLE_COMPILED_ARTIFACT', 'The descriptor is outside this current-playable admission');
  return { kind: 'current-local-closure', foundation };
}
