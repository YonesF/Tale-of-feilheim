/**
 * Procedural sound. No audio files: every effect is synthesised with
 * WebAudio on first use. Volumes come from the player settings (T-009):
 * master → music, effects and ambience buses. Master 0 is mute.
 */
import { getSettings, LEGACY_SOUND_KEY, onSettingsChange, updateSettings, type VolumeChannel } from './settings.ts';
import { GALLERY_RATE, gallerySample, type Voice } from './gallery-sound.ts';
import { store } from './storage.ts';

export type Sfx =
  // The Colosseum (T-146): a thousand feet, sawing legs, wet things, wings, breath through fangs, a crowd of bones.
  | 'skitter'
  | 'shriek'
  | 'mandible'
  | 'chirr'
  | 'squelch'
  | 'buzz'
  | 'hiss'
  | 'galleryStamp'
  | 'galleryGasp'
  | 'galleryClap'
  | 'cheer'
  | 'blip'
  | 'select'
  // The menus' own voices (T-175): a step to the next control, a tab turned, a switch thrown, a notch of a slider, a
  // refusal, souls paid, armour buckled on, a thing burnt.
  | 'move'
  | 'turn'
  | 'bolt'
  | 'notch'
  | 'deny'
  | 'pay'
  | 'wear'
  | 'ash'
  | 'open'
  | 'close'
  | 'achievement'
  | 'fire'
  | 'step'
  | 'jump'
  | 'land'
  | 'door'
  | 'talk'
  | 'chest'
  // Adventure Mode combat
  | 'swing'
  | 'hit'
  | 'hurt'
  | 'dash'
  | 'die'
  | 'soul'
  | 'heal'
  | 'shrine'
  | 'crumble'
  | 'spikes'
  | 'rattle'
  | 'bones'
  | 'caw'
  | 'thud'
  | 'slam'
  | 'roar'
  | 'relic'
  | 'gate'
  | 'break'
  | 'blade'
  // Class skills (T-048)
  | 'charge'
  | 'gust'
  | 'kindle'
  | 'flare'
  | 'guard'
  // Growth (T-075)
  | 'levelup'
  // The skill tree (T-076)
  | 'learn'
  | 'bell'
  // The new abilities (T-077): a blow turned by the Warding Bell.
  | 'toll'
  // Realm II — Aurelheim
  | 'bellChain'
  | 'answerBell'
  | 'undertow'
  | 'deepBell'
  | 'reedBell'
  | 'portal'
  | 'portalEnter'
  | 'metal'
  | 'clang'
  | 'bow'
  | 'arrow'
  | 'chime'
  | 'lightCast'
  | 'aldricPhase'
  | 'plate';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** music (Aurelheim), effects (every sfx) and ambience (the wind), all into master. */
let buses: Record<Exclude<VolumeChannel, 'master'>, GainNode> | null = null;
/** Master gain at 100 %: the level the game always had. */
const HEADROOM = 0.6;
/**
 * The gain for a channel at `percent` (0–100): the square of the slider, so its lower half is not
 * nearly all quiet; master at 100 % keeps the level the game always had.
 */
export function volumeGain(ch: VolumeChannel, percent: number): number {
  return (percent / 100) ** 2 * (ch === 'master' ? HEADROOM : 1);
}
const gainOf = (ch: VolumeChannel): number => volumeGain(ch, getSettings().volume[ch]);
let noiseBuf: AudioBuffer | null = null;
let ambient: { stop: () => void } | null = null;
let ambientWanted = false;
const listeners = new Set<(on: boolean) => void>();

/**
 * Sound is on unless master is 0. A yf:sound = 'off' set on a page that is already running
 * (CLAUDE.md rule 11) silences it at once, as before T-009; the next load turns it into master 0.
 */
export function soundEnabled(): boolean {
  return getSettings().volume.master > 0 && store.get(LEGACY_SOUND_KEY) !== 'off';
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = gainOf('master');
  master.connect(ctx.destination);
  const bus = (ch: VolumeChannel) => {
    const g = ctx!.createGain();
    g.gain.value = gainOf(ch);
    g.connect(master!);
    return g;
  };
  buses = { music: bus('music'), effects: bus('effects'), ambience: bus('ambience') };
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** The shared audio graph for music (created on first use). */
export function audioGraph(): { ctx: AudioContext; output: AudioNode } | null {
  const c = ensure();
  return c && buses ? { ctx: c, output: buses.music } : null;
}

let lastAudibleMaster = 100;

/** The channel of ambience, for a place with more to say than wind (T-176). Null while muted: nothing is made for silence. */
export function ambienceGraph(): { ctx: AudioContext; output: AudioNode } | null {
  const c = soundEnabled() ? ensure() : null;
  return c && buses ? { ctx: c, output: buses.ambience } : null;
}

/** Off sets master to 0; on brings back the last audible master level (kept for TD-014's toggles). */
export function setSound(on: boolean): void {
  updateSettings((s) => {
    if (!on && s.volume.master > 0) lastAudibleMaster = s.volume.master;
    s.volume.master = on ? (s.volume.master > 0 ? s.volume.master : lastAudibleMaster) : 0;
  });
}

// Volumes follow the settings live; master crossing 0 mutes or unmutes everything.
onSettingsChange((next, prev) => {
  if (ctx && master && buses) {
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(gainOf('master'), t, 0.02);
    for (const ch of ['music', 'effects', 'ambience'] as const) buses[ch].gain.setTargetAtTime(gainOf(ch), t, 0.02);
  }
  const on = next.volume.master > 0;
  if (on !== prev.volume.master > 0) applyEnabled(on);
});

function applyEnabled(on: boolean): void {
  if (on) {
    ensure();
    void ctx?.resume();
    if (ambientWanted) startAmbient();
  } else {
    stopAmbient(false);
    void ctx?.suspend();
  }
  listeners.forEach((fn) => fn(on));
}

/** Unlock the shared site AudioContext inside a user gesture when sound is enabled. */
export function unlockSound(): void {
  if (!soundEnabled()) return;
  const c = ensure();
  if (c && c.state === 'suspended') {
    void c.resume().catch(() => {});
  }
}

export function onSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number): void {
  if (!ctx || !buses) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(buses.effects);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, when = 0, freqTo?: number): void {
  if (!ctx || !buses || !noiseBuf) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.5 + Math.random();
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(buses.effects);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

// No looping sources. The fight simulation supplies one beat at a time.
const crowdBuffers = new Map<Voice, AudioBuffer>();
function crowdBuffer(context:AudioContext, voice:Voice): AudioBuffer {
  let buffer = crowdBuffers.get(voice);
  if (!buffer) {
    const samples = gallerySample(voice);
    buffer = context.createBuffer(1,samples.length,GALLERY_RATE);
    buffer.getChannelData(0).set(samples);
    crowdBuffers.set(voice,buffer);
  }
  return buffer;
}

// Only the short defeat calls need to follow an early return to the gate.
const jeers = new Map<AudioBufferSourceNode, GainNode>();
export function hushJeers(): void {
  for (const [source, gain] of jeers) {
    const now = source.context.currentTime;
    gain.gain.setTargetAtTime(0, now, .022);
    source.stop(now + .12);
  }
  jeers.clear();
}

export function prepareGallery(): void {
  if (!soundEnabled() || !getSettings().volume.effects || !ensure() || !ctx) return;
  for (const voice of ['roar','feet','teeth','clunk','boo','yell'] as const) crowdBuffer(ctx,voice);
}

export function galleryVoice(voice: Voice, volume: number, pan: number): void {
  if (!soundEnabled() || !getSettings().volume.effects || !ensure() || !ctx || !buses) return;
  if (ctx.state !== 'running') return;
  const buffer = crowdBuffer(ctx,voice);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = .91 + Math.random()*.18;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  const location = ctx.createStereoPanner();
  location.pan.value = Math.max(-.85, Math.min(.85,pan));
  source.connect(gain).connect(location).connect(buses.effects);
  if (voice === 'boo' || voice === 'yell') {
    jeers.set(source, gain);
    source.onended = () => jeers.delete(source);
  }
  source.start();
}

/**
 * How much an interface sound tells (T-175). A press may redraw its panel, move the focus and buy something at once: the
 * most telling sound of the moment speaks and the lesser ones, and its own echo, keep quiet.
 */
const TELLS: Partial<Record<Sfx, number>> = { move: 0, select: 1, close: 1, open: 2, turn: 2, bolt: 2, notch: 2, deny: 3, pay: 3, wear: 3, ash: 3, learn: 3, chime: 3, relic: 3, shrine: 3 };
const MOMENT = 90;
let said: { name: Sfx; at: number } | null = null;
function unsaid(name: Sfx): boolean {
  const tells = TELLS[name];
  if (tells === undefined) return true;
  const now = performance.now();
  if (said && now - said.at < MOMENT && (said.name === name || (tells < 3 && TELLS[said.name]! >= tells))) return false;
  said = { name, at: now };
  return true;
}

export function sfx(name: Sfx): void {
  // A step of the focus never wakes the sound by itself: a page may set the focus before anyone has touched it.
  if (!soundEnabled() || (name === 'move' && ctx?.state !== 'running') || !unsaid(name) || !ensure()) return;
  if (ctx?.state === 'suspended') void ctx.resume();
  switch (name) {
    case 'blip':
      tone(660, 0.06, 'square', 0.04, 0, 880);
      break;
    case 'select':
      tone(520, 0.08, 'triangle', 0.08);
      tone(780, 0.06, 'triangle', 0.05, 0.04);
      break;
    case 'move':
      tone(1180, 0.03, 'triangle', 0.012);
      noise(0.018, 0.01, 'bandpass', 3200);
      break;
    case 'turn':
      noise(0.09, 0.035, 'bandpass', 1500, 0, 3400);
      tone(440, 0.06, 'triangle', 0.025, 0.02);
      break;
    case 'bolt':
      noise(0.03, 0.05, 'bandpass', 2400);
      tone(210, 0.05, 'triangle', 0.06, 0.045, 170);
      noise(0.02, 0.045, 'highpass', 3000, 0.05);
      break;
    case 'notch':
      tone(900, 0.022, 'triangle', 0.03);
      break;
    case 'deny':
      tone(175, 0.09, 'triangle', 0.075, 0, 140);
      tone(131, 0.14, 'triangle', 0.065, 0.07, 108);
      noise(0.05, 0.04, 'lowpass', 420);
      break;
    case 'pay':
      tone(1318, 0.1, 'triangle', 0.035);
      tone(1760, 0.18, 'triangle', 0.03, 0.06);
      noise(0.05, 0.022, 'highpass', 5200);
      noise(0.04, 0.018, 'highpass', 6000, 0.06);
      break;
    case 'wear':
      noise(0.05, 0.06, 'bandpass', 1100);
      tone(392, 0.07, 'triangle', 0.05, 0.01);
      tone(587, 0.13, 'triangle', 0.035, 0.06);
      noise(0.025, 0.045, 'highpass', 2600, 0.07);
      break;
    case 'ash':
      noise(0.26, 0.06, 'lowpass', 1500, 0, 260);
      break;
    case 'open':
      [392, 523, 659].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, i * 0.06));
      break;
    case 'close':
      [523, 392].forEach((f, i) => tone(f, 0.1, 'triangle', 0.06, i * 0.05));
      break;
    case 'achievement':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'square', 0.035, i * 0.09));
      [523, 659, 784, 1046].forEach((f, i) => tone(f * 2, 0.2, 'triangle', 0.03, i * 0.09 + 0.02));
      break;
    case 'fire':
      noise(0.6, 0.18, 'lowpass', 1400, 0, 300);
      for (let i = 0; i < 6; i++) noise(0.03, 0.12, 'highpass', 2500, 0.05 + Math.random() * 0.5);
      break;
    case 'step':
      noise(0.05, 0.05, 'lowpass', 700);
      break;
    case 'jump':
      tone(280, 0.14, 'square', 0.03, 0, 560);
      break;
    case 'land':
      noise(0.08, 0.08, 'lowpass', 420);
      break;
    case 'door':
      noise(0.4, 0.12, 'bandpass', 380, 0, 140);
      tone(110, 0.3, 'sawtooth', 0.015, 0.05, 90);
      break;
    case 'talk':
      tone(200 + Math.random() * 140, 0.035, 'square', 0.02);
      break;
    case 'chest':
      noise(0.25, 0.1, 'bandpass', 600, 0, 200);
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, 0.18 + i * 0.07));
      break;
    // ── Adventure Mode combat ──
    case 'swing':
      // A blade cutting air: a fast high-to-low swish.
      noise(0.12, 0.09, 'bandpass', 3200, 0, 900);
      break;
    case 'hit':
      noise(0.09, 0.16, 'lowpass', 1600, 0, 300);
      tone(150, 0.1, 'square', 0.05, 0, 70);
      noise(0.03, 0.08, 'highpass', 3000, 0.01);
      break;
    case 'hurt':
      tone(220, 0.22, 'sawtooth', 0.06, 0, 90);
      noise(0.16, 0.12, 'lowpass', 900, 0, 200);
      break;
    case 'dash':
      noise(0.18, 0.08, 'bandpass', 1200, 0, 4000);
      break;
    case 'die':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.05, i * 0.16));
      noise(0.8, 0.06, 'lowpass', 600, 0.1, 120);
      break;
    case 'soul':
      tone(880 + Math.random() * 220, 0.09, 'sine', 0.035, 0, 1320);
      break;
    case 'heal':
      [523, 659, 784].forEach((f) => tone(f, 0.5, 'sine', 0.035));
      tone(1046, 0.4, 'triangle', 0.02, 0.12);
      break;
    case 'shrine':
      noise(0.5, 0.12, 'lowpass', 1600, 0, 400);
      [262, 330, 392, 523].forEach((f, i) => tone(f, 0.7, 'sine', 0.035, 0.1 + i * 0.12));
      break;
    case 'crumble':
      noise(0.45, 0.13, 'lowpass', 500, 0, 90);
      for (let i = 0; i < 4; i++) noise(0.04, 0.06, 'bandpass', 900, 0.05 + Math.random() * 0.3);
      break;
    case 'spikes':
      noise(0.07, 0.1, 'highpass', 2400);
      tone(620, 0.08, 'square', 0.02, 0, 300);
      break;
    case 'rattle':
      for (let i = 0; i < 6; i++) noise(0.025, 0.07, 'bandpass', 1800 + Math.random() * 1200, i * 0.045);
      break;
    case 'bones':
      for (let i = 0; i < 9; i++) noise(0.03, 0.08, 'bandpass', 1200 + Math.random() * 1600, i * 0.035);
      noise(0.2, 0.08, 'lowpass', 500, 0.05);
      break;
    case 'caw':
      tone(760, 0.12, 'sawtooth', 0.03, 0, 420);
      tone(700, 0.14, 'sawtooth', 0.025, 0.15, 380);
      break;
    case 'thud':
      tone(70, 0.18, 'sine', 0.12, 0, 40);
      noise(0.1, 0.06, 'lowpass', 300);
      break;
    case 'slam':
      tone(90, 0.5, 'sine', 0.2, 0, 32);
      noise(0.5, 0.2, 'lowpass', 700, 0, 60);
      break;
    case 'roar':
      tone(82, 0.7, 'sawtooth', 0.045, 0, 61);
      tone(123, 0.6, 'sawtooth', 0.025, 0.05, 92);
      noise(0.6, 0.05, 'bandpass', 400, 0, 200);
      break;
    // ── Class skills (T-048) ──
    case 'charge':
      // The Rising Arc drawn back: a rising steel shimmer.
      tone(392, 0.16, 'triangle', 0.035, 0, 784);
      noise(0.14, 0.05, 'highpass', 5000, 0.02);
      break;
    // ── The Colosseum (T-146) ──
    case 'skitter':
      // Many hard little feet, never quite even, over a dry whisper of shell on sand.
      for (let i = 0; i < 11; i++) noise(0.012, 0.055 + Math.random() * 0.05, 'bandpass', 2600 + Math.random() * 3400, i * 0.017 + Math.random() * 0.01);
      noise(0.2, 0.025, 'highpass', 5200);
      break;
    case 'shriek':
      // A tearing double voice rises with the Widow before her feet take over.
      for (const root of [614, 657]) {
        tone(root, 0.11, 'triangle', 0.038, 0, root * 2.4);
        tone(root * 2.4, 0.24, 'triangle', 0.028, 0.09, root * 0.7);
      }
      noise(0.3, 0.045, 'bandpass', 2150);
      break;
    case 'mandible':
      // Dry paired snaps, then the rasp of chitin as the legs reverse.
      for (const at of [0, 0.052]) {
        noise(0.022, 0.07, 'bandpass', 3550, at);
        tone(1130, 0.032, 'triangle', 0.05, at, 405);
      }
      noise(0.105, 0.033, 'bandpass', 1760, 0.068);
      break;
    case 'chirr':
      for (let i = 0; i < 9; i++) {
        tone(4100 + (i % 3) * 160, 0.018, 'square', 0.016, i * 0.034, 3600);
        tone(2050, 0.02, 'sawtooth', 0.014, i * 0.034 + 0.01, 2300);
      }
      break;
    case 'squelch':
      noise(0.22, 0.16, 'lowpass', 900, 0, 140);
      tone(170, 0.16, 'sine', 0.07, 0, 60);
      for (let i = 0; i < 4; i++) tone(260 + Math.random() * 240, 0.05, 'sine', 0.03, 0.05 + i * 0.05, 120);
      break;
    case 'buzz':
      tone(168, 0.5, 'sawtooth', 0.03, 0, 196);
      tone(173, 0.5, 'sawtooth', 0.028, 0.01, 158);
      noise(0.4, 0.02, 'bandpass', 900, 0, 1500);
      break;
    case 'hiss':
      noise(0.42, 0.075, 'highpass', 3800, 0, 7000);
      noise(0.16, 0.05, 'bandpass', 1500, 0.06, 2600);
      break;
    case 'galleryStamp':
      // Two tiers of feet on stone, a little late behind the front row.
      for (const at of [.13, .46, .79]) {
        noise(.21, .062, 'lowpass', 420, at, 95);
        noise(.09, .025, 'bandpass', 1260, at + .045, 710);
        tone(101, .16, 'sine', .042, at, 58);
      }
      break;
    case 'galleryGasp':
      // An intake of air in the benches, followed by a pair of hollow knocks.
      noise(.46, .038, 'bandpass', 630, .09, 1700);
      noise(.35, .024, 'bandpass', 1120, .16, 370);
      for (const at of [.19, .31]) noise(.07, .043, 'bandpass', 880, at, 510);
      break;
    case 'galleryClap':
      for (let i = 0; i < 8; i++)
        noise(.054, .031, 'bandpass', 950 + Math.random()*1100, .09 + i*.043 + Math.random()*.04);
      noise(.56, .033, 'bandpass', 340, .1, 610);
      break;
    case 'cheer':
      // No throats: jaws, ribs and spear butts, and a low hollow roar under them.
      for (let i = 0; i < 18; i++) noise(0.03, 0.05, 'bandpass', 900 + Math.random() * 2200, Math.random() * 0.7);
      noise(0.9, 0.05, 'bandpass', 420, 0, 760);
      for (const at of [0, 0.22, 0.44]) tone(78, 0.14, 'sine', 0.07, at, 52);
      break;
    case 'gust':
      noise(0.26, 0.09, 'bandpass', 900, 0, 3200);
      tone(660, 0.18, 'sine', 0.02, 0, 330);
      break;
    case 'kindle':
      noise(0.18, 0.08, 'bandpass', 700, 0, 1800);
      tone(220, 0.12, 'sawtooth', 0.02, 0, 440);
      break;
    case 'flare':
      noise(0.3, 0.16, 'lowpass', 1400, 0, 200);
      tone(110, 0.25, 'square', 0.04, 0, 55);
      break;
    case 'guard':
      tone(523, 0.1, 'square', 0.03, 0, 523);
      tone(784, 0.14, 'triangle', 0.03, 0.03);
      break;
    case 'levelup':
      // A level gained (T-075): three rising notes, a warm ember crackle under them and a soft high shimmer.
      [523.25, 659.25, 987.77].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.09));
      tone(1975.5, 0.45, 'sine', 0.018, 0.27);
      noise(0.35, 0.05, 'bandpass', 1800, 0.05, 3600);
      break;
    case 'learn':
      // A node learned (T-076): a struck ember, two quick notes rising, a spark of noise on top.
      tone(659.25, 0.12, 'triangle', 0.045);
      tone(987.77, 0.2, 'triangle', 0.04, 0.06);
      noise(0.12, 0.04, 'highpass', 4200, 0.02);
      break;
    case 'bell':
      // Last Stand (T-076): one low bell, its overtone and a long ring.
      tone(196, 1.1, 'sine', 0.09);
      tone(392, 0.8, 'triangle', 0.035);
      tone(587.33, 0.6, 'sine', 0.02, 0.01);
      break;
    case 'toll':
      // A blow turned by the Warding Bell (T-077): a short high strike of the bell, a tick of metal on top.
      tone(784, 0.22, 'sine', 0.05);
      tone(1568, 0.12, 'triangle', 0.02, 0.005);
      noise(0.04, 0.05, 'highpass', 3200);
      break;
    case 'relic':
      [659, 784, 988, 1318, 1568].forEach((f, i) => tone(f, 0.35, 'triangle', 0.045, i * 0.08));
      [1318, 1568].forEach((f, i) => tone(f, 0.6, 'sine', 0.03, 0.45 + i * 0.1));
      break;
    case 'gate':
      noise(0.9, 0.12, 'bandpass', 300, 0, 120);
      for (let i = 0; i < 8; i++) noise(0.03, 0.05, 'highpass', 2000, i * 0.1);
      break;
    case 'break':
      noise(0.2, 0.14, 'highpass', 1400, 0, 600);
      for (let i = 0; i < 5; i++) noise(0.03, 0.07, 'bandpass', 2200 + Math.random() * 1500, 0.02 + i * 0.03);
      break;
    case 'blade':
      noise(0.3, 0.05, 'bandpass', 1500, 0, 500);
      break;
    // ── Realm II — Aurelheim ──
    case 'bellChain':
      [0,.16,.32].forEach(d=>noise(.11,.034,'bandpass',2900,d,4900));
      tone(392,.65,'triangle',.034,0,196);
      break;
    case 'answerBell':
      [587,784,988].forEach((f,i)=>tone(f,.38,'sine',.038,i*.13));
      break;
    case 'undertow':
      noise(.59,.065,'bandpass',330,0,1550);
      tone(110,.55,'sine',.05,0,220);
      break;
    case 'deepBell':
    case 'reedBell': {
      const root = name === 'deepBell' ? 147 : 494;
      [1, 2.03, 2.71, 4.15].forEach((ratio,i) => tone(root*ratio, 1.15/(1+i), 'sine', .054/(1+i), 0));
      break;
    }
    case 'portal':
      // Ancient golden rune awakening chord
      [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => tone(f, 0.9, 'sine', 0.032, i * 0.11));
      [587.33, 880].forEach((f, i) => tone(f, 0.75, 'triangle', 0.022, 0.35 + i * 0.14));
      break;
    case 'portalEnter':
      // Luminous sunlit ascension shimmer
      [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => tone(f, 0.65, 'sine', 0.03, i * 0.07));
      noise(0.7, 0.04, 'bandpass', 1600, 0.05, 3400);
      break;
    case 'metal':
      // Polished steel sword draw / royal glint
      tone(1480, 0.09, 'triangle', 0.03, 0, 2120);
      noise(0.06, 0.05, 'highpass', 3200);
      break;
    case 'clang':
      // Heavy shield / armor parry clang
      tone(520, 0.16, 'square', 0.04, 0, 390);
      tone(1180, 0.12, 'triangle', 0.045, 0, 880);
      noise(0.08, 0.1, 'bandpass', 2400, 0, 1200);
      break;
    case 'bow':
      // Bowstring taut draw
      tone(190, 0.22, 'triangle', 0.025, 0, 310);
      noise(0.14, 0.035, 'bandpass', 900, 0, 1600);
      break;
    case 'arrow':
      // Crisp arrow loose
      noise(0.11, 0.08, 'highpass', 2600, 0, 1100);
      tone(680, 0.07, 'sine', 0.025, 0, 340);
      break;
    case 'chime':
      // Regal golden magic telegraph chime
      [783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.42, 'sine', 0.028, i * 0.05));
      break;
    case 'lightCast':
      // Golden radiant beam / orb release
      tone(587.33, 0.32, 'triangle', 0.05, 0, 293.66);
      tone(1174.66, 0.26, 'sine', 0.035, 0.03, 783.99);
      noise(0.24, 0.07, 'bandpass', 2200, 0, 900);
      break;
    case 'aldricPhase':
      // Majestic golden chord darkened by a low crimson fifth/tritone swell
      tone(110, 1.1, 'sawtooth', 0.04, 0, 98);
      [220, 311.13, 440, 622.25].forEach((f, i) => tone(f, 0.95, 'triangle', 0.032, i * 0.08));
      noise(0.7, 0.07, 'lowpass', 900, 0.05, 220);
      break;
    case 'plate':
      // Carved marble floor pressure plate click + warm chime
      tone(220, 0.12, 'triangle', 0.06, 0, 150);
      tone(659.25, 0.28, 'sine', 0.035, 0.05);
      break;
  }
}

/** Wind under everything, with crackles: only while Adventure Mode is open. */
export function wantAmbient(on: boolean): void {
  ambientWanted = on;
  if (on && soundEnabled()) startAmbient();
  // Wanted while muted: stay wanted, so unmuting brings the wind back.
  else stopAmbient(!on);
}

function startAmbient(): void {
  if (ambient || !ensure() || !ctx || !buses || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 380;
  const g = ctx.createGain();
  g.gain.value = 0.0001;
  g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 2);
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.08;
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain).connect(f.frequency);
  src.connect(f).connect(g).connect(buses.ambience);
  src.start();
  lfo.start();
  const c = ctx;
  ambient = {
    stop: () => {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setValueAtTime(g.gain.value, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
      src.stop(c.currentTime + 0.45);
      lfo.stop(c.currentTime + 0.45);
    },
  };
}

function stopAmbient(clearWanted: boolean): void {
  ambient?.stop();
  ambient = null;
  if (clearWanted) ambientWanted = false;
}

/** Wires every [data-sound-toggle] button on the page. */
export function initSoundToggles(root: ParentNode = document): void {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]')];
  const paint = (on: boolean) =>
    buttons.forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `Sound: ${on ? 'on' : 'off'}`);
      b.title = `Sound: ${on ? 'on' : 'off'}`;
    });
  paint(soundEnabled());
  onSoundChange(paint);
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const on = !soundEnabled();
      setSound(on);
      if (on) sfx('select');
    }),
  );
}
