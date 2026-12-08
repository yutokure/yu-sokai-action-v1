# 開発者向け案内

## ソースからブラウザーで起動する

Node.js を用意し、このリポジトリを Git でクローンしてから、ルートで実行します。

```sh
npm start
```

起動ログのアドレスをブラウザーで開きます。既定は `http://127.0.0.1:4173` です。`npm start` と `node server.mjs` は同じ入口を使い、管理済み原本から同梱パックと配布用Runtimeを準備します。起動せずに配布とRuntimeを準備する場合は `npm run mme:prepare` を使います。 [管理済みRuntimeの復元手順](mme/distribution/MANAGED-RUNTIME-LIFECYCLE-v2.md)

ブラウザー版で Fantasy Realms などの同梱MODを使う場合は、`npm ci` の後に `npm run tauri:prepare -- --target=windows` で配布用パッケージを生成します。

### MME配布カタログ（Issue #7 / v1.1.2）

配布カタログは2つの形があります。**製品が使うのは圧縮された配信物だけ**です。

| 形 | パス | 役割 |
| --- | --- | --- |
| 認証済み gzip 原本（追跡） | `distribution/mme/archives/catalog.json.gz` | 正本。42,759,558 バイト |
| **配信物**（ビルド生成物） | `src/mme-distribution.generated.json.gz` | 原本のバイトコピー。フロントエンドが取得し WebView で展開する |
| 展開物（ビルド・監査用の生成物） | `src/mme-distribution.generated.json` | 322,022,288 バイト。**製品経路には入らない** |

展開物を製品へ同梱してはいけません。Tauri の Android 実装は応答本文を 1 個の Java `byte[]` として確保するため、322 MB のレスポンスはヒープ上限超過で起動時クラッシュになります（[v1.1.2 修正記録](V1_1_2_ANDROID_OOM_FIX.md)）。`writeRuntimeRelease` は展開物を封印対象から除外し、`stage-tauri-dist.mjs` はフロントエンドへコピーしません。`tools/asset-response-size-audit.mjs` が混入を検出します。

どちらも GitHub のファイルサイズ上限を超えるため追跡していません。`distribution.v1.json` と `manifest.json` と圧縮原本が正本です。

```sh
npm run mme:catalog:stage    # 認証済み原本から gzip 配信物と展開物を用意（冪等）
npm run mme:catalog:verify   # 展開物が宣言と一致するか確認
npm run mme:catalog:check    # 完全性診断（不一致なら exit 1）
npm run assets:response-size # 単一レスポンス最大容量の監査（128 MiB 超で exit 1）
```

`npm start`、`npm test`、`npm run runtime:prepare`、`build-all.ps1`、`tauri build` の前処理は、いずれも最初にこの用意を行います。生成物を手で編集しないでください。封印（`writeRuntimeRelease`）は宣言SHA・World ID集合・カテゴリ・パッケージを照合し、一致しない場合は build ID を発行しません。詳細は [v1.1.1 修正記録](V1_1_1_MME_WORLD_CATALOG_FIX.md) と [v1.1.2 修正記録](V1_1_2_ANDROID_OOM_FIX.md)。

ブラウザーの保存はプロファイルとアドレスに紐づきます。以前と別のアドレスを使う場合は、移行前にバックアップを取り、JSONで読み込めます。 [保存データを移す](player/SAVE_DATA.md)

## 実装の入口

| 調べたいこと | 入口 |
| --- | --- |
| ブラウザーの起動・画面遷移・冒険の進行 | [画面の入口](../index.html) · [ゲーム本体](../src/main.js) |
| 設定と保存・再開 | [設定](../src/settings.js) · [保存処理](../src/database.js) · [保存データの移行形式](../src/save-transfer.js) · [モードごとの保存契約](ADVENTURE_SAVE_OWNERS.md) |
| MOD・WorldGen・MME | [MOD 3.0仕様](MOD_3_0_SPEC.md) · [WorldGen 4.5の実装構成](WORLDGEN_4_5_IMPLEMENTATION.md) · [配布Runtime契約](mme/distribution/MANAGED-RUNTIME-LIFECYCLE-v2.md) |
| ガイド・実践・翻訳 | [ガイド原稿](../src/guide/articles/) · [実践チュートリアル](../src/tutorial/) · [言語レジストリ](../src/localization/locales.js) |
| デスクトップ・Android | [Tauri設定](../src-tauri/tauri.conf.json) · [Android向け設定](../src-tauri/tauri.android.conf.json) · [ネイティブ実装](../src-tauri/src/) |

## デスクトップ／Android アプリ（Tauri 2）

Windows のビルド機に Node.js、Rustのstable MSVCツールチェーン、Visual Studio Build ToolsのC++デスクトップ開発ツール、WebView2 Runtimeを用意します。Android ビルドには JDK、Android SDK・NDK、対応するRustターゲットも必要です。環境に合わせて `JAVA_HOME`、`ANDROID_HOME`、`NDK_HOME` を設定します。Windows 上で Android のネイティブライブラリを配置するには、開発者モードでシンボリックリンクを使えるようにします。

依存関係はリポジトリのルートで `npm ci` を実行して導入します。セットアップ済みの環境では、`npm run tauri dev` で開発用ウィンドウを起動できます。Android の Gradle プロジェクトは `src-tauri/gen/android/` に同梱しています。

Windows と Android のビルドは、共有の生成先を使うため直列に実行します。

```powershell
.\build-all.ps1 -WindowsOnly
.\build-all.ps1 -AndroidOnly
```

Windows は実行ファイルと NSIS インストーラー、Android は直接配布用の APK とストア向けに保管する AAB を作ります。Tauri の前処理が各ターゲットの実行用ファイルと同梱MODを用意します。正式配布では、承認済みコミットを `-CandidateSha` で指定し、成果物の版・署名・ハッシュと既存出力との分離をリリース手順で確認します。 [ビルドスクリプト](../build-all.ps1)

### Cargo キャッシュとチェックアウトの移動

`build-all.ps1` は共有の `CARGO_TARGET_DIR`（既定 `%USERPROFILE%\.cargo-target`）を使います。path 依存クレート（`src-tauri/vendor/tauri-plugin-fs` など）のビルドスクリプト出力は**絶対パスを埋め込む**ため、ツリーを別の場所へ移動して同じキャッシュを使い回すと、次のビルドが旧パスを読みに行って失敗します（例: `failed to read plugin permissions: ... C:\ysa-build\...\permissions\app.toml`）。

`build-all.ps1` は `CARGO_TARGET_DIR` 内の `.yu-sokai-checkout-path.json` に前回のチェックアウトパスを記録し、**現在のパスと一致しない場合は、旧パスを埋め込んだビルド単位（`build/<unit>` と `.fingerprint/<unit>`）だけを自動的に無効化**します。依存クレートのキャッシュ（`release/deps`）はそのまま再利用するため、フルコンパイルにはなりません。

- 事前確認（`-Preflight`）では検出と報告のみ行い、キャッシュを変更しません。
- 記録がない状態で成果物だけが残っている場合は警告を出します。その場合は `cargo clean --release -p tauri-plugin-fs -p yu-sokai-action` を実行してください。

Android の正式ビルドでは、ビルドを実行するプロセス環境に署名設定を4項目まとめて渡します。

- `YU_ANDROID_RELEASE_STORE_FILE` は、リポジトリ外に保管したキーストアの絶対パスです。
- `YU_ANDROID_RELEASE_STORE_PASSWORD` は、キーストアのパスワードです。
- `YU_ANDROID_RELEASE_KEY_ALIAS` は、署名鍵のエイリアスです。
- `YU_ANDROID_RELEASE_KEY_PASSWORD` は、署名鍵のパスワードです。

アプリ ID は `com.yutokure.yusokaiaction` のままです。正式ビルドのスクリプトは Gradle の構成キャッシュを無効にします。Gradle を直接実行して署名する場合は、`--no-configuration-cache` を付けるか、`GRADLE_OPTS` に `-Dorg.gradle.configuration-cache=false` を設定します。署名設定は実行環境で管理し、ログとリポジトリに残さないでください。

正式ビルドの前に、Windows と Android でそれぞれ `-Preflight -CandidateSha <承認済みコミットのSHA>` を追加して前提条件を確認します。Windows から順に `-Preflight` を外して実行し、各成果物の版、署名、SHA-256 を確認します。電子説明書 ZIP は `node tools/render-player-manual.mjs --html --release` で生成します。

正式ビルドは Tauri の `devtools` feature を有効にしているため、Windows の正式 exe でもプレイヤーが `Ctrl+Shift+I` で開発者コンソールを開けます。起動時に自動で開くことはなく、CSP、asset protocol、IPC 権限はこのために変更していません。Android とブラウザー版には専用のショートカットを入れていません。バグ報告やMOD開発で使う手順は [FAQ](player/FAQ.md#windows-版で開発者コンソールを開く) に記載しています。

## 変更に応じて検証する

- 特定の挙動は `node --test tests/対象.test.mjs` で確認します。既存の対象テストや関連する検証器は `package.json` と検証方針を参照してください。
- 配布Runtimeの整合は `npm run runtime:check`、MOD Schemaは `npm run schema:check` を使います。横断的な診断の入口は `npm test` です。
- GitHub CI は廃止済みです。提出する証拠には、ソースのSHA、元入力、コマンドと実際の結果を記録します。 [ローカル検証方針](LOCAL_VALIDATION_POLICY.md)
