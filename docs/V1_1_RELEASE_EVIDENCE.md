# v1.1.0 DSR 検証証拠台帳（公開版）

- 対象: Yuソーカイアクション v1.1.0（Distribution & Stability Release）
- 正本: [v1.1 マスタープラン](V1_1_MASTER_PLAN.md)
- 対象ブランチ: `feat/v1.1-dsr` / PR #6
- 更新: 2026-12-07 第9次（Windows実機再現に対するコード・診断修正候補 `9d8bb17`。元の実機経路、UNC/WebView2の音源取得、実機プレイの受け入れは未確認。§17）
- 前回更新: 2026-12-06 第8次（**第8回外部独立レビュー対応: 同一run内の遷移所有権**。P2-01 キャンセル時のホスト位相復元の所有権、P2-02 同一run内の遷移競合に対する回帰テスト R8-01〜R8-14、遅延commitの所有権ガード、全generation cleanupへの generation claim 伝搬。**新しいWindows正式ビルド成功（Integrity `ready`）**。コード候補 `67e2808`、Runtime source `c3f675e4…` / managed `d774d8f8…`。§16）
- 前回更新: 2026-12-06 第7次（**第7回外部独立レビュー対応**: Challengeへの方法2完全適用（Phase A→B→C）、再試行の非同期境界所有権、予約消失時の再生拒否、本番接続テスト。P1-02はオーナー仕様訂正により撤回。コード候補 `fe62ea5`、Runtime再封緘。§15）
- 前回更新: 2026-12-06 第6次（**v1.1 追加修正: 方法2 音源先行取得 + 正式版開発者コンソール**。候補 `e56950c`、Windows正式ビルド成功・Integrity `ready`。§14）
- 前回更新: 2026-12-06 第5次（**第6回外部独立レビュー P1-01/P2-01 対応・第4回 Windows 正式ビルド成功**: Challenge待機異常終了の所有権ゲート、保存後復旧、E15〜E20、Runtime再封緘 source `661c0df2…` / managed `7b09a253…`、正式成果物 `eb14bff` の Integrity `ready`、起動スモーク S0/S1/S2/S5 PASS・S3/S4 UNVERIFIED。§5.7 / §8.6）
- 前回更新: 2026-12-06 第4次（**第5回外部独立レビュー対応**: 異常終了の既存復元経路への接続・Challenge例外・保存後音楽状態・保存待機中の所有権保護・E01〜E14。§5.6）。第4回対応は §5.5、Track A/B の初回統合は §5.2 / §8.5
- 前回更新: 2026-12-06 第2次（**Track A: 音楽読み込み・探索開始の統合**（§5.2）、**Track B: Windows Integrity 原因確定と起動診断・配布基盤の修正**（§8.5））。インシデント記録は §15〜§16 を追加
- 前回更新: 2026-12-06 第1次（オーナー実機確認 FAIL による判定失効・P0-01 起動障害の調査と起動診断/スモーク修正。§8.4）
- 検証環境: Windows 11 / Node.js 26.12.1 / Rust 1.97.1 (x86_64-pc-windows-msvc) / JDK 17 / Android SDK・NDK 29.0.13846066 / Chrome 158.0.8127.108（性能・CDP計測時のみ）
- 現在の判定: **コード修正候補・実機確認待ち**（§17）。第8回候補はオーナー環境で再現したため受け入れ不可。マージ・タグ・公開は未実施。
- **比較用の前候補**: `67e2808` の単体EXE/インストーラーは **Low を継承せず Medium で起動可能**で Integrity `ready`（§16.5）。起動スモークは S0/S1/S2/S5 PASS・S3/S4 UNVERIFIED。実機プレイ・受け入れは未確認であり、PASS としては記録しない
- 前回配布成果物: `e56950c` の単体EXE/インストーラー（§14.4）。実機比較用に保持し、最新候補の成果物と混同しない
- ~~最終ステータス: READY FOR EXTERNAL REVIEW~~ ← 第6回レビュー対応と第4回ビルド完了により更新（記録として保持）
- ~~最終判定: READY FOR WINDOWS OWNER VALIDATION~~ ← 2026-12-06 実機結果により失効（記録として保持）
- ~~最終判定: FAIL / 正式公開 BLOCKED（第1次判定）~~ ← 原因は §8.5 で確定。起動PASSは未確認だったため公開BLOCKEDを継続していた
- 証拠の一次保存先: `work/dsr/`（実行ログ・性能計測・再現スクリプト。`.gitignore` 対象の作業用）。本書はその索引と判定を残す。外部レビュー担当が GitHub 上で追えるよう、コマンド・結果・条件は本書へ直接記載する。

## 0. 候補SHAとRuntime識別子

| 種類 | SHA / ID | 内容 |
|---|---|---|
| **最新のWindows修正候補（§17）** | `9d8bb17dc3ab6be944709b4a735da69442591b01` | 実機診断に基づく音源更新の競合、音楽再試行・待機、CSP、診断v2。実機受け入れ未確認。 |
| **第8回レビュー対応のコード・テスト・Runtime候補（旧Windows比較対象）** | `67e2808e7f6d4eec05e1d9917cb748b7f4fd5d04` | 同一run内の古い遷移cleanupが新しい遷移のホスト位相/状態を書き換える経路を所有権で遮断。`releaseFloorTransition()` の分類結果、generation claim、遅延commitガード、全cleanupへのclaim伝搬。R8-01〜R8-14。Runtime再封緘（§16）。**本節のWindows正式成果物の対象SHA** |
| 第7回レビュー対応のコード・テスト・Runtime候補（前候補・保持） | `fe62ea5a79c787152af9093cb5f85a9a2bf03a3e` | チャレンジ通常型・混合型への方法2完全適用（Phase A→B→C）、再試行の非同期境界所有権、`playCurrent()` の予約消失時拒否、Phase B取消時のホスト位相復元、M2-18/21の本番接続化、R-01〜R-09。Runtime 再封緘（§15）。 |
| 前回Windows正式ビルド対象（保持・再ビルドなし） | `e56950cab5683996e70074c2c8d89ca654cd73e6` | 方法2（音源先行取得→ワールド生成→遷移コミット後の新規再生試行）と正式版 DevTools。`retry` の新試行化、旧予約/ゲート/WAITING 保持の撤去、挑戦/MME/ムゲン/BlockDim の共通化。Runtime 再封緘（§14）。**前回Windows正式成果物の対象SHA（実機比較用に保持）** |
| 第6回レビュー対応の最終候補（前候補） | `eb14bffc995431010a08242b548b5fb2deb050a5` | Challenge音楽待機の異常終了を所有権で分類し、古い要求による画面/マップ/ホスト位相/音楽所有権の上書きを禁止。保存後復旧の所有権も修正。E15〜E20。Runtime 再封緘済み（§5.7）。**旧Windows正式成果物の対象SHA** |
| 第6回レビュー1回目修正候補（履歴） | `cf618b1d97b9d36a964df08e62452b48a493a2e5` | 初回修正。独立セルフレビューで P1-1（公開後復旧の所有権）を検出し `eb14bff` で修正。ビルド#1は成功したが成果物は差し替え（§8.6） |
| 第5回レビュー対応のコード・テスト・Runtime 候補（異常系接続） | `10ac9e99b283f64b2c3333386ee9d3d48efd280b` | 異常終了の既存復元経路への接続、Challenge例外の外側復元、保存後音楽状態の確認、保存待機中の所有権保護、E01〜E14。Runtime 再封緘済み（§5.6） |
| 第4回レビュー対応のコード・テスト・Runtime 候補（Track A/B接続契約） | `ac8516b4208cddfa55845d2ef78754cb8f050de0` | 完了通知・再試行/自動復帰/所有権・保存後音楽確定・診断・Windows配布ゲートの統合修正。Runtime 再封緘済み（§5.5）。第5回レビューの対象 |
| 前回のTrack A/B候補（レビュー対象） | `bd982c53e0583d49c55202d60cd24749f747e83f` | 音楽の待機・再試行契約の統合（Track A）と Windows Integrity・起動診断・配布検証（Track B）。第4回レビューの対象（§5.2） |
| 直近の Windows 正式成果物（実機 FAIL・参照専用） | `b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6` | 起動失敗の原因は**成果物が Low を継承していたこと**（§8.5）。成果物自体は保持し、配布不可と判定する |
| 第3回外部独立レビュー対象 | `f21559ba29d3fb9151d021c37a259a521ac182d8` | P2-01 ガイド配置キャッシュ / P2-02 高周波性能回帰 / P3-01 性能検証手続き |
| 前回のコード・テスト候補 | `b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6`（`fix(ui): invalidate ... (review#3 P2-01)`） | P2-01修正 + 新規回帰テスト + Runtime再封緘 |
| 本台帳を含む最終HEAD | PR #6 の最新HEAD（本台帳コミット） | docs。コード候補は上記（本コミット） |
| 第2回レビュー対象（参照用） | `3fea5633f1f2c09c64b879f1c1907e4547540fba` | CHANGES REQUESTED（P0 0 / P1 0 / P2 4 / P3 1）。対応候補は `4259d24` |
| 第1回レビュー対象（参照用） | `a02dbf5` | 旧候補。§4 の旧記録だけがこの SHA に属する |
| 旧 Windows 正式成果物の対象 | `c01afa6` | 旧 Runtime `de7600b6…` 向け。最終候補の成果物ではない（§8.1） |
| Windows 正式ビルド回数 | **今回 1回 / 累積 6回** | 第8回対応で Windows 正式ビルドを1回実施し成功（§16.5）。前回 `e56950c` の成果物は実機比較用に保持 |
| Android 正式ビルド | なし（BLOCKED） | 署名資格情報が無いため未実行（今回 0 回） |

| Runtime 項目 | 前回候補（`b73d458`） | 前回Track A/B（`bd982c5`） | 第4回レビュー対応（`ac8516b`） |
|---|---|---|---|
| source Runtime buildId | `77a843f9a69912c9379f0ce107ad55aa589a9ccffba76fa229510c4dc38e4542` | `9056a68596485ca964b6b72b184f5d6532126aff3bafbdf19f77b34fb81553a3` | `28566fbee6a477faf7556160e7c77c8e71b51e04b7953a5ba83acf00f0e8e070` |
| source files | 972 | 973 | 977 |
| managed Runtime buildId | `128f2f9b5eada37ccf2f073b51f6a9fa4a215aaebe48f8466770601fb5a92480` | `b6a6992e5b000741889b28aa7275ecb2b8e05cb195096c3493e7c4e90b6e00e9` | `1d79830a5592894afa721412039210892083396fe3cc17cd783bed6f7d547a78` |
| managed generationId | `53808627176bc16272335cf449c08f377bc7c84f33ab600f1c559597a6d2d8e5` | `6ce9c5e96322f3498a2f4d28e518b9cba349f7bc4b3654d08f50adc1f5642402` | `325e667b589f95cd8f07e249b4d181d081bfb0a26de98c697cca742ba76f0e00` |
| bundled index sha256 | `1b9aac4d…`（68 active + 14 restore-only） | **変更なし**（同一 `1b9aac4d…`、内容不変） | **変更なし**（同一 `1b9aac4d…`、内容不変） |

第5回レビュー対応（`10ac9e9`）のRuntime: source `73c04ac3…` / **978 files**、managed `3d6e4abd…`、generationId `2aeed0e2…`。同梱MOD index `1b9aac4d…` は不変。

第6回レビュー対応（`eb14bff`）のRuntime: source `661c0df21f493ec39db49e6b266f9b4253ee5f0fec9a9dbf3a29fd1e59672075` / **978 files**、managed `7b09a253940863e08867370600a09e60cd88b55a1fe81fcdc0ab2fef7e3b1eca`、generationId `6fc870d93d2f50be44a459289481328c538e99e9ad41d6b75fba19aa9d35991c`。同梱MOD index `1b9aac4d…`（68 active + 14 restore-only）と `modSetHash 383f818d…` は不変。`distribution.v1.json` の managed pin も同値へ更新した（pin assert は無効化していない）。

v1.1 追加修正（`e56950c`）のRuntime: source `32da2eabd33bd03d108ab5498a6d4320c7e0dad21057a545b4772b916208cd2c` / **979 files**、managed `6e5510d9b162b99dcf19a285c75fe377faf92f8f385a25ff411aa86198547a1e`、generationId `4ebd024341d2bfbdbe961c57e8aae88aac3fd7f401a451404f44e20bda840137`。同梱MOD index `1b9aac4d…`（68 active + 14 restore-only）と `modSetHash 383f818d…` は不変。§14 を参照。

第7回レビュー対応（`fe62ea5`）のRuntime: source `bc7b2a1156c661f7746acd2e643ff7bf449184c6ed50fa922059d76334e350e7` / **979 files**、managed `b346eacc50af3dbe46bef2861e27f11229364e0807d8c43de91136425ffe9da4`、generationId `24ea9764608ce91f899f07cac0c4dc7a0fcdc20938601015896d352ed80ded7f`、`trackedFilesWritten: []`。`tools/mme-g16/distribution.v1.json` のpinを同値へ更新。§15 を参照。

第8回レビュー対応（`67e2808`）のRuntime: source `c3f675e44e36dfd604db24521b07efc66a9536332347c696910e28417def3906` / **979 files**、managed `d774d8f8366c20179ab149ed45e3c3b134bde2978bc53e651dd6a867313a419f`、generationId `7ffacb3fe189a5a09006f6f61f6c1733094e1b3e532744e5ae22538cd00f6b71`、`trackedFilesWritten: []`。`tools/mme-g16/distribution.v1.json` のpinを同値へ更新（pin assert は無効化していない）。同梱MOD index `1b9aac4d…`（68 active + 14 restore-only）と `modSetHash 383f818d…` は不変。§16 を参照。

**docs-only コミットの契約（P3-01）**: 証拠を記録するための docs のみのコミットは Runtime 入力（`src/`・`assets/`・`schemas/`・`legacy-dungeontypes/`）を**変更しない**。したがって台帳 HEAD が進んでも source/managed buildId と成果物は不変で、再ビルドは不要である。本台帳コミット後に `node tools/runtime-release.mjs --check` と `npm run runtime:check` が同じ buildId・`trackedFilesWritten: []` を返すことを確認している。コード候補 SHA（`b73d458`）と台帳 HEAD は区別して記録する。公開・タグ・正式成果物の対象SHAは、オーナーのWindows実機確認後に決定する（今回は公開操作を行わない）。

## 1. 判定サマリ（本候補・自己検証）

> **2026-12-06 追記**: 下表は 2026-12-05 時点の自己検証の記録である。「実機 PENDING OWNER VALIDATION」は
> オーナー実機確認により **FAIL** となった（起動直後にウィンドウ消失。§8.4）。表中の PASS は
> **自動検証の結果**であり、製品としての起動・操作の PASS ではない。

| ID | 内容 | 区分 | 本候補の判定 | 主な証拠 |
|---|---|---|---|---|
| DSR-01/02 | MME配布統合・68 MOD完全性（#2） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 全82アーカイブの size+SHA-256 検証、認証復元28件、実管理サーバー12/12、§3-P2-01・§5・§9 |
| DSR-03 | Androidガイドボタン重なり（#4） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 座標契約・有限予約フォールバックに加え、第3回 P2-01 で配置計画のキャッシュ依存を修正。`android-ui-dsr03-*` **40/40**、CDP **25/25**、§3.5-P2-01 |
| DSR-04 | Androidマイワールドのスクロール（#3） | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | `android-ui-dsr04` 18/18（前回受け入れ済み・今回変更なし） |
| DSR-05/06 | 音楽失敗診断・同曲再試行（#1） | 必須 | **解決（自動検証）／実機 PENDING OWNER VALIDATION** | 再試行無反応の直接原因（`!state.map` 早期 return・期限切れ要求の非移行）を特定し、共通待機ゲートで再試行契約を統合。`music-floor-gate` **22/22**、対象 **225/225**、`test:music-effects` **289/289**。実機の初回失敗段階は新診断ログで確認する（§5.2） |
| DSR-07 | 音楽とフロア遷移の同期 | 推奨 | **解決（自動検証）／実機 PENDING OWNER VALIDATION** | 通常出撃・ムゲンジゲン・MME・チャレンジ通常型/混合型・次フロアで「音楽準備完了まで探索開始しない」契約を共通化。チャレンジの待機画面欠落を解消（§5.2） |
| DSR-08 | サーバー全音源接続待ち | 条件付き | **延期** | ブラウザー実機での軽量再現が前提 |
| DSR-09 | v1.0→v1.1保存互換 | 必須 | **PASS（自動・実カタログ移行）／所有者別 PARTIAL・実機 PENDING OWNER VALIDATION** | §6。前回受け入れ済み |
| DSR-10 | 固定マップ開始地点 | 条件付き | **延期** | 前回と同じ |
| DSR-11/13 | 固定マップ全件・旧版広域互換 | 対象外 | **対象外** | マスタープランで当初から対象外 |
| DSR-12 | 性能改善 PERF-01〜03 | 上限付き | **PERF-02 正式採用／探索終了／PERF-01・03 延期** | §7。試行2 / 成功1。既知の高周波回帰と手続き不備はオーナー受け入れ |
| DSR-14 | 統合検証 | 必須 | **PASS（自動）／実機 PENDING OWNER VALIDATION** | 全JS **1350 tests / pass 1348 / fail 0 / skipped 2**、Rust **120 passed**、Integrity PS **87 assertions**、Runtime 整合 PASS（§5.3・§5.4） |
| DSR-15 | 正式配布・公開 | 必須 | **既存成果物は配布不可と判定（Low 継承）／Android未実施／公開未実施** | §8.5。`tools/windows-release-integrity-check.ps1` が `blocked`（exit 1）。次回ビルドの前提を §8.5 に記載 |
| P0-01 / P1-01 / P1-02 | Windows 起動障害・起動診断・スモーク | 指摘 | **原因確定（自動検証）／修正後の実起動は実機 PENDING** | 原因は成果物が明示 Low を継承したこと。起動診断・自動強制終了の撤回・スモーク判定を修正（§8.5） |
| レビュー#2 P2-01 | 全82同梱アーカイブの完全性 | 指摘 | **解決（維持）** | §3-P2-01 |
| レビュー#2 P2-02 | ガイド配置（座標契約・実予約） | 指摘 | **解決（維持。極小画面の終端は実機/オーナー確認）** | §3-P2-02 |
| レビュー#2 P2-03 | 採用済み性能改善の証拠補完 | 指摘 | **解決（PERF-02は正式採用。事前登録の手続き不備はオーナー受け入れ）** | §3-P2-03・§7 |
| レビュー#2 P2-04 | 実管理サーバー回帰ゲート | 指摘 | **解決（最新候補で12/12再実行）** | §3-P2-04・§9 |
| レビュー#2 P3-01 | 台帳・PR本文の整合 | 指摘 | **解決（維持）** | §3-P3-01 |
| レビュー#3 P2-01 | ガイド配置キャッシュの更新漏れ | 指摘 | **解決（自動検証）／実機 PENDING OWNER VALIDATION** | §3.5-P2-01 |
| レビュー#3 P2-02 | 高周波ワールドの性能回帰 | 指摘 | **オーナー受け入れ（既知の制約として記録）** | §3.5.3・§7.5 |
| レビュー#3 P3-01 | 性能検証の手続き・証拠不足 | 指摘 | **オーナー受け入れ（既知の制約として記録）** | §3.5.3・§7.5 |

実機でしか確認できない項目は PASS ではなく **PENDING OWNER VALIDATION** と明記した。外部独立レビューの APPROVE を代行するものではない。Windows正式ビルドは生成・限定的な起動確認までで、実機プレイの受け入れ検証はオーナーが行う。

## 2. 第1回外部独立レビュー（9件）の状態

前回の9件は、第2回レビューで「7件は受け入れ可能」と判定された。以下は現在の状態。

| 指摘 | 現在の状態 |
|---|---|
| P1-01 サーバー配布経路 | **受け入れ済み。** 第2回 P2-01 で管理外54件の完全性検証を追加して完成（§3-P2-01） |
| P1-02 音楽再試行の非同期競合 | **受け入れ済み・変更なし。** `music-retry-failure` 18/18 |
| P2-01 ガイドボタン衝突時の代替配置 | **再修正。** 第2回 P2-02 で座標契約と実予約を修正（§3-P2-02） |
| P2-02 スクロール適用境界 | **受け入れ済み・変更なし。** `android-ui-dsr04` 18/18 |
| P2-03 保存互換の検証範囲 | **受け入れ済み・変更なし。** §6 |
| P2-04 正式成果物と候補SHA | **受け入れ済み・変更なし。** 旧成果物は保持し最終候補向けと扱わない（§8.1） |
| P2-05 管理原本のGit照合必須化 | **受け入れ済み・変更なし。** `mme-managed-git-verification` 6/6 |
| P3-01 台帳・PR本文の統一 | **再修正。** 第2回 P3-01 で節番号・docs-only契約を修正（§3-P3-01） |
| P3-02 スクロール状態初期化 | **受け入れ済み・変更なし** |

## 3. 第2回外部独立レビュー（5件）への対応

| 指摘 | 根本原因 | 修正 | 検証 |
|---|---|---|---|
| **P2-01** 全同梱アーカイブの完全性 | `inspectArtifact()` は管理対象28件のみ size+SHA-256 を検証し、管理外54件（active 40 + restore-only 14）は size のみ。展開キャッシュが有効だと同一サイズ破損が起動検証を通過し、直接取得経路が404になっていた | 全82件を固定インデックスの size+SHA-256 で検証。SHAは `createReadStream` + `createHash` の1MiBチャンク逐次（1件ずつ、750MBをメモリに載せない）。管理対象は認証原本から個別復元→再検証、管理外は公式ビルダーを1回だけ実行→**全82件を再検証**。修復不能（またはコールバック無し）は起動時 fail closed。mtime/sizeのみでの代替なし。パス制限・世代pin・Git照合・原子的書込み・HTTPハッシュ照合は不変 | 新規7テスト＋既存で `mme-bundled-runtime-integrity` **18/18**、配布3スイート **35/35**。修正前は同一サイズ破損で起動通過・HTTP 404、修正後は復元1回＋再検証成功・HTTP 200＋catalog sha（before/after: `work/dsr/review3/a-p201-before-after.txt`）。修復不能は起動 reject。実リポジトリ82件 749,328,099 bytes invalid 0。起動検証コスト **546ms（暖機539ms、初回1,653ms）**、GC後 arrayBuffers 0.14MB |
| **P2-02** ガイド配置の座標契約と実予約 | (A) `scanCandidates()` が正規化矩形の `left/top` を参照していたが `normalizeBox()` は `x/y/right/bottom` を返し、障害物端由来の候補が NaN で全滅。(B) `resolved:"reserve"` を実レイアウトへ反映する仕組みが settings/MyWorld/music-effect 以外になく、衝突した右上を表示したまま `modeGuidePlacementResolved=false` により毎フレーム再探索していた | (A) 矩形契約を `{x,y,w,h,left,top,right,bottom}` の1系統に統一し、探索は正規化フィールドのみ使用。非有限値を関数境界で排除。(B) `planGuidePlacement()` の有限ポリシー: ①素のレイアウト探索 → ②既存 `topInsetForReserve` 契約で画面レイアウトが予約バンドを空けた**実矩形を再収集して再探索**（全操作が画面内に残る場合のみ採用） → ③44 CSS px以上のアイコンドック → ④決定的 `deferred`（重なりを描かず、F1/パッドdash/ポーズハブのguide行で代替アクセス）。状態キーでプランをキャッシュし、解決後は測定・探索なし。画面遷移/リサイズで1回だけ再計画。player menus/MOD管理/music-player に共通 top inset、package一覧は下段ツールバーが出ないよう可視行をクリップ。描画とヒットテストは同一関数 | `android-ui-dsr03` **25/25**、影響UI 20スイート **293/293**、music系19スイート **464/464**。実Chrome/CDP 10ケースで DOM実測とプラン矩形の差 **0 view単位**・操作矩形との重なり **0**・`passes<=2`。400×225で**44×44 CSS pxの実DOM dock**を確認（`work/dsr/review3/B-cdp.txt`）。修正前は music-effect 2件・MOD長ラベル1件の衝突と無限再探索を再現 |
| **P2-03** 採用済み性能改善の証拠補完 | PERF-02 の採用判断は測定前にノイズ許容・回帰許容値を記録していなかった。baseline2 の測定時は他エージェント試験が並行し、候補測定との条件が対称でなかった。絶対msはセッション間で再現しない | 新規の性能探索・実装は**行わない**。baseline=`945f881`（候補の親＝初期baseline）、候補=`bebf5d7` を git から実バイトで固定し、同一ブラウザ内で baseline/candidate を交互A/B（N=5、ウォームアップ1、コールド=localStorage/IndexedDBクリア+reload ignoreCache）。SW変種混入を404で遮断した凍結スナップショット（HEAD `3fea563` 相当、822ファイル）で測定。高周波・キャッシュ上限到達時の値同一性/時間/メモリも測定 | §7。Fantasy起動 generationUi **1281.6→617.1 ms（-51.8%）**、startWall **1626→964.7（-40.7%）**、操作可能まで **1486.9→814.8（-45.2%）**、mapGeneration **963.9→296.0（-69.3%）**、frame p99/max **950.9→366.9（-61.4%）**、longTask max **981→332（-66.2%）**、heap 493.7→497.5MB（+0.8%=ノイズ）。一括進入 **10.54→2.70 s（-74.4%）**。代表WorldGen3 `fantasy-crown:royal-capital` generationUi **-50.0%**。MMEは `worldgen45` が当該registryをimportせず **N/A**。固定seedダイジェスト全一致、Node参照実装との不一致0。試行台帳は 2/1 のまま（確認測定は不算入）。**正式採用** |
| **P2-04** 実管理サーバー回帰ゲート | 前回は小規模fixtureのHTTPテストのみで、実管理配布準備を含む実リポジトリ起動経路を証明していなかった。以前の9項目は旧候補の記録 | コード候補コミット・Runtime再封緘・source/managed整合確認の後、`startServer()` の実managed経路（fixture注入なし）を起動し12項目をHTTP検証 | §9。**12/12 PASS**（当時の起動18,297ms＝managed準備含む。最新候補では20,500msで再実行）。固定pin一致、アプリシェル、catalog byte-identical 68+14、二重IDなし、32パッケージの id/version/sha256 一致、管理MME・管理外パック・展開リソース（管理/管理外）・/__distribution の実取得とSHA一致、世代混在なし |
| **P3-01** 台帳とPR本文の修正 | 節参照のずれ（性能/正式ビルド/実機確認）、「docsのみのコミットがRuntime入力を変える」という誤記、コード候補SHAと台帳HEADの混同 | 本書を再構成し、§0・§1・§3・§8・§9・§10・§11 の参照を実見出しに一致。docs-onlyコミットはRuntime入力を**変更しない**（§0）と明記し、コード候補 SHA と台帳 HEAD を分離。PR本文も同じ数値・SHA・状態に統一 | 本台帳とPR本文。台帳コミット後に `runtime:check` が同一 buildId・`trackedFilesWritten: []` を返すことを確認 |

## 3.5 第3回外部独立レビュー（3件）への対応

### 3.5.1 オーナー判断（2026-12-05）

| 指摘 | オーナー判断 |
|---|---|
| P2-01 ガイド配置キャッシュの更新漏れ | **今回修正する** |
| P2-02 高周波ワールドの性能回帰 | **現状を受け入れる** |
| P3-01 性能検証の手続き・証拠不足 | **現状を受け入れる** |

PERF-02 のメモ化による性能改善を**正式採用**し、DSR-12 の性能探索はここで終了する。以下は「問題が存在しない」という意味ではなく、既知の制約を理解したうえで v1.1 への採用を承認した記録である。

- 高周波のユーザー作成 graph では、サンプリング工程が約 **1.7倍**遅くなる場合がある。
- キャッシュが頻繁にクリアされる条件では、サンプリング工程が最大約 **2.11倍**遅くなる測定結果がある。
- 初回性能測定時の**許容ノイズ・回帰許容値の事前登録に不備**があった。
- **p95 の測定証拠には限界**がある（小標本）。
- **絶対的な処理時間と改善率には測定環境による変動**がある。

性能工程の終了状態: PERF-01 **0試行・0成功（延期）** / PERF-02 **1試行・1成功（正式採用）** / PERF-03 **1試行・0成功（延期）** / 累積 **2試行・1成功**。新規性能改善、周波数による条件分岐の追加、追加ベンチマーク、性能候補の再選定は**禁止**。今回の限定修正で新たな重大回帰が発生した場合に限り、今回の変更だけを修正する。今回、性能目的の実装・計測は行っていない。

### 3.5.2 P2-01 ガイド配置キャッシュの更新漏れ（解決）

**根本原因.** `modeGuideStateKey()` は `state.screen`・workshop の panel/focus・`settingsPage`・`settingsFocus`・`state.lastInput`・`workspaceMenuSignature()` だけを連結していた。`workspaceMenuSignature()` も music player の page/track/folder index、player menu の行数、MOD の選択 index しか持たない。このため、実際の操作矩形を動かす次の状態がキーに反映されず、古い配置計画が再利用され得た。

- settings: UIサイズ・文字サイズ・端末クラス・言語・**スクロール窓**（`settingsPagePositions[page].top`）。
- music-effect: 基本/詳細トグル、表示ページ（可視範囲）、レイアウト高さ。
- music-player: 表示対象リスト/フォルダ切替、リスト件数、表示スケール、大画面/コンパクト切替。
- MOD管理: レコードの追加・削除・有効/無効（`profile.revision`・レコード数）による操作部品構成の変化。
- workshop: パネルの内容キー（catalog/characters/text 等）、タッチレイアウト、HUD構成（god/formal/production）。
- 逆に、別画面の page/focus や選択中の音楽行など、矩形を動かさない状態でも計画が破棄されていた。

**修正.** `src/guide-layout-state.js` を追加し、画面所有レイアウトごとの依存表（`GUIDE_LAYOUT_DEPENDENCIES`）と純粋な直列化 `guideLayoutSignature(kind, values)`、`guidePlanStateKey({ screen, kind, values })` を定義した。`main.js` は `modeGuideLayoutKind()` / `modeGuideLayoutValues(kind)` で O(1) の状態読み取りだけを行い、キーを組み立てる。music-effect は `effectMenuPageStart()`（`effect-menu` の可視ページ先頭）を新たに export し、生の focus ではなく**表示範囲**をキーに使う（同一ページ内のフォーカス移動では再探索しない）。選択中の音楽行/フォルダと workshop のタッチスクロール位置は、実モジュールの矩形が変わらないことをテストで確認してキーから除外した。キャッシュヒット条件（同一キー・シェル幅/高さ・ラベル）と、リサイズ/orientation/visualViewport でのリセットは維持し、毎フレームの矩形再収集・再探索は行わない。

**検証.**

- 新規 `tests/android-ui-dsr03-guide-layout-cache.test.mjs` **15/15**。旧キー相当の依存表では **11/15 失敗**（UI/文字サイズ、music-effect の詳細/ページ、music-player のフォルダ/件数/スケール、MOD revision/records、workshop panelKey、main.js 配線が無効化されないことを再現。赤確認の11件にはテストヘルパー側の不備1件も含まれ、同時に修正した）。実レイアウト（`settingsLayout`・`effectMenuLayout`・`musicPlayerLayout`・`packageMenuButtons`/`packageListRects`・`menuRects`）とキーを突き合わせ、依存状態の変更で矩形が変わること／非依存状態では変わらないことを固定。
- 既存 `android-ui-dsr03-guide-button-layout` **25/25** 維持（通常配置・予約配置・dock・deferred・描画/ヒットテスト共通矩形）。
- 対象13スイート **291/291**。
- 実Chrome/CDP **25/25**: settings の UI/文字サイズ・ページ、music-player のフォルダ切替と選択行の再利用、music-effect の詳細/ページ/同一ページ内フォーカス、settings↔detail の画面遷移、MOD管理のベースライン。すべて `passes<=2`・衝突0・DOM/計画矩形差0・画面外操作0。ヘッドレス環境では音声ホストが ready にならないため、music 画面は入力ハンドラが変更するのと同じレイアウト状態を直接駆動し、実レイアウトモジュールで矩形を生成した（`work/dsr/review4/p201-cdp.txt`）。
- 今回の修正による新たな重大回帰は、対象回帰・全JS・Rust・配布監査・実管理サーバーゲートの範囲では確認されていない。極小画面の `deferred` 代替アクセスは従来どおり Android 実機確認項目として残す。

### 3.5.3 P2-02 / P3-01（オーナー受け入れ）

- **P2-02 高周波ワールドの性能回帰**: ユーザー作成の高周波 graph でサンプリング工程が約1.7倍遅くなる場合、キャッシュスラッシング時に最大約2.11倍遅くなる測定結果を既知の制約として受け入れる。同梱コンテンツの周波数は全graph走査で0.0078〜0.085であり、出荷コンテンツではヒット率99.82〜99.93%・ハッシュ工程5.1〜5.5倍高速。**追加の性能修正・条件分岐・再計測は行わない。**
- **P3-01 性能検証の手続き・証拠不足**: 初回採用測定でノイズ許容・回帰許容値を測定前に固定していなかった事実、p95の限界、絶対msの非再現性を記録したまま受け入れる。これは手続きが是正されたという意味ではない。**新規性能探索・再選定は行わない。**

## 4. 旧候補（a02dbf5 / 3fea563）の記録 — 参照専用

本候補の結果ではない。混同しないこと。

| 項目 | a02dbf5（第1回レビュー対象） | 3fea563（第2回レビュー対象） |
|---|---|---|
| JS 全テスト | 1241 tests / pass 1239 / fail 0 / skip 2 | 1290 tests / pass 1288 / fail 0 / skip 2 |
| Rust テスト | lib 89 + 統合1（PASS） | 同左（PASS） |
| source / managed buildId | `de7600b6…` / `4d7f2f20…` | `9ab0b7bb…` / `82f24427…` |
| サーバー回帰ゲート | 旧9項目（fixture 9/9、旧候補記録） | fixture HTTP テスト（実管理サーバーは今回 §9 で新規実施） |
| Windows 成果物 | `c01afa6` 向け（旧 Runtime `de7600b6…`）。最終成果物ではない | 同左（成果物は旧候補のまま） |

## 5. 自動検証（本候補 `b73d458`）

コマンドはリポジトリルートで実行。実行日 2026-12-05（JST）。

| # | 検証 | コマンド | 結果 |
|---|---|---|---|
| 1 | Runtime 整合（source） | `npm run runtime:check:source` | PASS（buildId `77a843f9…`、972 files） |
| 2 | Runtime 整合（managed・固定buildId） | `npm run runtime:check` | PASS（buildId `128f2f9b…` / generationId `53808627…` / `trackedFilesWritten: []`） |
| 3 | MOD Schema | `npm run schema:check` | PASS（`errors: []`、5 checks true） |
| 4 | アセット検証 | `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning、audio 32 files 50.94MB、tile atlas `errors: []`、entries 14） |
| 5 | JS 全テスト | `node --test tests/*.test.mjs` | **PASS: 1328 tests / pass 1326 / fail 0 / skipped 2**（48.2s）。skip は opt-in heavy full-catalog（`GATE_W_FULL_CATALOG=1`）と Playwright 必須の実 IndexedDB テスト |
| 6 | Rust テスト | `CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target` | lib **89 passed** / 統合 **1 passed** / 0 failed（§5.1） |
| 7 | 配布監査 | `npm run runtime:audit` | PASS（`errors: []`。frontend 975 files / 228,404,837 bytes、資源 2,699 files / 748,978,023 bytes、両stage `77a843f9…`）。`node --test tests/runtime-distribution-audit.test.mjs` も全JS #5に含めてPASS |
| 8 | 対象回帰 | `node --test tests/android-ui-dsr03-guide-button-layout.test.mjs tests/android-ui-dsr03-guide-layout-cache.test.mjs tests/android-ui-dsr04-workshop-menu-scroll.test.mjs tests/settings.test.mjs tests/music-effects-menu.test.mjs tests/music-effects.test.mjs tests/music-effects-edit.test.mjs tests/music-player-view.test.mjs tests/music-player.test.mjs tests/music-read-model.test.mjs tests/mods3-package-store.test.mjs tests/mods3-package.test.mjs tests/mods3-stored-record-normalization.test.mjs` | **291/291 PASS**（guide 25 + cache 15 + DSR-04 18 + settings/music/MOD 233） |
| 9 | 実管理サーバー回帰ゲート | `node work/dsr/review3/server-gate.mjs` | **PASS 12/12**（起動 20,500ms。§9） |
| 10 | 実ブラウザー/CDP 状態遷移 | `node work/dsr/review4/p201-cdp.mjs` | **25/25 PASS**（§3.5-P2-01） |
| 11 | Windows 正式ビルド | `.\build-all.ps1 -WindowsOnly -CandidateSha b73d458…` | PASS（Preflight成功、`tauri build --ci` 成功。§8.2） |

補足:
- Runtime 再封緘は `node tools/runtime-release.mjs --write`（source `0809be36…`→`77a843f9…`、971→972 files＝新規 `src/guide-layout-state.js`）と `tools/mme-g16/distribution.v1.json` の managed pin 更新（`4aaf026d…`→`128f2f9b…`）で行った。managed build ID は `generateRuntimeRelease({ root, catalogBytes })` の実計算値と一致することを `runtime:check` で確認。固定build ID の assert は無効化していない。
- `tauri-dist` / `tauri-dist-windows` は生成物であり、新buildIdへ `node tools/stage-tauri-dist.mjs --windows` で再stageした。正式ビルド内でも再生成・監査された。
- 修正前の FAIL を先に再現してから修正している（P2-01 の旧キー衝突、music-effect の詳細/ページ、music-player のフォルダ切替、MOD の構成変化）。全テストの無制限な反復は行っていない。

### 5.1 Rust テスト結果

`CARGO_PROFILE_DEV_DEBUG=0 cargo test --offline --locked --manifest-path src-tauri/Cargo.toml --target-dir src-tauri/target` を、`TEMP`/`TMP` をワークスペース内 `work/dsr/tmp` に向けて実行。結果: lib **89 passed** / integration **1 passed** / 空スイート2、すべて ok（`work/dsr/review4/cargo-test.txt`）。Rustコードは今回変更していない。

### 5.2 Track A 音楽読み込み・探索開始の統合（2026-12-06）

オーナー実機報告（初回読み込みがほぼ失敗／再試行が無反応／出撃取消→再出撃で復旧／チャレンジだけ待機画面が
出ず次のフロアを探索しながら読み込む）に対する限定統合修正。**実機未確認のため PASS ではなく
PENDING OWNER VALIDATION** である。

#### 原因（コード解析＋旧実装の再現で確定した分）

| # | 欠陥 | 根拠 | 確度 |
|---|---|---|---|
| A | 再試行の無反応: `retryMusicForHostEvent()` 先頭の `!musicHostAdapter.canRecover({floor}) \|\| !state.map` が、フロア生成中（新フロア要求・旧マップ）では常に false を返す | 旧実装再現で `canRecover:true, stateMap:null, legacyResult:false, newPlayAttempts:0` | 高 |
| B | 期限切れ要求の非移行: 期限切れ後の再試行は新しい試行IDを作らず `false` を返し、結果も理由も UI に届かない | 旧実装再現で `expiredRetryResult:false, newAttemptIdAllocated:false` | 高 |
| C | チャレンジ無待機: `launchChallenge()` が `floorCommitted()` を fire-and-forget して即 `playing` へ進む。準備完了待ちも再試行 UI も存在しない | 旧実装再現で `startedWithoutReadiness:true, readinessReady:false, pending:"loading"` | 高 |
| D | 段階不明: 失敗が選曲・所有権・ソース解決・IO・デコード・再生開始・準備完了通知のどこで起きても診断が無い | 既存診断は段階×試行×所有権の相関を持たない | 高 |

**初回読み込み失敗そのものの段階は実機未確定**である。旧コードの再現とコード解析では、失敗を
「悪化・隠蔽」していた欠陥（A〜D）までを確定した。段階特定のため、要求ID・試行ID・run epoch・
transition ID・候補曲ID・段階・経過ms・失敗分類を持つ構造化診断を追加した（絶対パス・トークン・
ファイル内容は記録しない）。**実機ログなしでこれ以上の原因特定は行わない**（マスタープラン §6 の条件）。

#### 出撃取消→再出撃で復旧していた理由

旧設計では失敗後も待機所有権（proposal・`deferPlaying` 済み committed floor・死んだ pending）が残り、
上記 A/B の契約により再試行が no-op になる。一方「取消」は `cancelActiveFloorGeneration()` →
`cancelFloorPlayback(owner)` → `abortFloorTransition()` を実行し、次の出撃は `beginRun()` が
deferred floor / proposals / bypass / runEpoch を破棄して**新しい所有権と新しい pending** を作る。
つまり復旧していたのは「再試行が直った」からではなく、**壊れた待機所有権を捨てて別の開始経路へ
乗り換えていた**ためである。**取消を内部的に発生させる回避実装は入れていない。**

#### 修正

| 対象 | 内容 |
|---|---|
| `src/audio3/floor-music-gate.js`（新規） | モード非依存の共通待機ゲート。`attemptId`/`playbackRequestId`、3秒判定（値は 3000 のまま）、明示再試行（新試行／進行中への合流／拒否理由）、自動復帰（visibility/online/resume は既存試行の継続のみ）、明示バイパス（最終・遅延完了で戻らない）、取消、旧非同期の late-completion 拒否、構造化診断 |
| `src/audio3/music-host-adapter.js` | `retryFloorPlayback` / `canRetryFloorPlayback` 追加。`deferredFloor` の owner 検証、`music-off`/`user-stopped`/`user-paused`/`floor-bypass`/`release-pending`/`foreign-attempt`/`stale-floor-owner`/`selection-invalidated` の分類、await 中の owner 変更を late reject。`floorPlaybackReadiness` に `requestId`/`attemptId`/`floorKey` を追加のみ |
| `src/audio3/music-player.js` | `retryFloorPlayback` 追加。live→`JOINED`、recoverable→同一 request 内で新 attempt 番号、期限切れ→旧 request を fence して新 request ID、STUCK_IO・停止・OFF・pause・別選曲は拒否理由を返す、連打は `floorRetryTasks` で合流、**SourceHealth は変更しない**、未解放資源は再利用しない |
| `src/main.js` | `awaitGeneratedFloorMusic()` を共通ゲートへ委譲。`beginChallengeExplorationMusicWait()` を追加し、チャレンジ通常型・混合型・次フロアも**同じ待機画面・同じ契約**を通す。保存・報酬・ロック・共有主人公レベルは各モードのまま |

#### チャレンジモードの変更前後

| | 変更前 | 変更後 |
|---|---|---|
| 初回出撃・次フロア | 候補生成後すぐ `playing`。音楽は fire-and-forget | **durable commit 前**に共通待機画面で準備を待ち、ready 後に保存→成功時のみ確定 |
| 待機画面 | 出ない | 通常探索と同じ（音楽読み込み中／準備待機／失敗／再試行／標準BGMで開始／取消） |
| 失敗時 | 標準BGMで開始し、後からユーザー音楽へ切替 | 失敗理由と再試行を提示。明示的な標準BGM選択なしに探索を開始しない |
| 死亡による同一フロア再生成 | 曲送りなし | **曲送りなし**（待機もしない）を維持 |
| 保存失敗 | — | 音楽所有権とフロア準備状態を復元（取消と同じ後始末） |

#### 修正前 FAIL / 修正後 PASS

```
legacy-retry         { canRecover: true, stateMap: null, legacyResult: false,
                       newPlayAttempts: 0, pending: null }          // 再試行が無反応
legacy-retry-normal  { canRecover: true, firstAttempt: 1, sameAttemptIdAfterRetry: true }
legacy-retry-expired { expiredRetryResult: false, newAttemptIdAllocated: false }
legacy-challenge     { startedWithoutReadiness: true, readinessReady: false, pending: "loading" }
```

統合レビューで追加検出した不整合（**標準BGMバイパスが「出撃中止」として振る舞う**）も修正前 FAIL を再現:

```
✖ A-T15 normal next floor: explicit bypass uses the live transition and bypasses the new floor
✖ A-T12 challenge next floor: explicit bypass uses the live transition and bypasses the new floor
AssertionError: an explicit bypass with a live transition must be accepted
  false !== true        ← bypass() が false（CANCELLED = 出撃中止）
```

原因は `continueWithGameBgm` に `transitionId: null` を常時送っていたこと（旧実装は receipt の
`transitionId` を渡していた）。バイパス直前に live な readiness から所有者を取得し、
未知の値はキーごと渡さないよう修正した。

#### テスト（`tests/music-floor-gate.test.mjs` 新規、A-T01〜A-T18）

| コマンド | 結果 |
|---|---|
| `node --test tests/music-floor-gate.test.mjs` | **22/22 PASS**（A-T 20 + バイパス回帰 2） |
| `node --test tests/music-player.test.mjs tests/music-host-scenarios.test.mjs tests/music-retry-failure.test.mjs tests/music-floor-gate.test.mjs` | **225/225 PASS** |
| `npm run test:music-effects` | **289/289 PASS** |
| `node --test tests/*.test.mjs`（全体） | **1350 tests / pass 1347 / fail 1 / skipped 2**。唯一の fail は `mme-managed-git-verification`「Managed distribution configuration differs from the committed authentic file」で、**managed pin 更新をコミットする前の作業ツリーに対する想定内の検査**。コミット後に再実行して PASS を確認する（§5.3） |
| `cargo test --lib`（最終ソース） | **120 passed / 0 failed / 0 ignored** |

テストは実 `MusicHostAdapter` ＋ 実 Audio3 ランタイム ＋ 実ゲートの結合で、`src/main.js` の
呼び出し形（propose → prepare → deferred commit → readiness → 開始許可、`open()` 直後の即時 `inspect()`）を
再現している。**音楽準備未完了の段階で探索を開始していないこと**を、UI ではなく開始許可の receipt で検証する。

#### 実機でしか確認できない項目（PENDING OWNER VALIDATION）

1. 初回失敗の実段階（新診断ログ）と、同曲再試行の**実成功**（模擬バックエンドの成功とは区別する）。
2. チャレンジ待機画面の実描画と操作（キーボード／タッチ／ゲームパッド、Escape/戻る取消、結果画面）。
3. Tauri の asset protocol・権限・NAS 等でのソース解決失敗、`STUCK_IO` の実挙動。
4. ムゲンジゲン・MME 探索・マイワールド編集/試遊・チュートリアルの実機スモーク（コード未変更だが回帰確認）。
5. durable Mugen visit の保存失敗注入（Node テストでは順序のみ）。

### 5.3 Runtime 再封緘とコミット後検証（Track A/B 後）

`src/` を変更したため、Runtime の再封緘と managed pin の更新を行った。固定 build ID の assert は
無効化していない（`distribution.v1.json` の `runtimeBuildId` を新しい実計算値へ更新しただけ）。

| 項目 | 旧（`b73d458`） | 新（本コミット） |
|---|---|---|
| source Runtime buildId | `77a843f9a69912c9379f0ce107ad55aa589a9ccffba76fa229510c4dc38e4542` | `9056a68596485ca964b6b72b184f5d6532126aff3bafbdf19f77b34fb81553a3` |
| source files | 972 | 973 |
| managed Runtime buildId | `128f2f9b5eada37ccf2f073b51f6a9fa4a215aaebe48f8466770601fb5a92480` | `b6a6992e5b000741889b28aa7275ecb2b8e05cb195096c3493e7c4e90b6e00e9` |
| managed generationId | `53808627176bc16272335cf449c08f377bc7c84f33ab600f1c559597a6d2d8e5` | `6ce9c5e96322f3498a2f4d28e518b9cba349f7bc4b3654d08f50adc1f5642402` |
| bundled MOD index | `1b9aac4d…`（68 active + 14 restore-only） | **変更なし**（同一 `1b9aac4d…`） |
| releaseId | `824d928f…` | 変更なし |

手順: `npm run runtime:prepare`（`--write`）→ `npm run tauri:prepare`（`tauri-dist` 再 stage）→
`tools/mme-g16/distribution.v1.json` の managed pin 更新 → コミット →
`npm run mme:prepare` → `npm run runtime:check`。managed build ID は
`generateRuntimeRelease({ root, catalogBytes })` の実計算値と一致することを確認済み。
**managed pin はコミット済みファイルとの一致を要求するため、pin 更新のコミット後に認証・生成した。**

コミット後に再実行した結果は §5.4。

### 5.4 コミット後の再検証

| コマンド | 結果 |
|---|---|
| `npm run runtime:check:source` | PASS（`9056a685…` / 973 files） |
| `npm run mme:prepare` | PASS（managed `b6a6992e…` を認証・生成） |
| `npm run runtime:check` | PASS（`b6a6992e…` / generationId `6ce9c5e9…` / `trackedFilesWritten: []`） |
| `npm run schema:check` | PASS（`errors: []`） |
| `node --test tests/mme-managed-git-verification.test.mjs` | PASS（managed pin 更新のコミット後） |
| `node --test tests/*.test.mjs`（全体） | **1350 tests / pass 1348 / fail 0 / skipped 2** |
| `cargo test --lib` | **120 passed / 0 failed / 0 ignored** |
| `pwsh -File tools/windows-integrity.tests.ps1` | **87 assertions PASS** |
| `npm run runtime:audit` | PASS（`errors: []`、`tauri-dist` / `tauri-dist-windows` とも `9056a685…`） |
| `node work/dsr/review3/server-gate.mjs` | **12/12 PASS**（`ok:true` / 起動 19,308ms / pin `b6a6992e…` / §9） |
| `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning、audio 32 files 50.94MB、tile entries 14） |

### 5.5 第4回外部独立レビュー（Track A/B 接続契約）対応 — 2026-12-06

対象: レビュー対象コード `bd982c53e0583d49c55202d60cd24749f747e83f` / 証拠台帳 `c29fbfb1c3408add12b32de5c30e99016f48ecd6`。
本節は P0 1件・P1 5件・P2 3件（計9件）への根本原因単位の対応と、その検証を記録する。**正式リリース・実機PASSではない。**

#### 5.5.1 指摘一覧と対応単位

| 指摘 | 根本原因 | 対応内容 | 検証証拠 | 判定 |
|---|---|---|---|---|
| P0-01 完了通知インターフェース不一致 | RC-01 | `floor-music-gate` の完了結果を `session.wait()` の単一の正本に統一。`onFinish` には同じ結果オブジェクトを渡す契約へ変更。`main.js` は `onFinish(view.ready)` を廃止し、本番接続モジュール `src/exploration-music-wait.js` の完了結果で探索開始を判断。完了処理は gate の `settle` と wait モジュールの `finalize` の二段で一度だけ。 | P0回帰テスト（`view.ready` が存在せず、`onFinish` と `wait()` が同一オブジェクト）、T01/T02/T09、旧来の `music-floor-gate` 22/22 | **PASS（自動）** |
| P1-01 / P2-01 再試行・自動復帰・確定権限の混同 | RC-02 | `finishHost` と `retryable` を独立化（既定 `retryable:true`。同一フロア再生成だけ明示 false）。ゲート専用 `adapter.autoRecoverFloorPlayback()` を追加し、既存試行の継続／合流／拒否を明示的 outcome で返す。`Boolean({outcome:"CANCELLED"})` を廃止。 | T03/T04/T05/T06/T07/T08/T12/T13、`music-floor-gate` 22/22 | **PASS（自動）** |
| P1-02 / P1-03 / P1-04 所有権・取消・セッション管理の不整合 | RC-03 | 取消順序を「フェンシング→gate cancel（所有権解放）→前フロア復元→wait確定→フック解放→セッション破棄」に統一。`cancelChallengeMusicWait()` は `musicSession.cancel` より先にセッションを消さない。バイパスは自分の owner の `runEpoch`/`transitionId`/`generationRequestId`/`committedFloorId`/`reservationId`/`floorKey` を live receipt と照合し、`CANCELLED`/`stale-floor-owner` を新所有権として採用しない。チャレンジの `state.floor === 1` 判定を `challengeMusicRunMode()` に置換。 | T10/T11/T16/T17/T18/T21、旧 A-T08/A-T16/A-T17、`music-floor-gate` 22/22 | **PASS（自動）** |
| P1-05 保存確定と音楽確定の接続不足 | RC-04 | チャレンジ・durable Mugen visit の保存成功後に `settleDeferredFloorAfterCommit()` を接続。`transitionId:null` 固定を撤去し、バイパス結果の `accepted` を確認。保存後の音楽確定失敗は保存済みフロアを巻き戻さず、未確定再生所有権を解放して技術的フォールバック（`kind:"technical-fallback"`）へ。保存済みフロアと音楽フロアキーの不一致も検出。 | T12/T13/T18/T19/T27、`settleDeferredFloorAfterCommit` の単体 | **PASS（自動）** |
| P2-02 診断ログの寿命・記録契約 | RC-05 | `src/audio3/music-floor-diagnostics.js` を追加。同一試行・段階・理由の連続記録を抑止、最初の失敗をリング外に保持、request/attempt/gateAttempt/playbackRequest を分離、自由文字列はトークン化してパス・URL・トークン様文字列を残さない。ゲートも失敗をフレームごとに記録しない。 | `tests/music-floor-diagnostics.test.mjs` 19/19、T22、`music-floor-gate` 22/22 | **PASS（自動）** |
| P2-03 正式Windows配布の検証ゲート不足 | RC-06 | `Get-IntegrityDistributionDecision` を追加し、official では `blocked` と `unverified` を拒否、development では警告・診断のみ。`Get-IntegrityFindingSummary` は測定不能を `unverified` として `conditional` から分離。`build-all.ps1` の Windows候補 publish は `blocked`/`unverified` で停止し、Android は `not-applicable` として Windows ゲート対象外。release-check は unverified で exit 2。 | PowerShell T23/T24、112 assertions、既存 Low 成果物で `blocked`/exit 1、ready fixture で exit 0 | **PASS（自動）** |
| RC-07 本番接続を検証する統合テスト | 横断 | 本番と同じ `src/exploration-music-wait.js`・実 `MusicHostAdapter`・実 Audio3・実 gate を通る T01〜T27 を追加。`main.js` も同モジュールを import。 | `tests/v11-music-production-connection.test.mjs` 27/27 | **PASS（自動）** |

#### 5.5.2 契約の整理（今回明確化した正本）

| 契約 | 正本 | 備考 |
|---|---|---|
| 完了通知 | `floorMusicGate` の `settle()` が作る1個の result。`session.wait()` と `onFinish` は同一オブジェクト | `view` はUIスナップショットであり完了判定を持たない |
| 成功/失敗/取消/バイパス | `result.ready` + `result.outcome`（`COMMITTED`/`OFF`/`STOPPED`/`PAUSED`/`BYPASSED`/`CANCELLED`/`FAILED`） | 真偽値への暗黙変換をしない |
| 再試行可否 | gate `request.retryable`（既定 true） | `finishHost` とは独立。同一フロア再生成のみ false |
| 自動復帰 | `autoRecoverFloorPlayback()`。新規試行を作らない | `RESUMED`/`CONTINUED`/`JOINED` のみ handled。拒否は `REFUSED`/`NOTHING_TO_RESUME` |
| 取消 | キャンセル確定→フェンシング→gate cancel→所有権復元→wait確定→フック解放 | 二重取消は no-op |
| バイパス | 自分の owner と live receipt の一致時のみ `continueWithGameBgm()` | 古い waiter は新しいフロアをバイパスできない |
| チャレンジの音楽run | `challengeMusicRunMode()`（新規/再開/次フロア/死亡再生成/取消後） | フロア番号だけでは判定しない |
| 保存後音楽確定 | `settleDeferredFloorAfterCommit()` | 成功→COMMITTED、確定失敗→技術的フォールバック。保存は壊さない |
| 診断 | `createMusicFloorDiagnosticLog()` | 連続重複抑止・初回失敗保持・トークン化 |
| Windows配布 | `Get-IntegrityDistributionDecision()` | official は `unverified` も拒否。Android は対象外 |

#### 5.5.3 修正前 FAIL / 修正後 PASS の証拠

| 項目 | 修正前 | 修正後 |
|---|---|---|
| P0 本番完了通知 | `onFinish: view => finish(view.ready)`。`view` に `ready` は無く、成功時も外側の待機が false になる。旧テストは `session.wait()` だけを使っていたため検出不能 | `session.wait()` の result をそのまま使用。P0テストで `onFinish` と `wait()` の結果が同一オブジェクト、`view.ready` が存在しないことを確認 |
| チャレンジ再試行 | `finishHost:false` の既定連動で `retryable:false` になり、再試行UIが出ない | `retryable:true` を明示。T12/T13 で `view.retry.available === true`、再試行成功を確認 |
| チャレンジ取消 | `endMusicWait(false)` が先に `musicSession` を消し、`musicSession.cancel` が実行されない | `cancelMusicWait()` が gate cancel を先に実行。T16 で取消後の所有権解放・二重取消 no-op を確認 |
| 自動復帰の誤判定 | `Boolean({ outcome: "CANCELLED" })` が true | T07/T08 で handled false、新規試行なし |
| 1F→2F の runEpoch | `state.floor === 1` で再 `beginRun` | T14/T14b で次フロアの runEpoch 維持、新規出撃で更新 |
| 診断の毎フレーム記録 | gate が `failed` を毎 inspect で記録、96件で初回失敗が消える | T22 で40フレーム→1行、初回失敗を保持 |
| Windows unverified | `Get-IntegrityFindingSummary` が `conditional` にし、release-check が exit 0 になり得た | T23 で official unverified 拒否、development 許可、release-check exit 2 |

**旧テストがPASSしていた理由**: `tests/music-floor-gate.test.mjs` は gate を直接開き `session.wait()` を正本として検証していたが、`src/main.js` の `onFinish(view.ready)` を通っていなかった。また本番接続の確認の一部はソース文字列の存在確認に留まり、戻り値・引数・所有権の整合を実行時には検証していなかった。今回、本番と同じ接続モジュールを import する統合テストを追加した。

#### 5.5.4 テストマトリクス（RC-07）

| ID | 検証内容 | 結果 |
|---|---|---|
| T01 | 本番完了通知から正常に探索開始 | PASS |
| T02 | 音楽OFFで正常に探索開始 | PASS |
| T03 | 読み込み失敗後の同曲再試行 | PASS |
| T03b | 入力ジェスチャーの AudioContext unlock が再試行へ届く | PASS |
| T04 | 再試行連打時の安全な合流 | PASS |
| T05 | 期限切れ試行の安全な置換 | PASS |
| T06 | 未解放I/O所有権による再試行拒否 | PASS |
| T07 | 自動復帰による不正な新規試行の防止 | PASS |
| T08 | 自動復帰の拒否結果を成功扱いしない | PASS |
| T09 | 標準BGMによる正常な探索開始 | PASS |
| T10 | 古い待機セッションからのバイパス拒否 | PASS |
| T11 | 古い試行の遅延完了拒否 | PASS |
| T12 | チャレンジ通常型の再試行 | PASS |
| T13 | チャレンジ混合型の再試行 | PASS |
| T14 | チャレンジ1階→2階でrunEpoch維持 | PASS |
| T15 | 新規出撃で適切なrunEpoch更新 | PASS |
| T16 | チャレンジ取消時の所有権解放 | PASS |
| T17 | 取消後の再出撃 | PASS |
| T18 | 保存失敗時の安全な復元 | PASS |
| T19 | 保存成功後の音楽確定失敗 | PASS（技術的フォールバックを確認） |
| T20 | バイパス拒否時の安全な処理 | PASS |
| T21 | 同一フロア再生成時の曲送り抑止 | PASS |
| T22 | 失敗ログの重複抑止と原因記録の維持 | PASS（実gate＋collector） |
| T23 | Integrity計測不能時の正式Windows配布拒否 | PASS（PowerShell） |
| T24 | Androidのみのビルドへの誤適用防止 | PASS（PowerShell） |
| T25 | キーボード・マウス・タッチ・ゲームパッドからの操作接続 | PASS（`resolveGenerationAction` の実入力） |
| T26 | OFF・Stop・Pause・新しい選曲の権限維持 | PASS |
| T27 | ムゲンジゲン・MMEの保存後の音楽確定 | PASS（post-save finaliser） |

#### 5.5.5 実行した検証と結果

| コマンド | 結果 |
|---|---|
| `node --test tests/v11-music-production-connection.test.mjs` | **27/27 PASS** |
| `node --test tests/music-floor-diagnostics.test.mjs` | **19/19 PASS** |
| `node --test tests/music-floor-gate.test.mjs` | **22/22 PASS** |
| `node --test`（対象: gate + production + diagnostics） | **68/68 PASS** |
| `pwsh -NoProfile -File tools/windows-integrity.tests.ps1` | **112 assertions PASS** |
| `npm run schema:check` | PASS（`errors: []`） |
| `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning） |
| `pwsh -NoProfile -File tools/windows-release-integrity-check.ps1 -ArtifactDir <既存Low成果物>` | `blocked` / blocking 2 / warning 1 / unverified 0 / **exit 1**（既存成果物は配布不可のまま。ラベル変更なし） |
| `node --test tests/*.test.mjs`（全体） | **1396 tests / pass 1394 / fail 0 / skipped 2** |
| `cargo test --lib`（`--offline --locked`） | **120 passed / 0 failed / 0 ignored** |
| `npm run runtime:check:source` | PASS（`28566fbe…` / 977 files） |
| `npm run tauri:prepare` | PASS（`tauri-dist` / `tauri-dist-windows` とも `28566fbe…`、windowsFrontend built、errors 0） |
| `npm run mme:prepare` | PASS（managed `1d79830a…` / generationId `325e667b…` / `trackedFilesWritten: []`） |
| `npm run runtime:check` | PASS（`1d79830a…` / generationId `325e667b…` / `trackedFilesWritten: []`） |
| `npm run runtime:audit` | PASS（`errors: []`、`tauri-dist` / `tauri-dist-windows` とも `28566fbe…`） |

**実行していないテストと理由**: Windows正式ビルド・Android正式ビルド・実機プレイ・実機での初回読み込み失敗ログ取得は未実施（今回の禁止事項および実機担当外）。Tauri正式ビルドは実行せず、軽量fixture・既存成果物でIntegrity判定のみ確認した。初回音楽読み込み失敗の根本原因は実機ログなしに確定していない。`cargo test`（全ターゲット）はローカル `rustc` のリンク時 `STATUS_STACK_BUFFER_OVERRUN` で完走しなかったため、同契約の `cargo test --lib`（120 passed）を採用した。コード起因の失敗ではなく、正式ビルドは実行していない。

#### 5.5.6 既存契約の維持状況

- 音楽の gate 判定遅延 3000ms、既存 Audio3 の所有権・隔離・SourceHealth・Stop/OFF/Pause 権限は変更していない。
- 保存形式、チャレンジ保存、Mugen visit、報酬、共有主人公レベル、ロック、ワールド生成の所有者は各モードのまま。共通音楽ゲートに保存処理は入れていない。
- 同梱MODの **68 active + 14 restore-only**、`assets/bundled-mods-index.json` の SHA-256 `1b9aac4d…` は不変。144World・固定パックの再生成なし。
- Windowsのラベル・ACL・トークン・セキュリティ設定は変更していない。Low成果物は削除せず、配布不可判定のみ。
- 正式ビルド実行回数: **今回 0 回 / 累積 3 回**。Android正式ビルド: 今回 0 回。

#### 5.5.7 Runtime 再封緘（進行中）

source Runtime は `npm run runtime:prepare` で再生成し、managed Runtime は pin 更新後のコミット `ac8516b` から `npm run mme:prepare` で認証・生成した（§5.5.7）。

- source Runtime buildId: `28566fbee6a477faf7556160e7c77c8e71b51e04b7953a5ba83acf00f0e8e070` / **977 files**
- managed Runtime buildId: `1d79830a5592894afa721412039210892083396fe3cc17cd783bed6f7d547a78`
- managed generationId: `325e667b589f95cd8f07e249b4d181d081bfb0a26de98c697cca742ba76f0e00`
- `mme:prepare`: `allManagedCompressedInputsVerified:true` / `allCachedRawInputsVerified:true` / `trackedFilesWritten:[]`
- bundled MOD index: `1b9aac4d…`（変更なし）

#### 5.5.8 候補SHA・台帳SHA・レビュー回数

- 本対応のコード・テスト・Runtime候補SHA: `ac8516b4208cddfa55845d2ef78754cb8f050de0`
- 本証拠台帳の初回確定コミットSHA: `523be286861554e48b22e22507a25668052473a3`
- その時点の本証拠台帳ファイルの SHA-256: `357063f25845e85fd65c5904c422ed059d3451b754030b380ec33faca0206391`
- 独立セルフレビュー実施回数: **3回**（初回 NOT READY → 修正 → 2回目 PASS → 最終差分の3回目 PASS。§5.5.10）
- 正式ビルド実行回数: 今回0回 / 累積3回

#### 5.5.9 未解決事項・オーナー実機確認項目

1. **初回音楽読み込み失敗の実段階は未確定**。新診断ログ（requestId / attemptId / gateAttemptId / playbackRequestId / runEpoch / transitionId / floor / 理由）で次回実機確認時に特定する。推測で原因を確定しない。
2. 実機での同曲再試行成功、チャレンジ待機画面の描画とキーボード／タッチ／ゲームパッド操作、Tauri asset protocol・NAS・権限でのソース解決、STUCK_IO の実挙動は **PENDING OWNER VALIDATION**。
3. ムゲンジゲン・MME・マイワールド・チュートリアルの実機スモーク、durable Mugen visit の保存失敗注入は **PENDING OWNER VALIDATION**。
4. Windows正式ビルド／Android正式ビルド／実機起動確認は未実施。既存Windows成果物は引き続き **配布不可（Low継承）**。
5. `unverified` の release-check 実成果物での exit 2 経路は、ラベル変更を伴わずに再現できないため、純粋関数テストとコード経路で確認した（実 artifact では未確認）。

#### 5.5.10 独立セルフレビュー（2回、最大5回）

実装時の判断を前提にせず、差分と契約から独立レビューを実施した。1回目は **NOT READY** で、以下を検出した。

| 分類 | 指摘 | 対応 |
|---|---|---|
| P0 | Runtime seal が最新 source と不一致 | 全ソース修正後に `runtime:prepare` を再実行し、`sw.js` / `runtime-release.json` / 生成 ID を再コミット。source `28566fbe…` / 977 files、managed `1d79830a…` を確認 |
| P1 | `build-all.ps1` が非Windowsで未定義関数を呼ぶ | ライブラリを常に dot-source し、Win32 Add-Type を `$env:OS`/`$IsWindows` でガード。pure decision は Android not-applicable でも利用可能 |
| P1 | 接続テストが本番の `startPlayback` を再実装していた | `src/exploration-music-connection.js` に本番の wait wrapper / starter / policy を抽出し、`main.js` とテストが同一関数を使用。`createGameExplorationMusicWait` をテストからも呼ぶ |
| P1 | `snapshot().deferredFloor` が存在せず解放アサートが空振り | snapshot に `deferredFloor` を追加。T12/T13/T16/T18/T19/T27 で「存在→解放」を確認 |
| P2 | Challenge/Mugen の保存後 catch が保存済みフロアを巻き戻し得る | `durableSaved` 後は `abandonDeferredFloorPlayback` のみ。`requireDurableReload` 前にも解放 |
| P2 | 診断 alert が試行ごとに一度でない / request-attempt相関欠落 | alert を `(requestId, attemptId|gateAttemptId, code)` で一度に。`playbackAttemptId` を追加 |
| P2 | 自動復帰 CONTINUED / UI拒否理由 / floor照合 / run判定の未検証 | T07b、拒否理由の汎用表示、`floor` 照合、`challengeMusicRunMode` のライフサイクル化を追加 |

2回目は P0-1/P1-1/P1-2/P1-3 と P2 修正を再確認し **PASS**（新規P0/P1なし）。最終差分（`ac8516b`）に対する3回目の限定確認も **PASS**（新規P0/P1・既存ブロッカー再発なし）。大規模な設計変更・無制限ループは行っていない。

### 5.6 第5回外部独立再レビュー（異常系接続）対応 — 2026-12-06

対象: レビュー対象コード `ac8516b4208cddfa55845d2ef78754cb8f050de0` / HEAD `e47d67e039ca4cd5a7d87984e3b336e4a24f7a57`。
P1 3件・P2 2件の異常系接続不整合を、新しい基盤を増やさず既存の取消・復元・保存・所有権契約へ接続した。**正式リリース・実機PASSではない。**

#### 5.6.1 指摘と対応

| 指摘 | 根本原因 | 対応内容 | 検証 | 判定 |
|---|---|---|---|---|
| P1-01 通常フロア生成の異常終了 | RC-01 既存復元経路の迂回 | 音楽待機の not-ready を `classifyMusicWaitFailure()` で「明示取消で復元済み」「古い要求」「現要求の失敗」に分類。現要求の失敗は `E_TRANSITION_MUSIC_WAIT_FAILED` として既存のフロア生成 catch へ接続し、所有権解放・map/資源破棄・前フロア復元・lifecycle abort・階段rollback・UI復元・context終了を既存処理に実行させる。古い要求は自分の owner だけ解放し、新しい要求の map/screen を触らない | E01/E02/E03、既存 catch 経路 | PASS（自動） |
| P1-02 チャレンジの音楽待機例外 | RC-01 内部catchによる迂回 | `beginChallengeExplorationMusicWait()` の内側 catch は診断記録後に再throw。外側 catch の復元を `planChallengeStartRecovery()` で「contextなし」「ownerなし」「ownerあり・保存前」「保存後」に分離し、owner の有無と UI 復元要否を独立判定。owner 前の例外でも生成画面を復元 | E04/E05/E06 | PASS（自動） |
| P1-03 保存後の音楽終了状態 | RC-02 所有権解放の未確認 | `evaluateDurableMusicSettlement()` を追加し、`COMMITTED`/`BYPASSED`/`TECHNICAL-FALLBACK`/`NOTHING-PENDING`/`NO-OWNER` でも `accepted`・`released`・`deferredFloor` なし・保存フロアキー一致を確認。`FLOOR-MISMATCH`/`STALE-OWNER`/`RELEASE-FAILED`/`ERROR`/`UNAVAILABLE` は探索開始せず既存の安全な再読み込み画面へ。保存内容は触らない | E07/E08、T19/T27 | PASS（自動） |
| P2-01 保存待機中の所有権保護 | RC-03 待機終了〜保存確定の所有権空白 | `decideHostMusicRecovery()` で自動復帰を `WAIT`（gate試行中）/`HELD`（待機終了後の generation/challenge context が保存・公開所有権を保持）/`LEGACY`（探索開始後の既存契約）に分類。`retryMusicForHostEvent()` は HELD で新規再生計画を開始しない。待機セッションとフロア遷移所有権を同一視しない | E10/E11/E12 | PASS（自動） |
| P2-02 ゲーム本体の異常系接続テスト | RC-04 異常系接続の検証不足 | 本番接続テストに E01〜E14 を追加。本番の判定関数・starter・wait wrapper・実 adapter の所有権状態を通し、通常/次フロア/取消/所有権前後/保存前後/古いowner/保存待機中イベント/正常系回帰を検証 | `v11-music-production-connection` E01〜E14 | PASS（自動） |

#### 5.6.2 修正前 FAIL / 修正後 PASS

| 項目 | 修正前 | 修正後 |
|---|---|---|
| 通常待機の異常終了 | `ready:false` で owner を解放して `return null`。生成画面のまま復元されない経路 | 現要求の失敗は既存 catch へ。E01/E02 で `RESTORE`、明示取消は `ALREADY-RESTORED`、古い要求は `STALE-OWNER` |
| チャレンジ待機例外 | 内側 catch が例外を握り、外側の復元・ロック解放へ到達しない | 再throw。E04/E05 で context 前後・owner 前後の復元計画を確認 |
| 保存後の音楽失敗 | `accepted:false` でも診断だけで探索開始 | `evaluateDurableMusicSettlement()` が `PROCEED` しない限り安全再読み込み。E07/E08 |
| 保存待機中のvisibility等 | 待機フック解放後、legacy `retryPending` へ流れ得る | `HELD` で拒否。E10/E11。探索開始後は `LEGACY` に戻る（E12） |
| 異常系テスト | 正常系が中心で、本番呼出元の異常分岐を実行していなかった | E01〜E14 を追加。判定は本番関数、所有権は実 adapter で確認 |

#### 5.6.3 テストマトリクス（E01〜E14）

| ID | 結果 |
|---|---|
| E01 通常出撃の異常終了から復元 | PASS |
| E02 次フロアの異常終了から前フロアへ復元 | PASS |
| E03 未確定フロアの所有権・資源解放 | PASS |
| E04 チャレンジ所有権取得前の例外・画面復元 | PASS |
| E05 チャレンジ所有権取得後の例外・所有権解放 | PASS |
| E06 保存前異常終了とロック・進行状態 | PASS |
| E07 保存後の解放失敗から安全状態 | PASS |
| E08 保存後の例外と保存内容維持 | PASS |
| E09 古い所有者の解放が新しい所有者を侵害しない | PASS |
| E10 保存待機中のvisibility | PASS |
| E11 保存待機中のonline/resume | PASS |
| E12 保存確定後の通常自動復帰 | PASS |
| E13 取消と異常終了の重複 | PASS |
| E14 正常開始・同曲再試行・バイパス回帰 | PASS |

#### 5.6.4 検証・Runtime・既存契約

| 項目 | 結果 |
|---|---|
| `node --test tests/v11-music-production-connection.test.mjs` | **37/37 PASS** |
| `node --test tests/music-floor-gate.test.mjs` / `music-floor-diagnostics` | **41/41 PASS（22+19）** |
| 全JS `node --test tests/*.test.mjs` | **1406 tests / pass 1404 / fail 0 / skipped 2** |
| `cargo test --lib` | 120 passed / 0 failed（Rust変更なし） |
| PowerShell Integrity | 112 assertions PASS（前回契約維持） |
| source Runtime | `73c04ac33c23d38b2aa5329ddfa99105300c59f3bad7c0574c6ffe28aec308ed` / 978 files |
| managed Runtime | ``3d6e4abd75bf7d717604fc9e334c00b555d3f87e12a8981e56f131f4cd6793d2`` / generation ``2aeed0e27e69b8f6ff64670fb36ee42fa09d9313f18de93d14d782a57463a4e3`` |
| 正式ビルド | 今回0回 / 累積3回。Android 0回 |
| 同梱MOD | 68 active + 14 restore-only / `1b9aac4d…` 不変。144World再生成なし |

維持した契約: `session.wait()` の完了正本、`finishHost`/`retryable` の独立、Challenge の runEpoch、明示再試行の合流・期限切れ置換、古い owner のバイパス拒否、診断の重複抑止・初回失敗保持、Windows official の blocked/unverified 拒否、Android not-applicable、PERF-02（再探索なし）。

#### 5.6.5 未解決・オーナー実機確認

1. 初回音楽読み込み失敗の根本原因は引き続き未確定。新診断ログで実機確認する。推測で確定しない。
2. 実機での同曲再試行、チャレンジ待機画面、入力、asset protocol/NAS/権限、STUCK_IO、保存失敗注入は **PENDING OWNER VALIDATION**。
3. Windows正式ビルド・Android正式ビルド・実機起動・配布は未実施。既存Windows成果物は配布不可（Low継承）のまま。
4. `requireDurableReload` による安全再読み込みは自動テストの判定まで。実機での復旧操作はオーナー確認対象。

#### 5.6.6 候補SHA・セルフレビュー

- 本対応のコード・テスト・Runtime候補SHA: `10ac9e99b283f64b2c3333386ee9d3d48efd280b`
- 本節の初回確定コミット: `7971e2b52e461f435d9139cbdd816c33fff3a0d1`
- その時点の本証拠台帳ファイル SHA-256: `acb246d9b9329edd123e135b9e04fe012d3918b86f6207b311b140ba035a7ed2`
- 独立セルフレビュー: **1回（PASS）**。5件すべての修正を確認し、新規P0/P1なし。残存は非ブロッキングの構造制約（`main.js` はDOM依存でテストから直接importできず、`throw→catch` / `rethrow→outer catch` の配線は本番判定関数と既存catchの構造で確認。E01〜E14は本番判定関数と実adapter所有権で検証）。診断の `action` フィールドはcollectorのwhitelist外で保存されない（診断の任意項目。今回の指摘対応には影響しない）。

### 5.7 第6回外部独立レビュー（Challenge待機の異常終了）対応 — 2026-12-06

対象: レビュー対象コード `10ac9e9` / レビュー対象HEAD `a14514f`。指摘は P1 1件・P2 1件。
**本節のPASSは自動検証の範囲であり、実機の画面復元・操作はオーナー確認である。実機未確認をPASSとしない。**

#### 5.7.1 指摘と対応

| 指摘 | 根本原因 | 対応内容 | 検証 | 判定 |
|---|---|---|---|---|
| P1-01 古い要求による状態復元 | `beginChallengeExplorationMusicWait()` の待機終了分岐が所有権を確認せず `state.map` / `restoreFloorGenerationState()` / `setPhase()` / `render()` を実行していた。外側catchの `planChallengeStartRecovery()` も「contextがあるか」だけでUI復元を決めていた。明示取消・新要求への置換・画面遷移で所有権を失った古い要求でも、現在のマップ/画面/ホスト位相を上書きできた | 待機制御に使っていた所有権predicate（`challengeMusicWait` identity、`challengePending`、`request.cancelled`、`context.cancelled`、`menuNavigationEpoch`、`state.map`、生成画面）を `ownsChallengeStartContext()` として共有し、**await後に再評価してから**既存の `classifyMusicWaitFailure()` で `RESTORE` / `ALREADY-RESTORED` / `STALE-OWNER` を分類。復元は `RESTORE` のときだけ実行。外側catchは `ownsRecoveryContext()`（request同一性・epoch・screen・`request.map` または保存後に公開した `publishedMap`）を `planChallengeStartRecovery({ownsContext})` へ渡す。明示取消済みは二重復元しない。失敗セーブの復元と保存後safe reloadの前にも所有権を判定 | E15〜E20、既存A-T01〜A-T18/E01〜E14の回帰 | PASS（自動） |
| P2-01 異常系接続テストの保証不足 | P1を検出できる異常系テストが、本番のChallenge開始経路の所有権分岐に無かった | `v11-music-production-connection` に E15〜E20 を追加。本番の `classifyMusicWaitFailure` / `planChallengeStartRecovery`、実 `MusicHostAdapter`・実gate、`main.js` の配線（所有権→復元の順序）を検証 | E15〜E20 42/42 PASS（`v11-music-production-connection`） | PASS（自動） |

新しいライフサイクル基盤は追加していない。`classifyMusicWaitFailure()` と `planChallengeStartRecovery()` の必要最小限の拡張（`ownsContext`、待機終了時の分類利用）に留めた。

#### 5.7.2 状態別の所有権判定（本番コードの契約）

| 状態 | 判定 | 現在の状態への作用 |
|---|---|---|
| 現在の要求が失敗 | `RESTORE` | 既存の復元（前マップ/画面/ホスト位相）を実行 |
| 明示取消によって復元済み | `ALREADY-RESTORED` | 何もしない（二重復元しない） |
| 新しい要求に置き換えられた | `STALE-OWNER` | 自分の待機・音楽ownerのみ解放。新しいマップ/画面/音楽所有権は触らない |
| 画面遷移で所有権を失った | `STALE-OWNER` | 現在の画面を変更しない |
| 保存確定前の例外（所有あり） | `challenge-start-error` / `challenge-ui-restore` | 所有権確認後に復元 |
| 保存確定前の例外（所有なし） | `restoreUi:false` | 復元しない |
| 保存確定後の例外（所有あり） | `challenge-post-save-error` | 保存内容を維持し `safeReload:true`（既存の安全な再読み込み画面） |
| 保存確定後の例外（所有なし） | `safeReload:false` | 何もしない（新しい画面を乗っ取らない） |

`installWorkshopRuntime()` 後は `state.map` がこの要求のチャレンジマップへ置き換わるため、保存後の所有権は `publishedMap`（`generated.map`）で判定する。`active()` の `state.map === request.map` だけでは保存後を判定できない（第2回独立レビュー P1-1 の指摘）。

#### 5.7.3 修正前 FAIL / 修正後 PASS（テストがP1を検出することの確認）

| 対象 | 結果 |
|---|---|
| 修正前 `a14514f` + E15〜E20 | **5件FAIL**（E15/E16・E17・E18・E19・E20）。古いコードでは所有権を判定せず復元するため |
| 1回目修正 `cf618b1` + round-2 E20 | **E20 FAIL（41/42）**。保存後所有権の配線が無いため |
| 最終候補 `eb14bff` | **42/42 PASS** |

#### 5.7.4 テストマトリクス（E15〜E20）

| ID | 内容 | 結果 |
|---|---|---|
| E15/E16 | 現要求の失敗は復元、明示取消は再復元しない | PASS |
| E17 | 古い要求は新しいマップ/画面/音楽所有権を変更できない（実adapter） | PASS |
| E18 | 音楽owner取得前の例外でも、所有する要求だけが復元する | PASS |
| E19 | 保存後の障害は保存フロアを巻き戻さず、再生所有権だけをabandonする（実adapter） | PASS |
| E20 | 本番のChallenge経路が所有権を復元より先に判定する（配線・順序・取消ガード・`publishedMap`） | PASS |

E20は `main.js` がDOM依存でNodeから直接importできないため、本番関数の純粋判定（E15〜E19）と実adapterに加えて、本番コードの**配線と順序**をソース断片で固定している。実際のDOM描画・安全再読み込み画面の表示はオーナー実機確認に残す（PASS扱いにしない）。

#### 5.7.5 検証・Runtime・既存契約

| 項目 | 結果 |
|---|---|
| `node --test tests/v11-music-production-connection.test.mjs` | **42/42 PASS** |
| `node --test tests/music-floor-gate.test.mjs` / `music-floor-diagnostics` | **41/41 PASS** |
| チャレンジ/レビュー回帰（`challenge-save`・`music-lifecycle`・review5/6/7） | **61 PASS / 1 skipped / 0 FAIL** |
| Audio3所有権・Runtime整合（`audio3`・`runtime-update-contract`・`runtime-distribution-audit`・`mme-bundled-runtime-integrity`） | **PASS**（Runtime再封緘後） |
| 全JS `node --test tests/*.test.mjs`（最終候補） | **1411 tests / pass 1409 / fail 0 / skipped 2** |
| `npm run schema:check` / `validate-assets` / `validate-audio-assets` / `validate-tile-atlases --release` | **全て exit 0（error 0）** |
| Rust | **変更なし・再実行なし**。前回証拠（`cargo test --lib` 120 passed）を再利用。Phase 3の「意味のない重複実行を避ける」方針による |
| source Runtime | `661c0df21f493ec39db49e6b266f9b4253ee5f0fec9a9dbf3a29fd1e59672075` / 978 files |
| managed Runtime | `7b09a253940863e08867370600a09e60cd88b55a1fe81fcdc0ab2fef7e3b1eca` / generation `6fc870d93d2f50be44a459289481328c538e99e9ad41d6b75fba19aa9d35991c` / `trackedFilesWritten: []` |
| 正式ビルド | 今回2回 / 累積5回（§8.6） |
| 同梱MOD | 82 detected / 68 active / 14 restore-only / `1b9aac4d…`・`modSetHash 383f818d…` 不変。144World再生成なし |

維持した契約: `session.wait()` の完了正本、`finishHost`/`retryable` の独立、ChallengeのrunEpoch、明示再試行の合流・期限切れ置換、保存確定後の保存内容維持、古いownerの解放拒否（adapterの`ownsFloorPlayback`）、Windows officialのblocked/unverified拒否、同梱MOD 68+14、PERF-02（追加探索なし）。

#### 5.7.6 独立セルフレビュー（2回、最大3回）

| 回 | 判定 | 主な指摘と対応 |
|---|---|---|
| 1 | **FAIL** | P1-1: `installWorkshopRuntime()` 後に `active()` が偽になり、保存後の例外で所有する要求が安全再読み込みへ到達できない（生成画面に取り残され得る）→ `publishedMap` を導入し保存後所有権を判定。P2-1: 失敗セーブの復元が所有権判定より先→判定を先に。P2-2: 保存後safe reloadの前に所有権を確認。P2-3: テストが配線を検出しない→E20強化。P3: 画面遷移項をpredicateへ追加 |
| 2 | **PASS WITH NOTES** | P1-1修正を確認。新規P0/P1なし。P2-1/P2-2の順序も確認。残存はP3（`ownsRecoveryContext` の許容範囲、`main.js` がDOM依存で直接importできないテスト基盤制約、E20がソース断片検査であること、managed pinはmanaged catalogなしでは独立再計算できないこと） |

3回目は実施していない（2回でP0/P1が収束したため）。

#### 5.7.7 未解決・オーナー実機確認

1. **実際の画面復元**（取消後に元の画面へ戻る、生成画面に取り残されない、古い要求が復活しない）は、自動テストでは判定できず **PENDING OWNER VALIDATION**。
2. **初回音楽読み込み失敗の根本原因は依然未確定**。実機の `startup.log` / 診断ログで段階を特定する。推測で確定しない。
3. managed pin `7b09a253…` は managed catalog と `runtime:check` で検証したが、独立レビューはsource sealのみ再計算した（managedは未独立再計算）。
4. 安全再読み込み画面の実表示・復旧操作はオーナー確認。

## 6. 保存所有者ごとの互換性マトリクス（P2-03 前回分・Track A/B 後も不変）

前回の実カタログ移行検証を維持。今回の変更はガイド配置のUIキャッシュキー、音楽の待機・再試行契約、
Windows の起動診断・配布検証のみで、保存形式・MOD構成・配布データに触れていない。実機所有者は PENDING OWNER VALIDATION。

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
| Runtime | 本候補 `b73d458` で再封緘（性能コードは `bebf5d7` から不変） |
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

### 7.4 試行台帳（新規探索なし・探索終了）

| 分野 | 試行 | 成功 | 状態 |
|---|---|---|---|
| PERF-01 | 0 | 0 | 延期（測定は可能。安全な単一改善なし） |
| PERF-02 | 1 | 1 | **正式採用**（bebf5d7） |
| PERF-03 | 1 | 0 | 延期（memo化候補は回帰し撤回済み） |
| 合計 | **2** | **1** | 上限15/9。**探索終了** |

確認測定は新規試行・新規成功に数えない。今回は新しい性能改善仮説の探索・実装・計測を**行っていない**。性能を目的としたビルドも未実施（今回のWindows正式ビルドは候補確定のためであり、性能探索ではない）。

### 7.5 オーナー判断（第3回レビュー P2-02 / P3-01）— 受け入れ

- **PERF-02 を正式採用**し、DSR-12 の性能探索を終了する。新規性能改善、周波数による条件分岐の追加、追加ベンチマーク、性能候補の再選定は禁止。採用済み改善を理由なく変更・撤回しない。
- **P2-02 高周波ワールドの性能回帰を受け入れ**: ユーザー作成の高周波 graph でサンプリング工程が約1.7倍遅くなる場合、キャッシュが頻繁にクリアされる条件で最大約2.11倍遅くなる測定結果を既知の制約として受け入れる。
- **P3-01 性能検証の手続き・証拠不足を受け入れ**: 初回測定時の許容ノイズ・回帰許容値の事前登録不備、p95の限界、絶対msの非再現性を記録したまま受け入れる。手続きが是正された、という意味ではない。
- これらの受け入れは「問題が存在しない」という意味ではなく、既知の制約を理解したうえで v1.1 への採用を承認した記録である。今回の限定修正で新たな重大回帰が発生した場合に限り、今回の変更だけを修正する。

## 8. 正式ビルド・成果物

### 8.1 旧 Windows 成果物（保持・旧候補向け）

**最終候補の成果物ではない。**

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 414,967,808 | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,200,978 | `9d9537a3b457c2a401f79f0f85ad40fa946409311e0c27294a8f7140459987a9` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（旧） | 4,516,699 | `ec4885090d07921b3d44d006d499ec357102423d4386762940a89f74e0bf0e62` |

- EXE/setup の保存場所: `dist/frp/v1.1.0/c01afa6b96fbf4aa0f34db4a205398b678c7594d/windows/`（`build.json` / `SHA256SUMS.txt` とともに保持）。
- 旧 manual は実際には `dist/frp02/Yu-Sokai-Action-v1.1.0-manual.zip` にあり、旧 candidate の windows ディレクトリには含まれていない（前回台帳の保存場所の記載をここで訂正する）。旧 manual は 2026-12-05 16:26 に生成され、その後 `docs/player/KNOWN_ISSUES.md` が更新されたため、現在の docs とは内容が一致しない。**本候補の manual としては流用しない。**
- 旧 `build.json`: `candidateSha c01afa6…`、`runtimeBuildId de7600b6…`、`bundledIndexSha256 1b9aac4d…`。本候補の Runtime は source `77a843f9…` / managed `128f2f9b…` で異なる。
- 旧成果物は削除・上書きしていない。2026-12-05 の監査で旧EXE/setupのサイズ・SHA-256が上表と一致することを再確認した。

### 8.2 今回の Windows 正式ビルド（1回・成功）

- 対象: コード候補 `b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6`。コミット済みで作業ツリーに未コミット変更なし（`Assert-Candidate` PASS）。
- Preflight: `.\build-all.ps1 -WindowsOnly -Preflight -CandidateSha b73d458…` → PASS（Node/cargo/Tauri CLI/バージョン1.1.0/x86_64-pc-windows-msvc/CARGO_TARGET_DIR 絶対パス）。
- 本ビルド: `.\build-all.ps1 -WindowsOnly -CandidateSha b73d458…` → **成功（exit 0）**。`tauri build --ci` と beforeBuildCommand `node tools/prepare-tauri-build.mjs --target=windows`。
- 所要時間: ローカル **21:49:45 → 22:03:50（14分05秒）**。`build.json` 内部は 13分47秒。準備フェーズ 83.6秒、Rust release コンパイル 8分13秒。
- 空き容量: C: **40.03 GB → 37.97 GB（-2.06 GB）**。Cargo/npm/展開資産/正常なMODアーカイブは再利用し、144World再生成・無条件削除は行っていない。
- 成果物（正式ディレクトリ `dist/frp/v1.1.0/b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6/windows/`）:

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 414,983,168 | `86f8abbb09b5bdff83da9d42a437110b465067fdc00cb6b7147a69e845f97594` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,227,792 | `164ec0dd7c720243d899de53fdd9c3e7bae488948cbe0baca57b8cc95d124ccb` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（本候補） | 4,519,659 | `1b035d124acfea68d2d82d9939b4fa7c6a7af0d97e5142b3a49e883c6cc06ed9` |
| `build.json` | 937 | `3ffb4f16832f83e6f8a9ec727351c6b58461a92f594b9bed483f55266233da50` |
| `SHA256SUMS.txt` | 397 | （上記4件を列挙。`Get-FileHash` で全件一致を再検証） |

- 絶対パス: `C:\Users\youmi\OneDrive\ドキュメント\yu-sokai-action-v1\dist\frp\v1.1.0\b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6\windows\`
- EXE の ProductVersion/FileVersion は **1.1.0**、ProductName は「Yuソーカイアクション」。
- `build.json`: `candidateSha b73d458…`、`version 1.1.0`、`runtimeBuildId 77a843f9…`（source/Tauri同梱）、`bundledIndexSha256 1b9aac4d…`（68 active + 14 restore-only、内容不変）。
- 同梱物: beforeBuildCommand の監査で `officialMods` 82 detected / 68 enabled / quarantine 0 / dependencyErrors 0 / `modSetHash 383f818d…`、resource tree 2,699 files / 748,978,023 bytes、frontend 975 files / 228,404,837 bytes、`tauri-dist-windows` 3,675 files / 978,056,779 bytes。Rust 統合テスト `embedded_frontend_serves_the_bundled_tree_byte_identical` も PASS。
- 本候補の HTML 電子説明書は現在の docs から新規生成した（`node tools/render-player-manual.mjs --html --release --output dist/frp02/Yu-Sokai-Action-v1.1.0-manual-b73d458.zip` → 1,079 files）。coverage.json の7つの support source（INSTALL/QUICKSTART/CONTROLS/CONFIGURATION/SAVE_DATA/FAQ/KNOWN_ISSUES）が現在ファイルと SHA-256 一致することを確認し、候補ディレクトリへ `Yu-Sokai-Action-v1.1.0-manual.zip` として複製した。frp02 の旧 manual は変更していない。
- **累積 Windows 正式ビルド回数: 3回**（今回1回）。Android 正式ビルド: 今回0回（BLOCKED継続。署名資格情報なし。versionCode 1010000 / アプリID・署名は v1.0.0 から不変）。
- 旧成果物との分離: 旧 `c01afa6` ディレクトリと旧 manual は保持。新成果物は candidate SHA 別ディレクトリにのみ存在する。

### 8.3 起動スモーク（限定・環境制約あり）— **判定基準は §8.4 で失効**

> **この節の記録は当時のものであり、合格条件としては失効している。** 当時の合格条件は
> `Process.MainWindowHandle != 0` の1条件だけで、Taoのイベントループ用16×16ウィンドウで
> 満たされてしまう。実際「16×16のTaoイベントターゲットのみ、WebView2子プロセスなし」で
> `PASS` と記録しており、これが今回の起動障害を見逃した直接の原因である（P1-02）。
> 差し替え後の判定は §8.4 と `tools/windows-launch-smoke.ps1`。

- 実行: 正式EXEを `UseShellExecute=false` で直接起動し、`APPDATA`/`LOCALAPPDATA`/`TEMP` を `work/dsr/review4/smoke*` に隔離。実ユーザーの `%APPDATA%\com.yutokure.yusokaiaction`・`%LOCALAPPDATA%\com.yutokure.yusokaiaction` は前後で最終更新時刻・ファイル数・バイト数が不変（保存データ未使用・未変更）。起動後はプロセスを停止し、残留なしを確認。
- 結果: **プロセス起動は PASS**（イベントループ用の Tao ウィンドウ生成、プロセス応答あり、即時終了・クラッシュなし）。**アプリ本体ウィンドウ/WebView2 の生成は、この実行セッションでは観測できなかった**（16×16 の Tao イベントターゲットのみ、WebView2 子プロセスなし）。シェル経由の起動は SmartScreen に阻まれた。
- 対照: **旧正式EXE（`c01afa6`）でも同一挙動**（Tao ウィンドウのみ、WebView2なし）。したがって本候補固有の起動回帰ではなく、エージェント実行セッションのGUI/WebView2制約と判断する。直接起動の1回だけタイトル付き応答ウィンドウが観測されたが再現しなかったため、PASSの根拠にはしない。
- **ゲーム操作・実機プレイ・受け入れ検証は行っていない。** この項目を PASS とは記録せず、オーナーのWindows実機確認（§11）に残す。

### 8.4 オーナー実機確認 FAIL（2026-12-06）と P0-01 起動障害

**判定: FAIL / 正式公開 BLOCKED。** 詳細は [V1_1_WINDOWS_LAUNCH_INCIDENT.md](V1_1_WINDOWS_LAUNCH_INCIDENT.md)。

#### 症状

オーナーが Windows 正式成果物（`b73d458` / `86f8abbb…`）を起動 → **起動直後にウィンドウが消え、以降操作できない。**

#### 候補SHAと成果物

| 成果物 | SHA-256 | 候補SHA | 結果 |
|---|---|---|---|
| v1.1.0 単体EXE（最新） | `86f8abbb09b5bdff83da9d42a437110b465067fdc00cb6b7147a69e845f97594` | `b73d458` | **FAIL**（起動直後にウィンドウ消失） |
| v1.1.0 単体EXE（旧） | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` | `c01afa6` | 同一挙動（比較用） |
| v1.0.0 単体EXE（正常対照） | `f1a56923febfb7a3dba333d841c7902dadbcc007f79f91080407300277b095f3` | `0f8553e` | **同一挙動**（この環境の現状ではv1.0も起動しない） |
| v1.0.0 インストール済み版 | `a60a615f987f9154fefae85e2e7b9153713bd27de430ed69130f5d1a9cc54640` | — | 単体EXEとは**別ビルド**。混同しない |

#### 正常対照との比較（同一セッション・同一起動方法）

| | 本番WebView2プロファイル | 新規（空）WebView2 UDF |
|---|---|---|
| v1.0.0 `0f8553e` | 停止（Tao 16×16のみ、メインウィンドウ0、WebView2子0） | メインウィンドウ1296×759生成 → **約8〜11秒で消失**、プロセス生存 |
| v1.1.0 `c01afa6` | 同上 | 同上 |
| v1.1.0 `b73d458` | 同上 | 同上（消失 10.9秒） |

A/B/A/B で再現（本番→新規→本番→新規）。**v1.1固有の回帰ではない**（`src-tauri/src` の tree hash は
`0f8553e`/`c01afa6`/`b73d458` で完全一致、差分はバージョン文字列のみ）。

#### 診断証拠

| 証拠 | 内容 |
|---|---|
| Applicationログ 2026-12-05（456件） | 本アプリの Error 1000 / Hang 1002 / WER 1001 は**0件** |
| WER ReportArchive / ReportQueue | 本アプリの報告**なし** |
| CrashDumps | 2026-12-05のダンプ**なし**（12-06の8件は本調査の実行で発生） |
| `EBWebView` 最終更新 | **2026-11-29 22:09:14**（12/05以降 WebView2 未初期化） |
| プロセス状態 | **終了しない**。ウィンドウのみ消失し、ネイティブプロセスが無言で残る |
| WebView2 ミニダンプ | 例外 `0x80000003`（`STATUS_BREAKPOINT` = Chromium `CHECK`失敗）、`msedge.dll`（ランタイム 158.0.4370.61）、起動約4秒後/8秒後 |
| 到達段階 | S0/S1 PASS、**S2 FAIL（本番プロファイル）**、S3/S4 未到達、S5 FAIL |
| SmartScreen / Defender | MOTWなし、検出0件、ASR 0件（遮断の証拠なし） |
| FM07環境変数 | 本機のどこにも存在しない（FM07経路は無効） |

#### 原因の確定状況

- **確定**: 本機の現状で本アプリのWebView2初期化が失敗する。本番プロファイルでは**完了しない**、
  空のプロファイルでは**起動後に自壊**してウィンドウだけが消える。v1.0.0でも同一。
- **未確定**: なぜこのアプリだけがWebView2で失敗するのか（プロファイル内容・ランタイム更新・
  GPU等の切り分け）。アプリ側の変更なしに確定するには環境修復後の再試験が必要。

#### 修正（P1-01 / P1-02）

- **起動診断**: `%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log` に
  起動段階を記録（`main-entry` → `tauri-build` → `tauri-setup` → `event-loop` → `window`）。
  panicフック、`.expect()` の廃止、`setup` エラーとウィンドウ消失のネイティブダイアログ表示、
  「プロセスだけ残る」状態を45秒で検出する監視タイマーを追加。診断の失敗は起動を止めない。
- **スモーク**: `tools/windows-launch-smoke.ps1` でS0〜S5を独立判定。16×16 Taoウィンドウは
  **記録のみで合格根拠にしない**。S2は「Tao以外の可視ウィンドウ（≥640×360）＋新規msedgewebview2子」。
  S3/S4は `UNVERIFIED`、最大の結論は `PARTIAL_S3_S4_UNVERIFIED`。
- 変更: `src-tauri/src/startup_diagnostics.rs`（新規）/ `src-tauri/src/lib.rs` /
  `src-tauri/Cargo.toml`（windows-sys feature追加）/ `tools/windows-launch-smoke.ps1`（新規）/ docs。
- **同梱MOD契約は不変**（68現行 + 14復元専用版）。Runtime入力も不変。

#### 軽量検証

| 検証 | 結果 |
|---|---|
| `cargo check --lib` | 成功 |
| `cargo test --lib` | **98 passed / 0 failed** |
| 起動診断の単体テスト | 9件 PASS（書込不能時の無害化・ローテーション・整形・識別子一致を含む） |
| 新スモーク実走（`b73d458`） | `product_window=True (1296x759)` → `window_vanished_at=10.9` → **FAIL**（旧条件ならPASS） |
| Windows正式ビルド | **0回**（累積3回を維持） |
| 修正後の実起動 | **未実施**（正式ビルドを行わないため。ダイアログ・監視タイマーは実機未確認） |

#### 未確認・再ビルドが必要な理由

- 起動障害そのものは**未解決**。環境側の修復（WebView2のバックアップ→修復→必要ならプロファイル
  再作成。保存データは `IndexedDB`/`Local Storage` を保持）を先に行う必要がある。
- 修正後の `startup.log` 実出力・監視タイマー・ダイアログは**実機で未確認**であり、
  次回ビルドで確認するまで起動PASSとはできない。

### 8.5 Track B Windows Integrity・起動・配布基盤（2026-12-06）

**判定: 原因確定（自動検証）。修正後の実起動は第4回ビルドまで PENDING OWNER VALIDATION。**
詳細・測定表・判別実験は [V1_1_WINDOWS_LAUNCH_INCIDENT.md](V1_1_WINDOWS_LAUNCH_INCIDENT.md) §15〜§16。

#### 原因（確定）

`dist` 配下の成果物が、DSH ワークスペースルートの**明示 Low Mandatory Label**（`mask=0x1`）を
**継承**していた。Low ラベルのイメージを起動すると、**起動元が Medium でも**プロセスは Low になり、
ラベルなし（実効 Medium）の `%LOCALAPPDATA%\com.yutokure.yusokaiaction\EBWebView` へ書き込めない。
そのため WebView2 の初期化が完了せず、ウィンドウが生成されない／生成直後に失われる。

**正常対照**（同一 SHA-256 をラベルのない場所へ置く）では、同じ実行環境・同じ起動方法で
`Tauri Window` 1296×759 と owned WebView2 6 が生成され、正常終了コード 0。**Low EXE + Low UDF** でも
WebView2 は正常起動して 910 ファイルを書くため、**Low であること自体は阻害要因ではない**。

したがって §8.4 の「本番プロファイル／WebView2 ランタイムの環境側障害（H8/H9 を確定）」は
**交絡であり失効**した。当時の比較試験は、正常対照を含めすべて `dist\frp\…`（Low 継承）から
起動していた。**v1.0/v1.1 が同一挙動だったのも H1（v1.1 固有の回帰ではない）と整合する。**

#### 修正

| 対象 | 内容 |
|---|---|
| 起動診断（`startup_diagnostics.rs` / `windows_integrity.rs`） | バージョン・ビルドSHA・session・PID・起動時刻、**プロセスの Integrity Level**・**実行ファイルのラベル（継承/明示）**、保存/WebView2/ログへの書込み可否、到達段階、正常終了/異常の区別。取得失敗は **UNKNOWN**（Low と断定しない）。Low でも書込み可能なら通常起動を維持 |
| 監視の撤回（`lib.rs`） | 45秒で `std::process::exit` する `spawn_watchdog` を削除し、**観測・記録・通知のみ**の `spawn_observer` へ。終了 variant を持たず構造的に強制終了できない。Tauri Builder **より前**から観測。監視スレッドは Tauri を呼ばず、ウィンドウ状態はメインスレッドが採取してアトミック公開。`is_visible()` 失敗は UNKNOWN、最小化は正常 |
| ログ品質 | 開始/成功/失敗の区別、`session=` で PID 再利用と独立、ロック＋256KB ローテーション、書込み失敗時はパスを「利用可能」と偽らない、機密 `key=value` の redact、**音楽ワーカーの stdio を汚さないことをテストで固定** |
| スモーク（`tools/windows-launch-smoke.ps1`） | 対象 PID の**子孫**かつ `--user-data-dir` 一致で WebView2 の所有権を判定（新規生成だけを根拠にしない）。他アプリの WebView2 を除外。Tao 16×16 は記録のみ。旧EXEは S1/S3 を UNVERIFIED。観測不能（`UNVERIFIED_OBSERVATION`）と障害を区別。スモーク停止と自己終了を区別 |
| 配布（`build-all.ps1` / `tools/windows-release-integrity-check.ps1`） | ビルド環境・成果物ディレクトリ・各成果物（単体EXE/NSIS）のラベルをハッシュと別項目で記録し、**Low 継承を検出したら正式配布可能と判定しない**（release 経路では publish 前に `throw`）。**ラベル・ACL の自動変更、昇格は行わない** |

#### 検証

| 検証 | 結果 |
|---|---|
| `cargo test --lib`（最終ソース） | **120 passed / 0 failed / 0 ignored**（追加22件を含む） |
| `pwsh -File tools/windows-integrity.tests.ps1` | **87 assertions PASS** |
| `npm run runtime:audit` | PASS（`errors: []`、`tauri-dist` / `tauri-dist-windows` とも `9056a685…`） |
| `node work/dsr/review3/server-gate.mjs` | **12/12 PASS**（`ok:true` / 起動 19,308ms / pin `b6a6992e…` / §9） |
| `node tools/validate-assets.mjs` / `validate-audio-assets.mjs` / `validate-tile-atlases.mjs` | PASS（0 error / 0 warning、audio 32 files 50.94MB、tile entries 14） |
| `tools/windows-release-integrity-check.ps1`（既存 `b73d458`） | `integrity_verdict=blocked` / blocking 2 / warning 1 / **exit 1**（意図どおり） |
| スモーク実走 | `dist` Low EXE = `FAIL`（window_vanished_at 1.1, owned 0）／同一SHA ラベルなし = `PARTIAL`（owned 6, 正常終了 0）／新デバッグビルド = `PARTIAL_S3_S4_UNVERIFIED`（S1/S2/S5 PASS） |
| デバッグビルド実走 | `startup.log` に `stage=environment` / `stage=integrity`（`process=medium image_label=none`）/ `tauri-build` / `tauri-setup` / `event-loop` / `window` / `shutdown` を確認 |
| Windows 正式ビルド | **0回**（累積 3回を維持） |

#### 配布上の帰結（オーナー作業）

**現ワークスペースは明示 Low のため、ここでビルドした成果物は必ず Low を継承し、
`build-all.ps1` は正式配布可能と判定しない（意図した fail-closed）。** 第4回ビルドは
「Low を継承しない場所でビルドする」か「ビルド後にオーナーが明示的にラベルを設定する」の
いずれかが必要である。いずれの場合も配布前に
`tools\windows-release-integrity-check.ps1 -ArtifactDir <候補>\windows` で
`integrity_verdict` が `blocked` でないことを確認する。**ラベル変更はサンドボックス境界の変更に
当たるため、自動化せず、実行可否はオーナー判断とする。**

### 8.6 第4回 Windows 正式ビルド（本候補 `eb14bff`）— 成功・Integrity `ready`

#### 8.6.1 ビルド場所（Low 継承の回避）

ワークスペースルートは**明示 Low** であり、`dist` 配下の成果物は Low を継承して配布不可となる（§8.5 / インシデント §15）。`build-all.ps1` は Preflight でこれを検出して停止する。インシデント §16.7 の既存手順（「ラベルを継承しない場所でビルドする」）に従い、**ラベルのない場所へリポジトリを複製してビルドした**。

| 項目 | 値 |
|---|---|
| ビルドルート | `C:\Users\youmi\ysa-build\cf618b1` |
| ラベル測定 | ルート・親とも **None / unlabeled**（`tools/windows-integrity-probe.ps1`） |
| 複製 | 5.26 GB / 10,828 files（`.git`・ソース・`node_modules`・`distribution`・`art` を含む）。`dist`・`tauri-dist*`・`tauri-resources`・`src-tauri/target`・managed/browser runtime cache は除外し、ビルドが再生成する |
| 候補状態 | `git HEAD = 候補SHA`、追跡ファイル変更なし、未追跡（無視対象外）なし。`Assert-Candidate` PASS |
| 禁止事項 | 昇格・ACL変更・Integrityラベル変更・セキュリティ機構の無効化は**行っていない**。スクリプトも自動変更しない |

#### 8.6.2 ビルド回数と結果

| 回 | 候補SHA | 結果 | 備考 |
|---|---|---|---|
| 1 | `cf618b1d97b9d36a964df08e62452b48a493a2e5` | **成功（exit 0）** / Integrity `ready` | ビルド後に独立セルフレビューが **P1-1**（保存後復旧の所有権）を検出。成果物は差し替え、成果物ディレクトリは削除（SHA-256は記録済み: EXE `db7627a8…` / setup `9f73ffaa…`） |
| 2 | `eb14bffc995431010a08242b548b5fb2deb050a5` | **成功（exit 0）** / Integrity `ready` | **配布対象**。ソース修正→テスト→Runtime再封緘→候補確定をやり直した |

正式ビルドの実行回数は**今回2回**（最大2回の範囲内）。原因は明確（独立レビューのP1修正）で、限定的な修正による再ビルドである。Android正式ビルドは行っていない（0回）。

#### 8.6.3 Preflight とビルドコマンド

```powershell
.\build-all.ps1 -WindowsOnly -Preflight -CandidateSha eb14bffc995431010a08242b548b5fb2deb050a5
.\build-all.ps1 -WindowsOnly -CandidateSha eb14bffc995431010a08242b548b5fb2deb050a5
```

Preflight: Node/cargo/Tauri CLI/バージョン1.1.0/x86_64-pc-windows-msvc/`CARGO_TARGET_DIR` 絶対パスを確認し **PASS**。ビルド環境のトークンは **Medium**、成果物ディレクトリは **unlabeled**。Preflight で重大な問題は無かった。

#### 8.6.4 所要時間・容量

| 項目 | 値 |
|---|---|
| ビルド#1 | ローカル 15:29:32 → 15:40:26（**10.51分**）。`build.json` 10分22秒 |
| ビルド#2 | ローカル 15:45:08 → 15:56:41（**11.54分**）。`build.json` **11分25秒**（06:47:28Z → 06:58:53Z） |
| 内訳（#2） | beforeBuildCommand 92.9秒（MOD再構築・managed復元・リソース展開・監査・staging）、Rust release 6分11秒、NSIS パッケージング |
| ビルド直前の空き | 84.52 GB（#1）/ 80.12 GB（#2） |
| ビルド中の最小空き | **79.19 GB**（#2終了時） |
| ビルド後・後片付け後 | **79.57 GB**（ビルド#1の差し替え成果物0.76 GBを削除後） |
| キャッシュ再利用 | Cargo release（`C:\Users\youmi\.cargo-target`）、npm、`distribution/mme` の認証済み原本、`dist` のMODアーカイブ、`work/browser-bundled-runtime` を再利用。`cargo clean`・一括削除・144World再生成は**行っていない** |

#### 8.6.5 成果物（配布対象）

| ファイル | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 415,092,224 | `73422316d09dfa35ebadc016273c78718f43c6f4dc25f10bd472b40a8253be76` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe`（NSIS） | 403,325,969 | `d640408737cf31201c2a0c42ab63cbae1c36a0faffc5415d0007782e35d1cb79` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（本候補） | 4,519,659 | `1b035d124acfea68d2d82d9939b4fa7c6a7af0d97e5142b3a49e883c6cc06ed9` |
| `build.json` | 3,839 | `2135f336d9d9458101c90a190a3fee373d811dac99dbd2704a62faa200909164` |
| `SHA256SUMS.txt` | 394 | 上記4件を列挙。`Get-FileHash` で全件一致を再検証 |

- 絶対パス（正式）: `C:\Users\youmi\ysa-build\cf618b1\dist\frp\v1.1.0\eb14bffc995431010a08242b548b5fb2deb050a5\windows\`
- `build.json`: `candidateSha eb14bff…`、`version 1.1.0`、`runtimeBuildId 661c0df2…`（source/Tauri同梱）、`bundledIndexSha256 1b9aac4d…`（68 active + 14 restore-only、内容不変）。
- Integrity（`tools/windows-release-integrity-check.ps1`）: **`integrity_verdict = ready` / `distribution_allowed = True` / blocking 0・warning 0・unverified 0 / exit 0**。単体EXE・インストーラーとも **ラベルなし（実効 Medium）/ MOTWなし**。
- 同梱: officialMods 82 detected / 68 enabled / quarantine 0 / dependencyErrors 0 / `modSetHash 383f818d…`、resource tree 2,700 files / 748,978,023 bytes、frontend 981 files / 228,534,717 bytes、`tauri-dist-windows` 3,681 files / 978,186,659 bytes。
- EXE の ProductVersion/FileVersion は **1.1.0**（`build-all.ps1` の成果物検証PASS）。
- HTML電子説明書は現在の docs から `node tools/render-player-manual.mjs --html --release --output dist\review6-manual.zip` で新規生成（1,079 files）。**docs は第5回候補から不変のため既存 manual と同一バイト**（SHA-256 `1b035d12…`）。候補ディレクトリへ `Yu-Sokai-Action-v1.1.0-manual.zip` として複製した。
- 実機確認用コピー: `C:\Users\youmi\OneDrive\デスクトップ\Yu-Sokai-Action-v1.1.0-windows-x64.exe`（1個のみ。SHA-256 一致・ラベルなしを確認済み）。正式成果物は上記ディレクトリに保持する。
- 旧成果物（`dist/frp/v1.1.0/b73d458…`・`v1.0.0`）は保持。旧成果物は Low を継承したままで**配布不可**（測定済み）。インストーラーの実行は行っていない。

#### 8.6.6 起動スモーク（本候補・隔離プロファイル）

実行: `pwsh -File tools/windows-launch-smoke.ps1 -Exe <本候補EXE>`（既定 `ProfileMode=Isolated`、WebView2 UDFは `%TEMP%\ysa-launch-smoke-*`）。

| 段階 | 結果 |
|---|---|
| S0 プロセス起動 | **PASS**（PID・起動時刻・実行パス一致） |
| S1 Tauri初期化 | **PASS**（`stage=tauri-build status=ok` / `tauri-setup ok` / `event-loop ready`） |
| S2 ウィンドウ + WebView2 | **PASS**（製品ウィンドウ 1296×759、消失なし、owned WebView2 6・UDF一致確認） |
| S3 フロントエンド初期化 | **UNVERIFIED**（ネイティブIPCで観測できない） |
| S4 タイトル画面表示・操作 | **UNVERIFIED**（オーナーの目視が必要） |
| S5 観測中の安定性 | **PASS**（異常終了なし） |
| 総合 | **`SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED`（PASS と記録しない）** |

`startup.log`（session `f710c7947d4e42e88b5ecfd428cd2926`）: `stage=environment`（`build=eb14bff…`）、`stage=integrity process=medium image_label=none data_write=writable webview_write=writable log_write=writable`、`stage=tauri-build status=ok`、`stage=tauri-setup status=ok`、`stage=event-loop status=ok detail=ready`、`stage=window status=ok detail=observed visible`。**Low 継承時（§8.4）の「ウィンドウ消失・WebView2なし」は再発していない。**

ユーザーデータ: `%LOCALAPPDATA%\com.yutokure.yusokaiaction\EBWebView` 配下に**直近15分で更新されたファイルは0件**、IndexedDB（`http_tauri.localhost_0.indexeddb.leveldb`）のmtimeは10:21:39のまま、書き込みプローブの残骸なし。ディレクトリmtimeのみ更新されたのは起動診断の5バイト書込みプローブ（作成→削除）による。スモークはIsolatedプロファイルを使用し、**オーナーのセーブデータを変更していない**。

#### 8.6.7 既知の制約（PASSと混同しない）

- S3/S4（フロントエンド初期化・タイトル画面操作）はネイティブから観測できない。**プロセス起動だけをタイトル到達PASSとはしない。**
- 実機での音楽・各ゲームモード・復元の確認は §11 のオーナー項目に残す。
- 正式成果物は Low を継承しない場所（`ysa-build`）にある。ワークスペース `dist` 内の旧成果物は Low のまま配布不可であり、混在させない。

### 8.7 ディスク整理（第6回・2026-12-06）

開始時 C: 空き **23.09 GB**。容量の大半はビルドキャッシュだった。無条件の `cargo clean`・Cargo/npmキャッシュ全削除・`node_modules`削除・`dist`/`target`一括削除・`git clean -fdx` は行わず、**今回使用しないことが明確な旧キャッシュと差し替え済み成果物**に限定して削除した（削除前にサイズ・最終使用・SHA-256を記録）。

| 対象 | 容量 | 最終使用 | 再利用価値 | 判断 |
|---|---:|---|---|---|
| `C:\Users\youmi\.cargo-target\debug` | 35.34 GB | 12-05 16:38 | 低（releaseビルドはreleaseプロファイル。debug成果物は今回不使用） | 削除 |
| `C:\Users\youmi\.cargo-target\yu-sokai-android-0f8553e9` | 12.22 GB | 11-29 22:23 | 低（Android正式ビルド未実施。旧候補向けでソースも変更済み） | 削除 |
| `src-tauri\target`（debug） | 32.88 GB | 12-06 10:55 | 低（`npm run test:tauri` 専用。Rustは今回変更なし） | 削除 |
| `src-tauri\gen\android\app\build` | 5.40 GB | 11-29 | 低（Android Gradle出力。Windowsビルド非使用） | 削除 |
| `dist/frp/v1.1.0/03edc07…`（EXE/setup） | 0.76 GB | 12-05 17:13 | なし（Low継承で配布不可・旧候補。SHA-256記録済み） | 削除 |
| `dist/frp/v1.1.0/c01afa6…`（EXE/setup） | 0.76 GB | 12-05 17:26 | なし（Low継承で配布不可・旧候補。SHA-256記録済み） | 削除 |
| `dist/frp/v1.1.0/cf618b1…`（ビルド#1成果物） | 0.76 GB | 12-06 15:40 | なし（独立レビューP1で候補を差し替え。SHA-256記録済み） | 削除 |

保持したもの: `.cargo-target\release`（12.4 GB・正式ビルドで再利用）、`dist` の同梱MODアーカイブ（`frp` を除く。82パック）、`work/g16-managed-runtime`（認証済みmanaged Runtime）、`work/browser-bundled-runtime`、`node_modules`、`src-tauri/gen` のソース部分、`art`/`generated`/`schemas`/`mods`、`.git`、v1.0成果物と `b73d458` 成果物、`docs`・証拠ログ。**144Worldの再生成を誘発する削除は行っていない。**

| 結果 | 値 |
|---|---|
| 整理前の空き | 23.09 GB |
| 整理後の空き | **90.56 GB（+67.46 GB）** |
| ビルド直前の空き | 84.52 GB（#1）/ 80.12 GB（#2）※managed Runtime生成・ビルドコピー・stagingを含む |
| ビルド中の最小空き | **79.19 GB**（#2終了時） |
| 差し替え成果物の削除後 | **79.57 GB** |
| 再生成が必要になったもの | なし（debug成果物のみ。release・managed Runtime・同梱MODは再生成していない） |
| ビルド時間への影響 | debugキャッシュ削除で次回 `cargo test --lib` は再コンパイル（数分）。releaseキャッシュ保持により正式ビルドは6分11秒で完了 |

## 9. 実管理サーバー回帰ゲート（P2-04）— 最新候補で 12/12 PASS

実行順: 第3回 P2-01 修正 → 対象テスト/全JS/Rust → Runtime再封緘（source `77a843f9…` / managed `128f2f9b…`） → コード候補コミット `b73d458` → source/managed整合確認 → **実管理サーバー起動** → HTTP検証。

- コマンド: `node work/dsr/review3/server-gate.mjs`（`startServer()` の実managed経路。fixture注入なし）
- 起動: **20,500 ms**（`prepareManagedDistribution` の認証・起動を含む）。`trackedFilesWritten: []`。

| # | 確認項目 | 結果 |
|---|---|---|
| 1 | 管理配布の正式な認証・起動経路が成功 | PASS |
| 2 | 配信Runtime buildIdが固定pinと一致（served=release=prepared=pin `128f2f9b…`） | PASS |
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

**12/12 PASS**（`work/dsr/review4/server-gate.txt`）。Runtime世代が `128f2f9b…` に変わったため、既存ゲートを最新候補で再実行した（新しい検証基盤は作っていない）。

**Track A/B 後の再実行（2026-12-06 第2次）**: managed generation が `6ce9c5e9…`（runtime `b6a6992e…`）に変わったため、
同一ゲートを再実行した。**`{"ok":true,"checks":12,"failed":[],"startupMs":19308}` / 12/12 PASS**。
`served = release = prepared = pin = b6a6992e…`、catalog は 82 records（68 active + 14 restore-only）で
コミット済み index（`1b9aac4d…`）と byte-identical、管理配布32パッケージの mismatch なし、
固定世代の混在なし。**同梱MOD 68+14 の配布契約は不変**であることを実サーバー経路で確認した。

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

1. **Windows実機確認**（§11）。正式成果物は生成・検証済み（§8.6）。ゲーム操作・実機プレイ・受け入れ検証は未実施。
2. **Android正式ビルドは未実施（0回・BLOCKED）**。署名資格情報が無い。署名環境の準備はオーナー作業。
3. 実機確認（§11）。Androidのガイド重なり・スクロール・上書き更新、Windowsの音楽再試行、両OSの68MOD/MME出撃・保存・再開、v1.0保存移行。
4. 実 IndexedDB の保存競合テストは本環境で Playwright 不在のため skip。実機または導入環境での再実行が必要。
5. P2-02 の `deferred` 終端は物理的に44 CSS pxの空きが無い極小ビューポート（約400×225以下）でのみ到達し得る。重なりは描かないが、その画面ではフローティングガイドを抑制し、F1/ゲームパッドdash/ポーズハブのguide行で代替アクセスする。実機での当該極小条件は未確認。
6. P2-02 の実機リスク: `env(safe-area-inset-*)` が0を返すWebView、長い翻訳でボタンが高くなる場合、回転直後の再測定タイミング。CDP 1x環境では未再現。
7. DSR-12 は探索終了（§7.4-7.5）。PERF-01 / PERF-03 は延期、PERF-02 は正式採用。高周波graphの約1.7倍・スラッシング時の最大2.11倍のサンプリング工程遅延、事前登録不備、p95の限界、絶対msの非再現性は**オーナー受け入れ済みの既知の制約**。追加の性能探索・計測は行わない。
8. DSR-08 / DSR-10 は前回同様延期（DSR-07 は Track A で解決・§5.2）。
9. 音楽の初回失敗の**発生段階**は依然確定していない。段階特定用の構造化診断（要求ID/試行ID/run epoch/transition ID/候補曲/段階/経過ms/失敗分類。絶対パス・内容は記録しない）が実装済みなので、**実機ログでの段階特定が次の一歩**である。推測で根本原因を確定しない。
10. 起動時に全82アーカイブをSHA-256検証するため 0.55〜1.7秒（低速ディスク/クラウド同期で増加）。修復不能時は起動失敗、起動後破損は再起動まで404（fail closed）。
11. **Windows起動スモークの制約（更新）**: S3（フロントエンド初期化）・S4（タイトル画面操作）はネイティブから観測できない。本候補のスモークは S0/S1/S2/S5 PASS・S3/S4 UNVERIFIED（`PARTIAL_S3_S4_UNVERIFIED`）であり、**タイトル到達PASSではない**。実デスクトップでの起動・初期化・プレイ確認はオーナーが行う（§8.6.6）。
12. **Windows 実機の音楽確認**（Track A）: 初回読み込みの実段階（新診断ログ）、同曲再試行の実成功、チャレンジ待機画面の描画とキーボード/タッチ/パッド操作、取消・結果画面遷移。模擬バックエンドの成功は実再生成功の代用にしない。
13. **ビルド場所（解決済み）**: ワークスペースは明示 Low のため、ラベルのない場所 `C:\Users\youmi\ysa-build\cf618b1` へ複製して第4回ビルドを実施した（§8.6.1）。ワークスペース `dist` 内の旧成果物は Low を継承しており**配布不可**。ラベル・ACLの変更や昇格は行っていない。
14. **HTML電子説明書**: 公式 `build-all.ps1` には manual 生成手順が含まれないため、既存ツールで新規生成し、候補ディレクトリへ複製した（§8.6.5）。docs 不変のため既存 manual と同一バイト。旧 manual は保持。
15. **テスト基盤の構造制約（第6回）**: `src/main.js` はDOM依存でNodeから直接importできないため、Challenge待機の本番関数そのものは実ブラウザーなしでは実行できない。E15〜E19は本番の判定関数と実adapter/gate、E20は本番コードの配線・順序を検証する。実際の画面復元・安全再読み込み画面の表示はオーナー実機確認に残す（未検証をPASSと扱わない）。
16. **第6回レビューの検証範囲**: Rustは変更していないため `cargo test --lib` を再実行せず、前回証拠（120 passed）を再利用した。Windows Integrity のP/Invoke測定は前回実装から不変で、成果物の実測（`ready`）を今回の証拠とした。
17. **managed Runtime pin**: `distribution.v1.json` の `7b09a253…` は `runtime:check`（`prepareManagedDistribution`）で実計算値と一致することを確認した。独立レビューはsource sealのみ再計算しており、managed側の第三者再計算は未実施。

## 11. オーナー実機確認チェックリスト

**第4回成果物 `eb14bff` の確認（2026-12-06）**: 自動検証は Integrity `ready`、スモーク S0/S1/S2/S5 PASS・S3/S4 UNVERIFIED（§8.6）。**実機のプレイ・操作・復元は未実施**であり、以下をオーナーが確認する。未実施項目を PASS として扱わない。

**前回（`b73d458`）の実機結果: FAIL**（起動直後にウィンドウ消失。§8.4）。原因は成果物が Low を継承していたこと（§8.5）。本成果物は Low を継承していない。

### A. Windows起動・配布

- [ ] `C:\Users\youmi\OneDrive\デスクトップ\Yu-Sokai-Action-v1.1.0-windows-x64.exe` を起動する（正式パスは §8.6.5）。
- [ ] タイトル画面へ到達し、操作できる。
- [ ] `%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log` に `session=` → `stage=integrity`（`process=medium`）→ `stage=tauri-build status=ok` → `stage=tauri-setup status=ok` → `stage=event-loop` が並ぶ。
- [ ] Integrity 問題の再発がない（起動直後のウィンドウ消失がない）。
- [ ] 同梱MOD 68件が認識される。
- [ ] NSIS インストーラーを使う場合は、インストール後の起動でも同様に確認する。

### B. 音楽プレイヤー

- [ ] 初回音楽読み込みが成功する。
- [ ] 読み込み失敗時に理由が表示され、**同曲の明示再試行**で実際に再生される。
- [ ] 連打しても並列試行が増えない。
- [ ] 「標準BGMで開始」で探索が開始できる。
- [ ] 読み込み待機中に取消できる。
- [ ] 音楽OFFで探索を開始できる（不要な待機がない）。
- [ ] Stop / Pause の権限が維持される。
- [ ] 同一フロア再生成（死亡リトライ等）で曲送りしない。
- [ ] 次フロア移動で音楽が切り替わる。

### C. 各ゲームモード

- [ ] 通常出撃
- [ ] ムゲンジゲン
- [ ] MME
- [ ] チャレンジ通常型
- [ ] チャレンジ混合型
- [ ] マイワールド
- [ ] チュートリアル

チャレンジでは、他モードと共通の音楽待機画面が表示され、再試行・標準BGM・取消が利用できること。

### D. 異常系・復元（今回のP1対応の実機確認）

- [ ] 通常出撃の取消後に元の画面へ戻る。
- [ ] 次フロアの取消後に前フロアへ戻る。
- [ ] チャレンジの取消後に元の画面へ戻る。
- [ ] 取消後に再出撃できる。
- [ ] 生成画面に取り残されない。
- [ ] 古い音楽試行が復活しない（取消後に新しい探索を始めても、前の要求が画面/曲を戻さない）。
- [ ] 保存・進行状況・共有主人公レベルが維持される。

異常注入が必要な項目（読み込み失敗・保存失敗）は、通常プレイで確認できる項目と区別して記録する。**実機で異常を再現できた場合は、取消→再出撃の順で回復を確認する。**

診断ログの取得方法（起動しない・音楽が失敗する場合）:

1. `%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log` と `startup.log.1`
2. 音楽診断: ゲーム内の診断（requestId / attemptId / gateAttemptId / playbackRequestId / runEpoch / transitionId / floor / 理由）
3. `%LOCALAPPDATA%\CrashDumps\*.dmp`（存在する場合）
4. `tools\windows-release-integrity-check.ps1 -ArtifactDir <候補>\windows` の出力
5. 昇格・ラベル変更・プロファイル初期化は行わず、上記を添えて報告する。

参考（配布前の確認コマンド）:

- `tools\windows-release-integrity-check.ps1 -ArtifactDir <候補>\windows` で `integrity_verdict` が `blocked` でないこと。
- **`dist` 配下から直接起動しない。** ラベルのない場所（ダウンロード／デスクトップ）へコピーして起動する。
- WebView2 の修復・再インストール・プロファイル再作成は、ラベルを除いても起動しない場合に限り、`EBWebView` の完全バックアップを前提に再検討する。

以下は起動回復後に確認する本来の項目である。

1. **Windows正式成果物の起動**: 候補ディレクトリの `Yu-Sokai-Action-v1.1.0-windows-x64.exe` を実デスクトップで起動し、ウィンドウ・タイトル・初期化エラーなしを確認。NSIS インストーラも同様。ゲーム操作・保存・再開は下記項目で確認。
2. **Issue #2**: 新規インストール直後、同梱MOD 68件。MME代表ワールドへ出撃→保存→再開（オフライン可）。
3. **Issue #4 / 第3回P2-01**: 設定・マイワールドHUD・音楽プレーヤー・MOD管理・詳細で、ガイドボタンと画面内操作部品を**それぞれタップできる**。狭い画面・横画面・safe areaで重ならない。加えて次の状態変化後にガイド配置が古い矩形を避けたままにならないこと:
   - 設定画面で**UIサイズ / 文字サイズ**を変更し、タブ・行・スクロールが動いた後。
   - 設定画面でページ切替・スクロール後。
   - 音楽エフェクト画面で**基本/詳細**を切り替え、ページを移動した後（APPLY/BACK・行がタップ可能）。
   - 音楽プレーヤーで**トラック一覧/フォルダ一覧**を切り替え、リスト件数が変わった後。
   - MOD管理でMODを**導入/削除/有効化/無効化**し、ツールバーや一覧構成が変わった後。
   - 設定↔音楽↔MOD管理↔詳細を遷移し、前画面の予約領域が残っていないこと。
   - `deferred` になる極小画面ではポーズハブの「プレイヤーズガイド」行・F1・パッドdashで開けること。
4. **Issue #3**: ポペットのトップ/サブメニュー・素材カタログ・文字一覧・プロパティで上下スワイプ。上で後続、下で先行、端で反転せず、スワイプ直後のタップで誤発火しない。
5. **Issue #1 / Track A**: Windows実機で、音楽の読み込みが発生する場面（通常出撃・ムゲンジゲン・MME・チャレンジ）。
   - 初回読み込み失敗時に**理由が表示**され、**同曲の明示再試行が成立**して実際に再生される（模擬ではなく実音声）。
   - **連打**しても並列試行が増えない。**停止・曲変更・OFF・取消・画面遷移**が再試行より優先される。
   - 再試行不能（解放待ち等）のときは**無反応にならず理由が出る**。
   - **出撃を取り消して入り直さなくても**復帰できる（取消→再出撃は最終手段のまま）。
   - **チャレンジモード**（通常型・混合型）で、音楽ONなら**準備完了待機画面**が出て、待機中は探索できない。
     待機中に「標準BGMで開始」を選ぶと、その階は標準BGMのまま**後からユーザー音楽へ切り替わらない**。
     音楽OFFなら不要な待機がない。次フロアでも同じ。**死亡による同一フロア再生成では曲が変わらない**。
   - 待機中に**取消**しても保存・報酬・ロックが壊れない。
6. 神モードのカメラ・ピンチ・カーソル・掴み・ブラシ・ステッカー・試遊・完全プレイ（マウス/キーボード/パッド）。
7. 通常出撃・ムゲンジゲン・BlockDim・チャレンジ・MME・マイワールド・設定・音楽の既存保存がv1.0.0からの上書き更新後に開ける（隔離バックアップ環境）。
8. MODの一括導入/解除・バニラ復元。既存の有効/無効が変わっていない。
9. Windows/Androidの上書き更新（同一署名・同一アプリID）が成功し、保存が残る。
10. マウスドラッグのメニュースクロールが従来どおり。
11. 旧Service Workerから新Runtimeへの更新が実機で案内どおり進み、保存・手動MOD・有効/無効設定が残る。
12. **否定確認**: Androidのガイド極小画面・スクロール・上書き更新は今回未実施のため、Android実機で別途確認する。

## 12. 独立レビューと実行契約

- 内部独立レビュー（第8回）: **3回**（最大3回）。1回目 **PASS WITH NOTES**（P0/P1なし、P2 3件・P3）→ 修正 → 2回目 **P0/P1/P2なし**（テスト強化）→ 3回目 **PASS**（新規P0/P1/P2なし）。詳細は §16.4。
- 内部独立レビュー（第7回）: **2回**（最大3回）。1回目 **PASS WITH NOTES**（P0/P1なし、P2/P3指摘）→ 修正 → 2回目 **PASS**（新規P0/P1なし）。3回目は実施していない。詳細は §15.9。
- 内部独立レビュー（第6回）: 2回。1回目 **FAIL**（P1-1 ほか）→ 修正 → 2回目 **PASS WITH NOTES**（新規P0/P1なし）。§5.7。
- 内部独立再レビュー: 上記に含む。
- 新規性能探索: **0回**（性能目的の実装・計測なし）。
- Windows正式ビルド: **今回1回・累積6回**（`67e2808`、成功・Integrity `ready`。§16.5）。前回 `e56950c` の成果物は実機比較用に保持。
- Android正式ビルド: **0回**（BLOCKED）。
- GitHubへのプッシュ: **実施**（`feat/v1.1-dsr`。第8回のコード候補と本台帳コミット。docs-onlyコミットはRuntime入力を変えない）。マージ・タグ・GitHub Release公開・Issueクローズ・Yuto Lab更新: **未実施**。
- 実機確認・受け入れ判定: **未実施**（オーナー）。
- 本書の判定は実装担当の自己検証（差分確認・対象/統合/回帰テスト・異常系・設計照合・証拠記録）と、独立レビュー用サブエージェントによる限定レビューに限定し、外部独立レビューの APPROVE を代行しない。
- 第8回の指摘整理と対応は §16、第7回は §15、第6回は §5.7、ビルドと成果物は §8.6 / §14.4 / §16.5 に記録した。オーナーの実機確認なしに公開・マージは行わない。

## 13. 変更コミット

| コミット | 内容 |
|---|---|
| `3de25fc` | P2-01 全82同梱アーカイブの size+SHA-256 検証・類型別復元・fail closed（review#2） |
| `d5b8233` | P2-02 矩形契約修正・有限予約フォールバック・dock/deferred・対象画面の inset（review#2） |
| `173ff67` | P2-04 旧SW→新Runtime更新契約の軽量テスト（review#2） |
| `9b4d4b8` | P2-03 高性能域/キャッシュ上限の値同一性テスト（review#2） |
| `4259d24` | Runtime再封緘（source `0809be36…` / managed `4aaf026d…`、review#2候補） |
| `b73d458` | **第3回P2-01**: ガイド配置計画の依存表キャッシュ・music-effect可視ページ・新規回帰テスト・Runtime再封緘（source `77a843f9…` / managed `128f2f9b…`） |
| `6e2bc32` | 台帳の赤/緑件数とスモーク観測方法の明確化（docsのみ） |
| （本コミット） | **P0-01 起動障害対応**: 起動診断（`startup_diagnostics.rs`）・`lib.rs` の起動段階記録と無言panicの可視化・監視タイマー・S0〜S5スモーク（`tools/windows-launch-smoke.ps1`）・インシデント記録と台帳更新。**同梱MOD/Runtime入力は不変** |
| `bd982c5` | **Track A**: 共通フロア音楽待機ゲート（`src/audio3/floor-music-gate.js`）、Adapter/Audio3 の明示再試行契約、チャレンジの音楽準備ゲート、構造化診断、A-T01〜A-T18 の22テスト。**Track B**: 起動診断（Integrity/session）、監視の自動強制終了撤回、ログ品質、スモーク判定、配布 Integrity ゲート（Low 継承を配布不可と判定）、Rust 22テスト。Runtime 再封緘（source `9056a685…` / managed `b6a6992e…`）。**同梱MOD/Runtime入力の内容は不変** |
| `fe62ea5` | **第7回レビュー対応**: Challengeの方法2 A→B→C（Phase B取消のホスト位相復元を含む）、再試行の非同期境界所有権、`playCurrent()`の予約消失時拒否、M2-18/21の本番接続化・M2-22〜M2-29・R-01〜R-09、Runtime再封緘（source `bc7b2a11…` / managed `b346eacc…` / generation `24ea9764…`）。**同梱MOD入力は不変** |
| `67e2808` | **第8回レビュー対応**: 遷移解放とホスト位相復元の所有権分離（`releaseFloorTransition()`）、generation claim、遅延commitガード、全generation cleanupへのclaim伝搬、R8-01〜R8-14、Runtime再封緘（source `c3f675e4…` / managed `d774d8f8…` / generation `7ffacb3f…`）。**同梱MOD入力は不変**。Windows正式ビルド対象 |
| （本台帳コミット） | 証拠台帳 §16・§0・§13・PR本文の更新（docsのみ。Runtime入力は不変） |

## 14. v1.1 追加修正（2026-12-06）: 方法2音楽読み込み・正式版開発者コンソール

- コード・テスト・Runtime候補: **`e56950cab5683996e70074c2c8d89ca654cd73e6`**
- ブランチ: `feat/v1.1-dsr`
- 判定: **実装・自動検証・Windows正式ビルドまで完了。Windows実機確認・マージ・公開はオーナー判断。**
- **音楽問題の完全解決は宣言しない。** 模擬バックエンドの成功は実再生成功の代用にしない。実機で階段・再試行・取消・連続階層を確認するまで v1.1 の正式リリース完了とはしない。

### 14.1 方法2（音源先行取得 → ワールド生成 → 再生試行）

| フェーズ | 実装 | 開始・所有権 |
|---|---|---|
| A 音源先行取得 | `MusicPlayerRuntime.prefetchFloorNavigationSource()` が候補曲のソースだけを解決し、reservation に保持。識別情報・アクセス・ネイティブ stream 情報・URL を取得する。デコード/全読み込みは行わない。 | ワールド生成前。`prefetchTask` は reservation が所有。30秒の独立期限。再生試行・60秒期限・WAITING は作らない。 |
| B ワールド生成 | `startFloorGeneration()` は A を待たずに `createFloor()` を実行。A の失敗は生成を止めない。 | 生成は `requestId` とプレトリガの transition にだけ従属。 |
| C 再生試行 | 遷移コミット後、`commitFloorNavigationReservation()` が新しい `playCurrent()` を開始。取得済み source は `takePrefetchedSource()` で一度だけ消費。未完了なら `prefetchTask` を引き継ぎ、失敗/期限切れなら新規解決。 | 新しい `playRequestSequence`、新しい 60秒期限、新しい `OperationScope`。旧 pending・旧期限・旧 WAITING は引き継がない。 |
| 再試行 | `retryFloorPlayback()` は既存 pending を必ずフェンスし、`startCommittedFloorPlayback()` で新試行 ID/期限を発行。 | 再合流なし。連打は 1 つの新試行タスクに合流（古い試行への合流ではない）。 |

- 主な変更ファイル: `src/audio3/music-player.js`, `src/audio3/music-host-adapter.js`, `src/audio3/floor-music-gate.js`, `src/exploration-music-connection.js`, `src/main.js`, `src/learning/comparisons/audio.js`。
- 共通化: 通常出撃、階段（次階層/次ワールド）、再開、MME、ムゲンジゲン、BlockDim、Challenge（通常/混合）が同じ prefetch/wait/commit/retry 契約を通る。**訂正（第7回レビュー、§15）**: 当初「Challenge は候補ワールド生成後に A を開始」と記録していたが、これは方法2の順序（A → B → C）に反していた。現在は Challenge も A（遷移所有権・音源先行取得）→ B（ワールド生成）→ 最終`floorKey`関連付け → C（遷移コミット・新規再生試行）→ 共通待機の順で動作する。**音楽準備を待たずに標準BGMで探索を開始し後から切り替える旧挙動は正式仕様ではなく、復元しない。**
- 旧方式から削除: `prepareFloorNavigationReservation`、`prepareFloorTransition`、`ensureFloorMusicReady`、`awaitingMusic`、`generationGate`/`generationCommitGate`/`preparationSignal`、`preparedOutcome`、フロア用 `waitForHostPlayback` 予約、`performFloorRetry` の JOINED/旧期限再利用、ゲートの旧試行への `joined` 合流。`waitForHostPlayback` 自体は手動再生など別経路のため維持。
- 診断: `source-prefetch-start/ready/failed/cancelled/consumed`、`worldgen-start/complete/failed`、`playback-attempt-observed`（requestId/attemptId/deadlineAt）、`attempt-timeout`、`retry-started`、`cancelled`、`late-completion-rejected`、`bypassed`。Console には境界イベントだけを出し、per-frame 行は出さない。`__YU_SOKAI_DIAGNOSTICS__.musicFloor()` で DevTools から取得できる。

### 14.2 正式版開発者コンソール

- `src-tauri/Cargo.toml`: `tauri = { version = "2.11.3", features = ["protocol-asset", "devtools"] }`。
- `src-tauri/src/developer_console.rs`: 引数なし `open_developer_console`（`cfg(desktop)` のみ `open_devtools()`）。ファイル/I/O 権限を追加しない。
- `src-tauri/src/lib.rs`: コマンド登録のみ。
- `src/developer-console.js` + `src/main.js`: Tauri desktop 判定時だけ capture-phase `Ctrl+Shift+I` を登録。ブラウザ/Android は listener も IPC もなし。起動時自動表示なし。ゲームの `I` キー操作へ漏れないよう `preventDefault` + `stopPropagation`。CSP・asset protocol・IPC 権限は不変。
- `cargo tree -e features` で `tauri feature "devtools"` / `tauri-runtime-wry` / `wry` の有効化を確認。
- 文書: `docs/player/FAQ.md`（開き方、Console/Network、個人情報・貼り付け注意）、`docs/player/KNOWN_ISSUES.md`、`docs/DEVELOPMENT.md`。日本語を正本とし、HTML電子説明書の全10言語で fallback として配布する既存方針に従う。

### 14.3 検証

| 検証 | 結果 |
|---|---|
| 全JS `node --test tests/*.test.mjs` | **1442 tests / pass 1440 / fail 0 / skipped 2**（46.3s） |
| `tests/v11-method2-music-prefetch.test.mjs`（新規） | **31/31 PASS**（20要求ケース + 境界ケース + 本番配線） |
| `tests/v11-developer-console.test.mjs`（新規） | **7/7 PASS**（gesture、desktop/Android 判定、入力欄、IPC fallback、Cargo/コマンド配線） |
| 既存音楽スイート（floor-gate / host-scenarios / lifecycle / navigation / hardening review / production-connection） | **PASS**（旧 prepare/WAITING/JOINED 前提は方法2の契約へ更新） |
| Rust `cargo test --lib` | **120 passed / 0 failed** |
| Rust 統合 `windows_embedded_assets` | **1 passed** |
| `npm run runtime:check:source` | PASS（source `32da2eab…` / 979 files） |
| `npm run runtime:check` | PASS（managed `6e5510d9…` / generation `4ebd0243…` / `trackedFilesWritten: []`） |
| `npm run runtime:audit` | PASS（errors `[]`、staged buildId `32da2eab…` 一致） |
| `npm run schema:check` / assets / audio / tile validators | PASS（`npm test` 内で exit 0） |
| 独立セルフレビュー（サブエージェント2体） | 方法2レビュー: P0なし。P1 4件（Challenge提案の後始末、bypass/OFF/床終了時の prefetch 解放）を修正。テストレビュー: P0 2件・P1 9件を反映（新期限の実測、Challenge生成の非ブロック化、外部 pending、取消後再入場、OFF中の取消、URL revoke、modal所有権、Android predicate 等） |

時間依存テストは仮想時計（`HostClock` / `FakeMonotonicClock`）と制御可能な resolver を使用し、実際の 60秒/30秒待機は行っていない。

### 14.4 Windows正式ビルド・成果物

- ビルド場所: `C:\Users\youmi\ysa-build\e56950c`（Low を継承しない。`CARGO_TARGET_DIR=C:\Users\youmi\.cargo-target`）
- Preflight: `-WindowsOnly -Preflight -CandidateSha e56950c…` → PASS
- 本ビルド: `-WindowsOnly -CandidateSha e56950c…` → **成功（exit 0）**、所要 **17分15秒**（`build.json`: 08:51:43Z→09:08:58Z）
- Integrity: **`ready`**（`distribution_allowed=True`、ビルド環境 Medium、成果物/親ディレクトリとも mandatory label なし、MOTW なし、Low 継承なし）
- `build.json`: `candidateSha e56950c…` / `version 1.1.0` / `runtimeBuildId 32da2eab…` / `bundledIndexSha256 1b9aac4d…`

| 成果物 | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 415,100,416 | `c01e7822bcf318c740db0240c2d0c2dd328def9690fd638e5e61e33aea0e2f69` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,249,460 | `26f093943a4a43e976f1a4185c2fc8a165a5ba411fadf105546da85741f1f553` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（再生成） | 4,538,188 | `cf9d2ca2e0c638d87774ebeb96af161f94e18d419cd9d642e111db7a077536d8` |

- 絶対パス: `C:\Users\youmi\ysa-build\e56950c\dist\frp\v1.1.0\e56950cab5683996e70074c2c8d89ca654cd73e6\windows\`
- `SHA256SUMS.txt` を上記4ファイル（`build.json` 含む）で再作成し、全件一致を再検証。
- 実機確認用コピー: `C:\Users\youmi\OneDrive\デスクトップ\Yu-Sokai-Action-v1.1.0-e56950c-windows-x64.exe`（SHA-256 一致）
- 旧成果物 `eb14bff` は `C:\Users\youmi\ysa-build\artifacts\eb14bff\windows\` に退避して保持（ハッシュ再検証済み）。旧 `cf618b1` ビルドワークスペースは退避後に削除。
- 起動スモーク・実機プレイ・受け入れは**未実施**（オーナー実施）。DevTools の実表示・階段実再生も未確認。

### 14.5 ストレージ整理（2026-12-06）

| 対象 | 判断 | 削減 |
|---|---|---:|
| `work/g16-managed-runtime/generations` の旧11世代 | 現行 `4ebd0243…` と前回正式 `6fc870d9…` 以外を削除 | 約 8.25 GB |
| 上記のうち `ed34…`（pin更新途中の世代） | 削除 | 0.75 GB |
| `src-tauri/target/debug` | 正式ビルドは `C:\Users\youmi\.cargo-target` を使用。再生成可能な debug キャッシュのみ削除 | 30.86 GB |
| `C:\Users\youmi\ysa-build\cf618b1` | 旧成果物を `artifacts/eb14bff` へ退避後に削除 | 約 6.48 GB |
| Release キャッシュ `.cargo-target` / managed Runtime / 同梱MOD / 144World / node_modules / セーブ / ソース | **保持** | — |

C: 空き容量は整理後 **87.98 GB**。旧成果物・前回 managed Runtime・release キャッシュを保持し、セーブデータ・ユーザーデータ・ソースは削除していない。

### 14.6 残件・未検証

- **Windows実機**: 階段（通常/連続/取消→再入場）、再試行ボタンの新試行化、待機が永続しないこと、Challenge（通常/混合）の音楽準備待機→保存→探索開始（**旧「標準BGM開始→後切り替え」は確認項目から削除。§15の仕様訂正**）、MME/ムゲンジゲン/BlockDim、音楽OFF、手動曲送り、DevTools の `Ctrl+Shift+I` 実表示。
- **DevTools**: 正式 exe での実表示、WebView2 標準ショートカットとの二重表示有無、入力欄フォーカス時の挙動（仕様として消費する）、Android/ブラウザで無効であること。
- 音源先行取得は resolve/access までで、デコード・先読みバッファは行わない。実機の NAS/asset protocol で初回読み込みがなお遅い場合は、その段階を新しい `[Yuソーカイ][music]` ログで特定する。
- 実機ログが揃うまで、音楽読み込み問題の完全解決・v1.1 正式リリース完了は宣言しない。

## 15. 第7回外部独立レビュー対応（Challenge の方法2・再試行所有権）— 2026-12-06

- レビュー対象: PR #6 / HEAD `136c1da5f8dce88e2bd0a59be58a9e114449b99e`
- 前回Windows正式ビルド候補（保持・今回は再ビルドなし）: `e56950cab5683996e70074c2c8d89ca654cd73e6`
- 本対応のコード・テスト・Runtime候補: **`fe62ea5a79c787152af9093cb5f85a9a2bf03a3e`**
- 判定: **自動検証 PASS**。**新しいWindows正式ビルド・実機確認・マージ・公開は未実施**。音楽問題の完全解決は宣言しない。
- 本節はオーナーによる仕様訂正（§15.1）を正本とし、レビュー指摘を機械的に反映していない。

### 15.1 オーナーによる仕様訂正 — 第7回 P1-02 の撤回

第7回レビューの **P1-02「チャレンジモードの非ブロッキング挙動が復元されていない」は、レビュー担当者の仕様認識が誤っていたため撤回**する。未解決の指摘として扱わない。

| | 旧挙動（正式仕様ではない） | 正本（今回の仕様） |
|---|---|---|
| チャレンジの探索開始 | 音楽の準備を待たずに探索を開始し、標準BGMで開始して後から音楽へ切り替える | **通常探索と同じ音楽準備・探索開始契約**。音楽が有効で新しい再生試行が必要なら、音楽の再生準備が整ってから探索開始 |
| 音楽準備の失敗・遅延 | 待たずに進む | 既存の共通待機画面・再試行・標準BGMで続行・出撃取消の契約に従う |
| 新規再生試行が不要な場合 | — | 音楽OFF・再生停止・一時停止・同一曲の正常な継続などは不要な待機を発生させない |
| 同一フロア再生成（死亡後） | 曲送りなし | **曲送りなし・待機なしを維持** |

**禁止（今回実施しない）**: チャレンジだけ音楽準備を待たずに探索を開始する仕様へ戻すこと。標準BGMで探索を開始し後から音楽へ切り替える旧挙動の復元。通常探索とチャレンジで不必要に異なる音楽待機仕様を設けること。

**混同しない契約**:

- 「ワールド生成を音源取得で止めない」— Phase B は Phase A の完了を待たない。
- 「探索開始を音楽準備まで待つ」— Phase C の再生試行と共通待機が探索開始をゲートする。

この2つは別の契約であり、片方の達成でもう片方を省略しない。

**仕様記録の整理**: [マスタープラン §10](V1_1_MASTER_PLAN.md) に方法2と撤回理由を追記し、本台帳 §14.1 の「Challenge は候補ワールド生成後に A を開始」という旧記述を訂正した。§14.6 の実機確認項目から「Challenge の標準BGM開始→後切り替え」を削除した。過去のレビュー記録（§5.5 の「変更前」欄など）は履歴として保持し、現在の仕様と混同しないよう「変更前」と明記されている。

### 15.2 P1-01: チャレンジ通常型・混合型への方法2完全適用

#### 修正前の問題

`launchChallenge()` は `generateMixedChallenge()` / `prepareChallengeVisit()` の完了後に `beginChallengeExplorationMusicWait()` を呼び、その関数内で初めて `proposeFloorTransition()` と `prefetchFloorTransition()` を実行していた。順序は「ワールド生成 → 音源取得開始 → 再生試行」であり、Phase A が Phase B の後だった。

修正前HEADでの証拠（`work/dsr/review7/pre-fix-challenge-order.json`）:

```json
{
  "preparationBeforeGeneration": false,
  "generationIndex": 2574,
  "waitIndex": 3225,
  "prefetchInsideWait": true,
  "waitOpensAfterGeneration": true
}
```

#### 修正後の順序（本番コード）

| 段階 | 本番の処理 | 契約 |
|---|---|---|
| 要求確定 | `request`、`challengePending`、`menuNavigationEpoch`、取消 `AbortController` | 出撃/階層移動の要求を確定 |
| 所有権確立 | `challengeMusicRunMode()`、`musicHostAdapter.beginRun()`（新runのみ）、`beginChallengeMusicPreparation()` | 音楽runと暫定遷移所有権を確立 |
| **Phase A** | `beginChallengeMusicTransition()`: `proposeFloorTransition({source:"challenge", floor, generationRequestId})` → `prefetchFloorTransition(transitionId, {floor})` | 次曲候補を選定し**音源だけ**を先行取得。再生試行・60秒期限・WAITINGは作らない |
| **Phase B** | `generateMixedChallenge()` / `prepareChallengeVisit()` | Phase A を**awaitしない**。音源取得の完了を生成開始条件にしない |
| 最終識別 | `finalizeChallengeMusicPreparation()`: `challengeFloorMusicKey(runtime.slots)` → `confirmChallengeMusicTransition()` | 生成後の最終`floorKey`を**同じ遷移所有権**へ関連付け。混合型のseedもここで確定。音源取得の再開始・再生試行はしない |
| **Phase C** | `beginChallengeExplorationMusicWait()` → `createChallengeFloorMusicStarter()` → `beginExplorationMusicWait()` | 遷移をコミットし、**新しい再生試行IDと60秒期限**を発行 |
| 待機 | 共通ゲート（readiness / 明示再試行 / 標準BGM続行 / 取消） | 音楽準備が整うまで探索を開始しない |
| 保存・公開 | `writeChallengeCheckpoint()` → `settleDurableExplorationMusic()` → `installWorkshopRuntime()` → `state.screen = "playing"` | 既存の保存・ロック・報酬・進行契約を維持。音楽確定と永続保存は別責務 |

#### 実装

- `src/exploration-music-connection.js` に本番接続関数 `beginChallengeMusicTransition()` / `confirmChallengeMusicTransition()` / `abortChallengeMusicTransition()` を追加。`main.js` とテストが同じ関数を使う。
- `src/main.js`:
  - `beginChallengeMusicPreparation()`（Phase A、ワールド生成前）
  - `finalizeChallengeMusicPreparation()`（生成後の最終識別）
  - `beginChallengeExplorationMusicWait(context, runtime)`（Phase C + 共通待機。関数内でも最終識別を保証）
  - `launchChallenge()` は Phase A → 生成 → Phase C の順に呼ぶ。
- 最終`floorKey`が生成前に確定しない混合型は、`floor`（`checkpoint.outerFloor`）だけを持つ暫定遷移で Phase A を開始し、生成後に`challengeFloorMusicKey(slots)`を関連付ける。**最終`floorKey`未確定を理由に音源取得を生成後へ遅らせない。**
- 候補選定に必要な情報（runEpoch・intent・遷移・floor）と、生成後に確定する情報（`map.seed`を含む`floorKey`・runtime slots）を区別した。

#### 失敗・取消時の先行取得解放

| 事象 | 処理 |
|---|---|
| ワールド生成の失敗 | `launchChallenge()` の `finally` が `abortChallengeMusicTransition(..., "challenge-exit")`。外側catchの既存復元（ロック・候補破棄・画面復元）は維持 |
| ワールド生成中の出撃取消 | `request.controller` の `abort` listener が即時に遷移をabort。`finally` が二重フェンス。**Phase Aを生成前に開始したことで生じるホスト位相（`beginRun()`後の`transition`）は、確立前の位相へ戻す**（`restorePhase` + `runEpoch`。新しいrunが始まっていれば上書きしない） |
| 待機開始前の例外 | `beginChallengeExplorationMusicWait()` 内の catch が `abortChallengeMusicTransition(..., "challenge-wait-error")` |
| 待機がreadyにならない | `abortChallengeMusicTransition(..., "challenge-wait-not-ready")` |
| 保存失敗 | 既存どおり `musicHostAdapter.cancelFloorPlayback(owner)` で音楽所有権だけを戻し、保存・報酬・ロックの既存復元契約を維持 |
| タイトル画面への帰還 / 新しい出撃 / 別モード | 既存の `leaveMenuScreen()`・取消・`beginRun()` が所有権を破棄。古い遷移IDのabortは新しい遷移へ作用しない |
| チャレンジ通常型⇔混合型 | どちらも同じ Phase A/B/C。遷移所有権は要求ごとに新規 |
| 死亡後の同一フロア再生成 | `challengeMusicRunMode({deathRegeneration:true}) === "reuse"`。`beginRun()`・Phase A・Phase C・待機を作らず、既存の再生を継続（曲送りなし） |

#### セルフレビューで追加検出した P2（Phase B取消のホスト位相）

Phase Aを生成前に開始したことにより、**新規runでは`beginRun()`が先に`hostPhase = "transition"`を設定する**。Phase B（ワールド生成）中にメニューへ戻って取消すると、遷移のabortだけでは`proposal.returnPhase`（= `"transition"`）へ戻り、ホストが遷移中のまま残り得た（修正前HEADではPhase Aが生成後だったため発生しなかった、今回新たに生じた窓）。

修正: `beginChallengeMusicPreparation()` が`beginRun()`前の`hostPhase`をcontextへ記録し、`abortChallengeMusicTransition()` に `restorePhase` / `runEpoch` を渡す。遷移abort後または既存の取消・保存失敗後始末の後、**同じrunが現在も有効でホストがまだ`transition`**の場合だけ確立前の位相へ戻す。探索開始まで進んだ場合は`playing`なので変更しない。新しいrunが始まっている場合・終端画面へ遷移した場合は上書きしない。テストは M2-29（位相復元・stale runの非上書き）と M2-21（listenerと`finally`を別々に検査し、両方の`restorePhase`/`runEpoch`引数まで固定）で検証する。

### 15.3 P1-03: 明示再試行の非同期境界における所有権再確認

`MusicPlayerRuntime.performFloorRetry()` は旧ハンドルの `await this.stopActive(...)` 後に所有権を再確認せず `startCommittedFloorPlayback()` を呼んでいた。待機中に取消・再出撃・次階層・手動曲送り・音楽OFF・タイトル帰還・新runが起きると、古い再試行が新しい要求へ干渉し得た。

#### 追加した所有権フェンス

`floorRetryOwnership(reservation, transitionId)` を追加し、既存の `floorNavigationReservationIsLive()` を再利用した上で次を確認する。

| 確認 | 実装 |
|---|---|
| runtimeがdisposeされていない | `this.disposed` |
| reservationが削除/取消されていない・同じインスタンス | `floorNavigationReservations.get(String(id)) !== reservation`、`reservation.cancelled` |
| lifecycleEpoch / runEpoch / transitionId / generationRequestId / フロア所有権 / 選択revision / source revision / cacheEpoch | `floorNavigationReservationIsLive(reservation)` |
| 明示的なtransitionId不一致 | 引数の`transitionId`と`reservation.transitionId` |
| 音楽OFF / Stop / pause | `settings.enabled || desiredEnabled`、`stopLatch`、`userPaused` |
| 未解放I/O | `releaseBlockedForRetry()` |
| 他の要求による新しい再生試行 | `this.pendingPlayback` |

`performFloorRetry()` は **`await stopActive()` の直後**にこのフェンスを再評価し、失効時は `REFUSED` を返して終了する。この時点で `setPlaybackDemand()`、新request ID、新期限、WAITING状態は一切発行しない。

#### 多層防御

- `startCommittedFloorPlayback(reservation, source)` は **`setPlaybackDemand()` の前に**同じフェンスを評価する。無効な予約では `false` を返し、現在のplaybackDemandを変更しない。
- `playCurrent()` は明示的な `floorNavigationReservationId` が渡されたにもかかわらず予約が存在しない場合、通常の手動再生へフォールスルーせず `false` を返す（`floor-owner-missing` 診断のみ）。予約IDを指定しない通常の手動再生経路は変更していない。
- 判定基盤は新設せず、既存の `floorNavigationReservationIsLive()` と既存の設定・停止・pause・pendingの所有権に委譲した。

### 15.4 P2-01: チャレンジ本番接続テストの改善

- `tests/v11-method2-music-prefetch.test.mjs` の M2-18 は、テスト自身が `proposeFloorTransition` / `prefetchFloorTransition` を手組みする形をやめ、**本番と同じ `beginChallengeMusicTransition()` → 生成境界 → `confirmChallengeMusicTransition()` → 本番starter/本番wait wrapper** を使う形に変更した。
- M2-18b で混合型（生成後にしか`floorKey`が確定しない）を追加。最終識別の関連付けが音源取得を再開始しないことを検証する。
- M2-21 は `main.js` の配線を検査し、`beginChallengeMusicPreparation()` が**両方の生成分岐より前**、`beginChallengeExplorationMusicWait()` が**生成後**、Phase C内で最終識別がcommitより前であることを検証する。cancel用listenerと`finally`は**別々に**検査し、どちらかを削除すると失敗する。`finally`が実際に所有する遷移ID（Phase Cフォールバック含む）と`restorePhase`/`runEpoch`を渡すことも固定する。
- `main.js` はDOM依存でNodeから直接importできないため、**main.js内のcatch/finallyの実行そのもの**は配線検査であり、実行時テストは本番接続関数・実adapter/実gate・実runtimeで検証する。この制約はPASSとして隠さず §15.10 に残す。
- `tests/music-floor-gate.test.mjs` のChallenge配線検査も新しい呼び出し順・シグネチャへ更新した。

**必須シナリオとの対応**:

| 必須シナリオ | テスト |
|---|---|
| 通常型ChallengeでPhase AがPhase Bより前 | M2-18（本番接続）、M2-21（配線） |
| 混合型でも同じ順序 | M2-18b、M2-21 |
| 音源取得が未完了でもワールド生成が進行 | M2-18（生成境界で`pending`のまま完了）、M2-18b |
| ワールド生成中に正式な再生試行なし | M2-18/18b（`pendingPlayback === null`、attempt-startなし） |
| 生成完了後に新試行と期限 | M2-18（`deadlineAt === now + 60s`） |
| 音楽準備完了まで探索開始しない | M2-22 |
| 標準BGMで続行 | M2-23（既存契約どおりBYPASSEDで開始） |
| 音楽OFFで不要な待機なし | M2-24 |
| 先行取得中の取消で所有権が残らない | M2-25（本番abort helper）、M2-29（ホスト位相復元）、M2-21（listener/finally配線） |
| ワールド生成失敗で先行取得解放 | M2-26（本番abort helperの後始末）+ M2-21（finally配線） |
| 保存失敗で既存復元契約維持 | M2-27（save-failure cancellation path。先行フロア所有権へ復帰） |
| 死亡後の同一フロア再生成で不要な音楽変更なし | M2-28（reuse分岐の配線）+ 既存 A-T13/T21 |

### 15.5 P2-02: 再試行の非同期境界テスト

新規 `tests/v11-floor-retry-ownership.test.mjs`。実 `MusicPlayerRuntime`・実 `MusicHostAdapter` を使用し、`stopActive()` を制御可能なPromiseで保留した状態で干渉を起こす。

| ID | 干渉 | 検証 |
|---|---|---|
| R-01 | 出撃取消（deferred floor cancel） | 古い再試行はREFUSED。新request ID・期限・demand・pending上書き・再生開始・WAITING復活なし |
| R-02 | 取消後の再出撃 | 同上。新しいrun/フロアの所有権を変更しない |
| R-03 | 次の階層移動 | 古い遷移IDの再試行は新フロアへ干渉しない |
| R-04 | 手動曲送り | 新しい選択・pendingを上書きしない |
| R-05 | 音楽OFF | 古い再試行で再びONにしない。再生しない |
| R-06 | タイトル画面への帰還 | 終端状態を復活させない |
| R-07 | 新しいrunへの移行 | 古いrunの予約を復活させない |
| R-08 | 予約消失時の `playCurrent()` | 通常再生へフォールスルーせず、request ID/demand/再生回数が不変 |
| R-09 | `startCommittedFloorPlayback()` の防御 | 無効予約で `setPlaybackDemand()` を発行しない |

各テストは、リリース後の停止処理完了後に次の不変条件を確認する: `playRequestSequence` 不変、`playbackDemand` 同一、`pendingPlayback` 非上書き、`committedFloorId/Key` 不変、選択曲不変、バックエンド再生URL不変、`lastHostOutcome` 不変、予約集合不変（新規予約を作らない）。

#### 修正前FAILの再現

修正前HEAD `136c1da` の実装に同じテストを適用:

```
R-01 〜 R-09: 9/9 FAIL
（例: R-08 は旧実装が true を返して通常再生を開始、R-09 は旧実装が demand を変更）
```

ログ: `work/dsr/review7/retry-ownership-before-fix.log`。

### 15.6 P3-01: 台帳・PR本文・仕様記録の整合

- 本節と §0・§12・§13 を第7回の最新状態へ更新した。PR本文も同内容へ更新する。
- 最新HEADとコード候補SHAを分離して記録する（本節の候補 `fe62ea5`、台帳HEADはdocsコミット）。
- 方法2の実装状況、DevTools恒久有効化、第7回対応結果、P1-02の撤回理由、チャレンジの正式仕様、回帰テスト結果、Runtime整合性、ビルド状況、実機確認状況、残件を記載する。
- 過去の検証記録（§5.5〜§5.7、§8、§14）は履歴として保持し、現在の仕様・候補と混同しないよう「変更前」「前候補」を明記した。新旧成果物（`e56950c` 成果物と本対応）を混同しない。

### 15.7 テスト変更の正当性

| テスト | 変更 | 理由 |
|---|---|---|
| M2-18 | 手組みのPhase A/Cから本番接続関数へ置換 | 旧テストは本番順序が誤っていても成功した（レビューP2-01の指摘）。本番と同じ関数・同じ順序を実行時に検証するため |
| M2-18b | 追加 | 混合型は生成後にしか`floorKey`が確定しない。暫定所有権→最終識別の関連付けを検証するため |
| M2-21 | 旧「wait内でprefetch」前提から、A→B→C・listener・`finally`の個別配線検査へ変更 | 仕様訂正後の正しい順序を固定するため。assertionの削除・緩和ではなく、より強い順序・後始末の検査へ置換。`finally`を削除すると失敗する |
| `music-floor-gate` A-T10/A-T16 のソース検査 | 新しいシグネチャ・順序へ更新 | 実装の仕様訂正に伴う期待値の更新。ゲートの動作assertionは変更なし |
| M2-22〜M2-29 | 追加 | §15.4の必須シナリオとセルフレビューP2（Phase B取消のホスト位相）を検証するため |
| R-01〜R-09 | 新規 | 非同期境界の所有権・取消・競合を検証するため |

テストを成功させる目的での期待値の緩和、assertionの削除、skip化は行っていない。skipは既存の2件（実IndexedDB/Playwright不在）のみ。

### 15.8 検証（候補 `fe62ea5`）

| 検証 | 結果 |
|---|---|
| 全JS `node --test tests/*.test.mjs` | **1460 tests / pass 1458 / fail 0 / skipped 2**（49.1s） |
| `tests/v11-method2-music-prefetch.test.mjs` | **33/33 PASS**（M2-01〜M2-29） |
| `tests/v11-floor-retry-ownership.test.mjs` | **9/9 PASS**（修正前 9/9 FAIL） |
| `tests/music-floor-gate.test.mjs` | **22/22 PASS** |
| `tests/v11-music-production-connection.test.mjs` | **42/42 PASS** |
| `tests/v11-developer-console.test.mjs` | **7/7 PASS**（DevTools恒久有効化を維持） |
| `tests/mme-managed-git-verification.test.mjs` | **6/6 PASS**（committed pinのGit照合） |
| `tests/runtime-distribution-audit.test.mjs` | **5/5 PASS**（staged buildId一致） |
| `npm run schema:check` | PASS（`errors: []`） |
| `node tools/validate-assets.mjs` | PASS（0 error / 0 warning） |
| `node tools/validate-audio-assets.mjs` | PASS（32 files / 50.94 MB） |
| `node tools/validate-tile-atlases.mjs` | PASS（`entries: 14` / `errors: []`） |
| `npm run runtime:check:source` | PASS（source `bc7b2a11…` / 979 files） |
| `npm run runtime:check` | PASS（managed `b346eacc…` / generation `24ea9764…` / `trackedFilesWritten: []`） |
| `npm run runtime:audit` | PASS（`errors: []`、staged `tauri-dist` / `tauri-dist-windows` は source `bc7b2a11…` に一致、frontend 982 files / 228,567,196 bytes） |
| Rust | **変更なし・再実行なし**。`src-tauri/` は `e56950c` から差分なし。前回証拠（`cargo test --lib` 120 passed / 統合 1 passed、DevTools feature確認済み）を再利用する |
| 新規Windows正式ビルド | **0回**（実施しない）。前回 `e56950c` 成果物は保持 |

#### Runtime識別子の区別

| 種類 | 値 | 備考 |
|---|---|---|
| source buildId | `bc7b2a1156c661f7746acd2e643ff7bf449184c6ed50fa922059d76334e350e7` | 979 files。`runtime-release.json` / `sw.js` / `src/runtime-release.generated.js` |
| managed buildId | `b346eacc50af3dbe46bef2861e27f11229364e0807d8c43de91136425ffe9da4` | managed catalog `catalog.json` を含む計算値。`tools/mme-g16/distribution.v1.json` のpinを同値へ更新 |
| managed generationId | `24ea9764608ce91f899f07cac0c4dc7a0fcdc20938601015896d352ed80ded7f` | `runtime:check` が実計算・`trackedFilesWritten: []` |
| 同梱MOD | 82 detected / 68 active + 14 restore-only / `1b9aac4d…`・`modSetHash 383f818d…` 不変 | 144World再生成なし |
| DevTools | `tauri` feature `devtools`、引数なし `open_developer_console`、desktop `Ctrl+Shift+I` | 今回変更なし。自動表示・CSP/IPC緩和なし |

source buildId と managed buildId は入力集合が異なる（managedはcatalogを含む）ため値が異なる。取り違えないよう両方を記録する。

### 15.9 独立セルフレビュー（最大3回）

| 回 | 判定 | 主な確認・指摘と対応 |
|---|---|---|
| 1 | **PASS WITH NOTES** | 別コンテキストの独立レビュー用サブエージェントに差分・テスト・本番配線をレビューさせた。**P0/P1なし。** P2-1: Phase B（生成中）の取消で`beginRun()`後の`hostPhase="transition"`が残る（今回新たに生じた窓）→ `restorePhase`/`runEpoch`で確立前の位相へ戻す修正を追加（M2-29）。P2-2: M2-26/27等のテスト名が本番cleanupを直接実行しているように読める→テスト名・記述を正確化し、M2-21でcancel listenerと`finally`を個別検査、M2-29追加。P3: 「never restarts」コメントの誤り、`null` floorの`0`変換、Phase Cフォールバック遷移のcleanup、settled attemptのretry edge、未使用export → コメント修正・`finiteFloor()`・`onOwner`での遷移ID更新を実施 |
| 2 | **PASS WITH NOTES** | 修正後の差分を再確認。**P0/P1なし。** 新規P2: M2-21がlistenerの`restorePhase`/`runEpoch`引数までは固定していなかった（listenerから引数を落としてもテストが緑）。→ listener関数本体をsliceして両引数をassertするよう修正。P3: 位相復元の説明が実装より強い（「未コミット」だけでなくabort後/取消・保存失敗後始末も含む）、`previousRunEpoch`が未使用 → 文言を実装に合わせ、未使用フィールドを削除 |
| 3 | **PASS** | listener引数の固定、説明文の整合、未使用フィールド削除を確認。**P0/P1なし。** 残存は `main.js` がDOM依存でNodeから直接importできず、catch/finallyの実行そのものは配線検査であること、managed Runtimeの第三者独立再計算が未実施であること、Stop/pause意図の実機確認（§15.10） |

レビュー重点: チャレンジの方法2完全適用、訂正後の探索開始仕様との一致、非同期境界の所有権、古い再試行のフェンシング、予約消失時の防御、保存・復元・取消契約、テストが本番挙動を検証していること、不要な変更・複雑化がないこと。レビュー担当は修正前HEADに対するR-01〜R-09の**9/9 FAIL**も独立に再確認した。

### 15.10 残件・未検証

1. **Windows実機**: チャレンジ通常型・混合型の待機画面→保存→探索開始、取消→元画面→再出撃、音楽OFF、手動曲送り、再試行。**今回の自動テスト成功は実機の音楽再生成功の代用にしない。**
2. **音楽問題の根本原因**: 依然未確定。実機の `[Yuソーカイ][music]` 診断ログで段階を特定する。**音楽問題が解決したと断定しない。**
3. **DevTools**: 正式EXEでの実表示、WebView2標準ショートカットとの二重表示、入力欄フォーカス時の挙動は未確認。自動テストは配線・判定のみ。
4. **新しいWindows正式ビルド**: 未実施。前回 `e56950c` の成果物（EXE/setup/manual）は実機比較・原因調査用に保持し、配布対象と混同しない。新ビルドは外部独立再レビュー結果とオーナー指示の後。
5. **managed Runtime**: `runtime:check` の実計算とGit照合で検証したが、managed catalogの第三者独立再計算は未実施。
6. **staging**: `tauri-dist` / `tauri-dist-windows` は生成物（未追跡）で、監査はディスク上のstaged treeを検証する。正式ビルド時は既存の `prepare-tauri-build` 手順で再生成する。
7. **マージ・タグ・正式リリース・Issueクローズ・Yuto Lab更新**: 未実施。
8. **main.jsの実行時テスト制約**: `main.js` はDOM依存のためNodeから直接importできず、`launchChallenge()` のcatch/finally実行そのものはソース配線検査で固定している。Phase A/C・取消・所有権・再試行は本番接続関数・実adapter/実gate/実runtimeで実行時検証するが、この制約をPASSとして隠さない。
9. **Stop/pause意図の復元**: Phase B取消でホスト位相は戻すが、新規runの`beginRun()`がStop/pauseを解除する挙動は通常出撃と共通の既存契約であり、Challenge固有の追加復元は行っていない。実機で取消後の音楽意図を確認する。
10. 既存の残件（AndroidビルドBLOCKED、実機UI、性能受け入れ済み事項）は §10・§11 のまま。今回変更していない。

## 16. 第8回外部独立レビュー対応（同一run内の遷移所有権・回帰テスト）— 2026-12-06

- レビュー対象: PR #6 / HEAD `6fee37b0515d094d66f763add616dc7066b6b02e`（判定 CHANGES REQUESTED、P0 0 / P1 0 / P2 2 / P3 0）
- 本対応のコード・テスト・Runtime候補: **`67e2808e7f6d4eec05e1d9917cb748b7f4fd5d04`**
- 前回レビュー対応候補（保持）: `fe62ea5a79c787152af9093cb5f85a9a2bf03a3e`
- 前回Windows正式ビルド候補（保持・比較用）: `e56950cab5683996e70074c2c8d89ca654cd73e6`
- 判定: **P2-01 / P2-02 対応済み。全自動検証 PASS、Windows正式ビルド成功（Integrity `ready`）、独立セルフレビュー3回で P0/P1/P2 なし**。実機プレイの受け入れ・マージ・タグ・公開は未実施。
- 本対応は既存設計を変更せず、遷移の解放と位相復元の所有権判定、およびその回帰テストに限定した。

### 16.1 P2-01 キャンセル時のホスト位相復元における所有権管理

#### 修正前の問題（`6fee37b`）

2か所が同じrun（`runEpoch`）だけを根拠にホスト位相を戻していた。

- `abortFloorTransition()` は `isRunCurrent(proposal.runEpoch)` のみで `hostPhase = proposal.returnPhase` を実行していた。同じrun内で新しい遷移Bが `currentProposalId` を持っていても、古いproposal Aの解放がBの遷移位相を `playing` へ戻す。
- `abortChallengeMusicTransition()` は解放が失敗（`false`）でも `runEpoch` 一致＋`hostPhase === "transition"` だけで `restorePhase` を適用していた。解放済み・不存在・commit済みの遷移でも位相を書き換える。
- `commitFloorTransition()` は `currentProposalId` を検証せず、置き換えられた古いproposalの遅延commitが新しい遷移のフロア・位相・bypassを公開し得た。

再現（修正前HEAD、`work/dsr/review8/pre-fix-r8-final2.log`）: R8系14本中 **10本 FAIL**（R8-02/03/04/05/07/09/10/11/13/14）。失敗はいずれも「古い解放・古いcommitが同一runの新しい遷移の `hostPhase` を `playing` に戻す／新しい遷移のフロアを公開する」。

#### 修正内容（所有権の判定順序）

`releaseFloorTransition(transitionId, { reason, generationRequestId })` を追加し、`abortFloorTransition()` は従来の boolean 契約（`true`/`false`）を維持したまま `.released` を返す互換ラッパーにした。

1. proposal の存在と状態（`PROPOSED` / `BYPASSED_PENDING_GENERATION`）を確認。
2. `generationRequestId` claim を検証（`Number.isSafeInteger(n) && n > 0` のみ有効。不正なclaimは「claimなし」）。proposal が別generationに引き継がれていれば **解放自体を拒否**（新しい所有者の予約を剥がさない）。
3. **mutation前**に `ownedHostPhase` を確定: `isRunCurrent(proposal.runEpoch) && currentProposalId === proposal.transitionId && hostPhase === "transition" && deferredFloor == null`。
   - `deferredFloor != null` は「遅延公開中のフロアが遷移位相を所有している」ことを表す。
   - `currentProposalId` の削除より前に判定する（削除後のID比較をしない）。
4. 自身の予約破棄・proposal削除・自身の `bypassReservation` 解放を実行（非所有でも自分のリソースは解放）。
5. `ownedHostPhase` のときだけ `hostPhase = normalizePhase(proposal.returnPhase || ...)`。非所有releaseは `currentProposalId` / `deferredFloor` / `committedFloor` / `bypassReservation` / `playbackDemand` / `pendingPlayback` / 先行取得 / 再生状態 / 標準BGM抑制を変更しない。

`abortChallengeMusicTransition()` は receipt を唯一の権威とし、`released !== true` は `false`、`ownedHostPhase !== true` は「解放のみ成功」として `true` を返す。`restorePhase` は「解放が位相を所有し、`receipt.runEpoch` が呼び出し元のrunと一致し、`isRunCurrent` が真で、解放後の `hostPhase` が依然 `transition`」の場合のみ適用する（proposal が意味のある `returnPhase` を持つ場合はそれを優先）。adapter が分類済みreleaseを持たない場合と receipt 形状が不正な場合は明示的に `TypeError`（黙って未解放にしない）。

`commitFloorTransition()` は入口で `currentProposalId === proposal.transitionId` を要求し、置き換えられたproposalの遅延commitを `CANCELLED`（`stale-transition`）として拒否する。duplicate commit は従来どおり `committedTransitions` で先に判定する。

`main.js` の generation cleanup はすべて自分の generation claim を渡す: `cancelActiveFloorGeneration`（`context.requestId`）、bind失敗・stale paint・generation失敗（`requestId`）、Mugen legacy/visit と同梱チェックポイント（`musicHandoff.generationRequestId`）、`cancelChallengeMusicWait`（`context.requestId`）、Challenge の待機失敗・不成立・AbortSignal listener・`finally`（`musicTransition.generationRequestId ?? context.requestId`）。

#### 呼び出し元の確認（P2-01 2.6）

| 呼び出し元 | 契約 |
|---|---|
| `launchChallenge()` AbortSignal listener | `restorePhase` / `runEpoch` / `generationRequestId` を渡す。listener→`finally` の順で二重に呼ばれても2回目は無状態変化 |
| `launchChallenge()` `finally` | 同上。commit済み遷移は `already-committed` の no-op |
| `cancelChallengeMusicWait()` | 直接release（claim付き）後に画面・位相を明示復元。二重解放安全 |
| Challenge 待機失敗・例外 | 待機失敗（`challenge-wait-error`）と不成立（`challenge-wait-not-ready`）でclaim付きrelease。外側catchがUIを復元 |
| 通常探索のキャンセル | `cancelActiveFloorGeneration()` が claim 付きrelease＋明示 `setPhase` |
| 階段移動のキャンセル | bind失敗・stale paint・generation失敗の各経路が claim 付きrelease＋明示 `setPhase` |
| ワールド生成失敗時の復元 | `restoreFloorGenerationState` 後に `musicHostAdapter.setPhase(...)` または `floorCommitted` で確定 |
| 新しいrunへの移行 | `beginRun()` が `proposals` / `currentProposalId` / `deferredFloor` を破棄。古いrunのreleaseは `isRunCurrent` で拒否 |

### 16.2 P2-02 同一run内の遷移競合に対する回帰テスト

`tests/v11-method2-music-prefetch.test.mjs` に R8-01〜R8-14 を追加（既存 M2-29 は変更せず維持）。実 `MusicHostAdapter` と実 `MusicPlayerRuntime` を使用し、所有権ロジックのモックやテスト内再実装は行っていない。スナップショットは `hostPhase` / `currentTransitionId` / `generationRequestId` / 現在のproposal（id・state・generation・bypassCandidate）/ `committedFloor(Id/Key)` / `deferredFloor` / `bypass` / `bypassReservation` / 標準BGM抑制 / `playRequestSequence` / `playbackDemand` / `pendingPlayback`（id・state）/ 選択曲 / backend呼び出し回数 / 予約一覧を比較する。

| ID | 内容 | 修正前 |
|---|---|---|
| R8-01 | 現在の遷移を正常に取り消すと元の位相へ復元（caller `restorePhase` 経路も含む） | pass（guard） |
| R8-02 | 同一runでA解放→B開始→A再解放でBの位相・予約・再生所有権が不変 | **FAIL** |
| R8-03 | 同一runに古いproposalが残存する状態で、その解放が現在のproposalの位相・bypass・状態を変更しない | **FAIL** |
| R8-04 | 存在しないtransitionId（`999999` / `null` / `{}`）の解放は状態を変更しない | **FAIL** |
| R8-05 | commit済み遷移の遅延finallyが新しい遷移へ干渉しない（`already-committed` を確認） | **FAIL** |
| R8-06 | 実 `AbortController` のlistenerと`finally`による二重解放が安全（2回目はpolicy publishもしない） | pass（guard） |
| R8-07 | 古い `generationRequestId` claim による復元・解放を拒否 | **FAIL** |
| R8-08 | title / result / 新しいrunの状態を古い解放が上書きしない | pass（guard） |
| R8-09 | 置き換えられた遷移の遅延commitが新しい遷移のフロア・位相・bypassを公開しない | **FAIL** |
| R8-10 | 直接releaseがgeneration claimを尊重し、不正claim（`""` / 非数値）は「claimなし」として解放する | **FAIL** |
| R8-11 | 遅延公開中のフロアが遷移位相を所有している間は、新proposalの解放が位相・deferred所有権・予約を変更しない | **FAIL** |
| R8-12 | `BYPASSED_PENDING_GENERATION` の解放が自身の予約・bypass予約だけを解放する | pass（guard） |
| R8-13 | `main.js` の全release呼び出しが遷移に束縛されたgeneration claimを渡す（10+4箇所を完全式で照合） | **FAIL** |
| R8-14 | 所有していない位相を解放が書き換えない（paused維持・proposal自身の復元優先） | **FAIL** |

#### 変異テスト（テストが実際の退行を検出できることの確認）

| 変異 | 検出 |
|---|---|
| `ownedHostPhase` から `deferredFloor == null` を削除 | R8-11 FAIL |
| `commitFloorTransition` の `currentProposalId` ガードを削除 | R8-09 FAIL |
| `abortChallengeMusicTransition` の `hostPhase === "transition"` 条件を削除 | R8-14 FAIL |
| ある呼び出し元の claim を `requestId + 1` に変更 | R8-13 FAIL |
| 不正claimをmismatch扱いに変更（`n > 0` を削除） | R8-10 FAIL |

#### 修正前の失敗証拠と失敗原因の区分

- 失敗はすべて**実装**（`6fee37b` の所有権不足）に起因する。旧仕様・テスト環境・フィクスチャ起因の失敗は無い。
- 修正前HEAD（`6fee37b`）のソースのみを退避して実行: **14本中 10 FAIL / 4 pass**（`work/dsr/review8/pre-fix-r8-final2.log`）。
- 修正後: **14/14 PASS**（`work/dsr/review8/r8-suite.log`）。既存 M2-29 / M2-21 は無変更で PASS。
- 4本（R8-01/06/08/12）は修正前から成立していた契約のguardであり、回帰検出器ではない。この区別を隠さない。

### 16.3 検証（候補 `67e2808`）

| 検証 | 結果 |
|---|---|
| `tests/v11-method2-music-prefetch.test.mjs` | **46/46 PASS**（M2-01〜M2-29 + R8-01〜R8-14） |
| R8系のみ | **14/14 PASS**（修正前 10 FAIL） |
| 対象回帰（method2 / floor-retry-ownership / production-connection / floor-gate / hardening / audio3 / challenge-save / host-scenarios / lifecycle / navigation / player / hardening2-7 / retry-failure / diagnostics / read-model / effects / meter / loudness / player-view） | **689 pass / fail 0 / skipped 1** |
| 全JS `node --test tests/*.test.mjs` | **1474 tests / pass 1472 / fail 0 / skipped 2**（43.1s） |
| `npm run schema:check` | PASS（`errors: []`） |
| `node tools/validate-assets.mjs` | PASS（0 error / 0 warning） |
| `node tools/validate-audio-assets.mjs` | PASS（32 files / 50.94 MB） |
| `node tools/validate-tile-atlases.mjs` | PASS（`entries: 14` / `errors: []`） |
| `npm run runtime:check:source` | PASS（source `c3f675e4…` / 979 files） |
| `npm run runtime:check` | PASS（managed `d774d8f8…` / generation `7ffacb3f…` / `trackedFilesWritten: []`） |
| `npm run runtime:audit` | PASS（`errors: []`、`tauri-dist` / `tauri-dist-windows` とも source `c3f675e4…`） |
| `npm run bundled-mods:audit` | PASS（82 entries / 68 active / restore-only 14 / `modSetHash 383f818d…` 不変 / `errors: []`） |
| Rust | **変更なし**（`git diff HEAD~1 -- src-tauri` 0行）。既存結果（`cargo test --lib` 120 passed、統合 1 passed）を再利用し、正式ビルド時に release コンパイルを確認 |
| DevTools | `src-tauri/Cargo.toml` の `devtools` feature と `tauri.conf.json` は変更なし。正式exeでも `Ctrl+Shift+I` の対象 |

#### Runtime識別子の区別

| 種類 | 値 | 備考 |
|---|---|---|
| source buildId | `c3f675e44e36dfd604db24521b07efc66a9536332347c696910e28417def3906` | 979 files。`build.json` の `runtimeBuildId` はこちら |
| managed buildId | `d774d8f8366c20179ab149ed45e3c3b134bde2978bc53e651dd6a867313a419f` | managed catalog を含む計算値。`distribution.v1.json` のpin |
| managed generationId | `7ffacb3fe189a5a09006f6f61f6c1733094e1b3e532744e5ae22538cd00f6b71` | `mme:prepare` が認証・生成 |
| 同梱MOD | index `1b9aac4df139c45fcaff8199ce1b5b303a283e86945f8cb23ca96857dbf6b4b6`、82 entries / 68 active + 14 restore-only、`modSetHash 383f818d…` | 144World再生成なし |

### 16.4 独立セルフレビュー（最大3回）

| 回 | 判定 | 主な確認・指摘と対応 |
|---|---|---|
| 1 | **PASS WITH NOTES**（P0/P1なし） | 担当を分けて所有権実装とテストを独立レビュー。P2-1 直接release呼び出しがgeneration claimを渡せない→`abortFloorTransition(id, reason, { generationRequestId })` と全呼び出し元の伝搬。P2-2 `classifyLegacyRelease` は重複した所有権基盤かつ到達不能→削除し分類済みreleaseを唯一の権威に。P2-3 commitにcurrent-proposal所有権が無い→ガード追加。P3: 不正claim（`""`/`false`）をclaimなしとして扱う、receipt形状検証、`already-committed` の区別 |
| 2 | **P0/P1/P2なし** | 追加修正後の全呼び出し元のclaim一致を追跡（通常探索・階段・Mugen・同梱・Challenge 4経路）。commitガードが正当なcommitを拒否しないこと、`deferredFloor` 条件が通常キャンセルを妨げないことを確認。テスト側P2: R8-13がtoken一致のみ→呼び出し箇所固定＋完全式照合、R8-09の`flushMicrotasks`暗黙依存→snapshotから非同期なprefetch状態を除外、proposal snapshotがidのみ→state/generation/bypassCandidateを追加。R8-14（位相ゲート）、R8-11（deferred予約）を追加 |
| 3 | **PASS**（P0/P1/P2なし） | 最終差分とRuntime seal（source/managedの一致、979ファイルの実ハッシュ再照合）を確認。契約 a–m の全項目が成立。P3のみ: `cancelFloorPlayback` 内のclaimなしrelease（commit済みで到達不能）、`releaseFloorTransition(null)` のreceipt cosmetic、R8-13の窓（`});` 境界へ変更済み）、分類済みrelease必須の明示契約（妥当） |

レビュー重点: runEpochだけで位相復元を判断する経路が残っていないか、同一runの新しい遷移を古い要求が上書きしないか、正常なキャンセルで復元できるか、二重解放が安全か、既存の予約・先行取得を壊さないか、新規テストが修正前の問題を検出できるか、方法2・チャレンジの確定済み仕様に回帰がないか、修正範囲が必要以上に広がっていないか。

### 16.5 Windows正式ビルド（本候補 `67e2808`）— 成功・Integrity `ready`

- ビルド場所: `C:\Users\youmi\ysa-build\67e2808`（Low を継承しない。`CARGO_TARGET_DIR=C:\Users\youmi\.cargo-target`）
- ビルドルートのラベル: ルート・親とも **None / unlabeled**（`tools/windows-integrity-probe.ps1`）。ビルド環境トークンは **Medium**
- 複製: 5.10 GB（`.git`・ソース・`node_modules`・`distribution`・`assets`・`mods` を含む）。`dist`・`tauri-dist*`・`tauri-resources`・`work`・`src-tauri/target` は除外し、ビルドが再生成
- 候補状態: `git HEAD = 67e2808…`、追跡ファイル変更なし、未追跡（無視対象外）なし。`Assert-Candidate` PASS
- Preflight: `-WindowsOnly -Preflight -CandidateSha 67e2808…` → PASS（成果物ディレクトリ未作成のため Integrity は `unverified`。publish時の判定は本ビルドで `ready`）
- 本ビルド: `-WindowsOnly -CandidateSha 67e2808…` → **成功（exit 0）**、所要 **12分11秒**（`build.json`: 12:06:50Z→12:18:53Z、12分02.8秒）
- Integrity: **`ready`**（`distribution_allowed=True`、成果物/親ディレクトリとも mandatory label なし、MOTW なし、Low 継承なし）
- `build.json`: `candidateSha 67e2808…` / `version 1.1.0` / `runtimeBuildId c3f675e4…`（source）/ `bundledIndexSha256 1b9aac4d…`

| 成果物 | bytes | SHA-256 |
|---|---:|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | 415,105,024 | `0f7f7d1914bcfa2c91818e842cbe8e5e43ded9138e609e923ad3ab72fa236107` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | 403,252,989 | `cf5fd589fd04652893286deaa95a0d7e25a65a6163e9df269b8434de751eb3e1` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（再生成） | 4,538,188 | `cf9d2ca2e0c638d87774ebeb96af161f94e18d419cd9d642e111db7a077536d8` |
| `build.json` | 3,839 | `402137bccd7292d94b29da648ed241031defbf629ee0355ed7dab92c55210537` |

- 絶対パス: `C:\Users\youmi\ysa-build\67e2808\dist\frp\v1.1.0\67e2808e7f6d4eec05e1d9917cb748b7f4fd5d04\windows\`
- `SHA256SUMS.txt` を上記4ファイルで作成し、全件一致を再検証。manual は再生成したが内容は前回と同一ハッシュ（ガイド原稿に変更がないことの確認）
- 実機確認用コピー: `C:\Users\youmi\OneDrive\デスクトップ\Yu-Sokai-Action-v1.1.0-67e2808-windows-x64.exe`（SHA-256 一致 `0f7f7d19…`、unlabeled、MOTW なし）
- 旧成果物 `e56950c` のワークスペースとデスクトップEXEは比較用に**保持**（混同しない）
- 起動スモーク（`tools/windows-launch-smoke.ps1 -ProfileMode Isolated`、分離WebView2 UDF）: **S0 PASS / S1 PASS / S2 PASS / S5 PASS / S3・S4 UNVERIFIED**（`SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED`）。startup.log の該当セッションで `process=medium image_label=none data_write=writable webview_write=writable log_write=writable` を確認。実機プレイ・タイトル操作・DevTools表示は未確認

### 16.6 ストレージ整理

開始時 C: 空き **82.73 GB**。ビルドに必要な容量（ワークスペース複製 5.10 GB、成果物 0.82 GB、staging・ビルド生成物）を確保できたため、**削除は実施していない**。ビルド後 73.13 GB。

| 対象 | 判断 |
|---|---|
| 前回 `e56950c` のワークスペース・デスクトップEXE・`artifacts/eb14bff` | **保持**（実機比較用） |
| `.cargo-target/release`、managed Runtime（現行 `7ffacb3f…`・前回 `24ea9764…`）、`work/browser-bundled-runtime` | **保持**（ビルド高速化） |
| 同梱MOD・144World・セーブデータ・ユーザーデータ・ソース・開発環境 | **保持** |
| 旧managed Runtime世代の削除 | 今回は空き容量が足りているため**未実施**（必要な場合のみ次回整理） |

### 16.7 実機確認手順（オーナー）

優先順:

1. `Yu-Sokai-Action-v1.1.0-67e2808-windows-x64.exe` が正常に起動する（ラベルのない場所から）。
2. `Ctrl + Shift + I` で開発者コンソールが開く。
3. MME が正常に読み込まれている（MOD管理でエラーが無い）。
4. 音楽プレイヤーで音楽を有効化する。
5. 通常探索で階段移動を繰り返す（連続・取消→再入場を含む）。
6. MME で階段移動を繰り返す。
7. 音楽の読み込み失敗や永続的な待機が発生しないか確認する。
8. 再試行・出撃取り消し・再入場を確認する。
9. チャレンジモードでも音楽準備後に探索開始することを確認する（通常型・混合型）。
10. 手動曲送りと音楽OFFが正常に機能することを確認する。

不具合時の診断（DevTools・正式版で有効）:

```javascript
__YU_SOKAI_DIAGNOSTICS__.musicFloor()
```

```javascript
__YU_SOKAI_DIAGNOSTICS__.musicFloorFirstFailures()
```

コピー用:

```javascript
copy(JSON.stringify(__YU_SOKAI_DIAGNOSTICS__.musicFloor(), null, 2))
```

`copy()` は WebView2 の DevTools コンソールで利用できる想定だが、**正式exeの実DevTools環境では未確認**（コンソール自体の実表示が未確認のため）。未確認の項目は UNVERIFIED と記録する。

### 16.8 残件・未検証

1. **Windows実機**: 起動・タイトル操作・DevTools表示・音楽の実再生・階段/Challenge/MME/ムゲン/BlockDim・取消/再入場・再試行・音楽OFF・手動曲送り。**自動テストとスモークの成功は実機の音楽再生成功の代用にしない。**
2. **音楽読み込み問題**: 根本原因は未確定。実機の `[Yuソーカイ][music]` 診断で段階を特定する。**実機再現確認が完了するまで完全解決を宣言しない。**
3. **DevTools**: 正式exeでの実表示、WebView2標準ショートカットとの二重表示、入力欄フォーカス時の挙動、`copy()` の可用性は未確認。
4. **main.jsの実行時テスト制約**: DOM依存のため、`launchChallenge()` のlistener/finally実行そのものはソース配線検査（R8-13）で固定している。所有権・解放・二重解放は本番接続関数と実adapter/実runtimeで実行時検証するが、この制約をPASSとして隠さない。
5. **managed Runtime**: `runtime:check` の実計算とGit照合で検証したが、managed catalogの第三者独立再計算は未実施。
6. **staging**: `tauri-dist` / `tauri-dist-windows` は生成物（未追跡）。正式ビルドでは `prepare-tauri-build` が再生成した。
7. **マージ・タグ・正式リリース・Issueクローズ・Yuto Lab更新**: 未実施（オーナー判断待ち）。
8. **P3（未対応・非ブロッキング）**: `cancelFloorPlayback` 内のclaimなしrelease（commit済み遷移で到達不能）、`releaseFloorTransition(null)` のreceipt cosmetic、`enterMusicUI` 中の遷移解放（generation画面からは到達不能）、`publishPolicy` の無条件呼び出し（旧コードと同じ）。

## 17. Windows実機診断に基づく最終安定化候補（2026-12-06の再現）

**修正候補・次回のオーナー実機確認用。** ソースで再現した欠陥は修正したが、元の WebView2 実機が同じ失効分岐を通ったか、実機で初回失敗が解消したかは **UNVERIFIED**。失敗した前候補 `67e2808e7f6d4eec05e1d9917cb748b7f4fd5d04` は比較用に保持し、マージ・タグ・正式公開は行わない。

### 17.1 実機原本と事実

- オーナーのテキスト原本5件（正常・初回失敗・再試行直後・約77秒後・取消直後/再入場）を確認。スクリーンショットは未確認。原本・個人音源パス・共有名・URLは収録しない。
- Challenge・run 4・3F・同一 candidate、asset-protocol。遷移11/生成12/再生13：先行取得成功、試行開始から約390msで `backend-play-start`、約2118msで `media-start`、その2ms後 `gate failed / waiting`、`commit`・`attempt-failed`・`attempt-timeout` はなし（seq 168–176）。再試行は `stale-floor-owner` で拒否。2回の保存で `totalRecorded=178` のまま（seq 177–178）。
- 取消後の遷移12/生成13/再生14：同じ曲・同じ3Fで `media-start` 約8.7ms、`commit` 約9.2ms。直前の2Fでは `media-start` 約3304msでもコミットした。遅延そのもの、音源破損、60秒タイムアウト、CSP単独を今回の必要条件とは扱わない。
- MME Hybrid・BlockDim等でもオーナー報告あり。詳細な追跡は原本のChallenge事例が中心。初回/再入場の時間差はソースレベルで `backend.play` と正規化準備前後を分離し、キャッシュ/SMBなど実機内訳は未確定。重複 `prefetch-requested` は同じ予約の `pending`/`ready` などの再参照で、当該3Fの各遷移にはランタイムの `source-prefetch-start` が1回ずつ。期限・キャッシュ戦略は変更しない。

### 17.2 再現した不具合と修正

| 系統 | コードで確定した機序・対応 |
|---|---|
| 初回 `media-start` 後の消失 | キャッシュ済み正規化の音源情報再検証が、同じ試行の再生中に自分の `sourceRevision` と `cacheEpoch` を更新できる。以前は予約が古い値のままなので、`backend.play()` が返った後に自分を失効させ、通常の再生エラーを経由せず終了した。予約・試行/ハンドル・選択・遷移を照合し、**その試行自身の成功したカタログCAS**に限って予約とソースリースを同期。`backend.play()` より前の取得失敗でも、検証不明のゲインは0 dB。無関係なカタログ更新・新しい遷移・削除・手動選択は従来どおり防御する。 |
| 再試行・WAITING | 初回の `WAITING` 受領票を最終失敗理由へ転用していた。進行中の自分の試行/復帰だけを待機として扱い、拒否結果を保持。外部の音源版変更（先行取得後、再生中、コミット後）では旧音源を採用せず、同じ有効な遷移・同じ曲が確認できるときだけ音源を再取得する。新しい再生要求ID・期限を発行し、再生成は行わない。古い取消済み遷移、予約/選択の不一致、別の再生、停止等は引き続き拒否。ジェスチャー内の同期再入も同一再試行に合流させる。 |
| CSP | 本番コードで asset URL への Fetch を行うのは、直接・フォールバック両方のラウドネス解析（`decodeAudioSource`）。先行取得はソース記述子、通常再生・時間取得は `<audio>` / `media-src`、音源ID再検証はネイティブのメタデータ取得。`connect-src` に **`http://asset.localhost` のみ**追加し、ユーザーが承認したフォルダのスコープ・許可・ネイティブの優先経路を維持。Windows Edgeの分離HTTPフィクスチャで、修正前は `connect-src` 拒否、修正後は1秒WAVの解析に成功、欠損は取得先で分類され、他オリジンは依然遮断。UNC形状のURLを使ったが、実SMB・ネイティブasset/WebView2での読取りは未検証。 |
| 診断 | スキーマv2。ゲーム階層、外/内階層、生成/遷移/ゲート/再生の各ID、コミット済みフロアIDを分離し、欠損を他のIDで補わない。再生ハンドル評価・所有権拒否の条件と安全な期待値/実値・正規化/ネイティブ照合・コミット・試行終了を記録。firstFailureは所有者と遷移/試行を区別し、正常な取消は別分類。Consoleは1イベント1出力、構造化ログは既知の分類/内部IDを許可し、自由文を保存しない。 |

**因果の限界：** カタログCASの競合で Windows ログと同じ `media-start → commitなし` が再現する。直前の約390msは任意のネイティブ照合経路と整合するが、旧ログに正規化ON/OFF・音源版・拒否条件がない。同じ曲の再入場が成功するのは、先行試行のメタデータ更新が済み再検証からの変更が生じない場合に説明できる。手動曲送りは同じフロア予約の照合を通らず、複数探索モードは同じ予約/再生経路を共有する。一方、実機個別の AudioContext、バックグラウンド更新、早期メディア終了等は旧ログから確定しない。CSPの再現は別の修正根拠で、今回の初回失敗の因果を証明しない。

### 17.3 回帰・検証・ビルド

- W11：メタデータ永続化とメディア開始の両順序、任意のネイティブstat失敗、外部キャッシュ更新の3境界、同じ生成済みフロアでの新規再試行、同期再入、古いハンドルの非採用。実 Audio3 / Adapter とメモリリポジトリに待ちを挿入した再現であり、実 WebView2 のテストとは区別する。ゲートの7本中5本は修正前に失敗、2本は維持契約。方法2・R8・Challenge接続/保存等は既存回帰も実施。
- 独立セルフレビューは3回。第1回：コミット前後の外部版変更による再試行拒否、遅延リース照合、同期再入を検出し修正。第2回（`cca530d`）：同じトランザクションを先にカタログ読み取りが公開する競合と、再試行時のログの要求/試行IDの誤対応を検出し修正。第3回（`7181a9d`）：無関係な別曲更新で全体リビジョンだけ先行する場合と、保存後・所有権確定直前に同じ音源メタデータの結果が未到着だと標準BGMへ迂回する場合を再現。最新 `9d8bb17` では古いカタログ全体を公開せず当該曲の正確な書込み結果だけを照合し、保存後は同じハンドルに紐づく更新競合に限って既存ストレージ予算内で結果を待ち、最終化時に所有者を再確認する。第3回指摘後の修正は追加回帰で検証（独立レビューの回数を増やしていない）。`cca530d` / `7181a9d` のビルドは完了前に中止し、配布しない。

#### 検証済みの項目

| 項目 | 結果 |
|---|---|
| 修正前の回帰 | 実機比較コード `67e2808` に初回W11の6本を置くと6 FAIL（実装不具合）。`cca530d` で同じリビジョンの読み取り先行ケースがFAIL、`7181a9d` で新しいリビジョンおよび保存後競合の2本がFAIL。CSPの厳密ディレクティブ検査も修正前はFAIL。 |
| 全JavaScript（`9d8bb17`） | `node --test --test-concurrency=2 tests/*.test.mjs`：1497件、1495 PASS / 0 FAIL / 既存skip 2。W11は9/9。中間候補の全件検査では旧ステージのRuntime ID不一致（環境）と、既存5msタイマーが並列負荷下で一度タイムアウト（単独PASS）。正式ステージ再生成、並列度を抑えた全件再実行を行い、assertionやskipは変更していない。 |
| Rust | `cargo test --lib` 120/120・`--test windows_embedded_assets` 1/1（組み込み部のバイト一致）。`custom-protocol` 付きでの初回呼出しは当該Cargo featureがないため設定エラー。標準機能の統合テストで再実行。Rustソースは変更なし。 |
| スキーマ・アセット | スキーマ整合 PASS、画像等の検証 0 error / 0 warning、音声32件、タイルアトラス14件でエラーなし。Windows Integrityの回帰112 assertions PASS。 |
| Runtimeソース | `b91580d6858090a48c6e20de51d77e20f5f0230bab6d7bbf8d3947ee0c4428fc`（979 files）。 |
| 管理済み Runtime | `ddc7b979c84511039dad52cd191b20265ba6d2641c6372af4c868c2cf9849487`、generation `141258f9984da9af69020c9e83a13f486c79c048a6e9b0b3e4ba70afbe53d841`。認証済み既存144Worldを使用、`trackedFilesWritten: []`。 |
| 配布監査と同梱MOD | `runtime:audit` / `bundled-mods:audit` エラーなし。82 entries / 68 active + 14 restore-only、`modSetHash 383f818d…` 不変。 |

#### Windows正式候補と成果物

- 固定SHA `9d8bb17dc3ab6be944709b4a735da69442591b01` のクリーンな複製から `build-all.ps1 -WindowsOnly -CandidateSha` を実行。Preflight PASS、`tauri build --ci` 成功（約15分20秒、2026-12-07 07:26–07:41 JST）。Windows Integrity は **`ready` / distribution_allowed=True**、Medium、EXE/セットアップともラベルなし・MOTWなし。配布前の起動・音楽受け入れとは別の判定。
- 配置: `%USERPROFILE%\ysa-build\9d8bb17\dist\frp\v1.1.0\9d8bb17dc3ab6be944709b4a735da69442591b01\windows\`。実機確認用 `Yu-Sokai-Action-v1.1.0-9d8bb17-windows-x64.exe` は Windows のデスクトップへ配置・SHA-256一致。`67e2808` は比較用に保持。ストレージは開始前に確認し、セーブ、ユーザー音源、旧比較成果物、Runtime、Cargoキャッシュの削除なし。
- 起動スモーク（分離WebView2プロファイル）：S0/S1/S2/S5 **PASS**、S3（フロントエンド）/S4（タイトル操作）**UNVERIFIED**。WebView2 158の所有プロセスと製品ウィンドウ、Medium、書き込み検査を確認。正式版DevToolsのfeatureと呼び出しは維持。ショートカットの実操作および実音源/実ゲーム進行は未確認。

| 成果物 | SHA-256 |
|---|---|
| `Yu-Sokai-Action-v1.1.0-windows-x64.exe` | `740cde7a9da570c32d60dd7b01702da35529dc3af441c68679dd9f614004d8d0` |
| `Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe` | `a6709699bf74750190e71349093c9c1509b30d40a6cd96f46fddae61766591eb` |
| `Yu-Sokai-Action-v1.1.0-manual.zip`（再生成） | `cf9d2ca2e0c638d87774ebeb96af161f94e18d419cd9d642e111db7a077536d8` |
| `build.json` | `8ec2b19c55b7cda74ec99a17710005d5f908772c23ed58268bd12341114fd111` |

### 17.4 オーナー向け最小確認手順

1. デスクトップの短縮SHA付き候補を起動し、従来のライブラリ/正規化設定のまま **Challenge で数回階層移動**。次に MME Hybrid、BlockDim、通常探索を各1回。音楽の準備後に探索が開始するか確認する。
2. 初回失敗時だけ「再試行」を1回押し、開始・完了または明示的な失敗/拒否を確認。その後「出撃を取り消す」→同じ階段に再入場。可能なら同一手順をローカル音源で一度比較。手動曲送り・音楽OFFは各1回でよい。
3. 異常時は `Ctrl+Shift+I` の Console で `copy(JSON.stringify(__YU_SOKAI_DIAGNOSTICS__.musicFloorCapture(), null, 2))` を実行する。できれば再試行前と直後の2件を共有する（`copy` 未サポートなら `JSON.stringify(...)` を表示してコピー）。`buildId`（Runtime Build ID）、遷移/再生ID、`post-play-owner-rejected` / `pre-commit-owner-rejected`、`attempt-settled` を照合する。既存の `musicFloor()` / `musicFloorFirstFailures()` / `musicFloorStats()` も利用可。
4. WebView2ネイティブConsoleのエラーを共有するときは、UNC・絶対パス・共有名・ユーザー名・トークン・完全URLを**置換ではなく削除**。正規化ON/OFF、ローカル/共有、初回/再入場、CSP違反の有無だけ添える。

v1.2以降の候補：UNCのコールド/ウォーム計測、実WebView2の音源ハーネス、キャッシュ/解析基盤の独立最適化。v1.1条件として実機受け入れ・外部独立レビューは残る。
