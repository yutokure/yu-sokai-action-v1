// Gate H palette slot migration layer (FH-ABI-01 / FH-SLOT-MODEL-01).
//
// Numeric binding indices are a compatibility ABI, not the primary semantics.
// The canonical meaning lives in semantic slots; this module is the ONLY
// place that maps { channel, binding index } to semantic slot. Palette
// application logic must not embed its own numeric table.
//
// Canonical roles follow the generator ABI reality (generator-families.js):
// floor 1 = primary floor, 2 = secondary floor, 3 = water floor;
// wall 1 = primary wall, 2 = secondary wall, 3 = water wall (drawn as an
// impassable surface). Bundled templates historically declare wall 3 as
// natural-barrier; that name is kept as a deprecated alias for water
// and normalizes to water. Declaration (template.bindingSlots) wins over this
// legacy table; undeclared indices resolve to the channel primary role as a
// declared compatibility default, not an inference.
export const PALETTE_ABI_VERSION = "1";
export const LEGACY_BINDING_SLOTS = Object.freeze({
  floor: Object.freeze({ 1: "floor", 2: "secondary-floor", 3: "water" }),
  wall: Object.freeze({ 1: "wall", 2: "secondary-wall", 3: "water" }),
  object: Object.freeze({ 1: "object" }),
  decoration: Object.freeze({ 1: "decoration" })
});
// Deprecated alias kept for third-party palettes and bundled templates that
// still declare wall index 3 as natural-barrier. Canonical role is water.
export const DEPRECATED_SLOT_ALIASES = Object.freeze({
  "natural-barrier": "water"
});
export const CHANNEL_PRIMARY_SLOT = Object.freeze({
  floor: "floor",
  wall: "wall",
  object: "object",
  decoration: "decoration"
});
export function canonicalSlotName(slot) {
  if (typeof slot !== "string") return slot;
  return DEPRECATED_SLOT_ALIASES[slot] || slot;
}
export function resolveBindingSlot(channel, bindingIndex, declaredBindingSlots) {
  const indexKey = String(bindingIndex);
  const declared = declaredBindingSlots?.[channel]?.[indexKey];
  if (typeof declared === "string" && declared) return canonicalSlotName(declared);
  const legacy = LEGACY_BINDING_SLOTS[channel]?.[indexKey];
  if (typeof legacy === "string" && legacy) return legacy;
  return CHANNEL_PRIMARY_SLOT[channel] || channel;
}
// Declared resolution chain for a semantic slot (FH-MISSING-SLOT-01):
// canonical -> deprecated alias -> channel primary. Each step checks an
// explicit slotBindings entry first, then the palette slot head member.
// Returns the member object or null when the chain is exhausted.
export function resolvePaletteMember(paletteSlots, slotBindings, slot, channel) {
  const canonical = canonicalSlotName(slot);
  const primary = CHANNEL_PRIMARY_SLOT[channel] || channel;
  const chain = [canonical];
  if (canonical === "water" && !chain.includes("natural-barrier")) chain.push("natural-barrier");
  if (slot === "natural-barrier" && !chain.includes("water")) chain.push("water");
  if (primary && !chain.includes(primary)) chain.push(primary);
  const slots = paletteSlots || {};
  const bindings = slotBindings || {};
  for (const step of chain) {
    if (bindings[step] !== undefined && bindings[step] !== null) return bindings[step];
    const members = slots[step];
    if (Array.isArray(members) && members.length > 0 && members[0] !== undefined && members[0] !== null) return members[0];
  }
  return null;
}
