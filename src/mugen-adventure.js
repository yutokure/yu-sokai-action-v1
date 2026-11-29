import { playerLabel } from './ui-display-names.js';
import { CURRENT_HYBRID_SCHEMA, LEGACY_SPECIAL_CLEAR_SCHEMA, MUGEN_PROGRESS_SCHEMA } from './mme-current-hybrid.js';
import { MME_HYBRID_SCHEMA, hybridOuterFloorAt } from './mme-hybrid.js';
import { createRunStats } from './run-summary.js';
import { t } from './localization/index.js';
import './localization/ja-travel-display.js';

const FORMAT_KEYS = Object.freeze({
  current: 'travel-display.mugen-format.current',
  legacyHybrid: 'travel-display.mugen-format.legacy-hybrid',
  legacySpecial: 'travel-display.mugen-format.legacy-special'
});

const SOURCE_LABELS = Object.freeze({ WG45: 'WG4.5', MME: 'MME' });
const positive = value => Number.isSafeInteger(value) && value > 0;
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
const validSeed = value => nonnegative(value) && value <= 0xffffffff;

export function mugenFloorDisplay({ session, floor, worldName, legacySpecial = false } = {}) {
  const current = session?.current;
  const innerFloor = current && positive(floor ?? current.floor) ? floor ?? current.floor : null;
  const totalFloors = positive(current?.selected?.runLifecycle?.lastFloor) ? current.selected.runLifecycle.lastFloor : null;
  const outerFloor = legacySpecial ? floor : hybridOuterFloorAt(session, innerFloor ?? undefined);
  if (!positive(outerFloor)) return null;

  const sourceGroup = legacySpecial ? 'LEGACY'
    : current?.sourceGroup ?? (current?.selected?.worldKind === 'mme' ? 'MME' : current ? 'LEGACY' : null);
  const sourceLabel = sourceGroup === 'LEGACY' ? t('travel-display.mugen-source.legacy') : SOURCE_LABELS[sourceGroup] ?? null;
  const resolvedName = playerLabel(worldName, current?.selected?.displayName, current?.selected?.name,
    current?.logicalWorldId, current?.selected?.logicalWorldId) || null;
  const outerLabel = t('travel-display.mugen-floor.label', { label: t('travel-display.mugen'), floor: outerFloor });
  const innerSource = current?.visit ? t('travel-display.mugen-source.original-world')
    : sourceLabel ?? t('travel-display.mugen-source.world');
  const innerLabel = innerFloor === null ? null
    : totalFloors === null
      ? t('travel-display.mugen-floor.label', { label: innerSource, floor: innerFloor })
      : t('travel-display.mugen-floor.range', { label: innerSource, floor: innerFloor, total: totalFloors });
  const compactLabel = innerLabel ? t('travel-display.mugen-floor.combined', { outer: outerLabel, inner: innerLabel }) : outerLabel;
  const label = resolvedName ? t('travel-display.mugen-floor.named', { floors: compactLabel, world: resolvedName }) : compactLabel;
  return { outerFloor, innerFloor, totalFloors, sourceGroup, sourceLabel, worldName: resolvedName, outerLabel, innerLabel, label, compactLabel };
}

function isCurrentSuccessor(document, original, id) {
  if (document?.schemaVersion === LEGACY_SPECIAL_CLEAR_SCHEMA && id === 'legacySpecial') {
    return document.rootSeed === original.seed && document.outerFloor === original.floor;
  }
  if (![CURRENT_HYBRID_SCHEMA, MUGEN_PROGRESS_SCHEMA].includes(document?.schemaVersion)) return false;
  const migration = document.migrationFrom;
  return id === 'legacyHybrid'
    ? migration?.sourceSlot === 'mmeHybrid' && typeof original.integrity === 'string'
      && migration.sourceFingerprint === original.integrity
    : migration?.sourceSlot === 'special:mugen' && document.rootSeed === original.seed
      && migration.effectiveFromOuterFloor === original.floor + 1;
}

// Source slots remain available for reads. The resume menu follows an already
// migrated source to its successor so the same CLEAR cannot initiate a fork.
export function mugenResumeSlots({ current, legacyHybrid, legacySpecial, branches } = {}, resolveWorldName = () => null) {
  const options = [];
  for (const [id, source] of Object.entries({ current, legacyHybrid, legacySpecial })) {
    const successor = id === 'current' ? null : branches?.[id];
    if (source == null && successor == null) continue;
    if (source != null && successor == null && id !== 'current' && isCurrentSuccessor(current, source, id)) continue;
    const document = successor ?? source;
    const format = document?.schemaVersion === MUGEN_PROGRESS_SCHEMA ? 'progress' : successor == null ? id : 'current';
    const sourceFormat = t(FORMAT_KEYS[id]);
    const formatLabel = successor == null ? sourceFormat : t('travel-display.mugen-format.migrated', { format: sourceFormat });
    const worldName = resolveWorldName(document, format);
    const display = mugenFloorDisplay(format === 'legacySpecial'
      ? { legacySpecial: true, floor: document?.floor, worldName }
      : { session: document, worldName });
    const progress = display?.label ?? t('travel-display.mugen-format.unreadable');
    const summary = t('travel-display.mugen-format.summary', { format: formatLabel, progress });
    const label = format === 'progress' ? t('travel-display.mugen-format.new-visit', { summary }) : summary;
    options.push({ id, document, format, label, display, formatLabel });
  }
  return options;
}

// Character progression remains on the shared player save. These counters
// and HP belong to the chosen Mugen adventure and follow its commit boundary.
export function snapshotMugenAdventure({ rootSeed, outerFloor, player, stats, resultSegment } = {}) {
  if (!validSeed(rootSeed) || !positive(outerFloor) || !stats || !Number.isFinite(player?.hp)) return null;
  return {
    rootSeed, outerFloor,
    hp: Math.max(0, player.hp),
    startLevel: stats.startLevel,
    totalExp: stats.totalExp,
    kills: stats.kills,
    ...(resultSegment ? { resultSegment: { ...resultSegment } } : {})
  };
}

export function restoreMugenAdventure(snapshot, { rootSeed, outerFloor, player } = {}) {
  if (!snapshot || !validSeed(rootSeed) || !positive(outerFloor) || snapshot.rootSeed !== rootSeed
    || snapshot.outerFloor !== outerFloor || !positive(snapshot.startLevel) || !nonnegative(snapshot.totalExp)
    || !nonnegative(snapshot.kills) || !Number.isFinite(snapshot.hp) || snapshot.hp < 0
    || !Number.isFinite(player?.maxHp) || player.maxHp <= 0) return null;
  const stats = createRunStats({ startLevel: snapshot.startLevel, entryMode: 'special', specialDungeonId: 'mugen' });
  stats.totalExp = snapshot.totalExp;
  stats.kills = snapshot.kills;
  // The existing death retry heals a defeated character before regenerating.
  const hp = snapshot.hp > 0 ? Math.min(snapshot.hp, player.maxHp) : player.maxHp;
  // Older slots contain only adventure totals. A malformed optional segment
  // must not discard valid Floor, HP, or cumulative progression.
  const segment = snapshot.resultSegment;
  const validSegment = segment && typeof segment.id === 'string' && /^[a-f0-9]{24}$/.test(segment.id)
    && positive(segment.startLevel) && segment.startLevel <= player.level
    && nonnegative(segment.startExp) && segment.startExp <= stats.totalExp
    && nonnegative(segment.startKills) && segment.startKills <= stats.kills;
  const resultSegment = validSegment ? { id: segment.id, startLevel: segment.startLevel,
    startExp: segment.startExp, startKills: segment.startKills } : null;
  return { hp, stats, resultSegment };
}
