import { t } from "../localization/index.js";
import "../localization/ja-music.js";

// De-Esser/Limiter report at 20 Hz and Leveler at 15 Hz. Allow five missed
// Leveler periods before expiring a sample, including a busy UI frame.
export const MUSIC_METER_TIMEOUT_MS = 350;

export function initializeWorkletMeter(processor) {
  processor.meterEpoch = 0;
  processor.meterSignal = false;
  processor.port.onmessage = ({ data }) => {
    if (data?.type !== "meter-owner") return;
    processor.meterEpoch = data.epoch;
    processor.meterSignal = false;
    processor.unsupportedLayoutReported = false;
  };
}

export function postWorkletMeter(processor, message) {
  processor.port.postMessage({
    ...message,
    epoch: processor.meterEpoch,
    signal: processor.meterSignal,
    // currentTime is the AudioWorkletGlobalScope render clock.
    renderedAt: typeof currentTime === "number" ? currentTime : null
  });
  processor.meterSignal = false;
}

export function measuredEffect(processingState, sample, playing, now) {
  let measurementState;
  if (processingState !== "dynamic") {
    measurementState = processingState === "off" ? "INACTIVE" : "UNAVAILABLE";
  } else if (!playing) measurementState = "INACTIVE";
  else if (!sample) measurementState = "NOT_RECEIVED";
  else if (sample.layoutError) measurementState = "UNAVAILABLE";
  else if (now - sample.at >= MUSIC_METER_TIMEOUT_MS) measurementState = "STALE";
  else measurementState = sample.signal ? "ACTIVE" : "NO_SIGNAL";
  return { processingState, measurementState };
}

const processingKeys = {
  dynamic: "music.meter.processing.dynamic",
  static: "music.meter.processing.static",
  guarded: "music.meter.processing.guarded",
  bypass: "music.meter.processing.bypass",
  off: "music.meter.processing.off",
  unavailable: "music.meter.processing.unavailable"
};
const measurementKeys = {
  ACTIVE: "music.meter.measurement.active",
  NO_SIGNAL: "music.meter.measurement.no-signal",
  NOT_RECEIVED: "music.meter.measurement.not-received",
  INACTIVE: "music.meter.measurement.inactive",
  STALE: "music.meter.measurement.stale",
  UNAVAILABLE: "music.meter.measurement.unavailable"
};

export function meterStateText(effect) {
  const processing = Object.hasOwn(processingKeys, effect?.processingState) ? effect.processingState : "unavailable";
  const measurement = Object.hasOwn(measurementKeys, effect?.measurementState) ? effect.measurementState : "UNAVAILABLE";
  return t("music.meter.summary", {
    processing: t(processingKeys[processing]),
    measurement: t(measurementKeys[measurement])
  });
}

export function meterNumber(value) {
  return Number.isFinite(value) ? value.toFixed(1) : "--";
}
