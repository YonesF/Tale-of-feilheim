/**
 * The music's instruments (T-089), synthesised with WebAudio like every other sound in the game. Each one
 * plays a single note into `out` at time `t`. They take a BaseAudioContext, so a song can also be rendered
 * offline (the dev listening check in player.ts).
 */
import type { Instrument } from './score.ts';

export interface Strike {
  ctx: BaseAudioContext;
  out: AudioNode;
  t: number;
  /** Frequencies in Hz; empty for a drum hit. */
  hz: number[];
  hit: 'o' | 'x' | 'X' | null;
  /** How long the note is written for, in seconds. */
  dur: number;
  /** Final level of the note. */
  vol: number;
}

const noiseBufs = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseOf(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseBufs.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBufs.set(ctx, b);
  }
  return b;
}

/** A gain that rises over `atk` to `vol`, holds until `hold`, and dies away over `rel`. */
function env(ctx: BaseAudioContext, t: number, vol: number, atk: number, hold: number, rel: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + atk);
  if (hold > atk) g.gain.setValueAtTime(Math.max(vol, 0.0002), t + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(hold, atk) + rel);
  return g;
}

function osc(ctx: BaseAudioContext, type: OscillatorType, hz: number, t: number, end: number, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(hz, t);
  o.detune.value = detune;
  o.start(t);
  o.stop(end + 0.05);
  return o;
}

function lowpass(ctx: BaseAudioContext, hz: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = hz;
  f.Q.value = q;
  return f;
}

/** A slow wobble in pitch that comes in after `delay` (a bowed or blown note). */
function vibrato(ctx: BaseAudioContext, targets: OscillatorNode[], t: number, end: number, rate: number, cents: number, delay: number): void {
  const lfo = osc(ctx, 'sine', rate, t, end);
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(cents, t + delay);
  lfo.connect(depth);
  for (const o of targets) depth.connect(o.detune);
}

function noiseBurst(ctx: BaseAudioContext, out: AudioNode, t: number, dur: number, vol: number, type: BiquadFilterType, hz: number, hzTo?: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseOf(ctx);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(hz, t);
  if (hzTo) f.frequency.exponentialRampToValueAtTime(hzTo, t + dur);
  const g = env(ctx, t, vol, 0.002, 0.002, dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

type Play = (s: Strike) => void;

// Felt piano. Paired strings beat gently against one another. The upper
// partials decay first, leaving the round fundamental ringing under the next key.
const felt: Play = ({ ctx, out, t, hz, vol }) => {
  for (const f of hz) {
    for (const [ratio, level, decay] of [[1, 0.55, 5.6], [1.0016, 0.38, 4.6], [2.002, 0.28, 2.5], [3.01, 0.09, 1.2], [4.024, 0.05, 0.5]] as const) {
      const g = env(ctx, t, vol * level / Math.sqrt(hz.length), 0.018, 0.024, decay);
      osc(ctx, 'sine', f * ratio, t, t + decay + 0.024).connect(g).connect(out);
    }
  }
};

const lute: Play = ({ ctx, out, t, hz, vol }) => {
  // A plucked string: bright at the pluck, mellowing fast.
  const ring = 1.4;
  hz.forEach((f, i) => {
    const at = t + i * 0.012; // a strum, low string first
    const v = vol / Math.sqrt(hz.length);
    const f1 = lowpass(ctx, 3600, 1.2);
    f1.frequency.setValueAtTime(3600, at);
    f1.frequency.exponentialRampToValueAtTime(520, at + 0.3);
    const g = env(ctx, at, v, 0.003, 0.003, ring);
    osc(ctx, 'sawtooth', f, at, at + ring).connect(f1);
    osc(ctx, 'triangle', f * 2, at, at + ring, 4).connect(f1);
    f1.connect(g).connect(out);
  });
};

const harp: Play = ({ ctx, out, t, hz, vol }) => {
  const ring = 2.4;
  hz.forEach((f) => {
    const g = env(ctx, t, vol, 0.004, 0.004, ring);
    const f1 = lowpass(ctx, 2800);
    osc(ctx, 'triangle', f, t, t + ring).connect(f1);
    const shimmer = ctx.createGain();
    shimmer.gain.value = 0.25;
    osc(ctx, 'sine', f * 2, t, t + ring).connect(shimmer).connect(f1);
    f1.connect(g).connect(out);
  });
};

const fiddle: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const end = t + dur;
  hz.forEach((f) => {
    const a = osc(ctx, 'sawtooth', f, t, end + 0.15);
    const b = osc(ctx, 'sawtooth', f, t, end + 0.15, 7);
    vibrato(ctx, [a, b], t, end + 0.15, 5.6, 14, Math.min(0.35, dur * 0.6));
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 1100;
    body.gain.value = 5;
    const f1 = lowpass(ctx, 2900, 1);
    const g = env(ctx, t, vol, 0.04, Math.max(0.05, dur - 0.04), 0.14);
    a.connect(f1);
    b.connect(f1);
    f1.connect(body).connect(g).connect(out);
  });
};

const whistle: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const end = t + dur;
  hz.forEach((f) => {
    const a = osc(ctx, 'sine', f, t, end + 0.1);
    const b = osc(ctx, 'triangle', f, t, end + 0.1);
    vibrato(ctx, [a, b], t, end + 0.1, 5, 10, Math.min(0.3, dur * 0.7));
    const mix = ctx.createGain();
    mix.gain.value = 0.5;
    b.connect(mix);
    const g = env(ctx, t, vol, 0.03, Math.max(0.04, dur - 0.03), 0.09);
    a.connect(g);
    mix.connect(g);
    g.connect(out);
    noiseBurst(ctx, out, t, 0.06, vol * 0.25, 'bandpass', f * 2); // the breath at the start
  });
};

const drone: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const end = t + dur;
  hz.forEach((f) => {
    const f1 = lowpass(ctx, 760, 0.9);
    osc(ctx, 'sawtooth', f, t, end + 0.6).connect(f1);
    osc(ctx, 'sawtooth', f, t, end + 0.6, -6).connect(f1);
    f1.connect(env(ctx, t, vol / hz.length, 0.35, dur, 0.55)).connect(out);
  });
};

const bass: Play = ({ ctx, out, t, hz, vol }) => {
  hz.forEach((f) => {
    const f1 = lowpass(ctx, 700);
    osc(ctx, 'triangle', f, t, t + 0.7).connect(f1);
    f1.connect(env(ctx, t, vol, 0.005, 0.02, 0.6)).connect(out);
  });
};

const cello: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const end = t + dur;
  hz.forEach((f) => {
    const a = osc(ctx, 'sawtooth', f, t, end + 0.5);
    vibrato(ctx, [a], t, end + 0.5, 4.8, 9, 0.4);
    const f1 = lowpass(ctx, 820, 0.8);
    a.connect(f1).connect(env(ctx, t, vol, 0.18, Math.max(0.2, dur), 0.45)).connect(out);
  });
};

const choir: Play = ({ ctx, out, t, hz, dur, vol }) => {
  // Three soft voices per note through two vowel bands ("ah"): a far-off choir.
  const end = t + dur;
  const v = vol / Math.sqrt(hz.length);
  hz.forEach((f) => {
    const sum = ctx.createGain();
    sum.gain.value = 1 / 3;
    for (const d of [-9, 0, 8]) osc(ctx, 'sawtooth', f, t, end + 1, d).connect(sum);
    const g = env(ctx, t, v, 0.7, Math.max(0.7, dur), 0.9);
    for (const [band, q, lvl] of [[720, 5, 1], [1150, 6, 0.6]] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = band;
      bp.Q.value = q;
      const lg = ctx.createGain();
      lg.gain.value = lvl;
      sum.connect(bp).connect(lg).connect(g);
    }
    const warm = lowpass(ctx, 500);
    const wg = ctx.createGain();
    wg.gain.value = 0.35;
    sum.connect(warm).connect(wg).connect(g);
    g.connect(out);
  });
};

const bell: Play = ({ ctx, out, t, hz, vol }) => {
  // A bell's partials are not whole multiples: that is what makes it a bell and not a string.
  hz.forEach((f) => {
    [
      [1, 1, 4.2],
      [2, 0.5, 3],
      [2.76, 0.35, 2.2],
      [5.4, 0.18, 1.2],
      [8.93, 0.08, 0.7],
    ].forEach(([ratio, lvl, ring]) => {
      osc(ctx, 'sine', f * ratio!, t, t + ring!).connect(env(ctx, t, vol * lvl!, 0.004, 0.004, ring!)).connect(out);
    });
  });
};

const drip: Play = ({ ctx, out, t, hz, vol }) => {
  hz.forEach((f) => {
    const o = osc(ctx, 'sine', f, t, t + 0.2);
    o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.07);
    o.connect(env(ctx, t, vol, 0.002, 0.002, 0.16)).connect(out);
  });
};

const drum: Play = ({ ctx, out, t, hit, vol }) => {
  // A frame drum: a falling thump and the slap of the skin.
  const low = hit === 'o';
  const v = vol * (hit === 'X' ? 1.25 : low ? 1.1 : 0.7);
  const o = osc(ctx, 'sine', low ? 120 : 190, t, t + 0.45);
  o.frequency.exponentialRampToValueAtTime(low ? 48 : 85, t + 0.2);
  o.connect(env(ctx, t, v, 0.003, 0.003, low ? 0.4 : 0.22)).connect(out);
  noiseBurst(ctx, out, t, 0.05, v * 0.35, 'lowpass', low ? 700 : 1400);
};

const tambour: Play = ({ ctx, out, t, hit, vol }) => {
  noiseBurst(ctx, out, t, hit === 'X' ? 0.18 : 0.08, vol * (hit === 'X' ? 1.2 : 1), 'highpass', 6500);
};

// The cittern has paired courses. Plucking away from the bridge leaves
// notches in the overtone series. The thinner string rings a little sharp.
const courses = new WeakMap<BaseAudioContext, PeriodicWave>();
const cittern: Play = ({ ctx, out, t, hz, vol }) => {
  let wave = courses.get(ctx);
  if (!wave) {
    const partials = new Float32Array(25);
    for (let n = 1; n < partials.length; n++) partials[n] = Math.sin(n * .43) / n ** 1.16;
    wave = ctx.createPeriodicWave(new Float32Array(25), partials);
    courses.set(ctx, wave);
  }
  for (const [i, f] of hz.entries()) {
    const at = t + i * .015;
    const filter = lowpass(ctx, 4800);
    filter.frequency.exponentialRampToValueAtTime(Math.max(700, f * 1.8), at + .31);
    const g = ctx.createGain();
    const peak = vol / Math.sqrt(hz.length);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + .004);
    g.gain.exponentialRampToValueAtTime(peak * .28, at + .16);
    g.gain.exponentialRampToValueAtTime(.0001, at + 1.32);
    for (const cents of [-3, 4]) {
      const string = ctx.createOscillator();
      string.setPeriodicWave(wave);
      string.frequency.value = f;
      string.detune.setValueAtTime(cents + 9, at);
      string.detune.exponentialRampToValueAtTime(1, at + .035);
      string.detune.linearRampToValueAtTime(cents, at + .08);
      string.connect(filter);
      string.start(at + (cents > 0 ? .0011 : 0));
      string.stop(at + 1.33);
    }
    filter.connect(g).connect(out);
    noiseBurst(ctx, out, at, .026, peak * .22, 'bandpass', 2100);
  }
};

// A single bowed string with a little pitch scoop, a dark wooden body
// and a swell into long notes. Short bow strokes have almost no vibrato.
const viol: Play = ({ ctx, out, t, hz, dur, vol }) => {
  for (const f of hz) {
    const end = t + dur + .12;
    const bow = osc(ctx, 'sawtooth', f, t, end);
    bow.detune.setValueAtTime(dur > .4 ? -26 : -8, t);
    bow.detune.linearRampToValueAtTime(0, t + .065);
    vibrato(ctx, [bow], t, end, 5.1 + .25 * Math.sin(t), dur > .4 ? 15 : 4, .32);
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 520;
    body.Q.value = 1.2;
    body.gain.value = 3;
    const tone = lowpass(ctx, 2100);
    tone.frequency.exponentialRampToValueAtTime(1150, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * .78, t + .045);
    g.gain.linearRampToValueAtTime(vol, t + dur * .57);
    g.gain.linearRampToValueAtTime(vol * .65, t + dur);
    g.gain.exponentialRampToValueAtTime(.0001, end);
    bow.connect(body).connect(tone).connect(g).connect(out);
    noiseBurst(ctx, out, t, .09, vol * .14, 'bandpass', 1650);
  }
};

// ── The Far Road and the pause menu (T-139) ──────────────────────────────────────────────

/** One person humming with closed lips: a warm, dark tone, a scoop up into the note, vibrato that comes late, a breath. */
const hum: Play = ({ ctx, out, t, hz, dur, vol }) => {
  for (const f of hz) {
    const end = t + dur;
    const a = osc(ctx, 'sawtooth', f, t, end + 0.4);
    const b = osc(ctx, 'triangle', f, t, end + 0.4, 5);
    for (const o of [a, b]) {
      o.detune.setValueAtTime(-70, t);
      o.detune.linearRampToValueAtTime(o === a ? 0 : 5, t + 0.11);
    }
    vibrato(ctx, [a, b], t, end + 0.4, 5.1, 17, Math.min(0.9, dur * 0.6 + 0.1));
    const g = env(ctx, t, vol, 0.13, Math.max(0.14, dur - 0.03), 0.3);
    // Closed lips: hardly anything above the first partials, and a little through the nose.
    const lips = lowpass(ctx, Math.max(430, f * 1.5), 1.3);
    a.connect(lips);
    b.connect(lips);
    lips.connect(g);
    for (const [band, q, lvl] of [[290, 3, 0.5], [1020, 7, 0.16], [2250, 9, 0.05]] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = band;
      bp.Q.value = q;
      const lg = ctx.createGain();
      lg.gain.value = lvl;
      a.connect(bp).connect(lg).connect(g);
    }
    g.connect(out);
    noiseBurst(ctx, out, t, 0.12, vol * 0.05, 'bandpass', 900);
  }
};

/** A row of people humming low together, never quite at once. No words, no vowels: only the weight of them. */
const chant: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const g = env(ctx, t, vol / Math.sqrt(hz.length), 0.09, Math.max(0.12, dur - 0.05), 0.35);
  const chest = lowpass(ctx, 520, 1.1);
  const nose = ctx.createBiquadFilter();
  nose.type = 'bandpass';
  nose.frequency.value = 980;
  nose.Q.value = 5;
  const through = ctx.createGain();
  through.gain.value = 0.22;
  for (const f of hz) for (const [cents, late] of [[-11, 0], [2, 0.018], [12, 0.034]] as const) {
    const o = osc(ctx, 'sawtooth', f, t + late, t + dur + 0.4, cents);
    const part = ctx.createGain();
    part.gain.value = 0.4;
    o.connect(part);
    part.connect(chest);
    part.connect(nose);
  }
  chest.connect(g);
  nose.connect(through).connect(g);
  g.connect(out);
};

/** A pipe organ: one wave holding the stops, and the breath of the pipe as it speaks. */
const stops = new WeakMap<BaseAudioContext, PeriodicWave>();
const organ: Play = ({ ctx, out, t, hz, dur, vol }) => {
  let wave = stops.get(ctx);
  if (!wave) {
    const partials = new Float32Array(13);
    for (const [n, v] of [[1, 1], [2, 0.7], [3, 0.34], [4, 0.42], [6, 0.18], [8, 0.2], [12, 0.07]] as const) partials[n] = v;
    wave = ctx.createPeriodicWave(new Float32Array(13), partials);
    stops.set(ctx, wave);
  }
  for (const f of hz) {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = f;
    o.start(t);
    o.stop(t + dur + 0.25);
    o.connect(env(ctx, t, vol / Math.sqrt(hz.length), 0.022, Math.max(0.04, dur - 0.02), 0.16)).connect(out);
  }
  noiseBurst(ctx, out, t, 0.04, vol * 0.1, 'bandpass', 1900);
};

/** Low brass: the tone opens as the breath arrives and closes as it goes. */
const horn: Play = ({ ctx, out, t, hz, dur, vol }) => {
  for (const f of hz) {
    const tone = lowpass(ctx, 340, 1.1);
    tone.frequency.setValueAtTime(Math.max(260, f), t);
    tone.frequency.linearRampToValueAtTime(Math.min(2600, f * 6), t + Math.min(0.16, dur * 0.5));
    tone.frequency.linearRampToValueAtTime(Math.max(320, f * 2.6), t + dur);
    const g = env(ctx, t, vol / Math.sqrt(hz.length), 0.06, Math.max(0.08, dur - 0.04), 0.18);
    for (const cents of [-6, 6]) osc(ctx, 'sawtooth', f, t, t + dur + 0.2, cents).connect(tone);
    tone.connect(g).connect(out);
  }
};

/** High brass (T-156): a quick tongue, a bright tone that opens at once and stays open, and a little shake on a held note. */
const trumpet: Play = ({ ctx, out, t, hz, dur, vol }) => {
  for (const f of hz) {
    const tone = lowpass(ctx, 900, 1.6);
    tone.frequency.setValueAtTime(Math.max(700, f * 1.5), t);
    tone.frequency.linearRampToValueAtTime(Math.min(5200, f * 8), t + 0.03);
    tone.frequency.linearRampToValueAtTime(Math.min(4200, f * 5), t + dur);
    const g = env(ctx, t, vol / Math.sqrt(hz.length), 0.014, Math.max(0.05, dur - 0.03), 0.09);
    for (const cents of [-4, 5]) {
      const o = osc(ctx, 'sawtooth', f, t, t + dur + 0.12, cents);
      // A held note shakes a little, as a player's breath does.
      if (dur > 0.45) {
        const shake = osc(ctx, 'sine', 5.6, t + 0.2, t + dur + 0.12);
        const depth = ctx.createGain();
        depth.gain.value = f * 0.006;
        shake.connect(depth).connect(o.frequency);
      }
      o.connect(tone);
    }
    tone.connect(g).connect(out);
  }
};

/** Low strings struck short with the bow: the engine under a fight. */
const bite: Play = ({ ctx, out, t, hz, vol }) => {
  for (const f of hz) {
    const tone = lowpass(ctx, 2400, 1.4);
    tone.frequency.setValueAtTime(Math.min(3200, f * 11), t);
    tone.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2), t + 0.13);
    osc(ctx, 'sawtooth', f, t, t + 0.24, -5).connect(tone);
    osc(ctx, 'sawtooth', f, t, t + 0.24, 6).connect(tone);
    tone.connect(env(ctx, t, vol, 0.006, 0.05, 0.15)).connect(out);
  }
};

/** A wet finger round the rim of a glass. */
const glass: Play = ({ ctx, out, t, hz, dur, vol }) => {
  for (const f of hz) {
    const g = env(ctx, t, vol, 0.5, Math.max(0.5, dur), 1.4);
    osc(ctx, 'sine', f, t, t + dur + 1.4).connect(g);
    osc(ctx, 'sine', f * 1.004, t, t + dur + 1.4).connect(g);
    const top = ctx.createGain();
    top.gain.value = 0.12;
    osc(ctx, 'sine', f * 2.76, t, t + dur + 1.4).connect(top).connect(g);
    g.connect(out);
  }
};

/** A music box: a tine, its glassy overtones, and the tick of the comb. */
const box: Play = ({ ctx, out, t, hz, vol }) => {
  for (const f of hz) for (const [ratio, lvl, ring] of [[1, 1, 1.9], [3.02, 0.22, 0.7], [6.1, 0.1, 0.25]] as const)
    osc(ctx, 'sine', f * ratio, t, t + ring).connect(env(ctx, t, vol * lvl, 0.002, 0.002, ring)).connect(out);
};

/** A warm, slow bed that drifts a little, like an old tape of somewhere you used to live. */
const pad: Play = ({ ctx, out, t, hz, dur, vol }) => {
  const end = t + dur;
  const tone = lowpass(ctx, 520, 0.6);
  tone.frequency.setValueAtTime(420, t);
  tone.frequency.linearRampToValueAtTime(980, t + dur * 0.6);
  tone.frequency.linearRampToValueAtTime(520, end + 1.6);
  const all: OscillatorNode[] = [];
  for (const f of hz) for (const cents of [-8, 7]) {
    const o = osc(ctx, 'sawtooth', f, t, end + 1.7, cents);
    o.connect(tone);
    all.push(o);
  }
  vibrato(ctx, all, t, end + 1.7, 0.45, 5, 0.6);
  tone.connect(env(ctx, t, vol / hz.length, Math.min(1.3, dur * 0.5), Math.max(0.9, dur), 1.6)).connect(out);
};

/** An electric piano played softly: a round tone, a tine at the touch, a slow tremor. */
const keys: Play = ({ ctx, out, t, hz, vol }) => {
  const sway = ctx.createGain();
  sway.gain.value = 1;
  const lfo = osc(ctx, 'sine', 4.2, t, t + 4.2);
  const depth = ctx.createGain();
  depth.gain.value = 0.13;
  lfo.connect(depth).connect(sway.gain);
  for (const f of hz) for (const [ratio, lvl, ring] of [[1, 0.8, 4.1], [1.0018, 0.35, 3.2], [2, 0.16, 1.9], [7.02, 0.035, 0.22]] as const)
    osc(ctx, 'sine', f * ratio, t, t + ring).connect(env(ctx, t, (vol * lvl) / Math.sqrt(hz.length), 0.009, 0.012, ring)).connect(sway);
  sway.connect(out);
};

/** A drum as wide as a door. `o` the skin, `X` both arms, `x` the rim. */
const taiko: Play = ({ ctx, out, t, hit, vol }) => {
  if (hit === 'x') {
    noiseBurst(ctx, out, t, 0.045, vol * 0.5, 'bandpass', 1250);
    osc(ctx, 'triangle', 420, t, t + 0.07).connect(env(ctx, t, vol * 0.28, 0.002, 0.002, 0.06)).connect(out);
    return;
  }
  const v = vol * (hit === 'X' ? 1.25 : 0.85);
  const skin = osc(ctx, 'sine', hit === 'X' ? 118 : 104, t, t + 0.95);
  skin.frequency.exponentialRampToValueAtTime(hit === 'X' ? 41 : 50, t + 0.17);
  skin.connect(env(ctx, t, v, 0.003, 0.02, hit === 'X' ? 0.8 : 0.5)).connect(out);
  noiseBurst(ctx, out, t, 0.11, v * 0.4, 'lowpass', 900, 160);
};

/** Iron on iron. */
const anvil: Play = ({ ctx, out, t, hit, vol }) => {
  const v = vol * (hit === 'X' ? 1.2 : 0.7);
  for (const [f, lvl, ring] of [[587, 0.4, 0.5], [1423, 0.5, 0.42], [2291, 0.3, 0.26], [3677, 0.18, 0.14]] as const)
    osc(ctx, 'triangle', f, t, t + ring).connect(env(ctx, t, v * lvl, 0.002, 0.002, ring)).connect(out);
  noiseBurst(ctx, out, t, 0.03, v * 0.5, 'highpass', 3000);
};

export const INSTRUMENTS: Record<Instrument, Play> = {
  hum,
  chant,
  organ,
  horn,
  trumpet,
  bite,
  glass,
  box,
  pad,
  keys,
  taiko,
  anvil,
  cittern,
  viol,
  felt,
  lute,
  harp,
  fiddle,
  whistle,
  drone,
  bass,
  cello,
  choir,
  bell,
  drip,
  drum,
  tambour,
};

/**
 * A room for the music to ring in: a convolver over a decaying noise impulse, darkened so it does not
 * hiss. A new one for each song, so an old theme's tail fades with it; the impulse is made once per context.
 */
const halls = new WeakMap<BaseAudioContext, AudioBuffer>();
export function hallOf(ctx: BaseAudioContext): ConvolverNode {
  let ir = halls.get(ctx);
  if (!ir) {
    const len = Math.floor(ctx.sampleRate * 2.6);
    ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < len; i++) {
        smooth = smooth * 0.55 + (Math.random() * 2 - 1) * 0.45; // a gentle low-pass on the tail
        d[i] = smooth * (1 - i / len) ** 2.6;
      }
    }
    halls.set(ctx, ir);
  }
  const c = ctx.createConvolver();
  c.buffer = ir;
  return c;
}
