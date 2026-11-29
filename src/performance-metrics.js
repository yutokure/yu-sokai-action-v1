const SAMPLE_CAPACITY = 7200;

function createRing(capacity = SAMPLE_CAPACITY) {
  return { values: new Float64Array(capacity), cursor: 0, size: 0 };
}

function push(ring, value) {
  if (!Number.isFinite(value) || value < 0) return;
  ring.values[ring.cursor] = value;
  ring.cursor = (ring.cursor + 1) % ring.values.length;
  ring.size = Math.min(ring.values.length, ring.size + 1);
}

function values(ring) {
  if (!ring?.size) return [];
  const result = new Array(ring.size);
  const start = (ring.cursor - ring.size + ring.values.length) % ring.values.length;
  for (let index = 0; index < ring.size; index++) result[index] = ring.values[(start + index) % ring.values.length];
  return result;
}

function percentile(sorted, ratio) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1))];
}

function summarize(ring) {
  const samples = values(ring);
  if (!samples.length) return { samples: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  const sorted = [...samples].sort((left, right) => left - right);
  return {
    samples: samples.length,
    mean: samples.reduce((total, value) => total + value, 0) / samples.length,
    p50: percentile(sorted, .5),
    p95: percentile(sorted, .95),
    p99: percentile(sorted, .99),
    max: sorted.at(-1)
  };
}

export function createPerformanceMonitor() {
  return {
    startedAt: typeof performance !== "undefined" ? performance.now() : 0,
    rings: {
      frame: createRing(), update: createRing(), render: createRing(), legacyUpdate: createRing(),
      legacyRender: createRing(), coreVisualTerrain: createRing(), coreVisualOverlay: createRing(),
      chunkBuild: createRing(), mapGeneration: createRing(512), visualBuild: createRing(512),
      simulationDelta: createRing(), mod3Decorations: createRing(), decorationCacheBuild: createRing(512),
      qualitySwitch: createRing(512), longTask: createRing(512), inputDelay: createRing(512), generationToInteractive: createRing(512)
    },
    counters: {}
  };
}

export function recordPerformanceSample(monitor, name, milliseconds) {
  if (monitor?.rings?.[name]) push(monitor.rings[name], milliseconds);
}

export function setPerformanceCounters(monitor, counters) {
  if (!monitor) return;
  monitor.counters = { ...monitor.counters, ...counters };
}

export function resetPerformanceMonitor(monitor) {
  if (!monitor) return;
  const replacement = createPerformanceMonitor();
  monitor.startedAt = replacement.startedAt;
  monitor.rings = replacement.rings;
  monitor.counters = {};
}

export function performanceSnapshot(monitor) {
  if (!monitor) return null;
  const frame = summarize(monitor.rings.frame);
  const elapsedSeconds = Math.max(0, ((typeof performance !== "undefined" ? performance.now() : monitor.startedAt) - monitor.startedAt) / 1000);
  const frameSorted = values(monitor.rings.frame).sort((left, right) => left - right);
  const renderSamples = values(monitor.rings.render);
  const p99Frame = percentile(frameSorted, .99);
  const p999Frame = percentile(frameSorted, .999);
  const framesOver33Point3 = frameSorted.filter(value => value > 33.3).length;
  const rendersOver33Point3 = renderSamples.filter(value => value > 33.3).length;
  const memory = typeof performance !== "undefined" && performance.memory ? {
    usedJsHeapBytes: performance.memory.usedJSHeapSize,
    totalJsHeapBytes: performance.memory.totalJSHeapSize,
    heapLimitBytes: performance.memory.jsHeapSizeLimit
  } : null;
  return {
    timingVersion: 'raw-raf-v1',
    environment: typeof document === 'undefined' ? null : {
      visibility: document.visibilityState, focused: document.hasFocus(),
      deviceScaleFactor: globalThis.devicePixelRatio, userAgent: globalThis.navigator?.userAgent,
      observedRafMedianMs: frame.p50
    },
    elapsedSeconds,
    averageFps: frame.mean > 0 ? 1000 / frame.mean : 0,
    onePercentLowFps: p99Frame > 0 ? 1000 / p99Frame : 0,
    pointOnePercentLowFps: elapsedSeconds >= 60 && p999Frame > 0 ? 1000 / p999Frame : null,
    framesOver33Point3Rate: frameSorted.length ? framesOver33Point3 / frameSorted.length : 0,
    rendersOver33Point3Rate: renderSamples.length ? rendersOver33Point3 / renderSamples.length : 0,
    samples: Object.fromEntries(Object.entries(monitor.rings).map(([name, ring]) => [name, summarize(ring)])),
    counters: { ...monitor.counters },
    memory
  };
}

// Browser timing entries are consumed into fixed-capacity numeric rings; no
// unbounded entry objects or input targets are retained.
export function observePerformanceTiming(monitor) {
  if (typeof PerformanceObserver === 'undefined') return () => {};
  const observers = [];
  for (const type of ['longtask', 'event']) {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) continue;
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) recordPerformanceSample(monitor,
        type === 'longtask' ? 'longTask' : 'inputDelay', type === 'longtask' ? entry.duration : Math.max(0, entry.processingStart - entry.startTime));
    });
    observer.observe({ type, buffered: false, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
    observers.push(observer);
  }
  return () => observers.forEach(observer => observer.disconnect());
}
