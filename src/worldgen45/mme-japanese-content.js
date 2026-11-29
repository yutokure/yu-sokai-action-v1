import { produceCoastalFactory, verifyCoastalFactory } from './mme-coastal-factory.js';
// T05 content is an explicit opt-in. No existing World acquires this producer.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceRiceTerraces, verifyRiceTerraces } from './mme-rice-terraces.js';
import { produceTeaRoad, verifyTeaRoad } from './mme-tea-road.js';
import { produceCoveVillage, verifyCoveVillage } from './mme-cove-village.js';
import { produceMarketBackyards, verifyMarketBackyards } from './mme-market-backyards.js';
import { produceOnsenValley, verifyOnsenValley } from './mme-onsen-valley.js';

export const JAPANESE_CONTENT_SCHEMA = 't05-japanese-content-v1';
export function japaneseContentError(message) { const e = new TypeError(message); e.code = 'E_JAPANESE_CONTENT'; throw e; }
const exact = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
export function validateJapaneseContent(p, logicalWorldId = null) {
  if (!exact(p, ['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])
    || p.schemaVersion !== JAPANESE_CONTENT_SCHEMA || !['W01','W02','W03','W04','W05','W06'].includes(p.world)
    || logicalWorldId && logicalWorldId !== `mme-05-${p.world.slice(1)}`
    || !Array.isArray(p.chapters) || p.chapters.length !== 3 || p.chapters.some(v => typeof v !== 'string' || !v || v.length > 80)) japaneseContentError('invalid T05 identity/chapters');
  const placeIds=p.world==='W01'?'head-sluice,terrace-view,field-lane':p.world==='W02'?'tea-collection,pass-verge,resting-yard':p.world==='W03'?'landing-court,house-lane,back-yard':p.world==='W04'?'spring-court,post-yard,valley-verge':p.world==='W05'?'market-court,rear-garden,terrace-alley':'tide-control,loading-yard,water-service';
  if (!Array.isArray(p.places) || p.places.length !== 3 || p.places.map(p=>p.id).join(',') !== placeIds) japaneseContentError('T05 required land-use contexts differ');
  for (const place of p.places) if (!exact(place, ['id','nameJa','asset']) || !place.nameJa || CORE_VISUAL_LIBRARY.asset(place.asset).kind !== 'object') japaneseContentError('invalid T05 place asset');
  if (p.destinationLandmarkId !== p.places[0].id || p.landmarkAsset !== p.places[0].asset) japaneseContentError('rice intake destination differs');
  const s=p.source;
  const expected=p.world==='W01'?['PL15','w01-farm-network','pl15-farm-network','pl15-rice-terraces-v1']:p.world==='W02'?['PL48','w02-tea-access','pl48-tea-access','pl48-tea-road-v1']:p.world==='W03'?['PL13','w03-cove-blocks','pl13-cove-houses','pl13-cove-village-v1']:p.world==='W04'?['PL12','w04-valley-posts','pl12-valley-posts','pl12-onsen-valley-v1']:p.world==='W05'?['PL11','w05-market-wards','pl11-market-wards','pl11-market-backyards-v1']:['PL19','w06-coastal-facilities','pl19-coastal-facilities','pl19-coastal-factory-v1'];
  if (!exact(s, ['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision']) || s.pipelineId !== expected[0]
    || s.file !== 'authoring/mme/pipelines/pipeline-library.v1.json' || !/^[a-f0-9]{64}$/.test(s.fileSha256)
    || s.bindingId !== expected[1] || s.resourceRef !== `mega-mega-expansion-t05:${expected[2]}`
    || !(p.world==='W05' ? ['pl11-market-backyards-v1','pl11-market-backyards-v2'].includes(s.projectionRevision) : s.projectionRevision === expected[3])) japaneseContentError('genuine bounded T05 source required');
  return p;
}
export function produceJapaneseContent(fragment, options) {
  validateJapaneseContent(options.profile);
  return options.profile.world==='W06'?produceCoastalFactory(fragment, options):options.profile.world==='W05'?produceMarketBackyards(fragment, options):options.profile.world==='W04'?produceOnsenValley(fragment, options):options.profile.world==='W03'?produceCoveVillage(fragment, options):options.profile.world==='W02'?produceTeaRoad(fragment, options):produceRiceTerraces(fragment, options);
}
export function verifyJapaneseContent(fragment, profile, goal, landmarks) {
  validateJapaneseContent(profile);
  return profile.world==='W06'?verifyCoastalFactory(fragment, profile, goal, landmarks):profile.world==='W05'?verifyMarketBackyards(fragment, profile, goal, landmarks):profile.world==='W04'?verifyOnsenValley(fragment, profile, goal, landmarks):profile.world==='W03'?verifyCoveVillage(fragment, profile, goal, landmarks):profile.world==='W02'?verifyTeaRoad(fragment, profile, goal, landmarks):verifyRiceTerraces(fragment, profile, goal, landmarks);
}
