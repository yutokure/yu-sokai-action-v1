import { normalizeAppearance, normalizeColor, normalizeHsv, stableStringify } from "./appearance.js";
import { CORE_VISUAL_LIBRARY } from "./catalog.js";

export const BINDING_LIMITS = Object.freeze({ floor: 256, wall: 256, object: 512, decoration: 512 });
const COLLISIONS = new Set(["blocking", "passable"]);
const ATTACHMENT_TYPES = new Set(["surface", "top-small", "front", "side", "hanging", "branch", "socket", "screen", "emitter"]);

function materialSemanticId(binding) {
  if (binding.asset) return binding.asset;
  if (binding.materialSet && binding.material) return `${binding.materialSet}/${binding.material}`;
  return null;
}

function normalizeAttachments(asset, raw, library) {
  if (raw === undefined) return Object.freeze([]);
  if (!Array.isArray(raw) || raw.length > 4) throw new Error("objects allow at most four attachments");
  const slots = new Map((asset.attachmentSlots || []).map(slot => [slot.id, slot]));
  const seen = new Set();
  return Object.freeze(raw.map((attachment, index) => {
    if (!attachment || typeof attachment !== "object") throw new Error(`attachment ${index} must be an object`);
    if (attachment.attachments || attachment.attachment) throw new Error("recursive attachments are forbidden");
    const slot = slots.get(String(attachment.slot));
    if (!slot || !ATTACHMENT_TYPES.has(slot.type)) throw new Error(`unsupported attachment slot: ${attachment.slot}`);
    if (seen.has(slot.id)) throw new Error(`attachment slot is used more than once: ${slot.id}`);
    seen.add(slot.id);
    const decoration = library.asset(attachment.asset);
    if (decoration.kind !== "decoration") throw new Error("only procedural decorations can be attached");
    return Object.freeze({ slot: slot.id, asset: decoration.id, appearance: normalizeAppearance(decoration, attachment.appearance || {}) });
  }));
}

export function normalizeBinding(kind, raw, { library = CORE_VISUAL_LIBRARY } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${kind} binding must be an object`);
  const asset = raw.asset ? library.asset(raw.asset) : null;
  if (asset && asset.kind !== kind) throw new Error(`${raw.asset} cannot be used as a ${kind} binding`);
  if (["floor", "wall"].includes(kind) && !asset && !(raw.materialSet && raw.material)) throw new Error(`${kind} binding requires asset or materialSet/material`);
  if (["object", "decoration"].includes(kind) && !asset) throw new Error(`${kind} binding requires a core asset`);
  if (kind === "object" && !COLLISIONS.has(raw.collision)) throw new Error("object collision must explicitly be blocking or passable");
  if (kind === "decoration" && raw.collision !== undefined) throw new Error("decorations are always non-colliding");
  const appearance = asset ? normalizeAppearance(asset, { ...(raw.appearance || {}), orientation: raw.orientation ?? raw.appearance?.orientation ?? 0 }) : Object.freeze({
    palette: Object.freeze({}), state: "normal", variant: 0, orientation: 0,
    hsv: normalizeHsv(raw.appearance?.hsv),
    tint: normalizeColor(raw.appearance?.tint || "#ffffff", `${kind} binding tint`)
  });
  const result = {
    ...(asset ? { asset: asset.id } : { materialSet: String(raw.materialSet), material: String(raw.material) }),
    appearance,
    ...(kind === "object" ? { collision: raw.collision, orientation: appearance.orientation, attachments: normalizeAttachments(asset, raw.attachments, library) } : {})
  };
  return Object.freeze(result);
}

export function stableBindingKey(kind, binding) {
  return stableStringify({ kind, semanticId: materialSemanticId(binding), appearance: binding.appearance, collision: binding.collision || null, orientation: binding.orientation || 0, attachments: binding.attachments || [] });
}

export function normalizeBindingTable(kind, raw = {}, options = {}) {
  const maximum = BINDING_LIMITS[kind];
  const entries = Array.isArray(raw) ? raw.map((binding, index) => [index, binding]) : Object.entries(raw || {});
  if (entries.length > maximum) throw new Error(`${kind} bindings exceed the ${maximum} entry limit`);
  const table = [];
  if (["object", "decoration"].includes(kind)) table[0] = null;
  for (const [rawIndex, binding] of entries) {
    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 0 || index >= maximum) throw new Error(`${kind} binding index is invalid: ${rawIndex}`);
    if (["object", "decoration"].includes(kind) && index === 0) {
      if (binding !== null && binding !== undefined) throw new Error(`${kind} binding index 0 is reserved for empty`);
      continue;
    }
    if (binding === null || binding === undefined) continue;
    table[index] = normalizeBinding(kind, binding, options);
  }
  return table;
}

export function mergeBindingTable(kind, target, source) {
  const result = target;
  const byKey = new Map();
  for (let index = 0; index < result.length; index++) if (result[index]) byKey.set(stableBindingKey(kind, result[index]), index);
  const indices = new Map();
  for (let index = 0; index < source.length; index++) {
    const binding = source[index];
    if (!binding) continue;
    const key = stableBindingKey(kind, binding);
    let targetIndex = byKey.get(key);
    if (targetIndex === undefined) {
      targetIndex = result.length;
      while (result[targetIndex]) targetIndex += 1;
      if (targetIndex >= BINDING_LIMITS[kind]) throw new Error(`${kind} binding merge exceeds ${BINDING_LIMITS[kind]}`);
      result[targetIndex] = binding;
      byKey.set(key, targetIndex);
    }
    indices.set(index, targetIndex);
  }
  return indices;
}

export function bindingSemantic(binding) {
  if (!binding) return null;
  return Object.freeze({
    id: materialSemanticId(binding),
    state: binding.appearance?.state || "normal",
    variant: binding.appearance?.variant || 0,
    orientation: binding.orientation ?? binding.appearance?.orientation ?? 0,
    collision: binding.collision || null,
    appearance: binding.appearance || null,
    attachments: binding.attachments || Object.freeze([])
  });
}

export function rotatedObjectFootprint(footprint, orientation = 0) {
  if (![0, 90, 180, 270].includes(orientation)) throw new Error(`orientation must be 0, 90, 180, or 270: ${orientation}`);
  if (!Array.isArray(footprint) || footprint.length === 0) throw new Error("object footprint must contain at least one cell");
  const points = footprint.map(([x, y]) => orientation === 90 ? [-y, x] : orientation === 180 ? [-x, -y] : orientation === 270 ? [y, -x] : [x, y]);
  const minX = Math.min(...points.map(point => point[0])), minY = Math.min(...points.map(point => point[1]));
  return points.map(([x, y]) => [x - minX, y - minY]);
}

export function rotatedObjectSize(footprint, orientation) {
  const points = rotatedObjectFootprint(footprint, orientation);
  return { width: Math.max(...points.map(([x]) => x)) + 1, height: Math.max(...points.map(([, y]) => y)) + 1 };
}

export function rotatedSurfacePoint(x, y, orientation) {
  if (orientation === 90) return { x: 1 - y, y: x };
  if (orientation === 180) return { x: 1 - x, y: 1 - y };
  if (orientation === 270) return { x: y, y: 1 - x };
  return { x, y };
}

export function applyObjectCollisionMask(fragment, { library = CORE_VISUAL_LIBRARY, strictBounds = true } = {}) {
  fragment.objectCollisionMask.fill(0);
  const { width, height } = fragment.bounds;
  for (let index = 0; index < fragment.objectMap.length; index++) {
    const binding = fragment.objectBindings?.[fragment.objectMap[index]];
    if (!binding || binding.collision !== "blocking") continue;
    const asset = library.asset(binding.asset);
    const anchorX = index % width, anchorY = Math.floor(index / width);
    for (const [dx, dy] of rotatedObjectFootprint(asset.footprint, binding.orientation)) {
      const x = anchorX + dx, y = anchorY + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) {
        if (strictBounds) throw new Error(`${asset.id} footprint leaves fragment at ${fragment.bounds.x + x},${fragment.bounds.y + y}`);
        continue;
      }
      fragment.objectCollisionMask[y * width + x] = 1;
    }
  }
  return fragment.objectCollisionMask;
}

export function validateObjectPlacements(fragment, {
  library = CORE_VISUAL_LIBRARY, onBlockingOverlap = null, onInvalidFootprint = null
} = {}) {
  const errors = [];
  const occupied = new Map();
  const anchors = onBlockingOverlap ? new Map() : null;
  const { width, height } = fragment.bounds;
  for (let index = 0; index < fragment.objectMap.length; index++) {
    const bindingIndex = fragment.objectMap[index];
    if (!bindingIndex) continue;
    const binding = fragment.objectBindings?.[bindingIndex];
    if (!binding) { errors.push(`object cell ${index} references missing binding ${bindingIndex}`); continue; }
    const asset = library.asset(binding.asset);
    const anchorX = index % width, anchorY = Math.floor(index / width);
    for (const [dx, dy] of rotatedObjectFootprint(asset.footprint, binding.orientation)) {
      const x = anchorX + dx, y = anchorY + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) {
        errors.push(`${asset.id} footprint leaves map at ${x},${y}`);
        onInvalidFootprint?.(index);
        continue;
      }
      const cell = y * width + x;
      if (fragment.wallMask[cell]) {
        errors.push(`${asset.id} overlaps wall at ${x},${y}`);
        onInvalidFootprint?.(index);
      }
      if (binding.collision !== "blocking") continue;
      if (occupied.has(cell)) {
        errors.push(`${asset.id} overlaps ${occupied.get(cell)} at ${x},${y}`);
        onBlockingOverlap?.(index, anchors.get(cell));
      }
      occupied.set(cell, asset.id);
      anchors?.set(cell, index);
    }
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors), occupied: Object.freeze([...occupied.entries()]) });
}
