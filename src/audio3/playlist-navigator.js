export const PLAYLIST_HISTORY_LIMIT = 256;

function idKey(value) { return String(value ?? ""); }

function uniqueIds(values = []) {
  const seen = new Set();
  const result = [];
  for (const value of values || []) {
    if (value == null) continue;
    const key = idKey(value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(key);
  }
  return result;
}

function shuffle(values, random) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const value = Number(random());
    const swap = Math.max(0, Math.min(index, Math.floor((Number.isFinite(value) ? value : 0) * (index + 1))));
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

/** Owns logical selections. Preparing a source never consumes a shuffle entry. */
export class PlaylistNavigator {
  constructor({ random = Math.random, historyLimit = PLAYLIST_HISTORY_LIMIT } = {}) {
    this.random = random;
    this.historyLimit = Math.max(1, Math.floor(Number(historyLimit) || PLAYLIST_HISTORY_LIMIT));
    this.shuffleBag = [];
    this.played = new Set();
    this.history = [];
    this.revision = 0;
    this.candidateRevision = null;
  }

  // Preserve the order of still-unplayed entries. Only new eligible entries
  // need randomization when a source is added, recovered or reordered.
  projectBag(ids, played = this.played) {
    const allowed = new Set(ids);
    const bag = this.shuffleBag.filter(id => allowed.has(id) && !played.has(id));
    const inBag = new Set(bag);
    const added = ids.filter(id => !played.has(id) && !inBag.has(id));
    return bag.concat(shuffle(added, this.random));
  }

  reconcileCandidates(candidateIds, {
    catalogRevision = null, sourceHealthGeneration = null, selectedTrackId = null
  } = {}) {
    const eligible = uniqueIds(candidateIds);
    if (!this.played.size && selectedTrackId != null) this.played.add(idKey(selectedTrackId));
    this.shuffleBag = this.projectBag(eligible);
    this.candidateRevision = Object.freeze({ catalogRevision, sourceHealthGeneration });
    return eligible;
  }

  previewNext(candidateIds, { selectedTrackId = null, activeTrackId = null, mode = "linear" } = {}) {
    const ids = uniqueIds(candidateIds);
    const current = idKey(selectedTrackId);
    const active = idKey(activeTrackId);
    const alternatives = ids.filter(id => id !== current);
    let bag = null;
    let newCycle = false;
    let candidates = alternatives;
    if (mode === "shuffle") {
      // The initial current track counts as heard. At subsequent cycle
      // boundaries it may be drawn again, but never as the first choice.
      const played = this.played.size || !current ? this.played : new Set([current]);
      bag = this.projectBag(ids, played);
      if (!bag.some(id => id !== current) && alternatives.length) {
        bag = shuffle([...ids], this.random);
        newCycle = true;
      }
      candidates = bag.filter(id => id !== current);
    }
    const candidateId = candidates.find(id => id !== active) || candidates[0] || null;
    return Object.freeze({
      mode, candidateId, candidateIds: Object.freeze(alternatives),
      projectedBag: bag && Object.freeze(bag), newCycle, revision: this.revision
    });
  }

  commitPreview(preview, { fromTrackId = null, candidateId = preview?.candidateId } = {}) {
    if (!preview || !candidateId || preview.candidateId !== idKey(candidateId) || preview.revision !== this.revision) return false;
    if (preview.mode === "shuffle") {
      if (preview.newCycle) this.played.clear();
      else if (fromTrackId != null) this.played.add(idKey(fromTrackId));
      this.shuffleBag = preview.projectedBag;
    }
    if (fromTrackId != null && idKey(fromTrackId) !== idKey(candidateId)) this.recordHistory(fromTrackId);
    this.select(candidateId);
    return true;
  }

  nextShuffleId(candidateIds, options = {}) {
    const preview = this.previewNext(candidateIds, { ...options, mode: "shuffle" });
    return this.commitPreview(preview) ? preview.candidateId : null;
  }

  recordHistory(trackId) {
    if (trackId == null) return false;
    this.history.push(String(trackId));
    if (this.history.length > this.historyLimit) this.history.splice(0, this.history.length - this.historyLimit);
    return true;
  }

  previousId(eligibleIds = null) {
    const eligible = eligibleIds == null ? null : new Set(uniqueIds(eligibleIds));
    while (this.history.length) {
      const candidate = this.history.pop();
      if (eligible == null || eligible.has(idKey(candidate))) return candidate;
    }
    return null;
  }

  select(trackId) {
    if (trackId == null) return false;
    const before = this.shuffleBag.length;
    const selected = idKey(trackId);
    this.played.add(selected);
    this.revision += 1;
    this.shuffleBag = this.shuffleBag.filter(id => id !== selected);
    return this.shuffleBag.length !== before;
  }

  remove(trackId) {
    const removed = idKey(trackId);
    this.shuffleBag = this.shuffleBag.filter(id => idKey(id) !== removed);
    this.history = this.history.filter(id => idKey(id) !== removed);
    this.played.delete(removed);
  }

  clear() {
    this.shuffleBag = [];
    this.history = [];
    this.candidateRevision = null;
    this.played.clear();
    this.revision += 1;
  }

  setBag(ids) {
    this.shuffleBag = uniqueIds(ids);
    this.played.clear();
    this.revision += 1;
  }
  setHistory(ids) {
    const history = [...(ids || [])].map(String);
    this.history = history.slice(-this.historyLimit);
  }
}
