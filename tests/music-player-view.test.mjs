import test from "node:test";
import assert from "node:assert/strict";
import { hitMusicPlayer, musicControlDisabled, musicMenuTarget, restoreMusicListIndex, musicPlayerLayout, musicSoundDetails, musicTransportAction, paintMusicRows } from "../src/audio3/music-player-view.js";

const tracks = Array.from({ length: 143 }, (_, id) => ({ id: String(id) }));
const folders = [{ id: "linked-a" }, { id: "linked-b" }];
const props = { tracks, folders, trackIndex: 117, folderIndex: 1, large: true };

test("all primary and advanced commands have a drawn, independently hittable row", () => {
  const ids = new Set();
  for (const page of ["player", "sound", "library"]) {
    const view = musicPlayerLayout({ ...props, page });
    for (const row of view.controls) {
      assert.equal(hitMusicPlayer(view, row.x + row.w / 2, row.y + row.h / 2).row.id, row.id);
      assert.ok(row.h >= 76);
      ids.add(row.id);
    }
  }
  for (const id of ["enabled", "previous", "play", "next", "stop", "mode", "stairs", "volume", "eq", "deesser", "loudness", "files", "link", "unlink", "up", "down", "clear", "remove", "back"]) assert.ok(ids.has(id), id);
});

test("touch taps and restored track/folder windows agree with the visible rows, including gaps", () => {
  const view = musicPlayerLayout(props);
  assert.equal(view.tracks.length, 5);
  const selected = view.tracks.find(row => row.index === props.trackIndex);
  assert.equal(hitMusicPlayer(view, selected.x, selected.y).row.id, "117");
  assert.equal(hitMusicPlayer(view, selected.x, selected.y + selected.h), null);
  const library = musicPlayerLayout({ ...props, page: "library", showFolders: true });
  assert.deepEqual(library.tracks, []);
  assert.deepEqual(library.folders.map(row => row.id), ["linked-a", "linked-b"]);
  assert.deepEqual(musicPlayerLayout({ ...props, page: "sound" }).tracks, []);
  assert.deepEqual(musicPlayerLayout(props).tracks, view.tracks);
});

test("maximum UI keeps each drawn control and its touch edges inside the shared layout", () => {
  for (const options of [{ large: false, scale: 1.16 }, { large: true, scale: 1.3 }]) {
    for (const page of ["player", "sound", "library"]) {
      const layout = musicPlayerLayout({ ...props, ...options, page });
      assert.equal(layout.controls.at(-1), layout.back);
      assert.equal(layout.back.y, layout.header.y);
      for (const [index, row] of layout.controls.entries()) {
        assert.equal(row.index, index);
        assert.ok(row.x >= layout.panel.x && row.x + row.w <= layout.panel.x + layout.panel.w);
        assert.ok(row.y >= layout.panel.y && row.y + row.h < layout.footer.y);
        for (const [x, y] of [[row.x, row.y], [row.x + row.w - 0.01, row.y + row.h - 0.01]]) {
          assert.equal(hitMusicPlayer(layout, x, y).row, row);
        }
        assert.equal(hitMusicPlayer(layout, row.x + row.w, row.y + row.h / 2), null);
        assert.equal(hitMusicPlayer(layout, row.x + row.w / 2, row.y + row.h), null);
      }
      const previous = layout.controls.find(row => row.id === "previous");
      if (previous) {
        const enabled = layout.controls[0];
        assert.equal(hitMusicPlayer(layout, previous.x + 2, previous.y - 2), null);
        assert.equal(hitMusicPlayer(layout, enabled.x + 2, enabled.y + enabled.h - 2).row.id, "enabled");
      }
    }
  }
});

test("row painting passes the hit rectangle and its independent hover and focus together", () => {
  const layout = musicPlayerLayout({ ...props, scale: 1.3, page: "player" });
  const previous = layout.controls.find(row => row.id === "previous");
  const play = layout.controls.find(row => row.id === "play");
  const calls = [];
  paintMusicRows(layout, {
    state: { musicTrackIndex: props.trackIndex, musicFocus: play.index },
    catalog: { tracks },
    transport: { intentEnabled: true, selectedTrackId: "117", playing: true },
    active: { ownerTrackId: "117", playing: true },
    focus: "controls",
    hovered: hitMusicPlayer(layout, previous.x + 2, previous.y + 2),
    drawMenuButton: (rect, label, options) => calls.push({ rect, label, ...options }),
    fitMusicLabel: label => label,
    musicTime: () => "--:--"
  });
  assert.deepEqual(calls.map(call => call.rect), [...layout.tracks, ...layout.controls]);
  assert.equal(calls.find(call => call.hovered).rect, previous);
  assert.equal(calls.find(call => call.focused).rect, play);
  assert.ok(calls.find(call => call.rect === play).primary);
  assert.equal(calls.find(call => call.rect === play).label, "一時停止");
});

test("music tabs, track selection and playback are independently visible", () => {
  const layout = musicPlayerLayout({ ...props, page: "library" });
  const tabs = [];
  const buttons = [];
  paintMusicRows(layout, {
    state: { musicTabFocus: "sound", musicTrackIndex: props.trackIndex, musicFolders: folders },
    catalog: { tracks },
    transport: { intentEnabled: true, selectedTrackId: "117", playing: true },
    active: { ownerTrackId: "117", playing: true },
    focus: "tabs",
    drawMenuTab: (row, label, style) => tabs.push({ id: row.id, ...style }),
    drawMenuButton: (row, label, style) => buttons.push({ id: row.id, label, ...style }),
    fitMusicLabel: value => value,
    musicTime: () => ""
  });
  assert.deepEqual(tabs.map(({ id, active, focused }) => ({ id, active, focused })), [
    { id: "player", active: false, focused: false },
    { id: "sound", active: false, focused: true },
    { id: "library", active: true, focused: false }
  ]);
  const playing = buttons.find(button => button.id === "117");
  assert.match(playing.label, /◆.*▶/);
  assert.equal(playing.focused, false);
  assert.equal(musicControlDisabled("play", {}, tracks, { intentEnabled: false }), true);
  assert.equal(musicControlDisabled("clear", {}, [], {}), true);
  assert.equal(musicControlDisabled("link", {}, [], {}), false);
});

test("directional navigation joins the retained lists, control bands, tabs, and Back", () => {
  for (const page of ["player", "library", "sound"]) {
    for (const count of [0, 1, 143]) {
      const shown = tracks.slice(0, count);
      const showFolders = page === "library" && count > 0;
      const shownFolders = showFolders ? folders : [];
      const index = Math.min(117, count - 1);
      const layout = musicPlayerLayout({ tracks: shown, folders: shownFolders, trackIndex: Math.max(0, index),
        folderIndex: 1, page, showFolders, large: true, scale: 1.3 });
      const state = { musicTrackIndex: index, musicFolders: shownFolders };
      const controls = layout.controls.filter(row => !row.tab && row !== layout.back && !musicControlDisabled(row.id, state, shown, {}));
      const area = showFolders ? "folders" : "tracks";
      const body = { area: "controls", row: controls[0] };
      const selected = layout[area].find(row => row.index === (showFolders ? 1 : index));
      const remembered = selected ? { area, row: selected } : null;
      const move = (focus, axis, direction, bodyTarget = body) =>
        musicMenuTarget(layout, controls, focus, axis, direction, bodyTarget, remembered);
      const tab = { area: "tabs", row: layout.tabs.find(row => row.id === page) };
      const back = { area: "controls", row: layout.back };
      assert.deepEqual(move(tab, "v", 1), body);
      assert.equal(move(body, "v", -1)?.row.id, page);
      assert.equal(move({ area: "tabs", row: layout.tabs.at(-1) }, "h", 1)?.row, layout.back);
      assert.equal(move(back, "h", -1)?.row.id, "library");
      assert.ok(controls.includes(move(back, "v", 1)?.row));
      if (remembered) {
        const control = move(remembered, "h", 1);
        assert.ok(controls.includes(control.row));
        assert.deepEqual(move(control, "h", -1), remembered);
        assert.deepEqual(move(tab, "v", 1, remembered), remembered);
      } else {
        assert.equal(move(body, "h", -1), null);
      }
      if (page === "player") {
        const previous = controls.find(row => row.id === "previous");
        if (!count) assert.equal(previous, undefined);
        else assert.equal(move({ area: "controls", row: previous }, "h", 1)?.row.id, "stop");
      }
    }
  }
});

test("list cursor restores by ID after reorder and repairs to the nearest remaining row after deletion", () => {
  assert.equal(restoreMusicListIndex([tracks[1], tracks[0]], tracks[0].id, 0), 1);
  assert.equal(restoreMusicListIndex([folders[1], folders[0]], folders[0].id, 0), 1);
  assert.equal(restoreMusicListIndex([tracks[1]], tracks[0].id, 1), 0);
  assert.equal(restoreMusicListIndex([], tracks[0].id, 1), 0);
  assert.equal(musicControlDisabled("link", { musicLinkBusy: true }, tracks, {}), true);
  assert.equal(musicControlDisabled("play", {}, tracks, { intentEnabled: true, loading: {} }), false);
});

test("sound shortcuts distinguish saved intent from the measured attenuation of the current track", () => {
  const effects = { eq: { enabled: true, bypass: true }, deEsser: { enabled: true }, limiter: { enabled: false } };
  const live = musicSoundDetails(effects, {
    meter: { deEsser: { measurementState: "ACTIVE" }, deEsserReductionDb: 0 }
  });
  assert.match(live[0].status, /バイパス中/);
  assert.equal(live[1].status, "再生中の減衰量 0.0 dB");
  assert.match(live[2].status, /リミッター OFF/);
  const unavailable = musicSoundDetails(effects, {
    meter: { deEsser: { measurementState: "UNAVAILABLE" }, deEsserReductionDb: 0 }
  });
  assert.equal(unavailable[1].status, "設定 ON　減衰量 —");
});

test("manual pause, stop, physical playback and a host interruption have distinct states", () => {
  const on = { intentEnabled: true, activeTrackId: "4" };
  assert.deepEqual(musicTransportAction({ ...on, playing: true }), { label: "一時停止", status: "再生中" });
  assert.deepEqual(musicTransportAction({ ...on, userPaused: true }), { label: "再開", status: "一時停止中" });
  assert.deepEqual(musicTransportAction({ ...on, userPaused: true, stopLatch: true }), { label: "再生", status: "停止中" });
  assert.deepEqual(musicTransportAction({ ...on, pause: { cause: "scene-policy" } }), { label: "再生", status: "再生待機中" });
  assert.equal(musicTransportAction({ selectedTrackId: "5", intentEnabled: false }).status, "音楽オフ");
});
