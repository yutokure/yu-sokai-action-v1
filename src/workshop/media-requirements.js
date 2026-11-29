import { qualifyMod3Reference } from "../mods3/pack-identity.js";
import { mod3MediaReferenceState } from "../mods3/resource-registry.js";
import { describeMaterialSetMedia, mediaRectangleFits } from "../visual3/material-set-media.js";

export function workshopMediaRequirements(runtime, row, library, legacySceneId) {
  const media = [];
  const active = new Set();
  const checked = new Set();
  let substitute = false;

  function add(owner, path, kind = "image", details = {}) {
    if (!path) return;
    const pack = runtime?.packForResource(owner);
    if (!pack?.assetRegistry || pack.assetRegistry.disposed) throw new Error(`Asset owner unavailable: ${owner.packId}/${path}`);
    media.push({ pack, path, kind, ...details });
  }

  function checkReferences(resource) {
    const resolution = mod3MediaReferenceState(resource);
    if (!resolution) return;
    if (resolution.error) throw new Error(resolution.error);
    if (resolution.substitute || resolution.omitted) substitute = true;
  }

  function visitReference(type, reference, owner) {
    if (!reference) return;
    const id = qualifyMod3Reference(reference, owner.packId);
    const target = runtime?.resource(type, id);
    if (!target) throw new Error(`Unresolved ${type} reference: ${id}`);
    visit(type, target);
  }

  function visitMember(type, entry, owner) {
    checkReferences(entry);
    if (entry.proceduralAsset && !library.asset(entry.proceduralAsset, { required: false })) {
      throw new Error(`Unknown procedural asset: ${entry.proceduralAsset}`);
    }
    if (entry.sprite) add(owner, entry.sprite.asset, "image", { sprite: entry.sprite });
    if (type === "objectSet" || type === "decorationSet") {
      visitReference("animation", entry.animation, owner);
      visitReference("particleEmitter", entry.particleEmitter, owner);
    }
  }

  function visit(type, owner, member = null) {
    const key = `${type}/${owner.id}/${member?.id ?? ""}`;
    if (active.has(key)) throw new Error(`Cyclic resource reference: ${key}`);
    if (checked.has(key)) return;
    active.add(key);
    if (type !== "materialSet") checkReferences(owner);
    switch (type) {
      case "materialSet": {
        const materials = member ? [member] : [...(owner.floors || []), ...(owner.walls || [])];
        for (const material of materials) visitMember(type, material, owner);
        const plan = describeMaterialSetMedia(runtime, owner, member);
        substitute ||= plan.kind === "substitute" || plan.substitute === true;
        for (const { page, rectangles } of plan.pages) add(plan.atlas, page.asset, "image", { rectangles });
        break;
      }
      case "visualScene":
        for (const background of owner.backgrounds || []) add(owner, background.asset);
        for (const layer of [owner.foreground, owner.fog, owner.screenOverlay]) add(owner, layer?.asset);
        visitReference("materialSet", owner.materialSet, owner);
        visitReference("audioScene", owner.audioScene, owner);
        add(owner, owner.bgm?.asset, "audio");
        for (const [type, refs] of [
          ["decorationSet", owner.decorationSets], ["surfaceTreatmentSet", owner.surfaceTreatmentSets],
          ["animation", owner.animations], ["particleEmitter", owner.particleEmitters]
        ]) for (const ref of refs || []) visitReference(type, ref, owner);
        break;
      case "objectSet":
      case "decorationSet":
      case "surfaceTreatmentSet":
        for (const entry of member ? [member] : owner.entries || []) visitMember(type, entry, owner);
        break;
      case "animation":
        add(owner, owner.sprite?.asset, "image", { sprite: owner.sprite, animation: owner });
        visitReference("particleEmitter", owner.particleEmitter, owner);
        break;
      case "particleEmitter":
        add(owner, owner.texture);
        break;
      case "audioScene":
        for (const sound of [owner.bgm, ...(owner.ambientLoops || []), ...(owner.biomeLoops || []),
          ...(owner.intermittent || []), ...(owner.positional || [])]) add(owner, sound?.asset, "audio");
        break;
      case "audioAsset":
        add(owner, owner.asset, "audio");
        break;
      case "palette":
        // Opening a palette does not use its members' media. Members become
        // visible candidates and are verified through the same entry point.
        visitReference("palette", owner.fallback, owner);
        break;
    }
    active.delete(key);
    checked.add(key);
  }

  const { type } = row.ref;
  if (legacySceneId) {
    const scene = runtime?.resource("visualScene", legacySceneId) || library.resources.scenes.find(row => row.id === legacySceneId);
    if (!scene) throw new Error(`Unknown legacy visual scene: ${legacySceneId}`);
    visit("visualScene", scene);
  } else if (row.owner.resourceType === type) {
    visit(type, row.owner, row.definition === row.owner ? null : row.definition);
  }
  return { media, substitute };
}

export function checkWorkshopImage(requirement, image) {
  const width = image?.naturalWidth ?? image?.width;
  const height = image?.naturalHeight ?? image?.height;
  const { sprite, animation, rectangles = [] } = requirement;
  if (!(width > 0 && height > 0) || !rectangles.every(rectangle => mediaRectangleFits(rectangle, image))) return false;
  if (!sprite) return true;
  const count = animation?.frameCount || animation?.frames?.length || 0;
  const frames = new Set([sprite.frame || 0, ...Array.from({ length: count }, (_, index) => index)]);
  const columns = Math.max(1, Math.floor(width / sprite.frameWidth));
  return [...frames].every(index => mediaRectangleFits(animation?.frames?.[index] || {
    x: index % columns * sprite.frameWidth,
    y: Math.floor(index / columns) * sprite.frameHeight,
    width: sprite.frameWidth,
    height: sprite.frameHeight
  }, image));
}
