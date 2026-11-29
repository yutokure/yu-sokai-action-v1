# ローカルの検証手順

GitHub CI はオーナーの方針により廃止されています。変更した箇所に応じて、リポジトリのルートから次の検証を実行してください。

- ブラウザー版の管理済み配布と Runtime の整合は `npm run runtime:check` で確認します。Git のコミットに含まれる設定とマニフェストを照合します。
- ソースツリーの Runtime は `npm run runtime:check:source`、MOD Schema は `npm run schema:check` で確認します。
- 個別の挙動は `node --test tests/対象.test.mjs` で確認します。`npm test` は総合検証を実行します。 同梱パックを読むテストには、`npm run tauri:prepare -- --target=windows` で生成するパッケージが必要です。
- Windows と Android の配布を作る場合は、各プラットフォームで前提チェックを実行してから、Windows、Android の順にビルドします。 [ネイティブ版のビルド手順](DEVELOPMENT.md#デスクトップandroid-アプリtauri-2)

検証結果を共有するときは、対象コミット、実行したコマンド、入力、結果を添えてください。
