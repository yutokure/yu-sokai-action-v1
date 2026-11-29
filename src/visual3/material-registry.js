import { AUTOTILE_KEY_FORMAT, WALL_TEXTURE_TRANSFORM } from "./autotile.js";

function color(value, fallback = "#808080") {
  return typeof value === "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value) ? value : fallback;
}

function tileReference(value) {
  if (!value || typeof value !== "object") return null;
  return Object.freeze({
    page: String(value.page || ""),
    x: Math.max(0, Math.floor(Number(value.x) || 0)),
    y: Math.max(0, Math.floor(Number(value.y) || 0)),
    width: Math.max(1, Math.floor(Number(value.width) || 1)),
    height: Math.max(1, Math.floor(Number(value.height) || 1))
  });
}

function normalizeMaterial(packId, setId, kind, raw, index) {
  const localId = String(raw?.id || `${kind}-${index}`);
  const id = `${packId}:${setId}:${kind}:${localId}`;
  const tile = tileReference(raw?.tile);
  const variations = (Array.isArray(raw?.variations) ? raw.variations : []).slice(0, 32).map(tileReference).filter(Boolean);
  const autotile = Object.fromEntries(Object.entries(raw?.autotile || {}).map(([mask, value]) => [String(mask), tileReference(value)]).filter(([, value]) => value));
  const autotileKeyFormat = raw?.autotileKeyFormat === undefined
    ? (Object.keys(autotile).length ? AUTOTILE_KEY_FORMAT.RAW_MASK : null)
    : raw.autotileKeyFormat;
  return Object.freeze({
    id,
    localId,
    name: String(raw?.name || localId).slice(0, 120),
    category: String(raw?.category || kind),
    color: color(raw?.color),
    representativeColor: color(raw?.representativeColor, color(raw?.color)),
    runtimeId: raw?.runtimeId ? String(raw.runtimeId) : null,
    proceduralAsset: raw?.proceduralAsset ? String(raw.proceduralAsset) : null,
    semanticTags: Object.freeze([...(raw?.semanticTags || [])].map(String)),
    traits: Object.freeze([...(raw?.traits || [])].map(String)),
    topology: String(raw?.topology || (kind === "wall" ? "wall" : "fill")),
    role: String(raw?.role || (kind === "wall" ? "barrier" : "surface")),
    hasMinimapRole: Boolean(raw?.minimapRole),
    minimapRole: String(raw?.minimapRole || kind),
    walkability: String(raw?.walkability || "unspecified"),
    tile,
    variations: Object.freeze(variations),
    autotile: Object.freeze(autotile),
    autotileKeyFormat,
    wallTextureTransform: kind === "wall" && raw?.wallTextureTransform === WALL_TEXTURE_TRANSFORM.GRID_MIRROR
      ? WALL_TEXTURE_TRANSFORM.GRID_MIRROR : null,
    connectGroup: String(raw?.connectGroup || id),
    transitionPriority: Math.max(-1000, Math.min(1000, Math.floor(Number(raw?.transitionPriority) || 0))),
    proceduralOverlay: raw?.proceduralOverlay === undefined ? !tile && !raw?.proceduralAsset : Boolean(raw.proceduralOverlay)
  });
}

function normalizeAtlasReference(packId, value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  const text = String(value);
  return text.includes(":") || !packId ? text : `${packId}:${text}`;
}

export class MaterialRegistry3 {
  constructor() {
    this.sets = new Map();
    this.materials = new Map();
    this.revision = 0;
  }

  register(packId, definition, { replace = false } = {}) {
    const id = definition.id.includes(":") ? definition.id : `${packId}:${definition.id}`;
    if (this.sets.has(id) && !replace) throw new Error(`Material Setが重複しています: ${id}`);
    if (replace && this.sets.has(id)) {
      const previous = this.sets.get(id);
      for (const material of [...(previous?.floors || []), ...(previous?.walls || [])]) this.materials.delete(material.id);
    }
    const localId = definition.localId || definition.id.split(":").at(-1);
    const floors = (definition.floors || []).map((raw, index) => normalizeMaterial(packId, localId, "floor", raw, index));
    const walls = (definition.walls || []).map((raw, index) => normalizeMaterial(packId, localId, "wall", raw, index));
    if (!floors.length || !walls.length) throw new Error(`Material Setには床と壁が必要です: ${id}`);
    const set = Object.freeze({
      id,
      name: String(definition.name || localId).slice(0, 120),
      atlas: normalizeAtlasReference(packId, definition.atlas),
      floors: Object.freeze(floors),
      walls: Object.freeze(walls),
      minimap: Object.freeze({ ...(definition.minimap || {}) })
    });
    this.sets.set(id, set);
    for (const material of [...floors, ...walls]) this.materials.set(material.id, material);
    this.revision += 1;
    return id;
  }

  getSet(id) {
    return this.sets.get(String(id)) || null;
  }

  hasSet(id) {
    return this.sets.has(String(id));
  }

  getMaterialInSet(setId, kind, localId) {
    const set = this.getSet(setId);
    if (!set || !["floor", "wall"].includes(kind)) return null;
    return (kind === "wall" ? set.walls : set.floors).find(material => (
      material.localId === String(localId)
      || material.id === String(localId)
      || material.id.endsWith(`:${String(localId)}`)
    )) || null;
  }

  getMaterial(id) {
    return this.materials.get(String(id)) || null;
  }
}
