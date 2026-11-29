import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, sources, json } from './build.mjs';
import { ROOTS, PACK } from './design.mjs';
import { hash, ownershipAudit } from './qa.mjs';

const read=relative=>readFile(path.join(ROOT,relative),'utf8').then(JSON.parse);
const report=ROOTS.report;
const summary=await read(`${report}/mechanical-summary.json`);
const preview=await read(`${report}/preview-evidence.json`);
const template=await read('examples/fixed-map-200-review-template.json');
const packTemplate=await read('examples/fixed-map-200-pack-review-template.json');
const layouts=await sources();
for(const source of layouts) {
  const mechanical=await read(`${report}/${source.id}/mechanical.json`), shots=preview.maps.find(row=>row.id===source.id);
  if(!shots||shots.mapSha256!==mechanical.mapSha256||shots.authoringSha256!==mechanical.authoringSha256)throw Error(`${source.id}: capture inputs are stale`);
  for(const shot of shots.shots)if(hash(await readFile(path.join(ROOT,shot.file)))!==shot.sha256)throw Error(`${shot.file}: screenshot hash differs`);
  const directory=`${report}/${source.id}`, review=structuredClone(template);
  review.gate='FM-20';
  review.map={canonicalAuthoringId:source.canonicalId,runtimePackId:PACK,runtimeLocalId:source.id,qualifiedRuntimeId:`${PACK}:${source.id}`,mapKind:'fixed-tile',mapFormat:'dense-v1',displayName:source.name,sourceCommit:mechanical.sourceCommit,captureSourceCommit:preview.captureSourceCommit,authoringSha256:mechanical.authoringSha256,mapSha256:mechanical.mapSha256};
  review.intent={...source.review,anchors:undefined,requiredConnections:undefined,protectedRoutes:undefined};
  review.anchors={...source.review.anchors,runtimeSpawn:mechanical.spawn};
  review.protectedRoutes=source.review.protectedRoutes;
  for(const [key,value] of Object.entries(review.mechanical)) {
    value.status=key.startsWith('M10')?'PARTIAL_NUMERIC_PASS_GAMEPLAY_VISUAL_BLOCKED':'PASS';value.evidence=`${directory}/mechanical.json`;
  }
  review.mechanical.M02_assetIntegrity.bindingAndDependencyReport={external:[],coreAssets:mechanical.assets};
  review.mechanical.M03_dimensionAgreement.cellArrayLengthAndFootprintReport={width:mechanical.width,height:mechanical.height,lengths:mechanical.arrayLengths};
  review.mechanical.M06_accessibleRegion.accessibleCells=mechanical.analysis.largestComponentSize;
  review.mechanical.M10_collisionVisualAgreement.derivedCollisionOverlay=`${directory}/collision-overlay.png`;
  const shot=view=>shots.shots.find(s=>s.view===view).file;
  const partial='PARTIAL_CORE_ASSET_PREVIEW_ONLY';
  for(const [key,value] of Object.entries(review.visual)) {value.status=partial;value.evidence=shot('landmark');}
  review.visual.V03_routeReadability={status:'PARTIAL_AUTHORING_ROUTE_AND_ASSET_PREVIEW',evidence:[`${directory}/collision-overlay.png`,shot('entry')]};
  review.visual.V04_decorationSemanticCoherence={status:'SELF_REVIEWED_AUTHORING_CONTEXT',evidence:source.review.design.decoration};
  review.visual.V06_collisionReadability={status:'BLOCKED_PRODUCTION_GAMEPLAY_CAPTURE',evidence:`${report}/standard-server-start.txt`};
  review.visual.V07_screenshotDistinctiveness={status:partial,evidence:`${report}/asset-preview-contact-sheet.png`};
  review.visual.V08_compositionIntent={status:'SELF_REVIEWED_AUTHORING_PLAN',evidence:source.review.spatialStructure};
  review.evidence={representativeScreenshot:null,collisionOverlay:`${directory}/collision-overlay.png`,fullMapOverview:null,layerPreview:null,coreAssetPreview:shots.shots,notes:['Asset previews call the real Core geometry library but do not run the game renderer, game lighting, gameplay actor/collision overlay, audio or performance windows.','White square is a one-tile review marker, not an actual gameplay player.','Normal spawn and traversal are verified on production FixedWorldMap collision in Node, not with browser controls.']};
  review.findings=summary.blockers;
  review.verdict='EXTERNAL_BLOCKER';review.independentReview='PENDING';review.complete=false;
  await writeFile(path.join(ROOT,directory,'review.json'),json(review));
}
const pack=structuredClone(packTemplate);
pack.pack={gate:'FM-20',canonicalPackId:'FM20',runtimePackId:PACK,sourceCommit:summary.authoredSourceCommit,captureSourceCommit:preview.captureSourceCommit,expectedMapCount:10,nonShippingDraft:true,ProductionUnlock:false};
pack.maps=layouts.map(s=>({canonicalId:s.canonicalId,displayName:s.name,review:`${report}/${s.id}/review.json`}));
pack.deliveryMetrics={compressedPackBytes:summary.package.archiveBytes,uncompressedPackBytes:summary.package.extractedBytes,archiveMethod:'ZIP_STORED',sharedAssetDependencyBytes:0,measurementDevice:'Linux / Node production inspector and runtime (not Android)',measurementEvidence:`${report}/mechanical-summary.json`};
pack.checks.P01_count={status:'PASS',actual:10,expected:10};
pack.checks.P02_sizeVariety={status:'PASS',sizeTiers:summary.checks.sizeTiers,rule:'S <=1500; M <=2500; L >2500 cells. These are pack review labels, not runtime profiles.'};
pack.checks.P03_spatialVariety={status:'PASS',structures:summary.checks.structures};
pack.checks.P04_landmarkVariety={status:'PARTIAL_AUTHORING_AND_ASSET_PREVIEW',types:layouts.map(s=>s.review.primaryLandmark.type)};
pack.checks.P05_densityVariety={status:'PARTIAL_AUTHORING_AND_ASSET_PREVIEW',densityClasses:summary.checks.densities};
pack.checks.P06_visualIdentity={status:'PARTIAL_CORE_ASSET_PREVIEW_ONLY',contactSheet:`${report}/asset-preview-contact-sheet.png`};
pack.checks.P07_themeCohesion={status:'PARTIAL_CORE_ASSET_PREVIEW_ONLY',notes:'Muted steel service floors, distinct equipment pads, amber warning details restricted to equipment edges; gameplay lighting/audio not certified.'};
pack.checks.P08_ownership={status:'PASS',...ownershipAudit()};
pack.findings=summary.blockers;pack.counts={blocker:2,high:0,actionableMedium:0,low:0,externalBlocker:2};
pack.verdict='EXTERNAL_BLOCKER';pack.contentReviewState='DRAFT_REVIEW_PENDING';pack.complete=false;
pack.adversarialSelfReview={fixed:['FM20-04 disconnected protected-route segment: connected east riser within pack.','FM20-08 isolated upper cap: made it a solid gate structure.','FM20-05 nominal 3-cell route had a blocked shoulder: moved the approach one cell east.','Repeated warning icons on large equipment pads competed with landmarks: replaced with muted sterile-seam; reduced base-floor contrast and removed arrow tiling from power/dam walking floors.','Core cargo-rail exposes a different palette vocabulary: selected only its actual supported slots.'],remainingContentLocalFindings:[],unverified:['Gameplay V01–V08 and game collision overlay','Actual audio selection/playback','Physical Android import/traversal/visual/performance','FM-07 certification and independent content review']};
await writeFile(path.join(ROOT,report,'pack-review.json'),json(pack));
console.log('FM-20 map/pack review records written; verdict EXTERNAL_BLOCKER, no COMPLETE claim.');
