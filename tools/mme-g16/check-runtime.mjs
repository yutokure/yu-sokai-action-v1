// Verify the same authenticated, sealed runtime that normal startup selects.
// This may construct a missing derived cache, but never writes tracked inputs.
import { prepareManagedDistribution } from './prepare-distribution.mjs';
import { assertRuntimeReleaseFresh } from '../runtime-release.mjs';
try {
  const prepared = await prepareManagedDistribution();
  const checked = await assertRuntimeReleaseFresh({ root: prepared.runtimeDirectory });
  console.log(JSON.stringify({ ...checked, mode: '--check', inputContract: 'authenticated-managed-runtime-snapshot',
    generationId: prepared.generationId, runtimeDirectory: prepared.runtimeDirectory, trackedFilesWritten: [] }, null, 2));
} catch (error) { console.error(error.stack || error); process.exitCode = 1; }
