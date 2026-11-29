import test from 'node:test';
import assert from 'node:assert/strict';
import {gameplayBiomeReference, gameplayBiomeWeights, prepareGameplayVisualScene, prepareGameplayBiomeVisualScenes} from '../src/mods3/gameplay-scene-binding.js';
const resources=new Map([
 ['biome:foreign:forest',{packId:'foreign',visualScene:'leaf'}],
 ['visualScene:foreign:leaf',{id:'foreign:leaf',packId:'art',materialSet:'terrain',coreStyle:{theme:'core:scene-verdant-forest'}}],
 ['visualScene:owner:base',{id:'owner:base',packId:'owner',materialSet:'terrain'}]
]);
const runtime={resource(type,id){return resources.get(`${type}:${id}`);}};
for(const kind of ['fixed-image','fixed-tile','openland-family'])test(`${kind}: base/local scenes share qualification without mutating definitions`,()=>{
 const definition={kind,packId:'owner',biomeTable:['foreign:forest','missing'],imageMap:kind==='fixed-image'?{regionMap:'region.png'}:undefined};
 const map={mod3:{definition,visualScene:'base'}};const before=JSON.stringify([...resources]);
 const base=prepareGameplayVisualScene(map,runtime),rows=prepareGameplayBiomeVisualScenes(map,runtime);
 assert.equal(base.scene.materialSet,'owner:terrain');assert.equal(rows.length,1);assert.equal(rows[0].scene.materialSet,'art:terrain');assert.equal(rows[0].index,kind==='fixed-image'?'1':'0');assert.equal(JSON.stringify([...resources]),before);
});
test('fully qualified foreign material references are retained and missing local scenes are harmless',()=>{
 const scene={id:'art:cross',packId:'art',materialSet:'terrain-pack:tiles'};
 const r={resource(type){return type==='biome'?{packId:'biome-pack',visualScene:'art:cross'}:scene;}};
 const rows=prepareGameplayBiomeVisualScenes({mod3:{definition:{packId:'owner',biomeTable:['one']}}},r);
 assert.equal(rows[0].scene.materialSet,'terrain-pack:tiles');assert.deepEqual(prepareGameplayBiomeVisualScenes({mod3:{definition:{packId:'owner'}}},r),[]);
});

test("a biome loop resolves its local name in the AudioScene pack with or without blended visuals", () => {
  const generator = { packId: "owner", biomeTable: ["forest", "other:forest", "hills"] };
  const mix = { 0: .25, 1: .75 };
  assert.deepEqual(gameplayBiomeWeights(generator, mix, "owner"),
    { 0: .25, 1: .75, "owner:forest": .25, "other:forest": .75, forest: .25 });
  assert.equal(gameplayBiomeWeights(generator, mix, "other").forest, .75);
  assert.equal(gameplayBiomeWeights(generator, { 1: 1 }, "owner").forest, undefined);
  assert.equal(gameplayBiomeWeights(generator, { 1: 1 }, "other")["other:forest"], 1);
  assert.equal(gameplayBiomeWeights(generator, { 0: 1 }).forest, undefined);
  assert.equal(gameplayBiomeWeights(generator, { 2: 1 }).hills, 1);
});

test("fixed images reserve zero, preserve raster indices and merge duplicate qualified biome weights", () => {
  const definition = { packId: "map", kind: "fixed-image", imageMap: { regionMap: "regions.png" },
    biomeTable: ["mountain", "map:mountain", "other:1"] };
  assert.equal(gameplayBiomeReference(definition, 0), null);
  assert.equal(gameplayBiomeReference(definition, 3), "other:1");
  assert.deepEqual(gameplayBiomeWeights(definition, { 1: .125, 2: .375, 3: .5 }),
    { 1: .125, 2: .375, 3: .5, "map:mountain": .5, mountain: .5, "other:1": .5 });
  const composed = { packId: "generator", composition: { biomes: [{ id: "other:forest" }] } };
  assert.equal(gameplayBiomeReference(composed, 0), null);
  assert.equal(gameplayBiomeReference(composed, 1), "other:forest");
});
