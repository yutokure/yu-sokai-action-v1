/** Map-owned media lookup. A raw path never identifies an owning resource. */
export function createOwnedImageLookup({ cache, images, runtime, isActive, sceneOwners = new Map() }) {
  return (resource, path) => {
    if (!path || !isActive()) return null;
    const owner = sceneOwners.get(typeof resource === "string" ? resource : resource?.id) || resource;
    const pack = runtime.packForResource(owner);
    if (!pack?.assetRegistry) throw new Error(`MOD3 image owner unavailable: ${String(owner?.id || owner)} / ${path}`);
    return images.get(cache.keyFor(pack, path)) || null;
  };
}
