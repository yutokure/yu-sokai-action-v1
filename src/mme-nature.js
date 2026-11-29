import document from './mme-nature.generated.json' with {type:'json'};
import { buildMMELogicalWorldCatalog, resolveMMELogicalWorldSelection } from './mme-catalog.js';
import { hydrateMMEArtifact } from './worldgen45/gameplay-bridge.js';

export function buildNatureCatalog(runtime) {
  // Do not advertise uninstalled content or silently start a fallback World.
  if(![...runtime.packs.values()].some(p=>p.id==='mega-mega-expansion-t01'&&p.version===document.packageVersion)) return [];
  return buildMMELogicalWorldCatalog({authoringCatalog:{worlds:document.worlds.map(w=>w.profile)},runtime,enabled:true,
    compileWorld:(profile,runtime)=>{
      const source=document.worlds.find(w=>w.profile.logicalWorldId===profile.logicalWorldId);
      const entry=runtime.gameplayGenerationCatalog().find(e=>e.resourceId===profile.worldGeographyRef);
      if(!source || !entry)throw Error('Nature World package is missing');
      return hydrateMMEArtifact(runtime,entry,structuredClone(source.artifact));
    }});
}
export function resolveNatureSelection(catalog,id) {
  const source=document.worlds.find(w=>w.profile.logicalWorldId===id);
  if(!source)throw Error('Unknown nature World');
  return resolveMMELogicalWorldSelection(catalog,id,source.selectionPlan);
}
