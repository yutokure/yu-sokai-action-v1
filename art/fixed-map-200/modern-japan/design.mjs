// FM-18 owns this recipe. Shared FM-06 tools and its station remain read-only.
// Run from any directory: node art/fixed-map-200/modern-japan/build.mjs
import { Canvas, toSource } from '../../../tools/fixed-map-200/design/painter.mjs';
import { stationSource } from '../../../tools/fixed-map-200/design/station.mjs';
import { shortestPath } from '../../../tools/fixed-map-200/map-qa.mjs';

export const PACK = {
  id: 'fixed-map-200-fm18', name: 'Fixed Map 200 — Modern Japan', version: '0.1.0',
  author: 'Yu Sokai Action Project',
  description: 'FM-18: ten authored places in modern Japan. Content review candidate; FM-07R release certification remains open.',
  features: ['core-procedural-assets-v1'],
  imports: [{ pack: 'yu-standard-tiles', version: '^1.1.0', required: true, allow: ['materialSet:standard-materials'] }]
};
const STD = 'yu-standard-tiles:standard-materials';
const names = ['地方駅前','大都市繁華街交差点','住宅街','商店街','コンビニ前','学校校庭','オフィスビルフロア','地下鉄駅','高架下','田んぼに囲まれた田舎道'];
const point = ([x,y], note) => ({x,y,passableRequired:true,note});

function canvas(width, height) {
  const c = new Canvas({width,height,seed:18});
  let ch = 0x100;
  const f = (name, material, tint) => c.floor(name,String.fromCharCode(ch++),STD,material,tint?{tint}:undefined);
  const w = (name, material, tint) => c.wall(name,String.fromCharCode(ch++),STD,material,tint?{tint}:undefined);
  f('pave','surface-concrete','#b8b7af'); f('road','surface-asphalt');
  f('stone','surface-polished-stone','#d8d4c8'); f('brick','surface-brick','#b48a77');
  f('grass','surface-grass'); f('soil','surface-dirt','#c7ae85');
  f('wood','surface-wood-floor'); f('water','surface-shallow-water','#8baa99');
  f('crop','surface-farmland','#72914d'); f('gravel','surface-gravel');
  f('white','surface-concrete','#f6f0d9'); f('yellow','surface-concrete','#d8b640');
  f('blue','surface-polished-stone','#5a8794'); f('green','surface-concrete','#4f8b68');
  f('dark','surface-polished-stone','#66777d');
  w('boundary','wall-concrete','#52636a'); w('house','wall-concrete','#dccdb0');
  w('red','wall-brick','#ad6c56'); w('glass','wall-metal','#66939a');
  w('metal','wall-metal','#b0bfca'); w('hedge','surface-dense-forest-as-wall');
  w('canal','surface-deep-water-as-wall'); w('rail','surface-gravel-as-wall','#526064');
  w('pillar','wall-concrete','#596773'); w('roof','wall-metal','#386b77');
  const objects = {
    vending:'vending-machine',locker:'locker-bank',bench:'park-bench',shelter:'bus-shelter',
    kiosk:'street-kiosk',planter:'hydroponic-planter',desk:'office-desk',sofa:'sofa',
    cabinet:'filing-cabinet',shelf:'bookshelf',table:'long-table',chair:'chair',
    stall:'market-stall',crate:'crate-stack',barrel:'barrel-stack',dumpster:'dumpster',
    tree:'broadleaf-tree',willow:'willow-tree',hedge:'hedge-block',gate:'scanner',
    barrier:'traffic-barrier',generator:'generator',valve:'valve-station',pallet:'pallet-stack'
  };
  for(const [key,id] of Object.entries(objects)) c.object(key,String.fromCharCode(ch++),`core:obstacle-${id}`);
  const decorations = {
    sign:'road-sign',lamp:'street-lamp',post:'poster',mail:'mailbox',mark:'road-marking',
    drain:'drain-grate',manhole:'manhole-cover',stripe:'warning-stripe',cone:'traffic-cone',
    pot:'potted-plant',flower:'flowerbed-border',tulip:'tulip',grass:'grass-tuft',
    crop:'crop-shoots',wheat:'wheat-sheaf',reed:'reed-clump',leaf:'leaf-litter',
    goods:'hanging-goods',food:'food-basket',fruit:'fruit-display',bread:'bread-tray',
    fish:'fish-basket',cloth:'fabric-roll',canopy:'canopy-trim',board:'signboard',
    box:'cardboard-stack',trash:'trash-bag',paper:'newspaper',camera:'security-camera',
    graffiti:'graffiti',cable:'cable-bundle',pipe:'pipe-segment',rust:'rust-patch',
    book:'book-stack',screen:'monitor-screen',cup:'cup',blueprint:'blueprint',broom:'broom',bucket:'bucket'
  };
  for(const [key,id] of Object.entries(decorations)) c.decoration(key,String.fromCharCode(ch++),`core:decor-${id}`);
  c.fillAll('pave');
  return c;
}
const put = (c,key,x,y) => c.put(key,x,y,{strict:true});
const deco = (c,key,x,y) => { if(!c.deco(key,x,y)) throw new Error(`decoration ${key}@${x},${y} rejected`); };
function lamp(c,x,y,color='#ffe2a4',intensity=.45) {
  deco(c,'lamp',x,y); c.light(x+.5,y+.5,4,color,intensity);
}
function building(c,x0,y0,x1,y1,kind='house') {
  c.rect(x0,y0,x1,y1,kind);
  // Windows belong to the solid facade, never walkable fake doors.
  for(let x=x0+1;x<x1;x+=3) c.set(x,y1,'glass');
}
function route(c,points,radius=2,material='road') {c.stroke(points,radius,material);}
function sceneFor(id,period) {
  const periods = {
    dusk:['#e3b78d',.82],night:['#8294b2',.70],day:['#dce3df',1],
    interior:['#d5dfe6',.9],underground:['#8eabb8',.82],dawn:['#c8d9c2',.9]
  };
  const [ambientColor,ambientIntensity] = periods[period];
  return {id:`${id}-scene`,name:`${names[Number(id.slice(-2))-1]} — ${period}`,
    coreStyle:{theme:'core:scene-modern-metropolis',decorationDensity:0,
      palette:{base:'#68757d',secondary:'#96a5ad',line:'#e1e4df',accent:'#dfb14c',emissive:'#e7f1c9',
        outline:'#26333e',body:'#728793',surface:'#c6c9bc',trim:'#53636b',metal:'#9babb0',fabric:'#a55f54',
        detail:'#dde1d7',leaf:'#547d3e',stem:'#5a623b',petal:'#dd9aab',light:'#e4edbd'}},
    lighting:{ambientColor,ambientIntensity},
    colorGrading:[{type:'vignette',strength:.12}]};
}
function finish(n,c,intent) {
  const id=`fm18-${String(n).padStart(2,'0')}`;
  c.seal('boundary');
  // Deliberately fail rather than repair/wall off isolated walkable cells.
  if(c.components().sizes.length!==1) throw new Error(`${id}: disconnected ${c.components().sizes}`);
  const anchors={entry:point(intent.entry,'入口のreview anchor（runtime spawn overrideではない）'),
    primaryLandmarkAccess:point(intent.access,'主景の前の歩行・観賞地点'),exit:point(intent.exit,'内周の退出方向'),
    secondaryLandmarks:intent.secondary.map(([id,xy,note])=>({id,...point(xy,note)})),
    activityZones:[{id:'activity',...point(intent.access,'主景前の移動空間')}],
    quietZones:[{id:'quiet',...point(intent.quiet,'密度を抑えた退避・休憩域')}]};
  const blocked=c.blockedGrid(),blockedAt=(x,y)=>blocked[y*c.width+x]===1;
  const clearanceBlocked=(x,y)=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx<0||y+dy<0||x+dx>=c.width||y+dy>=c.height||blockedAt(x+dx,y+dy))return true;return false;};
  const path=(from,to)=>{const result=shortestPath(c.width,c.height,clearanceBlocked,anchors[from],anchors[to]);if(!result)throw new Error(`${id}: no wide route ${from} -> ${to}`);return result;};
  const review={sizeTier:intent.tier,spatialStructure:intent.structure,densityClass:intent.density,
    themeStatement:intent.premise,primaryLandmark:{description:intent.landmark,cells:[intent.landmarkCell],viewOnly:true},
    design:{...intent,firstView:intent.firstView,decorationLanguage:intent.decor,
      sightline:intent.sightline,gameplayMovement:'主要経路は2マス以上。隣接の広場・側廊で回避と方向転換が可能。',
      audio:'既存FM-06駅前と同じく専用audioSceneなし。現代環境に無関係なFantasy音源を依存追加しない。'},
    anchors,requiredConnections:[['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit'],
      ...intent.secondary.map(([key])=>['entry',key]),['entry','quiet']],
    protectedRoutes:[{id:'arrival',from:'entry',to:'primaryLandmarkAccess',waypoints:path('entry','primaryLandmarkAccess'),minWidth:2,purpose:intent.hook},
      {id:'onward',from:'primaryLandmarkAccess',to:'exit',waypoints:path('primaryLandmarkAccess','exit'),minWidth:2,purpose:'主景から退出方向へ'}],
    intendedEnclosures:[]};
  const scene=sceneFor(id,intent.period);
  return toSource(c,{canonicalId:id.toUpperCase(),id,name:names[n-1],description:intent.premise,
    tags:['fixed-map-200','fm-18','modern-japan',intent.period],visualScene:scene.id,package:PACK,scene,review});
}

function crossing() {
  const c=canvas(58,46);
  // Four unequal city blocks frame a broad, diagonal pedestrian crossing.
  c.rect(1,17,56,29,'road');c.rect(22,1,35,44,'road');
  building(c,2,2,18,12,'roof');building(c,39,2,55,14,'metal');
  building(c,2,34,16,43,'red');building(c,40,34,55,43,'house');
  c.rect(3,14,19,16,'brick');c.rect(39,17,54,19,'blue');
  for(let x=18;x<=39;x++) for(let y=16;y<=31;y++)
    if(Math.abs((y-16)-(x-18)*.65)<2 && (x%3!==0)) c.set(x,y,'white');
  for(let x=23;x<=34;x+=3) {c.rect(x,12,x+1,16,'white');c.rect(x,30,x+1,34,'white');}
  for(const [x,y] of [[19,16],[38,16],[19,32],[38,32]]) {deco(c,'sign',x,y);c.light(x,y,6,'#7fceea',.6);}
  for(const [x,y] of [[5,15],[12,15],[44,16],[52,16],[5,32],[13,32],[45,32],[52,32]]) lamp(c,x,y,'#b8dfff');
  for(const [x,y] of [[4,13],[10,13],[40,15],[48,15],[3,33],[12,33],[44,33],[52,33]]) deco(c,'post',x,y);
  put(c,'kiosk',4,19);put(c,'vending',53,26);put(c,'vending',54,26);put(c,'shelter',17,35);
  put(c,'planter',38,36);put(c,'planter',38,41);put(c,'bench',37,38);
  for(const [x,y] of [[7,18],[50,29],[28,7],[28,39]])deco(c,'mark',x,y);
  deco(c,'manhole',18,27);deco(c,'drain',36,33);deco(c,'camera',39,15);
  // Commercial density belongs at the four frontages, leaving the crossing open.
  // Palette slots are taken from the actual kiosk/poster/neon assets.
  c.object('blueKiosk','\u3001','core:obstacle-street-kiosk',{appearance:{palette:{fabric:'#408fa5',surface:'#a7eaff'}}});
  c.object('redKiosk','\u3002','core:obstacle-street-kiosk',{appearance:{palette:{fabric:'#b95e66',surface:'#ffd5a7'}}});
  c.decoration('blueAd','\u3003','core:decor-poster',{palette:{accent:'#6bc9ed',emissive:'#a7eaff'}});
  c.decoration('redAd','\u3004','core:decor-poster',{palette:{accent:'#dd7b92',emissive:'#ffd5bb'}});
  c.decoration('neonSign','\u3005','core:decor-neon-arrow',{palette:{light:'#8de4ec',emissive:'#9cebf4'}});
  for(const [key,x,y] of [['blueKiosk',2,14],['redKiosk',8,14],['blueKiosk',14,14],
    ['redKiosk',40,30],['blueKiosk',47,30],['redKiosk',54,30]])put(c,key,x,y);
  for(const [x,y] of [[41,15],[46,15],[50,15],[3,30],[10,30]])put(c,'vending',x,y);
  for(const [x,y] of [[20,4],[20,9],[37,5],[37,10],[20,38],[20,42]])put(c,'bench',x,y);
  for(const [x,y] of [[5,13],[11,13],[17,13],[43,15],[53,15],[4,33],[10,33],[42,33],[49,33],[55,33]]){
    deco(c,x%2?'blueAd':'redAd',x,y);c.light(x+.5,y+.5,2.6,x%2?'#8bd4e8':'#e6a6b5',.5);
  }
  for(const [x,y] of [[19,8],[38,11],[18,39],[39,40]])deco(c,'neonSign',x,y);
  return finish(2,c,{tier:'L',structure:['Axis','Hub'],density:'dense',period:'night',
    entry:[28,41],access:[28,25],exit:[28,4],quiet:[38,39],landmarkCell:[28,23],
    landmark:'巨大な斜め横断帯と四隅の青白い標識群',
    premise:'夜の繁華街。四つの異なる建物塊の間に大きな斜め横断帯が開き、掲示と白線だけが人の流れを残す。',
    hook:'四隅の灯りを結ぶ斜め横断帯。駅前の温色・ロータリーとは異なる夜の交点。',
    firstView:'長い南北道路の奥に横断帯の白い扇と左右に開く交差道路。',
    sightline:'南北の道路軸と南西→北東の白帯が交差点中央へ収束。',decor:'掲示はビル際、標識は四隅、路面標示は車道に限定。',
    secondary:[['news',[7,22],'西側キオスク前'],['bus',[19,37],'南西バス停前']]});
}
function residential() {
  const c=canvas(44,38);c.fillAll('grass');
  route(c,[[6,35],[6,25],[21,25],[21,15],[36,15],[36,3]],3,'pave');
  route(c,[[6,35],[6,25],[21,25],[21,15],[36,15],[36,3]],1.5);
  building(c,2,3,15,10);building(c,2,14,14,20,'red');building(c,26,3,32,10,'roof');
  building(c,28,23,41,33,'house');building(c,11,30,23,35,'red');
  c.disc(27,17,5,'brick');c.disc(27,17,3,'grass');put(c,'tree',26,16);
  put(c,'bench',29,20);put(c,'bench',24,20);put(c,'vending',16,18);
  for(const [x,y] of [[4,11],[11,11],[3,21],[12,21],[29,11],[31,34],[39,34],[14,29]]) {deco(c,'mail',x,y);deco(c,'pot',x+1,y);}
  for(let x=3;x<14;x+=2)deco(c,'flower',x,12);
  for(const [x,y] of [[5,23],[19,24],[23,15],[35,11]]) lamp(c,x,y);
  deco(c,'manhole',7,30);deco(c,'drain',21,23);deco(c,'sign',34,17);
  // Garden planting remains around domestic frontage, never random clutter.
  for(const [x,y] of [[36,20],[39,20],[3,30],[17,4],[19,6]])put(c,'planter',x,y);
  return finish(3,c,{tier:'M',structure:['Organic','Reveal'],density:'medium',period:'dusk',
    entry:[6,34],access:[27,21],exit:[36,4],quiet:[30,19],landmarkCell:[26,16],
    landmark:'曲がり角の円形煉瓦ポケットパークと一本の街路樹',
    premise:'郵便受けと鉢植えが並ぶ住宅街。食い違う生活道路の角を二度曲がると、一本木の小公園が現れる。',
    hook:'直線の見通しを切り、曲がるたび別の家の表情を見せる。',firstView:'低い家の壁と狭い生活道路、その先で右に折れる白い歩道。',
    sightline:'家の塊が見通しを一度切り、円形公園の木が次の曲がり角を示す。',decor:'郵便受け・花壇・側溝を各戸の前へ。公園中心は静かな余白。',
    secondary:[['frontage',[10,23],'郵便受けの並ぶ生活路地'],['north',[35,12],'北側の屋根と鉢植え']]});
}
function shopping() {
  const c=canvas(34,54);c.fillAll('brick');
  c.rect(13,3,20,49,'stone');c.rect(15,3,18,49,'wood');
  for(const y of [4,14,24,34]) {
    building(c,2,y,8,y+7,y%20===4?'red':'house');building(c,25,y+2,31,y+9,'roof');
    put(c,'stall',10,y+3);put(c,'stall',22,y+5);
    for(let d=0;d<3;d++){deco(c,['bread','fruit','fish','cloth'][Math.floor(y/10)%4],12,y+3+d);deco(c,'goods',24,y+5+d);}
    deco(c,'canopy',11,y+2);deco(c,'canopy',23,y+4);deco(c,'board',9,y+7);
    lamp(c,14,y+4,'#ffd29b');lamp(c,19,y+4,'#ffd29b');
  }
  // The north arcade terminates at a small shared well-lit canopy court.
  c.rect(10,2,23,3,'blue');c.rect(10,4,23,5,'white');
  c.rect(12,2,12,5,'pillar');c.rect(21,2,21,5,'pillar');
  put(c,'kiosk',5,45);put(c,'bench',10,46);put(c,'vending',26,46);
  put(c,'planter',22,47);put(c,'planter',24,49);deco(c,'box',29,44);deco(c,'broom',3,43);
  lamp(c,12,50);lamp(c,22,50);deco(c,'sign',17,47);
  return finish(4,c,{tier:'L',structure:['Corridor','Landmark Chain'],density:'dense',period:'night',
    entry:[17,50],access:[17,7],exit:[17,3],quiet:[8,48],landmarkCell:[17,4],
    landmark:'木目の中央帯の先に見える青白い門前広場と二本の支柱',
    premise:'閉店前の商店街。左右で一軒ずつずれた売り場を、暖色灯と庇の列が奥のアーケード門へつなぐ。',
    hook:'魚屋・青果・布・パンを辿る長い一筆書き。店際の密度と空いた中央帯の対比。',
    firstView:'小さな南の休憩広場から庇と灯りの列が奥へ重なる。',sightline:'木目の中央帯と等間隔の照明が北の青白い門前広場へ続く。',
    decor:'商品を店頭に限定し、段ボールと箒は裏口だけ。中央通路には商品を置かない。',
    secondary:[['produce',[17,31],'青果と布の売り場前'],['rest',[9,48],'南口休憩広場']]});
}
function convenience() {
  const c=canvas(30,24);c.rect(1,16,28,22,'road');
  building(c,5,2,26,8,'glass');c.rect(5,2,26,3,'roof');
  c.rect(5,4,26,4,'green');c.rect(5,5,26,5,'metal');c.rect(5,6,26,6,'glass');
  c.rect(14,7,17,8,'stone');c.rect(14,9,17,14,'stone');
  for(const x of [5,10,20,25]){c.rect(x,11,x,14,'white');deco(c,'mark',x+1,14);}
  c.rect(6,10,25,10,'yellow');
  put(c,'vending',4,8);put(c,'vending',3,8);put(c,'dumpster',26,10);
  put(c,'bench',3,12);put(c,'planter',22,9);deco(c,'box',27,9);deco(c,'camera',24,9);
  deco(c,'post',7,9);deco(c,'post',10,9);deco(c,'board',19,9);deco(c,'trash',27,11);
  lamp(c,12,9,'#d7f7ff',.6);lamp(c,18,9,'#d7f7ff',.6);lamp(c,3,15);
  deco(c,'sign',2,4);c.light(2.5,4.5,5,'#a7f0cf',.55);deco(c,'drain',27,15);
  return finish(5,c,{tier:'S',structure:['Reveal','Axis'],density:'medium',period:'night',
    entry:[15,21],access:[15,10],exit:[3,18],quiet:[3,13],landmarkCell:[16,5],
    landmark:'緑・白・青の水平帯で縁取った光る店舗正面',
    premise:'夜道に浮かぶコンビニ前。広い駐車枠の向こうで白い入口と緑の帯だけが強く光る。店舗内は今回の範囲外。',
    hook:'最小のマップ。道路から数歩で安心できる明るい入口へ出る。',firstView:'暗い道路から白い駐車線越しに見える水平の光帯。',
    sightline:'駐車枠は左右へ退け、道路から入口まで石床の軸を抜く。',decor:'掲示は店頭、段ボールとごみは搬入側、自販機とベンチは西側。',
    secondary:[['rest',[3,13],'自販機横のベンチ'],['service',[25,12],'搬入口側の余白']]});
}
function school() {
  const c=canvas(54,42);c.fillAll('grass');
  building(c,4,2,49,8,'house');c.rect(24,7,29,8,'stone');
  c.rect(4,11,49,35,'soil');
  // A 400m-track suggestion at game scale: concentric, unbroken painted arcs.
  c.ellipse(27,24,22,11,'white');c.ellipse(27,24,21,10,'soil');
  c.ellipse(27,24,19,8,'white');c.ellipse(27,24,18,7,'soil');
  c.rect(26,13,27,34,'white');c.rect(26,14,27,33,'soil');
  c.rect(24,36,29,40,'pave');c.rect(2,9,51,10,'pave');
  // Court line and goal posts, all visually colliding objects off the running lane.
  c.rect(32,20,40,20,'white');c.rect(32,20,32,27,'white');c.rect(40,20,40,27,'white');c.rect(32,27,40,27,'white');
  put(c,'barrier',31,22);put(c,'barrier',31,25);put(c,'barrier',41,22);put(c,'barrier',41,25);
  for(const x of [6,12,40,46]) {put(c,'tree',x,37);deco(c,'leaf',x+2,39);}
  for(const x of [6,11,43,48]) put(c,'bench',x,10);
  put(c,'locker',5,12);put(c,'crate',48,12);put(c,'vending',49,10);
  deco(c,'board',25,10);deco(c,'sign',30,38);deco(c,'bucket',49,13);
  lamp(c,23,38);lamp(c,30,38);lamp(c,3,12);lamp(c,50,12);
  return finish(6,c,{tier:'L',structure:['Ring','Symmetry'],density:'sparse',period:'day',
    entry:[27,39],access:[27,12],exit:[50,14],quiet:[11,36],landmarkCell:[27,24],
    landmark:'土の運動場を大きく囲む二重の白い楕円トラック',
    premise:'放課後の学校校庭。校舎の水平線の前に白い楕円トラックと球技コートが開き、隅の用具と木陰だけに生活の痕跡が残る。',
    hook:'パック最大級の連続した回避・走行余地。物を増やさず線の構図で主景を作る。',
    firstView:'校門の狭い舗装の先に、一気に広がる土と白線。',sightline:'門・運動場中央・校舎中央の縦軸。左右の木陰は主軸から外す。',
    decor:'道具は校舎際、落葉は木陰、標識は門。校庭中央に小物を散布しない。',
    secondary:[['court',[36,23],'走路内側の球技コート'],['shade',[11,36],'南西の木陰']]});
}
function office() {
  const c=canvas(40,30);c.fillAll('dark');
  c.rect(2,2,37,27,'stone');c.rect(14,2,25,27,'blue');c.rect(2,12,37,17,'blue');
  // Offset glass meeting rooms, open to the central circulation.
  c.room(2,2,12,10,'wood','glass');c.rect(6,10,8,10,'wood');
  c.room(27,19,37,27,'wood','glass');c.rect(27,22,27,24,'wood');
  c.disc(20,14.5,5,'white');c.disc(20,14.5,2.5,'green');
  put(c,'tree',19,13);put(c,'sofa',16,17);put(c,'sofa',23,17);
  for(const [x,y] of [[16,5],[20,5],[24,5],[4,20],[8,20],[12,20],[29,5],[33,5],[36,5]]) {
    put(c,'desk',x,y);put(c,'chair',x,y+1);deco(c,'screen',x+1,y);deco(c,'book',x+1,y+1);
  }
  put(c,'table',5,5);put(c,'chair',5,4);put(c,'chair',6,6);deco(c,'blueprint',8,5);
  put(c,'table',30,22);put(c,'chair',30,21);put(c,'chair',31,23);
  for(const [x,y] of [[3,25],[5,25],[29,3],[31,3]])put(c,'cabinet',x,y);
  put(c,'vending',35,15);put(c,'sofa',32,16);deco(c,'cup',34,16);
  for(const [x,y] of [[13,3],[26,3],[3,18],[36,18],[16,25],[24,25]])deco(c,'pot',x,y);
  for(const [x,y] of [[7,8],[32,25],[16,11],[24,11]])c.light(x,y,5,'#ebf6ff',.4);
  return finish(7,c,{tier:'M',structure:['Ring','Layered'],density:'dense',period:'interior',
    entry:[20,26],access:[20,18],exit:[20,3],quiet:[34,17],landmarkCell:[19,13],
    landmark:'白い円環のラウンジに包まれた屋内樹木の中庭',
    premise:'無人のオフィスビルフロア。ガラス会議室と机の島をつなぐ青灰の回廊の中央で、一本の屋内樹だけが生きている。',
    hook:'屋内の回遊環。対角にずれた会議室と中央の白い休憩環が仕事場を分節する。',
    firstView:'低いキャビネットの向こうに見える白い円環と屋内樹。',sightline:'青灰の床帯が中央を回り、北の執務室まで抜ける。',
    decor:'画面と書類はデスク島に、飲料は休憩隅に、植木は通路外へ。',
    secondary:[['meeting',[8,8],'西の会議室'],['break',[34,17],'東の休憩隅']]});
}
function subway() {
  const c=canvas(58,26);c.fillAll('stone');
  c.rect(2,10,46,15,'rail'); // Track trench is solid, never a walkable black floor.
  c.rect(3,11,39,14,'metal');c.rect(3,12,39,12,'glass');c.rect(3,14,39,14,'roof');
  c.rect(2,8,46,8,'yellow');c.rect(2,17,46,17,'yellow');
  c.rect(49,2,53,23,'blue');
  for(const x of [8,19,30,41]){c.rect(x,3,x+1,4,'pillar');c.rect(x,21,x+1,22,'pillar');deco(c,'stripe',x,9);deco(c,'stripe',x,16);}
  for(const x of [12,24,36]){put(c,'bench',x,5);put(c,'bench',x,20);lamp(c,x+2,5,'#cce9ff');lamp(c,x+2,20,'#cce9ff');}
  put(c,'vending',44,4);put(c,'locker',43,21);put(c,'gate',51,5);put(c,'gate',54,5);
  deco(c,'sign',48,9);deco(c,'sign',48,17);deco(c,'post',7,6);deco(c,'post',31,19);
  deco(c,'camera',55,4);deco(c,'drain',46,18);c.light(25,12,9,'#aad8ed',.35);
  return finish(8,c,{tier:'M',structure:['Corridor','Layered'],density:'medium',period:'underground',
    entry:[53,3],access:[28,7],exit:[53,22],quiet:[13,19],landmarkCell:[22,12],
    landmark:'両ホームの間に停まる青帯の長い地下鉄車両',
    premise:'終電後の地下鉄駅。長い停車車両と黄線に沿う二本のホームを、東側の広いコンコースが接続する。',
    hook:'線路は進入不可。上下ホームの往来は必ず東の安全なコンコースへ回る。',
    firstView:'改札脇の青床帯から、左へ長く伸びるホームと黄線が見える。',sightline:'黄線・柱列・車窓が横方向の長さを強調。青床が上下ホームの接続を示す。',
    decor:'ポスターは待合、警告縞は黄線際、監視カメラは改札側。線路内にデコを置かない。',
    secondary:[['south',[28,19],'反対側ホーム'],['concourse',[50,13],'東の乗換コンコース']]});
}
function viaduct() {
  const c=canvas(64,26);c.fillAll('gravel');
  c.rect(1,17,62,23,'road');c.rect(2,7,61,15,'pave');
  // Each pier is a true collision mass; long north/south side aisles remain.
  for(const x of [8,19,30,41,52]){
    c.rect(x,9,x+2,12,'pillar');c.rect(x,12,x+2,12,'metal');
    deco(c,'stripe',x,13);c.light(x+1,10,5,'#91afc6',.3);
    building(c,x-2,2,x+3,4,'roof');deco(c,'graffiti',x,5);
  }
  c.rect(52,5,60,8,'brick');put(c,'kiosk',57,5);put(c,'bench',54,7);
  put(c,'vending',4,6);put(c,'generator',22,5);put(c,'pallet',33,5);put(c,'dumpster',44,5);
  for(const [x,y] of [[21,6],[32,6],[43,6]])deco(c,'cable',x,y);
  for(const x of [6,17,28,39,50,60])deco(c,'drain',x,16);
  for(const x of [12,25,38,51])deco(c,'mark',x,20);
  for(const x of [4,25,46])lamp(c,x,24,'#ffdc9e',.35);
  lamp(c,56,8,'#ffd09a',.7);lamp(c,60,8,'#ffd09a',.7);
  return finish(9,c,{tier:'L',structure:['Axis','Landmark Chain'],density:'medium',period:'dusk',
    entry:[3,14],access:[54,14],exit:[60,14],quiet:[55,6],landmarkCell:[30,10],
    landmark:'反復する巨大な橋脚の列、その先の暖色の売店溜まり',
    premise:'高架下の青い影。太い橋脚の列とサービスヤードの隙間を抜けると、小さな売店の灯りが待つ。高架上層は追加せず既存タイルで地上空間を表す。',
    hook:'低い天井感を柱の反復と冷たい光で表現し、東端の温かい売店で解放する。',
    firstView:'橋脚が奥へ重なり、南側には平行した車道が走る。',sightline:'橋脚の南の連続側廊から、売店の暖色灯が終点として見える。',
    decor:'配線は設備脇、排水溝は道路境界、落書きは閉じた倉庫際。',
    secondary:[['service',[24,6],'設備ヤード'],['food',[55,6],'東端の売店前']]});
}
function countryside() {
  const c=canvas(60,44);c.fillAll('grass');
  for(const [x0,y0,x1,y1] of [[3,3,22,16],[29,3,55,15],[3,22,23,38],[34,22,55,38]]) {
    c.rect(x0,y0,x1,y1,'soil');c.rect(x0+1,y0+1,x1-1,y1-1,'water');
    for(let y=y0+2;y<y1;y+=3)for(let x=x0+2;x<x1;x+=3)deco(c,'crop',x,y);
  }
  route(c,[[27,41],[27,30],[29,30],[29,19],[25,19],[25,2]],2.5,'soil');
  route(c,[[27,41],[27,30],[29,30],[29,19],[25,19],[25,2]],1.3,'road');
  c.rect(1,18,58,19,'canal');c.rect(22,17,30,20,'pave');
  // Every bank and paddy is accessible via two bridges; no isolated hidden islands.
  c.rect(48,17,52,20,'wood');c.rect(2,40,57,41,'soil');
  put(c,'valve',32,20);put(c,'barrel',33,21);deco(c,'pipe',32,21);
  put(c,'willow',53,20);put(c,'bench',48,22);put(c,'crate',5,40);
  deco(c,'sign',28,33);deco(c,'sign',24,16);deco(c,'bucket',31,21);deco(c,'grass',2,21);
  for(const [x,y] of [[5,17],[14,20],[38,17],[43,20],[56,17]])deco(c,'reed',x,y);
  lamp(c,28,21,'#ffe7b3',.25);c.light(42,9,15,'#e6f0ca',.15);
  return finish(10,c,{tier:'L',structure:['Organic','Fragmented'],density:'sparse',period:'dawn',
    entry:[27,40],access:[31,22],exit:[25,3],quiet:[49,23],landmarkCell:[32,20],
    landmark:'用水路を跨ぐ橋と田の水を制御する取水弁、その向こうの畦道',
    premise:'朝靄の田舎道。四枚の水田の規則正しい苗の列を、曲がりながら続く細い舗装路と横切る用水路がほどく。',
    hook:'田んぼは浅い水として歩行可能。深い用水路のみ橋で渡り、作物の規則性と道の曲がりを対比。',
    firstView:'苗の列の間を北へ伸びる道。遠くの橋で道の向きが少し変わる。',sightline:'小さな曲がりと取水弁を目印に、開けた田園で距離を感じさせる。',
    decor:'苗は水田内の列植え、葦は水際、農具は取水弁横。静かな田園に都市の小物を散らさない。',
    secondary:[['footbridge',[50,21],'東の木橋'],['bank',[21,21],'用水路南岸']]});
}

export function designs() {
  const station=stationSource();
  station.package=structuredClone(PACK);station.tags=station.tags.filter(t=>t!=='fm-06').concat('fm-18');
  station.review.reuse={source:'tools/fixed-map-200/design/station.mjs',gate:'FM-06',baseline:'8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f',policy:'Formal reuse; original slice remains immutable.'};
  // V07 is evaluated against this ten-map pack in the FM-18 review, not the FM-06 trio.
  delete station.review.visualSelfQa;
  return [station,crossing(),residential(),shopping(),convenience(),school(),office(),subway(),viaduct(),countryside()];
}
