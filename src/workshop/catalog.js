import "../localization/ja-workshop-scene.js";
import { applicationLocalization, t } from "../localization/index.js";
import { legacyThemeLabel } from "../localization/ja-legacy-appearance.js";
import { officialWorkshopAuthoredLabel, officialWorkshopIdLabel } from "../localization/official-mod-display.js";
import { workshopAuthoredLabel, workshopStockLabel } from "../localization/workshop-catalog-labels.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { normalizeAppearance } from "../core-visuals/appearance.js";
import { normalizeBinding } from "../core-visuals/bindings.js";
import { LEGACY_VISUAL_PROFILES } from "../legacy-visual-registry.js";
import { modDisplayTranslation } from "../mods3/display-translations.js";
import { qualifyMod3Reference } from "../mods3/pack-identity.js";
import { SEMANTIC_USAGE } from "../mods3/semantic-vocabulary.js";
import { legacyProfileSceneCatalog } from "../visual3/legacy-adapter.js";
import { matchesPropParticleEmitter, particleEmitterHasVisibleOutput } from "../visual3/environment-particles.js";
import { atlasMediaKey } from "../visual3/resource-resolver.js";
import { BUILTIN_STANDARD_TILES } from "../visual3/standard-tiles.js";
import { VISUAL_THEMES } from "../visuals.js";
import { workshopMediaRequirements } from "./media-requirements.js";

const SOURCE_LABELS = {
  core: "workshop-scene.catalog.source-core",
  "yu-standard-tiles": "workshop-scene.catalog.source-standard",
  legacy: "workshop-scene.catalog.source-legacy"
};

const RESOURCE_CATEGORIES = Object.freeze({
  materialSet: "terrain", objectSet: "object", decorationSet: "decoration", surfaceTreatmentSet: "paint",
  visualScene: "theme", palette: "palette", animation: "decoration", particleEmitter: "particles",
  audioScene: "audio", audioAsset: "audio"
});
const AUDIO_PROPERTIES = Object.freeze({ bgm: "bgmAsset", ambient: "ambientAsset", intermittent: "intermittentAsset" });
const SCENE_PROPERTIES = Object.freeze({
  visualScene: "visualScene", legacyTheme: "legacyTheme", legacyProfile: "visualScene", palette: "palette",
  particleEmitter: "particleEmitter", audioScene: "audioScene"
});
const LEGACY_PROFILE_SCENES = legacyProfileSceneCatalog();
const BUILTIN_VISUALS = new Map([
  [BUILTIN_STANDARD_TILES.materialSet.id, BUILTIN_STANDARD_TILES.materialSet],
  [BUILTIN_STANDARD_TILES.visualScene.id, BUILTIN_STANDARD_TILES.visualScene]
]);
const SCENE_SET_CATEGORIES = Object.freeze({ "scene-paint": "surfaceTreatmentSet", "scene-decorations": "decorationSet" });
const SCENE_SET_PROPERTIES = Object.freeze({ surfaceTreatmentSet: "surfaceTreatmentSet", decorationSet: "decorationSet" });

function canUseSceneSet(definition) {
  return Object.hasOwn(SCENE_SET_PROPERTIES, definition.resourceType)
    && (definition.resourceType !== "decorationSet" || definition.packId !== "core");
}
const identifier = /^[A-Za-z0-9_.-]+(?::[A-Za-z0-9_.-]+)?$/;

function refKey(ref) {
  return [ref.type, ref.id, ref.member, ref.kind].filter(value => value !== undefined).join("/");
}

function readReference(ref) {
  if (typeof ref === "string") {
    const parts = ref.split("/");
    if (parts.length < 2 || parts.length > 4) throw new Error(t("workshop-scene.catalog.invalid-reference"));
    const [type, id, member, kind] = parts;
    ref = { type, id, ...(member !== undefined ? { member } : {}), ...(kind !== undefined ? { kind } : {}) };
  }
  if (!ref || typeof ref.type !== "string" || typeof ref.id !== "string" || !identifier.test(ref.id)
      || (ref.member !== undefined && (typeof ref.member !== "string" || !identifier.test(ref.member)))
      || (ref.type === "materialSet" ? !["floor", "wall"].includes(ref.kind) : ref.kind !== undefined)) {
    throw new Error(t("workshop-scene.catalog.invalid-reference"));
  }
  return Object.freeze({ type: ref.type, id: ref.id,
    ...(ref.member === undefined ? {} : { member: ref.member }), ...(ref.kind === undefined ? {} : { kind: ref.kind }) });
}

function rowLabel(definition) {
  return definition.displayName || definition.name || (definition.localId || definition.id).replaceAll("-", " ");
}

function objectFootprint(raw, fallback) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return fallback ?? null;
  const { width, height } = raw;
  return Object.freeze(Array.from({ length: width * height }, (_, index) =>
    Object.freeze([index % width, Math.floor(index / width)])));
}

function rowFor(ref, definition, { kind, pack = null, parent = definition, theme = null, procedural = null, color = null,
  displayLabel = null } = {}) {
  const realm = definition.realm || parent.realm || theme || procedural?.themeFallbackFamily || null;
  const source = parent.packId || (ref.type.startsWith("legacy") ? "legacy" : "core");
  const tags = [...new Set([...(parent.tags || []), ...(definition.semanticTags || []), ...(definition.semanticRoles || []),
    ...(definition.traits || []), ...(procedural?.semanticTags || [])])];
  const footprint = objectFootprint(definition.footprint, procedural?.footprint);
  return Object.freeze({
    key: refKey(ref), ref: Object.freeze(ref), kind, category: kind,
    get label() { return displayLabel ? displayLabel(definition) : rowLabel(definition); },
    description: definition.description || parent.description || "",
    source,
    get sourceLabel() {
      const key = Object.hasOwn(SOURCE_LABELS, source) ? SOURCE_LABELS[source] : null;
      return modDisplayTranslation(pack, "pack.name") || pack?.manifest?.name || (key ? t(key) : source);
    },
    realm, tags: Object.freeze(tags), group: definition.visualFamily || definition.connectGroup || definition.category
      || procedural?.visualFamily || procedural?.materialFamily || parent.name || kind,
    color: color || definition.representativeColor || definition.color || definition.tint || definition.backgrounds?.[0]?.color || null,
    visualAsset: procedural?.id ?? null,
    variantCount: procedural?.variantCount ?? (definition.variations?.length || 1),
    paletteSlots: procedural?.paletteSlots ?? [],
    footprint,
    states: procedural?.supportedStates ?? [],
    motion: procedural?.motion ?? null,
    attachmentSlots: procedural?.attachmentSlots ?? [],
    allowedLayers: definition.allowedLayers ?? procedural?.allowedLayers ?? [],
    definition, owner: parent
  });
}

function packedDefinition(runtime, builtins, type, id, context) {
  const definition = runtime?.resource(type, id) || builtins.get(id);
  if (!definition || definition.resourceType !== type || definition.id !== id) return null;
  const owner = runtime?.packById(definition.packId);
  const localId = definition.localId || definition.id.split(":").at(-1);
  const builtin = builtins.get(id) === definition;
  if (!builtin && (!owner || !(owner.manifest.exports?.[type] || []).includes(localId))) return null;
  if (context.ownerPackId && definition.packId !== "core") {
    const requestor = runtime.packById(context.ownerPackId);
    if (!owner) return null;
    const policy = requestor.manifest.usePolicy || "allow-list";
    if (requestor.id !== owner.id && policy !== "all-enabled") {
      const dependency = policy === "self-only" ? null : requestor.manifest.imports?.find(candidate => candidate.pack === owner.id);
      if (!dependency || (policy === "allow-list" && !dependency.allow?.includes(`${type}:${localId}`))) return null;
    }
  }
  if (context.usage && definition.usage?.[context.usage] !== true) return null;
  if (context.realm && definition.reuseScope === "realm-local" && context.realm !== definition.realm) return null;
  if ((context.realm || context.shareGroup) && definition.reuseScope === "thematic-shared"
      && context.realm !== definition.realm && context.shareGroup !== definition.shareGroup) return null;
  return { definition, pack: owner };
}

function memberRows(type, definition) {
  if (type === "materialSet") return [
    ...(definition.floors || []).map(item => ["floor", item]),
    ...(definition.walls || []).map(item => ["wall", item])
  ];
  if (["objectSet", "decorationSet", "surfaceTreatmentSet"].includes(type)) {
    return (definition.entries || []).map(item => [RESOURCE_CATEGORIES[type], item]);
  }
  if (type === "audioAsset" && definition.category === "positional") return [["sound", definition]];
  return [[RESOURCE_CATEGORIES[type], definition]];
}

function proceduralFor(library, id) {
  return id ? library.asset(id, { required: false }) : null;
}

function packedRow(library, type, packed, kind, item) {
  const { definition, pack } = packed;
  const ref = { type, id: definition.id };
  if (item !== definition) ref.member = item.id;
  if (type === "materialSet") ref.kind = kind;
  const reference = refKey(ref);
  const displayLocaleKey = item === definition ? `${type}.${definition.localId || definition.id.split(":").at(-1)}.name` : null;
  const standardBuiltin = !pack && BUILTIN_VISUALS.get(definition.id) === definition;
  let displayLabel = null;
  if (pack || standardBuiltin) {
    displayLabel = current => {
      const supplied = displayLocaleKey && modDisplayTranslation(pack, displayLocaleKey);
      if (supplied) return supplied;
      const original = rowLabel(current);
      const locale = applicationLocalization.locale;
      if (current.displayName || current.name) {
        if (standardBuiltin) return workshopAuthoredLabel(reference, original, locale) ?? original;
        return officialWorkshopAuthoredLabel(pack, reference, original, locale) ?? original;
      }
      return officialWorkshopIdLabel(pack, original, locale) ?? original;
    };
  } else if (library === CORE_VISUAL_LIBRARY && definition.packId === "core") {
    displayLabel = stockDisplayLabel(ref);
  }
  return rowFor(ref, item, { kind, pack, parent: definition, procedural: proceduralFor(library, item.proceduralAsset), displayLabel });
}

function stockDisplayLabel(ref) {
  const reference = refKey(ref);
  return definition => {
    const original = rowLabel(definition);
    return workshopStockLabel(reference, original, applicationLocalization.locale) ?? original;
  };
}

function legacyThemeRow(theme) {
  return rowFor({ type: "legacyTheme", id: theme.id }, theme,
    { kind: "theme", theme: theme.id, color: theme.void, displayLabel: legacyThemeLabel });
}

function legacyProfileRow(library, id) {
  const legacy = LEGACY_VISUAL_PROFILES[id];
  const scene = library.resources.scenes.find(candidate => candidate.id === LEGACY_PROFILE_SCENES[id]);
  if (!legacy || !scene) return null;
  const ref = { type: "legacyProfile", id };
  return rowFor(ref, { ...legacy, id, name: scene.name }, {
    kind: "theme", theme: legacy.baseThemeId, color: scene.backgrounds?.[0]?.color,
    displayLabel: library === CORE_VISUAL_LIBRARY ? stockDisplayLabel(ref) : null
  });
}

function coreRow(library, asset) {
  const color = library.appearance(asset.id, {}).palette;
  const ref = { type: "proceduralAsset", id: asset.id };
  return rowFor(ref, asset, {
    kind: asset.kind, procedural: asset, color: color.base || color.body || color.leaf,
    displayLabel: library === CORE_VISUAL_LIBRARY ? stockDisplayLabel(ref) : null
  });
}

/** Read-through view of the active Registry. Every direct reference uses its published resource's owner. */
export function createWorkshopCatalog(runtime, options = {}) {
  const library = runtime?.coreVisualLibrary || CORE_VISUAL_LIBRARY;
  const builtins = new Map([...BUILTIN_VISUALS, ...Object.values(library.resources).flat()
    .filter(resource => resource.resourceType).map(resource => [resource.id, resource])]);
  const context = Object.freeze({ ownerPackId: options.ownerPackId ?? null, realm: options.realm,
    shareGroup: options.shareGroup, usage: options.usage });
  if (context.usage && !SEMANTIC_USAGE.includes(context.usage)) throw new Error(t("workshop-scene.catalog.invalid-usage"));
  const inventoryCache = new Map();
  let inventoryGeneration = runtime?.loadGeneration;
  let inventoryLocale = applicationLocalization.locale;

  const verifyOwner = () => {
    if (context.ownerPackId !== null && !runtime?.packById(context.ownerPackId)) throw new Error(t("workshop-scene.catalog.inactive-owner"));
  };

  function resolve(raw) {
    verifyOwner();
    const ref = readReference(raw);
    if (ref.member === undefined && ref.type === "proceduralAsset") {
      const asset = proceduralFor(library, ref.id);
      if (asset) return coreRow(library, asset);
    }
    if (ref.member === undefined && ref.type === "legacyTheme") {
      const theme = VISUAL_THEMES.find(candidate => candidate.id === ref.id);
      if (theme) return legacyThemeRow(theme);
    }
    if (ref.member === undefined && ref.type === "legacyProfile") {
      const row = legacyProfileRow(library, ref.id);
      if (row) return row;
    }
    if (Object.hasOwn(RESOURCE_CATEGORIES, ref.type)) {
      const packed = packedDefinition(runtime, builtins, ref.type, ref.id, context);
      if (packed) {
        const member = memberRows(ref.type, packed.definition).find(([kind, item]) => (ref.kind === undefined || ref.kind === kind)
          && (item === packed.definition ? ref.member === undefined : item.id === ref.member));
        if (member) return packedRow(library, ref.type, packed, ...member);
        if (ref.member === undefined && canUseSceneSet(packed.definition)) {
          return packedRow(library, ref.type, packed, "scene", packed.definition);
        }
      }
    }
    throw new Error(t("workshop-scene.catalog.reference-unavailable"));
  }

  function inventory(category) {
    const locale = applicationLocalization.locale;
    if (inventoryGeneration !== runtime?.loadGeneration || inventoryLocale !== locale) {
      inventoryGeneration = runtime?.loadGeneration;
      inventoryLocale = locale;
      inventoryCache.clear();
    }
    if (inventoryCache.has(category)) return inventoryCache.get(category);
    const rows = [];
    if (!category || ["terrain", "floor", "wall", "object", "decoration"].includes(category)) {
      const assets = category === "terrain" ? [...library.list("floor"), ...library.list("wall")] : library.list(category || null);
      for (const asset of assets) rows.push(coreRow(library, asset));
    }
    if (!category || category === "theme") {
      for (const theme of VISUAL_THEMES) rows.push(legacyThemeRow(theme));
      for (const id of Object.keys(LEGACY_VISUAL_PROFILES)) {
        const row = legacyProfileRow(library, id);
        if (row) rows.push(row);
      }
    }
    const sceneSetType = SCENE_SET_CATEGORIES[category];
    for (const [type, group] of Object.entries(RESOURCE_CATEGORIES)) {
      if (category && category !== group && sceneSetType !== type && !(category === "sound" && type === "audioAsset")
          && !(category === "local-particles" && type === "particleEmitter") && !(group === "terrain" && ["floor", "wall"].includes(category))) continue;
      const resources = runtime?.resourcesOfType(type)?.keys()
        ?? [...builtins].filter(([, definition]) => definition.resourceType === type).map(([id]) => id);
      for (const id of resources) {
        const packed = packedDefinition(runtime, builtins, type, id, context);
        if (!packed) continue;
        if (type === "particleEmitter" && (category === "particles" && packed.definition.space === "prop"
            || category === "local-particles" && (packed.definition.space !== "prop" || !particleEmitterHasVisibleOutput(packed.definition)))) continue;
        if (sceneSetType === type) {
          if (canUseSceneSet(packed.definition)) rows.push(packedRow(library, type, packed, "scene", packed.definition));
          continue;
        }
        if (packed.definition.packId === "core" && ["materialSet", "objectSet", "decorationSet"].includes(type)) continue;
        for (const [kind, item] of memberRows(type, packed.definition)) {
          if (category === "audio" && kind === "sound") continue;
          if (!category || category === kind || category === group || category === "local-particles") {
            rows.push(packedRow(library, type, packed, kind, item));
          }
        }
      }
    }
    const collator = new Intl.Collator(locale);
    rows.sort((left, right) => collator.compare(left.label, right.label));
    inventoryCache.set(category, rows);
    return rows;
  }

  function paletteMembers(raw) {
    const root = resolve(raw);
    if (root.ref.type !== "palette") throw new Error(t("workshop-scene.catalog.select-palette"));
    const refs = new Map();
    const visited = new Set();
    let current = root.definition;
    const slots = new Set();
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      for (const [slot, members] of Object.entries(current.slots || {})) {
        if (slots.has(slot)) continue;
        slots.add(slot);
        for (const member of members) {
          const id = qualifyMod3Reference(member.resource, current.packId);
          const type = member.type;
          if (member.member === undefined && ["materialSet", "objectSet", "decorationSet", "surfaceTreatmentSet"].includes(type)) {
            const published = packedDefinition(runtime, builtins, type, id, context);
            if (!published) continue;
            for (const [kind, entry] of memberRows(type, published.definition)) {
              const row = packedRow(library, type, published, kind, entry);
              refs.set(row.key, row);
            }
            continue;
          }
          const kinds = type === "materialSet" ? ["floor", "wall"] : [undefined];
          for (const kind of kinds) {
            try {
              const row = resolve({ type, id, member: member.member, kind });
              if (row.ref.type !== "palette") refs.set(row.key, row);
            } catch { /* Pack palettes can have private or creation-only entries. */ }
          }
        }
      }
      current = current.fallback && runtime?.resource("palette", qualifyMod3Reference(current.fallback, current.packId));
    }
    return refs;
  }

  function list({ category = "", query = "", realm = "", source = "", recent = [], favorites = [], collection = "", palette = null } = {}) {
    verifyOwner();
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const order = new Map((collection === "recent" ? recent : favorites).map((key, index) => [key, index]));
    const assets = palette ? [...paletteMembers(palette).values()] : inventory(category);
    const rows = assets.filter(row => {
      if ((source && row.source !== source) || (realm && row.realm !== realm) || (collection && !order.has(row.key))) return false;
      if (!terms.length) return true;
      const search = [row.label, rowLabel(row.definition), row.group, row.sourceLabel, row.realm, ...row.tags].join(" ").toLowerCase();
      return terms.every(term => search.includes(term));
    });
    return collection ? rows.sort((left, right) => order.get(left.key) - order.get(right.key)) : rows;
  }

  function placement(ref, { appearance = {}, collision = undefined, localEffect = false } = {}) {
    const row = resolve(ref);
    if (localEffect && row.ref.type === "particleEmitter" && row.definition.space === "prop") {
      if (!particleEmitterHasVisibleOutput(row.definition)) throw new Error(t("workshop-scene.catalog.particle-placement"));
      return { kind: "decoration", entity: { kind: "decoration", assetRef: row.ref, freePlacement: true } };
    }
    if (["floor", "wall"].includes(row.kind)) {
      const fields = row.ref.type === "materialSet"
        ? { materialSet: row.ref.id, material: row.ref.member, appearance }
        : { asset: row.visualAsset, appearance };
      return { kind: row.kind, binding: normalizeBinding(row.kind, fields, { library }) };
    }
    if (["object", "decoration"].includes(row.kind)) {
      const objectCollision = collision ?? (row.definition.blocking === true || row.definition.recommendedCollision === "blocking" ? "blocking" : "passable");
      if (row.kind === "object" && !["blocking", "passable"].includes(objectCollision)) throw new Error(t("workshop-scene.catalog.invalid-collision"));
      return { kind: row.kind, entity: {
        kind: row.kind, assetRef: row.ref,
        ...(row.visualAsset ? { asset: row.visualAsset, appearance: normalizeAppearance(library.asset(row.visualAsset), appearance) } : {}),
        ...(row.kind === "object" ? {
          collision: objectCollision, ...(!row.visualAsset ? { footprint: row.footprint ?? [[0, 0]] } : {})
        } : {}),
        ...(row.definition.renderLayer ? { renderLayer: row.definition.renderLayer } : {})
      } };
    }
    if (row.kind === "sound") return { kind: "sound", entity: {
      kind: "sound", assetRef: row.ref, range: 8, volume: row.definition.volume ?? 1
    } };
    if (row.kind === "paint") return { kind: "paint", assetRef: row.ref, treatment: row.definition, target: row.owner.target };
    return { kind: "scene", property: SCENE_SET_PROPERTIES[row.ref.type] ?? SCENE_PROPERTIES[row.ref.type] ?? AUDIO_PROPERTIES[row.definition.category],
      value: row.ref.type === "legacyProfile" ? LEGACY_PROFILE_SCENES[row.ref.id] : row.ref.id, assetRef: row.ref };
  }

  function dependencies(references) {
    const packs = new Map();
    for (const reference of references) {
      const { owner } = resolve(reference);
      const pack = runtime?.packById(owner.packId);
      if (pack) packs.set(pack.id, { packId: pack.id, version: pack.version, integrity: pack.integrity });
    }
    return [...packs.values()].sort((left, right) => left.packId.localeCompare(right.packId));
  }

  function verifyDependencies(pins) {
    if (!Array.isArray(pins)) throw new Error(t("workshop-scene.catalog.invalid-pins"));
    const seen = new Set();
    for (const pin of pins) {
      const pack = pin && runtime?.packById(pin.packId);
      if (!pack || seen.has(pack.id) || typeof pin.version !== "string" || typeof pin.integrity !== "string"
          || pack.version !== pin.version || pack.integrity !== pin.integrity) {
        throw new Error(t("workshop-scene.catalog.pin-unavailable"));
      }
      seen.add(pack.id);
    }
  }

  function linkedAnimation(row) {
    return row.ref.type === "animation" ? row.definition
      : runtime?.resource("animation", qualifyMod3Reference(row.definition.animation, row.owner.packId));
  }

  function propIdentity(row) {
    return { prop: row.definition.localId ?? row.definition.id,
      propId: qualifyMod3Reference(row.definition.id, row.owner.packId) || row.definition.id };
  }

  function particleTargetNames(emitter) {
    if (!emitter.props?.length) return [];
    const props = [...inventory("object"), ...inventory("decoration")];
    return [...new Set(props.filter(row => (row.visualAsset || row.definition.sprite)
      && matchesPropParticleEmitter(emitter, propIdentity(row))).map(row => row.label))];
  }

  function effectsFor(row) {
    if (row.ref.type === "particleEmitter") {
      return { light: null, emitters: row.definition.space === "prop" && particleEmitterHasVisibleOutput(row.definition) ? [row.definition] : [],
        prop: row.definition.localId ?? row.ref.id, propId: row.ref.id };
    }
    const animation = linkedAnimation(row);
    const light = animation?.light ?? row.definition.light ?? null;
    const emitters = new Map();
    const identity = propIdentity(row);
    for (const [resource, owner] of [[row.definition, row.owner], [animation, animation]]) {
      if (!resource?.particleEmitter) continue;
      const id = qualifyMod3Reference(resource.particleEmitter, owner.packId);
      const emitter = runtime?.resource("particleEmitter", id);
      // An effect placed on a decoration uses the existing positional prop
      // route. World/screen emitters keep their scene-wide authoring scope.
      if (emitter?.space === "prop" && particleEmitterHasVisibleOutput(emitter) && matchesPropParticleEmitter(emitter, identity)) {
        emitters.set(id, emitter);
      }
    }
    return {
      light, emitters: [...emitters.values()], ...identity
    };
  }

  function mediaFor(row) {
    const animation = linkedAnimation(row);
    const sprite = animation?.sprite ?? row.definition.sprite;
    if (sprite) {
      return { owner: animation ?? row.owner, sprite, path: sprite.asset, animation };
    }
    if (row.ref.type === "audioAsset") return { owner: row.owner, path: row.definition.asset };
    if (row.ref.type === "particleEmitter" && row.definition.texture) return { owner: row.owner, path: row.definition.texture };
    if (row.ref.type === "visualScene") {
      const background = row.definition.backgrounds?.find(layer => layer.type === "image");
      return background ? { owner: row.owner, path: background.asset } : null;
    }
    if (row.ref.type === "materialSet") {
      const tile = row.definition.tile || row.definition.variations?.[0] || Object.values(row.definition.autotile || {})[0];
      const atlas = runtime?.resource("imageAtlas", qualifyMod3Reference(row.owner.atlas, row.owner.packId));
      const page = atlas?.pages?.find(page => atlasMediaKey(page) === atlasMediaKey(tile?.page));
      if (page) return { owner: atlas, tile, path: page.asset };
    }
    return null;
  }

  function drawThumbnail(canvas, ref, { x = 0, y = 0, size = 40, imageFor = null } = {}) {
    const row = resolve(ref);
    canvas.save();
    try {
      if (row.visualAsset) {
        library.canvas(canvas, row.visualAsset, { x, y, size, accessibility: { reduceMotion: true } });
        return true;
      }
      const media = imageFor && mediaFor(row);
      const image = media && imageFor(media.owner, media.path);
      if (image) {
        const sprite = media.sprite;
        const animationFrame = media.animation?.frames?.[0];
        const width = animationFrame?.width ?? sprite?.frameWidth ?? media.tile?.width ?? image.naturalWidth;
        const height = animationFrame?.height ?? sprite?.frameHeight ?? media.tile?.height ?? image.naturalHeight;
        if (width > 0 && height > 0) {
          const columns = Math.max(1, Math.floor(image.naturalWidth / width));
          const frame = sprite?.frame ?? 0;
          const left = animationFrame?.x ?? media.tile?.x ?? frame % columns * width;
          const top = animationFrame?.y ?? media.tile?.y ?? Math.floor(frame / columns) * height;
          const factor = size / Math.max(width, height);
          canvas.drawImage(image, left, top, width, height, x + (size - width * factor) / 2,
            y + (size - height * factor) / 2, width * factor, height * factor);
          return true;
        }
      }
      if (!row.color) return false;
      canvas.fillStyle = row.color;
      canvas.fillRect(x, y, size, size);
      return true;
    } finally {
      canvas.restore();
    }
  }

  return Object.freeze({ list, resolve, placement, dependencies, verifyDependencies, particleTargetNames,
    effects: ref => effectsFor(resolve(ref)), media: ref => mediaFor(resolve(ref)),
    requirements: ref => {
      const row = resolve(ref);
      return workshopMediaRequirements(runtime, row, library, row.ref.type === "legacyProfile" ? LEGACY_PROFILE_SCENES[row.ref.id] : null);
    }, drawThumbnail });
}
