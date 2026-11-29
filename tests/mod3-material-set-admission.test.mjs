import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inspectYuActionMod3, disposeMod3Pack } from '../src/mods3/package-loader.js';
import { resolveMod3Set } from '../src/mods3/dependency-resolver.js';
import { Mod3Runtime } from '../src/mods3/runtime.js';
import { validateResource3 } from '../src/mods3/validation.js';
import { minimalManifest, storedZip } from './mod3-test-helpers.mjs';

const complete = () => ({ id: 'materials', floors: [{ id: 'floor', color: '#112233' }], walls: [{ id: 'wall', color: '#445566' }] });
const archive = materialSet => storedZip([['manifest.json', minimalManifest({ materialSets: [materialSet] })]]);

test('strict real ZIP admission rejects missing or empty material sides before resolver creation', async () => {
  for (const [floors, walls] of [[[], []], [complete().floors, []], [[], complete().walls], [undefined, complete().walls], [complete().floors, undefined]]) {
    const definition = { id: 'materials', ...(floors ? { floors } : {}), ...(walls ? { walls } : {}) };
    assert.throws(() => validateResource3('materialSet', definition), /floors|walls/);
    await assert.rejects(inspectYuActionMod3(archive(definition)), /floors|walls/);
  }
});

test('the published material schema requires both nonempty sides', async () => {
  const schema = JSON.parse(await readFile(new URL('../schemas/mod3/resources.schema.json', import.meta.url)));
  const shape = schema.$defs.materialSet.allOf[1];
  assert.deepEqual(shape.required, ['floors', 'walls']);
  for (const side of ['floors', 'walls']) assert.equal(shape.properties[side].minItems, 1);
});

test('a complete real ZIP loads normally and resolves both actual materials', async () => {
  const pack = await inspectYuActionMod3(archive(complete()));
  const runtime = new Mod3Runtime();
  try {
    runtime.load(await resolveMod3Set([pack], 4511));
    const resolver = runtime.createVisualResourceResolver();
    assert.equal(resolver.resolveBinding({ materialSet: 'synthetic-pack:materials', material: 'floor' }, { kind: 'floor' }).material.color, '#112233');
    assert.equal(resolver.resolveBinding({ materialSet: 'synthetic-pack:materials', material: 'wall' }, { kind: 'wall' }).material.color, '#445566');
  } finally {
    runtime.dispose?.();
    disposeMod3Pack(pack);
  }
});
