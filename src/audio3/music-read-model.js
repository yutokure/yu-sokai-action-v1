const MUSIC_READ_MODEL_SECTIONS = Object.freeze([
  "transport",
  "catalog",
  "selectedAnalysis",
  "activeAudio",
  "persistence",
  "effectsSettings"
]);

function cloneCatalogTrack(track) {
  if (!track || typeof track !== "object") return track;
  return {
    ...track,
    loudnessAnalysis: track.loudnessAnalysis && typeof track.loudnessAnalysis === "object"
      ? { ...track.loudnessAnalysis }
      : track.loudnessAnalysis ?? null,
    sourceIdentity: track.sourceIdentity && typeof track.sourceIdentity === "object"
      ? { ...track.sourceIdentity }
      : track.sourceIdentity ?? null
  };
}

function sameSnapshot(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  try { return JSON.stringify(left) === JSON.stringify(right); }
  catch { return false; }
}

/**
 * Revisioned observation boundary for the music UI.
 *
 * Catalog consumers get one shallow, UI-safe copy per catalog revision.
 * Transport and active-audio reads are deliberately small and independent of
 * catalog size. Consumers own subscriptions and release them when their view
 * closes.
 */
export class MusicPlayerReadModel {
  constructor({ readers = {}, cloneCatalogItem = cloneCatalogTrack } = {}) {
    this.readers = readers;
    this.cloneCatalogItem = cloneCatalogItem;
    this.revisions = Object.fromEntries(MUSIC_READ_MODEL_SECTIONS.map(section => [section, 0]));
    this.cache = new Map();
    this.catalogSourceRevision = null;
    this.catalogInitialized = false;
    this.subscribers = new Map(MUSIC_READ_MODEL_SECTIONS.map(section => [section, new Set()]));
    this.disposed = false;
    this.stats = {
      catalogClones: 0,
      catalogItemsCloned: 0,
      sourceReads: Object.fromEntries(MUSIC_READ_MODEL_SECTIONS.map(section => [section, 0])),
      notifications: Object.fromEntries(MUSIC_READ_MODEL_SECTIONS.map(section => [section, 0]))
    };
  }

  get(section) {
    this.assertSection(section);
    this.refresh(section);
    return this.cache.get(section) ?? null;
  }

  subscribe(section, listener, { owner = null } = {}) {
    this.assertSection(section);
    if (this.disposed) throw new Error("Music read model is disposed");
    if (typeof listener !== "function") throw new TypeError("A read-model listener is required");
    const value = this.readSource(section);
    this.accept(section, value, false);
    const entry = { listener, owner };
    this.subscribers.get(section).add(entry);
    listener(this.cache.get(section), this.revisions[section]);
    let live = true;
    return () => {
      if (!live) return false;
      live = false;
      return this.subscribers.get(section).delete(entry);
    };
  }

  refresh(section) {
    this.assertSection(section);
    if (this.disposed) return this.cache.get(section) ?? null;
    const value = this.readSource(section);
    if (!this.accept(section, value, true)) return this.cache.get(section) ?? null;
    return this.cache.get(section) ?? null;
  }

  refreshMany(sections = MUSIC_READ_MODEL_SECTIONS) {
    for (const section of sections) this.refresh(section);
  }

  unsubscribeOwner(owner) {
    let removed = 0;
    for (const entries of this.subscribers.values()) {
      for (const entry of [...entries]) {
        if (entry.owner === owner) {
          entries.delete(entry);
          removed += 1;
        }
      }
    }
    return removed;
  }

  subscriptionCount(section = null) {
    if (section != null) {
      this.assertSection(section);
      return this.subscribers.get(section).size;
    }
    let count = 0;
    for (const entries of this.subscribers.values()) count += entries.size;
    return count;
  }

  snapshotStats() {
    return {
      catalogClones: this.stats.catalogClones,
      catalogItemsCloned: this.stats.catalogItemsCloned,
      sourceReads: { ...this.stats.sourceReads },
      notifications: { ...this.stats.notifications },
      subscribers: this.subscriptionCount()
    };
  }

  dispose() {
    if (this.disposed) return false;
    this.disposed = true;
    for (const entries of this.subscribers.values()) entries.clear();
    this.cache.clear();
    return true;
  }

  assertSection(section) {
    if (!MUSIC_READ_MODEL_SECTIONS.includes(section)) throw new RangeError(`Unknown music read-model section: ${section}`);
  }

  readSource(section) {
    this.stats.sourceReads[section] += 1;
    const reader = this.readers[section];
    return typeof reader === "function" ? reader() : null;
  }

  accept(section, value, notify) {
    if (section === "catalog") {
      const revision = Number(value?.revision) || 0;
      if (this.catalogInitialized && revision === this.catalogSourceRevision) return false;
      const sourceTracks = Array.isArray(value?.tracks) ? value.tracks : [];
      const folderCounts = Object.create(null);
      const tracks = sourceTracks.map(track => {
        this.stats.catalogItemsCloned += 1;
        if (track?.folderId != null) {
          const key = String(track.folderId);
          folderCounts[key] = (folderCounts[key] || 0) + 1;
        }
        return this.cloneCatalogItem(track);
      });
      this.catalogInitialized = true;
      this.catalogSourceRevision = revision;
      this.stats.catalogClones += 1;
      this.cache.set(section, { revision, tracks, folderCounts });
    } else {
      const current = this.cache.get(section);
      if (this.cache.has(section) && sameSnapshot(current, value)) return false;
      this.cache.set(section, value == null ? null : value);
    }
    this.revisions[section] += 1;
    if (notify) {
      this.stats.notifications[section] += 1;
      const snapshot = this.cache.get(section) ?? null;
      const revision = this.revisions[section];
      for (const entry of [...this.subscribers.get(section)]) {
        try { entry.listener(snapshot, revision); } catch { /* observers cannot affect playback */ }
      }
    }
    return true;
  }
}

export { MUSIC_READ_MODEL_SECTIONS };
