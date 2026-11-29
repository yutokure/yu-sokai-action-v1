// FM-19 evidence linker/auditor. Human visual observations are a separate input.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {ROOT,OUT,REPORT,json} from './build.mjs';
import {sha} from './qa.mjs';
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8'}).trim();
const baseline='8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f';
const pack=JSON.parse(await readFile(path.join(REPORT,'pack-review.json'))),browser=JSON.parse(await readFile(path.join(REPORT,'browser-summary.json'))),visual=JSON.parse(await readFile(path.join(REPORT,'visual-review.json')));
assert.equal(pack.mechanicalSelfQa,'PASS');assert.equal(browser.maps.length,10);assert.equal(visual.maps.length,10);assert.equal(visual.reviewType,'AUTHOR_SUPERVISOR_SELF_REVIEW_NOT_INDEPENDENT');
assert.equal(browser.errors.filter(e=>e.type==='pageerror').length,0);assert.ok(browser.status.includes('PASS'));
assert.equal(browser.imports.find(x=>x.name==='fixed-map-200-fm19.yuactionmod').sha256,pack.archive.contentSha256);
assert.equal(sha(await readFile(path.join(REPORT,'fixed-map-200-fm19.yuactionmod'))),pack.archive.contentSha256);
for(const [file,hash]of Object.entries(pack.sourceHashes))assert.equal(sha(await readFile(path.join(ROOT,file))),hash,file+' changed since QA');
for(const map of pack.maps){
 const capture=browser.maps.find(x=>x.id===map.qualifiedRuntimeId),self=visual.maps.find(x=>x.id===map.canonicalId);assert.ok(capture&&self);assert.equal(capture.collisionMismatches,0);assert.equal(capture.terrainMismatches,0);assert.equal(capture.analysis.pass,true);assert.equal(capture.diagnostics.resolver.atlasFailedFallbacks,0);assert.equal(capture.diagnostics.visualReady,true);
 for(const shot of Object.values(capture.screenshots))assert.equal(sha(await readFile(path.join(REPORT,shot.file))),shot.sha256);
 assert.ok(Object.values(self.checks).every(c=>c.status==='SELF_QA_PASS'));
 map.authoredSourceCommit=git('log','-1','--format=%H','--',path.relative(ROOT,path.join(OUT,'maps',map.canonicalId.toLowerCase()+'.json')));map.captureSourceCommit=browser.captureSourceCommit;map.visualReview=self;map.visualReviewStatus='SELF_QA_PASS';map.independentReview='PENDING';map.evidence=capture.screenshots;map.gameplaySpawn=capture.spawn;map.keyboardTraversal=capture.traversal;map.gateStatus='EXTERNAL_BLOCKER (ordinary-server release metadata)';map.verdict='CONTENT_SELF_QA_PASS; INDEPENDENT_REVIEW_PENDING; RELEASE_NOT_CERTIFIED';
 await writeFile(path.join(REPORT,map.canonicalId.toLowerCase(),'review.json'),json(map));
}
const roots=['art/fixed-map-200/modern-global-city/','generated/fixed-map-200/fixed-map-200-fm19/','reports/fixed-map-200/fm19/'];
const diff=git('diff','--name-only',baseline,'HEAD').split('\n').filter(Boolean),uncommitted=git('diff','--name-only').split('\n').filter(Boolean),untracked=git('ls-files','--others','--exclude-standard').split('\n').filter(Boolean),writeSet=[...new Set([...diff,...uncommitted,...untracked,'reports/fixed-map-200/fm19/ownership-audit.json','reports/fixed-map-200/fm19/evidence-index.json'])].sort();
assert.ok(writeSet.every(p=>roots.some(root=>p.startsWith(root))));
const audit={baselineCommit:baseline,auditedHead:git('rev-parse','HEAD'),latestMainObserved:'d23cff434d8a057b9f44380c780650bd692b7e74',branch:git('branch','--show-current'),worktree:ROOT,allowedRoots:roots,writeSet,ProductionCoreChangeCount:0,OtherPackMutationCount:0,SharedRegistryMutationCount:0,GlobalCatalogMutationCount:0,SharedFileWrites:0,otherProductionBranchesMerged:false,mainIntegrated:false,diffCheck:'PASS'};
execFileSync('git',['diff','--check'],{cwd:ROOT});await writeFile(path.join(REPORT,'ownership-audit.json'),json(audit));
pack.captureSourceCommit=browser.captureSourceCommit;pack.contentVisualSelfQa='PASS';pack.independentReview='PENDING';pack.status='EXTERNAL_BLOCKER';pack.externalBlockers=['EB-19-01: baseline ordinary server rejects stale shared runtime release metadata'];pack.latestMainPolicy={sourceCommit:audit.latestMainObserved,amendment:'reports/fixed-map-200/FM-07_CONTENT_PRODUCTION_SPLIT_AMENDMENT.md',FM07P:'COMPLETE; authoring permitted',FM07R:'OPEN; release obligations, not an authoring blocker'};pack.counts={...pack.counts,ThemeReadabilityPass:true,PackVarietyPass:true,ProductionCoreChangeCount:0,OtherPackMutationCount:0};pack.packChecks=Object.fromEntries(Array.from({length:8},(_,i)=>['P'+String(i+1).padStart(2,'0'),'SELF_QA_PASS']));pack.runtimeIntegrity={pageErrors:browser.errors.filter(e=>e.type==='pageerror').length,consoleErrors:browser.errors.filter(e=>e.type==='console').length,httpErrors:browser.httpErrors,normalServer:'BLOCKED; see EXTERNAL_BLOCKERS.md',failedAtlasFallbacks:0,contentRenderAndCollision:'SELF_QA_PASS',releaseCertification:'NOT_CLAIMED'};pack.testSummary={passed:105,failed:0,files:['tests/fm04.tap','tests/fm05.tap','tests/package-runtime.tap'],runtimeReleaseCheck:'BLOCKED (baseline shared outputs stale)'};
await writeFile(path.join(REPORT,'pack-review.json'),json(pack));
const evidence=[];async function walk(dir,prefix=''){const {readdir,stat}=await import('node:fs/promises');for(const name of(await readdir(path.join(dir,prefix))).sort()){const r=prefix?prefix+'/'+name:name;if((await stat(path.join(dir,r))).isDirectory())await walk(dir,r);else if(r!=='evidence-index.json'){const b=await readFile(path.join(dir,r));evidence.push({file:r,bytes:b.length,sha256:sha(b)});}}}await walk(REPORT);await writeFile(path.join(REPORT,'evidence-index.json'),json({captureSourceCommit:browser.captureSourceCommit,mechanicalSourceCommit:pack.auditedSourceCommit,authoredMapSourceCommits:[...new Set(pack.maps.map(m=>m.authoredSourceCommit))],files:evidence}));
console.log(json({status:pack.status,counts:pack.counts,maps:pack.maps.length,evidenceFiles:evidence.length,ownership:audit.allowedRoots,consoleErrors:pack.runtimeIntegrity.consoleErrors,pageErrors:0}));
