# v1.1.2 Android 起動時 OOM の修正記録

- 対象: Yuソーカイアクション v1.1.2（Windows / Android / ブラウザ共通の MME 配布カタログ経路）
- 前提となる調査: [`reports/android-v1.1.1-crash/REPORT.md`](../reports/android-v1.1.1-crash/REPORT.md)
- スコープ: F-1（gzip 配信と WebView 展開）、F-5（最大アセットサイズ監査とリリース条件）
- スコープ外: F-2（カタログのシャード化・遅延読み込み）、F-6（シャード化に伴う統合監査）

## 1. 何が起きていたか

v1.1.1 は MME ワールドを 84 件から 144 件へ増やし、配布カタログは 102,927,176 バイトから
322,022,288 バイトになりました。フロントエンドはこの JSON を**静的 import** していたため、
アプリ起動時に必ず 1 回、322 MB のレスポンスを取得していました。

Tauri の Android 実装では、カスタムプロトコルの応答本文が丸ごと 1 個の Java `byte[]` に変換されます。

```
RustWebViewClient.shouldInterceptRequest
  -> Rust.handleRequest (native)
     -> wry 0.55.1 src/android/binding.rs:234
        let byte_array = env.byte_array_from_slice(bytes)?;   // 本文全体を 1 配列で確保
```

実機（Android 13, SCG01）のアプリヒープ成長上限は `268,435,456` バイトでした。要求サイズとの対応は次のとおりです。

```
カタログ実バイト長                      322,022,288
+ ART 配列ヘッダ (12)                 = 322,022,300   ← logcat 1 行目
+ 8 バイト境界へ丸め (4)              = 322,022,304   ← logcat 2 行目 / FATAL EXCEPTION
ヒープ成長上限                         268,435,456
```

結果、`java.lang.OutOfMemoryError` が main スレッドで発生し、起動から約 1.5〜1.8 秒で
プロセスが終了していました（実機で 7/7 再現、`reason=4 (APP CRASH(EXCEPTION))`）。

**圧縮して同梱するだけでは解決しません。** Tauri はバイナリ内の Brotli 圧縮を
`EmbeddedAssets::get` で展開してから応答を作るため、Java 側に渡る時点では元のサイズに戻ります。

## 2. 修正の方針（F-1）

1. **配信物を認証済み gzip 原本そのものにする。** `distribution/mme/archives/catalog.json.gz`
   （42,759,558 バイト、SHA-256 `063f0cc8…`）をバイト単位で `src/mme-distribution.generated.json.gz`
   へ複製して配信します。再圧縮はしません。
2. **展開は WebView 側で行う。** Java 側を通過するのは圧縮された 42,759,558 バイトだけです。
   上限 268,435,456 バイトに対して十分な余裕があります。
3. **展開後カタログは製品経路から外す。** 322 MB の展開物はビルド・監査用の生成物としてのみ残し、
   `runtime-release.json` の封印対象からも、`tauri-dist` / `tauri-dist-windows` からも除外します。

### 2.1 配信経路の確認（圧縮状態で Java 側へ渡ること）

| 確認点 | 結果 |
|---|---|
| Tauri のアセット配置 | フロントエンドは `tauri::generate_context!` により `.so` / `.exe` へ埋め込み。`assets/` には `bundled-mods` のみ |
| アセット URL | `new URL('./mme-distribution.generated.json.gz', import.meta.url)` |
| MIME タイプ | `tauri_utils::mime_type::MimeType::parse` が拡張子から決定（`.gz` は `application/gzip` 系）。**`Content-Type` のみ** |
| Content-Encoding | `tauri/src/protocol/tauri.rs` は `CONTENT_TYPE` しか設定しない。**`Content-Encoding` は付与されない** |
| wry のカスタムプロトコル処理 | `handle_request` は Rust 側が返したバイト列をそのまま `byte_array_from_slice` へ渡す |
| WebView の自動展開 | `Content-Encoding` が無いため発生しない。二重展開の余地なし |
| ブラウザ（`server.mjs`） | `types` に `.gz` の登録が無く `application/octet-stream`、`Content-Encoding` も付与しない |
| Windows（WebView2） | 同じく `Content-Encoding` なし。展開は JS 側のみ |

**結論**: 3 環境すべてで、Java/ネットワーク層を通過するのは圧縮された 42,759,558 バイトです。
展開は `src/mme-distribution-source.js` の 1 か所だけで行われます。

### 2.2 初期化境界

- `src/mme-distribution-source.js` が `loadMmeDistributionSource()`（メモ化）と
  `getMmeDistributionSource()`（同期アクセサ）を提供します。
- `src/main.js` の `loadGame()` が他の起動入力と並行して読み込みを開始し、
  `refreshModStats()` より前に完了を待ちます。MME カタログを参照するのは
  `prepareModCatalogs() -> buildCurrentDistributionPreflight()` が最初です。
- 準備完了前に参照された場合は `E_MME_CATALOG_NOT_READY` を投げます。
  未初期化の `undefined` を返して暗黙に壊れる経路はありません。
- 失敗時は `E_MME_CATALOG_LOAD_FAILED` を投げ、起動メッセージを
  「一部の機能を利用できません」に切り替えます。**無限ロードにはなりません。**
- 再試行は明示呼び出しで可能です。失敗した試行は破棄され、成功した結果だけが公開されます。

### 2.3 完全性の検証段階

| 検証 | 実行場所 | 内容 |
|---|---|---|
| gzip 原本の同一性 | ビルド時 | `distribution.v1.json` / `manifest.json` / 認証済み gzip 原本との照合（`loadCatalogAuthority`） |
| 展開後 SHA-256 | ビルド時・監査・テスト | 展開後 `be51e198…`、322,022,288 バイトと一致すること |
| ワールド集合 | 監査・テスト | 144 ワールド / 24 カテゴリ / 27 パッケージ、欠落・重複・余剰なし |
| 封印 | ビルド時 | `runtime-release.json` に gzip の SHA-256 とサイズを記録 |
| 配信物の同一性 | 実行時 | 封印された ID モジュールの宣言値と gzip の SHA-256・サイズを照合 |
| gzip の整合性 | 実行時 | `DecompressionStream` が CRC32 / ISIZE を検証 |
| 展開後のバイト数 | 実行時 | gzip trailer の ISIZE、および封印宣言の展開後サイズと一致すること |

展開後 SHA-256 を実行時に再計算しないのは、Web Crypto にストリーム API が無く、
322 MB の 2 つ目のバッファを確保する必要があるためです。展開後 SHA-256 は
ビルド時の権威検査と監査・テストで検証し、実行時は「gzip の同一性 + CRC + 展開長」で守ります。

### 2.4 期待値の置き場所（`runtime-release.json` を実行時に読まない理由）

カタログの期待値は `src/runtime-release.generated.js`（封印時に生成される ID モジュール）が
`RUNTIME_MME_CATALOG` として公開し、フロントエンドはこれを**静的 import** します。

`runtime-release.json` を実行時に fetch してはいけません。Service Worker は
世代マニフェスト（`RUNTIME_FILES`）に無いパスを fail-closed で 503 にするため、
SW が制御しているページでは取得できません。また `runtime-release.json` は
自分自身のハッシュを含むため、自分を封印対象にはできません（循環）。
ID モジュールは SW の世代マニフェストに含まれ、ハッシュも固定されているため、
同じ強度で期待値を配れます。

## 3. メモリの所在（F-1 が解決する範囲）

| 領域 | v1.1.1 | v1.1.2 |
|---|---|---|
| Java（アプリ）ヒープの単一確保 | **322,022,304 バイト → 上限超過で即クラッシュ** | 42,759,558 バイト（上限の約 16%） |
| WebView レンダラ | 322 MB の文字列 + 解析後のオブジェクト | 同程度（圧縮バッファ 42.8 MB を追加） |

F-1 は **Java 側の単一確保による OOM を取り除く**修正です。レンダラ側のメモリ消費は
v1.1.1 と同じ水準で、削減はしていません。レンダラ側の余裕は実機でしか判断できないため
未検証です。実用上問題が出る場合は F-2（シャード化）の判断材料になります。

## 4. 変えないもの

ワールドデータの論理構造、ワールドID、カテゴリ、表示順序、MOD依存関係、
ワールド生成アルゴリズム、抽選方式、ゲームモード仕様、セーブデータ形式は変更していません。
カタログの内容は v1.1.1 と同一です（展開後 SHA-256 `be51e198…`）。

## 5. 再発防止（F-5）

`tools/asset-response-size-audit.mjs` が、封印された実行時入力とステージ済みフロントエンドの
**実際に配信されるサイズ**を検査します。

- 64 MiB 超: WARN
- 128 MiB 超: FAIL（`tools/runtime-distribution-audit.mjs` 経由で正式ビルドを中止）

ステージ済みファイルのサイズで判定するため、バイナリ内で Brotli 圧縮されていても
検出できます（v1.1.1 の形はそのまま FAIL します）。展開後カタログの混入、
および 64 MiB 超の JSON リテラルの混入も FAIL 条件です。
