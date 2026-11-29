import { t } from "./localization/index.js";
import "./localization/ja-player-menu.js";
import "./localization/ja-shell.js";
import "./localization/ja-support-screens.js";
import "./tutorial/messages.js";
import "./localization/ja-challenge.js";
import "./localization/ja-challenge-play.js";

// Row IDs drive keyboard focus, pointer activation and drawings on the title and play screens.
const item = (id, label, primary = false) => ({ id, label, primary });
export const playerMenuTitles = Object.freeze({
  get title() { return t("shell.title"); },
  get play() { return t("player-menu.play"); },
  get freeplay() { return t("player-menu.freeplay"); },
  get adventures() { return t("player-menu.adventures"); },
  get other() { return t("player-menu.other"); },
  get "how-to"() { return t("tutorial.menu.how-to"); },
  get practice() { return t("tutorial.menu.practice"); },
  get "challenge-worlds"() { return t("challenge.menu.worlds"); },
  get "challenge-dungeons"() { return t("challenge.menu.dungeons"); },
  get "challenge-detail"() { return t("challenge.menu.detail"); }
});

export function playerMenuRows(screen, view = {}) {
  const back = item("back", t("dialog.back"));
  if (screen === "title") return [
    item("play", t("player-menu.play"), true), item("controls", t("player-menu.controls")), item("mod-manager", t("player-menu.mod-manager")),
    item("settings", t("settings.title")), item("other", t("player-menu.other")), item("how-to", t("tutorial.menu.how-to"))
  ];
  if (screen === "how-to") return [item("practice", t("tutorial.menu.practice"), true),
    item("player-guide", t("tutorial.menu.guide")),
    ...(view.localeReview ? [item("locale-review", t("learning.review-title"))] : []), back];
  if (screen === "practice") return [
    ...(view.tutorialResume ? [item("practice-resume", t("tutorial.menu.resume"), true)] : []),
    item("practice-start", t("tutorial.basic.title"), !view.tutorialResume),
    ...(view.workshopTutorialResume ? [item("practice-workshop-resume", t("tutorial.workshop.resume"))] : []),
    item("practice-workshop-start", t("tutorial.workshop.title")),
    item("practice-blockdim", t("tutorial.block-dim.title")),
    item("practice-learning", t("learning.chapter")),
    item("practice-guide", t("tutorial.menu.guide")),
    ...(view.firstChallenge ? [item("practice-challenge", t("challenge.menu.first-dungeon"))] : []), back
  ];
  if (screen.startsWith("challenge-") && view.challengeRows) return [...view.challengeRows, back];
  if (screen === "other") return [item("sandbox", t("player-menu.my-world")), item("sandbox-advanced", t("player-menu.advanced-workshop")), back];
  if (screen === "adventures") return [...view.specials.map(entry => item("extra/" + entry.id, entry.name)), back];
  if (screen === "play") {
    const rows = [];
    if (view.checkpoint) rows.push(item("continue", view.checkpoint));
    if (view.mmeResume) rows.push(item("mme-resume", t("player-menu.resume-mme")));
    rows.push(item("challenge-worlds", t("challenge.title")));
    rows.push(item("freeplay", t("player-menu.play-freeplay"), true),
      item("mugen", t("player-menu.play-mugen")), item("mme", t("player-menu.play-mme")),
      item("blockdim", t("player-menu.play-blockdim")));
    if (view.specials.length) rows.push(item("adventures", t("player-menu.adventures")));
    return [...rows, back];
  }
  if (screen !== "freeplay") return [];
  const rows = [item("new", view.selectedMME ? t("player-menu.launch-selected-mme", { world: String(view.selectedMME) }) : t("player-menu.launch-new"), true),
    item("world", t("player-menu.select-world", { world: String(view.world) })), item("dungeon", t("player-menu.select-dungeon", { dungeon: String(view.dungeon) })),
    item("generator", t("player-menu.select-generator", { generator: String(view.generator) })), item("exploration", t("player-menu.exploration", { state: t(view.exploration ? "settings.value.on" : "settings.value.off") })),
    item("detail", t("player-menu.detailed-generation"))];
  if (view.selectedMME) rows.push(item("mme-seed", t("player-menu.mme-seed", { seed: String(view.seed) })), item("mme-reroll", t("player-menu.reroll-mme-seed")));
  if (view.checkpoint && !view.blockCheckpoint) rows.push(item("continue", view.checkpoint), item("discard-continue", t("player-menu.discard-checkpoint")));
  return [...rows, back];
}

// Missing selections remain in the saved draft. Only the catalog projection is eligible for launch.
export function preserveDetailTypes(previous, available, catalogKeys, weights) {
  const missing = (Array.isArray(previous) ? previous : []).filter(type => type && typeof type.id === "string"
    && typeof type.kind === "string" && !catalogKeys.has(type.kind + ":" + type.id)
    && weights?.[type.kind + ":" + type.id] !== 0);
  return [...available, ...missing];
}

// Old saves may carry only the unqualified generatorWeights map. A present
// typed weight (including zero) takes precedence exactly as it does at draw.
export function detailWeightsAllUnavailable(draft, catalog) {
  const typed = draft?.generationWeights || {};
  const legacy = draft?.generatorWeights || {};
  const positive = weight => Number(weight) >= 1;
  if (!Object.values(typed).some(positive) && !Object.values(legacy).some(positive)) return false;
  return !catalog.some(entry => positive(typed[entry.key]
    ?? ((entry.kind === "generator" || entry.kind === "fixed-map") ? legacy[entry.id] : 0)));
}
