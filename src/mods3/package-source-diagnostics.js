/** Join stored package rows with the pack objects currently loaded by Runtime. */
export function packageRuntimeEvidence(snapshot, runtimePacks) {
  const activeByKey = new Map((runtimePacks || []).map(pack => [pack.key || `${pack.id}@${pack.version}`, pack]));
  return {
    modSetHash: snapshot?.modSetHash || null,
    activePackKeys: [...(snapshot?.activePackKeys || [])],
    packages: (snapshot?.packages || []).map(row => {
      const runtimePack = activeByKey.get(row.key) || null;
      const runtimeIntegrity = runtimePack?.integrity || null;
      const storeIntegrity = row.integrity || null;
      return {
        key: row.key || null,
        id: row.id || null,
        version: row.version || null,
        source: row.source || null,
        filename: row.filename || null,
        enabled: typeof row.enabled === "boolean" ? row.enabled : null,
        enabledSource: row.enabledSource || null,
        runtimeActive: Boolean(runtimePack && snapshot?.activePackKeys?.includes(row.key)),
        packageSha256: runtimeIntegrity || storeIntegrity,
        runtimePackageSha256: runtimeIntegrity,
        storePackageSha256: storeIntegrity,
        packageHashStatus: runtimeIntegrity && storeIntegrity
          ? (runtimeIntegrity === storeIntegrity ? "match" : "mismatch")
          : runtimeIntegrity || storeIntegrity ? "partial" : "unknown",
        materialJsonSha256s: { ...(row.materialJsonSha256s || {}) },
        bundledCounterpart: row.bundledCounterpart || null,
        activationError: row.activationError || null,
        quarantinedReason: row.quarantinedReason || null
      };
    }),
    quarantinedCopies: (snapshot?.quarantinedCopies || []).map(row => ({
      key: row.key || null,
      packKey: row.packKey || null,
      filename: row.filename || null,
      integrity: row.integrity || null,
      reason: row.reason || null
    }))
  };
}
