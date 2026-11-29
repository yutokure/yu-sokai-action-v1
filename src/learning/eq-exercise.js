import { ModAudioManager3 } from "../audio3/audio-manager.js";
import { createDefaultMusicEffects } from "../audio3/music-effects-config.js";

const frequencies = [700, 1000];
const originalAmplitude = 0.08;
const outputGain = 0.2;

function connectCompareTone(context, q) {
  const manager = new ModAudioManager3({ audioContextFactory: () => context });
  manager.setBusGain("user-music", outputGain, { smoothingSeconds: 0 });
  const settings = createDefaultMusicEffects();
  settings.eq.enabled = q !== null;
  settings.eq.bypass = q === null;
  const band = settings.eq.graphic.bands.find(entry => entry.frequencyHz === 1000);
  band.gainDb = -6;
  band.q = q ?? 1.4;
  manager.configureUserMusicEffects(settings);
  manager.ensureContext();
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, sampleRate, sampleRate);
  const signal = buffer.getChannelData(0);
  const fadeFrames = sampleRate * 0.02;
  for (let i = 0; i < signal.length; i++) {
    const fade = Math.min(1, i / fadeFrames, (signal.length - i - 1) / fadeFrames);
    signal[i] = fade * originalAmplitude * (
      Math.sin(2 * Math.PI * frequencies[0] * i / sampleRate) + Math.sin(2 * Math.PI * frequencies[1] * i / sampleRate)
    );
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(manager.buses.get("user-music"));
  return { manager, source };
}

export async function measureEq(q, signal) {
  signal.throwIfAborted();
  const sampleRate = 48000;
  const context = new OfflineAudioContext(2, 1.2 * sampleRate, sampleRate);
  const { manager, source } = connectCompareTone(context, q);
  const stop = () => source.disconnect();
  signal.addEventListener("abort", stop, { once: true });
  try {
    source.start(0.05);
    const samples = (await context.startRendering()).getChannelData(0);
    signal.throwIfAborted();
    const count = sampleRate / 2;
    return frequencies.map(frequency => {
      let sine = 0;
      let cosine = 0;
      for (let i = sampleRate / 4; i < sampleRate / 4 + count; i++) {
        const phase = 2 * Math.PI * frequency * i / sampleRate;
        sine += samples[i] * Math.sin(phase);
        cosine += samples[i] * Math.cos(phase);
      }
      const amplitude = 2 * Math.hypot(sine, cosine) / count;
      return { frequency, amplitude };
    });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
    await manager.dispose();
  }
}

export function playEq(q, onEnd) {
  const context = new AudioContext();
  const { manager, source } = connectCompareTone(context, q);
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    source.onended = null;
    source.stop();
    source.disconnect();
    manager.dispose().catch(() => {});
    onEnd();
  }
  source.onended = stop;
  source.start();
  context.resume().catch(stop);
  return stop;
}
