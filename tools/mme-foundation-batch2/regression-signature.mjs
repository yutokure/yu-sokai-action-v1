import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const CHANNELS = Object.freeze(['floorMask', 'wallMask', 'objectCollisionMask', 'biomeMap', 'floorMaterialMap', 'wallMaterialMap', 'objectMap', 'decorationMap', 'protectedRouteMask']);
export const BINDINGS = Object.freeze(['floorBindings', 'wallBindings', 'objectBindings', 'decorationBindings']);

// Reversible encoding: retain every float bit, typed-array constructor and
// ordered JSON array. Functions are rejected rather than silently omitted.
export function encode(value, seen = new WeakSet()) {
  if (value === undefined) return { $undefined: true };
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0) ? value : { $number: Object.is(value, -0) ? '-0' : String(value) };
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return { $bigint: String(value) };
  if (typeof value !== 'object') throw new TypeError(`Non-data regression value: ${typeof value}`);
  if (ArrayBuffer.isView(value)) return { $typed: value.constructor.name, length: value.length,
    dataBase64: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64') };
  if (value instanceof ArrayBuffer) return { $buffer: Buffer.from(value).toString('base64') };
  if (seen.has(value)) throw new TypeError('Cyclic regression data');
  seen.add(value);
  let result;
  if (Array.isArray(value)) result = value.map(child => encode(child, seen));
  else if (value instanceof Map) result = { $map: [...value.entries()].map(([key, child]) => [encode(key, seen), encode(child, seen)]) };
  else if (value instanceof Set) result = { $set: [...value].map(child => encode(child, seen)) };
  else result = Object.fromEntries(Object.keys(value).sort().map(key => [key, encode(value[key], seen)]));
  seen.delete(value);
  return result;
}
export const jsonBytes = value => Buffer.from(JSON.stringify(encode(value)) + '\n');
export const digest = value => sha256(jsonBytes(value));

export function fragmentSnapshot(fragment) {
  const channels = {};
  for (const key of CHANNELS) {
    if (!ArrayBuffer.isView(fragment[key])) throw new TypeError(`Missing actual FinalMap channel ${key}`);
    channels[key] = fragment[key];
  }
  return { bounds: fragment.bounds, channels,
    bindings: Object.fromEntries(BINDINGS.map(key => [key, fragment[key]])), compatibility: fragment.compatibility };
}

export function channelSignatures(fragment) {
  return Object.fromEntries(CHANNELS.map(key => {
    const value = fragment[key];
    return [key, { type: value.constructor.name, length: value.length,
      sha256: sha256(Buffer.from(value.buffer, value.byteOffset, value.byteLength)) }];
  }));
}

export async function sourceSnapshot(sourceRoot) {
  const git = async args => (await execute('git', args, { cwd: sourceRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })).stdout.trim();
  const paths = [...new Set((await git(['ls-files', '-c', '-o', '--exclude-standard', '--',
    'src', 'tools/mega-mega-expansion', 'tools/mme-foundation/collection-runtime.mjs', 'authoring/mme', 'schemas', 'assets/hero-assets.generated.js'])).split('\n').filter(Boolean))].sort();
  const files = await Promise.all(paths.map(async relative => ({ path: relative, sha256: sha256(await fs.readFile(path.join(sourceRoot, relative))) })));
  return { root: sourceRoot, head: await git(['rev-parse', 'HEAD']), sourceTree: await git(['rev-parse', 'HEAD:src']),
    dirty: await git(['status', '--short', '--untracked-files=no']), sha256: sha256(Buffer.from(JSON.stringify(files))), files };
}

// Independently measure actual final collision, not the producer's pass flag.
export function physicalChecks(result, goal = result.mmeGoalIntegration) {
  const fragment = result.world.fragment;
  if (goal?.status !== 'POSTWRITE_VERIFIED') throw new TypeError('Actual MME goal was not postwrite verified');
  const { width, height } = fragment.bounds, n = width * height;
  const index = point => {
    if (!point || !Number.isInteger(point.x) || !Number.isInteger(point.y) || point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) throw new RangeError('Goal coordinate outside final Host grid');
    return point.y * width + point.x;
  };
  const open = i => fragment.floorMask[i] && !fragment.wallMask[i] && !fragment.objectCollisionMask[i];
  // The signed fungal exit certificate names its local target exitCell. K1's
  // semantic river source is a distinct target contract: its cardinal player
  // approach must be reachable; the source itself need not be walkable.
  const targetCell = goal.source === 'mme-fungal-assembly-exit-v1' ? goal.exitCell : goal.target;
  const start = index(goal.spawn), target = index(targetCell), stairs = index(goal.stairs);
  if (!open(start)) throw new TypeError('Final spawn is blocked');
  const distance = new Int32Array(n).fill(-1), queue = [start]; distance[start] = 0;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor], x = i % width, y = Math.floor(i / width);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const xx = x + dx, yy = y + dy, j = yy * width + xx;
      if (xx < 0 || xx >= width || yy < 0 || yy >= height || !open(j) || distance[j] >= 0) continue;
      distance[j] = distance[i] + 1; queue.push(j);
    }
  }
  const semanticSource = goal.kind === 'k1-source';
  if (semanticSource && Math.abs(targetCell.x - goal.stairs.x) + Math.abs(targetCell.y - goal.stairs.y) !== 1) throw new TypeError('K1 source approach is not cardinal-adjacent');
  if ((!semanticSource && distance[target] < 0) || distance[stairs] < 0) throw new TypeError('Actual final goal/stairs is unreachable');
  for (const point of goal.route) if (!open(index(point))) throw new TypeError('Actual final goal route is blocked');
  return { reachableCells: queue.length, targetDistance: distance[target], stairsDistance: distance[stairs],
    targetContract: semanticSource ? 'semantic-k1-source-with-reachable-cardinal-approach' : 'passable-certified-target',
    targetCoordinateField: goal.source === 'mme-fungal-assembly-exit-v1' ? 'exitCell' : 'target',
    protectedRouteCells: fragment.protectedRouteMask.reduce((sum, bit) => sum + Number(Boolean(bit)), 0) };
}

export function resultSnapshot(run, observedSources, identities, runtime, observedGoal = run.result.mmeGoalIntegration) {
  const result = run.result, fragment = result.world.fragment, view = result.geographyView;
  const snapshots = rows => Object.fromEntries(Object.entries(rows || {}).map(([id, row]) => [id, row?.snapshot ?? row]));
  const fields = snapshots(view?.fieldSnapshots);
  if (!Object.keys(fields).length) throw new TypeError('Actual Geography Field snapshots were not observed');
  const geography = { landmass: view?.landmassSnapshot ?? view?.landmass?.snapshot,
    fields, primary: view?.primaryNaturalFeatures ?? snapshots(view?.primaryNetworks),
    secondary: view?.secondaryFeatures ?? snapshots(view?.secondaryNetworks),
    biomeArchitecture: view?.biomeArchitecture?.snapshot ?? view?.biomeAssignment,
    ecotones: snapshots(view?.ecotonePlans), settlementIntent: view?.settlementIntent };
  const receipts = Object.fromEntries(['mmeNatureContent', 'mmeWorldTreeContent', 'mmeMythContent', 'mmeFairyTaleContent', 'mmeJapaneseContent',
    'mmeLocalAssembly', 'mmeLandmarkIntegration', 'mmeSpatialIntegration', 'mmeCompositeIntegration', 'mmeK1TerminalIntegration'].filter(key => result[key] !== undefined).map(key => [key, result[key]]));
  const scene = result.visualScene ? runtime.resource('visualScene', result.visualScene) : null;
  const audio = result.audioScene ? runtime.resource('audioScene', result.audioScene) : null;
  if (!scene || !audio) throw new TypeError('Actual selected Scene/audio is unresolved');
  const payload = { fragment: fragmentSnapshot(fragment), goal: observedGoal,
    geography, sources: observedSources, receipts, identities,
    presentation: { visualScene: result.visualScene, audioScene: result.audioScene, scene, audio },
    quality: result.qualityGate, experience: result.experienceGate, repair: result.repairMetadata };
  const signatures = { channels: channelSignatures(fragment), bindings: digest(payload.fragment.bindings),
    finalMap: observedGoal.finalMapSHA, fragment: digest(payload.fragment), goal: digest(payload.goal),
    fields: Object.fromEntries(Object.entries(fields).map(([id, value]) => [id, digest(value)])), geography: digest(geography),
    rawSources: digest(observedSources), sourceSeeds: digest(observedSources.map(row => ({ kind: row.kind, id: row.id, seed: row.seed, bounds: row.bounds }))),
    receipts: digest(receipts), identities: digest(identities), presentation: digest(payload.presentation), quality: digest(payload.quality),
    experience: digest(payload.experience), repair: digest(payload.repair) };
  return { payload, signatures, physical: physicalChecks(result, observedGoal), fields: Object.keys(fields).length };
}
