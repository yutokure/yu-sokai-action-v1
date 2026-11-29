// World-owned replay contract: preserve original banks and all executable
// outputs, while identifying the exact adopted-main lab/observer source pins.
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const policyFile='authoring/mme/g14-source-replay-adoption.v1.json';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function assertSourceReplay(actual,stored,policy,world) {
 const pins=policy.worlds[world];assert.ok(pins,'Explicit World replay pins required');
 const next=structuredClone(actual);
 for(const [file,pin] of Object.entries(pins)){
  assert.equal(stored.inputHashes[file],pin.original,`Original source pin: ${file}`);
  assert.equal(actual.inputHashes[file],pin.adopted,`Adopted source pin: ${file}`);
  next.inputHashes[file]=pin.original;
 }
 assert.deepEqual(next,stored,'All original typed Raw, receipt, pipeline, seed and other input pins must reproduce exactly');
}
export async function verifySourceReplay(actual,stored,world){
 const policy=JSON.parse(await fs.readFile(policyFile));
 assert.equal(policy.schemaVersion,'g14-source-replay-adoption-v1');
 assert.equal(sha(await fs.readFile(fileURLToPath(import.meta.url))),policy.verifierSha256);
 assertSourceReplay(actual,stored,policy,world);
}
