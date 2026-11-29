# Yuソーカイアクション WorldGen・Visual MOD 3.0 正式規格

版：3.0.0  
API：`3.0`  
対応Runtime／Kernel：`3.3.0`
種別：`map-visual`  
状態：規範仕様

## 1. 目的と適用範囲

MOD 3.0は、戦闘、敵、成長、操作、進行を維持したまま、マップ形状と視覚・音響表現を宣言的に拡張する規格である。

MODが定義できるのは次の範囲に限る。

- fixed／chunked空間と安全な地形生成。
- biome、床・壁material、object／decoration、背景、fixed image、animation。
- 環境particle、lighting、fog、定義済みscreen effect。
- BGM、環境loop、one-shot、positional environment audio。

敵、ボス、敵AI、ダメージ、状態異常、EXP、アイテム、宝箱、罠、移動速度、ワープ、イベント、クエスト、ゲーム進行は定義できない。見た目が溶岩・氷・毒・コンベア・罠でも、ゲーム効果は発生しない。

本文の「必須」「禁止」「上限」は規範要件である。

## 2. パッケージ

拡張子`.yuactionmod`のZIPで、ルートにUTF-8の`manifest.json`を置く。

```json
{
  "api": "3.0",
  "kind": "map-visual",
  "id": "example-pack",
  "name": "Example Pack",
  "version": "1.0.0",
  "author": "Author Name"
}
```

- `api`は`3.0`、`kind`は`map-visual`。
- `id`とlocal IDは`^[a-z0-9][a-z0-9_-]{0,63}$`。
- `version`はSemVer 2.0.0。
- 公開resourceは登録時に`pack-id:local-id`へ名前空間化する。
- 同じ型のlocal ID重複はpack拒否。
- 同一`id`／`version`で内容hashが異なるpackは同一物として上書きしない。

標準ディレクトリ：

```text
manifest.json
locales/*.json
generators/*.json
biomes/*.json
visuals/*.json
audio/*.json
maps/*.{json,bin,png}
realms/*.json
recipes/*.json
assets/tiles/*.{png,webp,jpg,jpeg}
assets/maps/*.{png,webp,jpg,jpeg}
assets/props/*.{png,webp,jpg,jpeg}
assets/particles/*.{png,webp,jpg,jpeg}
assets/backgrounds/*.{png,webp,jpg,jpeg}
assets/foregrounds/*.{png,webp,jpg,jpeg}
assets/audio/*.{ogg,webm,mp3,wav}
```

任意JavaScript、HTML、CSS、SVG、GLSL、WASM、実行可能ファイル、外部URLは受理しない。

任意の翻訳ファイルは `locales/<LTAの登録ロケールID>.json` に、表示キーとプレーンテキストの2要素配列を並べて配置する。`pack.name` と `pack.description`、自身が定義したリソースの `<resourceType>.<localId>.name` と `.description` を指定できる。

```json
[
  ["pack.name", "静かな森"],
  ["generator.quiet-grove.description", "木立を抜ける小道を生成します。"]
]
```

名前は120文字、説明は2,000文字まで。1ファイルは1,024件・32 KiBまで、1パック内の翻訳ファイルは合計256 KiBまで。重複・未登録のキー、他のパックのキー、HTML、変数を含むファイルは翻訳部分だけを読み飛ばす。未翻訳の値は互換ロケール、日本語、既存の表示名・説明の順に解決する。翻訳ファイルは生成定義・依存解決の入力とせず、配布ファイルの物理ハッシュではその他のファイルと同様に検証する。

## 3. resource collection

manifest inlineまたは`content`で分割JSONを列挙する。

| collection | resource type |
|---|---|
| `generators` | `generator` |
| `modifiers` | `modifier` |
| `biomes` | `biome` |
| `materialSets` | `materialSet` |
| `imageAtlases` | `imageAtlas` |
| `visualScenes` | `visualScene` |
| `decorationSets` | `decorationSet` |
| `animations` | `animation` |
| `particleEmitters` | `particleEmitter` |
| `audioScenes` | `audioScene` |
| `fixedMaps` | `fixedMap` |
| `realmProfiles` | `realmProfile` |
| `palettes` | `palette` |
| `assetCollections` | `assetCollection` |
| `generatorTemplates` | `generatorTemplate` |
| `catalogRecipes` | `catalogRecipe` |
| `objectSets` | `objectSet` |
| `audioAssets` | `audioAsset` |

同一pack参照はlocal ID、coreまたは他packは`pack:id`を使う。外部pack resourceはexport済みかつimport側allow-listに含まれるものだけ参照可能。

## 4. 安全性と容量

ZIPは絶対パス、ドライブ名、`..`、重複名、暗号化、分割ZIP、ZIP64、store／deflate以外、CRC不一致、100倍超圧縮率、2048件超entryを拒否する。

JSONは外部URL、`data:`、`javascript:`、HTML断片、prototype汚染key、任意コード、ゲームルールfield、Schema外fieldを拒否する。

### 通常pack

- ZIP 64MB以下。
- 展開後128MB以下。
- 画像1件16MB以下、各辺4096px以下。
- 音声1件24MB以下。
- fixed各辺512cell以下。

### `mediaProfile: "large"`

- ZIP 192MB以下。
- 展開後384MB以下。
- 画像1件24MB以下、各辺8192px以下。
- 音声1件32MB以下。
- fixed各辺1024cell以下。

Blob URLは不要時に解放する。

## 5. 空間

### fixed

全体を生成し、描画時だけchunk化する。外周は壁。攻略に使う最大連結床領域は4方向で12cell以上必要。

### chunked

`chunkSize`は16／32／64、既定32。負座標を含む。各chunkは次の組から決定的に生成する。

```text
worldSeed + generatorId + chunkX + chunkY + generationPass
```

訪問順、cache、描画時刻、ゲーム用RNGに依存してはならない。地形は無限に生成できるが、敵・階段・探索率の分母は本体が管理する有限攻略圏だけを使う。

## 6. MapFragmentと合成

Runtime 3.1のMapFragmentは次を持つ。

```text
MapFragment
├─ bounds {x,y,width,height}
├─ floorMask: Uint8Array
├─ wallMask: Uint8Array
├─ biomeMap: Uint16Array
├─ floorMaterialMap: Uint16Array
├─ wallMaterialMap: Uint16Array
├─ objectMap: Uint16Array
├─ decorationMap: Uint16Array
├─ objectCollisionMask: Uint8Array
├─ protectedRouteMask: Uint8Array
├─ floorBindings[]
├─ wallBindings[]
├─ objectBindings[]
├─ decorationBindings[]
├─ decorationCandidates[]
├─ backgroundHints[]
├─ visualTags
└─ compatibility?
```

`floorMask`と`wallMask`は同一cellで同時に1にできない。`objectCollisionMask`は床／壁maskとは独立した追加collision channelであり、Core Visualの見た目やtraitから自動的に生成してはならない。

Fragment合成時、binding tableはasset ID、appearance、state、variant、collision、orientation、attachmentを含むstable keyで統合し、local numeric indexを再採番する。

| 操作 | 規範動作 |
|---|---|
| `base` | target全体を未指定へ戻し（床／壁collision、biome、floor／wall material、object、object collision、decoration、protected route、cell／global metadataを含む）、入力を新しい土台として適用する |
| `replace` | 入力指定cellを置換する |
| `carve` | 入力の床cellだけを床にする |
| `fill` | 出力未指定cellだけ入力で埋める |
| `union` | 通行床の和集合 |
| `intersect` | 両方が床のcellだけ床として残す |
| `subtract` | 入力床cellを壁へ変換 |
| `overlay` | collisionとvisual channelを重ねる |
| `visual` | floor／wall collisionを変えずvisual channelを重ねる（protected routeは変更しない） |
| `decorate` | 非衝突の装飾候補metadataを追加する |
| `modify` | pipelineの現在Fragmentへ宣言済みTerrain Modifierを適用する |

各操作はsourceがsemanticにclaimしているcellにだけ作用する。空のsource cellは`biomeMap`、`floorMaterialMap`、`wallMaterialMap`、`objectMap`、`decorationMap`、`objectCollisionMask`、`protectedRouteMask`を0や空値で上書きしない。collision効果とcontent効果は同一のper-cell predicateで決まり、操作が選択しなかったcellへcontentだけを書くことはない。

床を壁へ変換する操作（`base`、`replace`、`overlay`、`fill`、`union`、`intersect`、`subtract`、finalize）は、そのcellのfloor material、object、object collision、decoration、protected routeを同じ操作内でclearする。protected route cellは床でありobject collisionを持たない。壁cellは宣言済みwall bindingを、床cellは宣言済みfloor bindingを参照する。fragmentが自身のfloor／wall bindingを1つも宣言していない場合、そのmaterial indexの所有者は外部のmaterial namespace（Legacy numeric material set／scene material set）であり、この規則のためにCore neutral bindingを挿入しない。

metadataのmerge方針は操作ごとに定める。`base`はtargetのcell metadataとglobal metadataをresetしたうえで入力から再構築する。`backgroundHints`と`visualTags`は加算操作（`base`、`replace`、`overlay`、`visual`、`carve`、`fill`、`union`、`decorate`）だけがmergeし、`subtract`／`intersect`はmergeしない。`decorationCandidates`は操作が実際に適用したcellのものだけをmergeし、壁化・消去されたcellにanchorを持つcandidateは除去する。dedupeはproperty順に依存しないcanonical keyで行い、最初の出現順を保つ。

`unspecifiedCollision`は0または1だけを許可し、それ以外はerrorとする。

最終化時、未指定のfloor／wall cellは既定collisionへ変換する。fixed border強制時は外周object collisionも除去する。

## 7. 生成構成

- `single`
- `selection`
- `biome-mix`
- `pipeline`（最大32 pass）

旧生成器はWhole Map／Region／Macro Regionへ分類する。Macro Regionは4×4生成chunkを単位として旧方式を実行し、隣接pairで共通connection portを決定する。

## 8. 安全生成DAG

graphは最大256node、参照深さ64、循環禁止。入力はnode参照かJSON literal、parameterはSchemaで許可された有限値だけ。

対応node群：Field、Numeric、Mask、Terrain。現行実装は`src/worldgen3/node-registry.js`を正とする。

### 8.1 Generation Workerの適合範囲

`src/worldgen3/generation-worker.js`は同じDAG evaluatorをmodule Workerで実行できる。ただしRuntime 3.1の現行Worker応答は、次のtyped arrayだけをtransferableとして返す。

```text
floorMask
wallMask
biomeMap
floorMaterialMap
wallMaterialMap
```

対応ノード：

- Field：`value-noise`、`gradient-noise`、`fractal-noise`、`ridged-noise`、`cellular-noise`、`voronoi`、`domain-warp`、`radial-distance`、`line-distance`、`spline-distance`、`directional-noise`、`periodic-pattern`。
- Numeric：`add`、`subtract`、`multiply`、`min`、`max`、`clamp`、`absolute`、`remap`、`curve`、`terrace`、`blend`。
- Mask：`threshold`、`range`、`union`、`intersection`、`difference`、`invert`、`expand`、`erode`、`smooth`、`remove-islands`、`fill-holes`。
- Terrain：`cave`、`rooms`、`maze`、`cellular-cave`、`cave-worm`、`island-field`、`continent`、`river-pattern`、`road-pattern`、`ring`、`spiral`、`grid-city`、`voronoi-city`、`corridor-network`。
```

加えて`decorationCandidates`、`backgroundHints`、`visualTags`は通常objectとして返す。

現時点では、`objectMap`、`decorationMap`、`objectCollisionMask`、4種のbinding tableをWorker responseへ直列化していない。したがって、Runtime 3.1の完全なMapFragment contractをWorkerだけで満たすとは規定しない。

また通常ゲーム起動経路は`GenerationWorkerClient3`を必須経路としていない。WorkerをRuntime標準経路へ統合する場合、main-thread evaluatorとのcollision hash、semantic binding、object channel、reachability、決定性を再検証しなければならない。

## 9. 依存・export・再現性

importはパックID、SemVer範囲、required、allow、fallbacksを宣言する。必須依存の欠落、version不一致、依存循環、未export参照は利用パックを無効化する。

任意依存が欠落した場合、`generator`、`modifier`、`biome`、`fixedMap`参照には明示fallbackが必要である。視覚・装飾・音響はfallbackがなければ省略できる。

現在のMOD構成で解決した視覚・音響参照は、描画、音声、Workshopの素材検証で共用する。任意依存の対応版がない場合は参照元パックの `fallbacks` をたどる。代替先にも参照元パックの利用方針、外部依存の許可、対象資源の公開範囲を適用する。代替指定の連鎖が欠損・不許可・循環に至った場合、Workshopでは素材を利用不可として扱う。Atlasを宣言どおり省略した床・壁は、地形・衝突を保ったまま定義の色・描画を使う。代替Atlasを使用する場合は、実ページと参照矩形を検証する。保存される制作参照は元の安定IDを使い、MOD構成の世代が変わった時に代替の適格性を再検証する。

有効化できるversionはパックIDごとに1件である。新規出撃時に、次を正規順で固定して`modSetHash`を計算し、チェックポイントへ保存する。

```text
pack id/version/integrity
resolvedGeneratorSet
resolvedModifierSet
resolvedBiomeSet
resolvedVisualSet
resolvedAudioSet
generatorVersion
worldSeed
```

Runtime 3.1以降では、Core Visual／Standard Tiles参照を含む場合、Catalog version／hash、正規化appearance、Standard Tiles version／atlas hash／resource manifest hashもhash入力へ含める。出撃後にパックを追加・無効化しても当該出撃の結果を変えず、チェックポイントが参照中のパックversionは削除できない。

## 10. Visual Scene

描画順：

1. Far Background
2. Parallax Background
3. Fixed Map Base Image
4. Ground
5. Ground Overlay
6. Decals
7. Lower Decorations
8. Actors and Enemies
9. Upper Decorations
10. Foreground Image
11. Environment Particles
12. Lighting
13. Fog
14. Color Grading
15. Screen Overlay
16. Combat UI

MODが定義できるのは1〜15。Actors／Enemies／Combat UI／Core Game SFXは本体所有。

床・壁materialは画像rect、variation、`connectGroup`、`transitionPriority`、procedural overlay等を持てる。8近傍をBLOB47へ正規化する。

装飾などのVisual Recipeの`filters.includeBiomes`と`filters.excludeBiomes`は、Biome IDをパック所有者まで含めて照合する。ローカルIDはRecipe Setを定義したパックに所属する。別パックを参照する場合は`pack:biome-id`を使う。双方に一致したセルは除外する。Biome IDのないセルでは、既存の数字による指定をBiomeインデックスと照合する。

## 11. Environment FXと視認性

粒子はscreen、world、biome、tile、edge、prop、background、foregroundへ配置できるが、戦闘状態を参照できない。

- PC既定500粒子。
- タッチ240。
- 低演出120。
- emitter最大32。
- 小物付属emitter最大64。

利用者の暗さ、点滅、発光、screen effect軽減、粒子密度設定を常に優先する。

## 12. fixed image map

Base image、Collision Grid、任意Foreground、Decoration、Lighting、Audio Sceneから構成する。collisionはJSON、RLE、bitset、専用binary、1px=1cell二値PNGに対応する。

標準binaryはmagic `YUCG`、version 1、little-endian width／height、行優先・LSB first wall bitset。

## 13. Audio Scene

フロアのBGMは、generatorのAudio Scene、Visual Sceneの直接指定、Visual Sceneが参照するAudio Scene、pack標準のAudio Sceneの順に、最初に見つかったBGM指定を採用する。指定がない場合は本体BGMを使う。

Audio Sceneは曲の `bgm`、本体BGMを指定する `bgmPolicy: "core"`、環境音や静寂を主体とする `bgmPolicy: "silent"` のいずれかを指定できる。既存のBGM指定を持たない環境音Sceneでは本体BGMとの併用を維持する。独自BGMが選ばれたフロアでは読み込み中も本体BGMを待機させ、その曲が読み込めない場合は同じフロアの本体BGMへ切り替える。

- 基礎環境loop最大4。
- biome loop最大4。
- positional loop最大8。
- one-shot同時最大4。

MODはCore Game SFXを変更できない。

## 14. 後方互換

MOD 2.1は3.0内部形式へ変換する。旧YuローグライクMODは同梱済み・利用者信頼済みcodeだけを互換hostで実行する。

外部`.yuactionmod`からJavaScriptを実行する経路は設けない。

## 15. pack管理・編集・適合性

IndexedDBはpack ID、version、integrity単位で保存する。同一IDの複数version保存は可能だが有効化は1件だけ。

Sandboxはpack検査、install、enable/disable、dependency診断、各resource preview、fixed image collision editor、3.0 ZIP exportを提供する。

## 16. Runtime 3.1のCore Visual機能

API `3.0`は維持し、feature gateで加算する。

- `semantic-material-bindings-v1`
- `core-procedural-assets-v1`

`core:` namespaceは組込みでimport不要。Catalogは床96、壁64、object192、decoration256、合計608と31 theme presetを持つ。

第三者packは公開ID、theme、palette、HSV、tint、state、variant、orientation、attachment、collisionを指定できる。raw SVG、任意path、JavaScript、Canvas command、独自DSL注入、未知core IDは拒否する。

固定タイルのCore床・壁bindingに限り、`appearance.solidSurface: true` で平面仕上げを指定できる。床は `base`、壁は `outline` の色を使い、既存の配色、HSV、tintを引き続き適用する。省略時は素材固有の模様を描画する。

外観適用順：asset default → theme preset → Visual Scene → state → binding palette → HSV → tint。

## 17. Standard Tiles 1.1

`yu-standard-tiles` 1.1.0は既存atlasをbyte不変で公開する。

- surface 30。
- 専用wall 18。
- surface `.as-wall` alias 30。
- 合計1,496 rect。
- Image Atlas／Material Set／Visual Scene／Resource Manifestを提供する。

## 18. WorldMap semantic contract

`WorldMap.tileAt()`は従来collision値を維持し、floor／wall material ID、object ID、object collision、decoration ID、state、variant、effective appearanceを返す。

minimapと`render_game_to_text()`も色ではなくsemantic IDとminimap roleを参照する。 Material Setが `minimap` に役割別の色を定義した場合はその色を使う。明示された既知の役割に配色指定がなければ標準の役割色を使い、役割未定義の互換素材は素材色を使う。

既存の標準14生成と旧447生成にはsemantic情報だけを付加し、collision、grid、reachability、ゲーム用乱数列を変更しない。新規Generatorはwall maskとobject collision maskを明示的に分離できる。collisionはWorldGenだけが決定し、Core Visualのtraitや見た目はゲーム効果を発生させない。

## 19. 整合性hashとオフライン

Core資源を参照する解決済み集合の`modSetHash`にはCatalog version／hashと正規化appearance bindingを含める。Standard Tilesを参照する場合は、そのversion、atlas hash、resource manifest hashも含める。PWA App ShellはCore Catalogと描画・binding・migrationモジュールを含み、パックはIndexedDBから同じintegrityで復元する。

## 20. Runtime 3.2のGenerator ProfileとTerrain Modifier

API `3.0`は維持する。Runtime／Kernel 3.2.0はfeature gate `worldgen-profiles-v1` と `terrain-modifiers-v1` を追加する。どちらも宣言しない3.0／3.1パックの意味とKernel hashは変更しない。

Generatorは`role`（independent／preset／composition／meta）、`family`、安全な有限`params`、`profile`を宣言できる。Profileはtopology tag、play style、Random／Chaos／Biome Composer参加可否、region safety、modifier safety、必須semantic、提供mask、cost classだけを持ち、任意コードやゲームルールは持てない。

Terrain Modifierは独立resourceであり、適用・除外family、必須semantic、collision／walkability変更有無、最大coverage、stage、Random／Chaos参加可否を宣言する。`modify` passはgenerator参照の代わりにmodifier参照を1件だけ持つ。collisionを変更するModifierは`protectedRouteMask`のセルを壁化または物体衝突化してはならない。

Random Biomeは`random-biome`参加を明示した3.2 Generatorから互換family cluster内を選ぶ。Chaos Biomeはfixedとmeta再帰を除く有効Registry全体を候補とし、legacy互換Generatorも共通region interface経由で利用できる。候補選択、region ownership、Modifier選択はworld seed、meta generator ID、generation passだけから決定する。

3.2 Worker転送値はfloor／wall／biome／materialだけでなくobject、decoration、object collision、protected routeおよび4 binding tableを含む。`resolvedModifierSet`は`modSetHash`へ含め、既存の出撃をパック変更から隔離する。

## 21. Runtime 3.3のResource FederationとCatalog Recipe

API `3.0`は維持する。Runtime／Kernel 3.3.0は`resource-federation-v1`、`catalog-recipes-v1`、`worldgen-family-kernels-v2`、`terrain-modifiers-v2`を追加する。

正式semantic vocabularyは`schemas/mod3/semantic-vocabulary.json`を正とし、`semanticRoles`、`traits`、`usage`、`reuseScope`、`shareGroup`、Palette slotに未知語を許可しない。`reuseScope: thematic-shared`には登録済み`shareGroup`が必須であり、realm-local／universal resourceへshare groupを付けてはならない。

Generator `role`は配列位置や件数配分ではなく、次の意味で分類する。

- `independent`：`roleBasis: novel-kernel`。
- `preset`：`roleBasis: parameter-specialization`。
- `composition`：`roleBasis: multi-system-composition`。
- `meta`：`roleBasis: catalog-orchestration`。

Catalog RecipeはGenerator、任意のGenerator Template、Palette、有限parameter、Modifierを参照する。Modifierは0～2件を上限とし、3件以上はSchema、loader、runtimeの全段階で拒否する。Paletteの必須slotはmaterialize時に解決し、外部resourceは通常のexport／import allow-listを通過しなければならない。

Gate H Palette runtime契約（Findings 73-80）：palette適用はsemantic slotで行い、binding配列のindex位置や配列長によるmember循環割当（index modulo）は行わない。各binding indexはtemplate.bindingSlots宣言があればそれに従い（wall index 3のnatural-barrier宣言はcanonical role waterへ正規化）、宣言がなければsrc/mods3/palette-slots.jsのlegacy ABI表（floor 1=floor・2=secondary-floor・3=water、wall 1=wall・2=secondary-wall・3=water、object 1=object、decoration 1=decoration、宣言外indexはchannel primary）に従う。simple pathは宣言写像が無い場合の縮退でありfloor/wallのみを対象とするが、structured pathと同じrole解決・member解決・slotBindings優先・binding libraryを使う。必要slotがpaletteに無い場合は宣言chain（canonical→deprecated alias（water↔natural-barrier）→channel primary）で解決し、chain枯渇時は元generator bindingを残さずrecipeId・channel・binding index・slot・paletteを含むerrorでfail-fastする（silent hybrid禁止）。object/decoration slotのmemberはobjectSet/decorationSetへのsemantic resource参照であり、member省略はset参照として射影可能（proceduralAsset持ち）entryから宣言順・channelに基づき決定論的に選択する。射影可能entryが無い場合（spriteのみ等）は特定情報つきでfail-fastし、skipやsilent継続はしない。palette fallbackおよびrecipe secondarySlotsはslot単位の全置換であり（member mergeなし）、循環・ownership衝突はerrorとする。numeric binding indexは互換ABIとしてmigration層に隔離し、正となる意味はcanonical role側にある。Region×Biomeのmodifier mergeは完全修飾IDでdedupeし、宣言順を維持して最初の出現を残す。同一IDの重複適用は宣言元すべてがallowDuplicateModifiers:trueのときに限り保持し、実効3件以上はfail-fastする。weightはGate F契約を再利用し、明示0は無効、欠落/undefined/NaNのみ既定1、負値・Infinity・非数型はfail-fast、有効0件の選択集合はmaterializeでfail-fastする。

Terrain Modifier v2は`effectMetric`として`minimumScore`、任意の`maximumScore`、計測channelを宣言する。監査はcollision、walkability、materials、objects、decorations、topology、visualの差分から決定的effect scoreを算出する。Structural Modifierは生成前parameterへ適用し、保護経路を維持する。

WorldGen 3.5の9追加kernelはArchipelago、Basin、Coast、Road Network、Settlement、City、Fortress、Temple、Ruinである。WorldGen Biomesの150 GeneratorはStandard Paletteだけで動作しなければならず、Fantasy Paletteをimportしてはならない。12 Golden Recipeは別packからWorldGen Biomesと各Fantasy Realm Paletteを一方向にimportし、12件の集合で9追加kernelをすべて使用する。

正式性能監査はcost class別の絶対p95 gateと、互換catalogにbaselineがあるGeneratorの相対p95 gateを併用する。相対p95は最低16 sampleでのみ判定し、適用される全gateの通過をrelease条件とする。

## 22. Runtime 4.0のWorld Architecture／Composition

APIは`3.0`を維持し、Runtime／Kernelだけを`4.0.0`へ更新する。`modifier-kernels-v1`、`cross-realm-palette-v1`、`world-composition-v1`はmanifestの明示featureと`minimumRuntime: 4.0.0`を必須とする。従来featureだけを使うpackの解決hash構造と生成結果は変更しない。

Modifierは`effectKernel`としてtopology-parameter、material-overlay、hydrology-carve、hydrology-fill、infrastructure-carve、geology-transform、decoration-overlay、atmosphere-overlayのいずれかを宣言する。任意コードは許可しない。Catalog／Region Recipe全体のModifier上限は2件であり、Schema、loader、materialize、runtimeの各段階で検証する。

World Architectureは16種のpure samplerから1種を選び、2〜8件のRegion Archetypeを任意個のRegion Instanceへ写像する。samplerはO(1)または有限近傍で、負座標、訪問順、キャッシュ状態に依存してはならない。Nestedは再帰Compositionではなく単一samplerである。World Compositionは自己または他World CompositionをBiomeとして参照できない。

16種はすべてRegion Archetype partitionerであり、地形morphology（島・海岸・山脈・流域・craterの地形そのもの）は生成しない。public IDは変更せず、種別ごとの意味（partition model、順序依存か、接続traversal既定）は src/worldgen4/architecture-semantics.js を正本とする。順序依存のstructural 12種は既定でregions配列順に写像し、params.regionOrderで安定Region IDによる明示bindingに切替できる。twinは有効Archetypeちょうど2件を要求する。Region ID重複と未対応paramsはload・sampler・planの全層でfail-fastする。

Macro World PlanはArchitecture、Archetype／Instance分離、隣接、対称canonical connector、Biome選択を保持する純粋な計画層であり、WorldMap実装をimportしてはならない。実行バックエンドはChunked Macroだけとし、Fixed backendを設けない。chunkはRegion Recipe生成後にconnectorを保護床として刻み、LRU eviction後もbyte-equivalentに再生成する。seed事故時のrepairは有限回、決定的、記録可能でなければならない。

WorldGen Biomes 0.3.0の正確なStandard matrixは27 Family／Template、336 Generator、78 Modifier、16 Architecture、20 Compositionである。Fantasyは12 Realm pack 1.1.0に各6 Modifier（計72）を持つがWorldGenへ依存しない。Golden Recipe 1.1.0は各Realm 8件（計96）、cross/world pack 1.0.0は12 Realmの全非順序pair C(12,2)=66とFantasy Composition 20件を明示する。World Composition総数は40件である。
