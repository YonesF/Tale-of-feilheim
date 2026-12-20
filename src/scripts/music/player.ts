/**
 * The music player (T-089, D-066): one theme at a time on the shared music bus, cross-faded when the
 * place changes. `wantMusic(id)` is cheap to call every frame; it only acts when the wanted theme changes.
 *
 * Notes are scheduled a little ahead of the audio clock, so the beat stays steady while the game's
 * frames come unevenly. Nothing is created before the player has touched the page (browsers keep audio
 * locked until then) or while sound is off; a hidden tab fades the music out, and it starts again from
 * the top of its loop on return.
 */
import { audioGraph, onSoundChange, soundEnabled } from '../sound.ts';
import { INSTRUMENTS, hallOf } from './instruments.ts';
import { compile, hzOf, stepTime, type Compiled, type Song, type TrackId } from './score.ts';

type MusicId = TrackId | 'menu';
interface Recording {
  id: 'menu';
  media: HTMLAudioElement;
  out: GainNode;
}

const far = () => import('./songs/far-road.ts');
const horrors = () => import('./songs/horrors.ts');
const SONGS: Record<TrackId, () => Promise<Song>> = {
  pause: () => import('./songs/pause.ts').then((m) => m.pause),
  shore: () => far().then((m) => m.shore),
  gallowmarch: () => far().then((m) => m.gallowmarch),
  nave: () => far().then((m) => m.nave),
  orchard: () => far().then((m) => m.orchard),
  dark: () => far().then((m) => m.dark),
  bride: () => horrors().then((m) => m.bride),
  gallows: () => horrors().then((m) => m.gallows),
  choir: () => horrors().then((m) => m.choir),
  marrow: () => horrors().then((m) => m.marrow),
  god: () => horrors().then((m) => m.god),
  inventory: () => import('./songs/inventory.ts').then((m) => m.inventory),
  cards: () => import('./songs/cards.ts').then((m) => m.cards),
  tree: () => import('./songs/tree.ts').then((m) => m.tree),
  tavern: () => import('./songs/tavern.ts').then((m) => m.tavern),
  feilheim: () => import('./songs/feilheim.ts').then((m) => m.feilheim),
  'feilheim-below': () => import('./songs/feilheim.ts').then((m) => m.feilheimBelow),
  vesperfen: () => import('./songs/vesperfen.ts').then((m) => m.vesperfen),
  stjernheim: () => import('./songs/stjernheim.ts').then((m) => m.stjernheim),
  colosseum: () => import('./songs/colosseum.ts').then((m) => m.games),
  vermin: () => import('./songs/colosseum.ts').then((m) => m.pit),
};

/** How far ahead notes are put on the clock, and how often the player looks. */
const AHEAD = 0.35;
const TICK_MS = 90;
const FADE_IN = 2.2;
const FADE_OUT = 1.6;
/** Songs that only interrupt: the place's own comes back at the bar it was left on (T-102, T-139). In and out (s). */
const INTERLUDES: Partial<Record<MusicId, { in: number; out: number }>> = { inventory: { in: 0.72, out: 0.85 }, pause: { in: 1.5, out: 1.1 }, cards: { in: 0.9, out: 0.9 }, tree: { in: 0.4, out: 0.9 } };
/** A fight does not wait for its music to arrive. */
const FIGHTS: ReadonlySet<MusicId> = new Set<TrackId>(['bride', 'gallows', 'choir', 'marrow', 'god', 'vermin']);
const FIGHT_IN = 0.3;
const FIGHT_OUT = 0.7;
/** How long a waiting voice takes to join when the fight grows hotter. */
const HEAT_IN = 0.5;

interface Playing {
  id: TrackId;
  c: Compiled;
  out: GainNode;
  voices: GainNode[];
  /** Audio time of step 0 of loop 0. */
  start: number;
  /** Next event to schedule, and how many loops have gone. */
  next: number;
  loop: number;
}

/** Builds a song's chain into `dest`: one gain and pan per voice, the song's filter, and its reverb send. */
function wire(ctx: BaseAudioContext, c: Compiled, dest: AudioNode): { out: GainNode; voices: GainNode[] } {
  const out = ctx.createGain();
  out.gain.value = 0.0001;
  let into: AudioNode = out;
  if (c.song.lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = c.song.lowpass;
    f.connect(out);
    into = f;
  }
  const dry = ctx.createGain();
  dry.gain.value = 1 - c.song.reverb * 0.5;
  dry.connect(into);
  const send = ctx.createGain();
  send.gain.value = c.song.reverb;
  const hall = hallOf(ctx);
  send.connect(hall);
  hall.connect(into);
  out.connect(dest);
  const voices = c.song.voices.map((v) => {
    const g = ctx.createGain();
    g.gain.value = (v.heat ?? 0) <= heat ? 1 : 0;
    const pan = ctx.createStereoPanner();
    pan.pan.value = v.pan ?? 0;
    g.connect(pan);
    pan.connect(dry);
    pan.connect(send);
    return g;
  });
  return { out, voices };
}

/** Puts every note that starts before `until` on the clock. */
function schedule(ctx: BaseAudioContext, p: Playing, until: number): void {
  const { c } = p;
  const loopSeconds = c.loopSteps * c.stepSeconds;
  if (!c.events.length) return;
  for (;;) {
    const ev = c.events[p.next]!;
    const when = p.start + p.loop * loopSeconds + stepTime(c, ev.step);
    if (when >= until) return;
    const v = c.song.voices[ev.voice]!;
    const human = ev.hit ? 0 : (Math.random() - 0.5) * 0.012;
    // A note the clock has already passed (the page stalled) is skipped, not crowded onto now.
    if (when < ctx.currentTime - 0.05) {
      if (++p.next >= c.events.length) {
        p.next = 0;
        p.loop++;
      }
      continue;
    }
    INSTRUMENTS[v.inst]({
      ctx,
      out: p.voices[ev.voice]!,
      t: Math.max(when + human, ctx.currentTime),
      hz: ev.notes.map(hzOf),
      hit: ev.hit,
      dur: ev.len * c.stepSeconds,
      vol: v.vol * ev.vel * (ev.hit ? 1 : 0.92 + Math.random() * 0.16),
    });
    if (++p.next >= c.events.length) {
      p.next = 0;
      p.loop++;
    }
  }
}

let wanted: MusicId | null = null;
let heat = 0;
// Re-enter the interrupted realm at a bar boundary, including its bass and harmony.
let interrupted: { id: TrackId; offset: number } | null = null;
let current: Playing | Recording | null = null;
let timer = 0;
let loading = 0;
/** The theme whose song is being fetched, and one whose song would not load (tried again on a new place or input). */
let starting: TrackId | null = null;
let failed: MusicId | null = null;
const cache = new Map<TrackId, Compiled>();

function ready(): boolean {
  return soundEnabled() && !document.hidden && Boolean(navigator.userActivation?.hasBeenActive ?? touched);
}

function fadeOut(p: Playing | Recording, ctx: BaseAudioContext, seconds: number): void {
  const now = ctx.currentTime;
  p.out.gain.cancelScheduledValues(now);
  p.out.gain.setValueAtTime(Math.max(p.out.gain.value, 0.0001), now);
  p.out.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  if (p.id === 'menu') {
    window.setTimeout(() => {
      p.media.pause();
      p.media.removeAttribute('src');
      p.media.load();
      p.out.disconnect();
    }, seconds * 1000);
    return;
  }
  window.setTimeout(() => p.out.disconnect(), (seconds + AHEAD + 2.5) * 1000);
}

function stop(seconds = FADE_OUT): void {
  const graph = audioGraph();
  if (current && graph) fadeOut(current, graph.ctx, seconds);
  current = null;
  if (timer) window.clearInterval(timer);
  timer = 0;
}

/** Stream the full recording through the same music slider without decoding three minutes into memory. */
function beginMenu(): void {
  const graph = audioGraph();
  if (!graph) return;
  const { ctx, output } = graph;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  const media = new Audio(new URL('./ruins-of-feilheim.webm', import.meta.url).href);
  media.loop = true;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(.24, ctx.currentTime + .52);
  ctx.createMediaElementSource(media).connect(out).connect(output);
  const track: Recording = { id: 'menu', media, out };
  current = track;
  timer = window.setInterval(() => {
    if (current === track && !soundEnabled()) stop(.3);
  }, TICK_MS);
  void media.play().catch(() => {
    if (current !== track) return;
    failed = track.id;
    stop(0);
  });
}

async function begin(id: MusicId): Promise<void> {
  const ticket = ++loading;
  if (id === 'menu') {
    starting = null;
    return beginMenu();
  }
  starting = id;
  let c = cache.get(id);
  if (!c) {
    try {
      c = compile(await SONGS[id]());
    } catch (err) {
      // The song's chunk did not load (offline, a new deploy): the next place or input tries again.
      if (ticket === loading) {
        starting = null;
        failed = id;
      }
      console.warn('Music: the theme could not load.', err);
      return;
    }
    cache.set(id, c);
  }
  if (ticket !== loading) return; // a later call owns `starting` now
  starting = null;
  if (wanted !== id || !ready()) return;
  const graph = audioGraph();
  if (!graph) return;
  const { ctx, output } = graph;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  const { out, voices } = wire(ctx, c, output);
  const now = ctx.currentTime;
  out.gain.setValueAtTime(0.0001, now);
  const offset = interrupted?.id === id ? interrupted.offset : 0;
  if (id === 'tavern') {
    // Give the opening pickup room to speak on the first gesture.
    out.gain.linearRampToValueAtTime(c.song.gain, now + .52);
  } else if (INTERLUDES[id] || interrupted?.id === id) {
    // A quick, soft entrance keeps even short visits audible.
    out.gain.linearRampToValueAtTime(c.song.gain, now + (INTERLUDES[id]?.in ?? 0.72));
  } else if (FIGHTS.has(id)) {
    out.gain.linearRampToValueAtTime(c.song.gain, now + FIGHT_IN);
  } else out.gain.exponentialRampToValueAtTime(c.song.gain, now + FADE_IN);
  if (!INTERLUDES[id]) interrupted = null;
  current = { id, c, out, voices, start: now + 0.15 - offset, next: 0, loop: 0 };
  const p = current;
  timer = window.setInterval(() => {
    // A suspended context's clock stands still, so nothing new is put on it until it moves again.
    if (current !== p) return;
    // yf:sound = 'off' set on a running page sends no event: look each tick (CLAUDE.md rule 11).
    if (!soundEnabled()) stop(0.3);
    else schedule(ctx, p, ctx.currentTime + AHEAD);
  }, TICK_MS);
  schedule(ctx, p, ctx.currentTime + AHEAD);
}

/** Brings the playing theme in line with the wanted one. */
function sync(): void {
  if (!ready()) {
    if (current) stop(0.4);
    return;
  }
  if (current?.id === wanted || (wanted && starting === wanted)) return;
  if (current) {
    if (current.id !== 'menu' && wanted && INTERLUDES[wanted] && !INTERLUDES[current.id]) {
      const { c, start, id } = current;
      const elapsed = Math.max(0, (audioGraph()?.ctx.currentTime ?? start) - start);
      const step = Math.floor(elapsed / c.stepSeconds) % c.loopSteps;
      interrupted = { id, offset: (step - step % c.song.stepsPerBar) * c.stepSeconds };
    }
    const visit = INTERLUDES[current.id] ?? (wanted ? INTERLUDES[wanted] : undefined);
    stop(current.id === 'menu' ? .4 : visit ? visit.out : wanted && FIGHTS.has(wanted) ? FIGHT_OUT : FADE_OUT);
  }
  if (wanted) void begin(wanted);
  else {
    loading++;
    starting = null;
  }
}

/**
 * The theme that should play now, or null for none. Called again with the same id it only starts the
 * theme if it could not start before (sound was off, or no gesture yet: a gamepad press counts, but
 * fires no event the page hears). `hot` is how far a fight has gone: voices that wait for it join in.
 */
export function wantMusic(id: MusicId | null, hot = 0): void {
  if (hot !== heat && !(id && INTERLUDES[id])) {
    heat = hot;
    const now = current?.out.context.currentTime ?? 0;
    const playing = current?.id === 'menu' ? null : current;
    playing?.c.song.voices.forEach((v, i) => {
      if (v.heat) playing.voices[i]!.gain.setTargetAtTime(v.heat <= heat ? 1 : 0, now, HEAT_IN / 3);
    });
  }
  if (id === wanted) {
    if (id && !current && !starting && failed !== id && ready()) sync();
    return;
  }
  failed = null;
  if (!(id && INTERLUDES[id]) && id !== interrupted?.id) interrupted = null;
  wanted = id;
  sync();
}

/** What is asked for, and what is playing (for the playtests). */
export function wantedMusic(): MusicId | null {
  return wanted;
}
export function playingMusic(): MusicId | null {
  return current?.id ?? null;
}

let touched = false;
/**
 * Every key, click and touch looks again, so the first one the browser counts as a gesture starts the
 * theme (a Shift alone may not count). Where the browser cannot say whether there was a gesture, any input counts.
 */
function arm(): void {
  if (typeof document === 'undefined') return;
  const input = () => {
    touched = true;
    failed = null;
    if (wanted && !current) sync();
  };
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) document.addEventListener(type, input, { capture: true, passive: true });
  document.addEventListener('visibilitychange', sync);
  onSoundChange(() => sync());
}
arm();

/**
 * Dev only: renders `seconds` of a theme offline, for the listening check and the level measurements
 * in TESTING_AND_QA. Returns the left and right channels at 44.1 kHz, with master and the music slider at 100 %.
 */
export async function renderMusic(id: TrackId, seconds: number, musicGain = 0.6, hot = 0): Promise<Float32Array[]> {
  heat = hot;
  const c = compile(await SONGS[id]());
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const master = ctx.createGain();
  master.gain.value = musicGain;
  master.connect(ctx.destination);
  const { out, voices } = wire(ctx, c, master);
  out.gain.value = c.song.gain;
  const p: Playing = { id, c, out, voices, start: 0.05, next: 0, loop: 0 };
  schedule(ctx, p, seconds);
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}
