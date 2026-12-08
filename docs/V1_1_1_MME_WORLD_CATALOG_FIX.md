# v1.1.1 MMEワールドカタログ完全性 修正記録

- 対象: Yuソーカイアクション v1.1.1（Windows / Android 共通の MME 配布カタログ）
- 修正日: 2026-12-08
- 元インシデント: [V1_1_MME_WORLD_CATALOG_INCIDENT.md](./V1_1_MME_WORLD_CATALOG_INCIDENT.md)（Issue #7）
- スコープ: カタログ復旧、封印ゲート、完全性監査、回帰テスト、性能実測、Windows実機確認用ビルド
- スコープ外（今回実施しない）: Android 正式ビルド、PR マージ、Issue クローズ、GitHub Releases 更新、タグ作成

## 1. 修正内容

### 1.1 配布カタログの復旧（Phase B）

`src/mme-distribution.generated.json` を、認証済み原本 `distribution/mme/archives/catalog.json.gz` の展開バイト列そのものへ置き換えた。World の再生成・JSON の再シリアライズ・整形は一切行っていない。

- 認証連鎖: `tools/mme-g16/distribution.v1.json`（`manifestSha256` / `catalogSha256` / `worlds` / `logicalWorldIds` / `packages` / `runtimeBuildId`）
  → `distribution/mme/manifest.json`（gzip 原本の SHA・展開サイズ・展開 SHA）
  → `catalog.json.gz`（gzip SHA `063f0cc8…`）
  → 展開バイト列（322,022,288 B / SHA-256 `be51e198…`）。
- 実測: 144 World、24 カテゴリ（T01〜T24 各 6）、`packageVersions` 27、依存履歴 291 件。宣言値と完全一致。
- 既存 84 World（T01〜T14）の ID・カテゴリ・並びは変更していない。追加のみ。

### 1.2 封印処理の恒久修正（Phase C）

`tools/runtime-release.mjs`

- `generateRuntimeRelease()` / `writeRuntimeRelease()` は、カタログをダイジェストへ入れる前に `assertProductCatalogAuthority()` を必ず通す。
- 宣言とマニフェストの SHA 一致、gzip 原本の SHA、展開サイズ・SHA、宣言 World ID 集合、カテゴリ別件数、`packageVersions` を照合する。
- 不一致・欠落・重複・余剰・パッケージ差異がある場合は **build ID を発行せずに例外で停止**する（`runtime-release.json` を書き換えない）。
- `stageRuntimeFrontend()`（＝`prepare-tauri-build` 経由の全ビルド）は `requireCatalogAuthority: true` で呼び、宣言そのものが無い場合も失敗させる。
- 正規マニフェストを今回の不完全カタログに合わせて書き換えることはしていない（`distribution.v1.json` / `manifest.json` は無変更）。

`tools/mme-g16/distribution-authority.mjs`（新規）

- 認証連鎖の解決（`loadCatalogAuthority`）、照合（`verifyCatalogAgainstAuthority`）、封印前検証（`assertProductCatalogAuthority`）、展開（`stageProductCatalog`）を提供。
- 期待値は宣言と認証済み原本のみから導出する。出荷ファイル・キャッシュ・以前の封印結果を期待値に使わない。
- 照合結果はプロセス内で `(config bytes, manifest bytes)` をキーにキャッシュし、同一ビルド内の重複展開を避ける。
- 失敗理由は「何が」「いくつ」「どの ID が」不足しているかを明示する（例: `60 declared World(s) missing (mme-15-01, ...)`）。

`tools/mme-g16/stage-product-catalog.mjs`（新規 CLI）

- `npm run mme:catalog:stage`（既定）/ `npm run mme:catalog:verify`（`--check`）。
- 冪等: 既に一致していれば 322 MB を書き換えない。書き込みは同一ディレクトリの一時ファイル → 原子的 rename（Windows の一時的なハンドル競合に備えて最大 5 回再試行）。書き込み後に SHA とサイズを再検証する。

### 1.3 完全性監査への統合（Phase D）

- `tools/runtime-distribution-audit.mjs`: `mmeCatalogCompleteness` チェックを追加。`diagnoseMmeCatalog({ deep: true })` が PASS しなければ `auditRuntimeDistribution()` は `ok: false` となり、`prepare-tauri-build` はビルドを中止する。
- `tools/mme-catalog-completeness.mjs`: 次の検査を追加。
  - `category-world-counts`（宣言カテゴリごとの実測件数）
  - `sealed-build-id-is-declared-build-id`（封印 build ID と宣言 build ID）
  - `package-versions-match`（`--deep` 時、認証済み原本の `packageVersions` と出荷カタログの一致）
- `tools/prepare-tauri-build.mjs`: 先頭で `stageProductCatalog()` を実行し、MOD 収集より前にカタログを確定させる。

### 1.4 大容量ファイルの管理方式

322 MB の展開カタログは GitHub の 100 MiB 制限に抵触するため、**追跡しない**。既存の生成物管理（`dist/`, `tauri-dist/`, `tauri-dist-windows/`, `tauri-resources/` を追跡しない方針）に合わせた。

- 追跡する正本: `distribution/mme/archives/catalog.json.gz`（42.7 MB）＋ `manifest.json` ＋ `distribution.v1.json`（いずれも既存）。
- 追跡しない生成物: `src/mme-distribution.generated.json`（`.gitignore` に追加、`git rm --cached`）。
- 生成: `npm run mme:catalog:stage`。`npm start` / `npm run runtime:prepare` / `npm test` / `prepare-tauri-build` / `build-all.ps1` の各入口で先に実行される。
- Git LFS は導入していない（リポジトリに LFS 運用の実績がなく、正本が既に追跡済みのため）。

## 2. MME 完全性（実測）

| 項目 | 修正前 | 修正後 | 判定 |
|---|---:|---:|---|
| ワールド数 | 84 | **144** | PASS |
| カテゴリ数 | 14 | **24** | PASS |
| 各カテゴリのワールド数 | 6（T01〜T14） | **6（T01〜T24）** | PASS |
| 欠落ワールド数 | 60 | **0** | PASS |
| 重複ワールド数 | 0 | **0** | PASS |
| 余剰ワールド数 | 0 | **0** | PASS |
| 正本 SHA との一致 | FAIL | **PASS**（`be51e198…`） | PASS |
| `packageVersions` | 15 | **27** | PASS |
| 依存履歴件数 | 95 | **291** | PASS |
| MOD 完全性監査 | PASS | **PASS**（82 レコード / 68 active / MME 28） | PASS |
| カタログ完全性監査 | FAIL | **PASS**（12/12 checks） | PASS |

診断コマンド: `npm run mme:catalog:check`（= `node tools/mme-catalog-completeness.mjs --check --deep`）

## 3. 性能・容量（Phase E）

### 3.1 実測

| 項目 | 84 World | 144 World | 差 |
|---|---:|---:|---:|
| 非圧縮カタログ | 102,927,176 B | 322,022,288 B | +219,095,112 B |
| gzip 原本 | — | 42,759,558 B | — |
| gunzip 時間 | — | 446 ms | — |
| JSON パース時間（Node 24 / V8） | 406 ms | 1,349 ms | +943 ms |
| パース時 heapUsed 増分 | +167.7 MB | +532.1 MB | +364.4 MB |
| パース時 RSS ピーク | 514.5 MB | 1,601.3 MB | +1,086.8 MB |
| `tauri-dist` ステージ | 218.01 MB（982 files） | 426.96 MB（982 files） | +208.95 MB |
| `tauri-dist-windows` ステージ | 932.93 MB（3682 files） | 1,141.88 MB（3682 files） | +208.95 MB |
| 同梱 MOD リソース（監査対象 payload） | 748,978,023 B（2699 files） | 748,978,023 B（2699 files） | 0 |
| `tauri-resources` ツリー全体（`index.json` 含む） | — | 749,651,942 B（2700 files） | 0（MOD内容は不変） |
| Windows 実行ファイル | 415,109,632 B（v1.1.0） | §6 で追記 | — |
| Windows インストーラー | 403,257,486 B（v1.1.0） | §6 で追記 | — |

- 測定方法: `node --expose-gc` で別プロセス計測（`work/measure-catalog.mjs`）。ブラウザー／WebView2 の実測ではない。
- 起動時の読み込みは **静的 ESM JSON import 1 回**（`src/main.js` → `src/mme-distribution-catalog.js` → `src/mme-distribution-source.js`）。遅延読み込みではない。追加の複製は行っていない（`structuredClone` は World 選択時に該当 World の artifact のみ）。
- Tauri では Service Worker を登録しない（`src/main.js` の `if (!isTauri && "serviceWorker" in navigator ...)`）。したがって **アプリ実行時に 322 MB のプリキャッシュは発生しない**。ブラウザー配信時のみ `src/` がプリキャッシュ対象になる（未測定）。
- `tauri-dist-windows` は Tauri のビルド時に圧縮して exe へ埋め込まれるため、+208.95 MB がそのまま成果物サイズへ加算されるわけではない（推定）。

### 3.2 判定

- メモリ不足・パース失敗・起動不能・ビルド不能・ディスク不足・MME 画面の実用性を損なう停止は、事前検証では検出されなかった。
- 重大な設計変更（カタログ分割・遅延読み込み・データ構造変更）は**不要**と判断した。起動時のパース +0.9 秒（Node 実測）は実機確認項目で再評価する。

## 4. テスト（Phase F）

| 種別 | ファイル | 件数 | 結果 |
|---|---|---:|---|
| 新規: 封印ゲート／認証連鎖 | `tests/mme-catalog-authority.test.mjs` | 15 | PASS |
| 新規: 診断の新検査（既存7件＋追加12件） | `tests/mme-catalog-completeness.test.mjs` | 12 | PASS |
| 既存: JS全スイート | `node --test tests/*.test.mjs` | 1524（PASS 1522 / FAIL 0 / skip 2） | PASS |
| 既存: Rustユニットテスト | `cargo test --lib` | 120 | PASS |
| 既存: Rust bin／統合テストハーネス | `cargo test`（bin + `tests/windows_embedded_assets.rs`） | — | **リンク不可（下記）** |

### 4.1 Rust ハーネスのリンク制約（未解決・記録）

`cargo test`（bin と `tests/windows_embedded_assets.rs` を含む完全形）は、このビルド機では **リンクできない**。

- 失敗: `link.exe` → `LNK4003: ライブラリの形式が無効です。ライブラリは無視されます。` → `LNK2019: 未解決の外部シンボル _RNvC...19yu_sokai_action_lib3run`
- 原因: debug プロファイルで生成される `libyu_sokai_action_lib.rlib` が **4,409,806,210 bytes**（COFF アーカイブの 4 GiB 上限を超過）。内訳は `lib.rmeta` 3,416.5 MB ＋ 埋め込みアセット等。debug はアセットを brotli **quality 2** で埋め込むため肥大しやすい。
- 影響範囲: **debug／test プロファイルのみ**。release は brotli **quality 9** で埋め込み、同梱アセットの圧縮後サイズは debug より小さくなる（v1.1.0 の release ビルドは 932.93 MB の同梱ツリーで 415,109,632 B の exe を正常にリンク済み）。
- 対応: 今回はプロファイルを変更していない（リリース構成へ影響させないため）。Rust のユニットテストは `cargo test --lib` で 120 件すべて実行・PASS。統合テストは、release ビルドの exe と起動スモークで代替確認する。恒久対策の候補は `[profile.test] debug = 1` または `debug = 0`（テストプロファイルのみ。要再ビルド・要検証）。
- 追加の注意: 本制約はカタログ +219 MB により顕在化した可能性がある（debug の埋め込みサイズが増えたため）。release には影響しない。

新規テストが固定する異常系:

1. 旧 84 World カタログの封印拒否（`60 declared World(s) missing`）
2. 1 件だけ欠落したカタログの検出
3. 全宣言 World を網羅していても重複 ID があれば拒否
4. 件数は 144 だが ID 集合が異なるカタログの検出
5. パッケージ版のみが異なるカタログの検出
6. 合計は同じでカテゴリ構成が不正なカタログの検出
7. gzip 原本の改竄・欠落時に、既存カタログへフォールバックせず失敗
8. マニフェスト改竄・宣言と原本の不一致の検出
9. 宣言が存在しないルートでの fail-closed（`require: true`）
10. 宣言が不完全（`logicalWorldIds` 無し等）な場合の fail-closed
11. **World の中身だけが書き換えられたカタログの拒否**（ID・カテゴリ・パッケージが一致していても SHA 不一致で拒否）
12. **封印記録が正しくても、出荷バイトが宣言と異なれば診断 FAIL**（`shipped-catalog-is-declared-catalog`）
13. 宣言を持たない隔離ルート（managed runtime / テストフィクスチャ）は `absent` として区別し、製品ルートでは拒否

## 5. build ID（Phase G）

| 状態 | build ID | 備考 |
|---|---|---|
| 修正前ツリー（84 World カタログ） | `b91580d6858090a48c6e20de51d77e20f5f0230bab6d7bbf8d3947ee0c4428fc` | 出荷済み v1.1.0 |
| カタログのみ差し替え（コード変更前） | `ddc7b979c84511039dad52cd191b20265ba6d2641c6372af4c868c2cf9849487` | 正本の宣言値と一致 |
| 最終修正ツリー（v1.1.1） | `ddc7b979c84511039dad52cd191b20265ba6d2641c6372af4c868c2cf9849487` | `tools/**`・`tests/**`・`docs/**`・バージョン表記はランタイム同梱物ではないため不変 |
| `tauri-dist` / `tauri-dist-windows` | `ddc7b979…` | `assertRuntimeReleaseTree` で一致を確認 |
| 最終成果物 | §6 で追記 | `build.json` の `runtimeBuildId` |

検証コマンド:

```bash
node tools/runtime-release.mjs --check
npm run mme:g16:prepare   # 管理配布ランタイム（trackedFilesWritten: []）
npm run mme:catalog:check
```

## 6. Windows ビルドと成果物（Phase K/L）— **成果物は未生成**

2026-12-08 のユーザー指示により本作業では正式ビルドを実行していない。その後オーナーが `-CandidateSha 9480c2e` で試行し、**Cargo 共有キャッシュの旧パス問題（§6.3）でビルドスクリプト段階で失敗**した。成果物は生成されておらず、リポジトリも無変更。原因は修復済みで、恒久対策を `build-all.ps1` に追加した（§6.3）。

### 6.1 ビルド開始判定（Phase J）

| 条件 | 結果 | 根拠 |
|---|---|---|
| 根本原因の修正 | PASS | 認証済み原本由来のカタログ＋封印ゲート＋監査統合 |
| 配布カタログ 144 World / 24 カテゴリ / 欠落・重複・余剰 0 | PASS | `npm run mme:catalog:check`（13/13 checks） |
| 正本 SHA 一致 | PASS | `be51e198…`（宣言・gzip原本・出荷物の3点一致） |
| MOD 完全性監査 | PASS | `auditBundledDistribution`（82 レコード / 68 active / MME 28） |
| カタログ完全性監査 | PASS | `auditRuntimeDistribution().checks.mmeCatalogCompleteness.ok === true` |
| 関連テスト | PASS | JS 1524（PASS 1522 / FAIL 0 / skip 2）、Rust 120 |
| ランタイム封印・検証 | PASS | `runtime-release --check`、`runtime:check`（`trackedFilesWritten: []`） |
| 重大な性能問題なし | PASS | §3（設計変更は不要と判断） |
| 独立レビュー | PASS | APPROVED（P0 0 / P1 0 / P2 7、うち6件修正） |
| 残存レビュー指摘 | なし（P2-7 のみ記録） | §8 |
| C ドライブ空き容量 | PASS | 47.56 GB 空き（必要見積り 6–8 GB） |
| キャッシュ再利用方針 | 確定 | §7 |
| 古い 84 World 成果物の混入なし | PASS | `stageProductCatalog` が `70476aa7…` を検出して置換、封印が拒否、監査が FAIL |

### 6.2 承認後に実行するコマンド

```powershell
$env:CARGO_TARGET_DIR = "$env:USERPROFILE\.cargo-target"   # 既存のRustキャッシュ（35.94 GB）
$sha = (git rev-parse HEAD).ToString().Trim()               # 承認済みコミット
.\build-all.ps1 -WindowsOnly -Preflight -CandidateSha $sha  # 事前確認（ビルドなし）
.\build-all.ps1 -WindowsOnly -CandidateSha $sha             # 正式候補ビルド（1回）
```

成果物は `dist/frp/v1.1.1/<sha>/windows/` に、`Yu-Sokai-Action-v1.1.1-windows-x64.exe`・`Yu-Sokai-Action-v1.1.1-windows-x64-setup.exe`・`build.json` として出力される（既存の v1.1.0 成果物は上書きしない）。ビルド中は他の重い処理（深いカタログ診断・`cargo test`）を同時に走らせないこと（診断は最大 RSS 約 2.4 GB、Tauri の brotli 圧縮・リンクと競合する）。

### 6.3 ビルド試行と Cargo キャッシュ修復（2026-12-08）

オーナーが `-CandidateSha 9480c2e` でビルドを試行し、次のエラーで失敗した（成果物は未生成、リポジトリは無変更）。

```text
failed to read plugin permissions: failed to read file
  '\\?\C:\ysa-build\3aaab10\src-tauri\vendor\tauri-plugin-fs\permissions\app.toml':
  指定されたパスが見つかりません。 (os error 3)
```

- **原因**: 共有 `CARGO_TARGET_DIR` に、v1.1.0 候補ビルド（`C:\ysa-build\3aaab10`、既に削除済み）の絶対パスを埋め込んだ `tauri-plugin-fs` のビルドスクリプト出力が残っていた。path 依存クレートのソースは未変更のためビルドスクリプトが再実行されず、キャッシュ済み `GLOBAL_API_SCRIPT_PATH` が再利用された。
- **修復**: `tauri-plugin-fs` のキャッシュ単位（`build` 6件・`.fingerprint` 9件・`deps` 9件、計 87.1 MB）だけを無効化。依存キャッシュ（`release/deps` 約21 GB）と v1.1.0 成果物（exe `6a6b1609…`／setup `d7b0e76f…`）は無傷（前後で SHA-256 一致）。
- **恒久対策**: `build-all.ps1` に「`CARGO_TARGET_DIR` 内へ前回のチェックアウトパスを記録し、不一致なら旧パスを含むビルド単位だけを無効化する」ガードを追加（`tools/lib/cargo-target-path.ps1`）。`-Preflight` は検出と報告のみ。詳細は [DEVELOPMENT.md](./DEVELOPMENT.md#cargo-キャッシュとチェックアウトの移動)。
- 併せて `build-all.ps1` と同ライブラリを UTF-8 BOM 付きで保存し、Windows PowerShell 5.1（`build-all.cmd`）でも日本語を含むスクリプトが正しく解釈されるようにした（従来は BOM なしのため 5.1 では CP932 として誤読され、パースできなかった）。
- 恒久対策の検証は PowerShell 5.1 上で 8 シナリオ（移動・一致・Preflight・記録なし・初回・未作成・Androidターゲット・大文字小文字）を実行して PASS。

### 6.4 成果物サイズの見込み（**推定**）

Tauri は埋め込みアセットをビルド時に brotli quality 9 で圧縮する。カタログ 322 MB の圧縮後サイズは実測 **5,375,684 B**（84 World 版は 1,255,578 B）であるため、実行ファイルとインストーラーの増加は**非圧縮の +219 MB ではなく +4 MB 前後**と推定する。`tauri-dist-windows` のステージは実測 +208.95 MB 増えるが、それはビルド中間物の容量であり配布物サイズではない。確定値はビルド後に `build.json` へ記録する。

## 7. ディスク・キャッシュ（Phase I）

| 項目 | 実測 |
|---|---|
| C ドライブ | 総容量 475.57 GB / 作業開始時空き 68.20 GB / 停止時空き **47.56 GB**（10.0%） |
| リポジトリ配置 | `C:\Users\youmi\OneDrive\ドキュメント\yu-sokai-action-v1`（C ドライブ上） |
| リポジトリ合計 | 48.02 GB（うち `src-tauri/target` 25.01 GB、`work` 8.60 GB、`dist` 6.87 GB、`.git` 2.07 GB、`tauri-dist-windows` 1.12 GB、`tauri-resources` 0.70 GB、`tauri-dist` 0.42 GB） |
| Rust ビルドキャッシュ | `C:\Users\youmi\.cargo-target` 35.94 GB（`release` 24.42 GB、Android 4 ターゲット計 11.5 GB）— **再利用** |
| フロントエンドキャッシュ | なし（バンドラー不使用）。`tauri-dist`（426.96 MB）と `tauri-dist-windows`（1,141.88 MB）を再生成 |
| `node_modules` | 0.02 GB、依存変更なし — **再インストールせず再利用** |
| パッケージマネージャーキャッシュ | `%LOCALAPPDATA%\npm-cache` 1.19 GB — 再利用 |
| v1.1.0 正式成果物 | `dist/frp/v1.1.0/`（23 ファイル / 2.75 GB）— **保持**（削除していない） |
| 一時ファイル | `%TEMP%` 5.28 GB（今回は削除せず） |
| 削除したファイル | **なし**（空き容量が十分だったため整理を実施していない） |
| クリーンビルドの回避 | `npm run tauri:prepare` は正式経路（所有ディレクトリのクリーン→再生成）を1回だけ実行。Rust 依存は `.cargo-target` を再利用 |
| 必要容量の見積り | ステージ +0.44 GB、成果物コピー約 0.85 GB、Rust 再コンパイル／リンク数 GB → **6–8 GB**。停止時空き 47.56 GB で十分 |
| ビルド実行回数 | **0 回**（ユーザー指示により未実施） |

補足: `cargo test`（debug）を実行したため `src-tauri/target` が 0 → 25.01 GB に増えた。これはテスト用キャッシュであり、正式ビルドは `.cargo-target` を使う。`work/g16-managed-runtime/generations/` には過去世代 6.71 GB が残っている（削除可能だが今回は削除していない）。

## 8. 独立レビュー（Phase H）

実装者とは別のエージェントによる独立レビューを実施した。判定は **APPROVED**（P0 0 件 / P1 0 件 / P2 7 件）。P2 のうち 6 件を修正し、1 件（重複検査・再ハッシュのコスト）は記録のみとした。

| # | 指摘 | 対応 |
|---|---|---|
| P2-1 | 照合の `ok` が SHA 一致を要求しておらず、World 本文だけを書き換えたカタログが通る（Issue #7 と同じ自己整合の穴） | **修正**。`digestMatches` を `ok` の必須条件に追加。回帰テスト「World 本文のみ改竄」を追加 |
| P2-2 | 診断が「出荷バイト」と宣言 SHA を比較しておらず、封印記録が正しければ改竄されたカタログでも PASS しうる | **修正**。`shipped-catalog-is-declared-catalog` を追加し、回帰テストを追加 |
| P2-3 | 宣言が存在するが不完全な場合、`require: false` の経路（CLI `--write`）が `absent` として素通しする | **修正**。`declarationFilesPresent()` を追加し、宣言ファイルがあるルートでは CLI も `require: true` |
| P2-4 | Android の `versionCode` が 1.1.0 のまま（1010000）で、v1.1.1 APK が更新できない | **修正**。`1010100` へ更新（Android ビルド自体は未実施） |
| P2-5 | 記録の数値・表現の不正確さ（テスト件数、追加/変更の別、未測定項目の断定） | **修正**。本節と §4 を実測値へ更新 |
| P2-6 | 宣言 `runtimeBuildId` を封印時に照合しておらず、ランタイム差分の検出が最終監査まで遅れる | **修正**。`stageRuntimeFrontend({ requireDeclaredBuildId })` で release ビルド時に即時照合 |
| P2-7 | `category-world-counts` は他検査から導出可能（冗長）。322 MB を複数回再ハッシュする | 記録のみ（レポートの説明性のため検査は保持。再ハッシュはビルド時間 +数秒で、正しさを優先） |

レビューで独立に再確認された事項: 認証連鎖（`063f0cc8…` → `be51e198…`）、144/24/6/27/291、旧 84 World の先頭行がバイト一致であること（既存ワールド互換）、`ddc7b979…` が `tools/**`・`tests/**`・`docs/**` の変更で動かないこと、旧カタログを封印できるリリース経路が存在しないこと。

## 9. 実機確認手順（ビルド後・オーナー実施）

ビルド成果物 `dist/frp/v1.1.1/<sha>/windows/Yu-Sokai-Action-v1.1.1-windows-x64-setup.exe`（または同ディレクトリの `.exe`）を、**リポジトリ外のラベルのない場所**（ダウンロード／デスクトップ）へコピーしてから起動する。`dist/` 配下から直接起動すると Low ラベルを継承する場合がある。

1. Windows 版が起動し、タイトル画面が操作できる。
2. MOD 管理で同梱 MOD が有効（68 active、MME 28 を含む）である。
3. タイトル →「プレイ」→「MME」→「ワールドを指定」を開く。
4. `144 / 144件`・出撃可能 144 件と表示される。
5. カテゴリ一覧に全 24 カテゴリが並ぶ。
6. 「天候・環境現象」（T15）が復旧している。
7. T15〜T24 の各カテゴリが選択できる。
8. 復旧したカテゴリから複数のワールドに出撃する（例: `mme-15-01` 永久霧の湿原路、`mme-20-01`、`mme-24-01`）。
9. 既存の T01〜T14 のワールドにも出撃する（例: `mme-01-01`、`mme-14-06`）。
10. ワールド生成が正常に行われ、1F が生成される。
11. チャレンジモードで正常に探索できる。
12. 音楽読み込み問題が再発していない。
13. 起動時間・MME 画面表示時間に重大な悪化がない（カタログのパースが約 +0.9 秒増える見込み。体感を記録する）。
14. 長時間プレイで異常なメモリ消費・クラッシュがない（WebView2 の作業セットを確認できるとよい）。

全 144 World の ID 集合の完全性は自動テスト（`tests/mme-catalog-completeness.test.mjs`、`npm run mme:catalog:check`）で保証済みであり、実機では代表 World と復旧カテゴリの動作を重点確認する。

## 10. 残存リスク

- **Windows 成果物の実測が未取得**（ビルド未実施）。exe／インストーラーのサイズ増は §6.3 の推定（+4 MB 前後）に留まる。
- WebView2 実機での JSON パース時間・メモリは未測定（Node 実測のみ）。
- Android は同一カタログを同梱するため、APK 容量（埋め込みフロントエンドは ABI ごとに `.so` へ入るため universal APK で +十数 MB 規模の推定）と端末メモリの再評価が必要。今回 Android ビルドは実施しない。
- ブラウザー配信時の Service Worker プリキャッシュ（`src/` 全体、322 MB）は未測定。Tauri 実行時は Service Worker を登録しないため影響しない。
- `cargo test` の完全形（bin＋統合テスト）はこのビルド機でリンクできない（§4.1）。release ビルドには影響しない。
- `distribution.v1.json` の `runtimeBuildId` を将来更新する場合、`prepareManagedDistribution()` の固定 ID 検証も同時に更新が必要（§5）。
