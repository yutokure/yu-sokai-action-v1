# v1.1.0 DSR 検証証拠台帳（公開版）

- 対象: Yuソーカイアクション v1.1.0（Distribution & Stability Release）
- 正本: [v1.1 マスタープラン](V1_1_MASTER_PLAN.md)
- 対象ブランチ: `feat/v1.1-dsr` / PR #6
- 更新: 2026-12-05（第2回外部独立レビュー対応）
- 検証環境: Windows 11 / Node.js 26.12.1 / Rust 1.97.1 (x86_64-pc-windows-msvc) / JDK 17 / Android SDK・NDK 29.0.13846066 / Chrome 158.0.8127.108（DSR-12 計測時のみ）
- 証拠の一次保存先: `work/dsr/`（実行ログ・性能計測・再現スクリプト。`.gitignore` 対象の作業用）。本書はその索引と判定を残す。外部レビュー担当が GitHub 上で追えるよう、コマンド・結果・条件は本書へ直接記載する。

## 0. 候補SHAとRuntime識別子

| 種類 | SHA / ID | 内容 |
|---|---|---|
| 第2回外部独立レビュー対象 | `3fea5633f1f2c09c64b879f1c1907e4547540fba` | CHANGES REQUESTED（P0 0 / P1 0 / P2 4 / P3 1） |
| 本修正のコード・テスト・Runtime候補 | `4259d24`（`build(runtime): reseal ...`） | review#2 の5指摘対応 + 新規テスト + Runtime再封緘 |
| 本台帳を含む最終HEAD | PR #6 の最新HEAD（本台帳コミット） | docs のみ。コード候補 `4259d24` から Runtime 入力を変更しない |
| 第1回レビュー対象（参照用） | `a02dbf5` | 旧候補。§4 の旧記録だけがこの SHA に属する |
| 旧 Windows 正式成果物の対象 | `c01afa6` | 旧 Runtime `de7600b6…` 向け。最終候補の成果物ではない（§8） |
| Windows 正式ビルド回数 | 累積 2 回（既消費） | 今回は 0 回。予算をリセットしない |
| Android 正式ビルド | なし（BLOCKED） | 署名資格情報が無いため未実行 |

| Runtime 項目 | 前回候補（3fea563） | 本候補 |
|---|---|---|
| source Runtime buildId | `9ab0b7bb…` | `0809be366c56db0500e3877682353340ebbdfcb7d425dad856c8981c6bd31177` |
| managed Runtime buildId | `82f24427…` | `4aaf026df104d23548978f6cb36bf8b60c2b8cdcd5b61d26eca965fc4fd60888` |
| managed generationId | `844164bd…` | `3da3b9a0a4022578667a8df3f5bacfa354fa4fa33d7308425850f20f88ab71aa` |
| bundled index sha256 | `1b9aac4d…` | 変更なし（68 active + 14 restore-only、内容不変） |

**docs-only コミットの契約（P3-01 修正）**: 証拠を記録するための docs のみのコミットは Runtime 入力（`src/`・`assets/`・`schemas/`・`legacy-dungeontypes/`）を**変更しない**。したがって台帳 HEAD が進んでも source/managed buildId と成果物は不変で、再ビルドは不要である。本台帳コミット後に `node tools/runtime-release.mjs --check` と `npm run runtime:check` が同じ buildId・`trackedFilesWritten: []` を返すことを確認している。コード候補 SHA（`4259d24`）と台帳 HEAD は区別して記録する。公開・タグ・正式成果物の対象SHAは、外部独立レビューとオーナー承認後に決定する（今回は公開操作を行わない）。

## 1. 判定サマリ（本候補・自己検証）

| ID | 内容 | 区分 | 本候補の判定 | 主な証拠 |
|---|---|---|---|---|
| DSR-01/02 | MME配布統合・68 MOD完全性（#2） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 全82アーカイブの size+SHA-256 検証、認証復元28件、実管理サーバー12/12、§3-P2-01・§5・§9 |
| DSR-03 | Androidガイドボタン重なり（#4） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 座標契約修正、有限予約フォールバック、25/25テスト（60ラウンドのランダム障害物＋対象画面マトリクス）＋CDP 10ケース、§3-P2-02 |
| DSR-04 | Androidマイワールドのスクロール（#3） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | `android-ui-dsr04` 18/18（前回受け入れ済み・今回変更なし） |
| DSR-05/06 | 音楽失敗診断・同曲再試行（#1） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 前回受け入れ済み。所有権競合10件 PASS、`music-retry-failure` 18/18 |
| DSR-07 | 音楽とフロア遷移の同期 | 推奨 | **延期** | 前回と同じ。今回の指摘対象外 |
| DSR-08 | サーバー全音源接続待ち | 条件付き | **延期** | ブラウザー実機での軽量再現が前提 |
| DSR-09 | v1.0→v1.1保存互換 | 必須 | **PASS（自動・実カタログ移行）／所有者別 PARTIAL・実機 PENDING OWNER VALIDATION** | §6。前回受け入れ済み |
| DSR-10 | 固定マップ開始地点 | 条件付き | **延期** | 前回と同じ |
| DSR-11/13 | 固定マップ全件・旧版広域互換 | 対象外 | **対象外** | マスタープランで当初から対象外 |
| DSR-12 | 性能改善 PERF-01〜03 | 上限付き | **PERF-02 採用維持（証拠補完）／PERF-01・PERF-03 延期** | §7。試行2 / 成功1（確認測定は不算入） |
| DSR-14 | 統合検証 | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | §5・§9 |
| DSR-15 | 正式配布・公開 | 必須 | **今回未実施／旧成果物は旧候補向け** | §8 |
| レビュー#2 P2-01 | 全82同梱アーカイブの完全性 | 指摘 | **解決** | §3-P2-01 |
| レビュー#2 P2-02 | ガイド配置（座標契約・実予約） | 指摘 | **解決（自動検証。物理的極小画面の終端は実機/オーナー確認）** | §3-P2-02 |
| レビュー#2 P2-03 | 採用済み性能改善の証拠補完 | 指摘 | **解決（採用維持。事前登録の手続き不備は残件として明記）** | §3-P2-03・§7 |
| レビュー#2 P2-04 | 実管理サーバー回帰ゲート | 指摘 | **解決（12/12 PASS）** | §3-P2-04・§9 |
| レビュー#2 P3-01 | 台帳・PR本文の整合 | 指摘 | **解決** | §3-P3-01・本台帳・PR本文 |

実機でしか確認できない項目は PASS ではなく **PENDING OWNER VALIDATION** と明記した。外部独立レビューの APPROVE を代行するものではない。

## 2. 第1回外部独立レビュー（9件）の状態

前回の9件は、第2回レビューで「7件は受け入れ可能」と判定された。以下は現在の状態。

| 指摘 | 現在の状態 |
|---|---|
| P1-01 サーバー配布経路 | **受け入れ済み。** 第2回 P2-01 で管理外54件の完全性検証を追加して完成（§3-P2-01） |
| P1-02 音楽再試行の非同期競合 | **受け入れ済み・変更なし。** `music-retry-failure` 18/18 |
| P2-01 ガイドボタン衝突時の代替配置 | **再修正。** 第2回 P2-02 で座標契約と実予約を修正（§3-P2-02） |
| P2-02 スクロール適用境界 | **受け入れ済み・変更なし。** `android-ui-dsr04` 18/18 |
| P2-03 保存互換の検証範囲 | **受け入れ済み・変更なし。** §6 |
| P2-04 正式成果物と候補SHA | **受け入れ済み・変更なし。** 旧成果物は保持し最終候補向けと扱わない（§8） |
| P2-05 管理原本のGit照合必須化 | **受け入れ済み・変更なし。** `mme-managed-git-verification` 6/6 |
| P3-01 台帳・PR本文の統一 | **再修正。** 第2回 P3-01 で節番号・docs-only契約を修正（§3-P3-01） |
| P3-02 スクロール状態初期化 | **受け入れ済み・変更なし** |

## 3. 第2回外部独立レビュー（5件）への対応

| 指摘 | 根本原因 | 修正 | 検証 |
|---|---|---|---|
| **P2-01** 全同梱アーカイブの完全性 | `inspectArtifact()` は管理対象28件のみ size+SHA-256 を検証し、管理外54件（active 40 + restore-only 14）は size のみ。展開キャッシュが有効だと同一サイズ破損が起動検証を通過し、直接取得経路が404になっていた | 全82件を固定インデックスの size+SHA-256 で検証。SHAは `createReadStream` + `createHash` の1MiBチャンク逐次（1件ずつ、750MBをメモリに載せない）。管理対象は認証原本から個別復元→再検証、管理外は公式ビルダーを1回だけ実行→**全82件を再検証**。修復不能（またはコールバック無し）は起動時 fail closed。mtime/sizeのみでの代替なし。パス制限・世代pin・Git照合・原子的書込み・HTTPハッシュ照合は不変 | 新規7テスト＋既存で `mme-bundled-runtime-integrity` **18/18**、配布3スイート **35/35**。修正前は同一サイズ破損で起動通過・HTTP 404、修正後は復元1回＋再検証成功・HTTP 200＋catalog sha（before/after: `work/dsr/review3/a-p201-before-after.txt`）。修復不能は起動 reject。実リポジトリ82件 749,328,099 bytes invalid 0。起動検証コスト **546ms（暖機539ms、初回1,653ms）**、GC後 arrayBuffers 0.14MB |
| **P2-02** ガイド配置の座標契約と実予約 | (A) `scanCandidates()` が正規化矩形の `left/top` を参照していたが `normalizeBox()` は `x/y/right/bottom` を返し、障害物端由来の候補が NaN で全滅。(B) `resolved:"reserve"` を実レイアウトへ反映する仕組みが settings/MyWorld/music-effect 以外になく、衝突した右上を表示したまま `modeGuidePlacementResolved=false` により毎フレーム再探索していた | (A) 矩形契約を `{x,y,w,h,left,top,right,bottom}` の1系統に統一し、探索は正規化フィールドのみ使用。非有限値を関数境界で排除。(B) `planGuidePlacement()` の有限ポリシー: ①素のレイアウト探索 → ②既存 `topInsetForReserve` 契約で画面レイアウトが予約バンドを空けた**実矩形を再収集して再探索**（全操作が画面内に残る場合のみ採用） → ③44 CSS px以上のアイコンドック → ④決定的 `deferred`（重なりを描かず、F1/パッドdash/ポーズハブのguide行で代替アクセス）。状態キーでプランをキャッシュし、解決後は測定・探索なし。画面遷移/リサイズで1回だけ再計画。player menus/MOD管理/music-player に共通 top inset、package一覧は下段ツールバーが出ないよう可視行をクリップ。描画とヒットテストは同一関数 | `android-ui-dsr03` **25/25**、影響UI 20スイート **293/293**、music系19スイート **464/464**。実Chrome/CDP 10ケースで DOM実測とプラン矩形の差 **0 view単位**・操作矩形との重なり **0**・`passes<=2`。400×225で**44×44 CSS pxの実DOM dock**を確認（`work/dsr/review3/B-cdp.txt`）。修正前は music-effect 2件・MOD長ラベル1件の衝突と無限再探索を再現 |
| **P2-03** 採用済み性能改善の証拠補完 | PERF-02 の採用判断は測定前にノイズ許容・回帰許容値を記録していなかった。baseline2 の測定時は他エージェント試験が並行し、候補測定との条件が対称でなかった。絶対msはセッション間で再現しない | 新規の性能探索・実装は**行わない**。baseline=`945f881`（候補の親＝初期baseline）、候補=`bebf5d7` を git から実バイトで固定し、同一ブラウザ内で baseline/candidate を交互A/B（N=5、ウォームアップ1、コールド=localStorage/IndexedDBクリア+reload ignoreCache）。SW変種混入を404で遮断した凍結スナップショット（HEAD `3fea563` 相当、822ファイル）で測定。高周波・キャッシュ上限到達時の値同一性/時間/メモリも測定 | §7。Fantasy起動 generationUi **1281.6→617.1 ms（-51.8%）**、startWall **1626→964.7（-40.7%）**、操作可能まで **1486.9→814.8（-45.2%）**、mapGeneration **963.9→296.0（-69.3%）**、frame p99/max **950.9→366.9（-61.4%）**、longTask max **981→332（-66.2%）**、heap 493.7→497.5MB（+0.8%=ノイズ）。一括進入 **10.54→2.70 s（-74.4%）**。代表WorldGen3 `fantasy-crown:royal-capital` generationUi **-50.0%**。MMEは `worldgen45` が当該registryをimportせず **N/A**。固定seedダイジェスト全一致、Node参照実装との不一致0。試行台帳は 2/1 のまま（確認測定は不算入）。**採用維持** |
| **P2-04** 実管理サーバー回帰ゲート | 前回は小規模fixtureのHTTPテストのみで、実管理配布準備を含む実リポジトリ起動経路を証明していなかった。以前の9項目は旧候補の記録 | コード候補コミット・Runtime再封緘・source/managed整合確認の後、`startServer()` の実managed経路（fixture注入なし）を起動し12項目をHTTP検証 | §9。**12/12 PASS**（起動18,297ms＝managed準備含む）。固定pin一致、アプリシェル、catalog byte-identical 68+14、二重IDなし、32パッケージの id/version/sha256 一致、管理MME・管理外パック・展開リソース（管理/管理外）・/__distribution の実取得とSHA一致、世代混在なし |
| **P3-01** 台帳とPR本文の修正 | 節参照のずれ（性能/正式ビルド/実機確認）、「docsのみのコミットがRuntime入力を変える」という誤記、コード候補SHAと台帳HEADの混同 | 本書を再構成し、§0・§1・§3・§8・§9・§10・§11 の参照を実見出しに一致。docs-onlyコミットはRuntime入力を**変更しない**（§0）と明記し、コード候補 SHA と台帳 HEAD を分離。PR本文も同じ数値・SHA・状態に統一 | 本台帳とPR本文。台帳コミット後に `runtime:check` が同一 buildId・`trackedFilesWritten: []` を返すことを確認 |

## 4. 旧候補（a02dbf5 / 3fea563）の記録 — 参照専用

本候補の結果ではない。混同しないこと。

| 項目 | a02dbf5（第1回レビュー対象） | 3fea563（第2回レビュー対象） |
|---|---|---|
| JS 全テスト | 1241 tests / pass 1239 / fail 0 / skip 2 | 1290 tests / pass 1288 / fail 0 / skip 2 |
| Rust テスト | lib 89 + 統合1（PASS） | 同左（PASS） |
| source / managed buildId | `de7600b6…` / `4d7f2f20…` | `9ab0b7bb…` / `82f24427…` |
| サーバー回帰ゲート | 旧9項目（fixture 9/9、旧候補記録） | fixture HTTP テスト（実管理サーバーは今回 §9 で新規実施） |
| Windows 成果物 | `c01afa6` 向け（旧 Runtime `de7600b6…`）。最終成果物ではない | 同左（成果物は旧候補のまま） |

## 5. 自動検証（本候補 `4259d24`）

コマンドはリポジトリルートで実行。実行日 2026-12-05（JST）。

| # | 検証 | コマンド | 結果 |
|---|---|---|---|
| 1 | Runtime 整合（source） | `npm run runtime:check:source` | PASS（buildId `0809be36…`） |
| 2 | Runtime 整合（managed・固定buildId） | `npm run runtime:check` | PASS（buildId `4aaf026d…` / generationId `3da3b9a0…` / `trackedFilesWritten: []`） |
| 3 | MOD Schema | `npm run schema:check` | PASS（`errors: []`） |
| 4 | アセット検証 | `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning、audio 32 files 50.94MB、tile atlas `errors: []`） |
| 5 | JS 全テスト | `node --test tests/*.test.mjs` | **PASS: 1313 tests / pass 1311 / fail 0 / skipped 2**（45.9s）。skip は opt-in heavy full-catalog（`GATE_W_FULL_CATALOG=1`）と Playwright 必須の実 IndexedDB テスト |
| 6 | Rust テスト | `CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target` | §5.1 |
| 7 | 配布監査 | `node --test tests/runtime-distribution-audit.test.mjs` | PASS 5/5（`tauri-dist` を新buildIdで再stage後） |
| 8 | 対象回帰（A/B/統括） | `node --test tests/mme-bundled-runtime-integrity.test.mjs tests/mme-bundled-distribution.test.mjs tests/mme-managed-git-verification.test.mjs tests/android-ui-dsr03-guide-button-layout.test.mjs tests/runtime-update-contract.test.mjs tests/worldgen3-sampling-hash.test.mjs` | PASS（上記個別件数の合計。全スイートは #5 に含む） |
| 9 | 実管理サーバー回帰ゲート | `node work/dsr/review3/server-gate.mjs` | **PASS 12/12**（§9） |
| 10 | 実リポジトリ全82アーカイブ監査 | 読み取り専用の `inspectBundledArchiveArtifacts()`（`work/dsr/review3/a-p201-*.txt`） | PASS（82/82、749,328,099 bytes、invalid 0、書込みなし） |

補足:
- Runtime 再封緘は `node tools/runtime-release.mjs --write`（source `9ab0b7bb…`→`0809be36…`）と `tools/mme-g16/distribution.v1.json` の managed pin 更新（`82f24427…`→`4aaf026d…`）で行った。固定build ID の assert は無効化していない。
- `tauri-dist` / `tauri-dist-windows` は生成物であり、新buildIdへ `node tools/stage-tauri-dist.mjs --windows` で再stageした（正式コンパイルではない）。
- 修正前の FAIL を先に再現してから修正している（同一サイズ破損の起動通過/404、NaN候補、無限再探索、性能の非対称測定）。

### 5.1 Rust テスト結果

`CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target` を、`TEMP`/`TMP` をワークスペース内 `work/dsr/tmp` に向けて実行（本セッションの子プロセスが既定 `%TEMP%` に書けない環境制約のため。Rustコードは今回変更していない）。結果: lib 89 passed / integration 1 passed / 空スイート2、すべて ok（`work/dsr/review3/final-cargo-test.txt`）。

## 6. 保存所有者ごとの互換性マトリクス（P2-03 前回分・変更なし）

前回の実カタログ移行検証を維持。今回の変更（配布・UI・性能）は保存形式・MOD構成に触れていない。実機所有者は PENDING OWNER VALIDATION。

| 保存所有者 | 証拠 | 判定 |
|---|---|---|
| 通常出撃（continueCheckpoint） | `mod3-checkpoint-management`、`challenge-save`（normal run settle）、`save-transfer` | 自動PASS（MOD依存/中断）+ PARTIAL（実機継続） |
| ムゲンジゲン | `mugen-adventure`、`mugen-gameplay` | 自動PASS / 実機PENDING |
| MME | `mugen-gameplay`（新旧MME保存）、`mod3-checkpoint-management`（MME checkpoint lock） | 自動PASS（保存形式/依存）+ 実機PENDING |
| BlockDim | `save-transfer`、`tutorial-workshop` | PARTIAL / 実機PENDING |
| チャレンジ | `challenge-save`（混合visit・既存保存保持・abort-before-complete・stale write拒否） | 自動PASS（ロジック）+ 実IndexedDBはskip |
| マイワールド | `tutorial-workshop`、`settings` | PENDING OWNER VALIDATION |
| 設定 | `settings` 16件 | 自動PASS / 実機PENDING |
| 音楽プレーヤー | `music-player`（settings移行・debounce/flush/直列化・quota）、`music-effects`ほか | 自動PASS / 実機PENDING |
| 手動MOD・同梱MOD構成 | 既存4+16+正規化＋**実カタログ移行2**（v1.0.0 54件→v1.1.0 82件、identity不変、28件追加のみ、modSetHash不変、checkpoint keyset互換） | 自動PASS（実カタログ移行） |

本番保存データは使用しない。fixture は隔離temp root / 合成repositoryのみ。

## 7. 性能改善（DSR-12）— 証拠補完（P2-03）

### 7.1 対象・条件・SHA

| 項目 | 値 |
|---|---|
| 初期baseline SHA | `945f881`（`test(save): prove ...`。候補 `bebf5d7` の親＝初期baseline） |
| 採用候補 SHA | `bebf5d7`（`perf(worldgen): memoize the fantasy feature hash per field`） |
| 親候補 SHA | `945f881`（採用済み性能候補は本件のみ。増分＝累積） |
| Runtime | 本候補 `4259d24` で再封緘（性能コードは `bebf5d7` から不変） |
| 環境 | Windows 11 / Node 26.12.1 / Chrome 158.0.8127.108 headless（`--headless=new --disable-extensions --enable-precise-memory-info --window-size=1280,720`、dSF=1）/ 実 `src`・`assets`・`tauri-resources` を静的配信 |
| seed / ワールド / MOD | seed `20260921` / `fantasy-arcane:mage-academy`、`fantasy-crown:royal-capital` / 68 active + 14 restore-only、既定設定 |
| 測定回数 | N=5（ウォームアップ1/アーム/ケース） |
| ウォーム/コールド | コールド = `localStorage`/`IndexedDB` クリア + `Page.reload(ignoreCache)` + SW遮断。同一ブラウザ内で baseline/candidate を交互A/B |
| 凍結入力 | `git archive HEAD`（`3fea563`）のスパースsnapshot、822ファイル、結合SHA `100ac179…`。`945f881:node-registry.js` sha `a044a188…`、`bebf5d7` 側 `12cdac75…`＋`sampling-hash 270714e3…` を git 記録値と照合 |
| 主指標 | generationUi / mapGeneration / generationToInteractive / startWall / frame p95・p99・max / longTask / heap / 生成ダイジェスト |

**事前登録の不備（明記）**: 当初の採用測定では、ノイズ許容値・回帰許容値を**測定前に固定して記録していなかった**。これはマスタープラン第6節-1の手続き不適合であり、後付けで「事前に定めていた」とは記録しない。今回の確認測定は比較条件（seed/N/交互A/B/凍結入力/指標）を測定前に固定したが、これは事後確認であり当初の手続き不備を解消しない（オーナー判断事項として残す）。

### 7.2 確認測定結果（baseline → candidate、N=5中央値）

| ケース | 指標 | baseline | candidate | 変化 |
|---|---|---|---|---|
| Fantasy起動 | generationUi | 1281.6 ms | 617.1 ms | **-51.8%** |
| 〃 | startWall | 1626 ms | 964.7 ms | -40.7% |
| 〃 | 操作可能まで（generationToInteractive相当） | 1486.9 ms | 814.8 ms | -45.2% |
| 〃 | mapGeneration | 963.9 ms | 296.0 ms | -69.3% |
| 〃 | 開始窓 frame p99/max | 950.9 ms | 366.9 ms | -61.4% |
| 〃 | longTask max | 981 ms | 332 ms | -66.2% |
| 〃 | heap | 493.7 MB | 497.5 MB | +0.8%（ノイズ） |
| 一括進入 (400,400) | メインスレッド停止 | 10.54 s | 2.70 s | **-74.4%** |
| 〃 | frame p99/max | 10.48 s | 2.60 s | -75.2% |
| 〃 | heap | 540.7 MB | 520.4 MB | -3.7% |
| 代表WorldGen3 `fantasy-crown:royal-capital` | generationUi | 1253.8 ms | 626.5 ms | -50.0% |
| 〃 | startWall / toInteractive | — | — | -38.4% / -42.9% |
| 〃 | frame p99 / longTask | — | — | -54.4% / -59.8% |
| MME 代表 | — | — | — | **N/A**: `worldgen45` は `node-registry`/`generation-graph` をimportせず変更経路に到達しない（コード確認） |

- ペア差は全run正（generationUi 536〜1,240ms、jump 6,795〜8,396ms）。同一アーム内変動（±3〜7%）を大きく超過。
- **絶対msの再現性なし**: 同ツリーでも本セッションは両アーム1.5〜2.7倍遅く、履歴の「863.8→226.7ms（-73.8%）」は今回「1281.6→617.1ms（-51.8%）」。**履歴の絶対値・改善率の無条件引用は不可**（相対改善の方向・桁は一致）。p95は小標本（開始窓65〜70件、jump窓2件）で不安定。
- p95/p99フレーム時間・メモリは上表のとおり前後比較を記録。改善は「生成・進入時の停止」に限定し、未測定の描画品質・連続フレーム改善を主張しない。

### 7.3 生成同一性・共通レジストリ副次影響

- 固定seedダイジェスト全run・両アーム一致: Fantasy `e2471582…`、jump `41bf86f0…`、royal-capital `be827e9f…`。
- Node独立参照実装とのフィールドバイト比較 6構成×2,304セルで不一致 **0**。高周波2ケースと上限クリアを跨ぐ値同一性テストを `tests/worldgen3-sampling-hash.test.mjs` に追加（3/3 PASS）。
- 低周波（出荷コンテンツ相当）: ヒット率99.82〜99.93%、ハッシュ工程 **5.1〜5.5倍高速**。高周波256×256@2.0: ヒット率55%、サンプリング工程 **1.7倍遅い**（ユーザー作成graphの領域。同梱カタログの頻度は全graph走査で0.0078〜0.085）。
- `SAMPLING_CACHE_LIMIT=65,536`: 200,704 distinct key（3回以上クリア）で**値不一致0**、GC後リークなし。スラッシング時のみサンプリング工程が最大2.11倍遅い。
- プロファイル: hash連鎖 約36% → メモリ参照12%へ置換。新ホットスポット・GC比率増なし。

### 7.4 試行台帳（新規探索なし）

| 分野 | 試行 | 成功 | 状態 |
|---|---|---|---|
| PERF-01 | 0 | 0 | 延期（測定は可能。安全な単一改善なし） |
| PERF-02 | 1 | 1 | **採用維持**（bebf5d7） |
| PERF-03 | 1 | 0 | 延期（memo化候補は回帰し撤回済み） |
| 合計 | **2** | **1** | 上限15/9 |

確認測定は新規試行・新規成功に数えない。今回は新しい性能改善仮説の探索・実装を**行っていない**。性能目的の正式ビルドも**未実施**。

## 8. 正式ビルド・成果物

### 8.1 旧 Windows 成果物（保持・旧候補向け）

**最終候補の成果物ではない。**

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 414,967,808 | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,200,978 | `9d9537a3b457c2a401f79f0f85ad40fa946409311e0c27294a8f7140459987a9` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（旧） | 4,516,699 | `ec4885090d07921b3d44d006d499ec357102423d4386762940a89f74e0bf0e62` |

- 保存場所: `dist/frp/v1.1.0/c01afa6b96fbf4aa0f34db4a205398b678c7594d/windows/`（`build.json` / `SHA256SUMS.txt` とともに保持）。
- `build.json`: `candidateSha c01afa6…`、`runtimeBuildId de7600b6…`、`bundledIndexSha256 1b9aac4d…`。本候補の Runtime は source `0809be36…` / managed `4aaf026d…` で異なる。

### 8.2 今回の正式ビルド

- **Windows: 未実施（0回）。** 累積2回の予算をリセットしない。Tauri/NSIS の正式コンパイルなし。
- **Android: 未実施（BLOCKED継続）。** 署名資格情報なし。versionCode 1010000 / アプリID・署名は v1.0.0 から不変。
- 正式ビルドは、外部独立レビュー承認とオーナーの明示指示の後、確定したコード候補に対して行う。成果物は `build.json` に candidate SHA / Runtime buildId / bundled index sha を記録し、台帳はコード候補SHAと成果物SHAを分離する。docsのみの台帳コミットはRuntime入力を変えないため再ビルド不要（§0）。

## 9. 実管理サーバー回帰ゲート（P2-04）— 12/12 PASS

実行順: レビュー#2修正完了（A/B） → 統合 → Runtime再封緘 → コード候補コミット `4259d24` → source/managed整合確認 → **実管理サーバー起動** → HTTP検証。

- コマンド: `node work/dsr/review3/server-gate.mjs`（`startServer()` の実managed経路。fixture注入なし）
- 起動: **18,297 ms**（`prepareManagedDistribution` の認証・起動を含む）。`trackedFilesWritten: []`。

| # | 確認項目 | 結果 |
|---|---|---|
| 1 | 管理配布の正式な認証・起動経路が成功 | PASS |
| 2 | 配信Runtime buildIdが固定pinと一致（served=release=prepared=pin `4aaf026d…`） | PASS |
| 3 | アプリシェル取得（200、12,049 bytes） | PASS |
| 4 | 同梱カタログが68現行＋14復元専用（82 records）かつコミット済みindexとbyte-identical（sha `1b9aac4d…`） | PASS |
| 5 | 現行IDの二重表示・重複なし（unique 68 / active 68） | PASS |
| 6 | 管理配布32パッケージのid/version/sha256がconfig pin・release indexと一致 | PASS（mismatch 0） |
| 7 | 代表的MMEパックの直接アーカイブ（sha一致 17,445,344 bytes） | PASS |
| 8 | 代表的な管理外同梱パックの直接アーカイブ（`core-visual-showcase` sha一致） | PASS |
| 9 | 展開済み同梱リソース（管理MME、catalog sha一致） | PASS |
| 10 | 〃（管理外パック、catalog sha一致） | PASS |
| 11 | `/__distribution` から代表アーカイブ取得（pinned sha一致） | PASS |
| 12 | 固定世代・取得元の混在なし（runtime/release/prepared/catalog同一世代） | PASS |

### キャッシュと更新契約の整理

| 契約 | 実装/正本 | 既存テスト | 今回の補完 |
|---|---|---|---|
| Runtime世代切り替え（旧SW→新Runtime） | `src/runtime-update-guard.js`、`sw.template.js`（`CACHE_VERSION`/`RUNTIME_BUILD_ID`）、`/__runtime?launch=` | `runtime-distribution-audit`（provenance/STALE_RUNTIME）、`runtime:check` | **追加**: `tests/runtime-update-contract.test.mjs` 7/7（待機中は操作不可・1タブreload不可・activated mismatchのみ自動reload1回・controllerchangeで復帰） |
| 旧アセットキャッシュの扱い | `sw.template.js` activate は `key !== CACHE_VERSION` かつ runtime/旧v系prefixのみ削除、install失敗は自分のpartial cacheのみ削除 | なし（生成物監査のみ） | **追加**: 同テストで削除対象限定・active cache保持を固定 |
| 同梱インデックスの更新 | SWがhash付きfetch、serverも同バイト配信 | `mme-bundled-*`、`runtime-distribution-audit` | 実サーバーゲート #4 |
| 既存保存データの維持 | SW/guardはcachesとreload latchのみ（IndexedDB/localStorage非使用） | `v11-save-compatibility`、`v11-real-catalog-save-migration`、`challenge-save` | **追加**: 同テストで静的に固定 |
| 手動MODの維持 | MOD3 repositoryはSW/guardから独立 | `bundled-mods-migration-r-c`、`mod3-checkpoint-management` | 既存 |
| 既存の有効/無効設定の維持 | profile records / enabledSource | `v11-save-compatibility`、`bundled-mods-migration-r-c` | 既存 |

既存の正常な配布キャッシュ・生成物は再利用し、無条件削除は行っていない。異常系（キャッシュ欠落/破損）は P2-01 の fixture テストで証明。代表MMEの実プレイ・保存・再開は§11のオーナー確認。

## 10. 未実施・延期・残件

1. 正式ビルド（Windows/Android）と成果物ハッシュ確定（§8）。
2. 実機確認（§11）。Androidのガイド重なり・スクロール・上書き更新、Windowsの音楽再試行、両OSの68MOD/MME出撃・保存・再開、v1.0保存移行。
3. 実 IndexedDB の保存競合テストは本環境で Playwright 不在のため skip。実機または導入環境での再実行が必要。
4. P2-02 の `deferred` 終端は物理的に44 CSS pxの空きが無い極小ビューポート（約400×225以下）でのみ到達し得る。重なりは描かないが、その画面ではフローティングガイドを抑制し、F1/ゲームパッドdash/ポーズハブのguide行で代替アクセスする。実機での当該極小条件は未確認。
5. P2-02 の実機リスク: `env(safe-area-inset-*)` が0を返すWebView、長い翻訳でボタンが高くなる場合、回転直後の再測定タイミング。CDP 1x環境では未再現。
6. DSR-12 PERF-01 / PERF-03 は延期（§7.4）。PERF-02 は採用維持だが、当初の事前登録不備（§7.1）はオーナー判断事項として残る。ユーザー作成graphの高周波領域ではサンプリング工程が最大約1.7倍遅くなり得る。
7. DSR-07 / DSR-08 / DSR-10 は前回同様延期。
8. 音楽の初回失敗の引き金（asset protocol仮説）は実機ログ待ち。
9. 起動時に全82アーカイブをSHA-256検証するため 0.55〜1.7秒（低速ディスク/クラウド同期で増加）。修復不能時は起動失敗、起動後破損は再起動まで404（fail closed）。
10. Android正式ビルドの署名環境はオーナー作業。

## 11. オーナー実機確認チェックリスト（未確認）

**PENDING OWNER VALIDATION**。AIは実機操作の結果を確認できない。

1. **Issue #2**: 新規インストール直後、同梱MOD 68件。MME代表ワールドへ出撃→保存→再開（オフライン可）。
2. **Issue #4**: 設定・マイワールドHUD・音楽プレーヤー・MOD管理・詳細で、ガイドボタンと画面内操作部品を**それぞれタップできる**。狭い画面・横画面・safe areaで重ならない（`deferred` になる極小画面ではポーズハブの「プレイヤーズガイド」行・F1・パッドdashで開けること）。
3. **Issue #3**: ポペットのトップ/サブメニュー・素材カタログ・文字一覧・プロパティで上下スワイプ。上で後続、下で先行、端で反転せず、スワイプ直後のタップで誤発火しない。
4. **Issue #1**: Windows実機で音楽の読み込み失敗時に案内が出て同曲再試行できる。連打・停止・曲変更・画面遷移で破綻しない。
5. 神モードのカメラ・ピンチ・カーソル・掴み・ブラシ・ステッカー・試遊・完全プレイ（マウス/キーボード/パッド）。
6. 通常出撃・ムゲンジゲン・BlockDim・チャレンジ・MME・マイワールド・設定・音楽の既存保存がv1.0.0からの上書き更新後に開ける（隔離バックアップ環境）。
7. MODの一括導入/解除・バニラ復元。既存の有効/無効が変わっていない。
8. Windows/Androidの上書き更新（同一署名・同一アプリID）が成功し、保存が残る。
9. マウスドラッグのメニュースクロールが従来どおり。
10. 旧Service Workerから新Runtimeへの更新が実機で案内どおり進み、保存・手動MOD・有効/無効設定が残る。

## 12. 独立レビューと実行契約

- 内部独立レビュー: **0回**（レビュー専用サブエージェント・内部再レビューを含め実施していない）。
- 内部独立再レビュー: **0回**。
- 本書の判定は実装担当の自己検証（差分確認・対象/統合/回帰テスト・異常系・設計照合・証拠記録）に限定し、外部独立レビューの APPROVE を代行しない。
- 第2回外部独立レビューの合否は ChatGPT が担当する。

## 13. 変更コミット（本候補）

| コミット | 内容 |
|---|---|
| `3de25fc` | P2-01 全82同梱アーカイブの size+SHA-256 検証・類型別復元・fail closed |
| `d5b8233` | P2-02 矩形契約修正・有限予約フォールバック・dock/deferred・対象画面の inset |
| `173ff67` | P2-04 旧SW→新Runtime更新契約の軽量テスト |
| `9b4d4b8` | P2-03 高性能域/キャッシュ上限の値同一性テスト（採用維持の保護） |
| `4259d24` | Runtime再封緘（source `0809be36…` / managed `4aaf026d…`） |
| （本台帳コミット） | 証拠台帳・PR本文の更新（docsのみ。Runtime入力は不変） |
