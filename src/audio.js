// Sound contract only. The user-supplied BGM/SFX package can replace this
// provider without changing combat code or save data.
let provider = null;

export const AUDIO_CUES = Object.freeze({
  sword: "attack.sword",
  gun: "attack.gun",
  playerHit: "combat.player-hit",
  enemyHit: "combat.enemy-hit",
  enemyHitHeavy: "combat.enemy-hit-heavy",
  enemyDefeat: "combat.enemy-defeat",
  bossDefeat: "combat.boss-defeat",
  enemyClear: "combat.enemy-clear",
  playerDeath: "combat.player-death",
  healthRecover: "progress.health-recover",
  levelUp: "progress.level-up",
  awakening: "progress.awakening",
  footstep: "movement.footstep",
  stairs: "progress.stairs",
  menu: "ui.menu",
  dungeonBgm: "bgm.dungeon",
  bossBgm: "bgm.boss"
});

export function setAudioProvider(nextProvider) {
  provider = nextProvider && typeof nextProvider === "object" ? nextProvider : null;
}

export function playSfx(cue) {
  if (typeof provider?.playSfx !== "function") return false;
  provider.playSfx(cue);
  return true;
}

export function playBgm(cue, options) {
  if (typeof provider?.playBgm !== "function") return false;
  provider.playBgm(cue, options);
  return true;
}

export function stopBgm() {
  if (typeof provider?.stopBgm !== "function") return false;
  provider.stopBgm();
  return true;
}

export function playAmbient(cue, options = {}) {
  if (typeof provider?.playAmbient !== "function") return false;
  provider.playAmbient(cue, options);
  return true;
}

export function stopAmbient(cue) {
  if (typeof provider?.stopAmbient !== "function") return false;
  provider.stopAmbient(cue);
  return true;
}
