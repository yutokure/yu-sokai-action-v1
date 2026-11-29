export const FANTASY_REALMS_VERSION = "1.2.0";
export const FANTASY_REALMS_CORE_VERSION = "1.1.0";
export const FANTASY_REALMS_RUNTIME = "4.0.0";
export const FANTASY_REALMS_FEATURES = Object.freeze([
  "global-field-seeding-v1", "indexed-map-output-v1", "local-biome-scenes-v1",
  "filtered-decorations-v1", "candidate-landmarks-v1", "fixed-region-map-v1",
  "resource-federation-v1", "terrain-modifiers-v1", "terrain-modifiers-v2", "modifier-kernels-v1", "core-procedural-assets-v1"
]);

const ARC = Object.freeze(["好奇心", "予感", "違和感", "畏敬", "静けさ"]);
const ROLES = Object.freeze([
  ["fringe", "Fringe／辺境", .25], ["threshold", "Threshold／遷移帯", .15],
  ["wound", "Wound／傷跡", .15], ["heart", "Heart／中核", .10], ["echo", "Echo／余韻", .35]
]);
const COMMON_FORBIDDEN = Object.freeze(["ゲームルール変更", "敵・罠・クエスト追加", "通行可能に見える深水・深い溶岩", "露骨な人体損壊", "文字・透かし・既存IP固有意匠"]);
const w = (id, name, grammar, signature) => Object.freeze({ id, name, grammar: Object.freeze(grammar.split("+")), signature });
const r = (id, name, law, scenes, materials, ecology, light, audio, forbidden, worlds) => Object.freeze({
  id, name, law, scenes: Object.freeze(scenes), materials: Object.freeze(materials), ecology, light, audio,
  forbidden: Object.freeze(forbidden), worlds: Object.freeze(worlds)
});

export const REALMS = Object.freeze([
  r("sylvan", "翠緑妖精圏", "自然は古道と星門を消さず、樹木と根がその秩序を包み込むように成長する。",
    ["陽だまり", "深緑", "荊棘傷", "月光域", "心樹", "花粉の余韻"], ["苔むす古道", "根組み土", "荊棘縁", "月白石", "花粉草床"],
    "樹根、道標、供物皿、茸、蔓橋を古道と湿度に従って配置する。", "木漏れ日の暖色から深緑、荊棘の低彩度、月白、翡翠光、花粉霧へ移る。", "葉擦れ、水音、木の軋み、妖精鈴、心樹の低い共鳴。", ["均一な密林", "星門を完全に植物で隠す"], [
      w("ancient-canopy", "古樹天蓋", "Organic Province", "巨大樹の根が曲線古道を迂回させ、原点の星門を抱く心樹へ視線を戻す"),
      w("moonlit-glade", "月光の空地", "Nested Rings", "暗林から複数の樹環を越え、供物跡と鏡面池を持つ月輪へ至る"),
      w("thorn-maze", "荊棘迷宮", "Cellular Chambers+Maze", "旧街道の直線を荊棘房が食い破り、道標の破損度で侵食年代を示す"),
      w("mushroom-cavern", "茸の洞", "Cellular Chambers", "湿度勾配を持つ胞状洞を連結し、深部ほど発光茸と古い採取棚を増やす"),
      w("faerie-road", "妖精街道", "Axial Pilgrimage", "主街道へ道標、供物所、光点、門を段階配置し、脇道を静かな余韻域へ逃がす"),
      w("elder-root-depths", "古根洞窟", "Fractured Strata", "根層、地下水層、埋没建築層を横断し、崩落面から異なる年代の門柱を露出させる"),
      w("blossom-isles", "花咲く浮島", "Archipelago Bridges", "花島を蔓橋で結び、切れた石橋と同じ経路を植物が再生し、Heartで花弁嵐を起こす"),
      w("whispering-meadow", "囁き草原", "Braided Flow", "草の流線、石列、浅い谷を並行路として編み、逆風を向く石列で失われた街道を示す"),
      w("sylvan-convergence", "翠緑収束界", "Convergence", "陽林、荊棘、茸、月光、心樹の128タイル級領域を古道と環状紋へ収束させる"),
      w("queen-heart-garden", "女王の心樹庭園", "Fixed Image Tableau", "放棄宮廷庭園の水路、宮廷跡、生き続ける星門を96×72セルに固定描画する")
    ]),
  r("crown", "王冠諸国", "国家が滅びても道、広場、城壁の軸線は土地の秩序として残り続ける。",
    ["農村", "古道", "戦傷", "都市中核", "王門", "無人街区"], ["農道", "灰色敷石", "焼けた煉瓦", "王家白石", "風化広場床"],
    "荷車跡、空井戸、市場骨組み、旗竿、慰霊碑を道路階層に従って置く。", "郊外の淡い陽光から煤霧、戦傷の赤錆、都市石光、王門、夕暮れへ移る。", "草風、遠い車輪、旗布、鐘楼、空回廊の反響。", ["全街区の同一格子", "稼働中に見える賑やかな市場"], [
      w("royal-capital", "王都", "Settlement Hierarchy", "郊外、門前、市場、行政区、王城を道路幅と石材で段階化し、閉鎖門へ向かう軸だけ残す"),
      w("ring-fortress", "環状城塞", "Nested Rings", "外塁から内郭まで防壁を破断門で重ね、内側ほど古い補修材と重い残響へ変える"),
      w("market-city", "市場都市", "Settlement Hierarchy+Voronoi Province", "広場ごとに商業、工房、空地の痕跡を分け、値札のない棚と消えた屋号で用途を語る"),
      w("border-hamlets", "辺境集落", "Organic Province+Settlement Hierarchy", "曲がる古道沿いへ小集落を疎に反復し、削られた王冠章の地域差を残す"),
      w("kings-road", "王の街道", "Axial Pilgrimage", "長い主道へ宿場、破碑、橋、遠景門を節として置き、王名だけを意図的に削る"),
      w("abandoned-garden-maze", "庭園迷路", "Maze+Nested Rings", "幾何庭園の直線を蔓と崩落が局所的に乱し、剪定線と野生化の境界を残す"),
      w("castle-waterworks", "城地下水路", "Braided Flow+Cellular Chambers", "排水路、貯水槽、封鎖された王家通路を水位跡と異素材で編む"),
      w("old-battlefield", "古戦場", "Fractured Strata+Organic Province", "陣地跡、焼け道、慰霊域を風化度で分け、対立した旗章を同じ慰霊石へ集める"),
      w("kingdom-convergence", "王国収束界", "Convergence", "農村、都市、城塞、戦跡、王門を混合し、分断街道を共通環状紋へ戻す"),
      w("throne-forecourt", "玉座前広場", "Fixed Image Tableau", "閉ざされた王城、空の儀礼軸、作動中の星門を96×72の固定広場に描く")
    ]),
  r("arcane", "魔導機巧圏", "地形は魔法陣、学術区画、機巧交通路、失敗した実験の痕跡として構成される。",
    ["静かな書庫", "ルーン交通路", "魔力漏出", "儀式中枢", "星見門", "冷えた実験室"], ["書庫床", "青銅ルーン路", "紫晶亀裂", "白磁儀式床", "停止歯車床"],
    "書架、観測器、試薬瓶、停止ゴーレム、浮遊ルーンを学術区画ごとに分ける。", "冷たい魔導灯、漏出紫光、水晶反射、儀式白光、星見群青へ変える。", "紙擦れ、歯車、魔力音、ガラス共鳴、遠い天球儀。", ["読める現代文字", "全域で激しい魔力点滅"], [
      w("mage-academy", "魔法学院", "Settlement Hierarchy+Cellular Chambers", "講堂、回廊、実験庭園を学部区画として接続し、封鎖印の数で事故拡大を示す"),
      w("infinite-library", "無限書庫", "Maze", "規則書架を深部でずらして自己矛盾する巡回路を作り、同じ索引棚へ異なる埃を置く"),
      w("alchemical-vaults", "錬金地下庫", "Cellular Chambers", "保管房と漏出房を気密扉で交互配置し、安全印の剥離から撤退順を読ませる"),
      w("crystal-nexus", "水晶中枢", "Nested Rings", "水晶密度と共鳴を中心へ集め、採掘痕を後世の儀式環へ転用する"),
      w("rune-maze", "ルーン迷宮", "Maze+Periodic Pattern", "床紋周期と壁迷路をずらし、連続ルーンと消去跡で新旧道順を暗示する"),
      w("golem-foundry", "ゴーレム工房", "Grid City+Settlement Hierarchy", "組立区、炉、搬送路、検査庭を機能軸で区切り、停止台車で突然の放棄を語る"),
      w("astromancer-tower", "星見塔", "Spiral+Nested Rings", "螺旋回廊を観測層へ上げ、欠けた星図の中心で空の色を反転する"),
      w("clockwork-archive", "時計仕掛け文書庫", "Braided Flow+Corridor Network", "歯車路と保管路を異周期で交差させ、停止時計の時刻を区画間で連鎖させる"),
      w("arcane-convergence", "魔導収束界", "Convergence", "学院、書庫、水晶、機巧、漏出域を混合し、五学派紋を一つの環状星図へ結ぶ"),
      w("grand-magic-circle", "大魔法陣", "Fixed Image Tableau", "破損星図、修復線、失われた第六学派、星門を96×72の床画へ重ねる")
    ]),
  r("celestial", "聖域天界圏", "高度、光、沈黙が神聖さの尺度となり、巡礼路が浮遊領域を一つの秩序へ結ぶ。",
    ["低地巡礼路", "雲境", "悔悟の廃墟", "光庭", "暁門", "静かな回廊"], ["巡礼石", "雲縁床", "欠けた聖堂石", "金白光庭", "薄明回廊床"],
    "小祠、鐘、祈り布、空の台座、光橋標を高度と巡礼段階に沿わせる。", "低地柔光、雲の拡散光、廃墟影、光庭、暁の金光へ上昇させる。", "高風、遠鐘、雲音、聖堂残響、暁の低い和音。", ["常時白飛び", "落下可能に見える通行床"], [
      w("pilgrim-road", "巡礼路", "Axial Pilgrimage", "祠、鐘楼、門を一本の主道へ段階配置し、鳴らない鐘の新しい縄だけを残す"),
      w("cathedral-city", "大聖堂都市", "Settlement Hierarchy", "住宅、施療区、修道区、大聖堂を高度差で階層化し、扉の向きで避難を示す"),
      w("terraced-monastery", "段丘修道院", "Fractured Strata+Axial Pilgrimage", "段丘道を上るほど装飾と個人名を減らし、静けさを増す"),
      w("cloud-archipelago", "雲上群島", "Archipelago Bridges", "雲海の島を光橋と鐘塔の視線で結び、崩れた石橋へ後世の光橋を重ねる"),
      w("astral-sanctuaries", "星辰聖域", "Voronoi Province", "星座ごとの小聖域を空白域で隔て、供物を同じ欠けた星へ向ける"),
      w("solar-temple-ring", "太陽神殿環", "Nested Rings", "眩しい外環から穏やかな内庭へ光量を反転し、外向き鏡で遮光の歴史を示す"),
      w("lunar-shrine-spiral", "月祠螺旋", "Spiral", "水盤を巡る薄明螺旋を月輪へ収束し、複数の水位線を残す"),
      w("angelic-causeways", "天使の連絡路", "Braided Flow+Archipelago Bridges", "巨大建築間の空中回廊を編み、逆転した羽根紋で交通停止を示す"),
      w("celestial-convergence", "天界収束界", "Convergence", "巡礼、雲海、太陽、月、星辰を混合し、五聖域の道を無名の暁門へ集める"),
      w("gate-of-dawn", "暁の門", "Fixed Image Tableau", "閉ざされた天空都市、巨大星門、都市側からだけ途切れる足跡を96×72で描く")
    ]),
  r("sunlands", "砂海黄金圏", "水源、風向、交易路が文明の位置を定め、都市は砂へ埋没して再び姿を現す。",
    ["静かな砂丘", "隊商路", "埋没傷", "泉都", "太陽門", "夕暮れの砂"], ["風紋砂", "隊商敷石", "埋没砂岩", "泉辺青石", "夕映え玻璃砂"],
    "日除け骨組み、水壺、道標、風食柱、枯れ水路を水源距離と風下へ配置する。", "乾いた昼光、峡谷影、埋没域、泉反射、太陽門、長い夕影へ変える。", "砂風、布、鈴、乾いた石、泉、玻璃共鳴。", ["全域の黄色単色化", "歩行路と流砂の判別不能"], [
      w("dunes-and-springs", "砂丘と泉", "Organic Province", "風紋砂丘へ生命域と旧井戸道を点在させ、枯れ井戸に同じ深さの環状石を残す"),
      w("caravan-routes", "隊商路", "Axial Pilgrimage+Braided Flow", "複数交易路を泉と宿営跡で交差させ、異文化の道標へ共通星門記号を刻む"),
      w("sandstone-canyon", "砂岩峡谷", "Fractured Strata", "風食谷、棚道、古橋を断層帯として連ね、谷形成以前の橋脚を露出させる"),
      w("ring-oasis-city", "環状オアシス都市", "Nested Rings+Settlement Hierarchy", "水源を中心に農園、市場、住宅、防砂壁を環状配置し、内側への移転跡を残す"),
      w("palace-gardens", "宮殿庭園", "Cellular Chambers+Grid City", "水路と木陰を幾何区画に通し、枯れ区画を傷跡にし、水路を星門へ向ける"),
      w("buried-necropolis", "埋没墓都", "Cellular Chambers", "砂で閉じた通路と墓室を換気孔で結び、再封印材で王朝交代を示す"),
      w("sun-pyramid-maze", "太陽ピラミッド迷宮", "Nested Rings+Spiral", "外周祭道から螺旋下降路、太陽核へ進み、暗い深部にも摩耗した太陽紋を残す"),
      w("glass-desert", "玻璃砂漠", "Voronoi Province", "玻璃域を通常砂の安全路で分割し、低い共鳴を埋没都市格子と一致させる"),
      w("sunlands-convergence", "砂海収束界", "Convergence", "砂丘、峡谷、泉都、墓都、玻璃域を混合し、全時代の道を環状井戸へ集める"),
      w("golden-palace", "黄金宮殿", "Fixed Image Tableau", "枯れた中庭、王座より星門へ向く水路、夕映えの門を96×72で描く")
    ]),
  r("jade", "東方龍脈圏", "道、川、山、建築は龍脈へ沿い、直線より調和した曲線と余白を優先する。",
    ["霧の麓", "龍脈路", "精霊の乱れ", "翡翠庭", "龍門", "雨後の余韻"], ["湿石径", "竹葉道", "乱れた霊石", "翡翠庭石", "雨映り楼閣床"],
    "竹、石灯、紙飾り、橋、茶具、狐火を水脈と曲線路に沿わせる。", "霧の青灰、竹の緑光、狐火、翡翠反射、龍門、雨後の薄明へ変える。", "竹音、細雨、川、木魚、鈴、龍脈共鳴。", ["文化要素の無秩序な混在", "全路線の直交格子化"], [
      w("bamboo-path", "竹林小径", "Organic Province+Axial Pilgrimage", "風に沿う主径と脇道を竹密度で示し、倒竹が避ける円形で古祭壇を示す"),
      w("mausoleum-approach", "霊廟参道", "Axial Pilgrimage", "門、石灯、手水跡を段階配置し、削られた家紋の下から星環紋を覗かせる"),
      w("mountain-temples", "山岳寺院", "Fractured Strata+Archipelago Bridges", "峰の段丘を橋と階段で結び、新道が崩れた古道を忠実になぞる"),
      w("jade-canal-city", "翡翠運河都市", "Braided Flow+Settlement Hierarchy", "水路で街区と橋市場を決め、封鎖水門の向こうへ王朝以前の龍脈路を残す"),
      w("spirit-river-valley", "精霊河谷", "Braided Flow", "河道、河岸道、支流を並行させ、水際だけ粒子を変え、供物減少で上流異変を示す"),
      w("pavilion-rings", "楼閣環", "Nested Rings", "庭、水盤、楼閣を中心ほど静かな環として重ね、外宴席跡と内空席を対照させる"),
      w("foxfire-forest", "狐火の森", "Organic Province+Voronoi Province", "古道外の小領域へ狐火を集め、灯が新道を避け古道だけ横切るようにする"),
      w("floating-dragon-peaks", "浮遊龍峰", "Archipelago Bridges", "浮峰を雲橋、滝、龍脈光で縦に結び、橋脚片で地上時代を示す"),
      w("jade-convergence", "龍脈収束界", "Convergence", "竹、河谷、都市、寺院、浮峰を混合し、全景観の流れを龍門紋へ曲げる"),
      w("dragon-gate-court", "龍門中庭", "Fixed Image Tableau", "雨上がりの庭、星門、龍脈紋、水溜まりに映る失われた楼閣を96×72で描く")
    ]),
  r("frost", "霜北巨人圏", "広い空白の中で shelter、火、道標だけが生存と文化の秩序を示す。",
    ["雪原", "ルーン道", "裂谷傷", "炉の広間", "極光門", "降雪後の静寂"], ["圧雪床", "ルーン敷石", "青氷亀裂", "煤け巨石床", "極光霜面"],
    "風除け石、火鉢跡、巨大工具、ルーン柱、橇跡を shelter 間の見通しに置く。", "白い拡散光、ルーン青、裂谷、炉の琥珀、極光、低彩度雪へ変える。", "雪風、氷鳴り、遠い炉、巨石の軋み、極光低音。", ["床と吹雪の同化", "常時強い画面揺れ"], [
      w("tundra-road", "凍原の道", "Axial Pilgrimage", "長い主道へ shelter と道標を大きな間隔で置き、柱の高さで積雪年代を示す"),
      w("glacial-rifts", "氷河裂谷", "Fractured Strata", "複数の氷亀裂と安全橋を帯状に交差させ、古橋を現在の亀裂方向からずらす"),
      w("crystal-ice-caves", "氷晶洞", "Cellular Chambers", "洞房を反響と青反射の勾配で深部へ導き、氷中の旧路面高を残す"),
      w("frozen-fjords", "凍結峡湾", "Braided Flow", "凍水路、岸道、集落跡を並行流として編み、高い旧船着場を残す"),
      w("runestone-expanse", "ルーン石原", "Voronoi Province", "石列ごとの小領域を天体方向で結び、異部族ルーンを同じ欠けた北星へ向ける"),
      w("giant-palace", "巨人宮殿", "Cellular Chambers+Settlement Hierarchy", "巨大空室と後世の人間通路を重ね、小さな炉跡で避難所転用を示す"),
      w("frost-fortress", "霜の要塞", "Nested Rings", "防壁を越えるごとに風を弱め炉音を強め、最内壁だけ星門へ向ける"),
      w("aurora-isles", "極光群島", "Archipelago Bridges", "氷島を細橋で結び、極光帯を領域境界にし、鏡石で失われた星を追う"),
      w("frost-convergence", "霜北収束界", "Convergence", "雪原、峡湾、洞窟、要塞、極光域を混合し、全 shelter を同じ足跡方向から逸らす"),
      w("giant-throne", "巨人王座", "Fixed Image Tableau", "空の巨人王座、極光、星門、人間寸法の門へ届く影を96×72で描く")
    ]),
  r("deepforge", "深山鍛冶圏", "採掘、運搬、精錬という産業の流れが地下世界の地形そのものになる。",
    ["死んだ坑道", "運搬路", "崩落傷", "稼働炉", "星鉄門", "冷えた工房"], ["粉塵岩床", "鉄軌道", "崩落礫", "炉前煉瓦", "冷えた鋼床"],
    "軌道、鉱車、支柱、工具棚、炉口、冷却桶を産業工程順に配置する。", "暗い坑灯、運搬灯、粉塵光、炉の橙、星鉄白青、鈍い冷却光へ変える。", "滴水、遠い槌、軌道、炉風、金属冷却音。", ["通路上の見分けにくい溶岩", "全設備が稼働中に見える"], [
      w("abandoned-mines", "廃坑", "Corridor Network", "主坑から枝坑を反復分岐し、運搬量の刻みが突然ゼロになる地点を傷跡にする"),
      w("underkingdom", "地下王都", "Settlement Hierarchy", "居住区、工房、集会所、王炉を運搬路で階層化し、共同炉を最も新しく補修する"),
      w("great-forge-gallery", "大鍛冶回廊", "Cellular Chambers+Axial Pilgrimage", "主回廊へ炉室を鼓動間隔で反復し、槌跡の周期を事故地点で乱す"),
      w("lava-conduits", "溶岩導路", "Braided Flow", "溶岩帯と黒石安全路を明瞭に並走させ、旧導路を星門冷却へ転用する"),
      w("crystal-caverns", "水晶洞窟", "Organic Province+Cellular Chambers", "鉱脈密度で中核を示し、採掘痕が環状水晶だけを避けるようにする"),
      w("subterranean-lake", "地下湖岸", "Braided Flow+Cellular Chambers", "岸道、桟橋、作業房を編み、水位線より下へ新しい工具を残す"),
      w("mycelial-depths", "菌糸深層", "Cellular Chambers+Organic Province", "人工坑道を菌糸房が段階侵食し、最後の支柱を菌糸育成用へ変える"),
      w("spiral-shaft", "螺旋坑道", "Spiral+Fractured Strata", "螺旋運搬路を採掘層へ接続し、深部ほど古い星鉄工具を増やす"),
      w("deepforge-convergence", "深山収束界", "Convergence", "坑道、王都、炉、水晶、菌糸を混合し、産業路を停止大炉へ集める"),
      w("great-furnace-heart", "大炉心", "Fixed Image Tableau", "停止大炉、燃料路と逆向きの熱痕、星鉄門を96×72で描く")
    ]),
  r("tidemire", "潮海沼沢圏", "潮位、河口、湿地、珊瑚成長が道と廃墟の見え方を周期的に変える。",
    ["干潟", "葦道", "水没傷", "礁湖中核", "潮門", "引き潮の静けさ"], ["湿砂床", "葦根道", "水没敷石", "珊瑚礁道", "引潮貝殻床"],
    "漂着木、葦、貝殻標、珊瑚柱、半沈み家具を潮線と安全路に沿わせる。", "湿灰光、水面反射、水没青、礁湖青緑、潮門、月銀へ変える。", "浅波、葦、虫、浮標、洞の滴、引き潮の泡。", ["浅瀬と深水の判別不能", "過剰に汚物的な沼"], [
      w("coral-islands", "珊瑚群島", "Archipelago Bridges", "浅瀬島を珊瑚道と壊れ橋で結び、珊瑚を古い橋脚と同じ環状へ成長させる"),
      w("drowned-city", "水没都市", "Settlement Hierarchy+Braided Flow", "街路と水路を重ね、高所を安全都市軸にし、潮線上の扉だけ内側から封じる"),
      w("tidal-caves", "潮汐洞", "Cellular Chambers+Braided Flow", "洞房と潮水路を交互に連ね、奥ほど水面光を弱め、乾いた満潮標を残す"),
      w("lagoon-canals", "礁湖水路", "Voronoi Province+Braided Flow", "珊瑚壁を自然街区として水路で分割し、人工直線だけ珊瑚が避ける"),
      w("blackwater-marsh", "黒水湿原", "Organic Province", "黒水域を葦洲と古木道で曲線的に抜け、沈んだ直線石列を下層に残す"),
      w("mangrove-maze", "マングローブ迷路", "Maze+Organic Province", "根迷路と水路迷路をずらし、切断根で過去の避難路を示す"),
      w("moonlit-coast", "月夜の海岸", "Axial Pilgrimage", "海岸道へ漂着物、祠、潮門を連ね、漂着刻印を内陸星門文化と一致させる"),
      w("abyssal-rift", "深海裂溝", "Fractured Strata", "裂溝縁の安全棚道を暗さと低音で中心へ導き、最深部の橋を最古にする"),
      w("tidemire-convergence", "潮海収束界", "Convergence", "海岸、珊瑚、湿地、水没都市、深海を混合し、異なる潮線の古道を潮門へ集める"),
      w("drowned-throne", "水没玉座", "Fixed Image Tableau", "水面下の王宮、潮位に従わない空気溜まり、潮汐星門を96×72で描く")
    ]),
  r("ruins", "古代遺都圏", "異なる時代の都市が同じ道と中核を再利用し、複数文明の層として重なる。",
    ["植生域", "再利用古道", "崩壊層", "神託中核", "最古の門", "埃の余韻"], ["根割れ石", "継足し古道", "断層瓦礫", "神託モザイク", "埃積る最古床"],
    "石柱、碑片、再利用梁、水路片、発掘杭を文明層と材質差に従って置く。", "密林緑陰、古道斜光、石粉、沈水青、神託金、埃光へ変える。", "虫、石音、滴水、遠い崩落、空洞風、乾いた砂。", ["全遺跡を同一文明様式にする", "読める長文碑文"], [
      w("jungle-temple", "密林神殿", "Organic Province+Cellular Chambers", "植生が建築軸を部分的に残す房状神殿を作り、根が避ける床紋で最古層を示す"),
      w("megalith-city", "巨石都市", "Voronoi Province+Settlement Hierarchy", "巨大区画と空白広場を疎な道で結び、後世の小建築を巨石影へ寄せる"),
      w("sunken-stair-temple", "沈没階段神殿", "Nested Rings+Fractured Strata", "段丘環を下るほど水と苔を増やし、低層壁画の修復を水没直前で止める"),
      w("broken-aqueduct", "崩れた水道橋", "Axial Pilgrimage+Braided Flow", "橋脚列と分岐水路を遠方まで反復し、最後の水を星門へ送る"),
      w("field-of-pillars", "石柱原", "Voronoi Province", "柱列の向きで領域を分け、異年代の柱を同じ天体角度へ修正する"),
      w("lost-labyrinth", "失われた迷宮", "Maze", "複数時代の壁材と修理道を交錯させ、行き止まりに後世の居住痕を残す"),
      w("shattered-metropolis", "砕けた大都市", "Grid City+Fractured Strata", "都市格子を断層でずらし、復旧橋を旧王道でなく星門へ優先接続する"),
      w("relic-caves", "遺物洞窟", "Cellular Chambers", "自然洞へ都市部材を埋め、奥ほど新しい文明材が現れる逆転層を作る"),
      w("ruins-convergence", "遺都収束界", "Convergence", "密林、巨石、沈没、迷宮、断層都市を混合し、全時代に古道を部分再利用させる"),
      w("oracle-plaza", "神託広場", "Fixed Image Tableau", "異文明紋が一つの星図へ重なり、最新層だけ中央を空白にした96×72広場を描く")
    ]),
  r("shadow", "影夜死霊圏", "死者のための道と儀式は、生者の都市より長く土地の秩序として残り続ける。",
    ["灰色辺境", "葬送路", "呪い傷", "死都中核", "月蝕門", "鐘の余韻"], ["灰土", "葬送敷石", "呪紋亀裂", "黒大理石", "月灰回廊床"],
    "墓標、消えた蝋燭、鐘縄、棺台、黒薔薇、空の額縁を儀式動線に沿わせる。", "灰色月光、葬送青、呪い紫、死都赤黒、月蝕銀縁、鐘影へ変える。", "枯葉、遠鐘、低い囁き、川、屋敷の軋み、静風。", ["人体損壊・内臓・過度な血液", "全面が視認不能な暗さ"], [
      w("cursed-forest", "呪森", "Organic Province", "葬送路へ向いて木々を成長させ、新しい木ほど古墓道へ深く傾ける"),
      w("ossuary-fields", "骨墓地", "Voronoi Province", "年代と材質の異なる墓域を空白で隔て、露骨な骨でなく白石納骨標で差を示す"),
      w("deep-catacombs", "深層地下墓所", "Cellular Chambers+Maze", "埋葬層と巡回路を深部で混線させ、封印順の逆転で地下からの避難を示す"),
      w("haunted-manor", "幽霊屋敷", "Cellular Chambers", "生活房を儀式房へ段階変質させ、食堂椅子を月蝕門へ向ける"),
      w("vampire-city", "吸血鬼都市", "Settlement Hierarchy+Nested Rings", "無人外縁から華美な内都へ材質を濃くし、中心ほど生活用品を減らす"),
      w("plague-village", "疫病村", "Settlement Hierarchy+Fractured Strata", "封鎖道、放棄広場、慰霊域を分離し、戸口印と物資置場だけで隔離を語る"),
      w("river-of-souls", "魂の河", "Braided Flow", "河道と葬送岸路を並走させ、岸だけ青白い光を増し、渡し場を順に閉じる"),
      w("ring-necropolis", "死都環状墓地", "Nested Rings", "墓環を時代順に重ね、中心へ空祭壇を置き、最古環だけ墓標を外へ向ける"),
      w("shadow-convergence", "影夜収束界", "Convergence", "森、墓地、村、死都、魂河を混合し、葬送路を同じ月蝕門から逸らす"),
      w("lunar-mausoleum", "月の霊廟", "Fixed Image Tableau", "月光でだけ輪郭が読める星門と逆向きに伸びる鐘影を96×72で描く")
    ]),
  r("infernal", "業火虚無圏", "世界が壊れても、星門と古道の幾何学だけが崩壊へ抵抗して秩序を保つ。",
    ["灰原", "黒曜道", "裂傷", "異界中核", "黒星門", "残火の静けさ"], ["冷灰床", "黒曜石道", "赤熱亀裂縁", "異界紫石", "消炭床"],
    "黒曜標、門柱、消えた火鉢、浮石、折れた星図柱を幾何学軸に置く。", "灰の低彩度、黒曜反射、亀裂赤、異界紫、黒星逆光、残火琥珀へ変える。", "灰風、地鳴り、黒曜石音、虚無低音、残火。", ["露骨な拷問・人体損壊", "安全路と溶岩の混同", "接続不能な歪み迷路"], [
      w("lava-rifts", "溶岩裂け目", "Fractured Strata", "裂け目と明瞭な黒曜安全路を並走させ、古道の幾何だけ熱侵食から残す"),
      w("ash-wastes", "灰の荒野", "Axial Pilgrimage", "長い黒曜道へ遠景塔と灰避け壁を置き、埋もれた道標を同じ黒星へ向ける"),
      w("demon-citadel", "魔城", "Nested Rings+Settlement Hierarchy", "城壁と空間歪曲を中心へ集中し、防壁を外敵でなく中央星門へ向ける"),
      w("crimson-marsh", "血の沼", "Organic Province", "暗赤の鉱物湿地を黒石洲で抜け、非グロテスクな沈殿色として表現する"),
      w("chaos-maze", "混沌迷路", "Maze+Fractured Strata", "壁線を視覚的に歪めつつ4方向接続を維持し、環状舗装だけ歪ませない"),
      w("obsidian-pillars", "黒曜石柱群", "Voronoi Province", "柱領域を失われた星図角度で配置し、欠柱位置を他圏の星門座標へ呼応させる"),
      w("starless-isles", "星なき浮島", "Archipelago Bridges", "光源のない空へ明瞭な細橋を結び、島影を見えない星の周期で揺らす"),
      w("fractured-dream-halls", "夢の断裂回廊", "Corridor Network+Fractured Strata", "建築様式を区間ごとに替え、全様式の扉幅を星門でだけ一致させる"),
      w("infernal-convergence", "業火収束界", "Convergence", "灰、裂け目、魔城、赤沼、虚無を混合し、古道の環状紋だけ崩壊から残す"),
      w("eclipse-gate", "蝕の門", "Fixed Image Tableau", "黒い太陽、浮いた瓦礫、崩壊を止める星門を96×72で描く")
    ])
]);

function hashText(value) {
  let hash = 2166136261;
  for (const character of String(value)) { hash ^= character.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

function acceptanceSeeds(id) {
  let value = hashText(id) || 1;
  return Object.freeze(Array.from({ length: 64 }, () => {
    value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
    return value >>> 0;
  }));
}

function makeCard(realm, entry, index) {
  const fixed = index === 9;
  const packId = `fantasy-${realm.id}`;
  return Object.freeze({
    id: `${realm.id}-${entry.id}`, name: entry.name, realmId: realm.id, realmName: realm.name,
    realmLaw: realm.law, emotionalArc: ARC, macroGrammar: entry.grammar,
    localeSequence: Object.freeze(ROLES.map(([id, label, areaTarget], localeIndex) => Object.freeze({
      id, label, areaTarget, sceneName: realm.scenes[localeIndex], biome: `${packId}:biome-${id}`
    }))),
    topologyRecipe: Object.freeze({
      mode: fixed ? "fixed-image" : "chunked", chunkSize: fixed ? null : 32,
      fixedSize: fixed ? Object.freeze({ width: 96, height: 72, pixelsPerTile: 24 }) : null,
      grammar: entry.grammar, instructions: entry.signature, originHeartRadius: Object.freeze([32, 48]), regionalCellSize: 128
    }),
    biomeTable: Object.freeze(ROLES.map(([id]) => `${packId}:biome-${id}`)),
    materialRoles: Object.freeze(ROLES.map(([id], localeIndex) => Object.freeze({ locale: id, material: realm.materials[localeIndex] }))),
    decorationEcology: realm.ecology, lightingAndFog: realm.light,
    ambientCycle: Object.freeze({
      seconds: 90 + ((index * 13 + realm.id.length * 7) % 91), volumeVariance: .08,
      particleRateVariance: .15, fogVariance: .05, ambientLightVariance: .08, affectsGameplay: false
    }),
    audioScene: Object.freeze({ map: `${packId}:audio-${entry.id}`, locales: realm.audio }),
    originLandmark: Object.freeze({ unique: true, motif: `${realm.name}固有材質の星門`, radius: Object.freeze([32, 48]), emotionalRole: "Heart" }),
    regionalLandmarks: Object.freeze({ spacing: 128, spectacularRate: .25, motif: "地域中心、環状紋、失われた古道の交点" }),
    historyTrace: `${entry.signature}。${realm.law}`,
    forbiddenCombinations: Object.freeze([...COMMON_FORBIDDEN, ...realm.forbidden]),
    acceptanceSeeds: acceptanceSeeds(`${realm.id}:${entry.id}`), fixed
  });
}

export const WORLD_CARDS = Object.freeze(REALMS.flatMap(realm => realm.worlds.map((entry, index) => makeCard(realm, entry, index))));
export const realmCards = realmId => Object.freeze(WORLD_CARDS.filter(card => card.realmId === realmId));

export function assertWorldCardCatalog(cards = WORLD_CARDS) {
  if (REALMS.length !== 12) throw new Error(`世界圏は12件必要です: ${REALMS.length}`);
  if (cards.length !== 120) throw new Error(`world cardは120件必要です: ${cards.length}`);
  if (new Set(cards.map(card => card.id)).size !== cards.length) throw new Error("world card IDが重複しています");
  const required = ["id", "name", "realmLaw", "emotionalArc", "macroGrammar", "localeSequence", "topologyRecipe", "biomeTable", "materialRoles", "decorationEcology", "lightingAndFog", "ambientCycle", "audioScene", "originLandmark", "regionalLandmarks", "historyTrace", "forbiddenCombinations", "acceptanceSeeds"];
  for (const realm of REALMS) {
    const rows = cards.filter(card => card.realmId === realm.id);
    if (rows.length !== 10 || rows.filter(card => card.fixed).length !== 1) throw new Error(`${realm.id}は生成9件＋固定絵1件が必要です`);
  }
  for (const card of cards) {
    for (const key of required) if (card[key] === undefined) throw new Error(`${card.id}.${key}がありません`);
    const ratio = Object.fromEntries(card.localeSequence.map(row => [row.id, row.areaTarget]));
    if (Math.abs(ratio.fringe + ratio.echo - .60) > 1e-9 || Math.abs(ratio.threshold + ratio.wound - .30) > 1e-9 || Math.abs(ratio.heart - .10) > 1e-9) throw new Error(`${card.id}の60/30/10比率が不正です`);
    if (card.acceptanceSeeds.length !== 64) throw new Error(`${card.id}の受入seedは64件必要です`);
  }
  return true;
}

assertWorldCardCatalog();
