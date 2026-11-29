const LEVEL_DURATION = 0.52;
const STATS_DURATION = 0.28;
const GLOW_DURATION = 0.22;

const progress = (elapsed, duration) => Math.min(1, Math.max(0, elapsed / duration));

export function presentRunResult(result, elapsed = Infinity, { animate = true, glow = true } = {}) {
  const hasGrowth = result.endLevel > result.startLevel;
  const hasStats = result.totalExp > 0 || result.kills > 0;
  const levelDuration = hasGrowth ? LEVEL_DURATION : 0;
  const statsDuration = hasStats ? STATS_DURATION : 0;
  const glowDuration = hasGrowth && glow ? GLOW_DURATION : 0;
  const duration = Math.max(levelDuration + glowDuration, statsDuration);
  if (!animate || elapsed >= duration || !duration) return { ...result, active: false, gainGlow: 0 };

  const levelProgress = levelDuration ? progress(elapsed, levelDuration) : 1;
  const statsProgress = statsDuration ? progress(elapsed, statsDuration) : 1;
  const gained = Math.floor((result.endLevel - result.startLevel) * (1 - (1 - levelProgress) ** 3));
  const levelGain = hasGrowth ? gained : result.levelGain;
  return {
    ...result,
    endLevel: hasGrowth ? result.startLevel + gained : result.endLevel,
    levelGain,
    totalExp: Math.floor(result.totalExp * statsProgress),
    kills: Math.floor(result.kills * statsProgress),
    gainGlow: glowDuration && elapsed >= levelDuration ? Math.sin(Math.PI * progress(elapsed - levelDuration, glowDuration)) : 0,
    active: true
  };
}

// The input that completes the animation owns that action until the next edge.
export function confirmRunResult(active, finishPresentation, leaveResult) {
  return active ? finishPresentation() : leaveResult();
}
