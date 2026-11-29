// FM-19 only. Reuse the frozen FM-06 authoring tools without modifying them.
import { Canvas, toSource } from '../../../tools/fixed-map-200/design/painter.mjs';
import { shortestPath } from '../../../tools/fixed-map-200/map-qa.mjs';
const STD='yu-standard-tiles:standard-materials';
export const PACK={id:'fixed-map-200-fm19',name:'Fixed Map 200 — Modern Global City',version:'0.1.0',author:'Yu Sokai Action Project',description:'FM-19 isolated content candidate; ten overseas public spaces. Production certification blocked by FM-07.',features:['core-procedural-assets-v1'],imports:[{pack:'yu-standard-tiles',version:'^1.1.0',required:true,allow:['materialSet:standard-materials']}]};
const NAMES=['海外大都市交差点','欧州中央駅前','高層ビル街','海沿いのリゾート都市','郊外ショッピングモール','地下駐車場','大型ホテルロビー','空港ターミナル','港湾コンテナヤード','夜の歓楽街'];
function canvas(w,h){
 const c=new Canvas({width:w,height:h,seed:19});
 const fs=[['p','p','surface-concrete','#cbd2d6'],['road','r','surface-asphalt','#687486'],['stone','s','surface-polished-stone','#ddd9c6'],['brick','b','surface-brick','#b58970'],['white','i','surface-concrete','#f1eee0'],['gold','g','surface-polished-stone','#d6b968'],['grass','v','surface-grass','#80a06b'],['sand','a','surface-sand','#edd39d'],['deck','d','surface-wood-floor','#caab7d'],['carpet','c','surface-polished-stone','#854854'],['blue','u','surface-polished-stone','#6a9fa9']];
 for(const [n,ch,m,tint] of fs)c.floor(n,ch,STD,m,{tint});
 for(const [n,ch,m,tint] of [['wall','#','wall-concrete','#657285'],['cream','C','wall-concrete','#e3d2b0'],['glass','G','wall-metal','#6393aa'],['dark','X','wall-metal','#303d56'],['red','R','wall-metal','#b86556'],['sea','~','surface-deep-water-as-wall','#286c9b'],['pool','P','surface-deep-water-as-wall','#5bafb4']])c.wall(n,ch,STD,m,{tint});
 const objs={bench:'park-bench',sofa:'sofa',desk:'office-desk',vending:'vending-machine',locker:'locker-bank',shelter:'bus-shelter',kiosk:'street-kiosk',planter:'hydroponic-planter',column:'stone-column',sculpture:'polygon-sculpture',palm:'palm-tree',tree:'broadleaf-tree',crane:'crane-base',crate:'cargo-crate',pallet:'pallet-stack',barrier:'traffic-barrier',table:'round-table',chair:'chair',cart:'handcart',cabinet:'filing-cabinet'};
 let k=0;for(const [n,id] of Object.entries(objs))c.object(n,String.fromCharCode(65+k++),'core:obstacle-'+id);
 const decos={lamp:'street-lamp',sign:'road-sign',mark:'road-marking',drain:'drain-grate',poster:'poster',camera:'security-camera',plant:'potted-plant',flower:'flowerbed-border',rug:'rug',cup:'cup',rope:'rope-coil',label:'cargo-label',warn:'warning-stripe',beacon:'warning-beacon',neon:'neon-arrow',canopy:'canopy-trim',guidance:'floor-guidance',escape:'escape-marker'};
 k=0;for(const [n,id] of Object.entries(decos))c.decoration(n,String.fromCharCode(65+k++),'core:decor-'+id);
 c.fillAll('p');return c;
}
const place=(c,n,x,y)=>c.put(n,x,y,{strict:true});
const lamps=(c,rows,color='#ffe7b0')=>{for(const [x,y] of rows){if(!c.deco('lamp',x,y))throw Error('lamp placement '+[x,y]);c.light(x+.5,y+.5,5,color,.36);}};
function building(c,x0,y0,x1,y1,n='wall'){c.rect(x0,y0,x1,y1,n);for(let x=x0+1;x<x1;x+=3)c.rect(x,y1,x+1,y1,'glass');}
function zebra(c,x0,y0,x1,y1,axis='x'){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if((axis==='x'?x:y)%2===0)c.set(x,y,'white');}
function finish(c,index,meta){
 c.seal('wall');
 const id='fm19-'+String(index).padStart(2,'0');
 // No automatic pocket filling or nearest-anchor relocation: broken authored
 // structure must fail the production/QA checks and be corrected explicitly.
 const blocked=c.blockedGrid(),at=(x,y)=>Boolean(blocked[c.index(x,y)]);
 const anchor=([x,y],label)=>({x,y,label});
 const entry=anchor(meta.entry,'Authored arrival / interior transition staging'),primaryLandmarkAccess=anchor(meta.access,'Primary landmark approach'),exit=anchor(meta.exit,'Return/transition staging (not a new runtime portal)');
 const center=c.nearestFree(Math.floor(c.width/2),Math.floor(c.height/2),Math.max(c.width,c.height));
 const secondary=anchor(meta.secondary,'Supporting landmark approach'),quiet=anchor(meta.quiet,'Quiet public-space pocket');
 const anchors={entry,primaryLandmarkAccess,exit,secondaryLandmarks:[{id:'secondary',...secondary}],activityZones:[{id:'runtime-spawn',...anchor(center,'Expected centre-nearest runtime spawn')}],quietZones:[{id:'quiet',...quiet}]};
 const routes=[];
 for(const [from,to] of [['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit']]){
  const a=anchors[from],b=anchors[to];const cells=shortestPath(c.width,c.height,at,a,b);if(!cells)throw Error(id+' disconnected '+from+' '+to);
  const points=cells.filter((p,i)=>i===0||i===cells.length-1||(cells[i+1][0]-p[0])!==(p[0]-cells[i-1][0])||(cells[i+1][1]-p[1])!==(p[1]-cells[i-1][1]));
  routes.push({id:from+'-to-'+to,from,to,waypoints:points,minWidth:2,purpose:meta.route});
 }
 const night=index===10,indoor=[5,6,7,8].includes(index);
 const scene={id:id+'-light',name:NAMES[index-1]+' — atmosphere',coreStyle:{theme:'core:scene-modern-metropolis',decorationDensity:0},lighting:{ambientColor:night?'#b2b5e0':indoor?'#e5e6eb':'#e2edf5',ambientIntensity:night?.65:.88},colorGrading:[{type:'contrast',strength:.1},{type:'light-bloom',strength:night?.16:.04,blur:1},{type:'vignette',strength:.12}]};
 const review={sizeTier:meta.tier,spatialStructure:meta.structure,densityClass:meta.density,primaryLandmark:meta.landmark,themeStatement:meta.fiction,firstView:meta.first,sightline:meta.sightline,mainRoute:meta.route,gameplayMovementSpace:meta.movement,decorationPlan:meta.decoration,materialLanguage:meta.material,lightingIntent:night?'Selective magenta/cyan storefront lamps; traversable route remains lit.':indoor?'Even public-interior illumination, localized warm service counters.':'Cool daylight and warm pedestrian-scale route lamps.',distinctiveVisualHook:meta.hook,distinctionFromOtherNine:meta.difference,primaryLandmarkBounds:meta.bounds,anchors,requiredConnections:[['entry','primaryLandmarkAccess'],['primaryLandmarkAccess','exit'],['entry','secondary'],['entry','quiet'],['runtime-spawn','entry']],protectedRoutes:routes,intendedEnclosures:[],audioIntent:{binding:null,reason:'No modern-city audio export in declared dependency; retain host music policy. No invented audio ID or duplicate media.'}};
 return toSource(c,{canonicalId:id.toUpperCase(),id,name:NAMES[index-1],description:meta.fiction,tags:['fixed-map-200','fm-19','modern-global-city',indoor?'indoor':'outdoor'],visualScene:scene.id,package:PACK,scene,review});
}
function intersection(){
 const c=canvas(64,50);
 c.rect(26,1,38,48,'road');c.rect(1,20,62,31,'road');
 building(c,2,2,21,14,'dark');building(c,43,2,61,16,'cream');building(c,2,36,22,47,'cream');building(c,43,37,61,47,'dark');
 c.rect(23,16,41,19,'stone');c.rect(23,32,41,35,'stone');
 c.rect(27,17,37,19,'road');c.rect(27,32,37,34,'road');zebra(c,27,17,37,19,'x');zebra(c,27,32,37,34,'x');zebra(c,23,21,25,30,'y');zebra(c,39,21,41,30,'y');
 for(let y=3;y<16;y+=4)c.deco('mark',32,y);for(let x=4;x<22;x+=5)c.deco('mark',x,26);for(let x=46;x<62;x+=5)c.deco('mark',x,26);
 place(c,'sculpture',19,18);place(c,'kiosk',7,17);place(c,'shelter',47,33);place(c,'bench',53,34);place(c,'planter',23,38);place(c,'planter',40,9);
 lamps(c,[[24,17],[40,17],[24,34],[40,34],[14,32],[49,19]]);
 c.deco('sign',25,19);c.deco('sign',42,31);c.deco('drain',28,29);
 return finish(c,1,{tier:'L',structure:['Axis','Hub'],density:'medium',entry:[32,43],access:[32,25],exit:[56,25],secondary:[18,18],quiet:[13,34],landmark:'Four zebra aprons around the oversized cross-avenue nexus',bounds:[23,17,41,34],fiction:'二本の大通りが交わる海外都市の中心。四つの横断歩道、角の彫刻広場、バス停が歩行者の流れを受ける。',first:'南の車道の先に横断歩道の白い帯と幅広い交差部。',sightline:'North–south avenue opens into the east–west boulevard; corners frame the crossing.',route:'South avenue → zebra apron → crossing → eastern transit edge.',movement:'Wide cross-shaped junction with four pavement refuge areas and an open turning centre.',decoration:'Road markings stay on asphalt; lamps and signs sit at crossing corners; drain at curb.',material:'Cool asphalt, pale crossing bars, warm stone pedestrian aprons, contrasting building frontages.',hook:'Four white combs framing an empty traffic square.',difference:'Only full four-arm traffic nexus; large deliberate movement void.',});
}
function station(){
 const c=canvas(62,48);c.fillAll('wall');c.ellipse(31,28,29,19,'stone');c.rect(25,7,37,30,'stone');c.rect(6,11,55,15,'stone');c.rect(3,32,58,44,'road');c.rect(28,31,34,46,'brick');
 building(c,6,2,55,10,'cream');c.rect(25,7,37,12,'stone');c.rect(29,3,33,6,'dark');c.rect(29,6,33,6,'gold');
 for(const x of [10,17,23,39,45,52]){place(c,'column',x,12);c.rect(x-1,11,x+1,11,'cream');}
 c.ellipse(15,25,7,5,'grass');place(c,'tree',13,23);place(c,'bench',10,28);c.ellipse(47,25,6,5,'brick');place(c,'kiosk',46,23);place(c,'shelter',48,35);
 c.rect(10,38,23,39,'white');c.rect(39,38,53,39,'white');
 for(let y=15;y<31;y+=4)c.rect(29,y,33,y,'gold');
 lamps(c,[[24,17],[38,17],[20,29],[42,29],[26,40],[36,40]]);c.deco('poster',23,14);c.deco('sign',39,14);
 return finish(c,2,{tier:'L',structure:['Reveal','Symmetry'],density:'medium',entry:[31,43],access:[31,12],exit:[8,35],secondary:[45,25],quiet:[15,29],landmark:'Long central-station portico with six piers and a raised central facade',bounds:[6,2,55,13],fiction:'長い石造駅舎の柱廊から扇形の駅前広場へ開く。西の樹陰と東の新聞売店を、金色の舗装軸が分ける。',first:'バス通りの向こうに扇形の石畳と長い柱廊。',sightline:'Gold paving fan leads toward the central station throat; trees and kiosk remain off axis.',route:'Bus arrival → paved fan → central portico → west public street.',movement:'Broad forecourt and bypasses on both sides of the planted island.',decoration:'Station posters at portico, road sign at bus edge, paired lamps along processional paving.',material:'Cream stone facade, pale plaza, brick approach and asphalt bus apron.',hook:'A fan of paving below a much wider station frontage.',difference:'Only radial civic forecourt and extended neoclassical facade.'});
}
function towers(){
 const c=canvas(58,62);c.fillAll('stone');
 for(const [x,y,w,h,n] of [[2,2,18,18,'dark'],[36,2,19,12,'glass'],[2,26,14,15,'glass'],[39,23,16,23,'dark'],[2,48,18,11,'dark'],[33,52,22,7,'glass']]){building(c,x,y,x+w,y+h,n);for(let yy=y+2;yy<y+h;yy+=5)c.rect(x+1,yy,x+w-1,yy,'glass');}
 c.rect(23,1,30,28,'blue');c.rect(24,25,35,31,'blue');c.rect(28,28,35,60,'blue');
 c.ellipse(28,41,9,7,'white');c.ellipse(28,41,5,4,'gold');place(c,'sculpture',26,39);place(c,'planter',19,34);place(c,'planter',35,46);place(c,'bench',23,45);place(c,'bench',30,36);place(c,'tree',21,52);place(c,'kiosk',47,17);
 lamps(c,[[21,23],[34,19],[21,43],[35,37],[26,54],[37,49]],'#d8efff');c.deco('camera',37,31);c.deco('guidance',31,48);
 return finish(c,3,{tier:'L',structure:['Layered','Landmark Chain'],density:'low',entry:[31,57],access:[28,43],exit:[26,4],secondary:[46,19],quiet:[24,51],landmark:'Sunken-looking oval sculpture court between staggered tower footprints (single-level paving)',bounds:[19,34,37,48],fiction:'高層ビルの足元を縫う歩行者専用の谷。青い舗装帯が折れ、白い楕円形の彫刻広場へ導く。高低差は舗装の構図として表現する。',first:'ビルの暗い基壇の間に細い青色の歩行帯。',sightline:'Staggered masses alternately hide and reveal the white oval court.',route:'South pedestrian canyon → oval court → dogleg → north exit.',movement:'A broad court links two offset avenues; clear lateral detours around the sculpture.',decoration:'Security camera at tower service edge; floor guidance only at the bend, lamps on court perimeter.',material:'Blue-gray glass walls, pale stone ground, blue route ribbon and a gold sculptural plinth.',hook:'White oval breathing space inside a vertical dark urban canyon.',difference:'Tall narrow footprint, offset axes, quiet corporate open space.'});
}
function resort(){
 const c=canvas(68,46);c.fillAll('sand');c.paint((x,y)=>x>46+Math.round(3*Math.sin(y/7)),'sea');
 c.stroke([[14,43],[26,35],[31,24],[39,14],[40,2]],4,'stone');c.rect(39,29,63,34,'deck');c.rect(54,26,61,36,'deck');c.rect(57,27,58,28,'cream');c.rect(57,35,58,36,'cream');
 building(c,2,2,25,10,'cream');building(c,2,17,15,28,'cream');c.rect(3,12,25,15,'brick');
 for(const [x,y] of [[28,9],[21,20],[34,29],[25,37],[43,22],[50,30]])place(c,'palm',x,y);
 place(c,'table',8,13);place(c,'chair',7,14);place(c,'table',18,13);place(c,'chair',19,14);place(c,'bench',38,31);place(c,'bench',61,32);place(c,'kiosk',24,26);
 lamps(c,[[18,38],[28,30],[34,20],[43,10],[53,32]],'#ffe4a6');c.deco('rope',62,30);c.deco('sign',37,28);c.deco('canopy',5,12);
 return finish(c,4,{tier:'L',structure:['Organic','Axis'],density:'low',entry:[15,41],access:[58,32],exit:[40,4],secondary:[17,14],quiet:[36,32],landmark:'Long timber pier ending in a small open sea pavilion',bounds:[39,26,64,37],fiction:'海岸に沿う緩やかな石の散歩道から、海上の木製ピアへ折れるリゾート都市。カフェは町側、ヤシは浜側に集める。',first:'ヤシ越しに海へ延びる木製ピア。',sightline:'Curved promenade releases a horizontal sightline along the pier to open water.',route:'South promenade → pier junction → pavilion → back to north promenade.',movement:'Open beach-side promenade with wide pier and unobstructed turning space at its end.',decoration:'Rope at pier edge, cafe awning at shop frontage, no props scattered into open sand.',material:'Sand, warm timber, white stone promenade and solid deep-water boundary.',hook:'Horizontal wooden finger extending into a scalloped blue shoreline.',difference:'Only coastline, organic public promenade and exposed sea pier.'});
}
function mall(){
 const c=canvas(60,46);c.fillAll('wall');c.rect(2,2,57,43,'white');
 for(const [x0,x1] of [[3,17],[22,37],[42,56]]){c.room(x0,2,x1,12,'deck','cream');c.rect(x0+5,11,x0+8,12,'deck');c.room(x0,33,x1,43,'brick','cream');c.rect(x0+5,33,x0+8,34,'brick');}
 c.ellipse(30,23,13,8,'gold');c.ellipse(30,23,8,4,'pool');c.rect(27,20,32,24,'pool');
 for(const [x,y] of [[6,6],[25,6],[46,6]]){place(c,'desk',x,y);place(c,'cabinet',x+5,y);c.deco('poster',x+2,y+3);}
 for(const [x,y] of [[7,38],[27,38],[47,38]]){place(c,'table',x,y);place(c,'chair',x+2,y);place(c,'vending',x+5,y-1);}
 for(const [x,y] of [[18,20],[40,20],[18,27],[40,27]])place(c,'planter',x,y);
 place(c,'sculpture',29,17);place(c,'bench',24,29);place(c,'bench',34,29);c.rect(2,19,11,26,'blue');c.rect(48,19,57,26,'blue');
 lamps(c,[[13,17],[45,17],[13,30],[45,30]],'#fff0d6');c.deco('sign',11,23);c.deco('sign',48,23);c.deco('camera',20,5);
 return finish(c,5,{tier:'L',structure:['Ring','Hub'],density:'high',entry:[5,23],access:[30,28],exit:[54,23],secondary:[29,38],quiet:[49,29],landmark:'Oval turquoise indoor water garden with a sculpture at its head',bounds:[17,15,43,31],fiction:'六つの店舗とフードコートが水庭を囲む郊外モール。中央の水盤を回って反対側のエントランスへ抜ける。',first:'入口の青い敷石の先に楕円の水庭と両側の回廊。',sightline:'Entrance frames the water garden; north and south shop thresholds remain visible around it.',route:'West entrance → south ring → garden approach → east entrance.',movement:'Two broad alternative ring routes and six reachable shop alcoves; water remains visibly blocked.',decoration:'Posters inside retail units, cameras at service edges, signage at entries, seating on ring perimeter.',material:'Pale mall tile, warm store decks, gold garden surround, turquoise water and blue entry mats.',hook:'A blue ellipse separating two public circulation loops.',difference:'Only fully indoor retail ring with six accessible tenant rooms.'});
}
function parking(){
 const c=canvas(48,38);c.fillAll('wall');c.rect(2,2,45,35,'road');c.rect(5,16,42,22,'p');c.rect(3,4,10,8,'p');c.rect(36,3,44,9,'gold');c.rect(39,4,43,5,'white');c.rect(39,7,43,8,'white');
 for(const y of [4,28])for(let x=6;x<=33;x+=6){c.rect(x,y,x,y+6,'white');place(c,'column',x+3,y+3);}
 for(const x of [10,21,32]){place(c,'barrier',x,14);place(c,'barrier',x,24);}
 // Only a few occupied bays. No wrecked-car asset masquerading as an intact car.
 for(const [x,y] of [[13,5],[25,29]]){place(c,'pallet',x,y);c.deco('warn',x,y+2);}
 place(c,'vending',42,28);place(c,'locker',42,30);place(c,'desk',4,18);
 lamps(c,[[8,18],[20,18],[32,18],[41,11]],'#dbe6ff');c.deco('sign',36,11);c.deco('escape',37,6);c.deco('mark',24,11);c.deco('mark',24,26);c.deco('drain',43,23);
 return finish(c,6,{tier:'M',structure:['Corridor','Symmetry'],density:'low',entry:[24,19],access:[38,6],exit:[5,31],secondary:[41,29],quiet:[8,9],landmark:'Gold-lit stair/lift landing at the end of the east parking aisle',bounds:[36,3,44,11],fiction:'柱と白線が規則的に並ぶ地下駐車場。大きく空けた中央通路の先で、金色の階段前室が唯一の暖色になる。',first:'空いた走行通路と白線、奥の暖色の避難前室。',sightline:'Repeated concrete piers frame a long aisle terminating at the gold landing.',route:'Central drive aisle → east end → lift/stair landing → south-west return.',movement:'Clear central drive spine with two side aisles; open parking bays form optional detours.',decoration:'Road marks in drive aisles, warning stripes only at stored pallets, escape sign at stair landing.',material:'Asphalt, white parking dividers, concrete piers and warm landing tile.',hook:'One warm exit-like landing in a cool repeated column field.',difference:'Smallest sparse utility space; emptiness communicates parking circulation.'});
}
function hotel(){
 const c=canvas(42,36);c.fillAll('wall');c.rect(3,3,38,32,'stone');c.ellipse(21,18,18,14,'stone');c.rect(18,26,24,34,'carpet');c.rect(14,10,28,26,'carpet');c.ellipse(21,18,7,6,'gold');c.ellipse(21,18,4,3,'blue');place(c,'sculpture',20,17);
 c.rect(5,4,35,7,'deck');for(const x of [8,11,14,25,28,31])place(c,'desk',x,6);
 for(const [x,y] of [[7,12],[8,23],[32,12],[31,23]]){place(c,'sofa',x,y);place(c,'table',x+2,y+2);c.deco('plant',x,y+3);}
 for(const [x,y] of [[5,9],[35,9],[5,28],[35,28]])place(c,'column',x,y);
 c.rect(4,29,12,31,'gold');c.rect(30,29,37,31,'gold');c.deco('guidance',8,30);c.deco('guidance',34,30);
 lamps(c,[[16,9],[26,9],[12,26],[29,26]],'#ffe3ad');c.deco('rug',16,16);c.deco('rug',26,20);
 return finish(c,7,{tier:'M',structure:['Reveal','Ring'],density:'medium',entry:[21,31],access:[21,23],exit:[34,30],secondary:[21,8],quiet:[10,24],landmark:'Gold medallion and polygon sculpture in a split-carpet hotel rotunda',bounds:[13,11,29,25],fiction:'赤いランナーが円形ロタンダで二つに分かれる大型ホテル。中央の彫刻を回ると、長い受付カウンターと四つのラウンジが見える。',first:'赤いランナーの奥に金色の円と彫刻、その向こうの受付。',sightline:'Arrival carpet frames the medallion; paired lounge pockets flank the reception sightline.',route:'South vestibule → rotunda → reception side → east lift staging.',movement:'Generous loop around central sculpture and open approaches to both reception desks and lounges.',decoration:'Plants in lounge pockets, rugs beside seating, guidance at lift staging; reception work surfaces stay clear.',material:'Warm stone, wine carpet, gold medallion and dark timber reception backdrop.',hook:'Red carpet divides around a gold circle and reunites at reception.',difference:'Compact hospitality rotunda, warm interior and soft seating rather than traffic hardware.'});
}
function airport(){
 const c=canvas(78,48);c.fillAll('dark');c.rect(3,15,74,33,'white');c.rect(8,5,69,18,'white');c.rect(29,29,48,44,'white');c.rect(33,29,44,46,'blue');
 c.rect(3,20,74,23,'blue');c.rect(15,7,61,9,'gold');
 for(const x of [12,18,24,30,48,54,60,66]){place(c,'desk',x,12);c.deco('guidance',x,14);}
 for(const [x,y] of [[8,19],[65,19],[34,38]]){place(c,'locker',x,y);place(c,'vending',x+3,y);}
 for(const x of [8,15,23,54,62,69]){place(c,'bench',x,28);place(c,'bench',x+2,28);}
 for(const x of [16,35,54]){c.rect(x,1,x+6,7,'white');c.rect(x,1,x+6,3,'glass');c.deco('sign',x+3,5);}
 place(c,'sculpture',38,17);for(const x of [6,25,52,71])place(c,'planter',x,17);
 lamps(c,[[11,25],[29,25],[48,25],[67,25],[32,35],[45,35]],'#dcefff');c.deco('sign',31,31);c.deco('camera',46,11);
 return finish(c,8,{tier:'L',structure:['Axis','Hub','Layered'],density:'medium',entry:[39,43],access:[39,23],exit:[57,5],secondary:[21,5],quiet:[68,30],landmark:'Long blue departure spine beneath the gold check-in bank and three gate fingers',bounds:[3,7,74,25],fiction:'縦の到着動線が横長の出発コンコースに合流する空港。金色のチェックイン帯、三本のゲート、端の待合席が距離感を作る。',first:'細い到着廊下の先に横へ大きく広がる青い出発動線。',sightline:'Narrow arrival stem reveals the full transverse concourse and three evenly spaced gate fingers.',route:'Arrival stem → departure spine → east check-in gap → eastern gate staging.',movement:'Very wide transverse circulation with multiple counter gaps, reachable gate arms and side lounges.',decoration:'Signs only at gate necks, guidance at check-in approaches, lamps beside passenger flow.',material:'White terrazzo-like stone, blue circulation band, gold counter band, glass gate ends.',hook:'A giant T-shaped circulation field with three short gate prongs.',difference:'Widest interior and longest cross-concourse; strong public-transport scale.'});
}
function yard(){
 const c=canvas(72,54);c.fillAll('p');c.rect(57,1,70,52,'sea');c.rect(49,1,56,52,'road');
 for(const [x0,y0,x1,y1,n] of [[4,4,19,12,'red'],[25,4,43,12,'glass'],[4,19,13,31,'glass'],[19,19,37,25,'red'],[4,39,23,49,'dark'],[31,35,43,49,'red']]){c.rect(x0,y0,x1,y1,n);for(let yy=y0+2;yy<y1;yy+=3)c.rect(x0+1,yy,x1-1,yy,'dark');}
 // The gantry is content geometry: two feet and an overhead-looking solid
 // quay-side crosspiece outside the traversable lane, no unsupported overpass.
 c.rect(55,19,58,31,'gold');place(c,'crane',51,19);place(c,'crane',51,29);c.rect(48,17,54,17,'gold');c.rect(48,33,54,33,'gold');
 for(const [x,y] of [[24,29],[28,29],[45,7],[45,42],[10,35]])place(c,'crate',x,y);
 place(c,'cart',26,15);place(c,'pallet',41,29);place(c,'shelter',46,48);
 for(const [x,y] of [[21,9],[39,15],[15,28],[26,45],[45,23]])c.deco('label',x,y);
 for(let y=4;y<51;y+=6)c.deco('mark',50,y);
 lamps(c,[[22,16],[40,30],[47,12],[47,39]],'#ffe4ad');c.deco('warn',51,18);c.deco('warn',51,32);c.deco('rope',55,37);
 return finish(c,9,{tier:'L',structure:['Fragmented','Landmark Chain'],density:'high',entry:[27,48],access:[49,26],exit:[50,5],secondary:[27,16],quiet:[45,48],landmark:'Twin-foot cargo gantry on the narrow quay beside stacked container blocks',bounds:[48,17,58,34],fiction:'色分けされたコンテナ列の間を貨物通路が折れ、岸壁の二脚ガントリーへ至る港湾ヤード。海側の作業線は空ける。',first:'互い違いのコンテナ塊と、その向こうの黄色い荷役機。',sightline:'Container lanes progressively reveal the gold gantry against the blue harbor.',route:'South yard entry → staggered freight lanes → gantry approach → north quay.',movement:'Alternating long and short freight aisles, broad turning pads, continuous quay lane.',decoration:'Cargo labels on loading aprons, warning stripes at crane feet, rope only at quay edge.',material:'Concrete working ground, colored ribbed metal container masses, asphalt quay and blocked water.',hook:'Asymmetric red/blue container islands framing a gold quay crane.',difference:'Only fragmented freight maze and harbor boundary; high mass density.'});
}
function nightlife(){
 const c=canvas(54,52);c.fillAll('brick');
 building(c,2,2,20,11,'dark');building(c,32,2,51,17,'red');building(c,2,19,14,31,'red');building(c,38,24,51,38,'dark');building(c,2,40,22,49,'dark');building(c,32,44,51,49,'red');
 c.stroke([[27,49],[27,35],[21,35],[21,25],[27,25],[27,3]],3,'road');c.rect(16,32,35,39,'stone');c.rect(27,18,44,22,'stone');
 c.rect(32,31,36,38,'gold');for(const [x,y] of [[17,16],[29,19],[34,35]])place(c,'kiosk',x,y);
 place(c,'table',8,15);place(c,'chair',10,15);place(c,'table',43,41);place(c,'chair',45,41);place(c,'bench',17,37);place(c,'vending',35,41);place(c,'planter',24,13);
 lamps(c,[[24,43],[30,29],[24,20],[30,8],[36,22]],'#ff8ad6');lamps(c,[[18,34],[34,39],[24,5]],'#73e7ff');
 for(const [x,y] of [[22,12],[31,18],[37,40],[15,28]])c.deco('poster',x,y);
 c.deco('neon',30,38);c.deco('neon',24,24);c.deco('canopy',8,13);c.deco('drain',28,47);
 return finish(c,10,{tier:'L',structure:['Reveal','Landmark Chain'],density:'high',entry:[27,47],access:[31,35],exit:[27,4],secondary:[29,21],quiet:[10,16],landmark:'Gold-lit corner venue and twin neon kiosks opening onto an offset night square',bounds:[16,31,37,40],fiction:'直線では見通せない夜の歓楽街。路地の折れ目ごとに小さな広場が現れ、金色の入口と桃色・青色の照明が次の場所を予告する。',first:'暗い車道の先、角を越えてにじむ二色の街灯。',sightline:'Dogleg hides the warm venue apron until the first bend, then reveals the northern neon lane.',route:'South alley → offset night square → narrow northern avenue → return staging.',movement:'Three-tile-plus lane segments open into two broad gathering aprons with cafe pockets.',decoration:'Posters on frontage aprons, neon arrows at bends, canopy over cafe edge, no neon scatter.',material:'Dark asphalt ribbon, red/charcoal building masses, brick side pockets and gold venue threshold.',hook:'An S-like pedestrian ribbon with alternating cyan and magenta pools.',difference:'Only night scene; sequential reveals rather than a single long view.'});
}
export function designs(){return [intersection(),station(),towers(),resort(),mall(),parking(),hotel(),airport(),yard(),nightlife()];}
