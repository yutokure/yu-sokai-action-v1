import { t } from "../localization/index.js";
import "../localization/ja-workshop-scene.js";
import { createEditorSettings, createGameplayRules, MAX_SCENE_ENTITIES, sceneAttachmentChild, sceneDetach, sceneEntityFamily, sceneFollowAttachments,
  sceneCellIndex, sceneTerrainEdit, validateSceneDocument } from "./scene.js";
import { liftTerrainSubjects, terrainSubjectIssue, terrainSubjectRecord, terrainSubjectRecordsAt } from "./terrain-subjects.js";

const HISTORY_LIMIT = 64;
const HISTORY_CELL_LIMIT = 1_638_400;
const HISTORY_IMAGE_DATA_LIMIT = 64 * 1024 * 1024;

export class EditorSession {
  constructor(document, { settings, validate = validateSceneDocument, prepareCandidate = (_, next) => next, savedVersion = 0 } = {}) {
    this.document = document;
    this.settings = createEditorSettings(settings);
    this.validate = validate;
    this.prepareCandidate = prepareCandidate;
    this.savedVersion = savedVersion;
    this.savedRevision = savedVersion ? document : null;
    this.history = [];
    this.future = [];
    this.mode = "god";
    this.running = false;
    this.production = false;
    this.preview = null;
    this.selected = null;
    this.grab = null;
    this.held = new Set();
    this.holdHistory = new Set();
    this.liveBase = null;
    this.sequence = document.revision;
    this.editEpoch = 0;
    this.nextEntityId = document.nextEntityId;
    // An imported anchor gets a session ID when addressed. Its first edit can
    // use that same ID without changing the document during selection.
    this.terrainSelection = new Map();
    this.terrainSelectionKeys = new Map();
    this.terrainSelectionHistory = new WeakMap();
  }

  get dirty() { return this.document !== this.savedRevision; }

  beginProduction() { this.production = true; }

  subject(id) {
    return this.document.entities.find(entity => entity.id === id) ?? this.terrainSelection.get(id)?.entity;
  }

  terrainSubject(record) {
    const current = this.terrainSelectionKeys.get(record.key);
    if (current) return current.entity;
    if (!Number.isSafeInteger(this.nextEntityId + 1)) throw new Error(t("workshop-scene.document.entity-id-limit"));
    const entity = Object.freeze({ ...record.entity, id: this.nextEntityId++ });
    const selection = { entity, record };
    this.terrainSelectionKeys.set(record.key, selection);
    this.terrainSelection.set(entity.id, selection);
    return entity;
  }

  terrainSubjectsAt(position, kind = null) {
    return Array.from(terrainSubjectRecordsAt(this.document.terrain, position, kind), record => this.terrainSubject(record));
  }

  editableTerrainSubjectAt(position, kind = null, matches = null) {
    for (const record of terrainSubjectRecordsAt(this.document.terrain, position, kind)) {
      if (!terrainSubjectIssue(this.document, record) && (!matches || matches(record.entity))) return record.entity;
    }
    return null;
  }

  terrainSubjectsIn({ x, y, width, height }) {
    const { terrain } = this.document;
    const records = [];
    for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) {
      const index = sceneCellIndex(terrain, { x: column, y: row });
      if (index < 0) continue;
      for (const kind of ["object", "decoration"]) {
        const record = terrainSubjectRecord(terrain, kind, index);
        if (!record || terrainSubjectIssue(this.document, record)) continue;
        if (records.length >= MAX_SCENE_ENTITIES) throw new Error(t("workshop-scene.document.range-selection-limit"));
        records.push(record);
      }
    }
    return records.map(record => this.terrainSubject(record));
  }

  terrainSubjectIdAt(x, y, asset) {
    if (!this.terrainSelection.size) return undefined;
    const index = sceneCellIndex(this.document.terrain, { x, y });
    const object = this.terrainSelectionKeys.get(`object:${index}`)?.entity;
    if (object?.asset === asset) return object.id;
    const decoration = this.terrainSelectionKeys.get(`decoration:${index}`)?.entity;
    return decoration?.asset === asset ? decoration.id : undefined;
  }

  terrainSelectionIssue(id) {
    const selection = this.terrainSelection.get(id);
    return selection ? terrainSubjectIssue(this.document, selection.record) : "";
  }

  documentWithTerrainSubjects(ids) {
    const selections = [...new Set(ids)].map(id => this.terrainSelection.get(id)).filter(Boolean);
    return liftTerrainSubjects(this.document, selections);
  }

  terrainSubjectChange(document, change) {
    if (document === this.document || Object.keys(change).length === 0) return change;
    return { terrain: document.terrain, entities: document.entities, nextEntityId: document.nextEntityId, ...change };
  }

  capture(id, { selection = null, transient = false } = {}) {
    if (!this.subject(id)) return false;
    const issue = this.terrainSelectionIssue(id);
    if (issue) throw new Error(issue);
    const subjects = new Set([id]);
    if (selection) {
      for (const member of selection) if (this.terrainSelection.has(member)) subjects.add(member);
      for (const entity of sceneEntityFamily(this.document.entities, [id, ...selection])) subjects.add(entity.id);
    }
    const ids = [...subjects];
    const receipt = transient ? { id, added: ids.filter(member => !this.holdHistory.has(member)),
      selected: this.selected, production: this.production } : true;
    this.beginProduction();
    this.selected = id;
    for (const member of ids) {
      this.held.add(member);
      this.holdHistory.add(member);
    }
    return receipt;
  }

  rejectCapture({ id, added, selected, production }) {
    if (this.selected !== id) return false;
    for (const member of added) this.holdHistory.delete(member);
    this.selected = selected;
    this.production = production;
    this.syncHeld();
    return true;
  }

  startGrab(id, input, { selection = [id], offset = { x: 0, y: 0 } } = {}) {
    if (this.mode !== "god" || this.grab) return false;
    const receipt = this.capture(id, { selection, transient: true });
    if (!receipt) return false;
    this.grab = { id, input, selection, offset, position: null, receipt };
    return true;
  }

  aimGrab(position) {
    const grab = this.grab;
    if (!grab) return false;
    const x = position.x + grab.offset.x, y = position.y + grab.offset.y;
    if (grab.position?.x !== x || grab.position?.y !== y) grab.position = { x, y };
    return true;
  }

  releaseGrab({ cancel = false, input = null } = {}) {
    const grab = this.grab;
    if (!grab || input && grab.input !== input) return false;
    this.grab = null;
    if (cancel && !this.rejectCapture(grab.receipt)) {
      // Validation can focus a different subject while a draft is active.
      // The canceled gesture still owns its newly acquired holds.
      for (const id of grab.receipt.added) this.holdHistory.delete(id);
      this.syncHeld();
    }
    return true;
  }

  markSaved(document, version, simulation = null) {
    if (version <= this.savedVersion || document.id !== this.document.id) return;
    this.savedVersion = version;
    this.savedRevision = document;
    // A durable save is a boundary inside an uninterrupted simulation. An
    // intervening edit, history action or exit already decided that boundary.
    if (!simulation?.base || simulation.epoch !== this.editEpoch || simulation.base !== this.liveBase
        || document === simulation.base) return;
    this.remember(simulation.base);
    this.liveBase = this.document === document && this.mode !== "live" ? null : document;
  }

  edit(change, { hold = [] } = {}) {
    const next = this.prepareCandidate(this.document, this.candidate(change));
    if (next === this.document) return false;
    this.validate(next, { previous: this.document });
    this.recordSimulation();
    this.publish(next);
    for (const id of hold) this.capture(id);
    return true;
  }

  candidate(change = {}) {
    const keys = Object.keys(change);
    if (keys.length === 0 || keys.every(key => this.document[key] === change[key])) return this.document;
    return Object.freeze({ ...this.document, ...change, revision: this.sequence + 1 });
  }

  publish(next) {
    if (next === this.document) return;
    this.remember(this.document);
    this.replaceDocument(next);
    this.sequence = next.revision;
    this.editEpoch++;
    this.nextEntityId = Math.max(this.nextEntityId, next.nextEntityId);
    this.syncHeld();
  }

  remember(document) {
    this.history.push(document);
    let cropped = this.future.length > 0 || this.history.length > HISTORY_LIMIT;
    this.future.length = 0;
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
    const terrains = new Set();
    const images = new Set();
    let retainedCells = 0;
    let retainedImageData = 0;
    for (let index = this.history.length - 1; index >= 0; index--) {
      const { terrain, fixedImage } = this.history[index];
      if (!terrains.has(terrain)) {
        terrains.add(terrain);
        retainedCells += terrain.bounds.width * terrain.bounds.height;
      }
      if (fixedImage) for (const asset of [fixedImage.base, fixedImage.foreground]) {
        if (!asset || images.has(asset.data)) continue;
        images.add(asset.data);
        retainedImageData += asset.data.length;
      }
      if (retainedCells > HISTORY_CELL_LIMIT || retainedImageData > HISTORY_IMAGE_DATA_LIMIT) {
        this.history.splice(0, index + 1);
        cropped = true;
        break;
      }
    }
    if (cropped && this.holdHistory.size > 0) {
      const restorable = new Set([...this.document.entities.map(entity => entity.id), ...this.terrainSelection.keys()]);
      for (const entry of this.history) {
        for (const entity of entry.entities) restorable.add(entity.id);
        for (const { entity } of this.terrainSelectionHistory.get(entry.terrain)?.values() ?? []) restorable.add(entity.id);
      }
      for (const id of this.holdHistory) if (!restorable.has(id)) this.holdHistory.delete(id);
    }
  }

  syncHeld() {
    const activeIds = new Set([...this.document.entities.map(entity => entity.id), ...this.terrainSelection.keys()]);
    this.held = new Set([...this.holdHistory].filter(id => activeIds.has(id)));
    if (!activeIds.has(this.selected)) this.selected = null;
    if (this.grab && !activeIds.has(this.grab.id)) this.grab = null;
  }

  replaceDocument(next) {
    const previousTerrain = this.document.terrain;
    this.document = next;
    if (previousTerrain === next.terrain) return;
    const historical = this.terrainSelectionHistory.get(next.terrain);
    if (!this.terrainSelection.size && !historical) return;
    const held = new Map([...this.terrainSelectionKeys].filter(([, { entity }]) => this.holdHistory.has(entity.id)));
    if (held.size) this.terrainSelectionHistory.set(previousTerrain, held);
    const a = previousTerrain.bounds, b = next.terrain.bounds;
    const sameSpace = a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
    const committed = new Set(next.entities.map(entity => entity.id));
    const candidates = new Map(sameSpace ? this.terrainSelectionKeys : []);
    for (const [key, selection] of historical ?? []) {
      if (this.holdHistory.has(selection.entity.id)) candidates.set(key, selection);
    }
    this.terrainSelection.clear();
    this.terrainSelectionKeys.clear();
    for (const [key, selection] of candidates) {
      const { entity } = selection;
      const record = terrainSubjectRecord(next.terrain, entity.kind, selection.record.index);
      if (committed.has(entity.id) || record?.binding !== selection.record.binding) continue;
      const restored = { entity, record };
      this.terrainSelection.set(entity.id, restored);
      this.terrainSelectionKeys.set(key, restored);
    }
  }

  paint(cells, collision, binding = null) {
    if (collision !== 0 && collision !== 1) throw new Error(t("workshop-scene.document.invalid-ground-type"));
    return this.edit(sceneTerrainEdit(this.document, cells, collision, binding));
  }

  createEntity(properties, extra = {}) {
    const plan = this.planEntities([properties], extra);
    return this.edit(plan.change, { hold: plan.hold }) ? plan.entities[0] : null;
  }

  planEntities(templates, extra = {}) {
    const document = this.documentWithTerrainSubjects(templates.map(entity => entity.parentId));
    const nextEntityId = this.nextEntityId + templates.length;
    const entities = templates.map((properties, index) => Object.freeze({ ...properties, id: this.nextEntityId + index }));
    return { change: templates.length ? this.terrainSubjectChange(document, {
      ...extra, entities: Object.freeze([...document.entities, ...entities]), nextEntityId
    }) : extra, hold: entities.map(entity => entity.id), entities };
  }

  planMoveSelection(id, position, selection = [id]) {
    const anchor = this.subject(id);
    if (!anchor) return {};
    const dx = position.x - anchor.x, dy = position.y - anchor.y;
    if (!dx && !dy) return {};
    const document = this.documentWithTerrainSubjects(selection);
    const members = sceneEntityFamily(document.entities, selection);
    const subjects = new Set(members.map(entity => entity.id));
    return this.terrainSubjectChange(document, { entities: Object.freeze(document.entities.map(entity => subjects.has(entity.id)
      ? Object.freeze({ ...entity, x: entity.x + dx, y: entity.y + dy }) : entity)) });
  }

  updateEntity(id, properties) {
    const current = this.subject(id);
    if (!current || Object.keys(properties).every(key => current[key] === properties[key])) return false;
    const document = this.documentWithTerrainSubjects([id]);
    const before = document.entities;
    const updated = Object.freeze(before.map(entity => entity.id === id ? Object.freeze({ ...entity, ...properties, id }) : entity));
    return this.edit(this.terrainSubjectChange(document, { entities: sceneFollowAttachments(before, updated) }));
  }

  detachDecoration(id) {
    const entity = this.document.entities.find(candidate => candidate.id === id);
    return entity?.kind === "decoration" ? this.detachAttachments([id]) : false;
  }

  attachSelection(parentId, ids) {
    const parent = this.subject(parentId);
    if (parent?.kind !== "object" && parent?.kind !== "decoration") throw new Error(t("workshop-scene.document.attachment-parent"));
    const selected = new Set(ids);
    selected.delete(parentId);
    const document = this.documentWithTerrainSubjects([parentId, ...selected]);
    const children = document.entities.filter(entity => selected.has(entity.id) && !selected.has(entity.parentId));
    if (!children.length || children.some(entity => !sceneAttachmentChild(entity))) {
      throw new Error(t("workshop-scene.document.attachment-targets"));
    }
    const attached = new Set(children.filter(entity => entity.parentId !== parentId).map(entity => entity.id));
    if (!attached.size) return false;
    return this.edit(this.terrainSubjectChange(document, { entities: Object.freeze(document.entities.map(entity => attached.has(entity.id)
      ? Object.freeze({ ...entity, parentId }) : entity)) }));
  }

  detachAttachments(ids) {
    const selected = new Set(ids);
    const entities = this.document.entities.map(entity => selected.has(entity.id) && entity.parentId != null
      && sceneAttachmentChild(entity) ? sceneDetach(entity) : entity);
    return entities.some((entity, index) => entity !== this.document.entities[index])
      && this.edit({ entities: Object.freeze(entities) });
  }

  removeEntity(id) {
    return this.removeEntities([id]);
  }

  removeEntities(ids) {
    const document = this.documentWithTerrainSubjects(ids);
    const removed = new Set(sceneEntityFamily(document.entities, ids).map(entity => entity.id));
    if (!removed.size) return false;
    return this.edit(this.terrainSubjectChange(document, { entities: Object.freeze(document.entities.filter(entity => !removed.has(entity.id))) }));
  }

  updateRules(rules) {
    return this.edit({ rules: createGameplayRules({ ...this.document.rules, ...rules }) });
  }

  setPreview(change = null) {
    this.preview = change;
  }

  planCompletion(prepare = () => null, changes = this.preview) {
    const next = this.prepareCandidate(this.document, this.candidate(changes || {}));
    this.validate(next, { previous: this.document });
    return { previous: this.document, next, prepared: prepare(next) };
  }

  completeProduction({ previous, next }) {
    if (previous !== this.document) throw new Error(t("workshop-scene.document.changed"));
    this.recordSimulation();
    this.publish(next);
    this.endProduction();
  }

  endProduction({ forgetTerrainSubjects = false } = {}) {
    this.preview = null;
    this.selected = null;
    this.grab = null;
    this.held = new Set();
    this.holdHistory = new Set();
    this.terrainSelectionHistory = new WeakMap();
    if (forgetTerrainSubjects) {
      this.terrainSelection.clear();
      this.terrainSelectionKeys.clear();
    }
    this.production = false;
  }

  beginLive(plan) {
    if (this.mode !== "god") return false;
    this.completeProduction(plan);
    this.mode = "live";
    this.liveBase = this.document;
    return true;
  }

  endLive() {
    if (this.mode !== "live") return false;
    this.mode = "god";
    this.recordSimulation();
    return true;
  }

  applySimulationEntities(entities, terrain = this.document.terrain) {
    if (entities === this.document.entities) return;
    this.liveBase ??= this.document;
    this.document = this.candidate({ entities: sceneFollowAttachments(this.document.entities, entities, {
      terrain, held: this.held, simulation: true
    }) });
    this.sequence = this.document.revision;
  }

  recordSimulation() {
    if (this.liveBase && this.liveBase !== this.document) this.remember(this.liveBase);
    this.liveBase = null;
  }

  traverseHistory(back) {
    const from = back ? this.history : this.future;
    const to = back ? this.future : this.history;
    const simulationChanged = this.liveBase && this.liveBase !== this.document;
    if (!back && simulationChanged) {
      this.running = false;
      this.recordSimulation();
      return false;
    }
    const previous = back && simulationChanged ? this.liveBase : from.at(-1);
    if (!previous) return false;
    this.validate(previous);
    this.releaseGrab({ cancel: true });
    this.running = false;
    this.recordSimulation();
    from.pop();
    to.push(this.document);
    this.replaceDocument(previous);
    this.editEpoch++;
    this.preview = null;
    this.syncHeld();
    return true;
  }
}
