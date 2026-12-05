import { t } from "../localization/index.js";
import "../localization/ja-music.js";
import "../localization/ja-music-display.js";
import "../localization/ja-music-runtime.js";
import "../localization/ja-shell.js";
import "../localization/ja-support-screens.js";
import { hitRect, menuRowRects } from "../pause-layout.js";
import { spatialMenuTarget } from "../ui-nav.js";
import { ANALYSIS_PHASE_LABELS } from "./music-analysis-work.js";
import { normalizeTrackAdvance, TRACK_ADVANCE_LABELS } from "./music-navigation-policy.js";

const controlRows = {
  player: [["enabled"], ["previous", "play", "stop", "next"], ["retry", "mode", "volume"]],
  sound: [["eq"], ["deesser"], ["loudness"]],
  library: [["files", "link"], ["list", "unlink"], ["up", "down"], ["remove", "clear"], ["stairs"]]
};

const pages = Object.freeze(["player", "sound", "library"]);

const frame = Object.freeze({
  panel: Object.freeze({ x: 65, y: 20, w: 1150, h: 670 }),
  header: Object.freeze({ x: 98, y: 34, w: 1103, h: 76 }),
  nowPlaying: Object.freeze({ x: 98, y: 123, w: 1103, h: 32 }),
  footer: Object.freeze({ x: 98, y: 620, w: 1103, h: 58 })
});
const controlsColumn = Object.freeze({ x: 666, y: 168, w: 535, h: 434 });
const listColumn = Object.freeze({ x: 98, y: 198, w: 542, h: 416 });

export function musicPlayerLayout({
  page = "player", tracks, folders, trackIndex = 0, folderIndex = 0, showFolders, large, scale = 1, topInset = 0
}) {
  const rows = controlRows[page];
  const uiScale = Math.max(1, Math.min(1.3, Number(scale) || 1));
  const gap = Math.round(8 * uiScale);
  const h = Math.floor(Math.min((large ? 76 : 58) * uiScale,
    (controlsColumn.h - gap * (rows.length - 1)) / rows.length));
  const controlGroups = rows.map((ids, index) => ({
    x: controlsColumn.x, y: controlsColumn.y + index * (h + gap), w: controlsColumn.w, h
  }));
  const controls = rows.flatMap((ids, rowIndex) => {
    const row = controlGroups[rowIndex];
    const available = row.w - gap * (ids.length - 1);
    const weights = ids.map(id => id === "play" ? 1.55 : 1);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let x = row.x;
    return ids.map((id, column) => {
      const w = available * weights[column] / totalWeight;
      const rect = { id, x, y: row.y, w, h };
      x += w + gap;
      return rect;
    });
  }).map((rect, index) => ({ ...rect, index }));
  // The shared player's-guide fallback reserve pushes the header row (tabs and
  // BACK) below the reserved band through the same topInsetForReserve contract as
  // the settings/My World layouts. The row only moves as far as a full-height
  // touch target still fits above the control column; a squeezed row would shrink
  // the tab targets, so the icon-dock fallback owns that case instead.
  const headerTop = frame.header.y;
  const headerHeight = Math.min(frame.header.h, h);
  const requested = Math.max(0, Number(topInset) || 0);
  // Never above the control column: the row keeps its full touch height.
  const headerInset = Math.min(requested, controlsColumn.y - headerHeight);
  const tabTop = Math.max(headerTop, headerInset);
  const tabs = pages.map((id, index) => ({
    id, label: t("music.tab." + id), tab: true, index: controls.length + index,
    x: 454 + 190 * index, y: tabTop, w: 180, h: headerHeight
  }));
  controls.push(...tabs);
  const back = { id: "back", index: controls.length, x: 1025, y: tabTop, w: 176, h: headerHeight };
  controls.push(back);

  const listHeight = Math.floor((large ? 76 : 50) * uiScale);
  const listGap = Math.round(6 * uiScale);
  const maxRows = Math.floor((listColumn.h + listGap) / (listHeight + listGap));
  const list = (items, selected) => {
    const first = Math.max(0, Math.min(items.length - maxRows, selected - Math.floor(maxRows / 2)));
    return menuRowRects(items, { ...listColumn, h: listHeight, gap: listGap }, first, maxRows);
  };
  return {
    ...frame,
    back,
    page,
    tabs,
    list: listColumn,
    controlGroups,
    controls,
    tracks: page !== "sound" && !showFolders ? list(tracks, trackIndex) : [],
    folders: page === "library" && showFolders ? list(folders, folderIndex) : []
  };
}

export function hitMusicPlayer(layout, x, y) {
  for (const area of ["tracks", "folders", "controls"]) {
    const row = hitRect(layout[area], x, y);
    if (row) return { area, row };
  }
  return null;
}

/** Only rows in the same control band compete for left/right. Cross the
 * list boundary from that band's left edge and return to its retained row. */
export function musicMenuTarget(layout, controls, focus, axis, direction, body, listFocus) {
  const { area, row } = focus;
  const target = (candidate, targetArea = "controls") => candidate
    ? { area: candidate.tab ? "tabs" : targetArea, row: candidate } : null;
  const spatial = candidates => spatialMenuTarget(row, candidates, axis, direction);
  const activeTab = () => target(layout.tabs.find(tab => tab.id === layout.page));
  if (row.tab || (area === "controls" && row.id === "back")) {
    if (axis === "h") return target(spatial([...layout.tabs, layout.back]));
    if (direction < 0) return null;
    return (row.tab ? body : target(spatial(controls))) ?? body;
  }
  if (area === "tracks" || area === "folders") {
    if (axis === "v") return direction < 0 ? activeTab() : null;
    if (direction < 0) return null;
    const group = spatial(layout.controlGroups.filter(rect => controls.some(control => control.y === rect.y)));
    return target(controls.find(control => control.y === group?.y));
  }
  if (axis === "h") {
    const neighbor = target(spatial(controls.filter(control => control.y === row.y)));
    return neighbor ?? (direction < 0 ? listFocus : null);
  }
  const neighbor = target(spatial(controls));
  if (neighbor || direction > 0) return neighbor;
  return row.x + row.w / 2 >= layout.back.x ? target(layout.back) : activeTab();
}

/** Keep the same list entry across refreshes when it still exists. */
export function restoreMusicListIndex(items, id, index) {
  if (id != null && items[index]?.id === id) return index;
  const found = id == null ? -1 : items.findIndex(item => item.id === id);
  return found >= 0 ? found : Math.max(0, Math.min(items.length - 1, index));
}

const failureGuidanceKeys = Object.freeze({
  permission: "music.failure.guidance-permission",
  missing: "music.failure.guidance-missing",
  unsupported: "music.failure.guidance-unsupported",
  decode: "music.failure.guidance-decode",
  network: "music.failure.guidance-network",
  timeout: "music.failure.guidance-timeout",
  io: "music.failure.guidance-io",
  stuck: "music.failure.guidance-stuck",
  unknown: "music.failure.guidance-unknown"
});

/**
 * One failure description for the player UI. The failed track is kept
 * separate from the selected/playing track, and a recoverable attempt still
 * exposes an explicit retry instead of looking like a permanent load.
 */
export function musicFailureView(transport = {}) {
  const loading = transport?.loading;
  if (loading?.state === "recoverable") {
    return {
      trackId: loading.trackId ?? null,
      trackName: loading.trackName ?? null,
      message: t("music.failure.recoverable"),
      guidance: t("music.failure.guidance-recoverable"),
      reason: loading.waitingReason || loading.errorClassification || null,
      attemptId: loading.requestId ?? null,
      retryable: true,
      stuckIo: false
    };
  }
  const failure = transport?.failure;
  if (!failure) return null;
  const kind = failure.stuckIo ? "stuck" : failure.kind;
  return {
    trackId: failure.trackId ?? null,
    trackName: failure.trackName ?? null,
    message: t("music.failure.title"),
    guidance: t(failureGuidanceKeys[kind] ?? failureGuidanceKeys.unknown),
    reason: failure.reason || null,
    attemptId: failure.attemptId ?? null,
    retryable: failure.retryable !== false,
    stuckIo: Boolean(failure.stuckIo)
  };
}

export function musicTransportAction(transport) {
  const action = (label, status) => ({ label: t("music.action." + label), status: t("music.status." + status) });
  if (!transport.intentEnabled && !transport.desiredEnabled) return action("play", "disabled");
  if (transport.stopLatch) return action("play", "stopped");
  if (transport.userPaused) return action("resume", "paused");
  // Playing wins over a retained failure record: after an automatic advance the
  // previous track's failure can still be published, but the control must keep
  // pausing the track that is actually audible (DSR-05/06 review P2-2).
  if (transport.playing) return action("pause", "playing");
  const failure = musicFailureView(transport);
  if (failure && transport.loading?.state === "recoverable") return action("retry", "failed");
  if (transport.loading) return action("loading", "loading");
  if (failure) return action(failure.retryable ? "retry" : "play", "failed");
  return action("play", transport.activeTrackId != null ? "waiting" : "stopped");
}

export function musicSoundDetails(effects, active) {
  const deEsser = active?.meter?.deEsser;
  const reduction = active?.meter?.deEsserReductionDb;
  const toggle = effect => effect ? t(effect.enabled ? "settings.value.on" : "settings.value.off") : "—";
  return [
    { id: "eq", description: t("music.sound.eq-description"),
      status: effects?.eq?.enabled && effects.eq.bypass ? t("music.sound.bypass") : t("music.sound.setting", { state: toggle(effects?.eq) }) },
    { id: "deesser", description: t("music.sound.deesser-description"),
      status: deEsser?.measurementState === "ACTIVE" && Number.isFinite(reduction)
        ? t("music.sound.reduction-active", { reduction: reduction.toFixed(1) })
        : t("music.sound.reduction-idle", { state: toggle(effects?.deEsser) }) },
    { id: "loudness", description: t("music.sound.loudness-description"),
      status: t("music.sound.normalization", { leveler: toggle(effects?.leveler), limiter: toggle(effects?.limiter) }) }
  ];
}

function musicControlLabels(transport, state) {
  const volume = transport.volume ?? 0;
  return {
    enabled: t("music.controls.enabled", { state: t(transport.intentEnabled ? "settings.value.on"
      : transport.desiredEnabled ? "music.status.preparing" : "settings.value.off") }),
    previous: t("music.controls.previous"), next: t("music.controls.next"), play: musicTransportAction(transport).label, stop: t("music.controls.stop"),
    retry: t("music.controls.retry"),
    mode: transport.mode === "shuffle" ? t("music.controls.shuffle") : t("music.controls.sequence"),
    volume: t("music.controls.volume", { volume: String(Math.round(volume * 100)) }),
    files: t("music.controls.files"), link: state.musicLinkBusy ? t("music.controls.link-busy") : t("music.controls.link-folder"),
    list: state.musicShowFolders ? t("music.controls.show-tracks") : t("music.controls.show-folders"), unlink: t("music.controls.unlink"),
    eq: t("music.controls.eq"), deesser: t("music.controls.deesser"), loudness: t("music.controls.loudness"),
    remove: t("music.controls.remove"), up: t("music.controls.up"), down: t("music.controls.down"), clear: t("music.controls.clear"),
    stairs: t("music.controls.stairs", { advance: TRACK_ADVANCE_LABELS[normalizeTrackAdvance(transport.trackAdvance)] }),
    back: t("dialog.back")
  };
}

const statuses = new Set(["waiting", "running", "success", "failed", "timed-out", "cancelled"]);
const waits = new Set(["source-cleanup", "playback-cleanup", "playback-active", "resource-owner"]);

const selectedAnalysisStatuses = new Map([
  ["QUEUED", "music.analysis.waiting"],
  ["ANALYZING", "music.analysis.running"],
  ["DONE", "music.analysis.success"],
  ["TIMED_OUT", "music.analysis.timed-out"],
  ["DEFERRED", "music-display.analysis-deferred"],
  ["STALE", "music-display.analysis-stale"]
]);

const selectedAnalysisFailures = new Map([
  ["audio-analysis-unsupported-layout", "music-display.analysis-unsupported-layout"],
  ["audio-decode-size-limit", "music-display.analysis-memory-limit"],
  ["analysis-invalid-metadata", "music-display.analysis-invalid-metadata"],
  ["analysis-invalid-format", "music-display.analysis-invalid-format"],
  ["audio-decode-invalid-format", "music-display.analysis-invalid-format"],
  ["analysis-unrecognized-format", "music-display.analysis-unrecognized-format"],
  ["analysis-unsupported-format", "music.recovery.unsupported-format"],
  ["analysis-source-missing", "music.recovery.source-missing"],
  ["analysis-source-permission", "music.recovery.source-permission"],
  ["analysis-read-failed", "music.recovery.read-failed"],
  ["analysis-fetch-failed", "music.recovery.read-failed"],
  ["analysis-source-changed", "music-runtime.analysis-source-mismatch"],
  ["analysis-source-identity-unavailable", "music-runtime.verify-source-update"]
]);

export function musicSelectedAnalysisText(analysis = {}) {
  const state = analysis.state || "UNKNOWN";
  if (state === "ERROR") {
    const message = t(selectedAnalysisFailures.get(analysis.errorCode) ?? "music-display.analysis-failed");
    return analysis.errorCode
      ? t("music-display.analysis-error-code", { message, code: `[${analysis.errorCode}]` })
      : message;
  }

  const hasResults = state === "DONE" && Number.isFinite(analysis.integratedLufs) && Number.isFinite(analysis.truePeakDbtp);
  const measurement = (value, unit) => hasResults && Number.isFinite(value) ? `${value.toFixed(1)} ${unit}` : "--";
  const metrics = t("music-display.analysis-measurements", {
    integrated: measurement(analysis.integratedLufs, "LUFS"),
    momentary: measurement(analysis.momentaryLufs, "LUFS"),
    shortTerm: measurement(analysis.shortTermLufs, "LUFS"),
    truePeak: measurement(analysis.truePeakDbtp, "dBTP")
  });
  const status = t(state === "DONE" && !hasResults ? "music-display.analysis-incomplete"
    : selectedAnalysisStatuses.get(state) ?? "music-display.analysis-not-run");
  return t("music-display.analysis-result-status", {
    metrics, status, code: `[${state}]`,
    layout: analysis.channelLayout ? String(analysis.channelLayout).toUpperCase() : t("music-display.analysis-layout-unknown")
  });
}

export function musicAnalysisProgressView(analysis = {}) {
  analysis ??= {};
  const { activeWork, status, cleanupPending, waitingReason, activeTrackName } = analysis;
  const label = t("music.analysis." + (statuses.has(status) ? status : "waiting"));
  const total = Number(analysis.total) || 0;
  const completed = Number(analysis.completed) || 0;
  const errors = Number(analysis.errors) || 0;
  const succeeded = Number(analysis.succeeded ?? Math.max(0, completed - errors));
  const excluded = Number(analysis.excluded) || 0;
  const queued = Number(analysis.queued) || 0;
  const waitingKey = waitingReason || (cleanupPending ? "source-cleanup" : null);
  const waiting = waits.has(waitingKey) ? t("music.analysis.wait." + waitingKey) : "";
  const phase = ANALYSIS_PHASE_LABELS[activeWork?.phase] || "";
  const fraction = activeWork?.total > 0 ? Math.min(1, activeWork.progressed / activeWork.total) : 0;
  const phaseText = phase && activeWork.total
    ? t("music.analysis.phase-progress", { phase, percent: String(Math.floor(fraction * 100)) })
    : phase;
  const phases = Object.keys(ANALYSIS_PHASE_LABELS);
  const trackProgress = phase ? (phases.indexOf(activeWork.phase) + fraction) / phases.length : 0;
  const elapsed = activeWork ? t("music.analysis.elapsed", { seconds: (activeWork.elapsedMs / 1000).toFixed(1) }) : "";
  return {
    summaryText: t("music.analysis.summary", { status: label, total: String(total + excluded), succeeded: String(succeeded),
      errors: String(errors), excluded: String(excluded), queued: String(queued) }),
    detailText: [activeTrackName, phaseText, elapsed, waiting].filter(Boolean).join("　"),
    progress: total ? Math.min(1, (completed + trackProgress) / total) : 0
  };
}

const destructiveControls = new Set(["remove", "unlink", "clear"]);
export function musicControlDisabled(id, state, tracks, transport) {
  const track = tracks[state.musicTrackIndex];
  const failure = musicFailureView(transport);
  const retryUnavailable = !failure?.retryable
    || (Boolean(transport?.loading) && transport.loading.state !== "recoverable");
  return (id === "play" && !transport?.intentEnabled)
    || (id === "retry" && retryUnavailable)
    || ((id === "previous" || id === "next") && !tracks.length)
    || (id === "link" && Boolean(state.musicLinkBusy))
    || (["remove", "up", "down"].includes(id) && !track)
    || (id === "up" && state.musicTrackIndex === 0)
    || (id === "down" && state.musicTrackIndex === tracks.length - 1)
    || (id === "unlink" && !state.musicFolders?.length && !track?.folderId)
    || (id === "clear" && !state.musicFolders?.length && !tracks.length);
}

export function paintMusicRows(layout, {
  state, catalog, transport, active, focus, drawMenuButton, drawMenuTab = null, hovered = null, fitMusicLabel, musicTime
}) {
  const paint = (row, label, area, current, options) => drawMenuButton(row, label, {
    focused: focus === area && row.index === current,
    hovered: hovered?.row === row,
    ...options
  });
  const failedTrackIds = new Set((transport.failedTrackIds || []).map(String));
  if (transport.failure?.trackId != null) failedTrackIds.add(String(transport.failure.trackId));
  for (const row of layout.tracks) {
    const track = catalog.tracks[row.index];
    const selected = track.id === transport.selectedTrackId;
    const playback = track.id === transport.pendingTrackId ? "◌" : track.id === active.ownerTrackId ? (active.playing ? "▶" : "Ⅱ") : "";
    const failed = failedTrackIds.has(String(track.id));
    const label = fitMusicLabel(track.relativePath || track.name, 30);
    paint(row, [selected ? "◆" : "", playback, failed ? "⚠" : "", label, musicTime(track.duration)].filter(Boolean).join("　"), "tracks", state.musicTrackIndex,
      { primary: selected, fontSize: 16 });
  }
  for (const row of layout.folders) {
    const folder = state.musicFolders[row.index];
    const source = t(folder.kind === "tauri-path" ? "music.folder.desktop"
      : folder.kind === "browser-handle" ? "music.folder.browser" : "music.folder.temporary");
    const count = folder.count ?? catalog.folderCounts?.[String(folder.id)] ?? 0;
    const name = fitMusicLabel(folder.name || folder.path || folder.id, 28);
    paint(row, t("music.folder.row", { source, name, count: String(count) }), "folders", state.musicFolderIndex,
      { fontSize: 15 });
  }
  const labels = musicControlLabels(transport, state);
  for (const row of layout.controls) {
    if (row.tab) {
      const activeTab = row.id === layout.page;
      const focused = focus === "tabs" && row.id === state.musicTabFocus;
      const style = { active: activeTab, focused, hovered: hovered?.row === row };
      (drawMenuTab || drawMenuButton)(row, row.label, style);
      continue;
    }
    const armed = state.musicRemoveIntent?.id === row.id;
    const primary = row.id === "play";
    paint(row, armed ? t("music.controls.confirm-removal", { action: labels[row.id] }) : labels[row.id], "controls", state.musicFocus,
      { primary, disabled: musicControlDisabled(row.id, state, catalog.tracks, transport),
        busy: row.id === "link" && state.musicLinkBusy, destructive: destructiveControls.has(row.id), fontSize: primary ? 20 : 16 });
  }
}
