import { travelSaveRows } from "./travel-save.js";
import { travelDialogRows } from "./travel-dialog.js";
import { travelGenerationRows } from "./travel-generation.js";
import { travelDisplayRows } from "./travel-display.js";
import { travelBlockDimRows } from "./travel-blockdim.js";

const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const rows = [...travelSaveRows, ...travelDialogRows, ...travelGenerationRows, ...travelDisplayRows, ...travelBlockDimRows];

export function ltaTravelStorageCandidateEntries(locale) {
  const column = languages.indexOf(locale);
  return column < 0 ? [] : rows.map(([key, ...translations]) => [key, translations[column]]);
}
