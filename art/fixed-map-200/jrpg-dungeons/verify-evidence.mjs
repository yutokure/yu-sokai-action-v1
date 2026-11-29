// Read-only final audit: current source/package/evidence fingerprints and scope.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {build,ROOT,REPORT,OUTPUT,SOURCE} from './build.mjs';
import {sha,archive} from './qa.mjs';
const read=async p=>JSON.parse(await readFile(path.join(ROOT,p),'utf8'));
const sources=await build(true),mechanical=await read(`${REPORT}/mechanical-summary.json`),browser=await read(`${REPORT}/browser-summary.json`),pack=await read(`${REPORT}/pack-review.json`);
assert.equal(browser.maps.length,10);assert.equal(mechanical.mapCount,10);assert.equal(pack.contentLocalFindings.length,0);
const catalog=await readFile(path.join(ROOT,'docs/FIXED_MAP_200_CONTENT_CATALOG.md'),'utf8');
for(const s of sources){
 assert.ok(catalog.includes(`**${s.canonicalId}** — ${s.name}`));
 const m=mechanical.maps.find(m=>m.qualifiedId.endsWith(`:${s.id}`)),b=await read(`${REPORT}/${s.id}/browser.json`),r=await read(`${REPORT}/${s.id}/review.json`);
 assert.equal(sha(await readFile(path.join(ROOT,OUTPUT,'maps',`${s.id}.json`))),m.mapSha256);assert.equal(b.mapSha256,m.mapSha256);
 assert.equal(sha(await readFile(path.join(ROOT,SOURCE,`${s.id}.layout.json`))),m.sourceSha256);
 assert.equal(b.captureSourceCommit,browser.captureSourceCommit);assert.equal(r.verdict,'SELF_QA_PASS / REVIEW_PENDING');
 assert.equal(b.collisionMismatches,0);assert.equal(b.terrainMismatches,0);assert.equal(b.analysis.components,1);assert.equal(b.analysis.pass,true);assert.ok(b.movement.observedNetDisplacement>=5);
 assert.equal(b.diagnostics.diagnostics.atlasFailedFallbacks,0);assert.equal(b.diagnostics.diagnostics.atlasMissingKeyFallbacks,0);assert.ok(b.diagnostics.diagnostics.renderPathCounts.atlas>0);assert.ok(b.diagnostics.audioRuntime.handles>0);
 for(const f of Object.values(b.files))assert.equal(sha(await readFile(path.join(ROOT,f.file))),f.sha256);
}
for(const m of mechanical.archives){const p=await archive(m.directory);assert.equal(sha(p.bytes),m.sha256);assert.equal(browser.archives.find(x=>x.directory===m.directory).sha256,m.sha256);}
assert.deepEqual(browser.errors.pageErrors,[]);
const changed=execFileSync('git',['diff','--name-only','8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').filter(Boolean);
const prefixes=[`${SOURCE}/`,`${OUTPUT}/`,`${REPORT}/`];assert.ok(changed.every(f=>prefixes.some(p=>f.startsWith(p))));
assert.equal(pack.verdict,'EXTERNAL_BLOCKER');assert.equal(pack.independentReview,'PENDING');assert.equal(pack.physicalAndroid,null);
const index=await read(`${REPORT}/evidence-index.json`);for(const row of index.files)assert.equal(sha(await readFile(path.join(ROOT,row.path))),row.sha256,row.path);
console.log(`FM-12 final audit PASS: ten identities, source/archive/image hashes, runtime collision, movement, audio, declared atlas; ${index.files.length} indexed files; owned diff only.`);
console.log('Certification EXTERNAL_BLOCKER; independent content review PENDING.');
