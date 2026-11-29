import { t } from "../localization/index.js";
import "../localization/ja-music.js";

export const TRACK_ADVANCE_POLICIES = Object.freeze([
  "track-end", "track-end-and-floor", "floor-only"
]);

export const TRACK_ADVANCE_LABELS = Object.freeze({
  get "track-end"() { return t("music.track-advance.track-end"); },
  get "track-end-and-floor"() { return t("music.track-advance.track-end-and-floor"); },
  get "floor-only"() { return t("music.track-advance.floor-only"); }
});

export function normalizeTrackAdvance(value, legacyChangeOnFloor) {
  if (TRACK_ADVANCE_POLICIES.includes(value)) return value;
  return legacyChangeOnFloor === false ? "track-end" : "track-end-and-floor";
}

export function cycleTrackAdvance(value, direction = 1) {
  const index = TRACK_ADVANCE_POLICIES.indexOf(normalizeTrackAdvance(value));
  const count = TRACK_ADVANCE_POLICIES.length;
  return TRACK_ADVANCE_POLICIES[(index + Math.sign(direction || 1) + count) % count];
}
