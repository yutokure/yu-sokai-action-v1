import { executeGenerationGraph, migrateLegacyGenerationGraph } from "./generation-graph.js";

function serializedFragment(fragment) {
  return {
    bounds: { ...fragment.bounds },
    floorMask: fragment.floorMask,
    wallMask: fragment.wallMask,
    biomeMap: fragment.biomeMap,
    floorMaterialMap: fragment.floorMaterialMap,
    wallMaterialMap: fragment.wallMaterialMap,
    objectMap: fragment.objectMap,
    decorationMap: fragment.decorationMap,
    objectCollisionMask: fragment.objectCollisionMask,
    protectedRouteMask: fragment.protectedRouteMask,
    floorBindings: fragment.floorBindings,
    wallBindings: fragment.wallBindings,
    objectBindings: fragment.objectBindings,
    decorationBindings: fragment.decorationBindings,
    decorationCandidates: fragment.decorationCandidates.map(candidate => ({ ...candidate })),
    backgroundHints: [...fragment.backgroundHints],
    visualTags: [...fragment.visualTags]
  };
}

export function executeGenerationWorkerRequest(request) {
  if (!request || request.type !== "generate-graph") throw new Error("Worker request typeが不正です");
  const fragment = executeGenerationGraph(migrateLegacyGenerationGraph(request.graph), request.context || {});
  return serializedFragment(fragment);
}

function transferableBuffers(result) {
  return [
    result.floorMask.buffer,
    result.wallMask.buffer,
    result.biomeMap.buffer,
    result.floorMaterialMap.buffer,
    result.wallMaterialMap.buffer,
    result.objectMap.buffer,
    result.decorationMap.buffer,
    result.objectCollisionMask.buffer,
    result.protectedRouteMask.buffer
  ];
}

if (typeof self === "object" && typeof self.postMessage === "function") {
  self.addEventListener("message", event => {
    const id = event.data?.id ?? null;
    try {
      const result = executeGenerationWorkerRequest(event.data);
      self.postMessage({ id, ok: true, result }, transferableBuffers(result));
    } catch (error) {
      self.postMessage({ id, ok: false, error: String(error?.message || error) });
    }
  });
}
