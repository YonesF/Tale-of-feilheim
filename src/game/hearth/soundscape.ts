/**
 * What one hears of the land (T-176), made on the spot like every other sound here: no files. Where nobody remembers
 * there is only a thin wind; what the Hearth's light reaches has its birds back, its crickets, its water and its fire.
 * Below ground each stratum hums on a note of its own. All of it hangs on the player's own slider for ambience.
 */
import { still } from './data/still.ts';

export interface Heard {
  /** Whether the land remembers here, and how far a night has come: 0 by day, 1 at its deepest. */
  readonly lit: boolean; readonly dark: number; readonly dawn: boolean;
  readonly wind: number; readonly rain: number; readonly storm: boolean; readonly snow: boolean; readonly cold: boolean;
  /** Under a roof or under the ground; 0 above, then the strata from 1. */
  readonly roofed: boolean; readonly deep: number;
  /** How close water, a fire, chimes and a hive are, 0 to 1. */
  readonly water: number; readonly fire: number; readonly chimes: number; readonly bees: number; readonly marsh: boolean;
}
type Bed = 'wind' | 'rain' | 'roof' | 'water' | 'fire' | 'hush' | 'hum' | 'bees';
/** Loudest each bed grows. The music lies over them, so none of them is ever more than a background. */
const LOUD = still({ wind: 0.075, rain: 0.06, roof: 0.1, water: 0.05, fire: 0.07, hush: 0.016, hum: 0.036, bees: 0.012 } as Record<Bed, number>);
/** The note under each stratum, in hertz: they go down with it, and the last is hardly a note. */
const HUM = still([82.4, 73.4, 65.4, 55, 49, 36.7]);
const CHIMES = still([1174.7, 1318.5, 1568, 1760, 2093]);
const clamp = (n: number): number => Math.max(0, Math.min(1, n));

export class Soundscape {
  private readonly ctx: BaseAudioContext;
  private readonly out: GainNode;
  private readonly beds = new Map<Bed, GainNode>();
  private readonly level = new Map<Bed, number>();
  private readonly running: AudioScheduledSourceNode[] = [];
  private readonly noise: AudioBuffer;
  private readonly windF: BiquadFilterNode;
  private readonly hums: OscillatorNode[] = [];
  private readonly echo: DelayNode;
  private readonly next: Record<string, number> = {};
  private gust = 0;
  private t = 0;
  private readonly rnd: () => number;
  constructor(ctx: BaseAudioContext, output: AudioNode, rnd: () => number = Math.random) {
    this.ctx = ctx;
    this.rnd = rnd;
    this.out = ctx.createGain();
    this.out.connect(output);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    // The ends of the loop meet without a click.
    const n = Math.floor(ctx.sampleRate * 0.05);
    for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i]! * Math.sqrt(k) + d[d.length - n + i]! * Math.sqrt(1 - k); }
    const loop = (rate: number): AudioBufferSourceNode => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopEnd = 3 - 0.05; s.playbackRate.value = rate; s.start(0, rnd() * 2); this.running.push(s); return s; };
    const filter = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const bed = (k: Bed, ...chain: AudioNode[]): void => { const g = ctx.createGain(); g.gain.value = 0; for (let i = 1; i < chain.length; i++) chain[i - 1]!.connect(chain[i]!); chain.at(-1)!.connect(g); g.connect(this.out); this.beds.set(k, g); this.level.set(k, 0); };
    this.windF = filter('lowpass', 380);
    const wind = loop(0.8);
    bed('wind', wind, this.windF);
    const rain = loop(1);
    bed('rain', rain, filter('highpass', 1500), filter('lowpass', 7200));
    bed('roof', rain, filter('bandpass', 420, 0.5));
    const water = filter('bandpass', 640, 0.9);
    const lap = ctx.createOscillator();
    const lapBy = ctx.createGain();
    lap.frequency.value = 0.37;
    lapBy.gain.value = 210;
    lap.connect(lapBy).connect(water.frequency);
    lap.start();
    this.running.push(lap);
    bed('water', loop(0.6), water);
    bed('fire', loop(0.5), filter('lowpass', 210));
    bed('hush', wind, filter('bandpass', 1150, 5));
    const hum = ctx.createGain();
    for (const [by, vol, type] of [[1, 0.6, 'sine'], [1.006, 0.5, 'sine'], [1.5, 0.12, 'triangle']] as const) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = HUM[0]! * by; const g = ctx.createGain(); g.gain.value = vol; o.connect(g).connect(hum); o.start(); this.hums.push(o); this.running.push(o); }
    bed('hum', hum);
    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 212;
    const wob = ctx.createOscillator();
    const wobBy = ctx.createGain();
    wob.frequency.value = 5.3;
    wobBy.gain.value = 9;
    wob.connect(wobBy).connect(buzz.frequency);
    buzz.start();
    wob.start();
    this.running.push(buzz, wob);
    bed('bees', buzz, filter('bandpass', 430, 2));
    // What is said under the ground comes back.
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = 0.31;
    const again = ctx.createGain();
    again.gain.value = 0.42;
    this.echo.connect(again).connect(this.echo);
    this.echo.connect(this.out);
  }
  stop(): void { const at = this.ctx.currentTime; this.out.gain.setTargetAtTime(0, at, 0.12); for (const s of this.running) s.stop(at + 0.7); this.running.length = 0; }

  /** Called a few times a second with what lies round the listener. */
  step(dt: number, h: Heard): void {
    this.t += dt;
    const { t } = this;
    const above = h.deep === 0;
    const inside = h.roofed && above;
    this.gust += (clamp(0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.113 + 2) + (this.rnd() - 0.5) * 0.3) - this.gust) * Math.min(1, dt * 0.9);
    const blow = clamp(h.wind / 2) * (0.45 + this.gust * 0.55);
    this.windF.frequency.setTargetAtTime((inside ? 190 : above ? 300 : 150) + blow * (inside ? 90 : 520), this.ctx.currentTime, 0.5);
    this.to('wind', (above ? 0.28 + blow * 0.72 : 0.22) * (inside ? 0.6 : 1) * (h.snow ? 0.75 : 1));
    this.to('rain', above && !inside ? h.rain : inside ? h.rain * 0.12 : 0);
    this.to('roof', inside ? h.rain : 0);
    this.to('water', h.water * (above ? 0.8 : 1));
    this.to('fire', h.fire);
    this.to('hush', !h.lit && above ? 0.5 + this.gust * 0.5 : 0);
    this.to('hum', h.deep ? 0.55 + 0.45 * Math.sin(t * 0.21) ** 2 : 0);
    this.to('bees', h.lit && above && h.dark < 0.2 && !h.rain ? h.bees : 0);
    if (h.deep) { const f = HUM[Math.min(HUM.length, h.deep) - 1]!; this.hums.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 1.006, 1.5][i]!, this.ctx.currentTime, 2)); }
    const live = h.lit && above;
    const wet = h.rain > 0.2;
    // Birds by day, most of them at first light; fewer in the cold, none in the rain. Behind a wall they are further off.
    this.now('bird', dt, live && !wet && h.dark < 0.35 ? (h.dawn ? 1.5 : 4.4) * (h.cold ? 3.2 : 1) : 0, () => this.bird(inside ? 0.35 : 1));
    this.now('cricket', dt, live && !wet && !h.cold && h.dark > 0.45 ? 0.62 : 0, () => this.cricket(inside ? 0.3 : 1));
    this.now('owl', dt, live && h.dark > 0.7 && !h.storm ? 24 : 0, () => this.owl(inside ? 0.4 : 1));
    this.now('frog', dt, live && h.marsh && h.dark > 0.3 && !h.cold ? 1.9 : 0, () => this.frog());
    this.now('snap', dt, h.fire > 0.05 ? 0.34 : 0, () => this.snap(h.fire));
    this.now('chime', dt, h.chimes > 0 && blow > 0.12 ? 1.6 / (0.3 + blow * 2) : 0, () => this.chime(h.chimes));
    this.now('thunder', dt, h.storm && above ? 17 : 0, () => this.thunder(inside ? 0.6 : 1));
    this.now('drip', dt, h.deep && h.deep !== 4 && h.deep !== 6 ? (h.deep === 2 ? 1.1 : 3.2) : 0, () => this.drip());
    this.now('groan', dt, h.deep === 4 ? 6 : h.deep === 5 ? 9 : h.deep === 1 ? 19 : 0, () => (h.deep === 5 ? this.gear() : this.groan(h.deep === 4 ? 1 : 0.6)));
    this.now('breath', dt, h.deep === 6 ? 7.5 : !h.lit && above ? 21 : 0, () => this.breath(h.deep === 6 ? 1 : 0.5));
  }
  private to(k: Bed, share: number): void { const v = clamp(share) * LOUD[k]; const was = this.level.get(k)!; if (Math.abs(v - was) < LOUD[k] * 0.01) return; this.level.set(k, v); this.beds.get(k)!.gain.setTargetAtTime(v, this.ctx.currentTime, 0.7); }
  /** Something that happens every so many seconds, give or take; 0 for not at all. */
  private now(k: string, dt: number, every: number, run: () => void): void {
    if (!every) { delete this.next[k]; return; }
    const left = (this.next[k] ?? every * this.rnd() * 1.4) - dt;
    if (left > 0) { this.next[k] = Math.min(left, every * 1.8); return; }
    this.next[k] = every * (0.35 + this.rnd() * 1.3);
    run();
  }

  // ── One voice at a time ────────────────────────────────────────────────────
  private place(vol: number, wide = 0.8, echo = false): AudioNode { const g = this.ctx.createGain(); g.gain.value = vol; const p = this.ctx.createStereoPanner(); p.pan.value = (this.rnd() * 2 - 1) * wide; g.connect(p).connect(this.out); if (echo) p.connect(this.echo); return g; }
  private note(to: AudioNode, at: number, f: number, long: number, vol: number, o: { type?: OscillatorType; end?: number; soft?: number } = {}): void {
    const q = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    q.type = o.type ?? 'sine';
    q.frequency.setValueAtTime(f, at);
    if (o.end) q.frequency.exponentialRampToValueAtTime(o.end, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + (o.soft ?? 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    q.connect(g).connect(to);
    q.start(at);
    q.stop(at + long + 0.03);
  }
  private hiss(to: AudioNode, at: number, type: BiquadFilterType, f: number, long: number, vol: number, o: { end?: number; q?: number; soft?: number } = {}): void {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = o.q ?? 0.8;
    b.frequency.setValueAtTime(f, at);
    if (o.end) b.frequency.exponentialRampToValueAtTime(o.end, at + long);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + (o.soft ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(to);
    s.start(at, this.rnd() * 2);
    s.stop(at + long + 0.03);
  }
  private get at(): number { return this.ctx.currentTime + 0.03; }
  /** Four kinds of bird, each with its own way of saying it. */
  private bird(by: number): void {
    const { rnd } = this;
    const to = this.place(by * (0.35 + rnd() * 0.65), 0.95);
    let { at } = this;
    const kind = Math.floor(rnd() * 4);
    if (kind === 0) { const f = 2900 + rnd() * 900; const n = 3 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) { this.note(to, at, f * (i % 2 ? 1 : 1.18), 0.09, 0.03, { end: f * (i % 2 ? 1.22 : 0.96) }); at += 0.13; } } else if (kind === 1) { const f = 2100 + rnd() * 500; this.note(to, at, f, 0.26, 0.03, { end: f * 1.03, soft: 0.05 }); this.note(to, at + 0.34, f * 0.8, 0.42, 0.028, { end: f * 0.79, soft: 0.06 }); } else if (kind === 2) { const f = 4300 + rnd() * 700; for (let i = 0; i < 9; i++) this.note(to, at + i * 0.045, f - i * 90, 0.035, 0.018); } else { const f = 1650 + rnd() * 500; for (const [d, m, l] of [[0, 1, 0.12], [0.16, 1.34, 0.1], [0.29, 1.12, 0.12], [0.45, 1.5, 0.22]] as const) this.note(to, at + d, f * m, l, 0.026, { end: f * m * 0.94, soft: 0.02 }); }
  }
  private cricket(by: number): void { const to = this.place(by * (0.3 + this.rnd() * 0.7)); const f = 3900 + this.rnd() * 700; const n = 3 + Math.floor(this.rnd() * 3); for (let i = 0; i < n; i++) this.note(to, this.at + i * 0.052, f, 0.04, 0.0085, { type: 'triangle' }); }
  private owl(by: number): void { const to = this.place(by * 0.8, 0.9, true); const f = 370 + this.rnd() * 50; this.note(to, this.at, f, 0.34, 0.03, { end: f * 0.97, soft: 0.07 }); this.note(to, this.at + 0.62, f, 0.16, 0.022, { soft: 0.04 }); this.note(to, this.at + 0.86, f * 1.02, 0.62, 0.032, { end: f * 0.92, soft: 0.09 }); }
  private frog(): void { const to = this.place(0.4 + this.rnd() * 0.6); const f = 150 + this.rnd() * 70; for (let i = 0; i < 2; i++) this.note(to, this.at + i * 0.17, f * (i ? 1.25 : 1), 0.13, 0.022, { type: 'sawtooth', end: f * (i ? 1.6 : 1.1), soft: 0.02 }); }
  private snap(near: number): void { const to = this.place(near, 0.35); const n = 1 + Math.floor(this.rnd() * 3); for (let i = 0; i < n; i++) this.hiss(to, this.at + this.rnd() * 0.22, 'bandpass', 1100 + this.rnd() * 2600, 0.025 + this.rnd() * 0.03, 0.05 + this.rnd() * 0.09, { q: 1.4 }); }
  private chime(near: number): void { const to = this.place(near * 0.9, 0.4); const n = 1 + Math.floor(this.rnd() * 3); for (let i = 0; i < n; i++) { const f = CHIMES[Math.floor(this.rnd() * CHIMES.length)]!; const at = this.at + i * (0.09 + this.rnd() * 0.2); this.note(to, at, f, 1.7, 0.014); this.note(to, at, f * 2.76, 0.5, 0.004); } }
  private thunder(by: number): void { const to = this.place(by, 0.6); const at = this.at + 0.1; this.hiss(to, at, 'lowpass', 300, 3.4, 0.2, { end: 60, soft: 0.25 }); this.hiss(to, at + 0.5 + this.rnd() * 0.5, 'lowpass', 190, 2.8, 0.14, { end: 50, soft: 0.4 }); }
  private drip(): void { const to = this.place(0.35 + this.rnd() * 0.65, 0.8, true); const f = 850 + this.rnd() * 900; this.note(to, this.at, f, 0.07, 0.035, { end: f * 1.7, soft: 0.004 }); }
  private groan(by: number): void { const to = this.place(by, 0.5, true); this.hiss(to, this.at, 'lowpass', 130, 2.6, 0.17, { end: 70, soft: 0.7 }); this.note(to, this.at, 58, 2.2, 0.03, { type: 'triangle', end: 44, soft: 0.6 }); }
  private gear(): void { const to = this.place(0.7, 0.8, true); const n = 3 + Math.floor(this.rnd() * 4); for (let i = 0; i < n; i++) this.note(to, this.at + i * 0.42, i % 2 ? 610 : 730, 0.05, 0.022, { type: 'square', end: 420 }); }
  private breath(by: number): void { const to = this.place(by, 0.6, true); this.hiss(to, this.at, 'bandpass', 480, 2.4, 0.045, { end: 900, q: 3, soft: 1 }); this.hiss(to, this.at + 2.2, 'bandpass', 760, 2.8, 0.035, { end: 330, q: 3, soft: 0.8 }); }
}
