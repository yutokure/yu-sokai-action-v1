export const WORLDGEN45_GAMEPLAY_TELEMETRY_VERSION = "worldgen45-gameplay-telemetry-v1";
export const WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION = Symbol("worldgen45-gameplay-telemetry");

export const WORLDGEN45_GAMEPLAY_TELEMETRY_STAGES = Object.freeze([
  "gameplay-window-search",
  "macro-landmass",
  "environmental-fields",
  "k1",
  "biome-architecture",
  "ecotone",
  "k2",
  "geography-raster",
  "semantic-projection",
  "objective-placement",
  "world-map-grid",
  "playability-evaluation",
  "experience-evaluation",
  "retry-orchestration",
  "map-handoff-floor-start"
]);

const TELEMETRY_MARKER = Symbol("worldgen45-gameplay-telemetry-instance");

function now() {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function durationMs(value) {
  return Number(Math.max(0, Number(value) || 0).toFixed(3));
}

function plainStructuredValue(value, depth = 0, ancestors = new Set()) {
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) return value;
  if (typeof value !== "object" || depth > 10 || ArrayBuffer.isView(value)) return undefined;
  if (ancestors.has(value)) return undefined;
  const array = Array.isArray(value);
  if (!array && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return undefined;
  ancestors.add(value);
  try {
    if (array) {
      const rows = [];
      for (const child of value) {
        const snapshot = plainStructuredValue(child, depth + 1, ancestors);
        if (snapshot === undefined) return undefined;
        rows.push(snapshot);
      }
      return Object.freeze(rows);
    }
    const snapshot = {};
    for (const [key, child] of Object.entries(value)) {
      const plainChild = plainStructuredValue(child, depth + 1, ancestors);
      if (plainChild === undefined) return undefined;
      snapshot[key] = plainChild;
    }
    return Object.freeze(snapshot);
  } finally {
    ancestors.delete(value);
  }
}

function plainMetadata(value) {
  if (!value || typeof value !== "object") return {};
  const metadata = {};
  for (const [key, child] of Object.entries(value)) {
    if (child === null || ["string", "number", "boolean"].includes(typeof child)) {
      metadata[key] = child;
      continue;
    }
    if (key === "repairOperations" && Array.isArray(child) && child.every(row => row && typeof row === "object"
      && typeof row.operation === "string"
      && typeof row.repaired === "boolean"
      && Number.isFinite(row.changedCells)
      && Number.isFinite(row.changedRatio))) {
      metadata[key] = Object.freeze(child.map(row => Object.freeze(Object.fromEntries(Object.entries(row).filter(([, item]) => (
        item === null || ["string", "number", "boolean"].includes(typeof item)
      ))))));
      continue;
    }
    if (key === "planRepairMetadata") {
      const snapshot = plainStructuredValue(child);
      if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)) metadata[key] = snapshot;
      continue;
    }
    if (child && typeof child === "object"
      && ["x", "y", "width", "height"].every(field => Number.isFinite(Number(child[field])))
      && Object.keys(child).every(field => ["x", "y", "width", "height"].includes(field))) {
      metadata[key] = {
        x: Number(child.x),
        y: Number(child.y),
        width: Number(child.width),
        height: Number(child.height)
      };
    }
  }
  return metadata;
}

function freezeRow(value) {
  return Object.freeze({ ...value });
}

export function isWorldgen45GameplayTelemetry(value) {
  return Boolean(value && value[TELEMETRY_MARKER] === true);
}

export function createWorldgen45GameplayTelemetry(config = {}) {
  const options = config === true || !config || typeof config !== "object" ? {} : config;
  const clock = typeof options.now === "function" ? options.now : now;
  const onStage = typeof options.onStage === "function" ? options.onStage : null;
  const onAttempt = typeof options.onAttempt === "function" ? options.onAttempt : null;
  const startedAt = clock();
  const stageSamples = new Map(WORLDGEN45_GAMEPLAY_TELEMETRY_STAGES.map(stage => [stage, []]));
  const attempts = [];
  const retryReasons = new Map();
  const failureCounts = { quality: 0, experience: 0 };
  let longestSynchronousSliceMs = 0;
  let activeAttempt = null;
  let finalOutcome = null;

  const emitStage = sample => {
    if (!onStage) return;
    try {
      onStage(sample);
    } catch {
      // Telemetry must never change generation behavior.
    }
  };

  const emitAttempt = (event, record) => {
    if (!onAttempt || !record) return;
    try {
      onAttempt(Object.freeze({
        event,
        attempt: Number.isInteger(record.attempt) ? record.attempt : null,
        generationSeed: Number.isFinite(record.generationSeed) ? record.generationSeed : null,
        status: record.status || null,
        durationMs: record.durationMs === undefined ? null : record.durationMs,
        candidateCount: record.candidateCount === undefined ? null : record.candidateCount,
        failureStage: record.failureStage || null,
        failureCategory: record.failureCategory || null,
        retryable: record.retryable === undefined ? null : record.retryable,
        repeatedFailure: record.repeatedFailure === true
      }));
    } catch {
      // Telemetry must never change generation behavior.
    }
  };

  const recordStage = (stage, elapsed, metadata = {}) => {
    if (!stageSamples.has(stage)) return;
    const sample = freezeRow({
      stage,
      durationMs: durationMs(elapsed),
      ...plainMetadata(metadata)
    });
    stageSamples.get(stage).push(sample);
    longestSynchronousSliceMs = Math.max(longestSynchronousSliceMs, sample.durationMs);
    emitStage(sample);
    return sample;
  };

  const measureStage = (stage, fn, metadata = {}) => {
    const start = clock();
    try {
      return fn();
    } finally {
      recordStage(stage, clock() - start, metadata);
    }
  };

  const beginAttempt = metadata => {
    const record = {
      ...plainMetadata(metadata),
      startedAt: clock(),
      status: "running"
    };
    attempts.push(record);
    activeAttempt = record;
    emitAttempt("started", record);
    return record;
  };

  const finishAttempt = (record, metadata = {}) => {
    if (!record) return;
    Object.assign(record, plainMetadata(metadata), {
      durationMs: durationMs(clock() - record.startedAt)
    });
    delete record.startedAt;
    if (activeAttempt === record) activeAttempt = null;
    emitAttempt("finished", record);
  };

  const recordCandidate = metadata => {
    if (!activeAttempt) return;
    Object.assign(activeAttempt, plainMetadata(metadata));
  };

  const recordFailure = ({ stage = null, category = null, reasons = [], message = null } = {}) => {
    const normalizedStage = typeof stage === "string" ? stage : "unknown";
    const normalizedCategory = typeof category === "string" ? category : "unknown";
    if (normalizedStage === "gameplay-experience" || normalizedCategory === "experience-failure") {
      failureCounts.experience += 1;
    } else if (normalizedStage === "gameplay-quality" || normalizedCategory === "quality-failure") {
      failureCounts.quality += 1;
    }
    const normalizedReasons = Array.isArray(reasons) && reasons.length
      ? reasons.map(reason => String(reason)).slice(0, 8)
      : [message ? String(message) : normalizedStage];
    for (const reason of normalizedReasons) {
      const key = `${normalizedStage}|${normalizedCategory}|${reason}`;
      retryReasons.set(key, (retryReasons.get(key) || 0) + 1);
    }
    if (activeAttempt) {
      Object.assign(activeAttempt, {
        failureStage: normalizedStage,
        failureCategory: normalizedCategory,
        failureReasons: normalizedReasons
      });
    }
  };

  const recordFinal = outcome => {
    finalOutcome = plainMetadata(outcome);
  };

  const snapshot = (outcome = null) => {
    if (outcome) recordFinal(outcome);
    const totalMs = durationMs(clock() - startedAt);
    const stages = Object.fromEntries(WORLDGEN45_GAMEPLAY_TELEMETRY_STAGES.map(stage => {
      const samples = stageSamples.get(stage).map(freezeRow);
      const totalStageMs = samples.reduce((sum, sample) => sum + sample.durationMs, 0);
      return [stage, Object.freeze({
        sampleCount: samples.length,
        totalMs: durationMs(totalStageMs),
        maxMs: durationMs(Math.max(0, ...samples.map(sample => sample.durationMs))),
        samples: Object.freeze(samples)
      })];
    }));
    return Object.freeze({
      version: WORLDGEN45_GAMEPLAY_TELEMETRY_VERSION,
      totalMs,
      longestSynchronousSliceMs: durationMs(longestSynchronousSliceMs),
      stages: Object.freeze(stages),
      attempts: Object.freeze(attempts.map(record => freezeRow({
        ...record,
        ...(record.failureReasons ? { failureReasons: Object.freeze([...record.failureReasons]) } : {})
      }))),
      attemptCount: attempts.length,
      retryReasonDistribution: Object.freeze(Object.fromEntries([...retryReasons.entries()].sort(([left], [right]) => left.localeCompare(right)))),
      failureCounts: Object.freeze({ ...failureCounts }),
      finalOutcome: finalOutcome ? Object.freeze({ ...finalOutcome }) : null
    });
  };

  return {
    [TELEMETRY_MARKER]: true,
    measureStage,
    beginAttempt,
    finishAttempt,
    recordCandidate,
    recordFailure,
    recordFinal,
    recordStage,
    snapshot
  };
}

export function resolveWorldgen45GameplayTelemetry(value) {
  if (isWorldgen45GameplayTelemetry(value)) return value;
  if (value === true || (value && typeof value === "object")) return createWorldgen45GameplayTelemetry(value);
  return null;
}
