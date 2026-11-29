import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { requiredResourceFeatures } from '../src/mods3/resource-features.js';
import { MOD3_FEATURES, WORLDGEN45_FEATURES, WORLDGEN45_OPT_IN_FEATURES } from '../src/mods3/constants.js';
import { featureEffect, resourceFeatureScope } from '../src/worldgen45/mme-foundation-identity.js';
import { inspectYuActionMod3, disposeMod3Pack } from '../src/mods3/package-loader.js';
import { minimalManifest, storedZip } from './mod3-test-helpers.mjs';

const cases = [
  { key: 'completionABI', abi: 'wfc-overlapping-strict-v1', kind: 'wfc-overlapping', inputs: { sample: 'tile-map' }, outputs: { map: 'tile-map' } },
  { key: 'numericalABI', abi: 'poisson-disk-numeric-v2', kind: 'poisson-disk', inputs: { bounds: 'region-bounds' }, outputs: { points: 'point-set' } }
];
const kernel = row => ({ id: 'kernel', kind: row.kind, inputs: row.inputs, outputs: row.outputs, raw: true, playable: false, costClass: 'medium', budget: { iterations: 1 }, params: { [row.key]: row.abi } });

test('successor features are opt-in, inferred on every declaration and classified as generation plus execution', async () => {
  const schema = JSON.parse(await readFile(new URL('../schemas/mod3/manifest.schema.json', import.meta.url)));
  for (const row of cases) {
    assert.ok(MOD3_FEATURES.includes(row.abi));
    assert.ok(WORLDGEN45_OPT_IN_FEATURES.includes(row.abi));
    assert.ok(!WORLDGEN45_FEATURES.includes(row.abi));
    assert.ok(JSON.stringify(schema.properties.features).includes(row.abi));
    assert.equal(featureEffect(row.abi), 'generation-and-execution');
    for (const value of [row.abi, 'unknown-successor', null]) {
      const params = { [row.key]: value };
      assert.ok(requiredResourceFeatures('algorithmKernel', { params }).includes(row.abi));
      assert.ok(requiredResourceFeatures('algorithmPipeline', { nodes: [{ id: 'node', params }] }).includes(row.abi));
    }
    assert.ok(!requiredResourceFeatures('algorithmKernel', { params: {} }).includes(row.abi));
    assert.ok(resourceFeatureScope(kernel(row), 'algorithmKernel').includes(row.abi));
  }
});

test('strict real ZIP inspection requires declared successor capabilities and rejects wrong kind or version', async () => {
  for (const row of cases) {
    const manifest = minimalManifest({ minimumRuntime: '4.5.0', features: ['algorithm-kernels-v1'], algorithmKernels: [kernel(row)] });
    const file = value => storedZip([['manifest.json', value]]);
    await assert.rejects(inspectYuActionMod3(file(manifest)), new RegExp(row.abi));
    const valid = structuredClone(manifest); valid.features.push(row.abi);
    const pack = await inspectYuActionMod3(file(valid)); disposeMod3Pack(pack);
    for (const change of [k => { k.kind = 'value-noise'; }, k => { k.params[row.key] = 'wrong-version'; }]) {
      const bad = structuredClone(valid); change(bad.algorithmKernels[0]);
      await assert.rejects(inspectYuActionMod3(file(bad)), /ABI|only supported|requires|unsupported/);
    }
  }
});
