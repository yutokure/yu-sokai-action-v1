import {validateGrassAirfield,produceGrassAirfield,verifyGrassAirfield} from './mme-grass-airfield.js';
import {validateBrokenHighway,produceBrokenHighway,verifyBrokenHighway} from './mme-broken-highway.js';
// Explicit T16 opt-in; no existing World acquires this contract.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import {validateFrozenHarbor,produceFrozenHarbor,verifyFrozenHarbor} from './mme-frozen-harbor.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import {validateFloodedArcades,produceFloodedArcades,verifyFloodedArcades} from './mme-flooded-arcades.js';
import {validateSandCity,produceSandCity,verifySandCity} from './mme-sand-city.js';
import { produceRootBoulevard, verifyRootBoulevard } from './mme-root-boulevard.js';
export const DECAY_CONTENT_SCHEMA = 't16-decay-content-v1';
export const decayDigest = v => mmeSha256Hex(canonicalMMESerialize(v));
export function decayError(message) { const e = new TypeError('T16: '+message); e.code='E_DECAY_CONTENT'; throw e; }
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validateDecayContent(p,id=null) {
  if(p?.world==='W06')return validateGrassAirfield(p,id);
  if(p?.world==='W05')return validateBrokenHighway(p,id);
  if(p?.world==='W04')return validateFrozenHarbor(p,id);
  if(p?.world==='W03')return validateFloodedArcades(p,id);
  if(p?.world==='W02')return validateSandCity(p,id);
  if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==DECAY_CONTENT_SCHEMA||p.world!=='W01'||id&&id!=='mme-16-01'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80))decayError('unsupported identity/chapters');
  if(!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.destinationLandmarkId!=='upheaved-crossing'||p.places[0].id!==p.destinationLandmarkId||p.landmarkAsset!=='core:obstacle-root-cluster'||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa||CORE_VISUAL_LIBRARY.asset(p.landmarkAsset).kind!=='object')decayError('required physical crossing identity differs');
  const s=p.source;
  if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','stamps'])||s.pipelineId!=='PL20'||s.file!=='authoring/mme/pipelines/stamps/pl20.stamps.json'||s.fileSha256!=='9f4bbc73f603023383dddf2e0757ef26fe02fcfd993c622e12fda46d7e1e6b64'||s.projectionRevision!=='pl20-boulevard-fracture-v2'||decayDigest(s.stamps)!=='7eb3d7d1458411bae5b92872992b36fb47fff7394416fb1762f1cf40a515f269')decayError('complete sealed PL20 source/provenance differs');
  return p;
}
export function requireDecayFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')decayError('explicit generation v2 required');}
export function produceDecayContent(f,o){validateDecayContent(o.profile);return o.profile.world==='W06'?produceGrassAirfield(f,o):o.profile.world==='W05'?produceBrokenHighway(f,o):o.profile.world==='W04'?produceFrozenHarbor(f,o):o.profile.world==='W03'?produceFloodedArcades(f,o):o.profile.world==='W02'?produceSandCity(f,o):produceRootBoulevard(f,o);}
export function verifyDecayContent(f,p,g,l){validateDecayContent(p);return p.world==='W06'?verifyGrassAirfield(f,p,g,l):p.world==='W05'?verifyBrokenHighway(f,p,g,l):p.world==='W04'?verifyFrozenHarbor(f,p,g,l):p.world==='W03'?verifyFloodedArcades(f,p,g,l):p.world==='W02'?verifySandCity(f,p,g,l):verifyRootBoulevard(f,p,g,l);}
