// MEX-11.6 AMEND-v2 mme-writer-execution-receipt-v1 (ADOPTED-DESIGN-CONTRACT-v2
// section 5). Records the ACTUAL ordered writer invocations on one W05-G
// assembly's declared trace scope (its executed 16x16 source scope): for every
// observed writer the per-channel cells it applied, before/after values,
// same-value vs changed writes, explicit owner transfers, undeclared changes,
// and any drift between observed writers. It is not a second WriterRegistry:
// K1 protected-prefix evidence stays with K1_WRITER_REGISTRY, which is only
// linked by hash. The expected fungal ledger is compared against this receipt
// as an assertion; it never stands in for an execution event.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { K1_WRITER_REGISTRY } from './mme-k1-execution.js';

export const WRITER_RECEIPT_VERSION = 'mme-writer-execution-receipt-v1';
export const WRITER_CHANNELS = Object.freeze(['collision', 'material', 'object', 'decoration']);
// Observed writer phases in their only legal order (K1 registry phase numbers
// for orientation: sparse-patches 20, landmark-spatial 50).
export const WRITER_PHASES = Object.freeze({ 'sparse-generator': 20, 'composite-commit': 50.1, 'landmark-marker': 50.2, 'region-decoration': 50.3, 'late-writer': 90 });
const sha = value => mmeSha256Hex(canonicalMMESerialize(value));

export function writerFail(code, message, details = null) {
  const error = new TypeError(`MME writer receipt: ${message}`); error.code = code;
  if (details) error.details = details;
  throw error;
}

export function channelValue(f, i, channel) {
  if (channel === 'collision') return `${f.floorMask[i]}${f.wallMask[i]}${f.objectCollisionMask[i]}`;
  if (channel === 'material') return canonicalMMESerialize([f.floorMask[i] ? f.floorBindings[f.floorMaterialMap[i]] ?? null : null, f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]] ?? null : null]);
  if (channel === 'object') return canonicalMMESerialize(f.objectBindings[f.objectMap[i]] ?? null);
  return canonicalMMESerialize(f.decorationBindings[f.decorationMap[i]] ?? null);
}
const cellIndex = (f, x, y) => { const lx = x - f.bounds.x, ly = y - f.bounds.y; return lx < 0 || ly < 0 || lx >= f.bounds.width || ly >= f.bounds.height ? -1 : ly * f.bounds.width + lx; };
const slot = (i, channel) => `${i}:${channel}`;

// Recorder. begin() snapshots the scope before a writer runs and records any
// drift since the last observed writer; end() snapshots after it and folds
// the writer's applied cells (same-value writes included) into the owner map.
export function createWriterReceipt({ fragment: f, scope, assemblyId, k1Certificate = null, resumeFrom = null }) {
  const cells = [];
  for (let y = scope.y; y < scope.y + scope.height; y++) for (let x = scope.x; x < scope.x + scope.width; x++) {
    const i = cellIndex(f, x, y);
    if (i < 0) writerFail('E_FINAL_OWNER', `trace scope cell ${x},${y} is outside the map`);
    cells.push(i);
  }
  const bounds = { ...f.bounds }, fold = new Map(), events = [...(resumeFrom?.events ?? [])];
  const owners = new Map((resumeFrom?.finalOwners ?? []).map(o => [slot(o.index, o.channel), o.owner]));
  for (const i of cells) for (const channel of WRITER_CHANNELS) fold.set(slot(i, channel), { value: channelValue(f, i, channel), owner: owners.get(slot(i, channel)) ?? null });
  const drift = fragment => {
    const out = [];
    for (const i of cells) for (const channel of WRITER_CHANNELS) {
      const have = fold.get(slot(i, channel));
      if (channelValue(fragment, i, channel) !== have.value) out.push({ index: i, channel, owner: have.owner });
    }
    return out;
  };
  let open = null, sealed = null;
  const receipt = {
    begin(writerId, phase, fragment) {
      if (open || sealed) writerFail('E_FINAL_OWNER', 'writer observation is not sequential');
      if (!Object.hasOwn(WRITER_PHASES, phase)) writerFail('E_FINAL_OWNER', `unknown observed writer phase ${phase}`);
      if (fragment.bounds.x !== bounds.x || fragment.bounds.y !== bounds.y || fragment.bounds.width !== bounds.width || fragment.bounds.height !== bounds.height) writerFail('E_FINAL_OWNER', 'observed writer runs on a different map window');
      const between = drift(fragment);
      // Unobserved writers between two observed ones (Host repair/projection
      // refresh): recorded with the prior owner; the verifier rejects any that
      // touched an owned cell/channel.
      if (between.length) {
        events.push(Object.freeze({ order: events.length, writerId: 'unobserved-between-writers', phase: 'intermediate', kind: 'drift', changed: Object.freeze(between) }));
        for (const d of between) fold.set(slot(d.index, d.channel), { value: channelValue(fragment, d.index, d.channel), owner: d.owner });
      }
      open = { writerId, phase, before: new Map(cells.flatMap(i => WRITER_CHANNELS.map(c => [slot(i, c), channelValue(fragment, i, c)]))) };
    },
    end(fragment, writes) {
      if (!open) writerFail('E_FINAL_OWNER', 'writer end without begin');
      const { writerId, phase, before } = open; open = null;
      const inScope = new Set(cells), channels = {}, transfers = [], declared = new Set();
      for (const channel of WRITER_CHANNELS) {
        const applied = [...new Set(writes[channel] ?? [])].filter(i => inScope.has(i)).sort((a, b) => a - b), rows = [];
        for (const i of applied) {
          declared.add(slot(i, channel));
          const was = before.get(slot(i, channel)), now = channelValue(fragment, i, channel), prior = fold.get(slot(i, channel)).owner;
          rows.push({ index: i, changed: was !== now });
          if (prior && prior !== writerId) transfers.push(Object.freeze({ index: i, x: bounds.x + i % bounds.width, y: bounds.y + Math.floor(i / bounds.width), channel, from: prior, to: writerId, beforeSha256: sha(was), afterSha256: sha(now) }));
          fold.set(slot(i, channel), { value: now, owner: writerId });
        }
        channels[channel] = Object.freeze({ cells: Object.freeze(applied), operations: applied.length, changed: rows.filter(r => r.changed).length,
          sameValue: rows.filter(r => !r.changed).length, beforeSha256: sha(applied.map(i => before.get(slot(i, channel)))), afterSha256: sha(applied.map(i => channelValue(fragment, i, channel))) });
      }
      // A writer may only change what it declares; record anything else.
      const undeclared = [];
      for (const i of cells) for (const channel of WRITER_CHANNELS) {
        if (declared.has(slot(i, channel)) || before.get(slot(i, channel)) === channelValue(fragment, i, channel)) continue;
        undeclared.push({ index: i, channel, owner: fold.get(slot(i, channel)).owner });
        fold.set(slot(i, channel), { value: channelValue(fragment, i, channel), owner: fold.get(slot(i, channel)).owner });
      }
      events.push(Object.freeze({ order: events.length, writerId, phase, kind: 'write', channels: Object.freeze(channels), transfers: Object.freeze(transfers), undeclared: Object.freeze(undeclared) }));
    },
    seal(fragment) {
      if (open || sealed) writerFail('E_FINAL_OWNER', 'writer receipt sealed twice or with an open writer');
      const late = drift(fragment);
      const finalOwners = [...fold.entries()].filter(([, v]) => v.owner).map(([k, v]) => { const [i, channel] = k.split(':'); return { index: Number(i), channel, owner: v.owner }; });
      sealed = Object.freeze({
        schemaVersion: WRITER_RECEIPT_VERSION, assemblyId, traceScope: Object.freeze({ ...scope }), mapBounds: Object.freeze(bounds), traceCells: cells.length,
        k1: resumeFrom?.k1 ?? Object.freeze({ writerRegistrySha256: sha(K1_WRITER_REGISTRY), certificateSha256: k1Certificate ? sha(k1Certificate) : null,
          status: k1Certificate ? 'LINKED' : 'NO_K1_EXECUTION_IN_THIS_STAGE' }),
        events: Object.freeze([...events]), lateDrift: Object.freeze(late), finalOwners: Object.freeze(finalOwners),
        finalScopeSha256: sha(cells.map(i => WRITER_CHANNELS.map(c => channelValue(fragment, i, c))))
      });
      return sealed;
    }
  };
  return receipt;
}

// Continue observing a sealed receipt on (a clone of) its final map: any
// further writer is a later writer and is recorded after the sealed events.
export function resumeWriterReceipt(sealed, fragment) {
  if (sealed?.schemaVersion !== WRITER_RECEIPT_VERSION) writerFail('E_FINAL_OWNER', 'cannot resume an unversioned writer receipt');
  return createWriterReceipt({ fragment, scope: sealed.traceScope, assemblyId: sealed.assemblyId, resumeFrom: sealed });
}

// Authorization of each observed writer on this gate's declared members.
// Same-value writes count as writes: authority is checked on the applied set.
export function fungalWriterAuthority(f, { selection, editMask, recipe, origin, landmarkId, regionCells }) {
  const at = (x, y) => cellIndex(f, x, y), b = selection.patchBounds, local = channel => new Set(editMask[channel].flatMap((v, i) => v ? [at(b.x + i % b.width, b.y + Math.floor(i / b.width))] : []));
  const composite = `mme-composite:${recipe.recipeId}@${origin.x},${origin.y}`, generator = `mme-local-source:${selection.bindingId}`;
  const compositeCells = { collision: new Set(), material: new Set(), object: new Set(), decoration: new Set() };
  for (const t of recipe.terrainEdits) { const i = at(origin.x + t.x, origin.y + t.y); compositeCells.collision.add(i); compositeCells.material.add(i); }
  for (const p of recipe.objects) { const i = at(origin.x + p.x, origin.y + p.y); compositeCells.object.add(i); if (p.binding.collision === 'blocking') compositeCells.collision.add(i); }
  for (const p of recipe.decorations) compositeCells.decoration.add(at(origin.x + p.x, origin.y + p.y));
  const box = { x: origin.x + recipe.bounds.x, y: origin.y + recipe.bounds.y, width: recipe.bounds.width, height: recipe.bounds.height };
  const region = new Set(regionCells.filter(p => !(p.x >= box.x && p.y >= box.y && p.x < box.x + box.width && p.y < box.y + box.height)).map(p => at(p.x, p.y)));
  return {
    generator, composite, marker: `mme-landmark:${landmarkId}`, region: 'mme-spatial-intent:applySpatialRegions',
    allowed: {
      [generator]: { phase: 'sparse-generator', channels: { collision: local('collision'), material: local('material'), object: local('object'), decoration: local('decoration') } },
      [composite]: { phase: 'composite-commit', channels: compositeCells, transferFrom: generator, transferChannels: ['collision', 'material'] },
      [`mme-landmark:${landmarkId}`]: { phase: 'landmark-marker', channels: { collision: new Set(), material: new Set(), object: new Set([at(origin.x, origin.y)]), decoration: new Set() } },
      'mme-spatial-intent:applySpatialRegions': { phase: 'region-decoration', channels: { collision: new Set(), material: new Set(), object: new Set(), decoration: region } }
    }
  };
}

// Production verifier at the Gameplay boundary. Order: identity -> per-writer
// authority (same-value included) and undeclared changes -> unobserved writes
// on owned cells -> sequence -> explicit transfers -> expected-claim coverage by actual
// invocations -> final owner+value of the sealed map vs the live final map.
export function verifyWriterExecutionReceipt({ receipt, fragment: f, authority, ledger, ledgerTransfers }) {
  if (receipt?.schemaVersion !== WRITER_RECEIPT_VERSION) writerFail('E_FINAL_OWNER', 'writer execution receipt is missing or unversioned');
  const writes = receipt.events.filter(e => e.kind === 'write');
  // Authority first (cell/channel, same-value included), then sequence.
  for (const e of writes) {
    const rule = authority.allowed[e.writerId];
    if (!rule) writerFail('E_FINAL_OWNER', `unexpected writer ${e.writerId} on the assembly scope`);
    for (const channel of WRITER_CHANNELS) for (const i of e.channels[channel].cells) {
      if (!rule.channels[channel].has(i)) writerFail('E_FINAL_OWNER', `writer ${e.writerId} has no ${channel} authority at ${f.bounds.x + i % f.bounds.width},${f.bounds.y + Math.floor(i / f.bounds.width)}`
        + (e.channels[channel].sameValue ? ' (same-value writes are still writes)' : ''));
    }
    if (e.undeclared.length) writerFail('E_FINAL_OWNER', `writer ${e.writerId} changed ${e.undeclared.length} undeclared cell/channel(s)`);
  }
  for (const e of receipt.events.filter(e => e.kind === 'drift')) {
    const owned = e.changed.filter(d => d.owner);
    if (owned.length) writerFail('E_FINAL_OWNER', `an unobserved writer changed ${owned.length} owned cell/channel(s) between observed writers`);
  }
  let lastPhase = -Infinity;
  for (const e of writes) {
    const rule = authority.allowed[e.writerId], same = WRITER_CHANNELS.reduce((n, c) => n + e.channels[c].sameValue, 0);
    if (rule.phase !== e.phase || WRITER_PHASES[e.phase] <= lastPhase) writerFail('E_FINAL_OWNER', `writer ${e.writerId} ran out of its contract order (phase ${e.phase}${same ? `, ${same} same-value write(s)` : ''})`);
    lastPhase = WRITER_PHASES[e.phase];
  }
  // Every Composite write on a Generator-owned collision/material cell is an
  // explicit recorded transfer, and the transfer set equals the ledger's.
  const actualTransfers = writes.flatMap(e => e.transfers);
  for (const t of actualTransfers) {
    const rule = authority.allowed[t.to];
    if (rule?.transferFrom !== t.from || !rule.transferChannels.includes(t.channel)) writerFail('E_FINAL_OWNER', `unauthorized ownership transfer ${t.from} -> ${t.to} (${t.channel}) at ${t.x},${t.y}`);
  }
  const key = t => `${t.x},${t.y}:${t.channel}:${t.after ?? t.to}`;
  const want = new Set(ledgerTransfers.map(key)), have = new Set(actualTransfers.map(key));
  if (want.size !== have.size || [...want].some(k => !have.has(k))) writerFail('E_FINAL_OWNER', `Generator -> Composite transfer missing or extra (expected ${want.size}, actual ${have.size})`);
  // Expected claims are assertions: each needs an actual invocation by the
  // claimed writer on that cell/channel and the same final owner.
  const actual = new Map(receipt.finalOwners.map(o => [`${o.index}:${o.channel}`, o.owner]));
  const invoked = new Set(writes.flatMap(e => WRITER_CHANNELS.flatMap(c => e.channels[c].cells.map(i => `${e.writerId}|${i}:${c}`))));
  for (const claim of ledger) {
    if (!invoked.has(`${claim.owner}|${claim.index}:${claim.channel}`)) writerFail('E_FINAL_OWNER', `expected ${claim.channel} claim of ${claim.owner} at ${claim.x},${claim.y} has no actual writer invocation`);
    if (actual.get(`${claim.index}:${claim.channel}`) !== claim.owner) writerFail('E_FINAL_OWNER', `final ${claim.channel} owner at ${claim.x},${claim.y} is not ${claim.owner}`);
  }
  if (receipt.lateDrift.some(d => d.owner)) writerFail('E_FINAL_OWNER', `a later writer changed ${receipt.lateDrift.filter(d => d.owner).length} owned cell/channel(s) after the last observed writer`);
  // The sealed final scope must still be the live final map (no write after seal).
  const s = receipt.traceScope, cells = [];
  for (let y = s.y; y < s.y + s.height; y++) for (let x = s.x; x < s.x + s.width; x++) cells.push(cellIndex(f, x, y));
  if (sha(cells.map(i => WRITER_CHANNELS.map(c => channelValue(f, i, c)))) !== receipt.finalScopeSha256) writerFail('E_FINAL_OWNER', 'the final map differs from the sealed writer receipt');
  const count = field => writes.reduce((n, e) => n + WRITER_CHANNELS.reduce((m, c) => m + e.channels[c][field], 0), 0);
  return Object.freeze({ schemaVersion: 'mme-writer-execution-verification-v1', status: 'WRITER_EXECUTION_VERIFIED', receiptSha256: sha(receipt),
    writers: writes.map(e => e.writerId), operations: count('operations'), changed: count('changed'), sameValue: count('sameValue'), transfers: actualTransfers.length,
    expectedClaimsCovered: ledger.length, unobservedDriftUnownedCells: receipt.events.filter(e => e.kind === 'drift').reduce((n, e) => n + e.changed.length, 0) + receipt.lateDrift.length,
    k1: receipt.k1 });
}
