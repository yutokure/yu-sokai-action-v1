import { ltaCandidateEntries as coreEntries } from "./lta-final.js";
import { ltaChallengeDungeonCandidateEntries } from "./challenge-dungeons.js";
import { ltaChallengePlayCandidateEntries } from "./challenge-play.js";
import { ltaCombatMusicCandidateEntries } from "./combat-music.js";
import { ltaEditorSceneSettingsCandidateEntries } from "./editor-scene-settings.js";
import { ltaGenerationNameCandidateEntries } from "./generation-names.js";
import { ltaGuideCandidateEntries } from "./guide.js";
import { ltaLegacyAppearanceCandidateEntries } from "./legacy-appearance.js";
import { ltaMenusResearchCandidateEntries } from "./menus-research.js";
import { ltaModStartupCandidateEntries } from "./mod-startup.js";
import { ltaNavigationCandidateEntries } from "./navigation.js";
import { ltaFixedDescriptionCandidateEntries } from "./official-fixed-description.js";
import { ltaOfficialWorldCandidateEntries } from "./official-worlds.js";
import { ltaSaveCandidateEntries } from "./save.js";
import { ltaTravelStorageCandidateEntries } from "./travel-storage.js";
import { ltaTutorialCandidateEntries } from "./tutorial.js";
import { ltaWorkshopInterfaceCandidateEntries } from "./workshop-interface.js";
import { ltaWorkshopCandidateEntries } from "./workshop.js";
import { learningCandidateEntries } from "./learning.js";

// Explicit review input. Production preferences resolve published locales only.
export function ltaCandidateEntries(locale) {
  return [
    ...coreEntries(locale),
    ...ltaChallengeDungeonCandidateEntries(locale),
    ...ltaChallengePlayCandidateEntries(locale),
    ...ltaCombatMusicCandidateEntries(locale),
    ...ltaEditorSceneSettingsCandidateEntries(locale),
    ...ltaGenerationNameCandidateEntries(locale),
    ...ltaGuideCandidateEntries(locale),
    ...ltaLegacyAppearanceCandidateEntries(locale),
    ...ltaMenusResearchCandidateEntries(locale),
    ...ltaModStartupCandidateEntries(locale),
    ...ltaNavigationCandidateEntries(locale),
    ...ltaFixedDescriptionCandidateEntries(locale),
    ...ltaOfficialWorldCandidateEntries(locale),
    ...ltaSaveCandidateEntries(locale),
    ...ltaTravelStorageCandidateEntries(locale),
    ...ltaTutorialCandidateEntries(locale),
    ...ltaWorkshopInterfaceCandidateEntries(locale),
    ...ltaWorkshopCandidateEntries(locale),
    ...learningCandidateEntries(locale)
  ];
}
