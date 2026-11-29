# MME Logical World Authoring Contract v1

A0 defines an **authoring-only** schema. It is not a new MOD API resource type and is never executed as arbitrary runtime code.

## Canonical fields

`logicalWorldId`, localized name, category, ownership Gate, `authoringPresetRefs`, exact `worldGeographyRef`, `localSourceBindings`, `pipelineBindings`, `landmarkPolicy`, `visualSceneRef`, `atmosphereRef`, `audioSceneRef`, `explorationProfile`, `depthProfile`, frozen Experience requirements, cost tier, package ID, novelty record, provenance, status/decision/evidence.

The machine schema is `schemas/mme-logical-world-authoring-v1.schema.json`. Unknown top-level fields are rejected. IDs are fixed to `mme-01-01` through `mme-24-06`. Auxiliary pipelines are limited to two. Local sources are restricted to `generator`, `catalogRecipe`, or `algorithmPipeline`. Qualified runtime references use `pack-id:resource-id` form.

## Boundary with B0

A0 intentionally permits runtime-binding fields to remain null/empty. B0 must prove how an authoring row compiles into **existing** accepted MOD3 / WorldGen45 resources plus companion metadata actually consumed by normal gameplay. The authoring schema must not be smuggled directly into `worldGeography`: the current MOD API validator does not accept MME-only fields there. If B0 cannot preserve the frozen host contract, it stops for a separate versioned host decision.

## Identity

`logicalWorldId` is MME identity and does not replace WorldGen45 strict generation identity. Compiled provenance must later retain both identities and exact pack/resource/version/hash data. A0 records the namespace; B4 proves save/restore.

## Status transitions

`PLANNED → AUTHORED → COMPILED → ACCEPTED`, or `REJECTED`. Promotion requires gate evidence; authoring edits alone cannot create acceptance.

## B3 executable profiles

B3 keeps `landmarkPolicy`, `explorationProfile`, and `depthProfile` nullable for `PLANNED` rows. An authored B3 row supplies all three as a versioned bundle; unknown fields and unsupported versions are rejected in both the authoring row and compiled descriptor.

- `mme-landmark-policy-v1` gives each landmark a stable ID, primary/secondary/minor class, required/optional status, candidate and passable-placement policies, a cardinal walkable approach rule, mandatory protected-route/blocking-object/existing-landmark/K1/K2 exclusions, a minimum route relation, and a stable evidence identity.
- `mme-exploration-profile-v1` declares required landmark IDs and minimum reachable protected-route cells, route components, and branch points.
- `mme-depth-profile-v1` declares contiguous one-based floor milestones and required landmark IDs, plus B4 handoff metadata for carrying landmark and protected-route evidence.

The host bridge places passable markers only on reachable floor cells outside protected routes, blocking objects, existing landmarks, and K1/K2-owned cells. It records the shortest path to each required landmark's approach cell and the existing host repair operations/caps. An unsatisfied required landmark or route requirement fails the Gameplay attempt without landmark-specific world regeneration. The A0 catalog remains 144 `PLANNED` rows until content is authored and gate evidence promotes individual rows.

## Validator

Run `node tools/mme/validate-content-catalog.mjs` in a repository checkout to validate the A0 baseline catalog before editing it. Later gates may extend validation for AUTHORED/COMPILED states rather than weakening the A0 rules in place.
