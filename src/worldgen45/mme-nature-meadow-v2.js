import {hash,field,relief,palette,writable,paint,sites,oval,selectJourney,receipt,biomeOwners} from './mme-nature-fields.js';
// Wind and low relief create connected shelter bands, broken woodland islands,
// wet hollows and exposed rock. A site changes its surrounding field, not merely
// a prop coordinate. No woodland ring or predetermined traversal is authored.
export function produceMeadowV2(f,o){const p=palette(f),grass=p.ground('surface-grass'),forest=p.ground('surface-forest-floor'),moss=p.ground('surface-moss'),rock=p.ground('surface-rough-rock'),root=p.wall('wall-root'),stone=p.wall('wall-cave-rock');
 const decor=['daisy','clover-patch','fern','pebble-cluster','leaf-litter','small-mushroom'].map(p.decor);
 const owners=biomeOwners(f,['heath','grove','prairie','hollow']);
 const s=o.seed,climate=hash(7,9,s),wind=hash(8,9,s)*Math.PI,patches=sites(s^841,['hollow','outcrop','clearing','flower-meadow','old-grove']);let trees=0,wetland=0,sheltered=0;
 for(let i=0;i<4096;i++){if(!writable(f,o,i))continue;const x=i%64,y=i>>6,h=relief(x,y,s^375),moisture=field(x,y,s^995,18),shelter=field(x*Math.cos(wind)+y*Math.sin(wind),y*Math.cos(wind)-x*Math.sin(wind),s^719,15);
 let cover=shelter>(.53-climate*.12-(o.floor-1)*.045),wet=moisture>.60-(o.floor===2?.07:0)&&h<.56,stony=h>.69-(o.floor===3?.09:0),flowers=false;
 for(const a of patches){if(oval(x,y,a)>1+.15*field(x,y,s,3))continue;if(a.kind==='hollow'&&h<.64)wet=true;if(a.kind==='outcrop'&&h>.43)stony=true;if(a.kind==='clearing'){cover=false;wet=false;}if(a.kind==='flower-meadow'){cover=false;flowers=true;}if(a.kind==='old-grove'&&moisture>.34)cover=true;}
 const n=hash(x,y,s),tree=cover&&!wet&&!stony&&n<.27+climate*.15;const wall=stony&&n<.24?stone:tree?root:0,g=stony?rock:wet?moss:cover?forest:grass;
 const d=wall?0:hash(x,y,s^641)<(flowers?.46:.13)?decor[stony?3:wet?2:cover?n<.5?4:5:flowers?0:1]:0;paint(f,i,g,wall,d);f.biomeMap[i]=owners[stony?'heath':wet?'hollow':cover?'grove':'prairie'];trees+=Number(tree);wetland+=Number(wet);sheltered+=Number(cover);}
 const ends=selectJourney(f,o,i=>field(i%64,i>>6,s^719,15));return receipt(f,o,{...ends,trees,wetland,sheltered,wind,climate,sites:patches});}
