import { defineMessages } from "./runtime.js";

defineMessages("mod-runtime", [
  ["remove-confirmation", "MOD 3.0「{pack}」{version}を削除しますか？"],
  ["boot-failed", "MOD構成を読み込めません：{reason}"],
  ["boot-request-failed", "予約したMOD操作を完了できませんでした（{mode}）。{reason}"],
  ["bundled-resources-unreadable-count", "同梱MODリソースを読めません（{count}件）"],
  ["bundled-resources-unreadable", "同梱MODリソースを読めません"],
  ["bundled-catalog-unreadable", "同梱MODカタログを読み込めません（{path}）"],
  ["bundled-web-fallback", "この環境では同梱MODを使用しません（インストール済みMODのみ）"],
]);
