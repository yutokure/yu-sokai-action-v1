// FM-22-only deterministic design source. Shared painter/compiler are read-only.
import { CORE_VISUAL_LIBRARY } from '../../../src/core-visuals/catalog.js';
import { Canvas, toSource } from '../../../tools/fixed-map-200/design/painter.mjs';
import { findNearestFloor } from '../../../src/generator.js';

export const PACK = 'fixed-map-200-fm22';
export const NAMES = ['宇宙ステーション中央区画','宇宙船ブリッジ','宇宙船居住区','月面基地','火星コロニー','小惑星採掘場','軌道エレベーター駅','異星文明研究所','ワープゲート施設','放棄された宇宙船'];
const steel = { base:'#162b3b', secondary:'#233e4e', line:'#3b5865', accent:'#47859b', emissive:'#76d8e8', outline:'#080e1b' };
const voidPalette = {base:'#050916',secondary:'#070d1a',line:'#0d192c',accent:'#142035',emissive:'#162739',outline:'#02040b'};
// ---------------------------------------------------------------------------
// Place-specific authoring kit. Every map registers only the Core assets and
// palettes it actually uses, so each place keeps its own material language.
// ---------------------------------------------------------------------------
const ALIAS={metal:'base',panel:'secondary',light:'accent',warning:'emissive',body:'base',surface:'secondary',trim:'line',fabric:'accent',organic:'base',detail:'line',tissue:'base',membrane:'secondary',vein:'line',fluid:'accent',eye:'emissive',bioluminescent:'emissive'};
const POOL='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function paletteFor(asset,palette){
  const slots=CORE_VISUAL_LIBRARY.asset(asset).paletteSlots;
  const reverse={base:'metal',line:'panel',accent:'light'};
  const any=Object.values(palette)[0];
  return Object.fromEntries(slots.map(slot=>[slot,palette[slot]||palette[ALIAS[slot]]||palette[reverse[slot]]||palette.base||palette.metal||any]));
}
class Kit {
  constructor(width,height){this.c=new Canvas({width,height,seed:22});this.n={t:0,o:0,d:0};}
  #ch(key){const ch=POOL[this.n[key]++];if(!ch)throw new Error('legend pool exhausted');return ch;}
  fl(name,asset,palette,appearance={}){const ch=this.#ch('t');this.c.floor(name,ch,'unused-authoring-token','unused-authoring-token');this.c.legend.floor[ch]={asset:`core:floor-${asset}`,appearance:{palette:paletteFor(`core:floor-${asset}`,palette),...appearance}};return this;}
  wl(name,asset,palette,appearance={}){const ch=this.#ch('t');this.c.wall(name,ch,'unused-authoring-token','unused-authoring-token');this.c.legend.wall[ch]={asset:`core:wall-${asset}`,appearance:{palette:paletteFor(`core:wall-${asset}`,palette),...appearance}};return this;}
  ob(name,asset,palette,{orientation=0,...appearance}={}){this.c.object(name,this.#ch('o'),`core:obstacle-${asset}`,{orientation,appearance:{...(palette?{palette:paletteFor(`core:obstacle-${asset}`,palette)}:{}),...appearance}});return this;}
  de(name,asset,palette){this.c.decoration(name,this.#ch('d'),`core:decor-${asset}`,palette?{palette:paletteFor(`core:decor-${asset}`,palette)}:undefined);return this;}
}
const dist=(x,y,cx,cy)=>Math.hypot(x+0.5-cx,y+0.5-cy);
const ringCells=(cx,cy,r0,r1)=>(x,y)=>{const d=dist(x,y,cx,cy);return d>=r0&&d<=r1;};
const discCells=(cx,cy,r)=>(x,y)=>dist(x,y,cx,cy)<=r;
const polar=(cx,cy,r,deg)=>[Math.floor(cx+r*Math.cos(deg*Math.PI/180)),Math.floor(cy+r*Math.sin(deg*Math.PI/180))];

const obj = (c,name,x,y)=>c.put(name,x,y,{strict:true});
// Soft placement for incidental outcrops: skipped when the cell is not free.
const softObj = (c,name,x,y)=>c.put(name,x,y,{strict:false});
function deco(c,name,x,y){ if(c.decorationAt[c.index(x,y)] || !c.deco(name,x,y)) throw new Error(`invalid decoration ${name}@${x},${y}`); }
const lineDeco=(c,name,points)=>points.forEach(([x,y])=>deco(c,name,x,y));
// Soft placement for incidental surface detail: skips cells that are not free.
const sprinkle=(c,name,points)=>points.forEach(([x,y])=>{if(!c.decorationAt[c.index(x,y)])c.deco(name,x,y);});
const point=([x,y],note)=>({x,y,note});
function runtimeSpawn(c){
  // Exactly what the shipped runtime does: the passable cell nearest the map centre.
  const blocked=c.blockedGrid(),grid=Array.from({length:c.height},(_,y)=>Array.from({length:c.width},(_,x)=>blocked[y*c.width+x]?1:0));
  const spawn=findNearestFloor(grid,c.width/2,c.height/2);return [Math.floor(spawn.x),Math.floor(spawn.y)];
}
function finish(c,n,{structure,density,landmark,type,secondary,access,exit,route,quiet,activity,fiction,firstView,sightline,movement,decorLanguage,hook,difference,shots,look,journey,tileLanguage}){
  c.seal('void');
  // Never silently repair disconnected cells. The production build fails instead.
  const id=`fm22-${String(n).padStart(2,'0')}`, name=NAMES[n-1];
  const entry=runtimeSpawn(c);
  if(route[0][0]!==entry[0]||route[0][1]!==entry[1])throw new Error(`${id}: protected route must start at the real runtime spawn ${entry}, got ${route[0]}`);
  const scene = {id:`${id}-atmosphere`,name:`${name} — ${hook}`,coreStyle:{theme:look.theme||'core:scene-space-hologram',decorationDensity:0,palette:look.palette||steel},lighting:{ambientColor:look.ambientColor||'#526b86',ambientIntensity:look.ambientIntensity??0.88,lights:[]},colorGrading:[{type:'vignette',strength:look.vignette??0.16},...(look.grade||[]),...(look.tint?[{type:'color-tint',color:look.tint[0],strength:look.tint[1]}]:[])],...(look.fog?{fog:look.fog}:{})};
  for(const [x,y,radius,color,intensity,options] of look.lights) c.light(x,y,radius,color,intensity,options);
  const area=c.width*c.height,tier=area<1200?'S':area<2500?'M':'L';
  const review={sizeTier:tier,spatialStructure:structure,densityClass:density,primaryLandmark:{name:landmark,type,viewOnly:true,accessPoint:access},secondaryLandmark:secondary,themeStatement:fiction,firstView,sightline,movementSpace:movement,decorationLanguage:decorLanguage,tileLanguage:tileLanguage||'場所ごとに異なる床・壁・パレット。発光する誘導床は機能上必要な箇所に限定。真空は通行不能のvoid wall。',lightingIntent:look.intent,mainDesignHook:hook,differenceFromOtherMaps:difference,journey,anchors:{entry:point(entry,'実Runtimeの開始地点。マップ中心から最寄りの通行可能セル。審査用到着点と同一。'),primaryLandmarkAccess:point(access,'主景に近接して見渡せる歩行可能点'),exit:point(exit,'内側の帰還／移行予定点。境界の開口ではない。'),secondaryLandmarks:[{id:'secondary',...point(secondary.at,secondary.name)}],activityZones:[{id:'activity',...point(activity,'移動・戦闘余地を残す機能空間')}],quietZones:[{id:'quiet',...point(quiet,'主景との密度差を作る休止地点')}]},requiredConnections:[['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit'],['entry','secondary'],['entry','activity'],['entry','quiet']],protectedRoutes:[{id:'main-route',from:'entry',to:'primaryLandmarkAccess',minWidth:3,waypoints:route}],intendedEnclosures:[],shots};
  return toSource(c,{canonicalId:id.toUpperCase(),id,name,description:fiction,tags:['fixed-map-200','fm22','space','sci-fi'],visualScene:scene.id,audioScene:`${id}-quiet-mix`,package:{id:PACK,version:'1.0.0',name:'Fixed Map 200 — FM-22 Space / Sci-Fi',author:'Fixed Map 200'},scene,review});
}
function reserve(c,route){c.reservePath(route,1);}

function station(){
  // The ring is deliberately NOT at the map centre. The runtime spawn (32,22) is the
  // head of the west bridge: black void to the north and south, the live reactor
  // glowing at the far end of a seven-cell crossing.
  const W=64,H=44,CX=43,CY=22,cx=CX+.5,cy=CY+.5,R=11,r=4.3;
  const k=new Kit(W,H),c=k.c;
  const slate={base:'#1c2a38',secondary:'#273846',line:'#3d5160',accent:'#617f92',emissive:'#9cc6d6',outline:'#0a1018'};
  const arrive={base:'#26323a',secondary:'#33424c',line:'#4c5f6a',accent:'#8aa4ac',emissive:'#cfe6e8',outline:'#10181e'};
  const glassP={base:'#17242e',secondary:'#1f303c',line:'#34505e',accent:'#6a95a8',emissive:'#b7dde8',outline:'#0a1218'};
  const works={base:'#2a2622',secondary:'#38312a',line:'#6a5638',accent:'#d29a40',emissive:'#ffcc77',outline:'#14110f'};
  const dock={base:'#1d2e34',secondary:'#2a424a',line:'#46707a',accent:'#6fb7a8',emissive:'#a6f0d8',outline:'#0b1519'};
  const grate={base:'#101c27',secondary:'#18283a',line:'#2f6a82',accent:'#52c2e0',emissive:'#9af0ff',outline:'#060b12'};
  const core={base:'#0f2a38',secondary:'#16404f',line:'#58c8e0',accent:'#a6f0ff',emissive:'#f0ffff',outline:'#06141c'};
  const coreRing={base:'#1b5a70',secondary:'#2a7f98',line:'#8fe6f6',accent:'#d2faff',emissive:'#ffffff',outline:'#082030'};
  const reactorPal={metal:'#1c323e',secondary:'#2c4a5a',panel:'#4a7488',light:'#ffffff',warning:'#9af0ff',emissive:'#e8ffff',outline:'#06141c'};
  const plazaP={base:'#33302c',secondary:'#443f38',line:'#6a6054',accent:'#b8a07a',emissive:'#ffe2b0',outline:'#15120f'};
  k.fl('arrive','spaceship-panel',arrive).fl('promenade','navigation-deck',glassP).fl('works','hangar-guideline',works).fl('dock','docking-ring',dock).fl('plaza','docking-ring',plazaP)
   .fl('bridge','zero-g-grate',grate).fl('island','reactor-deck',core).fl('pit','zero-g-grate',{base:'#04101a',secondary:'#07202e',line:'#10425a',accent:'#1d7090',emissive:'#58c8e0',outline:'#020a10'}).fl('islandRing','reactor-ring',coreRing).fl('seam','maintenance-hatch',slate);
  k.wl('void','void-frame',voidPalette).wl('hull','bulkhead-panel',slate).wl('window','observation-window',{...glassP,base:'#06121c'}).wl('rib','hangar-rib',slate);
  k.ob('reactor','reactor-core',reactorPal).ob('emitter','forcefield-emitter',coreRing).ob('kiosk','street-kiosk',arrive).ob('bench','park-bench',arrive)
   .ob('planter','hydroponic-planter',{...arrive,accent:'#6fa86a'}).ob('vending','vending-machine',arrive).ob('shelter','bus-shelter',arrive)
   .ob('o2','life-support-unit',works).ob('generator','generator',works).ob('pipe','pipe-junction',works).ob('barricade','safety-barricade',works).ob('crate','cargo-container',works)
   .ob('dockpod','drone-dock',dock).ob('frame','airlock-frame',dock).ob('console','navigation-console',slate).ob('holo','holo-table',glassP);
  k.de('screen','holo-screen',glassP).de('guide','floor-guidance',grate).de('airmark','airlock-marking',dock).de('stripe','warning-stripe',works).de('hazard','hazard-symbol',works)
   .de('tool','tool-case',works).de('label','cargo-label',works).de('o2can','oxygen-canister',works).de('cable','cable-port',works).de('lights','control-lights',slate).de('planterbox','planter-box',arrive).de('drone','micro-drone',dock);
  c.fillAll('void');
  // Outer shell and public deck: a rounded hall, walls first, then carve the deck.
  const inHall=(x,y,m)=>{const a=x-(2+m),b=(W-3-m)-x,d=y-(2+m),e=(H-3-m)-y;return a>=0&&b>=0&&d>=0&&e>=0&&Math.min(a,b)+Math.min(d,e)>=5;};
  c.paint((x,y)=>inHall(x,y,0),'hull');
  c.paint((x,y)=>inHall(x,y,1),(x,y)=>{
    const dx=x+.5-cx,dy=y+.5-cy;
    if(Math.abs(dx)>=Math.abs(dy))return dx<0?'arrive':'works';
    return dy<0?'promenade':'dock';
  });
  // Observation windows: the promenade faces open space.
  c.rect(24,2,60,2,'window');c.rect(3,2,22,2,'hull');
  c.paint(discCells(21.5,22.5,6),'plaza');
  c.paint(discCells(cx,cy,R),'void');
  // Reactor island and four 4-wide bridges (floor stays 'bridge' so the span reads as a gantry).
  c.paint(discCells(cx,cy,r),'island');c.paint(ringCells(cx,cy,3.5,4.3),'islandRing');c.paint(discCells(cx,cy,3.4),'pit');
  c.rect(CX-1,CY-R,CX+2,CY+R,'bridge');c.rect(CX-R,CY-1,CX+R,CY+2,'bridge');
  c.paint(discCells(cx,cy,r),'island');c.paint(ringCells(cx,cy,3.5,4.3),'islandRing');c.paint(discCells(cx,cy,3.4),'pit');
  // A thin seam separates the four sectors on the deck.
  for(const [x,y] of [[CX-R-1,CY-R-1],[CX+R,CY-R-1],[CX-R-1,CY+R],[CX+R,CY+R]]){}
  const route=[[32,22],[39,22]];reserve(c,route);
  obj(c,'reactor',CX-1,CY-1);
  for(const [x,y] of [[CX-3,CY-3],[CX+3,CY-3],[CX-3,CY+3],[CX+3,CY+3]])obj(c,'emitter',x,y);
  // West: arrivals plaza (public, warm-grey). Kiosks, benches and planters keep the bridge approach clear.
  obj(c,'kiosk',12,14);obj(c,'kiosk',12,28);obj(c,'vending',6,19);obj(c,'vending',6,26);obj(c,'shelter',20,12);obj(c,'shelter',20,31);
  obj(c,'holo',21,22);deco(c,'screen',21,21);for(const [x,y] of [[24,19],[24,25],[18,19],[18,25],[24,22],[18,22]])obj(c,'bench',x,y);
  for(const [x,y] of [[9,10],[9,33],[15,8],[15,35],[22,8],[22,35]])obj(c,'planter',x,y);
  lineDeco(c,'airmark',[[30,20],[30,24]]);lineDeco(c,'guide',[[28,22],[26,22]]);lineDeco(c,'planterbox',[[8,10],[10,10],[8,33],[10,33]]);
  // North: promenade, seats facing the windows. South: docking arms. East: works deck.
  for(const x of [28,32,36,50,54])obj(c,'bench',x,5);
  for(const x of [30,34,52])obj(c,'planter',x,7);
  lineDeco(c,'screen',[[40,4],[46,4]]);
  obj(c,'dockpod',37,37);obj(c,'dockpod',49,37);obj(c,'frame',42,38);obj(c,'frame',44,38);obj(c,'crate',31,37);obj(c,'crate',55,37);obj(c,'crate',56,37);
  lineDeco(c,'airmark',[[41,35],[45,35]]);lineDeco(c,'drone',[[37,36],[49,36]]);
  for(const [x,y] of [[57,15],[57,19],[57,25],[57,29]])obj(c,'o2',x,y);
  obj(c,'generator',60,22);obj(c,'pipe',60,18);obj(c,'pipe',60,26);obj(c,'barricade',55,22);
  lineDeco(c,'stripe',[[55,17],[55,28],[56,13],[56,32]]);lineDeco(c,'hazard',[[58,21],[58,24]]);lineDeco(c,'tool',[[59,14],[59,31]]);
  return finish(c,1,{structure:['Hub','Ring','Reveal'],density:'Medium',landmark:'真空の環に守られた中央反応炉',type:'reactor-island',secondary:{name:'外周の公共展望デッキ',at:[40,6]},access:[39,22],exit:[8,22],route,quiet:[30,31],activity:[26,22],
    fiction:'環状の公共デッキが、黒い真空の環に浮かぶ反応炉島を囲む。四本の保守橋だけがそこへ渡る。',firstView:'西橋の根元。南北は黒い真空、七セル先で青白く脈打つ反応炉。',sightline:'橋の一直線の先に炉。島に着くと東西南北の橋と公共デッキが輪になって見える。',movement:'橋は幅4、島の周りは回れる。外周デッキは広く、方角ごとに機能が違う。',decorLanguage:'西=到着広場(売店・ベンチ)、北=展望(窓際ベンチ)、東=設備(生命維持・発電)、南=ドック。',hook:'橋の根元から見える、真空に浮かぶ反応炉',difference:'パック唯一の公共環状ハブ。炉は島にあり、環は中心から外れて配置される。',
    look:{palette:{...core,line:'#3d7088',accent:'#6aa8c0'},ambientColor:'#44627a',ambientIntensity:.86,vignette:.2,intent:'反応炉の青白い光が真空の環に落ち、四方向のデッキは役割ごとの色温度で区別する',
      lights:[[cx,cy,15,'#7fe8ff',.55],[cx,cy,5.5,'#f2ffff',.6],[cx,cy,3.2,'#ffffff',.5],[16,22,10,'#ffe4b8',.2],[44,6,12,'#7fb8ff',.18],[58,22,8,'#ffb45c',.22],[43,36,9,'#7fffd0',.18]]},
    journey:'西橋の根元(スポーン)→橋を渡る→炉島→各方角のデッキへ',
    shots:{representative:[39,22,0.8],secondary:[44,6,1],dense:[57,22,1]}});
}
function bridge(){
  // Spawn (16,17) sits four cells inside the aft spine. The command deck opens
  // ahead and its window wall is only revealed by walking north.
  const W=33,H=34,AX=16,k=new Kit(W,H),c=k.c;
  const navy={base:'#10142a',secondary:'#1a2040',line:'#2c3764',accent:'#5a6cb0',emissive:'#9fb4ff',outline:'#060818'};
  const deckP={base:'#161b36',secondary:'#222a4e',line:'#38457a',accent:'#6c80c8',emissive:'#a9bcff',outline:'#080a1c'};
  const dais={base:'#2a2036',secondary:'#3a2d4a',line:'#6a4c70',accent:'#d28a4a',emissive:'#ffc27a',outline:'#120c18'};
  const spine={base:'#1c2030',secondary:'#272c42',line:'#3d4560',accent:'#7c86b0',emissive:'#bcc6ec',outline:'#0a0c16'};
  const amber={metal:'#2a2438',secondary:'#3c3350',panel:'#53496a',light:'#ffb860',warning:'#ff8a3d',emissive:'#ffd9a0',outline:'#100c18'};
  const hullP={base:'#1a1f38',secondary:'#272e52',line:'#44508a',accent:'#7a8cd0',emissive:'#b8c8ff',outline:'#080a1a'};
  const glass={base:'#04081c',secondary:'#0a1234',line:'#5a78d0',accent:'#9ab4ff',emissive:'#e0e8ff',outline:'#02040e'};
  k.fl('deck','navigation-deck',deckP).fl('navpad','glass-deck',{base:'#0c2a48',secondary:'#14406a',line:'#3a78c0',accent:'#78b8ff',emissive:'#d8ecff',outline:'#06162a'}).fl('dais','pressure-deck',dais).fl('spine','maintenance-hatch',spine).fl('aisle','hangar-guideline',navy).fl('eng','service-trench',spine);
  k.wl('void','void-frame',voidPalette).wl('hull','navigation-wall',hullP).wl('window','observation-window',glass).wl('brace','hull-brace',hullP).wl('rack','service-bay',hullP);
  k.ob('helm','navigation-console',amber).ob('station','bulkhead-console',amber).ob('table','holo-table',{...amber,light:'#9fd8ff',warning:'#7ac0ff'}).ob('chair','chair',amber)
   .ob('rack','server-rack',spine).ob('o2','life-support-unit',spine).ob('crate','cargo-container',spine).ob('frame','airlock-frame',spine).ob('gen','generator',spine);
  k.de('screen','holo-screen',amber).de('starmap','star-map',amber).de('lights','control-lights',amber).de('airmark','airlock-marking',spine).de('stripe','warning-stripe',amber).de('cable','cable-port',spine).de('tool','tool-case',spine);
  c.fillAll('void');
  const hw=y=>6+(13-y)*0.78;                       // the fan widens toward the bow
  for(let y=3;y<=13;y++){const w=Math.round(hw(y));c.rect(AX-w-1,y,AX+w+1,y,'hull');c.rect(AX-w,y,AX+w,y,'deck');}
  c.rect(AX-Math.round(hw(3))-1,2,AX+Math.round(hw(3))+1,2,'hull');c.rect(AX-Math.round(hw(3)),2,AX+Math.round(hw(3)),2,'window');
  // Command dais, aft spine and engineering access.
  c.rect(12,9,20,11,'dais');c.rect(14,12,18,13,'aisle');c.rect(12,5,20,7,'navpad');
  c.rect(AX-3,14,AX+3,30,'hull');c.rect(11,18,21,21,'hull');c.room(8,24,24,31,'eng','hull');
  c.rect(AX-2,14,AX+2,30,'spine');c.rect(12,19,20,20,'spine');c.rect(AX-2,17,AX+2,17,'aisle');
  const route=[[16,17],[16,8]];reserve(c,route);
  // Helm row faces the window; nav table and captain's chair line up on the axis.
  for(const x of [6,8,10,12,20,22,24,26])obj(c,'helm',x,4);
  for(const x of [7,9,11,13,19,21,23,25])deco(c,'screen',x,3);
  obj(c,'table',16,6);deco(c,'starmap',15,6);deco(c,'starmap',17,6);obj(c,'chair',16,10);
  for(const y of [7,9,11]){const w=Math.round(hw(y));obj(c,'station',AX-w+1,y);obj(c,'station',AX+w-1,y);}
  lineDeco(c,'lights',[[11,5],[21,5],[13,9],[19,9]]);
  obj(c,'rack',11,12);obj(c,'rack',20,12);
  // Aft: spine doors and the engineering access, plain and industrial by design.
  obj(c,'frame',12,19);obj(c,'frame',19,19);
  for(const [x,y] of [[10,26],[13,26],[19,26],[22,26]])obj(c,'o2',x,y);obj(c,'gen',16,29);obj(c,'crate',10,29);obj(c,'crate',22,29);
  lineDeco(c,'airmark',[[14,22],[18,22]]);lineDeco(c,'stripe',[[10,27],[22,27]]);lineDeco(c,'cable',[[12,28],[20,28]]);lineDeco(c,'tool',[[9,30],[23,30]]);
  return finish(c,2,{structure:['Symmetry','Reveal'],density:'Medium',landmark:'観測窓に向いた航法卓と指揮席',type:'command-fan',secondary:{name:'左右の操舵列',at:[9,5]},access:[16,8],exit:[16,28],route,quiet:[16,22],activity:[16,12],
    fiction:'船尾の細い背骨通路から、船首へ向かって扇状に広がる指揮区画。操舵席は観測窓を向き、航法卓と艦長席が軸線上に並ぶ。',firstView:'船尾の背骨通路の中。前方の戸口の先に、青黒い指揮区画の下端と琥珀色の端末光。',sightline:'通路の軸線上に艦長席と航法卓。四歩進むと扇が開き、さらに進むと船首窓が現れる。',movement:'背骨は幅5、指揮区画は軸線上に広い通路。操舵席は壁際。',decorLanguage:'琥珀の端末光で操作系を示す。画面は操舵席の前、星図は航法卓の両脇、整備区画は無飾の産業系。',hook:'細い背骨通路から船首の窓へ開く指揮区画',difference:'パック唯一の紺と琥珀の指揮空間。扇形と軸対称、窓が主役。',
    look:{palette:{...navy,line:'#2c3764',accent:'#5a6cb0'},ambientColor:'#2c3460',ambientIntensity:.82,vignette:.24,intent:'船首窓からの星明かりと、琥珀の操作端末だけが光源になる',
      lights:[[16.5,3.5,13,'#9bb8ff',.34],[16.5,6.5,5,'#9fd8ff',.4],[16.5,10.5,5,'#ffb860',.32],[8,4.5,5,'#ffb860',.22],[25,4.5,5,'#ffb860',.22],[16.5,22,7,'#7c86d8',.18],[16.5,28,8,'#c8a060',.15]]},
    journey:'背骨通路(スポーン)→戸口→指揮席・航法卓→船首窓',
    shots:{representative:[16,8,0.95],secondary:[9,5,1],dense:[16,26,1]}});
}
function habitation(){
  // Spawn (22,17) is in the cool service corridor, directly south of the warm
  // communal garden. Each of the six cabins has its own occupant, floor and light.
  const W=44,H=34,k=new Kit(W,H),c=k.c;
  const cold={base:'#1e2a34',secondary:'#2a3a46',line:'#415565',accent:'#6e8ea0',emissive:'#a8d0dc',outline:'#0c1218'};
  const tan={base:'#5a4430',secondary:'#6e5640',line:'#86694a',accent:'#c49a5a',emissive:'#ffdc9a',outline:'#261a14'};
  const rust={base:'#4c2e2c',secondary:'#5e3a36',line:'#80524a',accent:'#c08060',emissive:'#ffc29a',outline:'#241413'};
  const moss={base:'#34402c',secondary:'#46553a',line:'#62754c',accent:'#a4c27a',emissive:'#d8f2a8',outline:'#161d12'};
  const pale={base:'#585a52',secondary:'#6c6e64',line:'#8a8c7c',accent:'#c2c4a8',emissive:'#f2f0d0',outline:'#24251f'};
  const blue={base:'#3a4458',secondary:'#4c5870',line:'#6a7a98',accent:'#a4b8d8',emissive:'#dce8ff',outline:'#171c28'};
  const wood={metal:'#6a4c34',secondary:'#80603e',panel:'#a07a4c',light:'#ffd28a',warning:'#e0a060',emissive:'#fff0c0',outline:'#2a1a10'};
  const fab={metal:'#6a4c54',secondary:'#8a5a64',panel:'#b27c84',light:'#ffd2c0',warning:'#e0807a',emissive:'#fff0e8',outline:'#2a141a'};
  const plant={metal:'#3a5230',secondary:'#4e7040',panel:'#6a9a54',light:'#c8f29a',warning:'#a0d070',emissive:'#e8ffc0',outline:'#142010'};
  const steel={metal:'#2a3a46',secondary:'#3a4e5c',panel:'#546e7e',light:'#9ad4e8',warning:'#e0a050',emissive:'#d0f2ff',outline:'#0c141a'};
  k.fl('corr','spaceship-panel',cold).fl('seam','maintenance-hatch',cold).fl('cabinA','pressure-deck',tan).fl('study','pressure-deck',rust).fl('mess','pressure-deck',pale).fl('kid','pressure-deck',blue).fl('lounge','pressure-deck',{...rust,base:'#3e2c34',secondary:'#503a44'}).fl('grow','pressure-deck',moss).fl('garden','pressure-deck',{...tan,base:'#6a5638',secondary:'#80683e',accent:'#d2ae6a'}).fl('window','glass-deck',{...cold,base:'#1a3a4c',secondary:'#26566e',line:'#6aaac8'});
  k.wl('void','void-frame',voidPalette).wl('hull','pressure-bulkhead',cold).wl('pane','observation-window',{...cold,base:'#0a1c2c',line:'#6a9cb8',emissive:'#a8d8f0'}).wl('partition','bulkhead-panel',cold);
  k.ob('bed','bed',fab).ob('bunk','bed',wood).ob('wardrobe','wardrobe',wood).ob('shelf','bookshelf',wood).ob('desk','office-desk',wood).ob('cupboard','cupboard',wood).ob('hearth','hearth',wood)
   .ob('table','round-table',wood).ob('long','long-table',wood).ob('chair','chair',wood).ob('sofa','sofa',fab).ob('planter','hydroponic-planter',plant).ob('bench','bench',wood)
   .ob('o2','life-support-unit',steel).ob('pipe','pipe-junction',steel).ob('rack','server-rack',steel).ob('locker','locker-bank',steel).ob('crate','cargo-container',steel);
  k.de('blanket','blanket',fab).de('cup','cup',wood).de('herb','potted-herb',plant).de('book','book-stack',wood).de('rug','rug',fab).de('cushion','cushion',fab).de('dish','dish-set',wood).de('candle','candle',wood)
   .de('bottle','bottle',wood).de('firewood','firewood',wood).de('basket','basket',wood).de('brick','toy-brick',fab).de('crop','crop-shoots',plant).de('flowers','flowerbed-border',plant).de('pot','potted-plant',plant).de('o2can','oxygen-canister',steel).de('guide','floor-guidance',cold).de('cable','cable-port',cold).de('data','data-sheet',cold);
  c.fillAll('void');
  c.room(2,2,41,31,'corr','hull');c.rect(3,15,40,19,'corr');
  const cabins=[[3,3,11,14,'cabinA'],[12,3,20,14,'study'],[28,3,40,14,'mess'],[3,20,13,30,'kid'],[14,20,27,30,'lounge'],[28,20,40,30,'grow']];
  for(const [x0,y0,x1,y1,fl] of cabins){c.room(x0,y0,x1,y1,fl,'partition');const dx=Math.min(x1-4,x0+3),top=y0<15;c.rect(dx,top?y1:y0,dx+2,top?y1:y0,'seam');c.rect(dx,top?y1+1:y0-1,dx+2,top?y1+1:y0-1,'seam');}
  // The communal garden: warm, bright and open to the corridor.
  c.rect(21,3,27,14,'garden');c.rect(21,3,27,4,'window');c.rect(21,2,27,2,'pane');c.rect(21,15,27,15,'seam');
  const route=[[22,17],[24,17],[24,9]];reserve(c,route);
  // Garden: long communal table, benches, herbs on the window ledge.
  obj(c,'long',23,7);obj(c,'chair',22,7);obj(c,'chair',25,7);obj(c,'chair',23,6);obj(c,'chair',24,6);
  for(const x of [22,24,26])obj(c,'planter',x,5);
  lineDeco(c,'herb',[[21,6],[27,6],[21,12],[27,12]]);lineDeco(c,'dish',[[23,8],[24,8]]);lineDeco(c,'cup',[[25,8]]);lineDeco(c,'flowers',[[21,13],[27,13]]);
  // North-west cabin: bunk room, one bed made, one not.
  obj(c,'bunk',4,4);obj(c,'bunk',6,4);obj(c,'wardrobe',9,4);obj(c,'wardrobe',10,4);lineDeco(c,'blanket',[[4,5]]);lineDeco(c,'rug',[[7,9]]);lineDeco(c,'bottle',[[5,6]]);lineDeco(c,'cup',[[10,7]]);
  obj(c,'shelf',4,8);obj(c,'shelf',4,9);obj(c,'table',9,9);obj(c,'chair',8,9);obj(c,'chair',10,9);lineDeco(c,'book',[[5,10]]);lineDeco(c,'candle',[[10,10]]);
  // Study / library.
  for(const x of [13,14,15,17,18])obj(c,'shelf',x,4);obj(c,'desk',18,9);obj(c,'chair',18,10);lineDeco(c,'book',[[15,9],[14,12]]);lineDeco(c,'rug',[[15,7]]);lineDeco(c,'candle',[[17,9]]);
  obj(c,'desk',14,10);obj(c,'chair',14,11);obj(c,'sofa',19,12);obj(c,'shelf',19,4);lineDeco(c,'cup',[[15,10]]);lineDeco(c,'cushion',[[19,11]]);
  // Galley and mess.
  obj(c,'hearth',38,4);obj(c,'cupboard',36,4);obj(c,'cupboard',34,4);obj(c,'cupboard',32,4);obj(c,'table',31,9);obj(c,'table',35,9);
  for(const [x,y] of [[30,9],[32,9],[34,9],[36,9]])obj(c,'chair',x,y);lineDeco(c,'dish',[[31,8],[35,8]]);lineDeco(c,'basket',[[39,12]]);
  // Child's cabin, lounge and growing bay.
  obj(c,'table',9,28);obj(c,'chair',8,28);obj(c,'chair',10,28);lineDeco(c,'brick',[[9,27]]);obj(c,'wardrobe',12,21);
  obj(c,'hearth',26,21);lineDeco(c,'firewood',[[26,22]]);
  obj(c,'bed',4,22);obj(c,'bed',4,25);obj(c,'wardrobe',11,21);lineDeco(c,'brick',[[8,24],[9,25]]);lineDeco(c,'rug',[[7,27]]);lineDeco(c,'blanket',[[5,22]]);
  obj(c,'sofa',16,22);obj(c,'sofa',20,22);obj(c,'table',18,26);obj(c,'shelf',25,21);obj(c,'shelf',24,21);lineDeco(c,'cushion',[[15,23],[21,23]]);lineDeco(c,'rug',[[17,25],[19,25]]);lineDeco(c,'candle',[[18,25]]);
  for(const [x,y] of [[30,22],[33,22],[36,22],[30,27],[33,27],[36,27]])obj(c,'planter',x,y);lineDeco(c,'crop',[[31,22],[34,22],[37,22],[31,27],[34,27],[37,27]]);lineDeco(c,'pot',[[39,24],[39,28]]);
  // The cold support spine: life support and conduits live in the corridor, not in the rooms.
  obj(c,'o2',39,17);obj(c,'o2',5,17);obj(c,'pipe',37,16);obj(c,'pipe',7,18);obj(c,'locker',30,16);obj(c,'locker',14,16);
  lineDeco(c,'o2can',[[38,17],[6,17]]);lineDeco(c,'guide',[[10,18],[16,18],[32,18]]);lineDeco(c,'cable',[[12,19],[28,19]]);lineDeco(c,'data',[[31,18],[15,18]]);
  return finish(c,3,{structure:['Corridor','Layered'],density:'Dense',landmark:'窓辺の共同食卓と温室',type:'communal-garden-table',secondary:{name:'子供部屋',at:[8,23]},access:[24,9],exit:[36,17],route,quiet:[8,9],activity:[30,17],
    fiction:'冷たい機械の背骨通路に沿って六つの個室が並び、その中央に窓辺の温室と共同食卓がある。誰もいなくても、ここで人が暮らしたことは一目でわかる。',firstView:'冷たい青灰の通路。真北に、暖かな灯りの温室と窓が口を開けている。',sightline:'通路から北へ一直線に窓辺の食卓。左右の個室は戸口から暖色の灯りだけが覗く。',movement:'通路は幅5、各個室の戸口は幅3。共同食卓の周りは回り込める。',decorLanguage:'ベッド・毛布・カップは個室、皿と植物は共同食卓、酸素と配管は通路の機械側だけ。',hook:'冷たい通路と、人の暮らしが残る六つの部屋',difference:'パック唯一の暖色で生活感を主役にする空間。個室ごとに家具と色が違う。',
    look:{palette:cold,ambientColor:'#5a5a6a',ambientIntensity:.9,vignette:.14,intent:'通路は冷たい青白、各部屋と温室は暖かい電球色',
      lights:[[24.5,9,9,'#ffd890',.42],[7.5,8.5,6,'#ffc880',.28],[16.5,8.5,6,'#ffb878',.28],[34.5,8.5,7,'#fff0b0',.3],[8,25,6,'#c8d8ff',.26],[20.5,25,7,'#ffa880',.28],[34,25,7,'#c8f2a0',.3],[22,17,10,'#9ad0e8',.16]]},
    journey:'冷たい通路(スポーン)→北の温室へ→窓辺の食卓→各個室を覗く',
    shots:{representative:[24,9,0.9],secondary:[8,24,1],dense:[20,25,1]}});
}
function moon(){
  // Spawn (32,22) stands on open regolith midway between the two pressure blocks.
  // Both buildings are just outside the first screen: the player begins alone on the plain.
  const W=64,H=44,k=new Kit(W,H),c=k.c;
  const reg1={base:'#41454f',secondary:'#4d515c',line:'#5d626d',accent:'#6f747f',emissive:'#7c828d',outline:'#2a2e37'};
  const reg2={base:'#383c46',secondary:'#444853',line:'#535863',accent:'#646974',emissive:'#70757f',outline:'#242830'};
  const mare={base:'#2c2f38',secondary:'#363a44',line:'#444853',accent:'#555a65',emissive:'#60656f',outline:'#1c1f26'};
  const bowl={base:'#2e323b',secondary:'#393d47',line:'#4a4f5a',accent:'#5c616c',emissive:'#686d78',outline:'#1d2028'};
  const rim={base:'#59606c',secondary:'#697080',line:'#7e8594',accent:'#9aa1b0',emissive:'#aab0be',outline:'#333844'};
  const white={base:'#7c858f',secondary:'#929ba5',line:'#aeb7c0',accent:'#c6d0d8',emissive:'#e8f0f5',outline:'#3c444e'};
  const hatch={base:'#4a4f58',secondary:'#5a6070',line:'#8a7a50',accent:'#d4a850',emissive:'#ffd88a',outline:'#20242c'};
  const hullM={base:'#8a939d',secondary:'#a2abb5',line:'#c4ccd4',accent:'#dde4ea',emissive:'#f4f8fb',outline:'#4a525c'};
  const glass={base:'#0e1e2e',secondary:'#16304a',line:'#6a9cc0',accent:'#a6d0ee',emissive:'#d8f0ff',outline:'#060e16'};
  const gear={metal:'#9aa3ad',secondary:'#7c858f',panel:'#c0c8d0',light:'#ffffff',warning:'#e0a850',emissive:'#f4fbff',outline:'#30363e'};
  const dark={metal:'#4a4f58',secondary:'#3a3f48',panel:'#6a707a',light:'#d8e0e8',warning:'#e0a850',emissive:'#e8f4ff',outline:'#1c2026'};
  const boulderP={metal:'#565b66',secondary:'#454a55',panel:'#6c727e',light:'#8a909c',warning:'#6c727e',emissive:'#8a909c',outline:'#262a32'};
  k.fl('reg1','noise-contours',reg1).fl('reg2','noise-contours',reg2).fl('mare','noise-contours',mare).fl('track','noise-contours',{base:'#2e323c',secondary:'#383c47',line:'#464b57',accent:'#575c68',emissive:'#626773',outline:'#1d2028'}).fl('bowl','concentric',bowl).fl('rim','topographic-lines',rim)
   .fl('clean','laboratory-tile',white).fl('airlock','airlock-threshold',hatch).fl('route','hangar-guideline',{...reg1,line:'#7c828d',accent:'#aab0be'});
  k.wl('void','void-frame',voidPalette).wl('hull','pressure-bulkhead',hullM).wl('glass','observation-window',glass).wl('regolithEdge','shattered-wall',{base:'#262a32',secondary:'#30343e',line:'#40444e',accent:'#50555f',emissive:'#5a5f6a',outline:'#161920'});
  k.ob('dish','satellite-dish',gear).ob('tower','signal-tower',gear).ob('solar','solar-canopy',{...gear,panel:'#2a4a7a',light:'#6a9ad8',secondary:'#34548a'}).ob('rover','rover-station',gear)
   .ob('o2','life-support-unit',gear).ob('tank','storage-tank',gear).ob('rack','server-rack',dark).ob('nav','navigation-console',dark).ob('holo','holo-table',dark).ob('frame','airlock-frame',gear)
   .ob('boulder','glacier-boulder',boulderP).ob('spire','basalt-spire',boulderP).ob('crate','cargo-container',gear).ob('bed','medical-bed',dark).ob('locker','cleanroom-locker',gear).ob('dock','drone-dock',gear);
  k.de('guide','floor-guidance',{...white,accent:'#ffd88a'}).de('pebbles','pebble-cluster',reg1).de('airmark','airlock-marking',hatch).de('tool','tool-case',gear).de('antenna','small-antenna',gear).de('screen','holo-screen',glass)
   .de('lights','control-lights',glass).de('o2can','oxygen-canister',gear).de('data','data-sheet',gear).de('scan','scan-marker',{...white,accent:'#ffd88a'}).de('obsidian','obsidian-shards',boulderP).de('stripe','warning-stripe',hatch);
  c.fillAll('void');
  // Surface: one plain with two grey tones and subtle dark maria. No gravity lanes.
  c.ellipse(32,22,30,19,'reg1');
  c.blend((x,y)=>((x+.5-32)/30)**2+((y+.5-22)/19)**2<=1,['reg1','reg2','reg1','mare'],{scale:7,seed:11,thresholds:[.36,.58,.8]});
  // Craters are shallow walkable bowls with a lifted rim: lunar texture, not obstacles.
  for(const [cx,cy,rx,ry] of [[41,22,5,3.6],[30,9,9,5],[47,36,8,5],[14,36,5,3.5]]){c.ellipse(cx,cy,rx+1.6,ry+1.2,'rim');c.ellipse(cx,cy,rx,ry,'bowl');}
  // Pressure blocks.
  c.room(8,17,17,27,'clean','hull');c.rect(17,21,17,23,'airlock');c.rect(9,17,16,17,'glass');
  c.room(49,17,59,27,'clean','hull');c.rect(49,21,49,23,'airlock');c.rect(50,17,58,17,'glass');
  // Rover tracks between the airlocks: a slightly darker band in the regolith, nothing more.
  c.rect(18,21,48,23,'track');c.paint(ringCells(41.5,22.5,0,3.8),'bowl');c.rect(18,21,48,23,'track');
  const route=[[32,22],[50,22]];reserve(c,route);
  // Comms block: instrument racks and navigation consoles, an observation window to the crater.
  for(const x of [51,54,57])obj(c,'rack',x,18);obj(c,'holo',54,25);obj(c,'nav',51,25);obj(c,'nav',57,25);obj(c,'frame',47,19);obj(c,'frame',47,24);
  lineDeco(c,'screen',[[51,19],[54,19],[57,19]]);lineDeco(c,'data',[[52,25],[56,25]]);lineDeco(c,'o2can',[[58,26]]);
  // Outside the comms block: the dish array and tower are the landmark skyline; solar field north-east.
  obj(c,'tower',50,11);for(const [x,y] of [[45,12],[47,9],[53,9],[55,12],[50,7]])obj(c,'dish',x,y);
  lineDeco(c,'antenna',[[49,11],[51,11],[50,9],[50,13]]);
  for(const [x,y] of [[13,8],[16,8],[19,8],[22,8],[25,8],[14,11],[17,11],[20,11]])obj(c,'solar',x,y);
  // Lander block: sleeping, air and charging.
  obj(c,'o2',10,19);obj(c,'bed',10,25);obj(c,'bed',12,25);obj(c,'locker',15,19);obj(c,'locker',16,19);obj(c,'dock',15,25);obj(c,'tank',16,25);
  lineDeco(c,'o2can',[[11,19]]);lineDeco(c,'airmark',[[16,22]]);lineDeco(c,'tool',[[13,25]]);
  // Outdoors: rovers by the lander, boulders at the crater rims, a sparse beacon line.
  obj(c,'rover',22,18);obj(c,'rover',22,26);obj(c,'crate',20,27);lineDeco(c,'tool',[[23,18],[23,26]]);
  for(const [x,y] of [[27,14],[39,14],[24,34],[50,33],[37,31],[9,12],[52,38],[30,37]])obj(c,x%2?'boulder':'spire',x,y);
  sprinkle(c,'obsidian',[[28,15],[38,16]]);
  for(const x of [20,24,28,36,44,47])deco(c,'guide',x,22);
  sprinkle(c,'pebbles',[[12,10],[20,12],[27,30],[43,29],[47,32],[34,38],[6,32],[58,34],[35,6],[22,5]]);
  sprinkle(c,'scan',[[30,22],[34,22]]);
  return finish(c,4,{structure:['Landmark Chain','Organic'],density:'Sparse',landmark:'クレーター越しの通信観測棟',type:'lunar-observation-outpost',secondary:{name:'着陸棟',at:[11,22]},access:[50,22],exit:[12,22],route,quiet:[32,34],activity:[22,22],
    fiction:'灰色の広大な月面に、二つの小さな加圧棟だけが立つ。着陸棟とアンテナ群を持つ通信観測棟を、短いEVA航路が結ぶ。',firstView:'何もない灰色の平原の真ん中。航路標識灯が東西へ延び、左右の端に小さな建物の気配。',sightline:'クレーターの縁越しに、東の通信観測棟のアンテナと太陽電池パネルが立ち上がる。',movement:'地表は全域が歩ける。クレーターは浅い鉢で障害ではなく、岩だけが点在する。',decorLanguage:'空白を主役にする。標識灯と工具は航路沿い、アンテナは通信棟、小石と岩は縁にだけ。',hook:'広大な無人の月面に立つ二つの小さな棟',difference:'低密度、地平線の余白、冷灰色の屋外。青緑の発光床を一切使わない唯一の景観。',
    look:{theme:'core:scene-arid-frontier',palette:reg1,ambientColor:'#7f90b0',ambientIntensity:.92,vignette:.2,tint:['#cfe0ff',.1],grade:[{type:'contrast',strength:.18}],intent:'大気のない硬い白光。建物の窓と標識灯だけが暖かい',
      lights:[[12.5,22.5,6,'#ffe0a8',.3],[54,22.5,7,'#9ad0ff',.3],[17.5,22.5,3,'#ffd88a',.3],[49.5,22.5,3,'#ffd88a',.3],[50.5,10.5,5,'#cfe8ff',.28],[50.5,10.5,3.2,'#ff6a5a',.35,{flicker:.12}]]},
    journey:'月面の平原(スポーン)→EVA航路を東へ→クレーター越しに通信棟が現れる→棟内へ',
    shots:{representative:[40,22,0.8],secondary:[12,22,1],dense:[50,13,1]}});
}
function mars(){
  // Spawn (32,24) is the plaza junction. The water-recycling plant fills the
  // north side of the square; blue water lines run from it across the red ground to every district.
  const W=64,H=48,k=new Kit(W,H),c=k.c;
  const m1={base:'#6a3c2e',secondary:'#7c4836',line:'#94603f',accent:'#ae7a50',emissive:'#bd8e66',outline:'#34231f'};
  const m2={base:'#5a3328',secondary:'#6c4030',line:'#82553a',accent:'#9b6c48',emissive:'#a97c58',outline:'#2c1d1a'};
  const dust={base:'#7e4e38',secondary:'#905c42',line:'#a87450',accent:'#c0905f',emissive:'#cfa070',outline:'#3a2822'};
  const road={base:'#4a3a36',secondary:'#584440',line:'#7a6054',accent:'#b0906a',emissive:'#e0c090',outline:'#241a18'};
  const plaza={base:'#6a5446',secondary:'#7c6454',line:'#9a7c64',accent:'#d0a878',emissive:'#ffe0b0',outline:'#2a1f1a'};
  const hab={base:'#5c4638',secondary:'#6e5646',line:'#8a6e58',accent:'#c8a070',emissive:'#ffdca0',outline:'#281e18'};
  const plantF={base:'#6a8896',secondary:'#80a2b2',line:'#a4c8d8',accent:'#d0eaf4',emissive:'#f4fcff',outline:'#2a3e48'};
  const water={metal:'#1c4a6a',secondary:'#2a6a92',panel:'#3a88b8',light:'#9ad8ff',warning:'#6ac0f0',emissive:'#d8f4ff',outline:'#0c2236'};
  const grow={base:'#34472c',secondary:'#46603a',line:'#62844c',accent:'#a0cc70',emissive:'#d4f2a0',outline:'#142010'};
  const hullR={base:'#8a766a',secondary:'#a08c7c',line:'#c0aa96',accent:'#dccab4',emissive:'#f2e6d6',outline:'#463a32'};
  const tankW={base:'#1e4a64',secondary:'#2c6a8c',line:'#68b8e0',accent:'#a4e0ff',emissive:'#e0f6ff',outline:'#0c2232'};
  const dome={base:'#102a1c',secondary:'#1a4430',line:'#5aa07a',accent:'#9ad8aa',emissive:'#d8ffe0',outline:'#06140c'};
  const gear={metal:'#8a7a70',secondary:'#6c5e56',panel:'#b0a090',light:'#ffe0b0',warning:'#e09050',emissive:'#fff0d0',outline:'#2c231e'};
  const steel={metal:'#5a6a74',secondary:'#44525a',panel:'#7e909a',light:'#b4e4f4',warning:'#e0a050',emissive:'#e0f8ff',outline:'#1a2228'};
  const wood={metal:'#7a5a40',secondary:'#926c48',panel:'#b08a58',light:'#ffd898',warning:'#d09050',emissive:'#fff0c0',outline:'#2c1c12'};
  const leaf={metal:'#3a5a30',secondary:'#4e7a3e',panel:'#6aa050',light:'#c8f29a',warning:'#a0d070',emissive:'#e8ffc0',outline:'#142010'};
  const solarP={...gear,panel:'#24407a',light:'#6a90d8',secondary:'#2e4c8c'};
  k.fl('m1','topographic-lines',m1).fl('m2','topographic-lines',m2).fl('dust','topographic-lines',dust).fl('road','spaceship-panel',road).fl('plaza','docking-ring',plaza).fl('hab','pressure-deck',hab)
   .fl('plantF','pressure-deck',plantF).fl('water','wave-interference',{base:'#1c4a6a',secondary:'#2a6a92',line:'#58b0e0',accent:'#9ad8ff',emissive:'#d8f4ff',outline:'#0c2236'}).fl('grow','pressure-deck',grow).fl('seam','service-trench',road).fl('depot','hangar-guideline',{...road,accent:'#e0a850'});
  k.wl('void','void-frame',voidPalette).wl('hull','pressure-bulkhead',hullR).wl('dome','observation-window',dome).wl('tank','cryogenic-wall',tankW).wl('pipe','utility-pipe-wall',{...steel,base:'#5a6a74'}).wl('edge','shattered-wall',{base:'#2a1c1a',secondary:'#3a2622',line:'#4c322a',accent:'#5e3e32',emissive:'#6a4838',outline:'#1a100e'});
  k.ob('bed','bed',wood).ob('cupboard','cupboard',wood).ob('table','round-table',wood).ob('chair','chair',wood).ob('turbine','turbine',steel).ob('tank','storage-tank',steel).ob('pipe','pipe-junction',steel).ob('valve','valve-station',steel)
   .ob('o2','life-support-unit',steel).ob('kiosk','street-kiosk',gear).ob('vend','vending-machine',gear).ob('bench','park-bench',wood).ob('shelter','bus-shelter',gear).ob('planter','hydroponic-planter',leaf)
   .ob('solar','solar-canopy',solarP).ob('rover','rover-station',gear).ob('crate','cargo-container',gear).ob('gen','generator',steel).ob('dock','drone-dock',gear).ob('locker','locker-bank',gear).ob('boulder','desert-rock-spire',{...gear,metal:'#7a4a38',secondary:'#6a3c2e',panel:'#92604a',light:'#a87458',warning:'#92604a',emissive:'#a87458'});
  k.de('crop','crop-shoots',leaf).de('herb','herb-clump',leaf).de('pot','potted-plant',leaf).de('cargo','cargo-label',gear).de('guide','floor-guidance',{...road,accent:'#ffd8a0'}).de('o2can','oxygen-canister',steel).de('pebbles','pebble-cluster',m1)
   .de('blanket','blanket',wood).de('cup','cup',wood).de('planterbox','planter-box',leaf).de('airmark','airlock-marking',gear).de('stripe','warning-stripe',gear).de('tool','tool-case',gear).de('valvewheel','valve-wheel',steel).de('gauge','pressure-gauge',steel).de('antenna','small-antenna',gear);
  c.fillAll('void');
  // Red plain: a rounded field with two tones of regolith.
  const inField=(x,y)=>x>=3&&x<=60&&y>=3&&y<=44&&Math.min(x-3,60-x)+Math.min(y-3,44-y)>=4;
  c.paint(inField,'m1');c.blend(inField,['m1','m2','dust','m1'],{scale:6,seed:5,thresholds:[.4,.62,.8]});
  // Streets: one wide east-west street, one north-south avenue, a civic plaza at the junction.
  c.rect(4,22,59,26,'road');c.rect(30,9,34,43,'road');c.paint((x,y)=>Math.abs(x-32)<=8&&y>=20&&y<=28,'plaza');
  // Water plant: walled compound north of the plaza, open to it through a seven-wide gate.
  c.room(22,8,42,20,'plantF','pipe');c.rect(29,20,35,20,'plantF');
  c.paint(discCells(25.5,14.5,2.4),'tank');c.paint(discCells(39.5,14.5,2.4),'tank');c.paint(discCells(32.5,11,2),'tank');
  c.rect(29,13,35,18,'plantF');c.rect(30,14,34,17,'water');c.rect(31,19,33,20,'water');
  // Water lines run from the plant gate along the avenue and street edges to the districts.
  for(let y=21;y<=43;y++){if(y<22||y>26){c.set(29,y,'water');c.set(35,y,'water');}}
  for(let x=5;x<=59;x++){if(x<29||x>35){c.set(x,21,'water');c.set(x,27,'water');}}
  // Housing, greenhouse, depot.
  for(const [x0,y0] of [[6,6],[14,6],[44,6],[52,6]]){c.room(x0,y0,x0+6,y0+6,'hab','hull');c.rect(x0+2,y0+6,x0+3,y0+6,'hab');}
  c.room(5,30,22,43,'grow','dome');c.rect(12,30,15,30,'grow');
  c.room(42,30,58,43,'depot','hull');c.rect(48,30,51,30,'depot');
  const route=[[32,24],[32,17]];reserve(c,route);
  // Plant interior.
  obj(c,'turbine',32,14);obj(c,'tank',30,16);obj(c,'tank',34,16);obj(c,'pipe',29,13);obj(c,'pipe',36,13);obj(c,'valve',24,18);obj(c,'valve',40,18);obj(c,'o2',24,10);obj(c,'o2',40,10);
  lineDeco(c,'valvewheel',[[25,18],[39,18]]);lineDeco(c,'gauge',[[29,15],[36,15]]);lineDeco(c,'cargo',[[27,18],[37,18]]);
  // Civic plaza: two kiosks, benches, a bus shelter and vending; nothing in the junction itself.
  obj(c,'kiosk',24,28);obj(c,'kiosk',38,28);obj(c,'bench',27,28);obj(c,'bench',36,28);obj(c,'vend',28,21);obj(c,'vend',36,21);obj(c,'shelter',25,21);obj(c,'planter',23,24);obj(c,'planter',41,24);
  lineDeco(c,'planterbox',[[23,23],[23,25],[41,23],[41,25]]);lineDeco(c,'guide',[[32,21],[32,28]]);
  // Housing: bed, cupboard, table in each dwelling; shared yard planters and benches.
  for(const [x0,y0] of [[6,6],[14,6],[44,6],[52,6]]){obj(c,'bed',x0+1,y0+1);obj(c,'cupboard',x0+5,y0+1);obj(c,'table',x0+3,y0+3);lineDeco(c,'blanket',[[x0+1,y0+2]]);lineDeco(c,'cup',[[x0+4,y0+3]]);}
  for(const [x,y] of [[8,15],[12,15],[17,15],[46,15],[50,15],[55,15]])obj(c,'planter',x,y);lineDeco(c,'herb',[[9,15],[13,15],[18,15],[47,15],[51,15],[56,15]]);
  obj(c,'bench',10,18);obj(c,'bench',48,18);obj(c,'bench',54,18);
  // Greenhouse: rows of planters, crops between, a work bench by the door.
  for(const y of [34,37,40])for(const x of [8,11,17,20])obj(c,'planter',x,y);
  lineDeco(c,'crop',[[9,34],[12,34],[18,34],[21,34],[9,37],[12,37],[18,37],[21,37],[9,40],[12,40],[18,40],[21,40]]);lineDeco(c,'pot',[[7,32],[20,32]]);
  // Depot: rovers, a generator, stacked cargo and rails of stripes. Solar canopies stand outside.
  obj(c,'rover',45,33);obj(c,'rover',45,37);obj(c,'rover',45,41);obj(c,'gen',55,33);obj(c,'crate',55,36);obj(c,'crate',55,38);obj(c,'crate',56,40);obj(c,'locker',52,41);
  lineDeco(c,'stripe',[[47,35],[47,39]]);lineDeco(c,'cargo',[[54,36],[54,38]]);lineDeco(c,'tool',[[47,33]]);lineDeco(c,'o2can',[[51,41]]);
  for(const x of [44,47,50,53,56])obj(c,'solar',x,28);
  // Rocks and dust, only at the settlement's edge.
  for(const [x,y] of [[8,24],[7,28],[60-2,24],[26,4],[40,4],[6,45-3],[50,5]])if(c.isFloorAt(x,y)&&c.canPlace('boulder',x,y))obj(c,'boulder',x,y);
  sprinkle(c,'pebbles',[[10,20],[16,28],[20,18],[46,19],[38,43-4],[26,32],[26,40],[40,24],[4,10],[58,18],[56,22]]);
  return finish(c,5,{structure:['Hub','Layered'],density:'Medium',landmark:'水循環プラント',type:'life-support-civic-square',secondary:{name:'温室ドーム',at:[13,32]},access:[32,17],exit:[56,24],route,quiet:[18,24],activity:[40,32],
    fiction:'赤い大地に、住居・温室・車庫が散らばる。中心の水循環プラントから、青い水路が全ての地区へ伸びている。',firstView:'赤土の十字路の広場。真北に、青い水槽とタービンを抱える水循環プラントの門。',sightline:'広場から門越しに三つの水槽。水路の青い線が通りの縁を走って各地区へ。',movement:'大通りは幅5、広場は広く、プラントの門は幅7。各地区の戸口は幅2〜4。',decorLanguage:'生命維持=プラント、生活=住居の毛布やカップ、農=温室の作物、移動=車庫の探査車。',hook:'赤い大地を青い水路がつなぐコロニー',difference:'赤土と青い水の対比、複数の建物を巡る生活都市。月面基地(04)の灰色の孤独と対極。',
    look:{theme:'core:scene-arid-frontier',palette:{...m1,line:'#c0906a',accent:'#e0a870'},ambientColor:'#b88a6a',ambientIntensity:.9,vignette:.16,tint:['#ffb890',.05],intent:'暖かい赤橙の昼光。水とドームだけが冷たい青緑で目を引く',
      lights:[[32.5,13.5,10,'#9adcff',.5],[32.5,24.5,9,'#ffd8a8',.26],[13.5,36.5,8,'#a8f0a8',.3],[50.5,36.5,7,'#ffc070',.25],[10,10,6,'#ffd8a0',.2],[50,10,6,'#ffd8a0',.2]]},
    journey:'広場(スポーン)→プラントの門→水槽とタービン→水路を辿って各地区へ',
    shots:{representative:[32,16,0.85],secondary:[13,36,1],dense:[50,36,1]}});
}
function asteroid(){
  // Spawn (34,22) is the loading apron of the work base, a few steps from the
  // girder. Every crossing leads deeper into heavier industry: light base,
  // ore relay with drills and conveyors, then the extraction crane.
  const W=68,H=44,k=new Kit(W,H),c=k.c;
  const rock={base:'#352e3a',secondary:'#463c48',line:'#5c4e5a',accent:'#7a6a6a',emissive:'#8a7666',outline:'#1e1a22'};
  const rock2={base:'#3e3440',secondary:'#4e4250',line:'#665868',accent:'#86766e',emissive:'#9a846c',outline:'#221c26'};
  const apron={base:'#3a3a42',secondary:'#4a4a54',line:'#66666e',accent:'#d8a040',emissive:'#ffd070',outline:'#1c1c22'};
  const girder={base:'#2c3640',secondary:'#3a4854',line:'#566878',accent:'#e0b030',emissive:'#ffd860',outline:'#12181e'};
  const copper={base:'#4a2c20',secondary:'#6a3c26',line:'#b8683a',accent:'#e89050',emissive:'#ffc080',outline:'#24140e'};
  const teal={base:'#1e3a3c',secondary:'#2a5a58',line:'#48b0a4',accent:'#78e0cc',emissive:'#b8fff0',outline:'#0e1e1e'};
  const deckP={base:'#2e323a',secondary:'#3c424c',line:'#58606c',accent:'#d8a040',emissive:'#ffd070',outline:'#161a20'};
  const hullP={base:'#3a404a',secondary:'#4e5662',line:'#6c7686',accent:'#c0a050',emissive:'#ffe090',outline:'#1a1e24'};
  const boomP={base:'#4a4030',secondary:'#6a5a38',line:'#b09040',accent:'#ffcc44',emissive:'#fff0a0',outline:'#1e1810'};
  const gear={metal:'#6a6e78',secondary:'#4e525c',panel:'#8a8e98',light:'#ffd070',warning:'#e09030',emissive:'#fff0c0',outline:'#1c1e24'};
  const yellow={metal:'#8a7a30',secondary:'#6a5c22',panel:'#c0aa40',light:'#ffee80',warning:'#ffcc40',emissive:'#fffbc0',outline:'#2a2410'};
  const ore={metal:'#6a3a28',secondary:'#8a4c30',panel:'#c0764a',light:'#ffb078',warning:'#e08850',emissive:'#ffd8b0',outline:'#2a160e'};
  k.fl('rock','shattered-plane',rock).fl('rock2','shattered-plane',rock2).fl('apron','hangar-guideline',apron).fl('girder','cargo-rail',girder).fl('copper','shattered-plane',copper).fl('teal','shattered-plane',teal).fl('deck','zero-g-grate',deckP);
  k.wl('void','void-frame',voidPalette).wl('hull','service-bay',hullP).wl('boom','hull-brace',boomP).wl('mast','hangar-rib',boomP);
  k.ob('crane','crane-base',yellow).ob('gen','generator',gear).ob('crate','cargo-container',gear).ob('crateY','cargo-container',yellow).ob('press','machine-press',gear).ob('conveyor','conveyor-machine',gear).ob('drum','fuel-drum-stack',gear)
   .ob('drone','drone-dock',gear).ob('o2','life-support-unit',gear).ob('locker','locker-bank',gear).ob('bed','bed',gear).ob('barricade','safety-barricade',yellow).ob('pallet','pallet-stack',gear).ob('pipe','pipe-junction',gear).ob('crystal','obsidian-cluster',ore)
   .ob('crystalT','obsidian-cluster',{metal:'#1e5a50',secondary:'#2a8070',panel:'#48b8a0',light:'#a0ffe0',warning:'#48b8a0',emissive:'#d8fff4',outline:'#0a2a24'}).ob('rover','rover-station',gear).ob('table','round-table',gear).ob('frame','airlock-frame',gear).ob('turbine','turbine',gear);
  k.de('stripe','warning-stripe',yellow).de('hazard','hazard-symbol',yellow).de('tool','tool-case',gear).de('cargo','cargo-label',gear).de('pebbles','pebble-cluster',rock).de('shards','obsidian-shards',ore).de('micro','micro-drone',gear).de('oil','oil-stain',gear).de('gauge','pressure-gauge',gear).de('cable','cable-bundle',gear).de('scrap','scrap-parts',gear).de('o2can','oxygen-canister',gear).de('beacon','warning-beacon',yellow).de('rivet','rivet-line',gear);
  c.fillAll('void');
  // Three rock bodies.
  c.ellipse(26,24,12,10,'rock');c.ellipse(51,12,9,7.5,'rock');c.ellipse(56,35,8.5,6.5,'rock');
  c.blend((x,y)=>c.isFloorAt(x,y),['rock','rock2','rock'],{scale:4,seed:9,thresholds:[.45,.7]});
  // Ore veins on the relay body: copper and turquoise bands.
  c.stroke([[43,16],[48,12],[53,9],[58,7]],1.1,'copper',{jitter:.4,seed:3});c.stroke([[46,9],[50,11],[55,15],[58,14]],.9,'teal',{jitter:.4,seed:4});
  // Girders: east run, north climb, relay crossing, south run to the crane head.
  c.rect(35,21,50,24,'girder');c.rect(47,14,50,24,'girder');c.rect(47,13,58,16,'girder');c.rect(55,13,58,31,'girder');
  // Base apron and the crane head deck.
  c.rect(30,17,38,28,'apron');c.rect(50,30,63,40,'deck');
  // Base shelter: a small pressure room, the only roofed space on the first rock.
  c.room(17,18,26,27,'deck','hull');c.rect(26,21,26,23,'deck');
  const route=[[34,22],[48,22],[48,15],[56,15],[56,31]];reserve(c,route);
  // Crane: base, boom over the void and a mast frame. The boom is blocked wall, never a path.
  obj(c,'crane',57,34);
  c.paint((x,y)=>(y===33&&x>=38&&x<=56||y===34&&x>=38&&x<=47)&&c.get(x,y)===c.tok('void'),'boom');obj(c,'crane',53,34);
  for(const x of [43,48,53])c.set(x,32,'mast');
  // Work base.
  obj(c,'bed',19,20);obj(c,'bed',19,22);obj(c,'locker',23,19);obj(c,'table',22,25);obj(c,'o2',19,26);obj(c,'gen',25,19);
  for(const [x,y] of [[29,19],[29,26],[31,17],[31,28],[36,18],[36,27]])obj(c,x%2?'crate':'crateY',x,y);
  obj(c,'drum',33,18);obj(c,'drum',34,18);obj(c,'pallet',31,26);obj(c,'rover',28,22);obj(c,'drone',37,28);
  lineDeco(c,'tool',[[27,20],[27,25]]);lineDeco(c,'cargo',[[30,19],[30,26]]);lineDeco(c,'stripe',[[34,20],[34,24],[37,20],[37,24]]);lineDeco(c,'o2can',[[20,26]]);
  sprinkle(c,'pebbles',[[15,16],[20,32],[24,33],[17,30],[34,32],[14,22]]);sprinkle(c,'oil',[[28,24],[32,24]]);
  // Girder: hazard stripes at the kinks, a drone parked at the first crossing.
  lineDeco(c,'stripe',[[44,21],[44,24],[47,18],[50,18],[51,13],[51,16],[55,20],[58,20]]);
  // Ore relay: drills, a press, a conveyor and crystal outcrops flanking the crossing.
  obj(c,'press',45,9);obj(c,'conveyor',52,18);obj(c,'press',56,9);obj(c,'drone',44,13);obj(c,'drone',58,11);obj(c,'pipe',51,10);obj(c,'barricade',45,15);obj(c,'barricade',54,17);
  for(const [x,y] of [[46,15],[43,15],[47,10],[54,8],[57,11],[52,13],[58,9]])softObj(c,x%2?'crystal':'crystalT',x,y);
  sprinkle(c,'shards',[[45,14],[53,12],[58,9],[48,10]]);sprinkle(c,'gauge',[[50,12]]);sprinkle(c,'cable',[[49,12],[53,17]]);
  // Extraction head: crane, press, stacked ore containers, fuel and rails.
  obj(c,'press',52,36);obj(c,'press',60,37);obj(c,'crateY',52,38);obj(c,'crateY',53,38);obj(c,'crate',61,31);obj(c,'drum',51,32);obj(c,'drum',52,32);obj(c,'pipe',59,34);obj(c,'turbine',60,34);obj(c,'barricade',53,30);obj(c,'barricade',61,35);
  lineDeco(c,'hazard',[[54,31],[58,31]]);lineDeco(c,'stripe',[[51,35],[62,36],[56,39]]);lineDeco(c,'beacon',[[50,31],[63,31]]);lineDeco(c,'tool',[[54,38],[61,39]]);sprinkle(c,'scrap',[[56,38],[51,35]]);sprinkle(c,'oil',[[55,36],[57,38]]);
  return finish(c,6,{structure:['Fragmented','Landmark Chain'],density:'Medium',landmark:'虚空へ腕を伸ばす採掘クレーン',type:'extraction-head',secondary:{name:'鉱脈と掘削中継岩塊',at:[48,13]},access:[56,31],exit:[24,22],route,quiet:[18,31],activity:[34,22],
    fiction:'三つの岩塊が折れ曲がった輸送桁でつながる。小さな作業拠点から鉱脈の中継岩塊へ、さらに最奥の採掘クレーンへ、進むほど産業が重くなる。',firstView:'岩塊の東端の荷積み場。黄色い警告線の先に桁が伸び、右上に鉱脈の橙と青緑がのぞく。',sightline:'桁が右へ曲がり、北の中継岩塊で鉱脈が現れ、南下する桁の先で巨大な腕のクレーンが見える。',movement:'桁は幅4。岩塊は広く回避余地があり、虚空は暗い不通セル。',decorLanguage:'警告線は桁の屈曲部、工具・ラベルは拠点、鉱物は中継岩塊、燃料と重機はクレーン周辺に限定。',hook:'桁を渡るほど重くなる産業と、虚空へ伸びるクレーン',difference:'唯一の断片地形と、段階的に産業が深まる経路。紫褐色の岩と黄の警告色。',
    look:{theme:'core:scene-industrial-factory',palette:{...girder,line:'#a0802a',accent:'#e0b030'},ambientColor:'#4a3a5a',ambientIntensity:.8,vignette:.28,intent:'暗い宇宙に、作業灯の琥珀と鉱石の橙・青緑だけが灯る',
      lights:[[33,22.5,8,'#ffb860',.3],[48.5,14.5,6,'#ff9a50',.3],[53,10.5,5,'#50e0d0',.28],[56.5,34,9,'#ffc040',.3],[57.5,35,6,'#fff0a0',.34],[39,33.5,4,'#ff5a4a',.35,{flicker:.12}],[56.5,24,6,'#ffd860',.18]]},
    journey:'荷積み場(スポーン)→桁を東へ→北へ折れ中継岩塊の鉱脈を横切る→南へ降りてクレーン',
    shots:{representative:[56,31,0.8],secondary:[50,12,1],dense:[34,22,1]}});
}
function elevator(){
  // The long axis runs east-west so the first screen reads its length. Spawn (34,20)
  // is the crossing of the passenger spine and the grand concourse. The cage, 26
  // cells east, shows only as a golden glow at the right edge until the player walks.
  const W=68,H=40,k=new Kit(W,H),c=k.c;
  const marble={base:'#555d66',secondary:'#68717a',line:'#8a8062',accent:'#c8a860',emissive:'#ffe8a8',outline:'#222830'};
  const axisP={base:'#3a4452',secondary:'#4a5666',line:'#7a7a62',accent:'#d8b868',emissive:'#fff0b8',outline:'#161c24'};
  const edge={base:'#2c3440',secondary:'#3a4452',line:'#8a7a4a',accent:'#f0c050',emissive:'#fff0a0',outline:'#12161c'};
  const lounge={base:'#334452',secondary:'#415464',line:'#5a7488',accent:'#8cb4c8',emissive:'#c8ecf8',outline:'#141e26'};
  const freight={base:'#3a3632',secondary:'#4a4640',line:'#6c6252',accent:'#d89a40',emissive:'#ffc878',outline:'#1a1816'};
  const arrive={base:'#46505a',secondary:'#58646e',line:'#7c8890',accent:'#aec0c8',emissive:'#e4f2f6',outline:'#1c222a'};
  const cageF={base:'#3c3624',secondary:'#52482e',line:'#a08840',accent:'#e8c860',emissive:'#fff2b0',outline:'#1a160c'};
  const cabin={base:'#241e14',secondary:'#34301c',line:'#c8a850',accent:'#ffe08a',emissive:'#fffbd0',outline:'#100c06'};
  const wallP={base:'#2a323f',secondary:'#394352',line:'#6a6a58',accent:'#a89860',emissive:'#d8c888',outline:'#10141b'};
  const tether={base:'#6a5a2a',secondary:'#a08838',line:'#ffe08a',accent:'#fff2b8',emissive:'#ffffff',outline:'#2a200a'};
  const brass={metal:'#7a6a40',secondary:'#9a8650',panel:'#c0aa66',light:'#ffe8a0',warning:'#e8b850',emissive:'#fff4c8',outline:'#2a2210'};
  const slate={metal:'#4a5666',secondary:'#3a4452',panel:'#6a7a8c',light:'#c8e8f8',warning:'#e0a850',emissive:'#e8f8ff',outline:'#141a22'};
  const gold={metal:'#8a7430',secondary:'#a89040',panel:'#d8c068',light:'#fff0a8',warning:'#ffd860',emissive:'#fffbd8',outline:'#2a2408'};
  k.fl('hall','sterile-seam',marble).fl('axis','orbital-platform',axisP).fl('edge','hangar-guideline',edge).fl('lounge','pressure-deck',lounge).fl('freight','cargo-rail',freight).fl('arrive','spaceship-panel',arrive)
   .fl('cage','docking-ring',cageF).fl('cabin','glass-deck',cabin).fl('pad','docking-ring',{...arrive,accent:'#7ccac0',line:'#5a9a94'});
  k.wl('void','void-frame',voidPalette).wl('hull','bulkhead-panel',wallP).wl('rib','hangar-rib',wallP).wl('column','hull-brace',wallP).wl('cageWall','airlock-wall',{...wallP,line:'#a89040',accent:'#e0c060'}).wl('tether','reactor-field',tether).wl('window','observation-window',{...wallP,base:'#080e18',line:'#8a8a60',emissive:'#c8c088'});
  k.ob('bench','bench',slate).ob('shelter','bus-shelter',slate).ob('kiosk','street-kiosk',brass).ob('vend','vending-machine',slate).ob('planter','hydroponic-planter',{...slate,panel:'#6aa060',light:'#c8f29a'}).ob('desk','office-desk',brass).ob('locker','locker-bank',slate)
   .ob('crate','cargo-container',{...gold,metal:'#6a4a28',panel:'#a87238'}).ob('crateB','cargo-container',slate).ob('conveyor','conveyor-machine',slate).ob('crane','crane-base',gold).ob('pallet','pallet-stack',slate).ob('emitter','forcefield-emitter',gold)
   .ob('frame','airlock-frame',gold).ob('obelisk','hologram-obelisk',gold).ob('data','data-pillar',gold).ob('console','navigation-console',brass).ob('o2','life-support-unit',slate).ob('rack','server-rack',slate);
  k.de('screen','holo-screen',brass).de('guide','floor-guidance',gold).de('gravity','gravity-arrows',gold).de('label','cargo-label',gold).de('stripe','warning-stripe',gold).de('airmark','airlock-marking',gold).de('tool','tool-case',slate).de('monitor','monitor-screen',slate).de('lights','control-lights',brass).de('planterbox','planter-box',slate).de('sign','road-sign',gold).de('poster','poster',brass);
  c.fillAll('void');
  const hallShape=(x,y)=>x>=2&&x<=65&&y>=3&&y<=36&&Math.min(x-2,65-x)+Math.min(y-3,36-y)>=3;
  c.paint(hallShape,'hull');
  // Zones.
  c.rect(5,9,26,31,'arrive');c.rect(27,5,41,34,'hall');c.rect(42,16,56,24,'edge');c.rect(43,9,55,15,'lounge');c.rect(43,25,55,32,'freight');
  c.rect(4,18,26,22,'axis');c.rect(42,18,56,22,'axis');c.rect(27,18,41,22,'axis');
  // Freight sidings: three rails through the apron.
  // Cage hall and tether.
  c.rect(56,12,65,28,'hull');c.paint(discCells(61.5,20.5,7.4),'cage');c.paint(discCells(61.5,20.5,4.6),'cageWall');c.paint(discCells(61.5,20.5,3.7),'cabin');c.paint(discCells(61.5,20.5,1.9),'tether');
  c.rect(56,19,60,21,'cage');c.rect(56,18,57,22,'cage');c.rect(57,19,59,21,'cabin');c.rect(57,17,57,23,'cage');
  c.rect(56,18,56,22,'axis');
  // Passenger crossing through the colonnade, and the western pad.
  c.paint(discCells(8.5,20.5,3.4),'pad');
  const route=[[34,20],[59,20]];reserve(c,route);
  // Colonnade: wall pillars along both edges of the east axis, and along the west axis.
  for(const x of [44,48,52]){for(const y of [16,24])c.set(x,y,'column');}
  for(const x of [8,12,16,20,24]){for(const y of [16,24])c.set(x,y,'column');}
  // Hall: departure hologram, info shelters, benches; the crossing stays open.
  obj(c,'obelisk',34,7);obj(c,'data',31,7);obj(c,'data',37,7);obj(c,'shelter',29,10);obj(c,'shelter',39,10);obj(c,'kiosk',29,13);obj(c,'kiosk',38,13);
  for(const x of [29,32,36,39])obj(c,'bench',x,27);for(const x of [30,34,38])obj(c,'bench',x,31);obj(c,'vend',28,30);obj(c,'vend',40,30);obj(c,'planter',29,24);obj(c,'planter',39,24);
  lineDeco(c,'screen',[[33,8],[35,8]]);lineDeco(c,'gravity',[[38,20],[40,20]]);lineDeco(c,'guide',[[30,20],[32,20]]);lineDeco(c,'planterbox',[[28,24],[40,24]]);
  // East axis: passenger lounge to the north, freight apron to the south, both open to the spine.
  for(const [x,y] of [[44,10],[47,10],[50,10],[53,10],[44,13],[50,13]])obj(c,'bench',x,y);obj(c,'vend',54,12);obj(c,'planter',46,12);obj(c,'planter',52,12);obj(c,'shelter',54,9);
  lineDeco(c,'screen',[[45,10],[48,10],[51,10]]);lineDeco(c,'airmark',[[43,17],[55,17]]);
  for(const [x,y] of [[44,27],[44,29],[48,27],[52,29],[53,27]])obj(c,x%2?'crateB':'crate',x,y);obj(c,'conveyor',46,31);obj(c,'crane',50,30);obj(c,'pallet',54,31);obj(c,'locker',43,31);
  lineDeco(c,'label',[[45,28],[49,28],[54,28]]);lineDeco(c,'stripe',[[43,26],[52,26]]);lineDeco(c,'tool',[[47,30]]);lineDeco(c,'airmark',[[43,23],[55,23]]);
  // Cage doors and the glowing tether.
  obj(c,'frame',54,13);obj(c,'frame',54,26);
  // West: arrival hall, a ticket gate line, desks and waiting benches.
  for(const y of [10,12,14])obj(c,'emitter',14,y);for(const y of [26,28,30])obj(c,'emitter',14,y);
  for(const [x,y] of [[10,11],[10,13],[10,27],[10,29],[20,11],[20,13],[20,27],[20,29]])obj(c,'bench',x,y);
  obj(c,'desk',17,10);obj(c,'desk',17,12);obj(c,'desk',17,28);obj(c,'desk',17,30);obj(c,'kiosk',23,10);obj(c,'kiosk',23,28);obj(c,'locker',6,12);obj(c,'locker',6,27);obj(c,'planter',25,16);obj(c,'planter',25,24);obj(c,'vend',6,16);obj(c,'vend',6,24);
  obj(c,'o2',24,12);obj(c,'o2',24,30);lineDeco(c,'monitor',[[16,10],[16,12],[16,28],[16,30]]);lineDeco(c,'poster',[[7,11],[7,29]]);lineDeco(c,'gravity',[[22,20],[18,20],[10,20]]);lineDeco(c,'airmark',[[5,18],[5,22]]);
  return finish(c,7,{structure:['Axis','Symmetry','Reveal'],density:'Medium',landmark:'長い乗降軸の先の軌道昇降ケージ',type:'elevator-terminal',secondary:{name:'中央コンコース(出発ホログラム)',at:[34,12]},access:[59,20],exit:[7,20],route,quiet:[48,13],activity:[34,26],
    fiction:'東西に延びる乗降軸の東端に、天へ伸びる昇降ケージ。中央の大コンコース、北の待合、南の貨物側線、西の到着ホールが一本の軸でつながる。',firstView:'大コンコースの中心。金色の航路灯が東西へ延び、東の端に黄金色の光がにじむ。',sightline:'柱廊の列が東へ遠近を作り、その先にケージの金色の円と、天へ昇る光の柱。',movement:'乗降軸は幅5、柱廊の隙間から待合・貨物へ回り込める。ケージ入口は幅3。',decorLanguage:'出発ホログラム=コンコース、ベンチと自販機=待合、ラベルとコンテナ=貨物、改札のエミッタ=西の到着ホール。',hook:'遠くに光る昇降ケージへ、柱廊を抜けて歩く',difference:'唯一の「大きな駅」。横長の軸と柱廊で距離を、金と白の色で他のSF施設と区別する。',
    look:{theme:'core:scene-space-hologram',palette:{...marble,line:'#9a8250',accent:'#c8a860'},ambientColor:'#7a7a8a',ambientIntensity:.88,vignette:.18,intent:'白金の天井灯が軸に沿って等間隔の光だまりを作り、ケージだけが金色に燃える',
      lights:[...[8,16,24,30,36,42,48,53].map(x=>[x+.5,20.5,5.5,'#fff0c8',.2]),[61.5,20.5,15,'#ffd060',.52],[61.5,20.5,6,'#fffbe0',.5],[34.5,8,6,'#a8e8ff',.3],[48,12.5,7,'#8cc4e0',.2],[48,28,7,'#ffb860',.2]]},
    journey:'大コンコース(スポーン)→柱廊を東へ歩く→金色の光がケージの円に→ケージの扉を抜ける',
    shots:{representative:[50,20,0.85],secondary:[34,10,1],dense:[14,20,1]}});
}
function laboratory(){
  // Spawn (27,21) is in the human lab's east hall, one gallery wall away from the
  // alien chamber. The lab floor itself decays (clean -> damaged -> overgrown) toward the airlock.
  const W=54,H=42,k=new Kit(W,H),c=k.c,ACX=43.5,ACY=21.5;
  const labP={metal:'#7a8a92',secondary:'#8c9ca4',panel:'#a8bac0',light:'#d8f4ff',warning:'#e0a850',emissive:'#f0ffff',outline:'#2c3840'};
  const labWallP={metal:'#566872',secondary:'#6a7e88',panel:'#88a0ac',light:'#b8e4f0',warning:'#e0a850',emissive:'#e0faff',outline:'#222e36'};
  const decon={base:'#3a5a5a',secondary:'#4a7470',line:'#78b8a8',accent:'#c8f0e0',emissive:'#f0fff8',outline:'#142222'};
  const alienFloor={tissue:'#2c2038',membrane:'#4a3260',vein:'#b04888',fluid:'#38d8a0',eye:'#ffe080',bioluminescent:'#78ffc0',outline:'#0e0618'};
  const alienDeep={tissue:'#1c1228',membrane:'#341e48',vein:'#d85aa8',fluid:'#58f0b8',eye:'#fff090',bioluminescent:'#a0ffd8',outline:'#08040e'};
  const alienPale={tissue:'#4a3a58',membrane:'#6a5278',vein:'#c070a8',fluid:'#58e8b0',eye:'#ffe890',bioluminescent:'#98ffd0',outline:'#1a1024'};
  const alienWallP={tissue:'#241830',membrane:'#3c2850',vein:'#9c4078',fluid:'#30c890',eye:'#ffe080',bioluminescent:'#68e8b0',outline:'#0a0412'};
  const glass={metal:'#18303c',secondary:'#244a5c',panel:'#4a8aa4',light:'#a8e8ff',warning:'#e0a850',emissive:'#d8f8ff',outline:'#08141a'};
  const labGear={metal:'#8a9aa2',secondary:'#6a7a84',panel:'#b0c0c8',light:'#e8fbff',warning:'#e0a850',emissive:'#f4ffff',outline:'#2a343c'};
  const hazard={metal:'#6a6a50',secondary:'#8a8a50',panel:'#c8c060',light:'#fff080',warning:'#ffc040',emissive:'#fffbb0',outline:'#2a2a10'};
  const specimen={metal:'#3a5a50',secondary:'#4a8a70',panel:'#78d8a8',light:'#d0ffe8',warning:'#78d8a8',emissive:'#f0fff8',outline:'#10281c'};
  k.fl('labA','sterile-seam',labP).fl('labB','sterile-seam',labP,{state:'damaged'}).fl('labC','sterile-seam',labP,{state:'overgrown'}).fl('wet','laboratory-tile',labP).fl('vault','cryogenic-deck',{base:'#3a5666',secondary:'#4a6c7e',line:'#7aaac0',accent:'#b4e0f0',emissive:'#f0ffff',outline:'#1a2c36'}).fl('med','laboratory-tile',{...labP,secondary:'#98b4a8',panel:'#b8d4c8'}).fl('decon','decontamination-grid',labP).fl('deconA','airlock-threshold',{...decon,accent:'#ffc040',line:'#c8a040'})
   .fl('apron','biotech-membrane',alienPale).fl('veins','vein-network',alienFloor).fl('hive','alien-hive',alienFloor).fl('dais','bio-circuit',alienDeep).fl('glyph','symbol-field',{base:'#1c1228',secondary:'#2c1c40',line:'#58f0b8',accent:'#a0ffd8',emissive:'#e0fff0',outline:'#08040e'});
  k.wl('void','void-frame',voidPalette).wl('lab','laboratory-panel',labWallP).wl('labWallC','laboratory-panel',labWallP,{state:'overgrown'}).wl('cont','containment-wall',labWallP).wl('glass','observation-window',glass)
   .wl('bio','biotech-wall',alienWallP).wl('chitin','chitin-wall',alienWallP).wl('vein','vein-wall',alienWallP);
  k.ob('bench','lab-bench',labGear).ob('hood','fume-hood',labGear).ob('tank','specimen-tank',specimen).ob('cabinet','chemical-cabinet',labGear).ob('centrifuge','centrifuge',labGear).ob('scanner','scanner',labGear).ob('bed','medical-bed',labGear)
   .ob('cryo','cryo-pod',labGear).ob('pod','containment-pod',hazard).ob('rack','server-rack',labGear).ob('frame','airlock-frame',hazard).ob('locker','cleanroom-locker',labGear).ob('bench2','bench',labGear)
   .ob('synapse','synapse-node',alienDeep).ob('eye','eye-stalk-cluster',alienFloor).ob('spore','spore-tower',alienFloor).ob('veincol','vein-column',alienFloor).ob('hivenest','hive-nest',alienFloor).ob('egg','alien-egg-cluster',alienPale)
   .ob('tentacle','tentacle-root',alienFloor).ob('vat','parasite-vat',alienPale).ob('gate','living-gate',alienDeep).ob('chitinspire','chitin-spire',alienFloor).ob('organic','organic-console',alienPale);
  k.de('sheet','data-sheet',labGear).de('micro','microscope',labGear).de('vials','sample-vials',labGear).de('tubes','test-tube-rack',labGear).de('label','specimen-label',labGear).de('monitor','monitor-screen',labGear).de('biohaz','biohazard-marking',hazard)
   .de('mist','decon-mist',labGear).de('scan','scan-marker',hazard).de('beacon','warning-beacon',hazard).de('cable','floor-cable',labGear).de('glyphD','alien-glyph',alienDeep).de('nodule','bioluminescent-nodule',alienDeep).de('egg','small-egg',alienPale).de('slime','slime-patch',alienFloor)
   .de('spores','spore-cloud',alienPale).de('tendril','vein-tendril',alienFloor).de('living','living-cable',alienFloor).de('chitinShard','chitin-shards',alienFloor).de('tissue','tissue-scar',alienFloor).de('pollen','pollen-sac',alienPale).de('eyegrowth','eye-growth',alienFloor);
  c.fillAll('void');
  // Human laboratory: a rational grid of rooms around an open hall, decaying toward the gallery.
  c.rect(3,4,30,38,'lab');c.rect(4,5,29,37,'labA');c.rect(22,5,29,37,'labB');c.rect(26,5,29,37,'labC');c.rect(26,4,30,4,'labWallC');c.rect(26,38,30,38,'labWallC');
  c.room(4,5,21,12,'vault','lab');c.rect(11,12,13,12,'vault');
  c.room(4,14,14,28,'wet','lab');c.rect(14,19,14,23,'wet');
  c.room(4,30,21,37,'med','lab');c.rect(11,30,13,30,'med');
  c.rect(30,5,30,37,'cont');c.rect(30,8,30,17,'glass');c.rect(30,25,30,34,'glass');
  // Alien chamber: an organic ellipse, three wall materials.
  c.paint((x,y)=>(((x+.5-42)/12.2)**2+((y+.5-21)/16.4)**2)<=1,(x,y)=>((x*7+y*13)%3===0?'chitin':(x*5+y*11)%3===0?'vein':'bio'));
  c.ellipse(42,21,10.8,15.2,'veins');
  c.paint((x,y)=>dist(x,y,ACX,ACY)<=9.5,'hive');c.paint((x,y)=>dist(x,y,ACX,ACY)<=4.6,'dais');
  c.paint((x,y)=>x>=31&&x<=36&&((x+.5-42)/10.8)**2+((y+.5-21)/15.2)**2<=1,'apron');
  c.paint(ringCells(ACX,ACY,2.4,3.4),'glyph');
  // Airlock: a five-wide decontamination corridor through both walls.
  c.rect(30,18,32,18,'cont');c.rect(30,24,32,24,'cont');c.rect(30,19,31,23,'decon');c.rect(32,19,32,23,'apron');c.rect(30,19,30,23,'deconA');
  const route=[[27,21],[39,21]];reserve(c,route);
  // Human side. Vault: specimen tanks. Wet lab: benches. Medical bay: beds. Hall: lockers, benches and the observation glass.
  for(const x of [6,8,10,12,14,16,18,20-0])obj(c,'tank',x,7);obj(c,'cabinet',6,10);obj(c,'cabinet',8,10);obj(c,'cryo',18,10);obj(c,'cryo',20,10);lineDeco(c,'label',[[6,8],[10,8],[14,8],[18,8]]);lineDeco(c,'vials',[[12,10],[14,10]]);
  for(const [x,y] of [[6,16],[9,16],[12,16],[6,26],[9,26],[12,26]]){obj(c,'bench',x,y);deco(c,x%2?'sheet':'monitor',x,y+1);}
  obj(c,'hood',5,20);obj(c,'hood',5,21);obj(c,'centrifuge',7,24);obj(c,'centrifuge',10,24);lineDeco(c,'micro',[[7,17],[10,17]]);lineDeco(c,'tubes',[[10,27],[13,27]]);lineDeco(c,'cable',[[8,22],[11,22]]);
  for(const x of [6,9,12,15,18])obj(c,'bed',x,33);obj(c,'locker',5,36);obj(c,'locker',6,36);obj(c,'rack',19,36);obj(c,'scanner',8,31);obj(c,'scanner',16,31);lineDeco(c,'monitor',[[7,34],[13,34],[19,34]]);lineDeco(c,'cable',[[10,35],[17,35]]);
  for(const x of [16,18,20,22])obj(c,'locker',x,14);obj(c,'rack',16,28);obj(c,'rack',19,28);lineDeco(c,'sheet',[[17,16],[21,16]]);lineDeco(c,'beacon',[[16,15]]);
  for(const [x,y] of [[27,10],[27,13],[27,29],[27,32]])obj(c,'bench2',x,y);obj(c,'scanner',28,15);obj(c,'scanner',28,27);lineDeco(c,'scan',[[28,12],[28,30]]);
  for(const [x,y] of [[20,17],[20,25]])obj(c,'bench',x,y);lineDeco(c,'monitor',[[21,17],[21,25]]);
  obj(c,'frame',27,17);obj(c,'frame',27,25);lineDeco(c,'biohaz',[[29,19],[29,23]]);lineDeco(c,'beacon',[[27,20],[27,22]]);lineDeco(c,'mist',[[30,21],[31,20]]);
  // Alien side: the specimen, its guard of spires, nests and the grown-over human instruments.
  obj(c,'synapse',43,21);obj(c,'eye',39,17);obj(c,'eye',39,25);
  for(const [x,y] of [[47,17],[47,25],[43,15],[43,27]])obj(c,'spore',x,y);
  for(const [x,y] of [[40,11],[46,11],[40,31],[46,31]])obj(c,'veincol',x,y);
  obj(c,'hivenest',49,13);obj(c,'hivenest',49,29);obj(c,'egg',36,10);obj(c,'egg',36,32);obj(c,'egg',37,11);obj(c,'tentacle',48,21);obj(c,'chitinspire',34,13);obj(c,'chitinspire',34,29);obj(c,'gate',50,19);
  obj(c,'vat',35,17);obj(c,'vat',35,25);obj(c,'pod',34,15);obj(c,'pod',34,27);obj(c,'organic',41,19);
  lineDeco(c,'glyphD',[[41,21],[45,21],[43,19],[43,23]]);sprinkle(c,'nodule',[[38,13],[45,14],[38,29],[46,28],[41,12],[47,22],[37,21]]);sprinkle(c,'egg',[[35,12],[37,30],[36,31]]);sprinkle(c,'slime',[[34,20],[34,22],[38,24],[40,16],[44,26]]);
  sprinkle(c,'tendril',[[33,19],[33,23],[36,16],[36,26],[39,14],[39,28]]);sprinkle(c,'living',[[36,19],[36,23],[38,20],[38,22]]);sprinkle(c,'spores',[[44,12],[44,30],[48,24],[48,17]]);sprinkle(c,'tissue',[[35,21],[37,18],[37,24]]);
  return finish(c,8,{structure:['Layered','Reveal'],density:'Dense',landmark:'隔離室の異星シナプス標本',type:'alien-containment',secondary:{name:'ガラス越しの観察廊',at:[27,12]},access:[39,21],exit:[7,21],route,quiet:[10,35],activity:[20,21],
    fiction:'整然とした人間の研究室の東端、防疫ガラスの向こうに、人類が理解できない生体技術の部屋がある。標本の中心「シナプス」に近づくほど、研究室の床さえ傷み、蝕まれていく。',firstView:'白く冷たい研究室の東の広間。ガラスの向こうに、紫と緑の脈打つ異星の部屋の西端。',sightline:'観察廊のガラス越しに異星の部屋が見え、除染通路を抜けると中央の標本が脈打つ。',movement:'研究室の主幹は幅5、除染通路は幅5。異星側は円形の広間で、標本を回り込める。',decorLanguage:'人間側=ラベル・画面・試験管(整然)、境界=生物災害標識と警告灯、異星側=卵・脈・胞子・粘液(有機)。',hook:'白い研究室から、侵蝕された床を踏んで異星の標本へ',difference:'唯一の「人類の理性と異星の生体技術」の対比。床の状態遷移で、近づくほど雰囲気が変わる。',
    look:{theme:'core:scene-laboratory-facility',palette:{base:'#566872',secondary:'#6a7e88',line:'#7ec0c8',accent:'#a8e0e8',emissive:'#e0faff',outline:'#222e36'},ambientColor:'#7a9a9a',ambientIntensity:.94,vignette:.18,intent:'研究室の白青い蛍光灯から、異星の部屋の紫と緑の生体光へ移る',
      lights:[[14,21,13,'#e0f4ff',.24],[ACX,ACY,13,'#80ffc0',.4],[ACX,ACY,5.5,'#e8a0ff',.3],[34,21.5,7,'#a0ffd0',.25],[26.5,21.5,5,'#ffc040',.22,{flicker:.1}]]},
    journey:'研究室の広間(スポーン)→傷んでいく床→除染通路→異星の広間→標本を回り込む',
    shots:{representative:[39,21,0.85],secondary:[27,12,1],dense:[10,16,1]}});
}
function warp(){
  // Spawn is the centre cell (44,26): mid-way down a sealed calibration corridor.
  // The staging bay is behind the player; the isolation chamber and its gate
  // announce themselves ahead only as a violet glow and an amber threshold.
  const W=88,H=52,CX=68,CY=26,cx=CX+.5,cy=CY+.5;
  const k=new Kit(W,H),c=k.c;
  const ward={base:'#1d1f31',secondary:'#292c44',line:'#3c4062',accent:'#5a579e',emissive:'#9d92e6',outline:'#0a0b17'};
  const bay={base:'#2a2c3e',secondary:'#363950',line:'#4c5070',accent:'#6e6bb0',emissive:'#b9b0f2',outline:'#121322'};
  const phase={base:'#0e0d26',secondary:'#161540',line:'#34307f',accent:'#6a5cd0',emissive:'#c9bdff',outline:'#06061a'};
  const lane={base:'#1a1850',secondary:'#27237a',line:'#5a4fd0',accent:'#a590ff',emissive:'#ece4ff',outline:'#0a0a30'};
  const ring={base:'#6a56e8',secondary:'#8f7bff',line:'#d4c8ff',accent:'#f2eaff',emissive:'#ffffff',outline:'#2a1c90'};
  const horizon={base:'#04020c',secondary:'#0a0620',line:'#3a26a0',accent:'#6a4ce8',emissive:'#9a80ff',outline:'#02010a'};
  const barrier={base:'#241c66',secondary:'#3a2c9a',line:'#7a64f0',accent:'#b8a6ff',emissive:'#e6deff',outline:'#0c0838'};
  const hazard={base:'#2d2832',secondary:'#403840',line:'#7a6440',accent:'#e0a840',emissive:'#ffd98a',outline:'#100c12'};
  k.fl('bay','pressure-deck',bay).fl('corr','maintenance-hatch',ward).fl('thresh','airlock-threshold',hazard).fl('bridge','hangar-guideline',ward)
   .fl('plat','phase-grid',phase).fl('orbit','prism-channel',lane).fl('conduit','plasma-conduit',lane);
  k.wl('void','void-frame',voidPalette).wl('hull','pressure-bulkhead',ward).wl('window','observation-window',{...ward,line:'#6a64b8',emissive:'#8f86e0',base:'#0a0b22'})
   .wl('barrier','forcefield',barrier).wl('gateRing','singularity-frame',ring).wl('gateSurf','quantum-curtain',horizon);
  k.ob('controller','prism-pillar',ring).ob('frame','airlock-frame',hazard).ob('console','navigation-console',bay).ob('bulk','bulkhead-console',bay)
   .ob('table','holo-table',lane).ob('rack','server-rack',bay).ob('crate','cargo-container',hazard).ob('o2','life-support-unit',bay);
  k.de('wire','wireframe-shape',lane).de('screen','holo-screen',lane).de('starmap','star-map',lane).de('stripe','warning-stripe',hazard).de('holowarn','warning-hologram',hazard)
   .de('pixels','portal-pixels',ring).de('pulse','node-pulse',lane).de('label','cargo-label',hazard).de('lights','control-lights',bay).de('tool','tool-case',hazard).de('airmark','airlock-marking',hazard);
  c.fillAll('void');
  // Chamber: barrier ring, black void, one circular platform. Painted before the corridor cuts through.
  c.paint(ringCells(cx,cy,16,17.6),'barrier');
  c.paint(discCells(cx,cy,9.2),'plat');
  c.paint(ringCells(cx,cy,4.5,6.5),'orbit');
  const angles=[30,90,150,210,270,330],controllers=angles.map(a=>polar(cx,cy,7.6,a));
  for(const a of angles) for(let r=4.5;r<=7.6;r+=.4){const [x,y]=polar(cx,cy,r,a);c.set(x,y,'conduit');}
  c.paint(discCells(cx,cy,4.5),'gateRing');c.paint(discCells(cx,cy,3.2),'gateSurf');
  // Staging bay, sealed corridor and threshold.
  c.room(4,14,31,38,'bay','hull');c.rect(8,14,27,14,'window');
  c.rect(31,23,53,29,'hull');c.rect(31,24,53,28,'corr');
  c.rect(48,24,52,28,'thresh');c.rect(52,24,59,28,'bridge');
  c.rect(49,22,50,23,'corr');c.rect(49,29,50,30,'corr');
  const route=[[44,26],[62,26]];reserve(c,route);
  for(const [x,y] of controllers)obj(c,'controller',x,y);
  obj(c,'frame',49,22);obj(c,'frame',49,29);
  // Calibration corridor: consoles in wall alcoves tell the player what this passage is for.
  for(const x of [35,39,43]){c.rect(x,22,x+1,23,'corr');obj(c,'console',x,22);deco(c,'screen',x+1,22);}
  for(const x of [37,41]){c.rect(x,29,x+1,30,'corr');obj(c,'bulk',x,30);deco(c,'lights',x+1,30);}
  lineDeco(c,'stripe',[[49,24],[49,28],[51,24],[51,28]]);
  // Staging bay: the control station that tracks the gate, racks, arrived cargo and life support.
  obj(c,'table',17,26);lineDeco(c,'wire',[[16,26],[18,26]]);for(const [x,y] of [[14,24],[20,24],[14,28],[20,28]])obj(c,'console',x,y);lineDeco(c,'screen',[[15,24],[19,24],[15,28],[19,28]]);
  for(const y of [16,19,22,31,34])obj(c,'rack',6,y);lineDeco(c,'lights',[[8,16],[8,19],[8,22],[8,31],[8,34]]);
  for(const [x,y] of [[24,30],[26,30],[24,33],[27,33]])obj(c,'crate',x,y);lineDeco(c,'label',[[25,31],[26,34]]);obj(c,'o2',28,16);obj(c,'o2',28,36);lineDeco(c,'stripe',[[24,28],[27,28]]);lineDeco(c,'tool',[[23,32]]);lineDeco(c,'airmark',[[29,25],[29,27]]);
  return finish(c,9,{structure:['Ring','Symmetry','Reveal'],density:'Sparse',landmark:'六基の制御器に囲まれたワープゲート',type:'pylon-gate',secondary:{name:'ゲート制御卓',at:[17,30]},access:[62,26],exit:[9,26],route,quiet:[10,34],activity:[25,26],
    fiction:'封鎖された較正通路の先、真空の隔離室に円形の足場が浮かび、その中心に光の円環——ワープゲートが立つ。',firstView:'密閉された較正通路の途中。背後は整備区画、前方の遮断枠の向こうから紫の光が染み出す。',sightline:'通路→遮断枠→黒い真空の上の橋→六基の制御器と円環ゲート。',movement:'通路と橋は5セル幅。足場は円形で、ゲートの周囲を回り込める。',decorLanguage:'装飾は機能に限定: 警告は遮断枠、画面は制御卓、粒子はゲート縁。',hook:'較正通路の先、真空に浮かぶ円環ゲート',difference:'パック唯一の紫の隔離空間。通路で光だけを予告し、橋で景観が一変する。',
    look:{theme:'core:scene-cosmic-void',palette:{...ward,line:'#4a4690',accent:'#8c7af0'},ambientColor:'#4b4584',ambientIntensity:.8,vignette:.24,intent:'紫白のゲート光が隔離室から通路へ漏れ、足場の中心で最大になる',
      lights:[[cx,cy,16,'#8a62ff',.6],[cx,cy,8.5,'#efe6ff',.55],...controllers.map(([x,y])=>[x+.5,y+.5,3.4,'#b79cff',.42]),[51,26.5,6,'#ffcf7a',.4],[40,26.5,9,'#6f6ad2',.2],[17,26,11,'#9aa0ff',.22]]},
    journey:'較正通路(スポーン)→遮断枠→真空上の橋→足場→ゲート正面→円環を回り込む',
    shots:{representative:[62,26,0.8],secondary:[17,23,1],dense:[68,33,1]}});
}
function derelict(){
  // Spawn (31,20) stands on the south lip of the hull breach, the one place where
  // the ship's main spine has no north wall. Emergency arrows lead toward the lifeboat bay in the
  // west; the player walks against them, along the breach's east lip, to the dead reactor.
  const W=62,H=40,k=new Kit(W,H),c=k.c;
  const deckD={base:'#30343e',secondary:'#3a404c',line:'#505866',accent:'#a06a3c',emissive:'#d8944c',outline:'#12141a'};
  const spineP={base:'#363b46',secondary:'#414855',line:'#5a6372',accent:'#c8803a',emissive:'#ffb860',outline:'#12141a'};
  const rimP={base:'#3e332c',secondary:'#4c3e34',line:'#7a5c44',accent:'#c06c34',emissive:'#f09848',outline:'#18120e'};
  const quarters={base:'#383646',secondary:'#444258',line:'#5e5c76',accent:'#9a7a5e',emissive:'#d8b080',outline:'#14121c'};
  const bayP={base:'#26322e',secondary:'#324640',line:'#48705c',accent:'#58c880',emissive:'#a0ffb8',outline:'#0e1612'};
  const cargoP={base:'#38342c',secondary:'#463f34',line:'#6a604c',accent:'#b88442',emissive:'#f0b868',outline:'#16140e'};
  const reactorP={metal:'#2a2624',secondary:'#352f2b',panel:'#46392f',light:'#a8683a',warning:'#c88444',emissive:'#e8a468',outline:'#120e0c'};
  const escape={base:'#1a1814',secondary:'#26211a',line:'#7a5020',accent:'#e0902c',emissive:'#ffc060',outline:'#0c0a08'};
  const hullP={base:'#46526a',secondary:'#566480',line:'#7a8aa8',accent:'#9a8a6a',emissive:'#c8b48a',outline:'#0e1218'};
  const torn={base:'#2a2020',secondary:'#382a28',line:'#5a3c34',accent:'#8a5038',emissive:'#b86840',outline:'#120c0c'};
  const wreck={metal:'#6a6a74',secondary:'#807c84',panel:'#9a949a',light:'#e8a860',warning:'#e08840',emissive:'#ffc888',outline:'#1c1c22'};
  const dead={metal:'#5a4e44',secondary:'#6e5e50',panel:'#8a7462',light:'#d87a38',warning:'#e89040',emissive:'#ffb870',outline:'#1c1410'};
  const pods={metal:'#6a7684',secondary:'#808e9e',panel:'#9aaaba',light:'#b8e0f8',warning:'#e08840',emissive:'#e0f4ff',outline:'#1a2028'};
  const green={metal:'#4a6a58',secondary:'#5c8468',panel:'#78a884',light:'#a8ffbc',warning:'#68d888',emissive:'#e0ffe8',outline:'#10201a'};
  k.fl('spine','spaceship-panel',spineP).fl('rim','scrap-composite',rimP,{state:'corroded'}).fl('quarters','pressure-deck',quarters).fl('bay','hangar-guideline',bayP).fl('cargo','scrap-composite',cargoP,{state:'damaged'}).fl('reactorF','reactor-deck',reactorP,{state:'corroded'})
   .fl('escape','escape-route',escape).fl('lip','spaceship-panel',deckD).fl('burnt','scrap-composite',rimP,{state:'damaged'});
  k.wl('void','void-frame',voidPalette).wl('hull','bulkhead-panel',hullP).wl('torn','shattered-wall',torn).wl('scrapW','scrap-composite-wall',{...wreck,metal:'#3a3a40'},{state:'corroded'});
  k.ob('pod','stasis-pod',pods,{state:'damaged'}).ob('cryo','cryo-pod',pods,{state:'damaged'}).ob('crate','cargo-container',wreck).ob('crateD','cargo-container',wreck,{state:'damaged'}).ob('heap','scrap-heap',wreck).ob('wreck','vehicle-wreck',wreck).ob('barricade','scrap-barricade',wreck)
   .ob('dead','reactor-core',dead,{state:'corroded'}).ob('gen','generator',dead,{state:'damaged'}).ob('pipe','pipe-junction',dead,{state:'corroded'}).ob('tank','storage-tank',dead,{state:'corroded'}).ob('valve','valve-station',dead,{state:'corroded'}).ob('turbine','turbine',dead,{state:'damaged'})
   .ob('cradle','drone-dock',green,{state:'damaged'}).ob('frame','airlock-frame',green,{state:'damaged'}).ob('rack','server-rack',pods,{state:'damaged'}).ob('o2','life-support-unit',pods,{state:'damaged'}).ob('drum','fuel-drum-stack',wreck).ob('pallet','pallet-stack',wreck)
   .ob('console','bulkhead-console',pods,{state:'damaged'}).ob('bed','medical-bed',pods,{state:'damaged'}).ob('locker','cleanroom-locker',pods,{state:'damaged'});
  k.de('shards','glass-shards',pods).de('rust','rust-patch',wreck).de('cable','loose-cable',wreck).de('scrap','scrap-parts',wreck).de('escape','escape-marker',{...escape,emissive:'#ffc060'}).de('beacon','warning-beacon',{...escape,emissive:'#ff8a3a'}).de('oil','oil-stain',wreck).de('ash','ash-pile',dead).de('ember','ember-fissure',dead)
   .de('steam','steam-vent',pods).de('hazard','hazard-symbol',wreck).de('stripe','warning-stripe',wreck).de('o2can','oxygen-canister',green).de('blanket','blanket',{...wreck,metal:'#5a4a4a'}).de('spill','chemical-spill',dead).de('bone','cable-bundle',wreck).de('data','data-sheet',pods).de('plasma','fluid-stain',torn).de('guide','floor-guidance',{...green,accent:'#58b878'});
  c.fillAll('void');
  const hullShape=(x,y)=>x>=2&&x<=59&&y>=3&&y<=37&&Math.min(x-2,59-x)+Math.min(y-3,37-y)>=3;
  c.paint(hullShape,'hull');
  // The breach: a jagged bite out of the hull, bounded by its own ragged noise.
  c.paint((x,y)=>{const n=c.noise(x,y,3.5,2);const rx=9+(n-.5)*4.5,ry=7.5+(n-.5)*3.5;return ((x+.5-29.5)/rx)**2+((y+.5-10.5)/ry)**2<=1;},'void');
  // Carved passages: the main spine, the breach's east lip and four compartments.
  c.rect(3,19,58,23,'spine');c.rect(39,9,42,18,'lip');
  c.room(4,6,18,18,'quarters','hull');c.rect(10,18,12,18,'spine');
  c.room(4,26,30,35,'bay','hull');c.rect(13,24,16,26,'spine');
  c.room(33,26,57,35,'cargo','hull');c.rect(43,24,46,26,'spine');
  c.room(43,4,57,17,'reactorF','hull');c.rect(43,8,43,12,'reactorF');
  // Torn plating: every floor cell touching the void is scorched.
  c.paint((x,y)=>{if(!c.isFloorAt(x,y))return false;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(c.get(x+dx,y+dy)===c.tok('void')&&Math.hypot(dx,dy)<=2)return true;return false;},'rim');
  // The breach's jagged plating: void cells that border intact hull become torn metal.
  c.paint((x,y)=>{if(c.get(x,y)!==c.tok('void'))return false;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(c.get(x+dx,y+dy)===c.tok('hull'))return true;return false;},'torn');
  const route=[[31,20],[40,20],[40,10],[47,10]];reserve(c,route);
  // Evacuation guidance lights the way west, away from the reactor.
  c.rect(5,21,24,21,'escape');c.rect(14,22,15,25,'escape');c.rect(24,21,30,21,'escape');
  // Dead reactor and the room around it.
  obj(c,'dead',51,5);obj(c,'gen',46,6);obj(c,'gen',55,6);obj(c,'pipe',48,15);obj(c,'pipe',54,15);obj(c,'tank',55,13);obj(c,'tank',56,10);obj(c,'valve',46,13);obj(c,'turbine',52,13);obj(c,'rack',45,5);
  lineDeco(c,'ash',[[50,10],[52,11],[47,8]]);lineDeco(c,'ember',[[51,11],[49,11]]);lineDeco(c,'spill',[[48,12],[50,13]]);lineDeco(c,'beacon',[[47,7],[56,8]]);lineDeco(c,'steam',[[46,10],[54,11]]);lineDeco(c,'hazard',[[45,12],[56,12]]);sprinkle(c,'rust',[[45,15],[56,16],[49,7]]);
  // Crew quarters: split pods, glass on the floor, blankets left in the rush.
  for(const x of [6,9,15])obj(c,'pod',x,8);for(const x of [6,12,15])obj(c,'cryo',x,12);obj(c,'pod',9,12);obj(c,'bed',6,16);obj(c,'bed',16,16);obj(c,'locker',13,8);
  lineDeco(c,'shards',[[6,9],[9,9],[15,9],[6,13],[12,13],[15,13],[9,13]]);lineDeco(c,'blanket',[[7,16],[17,16],[10,14]]);lineDeco(c,'cable',[[11,7],[12,10],[8,14]]);lineDeco(c,'data',[[13,13]]);
  // Lifeboat bay: empty cradles, an open hatch and the one lit exit.
  for(const x of [6,10,20,24])obj(c,'cradle',x,29);obj(c,'cradle',8,33);obj(c,'cradle',22,33);obj(c,'frame',27,27);obj(c,'console',17,28);obj(c,'o2',5,31);
  lineDeco(c,'escape',[[7,27],[12,27],[19,27],[25,31],[9,31]]);lineDeco(c,'o2can',[[6,32],[11,34]]);lineDeco(c,'guide',[[15,29],[18,29]]);lineDeco(c,'scrap',[[13,31],[19,32]]);
  // Cargo hold: spilled containers, a crushed vehicle and stains.
  for(const [x,y] of [[35,28],[38,30],[41,28],[36,33],[48,29],[52,32],[55,28]])obj(c,x%2?'crateD':'crate',x,y);obj(c,'wreck',45,31);obj(c,'drum',50,28);obj(c,'drum',51,28);obj(c,'pallet',42,34);
  lineDeco(c,'rust',[[36,29],[49,30],[53,33]]);lineDeco(c,'oil',[[44,29],[47,33],[40,32]]);lineDeco(c,'scrap',[[43,33],[54,34],[37,34]]);lineDeco(c,'stripe',[[34,27],[56,27]]);
  // The lip: wreckage along the torn edge, and arrows that point the other way.
  obj(c,'wreck',24,20);obj(c,'barricade',27,19);obj(c,'heap',34,23);obj(c,'heap',37,23);obj(c,'heap',45,19);obj(c,'heap',50,20);obj(c,'crateD',54,22);obj(c,'heap',22,22);obj(c,'heap',8,19);
  sprinkle(c,'cable',[[28,19],[33,19],[36,19],[39,19]]);sprinkle(c,'shards',[[29,20],[32,19],[41,19]]);sprinkle(c,'scrap',[[35,22],[46,22],[30,23]]);sprinkle(c,'plasma',[[33,20],[38,21]]);
  for(const x of [29,35,43,52])sprinkle(c,'escape',[[x,22]]);
  return finish(c,10,{structure:['Corridor','Fragmented','Reveal'],density:'Dense',landmark:'損壊した船殻の先の停止炉',type:'failed-reactor-breach',secondary:{name:'空の脱出艇ベイ',at:[10,31]},access:[47,10],exit:[10,22],route,quiet:[48,33],activity:[36,22],
    fiction:'船殻に巨大な欠損が口を開け、主通路は北の壁を失った。非常口の矢印は全て西の脱出艇ベイを指している。逆に東の停止炉へ歩くと、何が起きたかが少しずつ分かる。',firstView:'船殻が裂けた縁の上。北に黒い真空、足元には焦げた床と散乱した残骸、琥珀の非常灯の矢印が西を指す。',sightline:'欠損の縁に沿って東へ。壊れたポッドの部屋、空の脱出艇ベイ、貨物室が通路から覗き、北東で停止炉の赤い残り火。',movement:'主通路は幅5、東の縁沿いの迂回路は幅4。残骸は脇に寄せてあり、真空は不通セル。',decorLanguage:'焦げ(ash)=炉、ガラス片と毛布=ポッド、空の台座と緑の非常灯=脱出艇ベイ、錆と油=貨物、琥珀の矢印=避難動線。',hook:'皆が逃げた方向と逆へ、船殻の裂け目に沿って炉を見に行く',difference:'唯一の損壊と放棄の景観。稼働炉の01と対になる停止炉と、琥珀と錆の暗い色。',
    look:{theme:'core:scene-industrial-factory',palette:{...escape,line:'#5a4838',accent:'#a86030'},ambientColor:'#2c3240',ambientIntensity:.86,vignette:.22,intent:'電力の落ちた船内。生き残った琥珀の非常灯だけが点滅し、炉は赤い残り火、脱出艇ベイは緑の非常口灯',
      lights:[[8,21.5,7,'#ffb050',.38,{flicker:.12}],[22,21.5,7,'#ffb050',.36,{flicker:.1}],[34,21.5,8,'#ffb050',.4,{flicker:.14}],[46,21.5,7,'#ffb050',.36,{flicker:.1}],[40.5,13,6,'#ffb050',.34,{flicker:.12}],[52.5,7,11,'#ff7a3a',.42,{flicker:.1}],[17,30.5,9,'#58d878',.38],[10,10,7,'#a0c8ff',.3,{flicker:.15}],[45,30.5,7,'#ffb050',.3,{flicker:.1}],[29.5,12,12,'#7a8cc8',.16]]},
    journey:'欠損の縁(スポーン)→東へ→縁沿いの迂回路を北へ→停止炉の部屋',
    shots:{representative:[40,14,0.85],secondary:[10,31,1],dense:[10,10,1]}});
}
export const DESIGNS=[station,bridge,habitation,moon,mars,asteroid,elevator,laboratory,warp,derelict];
export function designAll(){return DESIGNS.map(fn=>fn());}
