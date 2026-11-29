import { workshopFlowRows, workshopStairsRows, workshopToolRows } from "./workshop-interface-tools.js";
import { workshopFileRows } from "./workshop-interface-file.js";
import { sandboxRows } from "./workshop-interface-sandbox.js";
import { fixedEditorRows } from "./workshop-interface-fixed.js";
import { workshopEditRows } from "./workshop-interface-edit.js";
import { workshopPanelRows } from "./workshop-interface-panel.js";
import { workshopRuntimeRows } from "./workshop-interface-runtime.js";
import { workshopOperationRows } from "./workshop-interface-operation.js";

const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const groups = [
  ["workshop-flow", workshopFlowRows],
  ["workshop-stairs", workshopStairsRows],
  ["workshop-tools", workshopToolRows],
  ["workshop-file", workshopFileRows],
  ["sandbox-display", sandboxRows],
  ["fixed-editor", fixedEditorRows],
  ["workshop-edit", workshopEditRows],
  ["workshop-panel", workshopPanelRows],
  ["workshop-runtime", workshopRuntimeRows],
  ["workshop-operation", workshopOperationRows]
];

export function ltaWorkshopInterfaceCandidateEntries(locale) {
  const column = languages.indexOf(locale) + 1;
  return column ? groups.flatMap(([namespace, rows]) => rows.map(row => [`${namespace}.${row[0]}`, row[column]])) : [];
}
