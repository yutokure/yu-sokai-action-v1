import {validateSeedContent,produceSeedStorage,verifySeedStorage} from './mme-seed-storage.js';
import {validateMaintenanceContent,produceClockMaintenance,verifyClockMaintenance} from './mme-clock-maintenance.js';
import {validateGrainContent,produceGrainBoundaries,verifyGrainBoundaries} from './mme-grain-boundaries.js';
import {validateFibreContent,produceFibreBundles,verifyFibreBundles} from './mme-fibre-bundles.js';
import {validateHyphalContent,produceHyphalWeb,verifyHyphalWeb} from './mme-hyphal-web.js';
// T22 is an opt-in spatial analogy. These finite chambers do not simulate cells.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceCellMembranes, verifyCellMembranes } from './mme-cell-membranes.js';
export const MICROSCOPIC_CONTENT_SCHEMA = 't22-microscopic-content-v1';
export function microscopicError(message) { const e = new TypeError(`T22: ${message}`); e.code = 'E_MICROSCOPIC_CONTENT'; throw e; }
const exact = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
export function requireMicroscopicFoundation(contract) {
  if (!exact(contract, ['schemaVersion', 'generationVersion']) || contract.schemaVersion !== 'mme-foundation-v1' || contract.generationVersion !== 'mme-generation-v2') microscopicError('explicit generation v2 required');
}
export function validateMicroscopicContent(p, id = null) {
  if(p?.world==='W06')return validateSeedContent(p,id);
  if(p?.world==='W05')return validateMaintenanceContent(p,id);
  if(p?.world==='W04')return validateGrainContent(p,id);
  if(p?.world==='W03')return validateFibreContent(p,id);
  if(p?.world==='W02')return validateHyphalContent(p,id);
  if (!exact(p, ['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source']) || p.schemaVersion !== MICROSCOPIC_CONTENT_SCHEMA || p.world !== 'W01' || p.geographyPreset !== 'G34' || id && id !== 'mme-22-01') microscopicError('implemented World01/G34 identity required');
  if (!Array.isArray(p.chapters) || p.chapters.length !== 3 || p.chapters.some(v => typeof v !== 'string' || !v || v.length > 80)) microscopicError('three bounded physical Floor distributions required');
  if (p.destinationLandmarkId !== 'nuclear-vestibule' || p.landmarkAsset !== 'core:obstacle-biotech-pod' || !Array.isArray(p.places) || p.places.length !== 1) microscopicError('physical nucleus vestibule focus required');
  for (const r of p.places) if (!exact(r, ['id','nameJa','asset']) || r.id !== p.destinationLandmarkId || r.asset !== p.landmarkAsset || typeof r.nameJa !== 'string' || !r.nameJa || r.nameJa.length > 80 || CORE_VISUAL_LIBRARY.asset(r.asset).kind !== 'object') microscopicError('invalid internal focus');
  const s = p.source;
  if (!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision']) || s.pipelineId !== 'PL41' || s.file !== 'authoring/mme/pipelines/pipeline-library.v1.json' || !/^[a-f0-9]{64}$/.test(s.fileSha256) || s.bindingId !== 'w01-cell-matrix' || s.resourceRef !== 'mega-mega-expansion-t22:pl41-cell-matrix' || s.projectionRevision !== 'pl41-permeable-cell-chambers-v1') microscopicError('genuine bounded Raw PL41 source required');
  return p;
}
export function produceMicroscopicContent(f, o) { validateMicroscopicContent(o.profile); return o.profile.world==='W06'?produceSeedStorage(f,o):o.profile.world==='W05'?produceClockMaintenance(f,o):o.profile.world==='W04'?produceGrainBoundaries(f,o):o.profile.world==='W03'?produceFibreBundles(f,o):o.profile.world==='W02'?produceHyphalWeb(f,o):produceCellMembranes(f,o); }
export function verifyMicroscopicContent(f, p, g, l) { validateMicroscopicContent(p); return p.world==='W06'?verifySeedStorage(f,p,g,l):p.world==='W05'?verifyClockMaintenance(f,p,g,l):p.world==='W04'?verifyGrainBoundaries(f,p,g,l):p.world==='W03'?verifyFibreBundles(f,p,g,l):p.world==='W02'?verifyHyphalWeb(f,p,g,l):verifyCellMembranes(f,p,g,l); }
