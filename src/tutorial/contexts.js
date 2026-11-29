import "./mode-messages.js";

const modes = [
  { id: "first-visit", articleId: "basic-controls", menus: ["title"] },
  { id: "challenge", menus: ["challenge-worlds", "challenge-dungeons", "challenge-detail"], parent: "play", command: "challenge-worlds" },
  { id: "free-play", menus: ["freeplay", "detail"], parent: "play", command: "freeplay" },
  { id: "mugen-jigen", menus: ["mugen-resume"], parent: "play", command: "mugen" },
  { id: "generated-worlds", menus: ["mme-hub"], parent: "play", command: "mme" },
  { id: "block-dim", menus: ["blockdim"], parent: "play", command: "blockdim" },
  { id: "workshop", menus: ["workshop"], parent: "other", command: "sandbox" },
  { id: "mods", menus: ["mod-manager"], command: "mod-manager" },
  { id: "music", menus: ["music-player", "music-eq", "music-deesser", "music-loudness"] },
  { id: "settings", menus: ["settings"], command: "settings" }
].map(({ id, articleId = id, menus, parent, command }) => Object.freeze({
  id, articleId, menus: Object.freeze(menus), parent, command,
  textKey: `tutorial.mode.${id}`, openKey: `guide.open-${id}`
}));

const modeByMenu = new Map(modes.flatMap(mode => mode.menus.map(menu => [menu, mode])));
const modeByArticle = new Map(modes.map(mode => [mode.articleId, mode]));

const storageKey = "yu-sokai-tutorial-seen-modes-v1";
const knownModes = new Set(modes.map(mode => mode.id));

export function tutorialModeForMenu(menu) {
  return modeByMenu.get(menu) ?? null;
}

export function tutorialModeForArticle(articleId) {
  return modeByArticle.get(articleId) ?? null;
}

export function createTutorialModeHints(readStorage = () => globalThis.localStorage) {
  let loaded = false;
  const seen = new Set();
  return function offerTutorialMode(menu) {
    const mode = tutorialModeForMenu(menu);
    if (!mode) return null;
    if (!loaded) {
      loaded = true;
      try {
        const stored = JSON.parse(readStorage()?.getItem(storageKey));
        if (Array.isArray(stored)) for (const id of stored) if (knownModes.has(id)) seen.add(id);
      } catch { /* Optional hints remain accessible without storage. */ }
    }
    if (seen.has(mode.id)) return null;
    seen.add(mode.id);
    try { readStorage()?.setItem(storageKey, JSON.stringify([...seen])); }
    catch { /* Keep showing each hint at most once in this game session. */ }
    return mode;
  };
}
