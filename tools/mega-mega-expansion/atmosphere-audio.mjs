// MME F3 Atmosphere / Audio library: authoring loader, asset pool measurement,
// static validator, compiler and audits.
//
// Authoring: authoring/mme/audio/atmosphere-audio-f3.v1.json (data only).
// One Atmosphere profile (AP-Tnn, authoring-only per B0 §5) and one Audio
// Scene (AS-Tnn) per category. The compiler emits only existing host data:
//   - 24 ordinary MOD 3.0 `audioScene` resources (planned owner
//     mega-mega-expansion-core, resource id as-tnn),
//   - an asset manifest (source repo path -> planned pack-local path,
//     SHA-256, bytes, licence / provenance, loudness, loop seam) that a later
//     packaging Gate copies byte-for-byte,
//   - per category generator settings (`atmosphere`, `ambientCycle` — the
//     already-supported generator / fixedMap fields),
//   - per scene patches for the 72 F0–F2 Visual Scenes (`audioScene` plus a
//     fog-speed clamp from the profile's air-motion class), applied on top of
//     the committed F0–F2 compiled scenes, which stay byte-identical.
// Nothing here adds a resource type, an audio engine or a new asset.
import fs from "node:fs/promises";
import path from "node:path";
import { validateResource3 } from "../../src/mods3/validation.js";
import { normalizeAudioScene, AudioSceneRuntime3 } from "../../src/audio3/audio-scene.js";
import { normalizeAtmosphereSettings } from "../../src/visual3/biome-atmosphere.js";
import { normalizeAmbientCycle3 } from "../../src/visual3/ambient-cycle.js";
import { canonical, hash } from "./metric-utils.mjs";
import { ROOT, sha256, compiledPathForGate, NEIGHBOUR_PAIRS, categoryPackageId } from "./visual-scenes.mjs";
import { measureWav, trimLoopWav, effectiveLufs, sumLufs } from "./audio-measure.mjs";

export const F3_AUTHORING_PATH = "authoring/mme/audio/atmosphere-audio-f3.v1.json";
export const F3_COMPILED_PATH = "authoring/mme/audio/compiled/f3-atmosphere-audio.v1.json";
export const F3_AUTHORING_SCHEMA = "mme-atmosphere-audio-authoring-v1";
export const F3_COMPILED_SCHEMA = "mme-atmosphere-audio-compiled-v1";
export const AUDIO_POOL_PACKAGE = "mega-mega-expansion-core";
export const AUDIO_LAB_PACK_ID = "mme-f3-audio-lab";
export const VISUAL_GATES = Object.freeze(["F0", "F1", "F2"]);
export const CATEGORY_IDS = Object.freeze(Array.from({ length: 24 }, (_, index) => `T${String(index + 1).padStart(2, "0")}`));
export const audioSceneResourceId = categoryId => `as-${categoryId.toLowerCase()}`;
export const plannedAudioSceneRef = categoryId => `${AUDIO_POOL_PACKAGE}:${audioSceneResourceId(categoryId)}`;
export const FOG_SPEED_MODES = Object.freeze(["layered-noise", "drifting-bands", "low-ground"]);
const LOOP_KINDS = new Set(["music-cycle", "ambient-loop", "positional-loop"]);
const ASSET_KINDS = new Set([...LOOP_KINDS, "one-shot"]);
const BGM_MODES = new Set(["music-cycle", "ambient-bed"]);

const readJson = async file => JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));
const unique = values => [...new Set(values)];

export async function loadAtmosphereAudio() {
  const authoring = await readJson(F3_AUTHORING_PATH);
  if (authoring.schemaVersion !== F3_AUTHORING_SCHEMA) throw new Error(`F3 authoring schema must be ${F3_AUTHORING_SCHEMA}`);
  const visualBundles = [];
  for (const gate of VISUAL_GATES) visualBundles.push({ gate, file: compiledPathForGate(gate), compiled: await readJson(compiledPathForGate(gate)) });
  const ledger = await readJson("art/fantasy-realms/audio-source-ledger.json");
  const ecology = await loadEcologyBiomes();
  return { authoring, visualBundles, ledger, ecology, ecologyBiomes: ecology.byCategory };
}

export function visualSceneIndex(library) {
  const scenes = new Map(), bundles = new Map();
  for (const { compiled } of library.visualBundles) {
    for (const bundle of compiled.bundles) bundles.set(bundle.categoryId, bundle);
    for (const row of compiled.scenes) {
      const bundle = compiled.bundles.find(candidate => candidate.categoryId === row.categoryId);
      scenes.set(row.sceneId, { row, bundle, resource: bundle.resources.visualScenes.find(scene => scene.id === row.resourceId) });
    }
  }
  return { scenes, bundles };
}

// Ledger lookup: generated/fantasy-realms/fantasy-<realm>/assets/audio/... -> ledger asset row.
function ledgerRow(ledger, source) {
  const match = /^generated\/fantasy-realms\/fantasy-([a-z]+)\/(assets\/audio\/.+)$/.exec(source);
  if (!match) return null;
  const realm = ledger.realms.find(row => row.realm === match[1]);
  const asset = realm?.assets.find(row => row.path === match[2]);
  return asset ? { realm, asset } : null;
}

// The bytes that go into the pack: one-shots verbatim; loops with the
// duplicated crossfade tail removed (see audio-measure.mjs trimLoopWav).
export async function packAssetBytes(asset) {
  const source = await fs.readFile(path.join(ROOT, asset.source));
  if (!LOOP_KINDS.has(asset.kind)) return { source, bytes: source, transform: null };
  const trimmed = trimLoopWav(source);
  if (!trimmed.removedFrames) throw new Error(`${asset.id}: expected a duplicated crossfade tail`);
  return { source, bytes: trimmed.bytes, transform: { kind: "trim-duplicated-crossfade-tail", removedFrames: trimmed.removedFrames, tool: "tools/mega-mega-expansion/audio-measure.mjs trimLoopWav (16-bit words copied verbatim, header rewritten)" } };
}

export async function measureAssetPool(library) {
  const rows = [];
  for (const asset of library.authoring.assets) {
    const { source, bytes, transform } = await packAssetBytes(asset);
    const ledger = ledgerRow(library.ledger, asset.source);
    const sourceSeam = LOOP_KINDS.has(asset.kind) ? measureWav(source).seam : null;
    rows.push({
      id: asset.id,
      sourceBytes: source.length,
      sourceSha256: sha256(source),
      bytes: bytes.length,
      sha256: sha256(bytes),
      transform,
      sourceSeam,
      ledgerSha256: ledger?.asset.sha256 || null,
      ledgerLicence: ledger?.realm.license || null,
      ledgerKind: ledger?.asset.kind || null,
      ...measureWav(bytes)
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Static validation of the authoring file against the visual library, the
// host limits and the asset pool.

export function validateAtmosphereAudio(library, { measurements = null } = {}) {
  const errors = [];
  const { authoring } = library;
  const fail = message => errors.push(message);
  const limits = authoring.limits;
  const assets = new Map(authoring.assets.map(asset => [asset.id, asset]));
  const sources = new Map(authoring.sources.map(source => [source.id, source]));
  const used = sources.get("fantasy-realms-cc0");
  if (used?.status !== "used" || used.licence !== "CC0-1.0") fail("the only used source must be fantasy-realms-cc0 (CC0-1.0)");
  for (const source of authoring.sources) if (source.status === "excluded" && !source.reason) fail(`excluded source ${source.id} needs a recorded reason`);
  if (assets.size !== authoring.assets.length) fail("duplicate asset ids");
  const plannedPaths = new Set();
  for (const asset of authoring.assets) {
    if (!ASSET_KINDS.has(asset.kind)) fail(`${asset.id}: unknown kind ${asset.kind}`);
    if (!/^generated\/fantasy-realms\/fantasy-[a-z]+\/assets\/audio\/(bgm|loops|oneshots|positional)\/[a-z0-9-]+\.wav$/.test(asset.source)) fail(`${asset.id}: source must be a Fantasy Realms CC0 audio file`);
    if (!/^assets\/audio\/mme\/(music|loops|events|sources)\/[a-z0-9-]+\.wav$/.test(asset.plannedPath)) fail(`${asset.id}: plannedPath must be pack-local under assets/audio/mme/`);
    if (plannedPaths.has(asset.plannedPath)) fail(`${asset.id}: planned path reused`);
    plannedPaths.add(asset.plannedPath);
    if (!asset.character) fail(`${asset.id}: character description required`);
    const ledger = ledgerRow(library.ledger, asset.source);
    if (!ledger) fail(`${asset.id}: source not listed in the CC0 audio ledger`);
    else if (ledger.realm.license !== "CC0-1.0") fail(`${asset.id}: ledger licence is not CC0-1.0`);
  }
  if (measurements) {
    const byId = new Map(measurements.map(row => [row.id, row]));
    let total = 0;
    for (const asset of authoring.assets) {
      const row = byId.get(asset.id);
      if (!row) { fail(`${asset.id}: not measured`); continue; }
      total += row.bytes;
      if (row.sourceSha256 !== row.ledgerSha256) fail(`${asset.id}: source bytes differ from the CC0 ledger SHA-256`);
      if (!LOOP_KINDS.has(asset.kind) && row.sha256 !== row.sourceSha256) fail(`${asset.id}: one-shot must be copied verbatim`);
      if (LOOP_KINDS.has(asset.kind) && !row.seam.seamless) fail(`${asset.id}: loop seam is not continuous`);
    }
    if (total > limits.totalAssetBytesBudget) fail(`asset pool ${total} bytes exceeds budget ${limits.totalAssetBytesBudget}`);
  }
  const scenes = visualSceneIndex(library);
  const categoryIds = authoring.categories.map(category => category.categoryId);
  if (JSON.stringify(categoryIds) !== JSON.stringify(CATEGORY_IDS)) fail("categories must be T01..T24 in order");
  const usedAssets = new Set();
  for (const category of authoring.categories) {
    const id = category.categoryId;
    if (category.profileId !== `AP-${id}` || category.audioSceneId !== `AS-${id}`) fail(`${id}: profile / audio scene id must be AP-${id} / AS-${id}`);
    for (const key of ["air", "environmentalMotion", "ambience", "environmentalSounds", "tonalDirection", "density", "silence", "visualAudioContrast", "geographyLink"]) if (!category.design?.[key]) fail(`${id}: design.${key} required`);
    const sceneIds = ["A", "B", "C"].map(letter => `VS-${id}-${letter}`);
    for (const sceneId of sceneIds) {
      if (!scenes.scenes.has(sceneId)) fail(`${id}: F0-F2 scene ${sceneId} missing`);
      if (!category.sceneFit?.[sceneId]) fail(`${id}: sceneFit.${sceneId} rationale required`);
    }
    if (Object.keys(category.sceneFit || {}).some(key => !sceneIds.includes(key))) fail(`${id}: sceneFit names a foreign scene`);
    const { blend, ambientCycle, airMotion } = category.atmosphere || {};
    if (!blend || !ambientCycle || !airMotion) { fail(`${id}: atmosphere.blend / ambientCycle / airMotion required`); continue; }
    if (blend.maxBlendedScenes > limits.maxBlendedScenes || blend.maxBlendedScenes < 1) fail(`${id}: maxBlendedScenes must be 1..${limits.maxBlendedScenes}`);
    if (blend.updateInterval !== limits.updateInterval) fail(`${id}: updateInterval must stay ${limits.updateInterval}`);
    if (blend.fadeSeconds < limits.fadeSecondsRange[0] || blend.fadeSeconds > limits.fadeSecondsRange[1]) fail(`${id}: fadeSeconds outside ${limits.fadeSecondsRange}`);
    if (JSON.stringify(normalizeAtmosphereSettings(blend)) !== JSON.stringify(canonicalBlend(blend))) fail(`${id}: atmosphere settings would be clamped by the host`);
    const normalizedCycle = normalizeAmbientCycle3(ambientCycle);
    for (const key of ["seconds", "volumeVariance", "particleRateVariance", "fogVariance", "ambientLightVariance"]) if (normalizedCycle[key] !== ambientCycle[key]) fail(`${id}: ambientCycle.${key} would be clamped by the host`);
    if (ambientCycle.affectsGameplay !== false) fail(`${id}: ambientCycle.affectsGameplay must be false`);
    if (!(airMotion.fogSpeedMax >= 0 && airMotion.fogSpeedMax <= limits.maxFogSpeed)) fail(`${id}: fogSpeedMax outside 0..${limits.maxFogSpeed}`);
    for (const sceneId of sceneIds) {
      const scene = scenes.scenes.get(sceneId)?.resource;
      if (!scene) continue;
      const fog = scene.fog?.opacity || 0, overlay = scene.screenOverlay?.opacity || 0;
      if (fog * (1 + ambientCycle.fogVariance) + overlay > limits.maxCombinedFogOverlayOpacityWithCycle + 1e-9) fail(`${sceneId}: fog x cycle peak exceeds ${limits.maxCombinedFogOverlayOpacityWithCycle}`);
      if (scene.lighting.ambientIntensity * (1 - ambientCycle.ambientLightVariance) < limits.minAmbientIntensityWithCycle - 1e-9) fail(`${sceneId}: ambient light at the cycle trough falls below ${limits.minAmbientIntensityWithCycle}`);
    }
    const audio = category.audio;
    if (!audio?.bgm || !BGM_MODES.has(audio.bgm.mode)) { fail(`${id}: audio.bgm with mode music-cycle | ambient-bed required`); continue; }
    const assetOf = (asset, where) => {
      const entry = assets.get(asset);
      if (!entry) fail(`${id}: ${where} references unknown asset ${asset}`);
      usedAssets.add(asset);
      return entry;
    };
    const bgmAsset = assetOf(audio.bgm.asset, "bgm");
    if (audio.bgm.mode === "music-cycle") {
      if (bgmAsset && bgmAsset.kind !== "music-cycle") fail(`${id}: music-cycle bgm must use a music-cycle asset`);
      if (audio.bgm.volume < limits.musicCycleVolumeRange[0] || audio.bgm.volume > limits.musicCycleVolumeRange[1]) fail(`${id}: music volume outside ${limits.musicCycleVolumeRange}`);
    } else {
      if (bgmAsset && !["ambient-loop", "positional-loop"].includes(bgmAsset.kind)) fail(`${id}: ambient-bed bgm must use a loop asset`);
      if (audio.bgm.volume > limits.maxBedVolume) fail(`${id}: bed volume above ${limits.maxBedVolume}`);
    }
    if ((audio.ambientLoops || []).length > 4 || (audio.biomeLoops || []).length > 4 || (audio.intermittent || []).length > 64 || (audio.positional || []).length > 8) fail(`${id}: audio layer counts exceed host limits`);
    for (const [index, row] of (audio.ambientLoops || []).entries()) {
      const entry = assetOf(row.asset, `ambientLoops[${index}]`);
      if (entry && entry.kind !== "ambient-loop") fail(`${id}: ambient loop ${row.asset} is not an ambient-loop asset`);
      if (row.volume > limits.maxLoopVolume) fail(`${id}: ambient loop volume above ${limits.maxLoopVolume}`);
      if (!row.role) fail(`${id}: ambient loop role required`);
    }
    for (const [index, row] of (audio.biomeLoops || []).entries()) {
      const entry = assetOf(row.asset, `biomeLoops[${index}]`);
      if (entry && entry.kind !== "ambient-loop") fail(`${id}: biome loop ${row.asset} is not an ambient-loop asset`);
      if (row.volume > limits.maxLoopVolume) fail(`${id}: biome loop volume above ${limits.maxLoopVolume}`);
      if (!/^[a-z0-9][a-z0-9._-]*$/.test(row.biome)) fail(`${id}: biome loop biome must be a local biome id`);
      if (library.ecologyBiomes && !library.ecologyBiomes.get(id)?.has(row.biome)) fail(`${id}: biome loop ${row.biome} is not a D3 ecology fixture biome of ${id}`);
      if (!row.role) fail(`${id}: biome loop role required`);
    }
    for (const [index, row] of (audio.intermittent || []).entries()) {
      const entry = assetOf(row.asset, `intermittent[${index}]`);
      if (entry && entry.kind !== "one-shot") fail(`${id}: intermittent ${row.asset} is not a one-shot asset`);
      if (!(row.interval.min >= 0.1 && row.interval.max >= row.interval.min && row.interval.max <= 3600)) fail(`${id}: intermittent interval invalid`);
      if (row.volume.max > limits.maxIntermittentVolume || row.volume.min > row.volume.max || row.volume.min < 0) fail(`${id}: intermittent volume invalid / above ${limits.maxIntermittentVolume}`);
      if (Math.abs(row.pan.min) > 1 || Math.abs(row.pan.max) > 1) fail(`${id}: pan outside -1..1`);
      if (!row.role) fail(`${id}: intermittent role required`);
    }
    const bundle = scenes.bundles.get(id);
    for (const [index, row] of (audio.positional || []).entries()) {
      const entry = assetOf(row.asset, `positional[${index}]`);
      if (entry && entry.kind !== "positional-loop") fail(`${id}: positional ${row.asset} is not a positional-loop asset`);
      if (row.volume > limits.maxPositionalVolume) fail(`${id}: positional volume above ${limits.maxPositionalVolume}`);
      if (!(row.radius > 0 && row.radius <= 128)) fail(`${id}: positional radius invalid`);
      const set = bundle?.resources.decorationSets.find(candidate => candidate.id === row.decorationSet);
      if (!set) fail(`${id}: positional decorationSet ${row.decorationSet} is not a ${id} decoration set`);
      else if (!set.entries.some(candidate => candidate.id === row.source)) fail(`${id}: positional source ${row.source} is not an entry of ${row.decorationSet}`);
      const scenesUsing = sceneIds.filter(sceneId => scenes.scenes.get(sceneId)?.resource.decorationSets.includes(row.decorationSet));
      if (!scenesUsing.length) fail(`${id}: positional decorationSet ${row.decorationSet} is not used by any ${id} scene`);
      if (!row.role) fail(`${id}: positional role required`);
    }
  }
  for (const asset of authoring.assets) if (!usedAssets.has(asset.id)) fail(`asset ${asset.id} is unused`);
  return errors;
}

function canonicalBlend(blend) {
  return { sampleRadius: blend.sampleRadius, updateInterval: blend.updateInterval, fadeSeconds: blend.fadeSeconds, hysteresis: blend.hysteresis, maxBlendedScenes: blend.maxBlendedScenes };
}

// D3 ecology fixture biomes per category (the only biome ids biomeLoops may
// name until G Gates bind the Worlds' own biomes).
export async function loadEcologyBiomes() {
  const ecology = await readJson("authoring/mme/ecology/biome-architecture-profiles.v1.json");
  const result = new Map();
  for (const profile of ecology.profiles) {
    if (!result.has(profile.category)) result.set(profile.category, new Set());
    for (const role of profile.roles) result.get(profile.category).add(role.fixtureBiome);
  }
  return { pack: ecology.fixtureBiomePack, byCategory: result };
}

// ---------------------------------------------------------------------------
// Compiler.

const LOOP_FADE = 2;
export function compileAudioScene(category, assetPaths, { refFor = plannedAudioSceneRef } = {}) {
  const pathOf = id => { const value = assetPaths.get(id); if (!value) throw new Error(`no path for ${id}`); return value; };
  const { audio } = category;
  const resource = {
    id: audioSceneResourceId(category.categoryId),
    name: `${category.categoryId} ${category.titleEn}`,
    description: `${category.audioSceneId} for ${category.categoryId} (${category.profileId}). ${category.design.tonalDirection}`,
    tags: ["mme", "f3", category.categoryId.toLowerCase(), `bgm-${audio.bgm.mode}`],
    bgm: { asset: pathOf(audio.bgm.asset), volume: audio.bgm.volume, loop: true, fadeIn: audio.bgm.fadeIn, fadeOut: audio.bgm.fadeOut }
  };
  if (audio.ambientLoops?.length) resource.ambientLoops = audio.ambientLoops.map(row => ({ asset: pathOf(row.asset), volume: row.volume, loop: true, fadeIn: LOOP_FADE, fadeOut: LOOP_FADE }));
  if (audio.biomeLoops?.length) resource.biomeLoops = audio.biomeLoops.map(row => ({ asset: pathOf(row.asset), volume: row.volume, loop: true, fadeIn: LOOP_FADE, fadeOut: LOOP_FADE, biome: row.biome }));
  if (audio.intermittent?.length) resource.intermittent = audio.intermittent.map(row => ({ asset: pathOf(row.asset), loop: false, interval: { ...row.interval }, volume: { ...row.volume }, pan: { ...row.pan } }));
  if (audio.positional?.length) resource.positional = audio.positional.map(row => ({ asset: pathOf(row.asset), volume: row.volume, loop: true, source: row.source, radius: row.radius, spatial: true }));
  void refFor;
  return resource;
}

// The atmosphere patch applied to one compiled F0–F2 visual scene: only
// fields the host already supports, nothing that changes the scene's
// identity (materials, sets, palette, lighting) — those stay byte-identical.
export function scenePatch(category, scene, audioSceneRef) {
  const patch = { audioScene: audioSceneRef };
  const changed = ["audioScene"];
  if (scene.fog && FOG_SPEED_MODES.includes(scene.fog.mode)) {
    const speed = scene.fog.speed ?? 0;
    const clamped = Math.min(speed, category.atmosphere.airMotion.fogSpeedMax);
    if (clamped !== speed) { patch.fog = { ...scene.fog, speed: clamped }; changed.push("fog.speed"); }
  }
  return { patch, changed };
}

export function applyAtmosphereToScene(scene, patch) {
  return { ...structuredClone(scene), ...structuredClone(patch) };
}

export function generatorSettings(category) {
  return { atmosphere: canonicalBlend(category.atmosphere.blend), ambientCycle: { ...category.atmosphere.ambientCycle } };
}

export function compileAtmosphereAudio(library, measurements) {
  const ecology = library.ecology || null;
  const { authoring } = library;
  const byId = new Map(measurements.map(row => [row.id, row]));
  const scenes = visualSceneIndex(library);
  const usage = new Map();
  for (const category of authoring.categories) {
    const audio = category.audio;
    for (const row of [audio.bgm, ...(audio.ambientLoops || []), ...(audio.biomeLoops || []), ...(audio.intermittent || []), ...(audio.positional || [])]) {
      if (!usage.has(row.asset)) usage.set(row.asset, new Set());
      usage.get(row.asset).add(category.categoryId);
    }
  }
  const assets = authoring.assets.map(asset => {
    const row = byId.get(asset.id);
    return {
      id: asset.id,
      kind: asset.kind,
      source: asset.source,
      plannedPath: asset.plannedPath,
      sha256: row.sha256,
      bytes: row.bytes,
      sourceSha256: row.sourceSha256,
      sourceBytes: row.sourceBytes,
      transform: row.transform,
      licence: row.ledgerLicence,
      provenance: { sourceId: "fantasy-realms-cc0", realm: asset.realm, ledger: "art/fantasy-realms/audio-source-ledger.json", ledgerSha256: row.ledgerSha256, ledgerKind: row.ledgerKind, generator: "tools/fantasy-realms/build-audio.mjs", ...(asset.synthesis ? { synthesis: asset.synthesis } : {}) },
      character: asset.character,
      format: { container: "wav", encoding: "pcm-s16le", sampleRate: row.sampleRate, channels: row.channels, durationSeconds: row.durationSeconds },
      loop: LOOP_KINDS.has(asset.kind) ? { loop: true, seamless: row.seam.seamless, wrapStep: row.seam.wrapStep, p99Step: row.seam.p99Step, interiorMaxStep: row.seam.interiorMaxStep, headTailRatio: row.seam.headTailRatio, edgeStep: row.seam.edgeStep, sourceEdgeStep: row.sourceSeam.edgeStep, sourceSeamless: row.sourceSeam.seamless, loopStart: null, loopEnd: null, seamMethod: "source crossfade (build-audio.mjs seamless()) duplicates its first samples at the end, which clicks at the wrap; the pack copy drops that duplicated tail so the wrap step equals an ordinary step; verified: the wrap step stays within the file's own 99th-percentile sample step and no step within 64 samples of the loop point exceeds the largest step elsewhere in the file" } : { loop: false },
      loudness: { integratedLufs: row.integratedLufs, peakDbfs: row.peakDbfs, rmsDbfs: row.rmsDbfs },
      usedBy: [...(usage.get(asset.id) || [])].sort()
    };
  });
  const assetPaths = new Map(assets.map(asset => [asset.id, asset.plannedPath]));
  const audioScenes = authoring.categories.map(category => compileAudioScene(category, assetPaths));
  const profiles = authoring.categories.map(category => ({
    atmosphereProfileId: category.profileId,
    categoryId: category.categoryId,
    title: category.titleEn,
    audioSceneId: category.audioSceneId,
    audioSceneRef: plannedAudioSceneRef(category.categoryId),
    generatorSettings: generatorSettings(category),
    airMotion: { ...category.atmosphere.airMotion },
    sceneIds: ["A", "B", "C"].map(letter => `VS-${category.categoryId}-${letter}`),
    design: { ...category.design }
  }));
  const sceneApplications = [];
  for (const category of authoring.categories) for (const letter of ["A", "B", "C"]) {
    const sceneId = `VS-${category.categoryId}-${letter}`;
    const { row, resource } = scenes.scenes.get(sceneId);
    const { patch, changed } = scenePatch(category, resource, plannedAudioSceneRef(category.categoryId));
    sceneApplications.push({
      sceneId,
      categoryId: category.categoryId,
      resourceId: row.resourceId,
      plannedRef: row.plannedRef,
      atmosphereProfileId: category.profileId,
      audioSceneRef: plannedAudioSceneRef(category.categoryId),
      patch,
      changedFields: changed,
      baseSceneHash: hash(resource),
      appliedSceneHash: hash(applyAtmosphereToScene(resource, patch)),
      fit: category.sceneFit[sceneId]
    });
  }
  const mapping = authoring.categories.map(category => ({
    categoryId: category.categoryId,
    atmosphereProfileId: category.profileId,
    audioSceneId: category.audioSceneId,
    audioSceneRef: plannedAudioSceneRef(category.categoryId),
    scenes: ["A", "B", "C"].map(letter => ({ sceneId: `VS-${category.categoryId}-${letter}`, plannedRef: scenes.scenes.get(`VS-${category.categoryId}-${letter}`).row.plannedRef, nameEn: scenes.scenes.get(`VS-${category.categoryId}-${letter}`).row.nameEn, fit: category.sceneFit[`VS-${category.categoryId}-${letter}`] })),
    bgmMode: category.audio.bgm.mode,
    music: category.audio.bgm.mode === "music-cycle" ? category.audio.bgm.asset : null,
    rationale: { air: category.design.air, tonalDirection: category.design.tonalDirection, silence: category.design.silence, visualAudioContrast: category.design.visualAudioContrast, geographyLink: category.design.geographyLink }
  }));
  const totalBytes = assets.reduce((sum, asset) => sum + asset.bytes, 0);
  const body = {
    schemaVersion: F3_COMPILED_SCHEMA,
    gate: "F3",
    authoringHash: hash(authoring),
    visualBundles: library.visualBundles.map(({ gate, file, compiled }) => ({ gate, file, compiledHash: compiled.compiledHash })),
    assetManifest: {
      poolPackage: AUDIO_POOL_PACKAGE,
      root: authoring.binding.assetRoot,
      copyRule: "one-shots: copy the source byte-for-byte; loops: apply transform (trimLoopWav, deterministic) to the source. sourceSha256 must equal the CC0 ledger SHA-256 and the written file's SHA-256 must equal sha256",
      assets,
      assetCount: assets.length,
      totalBytes,
      bytesByKind: Object.fromEntries([...new Set(assets.map(asset => asset.kind))].sort().map(kind => [kind, assets.filter(asset => asset.kind === kind).reduce((sum, asset) => sum + asset.bytes, 0)])),
      sources: authoring.sources,
      hostReference: authoring.hostReference
    },
    audioBundle: {
      packageId: AUDIO_POOL_PACKAGE,
      requiredExports: { audioScene: audioScenes.map(scene => scene.id) },
      categoryImports: CATEGORY_IDS.map(categoryId => ({ packageId: categoryPackageId(categoryId), import: { pack: AUDIO_POOL_PACKAGE, allow: [`audioScene:${audioSceneResourceId(categoryId)}`] } })),
      generatorFeatureForAtmosphere: "local-biome-scenes-v1 (generator.atmosphere) / fixed-region-map-v1 (fixedMap.atmosphere)",
      resources: { audioScenes }
    },
    atmosphereProfiles: profiles,
    sceneApplications,
    mapping,
    binding: authoring.binding,
    ...(ecology ? { biomeLoopBinding: { fixtureBiomePack: ecology.pack, rule: "biomeLoops name D3 ecology fixture biome local ids; the host expands biome weights by local id, so they follow any pack's biome with the same local id until G Gates rebind them to the World's own biomes" } } : {})
  };
  return { ...body, compiledHash: hash(body) };
}

export function validateCompiledAtmosphereAudio(compiled, library) {
  const errors = [];
  for (const scene of compiled.audioBundle.resources.audioScenes) {
    try { validateResource3("audioScene", scene, `${AUDIO_POOL_PACKAGE}.audioScenes.${scene.id}`, { ownerPackId: AUDIO_POOL_PACKAGE }); } catch (error) { errors.push(error.message); }
  }
  const scenes = visualSceneIndex(library);
  for (const application of compiled.sceneApplications) {
    const { bundle, resource } = scenes.scenes.get(application.sceneId);
    try { validateResource3("visualScene", applyAtmosphereToScene(resource, application.patch), `${bundle.packageId}.visualScenes.${resource.id}`, { ownerPackId: bundle.packageId }); } catch (error) { errors.push(error.message); }
  }
  // Generator settings are validated by the real package loader on the lab
  // fixture generators (atmosphere-audio-lab.mjs), which carry them verbatim.
  return errors;
}

// ---------------------------------------------------------------------------
// Audits.

// Loudness of the continuous layers as heard at a typical point (bgm + ambient
// loops + the loudest biome loop at full weight; positional excluded — it is
// 0 away from its source) and the loudest single event.
export function loudnessAudit(compiled, limits) {
  const assets = new Map(compiled.assetManifest.assets.map(asset => [asset.plannedPath, asset]));
  const rows = [];
  for (const scene of compiled.audioBundle.resources.audioScenes) {
    const categoryId = scene.id.slice(3).toUpperCase();
    const mapping = compiled.mapping.find(row => row.categoryId === categoryId);
    const bgm = effectiveLufs(assets.get(scene.bgm.asset).loudness.integratedLufs, scene.bgm.volume);
    const loops = (scene.ambientLoops || []).map(row => effectiveLufs(assets.get(row.asset).loudness.integratedLufs, row.volume));
    const biome = (scene.biomeLoops || []).map(row => effectiveLufs(assets.get(row.asset).loudness.integratedLufs, row.volume));
    const continuous = sumLufs([bgm, ...loops, biome.length ? Math.max(...biome) : -Infinity]);
    const eventPeak = Math.max(-Infinity, ...(scene.intermittent || []).map(row => assets.get(row.asset).loudness.peakDbfs + 20 * Math.log10(row.volume.max)));
    const positionalPeak = Math.max(-Infinity, ...(scene.positional || []).map(row => effectiveLufs(assets.get(row.asset).loudness.integratedLufs, row.volume)));
    const failures = [];
    if (mapping.bgmMode === "music-cycle" && (bgm < limits.musicCycle[0] || bgm > limits.musicCycle[1])) failures.push(`music ${bgm.toFixed(1)} LUFS outside ${limits.musicCycle}`);
    if (continuous > limits.maxContinuousSum) failures.push(`continuous ${continuous.toFixed(1)} LUFS above ${limits.maxContinuousSum}`);
    if (Number.isFinite(eventPeak) && eventPeak > limits.maxEventPeakDbfs) failures.push(`event peak ${eventPeak.toFixed(1)} dBFS above ${limits.maxEventPeakDbfs}`);
    if (mapping.bgmMode === "ambient-bed" && bgm > limits.quietCategoryMaxContinuous) failures.push(`bed ${bgm.toFixed(1)} LUFS above ${limits.quietCategoryMaxContinuous}`);
    const round = value => Number.isFinite(value) ? Number(value.toFixed(2)) : null;
    rows.push({ categoryId, bgmMode: mapping.bgmMode, bgmLufs: round(bgm), continuousLufs: round(continuous), loopLufs: loops.map(round), biomeLoopLufs: biome.map(round), maxEventPeakDbfs: round(eventPeak), maxPositionalLufs: round(positionalPeak), failures });
  }
  return { rows, failures: rows.flatMap(row => row.failures.map(message => `${row.categoryId}: ${message}`)) };
}

// Deterministic playback simulation through the real AudioSceneRuntime3 with a
// fake backend: one-shots end after their measured duration, the player
// stands still next to nothing. Records event density, concurrency and the
// share of time without any one-shot.
export class SimulatedAudioBackend {
  constructor(durations = new Map()) {
    this.durations = durations;
    this.now = 0;
    this.plays = [];
    this.stops = [];
    this.sceneGains = [];
    this.paused = [];
    this.active = new Set();
  }
  async play(url, options) {
    const handle = { url, options: { ...options }, gain: options.volume, pan: 0, startedAt: this.now, endsAt: options.loop ? Infinity : this.now + (this.durations.get(url) || 1), stopped: false };
    this.plays.push(handle);
    this.active.add(handle);
    return handle;
  }
  ended(handle) { return handle.stopped || this.now >= handle.endsAt; }
  setGain(handle, value) { handle.gain = value; }
  setPan(handle, value) { handle.pan = value; }
  setSceneGain(value) { this.sceneGains.push(value); }
  setOwnerGain(owner, value) { this.sceneGains.push(value); }
  setOwnerPaused(owner, value) { this.paused.push(Boolean(value)); }
  setPaused(value) { this.paused.push(value); }
  async stop(handle) { handle.stopped = true; this.stops.push(handle); this.active.delete(handle); }
}

export async function simulateAudioScene(scene, assetDurations, { seconds = 600, step = 0.1, seed = 4511 } = {}) {
  const backend = new SimulatedAudioBackend(assetDurations);
  const runtime = new AudioSceneRuntime3({ backend, seed });
  await runtime.enter(scene);
  let maxConcurrent = 0, silentSteps = 0, steps = 0;
  const startPlays = backend.plays.length;
  for (let time = 0; time < seconds; time += step) {
    backend.now = time;
    runtime.update(step, { player: { x: 0, y: 0 }, biomeWeights: {} });
    await new Promise(resolve => setImmediate(resolve));
    const oneShots = backend.plays.filter(handle => handle.options.bus === "environment-one-shot" && !backend.ended(handle)).length;
    maxConcurrent = Math.max(maxConcurrent, oneShots);
    if (!oneShots) silentSteps++;
    steps++;
  }
  const events = backend.plays.slice(startPlays).filter(handle => handle.options.bus === "environment-one-shot");
  const metrics = runtime.metrics();
  await runtime.leave();
  return {
    seconds,
    events: events.length,
    eventsPerMinute: Number((events.length / (seconds / 60)).toFixed(2)),
    maxConcurrentOneShots: maxConcurrent,
    eventFreeShare: Number((silentSteps / steps).toFixed(3)),
    continuousLayers: { bgm: metrics.bgm, ambientLoops: metrics.ambientLoops, biomeLoops: metrics.biomeLoops, positionalLoops: metrics.positionalLoops },
    firstEvents: events.slice(0, 5).map(handle => ({ at: Number(handle.startedAt.toFixed(1)), asset: handle.url.split("/").at(-1) })),
    leaveStoppedAll: [...backend.active].every(handle => backend.ended(handle))
  };
}

// Structural audio signature (no volumes): which layers exist, which assets,
// music track, event density band and register, positional families.
export function audioSignature(category, assets) {
  const audio = category.audio;
  const assetOf = id => assets.get(id);
  const meanInterval = rows => rows.length ? rows.reduce((sum, row) => sum + (row.interval.min + row.interval.max) / 2, 0) / rows.length : Infinity;
  const rate = (audio.intermittent || []).reduce((sum, row) => sum + 60 / ((row.interval.min + row.interval.max) / 2), 0);
  const densityBand = rate === 0 ? "none" : rate < 2 ? "near-silent" : rate < 6 ? "sparse" : rate < 12 ? "medium" : rate < 30 ? "dense" : "very-dense";
  return {
    bgmMode: audio.bgm.mode,
    bgmAsset: audio.bgm.asset,
    layers: [audio.bgm.mode, (audio.ambientLoops || []).length ? "ambient" : null, (audio.biomeLoops || []).length ? "biome" : null, (audio.intermittent || []).length ? "intermittent" : null, (audio.positional || []).length ? "positional" : null].filter(Boolean),
    loopAssets: unique([...(audio.ambientLoops || []), ...(audio.biomeLoops || [])].map(row => row.asset)).sort(),
    eventAssets: unique((audio.intermittent || []).map(row => row.asset)).sort(),
    eventTypes: unique((audio.intermittent || []).map(row => assetOf(row.asset)?.synthesis?.type)).sort(),
    eventRegisters: unique((audio.intermittent || []).map(row => assetOf(row.asset)?.synthesis?.register)).sort(),
    positionalSources: unique((audio.positional || []).map(row => row.source)).sort(),
    biomes: unique((audio.biomeLoops || []).map(row => row.biome)).sort(),
    densityBand,
    eventsPerMinuteNominal: Number(rate.toFixed(2)),
    meanEventInterval: Number.isFinite(meanInterval(audio.intermittent || [])) ? Number(meanInterval(audio.intermittent || []).toFixed(1)) : null
  };
}

const jaccardDistance = (left, right) => {
  const a = new Set(left), b = new Set(right), union = new Set([...a, ...b]);
  if (!union.size) return 0;
  let common = 0;
  for (const value of a) if (b.has(value)) common++;
  return 1 - common / union.size;
};

export const AUDIO_SIGNATURE_WEIGHTS = Object.freeze({ bgmMode: 0.12, bgmAsset: 0.18, layers: 0.14, loopAssets: 0.14, eventAssets: 0.18, eventTypes: 0.06, positionalSources: 0.08, densityBand: 0.1 });
export function audioSignatureDistance(left, right) {
  const parts = {
    bgmMode: left.bgmMode === right.bgmMode ? 0 : 1,
    bgmAsset: left.bgmAsset === right.bgmAsset ? 0 : 1,
    layers: jaccardDistance(left.layers, right.layers),
    loopAssets: jaccardDistance(left.loopAssets, right.loopAssets),
    eventAssets: jaccardDistance(left.eventAssets, right.eventAssets),
    eventTypes: jaccardDistance(left.eventTypes, right.eventTypes),
    positionalSources: jaccardDistance(left.positionalSources, right.positionalSources),
    densityBand: left.densityBand === right.densityBand ? 0 : 1
  };
  const distance = Object.entries(AUDIO_SIGNATURE_WEIGHTS).reduce((sum, [key, weight]) => sum + weight * parts[key], 0);
  return { distance: Number(distance.toFixed(4)), parts, differingAxes: Object.values(parts).filter(value => value > 0).length };
}

export const AUDIO_DISTINCTNESS = Object.freeze({ minDistance: 0.3, neighbourMinDistance: 0.45, neighbourMinAxes: 4, minLayerTemplates: 8, minDensityBands: 4, maxShareOfOneBgmAsset: 1 });
export function audioDistinctnessAudit(library) {
  const assets = new Map(library.authoring.assets.map(asset => [asset.id, asset]));
  const signatures = new Map(library.authoring.categories.map(category => [category.categoryId, audioSignature(category, assets)]));
  const pairs = [];
  const neighbourKeys = new Set(NEIGHBOUR_PAIRS.map(([a, b]) => [a, b].sort().join("/")));
  const ids = [...signatures.keys()];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const result = audioSignatureDistance(signatures.get(ids[i]), signatures.get(ids[j]));
    pairs.push({ left: ids[i], right: ids[j], neighbour: neighbourKeys.has([ids[i], ids[j]].sort().join("/")), ...result });
  }
  const failures = [];
  for (const pair of pairs) {
    if (pair.distance < AUDIO_DISTINCTNESS.minDistance) failures.push(`${pair.left}/${pair.right} audio distance ${pair.distance} < ${AUDIO_DISTINCTNESS.minDistance}`);
    if (pair.neighbour && (pair.distance < AUDIO_DISTINCTNESS.neighbourMinDistance || pair.differingAxes < AUDIO_DISTINCTNESS.neighbourMinAxes)) failures.push(`neighbours ${pair.left}/${pair.right} audio distance ${pair.distance} (${pair.differingAxes} axes)`);
  }
  const templates = unique([...signatures.values()].map(signature => signature.layers.join("+")));
  const densityBands = unique([...signatures.values()].map(signature => signature.densityBand));
  const bgmAssets = [...signatures.values()].map(signature => signature.bgmAsset);
  const musicAssets = [...signatures.values()].filter(signature => signature.bgmMode === "music-cycle").map(signature => signature.bgmAsset);
  if (templates.length < AUDIO_DISTINCTNESS.minLayerTemplates) failures.push(`only ${templates.length} layer templates`);
  if (densityBands.length < AUDIO_DISTINCTNESS.minDensityBands) failures.push(`only ${densityBands.length} density bands`);
  if (unique(musicAssets).length !== musicAssets.length) failures.push("a music cycle is shared by two categories");
  const neighbourPairs = pairs.filter(pair => pair.neighbour);
  return {
    signatures: Object.fromEntries(signatures),
    pairs,
    summary: {
      layerTemplates: templates.sort(),
      densityBands: densityBands.sort(),
      musicCategories: musicAssets.length,
      bedCategories: bgmAssets.length - musicAssets.length,
      distinctBgmAssets: unique(bgmAssets).length,
      minDistance: Math.min(...pairs.map(pair => pair.distance)),
      minPair: pairs.reduce((best, pair) => !best || pair.distance < best.distance ? pair : best, null),
      neighbourPairs: neighbourPairs.length,
      neighbourMinDistance: neighbourPairs.length ? Math.min(...neighbourPairs.map(pair => pair.distance)) : null
    },
    failures
  };
}

// Atmosphere safety across each category's three scenes (static).
export function atmosphereSafetyAudit(library, compiled) {
  const limits = library.authoring.limits;
  const scenes = visualSceneIndex(library);
  const rows = [];
  for (const application of compiled.sceneApplications) {
    const profile = compiled.atmosphereProfiles.find(row => row.categoryId === application.categoryId);
    const base = scenes.scenes.get(application.sceneId).resource;
    const applied = applyAtmosphereToScene(base, application.patch);
    const cycle = profile.generatorSettings.ambientCycle;
    const fogPeak = (applied.fog?.opacity || 0) * (1 + cycle.fogVariance) + (applied.screenOverlay?.opacity || 0);
    const ambientTrough = applied.lighting.ambientIntensity * (1 - cycle.ambientLightVariance);
    const particleEmitters = applied.particleEmitters?.length || 0;
    const identityKeys = Object.keys(base).filter(key => !["audioScene", "fog"].includes(key));
    const identityIntact = identityKeys.every(key => JSON.stringify(base[key]) === JSON.stringify(applied[key])) && (!base.fog || ["mode", "color", "opacity", "scale"].every(key => base.fog[key] === applied.fog[key]));
    const failures = [];
    if (fogPeak > limits.maxCombinedFogOverlayOpacityWithCycle + 1e-9) failures.push(`fog peak ${fogPeak.toFixed(3)}`);
    if (ambientTrough < limits.minAmbientIntensityWithCycle - 1e-9) failures.push(`ambient trough ${ambientTrough.toFixed(3)}`);
    if ((applied.fog?.speed ?? 0) > profile.airMotion.fogSpeedMax + 1e-9) failures.push("fog faster than the air-motion class");
    if (Math.abs(applied.fog?.speed ?? 0) > limits.maxFogSpeed) failures.push("fog speed above the reduced-motion cap");
    if (particleEmitters > 2) failures.push("more than 2 particle emitters");
    if (!identityIntact) failures.push("scene identity changed");
    rows.push({ sceneId: application.sceneId, fogPeak: Number(fogPeak.toFixed(3)), ambientTrough: Number(ambientTrough.toFixed(3)), fogSpeed: applied.fog?.speed ?? null, particleEmitters, identityIntact, changedFields: application.changedFields, failures });
  }
  return { rows, failures: rows.flatMap(row => row.failures.map(message => `${row.sceneId}: ${message}`)) };
}

export function stableCompiledJson(value) {
  return `${JSON.stringify(canonical(value), null, 2)}\n`;
}
