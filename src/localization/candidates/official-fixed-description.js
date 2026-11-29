import { LOCALES, SOURCE_LOCALE } from "../locales.js";
import { fantasyFixedDescriptions } from "./fantasy-fixed-descriptions.js";
import { fixedDescriptions10To13 } from "./fixed-descriptions-10-13.js";
import { fixedDescriptions14To17 } from "./fixed-descriptions-14-17.js";
import { fixedDescriptions18To21 } from "./fixed-descriptions-18-21.js";
import { fixedDescriptions22To25 } from "./fixed-descriptions-22-25.js";
import { fixedDescriptions26To29 } from "./fixed-descriptions-26-29.js";

const rows = [
  ...fixedDescriptions10To13, ...fixedDescriptions14To17, ...fixedDescriptions18To21,
  ...fixedDescriptions22To25, ...fixedDescriptions26To29
];

export function ltaFixedDescriptionCandidateEntries(locale) {
  const index = LOCALES.findIndex(({ id }) => id === locale);
  if (index < 0 || locale === SOURCE_LOCALE) return [];
  const fixed = rows.map(row => {
    const [id] = row;
    const text = row[index];
    if (row.length !== LOCALES.length || typeof text !== "string" || !text.trim()) {
      throw new TypeError(`Invalid Fixed Map description: ${id}, ${locale}`);
    }
    return [`official-fixed-description.${id}`, text];
  });
  return [...fixed, ...fantasyFixedDescriptions.map(row => {
    const [packId, localId] = row;
    const text = row[index + 2];
    if (row.length !== LOCALES.length + 2 || typeof text !== "string" || !text.trim()) {
      throw new TypeError(`Invalid Fantasy Realms fixed-map description: ${packId}:${localId}, ${locale}`);
    }
    return [`official-fantasy-fixed-description.${packId}.${localId}`, text];
  })];
}
