import { MOD3_FEATURES, RESOURCE_TYPES, WORLDGEN45_RESOURCE_TYPES, WORLDGEN45_RUNTIME_VERSION } from '../mods3/constants.js';
import { canonicalResourceDefinition, stableStringify, worldGeographyDefinitionSnapshot } from '../mods3/hash.js';
import { declaredReferences } from '../mods3/dependency-resolver.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { artifactIsAuthorized, hasRequiredArtifactHistoryProof } from './mme-dependency-authority.js';
import { requiredResourceFeatures } from '../mods3/resource-features.js';

export const FOUNDATION_VERSION = 'mme-foundation-v1';
export const GENERATION_VERSION = 'mme-generation-v1';
export const GENERATION_VERSION_V2 = 'mme-generation-v2';
// Historical free-form generation labels used the v1 computation. Only this
// explicit successor opts into the corrected projection and geometry ABI.
export const generationVersionForContract = contract => contract?.generationVersion === GENERATION_VERSION_V2 ? GENERATION_VERSION_V2 : GENERATION_VERSION;
export const digest = value => mmeSha256Hex(canonicalMMESerialize(value));
const presentationTypes = new Set(['materialSet', 'imageAtlas', 'visualScene', 'decorationSet', 'surfaceTreatmentSet', 'animation', 'particleEmitter', 'audioScene', 'audioAsset']);
const presentationFeatures = new Set(['local-biome-scenes-v1', 'filtered-decorations-v1', 'candidate-landmarks-v1', 'fixed-region-map-v1', 'core-procedural-assets-v1', 'visual-recipes-v1']);
// Explicit classification, independent of the supported-feature list. A future
// supported feature needs a reviewed scope here before closure admission.
const generationFeatures = new Set(['wfc-overlapping-strict-v1', 'poisson-disk-numeric-v2', 'mme-coast-material-v2', 'mme-noise-v2', 'global-field-seeding-v1', 'indexed-map-output-v1', 'semantic-material-bindings-v1', 'worldgen-profiles-v1', 'terrain-modifiers-v1', 'resource-federation-v1', 'catalog-recipes-v1', 'semantic-features-v1', 'worldgen-family-kernels-v2', 'terrain-modifiers-v2', 'modifier-kernels-v1', 'cross-realm-palette-v1', 'world-composition-v1', 'algorithm-kernels-v1', 'algorithm-pipelines-v1', 'macro-landmass-v1', 'environmental-fields-v1', 'macro-feature-network-v1', 'biome-architecture-v1', 'ecotone-v1', 'world-geography-v1', 'fixed-geography-v1']);
export function foundationError(message) { const error = new TypeError(message); error.code = 'E_MME_DEPENDENCY_CLOSURE'; throw error; }
export function featureEffect(feature) {
  if (!MOD3_FEATURES.includes(feature)) foundationError(`Unsupported feature ${feature}`);
  if (feature === 'pipeline-runtime-envelope-v1') return 'execution';
  if (presentationFeatures.has(feature)) return 'presentation';
  if (generationFeatures.has(feature)) return 'generation-and-execution';
  foundationError(`Unclassified feature ${feature}`);
}
export function validateFoundationContract(contract) {
  if (!contract || Object.keys(contract).sort().join(',') !== 'generationVersion,schemaVersion'
    || contract.schemaVersion !== FOUNDATION_VERSION || typeof contract.generationVersion !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(contract.generationVersion)) foundationError('Invalid explicit foundation generation version');
  return contract;
}
export function resourceFeatureScope(resource, type) {
  const features = resource.packFeatures || [];
  for (const feature of features) featureEffect(feature);
  const required = requiredResourceFeatures(type, resource).filter(feature => featureEffect(feature) === 'generation-and-execution');
  const engineFlags = type === 'generator' ? ['global-field-seeding-v1', 'worldgen-family-kernels-v2']
    : type === 'modifier' ? ['terrain-modifiers-v2', 'modifier-kernels-v1'] : [];
  return [...new Set([...required, ...engineFlags.filter(feature => features.includes(feature))])].sort();
}

export function foundationResourceSnapshot(resource, type) {
  return canonicalResourceDefinition(type === 'worldGeography' ? worldGeographyDefinitionSnapshot(resource) : resource, type);
}
// The execution projection is shared by closed artifacts and explicit modern
// predecessor proofs. Capability metadata is separate; actual budgets, node
// parameters, halo policies and per-resource envelopes remain fully sealed.
export function foundationExecutionResourceHash(runtime, type, reference, resource = runtime.resource(type, reference)) {
  if (!resource || !WORLDGEN45_RESOURCE_TYPES.includes(type)) foundationError('Execution proof needs an actual WorldGen 4.5 resource');
  const materialized = runtime.materializeWorldgen45Resource(type, reference);
  const { packFeatures, canonicalDefinition, ...execution } = materialized;
  return digest({ definition: execution, features: resourceFeatureScope(resource, type) });
}
const semanticParams = (kind, params) => {
  if (!params) return params;
  const result = { ...params };
  // These algorithms reject before execution/output when these caps are too
  // small. Poisson maxPoints, by contrast, truncates output and stays semantic.
  const admission = { 'cave-cellular-automata': ['maxCellUpdates'], 'graph-grammar': ['maxPoints', 'maxEdges'] };
  for (const key of admission[kind] || []) delete result[key];
  return result;
};
export function generationResourceSnapshot(resource, type, runtime = null, generationVersion = GENERATION_VERSION) {
  if (![GENERATION_VERSION, GENERATION_VERSION_V2].includes(generationVersion)) foundationError('Unknown resource projection version');
  const value = { ...foundationResourceSnapshot(resource, type) };
  if (value.id === undefined) delete value.id; // Host adapters have kind, not a resource ID.
  for (const key of ['name', 'description', 'canonicalDefinition', 'budget', 'maxMemoryBytes', 'maxOutputCells', 'runtimeEnvelope']) delete value[key];
  if (type === 'generator' || type === 'biome') for (const key of ['visualScene', 'audioScene', 'atmosphere']) delete value[key];
  // Other physical resource types (for example fixedMap) can also carry
  // presentation references. Keep their maps/masks/fallbacks semantic, while
  // excluding only the supported display/audio fields in the successor ABI.
  if (generationVersion === GENERATION_VERSION_V2) for (const key of ['visualScene', 'audioScene', 'atmosphere', 'visualScenes', 'audioScenes']) delete value[key];
  if (value.params) value.params = semanticParams(value.kind, value.params);
  if (type === 'algorithmPipeline' && runtime) value.nodes = value.nodes.map(node => ({ ...node,
    ...(node.params ? { params: semanticParams(node.kernel ? runtime.materializeAlgorithmKernel(node.kernel).kind : node.adapter, node.params) } : {}) }));
  return value;
}
function generationProfile(profile, generationVersion = GENERATION_VERSION) {
  const result = structuredClone(profile);
  for (const key of ['name', 'category', 'ownershipGate', 'visualSceneRef', 'atmosphereRef', 'audioSceneRef', 'novelty', 'provenance', 'status', 'decision', 'evidence', 'rejectionReason']) delete result[key];
  for (const binding of result.localSourceBindings || []) delete binding.workContract;
  const thematic = result.thematicStageProfile;
  if (thematic && generationVersion === GENERATION_VERSION_V2) delete thematic.budget;
  for (const stage of thematic?.stages || []) for (const variant of stage.variants || []) {
    delete variant.visualSceneRef; delete variant.audioSceneRef;
    if (generationVersion === GENERATION_VERSION_V2) delete variant.atmosphereRef;
  }
  return result;
}

export function pipelineGenerationIdentity(runtime, pipeline, executionPlan = null, generationVersion = GENERATION_VERSION) {
  if (![GENERATION_VERSION, GENERATION_VERSION_V2].includes(generationVersion)) foundationError('Unknown Pipeline generation identity version');
  for (const feature of pipeline.packFeatures || []) featureEffect(feature);
  const kernels = (pipeline.nodes || []).filter(node => node.kernel).map(node => {
    const definition = runtime.materializeAlgorithmKernel(node.kernel);
    return { nodeId: node.id, definition: generationResourceSnapshot(definition, 'algorithmKernel', null, generationVersion), features: resourceFeatureScope(definition, 'algorithmKernel') };
  });
  return digest({ schemaVersion: generationVersion, serialization: 'canonical-mme-v1-ordered-arrays',
    runtimeVersion: WORLDGEN45_RUNTIME_VERSION, pipeline: generationResourceSnapshot(pipeline, 'algorithmPipeline', runtime, generationVersion),
    features: resourceFeatureScope(pipeline, 'algorithmPipeline'), kernels, executionPlan });
}

const visitStrings = (value, callback) => {
  if (typeof value === 'string') callback(value);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) visitStrings(child, callback);
};
function allDescriptors(descriptor, result = []) {
  result.push(descriptor);
  for (const row of descriptor.bindings?.thematicStageProfile?.variants || []) allDescriptors(row.artifact.descriptor, result);
  return result;
}

// The root and every selectable Stage leaf contribute roots. Walk actual
// strict-loaded resources rather than only what the current Floor happened to
// read. Qualified references are explicit; open global queries are unsupported.
export function buildContentClosure(runtime, descriptor, generationVersion = GENERATION_VERSION) {
  const packs = new Map((runtime.resolved?.order || []).map(pack => [pack.id, pack]));
  const queue = [], seen = new Set(), resources = [], assets = new Map(), policies = new Map(), resolutions = new Map(), coreReferences = new Set();
  const add = (type, reference, ownerId) => {
    if (!reference) return;
    if (reference.startsWith('core:')) { coreReferences.add(reference); return; }
    const qualified = reference.includes(':') ? reference : `${ownerId}:${reference}`;
    if (!runtime.resource(type, qualified)) foundationError(`Missing closure resource ${type}:${qualified}`);
    queue.push({ type, reference: qualified });
  };
  const scan = (value, ownerId) => visitStrings(value, reference => {
    if (reference.startsWith('core:')) { coreReferences.add(reference); return; }
    const [packId] = reference.split(':');
    if (!reference.includes(':') || !packs.has(packId)) return;
    const matches = RESOURCE_TYPES.filter(type => runtime.resource(type, reference));
    if (!matches.length) foundationError(`Unresolved qualified closure reference ${reference}`);
    for (const type of matches) add(type, reference, ownerId);
  });
  for (const current of allDescriptors(descriptor)) scan(current, current.packageId);
  // A source-less Geography still has an explicit root.
  add('worldGeography', descriptor.worldGeographyRef, descriptor.packageId);
  while (queue.length) {
    const { type, reference } = queue.shift(), key = `${type}:${reference}`;
    if (seen.has(key)) continue;
    if (seen.size >= 4096) foundationError('Dependency closure exceeds finite 4096-resource limit');
    seen.add(key);
    const resource = runtime.resource(type, reference), packId = resource.packId || reference.split(':')[0], pack = packs.get(packId);
    if (!pack) foundationError(`Closure owner ${packId} is unavailable`);
    const manifest = pack.manifest;
    if (manifest.usePolicy === 'all-enabled') foundationError('Open all-enabled resource resolution requires an explicit closed successor contract');
    for (const feature of manifest.features || []) featureEffect(feature);
    policies.set(packId, { packId, usePolicy: manifest.usePolicy || 'allow-list', minimumRuntime: manifest.minimumRuntime || null,
      defaultVisualScene: manifest.defaultVisualScene || null, defaultAudioScene: manifest.defaultAudioScene || null });
    const definition = foundationResourceSnapshot(resource, type);
    const semantic = presentationTypes.has(type) ? null : generationResourceSnapshot(resource, type, runtime, generationVersion);
    const scopedFeatures = resourceFeatureScope(resource, type);
    resources.push({ resourceType: type, resourceId: reference, canonicalSha256: digest(definition),
      generationSha256: semantic ? digest({ definition: semantic, features: scopedFeatures }) : null });
    if (WORLDGEN45_RESOURCE_TYPES.includes(type)) {
      // Bound parameters, node ABIs, host-required halo and execution-only
      // ceilings are covered separately from the generation RNG salt.
      resources.at(-1).executionSha256 = foundationExecutionResourceHash(runtime, type, reference, resource);
    }
    const single = { manifest: {}, resources: new Map([[type, new Map([[reference, resource]])]]) };
    for (const target of declaredReferences(single)) {
      const qualified = target.reference.includes(':') ? target.reference : `${packId}:${target.reference}`;
      add(target.type, qualified, packId);
      const targetPackId = qualified.split(':')[0];
      if (targetPackId !== packId && targetPackId !== 'core') {
        const dependency = (manifest.imports || []).find(row => row.pack === targetPackId);
        if (!dependency || dependency.required === false) foundationError(`Dynamic or optional dependency needs a declared candidate closure: ${qualified}`);
        resolutions.set(`${packId}:${target.type}:${qualified}`, { owner: packId, resourceType: target.type, resourceId: qualified,
          versionRange: dependency.version || '*', required: true, exported: !!packs.get(targetPackId)?.manifest.exports?.[target.type]?.includes(qualified.split(':')[1]) });
        if (!resolutions.get(`${packId}:${target.type}:${qualified}`).exported) foundationError(`Closure export missing: ${qualified}`);
      }
    }
    scan(definition, packId);
    for (const reference of [manifest.defaultVisualScene, manifest.defaultAudioScene]) if (reference) add(reference === manifest.defaultVisualScene ? 'visualScene' : 'audioScene', reference, packId);
    visitStrings(definition, assetPath => {
      if (!assetPath.startsWith('assets/') && !/^maps\/.+\.(json|bin|png)$/.test(assetPath)) return;
      const hash = pack.assetHashes?.[assetPath];
      if (!hash) foundationError(`Strict-loaded asset digest missing: ${packId}:${assetPath}`);
      assets.set(`${packId}:${assetPath}`, { packId, path: assetPath, sha256: hash, generation: assetPath.startsWith('maps/') });
    });
  }
  const ordered = values => [...values].sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)));
  let rootDescriptorSha256;
  if (generationVersion === GENERATION_VERSION_V2) {
    const root = { ...descriptor };
    if (root.identity) { root.identity = { ...root.identity }; delete root.identity.generationIdentity; }
    // The root generation ID is assigned after closure construction. Nested
    // Stage artifacts are already complete, acyclic and authenticated data.
    rootDescriptorSha256 = digest(root);
  }
  return { schemaVersion: generationVersion === GENERATION_VERSION_V2 ? 'mme-content-closure-v2' : 'mme-content-closure-v1',
    ...(generationVersion === GENERATION_VERSION_V2 ? { rootDescriptorSha256 } : {}),
    runtimeVersion: WORLDGEN45_RUNTIME_VERSION, generatorVersion: runtime.resolved.generatorVersion,
    resources: ordered(resources), assets: ordered(assets.values()), policies: ordered(policies.values()), resolutions: ordered(resolutions.values()),
    hostPresentation: coreReferences.size ? { references: [...coreReferences].sort(), libraryVersion: CORE_VISUAL_LIBRARY.version, librarySha256: CORE_VISUAL_LIBRARY.sha256 } : null };
}

export function generationResourceProjection(resources, generationVersion = GENERATION_VERSION) {
  const rows = resources.filter(row => row.generationSha256).map(({ resourceType, resourceId, generationSha256 }) => ({ resourceType, resourceId, generationSha256 }));
  if (generationVersion === GENERATION_VERSION) return rows;
  if (generationVersion !== GENERATION_VERSION_V2) foundationError('Unknown resource projection version');
  const seen = new Set();
  for (const row of rows) {
    const key = JSON.stringify([row.resourceType, row.resourceId]);
    if (seen.has(key)) foundationError(`Duplicate semantic resource identity ${key}`);
    seen.add(key);
  }
  // Compare identity keys only. Canonical/display/execution digests never order
  // the generation projection. Code-point comparison avoids locale dependence.
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  return rows.sort((a, b) => compare(a.resourceType, b.resourceType) || compare(a.resourceId, b.resourceId));
}

export function buildFoundationIdentity(runtime, profile, descriptor) {
  validateFoundationContract(profile.foundationContract);
  const generationVersion = generationVersionForContract(profile.foundationContract);
  const closure = buildContentClosure(runtime, descriptor, generationVersion);
  const generationBasis = { schemaVersion: generationVersion, contract: profile.foundationContract,
    serialization: 'canonical-mme-v1-ordered-arrays', profile: generationProfile(profile, generationVersion),
    resources: generationResourceProjection(closure.resources, generationVersion),
    assets: closure.assets.filter(asset => asset.generation) };
  const generationIdentity = digest(generationBasis);
  return { schemaVersion: FOUNDATION_VERSION, generationIdentity, generationBasis, contentClosureDigest: digest(closure), closure,
    presentationIdentity: digest({ resources: generationVersion === GENERATION_VERSION ? closure.resources.filter(row => !row.generationSha256)
      : closure.resources.map(({ resourceType, resourceId, canonicalSha256 }) => ({ resourceType, resourceId, canonicalSha256 })),
      ...(generationVersion === GENERATION_VERSION_V2 ? { rootDescriptorSha256: closure.rootDescriptorSha256 } : {}),
      assets: closure.assets.filter(asset => !asset.generation), hostPresentation: closure.hostPresentation }),
    archiveIntegrity: (runtime.resolved?.order || []).map(pack => ({ id: pack.id, version: pack.version, integrity: pack.integrity })) };
}

export function verifyFoundationIdentity(runtime, artifact) {
  const identity = artifact?.provenance?.foundation;
  if (!identity) return null;
  if (artifact.serializedDescriptor !== canonicalMMESerialize(artifact.descriptor) || mmeSha256Hex(artifact.serializedDescriptor) !== artifact.provenance.compiledDescriptorSha256) foundationError('Compiled root or Stage bytes changed');
  if (!artifactIsAuthorized(runtime, artifact)) foundationError('Unrecognized compiled provenance; trusted catalog or actual historical distribution is required');
  if (identity.schemaVersion !== FOUNDATION_VERSION || artifact.descriptor.identity.generationIdentity !== identity.generationIdentity
    || digest(identity.generationBasis) !== identity.generationIdentity || identity.generationBasis.profile.logicalWorldId !== artifact.descriptor.logicalWorldId
    || digest(identity.closure) !== identity.contentClosureDigest) foundationError('Foundation identity or closure digest changed');
  const current = buildContentClosure(runtime, artifact.descriptor, identity.generationBasis.schemaVersion);
  if (stableStringify(current) !== stableStringify(identity.closure)) foundationError('Required resource, Stage dependency, asset, policy or resolution changed');
  const loadedArchives = runtime.resolved.order.map(pack => ({ id: pack.id, version: pack.version, integrity: pack.integrity }));
  const archiveOrder = rows => [...rows].sort((a,b) => a.id.localeCompare(b.id));
  if (!Array.isArray(identity.archiveIntegrity) || !identity.archiveIntegrity.length || identity.archiveIntegrity.some(pack => !/^[a-f0-9]{64}$/.test(pack.integrity))) foundationError('Archive identity is missing');
  for (const dependency of artifact.provenance.dependencyVersions) if (!identity.archiveIntegrity.some(pack => pack.id === dependency.packId && pack.version === dependency.version && pack.integrity === dependency.integrity)) foundationError('Recorded archive identity contradicts build provenance');
  if (stableStringify(archiveOrder(loadedArchives)) !== stableStringify(archiveOrder(identity.archiveIntegrity))) {
    const authorized = hasRequiredArtifactHistoryProof(runtime, artifact);
    if (!authorized) foundationError('Unknown predecessor archive history; actual predecessor collection is required');
  }
  const originalIds = new Set(identity.archiveIntegrity.map(pack => pack.id));
  for (const pack of runtime.resolved.order) if (!originalIds.has(pack.id)) {
    for (const feature of pack.manifest.features || []) featureEffect(feature);
    if (pack.manifest.usePolicy === 'all-enabled' || pack.manifest.defaultVisualScene || pack.manifest.defaultAudioScene) foundationError(`Uncertified common effects in additional package ${pack.id}`);
  }
  return identity;
}
