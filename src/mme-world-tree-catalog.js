import document from './mme-world-tree.generated.json' with {type:'json'};
import {buildMMELogicalWorldCatalog,resolveMMELogicalWorldSelection} from './mme-catalog.js';
import {hydrateMMEArtifact} from './worldgen45/gameplay-bridge.js';

export function buildWorldTreeCatalog(runtime) {
  if(![...runtime.packs.values()].some(p=>p.id==='mega-mega-expansion-t02'&&p.version===document.packageVersion))return [];
  return buildMMELogicalWorldCatalog({authoringCatalog:{worlds:document.worlds.map(w=>w.profile)},runtime,enabled:true,
    compileWorld:(profile,runtime)=>{
      const source=document.worlds.find(w=>w.profile.logicalWorldId===profile.logicalWorldId);
      const entry=runtime.gameplayGenerationCatalog().find(e=>e.resourceId===profile.worldGeographyRef);
      if(!source||!entry)throw Error('World-tree package resource missing');
      return hydrateMMEArtifact(runtime,entry,structuredClone(source.artifact));
    }});
}
export function resolveWorldTreeSelection(catalog,id) {
  const source=document.worlds.find(w=>w.profile.logicalWorldId===id);
  if(!source)throw Error('Unknown world-tree World');
  return resolveMMELogicalWorldSelection(catalog,id,source.selectionPlan);
}
