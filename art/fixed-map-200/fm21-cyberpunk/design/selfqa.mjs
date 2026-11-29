// FM-21 author self-QA notes (QA contract V01-V08), one entry per map. They record what the implementer saw in
// the committed screenshots of the same source; they are not an external review and do not close the Gate.
const pass = note => ({ status: "SELF_QA_PASS", note });
export const entry = ([v1, v2, v3, v4, v5, v6, v7, v8]) => ({
  V01_primaryLandmarkReadability: pass(v1), V02_themeReadability: pass(v2), V03_routeReadability: pass(v3), V04_decorationSemanticCoherence: pass(v4),
  V05_density: pass(v5), V06_collisionReadability: pass(v6), V07_screenshotDistinctiveness: pass(v7), V08_compositionIntent: pass(v8)
});

export const SELF_QA = {
  "fm21-01": entry([
    "大通りの北端の五段のネオンの塔は、段ごとに縁の色が違い、中央に四枚のスクリーンの縦の軸が立つ。representative.jpg（通常倍率）では下の二段とスクリーンと門が見え、塔全体の輪郭はwide-representative.jpg（引き画）で読める。通常倍率では塔の上の段は画面外に出る。",
    "高層ファサードの灯る窓、色違いのブレード看板、スクランブル交差点、ホログラムのオベリスク、ネオンの塔でネオンの繁華街として読める。",
    "南端から北へ幅広い大通りが一直線に続き、路面の矢印とマゼンタの光の帯が進行方向を示す。交差点・横丁・舞台への枝も同じ光で読める。",
    "矢印は大通りの進行方向、ホログラム警告は入口のアーチ、屋台の食べ物と看板は西の屋台広場、データの断片は東の舞台、湯気とケーブルは横丁に限って置いている。",
    "高密度のマップ。大通りと前庭は余白として開け、街区とファサードの周りに要素を集めている。光が壁面を白く飛ばす箇所がある（LOW）。",
    "ビル・看板・自販機・柱が遮蔽。大通り・歩道・横丁・前庭は歩ける。collision-overlayと見た目に重大なズレなし。",
    "唯一の「谷の大通り」で、マゼンタ・シアンの管灯とファサードの窓の格子は、他の9マップの暗い路地・白いロビー・画面の渓谷とは構図も色も異なる。",
    "Axis + Hub + Landmark Chain：入口のアーチ、スクランブル交差点、ネオンの塔。"
  ]),
  "fm21-02": entry([
    "ロビー中央のガラスの円筒は、白い石の床の同心円の紋章の中心で唯一シアンに光り、representative.jpgでは南の門の前の三マス幅の入口とホログラムの壁の輪、wide-representative.jpgで紋章全体が読める。円筒の壁はタイルの輪として描かれ、曲面のガラスとしては粗い（LOW）。",
    "白い石とクローム、ガラスの会議室、保安のスキャナー、エレベーターの列、窓の外の街で巨大企業の本社ロビーとして読める。",
    "南の扉から黒いランナーの軸が走査線の列を抜けて円筒へ、さらに中二階の階段とエレベーターへ一直線に続く。",
    "スキャナーとドローンドックは保安の列、受付の机と端末は西と東の受付、会議卓は会議室、プランターは壁際に限って置き、赤は企業の円盤と重役エレベーターの縁だけに使っている。",
    "最も低密度のマップ。広い白い床を空白として使い、円筒の周りと受付の机だけに要素を置いている。",
    "壁・柱・机・スキャナー・円筒の壁が遮蔽。床・階段・会議室の戸口・円筒の三つの門は歩ける。collision-overlayと見た目に重大なズレなし。",
    "ほぼ無彩色で左右対称、規則正しい天井灯の格子は、他の9マップのどれとも異なる。",
    "Symmetry + Axis + Layered：扉、スキャナー、円筒の紋章、手すりと階段、中二階。"
  ]),
  "fm21-03": entry([
    "マップ中央に積み上がったコンテナの山は、周囲の暗いコンテナ壁（彩度を落とした錆・灰・青緑）に対して、山だけが彩度の高い黄・赤・青緑のコンテナで組まれ、段ごとの縁に灯る帯、五マス幅の桃色のネオンの縦看板（白い横桟と三枚のパネル）、麓の庇で、暗い路地の中で唯一の高い桃色の光として読める。山の周囲は黒に近いコンテナの縁取りで輪郭を出している。通常倍率のrepresentative.jpgは前庭から山の麓を見上げる画で、看板・段の縁・庇が見え、路地の終わり（navigation・approach画像）では桃色の矢印と光が山の方向を示す。山の全体像はwide-representative.jpgで確認する。",
    "リブ付きのコンテナの壁、洗濯物、湯気、屋台、緑と琥珀色の灯り、積み上げられた貨物でスラムとして読める。",
    "三マス幅の路地が曲がりながら続き、足元の緑の矢印が最初の方向を示す。曲がり角ごとに色の違う灯りが道標になる。",
    "洗濯物と食べ物は中庭、ゴミと油汚れは路地、湯気は通気口、警告ホログラムは裏路地に限って置いている。",
    "路地は高密度、前庭だけ余白。全体に暗いまま保ち、彩度はザ・スタックに集めている。",
    "コンテナ・発電機・ゴミ箱・樽が遮蔽。路地・中庭・前庭は歩ける。路地の一部は細い道として意図し、記録している。",
    "リブ付きのコンテナの壁、緑がかった暗さ、桃色一点の光は、他の9マップのどれとも異なる。",
    "Corridor + Organic + Layered：路地、中庭、前庭、山を回る環状の路地、裏路地。"
  ]),
  "fm21-04": entry([
    "広場の床いっぱいの巨大なサイバーの目は、白い強膜の杏仁形、赤い血管、シアンの回路の虹彩、黒い瞳孔で、wide-representative.jpg（引き画）で一目で目と読める。通常倍率でもiris-walk.jpg（強膜から虹彩へ歩き入る画）とpupil.jpg（瞳孔に立つ画）で、虹彩の輪、瞳孔、中央のオベリスクが読める。",
    "提灯の屋台、色とりどりの庇、環状路、北門の緑の十字のクリニックでサイバーの夜市として読める。",
    "南の門から環状路へ、目の広場の縁へ、北のクリニックへ軸が続き、路面の矢印が方向を示す。屋台の間の路地は細いが色で読める。",
    "インプラントと端末はリング沿い、食べ物・看板・吊り提灯は屋台の前、医療用品はクリニックの前に限って置いている。",
    "屋台の層は中密度、目の広場と環状路は広い余白。屋台の庇は暗い路面の上で控えめに見える（LOW）。",
    "屋台の壁・柱・販売機・端末が遮蔽。目の広場・環状路・路地は歩ける。目の上の柱は歩行を妨げない間隔で置いている。",
    "環状と放射状の構図、床に描かれた目という主役は、他の9マップのどれとも異なる。",
    "Ring + Hub + Layered：目の広場、環状路、屋台の層、外周の店舗の壁。"
  ]),
  "fm21-05": entry([
    "北端のDJステージは、ネオンの縁の壇、十四マス超のスクリーンの壁、スピーカーの塔、中央のホログラムのDJ卓で、representative.jpgの正面に収まる。ライトが強い箇所は床の輪が見えにくい（LOW）。",
    "輪状に光るダンスフロア、レーザーの扇、シアンのバー、個室、暗い階段室で地下クラブとして読める。",
    "細い階段室が一直線にフロアへ続き、路面の矢印と交互の管灯が進行方向を示す。フロアから舞台のスロープへ軸が続く。",
    "レーザーとグリッチはダンスフロア、瓶とグラスはバーと個室、警告ホログラムは扉の前、非常口灯は北東に限って置いている。",
    "最小のマップで光源の密度は高い。階段室は疎、フロアとステージの周りは密。",
    "壁・スピーカー・バー・個室の仕切り・ステージの機器が遮蔽。フロア・階段室・個室の入口は歩ける。",
    "暗い細い階段室から一気に開く構図と紫の彩度は、他の9マップのどれとも異なる。",
    "Reveal + Symmetry + Hub：階段室、扉、輪状のフロア、舞台。"
  ]),
  "fm21-06": entry([
    "北の一段高いデッキのヘリパッド（黒い円盤、黄色い輪、白いH）は、representative.jpgで階段の上から画面の中央に読め、背後の広告板の裏の骨組みのマゼンタの光が空を染める。ホバークラフトは画面の端で小さい（LOW）。",
    "屋上の縁のシアンの光、機械の野、庭園、アンテナ、遥か下の街の灯りで超高層ビルの屋上として読める。街の灯りは暗く、wide frameで確認する。",
    "小屋から機械の間の通路を抜け、中央デッキを通って階段へ、シアンの縁と琥珀の誘導灯が道筋を示す。",
    "蒸気と配管は機械の野、花と植木は庭園、警告のストライプはヘリパッド、小型アンテナは各島に限って置いている。",
    "低密度。屋上の空白と暗い空を意図として使い、機械の野と庭園だけに要素を置いている。",
    "機械・タンク・植木・アンテナ・手すり・縁が遮蔽。デッキ・橋・庭園は歩ける。橋は細い道として意図している。",
    "高さと空の暗さ、三つの島と空中橋という構図は、他の9マップのどれとも異なる。",
    "Reveal + Fragmented + Layered：小屋、機械の野、ヘリパッドのデッキ、庭園、二つの空中橋の島。"
  ]),
  "fm21-07": entry([
    "北端の駅舎は、白く灯るアーチ、リング状の大時計、コードレインのマーキー、両翼の広告帯で、representative.jpgの上半分とwide-representative.jpgで読める。大時計は通常倍率では画面上端に近い。",
    "広告の画面の渓谷、バスのロータリー、高架と白い電車、地下道、駅舎で駅前として読める。",
    "地下鉄の階段から軸が島、地下道、噴水を経て駅のアーチへ一直線に続き、路面の矢印が方向を示す。",
    "ホロ画面とポスターは画面の渓谷、バス停と自販機はロータリー、警告ホログラムは地下道、タクシー乗り場の看板は北の前庭に限って置いている。",
    "高密度。広告の画面の渓谷が壁面を埋め、軸と前庭は余白として開けている。",
    "画面の壁・広告塔・バス停・自販機・柱が遮蔽。軸・ロータリー・地下道・前庭は歩ける。",
    "色が最も多い画面の渓谷と白い電車は、他の9マップのどれとも異なる。",
    "Axis + Hub + Layered：階段、ロータリー、高架の地下道、前庭、駅舎。"
  ]),
  "fm21-08": entry([
    "北端の円形の金庫室の光の柱（メインフレーム）は、representative.jpgで金庫室の南の門から見上げる画の中心になり、白い炉心と周りの記憶スタックが最も明るい。",
    "冷たい青のラック、パケットの流れる通路、琥珀色の冷却プラント、制御室でデータセンターとして読める。",
    "七マス幅の通路が搬入口から金庫室まで一直線に続き、パケットの流れる床が進行方向を示す。",
    "ラックと端末はホール、タンクとバルブは冷却プラント、発電機はUPS室、モニターは制御室に限って置いている。",
    "ホールはラックで中密度、金庫室と主通路は余白。",
    "ラック・タンク・発電機・コンソール・金庫室の壁が遮蔽。通路・冷却通路・扉は歩ける。ラックの間の通路は四マス幅。",
    "整然とした冷たい青の格子と一本の光の柱は、他の9マップのどれとも異なる。",
    "Layered + Corridor + Symmetry：搬入口、主通路、二つのホール、金庫室。"
  ]),
  "fm21-09": entry([
    "北の覚醒の間の青白く光るカプセルの列は、representative.jpgで入口から見渡せ、橙色の作業灯の工場の中で唯一の冷たい光として読める。",
    "コンベア、プレス、炉、骨格のラック、皮膚の槽、レンズの工程、カプセルでアンドロイド工場として読める。",
    "S字のコンベアに沿って歩ける通路が続き、ベルトの矢印が工程の順を示す。",
    "炉とプレスは鋳造、ステイシスポッドは骨格、標本タンクは皮膚の槽、スキャナーは眼の工程、ベッドと生命維持は覚醒の間に限って置いている。",
    "中密度。ライン沿いは工程ごとに密、工程の間は余白。",
    "機械・ポッド・タンク・スキャナー・クレーンが遮蔽。ベルトの脇の通路と覚醒の間は歩ける。",
    "橙の作業灯とS字の一本のラインは、他の9マップのどれとも異なる。",
    "Corridor + Landmark Chain + Layered：原料、鋳造、骨格、皮膚、眼、品質ゲート、覚醒の間。"
  ]),
  "fm21-10": entry([
    "広場の北端の巨大なネオンの鳥居は、赤い二本の柱、赤と桃色の二重の梁、紫のホログラムの門で、representative.jpgの上半分に収まり、足元の水たまりに桃色が映る。",
    "ほぼ黒の乾いたアスファルトに対し、明るく彩度のある水たまり（空の青、桃、シアン、紫、琥珀）が縁取りつき・波紋つきで出発地点から橋、広場まで通りに沿って並び、ネオン看板の脇には光から伸びる縦長の映り込みが落ちる。通常倍率のnavigation画像・representative画像のどれでも濡れた路面が確認でき、運河の橋、鳥居の並木、屋台、桃と青のネオンと合わせて雨の夜の街として読める。",
    "細い通りが南から北へ曲がりながら続き、鳥居の並木と石の板の列が広場へ誘導する。",
    "波紋は水たまりのセルの上だけ、提灯と祈りの紙は鳥居の並木と広場、湯気と食べ物は屋台、ポスターとカメラは街路に限って置いている。",
    "低密度。空白と暗さを意図として使い、鳥居の広場と屋台の周りにだけ要素を置いている。全体に暗い（LOW）。",
    "建物・自販機・鳥居の柱・運河が遮蔽。通り・橋・広場・鳥居の下は歩ける。運河は深い水として暗い青で描き、橋以外は渡れない。",
    "雨と水たまり、桃と青だけの色、一つの巨大な赤い鳥居は、他の9マップのどれとも異なる。",
    "Organic + Reveal + Landmark Chain：通り、運河の橋、鳥居の並木、広場、鳥居。"
  ])
};

export const PACK_NOTES = {
  landmarks: "ten different primary landmarks: a stepped neon tower at the head of an avenue (01), a glass cylinder with a column of light inside a floor emblem (02), a stacked-container heap with a pink sign (03), a giant cybernetic eye that is the plaza floor (04), a DJ stage under a wall of screens (05), a helipad under the back of a billboard (06), a station with a ring clock and arch (07), the Mainframe core in a circular vault (08), a hall of awakening cradles at the end of an assembly line (09), a giant neon torii framing a portal (10)",
  identity: "contact sheets (normal-play representative frames, wide frames and spawn frames) show ten different palettes and compositions: magenta/cyan avenue, cold white symmetric lobby, green-grey container slum, orange/magenta eye market, violet club, dark blue rooftop with cyan lips, multicolour ad canyon, cold blue server aisles, orange factory line with a blue-white hall, pink/blue rain street",
  cohesion: "one material language: night-soaked Standard Tiles asphalt/concrete/metal, one re-tinted wall material for facades and signs, Core cyber floors/walls/objects/decorations with per-place colour schemes (design/kit.mjs); light density and colour rationing vary the places while neon tubes, display walls, hologram objects, data floors and wet reflections tie them together",
  residual: [
    // FM21-L2 now covers the slum, rooftop and rain street only as intentional darkness; the Stack and the wet street were reworked after the independent content review
    { id: "FM21-L1", map: "FM21-01/02/05", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "Scene lights are painted over the tiles (translucent gradients), so a strong light washes bright wall faces and floor patterns toward pastel in places; mitigated by lowering intensities and lighting landmarks from the floor in front, not removed.", status: "OPEN_ACCEPTED" },
    { id: "FM21-L2", map: "FM21-03/06/10", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "Darkness is intentional for the slum, rooftop and rain street, but at default zoom the lowest-contrast areas have little to read beyond lights; the wide frames show the full composition.", status: "OPEN_ACCEPTED" },
    { id: "FM21-L3", map: "FM21-01..10", severity: "LOW", source: "author self-QA (not an independent finding)", summary: "No audio scene is bound: no cyberpunk audio resource is reachable from a content pack, and none was fabricated.", status: "OPEN_ACCEPTED" }
  ]
};
