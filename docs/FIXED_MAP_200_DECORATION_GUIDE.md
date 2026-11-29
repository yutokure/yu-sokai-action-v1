# Fixed Map 200 — Decoration Catalog & Semantic Usage Guide

**Version:** 1.1 / fixed-tile usage update  
**Gate:** FM-02  
**Status:** COMPLETE  
**Date:** 2026-09-23  
**Machine-readable catalog:** `art/fixed-map-200/decor-catalog.json`  
**Master plan:** `docs/FIXED_MAP_200_MASTER_PLAN.md`

---

# 1. Decision

Fixed Map 200では、既存資産を「全部Decoration」として平坦化しない。

現行Core Visualの正確な内訳は次。

~~~text
Floor       96
Wall        64
Object     192
Decoration 256
----------------
Total      608
Themes      31
~~~

固定マップ上で直接「置く」候補の中心はObject 192 + Decoration 256 = **448 assets**。

Floor / Wall 160は地面・境界・建築表現として使う。

Standard Tiles 1.1は別系統で、

~~~text
Floors             30
Dedicated Walls    18
Wall Aliases       30
Atlas Rectangles 1496
~~~

を持つ。

Fantasy Realmsは12 Realmすべてを確認し、各Realmが同一の制作骨格を持つ。

~~~text
Decoration entries / Realm = 91
Object entries / Realm     = 12
Blocking objects / Realm    = 4
Passable objects / Realm    = 8

12 Realm decoration entries = 1092
12 Realm object entries     = 144
Shared motif entries        = 12
~~~

Fantasy Realmのentry数は**resource / placement entry数**であり、1,248枚の完全独立画像があるという意味ではない。

---

# 2. Authoritative Sources

## Core Visual

- `src/core-visuals/catalog.generated.js`
- Build audit: `reports/core-visuals/catalog-build.json`
- Runtime library: `src/core-visuals/catalog.js`

Core Visual catalog SHA256:

~~~text
56095a298ea40019cb39594c573aae68917da7fb7cb11557b6ae351ba6caba42
~~~

## Standard Tiles

- `generated/yu-standard-tiles/visuals/resource-manifest.json`
- `generated/yu-standard-tiles/visuals/material-set.json`
- `generated/yu-standard-tiles/assets/tiles/atlas.png`

## Fantasy Realms

- `generated/fantasy-realms/fantasy-<realm>/visuals/decorations.json`
- `generated/fantasy-realms/fantasy-<realm>/visuals/objects.json`
- `generated/fantasy-realms/fantasy-realms-core/visuals/decorations.json`

---

# 3. FM-02 Authoring Taxonomy

これは**Fixed Map 200 authoring専用分類**であり、現行MOD 3.0 schemaを変更しない。今後のfixed-tile schemaではこの分類名ではなく実在する資産IDとBindingを参照する。接続はFM-04/05で検証する。

| Class | 意味 | 主なsource |
|---|---|---|
| surface | 地面・床・道・水面等 | Core floor / Standard Tiles surface |
| boundary | 壁・崖・建築境界 | Core wall / Standard Tiles wall |
| blocking-object | 通路を塞ぐ可能性がある物体 | Core object recommendedCollision=blocking / Fantasy blocking object |
| passable-object | 見た目の存在感はあるが通行可能推奨 | Core object recommendedCollision=passable / Fantasy passable object |
| ambient-detail | ランダムにも使える低〜中情報量の小物 | Core decoration |
| contextual-detail | 文脈を選んで意図配置すべき小物 | Core decoration |
| surface-detail | 床面・壁面の細部 | Core decoration |
| ground-scatter | 地表散布 | Core decoration |
| accent-effect | 光、魔力、データ、霧等のアクセント | Core decoration |

Machine-readable catalogは全608 Core assetにこのauthoring classを付けている。

---

# 4. Core Visual Genre Index

Core Visualは固定マップ制作上、次のgenre familyを持つ。

| Genre | Assets |
|---|---:|
| cyber-data | 54 |
| alien-biotech | 48 |
| geometry-abstract-dream-toy | 28 |
| gothic-ruin | 28 |
| industrial-laboratory | 28 |
| laboratory-medical | 28 |
| magic-crystal-celestial | 28 |
| science-fiction-space | 28 |
| spaceship-orbital | 28 |
| wetland-coast-undersea | 28 |
| abstract-void | 18 |
| desert-volcanic-frozen | 16 |
| domestic-small-goods | 16 |
| energy-field | 16 |
| garden-farming | 16 |
| geometry-tessellation | 16 |
| history-ritual | 16 |
| industrial-machine | 16 |
| market-craft | 16 |
| modern-urban | 16 |
| surface-vegetation | 16 |
| desert-volcanic-frozen-prehistoric | 12 |
| east-asian-shrine | 12 |
| forest-large-vegetation | 12 |
| industrial-factory | 12 |
| medieval-fortress | 12 |
| modern-urban-solarpunk | 12 |
| steampunk-scrap-post-apocalyptic | 12 |
| village-domestic-market | 12 |
| geometry-structure | 8 |

特にDecoration 256は**16 genre × 16 entries**で整理されている。

~~~text
surface-vegetation
garden-farming
desert-volcanic-frozen
wetland-coast-undersea
domestic-small-goods
market-craft
history-ritual
gothic-ruin
magic-crystal-celestial
modern-urban
industrial-machine
laboratory-medical
science-fiction-space
cyber-data
alien-biotech
geometry-abstract-dream-toy
~~~

Object 192は**16 genre × 12 entries**で整理されている。

---

# 5. Collision / Passability Rules

## 5.1 Core Objects

Core objectの`recommendedCollision`実測:

~~~text
blocking = 181
passable = 11
~~~

したがってObjectを「ただの見た目」として扱ってはいけない。

### Required authoring rule

- `recommendedCollision=blocking`はProtected Routeへ置かない。
- footprintが2cell以上のobjectは配置前に通路幅を確認する。
- 3×3 footprintはPrimary Landmark級として扱い、狭い室内へ無計画に置かない。
- passable objectでも視認上「壁」に見える場合は経路中央を避ける。
- fixed-tileのObject配置からfootprintとcollisionを決定的に導出し、見た目と検証用overlayを一致させる。具体的な衝突規則はFM-04で凍結する。

## 5.2 Core Decorations

Decorationはobject collisionを持たないが、見た目上の問題は起きる。

特に`randomAmbientEligible=false`の87件は、Fixed Map 200では**intentional-placement-preferred**として扱う。

例:

- 本
- 掛け布
- banner
- prayer paper
- street lamp
- mailbox
- poster
- blueprint
- data sheet
- cargo label

これらは「雰囲気だからランダム散布」ではなく、机、壁、道路、施設用途など文脈に合わせる。

---

# 6. Large Footprint Warning

Core Object 192のうち39件はfootprintが複数cell。

代表例:

- 2×2: Broadleaf Tree, Willow Tree, Market Stall, Bus Shelter, Crane Base
- 3×3: Baobab Tree, Giant Stump, Moon Gate, Reactor Core, Carousel Core
- 1×2 / 2×1: Long Table, Weapon Rack, Portcullis Section, Folding Screen, Conveyor Machine

大型objectは「空間の輪郭を作るもの」として利用し、小物と同じ密度で散布しない。

---

# 7. Landmark Selection

## Primary Landmark

Primary Landmarkは各map原則1つ。

Core候補例:

### Castle / Ritual
- `core:obstacle-throne`
- `core:obstacle-altar`
- `core:obstacle-knight-statue`
- `core:obstacle-portcullis-section`
- `core:obstacle-stone-column`

### East Asian
- `core:obstacle-torii`
- `core:obstacle-shrine-altar`
- `core:obstacle-guardian-statue`
- `core:obstacle-temple-bell`
- `core:obstacle-moon-gate`

### Magic / Celestial
- `core:obstacle-portal-frame`
- `core:obstacle-magic-obelisk`
- `core:obstacle-mana-fountain`
- `core:obstacle-celestial-globe`
- `core:obstacle-cloud-shrine`

### Nature
- `core:obstacle-baobab-tree`
- `core:obstacle-giant-stump`
- `core:obstacle-giant-mushroom`
- `core:obstacle-coral-column`
- `core:obstacle-hydrothermal-vent`

### Industrial / Modern
- `core:obstacle-generator`
- `core:obstacle-boiler`
- `core:obstacle-storage-tank`
- `core:obstacle-crane-base`
- `core:obstacle-bus-shelter`
- `core:obstacle-solar-canopy`

### Sci-Fi / Cyber
- `core:obstacle-reactor-core`
- `core:obstacle-holo-table`
- `core:obstacle-forcefield-emitter`
- `core:obstacle-airlock-frame`
- `core:obstacle-hologram-obelisk`
- `core:obstacle-signal-tower`
- `core:obstacle-void-anchor`

### Dream / Abstract
- `core:obstacle-impossible-column`
- `core:obstacle-dream-door`
- `core:obstacle-carousel-core`
- `core:obstacle-probability-monolith`

### Gothic / Ruin
- `core:obstacle-gargoyle-statue`
- `core:obstacle-broken-arch`
- `core:obstacle-bone-throne`
- `core:obstacle-occult-altar`
- `core:obstacle-gallows`

Fantasy Realmsでは各Realmの`origin-landmarks`（6 entries）をPrimary Landmark候補、`regional-landmarks`（12 entries）をSecondary Landmark候補として扱う。

---

# 8. Fantasy Realm Asset Families

| Realm | Share Group | Decor entries | Objects | Blocking / Passable |
|---|---|---:|---:|---:|
| arcane | arcane-machinery | 91 | 12 | 4 / 8 |
| shadow | shadow-necropolis | 91 | 12 | 4 / 8 |
| infernal | infernal-volcanic | 91 | 12 | 4 / 8 |
| frost | crystal-ice | 91 | 12 | 4 / 8 |
| tidemire | tidal-wetland | 91 | 12 | 4 / 8 |
| sunlands | desert-civilization | 91 | 12 | 4 / 8 |
| celestial | celestial-sanctuary | 91 | 12 | 4 / 8 |
| crown | royal-civilization | 91 | 12 | 4 / 8 |
| deepforge | forge-industry | 91 | 12 | 4 / 8 |
| jade | jade-water-garden | 91 | 12 | 4 / 8 |
| sylvan | sylvan-forest | 91 | 12 | 4 / 8 |
| ruins | ancient-ruins | 91 | 12 | 4 / 8 |

全RealmでDecoration Set構造は共通:

~~~text
decor-fringe          12  thematic-shared
decor-threshold       12  thematic-shared
decor-wound           12  thematic-shared
decor-heart           12  thematic-shared
decor-echo            12  thematic-shared
decor-afterglow       12  realm-local
origin-landmarks       6  realm-local
regional-landmarks    12  thematic-shared
procedural-decor       1  thematic-shared
~~~

### Reuse rule

- `thematic-shared`は対応themeで優先的に再利用可能。
- `realm-local`は、そのRealm自体を明示的に再解釈するmapで優先する。
- realm-local資産を無関係な現代map等へ「便利だから」という理由だけで混ぜない。
- 複数Realmを意図的に衝突させるFM-29等では、混在そのものが主題である場合に限って使う。

---

# 9. Decoration Density Guide

Core themeの既存`decorationDensity`は0.20〜0.36程度。

これはFixed Map 200で「セルの20〜36%を埋める」という意味にはしない。

**相対的な密度参考値**として使う。

## Sparse

向く:

- Great Nature
- Desert
- Snow
- Liminal
- Cosmic Void

ルール:

- 空白を演出として残す。
- Primary Landmark周囲だけ密度を上げる。
- foreground accentを少量使う。

## Medium

向く:

- JRPG town
- shrine
- ruins
- field
- space facility

ルール:

- Route edgeとactivity zoneへ小物を寄せる。
- 中央通路を空ける。
- 同genreを3〜5種類だけ反復し続けない。

## Dense

向く:

- market
- cyberpunk
- industrial
- laboratory
- palace interior

ルール:

- blocking object密度とvisual detail密度を分離する。
- 通路はblocking objectで狭めすぎない。
- clutterは地形・Object・Decorationの表現可能な層へ分け、Actor可読性を守る。前景の可否はFM-05で検証する。

---

# 10. Meaningful Placement Rules

## Functional

例:

~~~text
table / bed / shelf / stall / road sign / machine / console / gate
~~~

「そこにその機能がある理由」を先に決める。

## Atmosphere

例:

~~~text
flora / rubble / stain / fog-like accent / small debris
~~~

局所的な密度勾配を作る。

## Symbolic

例:

~~~text
throne / altar / statue / portal / rune / obelisk / sacred tree
~~~

Primary / Secondary Landmarkへ昇格させ、視線軸を作る。

## Contextual

例:

~~~text
book / poster / blueprint / label / prayer paper / cargo label
~~~

適切なsupport surfaceまたはactivity zoneへ置く。

---

# 11. High-Salience Is Not Automatically Primary Landmark

Core metadataではHigh salienceが38件ある。

~~~text
Object high salience     = 10
Decoration high salience = 28
~~~

しかしBook、Poster、Newspaper等もhigh salienceになり得る。

したがって、

~~~text
salience = visual noticeability
landmark = spatial role
~~~

を分離する。

Primary Landmark判定は「大きさ」「位置」「周辺余白」「構図」「意味」で決める。

---

# 12. Pack Recommendation Matrix

| Pack | Recommended Core Themes | Core Genres | Fantasy Realm Share Groups |
|---|---|---|---|
| FM10 | village-domestic, medieval-castle | village-domestic-market, domestic-small-goods, market-craft, history-ritual | royal-civilization, sylvan-forest |
| FM11 | medieval-castle, gothic-horror | medieval-fortress, history-ritual, gothic-ruin | royal-civilization, celestial-sanctuary, shadow-necropolis |
| FM12 | gothic-horror, volcanic-infernal, crystal-geometric | gothic-ruin, desert-volcanic-frozen, magic-crystal-celestial | shadow-necropolis, infernal-volcanic, crystal-ice, ancient-ruins |
| FM13 | verdant-forest, arid-frontier, waterways-coast | surface-vegetation, garden-farming, forest-large-vegetation, wetland-coast-undersea | sylvan-forest, desert-civilization, tidal-wetland |
| FM14 | medieval-castle, village-domestic, gothic-horror | medieval-fortress, village-domestic-market, history-ritual, gothic-ruin | royal-civilization, ancient-ruins |
| FM15 | east-asian-shrine, village-domestic, verdant-forest | east-asian-shrine, garden-farming, surface-vegetation, domestic-small-goods | jade-water-garden, sylvan-forest |
| FM16 | east-asian-shrine, waterways-coast, celestial-sky | east-asian-shrine, history-ritual, wetland-coast-undersea, garden-farming | jade-water-garden, celestial-sanctuary |
| FM17 | arid-frontier, medieval-castle | desert-volcanic-frozen, history-ritual, market-craft | desert-civilization, ancient-ruins |
| FM18 | modern-metropolis, village-domestic | modern-urban, modern-urban-solarpunk, domestic-small-goods | — |
| FM19 | modern-metropolis, solarpunk-eco-future | modern-urban, modern-urban-solarpunk, industrial-machine | — |
| FM20 | industrial-factory, laboratory-facility | industrial-factory, industrial-machine, industrial-laboratory | forge-industry |
| FM21 | neon-cyber, modern-metropolis | cyber-data, modern-urban, science-fiction-space | arcane-machinery |
| FM22 | space-hologram, cosmic-void, laboratory-facility | science-fiction-space, spaceship-orbital, cyber-data, laboratory-medical | arcane-machinery |
| FM23 | verdant-forest, waterways-coast, arid-frontier | forest-large-vegetation, surface-vegetation, wetland-coast-undersea, desert-volcanic-frozen-prehistoric | sylvan-forest, tidal-wetland |
| FM24 | ice-snow, reef-undersea, waterways-coast | wetland-coast-undersea, desert-volcanic-frozen, magic-crystal-celestial | crystal-ice, tidal-wetland |
| FM25 | gothic-horror, arid-frontier, prehistoric-tribal | gothic-ruin, history-ritual, desert-volcanic-frozen-prehistoric | ancient-ruins, desert-civilization |
| FM26 | celestial-sky, crystal-geometric, gothic-horror, volcanic-infernal | magic-crystal-celestial, history-ritual, gothic-ruin | arcane-machinery, celestial-sanctuary, infernal-volcanic, crystal-ice, shadow-necropolis, sylvan-forest, forge-industry, tidal-wetland, royal-civilization |
| FM27 | dream-festival, paper-ink, toy-candy, cosmic-void | geometry-abstract-dream-toy, abstract-void, magic-crystal-celestial | celestial-sanctuary, arcane-machinery |
| FM28 | minimalist-bauhaus, modern-metropolis, laboratory-facility, gothic-horror | modern-urban, laboratory-medical, geometry-abstract-dream-toy, gothic-ruin | shadow-necropolis |
| FM29 | geometry-neutral, dream-festival, neon-cyber, cosmic-void, toy-candy | geometry-abstract-dream-toy, cyber-data, magic-crystal-celestial, science-fiction-space | arcane-machinery, celestial-sanctuary |

これはallow-listではない。

意図的な異種混合は可能だが、各mapの主題が読めることを優先する。

---

# 13. Authoring Search Workflow

Production Gateでは次の順でassetを探す。

1. Pack Recommendation Matrixでtheme / genreを絞る。
2. `art/fixed-map-200/decor-catalog.json`をgenreで検索。
3. Primary Landmark候補を1件決める。
4. blocking / footprintを確認。
5. contextual detailを用途別に選ぶ。
6. ambient detailを最後に足す。
7. 前景に相当するassetは対応する描画層をFM-05で実証した後、Actor可読性を確認。
8. motion assetは多用しない。

「空いているからDecorationを置く」は最後の手段にする。

---

# 14. Machine-readable Catalog Contract

`art/fixed-map-200/decor-catalog.json`はauthoring補助でありRuntime resourceではない。

各Core Assetには少なくとも:

~~~text
id
name
kind
authoringClass
genre
semanticTags
topology
placementRole
salience
allowedLayers
randomAmbientEligible
recommendedCollision
footprint
riskFlags
~~~

を保持する。

これによりImplementerは全608 assetを毎回source codeから手探りする必要がない。

---

# 15. FM-02 Closure

FM-02で確定したもの:

- Core Visual 608 assetの機械可読authoring index
- 31 Core Theme index
- Standard Tiles inventory
- Fantasy Realms 12 Realm inventory
- authoring-only taxonomy
- collision / passability注意分類
- large footprint注意分類
- Primary / Secondary Landmark選定ルール
- density guideline
- 20 Pack別asset探索入口
- realm-local / thematic-sharedの再利用ルール

Runtime schema / Renderer / WorldMap変更は0。

このFM-02完了記録は資産調査の履歴である。画像へ焼く出力方針は2026-09-24に失効した。次の設計GateはFM-04 — Fixed-tile Contract / Feasibility。
