# WorldGen 4.5 Research Algorithms

`worldgen-research-algorithms` is the Gate F research pack for WorldGen 4.5.
It contains declarative JSON only:

- 80 catalog `algorithmKernel` declarations, one for every canonical E1-E10 kind;
- 10 deterministic parameter presets, represented as ordinary `algorithmKernel` resources;
- 53 typed `algorithmPipeline` research declarations using the existing kernel and adapter ABIs;
  graph-derived classification records 39 Connected Hybrid pipelines and 14 Comparison / Ensemble pipelines.

The host owns executable implementations. The pack does not contain JavaScript,
evaluated code, model executors, network access, file access, or callback hooks.
Search contracts, halo policies, and other execution-only details are inherited
from the host Research registry during materialization and are checked by the
kernel ABI validator.

The pack uses only `algorithm-kernels-v1` and `algorithm-pipelines-v1`, requires
runtime `4.5.0`, and is self-only. All declarations are Raw-capable; Playable
capability remains exactly the capability declared by the existing host family
definition. No Raw result is promoted to Playable.

Build the deterministic source pack and archive with:

```text
npm run worldgen45:research:build
```

Run the Gate F audit with:

```text
npm run worldgen45:audit:gate-f
```

Run the current compatibility verification separately from the historical Gate A evidence with:

```text
npm run worldgen45:audit:gate-f-compatibility
```

The current compatibility report verifies the WorldGen 3.5 150/150 generator and
50/50 modifier baselines, unchanged fixed package/performance hashes, and
unchanged observable WorldGen 4.0 output. Gate A's historical
`no45RuntimeImplementation` guard is not a Gate F condition.

Comparison / Ensemble pipelines remain valid research resources, but only
Connected Hybrid pipelines count toward the 32+ requirement. A Connected
Hybrid is proven by a graph path from one kernel to another, directly or
through declared adapters; two kernels with no connecting edge are not a
Hybrid.

The pack is intentionally limited to research algorithms, presets, and typed
hybrids. Macro geography, UI, worker, gameplay, and full release work remain
outside Gate F.

The pack is frozen as the WorldGen 4.5 release candidate artifact. Gate P
authoritative evidence and Gate Q completion evidence are recorded in
`reports/worldgen45/gate-p-audit.json` and
`reports/worldgen45/gate-q-closure.json`.
