export const HERO_DIRECTIONS = Object.freeze([
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
  "north",
  "north-east"
]);

export const HERO_ACTIONS = Object.freeze({
  idle: Object.freeze({ frames: 1, duration: 250 }),
  run: Object.freeze({ frames: 2, duration: 110 }),
  sword: Object.freeze({ frames: 1, duration: 300 }),
  gun: Object.freeze({ frames: 1, duration: 300 }),
  hit: Object.freeze({ frames: 1, duration: 180 })
});

const EIGHTH_TURN = Math.PI / 4;

export function angleToHeroDirection(angle) {
  const numeric = Number(angle);
  if (!Number.isFinite(numeric)) return "south";
  const normalized = ((numeric % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const index = Math.floor(normalized / EIGHTH_TURN + 0.5 + 1e-12) % HERO_DIRECTIONS.length;
  return HERO_DIRECTIONS[index];
}

export function heroFrameId(action, direction, frameIndex = 0) {
  return `hero.${action}.${direction}.${Math.max(0, Math.floor(Number(frameIndex) || 0))}`;
}

export function isUsableHeroFrame(frame, atlas = null) {
  if (!frame || typeof frame !== "object") return false;
  const integerFields = ["x", "y", "width", "height", "pivotX", "pivotY", "index", "duration"];
  if (!integerFields.every(field => Number.isInteger(frame[field]))) return false;
  if (frame.x < 0 || frame.y < 0 || frame.width <= 0 || frame.height <= 0) return false;
  if (frame.pivotX < 0 || frame.pivotX > frame.width || frame.pivotY < 0 || frame.pivotY > frame.height) return false;
  if (!HERO_DIRECTIONS.includes(frame.direction) || !HERO_ACTIONS[frame.action]) return false;
  if (atlas) {
    if (!Number.isInteger(atlas.width) || !Number.isInteger(atlas.height)) return false;
    if (frame.x + frame.width > atlas.width || frame.y + frame.height > atlas.height) return false;
  }
  return true;
}

export function validateHeroManifest(manifest) {
  if (!manifest || typeof manifest !== "object" || ![1, 2].includes(manifest.version)) return false;
  if (!manifest.atlas || !manifest.frames || !manifest.animations || !manifest.variants) return false;
  if (!Number.isInteger(manifest.atlas.width) || !Number.isInteger(manifest.atlas.height)) return false;
  if (manifest.atlas.width <= 0 || manifest.atlas.height <= 0) return false;
  if (!Number.isFinite(manifest.render?.scale) || manifest.render.scale <= 0) return false;
  for (const direction of HERO_DIRECTIONS) {
    for (const [action, specification] of Object.entries(HERO_ACTIONS)) {
      for (let index = 0; index < specification.frames; index += 1) {
        const id = heroFrameId(action, direction, index);
        const frame = manifest.frames[id];
        if (!isUsableHeroFrame(frame, manifest.atlas)) return false;
        if (frame.action !== action || frame.direction !== direction || frame.index !== index) return false;
        if (!manifest.animations[action]?.[direction]?.includes(id)) return false;
        if (manifest.version >= 2 && action === "run") {
          if (!["coreAnchorX", "coreAnchorY", "footAnchorX", "footAnchorY", "verticalLift"]
            .every(field => Number.isInteger(frame[field]))) return false;
          if (typeof frame.grounded !== "boolean") return false;
          if (frame.grounded !== (index === 0) || frame.verticalLift !== (index === 1 ? 2 : 0)) return false;
        }
      }
    }
  }
  if (!["normal", "gold"].every(variant => typeof manifest.variants[variant]?.image === "string")) return false;
  if (manifest.version === 1) return true;
  if (!["normal", "gold"].every(variant => {
    const portrait = manifest.portraits?.[variant];
    return typeof portrait?.image === "string"
      && Number.isInteger(portrait.width)
      && Number.isInteger(portrait.height)
      && portrait.width > 0
      && portrait.height > 0;
  })) return false;
  return ["sword", "gun"].every(action => {
    const weapon = manifest.weaponLayers?.[action];
    if (weapon?.renderer !== "image" || typeof weapon.image !== "string") return false;
    if (!["width", "height", "handleX", "handleY"].every(field => Number.isInteger(weapon[field]))) return false;
    if (!Number.isFinite(weapon.scale) || weapon.scale <= 0) return false;
    return HERO_DIRECTIONS.every(direction => {
      const origin = weapon.origins?.[direction];
      return Number.isFinite(origin?.x) && Number.isFinite(origin?.y);
    });
  });
}

export function getHeroFrame(manifest, action, direction, frameIndex = 0) {
  if (!validateHeroManifest(manifest)) return null;
  const safeDirection = HERO_DIRECTIONS.includes(direction) ? direction : "south";
  const safeAction = HERO_ACTIONS[action] ? action : "idle";
  const animation = manifest.animations[safeAction]?.[safeDirection] || [];
  const normalizedIndex = animation.length
    ? ((Math.floor(Number(frameIndex) || 0) % animation.length) + animation.length) % animation.length
    : 0;
  const direct = manifest.frames[animation[normalizedIndex]];
  if (isUsableHeroFrame(direct, manifest.atlas)) return direct;
  const directionalIdle = manifest.frames[heroFrameId("idle", safeDirection, 0)];
  if (isUsableHeroFrame(directionalIdle, manifest.atlas)) return directionalIdle;
  const southIdle = manifest.frames[heroFrameId("idle", "south", 0)];
  return isUsableHeroFrame(southIdle, manifest.atlas) ? southIdle : null;
}

export function heroActionDirection(player) {
  const actionLocked = Number(player?.actionTime) > 0 && ["sword", "gun", "hit", "switch"].includes(player?.action);
  const angle = actionLocked ? player?.actionFacing : player?.facing;
  return angleToHeroDirection(angle);
}

export function heroAnimationFrame(player, manifest) {
  const action = HERO_ACTIONS[player?.action]
    ? player.action
    : Number(player?.actionTime) > 0
      ? "idle"
      : player?.moving
        ? "run"
        : "idle";
  const direction = heroActionDirection(player);
  const animation = manifest?.animations?.[action]?.[direction] || [];
  if (animation.length <= 1) return 0;
  return Math.floor(Math.max(0, Number(player?.animation) || 0)) % animation.length;
}
