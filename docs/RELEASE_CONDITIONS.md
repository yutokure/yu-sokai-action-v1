# 正式リリース条件

最終更新: v1.1.2 候補（2026-12-08）

正式リリース（GitHub Releases への公開）を行う前に、以下をすべて満たすこと。
1つでも未達の項目があれば、リリースを公開してはならない。

## 1. 必須条件

| # | 条件 | 確認方法 | v1.1.2 候補の状態 |
| --- | --- | --- | --- |
| 1 | 自動テスト PASS | `npm test`（`node --test tests/*.test.mjs` と `test:tauri`） | **PASS**（Node 1549 件 / Rust 121 件、失敗 0） |
| 2 | カタログ完全性検査 PASS | `npm run mme:catalog:check`（`Result: PASS` / `First Failed Stage: none`） | **PASS**（13/13） |
| 3 | アセットサイズ監査 PASS | `npm run assets:response-size`（`ok: true`、128 MiB 超なし） | **PASS**（最大 42,759,558 B） |
| 4 | 独立レビュー PASS | 実装担当以外のレビュー。P0/P1 指摘が残っていないこと | **PASS**（P0 4 件・P1 2 件を修正、再レビューで残存なし） |
| 5 | Windows 正式ビルド成功 | `.\build-all.ps1 -WindowsOnly` | **ビルド成功**。ただし成果物が Low ラベルを継承しており配布不可（下記 §5） |
| 6 | Android 正式ビルド成功 | `.\build-all.ps1 -AndroidOnly` | **未実施（今回の対象外）** |
| 7 | Windows 実機確認 PASS | オーナーによる起動・プレイ確認 | **未実施** |
| 8 | Android 実機確認 PASS | オーナーによる起動・プレイ確認 | **未実施（今回の対象外）** |
| 9 | ADB logcat による OOM・クラッシュ確認 PASS | 起動〜MME 一覧〜出撃〜階層移動で `FATAL EXCEPTION` / `OutOfMemoryError` / `UnsatisfiedLinkError` が出ないこと | **未実施（今回の対象外）** |
| 10 | 実機確認済み成果物と公開成果物の SHA-256 一致 | 実機で確認した APK / EXE の SHA-256 と、公開したファイルの SHA-256 が一致すること | **未実施** |

条件 6〜9 は v1.1.2 の今回の作業範囲外である。したがって **今回の成果物は正式リリースではない。**

### 5. Windows 成果物の Low ラベル（既知の環境問題）

`dist/` は OneDrive 配下にあり、明示的な Low 整合性ラベルを継承しています。ビルドは成功しますが、
`build-all.ps1` の Integrity 判定は `blocked`（`low-artifact: … is NOT distributable`）を返します。
これは今回の変更に起因するものではなく、以前から記録されている環境問題です。

配布判定を満たすには、**ラベルのない場所でビルドする**か、成果物をラベルのない場所へコピーして
起動確認する必要があります。スクリプトはラベルを変更しません（自動昇格・ラベル変更は禁止）。

## 2. 判断に関する禁止事項

- **Node.js 上の性能測定やメモリ測定だけで、Android 実機の安全性を保証したと判断してはならない。**
  v1.1.1 では Node.js 上で起動時のパース時間を測り「重大な設計変更は不要」と判断したが、
  Android 固有の制約（Java ヒープ上限 256 MiB に対する単一 `byte[]` 確保）は Node.js では再現しない。
  同じ判断を繰り返さないこと。
- 実機確認を行っていない成果物について「修正済み」「正式リリース済み」と記述してはならない。
- アセットサイズ監査のしきい値は安全を保証する値ではない。64 MiB 超は WARN、128 MiB 超は FAIL とし、
  WARN が出た場合はレビューで妥当性を説明すること。

## 3. リリース手順

```powershell
# 1. カタログとフロントエンドの用意（冪等）
npm run mme:catalog:stage
npm run runtime:prepare
# 単体の監査だけを回す場合は、監査対象のツリーをステージしておく
node tools/stage-tauri-dist.mjs --windows
# （正式ビルドでは tauri build の前処理が同じステージを行う）

# 2. 検査
npm test
npm run mme:catalog:check
npm run assets:response-size
# Android 専用機など片方のツリーしか無い場合:
#   node tools/asset-response-size-audit.mjs --tree=tauri-dist --allow-missing-trees

# 3. 独立レビュー（実装担当以外）

# 4. ビルド（Windows と Android を分けて実行する）
.\build-all.ps1 -WindowsOnly
.\build-all.ps1 -AndroidOnly

# 5. 実機確認（各プラットフォーム）
#    Windows: 起動、MME 一覧 144 件、出撃、階層移動、音楽
#    Android: 同項目 + `adb logcat -b crash -d -v threadtime` に
#             FATAL EXCEPTION / OutOfMemoryError が出ないこと

# 6. 成果物 SHA-256 の記録と照合
```

> `build-all.ps1 -WindowsOnly` は Android の署名環境変数を要求しません。
> `-AndroidOnly` は `YU_ANDROID_RELEASE_STORE_FILE` / `..._STORE_PASSWORD` /
> `..._KEY_ALIAS` / `..._KEY_PASSWORD` の 4 つすべてが必要です（未設定なら Gradle を呼ぶ前に停止します）。

## 4. 関連文書

- [v1.1.2 Android OOM 修正記録](V1_1_2_ANDROID_OOM_FIX.md)
- [Android v1.1.1 クラッシュ調査報告](../reports/android-v1.1.1-crash/REPORT.md)
- [開発の入口](DEVELOPMENT.md)
- [既知の問題と制約](player/KNOWN_ISSUES.md)
