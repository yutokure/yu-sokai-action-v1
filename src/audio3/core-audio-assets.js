// Core game audio asset registry.
// 「Yuソーカイアクション用音アセット」のファイル名が示す用途をそのままマッピングする。
// 音源側で音量が調整済みのため、再生時の音量はすべて 1.0（個別補正なし）。
// URL は index.html（ドキュメントルート）基準の相対パス。

export const BGM_BATTLE = "assets/audio/bgm/bgm-battle.ogg";
export const BGM_FALLBACK = "assets/audio/bgm/bgm-calm-home.ogg";

// テーマ／レガシープロファイル → 使用曲プール（階シードで決定論的に選択）。
export const BGM_POOLS = Object.freeze({
  // 王都・中世・東アジア系
  castle: Object.freeze([
    "assets/audio/bgm/bgm-town-home.ogg",
    "assets/audio/bgm/bgm-calm-childhood-friends.ogg",
    "assets/audio/bgm/bgm-town-time-stands-still.ogg",
    "assets/audio/bgm/bgm-calm-home.ogg"
  ]),
  CM: Object.freeze([
    "assets/audio/bgm/bgm-town-home.ogg",
    "assets/audio/bgm/bgm-calm-childhood-friends.ogg",
    "assets/audio/bgm/bgm-town-time-stands-still.ogg",
    "assets/audio/bgm/bgm-calm-home.ogg"
  ]),
  CE: Object.freeze([
    "assets/audio/bgm/bgm-calm-innocence.ogg",
    "assets/audio/bgm/bgm-calm-home.ogg"
  ]),
  // 森・草原・自然系
  verdant: Object.freeze([
    "assets/audio/bgm/bgm-exploration-grasslands.ogg",
    "assets/audio/bgm/bgm-calm-summer-memories.ogg"
  ]),
  VF: Object.freeze([
    "assets/audio/bgm/bgm-exploration-grasslands.ogg",
    "assets/audio/bgm/bgm-calm-summer-memories.ogg"
  ]),
  VS: Object.freeze(["assets/audio/bgm/bgm-exploration-tropical-island.ogg"]),
  CR: Object.freeze(["assets/audio/bgm/bgm-exploration-tropical-island.ogg"]),
  // 砂漠・西部劇系
  desert: Object.freeze(["assets/audio/bgm/bgm-calm-peaceful-days.ogg"]),
  DA: Object.freeze(["assets/audio/bgm/bgm-calm-peaceful-days.ogg"]),
  // 火山・鉱山系
  DV: Object.freeze(["assets/audio/bgm/bgm-exploration-mines.ogg"]),
  // 海岸・水辺系
  coast: Object.freeze([
    "assets/audio/bgm/bgm-town-sunshine-coast.ogg",
    "assets/audio/bgm/bgm-calm-summer-memories.ogg"
  ]),
  CW: Object.freeze([
    "assets/audio/bgm/bgm-town-sunshine-coast.ogg",
    "assets/audio/bgm/bgm-calm-summer-memories.ogg"
  ]),
  // 氷雪・夜の平原系
  CI: Object.freeze(["assets/audio/bgm/bgm-exploration-prairie-nights.ogg"]),
  // ネオン・都市系
  neon: Object.freeze([
    "assets/audio/bgm/bgm-s31-robotic-city.ogg",
    "assets/audio/bgm/bgm-town-bazaar.ogg"
  ]),
  NC: Object.freeze([
    "assets/audio/bgm/bgm-s31-robotic-city.ogg",
    "assets/audio/bgm/bgm-town-bazaar.ogg"
  ]),
  // 宇宙・サイバー空間系
  NS: Object.freeze(["assets/audio/bgm/bgm-s31-production.ogg"]),
  // 工場・SF施設系
  factory: Object.freeze(["assets/audio/bgm/bgm-exploration-military-base.ogg"]),
  FI: Object.freeze(["assets/audio/bgm/bgm-exploration-military-base.ogg"]),
  FL: Object.freeze(["assets/audio/bgm/bgm-exploration-military-base.ogg"]),
  // おとぎ話・不思議な場所系
  AD: Object.freeze([
    "assets/audio/bgm/bgm-calm-sand-castles.ogg",
    "assets/audio/bgm/bgm-exploration-sneaking.ogg"
  ]),
  // 抽象領域系
  abstract: Object.freeze(["assets/audio/bgm/bgm-abstract-realm.ogg"]),
  AG: Object.freeze(["assets/audio/bgm/bgm-abstract-realm.ogg"]),
  // 虚無界・ホラー系
  void: Object.freeze([
    "assets/audio/bgm/bgm-evil-ancient-evil.ogg",
    "assets/audio/bgm/bgm-evil-apocalypse.ogg"
  ]),
  XC: Object.freeze([
    "assets/audio/bgm/bgm-evil-ancient-evil.ogg",
    "assets/audio/bgm/bgm-evil-apocalypse.ogg"
  ]),
  XH: Object.freeze(["assets/audio/bgm/bgm-evil-catacombs.ogg"]),
  XP: Object.freeze(["assets/audio/bgm/bgm-evil-whispers.ogg"]),
  // その他・フォールバック
  I: Object.freeze(["assets/audio/bgm/bgm-calm-home.ogg"])
});

// cue → 効果音ファイル。音量はすべて 1.0。
export const SFX_FILES = Object.freeze({
  "attack.sword": "assets/audio/se/se-attack-hit.wav",
  "attack.gun": "assets/audio/se/se-attack-hit.wav",
  "combat.player-hit": "assets/audio/se/se-attack-hit.wav",
  "combat.enemy-hit": "assets/audio/se/se-attack-hit.wav",
  "combat.enemy-hit-heavy": "assets/audio/se/se-attack-hit.wav",
  "combat.enemy-defeat": "assets/audio/se/se-enemy-defeat.ogg",
  "combat.boss-defeat": "assets/audio/se/se-enemy-defeat.ogg",
  "combat.enemy-clear": "assets/audio/se/se-enemy-clear.ogg",
  "combat.player-death": "assets/audio/se/se-player-death.wav",
  "progress.health-recover": "assets/audio/se/se-health-recover.wav",
  "progress.level-up": "assets/audio/se/se-level-up.ogg",
  "progress.awakening": "assets/audio/se/se-level-up.ogg",
  "ui.menu": "assets/audio/se/se-ui-confirm.ogg",
  "movement.footstep": "assets/audio/se/se-footstep.wav"
});

// 同じファイルを使い分ける cue の再生レート（音程の差別化のみ。音量は不変）。
export const SFX_PLAYBACK_RATES = Object.freeze({
  "attack.sword": 1.25,
  "attack.gun": 1.12,
  "combat.player-hit": 0.9,
  "combat.enemy-hit-heavy": 0.78,
  "combat.boss-defeat": 0.8
});

function unique(values) {
  return [...new Set(values)];
}

export const CORE_AUDIO_FILES = Object.freeze(unique([
  BGM_BATTLE,
  BGM_FALLBACK,
  ...Object.values(BGM_POOLS).flat(),
  ...Object.values(SFX_FILES)
]));
