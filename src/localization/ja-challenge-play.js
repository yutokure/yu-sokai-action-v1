import { defineMessages } from "./index.js";

const draft = Object.freeze({ provisional: true });

defineMessages("challenge", [
  ["menu.worlds", "チャレンジ ― 世界選択"],
  ["menu.dungeons", "迷宮選択"],
  ["menu.detail", "迷宮の詳細"],
  ["menu.depart", "出撃"],
  ["menu.resume", "チャレンジを再開　{dungeon} {floor}F", { floor: "integer" }],
  ["menu.legacy", "旧形式のチャレンジ保存"],
  ["menu.retry", "この階から再試行"],
  ["menu.end", "保存してチャレンジを終了"],
  ["menu.result-return", "チャレンジに戻る"],
  ["menu.end-saved", "最後の保存から再開できる状態で終了"],
  ["menu.end-confirm", "今回の未保存の進み具合を残さず、最後の保存を保持しますか？", undefined, draft],
  ["menu.first-dungeon", "初心者の森に挑戦する"],
  ["menu.level", "{dungeon}　推奨 Lv{level}", { level: "integer" }],
  ["menu.record", "最高到達 {floor}F ／ クリア {count}回", { floor: "integer", count: "integer" }],
  ["menu.unplayed", "未出撃"],
  ["menu.summary", "{world}　推奨 Lv{level}　全{floors}階", { level: "integer", floors: "integer" }],
  ["menu.hero-level", "主人公 Lv{level}で出撃", { level: "integer" }],
  ["menu.replace", "現在のチャレンジの続きから遊べなくなります。新しい迷宮へ出撃しますか？", undefined, draft],
  ["notice.loading", "迷宮を準備しています…", undefined, draft],
  ["notice.failed", "迷宮を開けませんでした。保存から再試行できます。", undefined, draft],
  ["notice.save-failed", "チャレンジを保存できませんでした。再試行してください。", undefined, draft],
  ["notice.legacy", "以前のチャレンジ保存は再開できません。攻略記録は引き継がれます。", undefined, draft],
  ["notice.other-tab", "別の画面がチャレンジの保存を使用中です。操作を終えてから再試行してください。", undefined, draft],
  ["notice.changed", "チャレンジの保存が更新されました。もう一度選択してください。", undefined, draft],
  ["notice.clear", "{dungeon}をクリアしました。", undefined, draft],
  ["notice.entered", "{dungeon}　{floor} / {total}F", { floor: "integer", total: "integer" }],
  ["notice.stairs", "階段が開きました。", undefined, draft],
  ["notice.configuration", "保存時とMOD構成が異なります。保存時の構成に戻してください。", undefined, draft]
]);
