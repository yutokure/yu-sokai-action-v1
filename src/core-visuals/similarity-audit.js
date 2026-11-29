// Advisory guard. Colour-independent occupancy catches "different hue, same picture".
// Never infer semantic equivalence just from a broad material/biome family.
export function semanticNoun(asset) {
  return asset.semanticNoun || asset.id.replace(/^core:(floor|wall|obstacle|decor)-/,'');
}
export function auditSemanticSimilarity(assets,rasters,{shapeThreshold=.65,perceptualThreshold=.65}={}) {
  const byId=new Map(rasters.map(r=>[r.id,r]));
  const pairs=[];
  for(let i=0;i<assets.length;i++)for(let j=i+1;j<assets.length;j++){
    const a=assets[i],b=assets[j];if(a.kind!==b.kind)continue;
    const sa=byId.get(a.id)?.perceptualSignature,sb=byId.get(b.id)?.perceptualSignature;
    if(!sa||!sb||sa.length!==sb.length||!sa.length)throw new Error(`missing comparable raster: ${a.id}/${b.id}`);
    let shape=0,perceptual=0;
    for(let k=0;k<sa.length;k++){perceptual+=Math.abs(sa[k]-sb[k]);if(k%2)shape+=Math.abs(sa[k]-sb[k]);}
    shape/=sa.length/2;perceptual/=sa.length;
    // A completely filled tile has no useful silhouette signal. Its internal planes matter.
    const silhouetteInformative=['object','decoration'].includes(a.kind);
    if(perceptual>perceptualThreshold && (!silhouetteInformative || shape>shapeThreshold))continue;
    const leftNoun=semanticNoun(a),rightNoun=semanticNoun(b);
    pairs.push({left:a.id,right:b.id,leftNoun,rightNoun,shapeError:shape,perceptualError:perceptual,
      disposition:leftNoun===rightNoun?'allowed-same-noun':'visual-review-candidate'});
  }
  return {method:'8x8 alpha + luminance occupancy; same kind; explicit semantic noun equivalence only',
    advisory:true,assets:assets.length,shapeThreshold,perceptualThreshold,
    candidateCount:pairs.filter(p=>p.disposition==='visual-review-candidate').length,
    allowedCount:pairs.filter(p=>p.disposition==='allowed-same-noun').length,
    pairs:pairs.sort((a,b)=>a.shapeError-b.shapeError||a.perceptualError-b.perceptualError)};
}
