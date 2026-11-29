export function selectAutoAttackTarget({
  player,
  enemies,
  weapon,
  swordRange,
  gunRange,
  hasLineOfSight = () => true
} = {}) {
  if (!player || !Array.isArray(enemies)) return null;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const enemy of enemies) {
    if (!enemy?.alive) continue;
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    const maximum = weapon === "sword"
      ? Number(swordRange || 0) + Math.max(0, Number(enemy.radius) || 0)
      : Number(gunRange || 0);
    if (
      distance > maximum
      || distance >= nearestDistance
      || !hasLineOfSight(player, enemy)
    ) continue;
    nearest = enemy;
    nearestDistance = distance;
  }
  return nearest;
}
