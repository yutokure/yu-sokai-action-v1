// MEX-11.6 AMEND-v2 opt-in Composite Consumer placement contract
// (ADOPTED-DESIGN-CONTRACT-v2 section 4): separates the four responsibilities
// the MEX-09 Consumer couples by default.
//   regionWitnessDomain   - the one-cell decorative Region witness keeps the
//                           existing strict Region authority and source-scope
//                           writer; it is never the Composite origin.
//   compositeOriginDomain - an explicitly declared finite rectangle of origins
//                           tied to the Region's consumer source, ordered by
//                           Manhattan distance to that source's centre, then
//                           y, then x (no Region-cell coupling, no RNG).
//   compositeMemberScope  - exactly the pinned recipe bbox at the chosen
//                           origin, written under the Composite's own MEX-09
//                           exclusive-four-channel authority. It grants the
//                           source patch's editMask nothing outside its patch.
//   memberBiomePolicy     - 'strict-landmark-and-region-biome-v1' (the MEX-09
//                           check: every member has the Landmark and Region
//                           Biome) or 'role-allowlist-v1': an explicit finite
//                           set of formal Biome IDs per role group (core,
//                           terrainFloor, terrainWall, object, decoration,
//                           access); core stays exactly the Landmark Biome; a
//                           cell in several groups must satisfy each. Only the
//                           exact allowlists in ADOPTED_ROLE_ALLOWLISTS are
//                           adopted (W05-B P1, user decision 2026-10-28); any
//                           other allowlist is reported DECISION_REQUIRED.
// Members stay decoration-free (frozen MEX-09 rule); no decoration authority
// is added.
// Without this field the MEX-09 Consumer behaves exactly as before.
import { canonicalMMESerialize } from './mme-contract.js';

export const CONSUMER_PLACEMENT_VERSION = 'mme-composite-consumer-placement-v1';
const ORIGIN_ORDER = 'manhattan-to-source-center-then-y-then-x';
export const MEMBER_ROLE_GROUPS = Object.freeze(['core', 'terrainFloor', 'terrainWall', 'object', 'decoration', 'access']);
const fail = (message, code = 'E_CONTRACT') => { const e = new TypeError(`MME composite consumer placement: ${message}`); e.code = code; e.category = 'contract-violation'; e.stage = 'mme-composite-contract'; e.retryable = false; throw e; };
const exact = (x, keys, label) => {
  if (!x || typeof x !== 'object' || Array.isArray(x) || Object.keys(x).length !== keys.length || keys.some(k => !Object.hasOwn(x, k))) fail(`${label}: unknown/missing fields`, 'E_UNKNOWN_FIELD');
};

// bindings: { compositeRecipes, landmarkPolicy, spatialIntent, localSources }
export function validateConsumerPlacement(contract, bindings) {
  exact(contract, ['schemaVersion', 'recipeId', 'regionWitnessDomain', 'compositeOriginDomain', 'compositeMemberScope', 'memberBiomePolicy'], 'contract');
  if (contract.schemaVersion !== CONSUMER_PLACEMENT_VERSION) fail('unsupported version');
  const recipe = bindings.compositeRecipes?.recipes?.find(r => r.recipeId === contract.recipeId);
  if (!recipe) fail('recipe is not a declared Composite recipe', 'E_UNBOUND');
  const landmark = bindings.landmarkPolicy?.landmarks?.find(l => l.id === recipe.landmarkId);
  const region = bindings.spatialIntent?.regions?.find(r => r.id === landmark?.constraints?.regionId);
  if (!landmark || !region) fail('recipe Landmark/Region is unbound', 'E_UNBOUND');
  exact(contract.regionWitnessDomain, ['regionId', 'kind'], 'regionWitnessDomain');
  if (contract.regionWitnessDomain.regionId !== region.id || contract.regionWitnessDomain.kind !== 'region-consumer-source-scope-v1') fail('regionWitnessDomain must be the Landmark Region on its consumer source scope');
  const o = contract.compositeOriginDomain;
  exact(o, ['sourceBindingId', 'kind', 'bounds', 'order'], 'compositeOriginDomain');
  const source = (bindings.localSources ?? bindings.localSourceBindings ?? []).find(s => s.bindingId === o.sourceBindingId);
  if (o.sourceBindingId !== region.consumer.bindingId || !source?.scope?.bounds) fail('compositeOriginDomain must be tied to the Region consumer source', 'E_UNBOUND');
  if (o.kind !== 'declared-rectangle-v1' || o.order !== ORIGIN_ORDER) fail('unsupported origin domain kind/order');
  exact(o.bounds, ['x', 'y', 'width', 'height'], 'compositeOriginDomain.bounds');
  const { x, y, width, height } = o.bounds;
  if (![x, y, width, height].every(Number.isSafeInteger) || x < -64 || y < -64 || width < 1 || height < 1 || x + width > 64 || y + height > 64 || width * height > 4096) fail('origin domain must be a finite rectangle of at most 4096 origins');
  exact(contract.compositeMemberScope, ['kind', 'writeAuthority'], 'compositeMemberScope');
  if (contract.compositeMemberScope.kind !== 'pinned-recipe-bbox-v1' || contract.compositeMemberScope.writeAuthority !== 'mex09-composite-exclusive-four-channel-v1'
    || recipe.ownership !== 'exclusive-four-channel-v1') fail('member scope must be the pinned recipe bbox under the existing Composite authority');
  const policy = contract.memberBiomePolicy;
  if (region.authority?.kind !== 'biome-v1' || landmark.constraints.biomeRef !== region.authority.ref) fail('member Biome policy requires one Landmark/Region biome-v1 authority');
  if (policy?.kind === 'role-allowlist-v1') {
    exact(policy, ['kind', 'groups'], 'memberBiomePolicy');
    exact(policy.groups, [...MEMBER_ROLE_GROUPS], 'memberBiomePolicy.groups');
    for (const group of MEMBER_ROLE_GROUPS) {
      const ids = policy.groups[group];
      if (!Array.isArray(ids) || !ids.length || ids.length > 8 || ids.some(id => typeof id !== 'string' || !/^[a-z0-9-]+:[a-z0-9-]+$/.test(id))
        || new Set(ids).size !== ids.length || canonicalMMESerialize(ids) !== canonicalMMESerialize([...ids].sort())) fail(`memberBiomePolicy.groups.${group} must be a sorted finite set of formal Biome IDs`);
    }
    if (canonicalMMESerialize(policy.groups.core) !== canonicalMMESerialize([landmark.constraints.biomeRef])) fail('the core stays exactly the Landmark Biome');
    if (bindings.formalBiomes && MEMBER_ROLE_GROUPS.some(g => policy.groups[g].some(id => !bindings.formalBiomes.includes(id)))) fail('memberBiomePolicy names a Biome outside the formal ecology');
  } else {
    exact(policy, ['kind'], 'memberBiomePolicy');
    if (policy.kind !== 'strict-landmark-and-region-biome-v1') fail('unknown member Biome policy');
  }
  assertConsumerPlacementApproved(contract);
  return contract;
}

// Role allowlists adopted by an explicit decision, matched exactly per recipe.
const T01 = 'mega-mega-expansion-t01:t01-', CANOPY = [`${T01}canopy-forest`], CANOPY_WETLAND = [`${T01}canopy-forest`, `${T01}spring-wetland`];
export const ADOPTED_ROLE_ALLOWLISTS = Object.freeze([Object.freeze({
  status: 'ADOPTED_USER_DECISION_2026-10-28_W05-B_P1', recipeId: 'mycelium-heart',
  groups: Object.freeze({ core: CANOPY, terrainFloor: CANOPY_WETLAND, terrainWall: CANOPY, object: CANOPY_WETLAND, decoration: CANOPY_WETLAND, access: CANOPY_WETLAND })
})]);

// The strict policy and the exact adopted allowlists are adopted; any other
// role allowlist stays DECISION_REQUIRED (measurable, never adopted silently).
export function consumerPlacementDecisionStatus(contract) {
  const policy = contract?.memberBiomePolicy;
  if (policy?.kind === 'strict-landmark-and-region-biome-v1') return 'ADOPTED_STRICT';
  if (policy?.kind !== 'role-allowlist-v1' || !contract?.recipeId || !policy.groups
    || typeof policy.groups !== 'object' || Array.isArray(policy.groups)) return 'DECISION_REQUIRED';
  const adopted = ADOPTED_ROLE_ALLOWLISTS.find(a => a.recipeId === contract.recipeId && canonicalMMESerialize(a.groups) === canonicalMMESerialize(policy.groups));
  return adopted?.status ?? 'DECISION_REQUIRED';
}

// Approval is an execution precondition, not an audit annotation. Keep this
// check beside the authoritative allowlist so Builder, Compiler and Runtime
// cannot accidentally drift into separate policy registries.
export function assertConsumerPlacementApproved(contract) {
  const status = consumerPlacementDecisionStatus(contract);
  if (status === 'ADOPTED_STRICT' || status === 'ADOPTED_USER_DECISION_2026-10-28_W05-B_P1') return status;
  fail(`member Biome policy is not adopted (${status})`, 'E_CONTRACT');
}

// Role groups of each recipe member offset (a cell may carry several).
export function memberRoleGroups(recipe) {
  const groups = new Map(), add = (p, g) => { const k = `${p.x},${p.y}`; if (!groups.has(k)) groups.set(k, new Set()); groups.get(k).add(g); };
  add({ x: 0, y: 0 }, 'core');
  for (const t of recipe.terrainEdits) add(t, t.terrain === 'wall' ? 'terrainWall' : 'terrainFloor');
  for (const p of recipe.objects) add(p, 'object');
  for (const p of recipe.decorations) add(p, 'decoration');
  for (const p of recipe.accessCells) add(p, 'access');
  return groups;
}

export const normalizedConsumerPlacement = contract => JSON.parse(canonicalMMESerialize(contract));

// Runtime view used by the Landmark/Composite placer.
export function consumerPlacementRuntime(contract, f, sourceBounds) {
  assertConsumerPlacementApproved(contract);
  const d = contract.compositeOriginDomain.bounds, cx = sourceBounds.x + (sourceBounds.width - 1) / 2, cy = sourceBounds.y + (sourceBounds.height - 1) / 2;
  const coords = i => ({ x: f.bounds.x + i % f.bounds.width, y: f.bounds.y + Math.floor(i / f.bounds.width) });
  return Object.freeze({
    recipeId: contract.recipeId, version: contract.schemaVersion, originDomain: Object.freeze({ ...d }),
    roleBiomes: contract.memberBiomePolicy.kind === 'role-allowlist-v1' ? Object.freeze(Object.fromEntries(MEMBER_ROLE_GROUPS.map(g => [g, new Set(contract.memberBiomePolicy.groups[g])]))) : null,
    decisionStatus: consumerPlacementDecisionStatus(contract),
    inOrigin: i => { if (i < 0) return false; const p = coords(i); return p.x >= d.x && p.y >= d.y && p.x < d.x + d.width && p.y < d.y + d.height; },
    priority: i => { const p = coords(i); return Math.abs(p.x - cx) + Math.abs(p.y - cy); }
  });
}
