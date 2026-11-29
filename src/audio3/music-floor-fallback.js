import { musicLoadingBlocksGameInput } from "./music-host-adapter.js";

/** Shared production Enter/Space/pointer fallback for a stair source wait. */
export function dispatchStairsGameBgmFallback({
  loading,
  elapsed = 0,
  confirmReleased = false,
  pressed = false,
  owner = null,
  hostAdapter,
  onAccepted = null
} = {}) {
  if (loading?.source !== "stairs"
    || !musicLoadingBlocksGameInput(loading)
    || Number(elapsed) < 3
    || !confirmReleased
    || !pressed
    || typeof hostAdapter?.continueWithGameBgm !== "function") return null;
  const result = hostAdapter.continueWithGameBgm(owner || {});
  if (!result?.accepted) return null;
  try { onAccepted?.(result); } catch { /* host UI notification cannot revoke the transition owner */ }
  return result;
}
