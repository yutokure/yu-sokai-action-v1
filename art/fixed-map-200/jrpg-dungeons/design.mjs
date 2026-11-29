// FM-12 only. Reuses FM-06's frozen authoring painter/compiler; no runtime rules.
import { Canvas, toSource } from '../../../tools/fixed-map-200/design/painter.mjs';
import { shortestPath } from '../../../tools/fixed-map-200/map-qa.mjs';
export const PACK = 'fixed-map-200-fm12';
export const IMPORTS = [
  {pack:'yu-standard-tiles',version:'^1.1.0',required:true,allow:['materialSet:standard-materials']},
  {pack:'fantasy-shadow',version:'^1.1.0',required:true,allow:['audioScene:audio-deep-catacombs','audioScene:audio-haunted-manor','audioScene:audio-lunar-mausoleum','audioScene:audio-locale-wound','audioScene:audio-locale-echo']}
];
const specs = [
 ['魔王城玄関',44,38,'M','Axis / Symmetry','medium','双牙の門楼','対の門楼が中央の進入路を挟み、赤い敷石が奥の紋章へ伸びる。左右の待機室は戦闘の迂回路。','gothic-horror','haunted-manor'],
 ['魔王の玉座',36,32,'S','Reveal / Layered','low','空席の骨玉座','斜めに入る控え廊から、広く静かな謁見床と段状の黒い祭壇へ。空白で玉座の孤立を強調する。','gothic-horror','haunted-manor'],
 ['地下墓地',46,38,'M','Corridor / Landmark Chain','high','四棺の納骨交差廊','東西の埋葬列を横断する広い十字路。棺は壁際の区画に収め、蝋燭の列が奥の記念墓を示す。','gothic-horror','deep-catacombs'],
 ['古代洞窟',44,36,'M','Organic / Reveal','low','先史の三立石','二つの屈曲を抜けると巨大な空洞と三つの立石が現れる。砂礫の帯がかつての流水を語る。','arid-frontier','locale-echo'],
 ['結晶洞窟',48,40,'M','Ring / Organic','medium','青晶の中洲','中央の結晶岩盤を回り込む二つの経路。大結晶と床の細い晶脈を分け、青白い光で帰路も読ませる。','crystal-geometric','lunar-mausoleum'],
 ['溶岩洞窟',54,38,'L','Fragmented / Landmark Chain','medium','三橋の溶岩裂谷','橙色の溶岩裂谷に三本の石橋。橋間の広い退避島と北の噴気口が、緊張と戦闘余地を交互に作る。','volcanic-infernal','locale-wound'],
 ['毒沼洞窟',46,42,'M','Organic / Hub','high','菌傘の避難島','緑の進入不能な毒沼を、乾いた弧状の道で越える。菌類は湿地の縁だけに繁殖し、中央島は空ける。','wetland-fungal','locale-wound'],
 ['魔術師の塔',34,34,'S','Ring / Hub','high','天球儀の円形書庫','円形外周書庫と内周の観測台。四方向の連絡路で回遊し、北の天球儀と東の写本机が方向の目印になる。','crystal-geometric','locale-echo'],
 ['封印神殿',42,48,'M','Symmetry / Layered','low','四楔の封印環','南の前室から、四つの封印楔が囲む静かな円環へ。儀式床の余白と淡い金の継ぎ目が最奥の祭壇を示す。','celestial-sky','lunar-mausoleum'],
 ['巨大地下迷宮',68,54,'L','Landmark Chain / Layered','high','方位を刻む三中庭','門の中庭、折れた柱の中庭、最奥のルーン中庭を幅広い折れ廊で結ぶ。異なる床と記念物で現在地を覚える。','gothic-horror','deep-catacombs']
];
function canvas(w,h,theme) {
 const c=new Canvas({width:w,height:h,seed:12}); const std='yu-standard-tiles:standard-materials';
 for(const [name,ch,mat,app] of [
 ['stone','s','surface-polished-stone',{hsv:{hue:0,saturation:.7,value:.72}}],['rock','r','surface-rough-rock',{hsv:{hue:0,saturation:.7,value:.8}}],['gravel','v','surface-gravel'],['path','p','surface-cobblestone'],
 ['red','a','surface-polished-stone',{tint:'#9e4c55'}],['gold','g','surface-polished-stone',{tint:'#d2b886'}],
 ['blue','b','surface-polished-stone',{tint:'#78bdce'}],['mud','m','surface-mud'],['ash','h','surface-ash'],['wood','t','surface-wood-floor']]) c.floor(name,ch,std,mat,app);
 for(const [name,ch,mat,app] of [
 ['wall','#','wall-stone'],['cave','X','wall-cave-rock'],['crystal','C','wall-crystal'],['volcanic','V','wall-volcanic'],
 ['lava','~','surface-lava-as-wall'],['poison','!','surface-swamp-as-wall',{tint:'#98bc3c'}],['void','Q','surface-deep-water-as-wall']]) c.wall(name,ch,std,mat,app);
 const obs=[['column','c','stone-column'],['gargoyle','g','gargoyle-statue'],['throne','t','bone-throne'],['coffin','f','coffin'],['tomb','T','grave-monument'],['stone','s','standing-stone'],['crystal','k','crystal-cluster'],['prism','p','prism-pillar'],['vent','v','lava-vent'],['mushroom','m','giant-mushroom'],['shelf','b','bookshelf'],['globe','o','celestial-globe'],['altar','a','occult-altar'],['rune','r','rune-monolith'],['obelisk','e','magic-obelisk'],['desk','d','long-table']];
 const colors=theme==='crystal-geometric'?['#55748d','#c0e8ed','#79d7f0']:theme==='volcanic-infernal'?['#45383e','#85604c','#ffad48']:theme==='wetland-fungal'?['#526b45','#a2b978','#bdda7d']:theme==='celestial-sky'?['#807c70','#e8dbb0','#ffeab5']:['#4c465e','#aaa1b5','#c89874'];
 for(const [n,ch,id] of obs)c.object(n,ch,`core:obstacle-${id}`,{appearance:{palette:n==='mushroom'?{body:'#72844b',leaf:'#9caf65',stem:'#c0b38b',outline:'#263528'}:{body:n==='throne'?'#d4c6ad':colors[0],surface:colors[1],trim:'#383442',fabric:'#8b3d57',emissive:colors[2],outline:'#23202e'}}});
 for(const [n,ch,id] of [['flame','f','brazier-flame'],['banner','b','banner'],['candle','c','grave-candle'],['web','w','cobweb'],['skull','s','skull'],['rune','r','floor-rune'],['crystal','k','small-crystal'],['glyph','g','rune-glyph'],['circle','o','magic-circle'],['book','B','book-stack'],['spore','p','small-mushroom'],['chains','h','broken-chains']])c.decoration(n,ch,`core:decor-${id}`);
 c.fillAll(['arid-frontier','crystal-geometric','volcanic-infernal','wetland-fungal'].includes(theme)?'cave':'wall'); return c;
}
function line(c,points,r=2,f='path'){c.stroke(points,r,f);}
function room(c,x0,y0,x1,y1,f='stone'){c.rect(x0,y0,x1,y1,f);}
function ring(c,x,y,rx,ry,f='stone'){c.ellipse(x,y,rx,ry,f);}
function objects(c,name,pts){for(const [x,y] of pts)c.put(name,x,y,{strict:true});}
function decos(c,name,pts){for(const [x,y] of pts){if(!c.deco(name,x,y))throw Error(`decoration ${name} at ${x},${y}`);}}
function lights(c,pts,color){for(const [x,y] of pts)c.light(x+.5,y+.5,5,color,.65);}
function make(i){
 const [name,w,h,tier,structure,density,landmark,premise,theme,audio]=specs[i-1]; const c=canvas(w,h,theme);
 let entry,access,exit,quiet,activity,second,focus;
 if(i===1){
  room(c,8,3,35,32);room(c,3,18,40,30);room(c,18,30,25,36,'path');
  room(c,8,12,17,16,'wall');room(c,26,12,35,16,'wall');room(c,20,5,23,31,'red');
  objects(c,'gargoyle',[[18,15],[25,15]]);objects(c,'column',[[11,7],[32,7],[11,24],[32,24]]);objects(c,'obelisk',[[21,6]]);
  decos(c,'banner',[[10,18],[33,18]]);decos(c,'flame',[[18,18],[25,18],[18,9],[25,9]]);lights(c,[[18,18],[25,18],[21,6]],'#ed8858');
  entry=[21,34];access=[21,8];exit=[21,4];quiet=[6,25];activity=[21,23];second=[18,16];focus=[21,15];
 }else if(i===2){
  room(c,3,22,31,28);room(c,28,12,32,26);room(c,7,5,29,21);room(c,12,3,24,8,'red');room(c,16,8,20,18,'red');
  objects(c,'throne',[[18,5]]);objects(c,'gargoyle',[[12,8],[24,8]]);objects(c,'column',[[8,12],[28,12],[8,19],[28,19]]);
  room(c,14,4,16,6,'wall');room(c,20,4,22,6,'wall');decos(c,'banner',[[10,10],[26,10]]);
  decos(c,'chains',[[11,6],[25,6]]);decos(c,'flame',[[14,7],[22,7]]);lights(c,[[18,5],[14,7],[22,7]],'#ce729c');
  entry=[5,25];access=[18,8];exit=[27,6];quiet=[10,18];activity=[20,16];second=[30,21];focus=[18,12];
 }else if(i===3){
  room(c,20,3,25,35,'path');room(c,3,16,42,21,'path');
  for(const x of [4,11,29,36]){room(c,x,5,x+5,17);room(c,x,20,x+5,32); objects(c,'coffin',[[x+2,8],[x+2,11],[x+2,26],[x+2,29]]);decos(c,'candle',[[x+3,8],[x+3,26]]);decos(c,'web',[[x,5],[x+5,32]]);}
  room(c,16,3,29,10);objects(c,'tomb',[[22,5]]);decos(c,'skull',[[18,6],[26,6]]);lights(c,[[22,7],[7,18],[38,18]],'#b5a0dc');
  entry=[22,34];access=[22,7];exit=[27,5];quiet=[7,14];activity=[22,18];second=[38,26];focus=[22,17];
 }else if(i===4){
  line(c,[[6,30],[12,27],[12,20],[24,20],[29,12],[35,9]],3,'gravel');ring(c,29,12,11,8,'rock');ring(c,9,27,7,6,'rock');ring(c,20,20,7,5,'rock');
  line(c,[[7,29],[13,25],[15,22],[25,18],[32,12]],1,'gravel');
  objects(c,'stone',[[26,9],[31,7],[35,12]]);decos(c,'glyph',[[26,10],[31,8],[35,13]]);decos(c,'web',[[7,27],[21,19]]);lights(c,[[31,10]],'#dbbd89');
  entry=[6,30];access=[31,11];exit=[36,10];quiet=[12,24];activity=[27,14];second=[26,10];focus=[29,13];
 }else if(i===5){
  ring(c,24,21,20,16,'rock');ring(c,24,19,8,7,'crystal');room(c,19,30,28,38,'gravel');room(c,5,18,11,25,'blue');room(c,36,12,43,19,'blue');
  objects(c,'crystal',[[13,12],[35,25],[14,28],[36,10]]);objects(c,'prism',[[24,29]]);
  decos(c,'crystal',[[12,13],[14,14],[34,26],[36,27],[15,29],[36,11],[38,11]]);lights(c,[[13,12],[35,25],[24,29],[24,19]],'#6ed9ff');
  entry=[24,36];access=[24,28];exit=[24,6];quiet=[8,22];activity=[35,19];second=[38,15];focus=[24,28];
 }else if(i===6){
  c.fillAll('volcanic');room(c,3,3,50,34,'lava');room(c,3,5,11,33,'ash');room(c,19,3,27,34,'ash');room(c,36,4,50,32,'ash');
  room(c,9,27,22,31,'path');room(c,25,16,39,20,'path');room(c,9,6,39,10,'path');
  objects(c,'vent',[[7,6],[23,5],[45,8],[45,25]]);decos(c,'flame',[[9,26],[20,26],[26,15],[38,15],[28,7]]);lights(c,[[14,26],[31,15],[31,9],[45,8]],'#ff9a44');
  entry=[6,31];access=[43,9];exit=[48,5];quiet=[22,26];activity=[42,18];second=[23,6];focus=[30,18];
 }else if(i===7){
  c.fillAll('cave');ring(c,23,22,21,18,'poison');ring(c,24,22,8,7,'mud');
  line(c,[[7,35],[9,25],[13,15],[23,10],[34,15],[37,27],[29,34]],3,'gravel');line(c,[[10,25],[24,24],[37,27]],2,'path');room(c,5,33,10,39,'gravel');
  objects(c,'mushroom',[[19,18],[28,19],[12,13],[33,28]]);decos(c,'spore',[[17,20],[29,22],[11,15],[35,31],[10,34]]);lights(c,[[20,19],[29,20],[24,25]],'#b8db72');
  entry=[7,37];access=[24,23];exit=[24,10];quiet=[21,25];activity=[25,23];second=[34,16];focus=[24,25];
 }else if(i===8){
  ring(c,17,17,15,15,'wood');ring(c,17,17,7,7,'wall');room(c,14,4,19,29,'gold');room(c,4,14,29,19,'gold');ring(c,17,17,4,4,'blue');
  objects(c,'globe',[[17,7]]);objects(c,'desk',[[26,16]]);objects(c,'shelf',[[9,7],[6,11],[6,23],[10,27],[23,26],[27,23],[27,10],[23,6]]);objects(c,'prism',[[17,17]]);
  decos(c,'book',[[25,17],[8,8],[7,23],[24,25]]);decos(c,'rune',[[15,10],[19,23]]);lights(c,[[17,7],[17,17],[26,16]],'#b4a1f4');
  entry=[17,28];access=[17,9];exit=[19,5];quiet=[10,23];activity=[16,21];second=[25,16];focus=[17,17];
 }else if(i===9){
  room(c,15,34,26,45);room(c,18,27,23,38,'gold');ring(c,21,22,17,17,'stone');ring(c,21,22,10,10,'blue');ring(c,21,22,5,5,'gold');
  room(c,12,3,29,10);room(c,18,7,23,15,'gold');
  objects(c,'rune',[[15,16],[26,16],[15,27],[26,27]]);objects(c,'altar',[[21,6]]);decos(c,'circle',[[21,22]]);decos(c,'glyph',[[17,16],[24,16],[17,27],[24,27]]);lights(c,[[21,22],[21,6]],'#ead5a1');
  entry=[21,43];access=[21,9];exit=[27,6];quiet=[10,23];activity=[21,22];second=[21,22];focus=[21,21];
 }else{
  // A deliberate three-court circuit, with alternate connecting galleries.
  room(c,4,35,21,49);room(c,26,20,43,36);room(c,48,4,63,21);
  line(c,[[13,42],[34,42],[34,28],[56,28],[56,13]],2.5,'path');
  line(c,[[13,42],[13,10],[56,10]],2,'gravel');line(c,[[34,28],[34,10]],2,'gravel');
  room(c,9,39,17,45,'red');room(c,30,24,39,32,'blue');room(c,52,8,60,17,'gold');
  objects(c,'gargoyle',[[7,38],[19,38]]);objects(c,'column',[[29,23],[40,23],[29,33]]);objects(c,'rune',[[56,7]]);objects(c,'obelisk',[[52,13],[60,13]]);
  decos(c,'banner',[[8,46],[18,46]]);decos(c,'chains',[[31,22],[40,32]]);decos(c,'glyph',[[55,12],[57,12]]);decos(c,'flame',[[11,25],[14,25],[35,15],[54,24],[58,24]]);lights(c,[[13,42],[34,28],[56,12]],'#d2b089');
  entry=[8,47];access=[56,10];exit=[61,6];quiet=[13,17];activity=[34,28];second=[13,42];focus=[34,28];
 }
 // Material bands describe construction: masonry skirting in built rooms,
 // broad gravel strata in caves. These are intentional regions, not prop fill.
 if([1,2,3,8,9,10].includes(i)){
  const edge=[];for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(c.get(x,y)===c.tok('stone')&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>c.isWall(c.get(x+dx,y+dy))))edge.push([x,y]);
  for(const [x,y] of edge)c.set(x,y,i===9?'gold':'path');
 }else if([4,5].includes(i))c.blend((x,y)=>c.get(x,y)===c.tok('rock'),['rock','gravel'],{scale:9,seed:1200+i,thresholds:[.63]});
 c.seal('wall');
 const nearest=p=>c.nearestFree(...p); entry=nearest(entry);access=nearest(access);exit=nearest(exit);quiet=nearest(quiet);activity=nearest(activity);second=nearest(second);
 const anchor=p=>({x:p[0],y:p[1]});
 const route=(from,to,a,b)=>{const path=shortestPath(w,h,(x,y)=>Boolean(c.blockedGrid()[y*w+x]),anchor(a),anchor(b));if(!path)throw Error(`${i}: no route ${from}->${to}`);const turns=path.filter((p,j)=>j===0||j===path.length-1||(p[0]-path[j-1][0]!==path[j+1][0]-p[0]||p[1]-path[j-1][1]!==path[j+1][1]-p[1]));return{id:`${from}-${to}`,from,to,minWidth:2,waypoints:turns};};
 const review={sizeTier:tier,spatialStructure:structure,densityClass:density,primaryLandmark:landmark,themeStatement:premise,
  design:{fantasy:premise,firstView:'実spawnは中心に最も近い床。中心部を中継の戦闘空間として確保し、近い記念物から探索方向を読む。',entrance:entry,mainRoute:'入口→主景接近点→内部の出口注釈。出口は外周を開けない。',sightline:landmark,decorationLanguage:'機能と地形に沿う固定配置。儀礼具は祭壇、晶片は晶脈、菌類は沼縁、蝋燭は埋葬列。',materialLanguage:theme,lightingIntent:'主景と道の節だけを局所光で示し、足元の明度を保つ。',gameplayMovementSpace:'主要経路は幅2以上。広い退避・戦闘面を主景の手前に確保。',dangerSemantics:'溶岩と毒沼は明示的な壁地形による進入不能領域。新しいダメージ効果は追加しない。',distinctiveHook:landmark},
  anchors:{entry:anchor(entry),primaryLandmarkAccess:anchor(access),exit:anchor(exit),secondaryLandmarks:[{id:'secondary',...anchor(second)}],quietZones:[{id:'quiet',...anchor(quiet)}],activityZones:[{id:'battle',...anchor(activity)}]},
  protectedRoutes:[route('entry','primaryLandmarkAccess',entry,access),route('primaryLandmarkAccess','exit',access,exit)],requiredConnections:[['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit'],['entry','quiet'],['entry','battle'],['entry','secondary']],intendedEnclosures:[],capture:{x:focus[0]+.5,y:focus[1]+.5,zoom:.8}};
 const id=`fm12-${String(i).padStart(2,'0')}`;
 const scene={id:`${id}-scene`,name:`${name} — authored lighting`,coreStyle:{theme:`core:scene-${theme}`,decorationDensity:0},lighting:{ambientColor:'#687083',ambientIntensity:.85,lights:c.lights}};
 return toSource(c,{canonicalId:id.toUpperCase(),id,name,description:premise,tags:['fixed-map-200','fm12','jrpg-dungeons'],visualScene:scene.id,audioScene:`fantasy-shadow:audio-${audio}`,package:{id:PACK,name:'Fixed Map 200 — JRPG Dungeons',version:'1.0.0',author:'Yu Sokai Action',description:'FM-12 authored dungeon content; certification pending.',imports:IMPORTS},scene,review});
}
export const designs=()=>specs.map((_,i)=>make(i+1));
