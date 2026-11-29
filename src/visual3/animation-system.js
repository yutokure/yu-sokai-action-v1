import { combineSeed } from "../mods3/hash.js";

function frameCount(animation) {
  return Math.max(1, Math.min(256, Math.floor(Number(animation?.frameCount) || animation?.frames?.length || 1)));
}

function positiveModulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

export function animationFrame(animation, elapsed, instanceSeed = 0) {
  const count = frameCount(animation);
  const fps = Math.max(.01, Math.min(60, Number(animation?.fps) || 1));
  const offset = animation?.randomStart ? (combineSeed(instanceSeed, animation.id || "animation") % 10000) / 10000 * count / fps : 0;
  const time = Math.max(0, Number(elapsed) || 0) + offset;
  const step = Math.floor(time * fps);
  if (animation?.mode === "once") return Math.min(count - 1, step);
  if (animation?.mode === "ping-pong") {
    if (count === 1) return 0;
    const cycle = count * 2 - 2;
    const index = positiveModulo(step, cycle);
    return index < count ? index : cycle - index;
  }
  if (animation?.mode === "random-frame") return combineSeed(instanceSeed, animation.id || "animation", step) % count;
  if (animation?.mode === "irregular-loop") {
    const jitteredStep = Math.floor(time * fps * (.72 + (combineSeed(instanceSeed, Math.floor(time), "speed") % 57) / 100));
    return positiveModulo(jitteredStep, count);
  }
  return positiveModulo(step, count);
}

export class AnimationSystem3 {
  constructor() {
    this.elapsed = 0;
    this.visibleInstances = new Map();
  }

  setVisible(instances) {
    this.visibleInstances = new Map((instances || []).map(instance => [instance.id, instance]));
  }

  update(delta) {
    if (!this.visibleInstances.size) return;
    this.elapsed += Math.max(0, Number(delta) || 0);
  }

  frames() {
    return [...this.visibleInstances.values()].map(instance => ({
      id: instance.id,
      frame: animationFrame(instance.animation, this.elapsed - (instance.loadedAt || 0), instance.seed)
    }));
  }

  clear() {
    this.visibleInstances.clear();
    this.elapsed = 0;
  }
}
