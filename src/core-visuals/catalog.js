import { CORE_VISUAL_CATALOG, CORE_VISUAL_CATALOG_SHA256 } from "./catalog.generated.js";
import { resolveAppearance } from "./appearance.js";
import { geometryFingerprint, renderCanvasGeometry, renderSvgPreview, validateGeometryRecipe } from "./geometry.js";
import { themePolicyFor, visualMetadataForAsset } from "./theme-policy.js";
import { validatePaletteContract } from './palette-contract.js';

const EXPECTED = Object.freeze({ floor: 96, wall: 64, object: 192, decoration: 258 });

export function validateCoreVisualCatalog(source = CORE_VISUAL_CATALOG) {
  const errors = [];
  const ids = new Set();
  const recipes = new Set();
  const counts = { floor: 0, wall: 0, object: 0, decoration: 0 };
  for (const asset of source.assets || []) {
    errors.push(...validatePaletteContract(asset));
    if (!/^core:(?:floor|wall|obstacle|decor)-[a-z0-9-]+$/.test(asset.id)) errors.push(`${asset.id || "<missing>"}: invalid stable ID`);
    if (ids.has(asset.id)) errors.push(`${asset.id}: duplicate ID`); else ids.add(asset.id);
    if (!(asset.kind in counts)) errors.push(`${asset.id}: invalid kind`); else counts[asset.kind] += 1;
    if (!Array.isArray(asset.semanticTags) || !asset.semanticTags.length) errors.push(`${asset.id}: semantic tags missing`);
    if (!Array.isArray(asset.paletteSlots) || !asset.paletteSlots.length || asset.paletteSlots.length > 16) errors.push(`${asset.id}: palette slots invalid`);
    if (!Array.isArray(asset.supportedStates) || !asset.supportedStates.includes("normal")) errors.push(`${asset.id}: normal state missing`);
    if (!Number.isInteger(asset.variantCount) || asset.variantCount < 1 || asset.variantCount > 16) errors.push(`${asset.id}: variant count invalid`);
    if (asset.kind === "object") {
      if (!Array.isArray(asset.footprint) || !asset.footprint.length || asset.footprint.some(([x, y]) => x < 0 || y < 0 || x > 2 || y > 2)) errors.push(`${asset.id}: footprint invalid`);
      if (!Array.isArray(asset.attachmentSlots) || asset.attachmentSlots.length > 4) errors.push(`${asset.id}: attachment slots invalid`);
    }
    try { validateGeometryRecipe(asset.geometryRecipe, `${asset.id}.geometryRecipe`, 0, asset.kind); } catch (error) { errors.push(error.message); }
    const recipe = JSON.stringify(asset.geometryRecipe);
    if (recipes.has(recipe)) errors.push(`${asset.id}: neutral geometry recipe duplicates another asset`); else recipes.add(recipe);
    if (/(?:\.png|\.jpe?g|\.webp|\.avif|<svg|<text|javascript:|https?:)/i.test(JSON.stringify(asset))) errors.push(`${asset.id}: external, raster, text, or executable reference found`);
  }
  for (const [kind, expected] of Object.entries(EXPECTED)) if (counts[kind] !== expected) errors.push(`${kind}: expected ${expected}, received ${counts[kind]}`);
  if ((source.assets || []).length !== 610) errors.push(`total: expected 610, received ${(source.assets || []).length}`);
  if ((source.themes || []).length !== 31) errors.push(`themes: expected 31, received ${(source.themes || []).length}`);
  if (new Set((source.themes || []).map(theme => theme.id)).size !== 31) errors.push("theme IDs are not unique");
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors), counts: Object.freeze({ ...counts, total: source.assets?.length || 0, themes: source.themes?.length || 0 }) });
}

function freezeResource(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) if (child && typeof child === 'object') freezeResource(child);
  }
  return Object.freeze(value);
}

function decorationResourceFields(asset) {
  const metadata = visualMetadataForAsset(asset);
  const renderLayer = metadata.placementRole === "accent/effect" || metadata.allowedLayers.includes("foreground")
    ? "upper-decoration"
    : "lower-decoration";
  return {
    renderLayer,
    visualFamily: metadata.visualFamily,
    placementRole: metadata.placementRole,
    salience: metadata.salience,
    allowedLayers: Object.freeze([...metadata.allowedLayers]),
    randomAmbientEligible: metadata.randomAmbientEligible,
    ambientPlacement: metadata.ambientPlacement,
    selectionWeight: metadata.selectionWeight,
    maximumPerCell: metadata.maximumPerCell
  };
}

export class CoreVisualLibrary {
  constructor(source = CORE_VISUAL_CATALOG) {
    const audit = validateCoreVisualCatalog(source);
    if (!audit.ok) throw new Error(audit.errors.join("\n"));
    this.source = source;
    this.sha256 = CORE_VISUAL_CATALOG_SHA256;
    this.version = source.catalog.version;
    this.assets = new Map(source.assets.map(asset => [asset.id, freezeResource(asset)]));
    this.themes = new Map(source.themes.map(theme => [theme.id, freezeResource(theme)]));
    this.themeAliases = new Map(Object.entries(source.themeAliases || {}));
    this.audit = audit;
    this.resources = this.createResources();
  }

  asset(id, { required = true } = {}) {
    const asset = this.assets.get(String(id));
    if (!asset && required) throw new Error(`unknown core procedural asset: ${id}`);
    return asset || null;
  }

  theme(id = "core:scene-geometry-neutral") {
    const requested = String(id);
    const resolved = this.themeAliases.get(requested) || this.themeAliases.get(requested.replace(/^core:scene-/, "")) || requested;
    return this.themes.get(resolved) || this.themes.get("core:scene-geometry-neutral");
  }

  list(kind = null) {
    return Object.freeze([...this.assets.values()].filter(asset => !kind || asset.kind === kind));
  }

  appearance(assetId, raw, context = {}) {
    return resolveAppearance(this.asset(assetId), raw, { ...context, theme: typeof context.theme === "string" ? this.theme(context.theme) : context.theme });
  }

  canvas(context, assetId, options = {}) {
    return renderCanvasGeometry(context, this.asset(assetId), { ...options, theme: typeof options.theme === "string" ? this.theme(options.theme) : options.theme });
  }

  svg(assetId, options = {}) {
    return renderSvgPreview(this.asset(assetId), { ...options, theme: typeof options.theme === "string" ? this.theme(options.theme) : options.theme });
  }

  fingerprint(assetId, options = {}) {
    return geometryFingerprint(this.asset(assetId), options);
  }

  createResources() {
    const materialSet = freezeResource({
      id: "core:common-materials",
      packId: "core",
      resourceType: "materialSet",
      localId: "common-materials",
      name: "Core Common Procedural Materials",
      floors: this.list("floor").map(asset => freezeResource({ id: asset.id.slice("core:floor-".length), proceduralAsset: asset.id, topology: asset.topology, connectGroup: asset.materialFamily, minimapRole: asset.minimapRole, semanticTags: asset.semanticTags })),
      walls: this.list("wall").map(asset => freezeResource({ id: asset.id.slice("core:wall-".length), proceduralAsset: asset.id, topology: asset.topology, connectGroup: asset.materialFamily, minimapRole: asset.minimapRole, semanticTags: asset.semanticTags }))
    });
    const objectSet = freezeResource({ id: "core:common-objects", localId: "common-objects", packId: "core", resourceType: "objectSet", name: "Core Common Procedural Objects", entries: this.list("object") });
    const decorationSet = freezeResource({ id: "core:common-decorations", localId: "common-decorations", packId: "core", resourceType: "decorationSet", name: "Core Common Procedural Decorations", entries: this.list("decoration").map(asset => freezeResource({ id: asset.id.slice("core:decor-".length), proceduralAsset: asset.id, ...decorationResourceFields(asset), semanticTags: asset.semanticTags })) });
    const themeResources = [...this.themes.values()].map(theme => {
      const candidates = theme.candidates?.decorations || [];
      const policy = themePolicyFor(theme);
      const entries = candidates.map((assetId, index) => {
        const asset = this.asset(assetId, { required: false });
        const localId = String(asset?.id || assetId).replace(/^core:decor-/, "");
        const metadata = asset ? decorationResourceFields(asset) : {
          renderLayer: "lower-decoration",
          visualFamily: "unknown",
          placementRole: "ambient-detail",
          salience: "low",
          allowedLayers: Object.freeze(["floor"]),
          randomAmbientEligible: false,
          ambientPlacement: null,
          selectionWeight: 0,
          maximumPerCell: 1
        };
        return freezeResource({
          id: /^[a-z0-9-]+$/.test(localId) ? localId : `candidate-${String(index + 1).padStart(2, "0")}`,
          proceduralAsset: asset?.id || assetId,
          ...metadata,
          ...(metadata.ambientPlacement ? { placement: metadata.ambientPlacement } : {}),
          semanticTags: asset?.semanticTags || []
        });
      });
      const themeDecorationSet = freezeResource({
        id: `core:decorations-${theme.id.slice("core:scene-".length)}`,
        localId: `decorations-${theme.id.slice("core:scene-".length)}`,
        packId: "core",
        resourceType: "decorationSet",
        name: `${theme.displayName} Theme Decorations`,
        selectionMode: "one-of",
        entries: Object.freeze(entries),
        placement: { mode: "random", density: policy.ambientDensity },
        filters: { semanticTags: [] },
        criticalCellExclusion: true
      });
      const treatmentSet = freezeResource({
        id: `core:treatments-${theme.id.slice("core:scene-".length)}`,
        localId: `treatments-${theme.id.slice("core:scene-".length)}`,
        packId: "core",
        resourceType: "surfaceTreatmentSet",
        name: `${theme.displayName} Surface Treatments`,
        target: "floor",
        entries: Object.freeze([
          { id: "theme-base-tint", semanticTags: ["terrain"], tint: theme.palette.secondary || theme.palette.accent, opacity: .08, blend: "multiply", placement: { mode: "random", density: .35 } },
          { id: "theme-accent-mark", semanticTags: ["path", "structure"], tint: theme.palette.accent, opacity: .12, blend: "source-over", placement: { mode: "sparse", density: .12 } }
        ]),
        decorationDensity: theme.decorationDensity
      });
      return Object.freeze({ theme, themeDecorationSet, treatmentSet });
    });
    const scenes = Object.freeze([...this.themes.values()].map(theme => freezeResource({
      id: theme.id,
      localId: theme.id.slice("core:scene-".length),
      packId: "core",
      resourceType: "visualScene",
      name: theme.displayName,
      materialSet: materialSet.id,
      decorationSets: [themeResources.find(row => row.theme.id === theme.id)?.themeDecorationSet.id || decorationSet.id],
      surfaceTreatmentSets: [themeResources.find(row => row.theme.id === theme.id)?.treatmentSet.id].filter(Boolean),
      coreStyle: theme,
      lighting: { ambientColor: theme.palette.light, ambientIntensity: .82, lights: [] },
      backgrounds: [{ type: "solid", color: theme.palette.shadow, opacity: 1 }]
    })));
    return freezeResource({ materialSet, objectSet, decorationSet, scenes, surfaceTreatmentSets: Object.freeze(themeResources.map(row => row.treatmentSet)), themedDecorationSets: Object.freeze(themeResources.map(row => row.themeDecorationSet)) });
  }
}

export const CORE_VISUAL_LIBRARY = new CoreVisualLibrary();
