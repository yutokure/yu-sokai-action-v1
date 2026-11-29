import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUTPUT_ROOT = path.join(ROOT, "generated", "fantasy-realms");
const LEDGER_PATH = path.join(ROOT, "art", "fantasy-realms", "audio-source-ledger.json");
const SIDECAR_ROOT = path.join(ROOT, "art", "fantasy-realms", "audio-sidecars");
const SAMPLE_RATE = 22050;
const TAU = Math.PI * 2;
const AUDIO_PROFILES = Object.freeze({
  sylvan:     { root: 52, scale: [0, 2, 4, 7, 9], air: .45, water: .18, metal: .05, fire: 0, organic: .65, shimmer: .38 },
  crown:      { root: 45, scale: [0, 2, 5, 7, 9], air: .28, water: .08, metal: .48, fire: .08, organic: .18, shimmer: .18 },
  arcane:     { root: 50, scale: [0, 3, 5, 8, 10], air: .16, water: .12, metal: .42, fire: .06, organic: .04, shimmer: .82 },
  celestial:  { root: 57, scale: [0, 2, 4, 7, 11], air: .72, water: .12, metal: .22, fire: 0, organic: .08, shimmer: .76 },
  sunlands:   { root: 48, scale: [0, 2, 5, 7, 10], air: .64, water: .15, metal: .16, fire: .24, organic: .12, shimmer: .26 },
  jade:       { root: 55, scale: [0, 2, 5, 7, 9], air: .36, water: .62, metal: .22, fire: 0, organic: .48, shimmer: .34 },
  frost:      { root: 43, scale: [0, 3, 5, 7, 10], air: .78, water: .32, metal: .24, fire: .04, organic: .04, shimmer: .62 },
  deepforge:  { root: 38, scale: [0, 2, 3, 7, 9], air: .08, water: .16, metal: .78, fire: .72, organic: .22, shimmer: .18 },
  tidemire:   { root: 43, scale: [0, 2, 5, 7, 10], air: .46, water: .84, metal: .08, fire: 0, organic: .52, shimmer: .28 },
  ruins:      { root: 47, scale: [0, 2, 3, 7, 8], air: .42, water: .18, metal: .32, fire: .02, organic: .24, shimmer: .24 },
  shadow:     { root: 40, scale: [0, 1, 5, 7, 10], air: .38, water: .24, metal: .28, fire: 0, organic: .08, shimmer: .58 },
  infernal:   { root: 34, scale: [0, 1, 4, 7, 8], air: .18, water: .02, metal: .66, fire: .92, organic: .02, shimmer: .26 }
});

function hashText(value) {
  let hash = 2166136261;
  for (const character of String(value)) { hash ^= character.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

function rngFor(seed) {
  let value = hashText(seed) || 1;
  return () => {
    value += 0x6d2b79f5;
    let mixed = value;
    mixed = Math.imul(mixed ^ mixed >>> 15, mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
  };
}

function midi(midiNote) { return 440 * (2 ** ((midiNote - 69) / 12)); }
function periodicFrequency(frequency, seconds) { return Math.max(1, Math.round(frequency * seconds)) / seconds; }
function softClip(value) { return Math.tanh(value * 1.25) / Math.tanh(1.25); }

function normalize(samples, peak = .78) {
  let maximum = 0;
  let mean = 0;
  for (const sample of samples) mean += sample;
  mean /= Math.max(1, samples.length);
  for (let index = 0; index < samples.length; index += 1) maximum = Math.max(maximum, Math.abs(samples[index] - mean));
  const scale = maximum > 0 ? peak / maximum : 1;
  for (let index = 0; index < samples.length; index += 1) samples[index] = softClip((samples[index] - mean) * scale);
  return samples;
}

function seamless(samples, seconds = .35) {
  const count = Math.min(Math.floor(seconds * SAMPLE_RATE), Math.floor(samples.length / 4));
  const original = Float32Array.from(samples);
  for (let index = 0; index < count; index += 1) {
    const amount = index / Math.max(1, count - 1);
    const head = original[index];
    const tail = original[samples.length - count + index];
    const blend = head * amount + tail * (1 - amount);
    samples[index] = blend;
    samples[samples.length - count + index] = blend;
  }
  samples[samples.length - 1] = samples[0];
  return samples;
}

function wavBytes(samples) {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0); buffer.writeUInt32LE(36 + dataSize, 4); buffer.write("WAVE", 8);
  buffer.write("fmt ", 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24); buffer.writeUInt32LE(SAMPLE_RATE * bytesPerSample, 28);
  buffer.writeUInt16LE(bytesPerSample, 32); buffer.writeUInt16LE(16, 34); buffer.write("data", 36); buffer.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < samples.length; index += 1) buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[index])) * 32767), 44 + index * 2);
  return buffer;
}

function makeBgm(realmId, profile, variant) {
  const duration = 24;
  const sampleCount = duration * SAMPLE_RATE;
  const samples = new Float32Array(sampleCount);
  const rng = rngFor(`${realmId}:bgm:${variant}`);
  const beatSeconds = duration / 16;
  const patterns = variant === 0 ? [0, 2, 1, 3, 0, 4, 2, 1, 0, 3, 1, 4, 2, 1, 3, 0] : [0, 3, 4, 2, 1, 4, 3, 2, 0, 4, 2, 3, 1, 2, 4, 0];
  const phases = Array.from({ length: 8 }, () => rng() * TAU);
  const chord = [0, profile.scale[2], profile.scale[3], 12 + profile.scale[1]];
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / SAMPLE_RATE;
    const beat = Math.floor(time / beatSeconds) % patterns.length;
    const beatPhase = (time % beatSeconds) / beatSeconds;
    let value = 0;
    for (let voice = 0; voice < chord.length; voice += 1) {
      const frequency = periodicFrequency(midi(profile.root - 12 + chord[voice] + (variant ? 5 : 0)), duration);
      const motion = .72 + .28 * Math.sin(TAU * time / duration * (voice + 1) + phases[voice]);
      value += Math.sin(TAU * frequency * time + phases[voice]) * motion * (.09 + profile.shimmer * .025) / (voice + 1);
    }
    const note = profile.root + profile.scale[patterns[beat] % profile.scale.length] + (variant ? 12 : 0);
    const noteFrequency = periodicFrequency(midi(note), duration);
    const pluckEnvelope = Math.exp(-beatPhase * (5.2 - profile.water * 1.4)) * Math.sin(Math.PI * Math.min(1, beatPhase * 7));
    value += (Math.sin(TAU * noteFrequency * time) + .28 * Math.sin(TAU * noteFrequency * 2 * time + .3)) * pluckEnvelope * (.075 + profile.organic * .035);
    if (beat % 4 === (variant ? 2 : 0)) {
      const chimeFrequency = periodicFrequency(midi(profile.root + 24 + profile.scale[Math.floor(beat / 4) % profile.scale.length]), duration);
      value += Math.sin(TAU * chimeFrequency * time + phases[6]) * Math.exp(-beatPhase * 7) * (.035 + profile.metal * .04 + profile.shimmer * .05);
    }
    const pulse = Math.sin(TAU * time / beatSeconds / 2) * .5 + .5;
    value += Math.sin(TAU * periodicFrequency(midi(profile.root - 24), duration) * time) * (.055 + profile.fire * .045) * (.72 + pulse * .28);
    samples[index] = value;
  }
  return normalize(seamless(samples, .6), variant ? .76 : .68);
}

function makeAmbientLoop(realmId, profile, loopIndex) {
  const duration = 6;
  const samples = new Float32Array(duration * SAMPLE_RATE);
  const rng = rngFor(`${realmId}:loop:${loopIndex}`);
  let low = 0;
  let band = 0;
  const phaseA = rng() * TAU;
  const phaseB = rng() * TAU;
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    const smoothing = .002 + (profile.water * .006) + (loopIndex % 3) * .0015;
    low += (white - low) * smoothing;
    band += (white - band) * (.018 + profile.air * .014);
    const breeze = low * (1.7 + profile.air * 2.2) + (white - band) * profile.fire * .05;
    const flow = Math.sin(TAU * periodicFrequency(38 + loopIndex * 3, duration) * time + phaseA) * (.025 + profile.water * .06);
    const resonance = Math.sin(TAU * periodicFrequency(midi(profile.root + (loopIndex % 5) * 2), duration) * time + phaseB) * (.012 + profile.metal * .035 + profile.shimmer * .025);
    const insects = Math.sin(TAU * periodicFrequency(1200 + loopIndex * 97, duration) * time) * Math.max(0, Math.sin(TAU * time * (2 + loopIndex % 4))) * profile.organic * .012;
    const furnace = Math.sin(TAU * periodicFrequency(55 + loopIndex * 5, duration) * time) * (Math.sin(TAU * time / duration * (loopIndex + 2)) * .5 + .5) * profile.fire * .045;
    samples[index] = breeze * (.06 + profile.air * .08) + flow + resonance + insects + furnace;
  }
  return normalize(seamless(samples), .54);
}

function makeOneShot(realmId, profile, shotIndex) {
  const duration = .72 + (shotIndex % 5) * .14;
  const samples = new Float32Array(Math.floor(duration * SAMPLE_RATE));
  const rng = rngFor(`${realmId}:shot:${shotIndex}`);
  const base = midi(profile.root + 7 + profile.scale[shotIndex % profile.scale.length] + (shotIndex % 3) * 12);
  let low = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / SAMPLE_RATE;
    const progress = index / samples.length;
    const attack = Math.min(1, progress * 45);
    const decay = Math.exp(-progress * (3.5 + shotIndex % 4));
    const white = rng() * 2 - 1;
    low += (white - low) * (.02 + profile.water * .03);
    const tonal = Math.sin(TAU * base * time * (1 - progress * .025)) + .3 * Math.sin(TAU * base * 2.01 * time);
    const impact = shotIndex % 4 === 0 ? white * Math.exp(-progress * 25) : low * (profile.air + profile.water + .2);
    const color = shotIndex % 4 === 1 ? profile.metal + profile.shimmer : shotIndex % 4 === 2 ? profile.organic + profile.water : profile.fire + profile.air;
    samples[index] = attack * decay * (tonal * (.08 + color * .055) + impact * .18);
  }
  return normalize(samples, .66);
}

function makePositionalLoop(realmId, profile, sourceIndex) {
  const duration = 5;
  const samples = new Float32Array(duration * SAMPLE_RATE);
  const rng = rngFor(`${realmId}:positional:${sourceIndex}`);
  let low = 0;
  const frequency = periodicFrequency(midi(profile.root - 12 + sourceIndex * 5), duration);
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    low += (white - low) * (.004 + sourceIndex * .002);
    const orbit = .55 + .45 * Math.sin(TAU * time / duration * (sourceIndex + 1));
    const hum = Math.sin(TAU * frequency * time) * (.08 + profile.shimmer * .035 + profile.metal * .025);
    const environment = low * (.08 + profile.water * .14 + profile.fire * .1 + profile.organic * .08);
    samples[index] = (hum + environment) * orbit;
  }
  return normalize(seamless(samples), .58);
}

async function writeAudio(file, samples) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, wavBytes(samples));
}

async function sha256(file) { return createHash("sha256").update(await readFile(file)).digest("hex"); }

async function buildRealmAudio(realm) {
  const profile = AUDIO_PROFILES[realm.id];
  if (!profile) throw new Error(`Audio profile is missing: ${realm.id}`);
  const root = path.join(OUTPUT_ROOT, `fantasy-${realm.id}`, "assets", "audio");
  const assets = [];
  const write = async (relative, samples, kind, duration) => {
    const file = path.join(root, relative);
    await writeAudio(file, samples);
    assets.push({ path: `assets/audio/${relative.replaceAll("\\", "/")}`, kind, duration, sha256: await sha256(file) });
  };
  await write("bgm/quiet-cycle.wav", makeBgm(realm.id, profile, 0), "bgm", 24);
  await write("bgm/wonder-cycle.wav", makeBgm(realm.id, profile, 1), "bgm", 24);
  for (let index = 0; index < 8; index += 1) await write(`loops/loop-${String(index + 1).padStart(2, "0")}.wav`, makeAmbientLoop(realm.id, profile, index), "ambient-loop", 6);
  for (let index = 0; index < 16; index += 1) {
    const duration = .72 + (index % 5) * .14;
    await write(`oneshots/one-shot-${String(index + 1).padStart(2, "0")}.wav`, makeOneShot(realm.id, profile, index), "intermittent-one-shot", duration);
  }
  for (let index = 0; index < 4; index += 1) await write(`positional/positional-${index + 1}.wav`, makePositionalLoop(realm.id, profile, index), "positional-loop", 5);
  const license = {
    schemaVersion: 1,
    realm: realm.id,
    license: "CC0-1.0",
    dedication: "Fantasy Realms Project dedicates these original procedurally synthesized recordings to the public domain under CC0 1.0.",
    source: "Deterministic additive/noise synthesis by tools/fantasy-realms/build-audio.mjs; no sampled third-party recordings.",
    sampleRate: SAMPLE_RATE,
    channels: 1,
    assets
  };
  await mkdir(SIDECAR_ROOT, { recursive: true });
  await writeFile(path.join(SIDECAR_ROOT, `${realm.id}.json`), `${JSON.stringify(license, null, 2)}\n`, "utf8");
  return license;
}

export async function buildFantasyAudio({ realmId = null } = {}) {
  const selected = realmId ? REALMS.filter(realm => realm.id === realmId) : REALMS;
  if (realmId && !selected.length) throw new Error(`Unknown realm: ${realmId}`);
  const licenses = [];
  for (const realm of selected) licenses.push(await buildRealmAudio(realm));
  let existing = { schemaVersion: 1, policy: {}, realms: [] };
  try { existing = JSON.parse(await readFile(LEDGER_PATH, "utf8")); } catch { /* first build */ }
  const byRealm = new Map((existing.realms || []).map(value => [value.realm, value]));
  for (const license of licenses) byRealm.set(license.realm, license);
  const ledger = {
    schemaVersion: 1,
    policy: {
      license: "CC0-1.0",
      thirdPartySamples: false,
      deterministicSource: "tools/fantasy-realms/build-audio.mjs",
      bgmPerRealm: 2,
      ambientLoopsPerRealm: 8,
      intermittentOneShotsPerRealm: 16,
      positionalLoopsPerRealm: 4
    },
    realms: REALMS.map(realm => byRealm.get(realm.id)).filter(Boolean)
  };
  await mkdir(path.dirname(LEDGER_PATH), { recursive: true });
  await writeFile(LEDGER_PATH, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
  return licenses.map(value => ({ realm: value.realm, assets: value.assets.length, bgm: value.assets.filter(asset => asset.kind === "bgm").length }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const realmArgument = process.argv.find(value => value.startsWith("--realm="));
  console.log(JSON.stringify(await buildFantasyAudio({ realmId: realmArgument?.slice(8) || null }), null, 2));
}
