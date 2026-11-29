// Closed renderer vocabulary. Render slots are not the public override API.
export const RENDER_SLOT_DEFAULTS = Object.freeze({
  base:'#293241', secondary:'#3d5a80', line:'#98c1d9', accent:'#ee6c4d', emissive:'#e0fbfc', outline:'#101820',
  body:'#496f5d', detail:'#88a096', leaf:'#4f772d', stem:'#31572c', petal:'#d88c9a', flowerCenter:'#f2cc8f', thorn:'#d8d4c6',
  trunk:'#6f4e37', bark:'#4d3526', branch:'#5d4030', surface:'#64748b', trim:'#94a3b8', metal:'#778899', fabric:'#8b5e83',
  panel:'#334155', light:'#bae6fd', warning:'#f59e0b', pipe:'#526779', tissue:'#8f5d75', membrane:'#b5838d', vein:'#6d1f45', fluid:'#5eead4',
  eye:'#fde68a', bioluminescent:'#67e8f9', spine:'#f4d6b0', organic:'#496f5d', paper:'#d7c9a9', shadow:'#080c1260'
});
// Existing catalogues expose material roles as well as these common authoring roles.
// This closed list does not confer authoring ownership of reserved renderer slots.
export const PUBLIC_PALETTE_ROLES = Object.freeze(Object.keys(RENDER_SLOT_DEFAULTS).filter(slot=>slot!=='shadow' && slot!=='paper'));
// Scene/theme layers historically accept the closed renderer vocabulary too
// (including flowerCenter, paper and shadow). Instance overrides still use the
// asset's public paletteSlots; these are separate contracts.
export const SCENE_PALETTE_ROLES = Object.freeze(Object.keys(RENDER_SLOT_DEFAULTS));
export function knownScenePaletteRole(slot) { return Object.hasOwn(RENDER_SLOT_DEFAULTS, slot); }
export function projectAuthoringPalette(asset, palette = {}) {
  const projected = {...palette};
  for (const [slot, role] of Object.entries(asset.renderSlotBindings || {})) {
    // An explicitly supplied semantic/material colour wins inside one layer.
    if (!Object.hasOwn(palette,slot) && Object.hasOwn(palette,role)) projected[slot]=palette[role];
  }
  return projected;
}
export function knownRenderSlot(slot) { return Object.hasOwn(RENDER_SLOT_DEFAULTS,slot); }
export function renderSlotsFor(asset) { return asset.renderSlots || asset.paletteSlots || []; }
export function validatePaletteContract(asset) {
  const errors=[];
  for(const [label,slots] of [['paletteSlots',asset.paletteSlots],['renderSlots',renderSlotsFor(asset)]]) {
    if(!Array.isArray(slots)||!slots.length||new Set(slots).size!==slots.length) {errors.push(`${asset.id}.${label}: invalid declaration`);continue;}
    for(const slot of slots) if(!knownRenderSlot(slot)) errors.push(`${asset.id}.${label}: unknown slot ${slot}`);
  }
  for(const slot of asset.paletteSlots||[]) if(!renderSlotsFor(asset).includes(slot)) errors.push(`${asset.id}: public slot ${slot} is not resolvable`);
  if((asset.paletteSlots||[]).includes('shadow')) errors.push(`${asset.id}: shadow is a reserved renderer slot`);
  if(Object.hasOwn(asset.defaultPalette||{},'shadow')) errors.push(`${asset.id}: shadow default is renderer-owned`);
  for(const [slot,publicSlot] of Object.entries(asset.renderSlotBindings||{})) {
    if(slot==='shadow'||!renderSlotsFor(asset).includes(slot)||!(asset.paletteSlots||[]).includes(publicSlot))errors.push(`${asset.id}: invalid render/public binding ${slot} -> ${publicSlot}`);
  }
  for(const [state,target] of Object.entries(asset.stateAliases||{}))if(!(asset.supportedStates||[]).includes(state)||!(asset.supportedStates||[]).includes(target)||asset.stateAliases[target])errors.push(`${asset.id}: invalid or recursive state alias ${state} -> ${target}`);
  for(const slot of Object.keys(asset.defaultPalette||{})) if(!renderSlotsFor(asset).includes(slot)) errors.push(`${asset.id}: default palette slot ${slot} is undeclared`);
  return errors;
}
const diagnostics=new Map();
export function paletteFallbackDiagnostics({clear=false}={}) {
  const result=[...diagnostics].map(([slot,count])=>({slot,count}));if(clear)diagnostics.clear();return result;
}
export function renderColor(palette,slot) {
  if(!slot)return null;
  if(!knownRenderSlot(slot))throw new Error(`unknown render palette slot: ${slot}`);
  if(slot==='shadow'&&palette?.[slot]&&palette[slot]!==RENDER_SLOT_DEFAULTS.shadow){diagnostics.set(slot,(diagnostics.get(slot)||0)+1);return RENDER_SLOT_DEFAULTS.shadow;}
  if(palette?.[slot])return palette[slot];
  diagnostics.set(slot,(diagnostics.get(slot)||0)+1);
  return RENDER_SLOT_DEFAULTS[slot];
}
