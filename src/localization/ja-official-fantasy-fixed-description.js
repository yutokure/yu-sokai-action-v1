import { fantasyFixedDescriptions } from "./candidates/fantasy-fixed-descriptions.js";
import { defineMessages } from "./runtime.js";

defineMessages("official-fantasy-fixed-description", fantasyFixedDescriptions.map(([packId, localId, text]) =>
  [`${packId}.${localId}`, text]));
