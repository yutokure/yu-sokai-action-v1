import {addDigitalSchema} from './digital-schema.mjs';
import {addMegastructureSchema} from './megastructure-schema.mjs';
import { addDreamSchema } from './dream-schema.mjs';
import {addArtMediumSchema} from './art-medium-schema.mjs';
import {addMicroscopicSchema} from './microscopic-schema.mjs';
import {addAbstractSchema} from './abstract-schema.mjs';
import { addReclamationSchema } from './reclamation-schema.mjs';
import { addPlanetSchema } from './planet-schema.mjs';
export const decayContentSchema = {"anyOf":[{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W01"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"upheaved-crossing"},"landmarkAsset":{"const":"core:obstacle-root-cluster"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"upheaved-crossing"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-root-cluster"}}}},"source":{"type":"object","additionalProperties":false,"required":["pipelineId","file","fileSha256","projectionRevision","stamps"],"properties":{"pipelineId":{"const":"PL20"},"file":{"const":"authoring/mme/pipelines/stamps/pl20.stamps.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"projectionRevision":{"const":"pl20-boulevard-fracture-v2"},"stamps":{"type":"array","minItems":2,"maxItems":2,"items":{"type":"object","additionalProperties":false,"required":["id","bounds","sourceSeed","outputType","encoding","outputHash","metrics","budgetUsage","nodeOrder","data"],"properties":{"id":{"enum":["a","b"]},"bounds":{"type":"object","additionalProperties":false,"required":["x","y","width","height"],"properties":{"x":{"type":"integer"},"y":{"type":"integer"},"width":{"type":"integer","minimum":8,"maximum":64},"height":{"type":"integer","minimum":8,"maximum":64}}},"sourceSeed":{"type":"integer","minimum":0},"outputType":{"const":"binary-mask"},"encoding":{"const":"rows-01-v1"},"outputHash":{"type":"string","pattern":"^[a-f0-9]{64}$"},"metrics":{"type":"object"},"budgetUsage":{"type":"object","additionalProperties":false,"required":["iterations","steps","nodes","cells"],"properties":{"iterations":{"type":"integer","minimum":0},"steps":{"type":"integer","minimum":0},"nodes":{"type":"integer","minimum":0},"cells":{"type":"integer","minimum":0}}},"nodeOrder":{"const":["dla","grow"]},"data":{"type":"array","minItems":8,"maxItems":64,"items":{"type":"string","pattern":"^[01]{8,64}$"}}}}}}}}},{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W02"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"buried-civic-threshold"},"landmarkAsset":{"const":"core:obstacle-ruined-column"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"buried-civic-threshold"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-ruined-column"}}}},"source":{"type":"object","additionalProperties":false,"required":["pipelineId","file","fileSha256","projectionRevision","stamps"],"properties":{"pipelineId":{"const":"PL27"},"file":{"const":"authoring/mme/pipelines/stamps/pl27.stamps.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"projectionRevision":{"const":"pl27-wind-burial-v1"},"stamps":{"type":"array","minItems":2,"maxItems":2,"items":{"type":"object"}}}}}},{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W03"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"stranded-shopping-concourse"},"landmarkAsset":{"const":"core:obstacle-street-kiosk"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"stranded-shopping-concourse"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-street-kiosk"}}}},"source":{"type":"object","additionalProperties":false,"required":["pipelineId","file","fileSha256","bindingId","resourceRef","projectionRevision"],"properties":{"pipelineId":{"const":"PL10"},"file":{"const":"authoring/mme/pipelines/pipeline-library.v1.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"bindingId":{"const":"w03-retail-partitions"},"resourceRef":{"const":"mega-mega-expansion-t16:pl10-retail-partitions"},"projectionRevision":{"const":"pl10-flooded-arcades-v4"}}}}},{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W04"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"stranded-cargo-depot"},"landmarkAsset":{"const":"core:obstacle-cargo-crate"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"stranded-cargo-depot"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-cargo-crate"}}}},"source":{"type":"object","additionalProperties":false,"required":["pipelineId","file","fileSha256","bindingId","resourceRef","projectionRevision"],"properties":{"pipelineId":{"const":"PL19"},"file":{"const":"authoring/mme/pipelines/pipeline-library.v1.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"bindingId":{"const":"w04-harbor-links"},"resourceRef":{"const":"mega-mega-expansion-t16:pl19-frozen-harbor-links"},"projectionRevision":{"const":"pl19-frozen-harbor-v5"}}}}},{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W05"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"abandoned-interchange"},"landmarkAsset":{"const":"core:obstacle-traffic-barrier"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"abandoned-interchange"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-traffic-barrier"}}}},"source":{"type":"object","additionalProperties":false,"required":["kind","pipelineId","file","fileSha256","projectionRevision","poolId","poolSha256"],"properties":{"kind":{"const":"sealed-build-time"},"pipelineId":{"const":"PL26"},"file":{"const":"authoring/mme/content/sources/t16-highway-pl26.v1.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"projectionRevision":{"const":"pl26-ring-highway-v1"},"poolId":{"const":"t16-highway-pl26-v1"},"poolSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"}}}}},{"type":"object","additionalProperties":false,"required":["schemaVersion","world","chapters","destinationLandmarkId","landmarkAsset","places","source"],"properties":{"schemaVersion":{"const":"t16-decay-content-v1"},"world":{"const":"W06"},"chapters":{"type":"array","minItems":3,"maxItems":3,"items":{"type":"string","minLength":1,"maxLength":80}},"destinationLandmarkId":{"const":"abandoned-airfield-beacon"},"landmarkAsset":{"const":"core:obstacle-signal-tower"},"places":{"type":"array","minItems":1,"maxItems":1,"items":{"type":"object","additionalProperties":false,"required":["id","nameJa","asset"],"properties":{"id":{"const":"abandoned-airfield-beacon"},"nameJa":{"type":"string","minLength":1},"asset":{"const":"core:obstacle-signal-tower"}}}},"source":{"type":"object","additionalProperties":false,"required":["pipelineId","file","fileSha256","bindingId","resourceRef","projectionRevision"],"properties":{"pipelineId":{"const":"PL06"},"file":{"const":"authoring/mme/pipelines/pipeline-library.v1.json"},"fileSha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},"bindingId":{"const":"w06-grass-colonies"},"resourceRef":{"const":"mega-mega-expansion-t16:pl06-grass-colonies"},"projectionRevision":{"const":"pl06-grass-airfield-v3"}}}}}]};
// Validation contract successor. The profile/descriptor data format remains v2;
// no authoring bytes, identity or historical schema is rewritten by this reader.
// Apply to a series checkout's schema to retain its explicitly implemented
// opt-in fields. This does not import or authorize an unaccepted content World.
export const MME_SCHEMA_VALIDATION_VERSION = 'mme-schema-validation-v1';
const clone = value => structuredClone(value);
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });
const digest = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const library = 'authoring/mme/pipelines/pipeline-library.v1.json';
const bounds = object({ x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer', minimum: 1, maximum: 256 }, height: { type: 'integer', minimum: 1, maximum: 256 } });

function treeContent(original) {
  const result = clone(original);
  result.properties.world = { enum: ['W01', 'W02', 'W03', 'W04', 'W05', 'W06'] };
  result.properties.places.minItems = 2;
  // Every source alternative is selected by World, rather than a union which
  // would let a valid PL20 source satisfy a PL13 World.
  result.properties.source = { type: 'object' };
  const sourceBinding = (pipelineId, bindingId, resourceRef, revisionKey, revision) => object({
    pipelineId: { const: pipelineId }, file: { const: library }, fileSha256: digest,
    bindingId: { const: bindingId }, resourceRef: { const: resourceRef }, [revisionKey]: { const: revision }
  });
  const branchSource = object({ pipelineId: { const: 'PL28' }, file: { const: 'authoring/mme/pipelines/stamps/pl28.stamps.json' },
    fileSha256: digest, librarySha256: digest,
    converter: object({ file: { type: 'string' }, version: { const: 'mme-e2-authoring-converter-v2' }, sha256: digest,
      interpretation: object({ converter: { const: 'turtle-v1' }, spec: object({ commands: { type: 'object', additionalProperties: { type: 'string' } },
        step: { type: 'number', minimum: 0 }, maxSymbols: { type: 'integer', minimum: 1 }, maxStackDepth: { type: 'integer', minimum: 1 }, maxSteps: { type: 'integer', minimum: 1 } }) }) }),
    stamps: { type: 'array', minItems: 2, maxItems: 2, items: object({ id: { enum: ['a', 'b'] }, bounds,
      sourceSeed: { type: 'integer', minimum: 0, maximum: 4294967295 },
      raw: object({ outputHash: digest, metrics: object({ symbolCount: { type: 'integer' }, distinctSymbols: { type: 'integer' }, maxBracketDepth: { type: 'integer' }, drawShare: { type: 'number' } }),
        hostMetadata: object({ algorithm: { const: 'stochastic-l-system' }, iterations: { type: 'integer' }, count: { type: 'integer' }, symbolsExpanded: { type: 'integer' }, randomDraws: { type: 'integer' }, memoryEstimateBytes: { type: 'integer' } }), encoding: { const: 'symbols-v1' }, data: { type: 'string', minLength: 100, maxLength: 4096, pattern: '^[ABX+\\-\\[\\]]+$' } }),
      budgetUsage: object({ iterations: { const: 5 }, nodes: { const: 2 }, cells: { type: 'integer', minimum: 0, maximum: 20480 } }),
      nodeOrder: { const: ['trunk', 'twigs'] },
      interpretation: object({ converter: { const: 'turtle-v1' }, version: { const: 'mme-e2-authoring-converter-v2' },
        counts: object({ symbols: { type: 'integer' }, steps: { type: 'integer', maximum: 4096 }, drawnCells: { type: 'integer' }, clippedCells: { type: 'integer' }, maxStackDepth: { type: 'integer' }, noops: { type: 'integer' }, turns: { type: 'integer' } }),
        outputHash: digest, encoding: { const: 'rows-hex-v1' }, data: { type: 'array', minItems: 1, maxItems: 256, items: { type: 'string', minLength: 1, maxLength: 256, pattern: '^[01]+$' } } }) }) }
  });
  const sources = [clone(original.properties.source),
    sourceBinding('PL07', 'w02-cave-network', 'mega-mega-expansion-t02:pl07-root-aquifer', 'budgetRevision', 'pl07-w02-bounded-v1'),
    sourceBinding('PL13', 'w03-packed-chambers', 'mega-mega-expansion-t02:pl13-sap-city', 'roomSidecarRevision', 'pl13-physical-rooms-v1'), branchSource,
    sourceBinding('PL14', 'w05-crown-network', 'mega-mega-expansion-t02:pl14-crown-network', 'projectionRevision', 'pl14-crown-pads-v1'),
    sourceBinding('PL47', 'w06-seed-veins', 'mega-mega-expansion-t02:pl47-seed-veins', 'projectionRevision', 'pl47-dead-seed-v1')];
  result.anyOf = sources.map((source, index) => ({ properties: { world: { const: `W0${index + 1}` }, source,
    places: { minItems: index === 3 ? 2 : 3, maxItems: index === 3 ? 2 : 3 } } }));
  return result;
}

function fairySuccessor(original) {
  const result = original.properties?.world?.const === 'W01' ? { anyOf: [clone(original)] } : clone(original);
  if (!Array.isArray(result.anyOf)) throw new TypeError('Unknown opt-in fairy schema shape');
  const base = result.anyOf.find(branch => branch.properties.world.const === 'W01');
  if (!base) throw new TypeError('Missing fairy W01 base schema');
  const has = world => result.anyOf.some(branch => branch.properties.world.const === world);
  if (!has('W02')) {
    const branch = clone(base);
    Object.assign(branch.properties, { world: { const: 'W02' }, destinationLandmarkId: { const: 'glass-heart' }, landmarkAsset: { const: 'core:obstacle-mirror-prism' },
      source: object({ pipelineId: { const: 'PL31' }, file: { const: 'authoring/mme/content/sources/t04-glass-pl31.v1.json' }, fileSha256: digest,
        projectionRevision: { enum: ['pl31-whole-glass-gardens-v1','pl31-whole-glass-gardens-v2'] }, templates: { type: 'array', minItems: 4, maxItems: 4, items: object({
          id: { type: 'string' }, width: { type: 'integer', minimum: 1, maximum: 64 }, height: { type: 'integer', minimum: 1, maximum: 64 },
          rows: { type: 'array', minItems: 1, maxItems: 64, items: { type: 'string', minLength: 1, maxLength: 64, pattern: '^[0-5]+$' } },
          rawOutputHash: digest, artifactContentHash: digest, doorSidecarSha256: digest, buildReceiptSha256: digest, definitionHash: digest,
          buildSeed: { type: 'integer', minimum: 0, maximum: 4294967295 },
          work: object({ cells: { type: 'integer', minimum: 0 }, evaluations: { type: 'integer', minimum: 0 }, nodes: { const: 1 }, steps: { type: 'integer', minimum: 0 }, backtracks: { type: 'integer', minimum: 0 } }, ['cells', 'evaluations', 'nodes', 'steps'])
        }) } }) });
    result.anyOf.push(branch);
  }
  if (!has('W03')) {
    const branch = clone(base);
    Object.assign(branch.properties, { world: { const: 'W03' }, destinationLandmarkId: { const: 'toy-crown' }, landmarkAsset: { const: 'core:obstacle-giant-toy-block' },
      source: object({ pipelineId: { const: 'PL18' }, bindingId: { const: 'w03-canal-tree' }, resourceRef: { const: 'mega-mega-expansion-t04:pl18-toy-canals' },
        file: { const: library }, fileSha256: digest, projectionRevision: { const: 'pl18-toy-canal-kingdom-v1' },
        companionBindingIds: { const: ['w03-canal-west', 'w03-canal-east', 'w03-canal-south'] },
        companionResourceRefs: { const: ['mega-mega-expansion-t04:pl18-toy-canals-west', 'mega-mega-expansion-t04:pl18-toy-canals-east', 'mega-mega-expansion-t04:pl18-toy-canals-south'] } }) });
    result.anyOf.push(branch);
  }
  return result;
}

// Add only the implemented W06 typed build asset alternative. The domain
// validator re-derives every feature/raster and pins the complete library.
function regionalEarthenSuccessor(original) {
  const result=clone(original);
  if(!Array.isArray(result.anyOf))throw new TypeError('Unknown regional schema shape');
  if(!result.anyOf.some(b=>b.properties.world.const==='W06')) {
    const branch=clone(result.anyOf.find(b=>b.properties.world.const==='W03'));
    branch.properties.world={const:'W06'};
    branch.properties.destinationLandmarkId={const:'shared-harvest-floor'};
    branch.properties.landmarkAsset={const:'core:obstacle-crate-stack'};
    branch.properties.source=object({pipelineId:{const:'PL27'},file:{const:'authoring/mme/content/sources/t06-earthen-pl27.v1.json'},fileSha256:digest,projectionRevision:{const:'pl27-earthen-lanes-v5'},templates:{type:'array',minItems:6,maxItems:6,items:object({id:{type:'string'},raw:{type:'object'},map:{type:'object'},receipt:{type:'object'}})}});
    result.anyOf.push(branch);
  }
  return result;
}

function amend(node, prefixes) {
  if (!node || typeof node !== 'object') return;
  if (node.properties?.natureContent) {
    node.properties.natureContent.properties.schemaVersion = { enum: ['t01-nature-content-v1', 't01-nature-content-v2'] };
  }
  if (node.properties?.worldTreeContent) node.properties.worldTreeContent = treeContent(node.properties.worldTreeContent);
  if (node.properties?.fairyTaleContent) node.properties.fairyTaleContent = fairySuccessor(node.properties.fairyTaleContent);
  if (node.properties?.regionalContent) node.properties.regionalContent = regionalEarthenSuccessor(node.properties.regionalContent);
  // The domain validator still restricts a null refuge Landmark to its genuine
  // pinned fungal assembly. A null landmark-approach remains invalid.
  if (node.properties?.goalBinding) {
    const target = node.properties.goalBinding.properties.target;
    target.properties.landmarkId = { type: ['string', 'null'] };
    target.allOf = [{ if: { required: ['landmarkId'], properties: { landmarkId: { type: 'null' } } },
      then: { required: ['kind'], properties: { kind: { const: 'refuge' } } } }];
  }
  for (const [field, extra] of [['recipeId', `^(?:${prefixes.join('|')})-w0[1-6]-physical-[1-9]$`], ['physicalPredicate', `^(?:${prefixes.map(prefix => prefix.toUpperCase()).join('|')})-W0[1-6]-ADJACENT-v1$`]]) {
    if (node.properties?.[field]?.pattern?.includes(field === 'recipeId' ? 'physical' : 'ADJACENT')) {
      const original = node.properties[field];
      node.properties[field] = { type: 'string', anyOf: [{ pattern: original.pattern }, { pattern: extra }] };
    }
  }
  for (const child of Object.values(node)) if (child && typeof child === 'object') {
    if (Array.isArray(child)) child.forEach(value => amend(value, prefixes)); else amend(child, prefixes);
  }
}

export function strictMMESchema(base, kind) {
  if (!['authoring', 'compiled'].includes(kind)) throw new TypeError('Unknown MME schema kind');
  const schema = clone(base);
  const baseProperties = kind === 'authoring' ? base.properties : base.properties.bindings.properties;
  const prefixes = ['t02', 't07', 't11', 't12', 't14', ...[['mythContent', 't03'], ['fairyTaleContent', 't04'], ['japaneseContent', 't05'], ['regionalContent', 't06'], ['facilityContent', 't09'], ['infrastructureContent', 't10'], ['extremeContent', 't14']].filter(([key]) => Object.hasOwn(baseProperties, key)).map(([, prefix]) => prefix)];
  amend(schema, prefixes);
  // Compose with the complete predecessor constraint. Wrapping first hides
  // its pattern from amend() and silently drops old category alternatives.
  const addT16 = node => {
    if (!node || typeof node !== 'object') return;
    for (const [key, pattern] of [['recipeId', '^t16-w0[123456]-physical-[1-3]$'], ['physicalPredicate', '^T16-W0[123456]-ADJACENT-v1$']]) {
      const original = node.properties?.[key];
      if (original && (original.pattern || original.anyOf)) node.properties[key] = { anyOf: [original, { type: 'string', pattern }] };
    }
    for (const value of Object.values(node)) if (value && typeof value === 'object') {
      if (Array.isArray(value)) value.forEach(addT16); else addT16(value);
    }
  };
  addT16(schema);
  const properties = kind === 'authoring' ? schema.properties : schema.properties.bindings.properties;
  properties.decayContent=clone(decayContentSchema);
  if(kind==='authoring')schema.allOf=[...(schema.allOf||[]),{if:{required:['decayContent']},then:{required:['foundationContract'],properties:{logicalWorldId:{enum:['mme-16-01','mme-16-02','mme-16-03','mme-16-04','mme-16-05','mme-16-06']},foundationContract:object({schemaVersion:{const:'mme-foundation-v1'},generationVersion:{const:'mme-generation-v2'}})}}}];
  const extremeRows = [
    ['W01','mme-14-01','G19','PL22','far-bench-cairn','w01-strata-field','pl22-canyon-strata','pl22-canyon-strata-v1'],
    ['W02','mme-14-02','G10','PL41','island-lee-cairn','w02-crystal-nuclei','pl41-salt-island-nuclei','pl41-salt-residual-islands-v1'],
    ['W03','mme-14-03','G18','PL07','doline-bottom-cairn','w03-doline-breaches','pl07-doline-breaches','pl07-karst-closed-dolines-v2'],
    ['W04','mme-14-04','G20','PL39','ice-margin-cairn',null,null,'pl39-ice-margin-v3'],
    ['W05','mme-14-05','G11','PL40','glass-fault-bloom',null,null,'pl40-glass-faults-v2'],
    ['W06','mme-14-06','G21','PL24','alcove-spring-well',null,null,'pl24-rock-spring-v2']
  ];
  const extremeSchema = ([world,id,geo,pl,land,binding,resource,revision]) => object({schemaVersion:{const:'t14-extreme-content-v1'},world:{const:world},geographyPreset:{const:geo},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:100}},destinationLandmarkId:{const:land},landmarkAsset:{const:world==='W06'?'core:obstacle-well':world==='W05'?'core:obstacle-obsidian-cluster':'core:obstacle-standing-stone'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:land},nameJa:{type:'string',minLength:1,maxLength:100},asset:{const:world==='W06'?'core:obstacle-well':world==='W05'?'core:obstacle-obsidian-cluster':'core:obstacle-standing-stone'}})},source:['W04','W05','W06'].includes(world)?object({kind:{const:'sealed-build-time'},pipelineId:{const:pl},file:{const:world==='W06'?'authoring/mme/content/sources/t14-spring-pl24.v1.json':world==='W05'?'authoring/mme/content/sources/t14-caldera-pl40.v1.json':'authoring/mme/content/sources/t14-glacier-pl39.v1.json'},fileSha256:digest,poolId:{const:world==='W06'?'t14-w06-pl24-source-pool-v2':world==='W05'?'t14-w05-pl40-source-pool-v1':'t14-w04-pl39-source-pool-v1'},poolSha256:digest,projectionRevision:{const:revision}}):object({pipelineId:{const:pl},file:{const:library},fileSha256:digest,bindingId:{const:binding},resourceRef:{const:`mega-mega-expansion-t14:${resource}`},projectionRevision:{const:revision}})});
  properties.extremeContent = {anyOf:extremeRows.map(extremeSchema)};
  // Bind each World slot in both directions. A valid sibling payload must not
  // satisfy another root ID, and no implemented root may omit its producer.
  const hasExtreme = kind === 'authoring' ? {required:['extremeContent']} : {required:['bindings'],properties:{bindings:{required:['extremeContent']}}};
  const identities = extremeRows.map(row => {
    const [world,id,geo,pl] = row, identity = {logicalWorldId:{const:id},packageId:{const:'mega-mega-expansion-t14'}};
    if(kind==='authoring')Object.assign(identity,{category:{properties:{id:{const:'T14'}}},ownershipGate:{const:['W04','W05','W06'].includes(world)?'G14B':'G14A'},authoringPresetRefs:{properties:{geography:{const:geo},primaryPipeline:{const:pl}}},foundationContract:object({schemaVersion:{const:'mme-foundation-v1'},generationVersion:{const:'mme-generation-v2'}}),extremeContent:extremeSchema(row)});
    else Object.assign(identity,{identity:{properties:{logicalWorldId:{const:id}}},bindings:{properties:{extremeContent:extremeSchema(row)}}});
    return {...(kind==='authoring'?{required:['foundationContract']}:{}),properties:identity};
  });
  schema.allOf = [...(schema.allOf||[]),{if:hasExtreme,then:{anyOf:identities}},...extremeRows.map((row,index)=>({if:{required:['logicalWorldId'],properties:{logicalWorldId:{const:row[1]}}},then:{allOf:[hasExtreme,identities[index]]}}))];
  properties.undergroundContent = object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W01'},geographyPreset:{const:'G18'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'calcite-organ'},landmarkAsset:{const:'core:obstacle-crystal-cluster'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'calcite-organ'},nameJa:{type:'string',minLength:1},asset:{const:'core:obstacle-crystal-cluster'}})},source:object({pipelineId:{const:'PL05'},file:{const:library},fileSha256:digest,bindingId:{const:'w01-cave-chambers'},resourceRef:{const:'mega-mega-expansion-t12:pl05-dripstone-chambers'},projectionRevision:{const:'pl05-dripstone-cavern-v1'}})});
  properties.undergroundContent = {anyOf:[properties.undergroundContent,object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W02'},geographyPreset:{const:'G24'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'shore-monolith'},landmarkAsset:{const:'core:obstacle-standing-stone'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'shore-monolith'},nameJa:{type:'string',minLength:1},asset:{const:'core:obstacle-standing-stone'}})},source:object({pipelineId:{const:'PL07'},file:{const:library},fileSha256:digest,bindingId:{const:'w02-shore-crosscuts'},resourceRef:{const:'mega-mega-expansion-t12:pl07-shore-crosscuts'},projectionRevision:{const:'pl07-sea-shore-v2'}})})]};
  properties.undergroundContent.anyOf.push(object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W03'},geographyPreset:{const:'G09'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'ore-face'},landmarkAsset:{const:'core:obstacle-crystal-cluster'},places:{type:'array',minItems:2,maxItems:2,items:object({id:{enum:['ore-face','abandoned-heading']},nameJa:{type:'string',minLength:1},asset:{enum:['core:obstacle-crystal-cluster','core:obstacle-handcart']}})},source:object({kind:{const:'sealed-build-time'},pipelineId:{const:'PL20'},file:{const:'authoring/mme/content/sources/t12-ore-pl20.v1.json'},fileSha256:digest,projectionRevision:{const:'pl20-excavated-veins-v2'},poolId:{const:'t12-w03-pl20-source-pool-v1'},poolSha256:digest})}));
  properties.undergroundContent.anyOf.push(object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W04'},geographyPreset:{const:'G13'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'seepage-well'},landmarkAsset:{const:'core:obstacle-well'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'seepage-well'},nameJa:{type:'string',minLength:1},asset:{const:'core:obstacle-well'}})},source:object({pipelineId:{const:'PL09'},file:{const:library},fileSha256:digest,bindingId:{const:'w04-aquifer-branches'},resourceRef:{const:'mega-mega-expansion-t12:pl09-aquifer-branches'},projectionRevision:{const:'pl09-seeping-branches-v1'}})}));
  properties.undergroundContent.anyOf.push(object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W05'},geographyPreset:{const:'G19'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'cooling-monolith'},landmarkAsset:{const:'core:obstacle-standing-stone'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'cooling-monolith'},nameJa:{type:'string',minLength:1},asset:{const:'core:obstacle-standing-stone'}})},source:object({pipelineId:{const:'PL08'},file:{const:library},fileSha256:digest,bindingId:{const:'w05-cooling-trail'},resourceRef:{const:'mega-mega-expansion-t12:pl08-cooling-trail'},projectionRevision:{const:'pl08-cooling-rind-v2'}})}));
  properties.undergroundContent.anyOf.push(object({schemaVersion:{const:'t12-underground-content-v1'},world:{const:'W06'},geographyPreset:{const:'G29'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'strata-column'},landmarkAsset:{const:'core:obstacle-ruined-column'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'strata-column'},nameJa:{type:'string',minLength:1},asset:{const:'core:obstacle-ruined-column'}})},source:object({pipelineId:{const:'PL13'},file:{const:library},fileSha256:digest,bindingId:{const:'w06-buried-streets'},resourceRef:{const:'mega-mega-expansion-t12:pl13-buried-streets'},projectionRevision:{const:'pl13-buried-boundary-v1'}})}));
  if(kind==='authoring')schema.allOf=[...(schema.allOf||[]),{if:{required:['undergroundContent']},then:{required:['foundationContract'],properties:{foundationContract:object({schemaVersion:{const:'mme-foundation-v1'},generationVersion:{const:'mme-generation-v2'}})}}}];
  properties.historyContent = object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W01'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'civic-court'},landmarkAsset:{const:'core:obstacle-standing-stone'},places:{type:'array',minItems:3,maxItems:3,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({pipelineId:{const:'PL18'},file:{const:library},fileSha256:digest,bindingId:{const:'w01-city-skeleton'},resourceRef:{const:'mega-mega-expansion-t07:pl18-old-city'},projectionRevision:{const:'pl18-river-city-v1'}})});
  properties.historyContent = {anyOf:[properties.historyContent,object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W02'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'inner-court'},landmarkAsset:{const:'core:obstacle-standing-stone'},places:{type:'array',minItems:3,maxItems:3,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({pipelineId:{const:'PL11'},file:{const:library},fileSha256:digest,bindingId:{const:'w02-use-partitions'},resourceRef:{const:'mega-mega-expansion-t07:pl11-walled-farmland'},projectionRevision:{const:'pl11-enclosed-farmland-v1'}})})]};
  properties.historyContent.anyOf.push(object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W03'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'pilgrim-hospice'},landmarkAsset:{const:'core:obstacle-standing-stone'},places:{type:'array',minItems:3,maxItems:3,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({pipelineId:{const:'PL12'},file:{const:library},fileSha256:digest,bindingId:{const:'w03-pilgrim-rooms'},resourceRef:{const:'mega-mega-expansion-t07:pl12-pilgrim-road'},projectionRevision:{const:'pl12-pilgrim-road-v1'}})}));
  properties.historyContent.anyOf.push(object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W04'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'engine-court'},landmarkAsset:{const:'core:obstacle-clockwork-engine'},places:{type:'array',minItems:3,maxItems:3,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({pipelineId:{const:'PL19'},file:{const:library},fileSha256:digest,bindingId:{const:'w04-facility-links'},resourceRef:{const:'mega-mega-expansion-t07:pl19-industrial-links'},projectionRevision:{const:'pl19-cargo-canals-v1'}})}));
  properties.historyContent.anyOf.push(object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W05'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'brickworks-hall'},landmarkAsset:{const:'core:obstacle-low-table'},places:{type:'array',minItems:2,maxItems:2,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({kind:{const:'sealed-build-time'},pipelineId:{const:'PL25'},file:{const:'authoring/mme/content/sources/t07-rail-pl25.v1.json'},fileSha256:digest,projectionRevision:{const:'pl25-rail-brick-v1'},poolId:{const:'t07-w05-pl25-source-pool-v1'},poolSha256:digest})}));
  properties.historyContent.anyOf.push(object({schemaVersion:{const:'t07-history-content-v1'},world:{const:'W06'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'abandoned-customs'},landmarkAsset:{const:'core:obstacle-ruined-column'},places:{type:'array',minItems:2,maxItems:2,items:object({id:{type:'string'},nameJa:{type:'string'},asset:{type:'string',pattern:'^core:[a-z0-9-]+$'}})},source:object({pipelineId:{const:'PL15'},file:{const:library},fileSha256:digest,bindingId:{const:'w06-shore-links'},resourceRef:{const:'mega-mega-expansion-t07:pl15-abandoned-trade'},projectionRevision:{const:'pl15-abandoned-trade-v1'}})}));
  if(kind==='authoring')schema.allOf=[...(schema.allOf||[]),{if:{required:['historyContent']},then:{required:['foundationContract'],properties:{foundationContract:object({schemaVersion:{const:'mme-foundation-v1'},generationVersion:{const:'mme-generation-v2'}})}}}];
  // T11 is an explicitly implemented opt-in, not an expansion of old schemas.
  properties.oceanContent = object({schemaVersion:{const:'t11-ocean-content-v1'},world:{const:'W01'},geographyPreset:{const:'G06'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'lagoon-reef'},landmarkAsset:{const:'core:obstacle-coral-column'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'lagoon-reef'},nameJa:{type:'string',minLength:1,maxLength:80},asset:{const:'core:obstacle-coral-column'}})},source:object({pipelineId:{const:'PL20'},file:{const:'authoring/mme/pipelines/stamps/pl20.stamps.json'},fileSha256:digest,projectionRevision:{const:'pl20-coral-atoll-v2'},stamps:{type:'array',minItems:2,maxItems:2,items:object({id:{enum:['a','b']},width:{enum:[48,64]},height:{enum:[48,64]},outputHash:digest,rows:{type:'array',minItems:48,maxItems:64,items:{type:'string',minLength:48,maxLength:64,pattern:'^[01]+$'}}})}})});
  const kelpOcean=object({schemaVersion:{const:'t11-ocean-content-v1'},world:{const:'W02'},geographyPreset:{const:'G23'},chapters:{type:'array',minItems:3,maxItems:3,items:{type:'string',minLength:1,maxLength:80}},destinationLandmarkId:{const:'ancient-holdfast'},landmarkAsset:{const:'core:obstacle-kelp-trunk'},places:{type:'array',minItems:1,maxItems:1,items:object({id:{const:'ancient-holdfast'},nameJa:{type:'string',minLength:1,maxLength:80},asset:{const:'core:obstacle-kelp-trunk'}})},source:object({pipelineId:{const:'PL04'},file:{const:library},fileSha256:digest,bindingId:{const:'w02-kelp-recruitment'},resourceRef:{const:'mega-mega-expansion-t11:pl04-kelp-recruitment'},projectionRevision:{const:'pl04-kelp-canopy-v2'}})});
  properties.oceanContent={anyOf:[properties.oceanContent,kelpOcean]};
  const wreckOcean=clone(kelpOcean);wreckOcean.properties.world={const:'W03'};wreckOcean.properties.destinationLandmarkId={const:'silent-cargo-hold'};wreckOcean.properties.landmarkAsset={const:'core:obstacle-barrel-stack'};wreckOcean.properties.places.items.properties.id={const:'silent-cargo-hold'};wreckOcean.properties.places.items.properties.asset={const:'core:obstacle-barrel-stack'};Object.assign(wreckOcean.properties.source.properties,{pipelineId:{const:'PL12'},bindingId:{const:'w03-wreck-drift'},resourceRef:{const:'mega-mega-expansion-t11:pl12-wreck-drift'},projectionRevision:{const:'pl12-wreck-graveyard-v3'}});properties.oceanContent.anyOf.push(wreckOcean);
  const thermalOcean=clone(kelpOcean);thermalOcean.properties.world={const:'W04'};thermalOcean.properties.geographyPreset={const:'G11'};thermalOcean.properties.destinationLandmarkId={const:'white-smoker'};thermalOcean.properties.landmarkAsset={const:'core:obstacle-hydrothermal-vent'};thermalOcean.properties.places.items.properties.id={const:'white-smoker'};thermalOcean.properties.places.items.properties.asset={const:'core:obstacle-hydrothermal-vent'};Object.assign(thermalOcean.properties.source.properties,{pipelineId:{const:'PL41'},bindingId:{const:'w04-mineral-nucleation'},resourceRef:{const:'mega-mega-expansion-t11:pl41-mineral-nucleation'},projectionRevision:{const:'pl41-thermal-garden-v2'}});properties.oceanContent.anyOf.push(thermalOcean);
  const trenchOcean=clone(kelpOcean);trenchOcean.properties.world={const:'W05'};trenchOcean.properties.geographyPreset={const:'G19'};trenchOcean.properties.destinationLandmarkId={const:'trench-recorder'};trenchOcean.properties.landmarkAsset={const:'core:obstacle-navigation-console'};trenchOcean.properties.places.items.properties.id={const:'trench-recorder'};trenchOcean.properties.places.items.properties.asset={const:'core:obstacle-navigation-console'};trenchOcean.properties.source=object({pipelineId:{const:'PL31'},file:{const:'authoring/mme/content/sources/t11-trench-pl31.v1.json'},fileSha256:digest,projectionRevision:{const:'pl31-trench-observatory-v1'},templates:{type:'array',minItems:8,maxItems:8,items:object({id:{type:'string',pattern:'^t11-trench-[1-8]$'},width:{type:'integer',minimum:6,maximum:14},height:{type:'integer',minimum:6,maximum:14},rows:{type:'array',minItems:6,maxItems:14,items:{type:'string',minLength:6,maxLength:14,pattern:'^[0-5]+$'}},rawOutputHash:digest,artifactContentHash:digest,doorSidecarSha256:digest,buildReceiptSha256:digest,buildSeed:{type:'integer',minimum:0,maximum:4294967295},definitionHash:digest,work:object({steps:{type:'integer',minimum:1},nodes:{const:1},evaluations:{type:'integer',minimum:1},cells:{type:'integer',minimum:1}})})}});properties.oceanContent.anyOf.push(trenchOcean);
  const drownedOcean=clone(kelpOcean);drownedOcean.properties.world={const:'W06'};drownedOcean.properties.geographyPreset={const:'G33'};drownedOcean.properties.destinationLandmarkId={const:'civic-well'};drownedOcean.properties.landmarkAsset={const:'core:obstacle-well'};drownedOcean.properties.places.items.properties.id={const:'civic-well'};drownedOcean.properties.places.items.properties.asset={const:'core:obstacle-well'};Object.assign(drownedOcean.properties.source.properties,{pipelineId:{const:'PL18'},bindingId:{const:'w06-drowned-city'},resourceRef:{const:'mega-mega-expansion-t11:pl18-drowned-city'},projectionRevision:{const:'pl18-drowned-city-v2'}});properties.oceanContent.anyOf.push(drownedOcean);
  properties.geographyStructure = object({ schemaVersion: { const: 'mme-geography-structure-v1' }, mode: { enum: ['formal', 'custom', 'reference'] }, presetId: { type: 'string', pattern: '^G(?:2[5-9]|3[0-6])$' } });
  addDreamSchema(schema,kind);
  addPlanetSchema(schema,kind);
  addDigitalSchema(schema,kind);
  addMegastructureSchema(schema,kind);
  addArtMediumSchema(schema,kind);
  addMicroscopicSchema(schema,kind);
  addAbstractSchema(schema,kind);
  addReclamationSchema(schema,kind);
  schema.$id = `${base.$id}:strict-v1`;
  schema.title = `${base.title} — strict validation successor v1`;
  schema.description = 'Validation successor for the v2 data format. Historical v2 schema and all profile/descriptor bytes remain unchanged. Semantic cross-resource contracts are additionally checked by Compiler/domain validators.';
  return schema;
}
