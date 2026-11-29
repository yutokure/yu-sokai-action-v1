import { defineMessages } from "./runtime.js";

defineMessages("save", [
  ["invalid-json", "JSONとして読めません"],
  ["invalid-format", "保存データの形式が違います"],
  ["wrong-game", "このファイルはYuソーカイアクションの保存データではありません"],
  ["unsupported-version", "対応していない保存データのバージョンです（対応：v{version}）"],
  ["missing-progress", "保存データに進行状況が含まれていません"],
  ["download-started", "ダウンロードを開始しました。端末でファイルを確認してください"],
  ["resume-kept", "{name}の再開データは残ります。"],
  ["resume-discarded", "{name}の再開データを破棄します。"],
  ["resume-replaced", "{name}の再開データを新しいワールドと階層に置き換えます。"],
  ["departure-impact", "{destination}に出撃して、共通セーブの現在の冒険設定と出撃記録を更新します。{changes} 主人公の成長とムゲンジゲンの保存は保持します。"],
  ["overwrite-confirmation", "現在の主人公のデータ、各モードの保存、設定を「{file}」の内容で上書きしますか？"]
]);
