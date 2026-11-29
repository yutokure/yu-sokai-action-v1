# WorldGen 4.0 Biome & World Architecture Library

新規画像を同梱せず、`yu-standard-tiles` 1.1.0の78 materialと組込みCore Visualを利用するMOD API 3.0／Runtime 4.0パックです。Standard層だけで完結し、Fantasy資源をimportしません。既存WorldGen 3.5の150 Generator／50 Modifier／15 TemplateとID、seed結果、Random／Chaos候補集合は互換ハーネスで固定しています。

## 正確な収録数

- 27 Generator Family／Template、336 Generator。
- Standard Modifier 78（旧50＋declarative effect kernel 28）。
- World Architecture 16、Standard World Composition 20。
- Standard Palette 1、Asset Collection 1、Visual Scene 9。
- 追加raster asset 0。

追加12 FamilyはOrganic、Industrial、Crystal、Abstract、Liminal、Void、Skyland、Delta、Megastructure、Strata、Fractal、Infrastructureです。各Familyは12 Generatorを持ち、従来15 Familyにも42 Generatorを追加しています。Generatorの意味分類は件数や配列位置ではなく`role`／`roleBasis`で固定されます。

## World Composition

World Compositionは2〜8件のRegion Archetypeを宣言し、各Archetypeから任意個のRegion Instanceをpure samplerで生成します。ArchitectureはContinental、Archipelago、Ring、Radial、Watershed、Linear Journey、Hub and Spoke、Nested、Fractured、Twin、Spiral、Grid Provinces、Voronoi Provinces、Mountain Spine、Coastline、Crater Worldの16種です。Nestedも再帰構造ではなく1つのbounded samplerです。

Macro World PlanはArchitecture、Instance、隣接、対称connector、Biome選択だけを保持し、`ChunkedWorldMap`をimportしません。実行バックエンドはChunked Macroだけです。各chunkはRegion Recipeを生成後、canonical connectorを`protectedRouteMask`へ刻みます。訪問順・負座標・LRU eviction後の再生成は同じ結果になり、攻略圏が成立しないseed事故だけを最大2段の決定的repairで補修します。Fixed backend、World System、Meta Composer、UI authoringは含みません。

## Fantasyとの依存方向

Fantasy統合は別の3層で提供します。

1. `fantasy-*` 1.1.0：12 Realm、各6 Realm Modifier。WorldGenへ依存しません。
2. `fantasy-realms-golden-recipes` 1.1.0：各Realm 8件、計96 single-realm recipe。
3. `fantasy-realms-worldgen-compositions` 1.0.0：C(12,2)=66 cross-realm pair recipeとFantasy World Composition 20件。

cross-realm recipeはprimary／secondary Paletteと適用slotを明示し、Region RecipeのModifierは常に最大2件です。Standard 20と合わせたWorld Composition総数は40件です。

## 安全性と監査

全Familyは絶対世界座標とworld seedだけから決まり、全SamplerはO(1)または有限近傍です。Modifierは8種の宣言的effect kernelだけを使い、collision変更時もprotected routeを塞ぎません。監査指標はfloor ratio、openness、dead end、junction、cycle rank、chamber distribution、water ratio、obstacle ratio、material entropyを含みます。

```powershell
npm run worldgen-biomes:build
npm run worldgen4:baseline -- verify
npm run worldgen-biomes:audit:quick
npm run worldgen-biomes:audit
```

正式監査はimplement-first／metaを64 seed、その他を16 seedで検証します。336初回fingerprintの重複禁止、同seed決定性、bounds、collision、保護経路、spawn／exit、全Modifier effect、cost class別絶対p95、旧Generatorのbaseline相対p95、10-channel novelty距離をrelease gateとします。結果は`dist/worldgen-biomes/generation-audit.json`、互換結果は`reports/worldgen4/compatibility-gate.json`へ出力します。
