# v1.1.0 DSR 検証証拠台帳（公開版）

- 対象: Yuソーカイアクション v1.1.0（Distribution & Stability Release）
- 正本: [v1.1 マスタープラン](V1_1_MASTER_PLAN.md)
- 対象ブランチ: `feat/v1.1-dsr` / PR #6
- 更新日: 2026-12-05
- **最終候補SHA: PR #6 の最新 HEAD（本台帳を含む最終 push コミット）。コード・テスト・Runtime 入力の候補は `348f7f5`（後述の「候補SHAの分離」を参照）。**
- 検証環境: Windows 11 / Node.js 26.12.1 / Rust 1.97.1 (x86_64-pc-windows-msvc) / JDK 17 / Android SDK・NDK 29.0.13846066 / Chrome 158（DSR-12 計測時のみ）
- 証拠の一次保存先: `work/dsr/`（実行ログ・性能計測・再現スクリプト。`.gitignore` 対象の作業用）。本書はその索引と判定を残す。外部レビュー担当が GitHub 上で検証内容を追えるよう、コマンド・結果・条件は本書に直接記載する。

## 0. 候補SHAの分離（P2-04 / P3-01）

過去の記録と現在の候補を混同しないため、4種類の SHA を明確に分ける。旧候補で実行した検証を新候補の結果として扱わない。

| 種類 | SHA | 内容 | 本候補との関係 |
|---|---|---|---|
| 外部独立レビュー対象 | `a02dbf554d4ef5217548c4b444de531fce12cf01` | ChatGPT 外部レビュー（CHANGES REQUESTED: P1 2 / P2 5 / P3 2）の対象 | 旧候補。本台帳 §4 の旧記録だけがこの SHA に属する |
| コード・テスト・Runtime 候補 | `348f7f5`（`build(runtime): reseal ...`） | P1-01/P1-02/P2-01/P2-02/P2-03/P2-05 + DSR-12 PERF-02 の修正、Runtime 再封緘 | 本台帳の自動検証が証明する対象。以降の docs のみのコミットは Runtime 入力を変えない |
| 旧 Windows 正式成果物のビルド対象 | `c01afa6b96fbf4aa0f34db4a205398b678c7594d` | 旧 Runtime buildId `de7600b6…` の成果物。**最終候補の成果物ではない** | §8。未再ビルドのため現候補の正式成果物は存在しない |
| Android 正式ビルド | なし（BLOCKED） | 署名資格情報が無いため未実行 | §8 |

Runtime 識別子（本候補）:

| 項目 | 旧候補（a02dbf5 / c01afa6） | 本候補 |
|---|---|---|
| source Runtime buildId | `de7600b6121def2414aff5871dea2aaad061a936e4443f1ce205636e12a71187` | `9ab0b7bba0819f7301006cab34bbf4fa9db261426fde0e2f8fe64160b2396b67` |
| managed Runtime buildId | `4d7f2f2049f5ba3377eaaf2755a6658618cc87e1543f4c8e8d1b6fd546854629` | `82f244271b952b8e5a090ec8ea52e391ccadf798d24bcc167f106d8786618208` |
| bundled index sha256 | `1b9aac4d…` | 変更なし（68 active + 14 restore-only、カタログ内容は不変） |

**自己参照問題を避ける正式ビルド手順（P2-04）**: 正式ビルドは承認済みコード候補 `C` に対して実行し、成果物へ `C` を埋め込む（`build.json` の `candidateSha`）。成果物の証拠を台帳へ記録するコミット `D` は docs のみで、Runtime 入力（`src/`・`assets/`・`schemas/` 等）を変更しない。したがって `D` の追加で成果物は無効化されず、再ビルドも不要である。公開・タグは `C` に固定し、台帳には「成果物の `buildCandidateSha = C` / 台帳 HEAD = D（docs のみ）」と分けて記録する。`node tools/runtime-release.mjs --check` が docs コミット後に `trackedFilesWritten: []` と一致することをビルド後に確認する。

## 1. 判定サマリ（本候補・自己検証）

| ID | 内容 | 区分 | 本候補の判定 | 主な証拠 |
|---|---|---|---|---|
| DSR-01/02 | MME配布統合・68 MOD完全性（#2） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 認証復元28件・68+14カタログ・配布経路8状態＋HTTP、§6 |
| DSR-03 | Androidガイドボタン重なり（#4） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 配置120/120・衝突解消・fallback、`android-ui-dsr03` 17/17、§3 P2-01 |
| DSR-04 | Androidマイワールドのスクロール（#3） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 描画 index/y の上下移動・入力分離、`android-ui-dsr04` 18/18、§3 P2-02/P3-02 |
| DSR-05/06 | 音楽失敗診断・同曲再試行（#1） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 競合再現10件（修正前FAIL→修正後PASS）、`music-retry-failure` 18/18、§3 P1-02 |
| DSR-07 | 音楽とフロア遷移の同期 | 推奨 | **延期** | 前回と同じ未接続経路（チャレンジ開始・ワークショップ開始）。今回は変更なし |
| DSR-08 | サーバー全音源接続待ち | 条件付き | **延期** | ブラウザー実機での軽量再現が前提。今回は変更なし |
| DSR-09 | v1.0→v1.1保存互換 | 必須 | **PASS（自動・実カタログ移行）／所有者別に PARTIAL・実機 PENDING OWNER VALIDATION** | 実 v1.0.0 カタログ→実 v1.1.0 移行、所有者別マトリクス §5 |
| DSR-10 | 固定マップ開始地点 | 条件付き | **延期** | 前回と同じ理由。今回は変更なし |
| DSR-11/13 | 固定マップ全件・旧版広域互換 | 対象外 | **対象外** | マスタープランで当初から対象外 |
| DSR-12 | 性能改善 PERF-01〜03 | 上限付き | **PERF-02 改善1件採用／PERF-01・PERF-03 延期** | 分野別測定と試行 §7（試行2 / 成功1） |
| DSR-14 | 統合検証 | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | §6 |
| DSR-15 | 正式配布・公開 | 必須 | **今回未実施（正式ビルドなし）／旧成果物は旧候補向け** | §8 |

実機でしか確認できない項目は PASS ではなく **PENDING OWNER VALIDATION** と明記した。外部独立レビューの APPROVE を代行するものではない。

## 2. 外部独立レビュー指摘への対応（9件）

対象: PR #6 / レビュー対象 `a02dbf5`（P0 0 / P1 2 / P2 5 / P3 2）。

| 指摘 | 根本原因 | 修正 | 自動検証 |
|---|---|---|---|
| **P1-01** 展開キャッシュがあると dist アーカイブ欠落を復元しない | `prepareBrowserBundledRuntime()` が展開キャッシュの index 一致だけで成功し、`dist/**/*.yuactionmod` を検査しなかった。`server.mjs` の packages 経路は dist を直接読むため 404。旧テストがこの誤挙動を期待値として固定していた | キャッシュと直接取得アーカイブの完全性を独立検証。欠落・同一サイズ改ざんは管理28件を認証 gzip 原本から1件ずつ復元（世代 pin 照合・原子的書込み・書込み後再検証）。管理外は公式 builder へ1回だけフォールバックし再検証。復元不能は起動時 fail closed、リクエスト時は復元成功時のみ配信し、不能なら404（不正バイトを配信しない） | `tests/mme-bundled-runtime-integrity.test.mjs`（8状態＋HTTP）、`tests/mme-bundled-distribution.test.mjs`（誤期待値を修正）。計28/28 PASS。HTTP: 展開リソース200＋sha256、直接アーカイブ200＋pin sha256、改ざん復元200、改ざん不能404、キャッシュ改ざん404 |
| **P1-02** 音楽再試行の非同期競合 | `performExplicitTrackRetry()` が `cancelPendingPlayback` / `waitForForegroundCleanup` の await 後に所有権を再検証せず、Stop・別曲・無効化・削除・run終了を上書きし `clearStopLatch:true` で再生を復活させ得た | 既存 Audio3 所有権（retry token / selectionRevision / lifecycleEpoch / runEpoch / transitionId / demand id / playGeneration / operationEpoch / stopLatch / userPaused / enabled / catalogRevision / track folder・sourceRevision・cacheEpoch / pending / I/O fence）を await 前にスナップショットし、各 await 後に再検証。無効なら副作用ゼロで false。連打合流と永久隔離は維持 | `tests/music-retry-failure.test.mjs` に競合10件を追加。**修正前 10/10 FAIL → 修正後 10/10 PASS**。既存8件を含む18/18 PASS、`audio3` 48/48 |
| **P2-01** ガイドボタン衝突時の配置が衝突記録で終わる | 4隅＋右端1スライドのみで、全滅時に衝突した top-right を返した。操作不能な装飾バンドも occupied に含めていた | box モデルに対する完全探索（comfort gap の隅→障害物端スキャン→flush の隅→flush 全域スキャン）。衝突を「free」と報告しない。真に空きが無い画面は `resolved:"reserve"` と予約バンドを返し、所有画面がレイアウトで確保。music-effect は APPLY/BACK を一括スライドする画面責任型予約。occupied は実際にヒットテストされる操作矩形のみに限定 | `android-ui-dsr03` 17/17。実画面10種×shell 3種×条件4種＝120/120 collision-free、fallback・safe area・長ラベル・倍率・遷移を固定 |
| **P2-02** スクロール修正がタッチに限定されず発動距離も変化 | `workshopPointerMove` が pointerType を見ず、従来の30 view px 焦点ステップを全入力で行ピッチ（53〜94）へ変更。高速スワイプで release が pointermove を跨がないとタップ誤発火もあり得た | 入力所有を分離: タッチは描画窓（初回30 view px→1行、以降1行/行ピッチ、残差保持、方向転換は新脚、端で反転なし）、マウス/ペンは従来の30 view px 焦点ステップ、キーボード/パッド/ホイール/神モードは既存経路。release 距離でも moved を確定し誤タップを抑止 | `android-ui-dsr04` 18/18。リスト/グリッド/文字一覧、中間・先頭・末尾、短/長スワイプ、方向転換、直後タップ、パネル切替、入力方式切替、mouse 回帰を固定 |
| **P2-03** 保存互換の検証範囲が不足 | DSR-09 が合成カタログ中心で、ゲーム全体の保存所有者・実カタログ移行を証明していなかった | 既存テストを所有者別に棚卸しし、不足分だけ追加。v1.0.0 実カタログ（54件）を fixture 化し、実カタログ起動→v1.1.0 実カタログ移行で保存 decision・identity・resolved set・modSetHash・checkpoint keyset を固定。所有者別マトリクスを §5 に作成 | 新規 `v11-real-catalog-save-migration` 2/2、既存 `v11-save-compatibility` 4/4、checkpoint/MOD構成/設定/音楽/チャレンジの既存スイート。実機所有者は PENDING OWNER VALIDATION |
| **P2-04** 正式成果物と候補SHAの整理 | 旧 Windows 成果物は `c01afa6` 対象、PR HEAD は `a02dbf5`。記載が混在し、成果物記録のための SHA 変化が再ビルドを招く自己参照も未整理 | 成果物は保持し旧候補向けと明記（§8）。今回は正式ビルド未実施・予算（Windows 2/2）を維持。最終候補は外部レビュー後に確定。docs のみの台帳コミットは Runtime 入力を変えないため再ビルド不要、という手順を §0 に明文化 | 台帳 §0・§8、PR 本文。正式ビルド/成果物の新規生成なし |
| **P2-05** 管理原本の Git 照合が無くても成功扱い | `verifyCommittedManagedInputs()` が git 不在時に `verified:false` を返すだけで、`authenticateManagedPackageSet()` / `restoreBundledManagedPackages()` が継続成功した | 公式配布経路は Git 照合成功が必須（不一致・取得不能・コマンド失敗で fail closed）。Git 無しで実行できるのは、リポジトリ外の隔離 root に対する明示 `fixture` のみ。リポジトリ/`work` への fixture 指定は拒否。`prepare-tauri-build` は fixture を渡さない。ハッシュ・pin・gzip・パス検証は不変 | `tests/mme-managed-git-verification.test.mjs` 6/6（照合成功・Git不在・コマンド失敗・commit/worktree 不一致・pin 不一致・fixture・公式経路）。実リポジトリ公式照合も PASS |
| **P3-01** 台帳と PR 本文の不一致 | テスト総数・PASS/FAIL/SKIP・Runtime build ID・対象SHA・成果物SHA・実機状態が文書間で混在。旧候補の再実行結果（1240件記録）と最終実行（1241件）も混同 | 本書を候補SHA分離（§0）、旧記録の注記（§4）、実行コマンドと結果の一覧（§6）で再構成。PR 本文も同じ数値・SHA・状態に統一 | §0・§4・§6、PR 本文 |
| **P3-02** スクロール状態初期化条件 | `setWorkshopPanel()` が `focusPanelKey` を代入した後に `focusPanelKey !== key` を比較しており、同一パネル内の内容意味変化で常に false。古い表示窓が別カタログへ再利用され得た | 変更前の panel/key を代入前に捕捉し、どちらかが変わったら `menuScroll` を破棄。保存窓は panel/key/count/focus/touch layout が一致し、タッチが入力所有している場合だけ再利用。それ以外は focus 追従へ戻す | `android-ui-dsr04` 18/18（同一パネル category 切替・同一件数の別カタログ・パネル復帰・入力方式切替を含む） |

## 3. 旧候補の検証記録（a02dbf5）— 参照専用

本候補の結果ではない。旧台帳には 1240 tests / 1238 pass と記録されていたが、`a02dbf5` の最終実行ログ（`work/dsr/js-tests-final2.txt`）は **1241 tests / pass 1239 / fail 0 / skipped 2** だった。旧台帳の数値は最終実行前のスナップショットであり、PR 本文の 1241 が最終値である（P3-01 の不一致原因）。旧候補の値は次のとおり。

| 項目 | a02dbf5 の記録 |
|---|---|
| JS 全テスト最終実行 | 1241 tests / pass 1239 / fail 0 / skipped 2（`work/dsr/js-tests-final2.txt`） |
| Rust テスト | lib 89 + 統合1 + 空2、すべて ok（旧候補時点） |
| source Runtime buildId | `de7600b6…` |
| managed Runtime buildId | `4d7f2f20…` |
| サーバー回帰ゲート | 9/9 PASS（旧候補。本候補では新しい配布経路テストと HTTP 検証で置換） |
| Windows 正式成果物 | 下記 §8 の `c01afa6` 向け。**本候補の成果物ではない** |

## 4. 自動検証（本候補 `348f7f5`）

コマンドはリポジトリルートで実行。実行日時 2026-12-05（JST）。

| # | 検証 | コマンド | 結果 |
|---|---|---|---|
| 1 | Runtime 整合（source） | `npm run runtime:check:source` | PASS（buildId `9ab0b7bb…`） |
| 2 | Runtime 整合（managed・固定 buildId） | `npm run runtime:check` | PASS（buildId `82f24427…` / generationId `844164bd…` / `trackedFilesWritten: []`） |
| 3 | MOD Schema | `npm run schema:check` | PASS（`errors: []`） |
| 4 | アセット検証 | `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning、audio 32 files 50.94 MB、tile atlas `errors: []`） |
| 5 | JS 全テスト | `node --test tests/*.test.mjs` | **PASS: 1290 tests / pass 1288 / fail 0 / skipped 2**（41.6s）。skip は opt-in heavy full-catalog（`GATE_W_FULL_CATALOG=1`）と Playwright 必須の実 IndexedDB テスト |
| 6 | Rust テスト | `CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target` | PASS（lib 89 + 統合1 + 空2、すべて ok。§4.1） |
| 7 | 配布監査（stage 再生成後） | `node --test tests/runtime-distribution-audit.test.mjs` | PASS 5/5（staged Tauri identity を新 buildId へ更新後） |
| 8 | 対象回帰（A+B+C+統括の新規/更新スイート） | `node --test tests/mme-bundled-distribution.test.mjs tests/mme-bundled-runtime-integrity.test.mjs tests/android-ui-dsr03-guide-button-layout.test.mjs tests/android-ui-dsr04-workshop-menu-scroll.test.mjs tests/music-retry-failure.test.mjs tests/v11-save-compatibility.test.mjs tests/v11-real-catalog-save-migration.test.mjs tests/worldgen3-sampling-hash.test.mjs tests/worldgen45-legacy-noise-identity.test.mjs` | PASS 86/86 |
| 9 | 実 HTTP 配布検証（P1-01 重要ケース） | `tests/mme-bundled-runtime-integrity.test.mjs` 内で `startServer({root: fixture, bundledRuntime})` を起動 | PASS: cache あり/dist 欠落で 展開リソース 200＋sha256 一致、直接アーカイブ 200＋pin sha256 一致。改ざんは復元/404、キャッシュ改ざんは404 |
| 10 | 実リポジトリ読み取り確認（A担当） | `work/dsr/review2/repro/real-root-check.mjs` | PASS: 82 パック size 一致、管理28アーカイブ sha256 一致、既存キャッシュ世代一致（再生成なし）、代表展開リソース sha256 一致 |

補足:
- `runtime:check` の前に `node tools/runtime-release.mjs --write`（source 再封緘）と `tools/mme-g16/distribution.v1.json` の managed pin 更新を実施した（コミット `348f7f5`）。固定 build ID の assert は無効化していない。
- staged Tauri 成果物（`tauri-dist` / `tauri-dist-windows`）は生成物であり、新 buildId に合わせて `node tools/stage-tauri-dist.mjs --windows` で再 stage した。これは正式ビルドではない（Tauri コンパイルなし）。dist パッケージの再生成（144World 再生成）は行っていない。
- 全テスト成功自体を目的にせず、修正前の FAIL（P1-02 の競合10件、P1-01 の旧誤期待値、P2-05 の Git 緩和）を先に再現してから修正している。

### 4.1 Rust テスト結果

`CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target`:

- lib: 89 passed / 0 failed
- integration: 1 passed / 0 failed
- 空スイート 2 件（0 tests）
- ログ: `work/dsr/final-cargo-test2.txt`

初回実行では `music_stream` の 7 テストが `fs::create_dir_all` で `PermissionDenied` になった。原因は本セッションの子プロセスから既定の `%TEMP%` に書き込めない環境制約で、コード変更（Rust は本修正で未変更）ではない。`TEMP`/`TMP` をワークスペース内の `work/dsr/tmp` に向けて同一コマンドを再実行し、89+1 すべて PASS を確認した。この実行条件は正式ビルド時の CI 条件ではないため、正式ビルド時の再実行を推奨する。

## 5. 保存所有者ごとの互換性マトリクス（P2-03）

既存テストを所有者別に棚卸しし、不足する契約だけを追加した。状態は「自動PASS（既存再利用）」「自動PASS（追加）」「PARTIAL（一部のみ）」「PENDING OWNER VALIDATION（実機）」を区別する。本表をもって DSR-09 の全体を PASS と断定しない。

| 保存所有者 | 既存テスト（再利用） | 追加・不足の扱い | 判定 |
|---|---|---|---|
| 通常出撃（continueCheckpoint） | `mod3-checkpoint-management`（MOD依存 checkpoint の lock/破棄/原子的 disable+delete/確認中 revalidation）、`challenge-save`「finished normal run settles once」、`save-transfer`（import 途中の破棄・置換拒否） | 通常セーブ文書そのものの実機継続は未自動化。MOD 依存・checkpoint 契約は自動で証明済み | **自動PASS（MOD依存/中断）+ PARTIAL（実機継続）** |
| ムゲンジゲン | `mugen-adventure`（旧形式移行・現在/旧文書の保持・branch 継続・HP/カウンタ復元・segment）、`mugen-gameplay`（保存済み構成の再実行・旧 MME hybrid 保存） | 追加不要 | **自動PASS / 実機 PENDING** |
| MME | `mugen-gameplay`（新 MME visit・旧 MME hybrid の encounter/level）、`mod3-checkpoint-management`（MME checkpoint lock・単体解決拒否） | 実機での MME 代表出撃→保存→再開は §9 のオーナー確認 | **自動PASS（保存形式/依存）+ 実機 PENDING** |
| BlockDim | `save-transfer`（`blockDim` live profile 値の妥当性）、`tutorial-workshop`（BlockDim practice の独立選択・記録） | BlockDim 本体セーブの実機再開は未自動化 | **PARTIAL / 実機 PENDING** |
| チャレンジ | `challenge-save`（通常/混合 visit、旧進行、未知版・破損時の既存保存保持、実 IndexedDB の abort-before-complete・stale write 拒否） | 実 IndexedDB テストは Playwright 不在のため skip（§6）。ロジック契約は単体で PASS | **自動PASS（ロジック）+ PARTIAL（実 IDB skip）** |
| マイワールド | `tutorial-workshop`（実操作・復元）、`settings`（編集用ズーム設定） | プロジェクト保存文書の自動再開テストは無く、実機確認が必要 | **PENDING OWNER VALIDATION** |
| 設定 | `settings`（16件: ズーム境界・旧保存移行・audio/navigation/MOD補助・cross-tab・storage 障害） | 追加不要 | **自動PASS / 実機 PENDING** |
| 音楽プレーヤー | `music-player`（settings 移行・EQ clamp・debounce/flush/直列化・quota・旧書込み拒否）、`music-effects` / `music-navigation` ほか | 追加不要 | **自動PASS / 実機 PENDING** |
| 手動MOD・同梱MOD構成 | `v11-save-compatibility`（4件）、`bundled-mods-migration-r-c`（16件）、`mods3-stored-record-normalization`、`bundled-mods-real-catalog-r-d` | 新規 `v11-real-catalog-save-migration`（2件）: v1.0.0 実カタログ 54件→v1.1.0 実カタログ 82件で、既存レコード不変・28件追加のみ・resolved set/modSetHash 不変・v1.0 checkpoint keyset に置換不要・新28件は `enabled=false, enabledSource=catalog` を固定 | **自動PASS（実カタログ移行）** |

重点確認の対応:

- **v1.0 相当の実カタログと保存状態を使った v1.1 移行**: `tests/fixtures/bundled-mods-index-v1.0.0.json`（`v1.0.0` タグの実カタログ 54件）を追加。実リソースツリーで v1.0 を起動→保存プロファイル生成（ユーザーが1件無効化）→実 v1.1 カタログで `existingSave:true` 起動。記録した enabled 決定・id/version/integrity・modSetHash・checkpoint keyset が一致することを固定。
- **MOD依存・チェックポイント継続**: `mod3-checkpoint-management` が checkpoint 参照 MOD の disable/削除の原子的処理、確認中の再検証、active-run 優先を固定。新規テストが v1.0 の resolved set に対する checkpoint keyset の互換（substitution 不要）を固定。
- **保存中断・再実行**: `challenge-save` の実 IndexedDB テスト（abort-before-complete 後に再実行、stale write 拒否）が契約を固定するが、本環境では Playwright 不在で **skip**。`save-transfer` が import 途中破棄・置換拒否を固定。実機のプロセス強制終了・再起動は PENDING OWNER VALIDATION。
- 本番保存データは使用していない。fixture は隔離 temp root / 合成 repository のみで、ユーザー保存を変更しない。

## 6. 性能改善（DSR-12）

### 6.1 計測環境と固定条件

- 環境: Windows 11、Node.js 26.12.1、Chrome 158（headless=new、`--disable-extensions`、`--enable-precise-memory-info`、1280×720、deviceScaleFactor 1）、ローカル静的配信（実 `src/`、`assets/`、`tauri-resources/bundled-mods` の 82 リソースツリー）。
- ハーネス: `work/dsr/perf-harness.mjs`（CDP。新規依存なし。Node の組込み WebSocket と既存 Chrome を使用）＋ `work/dsr/perf-measure.mjs`。
- ケース/seed/構成: seed `20260921`、同梱 68 active + 14 restore-only、設定は既定、各ケース N=5 の中央値、初回キャッシュ無効 reload、結果は `work/dsr/perf/<label>/summary.json`。
  - PERF-01: 起動→デフォルト出撃→生成完了→2秒間のフレーム。
  - PERF-02: Fantasy Realms 実ワールド（`fantasy-arcane:mage-academy`）を起動→6秒間 0.35 tile/frame で未生成方向へ前進（実 rAF のストリーミング経路）。
  - PERF-03: MME 実ワールド（`worldgen45:worldGeography:mega-mega-expansion-t07:t07-w06-world`）を起動→2秒間。
- 指標: `generationUi.durationMs`、`mapGeneration`、`generationToInteractive`、`chunkBuild`、frame/render p95/p99/max、longTask、`performance.memory`、生成結果の SHA-256（tiles/enemies/chunk keys/player/seed）。描画・フレームは headless Chrome の実 rAF でのみ測り、未測定の描画時間を改善と主張しない。

### 6.2 分野別評価と結果

| 分野 | 計測可能性（実測） | 結果 | 判定 |
|---|---|---|---|
| **PERF-01** 初回生成・初回描画・開始時間 | 計測可能。boot→ready 14.1 s（中央値）、start 166 ms、generation 10.1 ms、generationToInteractive 145.7 ms、frame p95 16.9 ms、render p95 14.1 ms、heap 389 MB | 生成そのものは 10 ms で改善余地が小さい。起動時間は 970 モジュール/リソースの読込・評価・カタログ準備に分散しており（CPU プロファイル: idle 65.6%、compile/実行が広く分散）、DSR の範囲（正式ビルドなし・大規模リファクタ禁止）で安全に削減できる単一原因を特定できなかった | **延期（試行0）**。測定条件と数値・不足条件を記録 |
| **PERF-02** Fantasy Realms 未生成区域 | 計測可能。起動生成 863.8 ms、generationToInteractive 1356 ms、進入時 chunkBuild 平均 2.87 ms/p95 5 ms（51 chunk）、frame p95 16.9 ms、大きな一括進入は main-thread block 9.6 s | **改善採用**: `nearestFeature→hash01→combineSeed→hashText32` が生成 CPU の約38%（プロファイル実測）。フィールド単位の純粋メモ化（境界付き・出力はビット同一）で、起動生成 **863.8→226.7 ms（-73.8%）**、generationToInteractive **1356→709.8 ms（-47.7%）**、start wall **1471→821.8 ms（-44.1%）**、一括進入ブロック **9.6→2.2 s**。固定 seed の生成ダイジェストは前後で一致（`e2471582…`）。進入時 chunkBuild は変化なし（改善主張しない） | **成功1（試行1）**。`tests/worldgen3-sampling-hash.test.mjs` で値の同一性を固定 |
| **PERF-03** MME ワールド | 計測可能。generation 363.9 ms、mapGeneration 243.5 ms、generationToInteractive 464.7 ms、frame p99 100 ms（開始時）、heap 432 MB | 試行1: legacy noise の prefix/lattice メモ化 → generation **363.9→471.3 ms（+29.5%）**、mapGeneration **243.5→359.2 ms（+47.5%）** と回帰したため撤回。残るプロファイルは noise 関数群・GC・描画に分散し、DSR の範囲で安全な単一改善を特定できなかった | **延期（試行1・成功0）**。`tests/worldgen45-legacy-noise-identity.test.mjs` は値同一性の回帰ピンとして残す |

### 6.3 試行上限の使用状況

| 項目 | 上限 | 使用 | 成功 |
|---|---|---|---|
| PERF-01 | 5試行 / 3成功 | 0 | 0 |
| PERF-02 | 5試行 / 3成功 | 1 | 1 |
| PERF-03 | 5試行 / 3成功 | 1 | 0 |
| 累積 | 15試行 / 9成功 | 2 | 1 |

- 失敗候補（PERF-03 trial 1）はコードを撤回済みで、試行数に算入した。baseline は機能修正済みの本候補（コード `348f7f5` 以前の同一ツリー）。採用候補は PERF-02 の1件のみで、他分野の未検証候補との組み合わせは行っていない。
- 性能改善のみを目的とした正式ビルドは行っていない。正式ビルドは §8 のとおり未実施。

## 7. 正式ビルド・成果物（P2-04）

### 7.1 旧 Windows 成果物（保持・旧候補向け）

旧成果物は削除しない。**これは最終候補の成果物ではない。**

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 414,967,808 | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,200,978 | `9d9537a3b457c2a401f79f0f85ad40fa946409311e0c27294a8f7140459987a9` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（電子説明書・旧） | 4,516,699 | `ec4885090d07921b3d44d006d499ec357102423d4386762940a89f74e0bf0e62` |

- 保存場所: `dist/frp/v1.1.0/c01afa6b96fbf4aa0f34db4a205398b678c7594d/windows/`（`build.json` / `SHA256SUMS.txt` とともに保持）。
- `build.json`: `candidateSha c01afa6…`、`runtimeBuildId de7600b6…`、`bundledIndexSha256 1b9aac4d…`、build 実行 2026-12-05T08:14:36Z〜08:26:18Z。
- 本候補の source Runtime buildId は `9ab0b7bb…`、managed は `82f24427…` であり、旧成果物の Runtime とは異なる。したがって旧成果物を v1.1.0 最終配布物として扱わない。

### 7.2 今回の正式ビルド

- **Windows: 未実施。** 予算（初回＋再1＝2回）は既に消費済みで、リセットしない。正式コンパイル・NSIS 生成は行っていない。
- **Android: 未実施（BLOCKED 継続）。** `YU_ANDROID_RELEASE_*` の署名資格情報が無い。versionCode 1010000 / アプリID / 署名は v1.0.0 から不変のまま。
- 正式ビルドは、外部独立レビュー承認とオーナーの明示的な指示を待ってから、確定したコード候補 `C` に対して行う。今回の修正で旧成果物は最終候補の成果物ではなくなった。
- 実機確認（§9）も未実施であり、PASS とはしない。

## 8. 未実施・延期・残件

1. 正式ビルド（Windows/Android）と生成物のハッシュ確定（§7）。
2. 実機確認（§9）。Android のガイド重なり・スクロール・上書き更新、Windows の音楽再試行、両OSの 68 MOD/MME 出撃・保存・再開、v1.0 保存移行。
3. 実 IndexedDB の保存競合テストは本環境で Playwright 不在のため skip（§4）。実機または Playwright 導入環境での再実行が必要。
4. DSR-07/08/10 の延期（前回と同じ。今回の修正対象外）。
5. 音楽の最初の読み込み失敗の引き金（asset protocol 仮説）は実機ログ待ち。
6. DSR-12 PERF-01/03 は測定可能だが、本リリースの範囲で安全な改善を特定できず延期（§6）。
7. Android 正式ビルドに必要な署名環境はオーナー作業。
8. 追加した音楽の失敗案内・再試行文言は日本語のみ（他言語は既存方針どおり日本語へフォールバック）。

## 9. オーナー実機確認チェックリスト（未確認）

Android 端末・Windows 実機で確認する。AI は実機操作の結果を確認できないため、以下は **PENDING OWNER VALIDATION** である。

### 必須（Issue の受け入れ条件）
1. **Issue #2**: Android/Windows の新規インストール直後、MOD 管理の「同梱MOD」が 68 件。MME を選び代表ワールドへ出撃→保存→再開（オフライン可）。
2. **Issue #4**: Android 実機で設定・マイワールド HUD・音楽プレーヤー・MOD 管理・詳細を開き、プレイヤーズガイドのボタンと画面内操作部品を**それぞれタップできる**。狭い画面・横画面・safe area で重ならない。
3. **Issue #3**: Android 実機でポペットのトップ/サブメニュー・素材カタログ・文字一覧・プロパティを開き、中間・先頭・末尾で上下スワイプ。上スワイプで後続、下スワイプで先行、端で反転せず、スワイプ直後のタップで選択・確定・生成が誤発火しない。
4. **Issue #1**: Windows 実機で音楽を再生し、読み込み失敗時に案内が出て同曲を再試行できる。連打・停止・曲変更・画面遷移で破綻せず、無限再試行しない。

### 回帰（重要）
5. 神モードのカメラ・ピンチ・カーソル・掴み・ブラシ・ステッカー・試遊・完全プレイ（マウス/キーボード/パッド）。
6. 通常出撃・ムゲンジゲン・BlockDim・チャレンジ・MME・マイワールド・設定・音楽の既存保存が、v1.0.0 からの上書き更新後に開ける（隔離バックアップ環境）。
7. MOD の一括導入/解除とバニラ復元。既存の有効/無効が変わっていない。
8. Windows/Android の上書き更新（同一署名・同一アプリID）が成功し、保存が残る。
9. マウスドラッグのメニュースクロールが従来どおり（タッチ変更の影響なし）。

## 10. 独立レビューの扱い

今回の作業では、DeepSeek Harness 内部の独立レビュー（レビュー専用サブエージェント・内部再レビュー・指摘修正ループを含む）を**実施していない**。本書の判定は実装担当の自己検証（差分確認・単体/統合/回帰テスト・異常系・設計照合・証拠記録）に限定され、外部独立レビューの APPROVE を代行しない。最終的な合否判定は ChatGPT 外部独立レビューとオーナーが行う。

## 11. 変更コミット（本候補）

| コミット | 内容 |
|---|---|
| `cb8c150` | P1-01 サーバー配布経路（キャッシュ/dist 独立検証・narrow restore・HTTP 検証）＋ P2-05 Git 照合必須化 |
| `3f95d0f` | P2-01 ガイドボタン配置 / P2-02 スクロール入力境界 / P3-02 スクロール状態初期化 |
| `3f250ed` | P1-02 音楽再試行の非同期所有権 fence |
| `945f881` | P2-03 v1.0.0→v1.1.0 実カタログ保存移行テスト |
| `bebf5d7` | DSR-12 PERF-02 フィーチャーハッシュのメモ化＋値同一性テスト |
| `348f7f5` | Runtime 再封緘（source `9ab0b7bb…` / managed `82f24427…`） |
| （本台帳コミット） | 証拠台帳・PR 本文の更新（docs のみ。Runtime 入力は不変） |
