// FM-20 only. Authored facility plans; no runtime code or shared painter edits.
import { CORE_VISUAL_LIBRARY as library } from '../../../src/core-visuals/catalog.js';
import { compileLayout, derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { findNearestFloor } from '../../../src/generator.js';

export const PACK = 'fixed-map-200-fm20';
export const BASELINE = '8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f';
export const ROOTS = {
  source: 'art/fixed-map-200/fm20-industrial-infrastructure',
  pack: `generated/fixed-map-200/${PACK}`,
  report: 'reports/fixed-map-200/fm20'
};

const STEEL = {base:'#26343d',secondary:'#435967',line:'#90abb2',accent:'#e9b648',emissive:'#f7df8f',outline:'#111c23',body:'#61747c',detail:'#b1c1c1',metal:'#859ba1',light:'#fff0c2',warning:'#f0b536',pipe:'#5e8592',surface:'#4e6570',trim:'#b6c7cd'};
const FLOOR = {'.':'hydraulic-plate', '=':'sterile-seam', ':':'turbine-grid', '+':'cable-tray', 'r':'cargo-rail', 's':'scrap-composite', 'c':'sterile-seam', 'd':'drainage-mesh'};
const WALL = {'#':'laboratory-panel', 'P':'utility-pipe-wall', 'T':'turbine-wall', 'H':'reactor-conduit', 'C':'containment-wall', 'R':'scrap-composite-wall'};
const OBJECT = {m:'machine-press',g:'generator',b:'boiler',t:'storage-tank',p:'pipe-junction',v:'conveyor-machine',u:'turbine',a:'valve-station',k:'cargo-crate',l:'pallet-stack',f:'safety-barricade',n:'crane-base',e:'clockwork-engine',h:'furnace',j:'scrap-heap',w:'vehicle-wreck',q:'brass-console',z:'steam-pump'};
const DECOR = {'!':'warning-stripe','?':'hazard-symbol',o:'oil-stain',r:'rust-patch',i:'rivet-line',p:'pipe-segment',v:'valve-wheel',g:'pressure-gauge',c:'cable-bundle',s:'small-gear',t:'steam-puff',h:'chain-hook',b:'blueprint',x:'scrap-parts',l:'cargo-label',m:'monitor-screen',a:'warning-beacon',d:'drain-grate'};

class Plan {
  constructor(number, name, width, height, intent) {
    this.number=number; this.id=`fm20-${String(number).padStart(2,'0')}`;
    this.name=name; this.width=width; this.height=height; this.intent=intent;
    this.terrain=Array.from({length:height},()=>Array(width).fill('#'));
    this.objects=Array.from({length:height},()=>Array(width).fill('.'));
    this.decorations=Array.from({length:height},()=>Array(width).fill('.'));
    this.occupied=new Set(); this.reserved=new Set(); this.lights=[];
    this.legend={floor:{},wall:{},object:{},decoration:{}};
    for(const [ch,name] of Object.entries(FLOOR)) this.legend.floor[ch]={asset:`core:floor-${name}`,appearance:{palette:{panel:'#394c58',metal:'#526873',secondary:'#40535e',warning:'#596a6d',light:'#64777c',emissive:'#64777c'}}};
    for(const [ch,name] of Object.entries(WALL)) this.legend.wall[ch]={asset:`core:wall-${name}`,appearance:{palette:{panel:'#15212b',metal:'#34454f',secondary:'#243640'}}};
    this.legend.floor.r.appearance={palette:{base:'#263a43',secondary:'#475c65',line:'#9a9174',accent:'#879384',emissive:'#b7c8c8',outline:'#142029'}};
    this.legend.floor['='].appearance={palette:{panel:'#68796f',metal:'#8b9b8f',secondary:'#677a71',warning:'#89988a',light:'#9baca0',emissive:'#9baca0'}};
    this.legend.floor.c.appearance={palette:{panel:'#4b6570',metal:'#78969e',secondary:'#3c5864',warning:'#748983',light:'#849da0',emissive:'#849da0'}};
    this.legend.wall.H.appearance={palette:{panel:'#682f20',metal:'#ad6033',secondary:'#8e4027',light:'#ffbe66',emissive:'#ff9b45'}};
    this.legend.wall.C.appearance={palette:{panel:'#153d4b',metal:'#386e80',secondary:'#235667',light:'#a6d9e0',emissive:'#7dbdc9'}};
    for(const [ch,name] of Object.entries(OBJECT)) {
      const asset=library.asset(`core:obstacle-${name}`);
      this.legend.object[ch]={asset:asset.id,collision:asset.recommendedCollision};
    }
    for(const [ch,name] of Object.entries(DECOR)) this.legend.decoration[ch]={asset:library.asset(`core:decor-${name}`).id};
  }
  key(x,y) {return y*this.width+x;}
  interior(x,y) {return x>0&&y>0&&x<this.width-1&&y<this.height-1;}
  set(x,y,ch) {if(this.interior(x,y)) this.terrain[y][x]=ch;}
  rect(x0,y0,x1,y1,ch='.') {for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) this.set(x,y,ch); return this;}
  disc(cx,cy,r,ch) {for(let y=1;y<this.height-1;y++) for(let x=1;x<this.width-1;x++) if((x-cx)**2+(y-cy)**2<=r*r)this.set(x,y,ch);return this;}
  lane(points,width=3,ch='=') {
    const radius=Math.floor(width/2);
    for(let i=1;i<points.length;i++) {
      const [ax,ay]=points[i-1], [bx,by]=points[i];
      if(ax!==bx&&ay!==by) throw Error('FM-20 lanes must be orthogonal');
      const length=Math.abs(bx-ax)+Math.abs(by-ay);
      for(let step=0;step<=length;step++) this.rect(ax+Math.sign(bx-ax)*step-radius,ay+Math.sign(by-ay)*step-radius,ax+Math.sign(bx-ax)*step+radius,ay+Math.sign(by-ay)*step+radius,ch);
    }
    return this;
  }
  route(points) {
    this.routePoints=points;
    const radius=1;
    for(let i=1;i<points.length;i++) {
      const [ax,ay]=points[i-1], [bx,by]=points[i], len=Math.abs(bx-ax)+Math.abs(by-ay);
      for(let k=0;k<=len;k++) {
        const x=ax+Math.sign(bx-ax)*k,y=ay+Math.sign(by-ay)*k;
        for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++) this.reserved.add(this.key(x+dx,y+dy));
      }
    }
    return this;
  }
  object(x,y,ch) {
    const binding=this.legend.object[ch];
    if(!binding)throw Error(`unknown object ${ch}`);
    const footprint=library.asset(binding.asset).footprint;
    for(const [dx,dy] of footprint) {
      const cx=x+dx,cy=y+dy,k=this.key(cx,cy);
      if(!this.interior(cx,cy)||!this.legend.floor[this.terrain[cy][cx]]||this.occupied.has(k)||this.reserved.has(k))throw Error(`${this.id} invalid ${binding.asset} at ${cx},${cy}`);
    }
    for(const [dx,dy] of footprint)this.occupied.add(this.key(x+dx,y+dy));
    this.objects[y][x]=ch;return this;
  }
  detail(x,y,ch) {
    // Never silently drop an intended prop or permit a route/footprint overlap.
    if(!this.interior(x,y)||!this.legend.floor[this.terrain[y][x]]||this.occupied.has(this.key(x,y))||this.reserved.has(this.key(x,y))||this.decorations[y][x]!=='.')throw Error(`${this.id} invalid decoration ${ch} at ${x},${y}`);
    this.decorations[y][x]=ch;return this;
  }
  details(points,ch) {for(const [x,y] of points)this.detail(x,y,ch);return this;}
  light(x,y,color='#ffce80',radius=5,intensity=.38) {this.lights.push({x:x+.5,y:y+.5,color,radius,intensity,falloff:'smooth'});return this;}
  finish(access, exit, secondary, quiet) {
    const intent=this.intent;
    const entry=this.routePoints[0];
    const anchor=([x,y],id)=>({...(id?{id}:{}),x,y,passableRequired:true});
    const scene={id:`${this.id}-scene`,name:`${this.name} — ${intent.atmosphere}`,coreStyle:{theme:'core:scene-industrial-factory',decorationDensity:0,palette:{...STEEL,...intent.palette}},lighting:{ambientColor:intent.ambient||'#c9dfeb',ambientIntensity:intent.intensity||.82,lights:this.lights},colorGrading:[{type:'contrast',strength:.08},{type:'vignette',strength:.12}]};
    const source={format:'fixed-map-200-layout-v1',canonicalId:this.id.toUpperCase(),id:this.id,name:this.name,description:intent.fiction,tags:['fm-20','non-shipping-draft','industrial-infrastructure'],package:{id:PACK,name:'FM-20 Industrial & Infrastructure (NON-SHIPPING DRAFT)',version:'0.1.0',author:'Fixed Map 200 / FM-20'},legend:this.legend,terrain:this.terrain.map(r=>r.join('')),objects:this.objects.map(r=>r.join('')),decorations:this.decorations.map(r=>r.join('')),visualScene:scene.id,scene,review:{sizeTier:this.width*this.height<=1500?'S':this.width*this.height<=2500?'M':'L',spatialStructure:intent.structure,densityClass:intent.density,primaryLandmark:{description:intent.landmark,type:intent.landmarkType,viewOnly:true,accessAnchor:'primaryLandmarkAccess'},themeStatement:intent.fiction,design:intent,anchors:{entry:anchor(entry),primaryLandmarkAccess:anchor(access),exit:anchor(exit),secondaryLandmarks:[anchor(secondary,'secondary')],activityZones:[anchor(entry,'activity')],quietZones:[anchor(quiet,'quiet')]},requiredConnections:[['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit'],['entry','secondary'],['entry','quiet']],protectedRoutes:[{id:'main',from:'entry',to:'primaryLandmarkAccess',purpose:intent.route,waypoints:this.routePoints,minWidth:3}],intendedEnclosures:[],spawnPolicy:'Existing gameplay floor nearest map centre; entry is verified against the production spawn algorithm.'}};
    // Object / decor bindings are only emitted when actually used by compileLayout.
    const resource=compileLayout(source), collision=derivedCollision(resource);
    const grid=Array.from({length:this.height},(_,y)=>Array.from(collision.blocked.slice(y*this.width,(y+1)*this.width)));
    const spawn=findNearestFloor(grid,this.width/2,this.height/2);
    if(Math.floor(spawn.x)!==entry[0]||Math.floor(spawn.y)!==entry[1])throw Error(`${this.id} authored entry ${entry} differs from real spawn ${JSON.stringify(spawn)}`);
    return source;
  }
}

function factory() {
  const p=new Plan(1,'巨大工場',64,44,{fiction:'巨大な組立棟。二本の生産帯が、東端の吊荷検査ガントリーへ集まる。',firstView:'中央の幅広い搬送路の先に、双脚のガントリーが見える。',landmark:'東端の双脚ガントリーと吊荷検査床',landmarkType:'gantry',structure:['Axis','Layered'],density:'dense',route:'二本の生産帯の間の5セル幅搬送路を東へ進む。',sightline:'西から東へ抜ける明るい直線。',movement:'主搬送路・南の出荷エプロン・北の作業湾を周回できる。',quiet:'南西の退避エプロン',decoration:'警告線は生産帯の縁、図面は調整卓、チェーンは吊荷床だけ。',materials:'hydraulic-plate / turbine-grid / muted sterile-seam',atmosphere:'昼勤の鋼色と作業灯',hook:'二本の長い生産帯を横切らず、巨大な吊荷設備へ近づく。',difference:'パック最大の屋内生産軸。'});
  p.rect(3,4,60,35).rect(8,35,46,40).rect(3,4,8,9,'#').rect(56,4,60,10,'#');
  p.rect(10,12,45,15,':').rect(10,27,45,30,':').rect(8,20,59,24,'=').rect(47,12,58,31,'c');
  p.route([[32,22],[49,22]]);
  for(const y of [13,28])for(const x of [12,19,26,33,40])p.object(x,y,'v').detail(x,y+2,'!');
  for(const x of [14,24,34,44])p.object(x,7,'m').detail(x,9,'b');
  p.object(52,16,'n').object(52,27,'n').object(56,20,'k').object(56,23,'k').details([[50,14],[50,30]],'h');
  p.object(8,32,'q').detail(9,32,'b').object(38,36,'l').object(41,36,'l');
  p.details([[47,16],[47,28],[58,15],[58,29]],'?').light(52,17).light(52,28).light(32,19,'#c9e9ff',10,.26);
  return p.finish([49,22],[12,22],[24,9],[15,37]);
}
function steelworks() {
  const p=new Plan(2,'製鉄所',44,48,{fiction:'炉前の熱と冷えた退避床を明確に分けた鋳造棟。炉列から伸びる封鎖された湯道を、二本の横断橋で越える。',firstView:'炉列の橙光と左右に走る湯道、その手前の静かな灰色床。',landmark:'六連炉と二股の橙色湯道',landmarkType:'furnace-bank',structure:['Symmetry','Reveal'],density:'medium',route:'中央の冷却床から炉前の観察線まで北進。',sightline:'左右の湯道の間から六連炉が現れる。',movement:'広い中央退避床と左右の周回路、二箇所の横断橋。',quiet:'南端の冷却待ち床',decoration:'熱境界に警告線、炉脇に灰と蒸気、工具は調整場所に限定。',materials:'sterile-seam / hot reactor-conduit walls',atmosphere:'炉の橙光と冷却床',palette:{accent:'#e89743',emissive:'#ffbc70',metal:'#9c8c7a'},ambient:'#ffcfab',hook:'通れる冷却床と通れない湯道を構図と衝突で一致させる。',difference:'熱の左右対称と二本の橋。'});
  p.rect(3,4,40,43).rect(15,3,28,9,'c').rect(7,9,10,37,'H').rect(33,9,36,37,'H').rect(11,36,32,37,'H');
  p.rect(4,23,39,26,'=').rect(4,39,39,41,'=').rect(19,15,25,33,'c');
  p.route([[22,24],[22,18]]);
  for(const y of [10,13])for(const x of [18,22,26])p.object(x,y,'h').light(x,y,'#ff8844',5,.5);
  p.object(13,29,'b').object(29,29,'b').details([[12,10],[31,10],[12,33],[31,33]],'!').details([[16,12],[28,12]],'t');
  p.object(5,17,'q').detail(5,19,'b').object(38,31,'k').details([[18,35],[26,35]],'?');
  return p.finish([22,18],[22,41],[14,25],[22,40]);
}
function power() {
  const p=new Plan(3,'発電所',53,49,{fiction:'中央分配広場から四つの発電翼へ分岐する八角形のタービン棟。冷色の配線床が翼ごとの役割を示す。',firstView:'八角形の広場と北側のタービン冠。四方向へケーブルが伸びる。',landmark:'北の四基タービン冠と分配盤',landmarkType:'turbine-crown',structure:['Hub','Symmetry'],density:'medium',route:'中央分配広場から北翼のタービン観察床へ。',sightline:'八角形の外周より北翼の設備を明るくする。',movement:'放射状の四翼、広場の周回、翼端の折返し。',quiet:'南翼の保守休止床',decoration:'ケーブルは分配方向に沿い、メーターは設備ごとに配置。',materials:'turbine-grid / cable-tray / hydraulic-plate',atmosphere:'青白い分配灯',palette:{accent:'#73c5d8',emissive:'#c5f1ff'},hook:'同じ中心から四つの異なる設備翼を読む。',difference:'唯一の放射状ハブ。'});
  for(let y=4;y<45;y++)for(let x=4;x<49;x++)if(Math.abs(x-26)+Math.abs(y-24)<=32)p.set(x,y,'.');
  p.lane([[7,24],[45,24]],5,'+').lane([[26,6],[26,42]],5,'+').disc(26,24,8,'.').disc(26,14,6,'c');
  p.route([[26,24],[26,18]]);
  for(const [x,y] of [[23,12],[29,12],[23,15],[29,15]])p.object(x,y,'u').light(x,y,'#92dfff',5,.35);
  p.object(26,9,'g').object(12,21,'g').object(12,27,'g').object(40,21,'g').object(40,27,'g');
  p.object(24,36,'b').object(29,36,'b').details([[21,13],[31,13]],'g').details([[16,21],[36,27],[24,32]],'c').object(19,26,'q').detail(18,26,'m');
  return p.finish([26,18],[26,42],[12,24],[26,39]);
}
function pipes() {
  const p=new Plan(4,'地下配管区画',38,32,{fiction:'三段の幹線が交互に折れ、最奥の大きなバルブ・マニホールドへ繋がる点検区画。',firstView:'左右へ続く幹線。北東の角から橙色の保守灯が漏れる。',landmark:'北東の三弁マニホールド',landmarkType:'valve-manifold',structure:['Corridor','Reveal'],density:'dense',route:'中段の幹線を東へ、角を北へ折れて観察床に至る。',sightline:'長い直線と曲がり角の光で次の空間を予告。',movement:'5セル幅の幹線、南の折返しと北西の点検湾。',quiet:'南西の工具退避湾',decoration:'パイプ片は幹線端部、圧力計は弁の近く、蒸気は安全線の外。',materials:'drainage-mesh / utility-pipe-wall / hydraulic-plate',atmosphere:'低い点検灯',intensity:.78,hook:'密な配管壁に囲まれた二度曲がる探索。',difference:'最小の閉鎖型蛇行通路。'});
  p.rect(1,1,36,30,'P').lane([[7,25],[30,25],[30,16],[7,16],[7,7],[30,7]],5,'d').lane([[30,7],[30,16]],5,'d').rect(26,3,34,10,'.').rect(3,22,10,28,'.');
  p.route([[19,16],[30,16],[30,8]]);
  p.object(28,4,'a').object(30,4,'p').object(32,4,'a').details([[27,6],[33,6]],'g').light(30,5);
  p.details([[11,14],[16,14],[23,14],[11,9],[17,9],[23,9],[14,27],[21,27]],'p');
  p.object(6,26,'q').detail(4,26,'b').details([[5,6],[5,17],[32,23]],'v').details([[25,5],[34,8]],'!').light(7,16,'#96c9dc',5,.25).light(30,25);
  return p.finish([30,8],[7,7],[30,25],[8,25]);
}
function treatment() {
  const p=new Plan(5,'下水処理施設',52,44,{fiction:'大きさの異なる二つの円形沈殿槽を、ずれた点検デッキが結ぶ。槽内は通行不可で、全ての歩行床が周回路に繋がる。',firstView:'左奥の大沈殿槽と右手前の小沈殿槽が斜めに対になる。',landmark:'ずれた双円沈殿槽',landmarkType:'clarifier-basins',structure:['Ring','Layered'],density:'medium',route:'二槽の間の安全デッキを北へ進み、主槽の接近点へ。',sightline:'円形槽の間から奥の処理盤を見せる。',movement:'二槽の両側を回り、外周路へ接続する。',quiet:'南西の乾いた保守床',decoration:'排水グレートは流入側、弁と計器は槽の外側。',materials:'drainage-mesh / cool containment-wall / hydraulic-plate',atmosphere:'水色の保守光',palette:{accent:'#6cb5a2',emissive:'#b5e8d7'},hook:'二つの円を斜めに並べて、同じ周回でも景色を変える。',difference:'円形タンク二つと斜行構図。'});
  p.rect(3,3,48,40,'d').disc(17,15,8,'C').disc(36,27,7,'C').rect(26,5,28,36,'=').rect(7,35,26,38,'=');
  p.route([[26,22],[27,22],[27,15]]);
  p.object(17,5,'z').object(17,25,'a').object(36,17,'t').object(36,37,'a').object(44,7,'q').detail(44,9,'m');
  p.details([[8,12],[8,18],[23,24],[28,26],[44,25],[44,30]],'!').details([[13,5],[21,5],[32,18],[40,36]],'p').details([[7,29],[11,29],[15,29]],'d').light(17,5,'#8edccb').light(36,37,'#8edccb');
  return p.finish([27,15],[27,6],[27,31],[13,36]);
}
function warehouse() {
  const p=new Plan(6,'巨大倉庫',68,38,{fiction:'入荷・仕分け・出荷を一本の広い通路が貫く。荷の高さを段階的に上げ、東端の発送ガントリーへ視線を集める。',firstView:'左右の積荷列と、遠い出荷床。横断通路が棚の奥へ誘う。',landmark:'段状積荷に囲まれた発送ガントリー',landmarkType:'dispatch-stage',structure:['Axis','Landmark Chain'],density:'dense',route:'中央の5セル搬送路を東へ、発送床へ。',sightline:'倉庫の奥行きを一枚で見せる横長の搬送軸。',movement:'三つの横断路と上下の回廊、広い仕分け床。',quiet:'西の検品待ち床',decoration:'ラベルは棚の端、パレットは受渡し位置、図面は検品卓。',materials:'sterile-seam / hydraulic-plate',atmosphere:'棚間の琥珀灯',hook:'積荷の密度と搬送通路の空白を対比。',difference:'最も横長の高密度屋内。'});
  p.rect(3,3,64,34).rect(27,1,44,4,'=').rect(4,17,63,21,'=').rect(54,12,63,28,'c');
  p.route([[34,19],[55,19]]);
  for(const [x0,x1] of [[8,19],[29,40],[49,60]])for(const y of [7,10,27,30])for(let x=x0;x<=x1;x+=3)p.object(x,y,'k');
  for(const x of [8,29,49])p.detail(x,12,'l').detail(x,25,'l');
  p.object(58,15,'n').object(58,23,'l').object(61,23,'l').object(58,26,'k').object(61,26,'k').details([[56,14],[62,14],[56,28]],'!');
  p.object(5,14,'q').detail(5,12,'b').light(58,16).light(21,19,'#ffe1aa',7,.27).light(44,19,'#ffe1aa',7,.27);
  return p.finish([55,19],[7,19],[23,9],[9,20]);
}
function freight() {
  const p=new Plan(7,'貨物駅',76,36,{fiction:'平行する二本の貨物線と中央の荷役エプロン。貨車列の切れ目を渡る道と、東端の大きな荷役クレーンが目印。',firstView:'上下に貨車列、中央に広い荷役エプロン。線路の間を東へ抜ける。',landmark:'東端の二基荷役クレーン',landmarkType:'rail-cranes',structure:['Fragmented','Axis'],density:'medium',route:'中央エプロンを東の荷役床へ直進。',sightline:'平行線の収束先にクレーンの脚を置く。',movement:'三つの線路横断帯と中央の荷役広場。',quiet:'西端の保守待避所',decoration:'貨物ラベルは積載端、警告線は横断帯の縁、フックはクレーン側。',materials:'cargo-rail / fabrication-bed / hydraulic-plate',atmosphere:'夕刻の貨物灯',ambient:'#e4d4b7',hook:'貨車の切れ目を選んで線路間を移る。',difference:'屋外の平行線と分断された貨車シルエット。'});
  p.rect(3,3,72,32).rect(5,7,70,10,'r').rect(5,25,70,28,'r').rect(7,16,68,20,'=');
  p.rect(3,3,9,12,'#').rect(3,25,9,32,'#').rect(65,3,72,5,'#');
  p.route([[38,18],[55,18]]);
  for(const y of [8,26])for(const [a,b] of [[12,22],[35,44],[57,66]])for(let x=a;x<=b;x+=2)p.object(x,y,'k');
  p.object(58,14,'n').object(62,21,'n').details([[56,13],[64,23]],'h').details([[28,6],[28,11],[50,24],[50,29]],'!');
  p.details([[12,11],[35,11],[57,29]],'l').object(8,22,'q').detail(10,22,'b').light(59,15).light(63,22).light(28,18,'#d6e3fa',8,.24);
  return p.finish([55,18],[28,4],[28,27],[12,20]);
}
function dam() {
  const p=new Plan(8,'ダム内部',33,68,{fiction:'巨大なコンクリートの肋骨の間を、一本の点検回廊が貫く。最奥の扇状ゲート制御室だけに暖色の灯りが残る。',firstView:'前後へ伸びる静かな長い回廊。対の隔壁が縮尺を感じさせる。',landmark:'北端の扇状ゲートと三連制御弁',landmarkType:'dam-gate',structure:['Corridor','Landmark Chain'],density:'sparse',route:'長い点検回廊を北へ、ゲート制御室の手前まで進む。',sightline:'中央5セルの空白を保ち、終端の灯りを強調。',movement:'幅広い主回廊、隔壁ごとの退避湾、上下の制御室。',quiet:'南の休止制御室',decoration:'隔壁単位の点検計と、少数の排水グレートのみ。',materials:'hydraulic-plate / turbine-wall / sterile-seam',atmosphere:'冷えた点検回廊',intensity:.8,hook:'密度を落として、構造体の長さとゲートの尺度を見せる。',difference:'唯一の縦長低密度インフラ。'});
  p.rect(11,15,21,57,'.').rect(6,5,26,16,'c').rect(7,57,25,63,'.');
  for(const y of [20,29,38,47])p.rect(8,y,24,y+4,'.').rect(8,y,11,y+1,'T').rect(21,y+3,24,y+4,'T');
  p.rect(6,5,26,7,'T').rect(6,8,8,11,'T').rect(24,8,26,11,'T');
  p.route([[16,34],[16,15]]);
  p.object(12,10,'a').object(16,9,'a').object(20,10,'a').object(16,8,'p').details([[10,12],[22,12]],'g').light(16,10,'#ffd18c',7,.44);
  for(const y of [23,32,41,50])p.detail(12,y,'d').detail(20,y,'i');
  p.object(10,60,'q').detail(10,58,'b').light(16,34,'#abcce2',7,.19);
  return p.finish([16,15],[16,61],[20,23],[16,59]);
}
function refinery() {
  const p=new Plan(9,'石油精製施設',60,48,{fiction:'中央の封鎖配管島を巡る保守リングと、東に立つ三本の分留塔。直線の配管と丸い貯槽を用途別にまとめる。',firstView:'壁状の配管島の東側に立つ。目の前には三連の塔脚と明るい計器列。',landmark:'東の三連分留塔',landmarkType:'fractionation-towers',structure:['Ring','Layered'],density:'dense',route:'配管島の東側から塔脚前の保守デッキへ。',sightline:'塔群を縦方向に重ね、中央の配管島から分離する。',movement:'島の四辺を周回し、北の貯槽庭と南の積出し床へ抜ける。',quiet:'南西の安全集合床',decoration:'配管片は接続部、圧力計は塔脚、危険線は封鎖島の縁。',materials:'containment-wall / utility-pipe-wall / cable-tray',atmosphere:'夕方の警戒灯',palette:{metal:'#98a9a6',accent:'#d6b34f'},hook:'封鎖された配管島を巡って、三本の塔へ接近する。',difference:'閉じた中央島と外側の主役。'});
  p.rect(3,3,56,44).rect(18,16,37,31,'P').rect(15,13,40,14,'+').rect(15,33,40,35,'+').rect(14,14,16,34,'+').rect(38,14,40,34,'+').rect(43,7,51,30,'c');
  p.route([[38,24],[43,24]]);
  for(const x of [44,47,50])for(const y of [9,13,17])p.object(x,y,'t');
  p.details([[44,20],[47,20],[50,20]],'g').details([[42,9],[42,13],[42,17]],'p');
  for(const [x,y] of [[9,8],[13,8],[9,12],[50,37],[53,37]])p.object(x,y,'t');
  p.object(9,36,'q').detail(9,34,'b').object(27,8,'b').object(32,8,'z').details([[17,17],[17,29],[39,12],[39,32]],'!');
  p.light(47,13,'#ffe1a5',9,.4).light(50,37,'#ffbb74');
  return p.finish([43,24],[30,40],[12,9],[14,38]);
}
function abandoned() {
  const p=new Plan(10,'廃工場',48,40,{fiction:'生産の流れが途切れた組立棟。崩れた壁と停止した搬送機の先に、錆びたプレスだけが残る。南の空白は、かつての出荷待ち床。',firstView:'空になった出荷床と、右奥に残る赤錆のプレス。',landmark:'崩れた東工区に残る停止プレス',landmarkType:'seized-press',structure:['Fragmented','Organic','Reveal'],density:'sparse',route:'空の出荷床から右へ折れ、停止プレスの前へ。',sightline:'途切れた搬送帯が残存設備へ視線を送る。',movement:'広い空床、壁の切れ目、東工区を回る退避路。',quiet:'南の無人出荷床',decoration:'油跡は停止機械、錆は残存鉄部、スクラップは崩落端部に限定。',materials:'corroded hydraulic-plate / scrap-composite-wall / scarred sterile-seam',atmosphere:'採光口の灰緑色',palette:{base:'#3a4140',secondary:'#555f57',accent:'#a77955',metal:'#7d8276',emissive:'#d9d6a7'},ambient:'#d3dfc9',hook:'以前の工場の文法を、欠損と余白で読み直す。',difference:'静かな終章。稼働設備ではなく不在を主役にする。'});
  p.rect(4,4,43,34,'.').rect(9,34,35,36,'.').rect(4,4,12,7,'R').rect(35,4,43,7,'R').rect(4,8,6,17,'R').rect(39,22,43,26,'R').rect(31,6,34,8,'R');
  p.rect(11,13,21,15,':').rect(24,16,34,17,':').rect(28,9,37,15,'c');
  for(const kind of ['floor','wall','object'])for(const binding of Object.values(p.legend[kind])) {
    const asset=library.asset(binding.asset);
    if(asset.supportedStates.includes('corroded'))binding.appearance={...binding.appearance,state:'corroded'};
  }
  p.route([[24,20],[30,20],[30,13]]);
  p.object(33,10,'m').object(35,11,'j').object(36,13,'j').object(12,13,'v').object(18,14,'v').object(25,16,'v').object(8,10,'w').object(40,30,'j');
  p.details([[12,16],[20,16],[26,18]],'o').details([[34,15],[37,9],[9,8],[42,28]],'x').details([[8,17],[38,28],[11,31]],'r').detail(32,9,'?').light(33,11,'#e4d7a0',6,.23);
  return p.finish([30,13],[18,33],[17,17],[22,31]);
}

export function designs() {return [factory(),steelworks(),power(),pipes(),treatment(),warehouse(),freight(),dam(),refinery(),abandoned()];}
