import { t } from "../localization/index.js";
import "../localization/ja-workshop-operation.js";
import { serializeProject } from "./project-actions.js";
import { prepareWorkshopFixedImages, workshopImageAssets } from "./fixed-image.js";
import { readSceneDocument } from "./scene.js";

export const WORKSHOP_DATABASE = "yu-sokai-creative-workshop";
const PROJECTS = "projects";
const MATERIALS = "materials";
const IMAGES = "projectImages";

function readSnapshot(value, imageData = null) {
  if (!value) return { document: null, error: null };
  try { return { document: readSceneDocument(value, imageData), error: null }; }
  catch (error) { return { document: null, error }; }
}

function readProjectImages(store, row, finish) {
  if (!Object.values(row.imageIds ?? {}).some(ids => ids.length)) {
    finish(new Map());
    return;
  }
  const request = store.index("projectId").getAll(row.id);
  request.onsuccess = () => finish(new Map(request.result.map(({ id, data }) => [id, data])));
}

async function checkedSnapshot(row, slot, images) {
  const snapshot = readSnapshot(row[slot], row.imageIds?.[slot]?.length ? images : null);
  try {
    await prepareWorkshopFixedImages(snapshot.document);
    return snapshot;
  } catch (error) {
    return { document: null, error };
  }
}

export class ProjectStore {
  constructor(indexedDb = globalThis.indexedDB, databaseName = WORKSHOP_DATABASE) {
    this.indexedDb = indexedDb;
    this.databaseName = databaseName;
    this.connection = null;
  }

  open() {
    if (this.connection) return this.connection;
    this.connection = new Promise((resolve, reject) => {
      if (!this.indexedDb) {
        reject(new Error(t("workshop-operation.storage-unavailable")));
        return;
      }
      const request = this.indexedDb.open(this.databaseName, 3);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(PROJECTS)) database.createObjectStore(PROJECTS, { keyPath: "id" });
        if (!database.objectStoreNames.contains(MATERIALS)) database.createObjectStore(MATERIALS, { keyPath: "id" });
        if (!database.objectStoreNames.contains(IMAGES)) {
          const images = database.createObjectStore(IMAGES, { keyPath: ["projectId", "id"] });
          images.createIndex("projectId", "projectId");
        }
      };
      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        reject(new Error(t("workshop-operation.storage-blocked")));
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => {
          database.close();
          this.connection = null;
        };
        resolve(database);
      };
    }).catch(error => {
      this.connection = null;
      throw error;
    });
    return this.connection;
  }

  async transaction(mode, operation, name = PROJECTS, withImages = false) {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(withImages ? [name, IMAGES] : name, mode);
      let result;
      let failure;
      tx.oncomplete = () => resolve(result);
      tx.onerror = event => { failure ??= event.target.error; };
      tx.onabort = () => reject(failure || tx.error || new Error(t("workshop-operation.storage-aborted")));
      const store = tx.objectStore(name);
      const abort = error => {
        failure = error;
        tx.abort();
      };
      try { operation(store, value => { result = value; }, abort, withImages ? tx.objectStore(IMAGES) : null); }
      catch (error) { abort(error); }
    });
  }

  list() {
    return this.transaction("readonly", (store, finish) => {
      const rows = [];
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) {
          finish(rows.sort((a, b) => b.updatedAt - a.updatedAt));
          return;
        }
        const { id, name, description, thumbnail, updatedAt, version, recoveryVersion = 0, document, recovery, backup } = cursor.value;
        rows.push({ id, name, description, thumbnail, updatedAt, version, recoveryVersion,
          saved: Boolean(document), recoverable: Boolean(recovery), backup: Boolean(backup) });
        cursor.continue();
      };
    });
  }

  readStoredProject(id, savedOnly = false) {
    return this.transaction("readonly", (store, finish, _abort, images) => {
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        if (!row) finish(null);
        else if (savedOnly && !row.imageIds?.document?.length) finish({ row, imageData: new Map() });
        else readProjectImages(images, row, imageData => finish({ row, imageData }));
      };
    }, PROJECTS, true);
  }

  async load(id) {
    const stored = await this.readStoredProject(id);
    if (!stored) return null;
    const { row, imageData } = stored;
    const [saved, recovery, backup] = await Promise.all(["document", "recovery", "backup"]
      .map(slot => checkedSnapshot(row, slot, imageData)));
    return {
      document: saved.document, recovery: recovery.document, backup: backup.document,
      error: saved.error, recoveryError: recovery.error, backupError: backup.error,
      version: row.version, recoveryVersion: row.recoveryVersion ?? 0, thumbnail: row.thumbnail
    };
  }

  versions(id) {
    return this.transaction("readonly", (store, finish) => {
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        finish(row ? { version: row.version, recoveryVersion: row.recoveryVersion ?? 0 } : null);
      };
    });
  }

  async save(document, { expectedVersion = 0, recovery = false, expectedRecoveryVersion = 0, thumbnail, validate } = {}) {
    const payload = serializeProject(document, validate, { separateImages: true });
    const assets = workshopImageAssets(document);
    const ids = assets.map(asset => asset.id);
    // Browser decoding cannot run inside an IndexedDB write transaction. Keep
    // the checked inputs and verify them again inside the versioned write.
    let checked = null;
    if (!recovery && expectedVersion > 0) {
      const stored = await this.readStoredProject(document.id, true);
      if (stored?.row.version === expectedVersion && (stored.row.recoveryVersion ?? 0) === expectedRecoveryVersion
          && stored.row.imageIds?.document?.length && (await checkedSnapshot(stored.row, "document", stored.imageData)).document) {
        checked = stored;
      }
    }
    return this.transaction("readwrite", (store, finish, abort, images) => {
      const request = store.get(document.id);
      request.onsuccess = () => {
        const previous = request.result;
        const previousVersion = previous?.version ?? 0;
        if (previousVersion !== expectedVersion) {
          abort(new Error(t("workshop-operation.storage-save-conflict")));
          return;
        }
        const previousRecoveryVersion = previous?.recoveryVersion ?? 0;
        if (previousRecoveryVersion !== expectedRecoveryVersion) {
          abort(new Error(t("workshop-operation.storage-recovery-conflict")));
          return;
        }
        readProjectImages(images, previous ?? {}, existing => {
          for (const asset of assets) {
            if (existing.get(asset.id) !== asset.data) {
              if (existing.has(asset.id)) {
                abort(new Error(t("workshop-operation.storage-mismatched-image")));
                return;
              }
              images.add({ projectId: document.id, id: asset.id, data: asset.data });
            }
          }
          const previousImages = previous?.imageIds ?? {};
          const canRotate = !recovery && (previousImages.document?.length
            ? checked && checked.row.document === previous.document && previousImages.document.every(id => existing.get(id) === checked.imageData.get(id))
            : Boolean(readSnapshot(previous?.document).document));
          const imageIds = recovery ? { ...previousImages, recovery: ids } : {
            document: ids, recovery: [], backup: (canRotate ? previousImages.document : previousImages.backup) ?? []
          };
          const retained = new Set(Object.values(imageIds).flat());
          for (const id of existing.keys()) if (!retained.has(id)) images.delete([document.id, id]);
          const version = previousVersion + Number(!recovery);
          store.put({
            ...previous, id: document.id, name: recovery && previous?.document ? previous.name : document.name,
            description: recovery && previous?.document ? previous.description : document.description,
            updatedAt: Date.now(), thumbnail: thumbnail ?? previous?.thumbnail, version, imageIds,
            ...(recovery ? { recovery: payload, recoveryVersion: previousRecoveryVersion + 1 }
              : { document: payload, recovery: null, recoveryVersion: 0,
                backup: canRotate ? previous.document : previous?.backup ?? null })
          });
          finish(version);
        });
      };
    }, PROJECTS, true);
  }

  materials() {
    return this.transaction("readonly", (store, finish) => {
      const request = store.getAll();
      request.onsuccess = () => finish(request.result.sort((a, b) => a.name.localeCompare(b.name)));
    }, MATERIALS);
  }

  saveMaterial(material) {
    return this.transaction("readwrite", (store, finish) => {
      store.add(material);
      finish(material.id);
    }, MATERIALS);
  }

  removeMaterial(id) {
    return this.transaction("readwrite", (store, finish) => {
      store.delete(id);
      finish(true);
    }, MATERIALS);
  }

  remove(id, expectedVersion, expectedRecoveryVersion = 0) {
    return this.transaction("readwrite", (store, finish, abort, images) => {
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        if (!row || row.version !== expectedVersion || (row.recoveryVersion ?? 0) !== expectedRecoveryVersion) {
          abort(new Error(t("workshop-operation.storage-document-changed")));
          return;
        }
        store.delete(id);
      for (const assetId of new Set(Object.values(row.imageIds ?? {}).flat())) images.delete([id, assetId]);
        finish(true);
      };
    }, PROJECTS, true);
  }
}
