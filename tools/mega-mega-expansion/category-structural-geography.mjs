import { stableStringify } from "../../src/mods3/hash.js";
import { MME_GEOGRAPHY_STRUCTURE_VERSION, MME_GEOGRAPHY_STRUCTURE_PRESETS, validateGeographyStructure } from "../../src/worldgen45/mme-geography-structure.js";
import { compileStructuralPreset } from "./structural-presets.mjs";
import { STRATEGY_FIELDS } from "./structure-contract.mjs";
export { validateGeographyStructureResources } from "../../src/worldgen45/mme-geography-structure.js";

function fail(message) {
  const error = new TypeError(`D2 structural contract: ${message}`);
  error.code = "E_GEOGRAPHY_STRUCTURE";
  throw error;
}

function equal(left, right) { return stableStringify(left) === stableStringify(right); }

// New generation ABI authors must decide whether they adopt the complete D2
// carrier contract. Existing, undeclared categories keep their exact old path.
export function categoryGeographyStructure(world, byId) {
  const preset = byId.get(world.geography.preset);
  const mode = world.geography.structuralMode;
  if (preset?.gate !== "D2") {
    if (mode !== undefined) fail("structuralMode is only defined for D2 presets");
    return null;
  }
  if (mode === undefined) {
    if (world.foundationContract?.generationVersion === "mme-generation-v2") fail("new generation D2 authoring must declare structuralMode");
    return null;
  }
  const contract = validateGeographyStructure({ schemaVersion: MME_GEOGRAPHY_STRUCTURE_VERSION, mode, presetId: preset.presetId });
  if (world.foundationContract?.generationVersion !== "mme-generation-v2") fail("structural adoption declarations require an explicit new generation ABI");
  // W02 custom projection starts from the complete authenticated G26 carrier;
  // it changes only World-owned interior later, and never claims final formal fidelity.
  const skyTempleCarrier = mode === "custom" && world.logicalWorldId === "mme-13-02" && world.skyContent?.world === "W02" && preset.presetId === "G26";
  const skyStormCarrier = mode === "custom" && world.logicalWorldId === "mme-13-04" && world.skyContent?.world === "W04" && preset.presetId === "G28";
  if (mode !== "formal" && !skyTempleCarrier && !skyStormCarrier) return { contract, compiled: null };
  if ((world.geography.k2 || []).length || Object.keys(world.geography.k1 || {}).length || Object.keys(world.geography.landmassParams || {}).length) {
    fail("formal preset conflicts with explicit physical/K1/K2 overrides; declare custom mode instead");
  }
  const compiled = compileStructuralPreset(byId, preset.presetId, { idPrefix: world.slug, size: world.geography.size });
  const carrierVersion = { architecture: preset.structure.architecture, entrance: preset.structure.entrance, core: preset.structure.core,
    zoning: preset.structure.zoning[0], k1: compiled.k1Kinds, primaryRoute: preset.structure.primaryRoute };
  if (!equal(carrierVersion, MME_GEOGRAPHY_STRUCTURE_PRESETS[preset.presetId]) || !equal(STRATEGY_FIELDS[compiled.zoningStrategy], ["elevation"])) {
    fail("canonical preset carriers changed; define a successor structural contract instead of rewriting v1");
  }
  if (world.ecology.strategy !== compiled.zoningStrategy) fail(`formal zoning requires ${compiled.zoningStrategy}; declare custom mode for an override`);
  if (!Array.isArray(world.ecology.fields) || !Array.isArray(world.anchors)) fail("formal ecology fields and anchors must be arrays");
  for (const kind of STRATEGY_FIELDS[compiled.zoningStrategy]) {
    if (!world.ecology.fields.includes(kind)) fail(`formal zoning requires the ${kind} field`);
  }
  // [] explicitly accepts the preset defaults. A redundant author declaration
  // is accepted only when it is exact; custom anchors are never overwritten.
  const declaredAnchors = world.anchors.map(anchor => ({ id: anchor.id,
    x: compiled.focus.x + anchor.dx, y: compiled.focus.y + anchor.dy,
    role: anchor.role, weight: anchor.weight ?? 1 }));
  if (declaredAnchors.length && !equal(declaredAnchors, compiled.settlementIntent.anchors)) fail("formal entrance/core conflict with authored anchors; declare custom mode instead");
  return { contract, compiled };
}
