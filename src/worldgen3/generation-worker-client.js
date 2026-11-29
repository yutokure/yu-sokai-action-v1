export class GenerationWorkerClient3 {
  constructor(worker = null) {
    this.worker = worker || new Worker(new URL("./generation-worker.js", import.meta.url), { type: "module", name: "yu-worldgen3" });
    this.sequence = 0;
    this.pending = new Map();
    this.worker.addEventListener("message", event => {
      const row = this.pending.get(event.data?.id);
      if (!row) return;
      this.pending.delete(event.data.id);
      if (event.data.ok) row.resolve(event.data.result);
      else row.reject(new Error(event.data.error || "生成Workerが失敗しました"));
    });
    this.worker.addEventListener("error", event => {
      const error = new Error(event.message || "生成Workerが停止しました");
      for (const row of this.pending.values()) row.reject(error);
      this.pending.clear();
    });
  }

  generateGraph(graph, context) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, type: "generate-graph", graph, context });
    });
  }

  dispose() {
    this.worker.terminate();
    for (const row of this.pending.values()) row.reject(new Error("生成Workerを破棄しました"));
    this.pending.clear();
  }
}
