import { pauseResultRows } from "./pause-result.js";
import { menuShellRows } from "./menu-shell.js";
import { researchRows } from "./research.js";
import { detailRows } from "./detail.js";

const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const rows = [...pauseResultRows, ...menuShellRows, ...researchRows, ...detailRows];

export function ltaMenusResearchCandidateEntries(locale) {
  const column = languages.indexOf(locale) + 1;
  return column ? rows.map(row => [row[0], row[column]]) : [];
}
