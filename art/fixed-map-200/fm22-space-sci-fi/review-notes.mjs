// Supervising self-review notes for the FM-22 redesign. Every observation was written while
// looking at the committed evidence images of the same source commit; none is a measurement.
// This is implementer self-QA in supervising mode, not an independent review.
const ev=(id,...names)=>names.map(n=>`${id}/${n}.jpg`).join('; ');
const V=(id,o)=>({
 V01:{evidence:ev(id,'landmark','representative','overview'),observation:o.V01},
 V02:{evidence:ev(id,'spawn','overview'),observation:o.V02},
 V03:{evidence:ev(id,'approach-1','approach-2','landmark'),observation:o.V03},
 V04:{evidence:ev(id,'secondary','dense'),observation:o.V04},
 V05:{densityClass:o.density,evidence:ev(id,'dense','overview'),observation:o.V05},
 V06:{evidence:`${id}/game-collision-overlay.jpg; ${id}/collision-overlay.png`,observation:'ゲームの衝突表示・地形・Object footprintと全セルのruntime差分0を併せて確認。主経路は両側が通行可能な幅3以上。'},
 V07:{evidence:'contact-sheet.jpg; gameplay-contact-sheet.jpg',observation:o.V07},
 V08:{evidence:ev(id,'overview'),spatialStructure:o.structure,observation:o.V08}
});

export const NOTES={
'fm22-01':{
 redesign:{originalIssues:['実Spawnが中央反応炉の脇で、橋を渡る演出が成立しなかった','全域が青緑の発光格子で他マップと同質','反応炉が床模様に埋もれた'],
  changes:['環状ハブを中心から外し、実Spawn(32,22)を西橋の根元に置いた。真空の環は南北へ開き、7セル先に反応炉が見える','反応炉を暗い坑(pit)と明るい縁、強い光だまりで囲み、周囲と明度差を作った','外周デッキを方角ごとに役割・色温度で区別(西=到着広場、北=窓際の展望、東=設備、南=ドック)','橋は発光格子ではなくzero-g-grateの暗い足場']},
 firstScreen:'西橋の根元。南北は黒い真空、右奥7セル先に反応炉が青白い光だまりの中で脈打つ。左には暖色の到着広場の一部。',
 walk:'実キー入力で橋を渡る(approach-1/2)。進むほど島の四隅の枠と炉が大きくなり、南北に別の橋が見える。',
 materials:'床は5系統(到着/展望/設備/ドック/島)。発光格子は使わない。',
 visual:V('fm22-01',{V01:'反応炉は暗い坑と光だまりで主役。周囲の小物は外周デッキに限定。',V02:'環状の公共デッキ、黒い真空、保守橋、炉島=宇宙ステーション中央区画として矛盾なし。',V03:'橋の一直線の先が炉。経路上に装飾なし。',V04:'ベンチ・売店=広場/展望、生命維持・発電=設備側、ドローンドック=ドック側。',V05:'島周辺は余白、外周に機能小物。',density:'Medium',V07:'真空に浮かぶ炉は他にない。',V08:'Hub / Ring / Reveal。',structure:['Hub','Ring','Reveal']}),
 residual:['反応炉のsprite自体は小さく、主役感は光・坑・島の構成に依存する(新素材は作らない方針)。']},
'fm22-02':{
 redesign:{originalIssues:['実Spawnが指令室の中央で、狭い入口から広がる導入が失われた','広い金属床だけの空間に見えた'],
  changes:['船尾の背骨通路を延長し、実Spawn(16,17)を通路4セル奥に置いた。戸口の先に指揮区画の下端と琥珀の光が見え、歩くと扇が開き、船首窓が現れる','操舵席の列→ホロ航法卓(青いガラス床の台)→艦長席(暖色の台)→船首窓を軸線上に並べ関係を明確化','紺と琥珀の配色に変更。発光格子は使わない']},
 firstScreen:'背骨通路の途中。前方の戸口の先に暗い指揮区画の下端と琥珀の台。左右に整備区画の枠。',
 walk:'4歩で扇が開き(approach-1)、航法卓の青い台と船首窓の列が現れる(landmark)。',
 materials:'navigation-deck/glass-deck/pressure-deck/maintenance-hatchの4種、紺・琥珀・青の三色。',
 visual:V('fm22-02',{V01:'航法卓は青い台で艦長席・窓と一直線に並ぶ。',V02:'操舵席・窓・艦長席=宇宙船の指揮区画。',V03:'背骨から戸口、台へ一直線。',V04:'画面は操舵列の前、星図は航法卓の脇、整備区画は無飾。',V05:'指揮区画はMedium、背骨は空間を保つ。',density:'Medium',V07:'紺と琥珀の対称空間。',V08:'Symmetry / Reveal。',structure:['Symmetry','Reveal']}),
 residual:['操舵席のconsole spriteは小さい。列と画面装飾で読ませている。']},
'fm22-03':{
 redesign:{originalIssues:['生活感が弱い','廊下が発光格子で冷たい機械設備の対比が曖昧'],
  changes:['廊下を冷たい青灰の鋼板にし、生命維持・配管を廊下側に集約','六つの個室を別の住人・別の床色・別の灯りで差別化(寝室・書斎・食堂・子供部屋・居間・栽培室)','真北に暖色の温室と窓辺の共同食卓。実Spawn(22,17)はその真南','ベッド・毛布・カップ・皿・本・暖炉・おもちゃ・作物で生活の痕跡を表現']},
 firstScreen:'冷たい青灰の廊下。真北に暖かな灯りの温室が口を開け、左右の個室から暖色の灯りが覗く。',
 walk:'温室へ北進(approach)。窓と食卓が見え、周囲の個室の床色が変わっていく。',
 materials:'廊下=鋼板、個室6色のpressure-deck、温室=暖色+ガラス床。',
 visual:V('fm22-03',{V01:'窓辺の食卓が暖色の光と植物で主役。',V02:'個室・食卓・植物・暖炉=居住区。',V03:'廊下から温室へ直進、戸口は幅3。',V04:'ベッド・毛布は個室、皿・カップは食卓、酸素・配管は廊下。',V05:'Dense。個室は家具で埋めるが経路は空ける。',density:'Dense',V07:'暖色の生活空間は唯一。',V08:'Corridor / Layered。',structure:['Corridor','Layered']}),
 residual:['個室内の家具spriteは小さく、生活感は配置数と色に依存。']},
'fm22-04':{
 redesign:{originalIssues:['灰色の工業施設に見え、月面の孤独感が弱い','発光誘導床が景観の中心'],
  changes:['発光誘導床を廃止。実Spawn(32,22)は平原の中央で、建物は両端の画面外','浅い鉢状のクレーターを踏破経路が横切り、縁越しに通信棟のアンテナ群が現れる','加圧棟を小型化(着陸棟・通信棟)し、太陽電池・ローバーは機能位置にのみ置く','硬い白光とコントラスト、航路標識灯のみ暖色']},
 firstScreen:'何もない灰色の平原の真ん中。航路標識灯が東西へ、左右の端に建物の気配。',
 walk:'クレーターの鉢を横切り(approach-1)、縁を越えて通信棟の入口に至る(landmark)。',
 materials:'noise-contours(2トーン+暗い海)、concentric(鉢)、topographic-lines(縁)。',
 visual:V('fm22-04',{V01:'通信棟とアンテナ群・赤い警告灯が地平線の主役。',V02:'灰色の地表・クレーター・小さな加圧棟=月面基地。',V03:'標識灯と暗い轍の帯で東へ。',V04:'工具はローバー、アンテナは通信棟、小石は縁のみ。',V05:'Sparse。空白が主役。',density:'Sparse',V07:'青緑の発光を一切使わない唯一の景観。',V08:'Landmark Chain / Organic。',structure:['Landmark Chain','Organic']}),
 residual:['平原が広く、初見画面は意図的に静か。アンテナspriteは小さい。']},
'fm22-05':{
 redesign:{originalIssues:['水循環プラントが床模様にすぎない','月面基地と差別化不足'],
  changes:['実Spawn(32,24)を広場の十字路に置き、真北に水槽・タービン・水盆を備えたプラントの門','水(wave-interference)の水路をプラントから通りの縁に沿って全地区へ伸ばし、赤土との対比を作った','住居・温室ドーム・探査車庫・太陽電池を機能で分離']},
 firstScreen:'赤土の十字路の広場。真北に青い水路と水槽のプラント門。',
 walk:'門を抜け(approach)、水槽とタービンに囲まれた水盆に至る(landmark)。',
 materials:'赤土2トーン、道路=鋼板、水=wave-interference、温室=緑、プラント=青白。',
 visual:V('fm22-05',{V01:'青い水槽と水盆が赤土の中で主役。',V02:'住居・温室・車庫・水路=火星の居住地。',V03:'広場から門へ直進。水路は経路脇。',V04:'作物=温室、毛布・カップ=住居、ラベル=車庫。',V05:'Medium。',density:'Medium',V07:'赤と青の対比で月面と明確に異なる。',V08:'Hub / Layered。',structure:['Hub','Layered']}),
 residual:['住居の外観は小さな箱形。内部の家具で生活を示している。']},
'fm22-06':{
 redesign:{originalIssues:['採掘クレーンと鉱脈の存在感が弱い','奥へ進む産業の深まりが不明瞭'],
  changes:['実Spawn(34,22)は作業拠点の荷積み場。桁→北の中継岩塊(銅と青緑の鉱脈、掘削・コンベア)→南下してクレーン','クレーンは二基+虚空へ伸びる二段トラスのブーム(壁タイルで構成、不通)','警告色を黄、岩は紫褐色にして他マップと区別']},
 firstScreen:'荷積み場の琥珀色の床と、東へ伸びる桁。右上に鉱脈の橙。',
 walk:'桁を東へ、北へ折れ中継岩塊の鉱脈を横切り、南下してクレーン(approach-1/2, landmark)。',
 materials:'岩=shattered-plane、桁=cargo-rail、拠点=hangar-guideline、デッキ=zero-g-grate。',
 visual:V('fm22-06',{V01:'二基のクレーンとブームがランドマーク。',V02:'岩塊・桁・クレーン・鉱石=小惑星採掘場。',V03:'桁は幅4で屈曲部に黄の警告線。',V04:'警告は桁、鉱石は中継岩塊、燃料・重機はクレーン周辺。',V05:'Medium。',density:'Medium',V07:'紫褐色の岩と黄の警告色、断片地形。',V08:'Fragmented / Landmark Chain。',structure:['Fragmented','Landmark Chain']}),
 residual:['クレーンspriteは小さく、ブームの壁タイルと光に依存。']},
'fm22-07':{
 redesign:{originalIssues:['長軸が単なる発光通路に見える','駅の奥行きが実Spawnから伝わらない'],
  changes:['長軸を東西に倒し、初期画面で長さが読めるようにした。実Spawn(34,20)は軸と大コンコースの交点','柱廊の反復と等間隔の天井灯の光だまりで距離感を作り、東端の昇降ケージの金色の光が右端に漏れる','待合(北)・貨物側線(南)・乗降軸・ケージ・到着ホール(西)を機能で区別','白金の配色']},
 firstScreen:'大コンコースの中心。金色の航路灯が東西へ延び、右端に黄金色の光。',
 walk:'柱廊を東へ歩き(approach-1/2)、光が黄金のケージの円に変わる(landmark)。',
 materials:'軸=orbital-platform、コンコース=sterile-seam、待合=pressure-deck、貨物=cargo-rail、ケージ=docking-ring+airlock-wall。',
 visual:V('fm22-07',{V01:'黄金のケージと白熱の昇降柱が軸の終点。',V02:'改札・待合・貨物・ケージ=軌道エレベーター駅。',V03:'軸は幅5。',V04:'ラベル=貨物、ベンチ・自販機=待合、改札エミッタ=到着ホール。',V05:'Medium。',density:'Medium',V07:'白金の大きな駅。',V08:'Axis / Symmetry / Reveal。',structure:['Axis','Symmetry','Reveal']}),
 residual:['西の到着ホールは余白が大きい。']},
'fm22-08':{
 redesign:{originalIssues:['人間の研究室と異星技術の対比が弱い','近づく体験がない'],
  changes:['実Spawn(27,21)は研究室の広間。ガラス越しに異星の部屋の西端が見える','研究室の床が清潔→損傷→蝕まれる(overgrown)と変化し、除染通路を抜けると紫・緑の生体空間','研究室を保管庫・湿式実験室・医療室に分け、広間は観察用']},
 firstScreen:'白く冷たい広間。ガラス越しに紫と緑の脈打つ異星の部屋。',
 walk:'床の状態が変わりながら除染通路へ(approach-1/2)、標本の円環の縁に至る(landmark)。',
 materials:'人間=sterile-seam/laboratory-tile/cryogenic-deck、異星=biotech-membrane/vein-network/alien-hive/bio-circuit。',
 visual:V('fm22-08',{V01:'中央の標本と記号の輪が異星部屋の主役。',V02:'研究設備と生体部屋の対比。',V03:'広間から除染通路へ直進。',V04:'ラベル・画面=研究室、卵・粘液=異星部屋、警告灯=境界。',V05:'Dense。',density:'Dense',V07:'唯一の有機/無機の対立。',V08:'Layered / Reveal。',structure:['Layered','Reveal']}),
 residual:['異星の床パターンは反復が目立つ。']},
'fm22-09':{
 redesign:{originalIssues:['実Spawnが主景付近で、南の接近演出が成立しない','ゲートが床模様で主役にならない'],
  changes:['実Spawn(44,26)は封鎖された較正通路の途中。琥珀の遮断枠と、右端ににじむ紫の光だけが予告','遮断枠を抜けると真空上の橋。景観が暗い鋼から紫の隔離空間に一変','壁タイルで円環のゲート(外環+暗い事象の地平)を構成。六基の制御器が放射状の導管でゲートに接続','研究・制御用の整備区画を実Spawnの背後に配置']},
 firstScreen:'較正通路の途中。前方の琥珀の遮断枠の向こうに紫の光がにじむ。',
 walk:'遮断枠(approach-1)→真空上の橋(approach-2)→ゲート正面(landmark)と景観が段階的に変わる。',
 materials:'通路=鋼+琥珀、隔離室=phase-grid/prism-channel/plasma-conduit+紫、ゲート=singularity-frame+quantum-curtain。',
 visual:V('fm22-09',{V01:'円環ゲートが紫の光だまりの中心。',V02:'遮断枠・橋・円環ゲート・制御器=ワープゲート施設。',V03:'通路から橋、ゲートまで一直線。',V04:'警告=遮断枠、画面=制御卓、粒子・導管=ゲート。',V05:'Sparse。',density:'Sparse',V07:'紫の隔離空間は唯一。',V08:'Ring / Symmetry / Reveal。',structure:['Ring','Symmetry','Reveal']}),
 residual:['ゲートは壁タイルの円で、角が階段状。制御器spriteは小さい。']},
'fm22-10':{
 redesign:{originalIssues:['損壊・放棄・緊急脱出の痕跡が弱い','広い空白が「何もない」ように見える'],
  changes:['実Spawn(31,20)は船殻欠損の南縁。北は黒い真空、縁は焦げた床と引き裂かれた板','琥珀の避難矢印は全て西の脱出艇ベイ(空の台座)を指し、プレイヤーは逆に東縁沿いの迂回路で停止炉へ','割れたポッドとガラス片、毛布、散乱した貨物、押しつぶされた車両、停止炉の灰と残り火','非常灯は点滅、脱出艇ベイは緑の非常口灯']},
 firstScreen:'欠損の縁の上。北に黒い真空、足元に焦げた床と残骸、琥珀の矢印が西を指す。',
 walk:'東へ、縁沿いに北上(approach-1/2)、停止炉の部屋(landmark)。',
 materials:'暗い鋼+錆+琥珀、破損状態のscrap-composite/reactor-deck、脱出艇ベイは緑。',
 visual:V('fm22-10',{V01:'停止炉が北東の赤い残り火の主役。',V02:'破損・放棄・脱出=放棄された宇宙船。',V03:'縁沿いに東へ、幅4。',V04:'ガラス片=ポッド、錆・油=貨物、灰=炉、緑灯=脱出艇ベイ。',V05:'Dense。',density:'Dense',V07:'暗さと損壊で唯一。',V08:'Corridor / Fragmented / Reveal。',structure:['Corridor','Fragmented','Reveal']}),
 residual:['全体に暗い。障害物の読みやすさを優先して明度を上げたが、雰囲気とのバランスは独立レビューで確認されたい。']}
};

export const PACK_NOTES={
 redesign:'FM-22は「実Spawnから成立する第一印象」「場所ごとの素材と光」「壁タイルとライトで作る大きな主景」で再設計した。発光する誘導床(gravity-lane)は0セル。',
 findings:[
  {id:'HIGH-1 実Runtime Spawnが導入演出を飛ばす',resolution:'全マップで主景を中心から外し、実Spawnを接近の起点に設計。authored entry==runtime spawnをビルド/QAで強制。spawn.jpgと実キー歩行で全10マップを確認。'},
  {id:'MEDIUM-2 青緑の発光通路が強く似て見える',resolution:'gravity-lane 0セル。マップごとにパレット・床素材・光色を設計(紺/琥珀、暖色、灰、赤、紫褐、白金、白と紫緑、紫、暗い鋼)。'},
  {id:'MEDIUM-3 主ランドマークが埋もれる',resolution:'坑・光だまり・壁タイルの円環/ブーム・暗い余白で階層を作り、主景周辺を空けた。'},
  {id:'MEDIUM-4 生活感・産業感・損壊感が不十分',resolution:'居住区6室の住人差、採掘の産業の深まり、放棄船の損壊/避難の痕跡を機能配置で表現。'}],
 residual:['Core spriteは1x1が小さく、主景の存在感は光・床・壁タイルの構成に依存する(新素材は作らない方針)。','10マップの明度差が大きい(放棄船・月面は暗い/静か)。独立レビューで確認されたい。','FM-07正式認証・Android実機証拠は未完了(外部ブロッカーE01)。通常サーバーのRuntime release artifactは古いまま(E02)。']
};
