/**
 * The bosses' arts (T-151): what is shared by every ability in combat/kits.ts. How often they come, what they do to
 * whoever they touch, and how hard each ring of the Colosseum presses. Units: px, s, hearts. Deep-frozen; no DOM.
 */
import { deepFreeze } from './freeze.ts';

/** Widow's silk. The live threads span 54 px. Unfolding and breaking frames are harmless. */
export const SILK = deepFreeze({
  detach: 0.4, width: 54, height: 11, speed: 0.48, hold: 4.2, spread: 0.24, tear: 0.32,
  cell: 64, rows: 3, high: 28, unfold: 6, shimmer: 16, snap: 8,
});

/**
 * What an art can do to you besides the wound. `time` is how long (s); `speed` and `jump` are shares of your own; `tick`
 * is the time between two hearts lost (s), and such a wound never takes the last one.
 */
export interface AilRule { name: string; time: number; color: string; speed?: number; jump?: number; tick?: number }
export const AILS = deepFreeze({
  web: { name: 'Webbed', time: 1.5, color: '#f1ecdf', speed: 0.22, jump: 0.55 },
  root: { name: 'Held fast', time: 0.85, color: '#9bb27a', speed: 0, jump: 0 },
  mire: { name: 'Mired', time: 1.1, color: '#8a6a3c', speed: 0.5, jump: 0.8 },
  chill: { name: 'Frozen stiff', time: 1.8, color: '#9fe4ff', speed: 0.62 },
  slip: { name: 'Slipping', time: 0.35, color: '#d3f4ff' },
  poison: { name: 'Poisoned', time: 4.2, color: '#a6e04a', tick: 2 },
  burn: { name: 'Burning', time: 2.4, color: '#ff9a3c', tick: 2.3 },
  hush: { name: 'Silenced', time: 3, color: '#d9a6ff' },
  dark: { name: 'Blinded', time: 2.6, color: '#5a4a7a' },
  mad: { name: 'Maddened', time: 2.2, color: '#ff6ad0' },
  stone: { name: 'Turned to stone', time: 0.9, color: '#c9c3b4', speed: 0, jump: 0 },
} as const) satisfies Readonly<Record<string, AilRule>>;
export type Ail = keyof typeof AILS;
export const AIL_KEYS = Object.keys(AILS) as Ail[];

/**
 * How hard a boss presses, by its wrath: 0 out in the world, 1 to 5 the five rings. `tell`: the share of an art's warning it
 * gives; `rest`: the share of its own rest it takes; `chain`: how many arts come one upon another before it rests;
 * `overlap`: how much of the last may still be in the air when the next is begun (s);
 * `gap`: the time between two more thrown while it does something else (s), 0 for never; `own`: the same for those whose
 * body has blows of its own (the Guardian, the Moor King, Aldric ...).
 */
export const WRATH: readonly { tell: number; rest: number; chain: number; overlap: number; gap: number; own: number }[] = deepFreeze([
  { tell: 1, rest: 0.85, chain: 1, overlap: 0, gap: 0, own: 3.4 },
  { tell: 1.25, rest: 0.75, chain: 1, overlap: 0, gap: 0, own: 3.6 },
  { tell: 1.12, rest: 0.65, chain: 2, overlap: 0.2, gap: 5.2, own: 3 },
  { tell: 1, rest: 0.58, chain: 3, overlap: 0.35, gap: 4.4, own: 2.6 },
  { tell: 0.9, rest: 0.5, chain: 3, overlap: 0.5, gap: 3.8, own: 2.3 },
  { tell: 0.82, rest: 0.45, chain: 4, overlap: 0.65, gap: 3.4, own: 2 },
]);

/**
 * The press at any wrath, also between two rows (T-153): in the Colosseum wrath climbs a sixth at each bout, so no
 * five bouts press alike. Shares and seconds go evenly from row to row; `chain` is whole; `gap` and `own` go as
 * rates, so that "never" (0) fades in instead of arriving at once.
 */
export function pressOf(wrath: number): (typeof WRATH)[number] {
  const at = Math.max(0, Math.min(WRATH.length - 1, wrath || 0));
  const a = WRATH[Math.floor(at)]!;
  const b = WRATH[Math.ceil(at)]!;
  const k = at - Math.floor(at);
  if (!k) return a;
  const mix = (x: number, y: number) => x + (y - x) * k;
  const rate = (x: number, y: number) => {
    const r = mix(x ? 1 / x : 0, y ? 1 / y : 0);
    return r ? 1 / r : 0;
  };
  return { tell: mix(a.tell, b.tell), rest: mix(a.rest, b.rest), chain: Math.round(mix(a.chain, b.chain)), overlap: mix(a.overlap, b.overlap), gap: rate(a.gap, b.gap), own: rate(a.own, b.own) };
}

export const ART_RULES = deepFreeze({
  /** Below these shares of its health a boss adds to every art: more of them, faster. */
  rage: [0.66, 0.33],
  /** No warning is ever shorter than this (s). */
  leastTell: 0.5,
  /** How far an art reaches where no wall stops it (px). */
  reach: 300,
  /** The most that may fly at once from one boss. */
  most: 130,
  /**
   * A boss's bane (T-165) is among the first this many arts of a fight, so a short fight shows it too (0: wherever the shuffle
   * puts it). Not 1: a long bane opening every fight would slow the rings' pace (tests/colosseum.test.ts), and those that fight
   * mostly with their own blows (the Guardian) still reach their second art well before they fall.
   */
  baneBy: 2,
});
