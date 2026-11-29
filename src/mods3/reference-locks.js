// The confirmation revision changes even if a caller replaces a lock with the
// same keys. A management transaction must confirm the current owner decision.
export class Mod3ReferenceLocks {
  constructor() {
    this.byReference = new Map();
    this.revision = 0;
  }

  replace(id, keys) {
    this.byReference.set(id, keys);
    this.revision++;
    return Object.freeze([...keys]);
  }

  release(id) {
    const removed = this.byReference.delete(id);
    if (removed) this.revision++;
    return removed;
  }

  referencesFor(key) {
    return [...this.byReference].filter(([, keys]) => keys.has(String(key))).map(([id]) => id);
  }

  classify(packKeys) {
    const keys = new Set((packKeys || []).map(String));
    const references = [...this.byReference]
      .map(([id, lockedKeys]) => ({
        id,
        packKeys: [...lockedKeys].filter(key => keys.has(key)).sort()
      }))
      .filter(reference => reference.packKeys.length)
      .sort((left, right) => left.id.localeCompare(right.id));
    return Object.freeze({
      activeRun: Object.freeze(references.filter(reference => reference.id === "active-run")),
      continueCheckpoint: Object.freeze(references.filter(reference => reference.id === "continue-checkpoint")),
      mmeCheckpoint: Object.freeze(references.filter(reference => reference.id === "mme-checkpoint")),
      unknown: Object.freeze(references.filter(reference => !["active-run", "continue-checkpoint", "mme-checkpoint"].includes(reference.id))),
      references: Object.freeze(references)
    });
  }
}
