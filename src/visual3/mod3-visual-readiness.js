export async function awaitMod3VisualReadiness(map) {
  if (!map?.mod3) return null;
  const readiness = map.mod3VisualReadyPromise;
  if (!readiness || typeof readiness.then !== "function") {
    throw new Error("MOD3 map has no visual readiness promise");
  }
  const visual = await readiness;
  if (map.mod3VisualReadyPromise !== readiness) {
    throw new Error("MOD3 visual readiness was superseded during map start");
  }
  if (!visual || map.mod3Visual !== visual || visual.ready !== true) {
    throw new Error("MOD3 required visual resources did not become drawable");
  }
  return visual;
}
