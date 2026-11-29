// FM-27 author self-QA notes (QA contract V01-V08), one entry per map. They record what the implementer saw in
// the committed screenshots of the same source; they are not an external review and do not close the Gate.
const pass = note => ({ status: "SELF_QA_PASS", note });
export const entry = ([v1, v2, v3, v4, v5, v6, v7, v8]) => ({
  V01_primaryLandmarkReadability: pass(v1), V02_themeReadability: pass(v2), V03_routeReadability: pass(v3), V04_decorationSemanticCoherence: pass(v4),
  V05_density: pass(v5), V06_collisionReadability: pass(v6), V07_screenshotDistinctiveness: pass(v7), V08_compositionIntent: pass(v8)
});

export const SELF_QA = {
  "fm27-01": entry([
    "七重の入れ子の壁は、wide-representative.jpg（引き画）で戸口が中央へ向かって狭まる同心の長方形として一目で読め、最奥の小さな赤い扉が消失点になる。通常倍率のrepresentative.jpgでは最初の三、四つの戸口が奥へ狭まって見え、centre-door.jpgで赤い扉・金の枠・二つのポータル枠が読める。扉は4×4マスの小さな塊で、通常倍率でも赤い矩形としてしか見えない（LOW）。",
    "白い床・白い壁・蛍光灯の灯り・同じ扉とベンチの繰り返し・壁に向かう椅子などの小部屋で、終わらない白い廊下として読める。",
    "南の廊下の中央から北へ、戸口が一直線に並ぶ。床の淡い案内線と中心へ向かって暖かくなる灯りが進行方向を示す。外周の廊下は五マス幅で、開いた扉の小部屋は金の枠で区別できる。",
    "扉の前の記号とベンチ・ロッカー・書類棚は廊下（事務所・病院の論理）、小部屋の木・池・砂丘・鏡・椅子は「ありえない小部屋」という主題そのもの、折り鶴と浮かぶカードは西の廊下と軸の上に限って置いている。",
    "低密度。白い床の余白を素材として使い、物は壁際と小部屋に集めている。強い灯りで白が飛ぶ箇所がある（LOW）。",
    "壁・ベンチ・ロッカー・書類棚・鉢・小部屋の物が遮蔽。廊下・戸口・小部屋の入口・軸は歩ける。collision-overlayと見た目に重大なズレなし。",
    "全面が白の同心の長方形と一周する廊下は、他の9マップのどれとも異なる（白と金の二色、直線の軸）。",
    "Ring + Axis + Corridor + Landmark Chain：外周の廊下、七つの戸口、最奥の部屋、赤い扉。"
  ]),
  "fm27-02": entry([
    "最大の浮島に立つ「最後の家」は、珊瑚色の屋根・三本の煙突・開いた扉と灯りで、wide-representative.jpgで島ごと一つの塊として読め、overview.jpgでも浮島の列の先の暖色の点になる。通常倍率ではrepresentative.jpgの石段の前から扉と屋根の下半分が見え、屋根全体は画面に収まらない。",
    "地面の板として剥がれた島、土と根の縁、屋根と窓の家、郵便受け、街灯、道路の破線、板の橋で、空を漂う住宅街として読める。",
    "最初の通りの破線が橋へ続き、橋ごとに次の島の家の屋根が見える。環状の経路は二通りの辿り方を持つ。橋は二マス幅で手すりの縁が見える。",
    "郵便受け・街灯・ベンチ・生け垣・バス停は通り、メリーゴーラウンドと積み木は遊び場、花壇と花は家の前庭、折り鶴とカードは橋の上に限って置いている。",
    "中密度。島ごとに家を二軒以内に抑え、島と島の間の空を余白として使っている。",
    "家・生け垣・木・噴水・遊具が遮蔽。通り・橋・石段・戸口は歩ける。橋以外の縁は土のリムで読める。",
    "空の薄い桃色から青、浮島と土の縁、板の橋という構成は、他の9マップのどれとも異なる。",
    "Fragmented + Landmark Chain + Reveal：五つの島、橋、最後の家。"
  ]),
  "fm27-03": entry([
    "煉瓦の時計塔の文字盤は9:00。中心を共有し、黒い長針が上へ三マス、赤い短針が左へ二マス伸びる。西側の鑑賞位置まで入口からキーボード移動し、通常倍率で文字盤・針・塔を確認する（issue-66のnavigation-4-landmark.jpg / clock-face.jpg）。広域画像は校舎・水没・乾いたプールの構図確認用。時刻の独立判読はレビュー待ちであり、自己QAだけでは視覚品質を正式合格にしない。",
    "湖に囲まれた校舎、水に浸かった床、机と黒板、ロッカー、昆布と睡蓮、青い空のプールで、水没した学校として読める。",
    "堤が南から校門へ一直線に続き、街灯が進行方向を示す。校門の先の中庭から北の廊下、東西の廊下へ分かれる。",
    "机・黒板・ロッカーは教室と廊下、本棚は図書室、オルガンと太鼓は音楽室、床の線は体育館に限って置き、昆布・睡蓮・巻貝などの水の植物と生き物は「水没」という主題そのものとして教室や廊下に置いている。",
    "中密度。教室ごとに机を二列に抑え、中庭と堤は余白として残している。全体が青緑に寄る（LOW）。",
    "壁・机・ロッカー・本棚・塔が遮蔽。水は歩ける浅い水として描き、湖は渡れない深い水として暗く描いている。",
    "青緑の水の光、コの字の校舎、止まった時計と空のプールは、他の9マップのどれとも異なる。",
    "Corridor + Layered + Hub + Landmark Chain：堤、校門、中庭、廊下、教室。"
  ]),
  "fm27-04": entry([
    "階段の頂の満月は、wide-representative.jpgで半径11の淡い円盤（暗い海と環状の縁）として読め、足元の金の枠の戸口が光の溜まりになる。通常倍率の一画面には月の下半分と戸口しか入らず、円盤全体は引き画で確認する。",
    "紫がかった藍の夜空、星、雲、頂で光る月、階段と絨毯、踊り場に置き去りにされた家具と折り鶴で、夜空の巨大な階段として読める。",
    "階段は一本の軸で上へ向かって狭まり、赤い絨毯と金の縁、折り鶴の列が濃くなる流れで方向を示す。踊り場ごとに家具が目印になる。",
    "居間・寝室・食卓は踊り場に置かれた暮らしの断片（置き去りという主題）、折り鶴は絨毯の上へ向かって濃くなる誘導、月の記号は戸口の周りに限っている。",
    "低密度。階段の大半は何も置かず、踊り場と戸口の周りだけに要素を集めている。",
    "手すり・家具・柱が遮蔽。階段・踊り場・枝の階段は歩ける。枝の階段は細い道として意図している。",
    "唯一の縦長の軸の構成と、暗い藍の空が上へ向かって明るくなる色は、他の9マップのどれとも異なる。",
    "Axis + Landmark Chain + Reveal：階段、三つの踊り場、枝の階段の扉、月の戸口。"
  ]),
  "fm27-05": entry([
    "並木道の突き当たりの巨大な衣装棚は、wide-representative.jpgで片扉が開いて金色の光が草の上へ扇状に広がる様子が読める。通常倍率のrepresentative.jpgでは赤い絨毯と並木が先へ続き、金色の光の端が画面の上に見える。",
    "草原、敷物の上の居間・寝室・書斎・台所、四十人分の食卓、壁紙の地平線、窓の空で、家具だけが並ぶ草原として読める。",
    "赤い絨毯と金の縁が南から北へ一直線に続き、並木の家具が両側で間隔を刻む。踏み跡が絨毯から各組へ分かれる。",
    "家具は機能の組（居間・寝室・書斎・台所）ごとに敷物の上に置き、食卓には食器と蝋燭、書斎には巻物と本、台所には籠と皿を置いている。花と草は草原に限って散らし、絨毯と敷物の上には置かない。",
    "中密度。草原と食卓の周りを余白として残し、家具の密度は四つの組と並木道に集めている。草の花の数は多いが、ブロッキングの物ではない。",
    "家具・生け垣・食卓・椅子が遮蔽。絨毯・敷物・踏み跡・食卓の切れ目・衣装棚の戸口は歩ける。食卓は五マス幅の切れ目を設けている。",
    "明るい草の緑、赤い絨毯、金の光の扇、花柄の壁紙の地平線は、他の9マップのどれとも異なる。",
    "Organic + Axis + Landmark Chain：絨毯の並木道、四つの組、食卓、衣装棚。"
  ]),
  "fm27-06": entry([
    "ホームの南に停まる雲の特急は、パステルの客車が開いた部屋として並び、representative.jpgで図書室・庭・水族館の三両が同時に見える。wide-representative.jpgで機関車と五両の全体が読める。機関車は鈍い青灰色の箱で、客車に比べて印象が弱い（LOW）。",
    "薄紫の夕べ、雲の地面、クリーム色のホーム、線路、駅舎、列車で、雲の上の駅として読める。",
    "切符売り場から改札、ホームを東へ、特急の扉の前、車両の中へと一続きに読める。車両は連結部の開口で端から端まで歩ける。",
    "ベンチ・自販機・売店・荷車・街灯はホームと広場、本棚は図書室の車両、昆布と貝は水族館の車両、ベッドは寝室の車両、星と天球儀は星の部屋に限って置いている。",
    "中密度。ホームは広い余白として残し、要素は車両の中と駅舎に集めている。",
    "壁・ベンチ・ロッカー・本棚・ベッドが遮蔽。ホーム・車両の扉・連結部・線路の橋は歩ける。連結部は細い道として意図している。",
    "薄紫の空とパステルの車両列、細長い横軸の構成は、他の9マップのどれとも異なる。",
    "Axis + Corridor + Reveal + Landmark Chain：切符売り場、ホーム、特急、線路の橋。"
  ]),
  "fm27-07": entry([
    "中心の主ゼンマイは、wide-representative.jpgで十二の数字の窓の輪、長針・短針の橋、振り子、四つの歯車とともに読め、representative.jpgでは渦巻状の回廊が光る軸を巻き込む。歯車の輪郭は暗い縦穴との対比が強いが、通常倍率では歯車の歯は粗い（LOW）。",
    "青銅の外殻、真鍮の床、歯車、ゼンマイ、振り子、数字の窓から射す光で、巨大な時計の内部として読める。",
    "南の振り子の錘から棒を北へ辿ると中心の広場に着き、渦巻の回廊を軸まで進む。長針・短針は橋として二つの歯車へ続く。",
    "歯車の軸には歯車の山、広場には蒸気ポンプと圧力計と作業台、外周には街灯と工具箱を置く。蒸気は歯車の軸と広場に限っている。",
    "高密度。機構の細部は歯車・広場・外周に集め、橋と渦巻の通路は空けている。",
    "外殻・ポンプ・歯車の山・渦巻の壁が遮蔽。外周・橋・歯車・渦巻の回廊は歩ける。縦穴は壁として暗く描いている。",
    "暗い暖色、円形、真鍮の輝きは、他の9マップのどれとも異なる。",
    "Ring + Hub + Layered + Landmark Chain：外周、振り子、広場、渦巻、軸。"
  ]),
  "fm27-08": entry([
    "継ぎ目の中央で先端を合わせる金の塔と青緑の塔は、wide-representative.jpgで砂時計の形としてはっきり読め、通常倍率でも南の金の塔と継ぎ目の光が見える。接点の光は強く白飛びする（LOW）。",
    "夕暮れの街と、色を反転した夜の街、銀の大通り、通りの連続で、逆さまの都市として読める。",
    "中央の大通りが南から北へ継ぎ目を横切り、塔の脇の二マス幅の歩道を通って接点に着く。東西の通りも継ぎ目を途切れずに越える。",
    "街灯・ポスト・自販機・ベンチ・消火栓は街路、北側の街灯は逆向きにして逆さの意味を持たせ、落ち葉とカードは「逆に落ちる」物として置いている。",
    "高密度。建物の面は一様に塗らず窓の列と屋根で変化をつけ、通りと広場は空けている。",
    "建物・塔・ベンチ・自販機が遮蔽。通り・歩道・継ぎ目・広場は歩ける。塔の脇の歩道は二マス幅を確保している。",
    "夕暮れの暖色と夜の青緑の対称、中央の砂時計は、他の9マップのどれとも異なる。",
    "Symmetry + Axis + Layered + Landmark Chain：継ぎ目、広場、二つの塔、鏡像の街。"
  ]),
  "fm27-09": entry([
    "広場の北壁の大扉は、wide-representative.jpgで赤い閉じた片扉と金色の光へ開いた片扉、床に落ちる光の帯として読める。通常倍率では大扉の下半分と光の帯が見える。",
    "市松の床、色とりどりの背の高い扉の壁、暗闇、行き止まりの場違いな物で、扉だけが無数にある空間として読める。",
    "迷路の通路は扉の板の隙間として暗い中でも色で読める。四つの区画の色が現在地の手がかりになり、出口は北の広場の光で示される。",
    "扉は壁そのもの（主題）、行き止まりの鏡・積み木・地球儀・椅子は不条理の小部屋、広場の灯籠と星は大扉の前に限って置いている。",
    "高密度。扉の板が通路を縁取るが、通路自体は四マス幅の余白で、広場はさらに開けている。全体に暗い（LOW）。",
    "扉の板・柱・置き物が遮蔽。通路・広場・大扉の戸口は歩ける。迷路の通路は細い道として意図している。",
    "暗闇の中の四色の市松と扉の迷路は、他の9マップのどれとも異なる。",
    "Hub + Fragmented + Reveal + Landmark Chain：迷路、行き止まり、広場、大扉。"
  ]),
  "fm27-10": entry([
    "月面のコンビニは、暗い灰色の砂の中で唯一蛍光灯の白で光り、緑・橙・赤の縞の庇とガラスの店頭が、wide-representative.jpgで遠くからも読める。通常倍率のrepresentative.jpgでは店頭と店内が見える。縞が強い灯りで淡く飛ぶ（LOW）。",
    "クレーター、轍、地球、バス停、自販機、駐車場、棚と冷蔵ケースとレジ、縞の看板で、月面のコンビニとして読める。",
    "南の縁の轍をたどって駐車場へ、横断歩道から自動ドア、店内の通路を通りレジへと一続きに読める。",
    "冷蔵ケースは奥の壁、棚は通路、レジと商品かごは出口側、自販機とバス停と駐車場の線は店の外に限って置き、岩・塩の結晶・星屑・旗は月面の環境として置いている。",
    "中密度。小さな地図で、店内と駐車場に要素を集め、クレーターは余白として残している。",
    "壁・棚・冷蔵ケース・レジ・自販機・岩が遮蔽。駐車場・店内の通路・自動ドアは歩ける。棚の通路は細い道として意図している。",
    "暗い灰色の月面に白い店という、最も小さく最も日常的な構成は、他の9マップのどれとも異なる。",
    "Reveal + Hub + Landmark Chain：轍、駐車場、自動ドア、店内。"
  ])
};

export const PACK_NOTES = {
  landmarks: "ten different primary landmarks: seven nested white walls narrowing to a small red door (01), a coral-roofed house with three chimneys on the largest floating island (02), a brick bell tower stopped at nine o'clock beside a dry pool (03), a full moon with a gold-framed doorway at the head of a stair (04), a barn-sized wardrobe with one door ajar on gold light (05), the Cloud Express with five carriages cut open as rooms (06), a spiral mainspring round a glowing axle inside a clock (07), a gold and a teal tower meeting tip to tip at a mirror seam (08), a thirteen-cell Great Door with a red leaf and an ajar leaf at the end of a maze of doors (09), a lit convenience store in a lunar crater (10)",
  identity: "contact sheets show ten different palettes and compositions: milk white with a gold core, peach-and-sky dawn islands, teal flood, indigo night with a cream moon, spring green with a red carpet, lilac evening with a pastel train, black-and-brass clockwork, dusk gold against inverted night teal, black-and-white checks with four colour quarters, grey lunar dust with one white shopfront",
  cohesion: "one dream grammar: everyday things (a corridor, a suburb, a school, a staircase, furniture, a station, a clock, a city, doors, a shop) in impossible places, soft bloom and haze on every map, a light source that is the place's heart, one paper crane left in each map, and the same Core geometry / celestial vocabulary (impossible-stairs, dream-ripple, checker, radial-sectors, floating cards, dream stars) tying the places together (design/kit.mjs)",
  residual: [
    { id: "FM27-L1", map: "FM27-01..10", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "No audio scene is bound: the only audio resources reachable from a content pack are Fantasy Realms scenes (large, fantasy-themed dependencies) or pack-local media; none was fabricated or imported.", status: "OPEN_ACCEPTED" },
    { id: "FM27-L2", map: "FM27-08/10", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "Strong scene lights are painted as translucent gradients over the tiles, so the seam (08) and the store stripes (10) wash toward white at their brightest point; mitigated by lower intensities, not removed.", status: "OPEN_ACCEPTED" },
    { id: "FM27-L3", map: "FM27-02/04/09", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "Landmarks larger than one screen (the moon in 04, the Great Door in 09, the Last House in 02) cannot be seen whole at the player's 1-2 zoom; the wide frames (zoom < 1, labelled) show them in full.", status: "OPEN_ACCEPTED" }
  ]
};
