// World06-owned base sky asset. The ordinary liquid-wall texture is retained
// as collision authority, but this exact exterior binding draws unsupported
// atmosphere. No floor/water cell or other World enters this path. Static base
// atmosphere is independent of optional wind/cloud FX and all render qualities.
export function isWaterwaySkyTile(tile,profile) {
 const a=tile?.wallAppearance,h=a?.hsv;
 return profile?.artifact?.descriptor?.logicalWorldId==='mme-13-06'
  && profile.artifact.descriptor.bindings?.skyContent?.world==='W06'
  && tile.terrainKind==='wall' && tile.collision===1 && tile.wallMaterialId==='yu-standard-tiles:standard-materials/surface-deep-water-as-wall'
  && h?.hue===216 && h.saturation===.28 && h.value===.31 && h.alpha===1;
}
const rand=(x,y,seed)=>{let n=Math.imul(x+137,374761393)^Math.imul(y+271,668265263)^seed;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;};
export function drawWaterwaySky(c,{x,y,left,top,size,seed}) {
 c.save();c.beginPath();c.rect(left,top,size,size);c.clip();
 const gradient=c.createLinearGradient(left,top-y*size,left,top+(64-y)*size);
 gradient.addColorStop(0,'#83b2d6');gradient.addColorStop(.55,'#b7d3e6');gradient.addColorStop(1,'#d6e5ee');c.fillStyle=gradient;c.fillRect(left,top,size,size);
 // Large, coherent atmospheric forms cross tile boundaries. These are base
 // asset forms, with no glyph stamping, floor veil, animation or FX dependency.
 for(let gy=Math.floor(y/12)-1;gy<=Math.floor(y/12)+1;gy++)for(let gx=Math.floor(x/18)-1;gx<=Math.floor(x/18)+1;gx++){
  const px=gx*18+rand(gx,gy,seed)*10,py=gy*12+rand(gx,gy,seed^801)*8,rx=7+rand(gx,gy,seed^802)*5,ry=2+rand(gx,gy,seed^803)*2;
  if(Math.abs(x-px)>rx+1||Math.abs(y-py)>ry+1)continue;
  c.save();c.translate(left+(px-x)*size,top+(py-y)*size);c.scale(rx*size,ry*size);const cloud=c.createRadialGradient(0,0,0,0,0,1);cloud.addColorStop(0,'rgba(255,255,255,.40)');cloud.addColorStop(.55,'rgba(244,250,255,.19)');cloud.addColorStop(1,'rgba(244,250,255,0)');c.fillStyle=cloud;c.fillRect(-1,-1,2,2);c.restore();
 }
 c.restore();
}
