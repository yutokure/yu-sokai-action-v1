import { legacyFloorTypeCategory, legacyTextureCategory } from "./legacy-visual-registry.js";

const clampByte = value => Math.max(0, Math.min(255, Math.round(value)));

function tint(hex, amount) {
  const value = String(hex || "#808080").replace("#", "");
  const normalized = value.length === 3
    ? value.split("").map(part => part + part).join("")
    : value.padEnd(6, "0").slice(0, 6);
  const number = Number.parseInt(normalized, 16);
  const red = clampByte((number >> 16) + amount);
  const green = clampByte(((number >> 8) & 255) + amount);
  const blue = clampByte((number & 255) + amount);
  return `rgb(${red}, ${green}, ${blue})`;
}

function paletteTheme(id, name, palette, floorNames, wallNames, propNames) {
  const enemyFamilies = {
    castle: 0,
    verdant: 1,
    desert: 2,
    coast: 3,
    neon: 4,
    factory: 5,
    abstract: 6,
    void: 7
  };
  const floorColors = [
    palette.floor,
    tint(palette.floor, 10),
    tint(palette.floor, -10),
    palette.accentFloor,
    tint(palette.accentFloor, 12),
    tint(palette.accentFloor, -12),
    palette.wood,
    tint(palette.wood, 12),
    palette.earth,
    palette.green,
    palette.water,
    tint(palette.water, 15)
  ];
  const wallColors = [
    palette.wall,
    tint(palette.wall, 10),
    tint(palette.wall, -10),
    palette.wood,
    palette.metal,
    tint(palette.wall, 18),
    palette.green,
    tint(palette.metal, 15)
  ];
  const theme = {
    id,
    name,
    enemyFamily: enemyFamilies[id] ?? 0,
    glow: palette.glow,
    void: palette.void,
    minimap: {
      wall: tint(palette.wall, 8),
      floor: tint(palette.floor, 30),
      carpet: tint(palette.accentFloor, 35),
      wood: tint(palette.wood, 28),
      nature: tint(palette.green, 34),
      water: tint(palette.water, 35),
      unknown: "#050812"
    },
    floors: floorNames.map((materialName, index) => ({
      id: `${id}:floor:${index}`,
      name: materialName,
      color: floorColors[index],
      pattern: ["brick", "stone", "slab", "carpet", "carpet", "marble", "plank", "plank", "earth", "grass", "water", "bridge"][index],
      category: ["stone", "stone", "stone", "carpet", "carpet", "stone", "wood", "wood", "nature", "nature", "water", "wood"][index]
    })),
    walls: wallNames.map((materialName, index) => ({
      id: `${id}:wall:${index}`,
      name: materialName,
      color: wallColors[index],
      pattern: ["brick", "brick", "stone", "plank", "metal", "plaster", "hedge", "tech"][index]
    })),
    props: propNames.map((propName, index) => ({
      id: `${id}:prop:${index}`,
      name: propName,
      kind: ["crate", "barrel", "shelf", "banner", "flower", "grass", "statue", "light", "table", "weapon", "column", "fountain"][index % 12],
      blocking: false
    }))
  };
  theme.tileCellCapacity = theme.floors.length * 8 + theme.walls.length * 47 + theme.props.length * 4;
  return Object.freeze(theme);
}

const FLOOR_NAMES = [
  "主床", "装飾石床", "ひび割れ床", "主通路", "縁取り通路", "磨き床",
  "木床", "古木床", "土", "植生", "浅瀬", "橋"
];
const WALL_NAMES = ["主壁", "装飾壁", "古壁", "木仕切り", "金属柵", "内装壁", "生垣", "特殊壁"];
const PROP_NAMES = [
  "木箱", "樽", "棚", "旗", "花", "草", "像", "灯り", "机", "武器立て", "柱", "泉",
  "袋", "本", "椅子", "鎧立て", "祭壇", "植木", "燭台", "井戸", "門柱", "水門", "排水口", "アーチ"
];

export const VISUAL_THEMES = Object.freeze([
  paletteTheme("castle", "王都・蒼月", {
    floor: "#344d66", accentFloor: "#6a2642", wall: "#1b2b3d", wood: "#6c4932",
    earth: "#514638", green: "#3d6147", water: "#235d76", metal: "#596879",
    glow: "#9bd7ff", void: "#07111f"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("verdant", "翠緑の洞窟", {
    floor: "#315044", accentFloor: "#5b4831", wall: "#1a3228", wood: "#654833",
    earth: "#4a4430", green: "#3f7147", water: "#246773", metal: "#536661",
    glow: "#92eca9", void: "#07140e"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("desert", "黄金砂海", {
    floor: "#6d5737", accentFloor: "#7d392a", wall: "#3c2d1d", wood: "#755034",
    earth: "#785f39", green: "#627043", water: "#28758a", metal: "#776b58",
    glow: "#ffd57a", void: "#191006"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("coast", "群青海岸", {
    floor: "#2d5661", accentFloor: "#31536f", wall: "#183340", wood: "#735640",
    earth: "#5e5b4b", green: "#3f715c", water: "#1d7289", metal: "#526b76",
    glow: "#81f2ef", void: "#06141a"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("neon", "夜都ネオン", {
    floor: "#363a54", accentFloor: "#6c285f", wall: "#1d2032", wood: "#5d4556",
    earth: "#3f3b50", green: "#316d62", water: "#225f91", metal: "#56627a",
    glow: "#fa91ff", void: "#090816"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("factory", "機巧工廠", {
    floor: "#454c56", accentFloor: "#6b4b2e", wall: "#252a31", wood: "#684b37",
    earth: "#4d4639", green: "#4f6550", water: "#285d6a", metal: "#697681",
    glow: "#ffb96b", void: "#0c0e11"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("abstract", "抽象領域", {
    floor: "#47345f", accentFloor: "#6d2d6d", wall: "#271b36", wood: "#625064",
    earth: "#52405e", green: "#407361", water: "#3159a0", metal: "#655f83",
    glow: "#ff8add", void: "#10091b"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES),
  paletteTheme("void", "虚無界X", {
    floor: "#24223d", accentFloor: "#492d68", wall: "#0e0d1b", wood: "#4d3e58",
    earth: "#363146", green: "#315d57", water: "#223d73", metal: "#494866",
    glow: "#c3b5ff", void: "#030309"
  }, FLOOR_NAMES, WALL_NAMES, PROP_NAMES)
]);

const customThemes = new Map();

function safeColor(value, fallback) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function normalizeAtlasPages(rawPages) {
  return (Array.isArray(rawPages) ? rawPages : []).slice(0, 16).map((raw, index) => {
    const page = {
      id: String(raw.id || `page-${index}`),
      url: typeof raw.url === "string" ? raw.url : "",
      tileWidth: Math.max(1, Math.min(512, Math.floor(Number(raw.tileWidth) || 48))),
      tileHeight: Math.max(1, Math.min(512, Math.floor(Number(raw.tileHeight) || 48))),
      image: null
    };
    if (page.url && typeof Image === "function") {
      page.image = new Image();
      page.image.decoding = "async";
      page.image.src = page.url;
    }
    return page;
  }).filter(page => page.url);
}

function normalizeTileReference(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    page: String(raw.page || ""),
    x: Math.max(0, Math.floor(Number(raw.x) || 0)),
    y: Math.max(0, Math.floor(Number(raw.y) || 0)),
    width: Math.max(1, Math.min(512, Math.floor(Number(raw.width) || Number(raw.w) || 48))),
    height: Math.max(1, Math.min(512, Math.floor(Number(raw.height) || Number(raw.h) || 48)))
  };
}

export function buildVisualTheme(definition, namespace = "mod", stagedTheme = () => null) {
  if (!definition || typeof definition !== "object" || !definition.id) return null;
  const reference = definition.extends || 0;
  const base = definition.mode === "extend" ? stagedTheme(reference) || getVisualTheme(reference) : VISUAL_THEMES[0];
  const id = `${namespace}:${String(definition.id).replace(/[^a-z0-9_-]/gi, "-")}`;
  const palette = definition.palette || {};
  const suppliedFloors = Array.isArray(definition.floors) ? definition.floors.slice(0, 256) : [];
  const suppliedWalls = Array.isArray(definition.walls) ? definition.walls.slice(0, 256) : [];
  const suppliedProps = Array.isArray(definition.props) ? definition.props.slice(0, 512) : [];
  const floorSource = definition.mode === "extend" ? [...base.floors, ...suppliedFloors] : suppliedFloors;
  const wallSource = definition.mode === "extend" ? [...base.walls, ...suppliedWalls] : suppliedWalls;
  const propSource = definition.mode === "extend" ? [...base.props, ...suppliedProps] : suppliedProps;
  const atlasPages = normalizeAtlasPages(definition.atlasPages);
  const theme = {
    id,
    name: String(definition.name || definition.id).slice(0, 80),
    enemyFamily: Math.max(0, Math.min(7, Math.floor(Number(definition.enemyFamily ?? base.enemyFamily) || 0))),
    glow: safeColor(palette.glow, base.glow),
    void: safeColor(palette.void, base.void),
    minimap: Object.fromEntries(Object.entries({
      ...base.minimap,
      ...(definition.minimapPalette || {})
    }).map(([key, value]) => [key, safeColor(value, base.minimap[key] || base.minimap.floor)])),
    atlasPages,
    floors: (floorSource.length ? floorSource : base.floors).map((raw, index) => ({
      id: `${id}:floor:${index}`,
      name: String(raw.name || `床 ${index + 1}`).slice(0, 80),
      color: safeColor(raw.color, base.floors[index % base.floors.length].color),
      pattern: ["brick", "stone", "slab", "carpet", "marble", "plank", "earth", "grass", "water", "bridge"].includes(raw.pattern)
        ? raw.pattern
        : base.floors[index % base.floors.length].pattern,
      category: ["stone", "carpet", "wood", "nature", "water"].includes(raw.category)
        ? raw.category
        : base.floors[index % base.floors.length].category,
      tile: normalizeTileReference(raw.tile),
      variations: (Array.isArray(raw.variations) ? raw.variations : []).slice(0, 32).map(normalizeTileReference).filter(Boolean)
    })),
    walls: (wallSource.length ? wallSource : base.walls).map((raw, index) => ({
      id: `${id}:wall:${index}`,
      name: String(raw.name || `壁 ${index + 1}`).slice(0, 80),
      color: safeColor(raw.color, base.walls[index % base.walls.length].color),
      pattern: ["brick", "stone", "plank", "metal", "plaster", "hedge", "tech"].includes(raw.pattern)
        ? raw.pattern
        : base.walls[index % base.walls.length].pattern,
      tile: normalizeTileReference(raw.tile),
      variations: (Array.isArray(raw.variations) ? raw.variations : []).slice(0, 32).map(normalizeTileReference).filter(Boolean)
    })),
    props: (propSource.length ? propSource : base.props).map((raw, index) => ({
      id: `${id}:prop:${index}`,
      name: String(raw.name || `小物 ${index + 1}`).slice(0, 80),
      kind: ["crate", "barrel", "shelf", "banner", "flower", "grass", "statue", "light", "table", "weapon", "column", "fountain"].includes(raw.kind)
        ? raw.kind
        : base.props[index % base.props.length].kind,
      blocking: false
    })),
    placementProfiles: (Array.isArray(definition.placementProfiles) ? definition.placementProfiles : []).slice(0, 64).map(profile => ({
      id: String(profile.id || ""),
      density: Math.max(0, Math.min(1, Number(profile.density) || 0)),
      roomRoles: (Array.isArray(profile.roomRoles) ? profile.roomRoles : []).slice(0, 16).map(String)
    }))
  };
  theme.tileCellCapacity = theme.floors.length * 8 + theme.walls.length * 47 + theme.props.length * 4;
  return Object.freeze(theme);
}

export function publishVisualTheme(theme) {
  if (!theme) return null;
  customThemes.set(theme.id, theme);
  return theme.id;
}

export function registerVisualTheme(definition, namespace) {
  return publishVisualTheme(buildVisualTheme(definition, namespace));
}

export function unregisterVisualTheme(id) {
  customThemes.delete(id);
}

export function getVisualTheme(themeOrIndex = 0) {
  if (typeof themeOrIndex === "string") {
    return customThemes.get(themeOrIndex)
      || VISUAL_THEMES.find(theme => theme.id === themeOrIndex)
      || VISUAL_THEMES[0];
  }
  return VISUAL_THEMES[((Number(themeOrIndex) || 0) % VISUAL_THEMES.length + VISUAL_THEMES.length) % VISUAL_THEMES.length];
}

export function isVisualThemeRegistered(themeId) {
  const id = String(themeId || "");
  return customThemes.has(id) || VISUAL_THEMES.some(theme => theme.id === id);
}

function hash2(x, y, seed) {
  let hash = Math.imul((x + 1) ^ seed, 0x45d9f3b) ^ Math.imul((y + 7) ^ (seed >>> 3), 0x119de1f3);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x45d9f3b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function neighborMask(grid, x, y, value) {
  let mask = 0;
  if ((grid[y - 1]?.[x] ?? 1) === value) mask |= 1;
  if ((grid[y]?.[x + 1] ?? 1) === value) mask |= 2;
  if ((grid[y + 1]?.[x] ?? 1) === value) mask |= 4;
  if ((grid[y]?.[x - 1] ?? 1) === value) mask |= 8;
  return mask;
}

export function normalizedAutotileMask(grid, x, y, value) {
  const cardinal = neighborMask(grid, x, y, value);
  let mask = cardinal;
  if ((cardinal & 1) && (cardinal & 2) && (grid[y - 1]?.[x + 1] ?? 1) === value) mask |= 16;
  if ((cardinal & 2) && (cardinal & 4) && (grid[y + 1]?.[x + 1] ?? 1) === value) mask |= 32;
  if ((cardinal & 4) && (cardinal & 8) && (grid[y + 1]?.[x - 1] ?? 1) === value) mask |= 64;
  if ((cardinal & 8) && (cardinal & 1) && (grid[y - 1]?.[x - 1] ?? 1) === value) mask |= 128;
  return mask;
}

export const AUTOTILE_MASKS = Object.freeze(Array.from({ length: 256 }, (_, mask) => mask).filter(mask => {
  if ((mask & 16) && ((mask & 3) !== 3)) return false;
  if ((mask & 32) && ((mask & 6) !== 6)) return false;
  if ((mask & 64) && ((mask & 12) !== 12)) return false;
  if ((mask & 128) && ((mask & 9) !== 9)) return false;
  return true;
}));

function legacyFloorHint(map, x, y) {
  const raw = map.tileMeta?.floorTypes?.get(`${x},${y}`);
  return String(raw?.type || raw || "").toLowerCase();
}

function nearSafeZone(safeZones, x, y) {
  return safeZones.some(zone => Math.hypot(x + 0.5 - zone.x, y + 0.5 - zone.y) <= zone.radius);
}

function enhancedMaterial(category, hash, selected) {
  const preferred = {
    water: 10,
    bridge: 11,
    route: 6 + (hash % 2),
    ice: 2,
    volcanic: 8,
    corruption: 8,
    portal: 5,
    nature: 9,
    shrine: 4,
    abstract: 5,
    industrial: 2,
    medieval: 0,
    festive: 9,
    hazard: 8
  }[category];
  return Number.isFinite(preferred) ? preferred % selected.floors.length : null;
}

function presetDecalCategory(preset) {
  if (!preset || preset === "metadata-only") return null;
  if (/water|pool|coral|anemone/.test(preset)) return /coral|anemone/.test(preset) ? "reef" : "water";
  if (/frost/.test(preset)) return "ice";
  if (/obsidian/.test(preset)) return "volcanic";
  if (/contamination|stain/.test(preset)) return "corruption";
  if (/moss|leaf|reed/.test(preset)) return "nature";
  if (/tatami/.test(preset)) return "shrine";
  if (/grate|panel|circuit|warning|terminal|road/.test(preset)) return "industrial";
  if (/glyph|crystal|ring/.test(preset)) return "abstract";
  return "route";
}

export function decorateMapVisuals(map, { theme = 0, seed = map?.seed || 1, renderPlan = null, plain = false } = {}) {
  if (!map?.grid?.length) return map;
  const selected = getVisualTheme(theme);
  const enhanced = Boolean(renderPlan?.legacy && renderPlan.quality !== "off");
  const size = map.width * map.height;
  const floorMaterials = new Uint16Array(size);
  const wallMaterials = new Uint16Array(size);
  const wallMasks = new Uint8Array(size);
  const floorMasks = new Uint8Array(size);
  const roles = new Uint8Array(size);
  const props = new Map();
  const decals = new Map();
  const lighting = new Map();
  const chunkDecals = new Map();
  const chunkExtraProps = new Map();
  const safeZones = enhanced ? renderPlan.safeZones || [] : [];
  for (let y = 0; !plain && y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const index = y * map.width + x;
      const wall = Boolean(map.grid[y][x]);
      const hash = hash2(x, y, seed);
      const regionHash = hash2(Math.floor(x / 5), Math.floor(y / 5), seed ^ 0x6d2b79f5);
      if (wall) {
        wallMasks[index] = normalizedAutotileMask(map.grid, x, y, 1);
        wallMaterials[index] = Math.floor(regionHash / 97) % selected.walls.length;
        continue;
      }
      floorMasks[index] = neighborMask(map.grid, x, y, 0);
      const hint = legacyFloorHint(map, x, y);
      const hintCategory = enhanced && renderPlan.features.legacyVisualFloorTypes ? legacyFloorTypeCategory(hint) : null;
      const texture = map.tileMeta?.textures?.get(`${x},${y}`);
      const textureCategory = enhanced && renderPlan.features.legacyVisualTextures ? legacyTextureCategory(texture) : null;
      const wallNeighbors = 4 - [1, 2, 4, 8].filter(bit => floorMasks[index] & bit).length;
      const corridor = (floorMasks[index] === 5 || floorMasks[index] === 10);
      let role = corridor ? 1 : wallNeighbors >= 2 ? 2 : (hash % 17 === 0 ? 3 : 0);
      const regionRoll = regionHash % 100;
      let material = regionRoll < 62 ? 0 : regionRoll < 74 ? 1 : regionRoll < 83 ? 2 : regionRoll < 90 ? 6 : regionRoll < 95 ? 8 : 9;
      if (/bridge|plank-crossing/.test(hint)) material = 11;
      else if (/water|river|flood|ice|lava|poison/.test(hint)) material = 10;
      else if (/grass|flower|forest|nature|moss/.test(hint)) material = 9;
      else if (/wood|plank/.test(hint)) material = 6 + (hash % 2);
      else if (corridor) material = 3 + (regionHash % 2);
      else if (role === 3) material = 6 + (hash % 2);
      else if (hash % 31 === 0) material = 8 + (hash % 2);
      const mappedMaterial = enhancedMaterial(hintCategory, hash, selected);
      if (mappedMaterial !== null) material = mappedMaterial;
      floorMaterials[index] = material % selected.floors.length;
      roles[index] = role;
      if (wallNeighbors === 0 && hash % 41 === 0) {
        const prop = selected.props[(hash >>> 8) % selected.props.length];
        props.set(`${x},${y}`, { ...prop, variant: (hash >>> 16) & 3 });
      }
      if (enhanced) {
        const chunkKey = `${Math.floor(x / 8)},${Math.floor(y / 8)}`;
        const decalCount = chunkDecals.get(chunkKey) || 0;
        const profileDecal = presetDecalCategory(renderPlan.decalPreset);
        const decalCandidate = textureCategory || hintCategory || (profileDecal && hash % 23 === 0 ? profileDecal : null);
        if (decalCandidate && decalCount < renderPlan.budgets.staticDecalsPerChunk && hash % 5 <= 2) {
          decals.set(`${x},${y}`, Object.freeze({
            category: textureCategory || hintCategory,
            floorType: hint || null,
            texture: typeof texture === "string" ? texture : texture?.id || texture?.type || null,
            preset: renderPlan.decalPreset,
            variation: (hash >>> 12) & 7
          }));
          chunkDecals.set(chunkKey, decalCount + 1);
        }
        const extraPropCount = chunkExtraProps.get(chunkKey) || 0;
        const safe = corridor || wallNeighbors > 0 || nearSafeZone(safeZones, x, y);
        if (renderPlan.profileCode !== "I" && !safe && !props.has(`${x},${y}`) && extraPropCount < renderPlan.budgets.extraPropsPerChunk && hash % 43 === 0) {
          const profileOffset = (renderPlan.seed >>> 7) % selected.props.length;
          let prop = selected.props[(profileOffset + (hash >>> 15)) % selected.props.length];
          if (prop?.kind === "light") prop = selected.props.find(candidate => candidate.kind !== "light") || prop;
          props.set(`${x},${y}`, { ...prop, blocking: false, variant: (hash >>> 18) & 3, legacyExtra: true });
          chunkExtraProps.set(chunkKey, extraPropCount + 1);
        }
        if ((textureCategory === "glow" || hintCategory === "portal" || (renderPlan.profileCode !== "I" && hash % 193 === 0)) && !safe && lighting.size < Math.max(1, renderPlan.budgets.staticDecalsPerChunk)) {
          lighting.set(`${x},${y}`, Object.freeze({ color: selected.glow, strength: renderPlan.quality === "high" ? 0.18 : 0.11, variation: hash & 3 }));
        }
      }
    }
  }
  map.visual = {
    themeId: selected.id,
    floorMaterials,
    wallMaterials,
    wallMasks,
    floorMasks,
    roles,
    roomRoles: ["great-hall", "corridor", "storage-edge", "garden-special"],
    props,
    layers: {
      collision: map.grid,
      ground: floorMaterials,
      wall: wallMaterials,
      groundOverlay: floorMasks,
      decals,
      props,
      upperLayer: new Map(),
      lighting,
      minimap: floorMaterials
    },
    deterministicSeed: seed >>> 0,
    plan: renderPlan,
    version: enhanced ? 3 : 2
  };
  return map;
}

export function tileVisual(map, x, y, fallbackTheme = 0) {
  const theme = getVisualTheme(map?.visual?.themeId || fallbackTheme);
  const index = y * map.width + x;
  const wall = Boolean(map.grid[y][x]);
  return {
    theme,
    wall,
    mask: wall ? map.visual?.wallMasks?.[index] ?? 15 : map.visual?.floorMasks?.[index] ?? 15,
    material: wall
      ? theme.walls[map.visual?.wallMaterials?.[index] % theme.walls.length || 0]
      : theme.floors[map.visual?.floorMaterials?.[index] % theme.floors.length || 0],
    prop: map.visual?.props?.get(`${x},${y}`) || null,
    decal: map.visual?.layers?.decals?.get(`${x},${y}`) || null,
    lighting: map.visual?.layers?.lighting?.get(`${x},${y}`) || null,
    role: map.visual?.roles?.[index] || 0
  };
}

export function drawTileDecal(context, decal, x, y, size, theme) {
  if (!decal) return;
  const variation = decal.variation || 0;
  context.save();
  context.globalAlpha = 0.34;
  context.strokeStyle = theme.glow;
  context.fillStyle = theme.glow;
  context.lineWidth = Math.max(1, size / 30);
  if (["water", "reef"].includes(decal.category)) {
    for (let row = 0; row < 2; row++) {
      context.beginPath();
      context.moveTo(x + size * .14, y + size * (.35 + row * .28));
      context.quadraticCurveTo(x + size * .42, y + size * (.27 + row * .28), x + size * .72, y + size * (.35 + row * .28));
      context.quadraticCurveTo(x + size * .84, y + size * (.39 + row * .28), x + size * .9, y + size * (.34 + row * .28));
      context.stroke();
    }
  } else if (decal.category === "ice") {
    context.beginPath();
    context.moveTo(x + size * .12, y + size * .68);
    context.lineTo(x + size * .42, y + size * .45);
    context.lineTo(x + size * .34, y + size * .18);
    context.moveTo(x + size * .42, y + size * .45);
    context.lineTo(x + size * .78, y + size * .3);
    context.stroke();
  } else if (["volcanic", "corruption"].includes(decal.category)) {
    context.strokeStyle = decal.category === "volcanic" ? "#ff8a45" : "#ba6cff";
    context.beginPath();
    context.moveTo(x + size * .08, y + size * .28);
    context.lineTo(x + size * .34, y + size * .48);
    context.lineTo(x + size * .25, y + size * .83);
    context.moveTo(x + size * .34, y + size * .48);
    context.lineTo(x + size * .78, y + size * .62);
    context.stroke();
  } else if (["nature", "shrine", "festive"].includes(decal.category)) {
    for (let index = 0; index < 3; index++) {
      const px = x + size * (.2 + ((variation + index * 3) % 6) * .1);
      const py = y + size * (.22 + ((variation * 2 + index * 2) % 5) * .12);
      context.beginPath();
      context.ellipse(px, py, size * .08, size * .035, index, 0, Math.PI * 2);
      context.fill();
    }
  } else if (["abstract", "portal", "glow"].includes(decal.category)) {
    context.beginPath();
    context.arc(x + size / 2, y + size / 2, size * .23, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(x + size / 2, y + size / 2, size * .08, 0, Math.PI * 2);
    context.fill();
  } else if (["industrial", "route", "bridge", "medieval"].includes(decal.category)) {
    context.strokeRect(x + size * .14, y + size * .14, size * .72, size * .72);
    context.fillRect(x + size * .2, y + size * .2, size * .08, size * .08);
    context.fillRect(x + size * .72, y + size * .72, size * .08, size * .08);
  }
  context.restore();
}

export function drawTileLighting(context, lighting, x, y, size) {
  if (!lighting) return;
  context.save();
  context.globalCompositeOperation = "screen";
  context.globalAlpha = lighting.strength;
  context.fillStyle = lighting.color;
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size * (.26 + lighting.variation * .025), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function line(context, x1, y1, x2, y2, color, width = 1) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function drawFloorPattern(context, x, y, size, material, variation, elapsed) {
  const light = "rgba(255,255,255,.09)";
  const dark = "rgba(0,0,0,.14)";
  if (material.pattern === "brick" || material.pattern === "stone" || material.pattern === "slab") {
    const rows = material.pattern === "slab" ? 2 : 3;
    for (let row = 1; row < rows; row++) line(context, x, y + row * size / rows, x + size, y + row * size / rows, dark);
    const offset = variation & 1 ? size * 0.25 : size * 0.5;
    line(context, x + offset, y, x + offset, y + size / rows, light);
    line(context, x + size - offset, y + size / rows, x + size - offset, y + 2 * size / rows, light);
  } else if (material.pattern === "carpet") {
    context.fillStyle = "rgba(255,222,125,.18)";
    context.fillRect(x + 4, y + 3, size - 8, 2);
    context.fillRect(x + 4, y + size - 5, size - 8, 2);
    for (let step = 8; step < size - 7; step += 10) {
      context.fillRect(x + step, y + size / 2 - 1, 3, 3);
    }
  } else if (material.pattern === "marble") {
    line(context, x + 4, y + size * 0.72, x + size * 0.48, y + size * 0.28, light, 2);
    line(context, x + size * 0.46, y + size * 0.3, x + size - 4, y + size * 0.42, dark);
  } else if (material.pattern === "plank" || material.pattern === "bridge") {
    for (let step = 0; step < size; step += size / 4) line(context, x + step, y, x + step, y + size, dark);
    line(context, x, y + size * 0.28, x + size, y + size * 0.28, light);
    line(context, x, y + size * 0.72, x + size, y + size * 0.72, dark);
  } else if (material.pattern === "grass") {
    for (let step = 0; step < 5; step++) {
      const px = x + 5 + ((variation * 13 + step * 17) % Math.max(6, size - 10));
      const py = y + 8 + ((variation * 7 + step * 11) % Math.max(6, size - 14));
      line(context, px, py + 4, px + (step % 2 ? 2 : -2), py, light);
    }
  } else if (material.pattern === "earth") {
    context.fillStyle = dark;
    for (let step = 0; step < 4; step++) {
      const px = x + 6 + ((variation * 19 + step * 11) % Math.max(5, size - 12));
      const py = y + 7 + ((variation * 5 + step * 13) % Math.max(5, size - 14));
      context.fillRect(px, py, 3, 2);
    }
  } else if (material.pattern === "water") {
    const shift = (elapsed * 15 + variation * 3) % 12;
    for (let row = 0; row < 3; row++) {
      const py = y + 9 + row * 13;
      line(context, x + ((shift + row * 7) % 14), py, x + size - 6, py, "rgba(175,240,255,.24)", 2);
    }
  }
}

function drawWallPattern(context, x, y, size, material, mask, variation) {
  const light = "rgba(255,255,255,.12)";
  const dark = "rgba(0,0,0,.28)";
  if (material.pattern === "brick" || material.pattern === "stone") {
    for (let row = 1; row < 4; row++) line(context, x, y + row * size / 4, x + size, y + row * size / 4, dark);
    const half = size / 2;
    line(context, x + (variation & 1 ? half * 0.6 : half), y, x + (variation & 1 ? half * 0.6 : half), y + size / 4, light);
    line(context, x + half * 0.45, y + size / 4, x + half * 0.45, y + size / 2, light);
    line(context, x + half * 1.25, y + size / 2, x + half * 1.25, y + size * 0.75, light);
  } else if (material.pattern === "plank") {
    for (let step = 8; step < size; step += 10) line(context, x + step, y, x + step, y + size, dark);
  } else if (material.pattern === "metal" || material.pattern === "tech") {
    context.strokeStyle = light;
    context.strokeRect(x + 5, y + 5, size - 10, size - 10);
    context.fillStyle = light;
    context.fillRect(x + 7, y + 7, 3, 3);
    context.fillRect(x + size - 10, y + size - 10, 3, 3);
  } else if (material.pattern === "hedge") {
    context.fillStyle = light;
    for (let step = 0; step < 5; step++) {
      context.beginPath();
      context.arc(x + 7 + (step * 13 + variation * 3) % (size - 10), y + 9 + (step * 11) % (size - 14), 5, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.fillStyle = "rgba(255,255,255,.16)";
  if (!(mask & 1)) context.fillRect(x, y, size, 4);
  if (!(mask & 8)) context.fillRect(x, y, 4, size);
  context.fillStyle = "rgba(0,0,0,.3)";
  if (!(mask & 4)) context.fillRect(x, y + size - 6, size, 6);
  if (!(mask & 2)) context.fillRect(x + size - 5, y, 5, size);
}

export function drawTileSurface(context, map, x, y, screenX, screenY, size, fallbackTheme, elapsed = 0) {
  const visual = tileVisual(map, x, y, fallbackTheme);
  const variation = hash2(x, y, map.visual?.deterministicSeed || map.seed || 1) & 255;
  context.fillStyle = visual.material.color;
  context.fillRect(screenX, screenY, size + 1, size + 1);
  const references = visual.material.variations?.length ? visual.material.variations : visual.material.tile ? [visual.material.tile] : [];
  const reference = references.length ? references[variation % references.length] : null;
  const page = reference ? visual.theme.atlasPages?.find(candidate => candidate.id === reference.page) : null;
  const atlasReady = Boolean(page?.image?.complete && page.image.naturalWidth);
  if (atlasReady) {
    context.drawImage(
      page.image,
      reference.x,
      reference.y,
      reference.width,
      reference.height,
      screenX,
      screenY,
      size,
      size
    );
  }
  if (visual.wall) drawWallPattern(context, screenX, screenY, size, visual.material, visual.mask, variation);
  else if (!atlasReady || visual.material.pattern === "water") drawFloorPattern(context, screenX, screenY, size, visual.material, variation, elapsed);
  context.strokeStyle = visual.wall ? "rgba(0,0,0,.16)" : "rgba(255,255,255,.035)";
  context.strokeRect(screenX, screenY, size, size);
  return visual;
}

export function drawTileProp(context, prop, x, y, size, theme, elapsed = 0) {
  if (!prop) return;
  const centerX = x + size / 2;
  const centerY = y + size / 2;
  context.save();
  context.translate(centerX, centerY);
  context.lineWidth = Math.max(1, size / 24);
  context.strokeStyle = "rgba(8,10,14,.7)";
  if (prop.kind === "crate") {
    context.fillStyle = "#805638";
    context.fillRect(-size * .25, -size * .2, size * .5, size * .45);
    context.strokeRect(-size * .25, -size * .2, size * .5, size * .45);
    line(context, -size * .22, -size * .16, size * .22, size * .2, "rgba(255,226,176,.22)", 2);
    line(context, size * .22, -size * .16, -size * .22, size * .2, "rgba(255,226,176,.22)", 2);
  } else if (prop.kind === "barrel") {
    context.fillStyle = "#765035";
    context.beginPath();
    context.ellipse(0, 0, size * .2, size * .28, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    line(context, -size * .18, -size * .08, size * .18, -size * .08, "#a78968", 2);
    line(context, -size * .18, size * .1, size * .18, size * .1, "#a78968", 2);
  } else if (prop.kind === "flower" || prop.kind === "grass") {
    context.strokeStyle = "#5fa067";
    for (let index = 0; index < 4; index++) {
      const px = -size * .18 + index * size * .12;
      line(context, px, size * .2, px + (index % 2 ? 3 : -3), -size * .04, "#6da878", 2);
      if (prop.kind === "flower") {
        context.fillStyle = ["#ffd783", "#f08ba8", "#cf9cff"][index % 3];
        context.beginPath();
        context.arc(px + (index % 2 ? 3 : -3), -size * .08, size * .05, 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (prop.kind === "light") {
    context.fillStyle = theme.glow;
    context.shadowColor = theme.glow;
    context.shadowBlur = 8 + Math.sin(elapsed * 5) * 2;
    context.fillRect(-size * .05, -size * .15, size * .1, size * .22);
  } else if (prop.kind === "banner") {
    context.fillStyle = "#7e2946";
    context.fillRect(-size * .15, -size * .34, size * .3, size * .48);
    context.fillStyle = "#e4bd62";
    context.fillRect(-size * .03, -size * .27, size * .06, size * .3);
  } else if (prop.kind === "statue" || prop.kind === "column") {
    context.fillStyle = "#9ba4ad";
    context.fillRect(-size * .13, -size * .27, size * .26, size * .5);
    context.fillRect(-size * .2, size * .17, size * .4, size * .09);
  } else if (prop.kind === "fountain") {
    context.fillStyle = "#315f78";
    context.beginPath();
    context.ellipse(0, size * .08, size * .3, size * .17, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "rgba(170,235,255,.65)";
    context.fillRect(-2, -size * .25, 4, size * .28);
  } else {
    context.fillStyle = "#72523f";
    context.fillRect(-size * .23, -size * .12, size * .46, size * .28);
    context.strokeRect(-size * .23, -size * .12, size * .46, size * .28);
  }
  context.restore();
}

export function minimapTileColor(map, x, y, fallbackTheme = 0) {
  const visual = tileVisual(map, x, y, fallbackTheme);
  if (visual.wall) return visual.theme.minimap.wall;
  return visual.theme.minimap[visual.material.category] || visual.theme.minimap.floor;
}
