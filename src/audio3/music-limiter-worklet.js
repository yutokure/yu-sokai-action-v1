import { initializeWorkletMeter, postWorkletMeter } from "./music-meter.js";
/* global AudioWorkletProcessor, registerProcessor, sampleRate */

const LIMITER_LOOKAHEAD_SECONDS = .005;
const LIMITER_RELEASE_SECONDS = .05;

class MusicSafetyLimiterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "enabled", defaultValue: 0, minValue: 0, maxValue: 1, automationRate: "k-rate" },
      { name: "ceiling", defaultValue: .891250938, minValue: .000001, maxValue: 1, automationRate: "k-rate" }
    ];
  }

  constructor() {
    super();
    initializeWorkletMeter(this);
    this.lookaheadFrames = Math.max(1, Math.ceil(sampleRate * LIMITER_LOOKAHEAD_SECONDS));
    this.delayCapacity = this.lookaheadFrames + 1;
    this.queueCapacity = this.delayCapacity + 1;
    this.delayLeft = new Float32Array(this.delayCapacity);
    this.delayRight = new Float32Array(this.delayCapacity);
    this.peakFrames = new Float64Array(this.queueCapacity);
    this.peakValues = new Float32Array(this.queueCapacity);
    this.queueHead = 0;
    this.queueTail = 0;
    this.frame = 0;
    this.gain = 1;
    this.releaseCoefficient = 1 - Math.exp(-1 / (LIMITER_RELEASE_SECONDS * sampleRate));
    this.meterFrame = 0;
    this.meterInterval = Math.max(1, Math.floor(sampleRate / 20));
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0] || [];
    const output = outputs[0] || [];
    if (!output.length) return true;
    const frames = output[0]?.length || 0;
    const enabled = Number(parameters.enabled?.[0]) >= .5;
    const ceilingValue = Number(parameters.ceiling?.[0]);
    const ceiling = Number.isFinite(ceilingValue) ? Math.max(.000001, Math.min(1, ceilingValue)) : .891250938;

    for (let index = 0; index < frames; index++, this.frame++) {
      const minFrame = this.frame - this.lookaheadFrames;
      const leftSource = input[0];
      const rightSource = input[1] || input[0];
      const leftValue = Number(leftSource?.[index]);
      const rightValue = Number(rightSource?.[index]);
      const left = Number.isFinite(leftValue) ? leftValue : 0;
      const right = Number.isFinite(rightValue) ? rightValue : 0;
      const ringIndex = this.frame % this.delayCapacity;
      this.delayLeft[ringIndex] = left;
      this.delayRight[ringIndex] = right;

      const peak = Math.max(Math.abs(left), Math.abs(right));
      this.meterSignal ||= peak > 0;
      while (this.queueHead < this.queueTail && this.peakFrames[this.queueHead % this.queueCapacity] < minFrame) this.queueHead++;
      while (this.queueHead < this.queueTail && this.peakValues[(this.queueTail - 1) % this.queueCapacity] <= peak) this.queueTail--;
      const queueIndex = this.queueTail % this.queueCapacity;
      this.peakFrames[queueIndex] = this.frame;
      this.peakValues[queueIndex] = peak;
      this.queueTail++;

      const futurePeak = this.peakValues[this.queueHead % this.queueCapacity] || 0;
      const requestedGain = enabled && futurePeak > ceiling ? ceiling / futurePeak : 1;
      if (requestedGain < this.gain) this.gain = requestedGain;
      else this.gain += (requestedGain - this.gain) * this.releaseCoefficient;
      if (!enabled) this.gain = 1;

      let delayedLeft = 0;
      let delayedRight = 0;
      if (this.frame >= this.lookaheadFrames) {
        const delayedIndex = (this.frame - this.lookaheadFrames) % this.delayCapacity;
        delayedLeft = this.delayLeft[delayedIndex];
        delayedRight = this.delayRight[delayedIndex];
      }
      const protectedLeft = delayedLeft * this.gain;
      const protectedRight = delayedRight * this.gain;
      output[0][index] = enabled ? Math.max(-ceiling, Math.min(ceiling, protectedLeft)) : protectedLeft;
      if (output[1]) output[1][index] = enabled ? Math.max(-ceiling, Math.min(ceiling, protectedRight)) : protectedRight;

      if (++this.meterFrame >= this.meterInterval) {
        this.meterFrame = 0;
        const reductionDb = this.gain >= 1 ? 0 : 20 * Math.log10(Math.max(1e-7, this.gain));
        postWorkletMeter(this, { type: "meter", reductionDb });
      }
    }
    return true;
  }
}

registerProcessor("yu-music-safety-limiter", MusicSafetyLimiterProcessor);
