import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { validColor } from "../core-visuals/appearance.js";
import { knownScenePaletteRole } from "../core-visuals/palette-contract.js";
import { normalizeAmbientCycle3 } from "../visual3/ambient-cycle.js";
import { matchesPropParticleEmitter, particleEmitterHasVisibleOutput } from "../visual3/environment-particles.js";

const BACKGROUND_MODES = new Set(["tiled-image", "repeat-x", "repeat-y", "repeat", "cover", "contain"]);
const FOG_MODES = new Set(["flat", "tiled-image", "layered-noise", "drifting-bands", "low-ground", "vignette-fog"]);
const numberOverride = (value, fallback) => Number.isFinite(value) ? value : fallback;

function appendReference(values, next, maximum) {
  const result = [...new Set([...(values ?? []), ...(next ? [next] : [])])];
  return result.length <= maximum ? result : [...result.slice(0, maximum - 1), result.at(-1)];
}

function backgroundLayers(base, options) {
  const backgrounds = [...(base?.backgrounds ?? [])];
  if (validColor(options.background)) {
    const solid = { type: "solid", color: options.background, opacity: 0.92 };
    if (backgrounds[0]?.type === "solid") backgrounds[0] = solid;
    else backgrounds.unshift(solid);
  }
  if (Number.isFinite(options.backgroundParallax) || BACKGROUND_MODES.has(options.backgroundMode)) {
    return backgrounds.slice(0, 16).map(layer => layer.type !== "image" ? layer : { ...layer,
      parallax: numberOverride(options.backgroundParallax, layer.parallax),
      mode: BACKGROUND_MODES.has(options.backgroundMode) ? options.backgroundMode : layer.mode });
  }
  return backgrounds.slice(0, 16);
}

function fogOverride(base, options) {
  if (options.fog === undefined) return base;
  if (!options.fog) return null;
  const fog = options.fog;
  return { ...base,
    mode: FOG_MODES.has(fog.mode) ? fog.mode : base?.mode,
    color: validColor(fog.color) ? fog.color : base?.color,
    opacity: numberOverride(fog.opacity, base?.opacity),
    speed: numberOverride(fog.speed, base?.speed),
    scale: numberOverride(fog.scale, base?.scale)
  };
}

function screenOverlayOverride(base, options) {
  if (options.screenOverlay === undefined) return base;
  if (!options.screenOverlay) return null;
  return { ...base,
    color: validColor(options.screenOverlay.color) ? options.screenOverlay.color : base?.color,
    opacity: numberOverride(options.screenOverlay.opacity, base?.opacity)
  };
}

export function hasWorkshopVisualOverrides(scene) {
  return ["background", "paletteColors", "backgroundParallax", "backgroundMode", "ambientIntensity", "ambientColor",
    "fog", "colorGrading", "screenOverlay", "ambientCycle", "particleEmitter", "surfaceTreatmentSet", "decorationSet",
    "bgm", "bgmAsset", "ambientAsset", "intermittentAsset", "audioAsset"].some(key => scene[key] !== undefined);
}

export function projectWorkshopVisualScene(base, options) {
  const scene = { ...base, id: base?.id ?? "core:scene-geometry-neutral" };
  const colors = Object.fromEntries(Object.entries(options.paletteColors ?? {}).filter(([slot, color]) =>
    knownScenePaletteRole(slot) && validColor(color)).slice(0, 16));
  if (Object.keys(colors).length) {
    scene.coreStyle = { ...scene.coreStyle, palette: { ...scene.coreStyle?.palette, ...colors } };
  }
  scene.backgrounds = backgroundLayers(base, options);
  scene.fog = fogOverride(base?.fog, options);
  scene.screenOverlay = screenOverlayOverride(base?.screenOverlay, options);
  if (Array.isArray(options.colorGrading)) scene.colorGrading = options.colorGrading.slice(0, 8);
  if (Number.isFinite(options.ambientIntensity) || validColor(options.ambientColor)) {
    scene.lighting = { ...base?.lighting,
      ambientIntensity: numberOverride(options.ambientIntensity, base?.lighting?.ambientIntensity),
      ambientColor: validColor(options.ambientColor) ? options.ambientColor : base?.lighting?.ambientColor };
  }
  scene.surfaceTreatmentSets = appendReference(base?.surfaceTreatmentSets, options.surfaceTreatmentSet, 64);
  scene.decorationSets = appendReference(base?.decorationSets, options.decorationSet, 64);
  scene.particleEmitters = appendReference(base?.particleEmitters, options.particleEmitter, 32);
  if (["core", "silent"].includes(options.bgm)) scene.bgmPolicy = options.bgm;
  return scene;
}

export function workshopAmbientCycle(options, inherited) {
  if (options.ambientCycle === undefined) return inherited;
  return options.ambientCycle ? normalizeAmbientCycle3(options.ambientCycle) : null;
}

const AUDIO_PROPERTY_CATEGORIES = Object.freeze({ bgmAsset: "bgm", ambientAsset: "ambient", intermittentAsset: "intermittent" });

export function projectWorkshopAudio(selection, options, sounds, resolveAsset) {
  let { selectedScene, bgm, bgmSource, bgmOwner } = selection;
  const nextScene = { ...selectedScene };
  const assets = {};
  for (const [field, category] of Object.entries(AUDIO_PROPERTY_CATEGORIES)) {
    if (!options[field]) continue;
    const definition = resolveAsset(options[field]);
    if (definition.category === category) assets[category] = definition;
  }
  if (options.audioAsset) {
    // Older Workshop saves had one audio asset field shared by all categories.
    const definition = resolveAsset(options.audioAsset);
    if (definition.category !== "positional") assets[definition.category] ??= definition;
  }
  const own = (definition, volume) => ({
    asset: definition.asset, loop: definition.loop, fadeIn: definition.fadeIn, fadeOut: definition.fadeOut,
    loopStart: definition.loopStart, loopEnd: definition.loopEnd, volume: volume ?? definition.volume,
    workshopAssetOwner: definition.packId
  });
  if (assets.bgm) {
    bgm = { ...own(assets.bgm, numberOverride(options.bgmVolume, undefined)), loop: true };
    bgmSource = assets.bgm;
    bgmOwner = "mod";
  }
  if (options.bgm === "core" || options.bgm === "silent") {
    bgm = null;
    bgmSource = null;
    bgmOwner = options.bgm;
  }
  if (assets.ambient) nextScene.ambientLoops = [...(selectedScene?.ambientLoops ?? []).slice(0, 3), {
    ...own(assets.ambient, numberOverride(options.ambientVolume, undefined)), loop: true
  }];
  if (assets.intermittent) nextScene.intermittent = [...(selectedScene?.intermittent ?? []).slice(0, 63), {
    ...own(assets.intermittent, numberOverride(options.intermittentVolume, undefined)), loop: false, interval: { min: 12, max: 20 }
  }];
  const sources = [];
  const workshopPositional = sounds.map(entity => {
    const definition = resolveAsset(entity.assetRef.id);
    if (definition.category !== "positional") throw new Error(t("workshop-operation.scene-audio-unavailable"));
    const source = `workshop-sound:${entity.id}`;
    sources.push({ id: source, type: source, x: entity.x, y: entity.y, workshopEntityId: entity.id });
    return { ...own(definition, entity.volume), loop: entity.loop ?? definition.loop ?? true, source, radius: entity.range ?? 8 };
  });
  return {
    selection: { ...selection, selectedScene: Object.keys(nextScene).length ? nextScene : null, bgm, bgmSource, bgmOwner, workshopPositional },
    sources
  };
}

export function workshopPropSource(entity, effectsFor) {
  if (!entity || !["object", "decoration"].includes(entity.kind) || !entity.assetRef && !entity.asset) return null;
  const effects = entity.assetRef ? effectsFor(entity.assetRef) : { prop: entity.asset, propId: entity.asset, light: null, emitters: [] };
  return { entity, ...effects };
}

export function workshopParticlePlacementIssue(emitter, parent) {
  if (emitter.space !== "prop") return t("workshop-operation.scene-particles-unplaceable");
  if (!(emitter.rate > 0)) return t("workshop-operation.scene-particles-disabled");
  if (!particleEmitterHasVisibleOutput(emitter)) return t("workshop-operation.scene-particles-transparent");
  if (emitter.props?.length && (!parent || parent.entity?.assetRef?.type === "particleEmitter"
      || !matchesPropParticleEmitter(emitter, parent))) return t("workshop-operation.scene-particles-parent");
  return "";
}

export function projectWorkshopPlacedEffects(entities, effectsFor) {
  const props = [];
  const emitters = new Map();
  for (const entity of entities) {
    const source = workshopPropSource(entity, effectsFor);
    if (!source) continue;
    props.push(source);
    for (const emitter of source.emitters) emitters.set(emitter.id, emitter);
  }
  return { props, emitters, byEntity: new Map(props.map(row => [row.entity, row])) };
}

export function workshopPropParticleSources(props, bounds, held, sceneEmitter) {
  const sources = [];
  const counts = new Map();
  const byId = new Map(props.map(row => [row.entity.id, row]));
  for (const { entity, prop, propId, emitters } of props) {
    const { id, x, y, motionEnabled } = entity;
    const localEmitter = entity.assetRef?.type === "particleEmitter";
    const parent = localEmitter ? byId.get(entity.parentId) : null;
    if (motionEnabled === false || held?.has(id) || x < bounds.minX || x > bounds.maxX
        || y < bounds.minY || y > bounds.maxY) continue;
    const candidates = new Set(emitters.filter(emitter => !localEmitter || !workshopParticlePlacementIssue(emitter, parent))
      .map(emitter => emitter.id));
    if (sceneEmitter && !localEmitter) candidates.add(sceneEmitter);
    for (const emitter of candidates) {
      const count = counts.get(emitter) ?? 0;
      if (count >= 64) continue;
      counts.set(emitter, count + 1);
      sources.push({ space: "prop", x, y, prop: parent?.prop ?? prop, propId: parent?.propId ?? propId,
        emitter, sourceEntityId: id });
    }
  }
  return sources;
}
