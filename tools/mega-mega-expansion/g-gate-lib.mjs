// Shared helpers of the category content Gates: strict compile of the authored
// rows, deterministic provenance completion, Gameplay execution through the
// frozen Gate W bridge, and per-run measurements.
import { compileMMEWorld, createLocalSourceSelectionPlan } from "./compiler.mjs";
import { buildCategory, categoryZip } from "./build-category-package.mjs";
import { buildCoreZip } from "./core-pack.mjs";
import { loadCategoryRuntime } from "./g-gate-runtime.mjs";
import { declaredResourceRefs } from "./category-content.mjs";
import { createWorldgen45GameplayTelemetry } from "../../src/worldgen45/gameplay-telemetry.js";
import { measureExploration, measureDepth } from "./exploration-metrics.mjs";

/** Complete provenance.compiledResourceRefs / algorithmRefs from a first strict compile (deterministic). */
export function completeProvenance(row, artifact) {
  const completed = structuredClone(row);
  completed.provenance.compiledResourceRefs = declaredResourceRefs(row);
  completed.provenance.algorithmRefs = artifact.descriptor.provenance.algorithmRefs.map(ref => ({ id: ref.resourceId, version: ref.version, definitionHash: ref.definitionHash }));
  return completed;
}

export function compileRows(rows, runtime, { stamps = new Map() } = {}) {
  const options = { materializedStamps: [...stamps.values()], ...(stamps.pscBuilds ? { pscBuilds: stamps.pscBuilds } : {}) };
  const compiled = new Map();
  for (const row of rows) {
    const first = compileMMEWorld(row, runtime, options);
    const profile = completeProvenance(row, first);
    const artifact = compileMMEWorld(profile, runtime, options);
    // provenance.definitionHash is excluded from the authoring hash, so recording it does not change the descriptor;
    // the compiler re-checks it on the next compile.
    profile.provenance.definitionHash = artifact.provenance.authoringDefinitionSha256;
    compileMMEWorld(profile, runtime, options);
    compiled.set(row.logicalWorldId, { profile, artifact });
  }
  return compiled;
}

export async function prepareGate({ categoryId = "T01", gates, worldSeed = 240725, contentPath = null } = {}) {
  const built = await buildCategory({ categoryId, gates, contentPath });
  const { bytes: coreBytes } = await buildCoreZip(built.core);
  const loaded = await loadCategoryRuntime({ categories: [categoryId], worldSeed, built: { core: coreBytes, categories: { [categoryId]: await categoryZip(built.model) } } });
  const compiled = compileRows(built.model.rows, loaded.runtime, { stamps: built.stamps });
  return { ...built, ...loaded, compiled };
}

export function gameplayEntryFor(artifact) {
  return { kind: artifact.resolved.worldGeographyEntry.kind, id: artifact.resolved.worldGeographyEntry.id };
}

export function runWorld(runtime, { profile, artifact }, { seed, bounds, floorIndex, mode = "exploration", maxFloor = 3 } = {}) {
  const selectionPlan = createLocalSourceSelectionPlan(artifact, { seed, bounds });
  const telemetry = createWorldgen45GameplayTelemetry();
  const binding = artifact.descriptor.bindings.k1TerminalBinding;
  // Always offer the complete compiled profile to the official Gameplay API.
  // If the frozen Host does not admit a binding, preserve that failure instead
  // of silently generating an ordinary WorldGen result and calling it MME.
  const gameplayOptions = {
    seed,
    bounds,
    mode,
    mmeProfile: { artifact, selectionPlan },
    telemetry,
    ...(floorIndex ? { floor: floorIndex, maxFloor } : {})
  };
  let result;
  try {
    result = runtime.createGameplayWorld(gameplayEntryFor(artifact), gameplayOptions);
  } catch (error) {
    error.mmeProfileExecution = Object.freeze({
      provided: Object.hasOwn(gameplayOptions, "mmeProfile"),
      returnedByHost: false,
      descriptorSha256: artifact.provenance.compiledDescriptorSha256,
      selectionKey: selectionPlan.selectionKey,
      consumed: false,
      hostRejected: !error.mmeK1AttemptExecution,
      admittedAttemptFailure: error.mmeK1AttemptExecution || null
    });
    error.selectionPlan = selectionPlan;
    throw error;
  }
  const returnedMMEProfile = result.mmeProfile;
  const mmeProfileExecution = Object.freeze({
    provided: Object.hasOwn(gameplayOptions, "mmeProfile"),
    returnedByHost: Boolean(returnedMMEProfile),
    descriptorSha256: returnedMMEProfile?.artifact?.provenance?.compiledDescriptorSha256 ?? null,
    selectionKey: returnedMMEProfile?.selectionPlan?.selectionKey ?? null,
    consumed: returnedMMEProfile?.artifact?.provenance?.compiledDescriptorSha256 === artifact.provenance.compiledDescriptorSha256
      && returnedMMEProfile?.selectionPlan?.selectionKey === selectionPlan.selectionKey
  });
  let k1TerminalIntegration = null;
  if (binding) {
    try {
      const consumed = result.mmeK1TerminalIntegration;
      if (!consumed?.finalPrefixCertificate || consumed.finalPrefixCertificate.status !== 'POSTWRITE_VERIFIED') {
        throw new Error('Official K1 Host returned no final prefix certificate');
      }
      k1TerminalIntegration = Object.freeze({
        ...consumed,
        executionFloor: floorIndex || 1,
        executionMode: mode
      });
    } catch (error) {
      error.gameplayResult = result;
      error.selectionPlan = selectionPlan;
      error.mmeProfileExecution = mmeProfileExecution;
      throw error;
    }
  }
  const consumedResult = k1TerminalIntegration ? { ...result, mmeK1TerminalIntegration: k1TerminalIntegration } : result;
  return { result: consumedResult, telemetry: result.generationTelemetry || telemetry.snapshot(), selectionPlan, mmeProfileExecution };
}

const open = (fragment, index) => fragment.floorMask[index] && !fragment.wallMask[index] && !fragment.objectCollisionMask[index];

export function layoutStats(result) {
  const fragment = result.world.fragment;
  const { width, height } = fragment.bounds;
  const area = width * height;
  const component = new Int32Array(area).fill(-1);
  const sizes = [];
  let floor = 0;
  for (let index = 0; index < area; index++) if (open(fragment, index)) floor++;
  for (let start = 0; start < area; start++) {
    if (component[start] >= 0 || !open(fragment, start)) continue;
    const stack = [start];
    component[start] = sizes.length;
    let count = 0;
    while (stack.length) {
      const current = stack.pop();
      count++;
      const x = current % width, y = (current / width) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (component[next] >= 0 || !open(fragment, next)) continue;
        component[next] = sizes.length;
        stack.push(next);
      }
    }
    sizes.push(count);
  }
  sizes.sort((left, right) => right - left);
  const biomeCounts = new Map();
  for (let index = 0; index < area; index++) if (fragment.floorMask[index]) biomeCounts.set(fragment.biomeMap[index], (biomeCounts.get(fragment.biomeMap[index]) || 0) + 1);
  const floorTotal = [...biomeCounts.values()].reduce((sum, value) => sum + value, 0) || 1;
  return {
    walkableFraction: Number((floor / area).toFixed(4)),
    components: sizes.length,
    largestComponent: sizes[0] || 0,
    largestShare: Number(((sizes[0] || 0) / Math.max(1, floor)).toFixed(4)),
    biomeShares: Object.fromEntries([...biomeCounts.entries()].sort((a, b) => a[0] - b[0]).map(([key, value]) => [key, Number((value / floorTotal).toFixed(4))]))
  };
}

export { measureExploration, measureDepth };
