# Fixed Map 200 — Authoring Layout & Package Contract

**Version:** 2.0 design revision / 2026-09-24  
**Gate:** FM-01 historical COMPLETE; FM-04 fixed-tile v1.0 contract COMPLETE; FM-05 runtime PENDING  
**Master plan:** `docs/FIXED_MAP_200_MASTER_PLAN.md`  
**Runtime design:** `docs/FIXED_MAP_200_TILE_RUNTIME_CONTRACT.md`

---

## 1. Decision and status

200枚の完成背景画像を出荷する旧方針を撤回する。作者が床・壁・Object・Decoration・通行意図を座標で指定し、ゲームが共有タイル／デコ資産を参照して描画する **fixed-tile** を標準とする。スクリーンショットとcontact sheetはレビュー証拠であり、通常のマップ描画用資産ではない。

FM-01で完了した「20独立パック」「Authoring ID→Runtime ID」「art/generated/reportsの分離」「空の非出荷スケルトン」は維持する。FM-01で採用した「配置をBase/Foreground PNGへ焼く」は失効した。FM-04でfixed-tile v1.0の形式を凍結した。ただしFM-05未着手のため現行MOD 3.0ではロードできない。既存の`fixed-image`サポートは削除しない。

## 2. Existing runtime evidence

- `src/mods3/validation.js`は現時点で`fixedMap.kind === "fixed-image"`のみ許可する。
- `src/mods3/package-loader.js`の`compileFixedMaps()`は全fixedMapに`imageMap.base`と`imageMap.collision`を要求する。
- `src/mods3/runtime.js`の`createFixedWorld()`は画像方式の衝突グリッドからfragmentを生成する。
- `src/worldgen3/map-fragment.js`には床・壁・Object・Decorationの配列／Bindingと衝突マスクがある。`FixedWorldMap`はfragmentを受け取る。`src/worldgen3/generator-registry.js`の`kind: "fixed"`は簡易衝突レイアウトであり、手配置の要件を満たさない。
- Rendererがfixed-tileで既存の通常タイル描画経路を選び、静的装飾を期待どおり描くかは**未検証**。FM-05で統合テストする。

package schema、loader/compiler、`createFixedWorld()`側のdispatch、描画経路の接続に限定した共通基盤作業をFM-04/05で行う。描画方式を切り替えるだけで済むと断定しない。

## 3. Identity and ownership

| 用途 | 例 |
|---|---|
| Production Gate / authoring pack | FM-10 / FM10 |
| Canonical authoring map | FM10-01 |
| Runtime pack | fixed-map-200-fm10 |
| Runtime local map | fm10-01 |
| Qualified map | fixed-map-200-fm10:fm10-01 |

**1 Production Gate = 1 Theme Pack = 1 package = 10 maps**。20パックは各自のmanifestとマップデータを所有する。共通schema・adapter・描画接続・検証器はFM-04/05、全パック共通の選択導線はFM-30が所有する。FM-10〜29は他パックや共通基盤を編集しない。

## 4. Proposed package layout

~~~text
art/fixed-map-200/<pack-source-dir>/<canonical-map-id>/
  layout source / authoring metadata / optional source art

generated/fixed-map-200/fixed-map-200-fm10/
  manifest.json
  maps/
    fm10-01.json
    ...
    fm10-10.json

reports/fixed-map-200/fm10/
  fm10-01/review.json
  fm10-01/screenshot.png
  fm10-01/collision-overlay.png
  pack-review.json
  contact-sheet.png
~~~

1マップ1 JSONと`manifest.content.fixedMaps`のper-map pathを維持する。FM-04で配置データは1マップ1 JSONへ内包すると凍結した。各JSONは2 MiB以下、面積65,536セル以下。上記は目標配置であり、現行ローダーで有効なサンプルではない。

マップごとの`base.png`、`foreground.png`、`collision.bin`、`regionMap.png`はfixed-tileの**必須成果物ではない**。collisionは配置データとObject footprintから決定的に導出し、検証用overlayを別途生成する。個別画像が不可欠な演出は共有asset参照または明示した局所assetとして個別審査する。fixed-imageへ暗黙fallbackしない。

## 5. Shared assets and manifest

- Core Visual、Standard Tiles、Fantasy Realmsは実際のasset IDとruntime解決方法をFM-04で照合する。608件が全パックから無条件で参照できるとは仮定しない。
- 共通atlasは所有パックから参照し、20パックへ複製しない。必要なMOD依存をmanifestへ明示し、欠落はロード時に明示的エラーとする。曖昧なID、private path、暗黙fallbackを禁止する。
- 各パックの`content.fixedMaps`と`exports.fixedMap`は従来のper-map ID方式を意図する。schema追加後に実際のloader / package limitで検証する。
- 既存`examples/fixed-map-200-pack-template/`は当時の**0リソース非出荷fixture**。新fixed-tileの実例と解釈しない。FM-04で実在Core IDの非出荷fixtureを examples/fixed-map-200-fm04-nonshipping/ に追加した。FM-05でローダーE2Eの正常・異常fixtureへ昇格する。

## 6. Authoring / compilation boundary

~~~text
authoring source (座標・資産ID・collision intent)
  → bounded schema validation and deterministic compilation
  → fixed-tile resource and binding tables
  → MapFragment (floor / wall / object / decoration / collision)
  → FixedWorldMap + normal tile visual resolution
  → existing gameplay entry / review evidence
~~~

行優先、原点、マス範囲（v1のterrain 0は拒否）、Object footprint、Binding index、素材IDと欠損依存の解決、衝突の優先順位は`FIXED_MAP_200_TILE_RUNTIME_CONTRACT.md`に従う。Review AnchorとProtected Routeの**経路注釈**はQA用であり、新たなゲーム効果にはしない。

各セルの基本表現は既存fragmentの上限に合わせ、地形1、Object最大1、Decoration最大1から開始する。重ね合わせ・上部表示・多セル演出が必要なときはFM-06で実証し、対応できなければ共通拡張を別Gateで決める。既存visualSceneが全ケースを満たすとは仮定しない。

### 6.1 Authored spawn (Amendment A1)

A layout source may carry an optional top-level `spawn: { "x": <int>, "y": <int> }`. `layout-compiler.mjs` copies it unchanged into the fixed-tile resource; the production validator and the fixed-tile compiler decide whether it is legal (floor, not under a blocking footprint, inside the main explorable region, not on the outer wall). Do not edit generated JSON by hand: change the design script, regenerate the layout, then rebuild the package. `tools/fixed-map-200/design/painter.mjs` `toSource()` accepts `spawn`; FM-16 derives it from `review.anchors.entry`. See `FIXED_MAP_200_TILE_RUNTIME_CONTRACT.md` section 5.

## 7. Validation and delivery

**FM-04/05 共通基盤:** 画像方式の後方互換、固定タイルresourceの厳格なschema/asset/path/サイズ検証、負のBinding indexと配列長不一致の拒否、欠損依存の診断、同一入力の決定的コンパイル、`FixedWorldMap`接続、描画経路とSave/Loadの回帰。

**FM-06/07 実証:** 宿屋・駅前・大聖堂で実パックの読み込み、通行、素材表示、ランドマーク表現、Android相当環境のFPS/メモリ/ロード時間、compressed package byte、依存assetの増分を測定。画像方式との比較は同条件・同端末で行う。合否の数値閾値は測定前にFM-07で固定する。

**FM-10〜29 Content QA:** 10件ロード、ID一意、参照解決、寸法／Binding／collision整合、Review Anchor接続、視認性、パック内差異、他パック・core無変更。詳細は`FIXED_MAP_200_QA_CONTRACT.md`。

Production Gateの解放条件はFM-07P（Content Production Readiness）PASS（2026-10-17 amendment: COMPLETE済み）。Release側の義務はFM-07R（Release Certification）が継続する。FM-01完了履歴は残すが、新しい入出力契約の成立を過去の完了記録から推定しない。
