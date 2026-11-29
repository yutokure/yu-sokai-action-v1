import {validateTerraformContent,produceTerraformFrontier,verifyTerraformFrontier} from './mme-terraform-frontier.js';
import {validateAsteroidContent,produceAsteroidMine,verifyAsteroidMine} from './mme-asteroid-mine.js';
import {validateIceMoonContent,produceIceMoon,verifyIceMoon} from './mme-ice-moon.js';
import {validateFungalBasinContent,produceFungalBasin,verifyFungalBasin} from './mme-fungal-basin.js';
import {validateMartianContent,produceMartianPlain,verifyMartianPlain} from './mme-martian-plain.js';
// Only completed T17 Worlds opt in. Later World owners extend this dispatcher.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { produceLunarBase, verifyLunarBase } from './mme-lunar-base.js';
import { typedTileMapOutputHash } from './mme-typed-output-hash.js';
export const planetDigest = value => mmeSha256Hex(canonicalMMESerialize(value));
export function planetError(message) { const error = new TypeError(`T17: ${message}`); error.code='E_PLANET_CONTENT'; throw error; }
const exact = (v,keys) => v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length===keys.length && keys.every(k=>Object.hasOwn(v,k));
export function validatePlanetContent(p,logicalWorldId=null) {
  if(p?.world==='W06')return validateTerraformContent(p,logicalWorldId);
  if(p?.world==='W05')return validateAsteroidContent(p,logicalWorldId);
  if(p?.world==='W04')return validateIceMoonContent(p,logicalWorldId);
  if(p?.world==='W03')return validateFungalBasinContent(p,logicalWorldId);
  if(p?.world==='W02')return validateMartianContent(p,logicalWorldId);
  if (!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source']) || p.schemaVersion!=='t17-planet-content-v1' || p.world!=='W01' || p.geographyPreset!=='G11' || logicalWorldId && logicalWorldId!=='mme-17-01') planetError('implemented W01/G11 identity required');
  if (!Array.isArray(p.chapters) || p.chapters.length!==3 || p.chapters.some(s=>typeof s!=='string'||!s||s.length>80) || p.destinationLandmarkId!=='crater-survey-console' || p.landmarkAsset!=='core:obstacle-navigation-console' || !Array.isArray(p.places) || p.places.length!==1 || p.places.some(x=>!exact(x,['id','nameJa','asset']) || x.id!==p.destinationLandmarkId || x.asset!==p.landmarkAsset || !x.nameJa)) planetError('three Floors and genuine survey-base purpose required');
  const s=p.source;
  if (!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates']) || s.pipelineId!=='PL31' || s.file!=='authoring/mme/content/sources/t17-lunar-pl31.v1.json' || !/^[a-f0-9]{64}$/.test(s.fileSha256) || s.projectionRevision!=='pl31-lunar-shelves-v1' || !Array.isArray(s.templates) || s.templates.length!==6) planetError('sealed whole PL31 source required');
  for (const [n,t] of s.templates.entries()) {
    if (!exact(t,['id','width','height','rows','rawOutputHash','artifactContentHash','doorSidecarSha256','buildReceiptSha256','buildSeed','definitionHash','work']) || t.id!==`t17-lunar-${n+1}` || ![6,8,10,12].includes(t.width) || ![6,8,10,12].includes(t.height) || !Array.isArray(t.rows) || t.rows.length!==t.height || t.rows.some(r=>typeof r!=='string'||r.length!==t.width||!/^[0-5]+$/.test(r)) || ['rawOutputHash','artifactContentHash','doorSidecarSha256','buildReceiptSha256','definitionHash'].some(k=>!/^[a-f0-9]{64}$/.test(t[k]))) planetError('bounded source template differs');
    if (typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data:t.rows.flatMap(r=>[...r].map(Number))}})!==t.rawOutputHash) planetError('original typed WFC Raw changed');
  }
  // The final source hash pins are filled from the genuinely executed builder.
  if (s.fileSha256!=='334d123b01514a0cd19c540de4177408091a4487465beacccfd91dd380412731' || planetDigest(s.templates)!=='2542b9ec8022a0ba2ce65dec1f94ee79d2cc2fc152c3aa2f62e758c0f904ca29') planetError('complete immutable source/provenance differs');
  return p;
}
export function requirePlanetFoundation(contract) {
  if (contract?.schemaVersion!=='mme-foundation-v1'||contract.generationVersion!=='mme-generation-v2') planetError('explicit new generation v2 required');
}
export function producePlanetContent(fragment,options) { validatePlanetContent(options.profile); return options.profile.world==='W06'?produceTerraformFrontier(fragment,options):options.profile.world==='W05'?produceAsteroidMine(fragment,options):options.profile.world==='W04'?produceIceMoon(fragment,options):options.profile.world==='W03'?produceFungalBasin(fragment,options):options.profile.world==='W02'?produceMartianPlain(fragment,options):produceLunarBase(fragment,options); }
export function verifyPlanetContent(fragment,profile,goal,landmarks) { validatePlanetContent(profile); return profile.world==='W06'?verifyTerraformFrontier(fragment,profile,goal,landmarks):profile.world==='W05'?verifyAsteroidMine(fragment,profile,goal,landmarks):profile.world==='W04'?verifyIceMoon(fragment,profile,goal,landmarks):profile.world==='W03'?verifyFungalBasin(fragment,profile,goal,landmarks):profile.world==='W02'?verifyMartianPlain(fragment,profile,goal,landmarks):verifyLunarBase(fragment,profile,goal,landmarks); }
