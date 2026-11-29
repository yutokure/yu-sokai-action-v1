import { createRng } from "./generator.js";
import { CURRENT_HYBRID_SCHEMA } from "./mme-current-hybrid.js";
import { MME_HYBRID_SCHEMA, hybridOuterFloorAt } from "./mme-hybrid.js";
import { playableVisitLegacySize } from "./mme-current-pool.js";
import { rollSpecialFloorGameplay } from "./special-dungeons.js";

export const MUGEN_GAMEPLAY_VERSION = "mugen-gameplay-v1";

const useHostGameplay = (explorationMode, enemyLevel = null) => ({
  explorationMode,
  enemyCount: null,
  enemyLevel,
  legacySize: null
});

// This is an outer-session policy. The inner normal Host still owns its Floor,
// declared bounds, objective, and receipt identity.
export function mugenFloorGameplay(session, innerFloor) {
  const { schemaVersion, phase, current } = session ?? {};
  if (!["DRAFT", "ACTIVE"].includes(phase)
    || !Number.isSafeInteger(current?.worldSeed) || current.worldSeed < 0 || current.worldSeed > 0xffffffff) return null;
  const enemyLevel = hybridOuterFloorAt(session, innerFloor);
  if (enemyLevel === null) return null;

  const savedExplorationMode = current.checkpoint?.explorationMode;
  if (schemaVersion === MME_HYBRID_SCHEMA) {
    return phase === "ACTIVE" && current.selected?.worldKind === "mme"
      ? useHostGameplay(savedExplorationMode === true, enemyLevel) : null;
  }
  if (schemaVersion !== CURRENT_HYBRID_SCHEMA || !["LEGACY", "WG45", "MME"].includes(current.sourceGroup)) return null;

  if (current.visit && phase === "ACTIVE") {
    if (current.sourceGroup === "MME") return useHostGameplay(savedExplorationMode === true, enemyLevel);
  } else if (!current.visit && current.sourceGroup === "MME") {
    return useHostGameplay(savedExplorationMode === true, enemyLevel);
  }

  // Preserve the original map, battle mode, and lineage of a World already
  // committed before the policy was introduced. Its next draw uses this policy.
  if (phase === "ACTIVE" && current.checkpoint?.runConfig?.mugenGameplayVersion !== MUGEN_GAMEPLAY_VERSION) {
    return typeof savedExplorationMode === "boolean" ? useHostGameplay(savedExplorationMode) : null;
  }

  const rng = createRng(current.worldSeed ^ 0x51a7e);
  // The old planning stream spent one sample on the generator choice. The
  // integrated selector has already chosen the World and does not use this RNG.
  rng();
  const { width, height, emptyFloor, enemyCount } = rollSpecialFloorGameplay(rng);
  // Earlier saves used the recorded family as part of the existing terrain
  // policy. New draws pin the technical bounds decision before entering.
  const usesLegacyBounds = current.selected?.legacyBounds ?? (current.sourceGroup === "LEGACY"
    && (!current.visit || ["generator", "legacy"].includes(current.visit.selectionFamily)));
  return {
    explorationMode: phase === "ACTIVE" ? savedExplorationMode === true : emptyFloor,
    enemyCount: current.sourceGroup === "MME" ? null : enemyCount,
    enemyLevel,
    legacySize: usesLegacyBounds ? playableVisitLegacySize(current.selected?.runLifecycle, innerFloor ?? current.floor) ?? { width, height } : null
  };
}
