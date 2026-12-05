# v1.1.0 DSR 検証証拠台帳（公開版）

- 対象: Yuソーカイアクション v1.1.0（Distribution & Stability Release）
- 正本: [v1.1 マスタープラン](V1_1_MASTER_PLAN.md)
- 対象ブランチ: `feat/v1.1-dsr`
- 起点（設計マージ）: `438f2d0400ef132ad792e0d53e2907b51cd77ae9`（PR #5）
- 固定候補: PR 本文に記載した最終コミット（本文書はその一部として同梱されるため、SHA は PR 本文を正とする）
- 検証環境: Windows 11 / Node.js 26.12.1 / Rust 1.97.1 (x86_64-pc-windows-msvc) / JDK 17 / Android SDK・NDK 29.0.13846066
- 証拠の一次保存先: `reports/v1.1-dsr/`（A/B/C 実装報告・独立レビュー）と `work/dsr/`（実行ログ）。両ディレクトリは `.gitignore` 対象の作業用で、本書はその索引と判定を残す。

## 1. 判定サマリ

| ID | 内容 | 区分 | 判定 | 主な証拠 |
|---|---|---|---|---|
| DSR-01/02 | MME配布統合・68 MOD完全性（Issue #2） | 必須 | **PASS（要実機）** | 独立期待集合68+14一致、認証復元28件、重複4 ID完全一致、`tests/mme-bundled-distribution.test.mjs` 11/11、フル準備パイプライン `errors: []` |
| DSR-03 | Androidガイドボタン重なり（Issue #4） | 必須 | **PASS（自動検証）／実機未** | `tests/android-ui-dsr03-guide-button-layout.test.mjs` 10/10。実機タップ確認は §6 |
| DSR-04 | Androidマイワールドのスクロール方向（Issue #3） | 必須 | **PASS（自動検証）／実機未** | `tests/android-ui-dsr04-workshop-menu-scroll.test.mjs` 10/10（上下両方向を実描画 index/y で確認） |
| DSR-05/06 | 音楽失敗診断・同曲再試行（Issue #1） | 必須 | **PASS（自動検証）／実機未** | `tests/music-retry-failure.test.mjs` 7/7、`music-player` 156/156、view 9/9。失敗の引き金は実機ログ待ち（§5） |
| DSR-07 | 音楽とフロア遷移の同期 | 推奨 | **延期** | 静的調査で未接続経路を特定（チャレンジ開始・ワークショップ開始）。修正は遷移オーケストレーションに及ぶため次回 |
| DSR-08 | サーバー全音源接続待ち | 条件付き | **延期** | 起動直後の `requestPermission` がユーザー操作なしに granted にならない仮説まで。ブラウザー実機での軽量再現が前提 |
| DSR-09 | v1.0→v1.1保存互換 | 必須 | **PASS** | `tests/v11-save-compatibility.test.mjs` 4/4。本番コード変更不要（既存 `preserveDefaults` 契約で充足） |
| DSR-10 | 固定マップ開始地点 | 条件付き | **延期** | 静的調査1回。MME は authored entry を使用済み、固定画像MODは仕様として通れる場所から開始。入口の authoring→runtime 契約が無く、横断改修が必要 |
| DSR-11/13 | 固定マップ全件・旧版広域互換 | 延期（対象外） | 対象外 | マスタープランで当初から対象外 |
| DSR-12 | 性能改善 PERF-01〜03 | 上限付き | **延期（測定不能）** | §4。試行 0/成功 0。初回描画・フレーム停止の計測基盤が本環境に無い |
| DSR-14 | 統合検証 | 必須 | **PASS（自動）／実機未** | §3 の検証一覧 |
| DSR-15 | 正式配布・公開 | 必須 | **一部完了（Windows正式ビルド）／AndroidはBLOCKED** | §7 |

## 2. Issue 対応

| Issue | 内容 | 状態 | 対応 |
|---|---|---|---|
| #1 | Tauri版の音楽プレーヤーで読み込み失敗後に再試行できない | 修正済み（実機確認待ち） | 根本原因2件を修正（下記 §5）。失敗案内＋同曲明示再試行を追加 |
| #2 | Tauri配布版のMME未同梱と同梱MOD不足（40件） | 修正済み（実機確認待ち） | 同梱40→68。管理原本から28件を認証復元（下記 §3） |
| #3 | Android版でメニューのスクロール方向が逆 | 修正済み（実機確認待ち） | 表示窓の移動方式へ修正（符号反転ではない） |
| #4 | Android版でプレイヤーズガイドのボタンが操作に重なる | 修正済み（実機確認待ち） | 実測・画面別配置＋予約領域へ修正 |

## 3. 検証証拠（実行コマンドと結果）

| # | 検証 | コマンド | 結果 |
|---|---|---|---|
| 1 | 同梱カタログの独立期待集合 | `node --test tests/mme-bundled-distribution.test.mjs` | PASS 11/11（68 active + 14 restoreOnly、重複/誤版/ハッシュ不一致/欠落/改ざん/世代不一致の fail-closed） |
| 2 | 認証復元 | `node tools/mme-g16/restore-bundled-packages.mjs` | PASS 28件 / 20,489,512 bytes。gzip原本→展開後→`distribution.v1.json` の32 pin 全一致。重複4 ID は bytes・sha256 完全一致（上書きせず比較のみ） |
| 3 | MOD Schema | `npm run schema:check` | PASS（`npm test` 内） |
| 4 | アセット検証 | `node tools/validate-assets.mjs` ほか（`npm test` 内） | PASS |
| 5 | Runtime 整合（ソース） | `npm run runtime:check:source` | PASS（**`npm test` には含まれない**ため単独実行） |
| 6 | Runtime 整合（管理配布） | `npm run runtime:check` | PASS（managed buildId `3b9c7706…`、`trackedFilesWritten: []`） |
| 7 | 配布準備フル | `node tools/prepare-tauri-build.mjs` | PASS（clean→7ビルダー→MME認証復元→カタログ→展開82ルート/2,700ファイル/748,978,023 bytes→stage→監査、`errors: []`） |
| 8 | 配布監査 | `node tools/bundled-mods.mjs audit` / `node tools/build-bundled-resources.mjs audit` | PASS（quarantine 0 / dependencyErrors 0 / unexpectedWarnings 0） |
| 9 | JS 全テスト | `node --test tests/*.test.mjs` | PASS（1240 tests / pass 1238 / fail 0 / skipped 2） |
| 10 | Rust テスト | `CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir <共有target>` | PASS（lib 89 + 統合1 + 空2、すべて ok）。`npm test` の `test:tauri` と同一マニフェスト・同一テスト集合。`src-tauri/target` 実行時は環境のページング不足（OS error 1455）で rustc が停止したため、共有 target dir と debuginfo 無効で実行（§8-4） |
| 11 | Windows 正式ビルド前提 | `.\build-all.ps1 -WindowsOnly -Preflight -CandidateSha <SHA>` | PASS |
| 12 | Windows 正式ビルド | `.\build-all.ps1 -WindowsOnly -CandidateSha <SHA>` | §7 |
| 13 | サーバー回帰ゲート（レビュー P1-1） | 管理サーバーを起動し HTTP で検証（下記） | **PASS 9/9** |

### サーバー回帰ゲートの内容（PASS 9/9）

管理サーバー（`server.mjs` の `startServer()`）を実起動し、認証済み Runtime・カタログ・同梱パック・配布アーカイブを HTTP 越しに検証した。

| 検証 | 結果 |
|---|---|
| 配信 Runtime が固定管理 buildId と一致 | PASS（served = pin = `4d7f2f20…`、`work/g16-managed-runtime/current.json` とも一致） |
| アプリシェル配信 | PASS（`GET /` 200、12,049 bytes） |
| 配信カタログが 68 active + 14 restore-only | PASS（records 82 / active 68 / restoreOnly 14） |
| 同一IDの二重表示なし | PASS（active 68 / unique 68） |
| 同梱 MME パックの実取得（sha256 照合） | PASS（`dist/mega-mega-expansion/Mega-Mega-Expansion-Core-1.210.0.yuactionmod` 200、17,445,344 bytes、sha `101b0570…` 一致） |
| 展開済み同梱リソース（ブラウザー Runtime 経路） | PASS（`bundled-mods/mega-mega-expansion-core/1.210.0/mod3-package.json` 200、key 一致） |
| 管理配布ドキュメント | PASS（`/__distribution` 200、32 packages） |
| 管理配布アーカイブの実取得（sha256 照合） | PASS（200、192,595 bytes、sha `078665d6…` 一致） |
| 配布アーカイブ一覧の完全性 | PASS（32 packages / 32 unique path） |

補足（マスタープラン第3節 (a)〜(g) との対応）: 展開キャッシュあり/dist 欠落・dist あり/キャッシュ欠落・キャッシュ改ざんの fail-closed は `tests/mme-bundled-distribution.test.mjs`（11/11）、旧 v1.0 保存済みMOD構成からの更新は `tests/v11-save-compatibility.test.mjs`（4/4）と `tests/bundled-mods-migration-r-c.test.mjs` が担う。MME 代表ワールドの出撃・保存・再開はブラウザー/実機操作が必要なため §6 のオーナー確認項目に含めた（自動では未確認）。

`npm test` は GitHub CI 廃止方針のためローカルでのみ実行し、SHA・入力・コマンド・結果をここに記録する。

## 4. 性能改善（DSR-12 / PERF-01〜03）

**結果: 未実施（延期）。試行 0、成功 0、baseline は固定候補。**

理由: オーナーが定めた評価対象は「開始時間・初回描画の停止・初回フレーム時間」「区域進入時の停止・生成/描画時間」「生成時間・停止・メモリ」であり、いずれも WebView 上の Canvas 実描画とフレーム時間の計測を前提とする。本作業環境はヘッドレスの Node.js のみで Canvas/GPU/WebView の実描画が存在せず、フレーム停止・p95/p99 を**測定できない**。生成処理だけの CPU 時間は測れるが、それはオーナー指標の代理にならず、改善と誤認させる危険がある。マスタープラン第6節の「軽量代表ケースで測定不能、または重い反復のみで判定可能な分野は理由を記録し延期可」に該当する。

次回の前提（申し送り）:
1. 実ブラウザー（WebView2/Chromium）で Canvas を実描画する計測ハーネス（PerformanceObserver + requestAnimationFrame 差分 + 長タスク監視）。
2. 分野ごとの代表ケース・seed・MOD構成・ウォーム/コールド条件・許容ノイズ・回帰許容値を**測定前に**固定して記録。
3. baseline は本リリースの固定候補 SHA。分野別上限（各5試行/3成功、累積15/9）を維持し、試行数はリセットしない。
4. 生成結果の同一性（同一 seed の地形・配置ハッシュ一致）と保存互換の回帰ゲートを各候補で確認。

## 5. 根本原因と修正（要旨）

### DSR-01/02（Issue #2）
- 原因: `dist/mega-mega-expansion` は同梱ビルダーの所有出力としてクリーン対象だが、`buildModPackages()` に MME の生成・復元工程が無かった。正式ビルドは28件を削除し、残り40件だけでカタログ・ステージ・監査が相互整合してしまうため、監査でも欠落を検出できなかった。
- 修正: `tools/mme-g16/restore-bundled-packages.mjs` を追加。固定構成（`tools/mme-g16/distribution.v1.json` → `distribution/mme/manifest.json` → gzip原本 → release index）を認証し、非host 28件を `dist/mega-mega-expansion` へ原子的に復元。`prepareManagedDistribution()` は呼ばない（カタログ生成との循環回避）。host 4件は**上書きせず**バイト比較し、相違は fail closed。工程は `buildModPackages()` の最後（クリーン→7ビルダー→復元）に接続。
- 認証の強度は維持: gzip sha256・展開後 bytes/sha256・release index・固定 pin の4段検証、パス検証、symlink 拒否、書込み後再読込検証。build ID 固定検証は無効化せず、ピン値のみ更新。

### DSR-03（Issue #4）
- 原因: `#tutorial-mode-guide` は Canvas 上の DOM オーバーレイで、CSS 固定のタッチ領域（44 CSS px）が 1280×720 の Canvas 座標系と無関係に置かれていた。phone 相当のシェル（640×360）では 88 view px 相当となり、設定タブ行・マイワールド HUD・音楽ヘッダー・MODツールバー・詳細の戻るボタンと重なった。
- 修正: 実測したボタン矩形と safe area から予約矩形を求め、画面ごとに配置責任を分離。設定とマイワールドは自レイアウトで上端を予約（`headerReserve` の既定 0 でデスクトップは完全不変）、その他の画面は実際の操作矩形との衝突回避位置に配置し、残余衝突は記録する。z-index 変更・ガイド削除・全画面一律の固定余白は行っていない。`resize` / `orientationchange` / `visualViewport` で再計測し、画面遷移で予約を破棄する。

### DSR-04（Issue #3）
- 原因: **入力符号の逆転ではない**。表示窓が focus のみから算出されていたため（`start = focus - 可視数 + 1`）、スワイプ直後は描画行が動かず選択枠だけが移動し、窓端に達して初めて内容が動く二段挙動になっていた。残差も毎回破棄していた。
- 修正: タッチは表示窓そのものを移動（`menuWindow(scrollStart)` + `applyMenuScroll`）。行ピッチは実測（list 87/53、catalog 94、characters 85）、残差は保持、選択は窓外に出る時だけ押し出す、端では反転せず残差を破棄。キーボード・ゲームパッド・ホイール・神モードは従来経路のまま（符号反転なし）。

### DSR-05/06（Issue #1）
- 原因1: `togglePlayback()` が、recoverable な失敗が残っている間も**解決済みの pending promise** を返していたため、Play が無反応で「読込中」のまま再試行できなかった。
- 原因2: 失敗曲・理由・試行IDが UI に公開されておらず、失敗専用の案内・再試行操作が存在しなかった。端末失敗に対する利用者起点の再試行 API も無かった。
- 修正: recoverable 時は `retryPendingPlayback()` へ再武装。`lastFailure`（trackId/reason/attemptId/stuckIo）を transport へ公開し、`retryFailedTrack()` を追加（対象曲の一時失敗のみ解除、旧試行のキャンセルと所有権 cleanup を待って新 attemptId で1回だけ試行、連打は同一 Promise へ合流、永久隔離は維持、STUCK_IO は再起動案内）。UI は失敗案内・常設 retry 行・失敗行 ⚠ を追加し、`src/main.js` で実操作へ接続。
- 限界: 実機で「最初の読み込み失敗」を起こす引き金そのもの（asset protocol の fallback 失敗仮説など）は未確定。ログと実機再現が必要。

### DSR-09
- 保存形式・スキーマは変更なし。同梱カタログの追加のみで、既存ユーザーの有効/無効・手動MOD・旧版復元は保持される（`preserveDefaults` 経路を実測で確認）。新規同梱28件は既存プロファイルでは `enabled=false, enabledSource=catalog` として認識され、明示操作でのみ有効化される。

## 6. オーナー実機確認チェックリスト

Android 端末と Windows 実機、および（任意で）サーバー版ブラウザーで確認してください。AI は実機での操作結果を確認できないため、以下は**未確認**です。

### 必須（Issue の受け入れ条件）
1. **Issue #2**: Android/Windows の新規インストール直後、MOD 管理の「同梱MOD」が 68 件表示される。MME を選び、代表ワールドへ出撃→保存→再開できる（オフラインでも）。
2. **Issue #4**: Android 実機で設定画面と、同じ構造の画面（マイワールド HUD、音楽プレーヤー、MOD 管理、詳細）を開き、プレイヤーズガイドのボタンと画面内の操作部品を**それぞれタップできる**。狭い画面・横画面・safe area 有効時に重ならない。
3. **Issue #3**: Android 実機でポペットのトップ/サブメニュー、素材カタログ、文字一覧、プロパティを開き、リスト/グリッドの中間・先頭・末尾で上下にスワイプする。上スワイプで後続項目、下スワイプで先行項目が現れ、先頭/末尾で反転せず、ドラッグ中に選択・確定・生成が誤発火しない。
4. **Issue #1**: Windows 実機で音楽を再生し、読み込みに失敗した場合に案内が表示され、同じ曲を再試行できる。連打・停止・曲変更・画面遷移でも破綻せず、無限再試行が起きない。

### 回帰（重要）
5. 神モードのカメラ・ピンチ・カーソル・掴み・ブラシ・ステッカー・試遊・完全プレイが従来どおり動く（マウス・キーボード・ゲームパッド含む）。
6. 通常出撃・ムゲンジゲン・BlockDim・チャレンジ・マイワールド・設定・音楽の既存保存が、v1.0.0 からの上書き更新後に開ける（バックアップ済みの隔離環境で確認）。
7. MOD の一括導入/解除とバニラ復元が従来どおり動く。既存ユーザーの有効/無効が変わっていない。
8. Windows/Android の上書き更新（同一署名・同一アプリID）が成功し、保存が残る。

### 記録してほしい情報
- 端末名・OS バージョン・画面解像度・safe area の有無・表示倍率
- 失敗した操作の手順、表示された文言、スクリーンショット
- 音楽の読み込み失敗時は、失敗した曲名・再試行の成否・アプリ再起動で改善するか

## 7. 正式ビルド・成果物

| 対象 | 状態 | 備考 |
|---|---|---|
| Windows 正式ビルド | **PASS** | `build-all.ps1 -WindowsOnly -CandidateSha c01afa6…`（2026-12-05T08:14:36Z〜08:26:18Z）。成果物は `dist/frp/v1.1.0/c01afa6…/windows/` に `build.json` と `SHA256SUMS.txt` とともに保存。製品版 1.1.0、runtime buildId `de7600b6…`、bundled index sha256 `1b9aac4d…` |
| Android 正式ビルド | **BLOCKED（オーナー作業）** | `build-all.ps1 -AndroidOnly -Preflight -CandidateSha 03edc07…` は前提チェックの最後で停止: `Set all four YU_ANDROID_RELEASE signing environment variables.` それ以前のチェック（製品版 1.1.0、SDK/NDK、JDK 17、4 Rust ターゲット、開発者モード、versionCode 1010000）は通過済み。adb 接続端末 0 台 |
| Android versionCode | 1010000 | 既存 1000000 から単調増加。アプリID `com.yutokure.yusokaiaction` と署名は v1.0.0 から不変 |
| 電子説明書 ZIP | 生成済み | `node tools/render-player-manual.mjs --html --release` → `Yu-Sokai-Action-v1.1.0-manual.zip`（1,079 files / 4,516,699 bytes / SHA-256 `ec488509…`） |
| 公開（タグ・Release・ストア） | **未実施（オーナー承認待ち）** | 承認前にタグ作成・Release 公開を行わない |

### Windows 成果物 SHA-256

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 414,967,808 | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,200,978 | `9d9537a3b457c2a401f79f0f85ad40fa946409311e0c27294a8f7140459987a9` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（電子説明書） | 4,516,699 | `ec4885090d07921b3d44d006d499ec357102423d4386762940a89f74e0bf0e62` |

正式ビルドの実行回数: **Windows 2 回**（予算は初回＋再1）。1回目は `03edc07`、続く文書コミットで候補SHAが `c01afa6` へ進んだため、**最終成果物のSHAを候補SHAに一致させる安全条件**を優先して同一手順で再ビルドした（計画第7節の「候補SHA変更時は最終成果物のSHA一致を優先」）。アプリは検証用に候補SHA（`YU_BUILD_SHA`）を埋め込むため、2回の成果物ハッシュは一致しない（サイズも数KB異なる）。Android は署名資格情報が無いため未実行（上表 BLOCKED）。

## 8. 既知の差分・残件

1. Android 正式ビルドと両 OS の実機確認（§6・§7）。
2. DSR-07/08/10 の延期（§1）。
3. 性能改善（§4）は測定基盤が揃うまで未実施。
4. 音楽の最初の失敗を起こす引き金の特定（実機ログ）。
5. `node --test` の一部は、実行環境が子プロセスのパイプ起動を拒否する場合に `--test-isolation=none` が必要（本作業の環境では通常実行で PASS）。
6. 翻訳: 追加した音楽の失敗案内・再試行の文言は日本語のみ。他言語では日本語へフォールバックする（翻訳開発中の既存方針どおり）。

## 9. 独立レビュー

実装担当とは別のレビュー担当（実装に不関与）が、正本・Issue・差分・検証証拠から独立に評価した。レビュー記録の全文は `reports/v1.1-dsr/REVIEW-1.md`（作業用・未追跡）にあり、本節はその要旨。

- 対象候補: `3ce32bf`（その後、レビュー指摘の修正を反映した最終候補は PR 本文の SHA）
- 総合判定: **APPROVE WITH CHANGES**（P0 0件 / P1 1件 / P2 8件 / P3 8件）
- 判定根拠: 保存破壊・配布不整合・検証の全面無効化の証拠なし。P1は「必須サーバー回帰ゲートの証拠欠落」でありコード欠陥ではない。

| 指摘 | 分類 | 対応 |
|---|---|---|
| サーバー回帰ゲートの実施証拠が無い | P1 | **対応済み**。管理サーバーを実起動し HTTP で 9/9 PASS（§3 の表）。 |
| 自動復帰後も失敗案内が残り、Play 表示と実動作が食い違う | P2-2 | **対応済み**。`musicTransportAction()` は `playing` を優先し、再生中は失敗案内を抑制。view テスト追加。 |
| R-A.2 の「保持バイト0」が未固定で主張が不正確 | P2-1 | **対応済み**。`assert.equal(bundledBuffers.length, 0)` に固定。 |
| 台帳の記載不備（`runtime:check:source` の内包誤記、候補SHAの自己参照、件数未記載） | P2-3 | **対応済み**。本書を修正。 |
| Issue #1 の引き金未確定（asset protocol 仮説） | P2-4 | **記録済み**（KNOWN_ISSUES と §8）。実機ログ待ち。 |
| 管理復元が `prepareManagedDistribution` の Git 照合を持たない | P2-5 | **対応済み**。`distribution.v1.json` と管理マニフェストが HEAD のコミット内容と一致することを検証（git 不在時は verified=false を記録）。 |
| `main.js` 統合テストが文字列マッチのみ（DOM/Canvas） | P2-6 | 未対応（実機依存として §6 に集約）。 |
| v1.0 プロファイル×実カタログのチェックポイント継続テストが無い | P2-7 | レビュー担当が実データで同一ハッシュを実測（v1.0相当40 active のハッシュ `f52c3184…` が v1.1 カタログ＋既存プロファイルで一致、新28件 `enabled=0`）。`tests/v11-save-compatibility.test.mjs` は合成カタログで同じ契約を固定しており、実カタログでの自動テスト化は次回。 |
| CHANGELOG/RELEASE_NOTES が未実機検証の挙動を断定 | P2-8 | **対応済み**。両文書に「自動テストで検証済み。実機の最終確認は公開前」と明記。 |
| P3 8件 | P3 | 低コストで解決できるものは反映済み。残りは既知の範囲（次回）。 |

レビュー担当は独立に次を再現した: `node tools/bundled-mods.mjs audit` が `ok:true, errors:[]`、canonical index と `dist/` の 82/82 bytes・sha256 一致、`tauri-resources` と index のバイト同一、`sw.js` の 82 パック一致、managed/source 両 buildId の再計算一致（固定ID assert 有効）、新規4スイート 31/31・mme 11/11・R-C 16/16・tauri-resources 12/12・R-D 8/8。