import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRENT_HYBRID_SCHEMA, LEGACY_SPECIAL_CLEAR_SCHEMA } from '../src/mme-current-hybrid.js';
import { mugenFloorDisplay, mugenResumeSlots, restoreMugenAdventure, snapshotMugenAdventure } from '../src/mugen-adventure.js';
import { addRunExperience, addRunKill, createRunStats, finalizeRunStats } from '../src/run-summary.js';
import { MME_RELEASE_CATALOG } from "../src/mme-selector.js";
import { floorChapterLabel, playerLabel, visibleWorldName } from "../src/ui-display-names.js";

const current = { schemaVersion: CURRENT_HYBRID_SCHEMA, rootSeed: 12, outerFloor: 38,
  current: { floor: 1, sourceGroup: 'MME', logicalWorldId: 'mme-01-01',
    selected: { name: '青の世界', worldKind: 'mme', runLifecycle: { lastFloor: 3 } } } };
const legacyHybrid = { integrity: 'old-hybrid-hash', outerFloor: 14,
  current: { floor: 2, logicalWorldId: 'mme-02-01', selected: { worldKind: 'mme', runLifecycle: { lastFloor: 3 } } } };
const legacySpecial = { floor: 28, seed: 40, generationType: { kind: 'generator', id: 'rooms' } };

test('all display contexts distinguish Mugen progress from the real inner Floor', () => {
  assert.equal(mugenFloorDisplay({ session: current }).label, 'ムゲンジゲン 38F ／ MME 1F/3F　青の世界');
  const published = { ...current, outerFloor: 39, current: { ...current.current, floor: 2 } };
  assert.deepEqual(mugenFloorDisplay({ session: current, floor: 2 }), mugenFloorDisplay({ session: published }));
  assert.equal(mugenFloorDisplay({ session: legacyHybrid }).compactLabel, 'ムゲンジゲン 14F ／ MME 2F/3F');
  const legacyWorld = { outerFloor: 38, current: { floor: 1, sourceGroup: 'LEGACY', selected: { runLifecycle: { lastFloor: 1 } } } };
  assert.equal(mugenFloorDisplay({ session: legacyWorld }).compactLabel, 'ムゲンジゲン 38F ／ 従来 1F/1F');
  assert.equal(mugenFloorDisplay({ legacySpecial: true, floor: 2 }).compactLabel, 'ムゲンジゲン 2F');
  assert.equal(mugenFloorDisplay({ session: null }), null);
});

test('resume menu preserves independent old and current documents and supports branch-local continuations', () => {
  const sources = { current, legacyHybrid, legacySpecial };
  const before = structuredClone(sources);
  const options = mugenResumeSlots(sources, (document, format) => format === 'legacySpecial' ? '部屋連結' : null);
  assert.deepEqual(options.map(slot => slot.id), ['current', 'legacyHybrid', 'legacySpecial']);
  assert.equal(options[2].label, '旧特殊ダンジョン　ムゲンジゲン 28F　部屋連結');
  const boundary = { schemaVersion: LEGACY_SPECIAL_CLEAR_SCHEMA, rootSeed: 40, outerFloor: 28 };
  const atBoundary = mugenResumeSlots({ ...sources, branches: { legacySpecial: boundary } });
  assert.equal(atBoundary[2].format, 'current');
  assert.equal(atBoundary[2].document, boundary);
  const successor = { ...current, rootSeed: 40, outerFloor: 29 };
  const after = mugenResumeSlots({ ...sources, branches: { legacySpecial: successor } });
  assert.equal(after[0].document, current);
  assert.equal(after[1].document, legacyHybrid);
  assert.equal(after[2].document, successor);
  assert.deepEqual(sources, before);
  assert.equal(mugenResumeSlots({ legacySpecial: { invalid: true } })[0].display, null);
});

test('old-format source does not trigger a second migration after an existing boundary', () => {
  const fromLegacy = { ...current, rootSeed: 40,
    migrationFrom: { sourceSlot: 'special:mugen', effectiveFromOuterFloor: 29 } };
  const fromHybrid = { ...current, migrationFrom: { sourceSlot: 'mmeHybrid', sourceFingerprint: legacyHybrid.integrity } };
  const atSpecialBoundary = { schemaVersion: LEGACY_SPECIAL_CLEAR_SCHEMA, rootSeed: 40, outerFloor: 28 };
  assert.deepEqual(mugenResumeSlots({ current: fromLegacy, legacySpecial }).map(slot => slot.id), ['current']);
  assert.deepEqual(mugenResumeSlots({ current: atSpecialBoundary, legacySpecial }).map(slot => slot.id), ['current']);
  assert.deepEqual(mugenResumeSlots({ current: fromHybrid, legacyHybrid }).map(slot => slot.id), ['current']);
  assert.equal(mugenResumeSlots({ current: fromLegacy, legacySpecial: { ...legacySpecial, floor: 27 } }).length, 2);
});

test('Mugen counters and HP restore by adventure and Floor without changing shared character progression', () => {
  const player = { level: 7, exp: 45, kills: 63, hp: 17.5, maxHp: 120 };
  const original = structuredClone(player);
  const stats = createRunStats({ startLevel: 6, entryMode: 'special', specialDungeonId: 'mugen' });
  addRunExperience(stats, 115);
  addRunKill(stats);
  const snapshot = snapshotMugenAdventure({ rootSeed: 5, outerFloor: 14, player, stats });
  const basis = { rootSeed: 5, outerFloor: 14, player };
  const restored = restoreMugenAdventure(JSON.parse(JSON.stringify(snapshot)), basis);
  assert.equal(restored.hp, 17.5);
  assert.deepEqual(restored.stats, stats);
  addRunExperience(restored.stats, 22);
  addRunKill(restored.stats);
  const afterDraw = snapshotMugenAdventure({ rootSeed: 5, outerFloor: 15, player, stats: restored.stats });
  assert.equal(restoreMugenAdventure(afterDraw, { ...basis, outerFloor: 15 }).stats.kills, 2);
  assert.equal(restoreMugenAdventure(afterDraw, { ...basis, outerFloor: 15 }).stats.totalExp, 137);
  assert.deepEqual(player, original);
  assert.equal(restoreMugenAdventure(snapshot, { ...basis, rootSeed: 6 }), null);
  assert.equal(restoreMugenAdventure(snapshot, { ...basis, outerFloor: 15 }), null);
  assert.equal(restoreMugenAdventure({ ...snapshot, hp: 0 }, basis).hp, player.maxHp);
});

test('a segment follows the adventure across Floors and a draw, independently of the shared character', () => {
  const player = { hp: 40, maxHp: 70, level: 367 };
  const stats = createRunStats({ startLevel: 339, entryMode: 'special', specialDungeonId: 'mugen' });
  Object.assign(stats, { totalExp: 28000, kills: 110 });
  const segment = { id: '01'.repeat(12), startLevel: 367, startExp: 28000, startKills: 110 };
  let current = { stats, resultSegment: segment };
  for (const outerFloor of [14, 15, 16, 17]) {
    const basis = { rootSeed: 42, outerFloor, player };
    const saved = snapshotMugenAdventure({ ...basis, ...current });
    current = restoreMugenAdventure(JSON.parse(JSON.stringify(saved)), basis);
    assert.deepEqual(current.resultSegment, segment);
    if (outerFloor === 16) {
      addRunKill(current.stats);
      addRunExperience(current.stats, 1000);
      player.level++;
    }
  }
  const result = finalizeRunStats(current.stats, { endLevel: player.level, segment: current.resultSegment });
  assert.deepEqual([result.startLevel, result.endLevel, result.totalExp, result.kills], [367, 368, 1000, 1]);
  const basis = { rootSeed: 42, outerFloor: 17, player };
  const saved = snapshotMugenAdventure({ ...current, ...basis });
  for (const broken of [{ ...segment, startKills: 112 }, { ...segment, id: '' }, { ...segment, startLevel: 369 }]) {
    const restored = restoreMugenAdventure({ ...saved, resultSegment: broken }, basis);
    assert.equal(restored.resultSegment, null);
    assert.deepEqual(restored.stats, current.stats);
    assert.equal(restored.hp, player.hp);
  }
});

test('localized release-catalog names reach the floor and resume labels while the selected save stays identical', () => {
  const world = MME_RELEASE_CATALOG.worlds.find(row => row.logicalWorldId === current.current.logicalWorldId);
  assert.ok(world.name.ja);
  const session = structuredClone(current);
  session.current.selected.name = world.name;
  const before = structuredClone(session);
  const floor = mugenFloorDisplay({ session, worldName: { bad: true } });
  assert.equal(floor.worldName, world.name.ja);
  assert.equal(floor.label, `${floor.compactLabel}　${world.name.ja}`);
  const [slot] = mugenResumeSlots({ current: session }, () => visibleWorldName(world));
  assert.ok(slot.label.endsWith(floor.label));
  assert.equal(slot.document, session);
  assert.deepEqual(slot.document, before);
});

test('displayName, name and ID fall through independently to usable display text', () => {
  const longName = '岩 & <海>'.repeat(30);
  assert.equal(visibleWorldName({ displayName: { ja: ' 日本語 ', en: 'English' }, name: 'other' }), '日本語');
  for (const displayName of [null, [], 0, false, { invalid: 1 }, ' ', { ja: [], en: 5 }]) {
    assert.equal(visibleWorldName({ displayName, name: { ja: ' ', en: longName }, logicalWorldId: 'id' }), longName);
  }
  assert.equal(visibleWorldName({ displayName: '表示名', name: '旧名' }), '表示名');
  assert.equal(visibleWorldName({ name: {}, logicalWorldId: { en: ' id ' } }), 'id');
  assert.equal(visibleWorldName({ name: {}, logicalWorldId: { bad: true } }, '代替ID'), '代替ID');
  assert.equal(visibleWorldName({ displayName: '[object Object]', logicalWorldId: ['bad'] }, 5), '名称未設定');
  assert.equal(playerLabel({ ja: 1, en: 'English' }), 'English');
});

test('floor notification accepts chapter text and localized records and falls back to the milestone', () => {
  const bindings = { digitalContent: { chapters: ['入口', { name: { ja: '終点' } }, { invalid: 1 }] } };
  assert.equal(floorChapterLabel(bindings, 1, 'route-a'), '入口');
  assert.equal(floorChapterLabel(bindings, 2, 'route-b'), '終点');
  assert.equal(floorChapterLabel(bindings, 3, 'route-c'), 'route-c');
  assert.equal(floorChapterLabel(undefined, 9, { bogus: 1 }), 'フロア');
});
