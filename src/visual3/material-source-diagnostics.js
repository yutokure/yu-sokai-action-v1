function sortedKeys(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.keys(value).sort()
    : [];
}

function packVersionKey(pack) {
  return pack?.key || (pack?.id && pack?.version ? `${pack.id}@${pack.version}` : null);
}

function sameReference(left, right) {
  if (!left || !right) return null;
  return ["page", "x", "y", "width", "height"].every(key => (left[key] ?? null) === (right[key] ?? null));
}

function materialInSet(set, materialId) {
  if (!set || materialId == null) return null;
  return [...(set.floors || []), ...(set.walls || [])].find(material => (
    String(material.id || "") === String(materialId)
    || String(material.localId || "") === String(materialId)
    || String(material.id || "").endsWith(`:${String(materialId)}`)
  )) || null;
}

/**
 * Join the rendered material to its loaded package and PackageStore record.
 * A null app sourceIdentity does not affect this evidence: package ownership is
 * resolved from the live resource, runtime pack set, and store snapshot.
 */
export function materialSourceEvidence({
  materialSetId = null,
  materialId = null,
  materialSetDefinition = null,
  registeredMaterial = null,
  selectedReference = null,
  connectionMask = null,
  blob47Index = null,
  packageSnapshot = null,
  runtimePacks = []
} = {}) {
  const setId = materialSetId == null ? null : String(materialSetId);
  if (!setId && materialId == null) return null;
  const ownerPackageId = materialSetDefinition?.packId
    || (setId?.includes(":") ? setId.slice(0, setId.indexOf(":")) : null);
  const activePack = (Array.isArray(runtimePacks) ? runtimePacks : []).find(pack => pack?.id === ownerPackageId) || null;
  const activeKey = packVersionKey(activePack);
  const packages = Array.isArray(packageSnapshot?.packages) ? packageSnapshot.packages : [];
  const activeKeys = Array.isArray(packageSnapshot?.activePackKeys) ? packageSnapshot.activePackKeys : [];
  const ownerRecord = (activeKey && packages.find(row => row?.key === activeKey))
    || packages.find(row => row?.id === ownerPackageId && row?.enabled && activeKeys.includes(row.key))
    || null;
  const packageKey = activeKey || ownerRecord?.key || null;
  const packageCandidates = packages
    .filter(row => row?.id === ownerPackageId)
    .map(row => ({
      key: row.key || null,
      version: row.version || null,
      source: row.source || null,
      enabled: typeof row.enabled === "boolean" ? row.enabled : null,
      runtimeActive: Boolean(packageKey && row.key === packageKey && activeKeys.includes(row.key)),
      integrity: row.integrity || null,
      bundledCounterpart: row.bundledCounterpart || null
    }));

  const packageMaterial = materialInSet(materialSetDefinition, materialId);
  const renderMaterial = registeredMaterial || null;
  const packageAutotileKeys = sortedKeys(packageMaterial?.autotile);
  const renderAutotileKeys = sortedKeys(renderMaterial?.autotile);
  const declaredFormatPresent = Boolean(packageMaterial)
    && Object.prototype.hasOwnProperty.call(packageMaterial, "autotileKeyFormat");
  const declaredFormat = declaredFormatPresent ? packageMaterial.autotileKeyFormat : null;
  const renderFormat = renderMaterial?.autotileKeyFormat ?? null;
  const hasAutotile = packageAutotileKeys.length > 0;
  let formatPropagation = "not-applicable";
  if (packageMaterial && hasAutotile) {
    if (declaredFormatPresent && declaredFormat !== renderFormat) formatPropagation = "format-differs-at-registry";
    else if (!declaredFormatPresent && renderFormat === "raw-mask") formatPropagation = "legacy-raw-mask-default";
    else formatPropagation = "preserved";
  }

  let selectedAutotileKey = null;
  if (renderFormat === "raw-mask" && Number.isInteger(connectionMask)) selectedAutotileKey = String(connectionMask);
  if (renderFormat === "blob47-index" && Number.isInteger(blob47Index)) selectedAutotileKey = String(blob47Index);
  const selectedEntry = selectedAutotileKey == null ? null : renderMaterial?.autotile?.[selectedAutotileKey] || null;
  const selectedEntryMatchesRender = sameReference(selectedEntry, selectedReference);

  const runtimeIntegrity = activePack?.integrity || null;
  const storeIntegrity = ownerRecord?.integrity || null;
  const packageHashStatus = runtimeIntegrity && storeIntegrity
    ? (runtimeIntegrity === storeIntegrity ? "match" : "mismatch")
    : runtimeIntegrity || storeIntegrity ? "partial" : "unknown";
  const materialJsonSha256s = ownerRecord?.materialJsonSha256s
    || activePack?.materialJsonSha256s
    || {};
  const materialsJsonSha256 = materialJsonSha256s["visuals/materials.json"]
    || (Object.keys(materialJsonSha256s).length === 1 ? Object.values(materialJsonSha256s)[0] : null);

  return Object.freeze({
    materialSetId: setId,
    materialId: materialId == null ? null : String(materialId),
    ownerPackageId: ownerPackageId || null,
    packageKey,
    packageVersion: activePack?.version || ownerRecord?.version || null,
    packageSource: ownerRecord?.source || null,
    packageFilename: ownerRecord?.filename || null,
    enabled: typeof ownerRecord?.enabled === "boolean" ? ownerRecord.enabled : null,
    enabledSource: ownerRecord?.enabledSource || null,
    runtimeActive: Boolean(activePack && activeKeys.includes(packageKey)),
    packageSha256: runtimeIntegrity || storeIntegrity || null,
    runtimePackageSha256: runtimeIntegrity,
    storePackageSha256: storeIntegrity,
    packageHashStatus,
    materialJsonSha256s: Object.freeze({ ...materialJsonSha256s }),
    materialsJsonSha256,
    packageCandidates: Object.freeze(packageCandidates),
    packageAutotileKeyFormatPresent: declaredFormatPresent,
    packageAutotileKeyFormat: declaredFormat,
    runtimeResourceAutotileKeyFormat: declaredFormat,
    rendererAutotileKeyFormat: renderFormat,
    formatPropagation,
    packageAutotileKeys: Object.freeze(packageAutotileKeys),
    rendererAutotileKeys: Object.freeze(renderAutotileKeys),
    autotileKeysPreserved: packageAutotileKeys.length === renderAutotileKeys.length
      && packageAutotileKeys.every((key, index) => key === renderAutotileKeys[index]),
    selectedAutotileKey,
    selectedEntryPresent: Boolean(selectedEntry),
    selectedEntryMatchesSelectedAtlasRect: selectedEntryMatchesRender
  });
}
