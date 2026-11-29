import "../localization/ja-workshop-scene.js";
import { t } from "../localization/index.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { rotatedObjectSize } from "../core-visuals/bindings.js";
import { createMapFragment } from "../worldgen3/map-fragment.js";
import { sceneCellIndex, sceneObjectCells } from "./scene.js";

const MAX_OBJECT_EDGE = Math.max(...CORE_VISUAL_LIBRARY.list("object").map(asset => {
  const { width, height } = rotatedObjectSize(asset.footprint, 0);
  return Math.max(width, height);
}));

export function terrainSubjectRecord(terrain, kind, index) {
  const slot = terrain[kind + "Map"][index];
  if (!slot) return null;
  const binding = terrain[kind + "Bindings"][slot];
  const asset = binding && CORE_VISUAL_LIBRARY.asset(binding.asset, { required: false });
  if (asset?.kind !== kind) return null;
  const { width } = terrain.bounds;
  const entity = {
    kind, asset: asset.id, assetRef: Object.freeze({ type: "proceduralAsset", id: asset.id }),
    x: index % width + 0.5, y: Math.floor(index / width) + 0.5, appearance: binding.appearance,
    ...(kind === "object" && { collision: binding.collision, attachments: binding.attachments })
  };
  const covered = kind === "object" ? sceneObjectCells(entity).map(cell => sceneCellIndex(terrain, cell)) : [index];
  return { key: `${kind}:${index}`, index, binding, entity, covered };
}

function* objectsCovering(terrain, index) {
  const { width } = terrain.bounds;
  const x = index % width, y = Math.floor(index / width);
  for (let row = y; row >= Math.max(0, y - MAX_OBJECT_EDGE + 1); row--) {
    for (let column = x; column >= Math.max(0, x - MAX_OBJECT_EDGE + 1); column--) {
      const record = terrainSubjectRecord(terrain, "object", row * width + column);
      if (record?.covered.includes(index)) yield record;
    }
  }
}

export function* terrainSubjectRecordsAt(terrain, position, kind) {
  const index = sceneCellIndex(terrain, position);
  if (index < 0) return;
  if (kind == null || kind === "decoration") {
    const decoration = terrainSubjectRecord(terrain, "decoration", index);
    if (decoration) yield decoration;
  }
  if (kind == null || kind === "object") yield* objectsCovering(terrain, index);
}

export function hasUnattributedTerrainCollision(document) {
  // An older work could acquire bound objects through a region stamp without
  // recording ownership. Its base map's source alone cannot establish ownership.
  return document.terrain.compatibility?.collisionSource !== "host-derived";
}

export function terrainSubjectIssue(document, record) {
  const { terrain } = document;
  const { index, entity, covered } = record;
  if (entity.kind === "decoration") return "";
  if (covered.some(cell => cell < 0 || terrain.wallMask[cell])) return t("workshop-scene.terrain-subjects.boundary-object");
  if (entity.collision === "passable") return terrain.objectCollisionMask[index]
    ? t("workshop-scene.terrain-subjects.blocked-overlap") : "";
  if (hasUnattributedTerrainCollision(document)) {
    return t("workshop-scene.terrain-subjects.terrain-collision");
  }
  for (const cell of covered) {
    if (terrain.protectedRouteMask[cell] || !terrain.objectCollisionMask[cell]) {
      return t("workshop-scene.terrain-subjects.passage-object");
    }
    for (const neighbor of objectsCovering(terrain, cell)) {
      if (neighbor.index !== index && neighbor.entity.collision === "blocking") {
        return t("workshop-scene.terrain-subjects.object-overlap");
      }
    }
  }
  return "";
}

export function liftTerrainSubjects(document, selections) {
  if (!selections.length) return document;
  const terrain = createMapFragment(document.terrain.bounds, document.terrain);
  const entities = [...document.entities];
  let nextEntityId = document.nextEntityId;
  for (const { record, entity } of selections) {
    const issue = terrainSubjectIssue(document, record);
    if (issue) throw Object.assign(new Error(issue), { position: entity });
    terrain[entity.kind + "Map"][record.index] = 0;
    if (entity.collision === "blocking") for (const cell of record.covered) terrain.objectCollisionMask[cell] = 0;
    entities.push(entity);
    nextEntityId = Math.max(nextEntityId, entity.id + 1);
  }
  return { ...document, terrain, entities: Object.freeze(entities), nextEntityId };
}
