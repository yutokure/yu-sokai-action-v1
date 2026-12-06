# P0-01 Windows起動障害 調査・修正記録（2026-12-06）

- 対象: PR #6 / ブランチ `feat/v1.1-dsr` / コード候補 `b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6`
- 事象: オーナーがWindows正式成果物を起動したところ、**起動直後にウィンドウが消えた**（実機受け入れ **FAIL**）
- 重大度: **P0（リリースブロッカー）**
- 正式公開: **BLOCKED**
- 本記録の調査時点HEAD: `6e2bc32c6eac7e657bf81a005b9d259582f74566`
- **今回のWindows正式ビルド: 0回**（累積3回を維持。再ビルドは未実施）
- 最終ステータス: **PARTIAL**（起動を阻害する段階は確定したが、新成果物での起動PASSは未確認）
- **2026-12-06 第2次調査による更新（§15・§16）**: 原因は**成果物が明示 Low の Mandatory Label を継承していたこと**に
  確定した。§5〜§7 の「WebView2 プロファイル／ランタイムの環境側障害」という判定は**失効**（交絡）であり、
  §9 の WebView2 修復・再インストール・プロファイル再作成は**当面不要**。§8.2 の監視タイマー（45秒で強制終了）は
  §16 で**撤回**した。起動診断・スモーク・配布検証を §16 のとおり修正した。
  **起動PASSは依然として未確認**であり、第4回正式ビルドと実機確認までは正式公開 BLOCKED のままである。

> 過去の検証証拠は削除していない。旧判定 `READY FOR WINDOWS OWNER VALIDATION` は本実機結果によって失効し、
> [V1_1_RELEASE_EVIDENCE.md](V1_1_RELEASE_EVIDENCE.md) §8.4 で新しい判定に更新した。
> その後、第2次調査（§15）が §1〜§14 の**原因の所在に関する判定だけ**を更新している。§1〜§14 は当時の記録として残す。

---

## 1. 症状

オーナー実機確認（2026-12-05 夜、ビルド完了 22:03:37 の後）:

- アプリを起動すると**ウィンドウが一瞬現れて消える**。
- 以後、アプリとして操作できない。

外部独立レビューの指摘:

- P0-01: Windows正式成果物が起動直後に終了する。
- P1-01: 正式版の初期化エラーを観測しにくい。
- P1-02: 起動スモークテストの正常対照と合格判定が不十分。

---

## 2. 既存成果物の同定（Phase 1）

`C:\Users\youmi\OneDrive\ドキュメント\yu-sokai-action-v1\dist\frp` 配下。**すべてSHA-256を再計算し、`build.json` の記録と一致した。**

| 成果物 | バイト数 | SHA-256 | 版 | 候補SHA | 形態 |
|---|---:|---|---|---|---|
| `v1.0.0/0f8553e…/windows/Yu-Sokai-Action-v1.0.0-windows-x64.exe` | 398,888,960 | `f1a56923febfb7a3dba333d841c7902dadbcc007f79f91080407300277b095f3` | 1.0.0 | `0f8553e95e999b2fc870199864a64e4bbf16ed77` | 単体EXE（**正常対照**） |
| 同上 `-setup.exe` | 386,908,975 | `d85841399ee05fd654d148cbdfca3132998a21e033cc04a80b4b801bd15b9ade` | 1.0.0 | 同上 | NSIS |
| `v1.1.0/03edc07…/windows/…-windows-x64.exe` | 414,967,808 | `2cd9da7ea9a2f2d3f516b5d53ea1c1c5b707187a09acdda73c871740c4714e15` | 1.1.0 | `03edc07c388533ba79aefef16a8528968deb7855` | 単体EXE（台帳外の旧候補） |
| `v1.1.0/c01afa6…/windows/…-windows-x64.exe` | 414,967,808 | `7609f44998749c479449477e3627798ec0ecc9ffec5161d4957c0cf42fcdaa5e` | 1.1.0 | `c01afa6b96fbf4aa0f34db4a205398b678c7594d` | 単体EXE（旧v1.1候補） |
| `v1.1.0/b73d458…/windows/…-windows-x64.exe` | 414,983,168 | `86f8abbb09b5bdff83da9d42a437110b465067fdc00cb6b7147a69e845f97594` | 1.1.0 | `b73d4583ade5e4fc6a6b7b12a26f72eac34d0bb6` | 単体EXE（**今回の最新候補**） |
| 同上 `-setup.exe` | 403,227,792 | `164ec0dd7c720243d899de53fdd9c3e7bae488948cbe0baca57b8cc95d124ccb` | 1.1.0 | 同上 | NSIS |

インストール済み版（単体EXEとは**別物**。混同しない）:

| 項目 | 値 |
|---|---|
| パス | `C:\Users\youmi\AppData\Local\Yuソーカイアクション\yu-sokai-action.exe` |
| バイト数 | 398,888,960 |
| SHA-256 | `a60a615f987f9154fefae85e2e7b9153713bd27de430ed69130f5d1a9cc54640` |
| 版 | 1.0.0（`DisplayVersion 1.0.0`、アンインストーラあり） |
| 導入時刻 | 2026-11-29 21:58 |
| 備考 | dist側のv1.0.0単体EXE（`f1a56923…`）とは**同一サイズ・異なるハッシュ**。別ビルドの成果物であり、同一物として扱わない。 |

**オーナーが今回起動した成果物の特定**: 直接の起動記録は取得できなかった（§3）。候補SHAとの照合は、
`Yu-Sokai-Action-v1.1.0-windows-x64.exe`（`86f8abbb…`）を最新候補として扱う。

---

## 3. 既存証拠の保全結果（Phase 2）

調査によって**何も削除・上書きしていない**。以下は読み取りのみ。

| 証拠 | 結果 | 解釈 |
|---|---|---|
| Applicationログ 2026-12-05（456件） | 本アプリの **Application Error(1000) / Hang(1002) / WER(1001) は0件** | ネイティブクラッシュとして記録されていない |
| WER ReportArchive / ReportQueue | 本アプリの報告**なし**（最新は2026-11-30の別アプリ） | 同上 |
| `%LOCALAPPDATA%\CrashDumps` | **2026-12-05のダンプなし**（12-06にmsedgewebview2のダンプ8件＝本調査の実行で発生） | 12/05時点でWebView2のプロセスは動いていない |
| `%LOCALAPPDATA%\com.yutokure.yusokaiaction\EBWebView` | 最新更新 **2026-11-29 22:09:14** | 12/05〜12/06にWebView2が一度も初期化されていない |
| `%APPDATA%\com.yutokure.yusokaiaction\.persisted-scope*` | 最新更新 **2026-11-29 21:58:14** | 同上（※このファイルは変更時のみ書かれるため、単独では起動時刻の証拠にならない） |
| Prefetch | 本機は **全体的に無効**（`.pf` が1件も無い） | 起動証跡として使えない |
| LastAccessTime | `fsutil behavior query disablelastaccess = 1`（無効） | 起動証跡として使えない |
| UserAssist / BAM | 本アプリのエントリ**なし**（BAMは要SYSTEM権限で読めず） | 起動証跡として使えない |
| Defender | リアルタイム有効・ASRルール0件・検出履歴0件・排除リストは非管理者で閲覧不可 | 遮断の証拠なし |
| Mark of the Web | **全成果物に `Zone.Identifier` なし** | SmartScreen経由の遮断ではない |
| WebView2ランタイム | `C:\Program Files (x86)\Microsoft\EdgeWebView\Application\158.0.4370.61`（x64） | 存在し、DSH等の他アプリでは稼働中 |
| FM07環境変数 | プロセス・`HKCU\Environment`・マシン環境のいずれにも **`YU_FM07_CERT_*` は存在しない** | FM07経路は今回無効 |

**イベントログが無いことを「正常終了」の証拠にはしていない。** 実際、後述の再現試験では
クラッシュも終了もせず「プロセスだけが残る」ため、Applicationログに何も残らない。

---

## 4. 起動試験の方法と、エージェント実行コンテキストの制約

実EXEの起動試験は**すべて直列**で実施した。競合を避けるため、各試験の前に残留プロセスと
WebView2子プロセスを確認し、試験後は必ず停止した。

観測に使えなかった経路（**アプリの不具合と誤認しないこと**）:

| 経路 | 実測 |
|---|---|
| `Start-Process`（ShellExecuteEx）で395MB EXE | **120秒以上戻らない**。プロセスは生成されない。同経路の `notepad.exe` は 209ms で戻る |
| `explorer.exe <exe>` | プロセスが生成されない。同じ経路の `notepad.exe` でも生成されない（**経路自体が使えない**） |
| エージェントのジョブ内 `Process.Start(UseShellExecute=false)` | 起動するが、**v1.0.0を含む全バージョンで** WebView2 が初期化されない（Taoイベントターゲットのみ） |
| 名前付きパイプ | ジョブ内でも生成可能（WebView2の停止は名前付きパイプ制限では説明できない） |

観測に使えた経路:

- **一時的なタスクスケジューラ登録**（`YsaLaunchProbe` / `YsaSmoke`）で、ユーザーの対話セッション上・
  エージェントのジョブ外で起動。`notepad.exe` 対照でウィンドウ生成を確認済み。**試験ごとに登録解除**し、
  恒久的な設定変更は残していない。
- ウィンドウ列挙は `EnumWindows` をコンパイル済みの静的ヘルパーで実行（PowerShellのコールバック
  デリゲートはデッドロックするため使っていない）。

---

## 5. 正常対照を含む比較結果（Phase 3）

同一のユーザーセッション・同一の起動方法・`WEBVIEW2_USER_DATA_FOLDER` の有無だけを変えた比較。

| 成果物 | 本番WebView2プロファイル | 新規（空）WebView2 UDF |
|---|---|---|
| **正式v1.0.0**（`0f8553e`） | **停止**: Taoイベントターゲット16×16のみ。メインウィンドウなし・WebView2子プロセス0。WS 44.8MB / Private 10.9MB / 29スレッド / CPU 0.09秒で無変化のまま生存 | **メインウィンドウ生成**: `Tauri Window` 1296×759（t≈2秒）、WebView2子プロセス2。**t≈8〜11秒でウィンドウ消失**、プロセスは生存 |
| **旧v1.1候補（`c01afa6`）** | 同上（`src-tauri/src` はv1.0と同一のため） | 同上 |
| **最新v1.1候補（`b73d458`）** | 同上（停止） | 同上（ウィンドウ1296×759 → **10.9秒で消失**、プロセス生存） |

A/B/A/B 再現（v1.0.0、本番→新規→本番→新規）:

```
A  本番UDF : TauriWindowSeen=False  WebView2Child=False
B  新規UDF : TauriWindowSeen=True   WebView2Child=True
A2 本番UDF : TauriWindowSeen=False  WebView2Child=False
B2 新規UDF : TauriWindowSeen=True   WebView2Child=True
```

**したがって「v1.1だけが壊れている」のではない。正常動作実績のあるv1.0.0も、この環境の現状では
同じ段階で停止する。** 本番プロファイルでは停止（無言ハング）、空のプロファイルでは
「ウィンドウが出る→WebView2が自壊→ウィンドウだけ消える」という、オーナー報告と一致する挙動になる。

### 5.1 WebView2の自壊

`%LOCALAPPDATA%\CrashDumps\msedgewebview2.exe.*.dmp` をミニダンプとして解析:

| 項目 | 値 |
|---|---|
| 例外コード | `0x80000003`（`STATUS_BREAKPOINT` = Chromiumの `CHECK` 失敗 / `IMMEDIATE_CRASH`） |
| 障害モジュール | `...\EdgeWebView\Application\158.0.4370.61\msedge.dll` |
| オフセット | `base + 0x356E17F` |
| 発生時刻 | 起動の約4秒後と約8秒後（ウィンドウ生成直後） |

証拠の比重について: これらのダンプは**本調査の実行によって新規に生成された**ものであり、
12/05のオーナー実行時には存在しない。12/05はWebView2が起動していない（§3）ため、
オーナーの事象は「本番プロファイルでの停止」に一致する。

---

## 6. 到達段階（Phase 4/5）

| 段階 | 本番プロファイル | 新規UDF |
|---|---|---|
| S0 EXEプロセス起動 | PASS | PASS |
| S1 Tauriネイティブ初期化完了 | PASS（Taoイベントターゲット生成まで到達） | PASS |
| S2 メインウィンドウ/WebView2生成 | **FAIL（生成されない）** | PASS（1296×759 + WebView2子2） |
| S3 フロントエンド初期化完了 | 未到達 | **FAIL**（WebView2が自壊） |
| S4 タイトル画面表示・操作可能 | 未到達 | 未確認 |
| S5 一定時間の安定動作 | **FAIL**（無言ハング） | **FAIL**（10.9秒でウィンドウ消失） |
| プロセスの終了 | しない（生存したまま） | しない（生存したまま） |
| Applicationログ | 記録なし | 記録なし |

**「ウィンドウが消える」＝アプリのプロセスが終了する、ではない。** 本件はウィンドウだけが失われ、
ネイティブプロセスが無言で残る。このためイベントログにもWERにも残らない。

---

## 7. 原因候補の収束

| # | 仮説 | 根拠 | 反証 | 確度 | 最小修正 |
|---|---|---|---|---|---|
| H1 | v1.1固有のネイティブ回帰 | — | `src-tauri/src` の tree hash が `0f8553e` / `c01afa6` / `b73d458` で**完全一致**。差分はバージョン文字列4箇所のみ。`c01afa6..b73d458` と `b73d458..6e2bc32` の `src-tauri/` 差分は**空** | **棄却（確定）** | 不要 |
| H2 | 同梱資産（68+14、82アーカイブ、展開749MB）の上限・メモリ枯渇 | — | 上限11項目すべて非抵触（最大ファイル7.5MB、最大JSON1.19MB、有効68<128）。埋め込みは遅延展開で起動時一括展開なし。資産処理はどれもプロセス終了経路を持たない | **棄却** | 不要 |
| H3 | フロントエンドのJS例外・保存移行失敗がネイティブを終了させる | — | フロントはTauriのウィンドウAPIを一切呼ばない。全経路が `catch`。v1.0保存との共通54キーでintegrity差分0件、DB版不変 | **棄却** | 不要 |
| H4 | FM07診断ブリッジの設定不備で `setup` が失敗 | `lib.rs:71` の `?`、部分設定は `ConfigurationError` | `YU_FM07_CERT_*` が本機のどこにも存在しない | **棄却**（環境依存の可能性は残る） | 診断で可視化（§8） |
| H5 | SmartScreen / MOTW による起動前遮断 | — | 全成果物にZone.Identifierなし。遮断ダイアログ・イベントなし | **棄却** | 不要 |
| H6 | Defender / ASR による遮断 | — | 検出0件、ASR 0件、除外リスト以外に設定なし | **棄却** | 不要 |
| H7 | 音楽ファイルワーカーモードへの誤突入 | `main.rs` のargv完全一致 | 通常起動では発生しない。発生時はウィンドウが一度も出ない（症状不一致） | **棄却** | 不要 |
| H8 | 本番WebView2ユーザーデータフォルダでWebView2初期化が完了しない | A/B/A/B、`EBWebView` が12/05以降未更新 | なし（再現4回） | **確定** | 環境側の修復（§9）。アプリは診断と可視化で対応 |
| H9 | 空のUDFでは起動するが、WebView2が `CHECK` 失敗で自壊しウィンドウだけ消える | ミニダンプ `0x80000003` in `msedge.dll`、`window_vanished_at≈10.9s` | なし（v1.0/v1.1共通） | **確定** | 同上 |
| H10 | WebView2ランタイム（158.0.4370.61）自体の不整合 | DSH等の他アプリでは稼働中、本アプリのみ失敗 | 他アプリで正常 | **未確定** | ランタイム修復はオーナー承認事項 |

**根本原因（確定分）**: 本機の現状では、本アプリのWebView2初期化が
「本番プロファイルでは完了しない」「空のプロファイルでは起動後に自壊する」のいずれかになり、
メインウィンドウが失われる。**v1.1固有の回帰ではなく、v1.0.0でも同一**。

> **§15 で更新**: 上記は**当時の判定**である。第2次調査により、この二つの挙動は原因ではなく
> **「Low ラベルを継承した EXE が Low プロセスとして起動し、ラベルなし（実効 Medium）の
> プロファイルへ書き込めない」ことの結果**であったと確定した。§5・§6 の比較試験は、当時
> **すべて `dist\frp\…`（Low 継承）から実行していた**ため、v1.0/v1.1 の双方が同じ理由で失敗していた。
> 同一 SHA-256 の EXE をラベルのない場所へ置くと、**同じエージェント実行コンテキストで**完全に起動する（§15.3）。

**未確定**: なぜこのアプリだけがWebView2で失敗するのか（プロファイル内容・ランタイム更新・
プロファイル横断の状態のいずれが主因か）。アプリ側の変更なしに確定させるには、
WebView2のクラッシュダンプをデバッガで解析するか、ランタイム修復後の再試験が必要。

---

## 8. 修正（Phase 6）

原因が環境側である以上、WebView2の内部を推測で変更しない。代わりに、**「無言で失敗する」という
アプリ側の欠陥**を修正した。これはP1-01そのものであり、次回ビルドで原因を確定させるための前提でもある。

### 8.1 変更ファイル

| ファイル | 変更 |
|---|---|
| `src-tauri/src/startup_diagnostics.rs` | **新規**。起動トレース・panicフック・監視タイマー・ネイティブエラーダイアログ |
| `src-tauri/src/lib.rs` | 起動各段階の記録、`.expect()` の置換、`setup` エラーの可視化、ウィンドウ消失の記録 |
| `src-tauri/Cargo.toml` | `windows-sys` に `Win32_UI_WindowsAndMessaging` を追加（ダイアログ用。新規クレートなし） |
| `tools/windows-launch-smoke.ps1` | **新規**。S0〜S5の段階判定スモーク |
| `docs/V1_1_WINDOWS_LAUNCH_INCIDENT.md` | 本記録 |
| `docs/V1_1_RELEASE_EVIDENCE.md` | 判定更新（§8.4） |

### 8.2 起動診断（P1-01）

- 出力先: **`%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log`**（デバッグビルドの
  ログプラグインと同じディレクトリ）。256KBで `startup.log.1` へローテーション。
- 記録: 起動時刻（UTC）・PID・段階・状態・短い理由。段階は
  `main-entry` / `music-worker-mode` / `music-stream-server` / `tauri-builder` / `tauri-build` /
  `tauri-setup` / `event-loop` / `window` / `watchdog` / `panic`。
- **Tauri `setup` より前**（`main()` 直後）から書くため、プラグイン初期化前の失敗も残る。
- `panic` フックを導入。`.build()` の `.expect()` を廃止し、失敗理由を記録してから終了する
  （終了コード 3）。
- `setup` の致命的エラーは記録＋**ネイティブのメッセージボックス**で利用者に提示してから終了
  （終了コード 4）。**WebView2の初期化に依存しない**表示経路。FM07の設定不備は従来どおり
  起動失敗のまま（黙って無視しない）で、理由と対処先だけが見えるようになった。
- **監視タイマー**: `setup` が完了しない、またはメインウィンドウが消えたまま一定時間（既定45秒）経過
  した場合に、記録＋メッセージボックス＋終了（終了コード 2）。「プロセスだけ残る」状態を
  「無言のハング」から「説明のある失敗」に変える。
  → **§16 で撤回**。この自動終了は、正当に遅い起動・最小化・別ディスプレイへの移動・
  `is_visible()` の一時失敗でも正常起動を殺し得るため、**観測・記録・通知のみ**に変更した。
  現在この終了コード 2 を生成する経路は存在しない（定数のみ旧ログ解釈用に残す）。
- 制約: 診断自体の失敗は起動を止めない（すべて best-effort）。秘密値・保存内容・環境変数の**値**は
  記録しない。フレーム毎の出力はしない。Android/iOSでは無効。
- **未実装（意図的）**: フロントエンド初期化完了（S3）のIPC通知。Windows版は起動時にIPCを呼ばない
  ため、フロントを変更せずに観測する手段がない。S3はスモーク側で「未確認」として扱う。

### 8.3 起動スモークの合格条件（P1-02）

旧 `work/dsr/review4/smoke.ps1` の合格条件は
`Process.MainWindowHandle != 0 && !HasExited` の**1条件のみ**だった。
Taoはイベントループ用の可視16×16ウィンドウを先に作るため、`MainWindowHandle` はそれを指し、
**製品ウィンドウもWebView2も無い状態でPASS**していた（§8.3の旧記録がその実例）。

新 `tools/windows-launch-smoke.ps1` は次を**独立に**判定する。

| 段階 | 合格条件 |
|---|---|
| S0 | EXEプロセスが起動する |
| S1 | `startup.log` に当該PIDの `stage=tauri-build status=ok` がある（診断以前のビルドは `UNVERIFIED`） |
| S2 | 可視かつ `Tao Thread Event Target` 以外・640×360以上・IME系以外のウィンドウが存在し、**かつ**新規 `msedgewebview2` 子プロセスが存在する |
| S3 | `UNVERIFIED`（ネイティブIPCマーカー未実装） |
| S4 | `UNVERIFIED`（実機の目視が必要） |
| S5 | 観測中に自己終了せず、終了時点でS2のウィンドウが存在する |

- 16×16のTaoイベントターゲットは**常に記録するが、合格根拠にしない**。
- S2/S5を満たしても最大の結論は `SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED`。
  製品起動のPASSを名乗らない。
- 隔離は `WEBVIEW2_USER_DATA_FOLDER` のみを信頼する。`APPDATA`/`LOCALAPPDATA` の
  環境変数上書きではTauriの既知フォルダ解決は変わらない（旧スモークの「隔離」は成立していなかった）。

**実証**: 現行の `b73d458` EXEに対して新スモークを実行すると

```
product_window     = True (1296x759)
window_vanished_at = 10.9
stage_S0_process   = PASS
stage_S1_tauri     = UNVERIFIED   (診断前のビルドのため)
stage_S2_window    = PARTIAL
stage_S5_stable    = FAIL
SMOKE_RESULT=FAIL
```

旧条件ならPASSしていた挙動を、新条件はFAILと判定する。

---

## 9. 環境側の対処（オーナー判断が必要）

> **§15 で更新（2026-12-06 第2次調査）**: 以下の手順 1〜4 は**当面不要**と判断した。原因は WebView2
> ランタイムでもプロファイルでもなく、**成果物の Mandatory Label** であった（§15.4）。WebView2 の修復・
> 再インストール・プロファイル初期化は行わない。第一対処は「**ラベルを継承しない場所で起動・配布する**」
> ことである（§15.7）。ただし本番プロファイルの内容が無関係であることまでは証明していないため、
> ラベルを除いても起動しない場合に限り、この手順をバックアップ前提で再検討する。

以下は**実施していない**（ユーザーデータ・Windows設定の変更にあたるため）。

1. **バックアップ**: `%LOCALAPPDATA%\com.yutokure.yusokaiaction\EBWebView` 全体（約760MB）を
   別ドライブへ複製する。特に `Default\IndexedDB\http_tauri.localhost_0.indexeddb.leveldb` と
   `Default\Local Storage` は**ゲームの保存データ**である。
2. **WebView2ランタイムの修復**: 設定 → アプリ → Microsoft Edge WebView2 Runtime → 変更 → 修復。
   それでも改善しない場合は再インストール。ランタイムは共有コンポーネントであり、他アプリへの
   影響を事前に確認する。
3. **プロファイルの再作成**（1のみでは改善しない場合）: 手順2の後、`EBWebView` を
   `EBWebView.old` へ**リネーム**（削除しない）して起動確認。保存データは手順1の複製から
   `IndexedDB` と `Local Storage` のみ戻す。
4. いずれも実施後に `startup.log` と新スモークで再確認する。

**アプリ側で自動的にプロファイルを消す・移動する実装は行っていない。** 保存データを巻き込む
破壊的操作を、診断目的で自動実行してはならないため。

---

## 10. 軽量検証（Phase 7）

| 検証 | 結果 |
|---|---|
| `cargo check --lib` | 成功（警告2件は既存の `music_stream.rs` 由来） |
| `cargo test --lib`（全量） | **98 passed / 0 failed** |
| 起動診断の単体テスト | 9件（タイムスタンプ・識別子一致・ログ整形・ローテーション・書込不能時の無害化 等） |
| 異常系: ログ保存先へ書き込めない | テスト `trace_is_silent_when_the_directory_is_unusable` で、記録を諦めて起動を継続することを確認 |
| 診断が正常起動を壊さないこと | 変更は起動経路の記録追加と `expect` の置換のみ。`cargo test --lib` 全件通過。実機起動での確認は**未実施**（下記） |
| 新スモークの実走 | `b73d458` に対し FAIL 判定（意図どおり）。§8.3 |
| 正式ビルド | **0回**（実施しない） |

**未検証**: 修正後のネイティブEXEでの実起動。正式ビルドを行わないため、
`startup.log` の実出力・監視タイマーの実動作・ダイアログ表示は**未確認**である。
単体テストは純粋関数とファイル入出力に限られ、`setup`／イベントループとの結合は実機でしか確認できない。

---

## 11. 残存リスク

- 起動障害そのものは**未解決**。環境側の修復（§9）なしに、次回ビルドでも同じ結果になる可能性が高い。
- WebView2の自壊理由は未確定。`CHECK` 失敗の原因（プロファイル・ランタイム・GPU）を特定できていない。
- 監視タイマーは45秒で「失敗」と判断する。非常に遅い環境で正当に45秒を超えると誤検知し得る
  （`YU_STARTUP_WATCHDOG_SECS` で5〜600秒に調整可能）。
- S3（フロントエンド初期化完了）をネイティブから観測する手段が無い。次回はIPCマーカーを検討する。
- 監視タイマーは失敗時にプロセスを終了する。利用者が操作中のウィンドウを閉じた場合も
  「ウィンドウ消失」として扱うが、`CloseRequested` は記録のみで、終了は通常のExit経路を通る。

---

## 12. 次回ビルドへの引き継ぎ

1. **前提**: §9の環境修復を先に行う。修復せずに再ビルドしても起動FAILが再発する可能性が高い。
2. **確認すべき内容**:
   - `%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log` に
     `stage=tauri-build status=ok` → `stage=tauri-setup status=ok` → `stage=event-loop status=ready`
     が並ぶこと。
   - 新スモークで `stage_S2_window = PASS` かつ `window_vanished_at` が空であること。
3. **事前検証（ビルド前に可能）**: `cargo test --lib`、`cargo check --lib`、本ドキュメントの§10。
4. **推奨ビルド方法**: これまでと同じ `.\build-all.ps1 -WindowsOnly -CandidateSha <40桁SHA>`。
   ビルド回数の累積は**3回**であり、次回が4回目になる。オーナー承認が必要。
5. **起動失敗時のログ取得**: `startup.log` と `startup.log.1`、`%LOCALAPPDATA%\CrashDumps\*.dmp`、
   Applicationログ（`Get-WinEvent -LogName Application` の直近）。
6. **オーナーが確認すべき項目**: 起動してウィンドウが維持されること、タイトル画面が出ること、
   保存データが残っていること（§9の手順1の複製と突合）。

---

## 13. 実行契約

- 内部独立レビュー: **0回**
- 内部独立再レビュー: **0回**
- 新規性能探索: **0回**
- 今回のWindows正式ビルド: **0回**（累積 **3回** を維持）
- Android正式ビルド: **0回**
- マージ・タグ・Release公開・Issueクローズ・Yuto Lab更新: **未実施**
- 同梱MOD契約: **68現行 + 14復元専用版を維持**（資産・カタログ・Runtime入力は無変更）
- 一時的に作成したタスクスケジューラ登録（`YsaLaunchProbe` / `YsaSmoke`）は**すべて削除済み**

---

## 14. 後片付けとディスク

- 診断用に起動した候補EXEのプロセスは、調査終了時に**すべて停止**した（停止前に実行パスを確認し、
  `dist\frp\` 配下の候補EXEのみを対象とした。インストール済み版には触れていない）。
- ユーザーデータは不変: `EBWebView` は **2026-11-29 22:09:14** のまま、`.persisted-scope*` は
  **2026-11-29 21:58:14** のまま。本番プロファイルへの書き込みは発生していない。
- 一時ファイル（`%TEMP%\ysa-probe`・`ysa-launch-smoke-*`）は実質0MB。
- **ディスク影響**: `cargo check` / `cargo test` により共有の `CARGO_TARGET_DIR`
  （`C:\Users\youmi\.cargo-target`）へ debug 成果物が追加され、空き容量は
  **41.9GB → 31.2GB**。キャッシュは再利用可能な状態で残している（無条件削除はしない）。
  release側は 12.4GB で、次回の正式ビルド（前回実績 約2GB 増）には十分な空きがある。
  不要になった debug 成果物を消す場合は、オーナー判断で
  `cargo clean --profile dev`（`CARGO_TARGET_DIR` 指定）を実行する。
- 旧成果物・同梱MOD資産・署名鍵は**変更も削除もしていない**。


---

## 15. 第2次調査（2026-12-06）— Mandatory Label による起動阻害の確定

本節は §1〜§14 の**原因の所在に関する判定のみ**を更新する。過去の証拠・記録は削除していない。

### 15.1 きっかけ: オーナーの追加実機結果

| 成果物・条件 | 結果 |
|---|---|
| インストール済み v1.0（`%LOCALAPPDATA%\Yuソーカイアクション\yu-sokai-action.exe`） | **正常起動** |
| `dist` 内 v1.0 単体EXE | 起動失敗 |
| `dist` 内 v1.1 単体EXE | 起動失敗 |
| デスクトップへ移動した v1.0 | **正常起動** |
| デスクトップへ移動した v1.1 | **正常起動・実機プレイ可能** |

前回の比較試験（§5）は、正常対照を含め**すべて `dist\frp\…` 配下から起動**していた。
すなわち「v1.0 でも失敗する」という結果は、版の差ではなく**置き場所**の差を測っていた可能性がある。
これが本節の出発点である。

### 15.2 測定: ファイルラベルとプロセストークンを別々に取得

測定手段: ファイル側は `GetNamedSecurityInfoW(..., LABEL_SECURITY_INFORMATION)` → `GetSecurityDescriptorSacl`
→ `GetAce` で `SYSTEM_MANDATORY_LABEL_ACE`(0x11) を走査し、`ACE_HEADER.AceFlags` の `INHERITED_ACE`(0x10) で
継承/明示を判定。プロセス側は `GetTokenInformation(TokenIntegrityLevel)`。
**`icacls` は Integrity Label を表示しない**（表示されるのは DACL のみ）ため、ラベル取得に使っていない。
所有者・通常 ACL・Mandatory Label・MOTW（`Zone.Identifier`）は**別項目**として扱った。

#### ファイル・ディレクトリ

| 対象 | SHA-256 | ラベル | 継承/明示 | mask |
|---|---|---|---|---|
| リポジトリルート `…\yu-sokai-action-v1` | — | **Low (0x1000)** | **明示 (Explicit)** | 0x1 (NO_WRITE_UP) |
| `dist` / `dist\frp` | — | Low (0x1000) | 継承 | 0x1 |
| `dist\frp\v1.0.0\0f8553e…\windows\…-windows-x64.exe` | `f1a56923febf…` | Low (0x1000) | 継承 | 0x1 |
| 同上 `-setup.exe`（NSIS） | `d85841399ee0…` | Low (0x1000) | 継承 | 0x1 |
| `dist\frp\v1.1.0\c01afa6…\windows\…-windows-x64.exe` | `7609f4499874…` | Low (0x1000) | 継承 | 0x1 |
| `dist\frp\v1.1.0\03edc07…\windows\…-windows-x64.exe` | `2cd9da7ea9a2…` | Low (0x1000) | 継承 | 0x1 |
| `dist\frp\v1.1.0\b73d458…\windows\…-windows-x64.exe` | `86f8abbb09b5…` | Low (0x1000) | 継承 | 0x1 |
| 同上 `-setup.exe`（NSIS） | `164ec0dd7c72…` | Low (0x1000) | 継承 | 0x1 |
| `%LOCALAPPDATA%\Yuソーカイアクション\yu-sokai-action.exe`（v1.0 インストール版） | `a60a615f987f…` | **ラベルなし**（実効 Medium） | — | — |
| OneDrive\デスクトップ（`…\デスクトップ`） | — | ラベルなし | — | — |
| `%LOCALAPPDATA%` / `%LOCALAPPDATA%\com.yutokure.yusokaiaction` / `EBWebView` / `%APPDATA%\com.yutokure.yusokaiaction` | — | ラベルなし | — | — |
| `%TEMP%` | — | ラベルなし | — | — |
| `src-tauri\target` | — | Low (0x1000) | 継承 | 0x1 |
| `C:\Users\youmi\.cargo-target` | — | ラベルなし | — | — |

`dist` 配下の**すべての正式成果物が Low を継承**しており、デスクトップ・インストール先・
ユーザーデータ領域は**ラベルなし（実効 Medium）**である。MOTW（`Zone.Identifier`）は全成果物に無い（§3 と同一）。

#### プロセス

| 対象 | PID | トークン Integrity | 親 |
|---|---|---|---|
| 測定シェル（pwsh） | 24732 | **Medium (0x2000)** | pwsh 2204 / Medium |
| DeepSeek Harness | 4332 / 17832 | Medium | explorer 5824 / Medium |
| `dist` の Low EXE を起動したゲーム | 5476 | **Low (0x1000)** | pwsh / **Medium** |
| 同一 SHA を `%TEMP%` へコピーして起動したゲーム | 17560 | **Medium (0x2000)** | pwsh / Medium |
| Low EXE + Low ラベルの UDF | 9484 | Low (0x1000) | pwsh / Medium |

**起動元（親）はすべて Medium** である。したがって「親が Low だから子も Low」ではない。

### 15.3 判別実験（同一バイト・同一環境で条件だけを変える）

| 実験 | 条件 | 結果 |
|---|---|---|
| E1 | `cmd.exe` のコピー（同一バイト）をリポジトリ内（Low 継承）から起動 | 子トークン **Low**（`whoami`: `S-1-16-4096`） |
| E1 | 同コピーを `%TEMP%`（ラベルなし）から起動 | 子トークン **Medium**（`S-1-16-8192`） |
| E2 | Low の cmd から `%LOCALAPPDATA%\com.yutokure.yusokaiaction` / `EBWebView` / `%TEMP%` へ作成・書込み | **3か所すべて Access denied**（作成物なし） |
| E2 | 同じ操作を Medium の cmd から | **3か所すべて成功** |
| — | 参考: `EBWebView` の DACL（`icacls`） | `MYALLY\youmi:(I)(OI)(CI)(F)`。**DACL は許可している** ⇒ 拒否は **Mandatory Policy** 由来 |
| E3 | **Low EXE + Low ラベルの UDF** | **ウィンドウ 1296×759 生成、owned WebView2 あり、UDF へ 910 ファイル書込み成功** |
| E4 | Low EXE + ラベルなし UDF | ウィンドウなし、または生成直後に消失。owned WebView2 = 0 |
| — | 同一 SHA を `%TEMP%` に置いて同一方法で起動 | `Tauri Window` 1296×759、**owned WebView2 = 6**、正常終了コード 0 |

**E1 が因果の要**である。イメージファイルの Mandatory Label は**子プロセスのトークン IL を決定する**
（親が Medium でも）。**E3 は「Low であること自体は起動阻害要因ではない」ことを示す**。
阻害するのは **Low トークンからラベルなし（実効 Medium）領域への書込み**、すなわち
WebView2 のユーザーデータフォルダ作成・更新の失敗である。

### 15.4 確定した因果連鎖

1. DSH のワークスペースルート `…\yu-sokai-action-v1` に**明示的な Low ラベル**（mask=0x1 = NO_WRITE_UP）が付与されている。
2. `dist\frp\…` の成果物はそれを**継承**する（明示ラベルは付け直されていない）。
3. Low ラベルの EXE を起動すると、**起動元が Medium でも**プロセスは **Low** になる（E1、実ゲーム PID 5476 で確認）。
4. Low プロセスは `%LOCALAPPDATA%\com.yutokure.yusokaiaction\EBWebView` と `%TEMP%` に**書き込めない**（E2。DACL は許可している）。
5. WebView2 のブラウザプロセスが UDF を作成・更新できず、初期化が完了しない。ウィンドウが生成されない、または生成直後に失われる。
6. 同一 SHA-256 の EXE をラベルのない場所（デスクトップ／`%TEMP%`）へ置くと 3 が成立せず Medium で起動し、4 も成立しないため正常動作する。
7. インストール済み v1.0 が動くのも、インストール先が `%LOCALAPPDATA%`（ラベルなし）だからである。

### 15.5 更新される結論

| 旧記録 | 更新後 |
|---|---|
| §5・§6: 本番プロファイルでは初期化不能／空 UDF では WebView2 が自壊（H8/H9 を「確定」） | **原因ではなく結果**。当時の試験はすべて Low 継承の `dist` から実行していた。**交絡**であった。 |
| §4: 「エージェントのジョブ内では WebView2 が初期化されない」 | **反証**。ラベルのない場所なら**同一ジョブ内**でウィンドウと owned WebView2 6 が生成され、正常終了する。 |
| §7: 「根本原因は環境側」 | **失効**。直接原因は**成果物が明示 Low を継承**したこと。v1.0/v1.1 が同一挙動なのは H1（v1.1 固有の回帰ではない）と整合する。 |
| §9: WebView2 修復 → 再インストール → プロファイル再作成 | **当面不要**。第一対処はラベルを継承しない場所での起動・配布（§15.7）。 |
| §8.2: 監視タイマーが45秒で記録＋ダイアログ＋終了（終了コード2） | **§16 で撤回**。観測・記録・通知のみ。 |
| Chromium の `STATUS_BREAKPOINT`（`msedge.dll`） | **結果**として整合する。ただし「書込み不能」が Chromium 内部のどの CHECK に当たるかは**未確定**。 |

**確度**: 主連鎖（1〜7）は**確定**（A/B が同一バイト・同一環境で分離できている）。
Chromium 内部の CHECK 箇所、およびオーナーが 12/05 に起動した実ファイルの特定は**未確認**。

### 15.6 正常対照・異常対照

| | 異常対照 | 正常対照 |
|---|---|---|
| EXE | `dist\frp\v1.1.0\b73d458…\…-windows-x64.exe` | **同一 SHA-256 のコピー**（`%TEMP%`／デスクトップ） |
| ファイルラベル | Low（継承） | なし |
| プロセストークン | **Low** | **Medium** |
| UDF | `%TEMP%`（ラベルなし） | `%TEMP%`（同一条件） |
| 結果 | ウィンドウなし／1.1秒で消失、owned WebView2 0 | 1296×759、owned WebView2 6、正常終了 0 |
| スモーク判定 | `SMOKE_RESULT=FAIL` | `SMOKE_RESULT=PARTIAL`（旧ビルドのため S1 UNVERIFIED） |

---

## 16. 第2次調査での修正（B2/B3/B4/B5/B6）

### 16.1 起動診断（B2/B4）

`%LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log` に次を記録する。

- **アプリバージョン / ビルドSHA（`YU_BUILD_SHA`）/ 起動セッションID（UUIDv4。PID 再利用と無関係）**
- PID・起動時刻(UTC)・実行パス・作業ディレクトリ・データ/WebView2/ログの各パス
- **実行プロセスの Integrity Level**、**実行ファイルの Mandatory Label と継承/明示**
- データ領域・WebView2 領域・ログ領域への**書込み可否**（一意名の 5 バイトプローブを作成→削除。失敗時は残さない）
- 到達段階（`starting` → `builder` → `built` → `setup-done` → `loop-running` → `shutting-down` → `exited`）
- **正常終了と異常の区別**（`close_requested` / `exit_code` / `window` 状態）

方針:

- **取得失敗を Low と決めつけない**。`IntegrityLevel::Unknown`（取得不能）と `LabelLookup::Unlabeled`
  （ラベルなし）と `Unreadable`（読めない）を分離。`is_at_most_low()` は Unknown に false。
- **Low でも必要資源へ書けるなら通常起動を維持**する。書込み不能＋Low のときだけ、原因と
  **安全な対処**（ラベルのない場所へ置く等）を記録・通知する。
- 禁止事項は実装していない: 自動UAC昇格 / `runas` 自動再起動 / ACL・ラベルの自動緩和 /
  Low から Medium 保存領域へ書けるようにする変更 / WebView2 サンドボックス無効化 /
  保存領域の自動初期化・移動。
- ログ品質: 開始/成功/失敗の区別、`startup.log.lock`（`create_new`、10秒超は放棄）で
  複数プロセス書込みを直列化、256KB で `.1` へローテーション、書込み失敗時は
  **そのパスを「利用可能」と偽らず** `<unavailable>` と理由を表示、`*cert*`/`token`/`secret`/`password` 等の
  `key=value` を `<redacted>`。**音楽ファイルワーカーの stdin/stdout を汚さないことをテストで固定**。

### 16.2 起動監視の自動強制終了の撤回（B3）

- `spawn_watchdog()` を削除し `spawn_observer()` に置換。`ObserverVerdict` に**「終了」を表す variant が存在しない**
  （構造的に強制終了できない）。ソース走査テストでも `spawn_observer` 本体内に `process::exit` が無いことを固定。
- **Tauri Builder より前**（`probe_environment` → `BootTrace::begin` → `spawn_observer` → `builder.build()`）から観測する。
  build 中のハングも記録対象になる。
- **監視スレッドは Tauri を呼ばない**。ウィンドウ状態はメインスレッドが `sample_window` で採取し
  アトミックに公開する。`is_visible()` の失敗は **`Unknown`**（非表示扱いしない）。**最小化は正常状態**。
- 区別する状態: `not-sampled` / `absent` / `visible` / `minimized` / `hidden` / `unknown` / `destroyed` と、
  verdict `wait` / `running` / `shutdown` / `window-lost` / `startup-delayed` / `window-not-observed` / `window-state-unavailable`。
- 通知は**1回だけの非致命ダイアログ**（`YU_STARTUP_NOTICE=0` で抑止）。**プロセスは終了しない**。
- 既存契約を維持: `RunEvent::Exit` での音楽サーバ停止・スキャンジョブ停止・FM07 shutdown、
  FM07 設定不備の fail-closed（`report_fatal` / 終了コード 4）、ビルド失敗時の終了コード 3。
- 旧終了コード 2（`EXIT_STARTUP_TIMEOUT`）は**どの経路も生成しない**（旧ログ解釈用に定数のみ残置）。

### 16.3 スモーク判定の改善（B6）

`tools/windows-launch-smoke.ps1`（純粋関数は `tools/lib/windows-smoke.ps1`）。

- **所有権**: 候補 PID の**子孫**であること **かつ** `--user-data-dir` が本スモーク指定の UDF と一致すること。
  **プロセスの新規生成だけを所有権の証拠にしない**。他アプリの WebView2 は `foreign` として除外（実測12件を除外）。
- S0 で対象EXEの **PID・起動時刻・実行パス** を記録。Tao の 16×16 イベントターゲットは**記録のみで合格根拠にしない**。
  製品ウィンドウは 640×360 以上 **または最小化**（最小化時の (-32000,-32000) 問題を回避）。
- **セッション対応**: `startup.log`（`.1` も連結）から PID＋起動時刻以降の最初の `session=` を採用。
  診断を持たない旧EXEは `legacy` として **S1/S3 を UNVERIFIED**。PID 再利用で誤認しない。
- **観測不能と障害の区別**: ウィンドウ列挙例外・観測失敗は `OBSERVATION_UNAVAILABLE` → `UNVERIFIED_OBSERVATION`
  （FAIL と断定しない）。
- **停止と自己終了の区別**: `self_exited` / `stopped_by_smoke` / `forced_stop` を別項目に。
  **通常終了（ウィンドウ表示後の exit 0）は失敗扱いしない**。終了は `CloseMainWindow` 優先。

実走結果:

```
dist の Low EXE        : product_window=True → window_vanished_at=1.1, owned=0            → FAIL（オーナー症状を再現）
同一SHA・ラベルなし     : owned=6 confirmed=5, window_at_end=True, 正常終了 0              → PARTIAL（旧ビルド: S1 UNVERIFIED）
新デバッグビルド        : S1=PASS, S2=PASS, S5=PASS                                        → PARTIAL_S3_S4_UNVERIFIED
```

### 16.4 配布基盤（B5）

`build-all.ps1` と新規 `tools/windows-release-integrity-check.ps1`。

- ビルド環境のトークン Integrity と、成果物ディレクトリ／各成果物（単体EXE・NSIS インストーラー）の
  **Mandatory Label を別項目で記録**。ハッシュとラベルも別項目。MOTW も別項目。
- **意図しない Low の継承を検出したら正式配布可能と判定しない**: release 経路では publish 前に `throw`。
  開発経路では警告のみ。`build.json` に `integrity`（verdict / buildEnvironment / artifactDirectory /
  artifacts / findings）を追加。
- **ラベル・ACL の自動変更、昇格、WebView2 サンドボックス無効化は行わない**（スクリプトに
  `setintegritylevel` / `Set-Acl` / `runas` は存在しない）。
- 既存候補 `b73d458` に対する読み取り専用検査の実測:

```
integrity_verdict = blocked / blocking_count = 2 / warning_count = 1   (exit 1)
[blocking] low-artifact: …Yu-Sokai-Action-v1.1.0-windows-x64.exe is Low (Inherited) … NOT distributable
[blocking] low-artifact: …-setup.exe is Low (Inherited) … NOT distributable
```

### 16.5 変更ファイル（Track B）

| ファイル | 内容 |
|---|---|
| `src-tauri/src/windows_integrity.rs`（新規） | トークン IL・ファイルラベルの P/Invoke 測定、分類・案内の純粋関数、書込みプローブ |
| `src-tauri/src/startup_diagnostics.rs` | 環境記録・session・観測者（強制終了なし）・ログ品質・テスト追加 |
| `src-tauri/src/lib.rs` | 環境測定→観測者を Builder 前へ、位相/ウィンドウ採取、`note_exit`、watchdog 撤去 |
| `src-tauri/src/music_stream.rs` | **テスト専用** `test_temp_root()` のみ（Low の target で `%TEMP%` に書けないため。製品コード不変） |
| `src-tauri/Cargo.toml` | 既存 `windows-sys` に `Win32_Security_Authorization` を1つ追加（**+1/−1、新規クレートなし、`Cargo.lock` 不変**） |
| `tools/windows-launch-smoke.ps1` / `tools/lib/windows-smoke.ps1` | 所有権・UDF・セッション・最小化・観測不能・停止区別 |
| `tools/lib/windows-integrity.ps1` / `tools/windows-integrity-probe.ps1` / `tools/windows-integrity.tests.ps1` / `tools/windows-release-integrity-check.ps1` | ラベル/トークン/MOTW 計測、B1 測定 CLI、87 アサート、配布可否検査 |
| `build-all.ps1` | 環境/ディレクトリ/成果物ラベル検証、`build.json.integrity`、Low 成果物の release fail |

### 16.6 検証（本節分）

| 検証 | 結果 |
|---|---|
| `cargo test --lib`（最終ソース、統括実行） | **120 passed / 0 failed / 0 ignored** |
| `pwsh -File tools/windows-integrity.tests.ps1` | **87 assertions PASS** |
| `tools/windows-release-integrity-check.ps1`（`b73d458`） | `blocked` / blocking 2 / exit 1（意図どおり） |
| スモーク実走 | 上記 3 条件（FAIL / PARTIAL / PARTIAL_S3_S4_UNVERIFIED） |
| デバッグビルド実走 | `startup.log` に `stage=environment` / `stage=integrity` / `tauri-build` / `tauri-setup` / `event-loop` / `window` / `shutdown` を確認 |
| Windows 正式ビルド | **0回**（累積 3回を維持） |

### 16.7 配布への影響（重要・オーナー作業）

**`build-all.ps1` は Low を継承した成果物を公開前に拒否する。現在のワークスペースは明示 Low であるため、
この場所でビルドした成果物は必ず Low を継承し、正式配布可能と判定されない。** これは意図した fail-closed である。

次回（第4回）正式ビルドの前提:

1. **ラベルを継承しない場所でビルドする**（推奨）。例: リポジトリを Low でないドライブ／フォルダへ複製してビルドする。
2. あるいは、ビルド後にオーナーが**明示的に**成果物のラベルを設定する（サンドボックス境界の変更に当たるため、
   自動化しない。実行するかはオーナー判断）。
3. いずれの場合も `tools\windows-release-integrity-check.ps1 -ArtifactDir <候補>\windows` で
   **`integrity_verdict` が `blocked` でないこと**を確認してから配布する。

### 16.8 通常ユーザー環境での確認手順（未実施）

1. `tools\windows-release-integrity-check.ps1 -ArtifactDir <候補>\windows` が `blocked` でないことを確認。
2. 単体EXEを**ラベルのない場所**（ダウンロード／デスクトップ）へコピーして起動する。**`dist` 配下から直接起動しない。**
3. `startup.log` に `session=`、`stage=integrity detail="process=medium image_label=none …"`、
   `stage=tauri-build status=ok`、`stage=tauri-setup status=ok`、`stage=event-loop`、最後に `stage=shutdown` が並ぶこと。
4. `pwsh -File tools\windows-launch-smoke.ps1 -Exe <コピー> -ProfileMode Production` で S1/S2 を確認
   （本番プロファイルを使うためオーナー判断）。
5. 起動しない場合は `startup.log` / `startup.log.1` / `%LOCALAPPDATA%\CrashDumps\*.dmp` と Integrity 判定を添えて報告する。
   **昇格・ラベル変更は行わない。**

### 16.9 未確認・残存リスク（PASS と報告しない）

- 修正後ネイティブEXEでの実起動（正式ビルドを行わないため）。監視ダイアログの実表示は正常起動では発火しないため未実走。
- 本番プロファイルでのスモーク、NSIS インストーラーの実行（ラベルのみ測定）。
- Chromium 内部の CHECK 失敗箇所とダンプの直接因果。オーナーが 12/05 に起動した実ファイルの特定。
- ログ領域自体が書けない場合の `BootTrace=None` 経路（単体テストのみ）。
- S3（フロントエンド初期化完了）をネイティブから観測する手段は依然なし（UNVERIFIED）。
- 書込みプローブは一意名の 5 バイトファイルを作成→削除する。プロセスが作成と削除の間に強制終了された場合、
  `EBWebView` に `.yu-write-probe-<pid>-<n>` が 1 個残り得る（無害・隠しファイル）。
- 本調査で判別実験のため `%TEMP%` に自作した使い捨て UDF を一時的に Low へ設定した（**強化のみ**、実験後に削除）。
  サンドボックス境界の緩和は行っていない。ユーザーデータ（`EBWebView`）のタイムスタンプは前後で不変。
