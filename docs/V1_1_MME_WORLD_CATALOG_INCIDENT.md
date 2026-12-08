# v1.1.0 MME ワールドカタログ欠落インシデント（84/144）

- 区分: P1
- 状態: **修正済み（v1.1.1、Windows実機確認待ち）**。調査記録（§1〜§13）は当時のまま保持し、修正内容と検証結果は §14 に追記した
- 対象: Yuソーカイアクション v1.1.0 → v1.1.1（Windows / Android 共通のカタログ）
- 調査日: 2026-12-08 / 修正日: 2026-12-08
- 調査HEAD: `b00f297`（`feat/v1.1-dsr`、作業ツリーはクリーン）
- 修正記録: [V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md)
- 対象タグ: `v1.1.0` = `3aaab10`（Merge PR #6）、`v1.0.0` = `0f8553e`
- 関連Issue: #7（本インシデント）／#2（Tauri配布版のMME未同梱と同梱MOD不足、CLOSED）
- 関連報告: [reports/v1.1-dsr/A-mme-distribution.md](../reports/v1.1-dsr/A-mme-distribution.md)
- 正本仕様: [tools/mme-g16/distribution.v1.json](../tools/mme-g16/distribution.v1.json)、[V1_1_MASTER_PLAN.md](./V1_1_MASTER_PLAN.md)、[MEGA_MEGA_EXPANSION_AUTHORING_CONTRACT_V1.md](./MEGA_MEGA_EXPANSION_AUTHORING_CONTRACT_V1.md)

## 0. 結論（要約）

MMEワールド一覧の件数は、MODの検出・有効化・依存解決の結果ではなく、**フロントエンドに同梱された配布カタログ `src/mme-distribution.generated.json` の行数そのもの**である。このファイルは **T01〜T14 の14カテゴリ×6 = 84行しか持たない**（`packageVersions` も `mega-mega-expansion-t01`〜`t14` と `mme-g14-w06-coast-v2` の15件のみ）。したがってUIは84/84を表示し、T15以降のワールドは「存在しない行」なので一覧にも出撃判定にも現れない。

正本 `tools/mme-g16/distribution.v1.json` は v1.0.0 の時点から **144 World**（T01〜T24 × 6）と認証済みカタログ SHA-256 `be51e19…`（322,022,288 bytes）を宣言しており、`distribution/mme/archives/catalog.json.gz` を展開すると実際に144 World・依存履歴291件・27パッケージが揃っている。欠落は **60 World（T15〜T24 × 6）** で、`mme-14-06`（T14 極端地形の6件目）で一覧が尽きる。

原因は「ワールド定義の破損」ではなく、**T01〜T14のみで生成された古いステージ済みカタログが、唯一のフロントエンド入力として残り続け、リリース工程がそれを毎回そのまま封印（seal）していること**である。Windows と Android は `tools/prepare-tauri-build.mjs` → `writeRuntimeRelease()` という同一経路で `src/` の内容から `runtimeBuildId` を再計算するため、同じ84件になる。

決定的な証拠として、同一ツリーでカタログ入力だけを認証済み原本（144 World）に差し替えると、封印される build ID は `ddc7b979…`（＝`distribution.v1.json` が要求する `runtimeBuildId`）に一致する。すなわち **出荷物との差分はカタログファイル1点のみ**である。

### 0.1 修正の要約（v1.1.1、2026-12-08）

| 項目 | 修正前 | 修正後 |
|---|---|---|
| 配布カタログ | 84 World / 14 カテゴリ / 15 パッケージ / 102,927,176 bytes / `70476aa7…` | **144 World / 24 カテゴリ / 27 パッケージ / 322,022,288 bytes / `be51e198…`** |
| カタログの出所 | 追跡された古い生成物（v1.0.0 から未更新） | 認証済み gzip 原本からビルド時に展開（追跡しない） |
| 封印（`writeRuntimeRelease`） | `src/` の現物から build ID を再計算するだけ（自己整合） | 宣言 SHA・World ID 集合・カテゴリ・パッケージ・gzip 原本を照合し、不一致なら**封印しない** |
| 封印 build ID | `b91580d6…` | `ddc7b979…`（正本の宣言値と一致） |
| 監査（`auditRuntimeDistribution`） | 完全性チェックなし | `mmeCatalogCompleteness` を追加。FAIL ならビルド不可 |
| 再発防止 | なし | 13 件の新しい回帰テスト＋診断 12 項目 |

修正対象と検証の全体は §14 と [V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md) に記録した。

## 1. 影響

- 全144 Worldのうち **60 World（10カテゴリ全体）が出撃不能**。カテゴリ選択UIにも現れない。
- 該当MOD（`mega-mega-expansion-t15`〜`t24`）は同梱・有効・依存解決済みで、内部に各6件の `worldGeography` リソースも存在する。つまり**容量を消費したまま機能しない**。
- 保存データ・MOD設定の破壊はない。カタログに存在しないIDは参照もできないため、既存セーブの解釈は変わらない。
- プロモーション素材では「天候・環境現象」以降のカテゴリが撮影できない。
- v1.0.0 も同一カタログ（同一SHA）を封印しているため、**v1.1.0 で新規に壊れた回帰ではなく、v1.0.0 から継続する潜在欠陥**。v1.1.0 で T15〜T24 のMODを同梱したことにより、初めて「MODは有効だがワールドが無い」形で可視化された。

## 2. 期待仕様（S0）の裏付け

144 は単一の出所ではなく、独立した4系統で一致する。

| 出所 | 内容 | 場所 |
|---|---|---|
| 管理配布の正本設定 | `"worlds": 144`、`logicalWorldIds` に `mme-01-01`〜`mme-24-06` の144件、`catalogSha256: be51e198…` | [distribution.v1.json:7-155](../tools/mme-g16/distribution.v1.json#L7-L155) |
| 認証済み配布カタログ | gzip原本 `catalog.json.gz` を展開すると 144 World / `packageVersions` 27 / 依存履歴 291件 / SHA-256 `be51e198…` | [manifest.json:326-334](../distribution/mme/manifest.json#L326-L334) |
| R0候補カタログ（生成物） | 144 World、T01〜T24 各6件、各Worldに `categoryNameJa`・名称・`worldGeographyRef` | [mme-release-candidates.generated.json](../src/mme-release-candidates.generated.json) |
| 設計文書 | 「A0 catalog remains 144 `PLANNED` rows」 | [MEGA_MEGA_EXPANSION_AUTHORING_CONTRACT_V1.md:31](./MEGA_MEGA_EXPANSION_AUTHORING_CONTRACT_V1.md#L31) |

カテゴリ別の期待件数は全24カテゴリで各6件（累積: T01=1-6 … T14=79-84, T15=85-90 … T24=139-144）。**84 は T14 の末尾と一致する。**

なお `src/mme-distribution.generated.json` を期待値の根拠には使用していない（本インシデントの壊れた対象そのもの）。上記4系統はいずれも同ファイルに依存しない。

## 3. 処理段階別の調査結果（S0〜S9）

| 段階 | 対象 | 期待 | 実測 | 判定 | 根拠 |
|---|---|---|---|---|---|
| S0 | 正規仕様・期待ワールド一覧 | 144 | 144 | PASS | `distribution.v1.json` 144 ID、認証済みカタログ144 World、R0候補144 |
| S1 | リポジトリ内のMOD・ワールド元データ | MME 28パッケージ、T01〜T24 各6 World | 28パッケージ／各6 Worldの `worldGeography` | PASS | `distribution/mme/manifest.json` 32ファイル、`authoring/mme/content/t01〜t24`、パッケージ内 `resourceSummary.worldGeography` 実測 |
| S2 | ビルド前のMOD収集・生成 | 82レコード（68 active + 14 restore-only） | 82 / 68 / 14（MME 28は全active） | PASS | `assets/bundled-mods-index.json`、`restore-bundled-packages.mjs`、APKビルドログ14行目 |
| **S2/S3** | **配布カタログのステージング（`src/mme-distribution.generated.json`）** | **144 World / 27パッケージ** | **84 World / 15パッケージ** | **FAIL（最初の差異）** | 本ファイルのみがUI入力。`packageVersions` が `t01..t14` + `mme-g14-w06-coast-v2` |
| S3 | フロントエンドのビルド成果物 | 認証済みカタログ（`be51e198…`） | `70476aa7…` / 102,927,176 bytes | FAIL | `tauri-dist/src/mme-distribution.generated.json` は src と同一SHA |
| S4 | Windows・Androidへのリソース同梱 | 同一カタログ、同一 build ID | 両方 `b91580d6…` | FAIL（同一の不完全データを同梱） | `windows/build.json:8`、APKビルドログ104行 |
| S5 | 実行時のMOD検出・読み込み | 82検出／失敗0 | 82（同梱index）、MME 28 | PASS | APK `assets/bundled-mods/index.json` sha `1b9aac4d…`（Windowsと一致)、T01〜T24のディレクトリ存在 |
| S6 | MODの有効化・依存関係解決 | 68 active、依存エラー0 | 68 active（restore-only 14は待避） | PASS | `auditBundledDistribution` の `dependencyErrors: 0`、`modSetHash 383f818d…` |
| S7 | ワールドカタログへの登録 | 144行 | 84行（`authoringCatalog.worlds` を1:1で写像） | FAIL | [mme-distribution-catalog.js:10-26](../src/mme-distribution-catalog.js#L10-L26)、[mme-catalog.js:184-205](../src/mme-catalog.js#L184-L205) |
| S8 | フィルタリング・出撃可能判定 | 144（全件解決可能） | 84（全件 `canTry`） | FAIL（上流欠落の写像） | [mme-entry-ui.js:16-22](../src/mme-entry-ui.js#L16-L22)、`attemptable = displayedRows.filter(canTry).length` |
| S9 | UI一覧表示・件数表示 | 144 | 84 / 84、出撃可能84 | FAIL（上流欠落の写像） | [mme-entry-ui.js:161-164](../src/mme-entry-ui.js#L161-L164)、[ja-mme-entry.js:48](../src/localization/ja-mme-entry.js#L48) |

**最初に欠落が発生する段階は S2/S3（配布カタログのステージング）**。S7以降はすべてその写像であり、実行時エラー・除外・重複・フィルタ不備は観測されていない。

### 3.1 MOD・ワールドの実測値

| 項目 | 実測 |
|---|---|
| 同梱MODレコード | 82（`assets/bundled-mods-index.json`、sha `1b9aac4df139c45fcaff8199ce1b5b303a283e86945f8cb23ca96857dbf6b4b6`） |
| active / restore-only / 除外 | 68 / 14 / 0 |
| MME active パッケージ | 28（core 1 + t01〜t24 24 + g14-w06 1 + g20-w04 1 + g20-w06 1） |
| MOD読み込み失敗 | 0（`inspectYuActionMod3` 全数成功、quarantine 0） |
| ワールドカタログ行数 | 84 |
| 一意な `logicalWorldId` | 84（重複0） |
| 期待に対する余剰ID | 0 |
| 欠落ID | 60（T15〜T24） |
| カタログ `packageVersions` | 15（`t01`〜`t14` + `mme-g14-w06-coast-v2`） |
| 認証済みカタログ `packageVersions` | 27 |

## 4. 84 という数値の由来（重点）

84 = 14カテゴリ × 6 World。偶然の一致ではない根拠は次の通り。

1. 84行の最後は `mme-14-06`（`profile.category = {id:"T14", nameJa:"極端地形"}`）で、**カテゴリ末尾でちょうど切れている**。途中で中断した形跡（同一カテゴリ内の部分欠落）はない。
2. `packageVersions` が `mega-mega-expansion-t01`〜`t14` と `mme-g14-w06-coast-v2` のみ。T15〜T24 は1件も現れない。
3. 逆に余剰・重複・並び順の乱れは0。**14カテゴリの完全なコレクションを1回生成した結果**と整合する。
4. `collection-build.mjs` は `catalog.json` を「ロックに列挙されたカテゴリのモデル行」から組み立てる（[collection-build.mjs:145-159](../tools/mega-mega-expansion/collection-build.mjs#L145-L159)）。生成器側に14件上限や打ち切りは存在せず、ロックは最大24カテゴリ（`T01`〜`T24`）を受理する（同 56-60行）。**処理限界ではなく入力（カテゴリ集合）が14件だった**ことを意味する。
5. 同ファイルは `--stage-product-catalog` を明示的に付けたときだけ `src/` へ書き出される（同 219行）。自動では再生成されない。

### 4.1 なぜ「古いカタログ」が残り続けたか

- `src/mme-distribution.generated.json` は **v1.0.0 の初期コミット `0f8553e` から一度も変更されていない**（`git log -- src/mme-distribution.generated.json` は当該1件のみ）。そのため v1.0.0 と v1.1.0 の封印build IDは異なるが、カタログSHAは同一 `70476aa7…`。
- `collection-build.mjs` の `toolchainInputs()` は、このファイルを **コレクションロックの入力から意図的に除外**している（「Locks cannot require their own digest … generated runtime build metadata is a receipt」, 同 31-37行）。したがってカテゴリ集合が変わってもロックは無効化されず、カタログの再ステージを要求しない。
- リリース工程は `writeRuntimeRelease({root})` で **`src/` の現物から build ID を再計算して封印する**（[prepare-tauri-build.mjs:137-147](../tools/prepare-tauri-build.mjs#L137-L147)、[runtime-release.mjs:194-206](../tools/runtime-release.mjs#L194-L206)）。正しさの基準が「同じツリーから同じIDが出るか」だけなので、**不完全なカタログでも自己整合的に PASS する**。
- 同様に `auditRuntimeDistribution()` は期待build IDを同じ `src/` ツリーから算出する（[runtime-distribution-audit.mjs:57-58](../tools/runtime-distribution-audit.mjs#L57-L58)）。144 Worldとの照合は行わない。
- 管理配布の認証経路（`prepareManagedDistribution`）は `config.catalogSha256` を厳格に検査する（[prepare-distribution.mjs:126-134](../tools/mme-g16/prepare-distribution.mjs#L126-L134)）が、これは**サーバー起動時のみ**通る経路であり、`src/` のカタログを書き換えもしなければ、Tauri の同梱物を検査もしない。

結果として「144 の正本」と「84 の出荷物」が併存し、どちらのゲートも両者を突き合わせない。

### 4.2 実行時に古い一覧が「復元」されているわけではない

Service Worker のプリキャッシュにも `./src/mme-distribution.generated.json` が含まれる（[sw.js:2345](../sw.js#L2345)）が、キャッシュ由来の巻き戻りではない。**ビルド時点で84行のファイルが同梱されている**ため、キャッシュを消してもAndroidで再インストールしても同じ84件になる（実機で両OSの件数が一致する理由でもある）。`embeddedLegacyCatalogs` による旧カタログ併合も無効（キー自体が存在しない）で、84 + 12 = 96 になる経路もない。

## 5. 正式リリース成果物の調査（Phase D）

### 5.1 Windows

- `tauri.conf.json` は `frontendDist: ../tauri-dist`、`beforeBuildCommand: node tools/prepare-tauri-build.mjs`（[tauri.conf.json:6-10](../src-tauri/tauri.conf.json#L6-L10)）。ビルドはこのスクリプトが生成した `tauri-dist` をそのまま埋め込む。
- 正式ビルド記録: `runtimeBuildId = b91580d6…`（[windows/build.json:8](../dist/frp/v1.1.0/3aaab1083eebf4ba68b6a1dce1e0d1ce9d777485/windows/build.json#L8)）、`bundledIndexSha256 = 1b9aac4d…`。
- `tauri-dist/`・`tauri-dist-windows/` の `src/mme-distribution.generated.json` は 102,927,176 bytes（＝84行のファイル）で、`src/` と同一。
- インストーラー本体（`Yu-Sokai-Action-v1.1.0-windows-x64-setup.exe`, 403,257,486 bytes / sha `d7b0e76f…`）は既に `dist/frp/.../windows/` に残存していないため、**実行ファイル内部の直接確認は行っていない（未確認）**。ただし build 記録の build ID と `tauri-dist-windows` の封印ツリーが一致することを `assertRuntimeReleaseTree` 相当の同一ロジックで確認済み。

### 5.2 Android

APK（1,060,668,690 bytes、sha `687186A3…`）の ZIP 中央ディレクトリを直接解析した。

- `assets/bundled-mods/index.json`: 95,134 bytes、SHA-256 `1b9aac4d…`（**Windowsと同一**）、**82レコード**。
- `assets/bundled-mods/mega-mega-expansion-t01`〜`t24` の**全24ディレクトリが存在**（2700ファイル / 749,651,942 bytes）。
- フロントエンド（`index.html` / `src/**` / カタログ）は APK の `assets/` には現れず、Tauri の埋め込み（`assets/tauri.conf.json` のみ同梱、frontend はネイティブライブラリへ埋め込み）形式であるため**APK単体からカタログ行数を直接読むことはできない（制約）**。
- 代替根拠としてビルドログを確認: `Running beforeBuildCommand node tools/prepare-tauri-build.mjs --target=android`（4行目）、`tauri-dist staged: 982 files, 218.01 MB`（103行目）、`runtime release: b91580d6…`（104行目）、`"runtimeAudit": { "ok": true, "runtimeBuildId": "b91580d6…" }`（133-138行目）。

→ **Windows と Android は同一候補 `3aaab10`・同一 `beforeBuildCommand`・同一 `runtimeBuildId` で、同一の84行カタログを同梱している。** 両OSで症状と件数が一致するのはこのためで、プラットフォーム固有の差異は無い。

なお 982ファイル / 218.01 MB という stage 実測値は、84行カタログ（102,927,176 bytes）を含む値である。144行カタログなら約 322 MB になり、この数字だけでも矛盾を検出できたはずである（現在の監査はこの比較をしない）。

## 6. 過去のMOD同梱問題（#2）との関係（Phase E）

| 項目 | 旧問題（#2 / DSR-01/02） | 本件 |
|---|---|---|
| 根本原因 | 自己整合的な欠落。`cleanBundledPackageOutputs()` が `dist/mega-mega-expansion` を削除 → 再生成ステップが無い → 走査は所有ディレクトリのみ → index と dist が「40件で一致」するため監査PASS | 自己整合的な欠落。`writeRuntimeRelease()` が `src/` の現物から期待build IDを再計算 → 84行カタログでも封印が一致するため監査PASS |
| 修正 | 28管理パッケージを認証済み原本から復元（`restore-bundled-packages.mjs`）、独立期待集合（68 + 14）との双方向比較を追加 | 未修正 |
| 保証された範囲 | **MODパッケージ集合のみ**（active/restore-only/version/SHA/依存） | — |
| ワールド数の完全性 | **検証対象外**（テスト・監査ともに存在しない） | 検証手段が無いまま出荷 |
| 判定 | — | **別種の不具合ではなく、同じ「自己整合で欠落が通る」構造的欠陥の未解決部分**。ただし発生源はMOD収集ではなくカタログのステージングであり、v1.0.0 から存在する |

補足: `reports/v1.1-dsr/A-mme-distribution.md` は「同梱 index（68 active）と `/__distribution`（管理32）の両方に28が現れる。既存 loader の解決優先・**MMEカタログの取得経路**を実起動で確認し…」を残課題として明記しつつ「コード変更は今回不要と判断」としている（278行目）。本件は、この**未確認のまま残した取得経路**で顕在化した。また同報告は「変更していないもの: `src/**`、144World 生成物」と明記しており（253行目）、カタログを更新対象に含めていなかったことが確認できる。

## 7. 仮説の検証結果（Phase 9）

| # | 仮説 | 支持する証拠 | 否定する証拠 | 判定 |
|---|---|---|---|---|
| 1 | 古い84Worldカタログを参照 | 出荷カタログが84行・15パッケージ。`0f8553e` から未更新。封印build IDが正本 `ddc7b979…` と不一致 | なし | **支持（主因）** |
| 2 | MOD収集で一部MODが欠落 | — | 82レコード / 68 active、MME 28件すべて存在、T01〜T24のディレクトリも実在 | 否定 |
| 3 | MODは同梱だが内部のワールド定義が欠落 | — | `t15`・`t24` を `inspectYuActionMod3` で実測 → 各6件の `worldGeography`（例 `t15:weather-w01-world`）と landmass/field/ecology が存在 | 否定 |
| 4 | カタログ生成が特定カテゴリ以降を処理しない（上限・打切り） | 生成物がT14末尾で終わる | 生成器に14件上限なし（最大24・正規表現 `T01`〜`T24`）、余剰0・重複0・カテゴリ途中の欠落0 | **部分支持**：生成器の不具合ではなく、入力ロックが14カテゴリだった |
| 5 | 実行時の読み込みが途中で失敗 | — | カタログは正常にパースされ、S7で84行を1:1写像、実行時エラー・警告なし | 否定 |
| 6 | 依存解決で一部が除外 | — | MOD側の依存エラー0・quarantine 0。ワールド一覧は依存解決の結果ではなく静的カタログ | 否定 |
| 7 | ワールドID重複で上書き | — | 84行の一意IDは84（重複0）、余剰ID0 | 否定 |
| 8 | 古いキャッシュ／フォールバックデータ | 出荷物が古いカタログ | `embeddedLegacyCatalogs` 無効、キャッシュ由来の巻き戻し経路なし、クリーン再インストールでも同件数 | **部分支持**：キャッシュではなく「コミット済みステージ成果物」が古い |
| 9 | フィルタ／出撃可能判定の不備 | — | `canTry` は84行すべてで真、`attemptable = 84 = カタログ行数`。除外理由の誤判定なし | 否定 |
| 10 | UI一覧生成・カテゴリ表示の問題 | — | 14カテゴリのみ表示されるのは入力が14カテゴリだから。表示ロジックは入力に忠実 | 否定 |
| 11 | 成果物が意図したコミット・データから生成されていない | コミットは意図通り（`3aaab10`）。**データ**は正本ではない | ビルド手順・候補SHAは正しい | **支持（データ来歴のみ不正）** |
| 12 | 過去のMOD同梱問題が部分的にしか解決していない | 修正の検証範囲がMOD集合に限定。カタログ完全性のゲートが存在しない | MOD集合については完全に解決済み | **支持（未解決範囲の顕在化）** |

## 8. 欠落コンテンツ（Phase C）

### 8.1 欠落MOD

**なし。** MME 28パッケージ（`mega-mega-expansion-core`, `t01`〜`t24`, `mme-g14-w06-coast-v2`, `mme-g20-w04-source-v1`, `mme-g20-w06-geography-v1`）は同梱・active・依存解決済み。

### 8.2 カテゴリ別の欠落件数

| カテゴリ | 名称 | 欠落ID | 件数 |
|---|---|---|---|
| T15 | 天候・環境現象 | mme-15-01, mme-15-02, mme-15-03, mme-15-04, mme-15-05, mme-15-06 | 6 |
| T16 | 崩壊後・放棄景観 | mme-16-01, mme-16-02, mme-16-03, mme-16-04, mme-16-05, mme-16-06 | 6 |
| T17 | 惑星・宇宙 | mme-17-01, mme-17-02, mme-17-03, mme-17-04, mme-17-05, mme-17-06 | 6 |
| T18 | 巨大人工構造 | mme-18-01, mme-18-02, mme-18-03, mme-18-04, mme-18-05, mme-18-06 | 6 |
| T19 | Cyber・Digital | mme-19-01, mme-19-02, mme-19-03, mme-19-04, mme-19-05, mme-19-06 | 6 |
| T20 | Liminal・Dream | mme-20-01, mme-20-02, mme-20-03, mme-20-04, mme-20-05, mme-20-06 | 6 |
| T21 | 美術・媒体 | mme-21-01, mme-21-02, mme-21-03, mme-21-04, mme-21-05, mme-21-06 | 6 |
| T22 | 微小・内部世界 | mme-22-01, mme-22-02, mme-22-03, mme-22-04, mme-22-05, mme-22-06 | 6 |
| T23 | 数学・抽象 | mme-23-01, mme-23-02, mme-23-03, mme-23-04, mme-23-05, mme-23-06 | 6 |
| T24 | 再生・境界文明 | mme-24-01, mme-24-02, mme-24-03, mme-24-04, mme-24-05, mme-24-06 | 6 |
| **計** | — | **60** | **60** |

名称（日本語/英語）と `worldGeographyRef` は `src/mme-release-candidates.generated.json` および各MODの `resourceSummary.worldGeography` から取得できる。例:

| World ID | カテゴリ | 名称(ja) | 名称(en) | MOD側リソース |
|---|---|---|---|---|
| mme-15-01 | T15 天候・環境現象 | 永久霧の湿原路 | Paths Through the Evermist Marsh | `mega-mega-expansion-t15:weather-w01-world` |
| mme-15-02 | T15 天候・環境現象 | 雷雲下の稜線 | Ridges Under Thunderclouds | `mega-mega-expansion-t15:weather-w02-world` |
| mme-15-03 | T15 天候・環境現象 | 灰雨の火山麓 | Ashfall at the Volcanic Foothills | `mega-mega-expansion-t15:weather-w03-world` |
| mme-24-01 | T24 再生・境界文明 | （候補カタログ参照） | — | `mega-mega-expansion-t24:reclamation-w01-world` |

全60件の一覧は `node tools/mme-catalog-completeness.mjs` の `[Missing World Details]` で出力できる。

## 9. 技術的根拠（Phase D）

### 9.1 関連ファイルと行

| 役割 | ファイル:行 |
|---|---|
| 正本（期待値・SHA・build ID） | [tools/mme-g16/distribution.v1.json:7-155](../tools/mme-g16/distribution.v1.json#L7-L155) |
| 認証済みカタログの宣言 | [distribution/mme/manifest.json:326-334](../distribution/mme/manifest.json#L326-L334) |
| 壊れた入力（84行） | `src/mme-distribution.generated.json`（102,927,176 bytes / `70476aa7…`） |
| UI入力の唯一の経路 | [src/mme-distribution-source.js:1-9](../src/mme-distribution-source.js#L1-L9) |
| カタログ構築（行の1:1写像） | [src/mme-distribution-catalog.js:10-26](../src/mme-distribution-catalog.js#L10-L26)、[src/mme-catalog.js:184-205](../src/mme-catalog.js#L184-L205) |
| 件数表示 | [src/mme-entry-ui.js:161-164](../src/mme-entry-ui.js#L161-L164)、[src/localization/ja-mme-entry.js:48](../src/localization/ja-mme-entry.js#L48) |
| カタログ生成（ロック入力→catalog.json） | [tools/mega-mega-expansion/collection-build.mjs:145-159](../tools/mega-mega-expansion/collection-build.mjs#L145-L159) |
| カタログの手動ステージ | [tools/mega-mega-expansion/collection-build.mjs:219](../tools/mega-mega-expansion/collection-build.mjs#L219) |
| カタログをロック入力から除外 | [tools/mega-mega-expansion/collection-build.mjs:31-37](../tools/mega-mega-expansion/collection-build.mjs#L31-L37) |
| ロックのカテゴリ上限24 | [tools/mega-mega-expansion/collection-build.mjs:56-60](../tools/mega-mega-expansion/collection-build.mjs#L56-L60) |
| 封印（build ID再計算・上書き） | [tools/runtime-release.mjs:153-206](../tools/runtime-release.mjs#L153-L206)、[tools/prepare-tauri-build.mjs:137-147](../tools/prepare-tauri-build.mjs#L137-L147) |
| 監査（同一ツリーを期待値にする） | [tools/runtime-distribution-audit.mjs:57-58](../tools/runtime-distribution-audit.mjs#L57-L58) |
| 管理配布の認証（サーバー起動時のみ） | [tools/mme-g16/prepare-distribution.mjs:105-134](../tools/mme-g16/prepare-distribution.mjs#L105-L134) |
| 正本の運用方針 | [docs/V1_1_MASTER_PLAN.md:33](../docs/V1_1_MASTER_PLAN.md#L33)、[40](../docs/V1_1_MASTER_PLAN.md#L40)、[44](../docs/V1_1_MASTER_PLAN.md#L44)、[51](../docs/V1_1_MASTER_PLAN.md#L51) |
| 旧問題の根本原因 | [reports/v1.1-dsr/A-mme-distribution.md:11-25](../reports/v1.1-dsr/A-mme-distribution.md#L11-L25) |
| 未確認のまま残した取得経路 | [reports/v1.1-dsr/A-mme-distribution.md:278](../reports/v1.1-dsr/A-mme-distribution.md#L278) |

### 9.2 関連コミット

- `0f8553e` — v1.0.0 初期ベースライン。`src/mme-distribution.generated.json`（84行）と `distribution.v1.json`（144宣言）が**同時に**存在し、既に不整合。
- `3545102` — 28管理MMEパッケージを復元（40 → 68 MOD、DSR-01/02）。
- `3a14dbc` / `443b253` — 68 active + 14 restore-only へテスト再基準化。
- `3aaab10` — v1.1.0（Merge PR #6）。正規リリース成果物の生成元。
- `b00f297` — 調査HEAD。

### 9.3 再現可能な調査コマンド

```bash
# 期待値（144）と実測（84）の突き合わせ。--deep で認証済み原本まで展開
node tools/mme-catalog-completeness.mjs --deep

# カタログの行数とパッケージ（103MB JSON）
node -e "const j=require('./src/mme-distribution.generated.json');console.log(j.worlds.length,Object.keys(j.packageVersions).length);"

# カタログが一度も更新されていないこと
git log --oneline -- src/mme-distribution.generated.json

# 封印build ID（出荷物）と正本の要求値
git grep -n 'buildId' -- runtime-release.json
node -e "console.log(require('./tools/mme-g16/distribution.v1.json').runtimeBuildId)"

# 認証済みカタログの行数（322MBへ展開）
node -e "const z=require('zlib'),f=require('fs');const j=JSON.parse(z.gunzipSync(f.readFileSync('distribution/mme/archives/catalog.json.gz')));console.log(j.worlds.length,j.dependencyHistory.length);"

# 入力だけを正本カタログに差し替えたときの封印ID（→ ddc7b979…）
node --max-old-space-size=8192 -e "const z=require('zlib'),f=require('fs');import('./tools/runtime-release.mjs').then(async m=>{const r=await m.generateRuntimeRelease({root:process.cwd(),catalogBytes:z.gunzipSync(f.readFileSync('distribution/mme/archives/catalog.json.gz'))});console.log(r.buildId);});"

# Android同梱カタログの来歴（ビルドログ）
Select-String -Path "dist/frp/v1.1.0/3aaab10*/logs/apk-build-*.log" -Pattern "runtime release|tauri-dist staged"
```

### 9.4 確認したビルド生成物

| 生成物 | 結果 |
|---|---|
| `src/mme-distribution.generated.json` | 84 World / 15 packageVersions / 102,927,176 bytes / `70476aa7…` |
| `runtime-release.json`（HEAD） | buildId `b91580d6…`、カタログ `70476aa7…` |
| `tauri-dist/`, `tauri-dist-windows/` | `src/` と同一カタログ、buildId `b91580d6…` |
| `work/g16-managed-runtime`（管理世代） | catalogSha `be51e198…`、buildId `ddc7b979…`、`trackedFilesWritten: []`（正しい） |
| Windows 正式ビルド記録 | `b91580d6…`、`bundledIndexSha256 1b9aac4d…` |
| Android APK | 82レコード / `1b9aac4d…`、T01〜T24同梱、buildId `b91580d6…`（ログ） |

### 9.5 実施したテスト

| 実施 | 結果 |
|---|---|
| `node tests/mme-catalog-completeness.test.mjs`（新規7件） | **7 pass / 0 fail** |
| `node tools/runtime-release.mjs --check` | PASS（調査で封印ツリーを変化させていないことの確認） |
| `node tools/mme-catalog-completeness.mjs --deep` | **FAIL**（期待通り。60件欠落・封印カタログ不一致を検出） |
| 正式ビルド | **未実施**（方針どおり） |

## 10. 診断機能（Phase F）

原因は静的調査で確定したため、Phase F の「実機診断が必須」条件には該当しない。ただし再発防止と次回実機確認のため、**読み取り専用のカタログ完全性診断**を追加した。

- 実装: [tools/mme-catalog-completeness.mjs](../tools/mme-catalog-completeness.mjs)
- npm scripts: `npm run mme:catalog:diagnose` / `npm run mme:catalog:check`（`--check --deep` で不一致時 exit 1）
- テスト: [tests/mme-catalog-completeness.test.mjs](../tests/mme-catalog-completeness.test.mjs)

設計上の要点:

- 期待値は `distribution.v1.json`（および `--deep` 時の認証済み `catalog.json.gz`）のみから取得し、**出荷物を期待値に使わない**。
- 実測値は必ずファイルから読む。取得できない項目は `not measured` / `unavailable` と表示し、期待値を実測値として流用しない。
- MOD設定・セーブ・キャッシュ・カタログを書き換えない（書き込みは `--write=` 指定時のみ、指定先へテキストを保存）。
- 通常プレイに影響しない（リリース経路から呼ばれない独立CLI）。Windows/Android で同一の判定になる（同一の同梱物を検査するため）。

出力は要求された形式（App Version / Platform / Build ID / Expected Worlds / Registered / Missing / Category Summary / Missing World Details / Pipeline Result）に一致する。現在のリポジトリでの実行結果は **Result: FAIL / First Failed Stage: S2/S3 distribution catalog staging**。

**未実装（意図的）**: アプリ内UIからの診断実行とクリップボード出力。理由は (a) 原因が既に確定しており実機診断が不要、(b) リリース適格ビルドに対するUI・i18n変更は今回の「本体を修正しない」方針に反するため。次回実機確認は下記手順で代替できる。

### 10.1 次回実機確認の手順

1. 修正ビルド後、`node tools/mme-catalog-completeness.mjs --deep` が `Result: PASS` になることを確認（`Source Worlds (measured): 144`、`sealed` と `declared` の build ID が一致）。
2. Windows: タイトル →「プレイ」→「MME」→「ワールドを指定」を開き、件数表示が `144 / 144件　出撃を試せるワールド 144件` であること。カテゴリ一覧に T15「天候・環境現象」〜 T24「再生・境界文明」が並ぶこと。
3. Android: 同じ画面で同一件数・同一カテゴリ並びであること（Windowsと一致）。
4. 代表World（`mme-15-01` 永久霧の湿原路 / `mme-24-01`）を指定して出撃し、1Fが生成されること。
5. 旧セーブ（v1.1.0で作成）を開き、引き続き再開できること（カタログ追加は既存IDの意味を変えない）。
6. 差分が出た場合は `npm run mme:catalog:diagnose -- --write=<path>` の出力を添付する。

## 11. 修正方針（Phase F/G）

### 11.1 推奨する根本修正

**出荷カタログを正本から導出し、導出物と正本の一致をゲートで強制する。**

1. `src/mme-distribution.generated.json` を、認証済み `distribution/mme/archives/catalog.json.gz`（`config.catalogSha256` = `be51e198…`）から展開して置き換える。`collection-build --stage-product-catalog` の再実行ではなく、**認証済み原本のバイト列をそのまま採用**するのが最も安全（144World再生成の禁止方針にも適合）。
2. `writeRuntimeRelease()` に「カタログ入力が `config.catalogSha256` と一致しなければ封印しない」検証を追加する（`prepare-distribution.mjs` の既存検査と同じ規則を、ソースツリー経路にも適用）。
3. `auditRuntimeDistribution()` に `tools/mme-catalog-completeness.mjs` の判定を組み込み、リリース前テストを FAIL させる。
4. `runtime-release.json` / `tauri-dist` / `tauri-dist-windows` / 同梱リソースを再生成し、`runtimeBuildId` が `ddc7b979…`（正本の要求値）に一致することを確認する。

### 11.2 代替案

- **案B**: ステージ済みカタログを毎回 `collection-build.mjs --stage-product-catalog` で再生成する。ビルド時間増と再生成物の差分リスクがあり、「144Worldを再生成しない」という現行方針と衝突するため非推奨。
- **案C**: 実行時に管理配布（`/__distribution`）からカタログを取得する。デスクトップ/Androidはサーバーを持たないため、オフライン要件を満たせない。
- **案D**: UI表示のみ144に合わせる。**禁止**（実際に出撃できない虚偽表示になる）。

### 11.3 影響範囲

- `src/mme-distribution.generated.json`（102 MB → 322 MB）。**フロントエンド stage とアプリのサイズが約 220 MB 増える**（APK 1.06 GB → 約1.28 GB、Windows setup 403 MB → 約 620 MB 規模）。配布サイズ・起動時メモリの再評価が必要。
- `sw.js` のプリキャッシュ対象とキャッシュ版数（build ID変更に伴い自動で更新される）。
- `runtime-release.json`、`tauri-dist`、`tauri-dist-windows`、`tauri-resources`（内容は不変）。
- 既存セーブ・MOD設定: 変更なし（IDの追加のみで既存IDの意味は不変）。

### 11.4 回帰リスク

- カタログ肥大による Service Worker のプリキャッシュ失敗（Android のストレージ／タイムアウト）。
- 初回起動時のJSONパース時間増（102 MB → 322 MB、約3倍）。
- `merge`/`hydrate` 経路の増加に伴う初期化時間とメモリ。
- 依存履歴が 95 → 291 件に増えることによる互換判定の挙動差（`dependencyHistory` を参照するテストの再基準化が必要）。

### 11.5 必要なテスト

1. **正規ワールドID集合の一致**: `distribution.v1.json.logicalWorldIds` == 出荷カタログの `profile.logicalWorldId` 集合（欠落・余剰・重複の双方向）。
2. **カテゴリ別件数**: T01〜T24 各6件、合計144。
3. **封印IDの一致**: 出荷ツリーの `runtimeBuildId` == `distribution.v1.json.runtimeBuildId`。
4. **同梱リソースの完全性（Windows/Android）**: `tauri-dist`、`tauri-dist-windows`、APK `assets/bundled-mods/index.json` のレコード数・SHA・MME 28件の存在。APKは中央ディレクトリのみ解析する軽量検査で足りる（本調査で実証済み）。
5. **古いカタログへのフォールバック検出**: 封印カタログSHAが `permittedPredecessorCatalogSha256` に一致する場合に FAIL。
6. **全MOD有効時の出撃可能数**: `attemptable == 144`（`buildMMELogicalWorldCatalog` の `selectable` 全真）。
7. **リリース前 FAIL 条件**: 上記1〜6のいずれかが不一致なら `prepareTauriBuild` を停止。
8. **将来の追加耐性**: 期待値は必ずマニフェスト（`distribution.v1.json`）から導出し、テストに 144 をハードコードしない。

既存テストの再基準化候補: `tests/mme-bundled-distribution.test.mjs`、`tests/bundled-mods-distribution.test.mjs`、`tests/bundled-mods-real-catalog-r-d.test.mjs`（カタログ件数・依存履歴件数・packageVersions 27 を参照する箇所）。

### 11.6 再発防止

- `auditRuntimeDistribution()` にカタログ完全性チェックを追加（上記 11.1-3）。これが本件の直接の再発防止。
- `collection-build.mjs` のロック入力からカタログを除外している理由（「receiptである」）は妥当だが、**receipt を検証する工程が別に必要**。`distribution.v1.json` を唯一の期待値とする検査をリリースゲートに置く。
- 「生成物が自己整合であること」を正しさの基準にしない。独立した期待集合との比較を必須にする（#2 の教訓をカタログにも適用）。
- Issue #2 のクローズ条件に「MOD数の完全性」だけでなく「ワールド数の完全性」を含める運用に改める。

### 11.7 v1.1.1 での対応可否

**可能**。コード変更は小さく（検証追加とカタログ差し替え）、本体ロジックは変更しない。ただし配布サイズが約220 MB増えるため、v1.1.1 の配布形態（APK/インストーラのサイズ上限、ストレージ要件、更新差分）についてオーナー判断が必要。サイズが許容できない場合は「カタログを分割して必要カテゴリのみ遅延読み込みする」設計変更が必要になり、v1.1.1 の範囲を超える。

## 12. 残存課題

| 項目 | 状態 | 理由 / 次に必要な作業 |
|---|---|---|
| 84行カタログを生成した実際のコレクションロック | **未確認** | ロック（`authoring/mme/collections/**`）はリポジトリに存在せず、履歴も単一初期コミットのため辿れない。構成（14カテゴリ×6）は証明済みだが、「なぜ14カテゴリでステージしたか」は当時の作業記録が無い |
| v1.0.0 出荷物の実機表示 | **未確認** | v1.0.0 の封印カタログも同一SHA `70476aa7…` のため84件と推定されるが、実機確認記録は未発見 |
| Windows インストーラ本体の内部 | **未確認** | `windows/` に `.exe` が残存していない。build 記録と `tauri-dist-windows` の封印一致で代替 |
| Android 埋め込みフロントエンドの直接読取 | **不可能（制約）** | frontend はネイティブライブラリへ埋め込まれ、APK `assets/` に存在しない。ビルドログの build ID で代替 |
| 144運用時の性能・サイズ影響 | **測定済み（§14.7）** | カタログ読み込み・パース・ステージ容量を実測。Windows 成果物の増加量はビルド後に追記 |
| Windows 実行ファイル／インストーラーの実測増加量 | **未測定（ビルド未実施）** | 2026-12-08 のユーザー指示により正式ビルドは実施せず。増加量は [V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md) §6.3 の推定値のみ |
| v1.1.1 の実機確認（Windows） | **未実施** | 実機で 144/144 表示・T15〜T24 出撃・長時間プレイを確認する。Issue #7 はこの確認までクローズしない |
| アプリ内診断UI（Android） | **未実装** | 原因確定により不要と判断。実機で疑義が出た場合に設計する |

## 13. 付録: 診断出力（2026-12-08、HEAD `b00f297`）

`node tools/mme-catalog-completeness.mjs --deep` の抜粋。

```text
[MME Catalog Diagnostics]

App Version:              not measured here
Platform:                 win32 (node)
Build ID (sealed):        b91580d6858090a48c6e20de51d77e20f5f0230bab6d7bbf8d3947ee0c4428fc
Build ID (declared):      ddc7b979c84511039dad52cd191b20265ba6d2641c6372af4c868c2cf9849487
Catalog Bytes:            102927176 (declared 322022288)
Catalog SHA-256:          70476aa73e2bf135ad809a5d9fcf94e973b1b1242e1565a522e48c91e6436ae4
Declared Catalog SHA-256: be51e1984d2a0c3b586456d421f2d341b051a6565ff788b67c833ae9b9b917eb

Expected Worlds:          144
Source Worlds (measured): 84
Distinct World IDs:       84
Duplicate World IDs:      none
Missing Worlds:           60 (mme-15-01, mme-15-02, mme-15-03, mme-15-04, mme-15-05, mme-15-06, ...)
Undeclared Worlds:        none
Fallback Used:            yes: sealed catalog differs from the declared catalog; sealed runtime build ID differs from the declared managed build ID
Legacy Catalog Merge:     no

[Category Summary]
Category: T14 極端地形  Expected: 6  Actual: 6  Missing: 0
Category: T15 天候・環境現象  Expected: 6  Actual: 0  Missing: 6
...
Category: T24 再生・境界文明  Expected: 6  Actual: 0  Missing: 6

[Checks]
PASS  expected-id-set  144 logical World IDs declared by tools/mme-g16/distribution.v1.json
PASS  no-duplicate-world-ids  no duplicate logical World ID
PASS  no-extra-world-ids  no undeclared World
FAIL  catalog-world-set-complete  60 declared World(s) are absent from the shipped catalog
FAIL  sealed-catalog-is-declared-catalog  sealed 70476aa7… != declared be51e198…
PASS  manifest-authentic  distribution/mme/manifest.json matches the declared SHA-256
PASS  release-catalog-authentic  gzip original matches the manifest
PASS  release-catalog-id-set  authenticated release catalog: 144 Worlds
PASS  release-catalog-sha  authenticated catalog SHA-256 matches the declaration

[Pipeline Result]
First Failed Stage:       S2/S3 distribution catalog staging (declared Worlds absent from src/mme-distribution.generated.json)
Result:                   FAIL
```

## 14. 修正記録（v1.1.1、2026-12-08）

### 14.1 根本原因への対応

§11.1 の推奨案をそのまま実装した。要点は「出荷カタログを正本から導出し、導出物と正本の一致を seal と audit の両方で強制する」。

1. **配布カタログの復旧**: 認証済み `distribution/mme/archives/catalog.json.gz`（gzip SHA `063f0cc8…`）を展開したバイト列をそのまま `src/mme-distribution.generated.json` として採用。再シリアライズ・再生成は行っていない。展開結果は 322,022,288 bytes / SHA-256 `be51e198…`（宣言値と一致）、144 World / 24 カテゴリ / 27 パッケージ / 依存履歴 291 件。
2. **封印ゲート**: `writeRuntimeRelease()` / `generateRuntimeRelease()` が、宣言（`distribution.v1.json`）→ マニフェスト（`manifest.json`）→ gzip 原本 → 展開バイト列の認証連鎖を検証し、さらに宣言 World ID 集合・カテゴリ構成・パッケージ版と照合する。不一致なら build ID を発行せずに例外で停止する。
3. **監査への統合**: `auditRuntimeDistribution()` に `mmeCatalogCompleteness` チェックを追加。`tools/mme-catalog-completeness.mjs` の診断（`--deep` 相当）が PASS しなければリリースビルドは進行しない。
4. **ビルド前検証**: `prepare-tauri-build.mjs` の先頭で `stageProductCatalog()` を実行し、以降の工程（MOD収集・展開・ステージ・封印）が必ず認証済みカタログを使う。

### 14.2 大容量ファイルの管理方式

展開後の 322 MB を Git の通常オブジェクトとして追加しない（GitHub の 100 MiB 制限に抵触するため）。既存の生成物管理（`dist/`, `tauri-dist*`, `tauri-resources/` を追跡しない）に合わせ、**圧縮原本（42.7 MB、追跡済み）を正本、展開物をビルド時生成物**として扱う。

- `src/mme-distribution.generated.json` を `.gitignore` に追加し、追跡を解除。
- 生成は `npm run mme:catalog:stage`（`tools/mme-g16/stage-product-catalog.mjs`）のみ。既に一致していれば書き換えない（冪等）。
- `git lfs` は導入していない（既存リポジトリで LFS 運用実績がなく、正本が既に追跡済みのため）。

### 14.3 修正対象ファイル

| 種別 | ファイル |
|---|---|
| 新規 | `tools/mme-g16/distribution-authority.mjs`（認証連鎖・照合・ステージング） |
| 新規 | `tools/mme-g16/stage-product-catalog.mjs`（CLI: stage / check） |
| 新規 | `tools/mme-catalog-completeness.mjs`（調査時に追加した診断器。本コミットで追跡対象に） |
| 変更 | `tools/runtime-release.mjs`（封印ゲート） |
| 変更 | `tools/prepare-tauri-build.mjs`（ビルド前ステージング＋封印の厳格化） |
| 変更 | `tools/runtime-distribution-audit.mjs`（完全性監査の統合） |
| 変更 | `src/mme-distribution.generated.json`（内容を正本へ差し替え、追跡解除） |
| 変更 | `.gitignore` / `package.json` / `package-lock.json` |
| 変更 | `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml` / `src-tauri/Cargo.lock` / `src-tauri/tauri.android.conf.json` / `build-all.ps1`（v1.1.1） |
| 新規 | `tests/mme-catalog-authority.test.mjs`（15 件） |
| 新規 | `tests/mme-catalog-completeness.test.mjs`（12 件。調査時の7件＋追加5件） |
| 変更 | `tests/bundled-mods-tauri-resources.test.mjs`（フロントエンド比率の検査をカタログ考慮へ） |
| 変更 | `CHANGELOG.md` / `docs/DEVELOPMENT.md` |
| 変更 | `sw.js` / `runtime-release.json` / `src/runtime-release.generated.js`（封印の再生成物） |

### 14.4 修正前後の識別子

| 項目 | 修正前 | 修正後 |
|---|---|---|
| 配布カタログ SHA-256 | `70476aa73e2bf135ad809a5d9fcf94e973b1b1242e1565a522e48c91e6436ae4` | `be51e1984d2a0c3b586456d421f2d341b051a6565ff788b67c833ae9b9b917eb` |
| 配布カタログ bytes | 102,927,176 | 322,022,288 |
| 封印 build ID | `b91580d6858090a48c6e20de51d77e20f5f0230bab6d7bbf8d3947ee0c4428fc` | `ddc7b979c84511039dad52cd191b20265ba6d2641c6372af4c868c2cf9849487` |
| 正本の宣言 build ID | `ddc7b979…`（不一致） | `ddc7b979…`（一致） |
| `runtime-release.json` のカタログ行 | `70476aa7…` | `be51e198…` |

カタログのみを差し替えた時点（コード変更前）の封印 ID は `ddc7b979…` で、最終ツリーでも同一だった。v1.1.1 のコード変更（`tools/**`・`tests/**`・`docs/**`・バージョン表記）はランタイム同梱物の集合に入らないため、build ID は変化しない。

### 14.5 完全性（実測）

| 項目 | 修正前 | 修正後 |
|---|---:|---:|
| ワールド数 | 84 | 144 |
| カテゴリ数 | 14 | 24 |
| 欠落ワールド数 | 60 | 0 |
| 重複ワールド数 | 0 | 0 |
| 余剰ワールド数 | 0 | 0 |
| パッケージ数（catalog `packageVersions`） | 15 | 27 |
| 依存履歴件数 | 95 | 291 |
| 正本SHAとの一致 | FAIL | PASS |
| カタログ完全性監査 | FAIL | PASS（12/12 checks） |
| MOD完全性監査 | PASS | PASS（82 レコード / 68 active / MME 28） |

### 14.6 テスト

- 新規: `tests/mme-catalog-authority.test.mjs` 15 件（旧84 World の封印拒否、1件欠落、重複、ID集合差し替え、World本文のみ改竄、パッケージ不一致、カテゴリ構成、gzip 改竄・欠落、マニフェスト改竄、宣言不整合・不完全、authority 不在時の fail-closed、正常封印）。
- 新規: `tests/mme-catalog-completeness.test.mjs` 12 件（深層認証での完全一致、封印 build ID 不一致、出荷バイトと宣言の不一致、カテゴリ別件数、パッケージ版不一致 ほか）。
- 既存: JS 全スイート **1524 件（PASS 1522 / FAIL 0 / skip 2）**、Rust ユニットテスト **120 件 PASS**（`cargo test --lib`）。
- `cargo test` の完全形（bin＋統合テスト）は、debug プロファイルの `libyu_sokai_action_lib.rlib` が 4,409,806,210 bytes となり COFF の 4 GiB 上限を超えるため、このビルド機ではリンクできない（release プロファイルは brotli quality 9 で圧縮され影響なし）。詳細と恒久対策候補は [V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md) §4.1。

### 14.7 性能・容量（実測と推定の区別）

| 項目 | 84 World（実測） | 144 World（実測） | 備考 |
|---|---:|---:|---|
| 非圧縮カタログ | 102,927,176 B | 322,022,288 B | +219,095,112 B |
| gzip 原本 | — | 42,759,558 B | 追跡対象はこちら |
| JSON パース（Node） | 406 ms | 1,349 ms | 起動時に1回だけ静的 import |
| パース時 heapUsed 増分 | +167.7 MB | +532.1 MB | Node `--expose-gc` 実測 |
| パース時 RSS ピーク | 514.5 MB | 1,601.3 MB | 同上 |
| `tauri-dist` ステージ | 218.01 MB | 426.96 MB | +208.95 MB |
| `tauri-dist-windows` ステージ | 932.93 MB | 1,141.88 MB | +208.95 MB |
| 同梱リソース（MOD） | 748,978,023 B | 748,978,023 B | 変化なし |

**推定（未測定）**: Windows 実行ファイルとインストーラーの増加量。Tauri は埋め込みアセットをビルド時に圧縮するため、非圧縮 +219 MB がそのまま成果物へ加算されるわけではない。実測はビルド後に §15（または修正記録）へ追記する。

### 14.8 残存リスク

- 起動時の JSON パースが約 0.9 秒増える（Node 実測比）。WebView2 での実測は未実施。実機確認項目に含める。
- Android は同一カタログを同梱するため、APK 容量と端末メモリへの影響評価が別途必要（今回は Android ビルドを実施しない）。
- ブラウザー配信時のみ Service Worker が `src/` をプリキャッシュする（Tauri では Service Worker を登録しない）。ブラウザー配信の初回キャッシュ時間は未測定。
- `cargo test` の bin／統合テストハーネスは debug プロファイルの rlib が COFF 4 GiB 上限を超えるため本ビルド機でリンクできない（release は影響なし）。[V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md) §4.1。

### 14.9 Windows 正式ビルド（未実施）

2026-12-08 のユーザー指示（「正式ビルドは禁止です。正式ビルド可能になったら停止してください。」）により、**正式ビルドは実施していない**。ビルド開始判定（Phase J）は全条件 PASS で、必要容量・キャッシュ再利用方針・旧カタログ混入防止も確認済み。承認後の実行手順は [V1_1_1_MME_WORLD_CATALOG_FIX.md](./V1_1_1_MME_WORLD_CATALOG_FIX.md) §6.2 を参照。
