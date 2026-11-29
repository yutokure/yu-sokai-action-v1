import { colorRows, materialRows, catalogRows } from "./editor-scene-materials.js";
import { sceneRows } from "./editor-scene-appearance.js";
import { sceneValidationRows } from "./editor-scene-validation.js";
import { settingsRows } from "./editor-settings-copy.js";

const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const groups = [
  ["workshop-color", colorRows],
  ["workshop-materials", materialRows],
  ["workshop-catalog", catalogRows],
  ["workshop-scene", [...sceneRows, ...sceneValidationRows]],
  ["settings", settingsRows]
];

export function ltaEditorSceneSettingsCandidateEntries(locale) {
  const column = languages.indexOf(locale) + 1;
  return column ? groups.flatMap(([domain, rows]) => rows.map(row => [`${domain}.${row[0]}`, row[column]])) : [];
}
