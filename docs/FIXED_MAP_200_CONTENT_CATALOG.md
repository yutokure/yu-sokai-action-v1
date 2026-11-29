# Fixed Map 200 — Authoritative Content Catalog

**Catalog version:** 1.0  
**Frozen by:** FM-00 Scope Freeze / Content Contract  
**Freeze date:** 2026-09-23  
**Master plan:** `docs/FIXED_MAP_200_MASTER_PLAN.md`

この文書はFixed Map 200の**200マップ正本カタログ**である。表示名、Pack所属、Authoring IDの変更は、FM-00で凍結したscope changeとして扱う。

**出力方式の改訂（2026-09-24）:** この200件の分類とIDは維持する。配置データを読み込むfixed-tileが新しい標準であり、入力契約と実装はFM-04/05で確定する。現行MOD 3.0ではまだfixed-imageのみ有効。

## 1. Frozen Counts

~~~text
ThemePackCount = 20
MapsPerPack = 10
AuthoredFixedMapCount = 200
ProductionGateCount = 20
~~~

## 2. Naming Contract

- Production Gate ID: `FM-10`〜`FM-29`。
- Canonical Pack Authoring ID: `FM10`〜`FM29`。Gate表記のハイフンを除いた形式をauthoring上のPack IDとする。
- Canonical Map Authoring ID: `FM10-01`〜`FM29-10`。
- Pack slug: lowercase kebab-case。例: `jrpg-towns`。
- Display nameは本カタログの日本語名を正本とする。
- Runtime ID変換はFM-01で決定済み。fixed-tileの実ファイル形式とpathはFM-04で凍結する。Canonical Authoring IDは変更しない。
- seed違い、色違い、Fixed / Chunked違いを別Map IDとして数えない。

## FM-10 — JRPG Towns

**Pack Authoring ID:** `FM10`  
**Pack slug:** `jrpg-towns`

1. **FM10-01** — 城下町の中央広場
2. **FM10-02** — 冒険者の宿屋
3. **FM10-03** — 武器屋と鍛冶場
4. **FM10-04** — 魔法道具店
5. **FM10-05** — 港町の市場
6. **FM10-06** — 山間の小村
7. **FM10-07** — 湖畔の村
8. **FM10-08** — 森のエルフ集落
9. **FM10-09** — 鉱山ドワーフ集落
10. **FM10-10** — 辺境の交易所

## FM-11 — JRPG Castle & Authority

**Pack Authoring ID:** `FM11`  
**Pack slug:** `jrpg-castle-authority`

1. **FM11-01** — 王城正門
2. **FM11-02** — 王宮大広間
3. **FM11-03** — 玉座の間
4. **FM11-04** — 城の中庭
5. **FM11-05** — 王城地下牢
6. **FM11-06** — 城壁上の通路
7. **FM11-07** — 騎士団本部
8. **FM11-08** — 大聖堂
9. **FM11-09** — 修道院
10. **FM11-10** — 廃れた旧王宮

## FM-12 — JRPG Dungeons

**Pack Authoring ID:** `FM12`  
**Pack slug:** `jrpg-dungeons`

1. **FM12-01** — 魔王城玄関
2. **FM12-02** — 魔王の玉座
3. **FM12-03** — 地下墓地
4. **FM12-04** — 古代洞窟
5. **FM12-05** — 結晶洞窟
6. **FM12-06** — 溶岩洞窟
7. **FM12-07** — 毒沼洞窟
8. **FM12-08** — 魔術師の塔
9. **FM12-09** — 封印神殿
10. **FM12-10** — 巨大地下迷宮

## FM-13 — JRPG Fields

**Pack Authoring ID:** `FM13`  
**Pack slug:** `jrpg-fields`

1. **FM13-01** — 王都へ続く草原街道
2. **FM13-02** — 山岳峠
3. **FM13-03** — 森の一本道
4. **FM13-04** — 巨木の森
5. **FM13-05** — 花畑の丘
6. **FM13-06** — 海岸街道
7. **FM13-07** — 大峡谷
8. **FM13-08** — 火山麓
9. **FM13-09** — 荒野の関所
10. **FM13-10** — 世界樹の根元

## FM-14 — Western / European

**Pack Authoring ID:** `FM14`  
**Pack slug:** `western-european`

1. **FM14-01** — 石畳の旧市街
2. **FM14-02** — 中世市場広場
3. **FM14-03** — 運河沿いの町
4. **FM14-04** — ゴシック教会前
5. **FM14-05** — 貴族邸宅
6. **FM14-06** — 石造りの酒場
7. **FM14-07** — 時計塔広場
8. **FM14-08** — 城塞都市入口
9. **FM14-09** — 港の倉庫街
10. **FM14-10** — 雪の山岳都市

## FM-15 — Japanese

**Pack Authoring ID:** `FM15`  
**Pack slug:** `japanese`

1. **FM15-01** — 江戸風宿場町
2. **FM15-02** — 神社参道
3. **FM15-03** — 山奥の神社
4. **FM15-04** — 五重塔境内
5. **FM15-05** — 城下町
6. **FM15-06** — 日本庭園
7. **FM15-07** — 温泉旅館
8. **FM15-08** — 漁村
9. **FM15-09** — 竹林の小道
10. **FM15-10** — 妖異の夜の旧街道

## FM-16 — Chinese / East Asian

**Pack Authoring ID:** `FM16`  
**Pack slug:** `east-asian`

1. **FM16-01** — 中華城郭都市
2. **FM16-02** — 赤提灯の繁華街
3. **FM16-03** — 山上の道観
4. **FM16-04** — 皇帝宮殿中庭
5. **FM16-05** — 水郷都市
6. **FM16-06** — 石橋のある古村
7. **FM16-07** — 竹林寺院
8. **FM16-08** — 山岳武術寺院
9. **FM16-09** — 巨大城門
10. **FM16-10** — 翡翠幻想宮殿

## FM-17 — Middle East / Desert

**Pack Authoring ID:** `FM17`  
**Pack slug:** `middle-east-desert`

1. **FM17-01** — オアシス都市
2. **FM17-02** — 砂漠の隊商宿
3. **FM17-03** — バザール
4. **FM17-04** — 砂岩宮殿
5. **FM17-05** — 大礼拝広場
6. **FM17-06** — 岩山集落
7. **FM17-07** — 砂漠遺跡
8. **FM17-08** — 地下水路
9. **FM17-09** — 巨大砂丘の一本道
10. **FM17-10** — 砂漠に埋もれた王墓

## FM-18 — Modern Japan

**Pack Authoring ID:** `FM18`  
**Pack slug:** `modern-japan`

1. **FM18-01** — 地方駅前
2. **FM18-02** — 大都市繁華街交差点
3. **FM18-03** — 住宅街
4. **FM18-04** — 商店街
5. **FM18-05** — コンビニ前
6. **FM18-06** — 学校校庭
7. **FM18-07** — オフィスビルフロア
8. **FM18-08** — 地下鉄駅
9. **FM18-09** — 高架下
10. **FM18-10** — 田んぼに囲まれた田舎道

## FM-19 — Modern Global City

**Pack Authoring ID:** `FM19`  
**Pack slug:** `modern-global-city`

1. **FM19-01** — 海外大都市交差点
2. **FM19-02** — 欧州中央駅前
3. **FM19-03** — 高層ビル街
4. **FM19-04** — 海沿いのリゾート都市
5. **FM19-05** — 郊外ショッピングモール
6. **FM19-06** — 地下駐車場
7. **FM19-07** — 大型ホテルロビー
8. **FM19-08** — 空港ターミナル
9. **FM19-09** — 港湾コンテナヤード
10. **FM19-10** — 夜の歓楽街

## FM-20 — Industrial & Infrastructure

**Pack Authoring ID:** `FM20`  
**Pack slug:** `industrial-infrastructure`

1. **FM20-01** — 巨大工場
2. **FM20-02** — 製鉄所
3. **FM20-03** — 発電所
4. **FM20-04** — 地下配管区画
5. **FM20-05** — 下水処理施設
6. **FM20-06** — 巨大倉庫
7. **FM20-07** — 貨物駅
8. **FM20-08** — ダム内部
9. **FM20-09** — 石油精製施設
10. **FM20-10** — 廃工場

## FM-21 — Cyberpunk

**Pack Authoring ID:** `FM21`  
**Pack slug:** `cyberpunk`

1. **FM21-01** — ネオン繁華街
2. **FM21-02** — 巨大企業本社ロビー
3. **FM21-03** — スラム路地
4. **FM21-04** — サイバー市場
5. **FM21-05** — 地下クラブ
6. **FM21-06** — 高層ビル屋上
7. **FM21-07** — 広告だらけの駅前
8. **FM21-08** — データセンター
9. **FM21-09** — アンドロイド工場
10. **FM21-10** — 雨のネオン街

## FM-22 — Space / Sci-Fi

**Pack Authoring ID:** `FM22`  
**Pack slug:** `space-sci-fi`

1. **FM22-01** — 宇宙ステーション中央区画
2. **FM22-02** — 宇宙船ブリッジ
3. **FM22-03** — 宇宙船居住区
4. **FM22-04** — 月面基地
5. **FM22-05** — 火星コロニー
6. **FM22-06** — 小惑星採掘場
7. **FM22-07** — 軌道エレベーター駅
8. **FM22-08** — 異星文明研究所
9. **FM22-09** — ワープゲート施設
10. **FM22-10** — 放棄された宇宙船

## FM-23 — Great Nature

**Pack Authoring ID:** `FM23`  
**Pack slug:** `great-nature`

1. **FM23-01** — 巨大滝
2. **FM23-02** — 渓谷
3. **FM23-03** — 原生林
4. **FM23-04** — 高山山頂
5. **FM23-05** — 火山火口
6. **FM23-06** — 草原の一本樹
7. **FM23-07** — 巨大湖
8. **FM23-08** — 湿原
9. **FM23-09** — 赤い岩の大峡谷
10. **FM23-10** — 海岸断崖

## FM-24 — Water & Ice

**Pack Authoring ID:** `FM24`  
**Pack slug:** `water-ice`

1. **FM24-01** — 氷河
2. **FM24-02** — 氷の洞窟
3. **FM24-03** — 凍った湖
4. **FM24-04** — 雪原の廃村
5. **FM24-05** — 氷の宮殿
6. **FM24-06** — 海底神殿
7. **FM24-07** — サンゴ礁遺跡
8. **FM24-08** — 沈没船内部
9. **FM24-09** — 海上都市
10. **FM24-10** — 巨大な滝の裏側

## FM-25 — Ancient Civilization & Ruins

**Pack Authoring ID:** `FM25`  
**Pack slug:** `ancient-ruins`

1. **FM25-01** — ピラミッド内部
2. **FM25-02** — 古代神殿
3. **FM25-03** — 密林の石造都市
4. **FM25-04** — 円形闘技場
5. **FM25-05** — 巨大神像広場
6. **FM25-06** — 地下王墓
7. **FM25-07** — 忘れられた図書館
8. **FM25-08** — 天文観測遺跡
9. **FM25-09** — 古代水道橋
10. **FM25-10** — 地中に沈んだ都市

## FM-26 — Magic / High Fantasy Landmark

**Pack Authoring ID:** `FM26`  
**Pack slug:** `high-fantasy-landmarks`

1. **FM26-01** — Arcane魔法学院
2. **FM26-02** — 空中魔法図書館
3. **FM26-03** — Celestial天空神殿
4. **FM26-04** — Infernal炎の王宮
5. **FM26-05** — Frost氷晶宮殿
6. **FM26-06** — Shadow闇の大聖堂
7. **FM26-07** — Sylvan精霊の森
8. **FM26-08** — Deepforge地下鍛冶都市
9. **FM26-09** — Tidemire水没神殿
10. **FM26-10** — Crown黄金王宮

## FM-27 — Dream / Surreal

**Pack Authoring ID:** `FM27`  
**Pack slug:** `dream-surreal`

1. **FM27-01** — 無限に続く白い廊下
2. **FM27-02** — 空に浮かぶ住宅街
3. **FM27-03** — 水没した学校
4. **FM27-04** — 夜空の下の巨大階段
5. **FM27-05** — 家具だけが並ぶ草原
6. **FM27-06** — 雲の上の駅
7. **FM27-07** — 巨大な時計の内部
8. **FM27-08** — 逆さまの都市
9. **FM27-09** — 扉だけが無数にある空間
10. **FM27-10** — 月面にある普通のコンビニ

## FM-28 — Liminal / Uneasy

**Pack Authoring ID:** `FM28`  
**Pack slug:** `liminal-uneasy`

1. **FM28-01** — 誰もいない深夜のショッピングモール
2. **FM28-02** — 黄色い蛍光灯の地下通路
3. **FM28-03** — 無人ホテル
4. **FM28-04** — 閉鎖された病院
5. **FM28-05** — 深夜の学校
6. **FM28-06** — 誰もいない地下鉄ホーム
7. **FM28-07** — 古い公営プール
8. **FM28-08** — 巨大な地下駐車場
9. **FM28-09** — 終わらないオフィス
10. **FM28-10** — 雨だけ降る住宅街

## FM-29 — Experimental Otherworld

**Pack Authoring ID:** `FM29`  
**Pack slug:** `experimental-otherworld`

1. **FM29-01** — 巨大コンピュータ基板世界
2. **FM29-02** — 本棚でできた都市
3. **FM29-03** — 巨大玩具箱世界
4. **FM29-04** — 菓子でできた町
5. **FM29-05** — 絵画の中の世界
6. **FM29-06** — RGBグリッド空間
7. **FM29-07** — 壊れたゲーム世界
8. **FM29-08** — 複数時代が衝突した都市
9. **FM29-09** — 宇宙に浮かぶJRPG宿屋
10. **FM29-10** — あらゆる世界への扉が並ぶ「世界のロビー」

## 3. Scope Change Rule

以下はFM-00 scope changeとして扱う。

- Pack数20を変更する。
- 1 Pack 10map構成を変更する。
- 200map Targetを変更する。
- 上記Canonical Authoring IDを再利用・入替する。
- 別Theme Packへ既存Map IDを移動する。
- Core変更をFixed Map 200の通常Production責務へ含める。

表示名の誤字修正、既存schemaへ合わせるruntime-safe alias追加、実装上のfile name最適化は、Canonical Authoring IDと意味を維持する限りscope changeではない。
