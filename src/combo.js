import { CONFIG, addToAccumulator, createTotalAccumulator } from "./math.js";

function cloneAccumulator(accumulator) {
  return {
    exact: accumulator?.exact ?? 0,
    log10: accumulator?.log10 ?? -Infinity
  };
}

export function makeComboState() {
  return {
    side: null,
    count: 0,
    timeout: 0,
    total: createTotalAccumulator()
  };
}

export function applyComboHit(current, side, damage) {
  const positive = Boolean(damage && damage.log10 >= 0);
  if (!positive && current.side && current.side !== side) {
    const unchanged = cloneAccumulator(current.total);
    return {
      combo: current,
      accepted: false,
      switched: false,
      totalBefore: unchanged,
      totalAfter: unchanged,
      totalChanged: false,
      count: current.count
    };
  }
  const switched = !current.side || (positive && current.side !== side);
  const totalBefore = switched ? createTotalAccumulator() : cloneAccumulator(current.total);
  let combo = current;
  if (switched) {
    combo = makeComboState();
    combo.side = side;
  }
  combo.count += 1;
  if (positive) addToAccumulator(combo.total, damage);
  combo.timeout = side === "player" ? CONFIG.comboPlayerTimeout : CONFIG.comboEnemyTimeout;
  return {
    combo,
    accepted: true,
    switched,
    totalBefore,
    totalAfter: cloneAccumulator(combo.total),
    totalChanged: positive,
    count: combo.count
  };
}
