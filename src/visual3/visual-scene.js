import { VISUAL_SAFETY_LIMITS } from "../mods3/constants.js";

export const VISUAL_LAYER_ORDER = Object.freeze([
  "far-background",
  "parallax-background",
  "fixed-map-base",
  "ground",
  "ground-overlay",
  "decals",
  "lower-decorations",
  "actors-enemies",
  "upper-decorations",
  "foreground-image",
  "environment-particles",
  "lighting",
  "fog",
  "color-grading",
  "screen-overlay",
  "combat-ui"
]);

export const MOD_VISUAL_LAYERS = Object.freeze(VISUAL_LAYER_ORDER.filter(layer => !["actors-enemies", "combat-ui"].includes(layer)));
const BACKGROUND_TYPES = new Set(["solid", "gradient", "image", "procedural-stars", "procedural-clouds", "procedural-noise"]);
const BACKGROUND_MODES = new Set(["tiled-image", "repeat-x", "repeat-y", "repeat", "cover", "contain"]);
const EFFECT_TYPES = new Set(["color-tint", "desaturation", "contrast", "vignette", "scanlines", "film-grain", "noise", "light-bloom", "chromatic-offset", "pixelation", "posterization", "palette-limit", "soft-blur"]);

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function safeColor(value, fallback = "#000000") {
  return typeof value === "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value) ? value : fallback;
}

export function particleDensityMultiplier(value) {
  return ({ hidden: 0, low: .25, medium: .6, high: 1 })[value] ?? .6;
}

export function particleBudget({ touch = false, lowEffects = false, density = "medium" } = {}) {
  const maximum = lowEffects ? 120 : touch ? 240 : 500;
  return Math.floor(maximum * particleDensityMultiplier(density));
}

function normalizeBackground(raw) {
  const type = BACKGROUND_TYPES.has(raw?.type) ? raw.type : "solid";
  return Object.freeze({
    type,
    color: safeColor(raw?.color, "#000000"),
    colors: (Array.isArray(raw?.colors) ? raw.colors : []).slice(0, 8).map(value => safeColor(value)),
    asset: type === "image" ? String(raw?.asset || "") : "",
    mode: BACKGROUND_MODES.has(raw?.mode) ? raw.mode : "cover",
    parallax: clamp(raw?.parallax),
    opacity: clamp(raw?.opacity ?? 1),
    scale: clamp(raw?.scale ?? 1, .01, 16),
    speed: clamp(raw?.speed, -1, 1)
  });
}

function normalizeEffect(raw, settings) {
  if (!EFFECT_TYPES.has(raw?.type)) return null;
  const reduced = settings.reduceScreenEffects ? .35 : 1;
  return Object.freeze({
    type: raw.type,
    strength: clamp(raw.strength ?? .25) * reduced,
    color: safeColor(raw.color, "#ffffff"),
    blur: clamp(raw.blur ?? raw.radius, 0, VISUAL_SAFETY_LIMITS.maximumBlurPixels),
    offset: clamp(raw.offset, 0, VISUAL_SAFETY_LIMITS.maximumChromaticOffsetPixels),
    size: clamp(raw.size ?? 1, .25, 16)
  });
}

export function normalizeVisualScene(scene = {}, settings = {}, device = {}) {
  const darknessLift = settings.reduceDarkness ? .25 : 0;
  const glowScale = settings.reduceGlow ? .35 : 1;
  const flashScale = settings.reduceFlashing ? .25 : 1;
  const fogOpacity = Math.min(VISUAL_SAFETY_LIMITS.combinedFogOverlayOpacity, clamp(scene.fog?.opacity) * (settings.reduceScreenEffects ? .35 : 1));
  const overlayOpacity = Math.min(VISUAL_SAFETY_LIMITS.combinedFogOverlayOpacity - fogOpacity, clamp(scene.screenOverlay?.opacity) * (settings.reduceScreenEffects ? .35 : 1));
  return Object.freeze({
    id: String(scene.id || "core:default"),
    backgrounds: Object.freeze((scene.backgrounds || []).slice(0, 16).map(normalizeBackground)),
    fixedMap: scene.fixedMap || null,
    materialSet: scene.materialSet || null,
    // Surface recipes are visual-only overlays.  They never alter the
    // semantic material binding or collision grid returned by WorldMap.
    surfaceTreatmentSets: Object.freeze([...(scene.surfaceTreatmentSets || [])].slice(0, 64)),
    coreStyle: scene.coreStyle ? Object.freeze({
      theme: String(scene.coreStyle.theme || "core:scene-geometry-neutral"),
      palette: Object.freeze(Object.fromEntries(Object.entries(scene.coreStyle.palette || {}).map(([slot, color]) => [slot, safeColor(color, "#ffffff")]).slice(0, 16))),
      decorationDensity: clamp(scene.coreStyle.decorationDensity ?? 1, 0, 4)
    }) : null,
    decorationSets: Object.freeze([...(scene.decorationSets || [])].slice(0, 64)),
    animations: Object.freeze([...(scene.animations || [])].slice(0, 64)),
    particleEmitters: Object.freeze([...(scene.particleEmitters || [])].slice(0, 32)),
    foreground: scene.foreground ? Object.freeze({
      asset: String(scene.foreground.asset || ""),
      opacity: clamp(scene.foreground.opacity ?? 1),
      actorOpacity: Math.min(VISUAL_SAFETY_LIMITS.foregroundActorOpacity, clamp(scene.foreground.actorOpacity ?? VISUAL_SAFETY_LIMITS.foregroundActorOpacity))
    }) : null,
    lighting: Object.freeze({
      ambientColor: safeColor(scene.lighting?.ambientColor, "#ffffff"),
      ambientIntensity: Math.max(VISUAL_SAFETY_LIMITS.minimumAmbientIntensity, clamp(scene.lighting?.ambientIntensity ?? 1) + darknessLift),
      lights: Object.freeze((scene.lighting?.lights || []).slice(0, 256).map(light => Object.freeze({
        ...light,
        radius: clamp(light.radius, 0, 16),
        intensity: clamp(light.intensity) * glowScale,
        flicker: clamp(light.flicker, 0, .15) * flashScale,
        color: safeColor(light.color, "#ffffff")
      })))
    }),
    fog: scene.fog ? Object.freeze({ ...scene.fog, color: safeColor(scene.fog.color), opacity: fogOpacity, speed: clamp(scene.fog.speed, -1, 1), scale: clamp(scene.fog.scale ?? 1, .01, 16) }) : null,
    colorGrading: Object.freeze((scene.colorGrading || []).map(raw => normalizeEffect(raw, settings)).filter(Boolean).slice(0, 8)),
    screenOverlay: scene.screenOverlay ? Object.freeze({ ...scene.screenOverlay, color: safeColor(scene.screenOverlay.color), opacity: overlayOpacity }) : null,
    audioScene: scene.audioScene || null,
    bgm: scene.bgm || null,
    budgets: Object.freeze({
      particles: particleBudget({ touch: Boolean(device.touch), lowEffects: Boolean(settings.lowEffects), density: settings.environmentDensity || "medium" }),
      emitters: 32,
      visiblePropEmitters: 64
    }),
    layers: VISUAL_LAYER_ORDER
  });
}

export function foregroundOpacity(plan, distanceToActor) {
  if (!plan?.foreground) return 0;
  const distance = Math.max(0, Number(distanceToActor) || 0);
  if (distance >= 1.25) return plan.foreground.opacity;
  const amount = distance / 1.25;
  return plan.foreground.actorOpacity + (plan.foreground.opacity - plan.foreground.actorOpacity) * amount;
}
