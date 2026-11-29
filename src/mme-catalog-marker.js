export const MME_LOGICAL_WORLD_CATALOG_GROUP = "mme-logical-world";

export function isMMELogicalWorldEntry(entry) {
  return entry?.catalogGroup === MME_LOGICAL_WORLD_CATALOG_GROUP;
}
